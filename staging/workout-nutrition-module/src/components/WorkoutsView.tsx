import { useMemo, useState } from 'react';
import { Pencil, Play, Plus, Search, Trash2 } from 'lucide-react';
import type {
  UserPreferences,
  WorkoutCategory,
  WorkoutLog,
  WorkoutRoutine,
} from '../types/wellness';
import { DAY_LABELS_SHORT, formatWeight } from '../utils/dates';
import { RoutineEditorModal } from './RoutineEditorModal';

interface WorkoutsViewProps {
  routines: WorkoutRoutine[];
  workoutLogs: WorkoutLog[];
  unitSystem: UserPreferences['unitSystem'];
  onStartWorkout: (routine: WorkoutRoutine) => void;
  onAddRoutine: (routine: Omit<WorkoutRoutine, 'id'>) => void;
  onUpdateRoutine: (routine: WorkoutRoutine) => void;
  onDeleteRoutine: (routineId: string) => void;
  onDeleteLog: (logId: string) => void;
  onLoadStarters?: () => void;
}

const FILTER_OPTIONS: ('All' | WorkoutCategory)[] = [
  'All',
  'Strength',
  'Cardio',
  'Mobility',
  'Core',
];

export function WorkoutsView({
  routines,
  workoutLogs,
  unitSystem,
  onStartWorkout,
  onAddRoutine,
  onUpdateRoutine,
  onDeleteRoutine,
  onDeleteLog,
  onLoadStarters,
}: WorkoutsViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<'All' | WorkoutCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingRoutine, setEditingRoutine] = useState<WorkoutRoutine | null>(null);
  const [showEditor, setShowEditor] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filteredRoutines = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return routines.filter((r) => {
      if (categoryFilter !== 'All' && r.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.exercises.some((ex) => ex.name.toLowerCase().includes(q))
      );
    });
  }, [routines, categoryFilter, searchQuery]);

  const handleSaveRoutine = (data: Omit<WorkoutRoutine, 'id'> & { id?: string }) => {
    if (data.id) {
      onUpdateRoutine(data as WorkoutRoutine);
    } else {
      const { id: _unused, ...rest } = data;
      onAddRoutine(rest);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toolbar: Filter Tabs + Search + New Routine */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-xl overflow-x-auto">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => setCategoryFilter(opt)}
              className={`px-3.5 h-9 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                categoryFilter === opt
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {opt}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative flex-1 sm:w-56">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search routines or moves..."
              className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingRoutine(null);
              setShowEditor(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            New Routine
          </button>
        </div>
      </div>

      {/* Routine Library Grid */}
      {routines.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-10 text-center space-y-3">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Your workout library is empty
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Create your own custom weekly split or load our balanced starter routines designed to fit smoothly around daily prayers and work.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            {onLoadStarters && (
              <button
                type="button"
                onClick={onLoadStarters}
                className="px-4 h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium transition-colors whitespace-nowrap"
              >
                Load Starter Routines
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setEditingRoutine(null);
                setShowEditor(true);
              }}
              className="px-4 h-11 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium transition-colors whitespace-nowrap"
            >
              Build From Scratch
            </button>
          </div>
        </div>
      ) : filteredRoutines.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-8 text-center">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            No routines match your current filter.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filteredRoutines.map((routine) => {
            const scheduleText =
              routine.daysOfWeek.length > 0
                ? routine.daysOfWeek.map((d) => DAY_LABELS_SHORT[d]).join(', ')
                : 'Flexible';

            return (
              <article
                key={routine.id}
                className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl flex flex-col justify-between overflow-hidden"
              >
                <div className="p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                        {routine.name}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {routine.category} · {routine.scheduleSlot} · {routine.estimatedMinutes} min ·{' '}
                        {scheduleText}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingRoutine(routine);
                          setShowEditor(true);
                        }}
                        aria-label={`Edit ${routine.name}`}
                        className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      {confirmDeleteId === routine.id ? (
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteRoutine(routine.id);
                            setConfirmDeleteId(null);
                          }}
                          className="px-2.5 h-9 rounded-lg bg-rose-600 text-white text-xs font-medium whitespace-nowrap"
                        >
                          Delete?
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(routine.id)}
                          aria-label={`Delete ${routine.name}`}
                          className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {routine.description && (
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {routine.description}
                    </p>
                  )}

                  {/* Exercise Preview Table */}
                  <div className="border-t border-slate-100 dark:border-slate-800 pt-3 divide-y divide-slate-100 dark:divide-slate-800/80">
                    {routine.exercises.slice(0, 5).map((ex) => (
                      <div
                        key={ex.id}
                        className="py-2 flex items-center justify-between gap-3 text-xs"
                      >
                        <span className="text-slate-700 dark:text-slate-200 truncate">
                          {ex.name}
                        </span>
                        <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                          {ex.sets} × {ex.reps} · {formatWeight(ex.weightKg, unitSystem)}
                        </span>
                      </div>
                    ))}
                    {routine.exercises.length > 5 && (
                      <p className="pt-2 text-xs text-slate-400">
                        +{routine.exercises.length - 5} more exercises
                      </p>
                    )}
                  </div>
                </div>

                <div className="px-5 py-3.5 bg-slate-50/70 dark:bg-slate-950/40 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {routine.exercises.reduce((sum, ex) => sum + ex.sets, 0)} total sets
                  </span>
                  <button
                    type="button"
                    onClick={() => onStartWorkout(routine)}
                    className="inline-flex items-center gap-2 px-4 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium transition-colors whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Start Session
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Workout History Ledger */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Completed Session History
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            {workoutLogs.length} logged workout{workoutLogs.length === 1 ? '' : 's'}
          </p>
        </div>

        {workoutLogs.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            Completed workouts will appear here once you finish your first session.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-5">Date</th>
                  <th className="py-3 px-4">Routine</th>
                  <th className="py-3 px-4 text-right">Duration</th>
                  <th className="py-3 px-4 text-right">Sets</th>
                  <th className="py-3 px-4 text-right">Volume</th>
                  <th className="py-3 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {workoutLogs.slice(0, 20).map((log) => {
                  const vol =
                    unitSystem === 'imperial'
                      ? Math.round(log.totalVolumeKg * 2.20462)
                      : Math.round(log.totalVolumeKg);
                  return (
                    <tr
                      key={log.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                    >
                      <td className="py-3 px-5 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {log.date}
                      </td>
                      <td className="py-3 px-4">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                          {log.routineName}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {log.category}
                          {log.notes ? ` · ${log.notes}` : ''}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-right text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {log.durationMinutes} min
                      </td>
                      <td className="py-3 px-4 text-right text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {log.completedSets}/{log.totalSets}
                      </td>
                      <td className="py-3 px-4 text-right text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {vol > 0
                          ? `${vol.toLocaleString()} ${unitSystem === 'imperial' ? 'lb' : 'kg'}`
                          : 'Bodyweight'}
                      </td>
                      <td className="py-3 px-5 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteLog(log.id)}
                          aria-label={`Remove ${log.routineName} log`}
                          className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {showEditor && (
        <RoutineEditorModal
          initialRoutine={editingRoutine}
          unitSystem={unitSystem}
          onSave={handleSaveRoutine}
          onClose={() => setShowEditor(false)}
        />
      )}
    </div>
  );
}
