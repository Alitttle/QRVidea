export type AuthEntryMode = 'login' | 'register';

export const AUTH_ENTRY_EVENT = 'qrveo:open-auth-entry';

export type AuthEntryEventDetail = {
  mode: AuthEntryMode;
  returnTo?: string;
};

/**
 * Opens the shared right-side auth panel above the current backend page.
 * The event is handled by auth-entry-modal inside workspace-shell.
 */
export function openAuthEntry(
  mode: AuthEntryMode = 'login',
  returnTo?: string
): void {
  if (typeof window === 'undefined') {
    return;
  }
  window.dispatchEvent(
    new CustomEvent<AuthEntryEventDetail>(AUTH_ENTRY_EVENT, {
      detail: {
        mode,
        ...(returnTo ? { returnTo } : {})
      }
    })
  );
}
