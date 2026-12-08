import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, CloudOff, CloudUpload, Loader2, LogOut, RefreshCw, User } from 'lucide-react';

const STATUS_COPY = {
  synced: { label: 'Synced', icon: Check, tone: 'text-emerald-600' },
  syncing: { label: 'Syncing…', icon: Loader2, tone: 'text-sky-600', spin: true },
  pending: { label: 'Pending', icon: CloudUpload, tone: 'text-slate-500' },
  error: { label: 'Sync failed', icon: CloudOff, tone: 'text-rose-600' },
  idle: { label: 'Local only', icon: CloudOff, tone: 'text-slate-400' },
};

function formatRelative(iso) {
  if (!iso) return null;
  const seconds = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000));
  if (seconds < 10) return 'just now';
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  return `${Math.round(minutes / 60)}h ago`;
}

export default function AccountMenu({ user, syncStatus, lastSyncedAt, onSignOut, onRetrySync }) {
  const [open, setOpen] = useState(false);
  const [, setTick] = useState(0);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!lastSyncedAt) return undefined;
    const timer = setInterval(() => setTick((value) => value + 1), 30_000);
    return () => clearInterval(timer);
  }, [lastSyncedAt]);

  const relative = formatRelative(lastSyncedAt);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (!containerRef.current?.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (!user) return null;

  const status = STATUS_COPY[syncStatus] ?? STATUS_COPY.idle;
  const StatusIcon = status.icon;
  const initial = (user.name || user.email || '?').trim().charAt(0).toUpperCase();

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex items-center gap-2 rounded-full bg-white py-1 pl-1 pr-2.5 ring-1 ring-slate-200 transition hover:ring-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
      >
        {user.picture ? (
          <img
            src={user.picture}
            alt=""
            referrerPolicy="no-referrer"
            className="h-7 w-7 rounded-full object-cover"
          />
        ) : (
          <span className="grid h-7 w-7 place-items-center rounded-full bg-slate-200 text-xs font-semibold text-slate-600">
            {initial}
          </span>
        )}
        <span className="hidden max-w-[9rem] truncate text-xs font-medium text-slate-600 sm:block">
          {user.name || user.email}
        </span>
        <ChevronDown className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute right-0 z-40 mt-2 w-64 overflow-hidden rounded-2xl bg-white shadow-lg ring-1 ring-slate-200"
        >
          <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3">
            {user.picture ? (
              <img
                src={user.picture}
                alt=""
                referrerPolicy="no-referrer"
                className="h-9 w-9 rounded-full object-cover"
              />
            ) : (
              <span className="grid h-9 w-9 place-items-center rounded-full bg-slate-200 text-sm font-semibold text-slate-600">
                <User className="h-4 w-4" aria-hidden="true" />
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900">{user.name || 'Signed in'}</p>
              <p className="truncate text-xs text-slate-500">{user.email}</p>
            </div>
          </div>

          <div className="border-b border-slate-100 px-4 py-2.5">
            <p className={`flex items-center gap-2 text-xs font-medium ${status.tone}`}>
              <StatusIcon
                className={`h-3.5 w-3.5 ${status.spin ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              {status.label}
              {relative && syncStatus === 'synced' ? (
                <span className="font-normal text-slate-400">· {relative}</span>
              ) : null}
            </p>
            {syncStatus === 'error' ? (
              <button
                type="button"
                onClick={onRetrySync}
                className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200"
              >
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                Retry now
              </button>
            ) : null}
          </div>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onSignOut();
            }}
            className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm text-slate-700 transition hover:bg-slate-50"
          >
            <LogOut className="h-4 w-4 text-slate-400" aria-hidden="true" />
            Sign out
          </button>
        </div>
      ) : null}
    </div>
  );
}
