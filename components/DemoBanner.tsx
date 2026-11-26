import { FlaskConical } from 'lucide-react';

export function DemoBanner({ text }: { text: string }) {
  return (
    <div role="note" className="border-b border-yellow-700/50 bg-yellow-950/60 text-yellow-100">
      <p className="container-ff flex items-center gap-2 py-2 text-xs md:text-sm">
        <FlaskConical className="size-4 shrink-0" aria-hidden /> {text}
      </p>
    </div>
  );
}
