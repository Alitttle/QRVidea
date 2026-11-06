/** Backend web-guest default nickname (`createWebGuestViewer`). */
export const WEB_GUEST_NICKNAME = '游客';

/** Show a localized guest label when the stored nickname is the web-guest default. */
export function displayViewerNickname(
  nickname: string | undefined | null,
  guestLabel: string
): string {
  if (nickname === WEB_GUEST_NICKNAME) {
    return guestLabel;
  }
  return nickname ?? '';
}
