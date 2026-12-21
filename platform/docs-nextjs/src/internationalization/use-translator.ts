'use client';

import { useMemo } from 'react';
import { createTranslator, FALLBACK_LOCALE, getCatalog, type PlatformStringKey } from '@platform/i18n';
import { useLocale } from '@/context/locale';

export function useTranslator() {
  const { locale } = useLocale();
  return useMemo(
    () => createTranslator<PlatformStringKey>(locale, getCatalog(locale), getCatalog(FALLBACK_LOCALE)),
    [locale],
  );
}
