import Image from 'next/image';
import { Film } from 'lucide-react';
import { skipOptimization, tmdbImage, type PosterSize } from '@/lib/images';

/** Pôster 2:3 otimizado com fallback acessível quando não há imagem. */
export function PosterImage({
  path,
  alt,
  size = 'w342',
  sizes = '(min-width:1024px) 15vw, (min-width:768px) 22vw, 45vw',
  priority = false,
  className = '',
}: {
  path: string | null;
  alt: string;
  size?: PosterSize;
  sizes?: string;
  priority?: boolean;
  className?: string;
}) {
  const src = tmdbImage(path, size);
  return (
    <div className={`relative aspect-[2/3] w-full overflow-hidden rounded-[var(--radius-card)] bg-card ${className}`}>
      {src ? (
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          priority={priority}
          loading={priority ? undefined : 'lazy'}
          unoptimized={skipOptimization(src)}
          className="object-cover"
        />
      ) : (
        <div className="absolute inset-0 grid place-items-center p-3 text-center text-xs text-muted" role="img" aria-label={alt}>
          <Film className="mb-1 size-6" aria-hidden />
        </div>
      )}
    </div>
  );
}
