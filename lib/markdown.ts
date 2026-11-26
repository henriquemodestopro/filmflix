import { marked } from 'marked';
import sanitizeHtml from 'sanitize-html';

/**
 * Markdown → HTML sanitizado (allowlist). Remove scripts, handlers on*, iframes
 * fora do YouTube nocookie e URLs javascript:. Links externos recebem
 * rel="noopener noreferrer" e abrem em nova aba.
 */
export function renderMarkdown(md: string, siteHost?: string): string {
  const raw = marked.parse(md, { async: false, gfm: true, breaks: false }) as string;
  return sanitizeHtml(raw, {
    allowedTags: [
      'h2', 'h3', 'h4', 'p', 'br', 'hr', 'strong', 'em', 'b', 'i', 'u', 's', 'blockquote', 'ul', 'ol', 'li',
      'a', 'img', 'figure', 'figcaption', 'code', 'pre', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'iframe',
    ],
    allowedAttributes: {
      a: ['href', 'title', 'rel', 'target'],
      img: ['src', 'alt', 'title', 'width', 'height', 'loading'],
      iframe: ['src', 'title', 'allow', 'allowfullscreen', 'width', 'height'],
      th: ['align'],
      td: ['align'],
    },
    allowedSchemes: ['https', 'mailto'],
    allowedSchemesByTag: { img: ['https'] },
    allowProtocolRelative: false,
    allowedIframeHostnames: ['www.youtube-nocookie.com'],
    transformTags: {
      a: (tagName, attribs) => {
        const href = attribs.href ?? '';
        const internal = href.startsWith('/') || (siteHost ? href.includes(siteHost) : false);
        return {
          tagName,
          attribs: internal ? { href } : { ...attribs, href, rel: attribs.rel?.includes('sponsored') ? 'sponsored noopener noreferrer' : 'noopener noreferrer', target: '_blank' },
        };
      },
      img: (tagName, attribs) => ({ tagName, attribs: { ...attribs, loading: 'lazy', alt: attribs.alt ?? '' } }),
    },
  });
}
