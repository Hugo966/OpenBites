export type Macros = { kcal: number; protein: number; carbs: number; fat: number }

export type Food = {
  id: string
  name: string
  per100: Macros
  gramsPerUnit?: number // when set, amounts of this food default to units (an item can still use grams)
  perUnit?: boolean // macros were entered per unit, so the UI shows and edits them per unit (still stored per 100 g)
  package?: { grams: number; daysOpen: number }
  neverSuggest?: boolean
  minGrams?: number
  maxGrams?: number
}

// amount: units if the food has gramsPerUnit and the item isn't inGrams, grams otherwise
export type Item = { foodId: string; amount: number; inGrams?: boolean }

// Adding a dish to a meal copies its items (they can be edited afterwards)
export type Dish = { id: string; name: string; items: Item[] }

export type DayType = { id: string; name: string; goal: Macros }

// Grid: menu.mealNames are the rows (Breakfast, Lunch…); every day has one meal per row, same index.
// An empty meal = that day doesn't have that meal.
// A meal can offer alternatives you choose between when you eat ("banana + walnuts" or "cottage cheese + kiwi"),
// so the menu stays static and the day counts as a range. items is the first option, alts holds the rest.
export type Meal = { free?: boolean; items: Item[]; alts?: Item[][] }
export type Day = { name: string; dayTypeId?: string; meals: Meal[] }
export type Menu = { id: string; name: string; mealNames: string[]; days: Day[] }

export type FoodMap = Record<string, Food>
