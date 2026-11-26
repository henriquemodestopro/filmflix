'use client';
import { useConsent } from '@/components/providers/ConsentProvider';

export function CookieSettingsButton({ label }: { label: string }) {
  const { openSettings } = useConsent();
  return (
    <button type="button" onClick={openSettings} className="mt-4 text-sm text-muted underline hover:text-white">
      {label}
    </button>
  );
}
