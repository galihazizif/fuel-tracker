const SCRIPT_SRC = 'https://accounts.google.com/gsi/client';

let scriptPromise = null;

export function googleClientId() {
  return import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '';
}

export function isGoogleConfigured() {
  return googleClientId().length > 0;
}

export function loadGoogleIdentity() {
  if (typeof window === 'undefined') return Promise.reject(new Error('No browser context'));
  if (window.google?.accounts?.id) return Promise.resolve(window.google.accounts.id);
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${SCRIPT_SRC}"]`);
    const script = existing ?? document.createElement('script');

    script.addEventListener('load', () => {
      if (window.google?.accounts?.id) resolve(window.google.accounts.id);
      else reject(new Error('Google sign-in failed to initialise'));
    });
    script.addEventListener('error', () => reject(new Error('Could not load Google sign-in')));

    if (!existing) {
      script.src = SCRIPT_SRC;
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
  }).catch((error) => {
    scriptPromise = null;
    throw error;
  });

  return scriptPromise;
}

export async function renderGoogleButton(element, onCredential) {
  const identity = await loadGoogleIdentity();

  identity.initialize({
    client_id: googleClientId(),
    callback: (response) => {
      if (response?.credential) onCredential(response.credential);
    },
    auto_select: false,
    cancel_on_tap_outside: true,
  });

  identity.renderButton(element, {
    type: 'standard',
    theme: 'outline',
    size: 'large',
    text: 'continue_with',
    shape: 'pill',
    logo_alignment: 'left',
    width: Math.min(element.offsetWidth || 320, 360),
  });
}
