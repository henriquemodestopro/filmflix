import 'server-only';
import { unstable_cache } from 'next/cache';
import { getPublicSupabase } from '@/lib/supabase/server';

export interface SeoOverride {
  metaTitle: string | null;
  metaDescription: string | null;
  canonicalUrl: string | null;
  noindex: boolean | null;
  nofollow: boolean | null;
  ogImage: string | null;
}

/**
 * Overrides manuais do módulo SEO (tabela seo_metadata), por entidade e região.
 * entity: 'movie' | 'tv' | 'genre' | 'provider' | 'article' | 'page'
 */
export const getSeoOverride = unstable_cache(
  async (entityType: string, entityKey: string, region: string): Promise<SeoOverride | null> => {
    const sb = getPublicSupabase();
    if (!sb) return null;
    const { data } = await sb
      .from('seo_metadata')
      .select('meta_title,meta_description,canonical_url,noindex,nofollow,og_image,region')
      .eq('entity_type', entityType)
      .eq('entity_key', entityKey)
      .in('region', [region, '*'])
      .order('region', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!data) return null;
    return {
      metaTitle: data.meta_title,
      metaDescription: data.meta_description,
      canonicalUrl: data.canonical_url,
      noindex: data.noindex,
      nofollow: data.nofollow,
      ogImage: data.og_image,
    };
  },
  ['seo-override'],
  { revalidate: 600, tags: ['seo'] },
);

/** Redirecionamentos 301 gerenciados (slugs antigos). */
export const getRedirect = unstable_cache(
  async (path: string): Promise<{ to: string; status: 301 | 308 } | null> => {
    const sb = getPublicSupabase();
    if (!sb) return null;
    const { data } = await sb.from('seo_redirects').select('to_path,status_code').eq('from_path', path).eq('active', true).maybeSingle();
    if (!data || data.to_path === path) return null;
    return { to: data.to_path, status: data.status_code === 308 ? 308 : 301 };
  },
  ['seo-redirect'],
  { revalidate: 300, tags: ['seo'] },
);
