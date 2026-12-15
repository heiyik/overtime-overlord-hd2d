import { Locale } from '../data/types';
import { en } from './en';
import { Translations } from './types';
import { zhTW } from './zh-TW';

const DICTIONARIES: Record<Locale, Translations> = {
  'zh-TW': zhTW,
  en,
};

export function getTranslations(locale: Locale): Translations {
  return DICTIONARIES[locale] ?? zhTW;
}

export type { Translations };
