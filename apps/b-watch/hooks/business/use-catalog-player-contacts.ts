import type { ContactSettings } from "@kingsway/video-catalog";
import type { InjectionKey, Ref } from "vue";
import { computed, inject, ref } from "vue";
import { useCatalogPublicSiteQuery } from "~/hooks/business/use-catalog-public-site";

export const CATALOG_PLAYER_CONTACTS_KEY: InjectionKey<
  Ref<ContactSettings | null | undefined>
> = Symbol("catalogPlayerContacts");

export function useProvidedCatalogPlayerContacts() {
  return inject(CATALOG_PLAYER_CONTACTS_KEY, ref(null));
}

export async function useCatalogPlayerContactsQuery() {
  const site = await useCatalogPublicSiteQuery();
  return computed(() => site.value.contacts);
}
