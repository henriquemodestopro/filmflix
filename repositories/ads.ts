import 'server-only';
import { unstable_cache } from 'next/cache';
import { getPublicSupabase } from '@/lib/supabase/server';
import { isAdsConfigured } from '@/lib/env';
import { catalogSource } from '@/lib/env.server';
import type { AdPlacement } from '@/components/AdSlot';

export interface AdConfig {
  placement: AdPlacement;
  slotId: string;
  device: 'all' | 'mobile' | 'desktop';
}

/** Blocos ativos para região/página. Retorna [] se anúncios não estiverem habilitados. */
export const getActiveAds = unstable_cache(
  async (region: string, pageType: string): Promise<AdConfig[]> => {
    // Sem anúncios fora do catálogo TMDB licenciado: dados OMDb/demonstração são só para testes não comerciais.
    if (!isAdsConfigured() || catalogSource() !== 'tmdb') return [];
    const sb = getPublicSupabase();
    if (!sb) return [];
    const now = new Date().toISOString();
    const { data } = await sb
      .from('advertisements')
      .select('placement,ad_slot_id,device,regions,page_types,starts_at,ends_at')
      .eq('status', 'active')
      .eq('network', 'adsense');
    return (data ?? [])
      .filter(
        (a) =>
          (!a.regions?.length || a.regions.includes(region)) &&
          (!a.page_types?.length || a.page_types.includes(pageType)) &&
          (!a.starts_at || a.starts_at <= now) &&
          (!a.ends_at || a.ends_at > now),
      )
      .map((a) => ({ placement: a.placement as AdPlacement, slotId: a.ad_slot_id as string, device: (a.device ?? 'all') as AdConfig['device'] }));
  },
  ['active-ads'],
  { revalidate: 300, tags: ['ads'] },
);

export function adFor(ads: AdConfig[], placement: AdPlacement): AdConfig | undefined {
  return ads.find((a) => a.placement === placement);
}
