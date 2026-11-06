export type AccountInfoForm = {
  orgName: string;
  contactName: string;
  contactPhone: string;
  industry: string;
  scale: string;
  website: string;
};

type AccountUserFields = {
  company?: string | null;
  name?: string | null;
  telephone?: string | null;
  business?: string | null;
  teamScale?: string | null;
  webDomain?: unknown;
};

export function userInfoToAccountForm(
  user: AccountUserFields
): AccountInfoForm {
  return {
    orgName: user.company ?? '',
    contactName: user.name ?? '',
    contactPhone: user.telephone ?? '',
    industry: user.business ?? '',
    scale: user.teamScale ?? '',
    website: typeof user.webDomain === 'string' ? user.webDomain : ''
  };
}

export function accountFormToUserPatch(form: AccountInfoForm): {
  company: string;
  name: string;
  telephone: string;
  business: string;
  teamScale: string;
  webDomain: string;
} {
  return {
    company: form.orgName,
    name: form.contactName,
    telephone: form.contactPhone,
    business: form.industry,
    teamScale: form.scale,
    webDomain: form.website
  };
}
