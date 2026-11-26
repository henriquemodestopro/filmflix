import 'server-only';
import { unstable_cache } from 'next/cache';
import { getPublicSupabase } from '@/lib/supabase/server';
import { safeExternalUrl } from '@/utils/url';

export interface AffiliateLink {
  providerName: string;
  url: string;
  campaign: string | null;
}

/**
 * Links de afiliado ATIVOS, válidos e autorizados por plataforma/região.
 * Só existem se cadastrados manualmente após contrato. Não há parcerias pré-definidas.
 */
export const getAffiliateLinks = unstable_cache(
  async (region: string): Promise<AffiliateLink[]> => {
    const sb = getPublicSupabase();
    if (!sb) return [];
    const now = new Date().toISOString();
    const { data } = await sb
      .from('affiliate_links')
      .select('provider_name,authorized_url,allowed_hosts,campaign,valid_from,valid_until,region')
      .eq('status', 'active')
      .eq('region', region);
    return (data ?? [])
      .filter((a) => (!a.valid_from || a.valid_from <= now) && (!a.valid_until || a.valid_until > now))
      .map((a) => {
        const url = safeExternalUrl(a.authorized_url, a.allowed_hosts ?? undefined);
        return url ? { providerName: a.provider_name as string, url, campaign: a.campaign as string | null } : null;
      })
      .filter((x): x is AffiliateLink => x !== null);
  },
  ['affiliate-links'],
  { revalidate: 600, tags: ['affiliates'] },
);
