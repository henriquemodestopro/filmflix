/** Prévia ILUSTRATIVA de resultado de busca (o Google pode reescrever título/descrição). */
export function GoogleSearchPreview({ title, description, url }: { title: string; description: string; url: string }) {
  const t = title.length > 60 ? `${title.slice(0, 57)}…` : title;
  const d = description.length > 160 ? `${description.slice(0, 157)}…` : description;
  let crumbs = url;
  try {
    const u = new URL(url);
    crumbs = `${u.host} › ${u.pathname.split('/').filter(Boolean).join(' › ')}`;
  } catch {
    /* url relativa */
  }
  return (
    <figure className="rounded-xl bg-white p-4 font-[arial,sans-serif] text-left" aria-label="Prévia ilustrativa do Google">
      <p className="truncate text-xs text-[#202124]">{crumbs}</p>
      <p className="mt-1 truncate text-xl leading-snug text-[#1a0dab]">{t || 'Título da página'}</p>
      <p className="mt-1 line-clamp-2 text-sm text-[#4d5156]">{d || 'Meta description…'}</p>
      <figcaption className="mt-2 text-[10px] uppercase tracking-wide text-zinc-500">Prévia ilustrativa — não representa exatamente o Google</figcaption>
    </figure>
  );
}
