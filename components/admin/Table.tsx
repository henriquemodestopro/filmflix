import type { ReactNode } from 'react';

export function Table({ head, rows, empty = 'Sem registros.' }: { head: string[]; rows: (string | number | null | ReactNode)[][]; empty?: string }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-line">
      <table className="w-full text-left text-sm">
        <thead className="bg-bg-2 text-xs uppercase tracking-wide text-muted">
          <tr>{head.map((h) => <th key={h} scope="col" className="px-3 py-2">{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr><td colSpan={head.length} className="px-3 py-6 text-center text-muted">{empty}</td></tr>
          ) : (
            rows.map((r, i) => (
              <tr key={i} className="border-t border-line">{r.map((c, j) => <td key={j} className="px-3 py-2 align-top">{c ?? '—'}</td>)}</tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
