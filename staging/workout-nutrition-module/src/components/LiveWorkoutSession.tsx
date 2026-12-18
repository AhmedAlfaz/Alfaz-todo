import { useEffect, useMemo, useState } from 'react';
import { Check, Clock, Plus, Timer, X } from 'lucide-react';
import type {
  LoggedExercise,
  UserPreferences,
  WorkoutLog,
  WorkoutRoutine,
} from '../types/wellness';
import {
  fromDisplayWeightNumber,
  toDisplayWeightNumber,
} from '../utils/dates';

interface LiveWorkoutSessionProps {
  routine: WorkoutRoutine;
  dateKey: string;
  unitSystem: UserPreferences['unitSystem'];
  onComplete: (log: Omit<WorkoutLog, 'id'>) => void;
  onCancel: () => void;
}

function formatClock(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function LiveWorkoutSession({
  routine,
  dateKey,
  unitSystem,
  onComplete,
  onCancel,
}: LiveWorkoutSessionProps) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [restRemaining, setRestRemaining] = useState(0);
  const [restTotal, setRestTotal] = useState(60);
  const [notes, setNotes] = useState('');
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const [exercises, setExercises] = useState<LoggedExercise[]>(() =>
    routine.exercises.map((ex) => ({
      exerciseId: ex.id,
      name: ex.name,
      muscleGroup: ex.muscleGroup,
      restSeconds: ex.restSeconds,
      sets: Array.from({ length: ex.sets }, (_, i) => ({
        setNumber: i + 1,
        targetReps: ex.reps,
        actualReps: ex.reps,
        weightKg: ex.weightKg,
        completed: false,
      })),
    }))
  );

  // Elapsed workout timer
  useEffect(() => {
    const id = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Rest countdown timer
  useEffect(() => {
    if (restRemaining <= 0) return;
    const id = window.setInterval(() => {
      setRestRemaining((r) => Math.max(0, r - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [restRemaining > 0]);

  const stats = useMemo(() => {
    let completedSets = 0;
    let totalSets = 0;
    let totalVolumeKg = 0;

    exercises.forEach((ex) => {
      ex.sets.forEach((set) => {
        totalSets += 1;
        if (set.completed) {
          completedSets += 1;
          const numericReps = parseInt(set.actualReps, 10);
          if (!Number.isNaN(numericReps) && set.weightKg > 0) {
            totalVolumeKg += numericReps * set.weightKg;
          }
        }
      });
    });

    const durationMinutes = Math.max(1, Math.round(elapsedSeconds / 60) || routine.estimatedMinutes);
    const kcalPerMin =
      routine.category === 'Cardio'
        ? 8.5
        : routine.category === 'Strength'
          ? 6.5
          : routine.category === 'Core'
            ? 5.5
            : 4;
    const activeFactor = totalSets > 0 ? Math.max(0.25, completedSets / totalSets) : 1;
    const caloriesBurned = Math.round(durationMinutes * kcalPerMin * activeFactor);

    return { completedSets, totalSets, totalVolumeKg, caloriesBurned };
  }, [exercises, elapsedSeconds, routine.category, routine.estimatedMinutes]);

  const toggleSet = (exIdx: number, setIdx: number) => {
    const targetEx = exercises[exIdx];
    const willComplete = !targetEx.sets[setIdx].completed;

    setExercises((prev) =>
      prev.map((ex, i) =>
        i !== exIdx
          ? ex
          : {
              ...ex,
              sets: ex.sets.map((s, j) =>
                j !== setIdx ? s : { ...s, completed: !s.completed }
              ),
            }
      )
    );

    if (willComplete && targetEx.restSeconds > 0) {
      setRestTotal(targetEx.restSeconds);
      setRestRemaining(targetEx.restSeconds);
    }
  };

  const updateSetField = (
    exIdx: number,
    setIdx: number,
    field: 'actualReps' | 'weightKg',
    value: string | number
  ) => {
    setExercises((prev) =>
      prev.map((ex, i) =>
        i !== exIdx
          ? ex
          : {
              ...ex,
              sets: ex.sets.map((s, j) => (j !== setIdx ? s : { ...s, [field]: value })),
            }
      )
    );
  };

  const addExtraSet = (exIdx: number) => {
    setExercises((prev) =>
      prev.map((ex, i) => {
        if (i !== exIdx || ex.sets.length >= 12) return ex;
        const last = ex.sets[ex.sets.length - 1];
        return {
          ...ex,
          sets: [
            ...ex.sets,
            {
              setNumber: ex.sets.length + 1,
              targetReps: last?.targetReps || '10',
              actualReps: last?.actualReps || '10',
              weightKg: last?.weightKg || 0,
              completed: false,
            },
          ],
        };
      })
    );
  };

  const handleFinish = () => {
    const durationMinutes = Math.max(
      1,
      elapsedSeconds >= 60 ? Math.round(elapsedSeconds / 60) : routine.estimatedMinutes
    );
    onComplete({
      date: dateKey,
      routineId: routine.id,
      routineName: routine.name,
      category: routine.category,
      durationMinutes,
      caloriesBurned: stats.caloriesBurned,
      totalVolumeKg: Math.round(stats.totalVolumeKg),
      completedSets: stats.completedSets,
      totalSets: Math.max(1, stats.totalSets),
      exercises,
      completedAt: new Date().toISOString(),
      notes: notes.trim().slice(0, 500),
    });
  };

  const unitLabel = unitSystem === 'imperial' ? 'lb' : 'kg';
  const displayVolume =
    unitSystem === 'imperial'
      ? Math.round(stats.totalVolumeKg * 2.20462)
      : Math.round(stats.totalVolumeKg);

  return (
    <div className="space-y-5">
      {/* Active Session Sticky Command Header */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
              Active Session · {routine.category} · {dateKey}
            </p>
            <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
              {routine.name}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-5 text-xs">
              <div>
                <p className="text-slate-500 dark:text-slate-400">Elapsed</p>
                <p className="text-base font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  {formatClock(elapsedSeconds)}
                </p>
              </div>
              <div>
                <p className="text-slate-500 dark:text-slate-400">Sets</p>
                <p className="text-base font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {stats.completedSets}/{stats.totalSets}
                </p>
              </div>
              <div>
                <p className="text-slate-500 dark:text-slate-400">Volume</p>
                <p className="text-base font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {displayVolume.toLocaleString()} {unitLabel}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {confirmDiscard ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onCancel}
                    className="px-3 h-10 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium whitespace-nowrap"
                  >
                    Confirm Discard
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDiscard(false)}
                    className="px-3 h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap"
                  >
                    Keep Going
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDiscard(true)}
                  className="px-3.5 h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  Discard
                </button>
              )}
              <button
                type="button"
                onClick={handleFinish}
                className="px-4 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors whitespace-nowrap"
              >
                Finish & Save
              </button>
            </div>
          </div>
        </div>

        {/* Interactive Rest Timer Bar */}
        {restRemaining > 0 && (
          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <Timer className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-medium text-slate-700 dark:text-slate-200">
                    Rest Timer
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                    {formatClock(restRemaining)}
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-600 transition-[width] duration-500"
                    style={{
                      width: `${Math.min(100, Math.round((restRemaining / Math.max(1, restTotal)) * 100))}%`,
                    }}
                  />
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setRestRemaining((r) => Math.max(0, r - 15))}
                className="px-2.5 h-9 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                -15s
              </button>
              <button
                type="button"
                onClick={() => {
                  setRestRemaining((r) => r + 15);
                  setRestTotal((t) => Math.max(t, restRemaining + 15));
                }}
                className="px-2.5 h-9 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                +15s
              </button>
              <button
                type="button"
                onClick={() => setRestRemaining(0)}
                aria-label="Skip rest"
                className="px-2.5 h-9 rounded-lg text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 inline-flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" />
                Skip
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Exercise Check-off List */}
      <div className="space-y-4">
        {exercises.map((exercise, exIdx) => (
          <div
            key={exercise.exerciseId}
            className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {exercise.name}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {exercise.muscleGroup} · Rest {exercise.restSeconds}s
                </p>
              </div>
              <button
                type="button"
                onClick={() => addExtraSet(exIdx)}
                className="inline-flex items-center gap-1 px-2.5 h-9 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Set
              </button>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              <div className="grid grid-cols-12 gap-2 px-5 py-2 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                <span className="col-span-2">Set</span>
                <span className="col-span-4">Weight ({unitLabel})</span>
                <span className="col-span-4">Reps / Time</span>
                <span className="col-span-2 text-right">Done</span>
              </div>

              {exercise.sets.map((set, setIdx) => (
                <div
                  key={set.setNumber}
                  className={`grid grid-cols-12 gap-2 px-5 py-2.5 items-center transition-colors ${
                    set.completed
                      ? 'bg-emerald-50/50 dark:bg-emerald-950/20'
                      : ''
                  }`}
                >
                  <span className="col-span-2 text-xs font-mono font-medium tabular-nums text-slate-500 dark:text-slate-400">
                    #{set.setNumber}
                  </span>

                  <div className="col-span-4">
                    <input
                      type="number"
                      min={0}
                      step={0.5}
                      value={toDisplayWeightNumber(set.weightKg, unitSystem)}
                      onChange={(e) =>
                        updateSetField(
                          exIdx,
                          setIdx,
                          'weightKg',
                          fromDisplayWeightNumber(
                            Math.max(0, Number(e.target.value) || 0),
                            unitSystem
                          )
                        )
                      }
                      aria-label={`Set ${set.setNumber} weight`}
                      className="w-full max-w-[110px] h-10 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div className="col-span-4">
                    <input
                      type="text"
                      value={set.actualReps}
                      onChange={(e) =>
                        updateSetField(exIdx, setIdx, 'actualReps', e.target.value)
                      }
                      aria-label={`Set ${set.setNumber} reps`}
                      className="w-full max-w-[110px] h-10 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div className="col-span-2 flex justify-end">
                    <button
                      type="button"
                      onClick={() => toggleSet(exIdx, setIdx)}
                      aria-label={`Mark set ${set.setNumber} complete`}
                      className={`w-11 h-11 rounded-xl flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                        set.completed
                          ? 'bg-emerald-600 text-white'
                          : 'border border-slate-200 dark:border-slate-700 text-slate-400 hover:border-emerald-500 hover:text-emerald-600'
                      }`}
                    >
                      <Check className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Session Notes */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5">
        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
          Session Notes (Optional)
        </label>
        <textarea
          rows={2}
          maxLength={500}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Energy level, form cues, or weight progression for next session..."
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
        />
      </div>
    </div>
  );
}
