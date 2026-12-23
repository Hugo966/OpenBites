import { useEffect, useLayoutEffect, useRef } from 'react'
import { DAY_TOLERANCE, dayRange, isFreeDay, mealOptions, mealRange, type Range, rangeWithinTolerance } from '../core/macros'
import type { DayType, FoodMap, Item, Menu } from '../core/types'
import { r0, thousands } from '../format'
import { useT } from '../i18n'
import { Icon } from '../ui'

// The whole menu on one screen, read-only, sized to fit: made to be photographed with a phone
export function MenuSheet({ menu, foods, dayTypes, onClose }: {
  menu: Menu
  foods: FoodMap
  dayTypes: Record<string, DayType>
  onClose: () => void
}) {
  const { t } = useT()
  const ref = useRef<HTMLDivElement>(null)

  // Largest font size at which nothing overflows the screen
  useLayoutEffect(() => {
    const el = ref.current!
    const fit = () => {
      let lo = 6, hi = 22
      while (hi - lo > 0.25) {
        const mid = (lo + hi) / 2
        el.style.fontSize = `${mid}px`
        if (el.scrollHeight <= el.clientHeight && el.scrollWidth <= el.clientWidth) lo = mid
        else hi = mid
      }
      el.style.fontSize = `${lo}px`
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [menu, foods])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const span = (a: number, b: number, f: (n: number) => number | string = r0) => (Math.abs(b - a) > 0.5 ? `${f(a)}–${f(b)}` : `${f(a)}`)
  const macros = ({ min, max }: Range) =>
    `P ${span(min.protein, max.protein)} · HC ${span(min.carbs, max.carbs)} · G ${span(min.fat, max.fat)}`
  const line = (it: Item) => {
    const f = foods[it.foodId]
    const units = !!f?.gramsPerUnit && !it.inGrams
    return <li key={it.foodId + it.amount}><b>{it.amount}{units ? ` ${t.unit}` : ' g'}</b> {f?.name ?? t.deletedFood}</li>
  }
  // A row nobody uses on any day is left out
  const rows = menu.mealNames.map((name, i) => ({ name, i }))
    .filter(({ i }) => menu.days.some(d => d.meals[i]?.free || mealOptions(d.meals[i] ?? { items: [] }).some(o => o.length)))

  return (
    <div className="sheet-view" ref={ref}>
      <button className="icon-btn sheet-close" onClick={onClose} aria-label={t.close}><Icon n="close" /></button>
      <table>
        <thead>
          <tr>
            <th className="sheet-name">{menu.name}</th>
            {menu.days.map((d, di) => {
              const r = dayRange(foods, d)
              const goal = dayTypes[d.dayTypeId ?? '']?.goal
              const ok = goal && !isFreeDay(d) && rangeWithinTolerance(r, goal, DAY_TOLERANCE)
              return (
                <th key={di}>
                  <div className="sheet-day">{d.name}</div>
                  {d.meals.every(m => m.free || !mealOptions(m).some(o => o.length))
                    ? <div className="sheet-kcal">{t.freeDay[0].toUpperCase() + t.freeDay.slice(1)}</div>
                    : <>
                      <div className="sheet-kcal">{span(r.min.kcal, r.max.kcal, thousands)} kcal{goal && !isFreeDay(d) && <> / {thousands(goal.kcal)}{ok && ' ✓'}</>}</div>
                      <div className="sheet-macros">{macros(r)}</div>
                    </>}
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ name, i }) => (
            <tr key={i}>
              <th scope="row">{name}</th>
              {menu.days.map((d, di) => {
                const meal = d.meals[i] ?? { items: [] }
                if (meal.free) return <td key={di} className="sheet-free">{t.freeMeal}</td>
                const options = mealOptions(meal).filter(o => o.length)
                if (!options.length) return <td key={di} />
                const r = mealRange(foods, meal)
                return (
                  <td key={di}>
                    {options.map((items, o) => (
                      <div key={o} className={options.length > 1 ? 'sheet-option' : ''}>
                        {options.length > 1 && <span className="sheet-tag">{String.fromCharCode(65 + o)}</span>}
                        <ul>{items.map(line)}</ul>
                      </div>
                    ))}
                    <div className="sheet-total">{span(r.min.kcal, r.max.kcal)} kcal · {macros(r)}</div>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
