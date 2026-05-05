export const SUPPORTED_LANGUAGES = [
  { code: "en", label: "English", rtl: false },
  { code: "zh", label: "中文", rtl: false },
  { code: "es", label: "Español", rtl: false },
  { code: "fr", label: "Français", rtl: false },
  { code: "de", label: "Deutsch", rtl: false },
  { code: "ja", label: "日本語", rtl: false },
  { code: "ko", label: "한국어", rtl: false },
  { code: "pt", label: "Português", rtl: false },
  { code: "it", label: "Italiano", rtl: false },
  { code: "ar", label: "العربية", rtl: true },
] as const;

export type LanguageCode = (typeof SUPPORTED_LANGUAGES)[number]["code"];

export const LANGUAGE_CODES = SUPPORTED_LANGUAGES.map((l) => l.code) as LanguageCode[];

export const DEFAULT_LANGUAGE: LanguageCode = "en";

export function isSupportedLanguage(value: unknown): value is LanguageCode {
  return typeof value === "string" && (LANGUAGE_CODES as string[]).includes(value);
}

export function isRtl(code: LanguageCode): boolean {
  return SUPPORTED_LANGUAGES.find((l) => l.code === code)?.rtl ?? false;
}
