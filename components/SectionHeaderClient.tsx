'use client';
export function SectionHeaderClient({ title, note, id }: { title: string; note?: string; id?: string }) {
  return (
    <div className="mb-4">
      <h2 id={id} className="section-title">{title}</h2>
      {note && <p className="mt-1 max-w-2xl text-xs text-muted">{note}</p>}
    </div>
  );
}
