import { redirectToLogin } from '@/hooks/env-redirect';
import {
  clearStoredAuthToken,
  getStoredAuthToken,
  isAuthEntryLocation,
  markAuthSessionExpired
} from '@/utils/auth-session';
import { isContentManagementPath } from '@/utils/guest-demo-route';

let redirectScheduled = false;

/** Invalidate local credentials once and return to the configured login entry. */
export function handleAuthSessionFailure(requestToken: unknown): void {
  const currentToken = getStoredAuthToken();
  if (!currentToken || currentToken !== requestToken) return;
  markAuthSessionExpired(window.sessionStorage, currentToken);
  clearStoredAuthToken();

  if (
    typeof window === 'undefined' ||
    isAuthEntryLocation(window.location.hash) ||
    redirectScheduled
  ) {
    return;
  }

  const path = window.location.hash.slice(1).split('?')[0];
  if (path === '/secure/overview' || isContentManagementPath(path)) return;

  redirectScheduled = true;
  redirectToLogin();
}
