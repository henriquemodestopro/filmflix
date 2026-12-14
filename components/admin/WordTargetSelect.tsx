'use client';
import { DEFAULT_TARGET_WORDS, WORD_TARGETS } from '@/services/ai/article-formats';

const NOTE: Partial<Record<number, string>> = { 800: 'curto', 1500: 'recomendado', 2500: 'aprofundado', 3500: 'completo' };

/** Escolha do tamanho do artigo (palavras no corpo) para os geradores com IA. */
export function WordTargetSelect({ value, onChange, name, className = '' }: { value: number; onChange: (n: number) => void; name?: string; className?: string }) {
  return (
    <label className={`block text-sm ${className}`}>
      <span className="mb-1 block font-semibold">Tamanho do artigo</span>
      <select name={name} className="input" value={value} onChange={(e) => onChange(Number(e.target.value) || DEFAULT_TARGET_WORDS)}>
        {WORD_TARGETS.map((n) => (
          <option key={n} value={n}>
            {n.toLocaleString('pt-BR')} palavras{NOTE[n] ? ` (${NOTE[n]})` : ''}
          </option>
        ))}
      </select>
      <span className="mt-1 block text-xs text-muted">
        O AdSense não exige um mínimo de palavras: avalia se o texto é original e útil. 1.500 palavras é o ponto mais seguro; 2.500 e 3.500 levam de 2 a 3 minutos para escrever.
        Textos longos demais para os poucos dados de um título tendem a ficar repetitivos.
      </span>
    </label>
  );
}
