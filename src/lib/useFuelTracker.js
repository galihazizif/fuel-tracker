import { useCallback, useEffect, useRef, useState } from 'react';
import {
  deleteAccountRequest,
  fetchRemoteState,
  fetchSession,
  mergeData,
  pushState,
  signInWithGoogle,
  signOutRequest,
  syncBeaconPayload,
} from '../lib/sync.js';
import { clearData, loadData, loadOwner, saveData, saveOwner } from '../lib/storage.js';

const REFRESH_MS = 30_000;

export function useFuelTracker() {
  const [data, setData] = useState(loadData);
  const [user, setUser] = useState(null);
  const [authStatus, setAuthStatus] = useState('checking');
  const [syncStatus, setSyncStatus] = useState('idle');
  const [syncError, setSyncError] = useState(null);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);

  const dataRef = useRef(data);
  const userRef = useRef(user);
  const dirtyRef = useRef(false);
  const inFlightRef = useRef(false);
  const pendingRef = useRef(false);
  const syncRef = useRef(null);
  // True once the initial session check finished, so a cached dataset from a
  // previous account can never be pushed into the newly resolved account.
  const hydratedRef = useRef(false);
  // Latest data object applied from the server, so the persistence effect can
  // tell a remote update apart from a local edit and avoid re-pushing it.
  const remoteDataRef = useRef(null);

  useEffect(() => {
    dataRef.current = data;
  }, [data]);
  useEffect(() => {
    userRef.current = user;
  }, [user]);

  const applyRemote = useCallback((remote) => {
    const merged = mergeData(dataRef.current, remote);
    dataRef.current = merged;
    remoteDataRef.current = merged;
    setData(merged);
    return merged;
  }, []);

  /** Upload local data, then adopt whatever the server has (merged both ways). */
  const sync = useCallback(async () => {
    if (!userRef.current) return;
    if (inFlightRef.current) {
      pendingRef.current = true;
      return;
    }

    inFlightRef.current = true;
    setSyncStatus('syncing');
    setSyncError(null);

    try {
      const remote = await pushState(dataRef.current, userRef.current?.id);
      const merged = applyRemote(remote);
      saveData(merged);
      dirtyRef.current = false;
      setLastSyncedAt(new Date().toISOString());
      setSyncStatus('synced');
    } catch (error) {
      if (error.status === 401) {
        userRef.current = null;
        setUser(null);
        setAuthStatus('signed-out');
      } else {
        setSyncError(error.message);
        setSyncStatus('error');
      }
    } finally {
      inFlightRef.current = false;
      if (pendingRef.current) {
        pendingRef.current = false;
        void syncRef.current?.();
      }
    }
  }, [applyRemote]);

  useEffect(() => {
    syncRef.current = sync;
  }, [sync]);

  // Persist every local change immediately, then push it when signed in.
  useEffect(() => {
    saveData(data);
    // Data just applied from the server is not a local edit; re-pushing it would
    // create an endless sync loop (remote merge -> push -> remote merge -> ...).
    if (data === remoteDataRef.current) return;
    if (!hydratedRef.current || !userRef.current) return;
    saveOwner(userRef.current.id);
    dirtyRef.current = true;
    setSyncStatus((current) => (current === 'syncing' ? current : 'pending'));
  }, [data]);

  // Debounced push after local edits.
  useEffect(() => {
    if (syncStatus !== 'pending' || !user) return undefined;
    const timer = setTimeout(() => void sync(), 800);
    return () => clearTimeout(timer);
  }, [syncStatus, user, sync]);

  const pull = useCallback(async () => {
    if (!userRef.current) return;
    try {
      const remote = await fetchRemoteState();
      const merged = applyRemote(remote);
      saveData(merged);
      setLastSyncedAt(new Date().toISOString());
      if (!dirtyRef.current) setSyncStatus('synced');
    } catch (error) {
      if (error.status === 401) {
        userRef.current = null;
        setUser(null);
        setAuthStatus('signed-out');
      }
    }
  }, [applyRemote]);

  // Initial session + first pull.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { user: sessionUser } = await fetchSession();
        if (cancelled) return;
        if (!sessionUser) {
          setAuthStatus('signed-out');
          return;
        }

        // Never merge a previous account's cached data into this session.
        if (loadOwner() !== sessionUser.id) {
          clearData();
          const fresh = loadData();
          dataRef.current = fresh;
          setData(fresh);
        }

        userRef.current = sessionUser;
        setUser(sessionUser);
        saveOwner(sessionUser.id);
        setAuthStatus('signed-in');

        const remote = await fetchRemoteState();
        if (cancelled) return;
        const merged = applyRemote(remote);
        saveData(merged);
        saveOwner(sessionUser.id);
        setSyncStatus('synced');
        setLastSyncedAt(new Date().toISOString());
        hydratedRef.current = true;
      } catch {
        if (!cancelled) {
          hydratedRef.current = true;
          setAuthStatus('signed-out');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [applyRemote]);

  // Poll for changes from other devices.
  useEffect(() => {
    if (!user) return undefined;
    const timer = setInterval(() => {
      if (!dirtyRef.current && document.visibilityState === 'visible') void pull();
    }, REFRESH_MS);

    const onVisible = () => {
      if (document.visibilityState === 'visible' && !dirtyRef.current) void pull();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);

    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, [user, pull]);

  // Push pending edits before the tab closes.
  useEffect(() => {
    const onPageHide = () => {
      if (!userRef.current || !dirtyRef.current) return;
      const payload = syncBeaconPayload(dataRef.current, userRef.current.id);
      navigator.sendBeacon?.('/api/sync', new Blob([payload], { type: 'application/json' }));
    };
    window.addEventListener('pagehide', onPageHide);
    return () => window.removeEventListener('pagehide', onPageHide);
  }, []);

  const signIn = useCallback(
    async (credential) => {
      setAuthStatus('signing-in');
      setSyncError(null);
      try {
        const { user: signedIn } = await signInWithGoogle(credential);

        // First sign-in on this device: upload what was tracked locally.
        // A different account keeps its own data, so drop the previous cache.
        if (loadOwner() && loadOwner() !== signedIn.id) {
          clearData();
          const fresh = loadData();
          dataRef.current = fresh;
          setData(fresh);
        }

        userRef.current = signedIn;
        setUser(signedIn);
        saveOwner(signedIn.id);
        setAuthStatus('signed-in');

        const remote = await fetchRemoteState();
        const merged = await pushState(mergeData(dataRef.current, remote), signedIn.id);
        applyRemote(merged);
        saveData(dataRef.current);
        saveOwner(signedIn.id);
        hydratedRef.current = true;
        dirtyRef.current = false;
        setSyncStatus('synced');
        setLastSyncedAt(new Date().toISOString());
      } catch (error) {
        setAuthStatus('signed-out');
        setSyncError(error.message);
        throw error;
      }
    },
    [applyRemote],
  );

  const resetLocal = () => {
    clearData();
    const fresh = loadData();
    dataRef.current = fresh;
    setData(fresh);
  };

  const signOut = async () => {
    try {
      await signOutRequest();
    } finally {
      userRef.current = null;
      setUser(null);
      setAuthStatus('signed-out');
      setSyncStatus('idle');
      setLastSyncedAt(null);
      resetLocal();
    }
  };

  const deleteAccount = async () => {
    await deleteAccountRequest();
    userRef.current = null;
    setUser(null);
    setAuthStatus('signed-out');
    setSyncStatus('idle');
    setLastSyncedAt(null);
    resetLocal();
  };

  const retrySync = () => {
    setSyncError(null);
    void sync();
  };

  return {
    data,
    setData,
    user,
    authStatus,
    syncStatus,
    syncError,
    lastSyncedAt,
    signIn,
    signOut,
    deleteAccount,
    retrySync,
  };
}
