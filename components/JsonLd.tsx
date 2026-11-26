const LS = String.fromCharCode(0x2028);
const PS = String.fromCharCode(0x2029);

/** JSON-LD seguro: escapa "<" e separadores de linha para impedir quebra do <script> (XSS). */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c').split(LS).join('\\u2028').split(PS).join('\\u2029');
}

export function JsonLd({ data }: { data: unknown }) {
  if (!data) return null;
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }} />;
}
