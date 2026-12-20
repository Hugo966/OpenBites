import { expect, test } from 'vitest'
import { DAY_TOLERANCE, dayRange, dayTotal, hasOptions, isFreeDay, mealRange, menuTotal, rangeWithinTolerance, removeOption, withinTolerance } from './macros'
import type { Meal } from './types'
import type { Day, FoodMap } from './types'

const foods: FoodMap = {
  rice: { id: 'rice', name: 'Rice', per100: { kcal: 350, protein: 7, carbs: 78, fat: 1 } },
  egg: { id: 'egg', name: 'Egg', gramsPerUnit: 60, per100: { kcal: 150, protein: 12.5, carbs: 1, fat: 10 } },
}

const monday: Day = {
  name: 'Monday',
  meals: [
    { items: [{ foodId: 'egg', amount: 2 }] }, // 120 g
    { items: [{ foodId: 'rice', amount: 100 }] },
  ],
}
const friday: Day = {
  name: 'Friday',
  meals: [
    { items: [{ foodId: 'rice', amount: 50 }] },
    { free: true, items: [{ foodId: 'rice', amount: 500 }] },
  ],
}

test('totals with units and free meals', () => {
  expect(dayTotal(foods, monday)).toEqual({ kcal: 530, protein: 22, carbs: 79.2, fat: 13 })
  expect(dayTotal(foods, friday).kcal).toBe(175)
  expect(menuTotal(foods, { id: 'm', name: 'm', mealNames: ['A', 'B'], days: [monday, friday] }).kcal).toBe(705)
  expect(isFreeDay(friday)).toBe(true)
  expect(isFreeDay(monday)).toBe(false)
})

test('daily tolerance ±20 kcal / ±5 g', () => {
  const goal = { kcal: 2000, protein: 150, carbs: 200, fat: 60 }
  expect(withinTolerance({ kcal: 2020, protein: 145, carbs: 205, fat: 60 }, goal, DAY_TOLERANCE)).toBe(true)
  expect(withinTolerance({ kcal: 2021, protein: 150, carbs: 200, fat: 60 }, goal, DAY_TOLERANCE)).toBe(false)
  expect(withinTolerance({ kcal: 2000, protein: 150, carbs: 200, fat: 54 }, goal, DAY_TOLERANCE)).toBe(false)
})

test('a deleted food counts as zero', () => {
  expect(dayTotal(foods, { name: 'x', meals: [{ items: [{ foodId: 'nope', amount: 1 }] }] })).toEqual({ kcal: 0, protein: 0, carbs: 0, fat: 0 })
})

// Breakfast is 2 eggs (120 g, 180 kcal) or 100 g of rice (350 kcal): you pick one when you eat
const breakfast: Meal = { items: [{ foodId: 'egg', amount: 2 }], alts: [[{ foodId: 'rice', amount: 100 }]] }

test('a meal with alternatives counts as a range', () => {
  const r = mealRange(foods, breakfast)
  expect(hasOptions(r)).toBe(true)
  expect(r.min.kcal).toBe(180)
  expect(r.max.kcal).toBe(350)
  // Each macro takes its own extreme: the eggs have more protein and fat, the rice more calories and carbs
  expect(r.min.protein).toBe(7)
  expect(r.max.protein).toBe(15)

  const day: Day = { name: 'D', meals: [breakfast, { items: [{ foodId: 'rice', amount: 50 }] }] }
  expect(dayRange(foods, day).min.kcal).toBe(180 + 175)
  expect(dayRange(foods, day).max.kcal).toBe(350 + 175)
})

test('the goal is only met when every option meets it', () => {
  const goal = { kcal: 355, protein: 8, carbs: 79, fat: 2 }
  // The rice option fits, the eggs are 170 kcal short, so the day does not count as met
  expect(rangeWithinTolerance(mealRange(foods, breakfast), goal, DAY_TOLERANCE)).toBe(false)
  // Without alternatives it behaves exactly like the plain check
  const single = mealRange(foods, { items: [{ foodId: 'rice', amount: 100 }] })
  expect(hasOptions(single)).toBe(false)
  expect(rangeWithinTolerance(single, goal, DAY_TOLERANCE)).toBe(true)
})

test('removing the first option promotes the next one', () => {
  const m: Meal = structuredClone(breakfast)
  removeOption(m, 0)
  expect(m.items).toEqual([{ foodId: 'rice', amount: 100 }])
  expect(m.alts).toBeUndefined()
})

test('an item of a unit food can be in grams', () => {
  const day: Day = { name: 'D', meals: [{ items: [{ foodId: 'egg', amount: 2 }, { foodId: 'egg', amount: 60, inGrams: true }] }] }
  expect(dayTotal(foods, day).kcal).toBeCloseTo(150 * 1.8)
})
