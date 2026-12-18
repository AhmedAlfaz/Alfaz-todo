import { useMemo } from 'react';
import { Droplets, Minus, Plus, Trash2 } from 'lucide-react';
import type {
  MealEntry,
  MealSlotKey,
  NutritionGoals,
  UserPreferences,
} from '../types/wellness';
import {
  MEAL_SLOT_KEYS,
  formatWater,
  getMealSlotMeta,
} from '../utils/dates';

interface NutritionViewProps {
  selectedDate: string;
  mealEntries: MealEntry[];
  waterMl: number;
  goals: NutritionGoals;
  preferences: UserPreferences;
  onOpenLogModal: (slot: MealSlotKey) => void;
  onDeleteMeal: (mealId: string) => void;
  onAdjustWater: (dateKey: string, deltaMl: number) => void;
  onToggleFastingMode: () => void;
}

export function NutritionView({
  selectedDate,
  mealEntries,
  waterMl,
  goals,
  preferences,
  onOpenLogModal,
  onDeleteMeal,
  onAdjustWater,
  onToggleFastingMode,
}: NutritionViewProps) {
  const slotMeta = getMealSlotMeta(preferences.fastingMode);

  const dayMeals = useMemo(
    () => mealEntries.filter((m) => m.date === selectedDate),
    [mealEntries, selectedDate]
  );

  const totals = useMemo(() => {
    return dayMeals.reduce(
      (acc, m) => ({
        calories: acc.calories + m.calories,
        protein: acc.protein + m.protein,
        carbs: acc.carbs + m.carbs,
        fats: acc.fats + m.fats,
        fiber: acc.fiber + m.fiber,
      }),
      { calories: 0, protein: 0, carbs: 0, fats: 0, fiber: 0 }
    );
  }, [dayMeals]);

  const remainingCalories = goals.calories - totals.calories;
  const caloriePct =
    goals.calories > 0 ? Math.min(100, Math.round((totals.calories / goals.calories) * 100)) : 0;

  const waterStepSmall = preferences.unitSystem === 'imperial' ? 237 : 250;
  const waterStepLarge = preferences.unitSystem === 'imperial' ? 473 : 500;
  const waterPct =
    goals.waterMl > 0 ? Math.min(100, Math.round((waterMl / goals.waterMl) * 100)) : 0;

  const macros = [
    {
      label: 'Protein',
      current: Math.round(totals.protein),
      target: goals.protein,
      color: 'bg-emerald-600 dark:bg-emerald-500',
    },
    {
      label: 'Carbs',
      current: Math.round(totals.carbs),
      target: goals.carbs,
      color: 'bg-amber-500 dark:bg-amber-400',
    },
    {
      label: 'Fats',
      current: Math.round(totals.fats),
      target: goals.fats,
      color: 'bg-rose-500 dark:bg-rose-400',
    },
    {
      label: 'Fiber',
      current: Math.round(totals.fiber),
      target: goals.fiber,
      color: 'bg-sky-500 dark:bg-sky-400',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top Macro Summary & Hydration Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Daily Energy & Macros */}
        <section className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Daily Macro Budget
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {totals.calories.toLocaleString()} of {goals.calories.toLocaleString()} kcal ·{' '}
                <span
                  className={
                    remainingCalories < 0
                      ? 'text-rose-600 dark:text-rose-400 font-medium'
                      : 'text-emerald-700 dark:text-emerald-400 font-medium'
                  }
                >
                  {remainingCalories >= 0
                    ? `${remainingCalories.toLocaleString()} kcal remaining`
                    : `${Math.abs(remainingCalories).toLocaleString()} kcal over target`}
                </span>
              </p>
            </div>

            <button
              type="button"
              onClick={onToggleFastingMode}
              className={`px-3.5 h-9 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                preferences.fastingMode
                  ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {preferences.fastingMode ? 'Fasting Mode: On (Suhoor / Iftar)' : 'Switch to Fasting Schedule'}
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-[width] duration-300 ${
                  remainingCalories < -150
                    ? 'bg-rose-500'
                    : 'bg-emerald-600 dark:bg-emerald-500'
                }`}
                style={{ width: `${caloriePct}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-1">
            {macros.map((m) => {
              const pct = m.target > 0 ? Math.min(100, Math.round((m.current / m.target) * 100)) : 0;
              const left = m.target - m.current;
              return (
                <div key={m.label} className="space-y-1.5">
                  <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    {m.label}
                  </p>
                  <p className="text-lg font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {m.current}g
                    <span className="text-xs font-normal text-slate-400 ml-1">/ {m.target}g</span>
                  </p>
                  <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${m.color} transition-[width] duration-300`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {left >= 0 ? `${left}g left` : `+${Math.abs(left)}g over`}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Hydration Panel */}
        <section className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Hydration
              </h2>
              <Droplets className="w-4 h-4 text-sky-500" />
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {preferences.fastingMode
                ? 'Track fluid intake between Iftar and Suhoor'
                : 'Daily water target'}
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-baseline justify-between">
              <span className="text-3xl font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {formatWater(waterMl, preferences.unitSystem)}
              </span>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {waterPct}% of {formatWater(goals.waterMl, preferences.unitSystem)}
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-sky-500 transition-[width] duration-300"
                style={{ width: `${waterPct}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => onAdjustWater(selectedDate, -waterStepSmall)}
              className="h-11 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-mono font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center gap-1 transition-colors"
            >
              <Minus className="w-3.5 h-3.5" />
              {preferences.unitSystem === 'imperial' ? '8oz' : '250ml'}
            </button>
            <button
              type="button"
              onClick={() => onAdjustWater(selectedDate, waterStepSmall)}
              className="h-11 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-mono font-medium flex items-center justify-center gap-1 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              {preferences.unitSystem === 'imperial' ? '8oz' : '250ml'}
            </button>
            <button
              type="button"
              onClick={() => onAdjustWater(selectedDate, waterStepLarge)}
              className="h-11 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 text-xs font-mono font-medium flex items-center justify-center gap-1 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              {preferences.unitSystem === 'imperial' ? '16oz' : '500ml'}
            </button>
          </div>
        </section>
      </div>

      {/* Grouped Meal Diary */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {MEAL_SLOT_KEYS.map((slotKey) => {
          const items = dayMeals.filter((m) => m.slot === slotKey);
          const slotCals = items.reduce((sum, i) => sum + i.calories, 0);
          const slotProtein = Math.round(items.reduce((sum, i) => sum + i.protein, 0));

          return (
            <section
              key={slotKey}
              className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden flex flex-col"
            >
              <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {slotMeta[slotKey].label}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {slotMeta[slotKey].timeHint} · {slotCals} kcal · {slotProtein}g protein
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenLogModal(slotKey)}
                  className="inline-flex items-center gap-1 px-3 h-9 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>
              </div>

              {items.length === 0 ? (
                <div className="px-5 py-6 text-xs text-slate-400 dark:text-slate-500">
                  No entries logged for {slotMeta[slotKey].label.toLowerCase()} yet.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {items.map((meal) => (
                    <div
                      key={meal.id}
                      className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {meal.name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          {meal.servings !== 1 ? `${meal.servings}× ` : ''}
                          {meal.servingLabel} · P {Math.round(meal.protein)}g · C{' '}
                          {Math.round(meal.carbs)}g · F {Math.round(meal.fats)}g
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs font-mono font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                          {meal.calories} kcal
                        </span>
                        <button
                          type="button"
                          onClick={() => onDeleteMeal(meal.id)}
                          aria-label={`Delete ${meal.name}`}
                          className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
