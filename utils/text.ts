/** Remove acentos e normaliza para comparação/busca ("Ação" → "acao"). */
export function normalizeText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** Slug ASCII seguro para URL ("O Poderoso Chefão" → "o-poderoso-chefao"). */
export function slugify(input: string, maxLength = 80): string {
  const s = normalizeText(input)
    .replace(/&/g, ' e ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return s.slice(0, maxLength).replace(/-+$/g, '') || 'titulo';
}

/** Slug de título com ID real no fim: "interestelar-157336". */
export function titleSlug(title: string, id: number): string {
  return `${slugify(title)}-${id}`;
}

/** Extrai o ID numérico do fim do slug. Retorna null se inválido. */
export function parseSlugId(slug: string): { id: number; base: string } | null {
  const m = /^(?:(.*)-)?(\d{1,10})$/.exec(slug);
  if (!m) return null;
  const id = Number(m[2]);
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  return { id, base: m[1] ?? '' };
}

export function truncate(input: string, max: number): string {
  if (input.length <= max) return input;
  const cut = input.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

/** Escapa texto para XML (sitemaps). */
export function escapeXml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}
