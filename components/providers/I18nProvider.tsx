'use client';
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import type { Locale, RegionKey } from '@/config/regions';
import { createTranslator, type Messages, type TranslateFn } from '@/lib/i18n';

interface I18nValue {
  locale: Locale;
  region: RegionKey;
  t: TranslateFn;
}

const Ctx = createContext<I18nValue | null>(null);

export function I18nProvider({ locale, region, messages, children }: { locale: Locale; region: RegionKey; messages: Messages; children: ReactNode }) {
  const value = useMemo(() => ({ locale, region, t: createTranslator(messages) }), [locale, region, messages]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n(): I18nValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useI18n outside I18nProvider');
  return v;
}
