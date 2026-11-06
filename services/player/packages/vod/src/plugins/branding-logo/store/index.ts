import { writable } from "svelte/store";
import { BrandingLogoType } from "../types";

export function createBrandingLogoStore() {
  const logoType = writable(BrandingLogoType.None);
  const logoImageUrl = writable('');
  const logoJumpUrl = writable('');

  return {
    logoType,
    logoImageUrl,
    logoJumpUrl,
  };
}
