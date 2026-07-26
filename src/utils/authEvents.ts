// A tiny pub/sub bridge using the browser's native CustomEvent API.
// Purpose: let code OUTSIDE React (like the axios interceptor in
// services/api.ts) notify code INSIDE React (AuthContext) that
// something auth-related happened — without needing to import
// React hooks into a plain axios file.

export type AuthEventType = 'logout' | 'login';

const AUTH_EVENT_NAME = 'smartbiz-auth-event';

interface AuthEventDetail {
  type: AuthEventType;
}

export function dispatchAuthEvent(type: AuthEventType) {
  const event = new CustomEvent<AuthEventDetail>(AUTH_EVENT_NAME, {
    detail: { type },
  });
  window.dispatchEvent(event);
}

export function subscribeToAuthEvents(
  callback: (type: AuthEventType) => void
): () => void {
  const handler = (event: Event) => {
    const customEvent = event as CustomEvent<AuthEventDetail>;
    callback(customEvent.detail.type);
  };

  window.addEventListener(AUTH_EVENT_NAME, handler);

  // Return an unsubscribe function — AuthContext will call this
  // in its useEffect cleanup so we don't leak listeners.
  return () => window.removeEventListener(AUTH_EVENT_NAME, handler);
}