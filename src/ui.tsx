import type { Macros } from './core/types'
import { r1 } from './format'
import { setLang, useT } from './i18n'
import { setTheme, useTheme } from './theme'

const ICONS = {
  menu: 'M4 5h16M4 12h16M4 19h10',
  foods: 'M12 3c-4 0-7 3.5-7 8 0 5 3.5 10 7 10s7-5 7-10c0-4.5-3-8-7-8zM12 3c0-1 .5-2 2-2',
  goals: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01',
  plus: 'M12 5v14M5 12h14',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-5-5',
  close: 'M6 6l12 12M18 6L6 18',
  adjust: 'M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1M15 4v4M9 10v4M17 16v4',
  cart: 'M3 4h2l2.5 11h11L21 7H6.5M9 20h.01M18 20h.01',
  grid: 'M4 4h16v16H4zM4 10h16M4 15h16M10 4v16M15 4v16',
  copy: 'M9 9h10v10H9zM5 15V5h10',
  paste: 'M9 4h6v3H9zM9 6H7a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-2M12 11v6M9 14l3 3 3-3',
  cheat: 'M4 10.5C4 6.9 7.6 5 12 5s8 1.9 8 5.5M3.5 10.5h17M4 14h16M4.5 17.5h15c0 2-1.6 3.5-3.5 3.5h-8c-1.9 0-3.5-1.5-3.5-3.5z',
  up: 'M18 15l-6-6-6 6',
  down: 'M6 9l6 6 6-6',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  logout: 'M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H3',
  globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3z',
  sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 2v2M12 20v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M2 12h2M20 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
  moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z',
}

export function Icon({ n, size = 22 }: { n: keyof typeof ICONS; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICONS[n]} />
    </svg>
  )
}

export function LangToggle({ className = '' }: { className?: string }) {
  const { t, lang } = useT()
  return (
    <button className={`lang-toggle ${className}`} aria-label={t.switchLabel} title={t.switchLabel}
      onClick={() => setLang(lang === 'es' ? 'en' : 'es')}>
      <Icon n="globe" /> <span>{t.switchToShort}</span>
    </button>
  )
}

export function ThemeToggle({ className = '' }: { className?: string }) {
  const { t } = useT()
  const theme = useTheme()
  const label = t.themeLabel[theme]
  return (
    <button className={`lang-toggle ${className}`} aria-label={label} title={label}
      onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
      <Icon n={theme === 'dark' ? 'sun' : 'moon'} /> <span>{t.theme}</span>
    </button>
  )
}

// Calorie split between protein, carbs and fat
export function MacroBar({ m }: { m: Macros }) {
  const { t } = useT()
  const p = m.protein * 4, c = m.carbs * 4, f = m.fat * 9, total = p + c + f || 1
  return (
    <div className="macro-bar" role="img" aria-label={t.macroBarLabel(r1(m.protein), r1(m.carbs), r1(m.fat))}>
      {p > 0 && <span className="protein" style={{ width: `${(p / total) * 100}%` }} />}
      {c > 0 && <span className="carbs" style={{ width: `${(c / total) * 100}%` }} />}
      {f > 0 && <span className="fat" style={{ width: `${(f / total) * 100}%` }} />}
    </div>
  )
}

// `max`: with alternatives each macro spans a range, so both ends are shown
export function MacroChips({ m, max }: { m: Macros; max?: Macros }) {
  const { t } = useT()
  return (
    <div className="chips">
      {(['protein', 'carbs', 'fat'] as const).map(k => (
        <span key={k} className={`chip ${k}`}>
          <b>{max && max[k] - m[k] > 0.05 ? `${r1(m[k])}–${r1(max[k])}` : r1(m[k])}</b> {t.short[k]}
        </span>
      ))}
    </div>
  )
}
