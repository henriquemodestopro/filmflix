'use client';
import { Share2 } from 'lucide-react';
import { useState } from 'react';
import { useI18n } from '@/components/providers/I18nProvider';
import { track } from '@/lib/analytics';

export function ShareButton({ title, url }: { title: string; url: string }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const share = async () => {
    track('share', { method: typeof navigator.share === 'function' ? 'native' : 'copy', content_type: 'title' });
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({ title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* cancelado */
    }
  };
  return (
    <button type="button" onClick={share} className="btn btn-ghost">
      <Share2 className="size-4" aria-hidden /> {copied ? t('common.copied') : t('common.share')}
      <span className="sr-only" aria-live="polite">{copied ? t('common.copied') : ''}</span>
    </button>
  );
}
