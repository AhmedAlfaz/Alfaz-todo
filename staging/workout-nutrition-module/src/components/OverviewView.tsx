import { useMemo } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Droplets,
  Minus,
  Play,
  Plus,
} from 'lucide-react';
import type {
  ActiveTab,
  WellnessState,
  WorkoutRoutine,
} from '../types/wellness';
import {
  formatShortDay,
  formatWater,
  fromDateKey,
  getLastNDays,
  getMealSlotMeta,
} from '../utils/dates';
import { RadialRing } from './RadialRing';

interface OverviewViewProps {
  state: WellnessState;
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
  onNavigate: (tab: ActiveTab) => void;
  onStartWorkout: (routine: WorkoutRoutine) => void;
  onQuickLogMeal: () => void;
  onAdjustWater: (dateKey: string, deltaMl: number) => void;
  onLoadStarters?: () => void;
}

export function OverviewView({
  state,
  selectedDate,
  onSelectDate,
  onNavigate,
  onStartWorkout,
  onQuickLogMeal,
  onAdjustWater,
  onLoadStarters,
}: OverviewViewProps) {
  const { goals, preferences } = state;
  const dayOfWeek = fromDateKey(selectedDate).getDay();
  const mealSlotMeta = getMealSlotMeta(preferences.fastingMode);

  const dayMeals = useMemo(
    () => state.mealEntries.filter((m) => m.date === selectedDate),
    [state.mealEntries, selectedDate]
  );

  const dayWorkouts = useMemo(
    () => state.workoutLogs.filter((w) => w.date === selectedDate),
    [state.workoutLogs, selectedDate]
  );

  const scheduledRoutines = useMemo(
    () => state.routines.filter((r) => r.daysOfWeek.includes(dayOfWeek)),
    [state.routines, dayOfWeek]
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

  const waterMl = state.waterByDate[selectedDate] || 0;
  const calorieDelta = goals.calories - totals.calories;
  const calorieStatus =
    calorieDelta >= 0
      ? `${calorieDelta.toLocaleString()} kcal remaining`
      : `${Math.abs(calorieDelta).toLocaleString()} kcal over goal`;

  // Last 7 days analytics ending at selectedDate
  const last7Days = useMemo(() => getLastNDays(selectedDate, 7), [selectedDate]);

  const weeklySeries = useMemo(() => {
    return last7Days.map((dateKey) => {
      const cals = state.mealEntries
        .filter((m) => m.date === dateKey)
        .reduce((sum, m) => sum + m.calories, 0);
      const workoutMinutes = state.workoutLogs
        .filter((w) => w.date === dateKey)
        .reduce((sum, w) => sum + w.durationMinutes, 0);
      const workoutsCount = state.workoutLogs.filter((w) => w.date === dateKey).length;
      return { dateKey, cals, workoutMinutes, workoutsCount };
    });
  }, [last7Days, state.mealEntries, state.workoutLogs]);

  const weeklyWorkoutsDone = useMemo(
    () => weeklySeries.filter((d) => d.workoutsCount > 0).length,
    [weeklySeries]
  );

  const totalWeeklyMinutes = useMemo(
    () => weeklySeries.reduce((s, d) => s + d.workoutMinutes, 0),
    [weeklySeries]
  );

  const maxChartCals = Math.max(goals.calories * 1.25, ...weeklySeries.map((d) => d.cals), 1500);

  const waterIncrement = preferences.unitSystem === 'imperial' ? 237 : 250; // 8 fl oz or 250 ml

  const macroRows = [
    {
      label: 'Protein',
      value: Math.round(totals.protein),
      goal: goals.protein,
      barClass: 'bg-emerald-600 dark:bg-emerald-500',
    },
    {
      label: 'Carbohydrates',
      value: Math.round(totals.carbs),
      goal: goals.carbs,
      barClass: 'bg-amber-500 dark:bg-amber-400',
    },
    {
      label: 'Fats',
      value: Math.round(totals.fats),
      goal: goals.fats,
      barClass: 'bg-rose-500 dark:bg-rose-400',
    },
    {
      label: 'Fiber',
      value: Math.round(totals.fiber),
      goal: goals.fiber,
      barClass: 'bg-sky-500 dark:bg-sky-400',
    },
  ];

  return (
    <div className="space-y-6">
      {/* 4-Column Daily KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Calories */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 flex items-center justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Daily Calories
            </p>
            <p className="text-2xl font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {totals.calories.toLocaleString()}
              <span className="text-xs font-normal text-slate-400 dark:text-slate-500 ml-1">
                / {goals.calories.toLocaleString()}
              </span>
            </p>
            <p
              className={`text-xs truncate ${
                calorieDelta >= 0
                  ? 'text-slate-500 dark:text-slate-400'
                  : 'text-rose-600 dark:text-rose-400 font-medium'
              }`}
            >
              {calorieStatus}
            </p>
          </div>
          <RadialRing
            value={totals.calories}
            max={goals.calories}
            label="Calories"
            accentClass={
              calorieDelta < -150
                ? 'text-rose-500 dark:text-rose-400'
                : 'text-emerald-600 dark:text-emerald-400'
            }
          />
        </div>

        {/* Protein */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 flex items-center justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Protein Target
            </p>
            <p className="text-2xl font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {Math.round(totals.protein)}g
              <span className="text-xs font-normal text-slate-400 dark:text-slate-500 ml-1">
                / {goals.protein}g
              </span>
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {totals.protein >= goals.protein
                ? 'Target reached'
                : `${Math.max(0, Math.round(goals.protein - totals.protein))}g left today`}
            </p>
          </div>
          <RadialRing
            value={totals.protein}
            max={goals.protein}
            label="Protein"
            accentClass="text-emerald-600 dark:text-emerald-400"
          />
        </div>

        {/* Weekly Workouts */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 flex items-center justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              7-Day Training
            </p>
            <p className="text-2xl font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {weeklyWorkoutsDone}
              <span className="text-xs font-normal text-slate-400 dark:text-slate-500 ml-1">
                / {goals.weeklyWorkoutTarget} days
              </span>
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
              {totalWeeklyMinutes} active min this week
            </p>
          </div>
          <RadialRing
            value={weeklyWorkoutsDone}
            max={goals.weeklyWorkoutTarget}
            label="Weekly training"
            accentClass="text-slate-900 dark:text-slate-100"
          />
        </div>

        {/* Hydration Quick Card */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Hydration</p>
              <p className="text-2xl font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {formatWater(waterMl, preferences.unitSystem)}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                Goal {formatWater(goals.waterMl, preferences.unitSystem)}
              </p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => onAdjustWater(selectedDate, -waterIncrement)}
                aria-label="Decrease water intake"
                className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onAdjustWater(selectedDate, waterIncrement)}
                aria-label="Add water intake"
                className="w-9 h-9 rounded-lg bg-sky-600 hover:bg-sky-700 text-white flex items-center justify-center transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-sky-500 transition-[width] duration-300"
              style={{ width: `${Math.min(100, Math.round((waterMl / goals.waterMl) * 100))}%` }}
            />
          </div>
        </div>
      </div>

      {/* Main 2-Column Workspace Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Today's Training Plan & Completed Sessions */}
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Daily Workout Plan
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {dayWorkouts.length > 0
                  ? `${dayWorkouts.length} session${dayWorkouts.length > 1 ? 's' : ''} logged on this day`
                  : scheduledRoutines.length > 0
                    ? `${scheduledRoutines.length} scheduled routine${scheduledRoutines.length > 1 ? 's' : ''} ready`
                    : 'Rest or active recovery day'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('workouts')}
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 whitespace-nowrap shrink-0"
            >
              All routines
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Completed Sessions Today */}
          {dayWorkouts.length > 0 && (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 border-b border-slate-100 dark:border-slate-800 bg-emerald-50/40 dark:bg-emerald-950/20">
              {dayWorkouts.map((log) => (
                <div
                  key={log.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {log.routineName}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        Completed · {log.durationMinutes} min · {log.completedSets}/{log.totalSets} sets · ~{log.caloriesBurned} kcal
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Scheduled Routines List */}
          {state.routines.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                No workout routines configured yet
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                Build your custom split or load our balanced starter routines aligned with daily schedules.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                {onLoadStarters && (
                  <button
                    type="button"
                    onClick={onLoadStarters}
                    className="px-4 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium transition-colors whitespace-nowrap"
                  >
                    Load Starter Routines
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onNavigate('workouts')}
                  className="px-4 h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium transition-colors whitespace-nowrap"
                >
                  Create Custom Routine
                </button>
              </div>
            </div>
          ) : scheduledRoutines.length > 0 ? (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {scheduledRoutines.map((routine) => {
                const alreadyDone = dayWorkouts.some((w) => w.routineId === routine.id);
                return (
                  <div
                    key={routine.id}
                    className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {routine.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {routine.category} · {routine.scheduleSlot} · {routine.estimatedMinutes} min ·{' '}
                        {routine.exercises.length} exercises
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onStartWorkout(routine)}
                      className={`inline-flex items-center justify-center gap-2 px-4 h-10 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        alreadyDone
                          ? 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                          : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      }`}
                    >
                      <Play className="w-3.5 h-3.5" />
                      {alreadyDone ? 'Run Again' : 'Start Session'}
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="px-5 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  No routine scheduled for this weekday
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Use today for recovery, or pick any routine from your library.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onStartWorkout(state.routines[0])}
                className="inline-flex items-center justify-center gap-2 px-4 h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
              >
                <Play className="w-3.5 h-3.5" />
                Start {state.routines[0].name}
              </button>
            </div>
          )}
        </section>

        {/* Right: Daily Macro Breakdown & Recent Meals */}
        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Nutrition Goals
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {preferences.fastingMode ? 'Fasting schedule active' : 'Standard daily schedule'}
              </p>
            </div>
            <button
              type="button"
              onClick={onQuickLogMeal}
              className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Log Meal
            </button>
          </div>

          <div className="p-5 space-y-4">
            {macroRows.map((macro) => {
              const pct = macro.goal > 0 ? Math.min(100, Math.round((macro.value / macro.goal) * 100)) : 0;
              return (
                <div key={macro.label} className="space-y-1.5">
                  <div className="flex items-baseline justify-between text-xs">
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      {macro.label}
                    </span>
                    <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {macro.value}g{' '}
                      <span className="text-slate-400 dark:text-slate-500">/ {macro.goal}g</span>
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${macro.barClass} transition-[width] duration-300`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Meals logged for selected date */}
          <div className="border-t border-slate-100 dark:border-slate-800">
            <div className="px-5 py-3 flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Meals Logged ({dayMeals.length})
              </span>
              <button
                type="button"
                onClick={() => onNavigate('nutrition')}
                className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap"
              >
                Open diary
              </button>
            </div>
            {dayMeals.length === 0 ? (
              <div className="px-5 pb-5 text-xs text-slate-500 dark:text-slate-400">
                No meals logged for this date yet. Tap Log Meal to record your first entry.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {dayMeals.slice(0, 4).map((meal) => (
                  <div
                    key={meal.id}
                    className="px-5 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-800 dark:text-slate-100 truncate">
                        {meal.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {mealSlotMeta[meal.slot].label} · P {Math.round(meal.protein)}g · C{' '}
                        {Math.round(meal.carbs)}g · F {Math.round(meal.fats)}g
                      </p>
                    </div>
                    <span className="text-xs font-mono font-semibold tabular-nums text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0">
                      {meal.calories} kcal
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* 7-Day Adherence & Activity Chart */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              7-Day Calorie & Training Rhythm
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Daily intake compared against your {goals.calories.toLocaleString()} kcal target · Click any day to inspect
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600 dark:bg-emerald-500" />
              On target
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-amber-500" />
              Over target
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Droplets className="w-3.5 h-3.5 text-sky-500" />
              Active min shown below
            </span>
          </div>
        </div>

        <div className="relative pt-4">
          {/* Target dashed reference line */}
          <div
            className="absolute left-0 right-0 border-t border-dashed border-slate-300 dark:border-slate-700 pointer-events-none flex justify-end"
            style={{
              bottom: `${Math.round((goals.calories / maxChartCals) * 140) + 46}px`,
            }}
          >
            <span className="text-[10px] font-mono tabular-nums text-slate-400 dark:text-slate-500 bg-white dark:bg-slate-900 px-1 -translate-y-2">
              {goals.calories.toLocaleString()} kcal goal
            </span>
          </div>

          <div className="grid grid-cols-7 gap-2 sm:gap-4 items-end">
            {weeklySeries.map((point) => {
              const barHeightPx = Math.max(
                point.cals > 0 ? 8 : 2,
                Math.round((point.cals / maxChartCals) * 140)
              );
              const isOver = point.cals > goals.calories * 1.05;
              const isSelected = point.dateKey === selectedDate;

              return (
                <button
                  key={point.dateKey}
                  type="button"
                  onClick={() => onSelectDate(point.dateKey)}
                  className={`group flex flex-col items-center gap-1.5 rounded-xl p-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                    isSelected
                      ? 'bg-slate-100/90 dark:bg-slate-800/70'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {point.cals > 0 ? point.cals.toLocaleString() : '—'}
                  </span>
                  <div className="w-full h-[140px] flex items-end justify-center">
                    <div
                      className={`w-full max-w-[34px] rounded-t-lg transition-all duration-300 ${
                        point.cals === 0
                          ? 'bg-slate-200 dark:bg-slate-800'
                          : isOver
                            ? 'bg-amber-500 dark:bg-amber-400'
                            : 'bg-emerald-600 dark:bg-emerald-500'
                      } ${isSelected ? 'opacity-100' : 'opacity-85 group-hover:opacity-100'}`}
                      style={{ height: `${barHeightPx}px` }}
                    />
                  </div>
                  <span
                    className={`text-xs font-medium ${
                      isSelected
                        ? 'text-slate-900 dark:text-slate-100 font-semibold'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {formatShortDay(point.dateKey)}
                  </span>
                  <span className="text-[10px] font-mono tabular-nums text-slate-400 dark:text-slate-500">
                    {point.workoutMinutes > 0 ? `${point.workoutMinutes}m` : 'Rest'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
