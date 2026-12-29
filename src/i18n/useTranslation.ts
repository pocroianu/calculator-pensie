import { useSyncExternalStore } from 'preact/compat';
import { useMemo } from 'preact/hooks';
import i18n from './config';

function subscribe(notify: () => void) {
  i18n.on('languageChanged', notify);
  return () => { i18n.off('languageChanged', notify); };
}

export function useTranslation() {
  const language = useSyncExternalStore(subscribe, () => i18n.language);
  const t = useMemo(() => {
    const translate = i18n.getFixedT(language);
    return (key: string, params: Record<string, unknown> | string = {}) =>
      translate(key, typeof params === 'string' ? { defaultValue: params } : params);
  }, [language]);
  return { t, i18n };
}
