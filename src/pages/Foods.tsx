import { useEffect, useRef, useState } from 'react'
import { dominantMacro, labelMacros } from '../core/macros'
import type { Food } from '../core/types'
import { useObjects } from '../db'
import { r0 } from '../format'
import { useT } from '../i18n'
import { Icon, MacroBar, MacroChips } from '../ui'

const num = (f: FormData, k: string) => {
  const v = f.get(k) as string
  return v === '' ? undefined : Number(v)
}

function readForm(f: FormData, id: string): Food {
  const pkgGrams = num(f, 'pkgGrams'), daysOpen = num(f, 'daysOpen'), gramsPerUnit = num(f, 'gramsPerUnit')
  const perUnit = !!gramsPerUnit && f.get('perUnit') === 'on'
  const to100 = (k: string) => (perUnit ? num(f, k)! * 100 / gramsPerUnit : num(f, k)!)
  return {
    id,
    name: (f.get('name') as string).trim(),
    per100: { kcal: to100('kcal'), protein: to100('protein'), carbs: to100('carbs'), fat: to100('fat') },
    gramsPerUnit,
    perUnit: perUnit || undefined,
    package: pkgGrams && daysOpen ? { grams: pkgGrams, daysOpen } : undefined,
    minGrams: num(f, 'minGrams'),
    maxGrams: num(f, 'maxGrams'),
    neverSuggest: f.get('neverSuggest') === 'on' || undefined,
  }
}

// `food`: null = closed; without id = new (may come with the name already typed)
export function FoodDialog({ food, onSave, onDelete, onClose }: {
  food: Partial<Food> | null
  onSave: (f: Food) => void | Promise<void>
  onDelete?: (f: Food) => void | Promise<void>
  onClose: () => void
}) {
  const { t } = useT()
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (food && !ref.current?.open) ref.current?.showModal()
    if (!food) ref.current?.close()
  }, [food])

  const f = food ?? {}
  const existing = f.id ? (f as Food) : null
  // Checkbox state, reset whenever a different food is opened
  const [toggled, setToggled] = useState<{ of: typeof food; on: boolean } | null>(null)
  const perUnit = toggled?.of === food ? toggled.on : !!food?.perUnit
  // Values as entered (per unit or per 100 g); rounded to hide float noise from the conversion
  const shown = existing ? labelMacros(existing) : f.per100
  const v = (k: keyof Food['per100']) => (shown ? Math.round(shown[k] * 100) / 100 : undefined)

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    await onSave(readForm(new FormData(e.currentTarget), f.id ?? crypto.randomUUID()))
    onClose()
  }

  return (
    <dialog ref={ref} className="sheet" onClose={onClose}>
      {food && (
        <form key={f.id ?? f.name ?? 'new'} onSubmit={submit}>
          <div className="sheet-header">
            <h2>{existing ? t.editFood : t.newFood}</h2>
            <button type="button" className="icon-btn" onClick={onClose} aria-label={t.close}><Icon n="close" /></button>
          </div>
          <label>{t.name} <input name="name" required defaultValue={f.name} autoFocus={!f.name} /></label>
          <fieldset>
            <legend>{perUnit ? t.perUnitLegend : t.per100Legend}</legend>
            <label>kcal <input name="kcal" type="number" inputMode="decimal" step="any" min="0" required defaultValue={v('kcal')} autoFocus={!!f.name && !existing} /></label>
            <label className="protein">{t.macro.protein} <input name="protein" type="number" inputMode="decimal" step="any" min="0" required defaultValue={v('protein')} /></label>
            <label className="carbs">{t.macro.carbs} <input name="carbs" type="number" inputMode="decimal" step="any" min="0" required defaultValue={v('carbs')} /></label>
            <label className="fat">{t.macro.fat} <input name="fat" type="number" inputMode="decimal" step="any" min="0" required defaultValue={v('fat')} /></label>
          </fieldset>
          <details open={!!(f.gramsPerUnit || f.package || f.minGrams || f.maxGrams || f.neverSuggest)}>
            <summary>{t.moreOptions}</summary>
            <fieldset>
              <label>{t.gramsPerUnit} <input name="gramsPerUnit" type="number" inputMode="decimal" step="any" min="0.1" placeholder={t.gramsPerUnitHint} defaultValue={f.gramsPerUnit} /></label>
              <label className="check"><input name="perUnit" type="checkbox" checked={perUnit} onChange={e => setToggled({ of: food, on: e.target.checked })} /> {t.valuesPerUnit}</label>
              <label>{t.packageGrams} <input name="pkgGrams" type="number" inputMode="decimal" step="any" min="1" defaultValue={f.package?.grams} /></label>
              <label>{t.daysOpen} <input name="daysOpen" type="number" inputMode="numeric" min="1" defaultValue={f.package?.daysOpen} /></label>
              <label>{t.minGrams} <input name="minGrams" type="number" inputMode="decimal" step="any" min="0" defaultValue={f.minGrams} /></label>
              <label>{t.maxGrams} <input name="maxGrams" type="number" inputMode="decimal" step="any" min="0" defaultValue={f.maxGrams} /></label>
            </fieldset>
            <label className="check"><input name="neverSuggest" type="checkbox" defaultChecked={f.neverSuggest} /> {t.neverSuggest}</label>
          </details>
          <div className="actions">
            {existing && onDelete && (
              <button type="button" className="danger" onClick={async () => {
                if (confirm(t.confirmDelete(existing.name))) { await onDelete(existing); onClose() }
              }}>{t.delete}</button>
            )}
            <button className="primary">{existing ? t.save : t.add}</button>
          </div>
        </form>
      )}
    </dialog>
  )
}

export default function FoodsPage() {
  const { t } = useT()
  const { items, save, remove, error } = useObjects<Food>('food')
  const [editing, setEditing] = useState<Partial<Food> | null>(null)
  const [query, setQuery] = useState('')

  const visible = items
    .filter(f => f.name.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name))

  return (
    <>
      <h1>{t.nav.foods}</h1>
      {error && <p role="alert" className="error">{error}</p>}

      <label className="search">
        <Icon n="search" size={18} />
        <input type="search" placeholder={t.searchFood} value={query} onChange={e => setQuery(e.target.value)} aria-label={t.searchFood} />
      </label>

      <ul className="list">
        {visible.map(f => (
          <li key={f.id}>
            <button className="card food-card" onClick={() => setEditing(f)}>
              <span className={`avatar ${dominantMacro(f.per100)}`}>{f.name[0]?.toUpperCase()}</span>
              <span className="info">
                <span className="name">{f.name}</span>
                <span className="muted">
                  {[f.perUnit && f.gramsPerUnit ? t.perUnitLabel(f.gramsPerUnit) : t.per100, !f.perUnit && f.gramsPerUnit && t.perUnit(f.gramsPerUnit), f.package && t.packageInfo(f.package.grams, f.package.daysOpen), f.neverSuggest && t.noSuggestShort].filter(Boolean).join(' · ')}
                </span>
                <MacroBar m={labelMacros(f)} />
                <MacroChips m={labelMacros(f)} />
              </span>
              <span className="kcal"><b>{r0(labelMacros(f).kcal)}</b> kcal</span>
            </button>
          </li>
        ))}
      </ul>
      {!items.length && (
        <div className="empty">
          <p>{t.noFoods}</p>
          <button className="primary" onClick={() => setEditing({})}>{t.addFirst}</button>
        </div>
      )}

      <button className="fab" onClick={() => setEditing({})} aria-label={t.newFood}><Icon n="plus" size={26} /></button>
      <FoodDialog food={editing} onSave={save} onDelete={f => remove(f.id)} onClose={() => setEditing(null)} />
    </>
  )
}
