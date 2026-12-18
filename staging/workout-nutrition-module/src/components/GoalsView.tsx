import { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Calculator,
  Check,
  Cloud,
  Download,
  LogOut,
  Moon,
  Sun,
  Upload,
} from 'lucide-react';
import type { NutritionGoals, UserPreferences } from '../types/wellness';
import { getTodayKey } from '../utils/dates';

interface GoalsViewProps {
  goals: NutritionGoals;
  preferences: UserPreferences;
  user: User | null;
  authError: string | null;
  onUpdateGoals: (goals: NutritionGoals) => void;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onExportBackup: () => string;
  onImportBackup: (json: string) => { ok: boolean; error?: string };
  onLoadStarterRoutines: () => void;
  onClearLogs: () => void;
}

export function GoalsView({
  goals,
  preferences,
  user,
  authError,
  onUpdateGoals,
  onUpdatePreferences,
  onSignIn,
  onSignOut,
  onExportBackup,
  onImportBackup,
  onLoadStarterRoutines,
  onClearLogs,
}: GoalsViewProps) {
  const [formGoals, setFormGoals] = useState<NutritionGoals>(goals);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setFormGoals(goals);
  }, [goals]);

  // TDEE Calculator State
  const [sex, setSex] = useState<'male' | 'female'>('male');
  const [age, setAge] = useState('29');
  const [heightCm, setHeightCm] = useState('176');
  const [weightKg, setWeightKg] = useState('76');
  const [activity, setActivity] = useState<'1.375' | '1.55' | '1.725'>('1.55');
  const [objective, setObjective] = useState<'cut' | 'maintain' | 'gain'>('maintain');

  // Backup / Reset states
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [backupMessage, setBackupMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  // Sync local form if cloud goals change externally
  const handleGoalChange = (key: keyof NutritionGoals, value: string) => {
    setFormGoals((prev) => ({
      ...prev,
      [key]: Math.max(0, Number(value) || 0),
    }));
    setSavedNotice(false);
  };

  const handleSaveGoals = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateGoals(formGoals);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  };

  // Mifflin-St Jeor TDEE + Balanced Macro Calculator
  const calcResult = (() => {
    const w = Math.max(35, Number(weightKg) || 75);
    const h = Math.max(120, Number(heightCm) || 175);
    const a = Math.max(15, Number(age) || 28);
    const bmr = 10 * w + 6.25 * h - 5 * a + (sex === 'male' ? 5 : -161);
    const tdee = Math.round(bmr * Number(activity));
    const calories =
      objective === 'cut'
        ? Math.round(tdee * 0.85)
        : objective === 'gain'
          ? Math.round(tdee * 1.1)
          : tdee;
    const protein = Math.round(w * (objective === 'cut' ? 2.1 : 1.9));
    const fats = Math.round((calories * 0.27) / 9);
    const carbs = Math.max(50, Math.round((calories - protein * 4 - fats * 9) / 4));
    const fiber = Math.max(24, Math.round((calories / 1000) * 14));
    const waterMl = Math.round((w * 35) / 250) * 250;
    return { tdee, calories, protein, carbs, fats, fiber, waterMl };
  })();

  const applyCalculatedTargets = () => {
    const next: NutritionGoals = {
      ...formGoals,
      calories: calcResult.calories,
      protein: calcResult.protein,
      carbs: calcResult.carbs,
      fats: calcResult.fats,
      fiber: calcResult.fiber,
      waterMl: calcResult.waterMl,
    };
    setFormGoals(next);
    onUpdateGoals(next);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleDownloadBackup = () => {
    const json = onExportBackup();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `abdoapp-wellness-backup-${getTodayKey()}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setBackupMessage({ type: 'success', text: 'Backup exported to your device.' });
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = onImportBackup(String(reader.result || ''));
      if (result.ok) {
        setBackupMessage({ type: 'success', text: 'Backup restored successfully.' });
      } else {
        setBackupMessage({ type: 'error', text: result.error || 'Import failed.' });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Daily Targets Editor */}
        <form
          onSubmit={handleSaveGoals}
          className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 space-y-5"
        >
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Daily Nutrition & Training Targets
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Used across your Overview progress rings, calorie chart, and macro bars
              </p>
            </div>
            {savedNotice && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                <Check className="w-3.5 h-3.5" />
                Saved
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Calories (kcal)
              </label>
              <input
                type="number"
                min={800}
                max={10000}
                value={formGoals.calories}
                onChange={(e) => handleGoalChange('calories', e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Protein (g)
              </label>
              <input
                type="number"
                min={20}
                max={600}
                value={formGoals.protein}
                onChange={(e) => handleGoalChange('protein', e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Carbs (g)
              </label>
              <input
                type="number"
                min={0}
                max={1200}
                value={formGoals.carbs}
                onChange={(e) => handleGoalChange('carbs', e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Fats (g)
              </label>
              <input
                type="number"
                min={10}
                max={400}
                value={formGoals.fats}
                onChange={(e) => handleGoalChange('fats', e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Fiber (g)
              </label>
              <input
                type="number"
                min={0}
                max={150}
                value={formGoals.fiber}
                onChange={(e) => handleGoalChange('fiber', e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Hydration (ml)
              </label>
              <input
                type="number"
                min={500}
                max={10000}
                step={250}
                value={formGoals.waterMl}
                onChange={(e) => handleGoalChange('waterMl', e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums"
              />
            </div>
            <div className="col-span-2 sm:col-span-3">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Weekly Training Days Target
              </label>
              <div className="grid grid-cols-7 gap-1.5">
                {[1, 2, 3, 4, 5, 6, 7].map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => handleGoalChange('weeklyWorkoutTarget', String(days))}
                    className={`h-10 rounded-xl text-xs font-mono font-medium transition-colors ${
                      formGoals.weeklyWorkoutTarget === days
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {days}d
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-2 flex justify-end border-t border-slate-100 dark:border-slate-800">
            <button
              type="submit"
              className="px-5 h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium transition-colors whitespace-nowrap"
            >
              Save Daily Goals
            </button>
          </div>
        </form>

        {/* Right: Smart TDEE & Macro Calculator */}
        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Calculator className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Goal Calculator
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                Profile
              </label>
              <select
                value={sex}
                onChange={(e) => setSex(e.target.value as 'male' | 'female')}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              >
                <option value="male">Male</option>
                <option value="female">Female</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">Age</label>
              <input
                type="number"
                min={15}
                max={95}
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                Height (cm)
              </label>
              <input
                type="number"
                min={120}
                max={230}
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                Weight (kg)
              </label>
              <input
                type="number"
                min={35}
                max={220}
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono tabular-nums"
              />
            </div>
            <div className="col-span-2">
              <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                Activity Level
              </label>
              <select
                value={activity}
                onChange={(e) => setActivity(e.target.value as '1.375' | '1.55' | '1.725')}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              >
                <option value="1.375">Lightly Active (1–3 sessions/wk)</option>
                <option value="1.55">Moderately Active (3–5 sessions/wk)</option>
                <option value="1.725">Very Active (6–7 sessions/wk)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                ['cut', 'Lean Cut'],
                ['maintain', 'Maintain'],
                ['gain', 'Muscle Gain'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setObjective(val)}
                className={`h-9 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  objective === val
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400">Estimated Maintenance</span>
              <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200">
                {calcResult.tdee.toLocaleString()} kcal
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400">Recommended Intake</span>
              <span className="font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                {calcResult.calories.toLocaleString()} kcal
              </span>
            </div>
            <p className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
              P {calcResult.protein}g · C {calcResult.carbs}g · F {calcResult.fats}g · Water{' '}
              {(calcResult.waterMl / 1000).toFixed(2)} L
            </p>
          </div>

          <button
            type="button"
            onClick={applyCalculatedTargets}
            className="w-full h-11 rounded-xl border border-emerald-600 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-xs font-semibold transition-colors"
          >
            Apply Calculated Targets
          </button>
        </section>
      </div>

      {/* Preferences & AbdoApp Cloud Sync / Backup */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Preferences */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Schedule & Display Preferences
          </h2>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            <div className="py-3.5 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Meal Schedule Mode
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Switch between standard meals and Suhoor / Iftar fasting slots
                </p>
              </div>
              <button
                type="button"
                onClick={() => onUpdatePreferences({ fastingMode: !preferences.fastingMode })}
                className={`px-3.5 h-9 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  preferences.fastingMode
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {preferences.fastingMode ? 'Fasting Active' : 'Standard'}
              </button>
            </div>

            <div className="py-3.5 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Measurement Units
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Applied to weights, volume totals, and hydration
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg shrink-0">
                <button
                  type="button"
                  onClick={() => onUpdatePreferences({ unitSystem: 'metric' })}
                  className={`px-3 h-8 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    preferences.unitSystem === 'metric'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Metric
                </button>
                <button
                  type="button"
                  onClick={() => onUpdatePreferences({ unitSystem: 'imperial' })}
                  className={`px-3 h-8 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    preferences.unitSystem === 'imperial'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Imperial
                </button>
              </div>
            </div>

            <div className="py-3.5 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Theme Appearance
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Comfortable day and night contrast
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onUpdatePreferences({
                    theme: preferences.theme === 'dark' ? 'light' : 'dark',
                  })
                }
                className="inline-flex items-center gap-2 px-3.5 h-9 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                {preferences.theme === 'dark' ? (
                  <>
                    <Sun className="w-3.5 h-3.5" />
                    Light Mode
                  </>
                ) : (
                  <>
                    <Moon className="w-3.5 h-3.5" />
                    Dark Mode
                  </>
                )}
              </button>
            </div>
          </div>
        </section>

        {/* Cloud Sync & Portable Backup */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Cloud Sync & Portable Backup
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Sync across devices via Firebase or export portable AbdoApp JSON backups
              </p>
            </div>
            <Cloud className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          </div>

          <div className="py-3 border-y border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                {user ? user.displayName || user.email : 'Local Preview Mode'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {user
                  ? `Cloud sync active · ${user.email}`
                  : 'Sign in with Google to save your data across devices'}
              </p>
            </div>
            {user ? (
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex items-center justify-center gap-1.5 px-4 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium whitespace-nowrap shrink-0"
              >
                Sign in with Google
              </button>
            )}
          </div>

          {authError && (
            <p className="text-xs text-rose-600 dark:text-rose-400">{authError}</p>
          )}

          {backupMessage && (
            <p
              className={`text-xs font-medium ${
                backupMessage.type === 'success'
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {backupMessage.text}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleDownloadBackup}
              className="inline-flex items-center gap-1.5 px-3.5 h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Export JSON
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              Import JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileImport}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => {
                onLoadStarterRoutines();
                setBackupMessage({ type: 'success', text: 'Starter routines loaded.' });
              }}
              className="px-3.5 h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              Load Starter Routines
            </button>

            {confirmClear ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onClearLogs();
                    setConfirmClear(false);
                    setBackupMessage({ type: 'success', text: 'Daily logs cleared.' });
                  }}
                  className="px-3 h-10 rounded-xl bg-rose-600 text-white text-xs font-medium whitespace-nowrap"
                >
                  Confirm Clear Logs
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-3 h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="px-3.5 h-10 rounded-xl text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 whitespace-nowrap"
              >
                Clear Daily Logs
              </button>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
