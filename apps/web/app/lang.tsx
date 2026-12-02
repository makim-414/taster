'use client';

// The home page's language. English is the default and what the server renders; Korean is picked when the browser's
// first language is Korean. The EN | KO toggle overrides both and is remembered in this browser (localStorage key
// taster-lang, read and written inside try/catch, so the toggle still works for the visit when storage is blocked).
// ?lang=en or ?lang=ko in the address wins for that visit without being remembered, so a link can carry a language.
// While a page with this provider is open it sets the lang attribute of the document, and gives it back to the
// layout's Korean on the way out, since the other pages are still Korean only.
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

export type Lang = 'en' | 'ko';
const KEY = 'taster-lang';
const Ctx = createContext<{ lang: Lang; setLang: (lang: Lang) => void }>({ lang: 'en', setLang: () => {} });

function initialLang(): Lang {
  const asked = new URLSearchParams(location.search).get('lang');
  if (asked === 'en' || asked === 'ko') return asked;
  try {
    const kept = localStorage.getItem(KEY);
    if (kept === 'en' || kept === 'ko') return kept;
  } catch { /* storage blocked: fall back to the browser's language */ }
  return /^ko\b/i.test(navigator.languages?.[0] || navigator.language || '') ? 'ko' : 'en';
}

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setState] = useState<Lang>('en');
  useEffect(() => setState(initialLang()), []);
  useEffect(() => {
    const root = document.documentElement;
    const before = root.lang;
    root.lang = lang;
    return () => { root.lang = before || 'ko'; };
  }, [lang]);
  const setLang = useCallback((next: Lang) => {
    setState(next);
    try { localStorage.setItem(KEY, next); } catch { /* see above */ }
  }, []);
  return <Ctx.Provider value={{ lang, setLang }}>{children}</Ctx.Provider>;
}

export const useLang = () => useContext(Ctx);

/** Picks the string for the current language from an { en, ko } pair. */
export function useT() {
  const { lang } = useLang();
  return <T,>(pair: { en: T; ko: T }): T => pair[lang];
}

export function LangToggle() {
  const { lang, setLang } = useLang();
  return (
    <div className="lang-toggle" role="group" aria-label={lang === 'ko' ? '언어' : 'Language'}>
      <button type="button" lang="en" aria-pressed={lang === 'en'} onClick={() => setLang('en')}>
        EN
      </button>
      <span aria-hidden="true">|</span>
      <button type="button" lang="ko" aria-pressed={lang === 'ko'} onClick={() => setLang('ko')}>
        KO
      </button>
    </div>
  );
}
