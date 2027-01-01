import { useEffect, useState } from 'react'
import { birthday } from '../lib/birthday'
import { useLang } from '../lib/lang'

export function BirthdayCard() {
  const { t } = useLang()
  const [now, setNow] = useState(() => new Date())
  const [laughs, setLaughs] = useState(0) // 0 while there is no reply on screen
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  const left = birthday(now)
  if (!left) return null
  return (
    <section className="rounded-2xl bg-linear-to-br from-indigo-500 via-violet-500 to-fuchsia-500 p-5 text-center text-white shadow-lg">
      <p className="text-4xl motion-safe:animate-bounce" aria-hidden="true">
        {left.today ? '🎉' : '🎂'}
      </p>
      <h2 className="mt-2 font-serif text-xl font-bold">{left.today ? t.birthdayToday : t.birthdaySoon}</h2>
      {!left.today && (
        <div className="mt-3 grid grid-cols-4 gap-2" role="timer">
          {[left.days, left.hours, left.minutes, left.seconds].map((value, i) => (
            <div key={i} className="rounded-xl bg-white/20 py-2">
              <div className="font-serif text-2xl font-bold tabular-nums">{String(value).padStart(2, '0')}</div>
              <div className="text-xs">{t.timeUnits[i]}</div>
            </div>
          ))}
        </div>
      )}
      <p className="mt-3 text-sm">{left.today ? t.birthdayTodayJoke : t.birthdayJoke}</p>
      <button
        className="mt-3 rounded-full bg-white/20 px-4 py-1 text-3xl transition hover:bg-white/30 active:scale-125"
        onClick={() => setLaughs((n) => n + 1)}
        aria-label={t.laugh}
      >
        😂
      </button>
      {/* Always there, so screen readers hear the reply when it appears. */}
      <p role="status" className="min-h-7 font-serif text-lg font-bold">
        {laughs > 0 && (
          // The key starts the fade again on every tap.
          <span key={laughs} className="inline-block animate-fade-away" onAnimationEnd={() => setLaughs(0)}>
            {t.laughReply}
          </span>
        )}
      </p>
    </section>
  )
}
