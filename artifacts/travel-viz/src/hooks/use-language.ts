import { useState, useEffect } from 'react';
import {
  DEFAULT_LANGUAGE,
  isSupportedLanguage,
  isRtl,
  type LanguageCode,
} from '@/lib/languages';

const STORAGE_KEY = 'travel-viz-language';

export type Language = LanguageCode;

export function useLanguage() {
  const [language, setLanguage] = useState<Language>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (isSupportedLanguage(saved)) {
        return saved;
      }
    }
    return DEFAULT_LANGUAGE;
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, language);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language;
      document.documentElement.dir = isRtl(language) ? 'rtl' : 'ltr';
    }
  }, [language]);

  return { language, setLanguage };
}
