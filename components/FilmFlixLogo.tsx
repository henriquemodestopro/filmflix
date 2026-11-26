import Image from 'next/image';

/** Logo tipográfico original: símbolo F/play + "Film" (branco) "Flix" (vermelho). */
export function FilmFlixMark({ className = 'size-8', variant = 'dark' }: { className?: string; variant?: 'dark' | 'light' }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" focusable="false">
      <rect width="32" height="32" rx="7" fill="#E50914" />
      <path d="M9 7h14v4H13v3.2L21.5 18 13 21.8V25H9z" fill={variant === 'dark' ? '#FFFFFF' : '#FFFFFF'} />
    </svg>
  );
}

/** Logo oficial da marca (public/brand/logo.png, 2172×724). */
export function FilmFlixLogo({ className = '', priority = false }: { className?: string; priority?: boolean }) {
  return (
    <span className={`inline-flex items-center ${className}`}>
      <Image
        src="/brand/logo.png"
        alt="FilmFlix — Descubra onde assistir"
        width={2172}
        height={724}
        priority={priority}
        sizes="180px"
        className="h-11 w-auto sm:h-12"
      />
    </span>
  );
}
