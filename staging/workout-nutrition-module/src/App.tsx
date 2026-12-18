import { useMemo, useState } from 'react';
import {
  Activity,
  Dumbbell,
  LayoutDashboard,
  LogIn,
  LogOut,
  Moon,
  Plus,
  SlidersHorizontal,
  Sun,
  Utensils,
} from 'lucide-react';
import { DateStrip } from './components/DateStrip';
import { GoalsView } from './components/GoalsView';
import { LiveWorkoutSession } from './components/LiveWorkoutSession';
import { LogMealModal } from './components/LogMealModal';
import { NutritionView } from './components/NutritionView';
import { OverviewView } from './components/OverviewView';
import { WorkoutsView } from './components/WorkoutsView';
import { useWellnessStore } from './hooks/useWellnessStore';
import type { ActiveTab, MealSlotKey, WorkoutRoutine } from './types/wellness';
import { getTodayKey } from './utils/dates';

const NAV_ITEMS: { id: ActiveTab; label: string; shortLabel: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', shortLabel: 'Today', icon: LayoutDashboard },
  { id: 'workouts', label: 'Workouts', shortLabel: 'Workouts', icon: Dumbbell },
  { id: 'nutrition', label: 'Nutrition', shortLabel: 'Nutrition', icon: Utensils },
  { id: 'goals', label: 'Goals & Sync', shortLabel: 'Goals', icon: SlidersHorizontal },
];

export default function App() {
  const store = useWellnessStore();
  const { state, user, cloudLoading, authError } = store;

  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayKey());
  const [activeSessionRoutine, setActiveSessionRoutine] = useState<WorkoutRoutine | null>(null);
  const [mealModalSlot, setMealModalSlot] = useState<MealSlotKey | null>(null);
  const [dismissSyncHint, setDismissSyncHint] = useState(false);

  const workoutDates = useMemo(
    () => new Set(state.workoutLogs.map((w) => w.date)),
    [state.workoutLogs]
  );

  const mealDates = useMemo(
    () => new Set(state.mealEntries.map((m) => m.date)),
    [state.mealEntries]
  );

  const handleStartWorkout = (routine: WorkoutRoutine) => {
    setActiveSessionRoutine(routine);
    setActiveTab('workouts');
  };

  const activeNavTitle =
    activeSessionRoutine && activeTab === 'workouts'
      ? `Active Workout · ${activeSessionRoutine.name}`
      : NAV_ITEMS.find((n) => n.id === activeTab)?.label || 'Overview';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 bg-white dark:bg-slate-900 border-r border-slate-200/80 dark:border-slate-800 sticky top-0 h-screen">
        <div className="h-16 px-6 flex items-center border-b border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className="flex items-center gap-2.5 text-left focus-visible:outline-none"
          >
            <span className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Activity className="w-4 h-4" />
            </span>
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
              Abdo
            </span>
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full h-11 px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Sidebar Bottom Controls */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
          {user ? (
            <div className="flex items-center justify-between gap-2 px-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {user.displayName || 'Abdo Member'}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {user.email}
                </p>
              </div>
              <button
                type="button"
                onClick={store.signOutUser}
                aria-label="Sign out"
                className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={store.signInWithGoogle}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5" />
              Sign in with Google
            </button>
          )}

          <div className="flex items-center justify-between px-2 pt-1">
            <a
              href="https://www.abdoapp.com"
              target="_blank"
              rel="noreferrer"
              className="text-[11px] text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors"
            >
              abdoapp.com
            </a>
            <button
              type="button"
              onClick={() =>
                store.updatePreferences({
                  theme: state.preferences.theme === 'dark' ? 'light' : 'dark',
                })
              }
              aria-label="Toggle color theme"
              className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {state.preferences.theme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar (Mobile: 52px compact; Desktop: 64px contextual header) */}
        <header className="sticky top-0 z-30 h-[52px] lg:h-16 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="lg:hidden w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Activity className="w-3.5 h-3.5" />
            </span>
            <h1 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
              <span className="hidden lg:inline text-slate-400 dark:text-slate-500 font-normal">
                Abdo /{' '}
              </span>
              {activeNavTitle}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeSessionRoutine && activeTab !== 'workouts' && (
              <button
                type="button"
                onClick={() => setActiveTab('workouts')}
                className="px-3.5 h-9 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium whitespace-nowrap shrink-0 transition-colors"
              >
                Resume Workout
              </button>
            )}
            {(!activeSessionRoutine || activeTab !== 'workouts') && (
              <button
                type="button"
                onClick={() => setMealModalSlot('meal_1')}
                className="inline-flex items-center gap-1.5 px-3.5 h-9 lg:h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Log Meal
              </button>
            )}
          </div>
        </header>

        {/* Scrollable Workspace */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 pb-20 lg:pb-10 space-y-6">
          {/* Calm Cloud Sync Hint when browsing in Guest Local Mode */}
          {!user && !dismissSyncHint && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Browsing with sample data saved locally. Sign in with Google to sync your workouts and nutrition goals across devices.
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={store.signInWithGoogle}
                  className="px-3.5 h-9 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors whitespace-nowrap"
                >
                  Sign in with Google
                </button>
                <button
                  type="button"
                  onClick={() => setDismissSyncHint(true)}
                  className="px-2.5 h-9 rounded-lg text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {authError && (
            <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-xl px-4 py-3 text-xs text-rose-700 dark:text-rose-300">
              {authError}
            </div>
          )}

          {/* Shared Date Calendar Strip on Overview & Nutrition */}
          {(activeTab === 'overview' || activeTab === 'nutrition') && (
            <DateStrip
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              workoutDates={workoutDates}
              mealDates={mealDates}
            />
          )}

          {/* Loading Skeleton when syncing user profile on sign-in */}
          {cloudLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-28 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 animate-pulse"
                />
              ))}
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <OverviewView
                  state={state}
                  selectedDate={selectedDate}
                  onSelectDate={setSelectedDate}
                  onNavigate={setActiveTab}
                  onStartWorkout={handleStartWorkout}
                  onQuickLogMeal={() => setMealModalSlot('meal_1')}
                  onAdjustWater={store.adjustWater}
                  onLoadStarters={store.loadStarterRoutines}
                />
              )}

              {activeTab === 'workouts' &&
                (activeSessionRoutine ? (
                  <LiveWorkoutSession
                    routine={activeSessionRoutine}
                    dateKey={selectedDate}
                    unitSystem={state.preferences.unitSystem}
                    onComplete={(log) => {
                      store.addWorkoutLog(log);
                      setActiveSessionRoutine(null);
                    }}
                    onCancel={() => setActiveSessionRoutine(null)}
                  />
                ) : (
                  <WorkoutsView
                    routines={state.routines}
                    workoutLogs={state.workoutLogs}
                    unitSystem={state.preferences.unitSystem}
                    onStartWorkout={handleStartWorkout}
                    onAddRoutine={store.addRoutine}
                    onUpdateRoutine={store.updateRoutine}
                    onDeleteRoutine={store.deleteRoutine}
                    onDeleteLog={store.deleteWorkoutLog}
                    onLoadStarters={store.loadStarterRoutines}
                  />
                ))}

              {activeTab === 'nutrition' && (
                <NutritionView
                  selectedDate={selectedDate}
                  mealEntries={state.mealEntries}
                  waterMl={state.waterByDate[selectedDate] || 0}
                  goals={state.goals}
                  preferences={state.preferences}
                  onOpenLogModal={(slot) => setMealModalSlot(slot)}
                  onDeleteMeal={store.deleteMealEntry}
                  onAdjustWater={store.adjustWater}
                  onToggleFastingMode={() =>
                    store.updatePreferences({
                      fastingMode: !state.preferences.fastingMode,
                    })
                  }
                />
              )}

              {activeTab === 'goals' && (
                <GoalsView
                  goals={state.goals}
                  preferences={state.preferences}
                  user={user}
                  authError={authError}
                  onUpdateGoals={store.updateGoals}
                  onUpdatePreferences={store.updatePreferences}
                  onSignIn={store.signInWithGoogle}
                  onSignOut={store.signOutUser}
                  onExportBackup={store.exportBackup}
                  onImportBackup={store.importBackup}
                  onLoadStarterRoutines={store.loadStarterRoutines}
                  onClearLogs={store.clearDailyLogs}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Mobile Fixed Bottom Thumb Navigation (56px height; total sticky <= 15% mobile viewport) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-4"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                isActive
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-medium leading-none">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Meal Logging Modal */}
      {mealModalSlot && (
        <LogMealModal
          dateKey={selectedDate}
          initialSlot={mealModalSlot}
          fastingMode={state.preferences.fastingMode}
          foodLibrary={state.foodLibrary}
          onLogMeal={store.addMealEntry}
          onDeleteCustomFood={store.deleteCustomFood}
          onClose={() => setMealModalSlot(null)}
        />
      )}
    </div>
  );
}
