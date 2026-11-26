/**
 * Configuração de marca e contato. Valores reais devem ser definidos pela
 * administração (tabela site_settings) — não inventamos CNPJ, endereço ou perfis.
 */
export const SITE = {
  name: 'FilmFlix',
  slogan: { 'pt-BR': 'Descubra onde assistir.', 'en-US': 'Find what to watch.' },
  /** Domínio pretendido (não confirmado). Use NEXT_PUBLIC_SITE_URL. */
  intendedDomain: 'filmflix.com',
  contactEmail: null as string | null,
  social: {} as Partial<Record<'instagram' | 'x' | 'tiktok' | 'youtube' | 'facebook', string>>,
  themeColor: '#09090B',
  accentColor: '#E50914',
};
