import { i18n } from '@lingui/core';
import { I18nProvider } from '@lingui/react';
import { LoadingOverlay, Text } from '@mantine/core';
import { type JSX, useEffect, useRef, useState } from 'react';

import { useStoredTableState } from '@lib/states/StoredTableState';
import { useShallow } from 'zustand/react/shallow';
import { api } from '../App';
import { markLocaleReady } from '../functions/localeReady';
import { useLocalState } from '../states/LocalState';
import { useServerApiState } from '../states/ServerApiState';
import { fetchGlobalStates } from '../states/states';

export const defaultLocale = 'en';

/*
 * Aliases mapping common locale codes to the matching translation catalog name.
 * Django uses (for example) 'zh-hans' as the language code, while the frontend
 * translation catalogs are named 'zh_Hans'
 */
const LOCALE_ALIASES: Record<string, string> = {
  'zh-cn': 'zh_Hans',
  'zh-sg': 'zh_Hans',
  'zh-hans': 'zh_Hans',
  'zh-tw': 'zh_Hant',
  'zh-hk': 'zh_Hant',
  'zh-mo': 'zh_Hant',
  'zh-hant': 'zh_Hant'
};

/*
 * Resolve a locale identifier (e.g. 'zh-hans', 'zh_Hans', 'en-US') to a
 * translation catalog name from getSupportedLanguages().
 */
export function resolveCatalogLocale(
  locale: string | null | undefined
): string | null {
  if (!locale) return null;

  const normalized = locale.replaceAll('_', '-').toLowerCase();

  if (LOCALE_ALIASES[normalized]) {
    return LOCALE_ALIASES[normalized];
  }

  const supported = Object.keys(getSupportedLanguages());

  const exact = supported.find(
    (key) => key.replaceAll('_', '-').toLowerCase() === normalized
  );

  if (exact) return exact;

  const base = normalized.split('-')[0];

  return supported.find((key) => key.toLowerCase() === base) ?? null;
}

/*
 * Function which returns a record of supported languages.
 * Note that this is not a constant, as it is used in the LanguageSelect component
 */
export const getSupportedLanguages = (): Record<string, string> => {
  return {
    ar: 'العربية',
    bg: 'Български',
    ca: 'Català',
    cs: 'Čeština',
    da: 'Dansk',
    de: 'Deutsch',
    el: 'Ελληνικά',
    en: 'English',
    es: 'Español',
    es_MX: 'Español (México)',
    et: 'Eesti',
    fa: 'فارسی',
    fi: 'Suomi',
    fr: 'Français',
    he: 'עברית',
    hi: 'हिन्दी',
    hu: 'Magyar',
    it: 'Italiano',
    ja: '日本語',
    ko: '한국어',
    lt: 'Lietuvių',
    lv: 'Latviešu',
    nl: 'Nederlands',
    no: 'Norsk',
    pl: 'Polski',
    pt: 'Português',
    pt_BR: 'Português (Brasil)',
    ro: 'Română',
    ru: 'Русский',
    sk: 'Slovenčina',
    sl: 'Slovenščina',
    sr: 'Српски',
    sv: 'Svenska',
    th: 'ไทย',
    tr: 'Türkçe',
    uk: 'Українська',
    vi: 'Tiếng Việt',
    zh_Hans: '中文（简体）',
    zh_Hant: '中文（繁體）'
  };
};

export function LanguageContext({
  children
}: Readonly<{ children: JSX.Element }>) {
  const [language] = useLocalState(useShallow((state) => [state.language]));
  const [server] = useServerApiState(useShallow((state) => [state.server]));

  const [activeLocale, setActiveLocale] = useState<string | null>(null);

  useEffect(() => {
    // Update the locale based on prioritization:
    // 1. Locally selected locale
    // 2. Server default locale
    // 3. English (fallback)

    const locale: string =
      resolveCatalogLocale(language) ||
      resolveCatalogLocale(server.default_locale) ||
      defaultLocale;

    if (locale != activeLocale) {
      setActiveLocale(locale);
      activateLocale(locale);
    }
  }, [activeLocale, language, server.default_locale]);

  const [loadedState, setLoadedState] = useState<
    'loading' | 'loaded' | 'error'
  >('loading');
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;

    // Resolve the active language, falling back to the server default language
    const lang: string =
      resolveCatalogLocale(language) ||
      resolveCatalogLocale(server.default_locale) ||
      defaultLocale;

    activateLocale(lang)
      .then(() => {
        if (isMounted.current) setLoadedState('loaded');

        /*
         * Configure the default Accept-Language header for all requests.
         * - Locally selected locale
         * - Server default locale
         * - en-us (backup)
         */
        const locales: (string | undefined)[] = [];

        if (!!lang && lang != 'pseudo-LOCALE') {
          locales.push(lang);
        }

        if (!!server.default_locale) {
          locales.push(server.default_locale);
        }

        if (locales.indexOf('en-us') < 0) {
          locales.push('en-us');
        }

        // Ensure that the locales are properly formatted and deduplicated
        const new_locales = Array.from(
          new Set(
            locales.map((locale) =>
              locale?.replaceAll('_', '-').toLowerCase()
            )
          )
        ).join(', ');

        if (new_locales == api.defaults.headers.common['Accept-Language']) {
          return;
        }

        // Update default Accept-Language headers
        api.defaults.headers.common['Accept-Language'] = new_locales;

        // Reload server state (and refresh status codes). Forced: the
        // Accept-Language header actually changed (initial set, or a real
        // locale change), so this must not be skipped by the "already
        // fetched" guard even if another caller already fetched once.
        fetchGlobalStates(true);

        // Clear out cached table column names
        useStoredTableState.getState().clearTableColumnNames();
      })
      /* istanbul ignore next */
      .catch((err) => {
        console.error('ERR: Failed loading translations', err);
        if (isMounted.current) setLoadedState('error');
      });

    return () => {
      isMounted.current = false;
    };
  }, [language, server.default_locale]);

  if (loadedState === 'loading') {
    return <LoadingOverlay visible={true} />;
  }

  /* istanbul ignore next */
  if (loadedState === 'error') {
    return (
      <Text>
        An error occurred while loading translations, see browser console for
        details.
      </Text>
    );
  }

  // only render the i18n Provider if the locales are fully activated, otherwise we end
  // up with an error in the browser console
  return <I18nProvider i18n={i18n}>{children}</I18nProvider>;
}

// This function is used to determine the locale to activate based on the prioritization rules.
export function getPriorityLocale(): string {
  const serverDefault = useServerApiState.getState().server.default_locale;
  const userDefault = useLocalState.getState().language;

  return userDefault || serverDefault || defaultLocale;
}

export async function activateLocale(locale: string | null) {
  if (!locale) {
    locale = getPriorityLocale();
  }

  // Resolve the locale to a supported translation catalog
  // (e.g. Django's 'zh-hans' maps to the 'zh_Hans' catalog)
  const catalogLocale = resolveCatalogLocale(locale) || defaultLocale;

  try {
    const { messages } = await import(
      `../locales/${catalogLocale}/messages.ts`
    );
    i18n.load(catalogLocale, messages);
    i18n.activate(catalogLocale);
    markLocaleReady();
  } catch (err) {
    console.error(`Failed to load locale ${locale}:`, err);
  }
}
