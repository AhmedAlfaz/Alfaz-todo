import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  addDays,
  formatDayNumber,
  formatLongDate,
  formatShortDay,
  getTodayKey,
  getWeekDates,
} from '../utils/dates';

interface DateStripProps {
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
  workoutDates: Set<string>;
  mealDates: Set<string>;
}

export function DateStrip({
  selectedDate,
  onSelectDate,
  workoutDates,
  mealDates,
}: DateStripProps) {
  const today = getTodayKey();
  const weekDates = getWeekDates(selectedDate);

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
      <div className="flex items-center justify-between gap-4 mb-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
            {formatLongDate(selectedDate)}
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {selectedDate !== today && (
            <button
              type="button"
              onClick={() => onSelectDate(today)}
              className="px-3 h-9 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Jump to Today
            </button>
          )}
          <button
            type="button"
            onClick={() => onSelectDate(addDays(selectedDate, -7))}
            aria-label="Previous week"
            className="w-9 h-9 flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onSelectDate(addDays(selectedDate, 7))}
            aria-label="Next week"
            className="w-9 h-9 flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {weekDates.map((dateKey) => {
          const isSelected = dateKey === selectedDate;
          const isToday = dateKey === today;
          const hasWorkout = workoutDates.has(dateKey);
          const hasMeal = mealDates.has(dateKey);

          return (
            <button
              key={dateKey}
              type="button"
              onClick={() => onSelectDate(dateKey)}
              className={`min-h-[56px] rounded-xl flex flex-col items-center justify-center gap-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                isSelected
                  ? 'bg-emerald-600 text-white'
                  : isToday
                    ? 'bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100/80 dark:hover:bg-emerald-950/70'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
              }`}
            >
              <span
                className={`text-[11px] font-medium ${
                  isSelected
                    ? 'text-emerald-100'
                    : isToday
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {formatShortDay(dateKey)}
              </span>
              <span className="text-sm font-mono font-semibold tabular-nums">
                {formatDayNumber(dateKey)}
              </span>
              <span className="flex items-center gap-1 h-1.5" aria-hidden="true">
                {hasWorkout && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isSelected ? 'bg-white' : 'bg-emerald-600 dark:bg-emerald-400'
                    }`}
                  />
                )}
                {hasMeal && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isSelected ? 'bg-emerald-200' : 'bg-amber-500 dark:bg-amber-400'
                    }`}
                  />
                )}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
