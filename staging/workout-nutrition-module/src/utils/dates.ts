import type { MealSlotKey, UserPreferences } from '../types/wellness';

export function toDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function fromDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(dateKey: string, delta: number): string {
  const d = fromDateKey(dateKey);
  d.setDate(d.getDate() + delta);
  return toDateKey(d);
}

export function getTodayKey(): string {
  return toDateKey(new Date());
}

export function getWeekDates(anchorDateKey: string): string[] {
  const anchor = fromDateKey(anchorDateKey);
  // Show a 7-day rolling window ending on Sunday or centered around Monday..Sunday of anchor's week
  const day = anchor.getDay(); // 0=Sun..6=Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(anchor);
  monday.setDate(anchor.getDate() + diffToMonday);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return toDateKey(d);
  });
}

export function getLastNDays(endDateKey: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => addDays(endDateKey, i - (count - 1)));
}

export function formatShortDay(dateKey: string): string {
  const d = fromDateKey(dateKey);
  return d.toLocaleDateString('en-US', { weekday: 'short' });
}

export function formatDayNumber(dateKey: string): string {
  const d = fromDateKey(dateKey);
  return String(d.getDate());
}

export function formatLongDate(dateKey: string): string {
  const d = fromDateKey(dateKey);
  const today = getTodayKey();
  const formatted = d.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });
  if (dateKey === today) return `Today · ${formatted}`;
  if (dateKey === addDays(today, -1)) return `Yesterday · ${formatted}`;
  if (dateKey === addDays(today, 1)) return `Tomorrow · ${formatted}`;
  return formatted;
}

export const DAY_LABELS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function getMealSlotMeta(fastingMode: boolean): Record<
  MealSlotKey,
  { label: string; timeHint: string }
> {
  if (fastingMode) {
    return {
      meal_1: { label: 'Suhoor', timeHint: 'Pre-dawn meal' },
      meal_2: { label: 'Iftar', timeHint: 'Breaking fast at Maghrib' },
      meal_3: { label: 'Evening Meal', timeHint: 'Post-Isha / Post-workout' },
      meal_4: { label: 'Light & Hydration', timeHint: 'Dates, fruit, protein' },
    };
  }
  return {
    meal_1: { label: 'Breakfast', timeHint: 'Morning fuel' },
    meal_2: { label: 'Lunch', timeHint: 'Midday meal' },
    meal_3: { label: 'Dinner', timeHint: 'Evening meal' },
    meal_4: { label: 'Snacks', timeHint: 'Pre/post workout & snacks' },
  };
}

export const MEAL_SLOT_KEYS: MealSlotKey[] = ['meal_1', 'meal_2', 'meal_3', 'meal_4'];

export function formatWeight(weightKg: number, unitSystem: UserPreferences['unitSystem']): string {
  if (weightKg <= 0) return 'Bodyweight';
  if (unitSystem === 'imperial') {
    const lbs = Math.round(weightKg * 2.20462 * 2) / 2;
    return `${lbs} lb`;
  }
  const kg = Math.round(weightKg * 2) / 2;
  return `${kg} kg`;
}

export function toDisplayWeightNumber(
  weightKg: number,
  unitSystem: UserPreferences['unitSystem']
): number {
  if (unitSystem === 'imperial') {
    return Math.round(weightKg * 2.20462 * 2) / 2;
  }
  return Math.round(weightKg * 2) / 2;
}

export function fromDisplayWeightNumber(
  displayVal: number,
  unitSystem: UserPreferences['unitSystem']
): number {
  if (unitSystem === 'imperial') {
    return Math.round((displayVal / 2.20462) * 10) / 10;
  }
  return Math.round(displayVal * 10) / 10;
}

export function formatWater(waterMl: number, unitSystem: UserPreferences['unitSystem']): string {
  if (unitSystem === 'imperial') {
    const oz = Math.round(waterMl * 0.033814);
    return `${oz} fl oz`;
  }
  if (waterMl >= 1000) {
    return `${(waterMl / 1000).toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1')} L`;
  }
  return `${waterMl} ml`;
}

export function createId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
