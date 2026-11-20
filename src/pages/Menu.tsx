import { useEffect, useMemo, useRef, useState } from 'react'
import { DAY_TOLERANCE, dayTotal, dominantMacro, isFreeDay, itemMacros, labelMacros, MACROS, mealTotal, subtract, withinTolerance } from '../core/macros'
import { analyzePackages } from '../core/packages'
import type { DayType, Food, FoodMap, Macros, Meal, Menu } from '../core/types'
import { useObjects } from '../db'
import { r0, thousands } from '../format'
import { texts, useT } from '../i18n'
import { Icon, MacroChips } from '../ui'
import { Adjuster } from './Adjuster'
import { FoodDialog } from './Foods'
import { PackageWarnings, ShoppingDialog } from './Shopping'

const emptyMeals = (n: number): Meal[] => Array.from({ length: n }, () => ({ items: [] }))

// Default names are created in the current language; afterwards they're the user's own data
function newMenu(): Menu {
  const t = texts()
  return {
    id: crypto.randomUUID(), name: t.myMenu, mealNames: [...t.mealNames],
    days: t.dayNames.map(name => ({ name, meals: emptyMeals(t.mealNames.length) })),
  }
}

const storage = {
  get: (k: string) => { try { return localStorage.getItem(k) } catch { return null } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* no storage available */ } },
}

type Cell = { d: number; m: number } // day index, meal row index

export default function MenuPage() {
  const { t } = useT()
  const menus = useObjects<Menu>('menu')
  const foodList = useObjects<Food>('food')
  const dayTypes = useObjects<DayType>('dayType')
  const foods: FoodMap = useMemo(() => Object.fromEntries(foodList.items.map(f => [f.id, f])), [foodList.items])

  const [selectedId, setSelectedId] = useState(() => storage.get('menu'))
  const saved = menus.items.find(m => m.id === selectedId) ?? menus.items[0]
  // Local copy while editing; saved 600 ms after the last change
  const [draft, setDraft] = useState<Menu | null>(null)
  const menu = draft && draft.id === saved?.id ? draft : saved
  const pending = useRef<{ m: Menu; t: number } | null>(null)

  const [addTo, setAddTo] = useState<Cell | null>(null)
  const [newFood, setNewFood] = useState<Partial<Food> | null>(null)
  const [adjusting, setAdjusting] = useState<Cell | null>(null)
  const [shopping, setShopping] = useState(false)

  const saveNow = async (m: Menu) => {
    pending.current = null
    await menus.save(m)
    setDraft(d => (d === m ? null : d))
  }
  // Leaving the page doesn't lose the last edit
  useEffect(() => () => { if (pending.current) { clearTimeout(pending.current.t); menus.save(pending.current.m) } }, []) // eslint-disable-line react-hooks/exhaustive-deps

  function edit(f: (m: Menu) => void) {
    if (!menu) return
    const m = structuredClone(menu)
    f(m)
    setDraft(m)
    if (pending.current) clearTimeout(pending.current.t)
    pending.current = { m, t: window.setTimeout(() => saveNow(m), 600) }
  }

  function select(id: string) { setSelectedId(id); storage.set('menu', id) }
  async function create(m: Menu) { await menus.save(m); select(m.id) }

  function addFood(f: Food) {
    if (!addTo) return
    const { d, m: row } = addTo
    edit(m => { m.days[d].meals[row].items.push({ foodId: f.id, amount: f.gramsPerUnit ? 1 : 100 }) })
    setAddTo(null)
  }

  if (!menus.loaded) return null
  if (!menu) return (
    <div className="empty">
      <h1>{t.yourMenu}</h1>
      <p>{t.menuIntro}</p>
      <button className="primary" onClick={() => create(newMenu())}>{t.createFirstMenu}</button>
    </div>
  )

  const typesById = Object.fromEntries(dayTypes.items.map(dt => [dt.id, dt]))
  const packages = analyzePackages(foods, menu)
  const wasteful = new Set(packages.filter(p => p.wasted > 1).map(p => p.foodId))
  const regularDays = menu.days.filter(d => !isFreeDay(d))
  const average = regularDays.length ? regularDays.reduce((s, d) => s + dayTotal(foods, d).kcal, 0) / regularDays.length : 0

  return (
    <>
      <div className="menu-bar">
        <input className="menu-title" value={menu.name} aria-label={t.menuName}
          onChange={e => edit(m => { m.name = e.target.value })} />
        {menus.items.length > 1 && (
          <select value={menu.id} onChange={e => select(e.target.value)} aria-label={t.switchMenu}>
            {[...menus.items].sort((a, b) => a.name.localeCompare(b.name)).map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        )}
        <div className="menu-actions">
          <button className="secondary" onClick={() => setShopping(true)}><Icon n="cart" size={18} /> {t.shopping}</button>
          <button className="secondary" onClick={() => create(newMenu())}><Icon n="plus" size={18} /> {t.newMenu}</button>
          <button className="secondary" onClick={() => create({ ...structuredClone(menu), id: crypto.randomUUID(), name: t.copyOf(menu.name) })}><Icon n="copy" size={18} /> {t.duplicate}</button>
          <button className="icon-btn" aria-label={t.deleteMenu} onClick={async () => {
            if (confirm(t.confirmDeleteMenu(menu.name))) { setDraft(null); await menus.remove(menu.id) }
          }}><Icon n="trash" size={18} /></button>
        </div>
        <span className="muted save-state">{draft ? t.saving : t.saved}</span>
      </div>
      <p className="muted summary">{t.menuSummary(menu.days.length)}<b>{t.avgPerDay(thousands(average))}</b>{regularDays.length < menu.days.length && t.excludingFreeDays}</p>
      {menus.error && <p role="alert" className="error">{menus.error}</p>}
      <PackageWarnings usages={packages} foods={foods} days={menu.days.length} />

      <div className="grid-scroll">
        <table className="grid">
          <thead>
            <tr>
              <th className="corner" />
              {menu.days.map((day, d) => (
                <th key={d} scope="col">
                  <div className="day-header">
                    <div className="row">
                      <input className="day-name" value={day.name} aria-label={t.dayName}
                        onChange={e => edit(m => { m.days[d].name = e.target.value })} />
                      <button className="icon-btn mini" aria-label={t.duplicateX(day.name)}
                        onClick={() => edit(m => { m.days.splice(d + 1, 0, { ...structuredClone(m.days[d]), name: t.copyOf(m.days[d].name) }) })}><Icon n="copy" size={16} /></button>
                      <button className="icon-btn mini" aria-label={t.deleteX(day.name)}
                        onClick={() => confirm(t.confirmDelete(day.name)) && edit(m => { m.days.splice(d, 1) })}><Icon n="trash" size={16} /></button>
                    </div>
                    <select value={day.dayTypeId ?? ''} aria-label={t.dayType}
                      onChange={e => edit(m => { m.days[d].dayTypeId = e.target.value || undefined })}>
                      <option value="">{dayTypes.items.length ? t.noGoal : t.noGoalHint}</option>
                      {dayTypes.items.map(dt => <option key={dt.id} value={dt.id}>{dt.name}</option>)}
                    </select>
                    <DaySummary total={dayTotal(foods, day)} goal={typesById[day.dayTypeId ?? '']?.goal} free={isFreeDay(day)} />
                  </div>
                </th>
              ))}
              <th className="add-col">
                <button className="ghost" onClick={() => edit(m => {
                  m.days.push({ name: t.dayNames[m.days.length % 7], meals: emptyMeals(m.mealNames.length) })
                })}><Icon n="plus" /> {t.day}</button>
              </th>
            </tr>
          </thead>
          <tbody>
            {menu.mealNames.map((mealName, row) => (
              <tr key={row}>
                <th scope="row">
                  <input className="row-name" value={mealName} aria-label={t.mealName}
                    onChange={e => edit(m => { m.mealNames[row] = e.target.value })} />
                  <button className="icon-btn mini" aria-label={t.deleteRow(mealName)}
                    onClick={() => confirm(t.confirmDeleteRow(mealName)) && edit(m => {
                      m.mealNames.splice(row, 1)
                      m.days.forEach(day => day.meals.splice(row, 1))
                    })}><Icon n="trash" size={16} /></button>
                </th>
                {menu.days.map((day, d) => (
                  <td key={d}>
                    <MealCell title={mealName} meal={day.meals[row]} foods={foods} wasteful={wasteful}
                      onAdd={() => setAddTo({ d, m: row })}
                      onAdjust={() => setAdjusting({ d, m: row })}
                      onChange={fn => edit(m => fn(m.days[d].meals[row]))} />
                  </td>
                ))}
                <td />
              </tr>
            ))}
            <tr>
              <th scope="row">
                <button className="ghost" onClick={() => edit(m => {
                  m.mealNames.push(t.newMeal)
                  m.days.forEach(day => day.meals.push({ items: [] }))
                })}><Icon n="plus" /> {t.meal}</button>
              </th>
            </tr>
          </tbody>
        </table>
      </div>

      {(() => {
        const day = adjusting && menu.days[adjusting.d]
        const goal = day && !isFreeDay(day) ? typesById[day.dayTypeId ?? '']?.goal : undefined
        return (
          <Adjuster foods={foods} onClose={() => setAdjusting(null)}
            title={day ? `${menu.mealNames[adjusting.m].toLowerCase()} · ${day.name}` : ''}
            meal={day ? day.meals[adjusting.m] : null}
            missing={day && goal ? subtract(goal, dayTotal(foods, day)) : undefined}
            onApply={items => edit(m => { m.days[adjusting!.d].meals[adjusting!.m].items = items })} />
        )
      })()}
      {/* Creating a food closes the picker but keeps the target cell until the food is saved */}
      <FoodPicker open={!!addTo && !newFood} foods={foodList.items} onPick={addFood}
        onCreate={name => setNewFood({ name })} onClose={() => !newFood && setAddTo(null)} />
      <ShoppingDialog open={shopping} menu={menu} foods={foods} onClose={() => setShopping(false)} />
      <FoodDialog food={newFood} onClose={() => { setNewFood(null); setAddTo(null) }}
        onSave={async f => { await foodList.save(f); addFood(f) }} />
    </>
  )
}

function DaySummary({ total, goal, free }: { total: Macros; goal?: Macros; free: boolean }) {
  const { t } = useT()
  if (free) return <div className="day-summary free"><b>{thousands(total.kcal)}</b> kcal · {t.freeDay}</div>
  if (!goal) return <div className="day-summary"><b>{thousands(total.kcal)}</b> kcal<MacroChips m={total} /></div>
  const ok = withinTolerance(total, goal, DAY_TOLERANCE)
  const pct = Math.min(100, (total.kcal / (goal.kcal || 1)) * 100)
  return (
    <div className={`day-summary ${ok ? 'ok' : ''}`}>
      <div><b>{thousands(total.kcal)}</b> / {thousands(goal.kcal)} kcal {ok && '✓'}</div>
      <div className="progress"><span style={{ width: `${pct}%` }} /></div>
      <div className="vs">
        {MACROS.slice(1).map(k => {
          const diff = total[k] - goal[k]
          return (
            <span key={k} className={k} title={diff > 0 ? t.over(Math.abs(r0(diff))) : t.under(Math.abs(r0(diff)))}>
              <b>{r0(total[k])}</b>/{r0(goal[k])}
              {Math.abs(diff) > DAY_TOLERANCE[k] && <small>{diff > 0 ? '+' : '−'}{Math.abs(r0(diff))}</small>}
            </span>
          )
        })}
      </div>
    </div>
  )
}

function MealCell({ title, meal, foods, wasteful, onAdd, onAdjust, onChange }: {
  title: string
  meal: Meal
  foods: FoodMap
  wasteful: Set<string>
  onAdd: () => void
  onAdjust: () => void
  onChange: (f: (m: Meal) => void) => void
}) {
  const { t } = useT()
  const total = mealTotal(foods, meal)
  return (
    <div className={`cell ${meal.free ? 'is-free' : ''}`}>
      <div className="cell-title">{title}</div>
      {meal.free
        ? <div className="free-label">{t.freeMeal}</div>
        : meal.items.map((it, i) => {
          const f = foods[it.foodId]
          const units = !!f?.gramsPerUnit && !it.inGrams
          return (
            <div className="item" key={i}>
              <span className={`dot ${f ? dominantMacro(f.per100) : ''}`} />
              <span className={`item-name ${wasteful.has(it.foodId) ? 'warn' : ''}`}
                title={wasteful.has(it.foodId) && f ? t.wasteTitle(f.name) : f?.name}>{f?.name ?? t.deletedFood}</span>
              <AmountInput value={it.amount} step={units ? 1 : 5}
                onChange={v => onChange(m => { m.items[i].amount = v })} />
              {f?.gramsPerUnit
                ? <button className="unit switch" title={t.switchUnit} aria-label={t.switchUnit}
                  onClick={() => onChange(m => {
                    const x = m.items[i], g = f.gramsPerUnit!
                    x.amount = units ? Math.round(x.amount * g) : Math.max(1, Math.round(x.amount / g))
                    x.inGrams = units || undefined
                  })}>{units ? t.unit : 'g'}</button>
                : <span className="unit">g</span>}
              <span className="item-kcal">{r0(itemMacros(foods, it).kcal)}</span>
              <button className="remove" aria-label={t.removeX(f?.name ?? t.aFood)}
                onClick={() => onChange(m => { m.items.splice(i, 1) })}><Icon n="close" size={14} /></button>
            </div>
          )
        })}
      <div className="cell-footer">
        {!meal.free && <button className="add" onClick={onAdd}><Icon n="plus" size={16} /> {t.add}</button>}
        {!meal.free && meal.items.length > 0 && <button className="add" onClick={onAdjust} aria-label={t.adjustX(title)} title={t.adjustMacros}><Icon n="adjust" size={16} /></button>}
        <button className={`free-toggle ${meal.free ? 'active' : ''}`} aria-pressed={!!meal.free}
          onClick={() => onChange(m => { m.free = !m.free || undefined })}>{t.free}</button>
        {!meal.free && meal.items.length > 0 && <span className="cell-total">{r0(total.kcal)} kcal</span>}
      </div>
    </div>
  )
}

// Number input that can be cleared and retyped without jumping to 0
function AmountInput({ value, step, onChange }: { value: number; step: number; onChange: (v: number) => void }) {
  const { t } = useT()
  const [text, setText] = useState(String(value))
  const [focused, setFocused] = useState(false)
  return (
    <input className="amount" type="number" inputMode="decimal" min="0" step={step} value={focused ? text : String(value)} aria-label={t.amount}
      onFocus={e => { setText(String(value)); setFocused(true); e.target.select() }}
      onBlur={() => setFocused(false)}
      onChange={e => {
        setText(e.target.value)
        if (e.target.value !== '' && Number(e.target.value) >= 0) onChange(Number(e.target.value))
      }} />
  )
}

function FoodPicker({ open, foods, onPick, onCreate, onClose }: {
  open: boolean
  foods: Food[]
  onPick: (f: Food) => void
  onCreate: (name: string) => void
  onClose: () => void
}) {
  const { t } = useT()
  const ref = useRef<HTMLDialogElement>(null)
  const [q, setQ] = useState('')
  useEffect(() => {
    if (open) ref.current?.showModal(); else ref.current?.close()
  }, [open])

  const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '')
  const results = foods.filter(f => norm(f.name).includes(norm(q))).sort((a, b) => a.name.localeCompare(b.name)).slice(0, 40)
  const create = () => onCreate(q.trim())

  return (
    <dialog ref={ref} className="sheet picker" onClose={() => { setQ(''); onClose() }}>
      <div className="picker-header">
        <label className="search">
          <Icon n="search" size={18} />
          <input autoFocus placeholder={t.searchOrCreate} value={q} onChange={e => setQ(e.target.value)} aria-label={t.searchFood}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (results[0]) onPick(results[0]); else if (q.trim()) create() } }} />
        </label>
        <button className="icon-btn" onClick={onClose} aria-label={t.close}><Icon n="close" /></button>
      </div>
      <ul className="picker-list">
        {results.map(f => (
          <li key={f.id}>
            <button onClick={() => onPick(f)}>
              <span className={`dot ${dominantMacro(f.per100)}`} />
              <span className="item-name">{f.name}</span>
              <span className="muted">{f.perUnit && f.gramsPerUnit ? t.kcalPerUnit(r0(labelMacros(f).kcal), f.gramsPerUnit) : t.kcalPer100(r0(f.per100.kcal))}{f.gramsPerUnit && !f.perUnit ? ` · ${t.perUnit(f.gramsPerUnit)}` : ''}</span>
            </button>
          </li>
        ))}
        <li>
          <button className="create" onClick={create}>
            <Icon n="plus" size={18} /> {q.trim() ? t.createX(q.trim()) : t.createNewFood}
          </button>
        </li>
      </ul>
    </dialog>
  )
}
