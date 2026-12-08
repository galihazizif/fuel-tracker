import { useEffect, useRef, useState } from 'react';
import { Fuel, Loader2, ShieldCheck } from 'lucide-react';
import { isGoogleConfigured, renderGoogleButton } from '../lib/googleAuth.js';

export default function SignInScreen({ onSignIn, error }) {
  const buttonRef = useRef(null);
  const [buttonError, setButtonError] = useState(null);
  const [loading, setLoading] = useState(isGoogleConfigured());

  useEffect(() => {
    if (!isGoogleConfigured()) return undefined;
    const element = buttonRef.current;
    if (!element) return undefined;

    let cancelled = false;
    renderGoogleButton(element, (credential) => {
      onSignIn(credential).catch(() => {
        if (!cancelled) setLoading(false);
      });
    })
      .catch((err) => {
        if (!cancelled) setButtonError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [onSignIn]);

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="rounded-3xl bg-white p-8 shadow-sm ring-1 ring-slate-200/70">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm shadow-emerald-600/30">
            <Fuel className="h-6 w-6" aria-hidden="true" />
          </span>
          <h1 className="mt-5 text-xl font-semibold tracking-tight text-slate-900">
            Sign in to FuelTrack
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Your vehicles and refuel history stay in sync across every device.
          </p>

          <div className="mt-6 min-h-[44px]">
            {isGoogleConfigured() ? (
              <div ref={buttonRef} className="flex justify-center" />
            ) : (
              <div className="rounded-xl bg-amber-50 p-3 text-xs leading-relaxed text-amber-800 ring-1 ring-amber-100">
                Google sign-in is not configured. Set{' '}
                <code className="rounded bg-amber-100 px-1">VITE_GOOGLE_CLIENT_ID</code> for the app
                and the Worker secret{' '}
                <code className="rounded bg-amber-100 px-1">GOOGLE_CLIENT_ID</code> to enable it.
              </div>
            )}
            {loading && isGoogleConfigured() ? (
              <p className="mt-3 flex items-center justify-center gap-2 text-xs text-slate-400">
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                Loading Google sign-in…
              </p>
            ) : null}
            {buttonError ? <p className="mt-3 text-xs text-rose-600">{buttonError}</p> : null}
          </div>

          {error ? <p className="mt-3 text-xs text-rose-600">{error}</p> : null}

          <p className="mt-6 flex items-start gap-2 border-t border-slate-100 pt-4 text-xs text-slate-400">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
            Only your Google name, email and profile photo are stored to identify your account. Your
            refuel data is never shared.
          </p>
        </div>
      </div>
    </div>
  );
}
