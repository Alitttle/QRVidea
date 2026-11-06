import { STRIPE_METADATA_SOURCE } from '../../types/billing.types';

export function isForeignStripeSource(
  metadata: { source?: string } | null | undefined,
): boolean {
  const source = metadata?.source?.trim();
  return Boolean(source && source !== STRIPE_METADATA_SOURCE);
}
