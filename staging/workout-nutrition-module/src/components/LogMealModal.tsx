import { useMemo, useState } from 'react';
import { Plus, Search, Trash2, X } from 'lucide-react';
import type { FoodItem, MealEntry, MealSlotKey } from '../types/wellness';
import { MEAL_SLOT_KEYS, getMealSlotMeta } from '../utils/dates';

interface LogMealModalProps {
  dateKey: string;
  initialSlot: MealSlotKey;
  fastingMode: boolean;
  foodLibrary: FoodItem[];
  onLogMeal: (entry: Omit<MealEntry, 'id' | 'loggedAt'>, saveToLibrary?: boolean) => void;
  onDeleteCustomFood: (foodId: string) => void;
  onClose: () => void;
}

const SERVING_PRESETS = [0.5, 1, 1.5, 2];

export function LogMealModal({
  dateKey,
  initialSlot,
  fastingMode,
  foodLibrary,
  onLogMeal,
  onDeleteCustomFood,
  onClose,
}: LogMealModalProps) {
  const [mode, setMode] = useState<'library' | 'custom'>('library');
  const [slot, setSlot] = useState<MealSlotKey>(initialSlot);
  const [search, setSearch] = useState('');
  const [servings, setServings] = useState(1);

  // Custom form fields
  const [name, setName] = useState('');
  const [servingLabel, setServingLabel] = useState('1 serving');
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fats, setFats] = useState('');
  const [fiber, setFiber] = useState('');
  const [saveToLibrary, setSaveToLibrary] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const slotMeta = getMealSlotMeta(fastingMode);

  const filteredFoods = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return foodLibrary;
    return foodLibrary.filter(
      (f) =>
        f.name.toLowerCase().includes(q) || f.servingLabel.toLowerCase().includes(q)
    );
  }, [foodLibrary, search]);

  const handleQuickAdd = (food: FoodItem) => {
    onLogMeal({
      date: dateKey,
      slot,
      name: food.name,
      servingLabel: food.servingLabel,
      servings,
      calories: Math.round(food.calories * servings),
      protein: Math.round(food.protein * servings * 10) / 10,
      carbs: Math.round(food.carbs * servings * 10) / 10,
      fats: Math.round(food.fats * servings * 10) / 10,
      fiber: Math.round(food.fiber * servings * 10) / 10,
    });
    onClose();
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Enter a meal or food name.');
      return;
    }
    const cals = Math.max(0, Number(calories) || 0);
    const p = Math.max(0, Number(protein) || 0);
    const c = Math.max(0, Number(carbs) || 0);
    const f = Math.max(0, Number(fats) || 0);
    const fb = Math.max(0, Number(fiber) || 0);

    const computedCalories = cals > 0 ? cals : Math.round(p * 4 + c * 4 + f * 9);

    onLogMeal(
      {
        date: dateKey,
        slot,
        name: trimmed.slice(0, 120),
        servingLabel: servingLabel.trim().slice(0, 80) || '1 serving',
        servings: 1,
        calories: computedCalories,
        protein: p,
        carbs: c,
        fats: f,
        fiber: fb,
      },
      saveToLibrary
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Log Meal"
    >
      <div className="w-full sm:max-w-xl max-h-[90vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Log Meal
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {dateKey}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4 overflow-y-auto">
          {/* Meal Slot Selector */}
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Meal Slot
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {MEAL_SLOT_KEYS.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSlot(key)}
                  className={`h-10 px-2.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap truncate ${
                    slot === key
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {slotMeta[key].label}
                </button>
              ))}
            </div>
          </div>

          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-950 rounded-xl border border-slate-200/70 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setMode('library')}
              className={`h-9 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                mode === 'library'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Food Library
            </button>
            <button
              type="button"
              onClick={() => setMode('custom')}
              className={`h-9 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                mode === 'custom'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Custom Entry
            </button>
          </div>

          {mode === 'library' ? (
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search wholesome meals or saved foods..."
                    className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {SERVING_PRESETS.map((mult) => (
                    <button
                      key={mult}
                      type="button"
                      onClick={() => setServings(mult)}
                      className={`px-2.5 h-10 rounded-lg text-xs font-mono tabular-nums transition-colors ${
                        servings === mult
                          ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                          : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {mult}×
                    </button>
                  ))}
                </div>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl max-h-72 overflow-y-auto">
                {filteredFoods.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                    No matching foods found. Switch to Custom Entry to log it.
                  </div>
                ) : (
                  filteredFoods.map((food) => (
                    <div
                      key={food.id}
                      className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {food.name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          {food.servingLabel} · {Math.round(food.calories * servings)} kcal · P{' '}
                          {Math.round(food.protein * servings)}g · C{' '}
                          {Math.round(food.carbs * servings)}g · F{' '}
                          {Math.round(food.fats * servings)}g
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {food.isCustom && (
                          <button
                            type="button"
                            onClick={() => onDeleteCustomFood(food.id)}
                            aria-label={`Remove ${food.name} from saved library`}
                            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleQuickAdd(food)}
                          className="inline-flex items-center gap-1 px-3 h-9 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium transition-colors whitespace-nowrap"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Add
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : (
            <form onSubmit={handleCustomSubmit} className="space-y-4">
              {error && (
                <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Meal or Food Name
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      setError(null);
                    }}
                    placeholder="e.g., Grilled Sea Bass with Roasted Sweet Potato"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Serving Description
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={servingLabel}
                    onChange={(e) => setServingLabel(e.target.value)}
                    placeholder="1 plate / 250g"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Calories (kcal)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={8000}
                    value={calories}
                    onChange={(e) => setCalories(e.target.value)}
                    placeholder="Auto from macros if blank"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Protein (g)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={500}
                    step={0.5}
                    value={protein}
                    onChange={(e) => setProtein(e.target.value)}
                    placeholder="0"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Carbs (g)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    step={0.5}
                    value={carbs}
                    onChange={(e) => setCarbs(e.target.value)}
                    placeholder="0"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Fats (g)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={400}
                    step={0.5}
                    value={fats}
                    onChange={(e) => setFats(e.target.value)}
                    placeholder="0"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Fiber (g)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={200}
                    step={0.5}
                    value={fiber}
                    onChange={(e) => setFiber(e.target.value)}
                    placeholder="0"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={saveToLibrary}
                  onChange={(e) => setSaveToLibrary(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                Save this meal to my quick-add library
              </label>

              <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 h-11 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium transition-colors whitespace-nowrap"
                >
                  Log Meal
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
