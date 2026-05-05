import { useState, useEffect } from 'react';

type Language = 'en' | 'zh';

export function useLanguage() {
  const [language, setLanguage] = useState<Language>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('travel-viz-language');
      if (saved === 'zh' || saved === 'en') {
        return saved;
      }
    }
    return 'en';
  });

  useEffect(() => {
    localStorage.setItem('travel-viz-language', language);
  }, [language]);

  return { language, setLanguage };
}
