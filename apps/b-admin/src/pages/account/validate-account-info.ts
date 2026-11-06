export function getAccountInfoSaveErrorKey(form: {
  orgName?: string | null;
  contactName?: string | null;
}): string | null {
  if (!String(form.contactName ?? '').trim()) {
    return 'account_info.toast_contact_required';
  }
  return null;
}
