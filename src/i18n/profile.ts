import { useCallback } from 'react';
import { LANG_OPTIONS, useI18n, type AppLang } from '../lib/i18n';
import fr from './fr.json';
import en from './en.json';
import kg from './kg.json';
import sw from './sw.json';
import ln from './ln.json';
import lua from './lua.json';

export type ProfileLang = AppLang;

export const PROFILE_LANG_OPTIONS: Array<{ code: ProfileLang; short: string; label: string }> =
  LANG_OPTIONS.map((opt) => ({ code: opt.code, short: opt.short, label: opt.label }));

type JsonNode = { [key: string]: string | JsonNode };

const PROFILE_DICTS: Record<AppLang, JsonNode> = {
  fr: fr as JsonNode,
  en: en as JsonNode,
  kg: kg as JsonNode,
  sw: sw as JsonNode,
  ln: ln as JsonNode,
  lua: lua as JsonNode,
};

function resolveKey(dict: JsonNode, keyPath: string): string | undefined {
  const parts = keyPath.split('.');
  let current: string | JsonNode | undefined = dict;
  for (const part of parts) {
    if (current && typeof current === 'object' && part in current) {
      current = current[part];
    } else {
      return undefined;
    }
  }
  return typeof current === 'string' && current.trim().length > 0 ? current : undefined;
}

export function getProfileText(
  lang: string,
  keyPath: string,
  vars?: Record<string, string | number>
): string {
  const normalized: AppLang = lang in PROFILE_DICTS ? (lang as AppLang) : 'fr';
  const raw =
    resolveKey(PROFILE_DICTS[normalized], keyPath) ??
    resolveKey(PROFILE_DICTS.fr, keyPath) ??
    keyPath;

  if (!vars) return raw;
  return raw.replace(/\{(\w+)\}/g, (_match, k) =>
    Object.prototype.hasOwnProperty.call(vars, k) ? String(vars[k]) : `{${k}}`
  );
}

export function useProfileI18n() {
  const { lang, setLang } = useI18n();

  const tp = useCallback(
    (keyPath: string, vars?: Record<string, string | number>) =>
      getProfileText(lang, keyPath, vars),
    [lang]
  );

  const setProfileLang = useCallback(
    (next: ProfileLang) => {
      setLang(next);
    },
    [setLang]
  );

  return { lang, rawLang: lang, setProfileLang, tp };
}
