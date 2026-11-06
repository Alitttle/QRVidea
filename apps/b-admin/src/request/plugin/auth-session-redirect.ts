import { redirectToLogin } from '@/hooks/env-redirect';
import {
  clearStoredAuthToken,
  isAuthEntryLocation,
  markAuthSessionExpired
} from '@/utils/auth-session';

let redirectScheduled = false;

/** Invalidate local credentials once and return to the configured login entry. */
export function handleAuthSessionFailure(): void {
  clearStoredAuthToken();
  markAuthSessionExpired();

  if (
    typeof window === 'undefined' ||
    isAuthEntryLocation(window.location.hash) ||
    redirectScheduled
  ) {
    return;
  }

  redirectScheduled = true;
  redirectToLogin();
}
