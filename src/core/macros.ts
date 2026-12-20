import type { Day, Food, FoodMap, Item, Macros, Meal, Menu } from './types'

export const ZERO: Macros = { kcal: 0, protein: 0, carbs: 0, fat: 0 }
export const MACROS = ['kcal', 'protein', 'carbs', 'fat'] as const
export const MEAL_TOLERANCE: Macros = { kcal: 5, protein: 2, carbs: 2, fat: 2 }
export const DAY_TOLERANCE: Macros = { kcal: 20, protein: 5, carbs: 5, fat: 5 }

const combine = (a: Macros, b: Macros, f: (x: number, y: number) => number): Macros =>
  ({ kcal: f(a.kcal, b.kcal), protein: f(a.protein, b.protein), carbs: f(a.carbs, b.carbs), fat: f(a.fat, b.fat) })

export const add = (a: Macros, b: Macros) => combine(a, b, (x, y) => x + y)
export const subtract = (a: Macros, b: Macros) => combine(a, b, (x, y) => x - y)

export const grams = (f: Food, amount: number, inGrams?: boolean) =>
  (f.gramsPerUnit && !inGrams ? amount * f.gramsPerUnit : amount)

export function macrosOf(f: Food, amount: number, inGrams?: boolean): Macros {
  const k = grams(f, amount, inGrams) / 100
  return { kcal: f.per100.kcal * k, protein: f.per100.protein * k, carbs: f.per100.carbs * k, fat: f.per100.fat * k }
}

export function itemMacros(foods: FoodMap, item: Item): Macros {
  const f = foods[item.foodId]
  return f ? macrosOf(f, item.amount, item.inGrams) : ZERO // deleted food: counts as nothing
}

// Macros as the food was entered: per unit or per 100 g
export const labelMacros = (f: Food) => (f.perUnit && f.gramsPerUnit ? macrosOf(f, 1) : f.per100)

export const itemsTotal = (foods: FoodMap, items: Item[]) =>
  items.reduce((t, i) => add(t, itemMacros(foods, i)), ZERO)

export const mealTotal = (foods: FoodMap, m: Meal) => (m.free ? ZERO : itemsTotal(foods, m.items))

export const dayTotal = (foods: FoodMap, d: Day) =>
  d.meals.reduce((t, m) => add(t, mealTotal(foods, m)), ZERO)

export const menuTotal = (foods: FoodMap, m: Menu) =>
  m.days.reduce((t, d) => add(t, dayTotal(foods, d)), ZERO)

// --- Alternatives: a meal can offer several options and you pick one when you eat ---

export const mealOptions = (m: Meal): Item[][] => [m.items, ...(m.alts ?? [])]

// The items of one option, by reference, so callers can edit them in place
export const optionItems = (m: Meal, o: number): Item[] => (o === 0 ? m.items : m.alts![o - 1])

export function setOptionItems(m: Meal, o: number, items: Item[]) {
  if (o === 0) m.items = items
  else m.alts![o - 1] = items
}

export function removeOption(m: Meal, o: number) {
  if (o === 0) m.items = m.alts!.shift()!
  else m.alts!.splice(o - 1, 1)
  if (!m.alts!.length) delete m.alts
}

// What the meal or day can add up to, lowest and highest, macro by macro
export type Range = { min: Macros; max: Macros }

export function mealRange(foods: FoodMap, m: Meal): Range {
  if (m.free) return { min: ZERO, max: ZERO }
  const totals = mealOptions(m).map(items => itemsTotal(foods, items))
  return {
    min: totals.reduce((a, b) => combine(a, b, Math.min)),
    max: totals.reduce((a, b) => combine(a, b, Math.max)),
  }
}

// Each meal is chosen independently, so for any single macro the extremes really are reachable:
// take the cheapest option of every meal and you get exactly min. No need to try combinations.
export const dayRange = (foods: FoodMap, d: Day): Range =>
  d.meals.reduce<Range>((t, m) => {
    const r = mealRange(foods, m)
    return { min: add(t.min, r.min), max: add(t.max, r.max) }
  }, { min: ZERO, max: ZERO })

export const hasOptions = (r: Range) => MACROS.some(k => r.max[k] - r.min[k] > 0.05)

// A day with a free meal is not compared against its goal
export const isFreeDay = (d: Day) => d.meals.some(m => m.free)

// The macro that contributes the most calories (used for colors)
export const dominantMacro = ({ protein, carbs, fat }: Macros) =>
  protein * 4 >= carbs * 4 && protein * 4 >= fat * 9 ? 'protein' : carbs * 4 >= fat * 9 ? 'carbs' : 'fat'

export const withinTolerance = (actual: Macros, goal: Macros, tolerance: Macros) =>
  MACROS.every(k => Math.abs(actual[k] - goal[k]) <= tolerance[k])

// Green only if every choice lands on the goal: checking both extremes covers all of them,
// because anything in between is closer to the goal than one of the two.
export const rangeWithinTolerance = (r: Range, goal: Macros, tolerance: Macros) =>
  withinTolerance(r.min, goal, tolerance) && withinTolerance(r.max, goal, tolerance)
