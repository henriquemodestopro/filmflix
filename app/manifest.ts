import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'FilmFlix — Find what to watch',
    short_name: 'FilmFlix',
    description: 'Descubra onde assistir filmes e séries legalmente. Find where to watch movies and TV shows legally.',
    start_url: '/?source=pwa',
    scope: '/',
    display: 'standalone',
    background_color: '#09090B',
    theme_color: '#09090B',
    orientation: 'portrait-primary',
    categories: ['entertainment', 'movies', 'lifestyle'],
    icons: [
      { src: '/brand/filmflix-icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/brand/filmflix-icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/brand/filmflix-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
