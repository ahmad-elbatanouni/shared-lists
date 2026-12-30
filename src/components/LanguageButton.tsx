import { toggleLang, useLang } from '../lib/lang'

export function LanguageButton() {
  const { lang, t } = useLang()
  return (
    <button type="button" className="btn-ghost py-1" onClick={toggleLang} lang={lang === 'ar' ? 'en' : 'ar'}>
      {t.switchLanguage}
    </button>
  )
}
