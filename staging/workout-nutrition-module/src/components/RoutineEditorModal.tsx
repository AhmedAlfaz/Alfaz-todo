import { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import type {
  ExerciseTemplate,
  ScheduleSlot,
  UserPreferences,
  WorkoutCategory,
  WorkoutRoutine,
} from '../types/wellness';
import {
  DAY_LABELS_SHORT,
  createId,
  fromDisplayWeightNumber,
  toDisplayWeightNumber,
} from '../utils/dates';

interface RoutineEditorModalProps {
  initialRoutine?: WorkoutRoutine | null;
  unitSystem: UserPreferences['unitSystem'];
  onSave: (routine: Omit<WorkoutRoutine, 'id'> & { id?: string }) => void;
  onClose: () => void;
}

const CATEGORIES: WorkoutCategory[] = ['Strength', 'Cardio', 'Mobility', 'Core'];
const SLOTS: ScheduleSlot[] = [
  'After Fajr',
  'Morning',
  'Midday',
  'After Asr',
  'Evening',
  'Anytime',
];

export function RoutineEditorModal({
  initialRoutine,
  unitSystem,
  onSave,
  onClose,
}: RoutineEditorModalProps) {
  const [name, setName] = useState(initialRoutine?.name || '');
  const [category, setCategory] = useState<WorkoutCategory>(
    initialRoutine?.category || 'Strength'
  );
  const [scheduleSlot, setScheduleSlot] = useState<ScheduleSlot>(
    initialRoutine?.scheduleSlot || 'After Fajr'
  );
  const [estimatedMinutes, setEstimatedMinutes] = useState(
    String(initialRoutine?.estimatedMinutes || 40)
  );
  const [description, setDescription] = useState(initialRoutine?.description || '');
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>(
    initialRoutine?.daysOfWeek || [1, 3, 5]
  );
  const [exercises, setExercises] = useState<ExerciseTemplate[]>(
    initialRoutine?.exercises.length
      ? initialRoutine.exercises
      : [
          {
            id: createId('ex'),
            name: 'Push-Ups',
            muscleGroup: 'Chest',
            sets: 3,
            reps: '12',
            weightKg: 0,
            restSeconds: 60,
          },
        ]
  );
  const [error, setError] = useState<string | null>(null);

  const toggleDay = (dayIndex: number) => {
    setDaysOfWeek((prev) =>
      prev.includes(dayIndex)
        ? prev.filter((d) => d !== dayIndex)
        : [...prev, dayIndex].sort((a, b) => a - b)
    );
  };

  const addExerciseRow = () => {
    if (exercises.length >= 25) return;
    setExercises((prev) => [
      ...prev,
      {
        id: createId('ex'),
        name: '',
        muscleGroup: 'Full Body',
        sets: 3,
        reps: '10',
        weightKg: 0,
        restSeconds: 60,
      },
    ]);
  };

  const updateExercise = (index: number, patch: Partial<ExerciseTemplate>) => {
    setExercises((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item))
    );
  };

  const removeExercise = (index: number) => {
    if (exercises.length <= 1) return;
    setExercises((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Please enter a routine name.');
      return;
    }
    const validExercises = exercises
      .map((ex) => ({
        ...ex,
        name: ex.name.trim(),
        muscleGroup: ex.muscleGroup.trim() || 'General',
        reps: ex.reps.trim() || '10',
        sets: Math.max(1, Math.min(20, Number(ex.sets) || 3)),
        weightKg: Math.max(0, Number(ex.weightKg) || 0),
        restSeconds: Math.max(10, Math.min(600, Number(ex.restSeconds) || 60)),
      }))
      .filter((ex) => ex.name.length > 0);

    if (validExercises.length === 0) {
      setError('Add at least one named exercise to this routine.');
      return;
    }

    onSave({
      id: initialRoutine?.id,
      name: trimmedName.slice(0, 100),
      category,
      scheduleSlot,
      daysOfWeek,
      estimatedMinutes: Math.max(5, Math.min(300, Number(estimatedMinutes) || 30)),
      description: description.trim().slice(0, 300),
      exercises: validExercises.slice(0, 25),
    });
    onClose();
  };

  const unitLabel = unitSystem === 'imperial' ? 'lb' : 'kg';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={initialRoutine ? 'Edit Routine' : 'New Workout Routine'}
    >
      <div className="w-full sm:max-w-2xl max-h-[92vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {initialRoutine ? 'Edit Routine' : 'Create Workout Routine'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-5">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs font-medium text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Routine Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setError(null);
                }}
                maxLength={100}
                placeholder="e.g., Upper Body Strength & Core"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as WorkoutCategory)}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Preferred Daily Window
              </label>
              <select
                value={scheduleSlot}
                onChange={(e) => setScheduleSlot(e.target.value as ScheduleSlot)}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {SLOTS.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Estimated Duration (min)
              </label>
              <input
                type="number"
                min={5}
                max={300}
                value={estimatedMinutes}
                onChange={(e) => setEstimatedMinutes(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Short Note (Optional)
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={300}
                placeholder="Focus on controlled tempo..."
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          {/* Weekday Schedule Selector */}
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
              Scheduled Days
            </label>
            <div className="grid grid-cols-7 gap-1.5">
              {DAY_LABELS_SHORT.map((label, idx) => {
                const active = daysOfWeek.includes(idx);
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => toggleDay(idx)}
                    className={`h-10 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Exercises Builder */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Exercises ({exercises.length}/25)
              </label>
              <button
                type="button"
                onClick={addExerciseRow}
                disabled={exercises.length >= 25}
                className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 transition-colors disabled:opacity-40 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Exercise
              </button>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              {exercises.map((ex, idx) => (
                <div key={ex.id} className="p-3.5 space-y-2.5 bg-slate-50/40 dark:bg-slate-950/30">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-slate-400 w-5 shrink-0">
                      {idx + 1}.
                    </span>
                    <input
                      type="text"
                      value={ex.name}
                      onChange={(e) => updateExercise(idx, { name: e.target.value })}
                      placeholder="Exercise name"
                      className="flex-1 h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                    <input
                      type="text"
                      value={ex.muscleGroup}
                      onChange={(e) => updateExercise(idx, { muscleGroup: e.target.value })}
                      placeholder="Muscle"
                      className="w-28 sm:w-36 h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                    <button
                      type="button"
                      onClick={() => removeExercise(idx)}
                      disabled={exercises.length <= 1}
                      aria-label="Remove exercise"
                      className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-30 transition-colors shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-4 gap-2 pl-7">
                    <div>
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                        Sets
                      </span>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={ex.sets}
                        onChange={(e) =>
                          updateExercise(idx, { sets: Math.max(1, Number(e.target.value) || 1) })
                        }
                        className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono tabular-nums"
                      />
                    </div>
                    <div>
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                        Reps / Time
                      </span>
                      <input
                        type="text"
                        value={ex.reps}
                        onChange={(e) => updateExercise(idx, { reps: e.target.value })}
                        placeholder="10 or 45s"
                        className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono tabular-nums"
                      />
                    </div>
                    <div>
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                        Weight ({unitLabel})
                      </span>
                      <input
                        type="number"
                        min={0}
                        step={0.5}
                        value={toDisplayWeightNumber(ex.weightKg, unitSystem)}
                        onChange={(e) =>
                          updateExercise(idx, {
                            weightKg: fromDisplayWeightNumber(
                              Math.max(0, Number(e.target.value) || 0),
                              unitSystem
                            ),
                          })
                        }
                        className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono tabular-nums"
                      />
                    </div>
                    <div>
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                        Rest (sec)
                      </span>
                      <input
                        type="number"
                        min={10}
                        max={600}
                        step={5}
                        value={ex.restSeconds}
                        onChange={(e) =>
                          updateExercise(idx, {
                            restSeconds: Math.max(10, Number(e.target.value) || 60),
                          })
                        }
                        className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono tabular-nums"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 h-11 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium transition-colors whitespace-nowrap"
            >
              {initialRoutine ? 'Save Changes' : 'Save Routine'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
