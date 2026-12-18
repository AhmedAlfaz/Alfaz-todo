import { useCallback, useEffect, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  DEFAULT_FOOD_LIBRARY,
  DEFAULT_GOALS,
  DEFAULT_ROUTINES,
  createInitialWellnessState,
} from '../data/defaults';
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from '../firebase';
import type {
  FoodItem,
  MealEntry,
  MealSlotKey,
  NutritionGoals,
  ScheduleSlot,
  UserPreferences,
  WellnessState,
  WorkoutCategory,
  WorkoutLog,
  WorkoutRoutine,
} from '../types/wellness';
import { createId } from '../utils/dates';

const STORAGE_KEY = 'abdoapp_wellness_v1';

const VALID_CATEGORIES: WorkoutCategory[] = ['Strength', 'Cardio', 'Mobility', 'Core'];
const VALID_SLOTS: ScheduleSlot[] = [
  'After Fajr',
  'Morning',
  'Midday',
  'After Asr',
  'Evening',
  'Anytime',
];
const VALID_MEAL_SLOTS: MealSlotKey[] = ['meal_1', 'meal_2', 'meal_3', 'meal_4'];

function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function sanitizeText(val: string, maxLen: number, fallback = ''): string {
  const trimmed = String(val ?? '').trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLen);
}

function sanitizeId(id: string): string {
  const cleaned = String(id ?? '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || createId('item');
}

function loadLocalState(): WellnessState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialWellnessState();
    const parsed = JSON.parse(raw) as Partial<WellnessState>;
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.routines)) {
      return createInitialWellnessState();
    }
    const fallback = createInitialWellnessState();
    return {
      version: 1,
      routines: parsed.routines,
      workoutLogs: Array.isArray(parsed.workoutLogs) ? parsed.workoutLogs : [],
      mealEntries: Array.isArray(parsed.mealEntries) ? parsed.mealEntries : [],
      waterByDate:
        parsed.waterByDate && typeof parsed.waterByDate === 'object' ? parsed.waterByDate : {},
      foodLibrary:
        Array.isArray(parsed.foodLibrary) && parsed.foodLibrary.length > 0
          ? parsed.foodLibrary
          : fallback.foodLibrary,
      goals: { ...fallback.goals, ...(parsed.goals || {}) },
      preferences: { ...fallback.preferences, ...(parsed.preferences || {}) },
    };
  } catch {
    return createInitialWellnessState();
  }
}

export function useWellnessStore() {
  const [localState, setLocalState] = useState<WellnessState>(() => loadLocalState());
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<Error | null>(null);

  // Cloud state slices (active whenever user is signed in)
  const [cloudRoutines, setCloudRoutines] = useState<WorkoutRoutine[]>([]);
  const [cloudWorkoutLogs, setCloudWorkoutLogs] = useState<WorkoutLog[]>([]);
  const [cloudMealEntries, setCloudMealEntries] = useState<MealEntry[]>([]);
  const [cloudWaterByDate, setCloudWaterByDate] = useState<Record<string, number>>({});
  const [cloudCustomFoods, setCloudCustomFoods] = useState<FoodItem[]>([]);
  const [cloudGoals, setCloudGoals] = useState<NutritionGoals>(DEFAULT_GOALS);
  const [cloudPreferences, setCloudPreferences] = useState<UserPreferences>(
    localState.preferences
  );
  const [cloudSeeded, setCloudSeeded] = useState(false);

  // Debounce timer map for hydration writes (>= 1000ms for Firestore quota efficiency)
  const waterTimersRef = useRef<Record<string, number>>({});

  // Re-throw fatal Firestore permission/quota errors so ErrorBoundary catches them cleanly
  if (syncError) {
    throw syncError;
  }

  // Persist local preview state whenever signed out
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(localState));
    } catch {
      // Ignore localStorage quota issues
    }
  }, [localState]);

  const activeState: WellnessState = user
    ? {
        version: 1,
        routines: cloudRoutines,
        workoutLogs: cloudWorkoutLogs,
        mealEntries: cloudMealEntries,
        waterByDate: cloudWaterByDate,
        foodLibrary: [...cloudCustomFoods, ...DEFAULT_FOOD_LIBRARY],
        goals: cloudGoals,
        preferences: cloudPreferences,
      }
    : localState;

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (activeState.preferences.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [activeState.preferences.theme]);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Ensure user profile exists & subscribe to Firestore collections once authenticated
  const uid = user?.uid ?? null;

  useEffect(() => {
    if (!authReady || !uid) {
      setCloudLoading(false);
      return;
    }

    let cancelled = false;
    setCloudLoading(true);

    const profileRef = doc(db, 'users', uid);

    const ensureProfileAndSubscribe = async () => {
      try {
        const snap = await getDoc(profileRef);
        if (!snap.exists()) {
          const displayName = sanitizeText(user?.displayName || 'Abdo User', 100, 'Abdo User');
          await setDoc(profileRef, {
            userId: uid,
            displayName,
            unitSystem: localState.preferences.unitSystem,
            fastingMode: localState.preferences.fastingMode,
            theme: localState.preferences.theme,
            caloriesGoal: clamp(localState.goals.calories, 800, 10000),
            proteinGoal: clamp(localState.goals.protein, 20, 600),
            carbsGoal: clamp(localState.goals.carbs, 0, 1200),
            fatsGoal: clamp(localState.goals.fats, 10, 400),
            fiberGoal: clamp(localState.goals.fiber, 0, 150),
            waterGoalMl: clamp(localState.goals.waterMl, 500, 10000),
            weeklyWorkoutTarget: clamp(localState.goals.weeklyWorkoutTarget, 1, 14),
            seeded: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        if (!cancelled) {
          try {
            handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
          } catch (formatted) {
            setSyncError(formatted as Error);
          }
        }
        return;
      }

      if (cancelled) return;
      setCloudLoading(false);
    };

    void ensureProfileAndSubscribe();

    // Live listeners (all strictly scoped by userId and bounded by limit)
    const unsubProfile = onSnapshot(
      profileRef,
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data();
        setCloudGoals({
          calories: Number(d.caloriesGoal) || DEFAULT_GOALS.calories,
          protein: Number(d.proteinGoal) || DEFAULT_GOALS.protein,
          carbs: Number(d.carbsGoal) || DEFAULT_GOALS.carbs,
          fats: Number(d.fatsGoal) || DEFAULT_GOALS.fats,
          fiber: Number(d.fiberGoal) || DEFAULT_GOALS.fiber,
          waterMl: Number(d.waterGoalMl) || DEFAULT_GOALS.waterMl,
          weeklyWorkoutTarget: Number(d.weeklyWorkoutTarget) || DEFAULT_GOALS.weeklyWorkoutTarget,
        });
        setCloudPreferences({
          unitSystem: d.unitSystem === 'imperial' ? 'imperial' : 'metric',
          fastingMode: Boolean(d.fastingMode),
          theme: d.theme === 'dark' ? 'dark' : 'light',
        });
        setCloudSeeded(Boolean(d.seeded));
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.GET, `users/${uid}`);
        } catch (formatted) {
          setSyncError(formatted as Error);
        }
      }
    );

    const routinesPath = `users/${uid}/routines`;
    const unsubRoutines = onSnapshot(
      query(collection(db, routinesPath), where('userId', '==', uid), limit(50)),
      (snap) => {
        const items: WorkoutRoutine[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            name: String(d.name || ''),
            category: VALID_CATEGORIES.includes(d.category) ? d.category : 'Strength',
            scheduleSlot: VALID_SLOTS.includes(d.scheduleSlot) ? d.scheduleSlot : 'Anytime',
            daysOfWeek: Array.isArray(d.daysOfWeek) ? d.daysOfWeek.map(Number) : [],
            estimatedMinutes: Number(d.estimatedMinutes) || 30,
            description: String(d.description || ''),
            exercises: Array.isArray(d.exercises) ? d.exercises : [],
          };
        });
        setCloudRoutines(items);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, routinesPath);
        } catch (formatted) {
          setSyncError(formatted as Error);
        }
      }
    );

    const logsPath = `users/${uid}/workoutLogs`;
    const unsubLogs = onSnapshot(
      query(collection(db, logsPath), where('userId', '==', uid), limit(120)),
      (snap) => {
        const items: WorkoutLog[] = snap.docs
          .map((docSnap) => {
            const d = docSnap.data();
            const createdIso =
              d.createdAt && typeof d.createdAt.toDate === 'function'
                ? d.createdAt.toDate().toISOString()
                : `${d.date}T12:00:00.000Z`;
            return {
              id: docSnap.id,
              date: String(d.date || ''),
              routineId: String(d.routineId || ''),
              routineName: String(d.routineName || ''),
              category: VALID_CATEGORIES.includes(d.category) ? d.category : 'Strength',
              durationMinutes: Number(d.durationMinutes) || 0,
              caloriesBurned: Number(d.caloriesBurned) || 0,
              totalVolumeKg: Number(d.totalVolumeKg) || 0,
              completedSets: Number(d.completedSets) || 0,
              totalSets: Number(d.totalSets) || 1,
              exercises: [],
              completedAt: createdIso,
              notes: String(d.notes || ''),
            };
          })
          .sort((a, b) => b.completedAt.localeCompare(a.completedAt));
        setCloudWorkoutLogs(items);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, logsPath);
        } catch (formatted) {
          setSyncError(formatted as Error);
        }
      }
    );

    const mealsPath = `users/${uid}/mealEntries`;
    const unsubMeals = onSnapshot(
      query(collection(db, mealsPath), where('userId', '==', uid), limit(200)),
      (snap) => {
        const items: MealEntry[] = snap.docs
          .map((docSnap) => {
            const d = docSnap.data();
            const createdIso =
              d.createdAt && typeof d.createdAt.toDate === 'function'
                ? d.createdAt.toDate().toISOString()
                : `${d.date}T12:00:00.000Z`;
            return {
              id: docSnap.id,
              date: String(d.date || ''),
              slot: VALID_MEAL_SLOTS.includes(d.slot) ? d.slot : 'meal_1',
              name: String(d.name || ''),
              servingLabel: String(d.servingLabel || '1 serving'),
              servings: Number(d.servings) || 1,
              calories: Number(d.calories) || 0,
              protein: Number(d.protein) || 0,
              carbs: Number(d.carbs) || 0,
              fats: Number(d.fats) || 0,
              fiber: Number(d.fiber) || 0,
              loggedAt: createdIso,
            };
          })
          .sort((a, b) => b.loggedAt.localeCompare(a.loggedAt));
        setCloudMealEntries(items);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, mealsPath);
        } catch (formatted) {
          setSyncError(formatted as Error);
        }
      }
    );

    const waterPath = `users/${uid}/waterLogs`;
    const unsubWater = onSnapshot(
      query(collection(db, waterPath), where('userId', '==', uid), limit(90)),
      (snap) => {
        const map: Record<string, number> = {};
        snap.docs.forEach((docSnap) => {
          const d = docSnap.data();
          if (typeof d.date === 'string') {
            map[d.date] = Number(d.waterMl) || 0;
          }
        });
        setCloudWaterByDate(map);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, waterPath);
        } catch (formatted) {
          setSyncError(formatted as Error);
        }
      }
    );

    const foodsPath = `users/${uid}/customFoods`;
    const unsubFoods = onSnapshot(
      query(collection(db, foodsPath), where('userId', '==', uid), limit(80)),
      (snap) => {
        const items: FoodItem[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            name: String(d.name || ''),
            servingLabel: String(d.servingLabel || '1 serving'),
            calories: Number(d.calories) || 0,
            protein: Number(d.protein) || 0,
            carbs: Number(d.carbs) || 0,
            fats: Number(d.fats) || 0,
            fiber: Number(d.fiber) || 0,
            isCustom: true,
          };
        });
        setCloudCustomFoods(items);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, foodsPath);
        } catch (formatted) {
          setSyncError(formatted as Error);
        }
      }
    );

    return () => {
      cancelled = true;
      unsubProfile();
      unsubRoutines();
      unsubLogs();
      unsubMeals();
      unsubWater();
      unsubFoods();
      Object.values(waterTimersRef.current).forEach((timerId) => window.clearTimeout(timerId));
      waterTimersRef.current = {};
    };
  }, [authReady, uid]);

  // ─── Auth Actions ────────────────────────────────────────────────────────
  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in with Google.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    try {
      await signOut(auth);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign out failed.');
    }
  }, []);

  // ─── Explicit Starter Routine Seeding (<= 5 docs, user-triggered) ───────
  const loadStarterRoutines = useCallback(async () => {
    if (!uid) {
      setLocalState((prev) => ({ ...prev, routines: DEFAULT_ROUTINES }));
      return;
    }
    const batch = writeBatch(db);
    DEFAULT_ROUTINES.slice(0, 5).forEach((r) => {
      const ref = doc(db, `users/${uid}/routines`, sanitizeId(r.id));
      batch.set(ref, {
        userId: uid,
        name: sanitizeText(r.name, 100, 'Routine'),
        category: r.category,
        scheduleSlot: r.scheduleSlot,
        daysOfWeek: r.daysOfWeek.slice(0, 7),
        estimatedMinutes: clamp(r.estimatedMinutes, 1, 300),
        description: sanitizeText(r.description, 300, ''),
        exercises: r.exercises.slice(0, 25),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    batch.update(doc(db, 'users', uid), {
      seeded: true,
      updatedAt: serverTimestamp(),
    });
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}/routines`);
    }
  }, [uid]);

  // ─── Routine Mutations ──────────────────────────────────────────────────
  const addRoutine = useCallback(
    (routine: Omit<WorkoutRoutine, 'id'>) => {
      const id = createId('routine');
      const normalized: WorkoutRoutine = {
        ...routine,
        id,
        name: sanitizeText(routine.name, 100, 'Untitled Routine'),
        description: sanitizeText(routine.description, 300, ''),
        estimatedMinutes: clamp(routine.estimatedMinutes, 1, 300),
        daysOfWeek: routine.daysOfWeek.slice(0, 7),
        exercises: routine.exercises.slice(0, 25),
      };
      if (!uid) {
        setLocalState((prev) => ({ ...prev, routines: [normalized, ...prev.routines] }));
        return normalized;
      }
      const path = `users/${uid}/routines/${id}`;
      void setDoc(doc(db, `users/${uid}/routines`, id), {
        userId: uid,
        name: normalized.name,
        category: normalized.category,
        scheduleSlot: normalized.scheduleSlot,
        daysOfWeek: normalized.daysOfWeek,
        estimatedMinutes: normalized.estimatedMinutes,
        description: normalized.description,
        exercises: normalized.exercises,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }).catch((err) => {
        try {
          handleFirestoreError(err, OperationType.CREATE, path);
        } catch (formatted) {
          setSyncError(formatted as Error);
        }
      });
      return normalized;
    },
    [uid]
  );

  const updateRoutine = useCallback(
    (routine: WorkoutRoutine) => {
      const normalized: WorkoutRoutine = {
        ...routine,
        name: sanitizeText(routine.name, 100, 'Untitled Routine'),
        description: sanitizeText(routine.description, 300, ''),
        estimatedMinutes: clamp(routine.estimatedMinutes, 1, 300),
        daysOfWeek: routine.daysOfWeek.slice(0, 7),
        exercises: routine.exercises.slice(0, 25),
      };
      if (!uid) {
        setLocalState((prev) => ({
          ...prev,
          routines: prev.routines.map((r) => (r.id === normalized.id ? normalized : r)),
        }));
        return;
      }
      const path = `users/${uid}/routines/${normalized.id}`;
      void updateDoc(doc(db, `users/${uid}/routines`, normalized.id), {
        name: normalized.name,
        category: normalized.category,
        scheduleSlot: normalized.scheduleSlot,
        daysOfWeek: normalized.daysOfWeek,
        estimatedMinutes: normalized.estimatedMinutes,
        description: normalized.description,
        exercises: normalized.exercises,
        updatedAt: serverTimestamp(),
      }).catch((err) => {
        try {
          handleFirestoreError(err, OperationType.UPDATE, path);
        } catch (formatted) {
          setSyncError(formatted as Error);
        }
      });
    },
    [uid]
  );

  const deleteRoutine = useCallback(
    (routineId: string) => {
      if (!uid) {
        setLocalState((prev) => ({
          ...prev,
          routines: prev.routines.filter((r) => r.id !== routineId),
        }));
        return;
      }
      const path = `users/${uid}/routines/${routineId}`;
      void deleteDoc(doc(db, `users/${uid}/routines`, routineId)).catch((err) => {
        try {
          handleFirestoreError(err, OperationType.DELETE, path);
        } catch (formatted) {
          setSyncError(formatted as Error);
        }
      });
    },
    [uid]
  );

  // ─── Workout Log Mutations ──────────────────────────────────────────────
  const addWorkoutLog = useCallback(
    (log: Omit<WorkoutLog, 'id'>) => {
      const id = createId('wlog');
      const entry: WorkoutLog = { ...log, id };
      if (!uid) {
        setLocalState((prev) => ({ ...prev, workoutLogs: [entry, ...prev.workoutLogs] }));
        return entry;
      }
      const path = `users/${uid}/workoutLogs/${id}`;
      void setDoc(doc(db, `users/${uid}/workoutLogs`, id), {
        userId: uid,
        date: log.date,
        routineId: sanitizeId(log.routineId),
        routineName: sanitizeText(log.routineName, 100, 'Workout'),
        category: VALID_CATEGORIES.includes(log.category) ? log.category : 'Strength',
        durationMinutes: clamp(Math.round(log.durationMinutes), 1, 480),
        caloriesBurned: clamp(Math.round(log.caloriesBurned), 0, 5000),
        totalVolumeKg: clamp(Math.round(log.totalVolumeKg), 0, 500000),
        completedSets: clamp(Math.round(log.completedSets), 0, 200),
        totalSets: clamp(Math.round(log.totalSets), 1, 200),
        notes: sanitizeText(log.notes || '', 500, ''),
        createdAt: serverTimestamp(),
      }).catch((err) => {
        try {
          handleFirestoreError(err, OperationType.CREATE, path);
        } catch (formatted) {
          setSyncError(formatted as Error);
        }
      });
      return entry;
    },
    [uid]
  );

  const deleteWorkoutLog = useCallback(
    (logId: string) => {
      if (!uid) {
        setLocalState((prev) => ({
          ...prev,
          workoutLogs: prev.workoutLogs.filter((l) => l.id !== logId),
        }));
        return;
      }
      const path = `users/${uid}/workoutLogs/${logId}`;
      void deleteDoc(doc(db, `users/${uid}/workoutLogs`, logId)).catch((err) => {
        try {
          handleFirestoreError(err, OperationType.DELETE, path);
        } catch (formatted) {
          setSyncError(formatted as Error);
        }
      });
    },
    [uid]
  );

  // ─── Meal & Custom Food Mutations ───────────────────────────────────────
  const addMealEntry = useCallback(
    (entry: Omit<MealEntry, 'id' | 'loggedAt'>, saveToLibrary?: boolean) => {
      const id = createId('meal');
      const name = sanitizeText(entry.name, 120, 'Meal');
      const servingLabel = sanitizeText(entry.servingLabel, 80, '1 serving');
      const servings = clamp(entry.servings, 0.1, 50);
      const calories = clamp(Math.round(entry.calories), 0, 8000);
      const protein = clamp(Math.round(entry.protein * 10) / 10, 0, 500);
      const carbs = clamp(Math.round(entry.carbs * 10) / 10, 0, 1000);
      const fats = clamp(Math.round(entry.fats * 10) / 10, 0, 400);
      const fiber = clamp(Math.round(entry.fiber * 10) / 10, 0, 200);

      if (!uid) {
        const meal: MealEntry = {
          ...entry,
          id,
          name,
          servingLabel,
          servings,
          calories,
          protein,
          carbs,
          fats,
          fiber,
          loggedAt: new Date().toISOString(),
        };
        setLocalState((prev) => {
          let nextLibrary = prev.foodLibrary;
          if (saveToLibrary) {
            const exists = prev.foodLibrary.some(
              (f) => f.name.toLowerCase() === name.toLowerCase()
            );
            if (!exists) {
              const factor = servings > 0 ? servings : 1;
              nextLibrary = [
                {
                  id: createId('food'),
                  name,
                  servingLabel,
                  calories: Math.round(calories / factor),
                  protein: Math.round((protein / factor) * 10) / 10,
                  carbs: Math.round((carbs / factor) * 10) / 10,
                  fats: Math.round((fats / factor) * 10) / 10,
                  fiber: Math.round((fiber / factor) * 10) / 10,
                  isCustom: true,
                },
                ...prev.foodLibrary,
              ];
            }
          }
          return {
            ...prev,
            mealEntries: [meal, ...prev.mealEntries],
            foodLibrary: nextLibrary,
          };
        });
        return;
      }

      const mealPath = `users/${uid}/mealEntries/${id}`;
      void setDoc(doc(db, `users/${uid}/mealEntries`, id), {
        userId: uid,
        date: entry.date,
        slot: entry.slot,
        name,
        servingLabel,
        servings,
        calories,
        protein,
        carbs,
        fats,
        fiber,
        createdAt: serverTimestamp(),
      }).catch((err) => {
        try {
          handleFirestoreError(err, OperationType.CREATE, mealPath);
        } catch (formatted) {
          setSyncError(formatted as Error);
        }
      });

      if (saveToLibrary) {
        const exists = activeState.foodLibrary.some(
          (f) => f.name.toLowerCase() === name.toLowerCase()
        );
        if (!exists) {
          const foodId = createId('food');
          const factor = servings > 0 ? servings : 1;
          const foodPath = `users/${uid}/customFoods/${foodId}`;
          void setDoc(doc(db, `users/${uid}/customFoods`, foodId), {
            userId: uid,
            name,
            servingLabel,
            calories: clamp(Math.round(calories / factor), 0, 8000),
            protein: clamp(Math.round((protein / factor) * 10) / 10, 0, 500),
            carbs: clamp(Math.round((carbs / factor) * 10) / 10, 0, 1000),
            fats: clamp(Math.round((fats / factor) * 10) / 10, 0, 400),
            fiber: clamp(Math.round((fiber / factor) * 10) / 10, 0, 200),
            createdAt: serverTimestamp(),
          }).catch((err) => {
            try {
              handleFirestoreError(err, OperationType.CREATE, foodPath);
            } catch (formatted) {
              setSyncError(formatted as Error);
            }
          });
        }
      }
    },
    [uid, activeState.foodLibrary]
  );

  const deleteMealEntry = useCallback(
    (mealId: string) => {
      if (!uid) {
        setLocalState((prev) => ({
          ...prev,
          mealEntries: prev.mealEntries.filter((m) => m.id !== mealId),
        }));
        return;
      }
      const path = `users/${uid}/mealEntries/${mealId}`;
      void deleteDoc(doc(db, `users/${uid}/mealEntries`, mealId)).catch((err) => {
        try {
          handleFirestoreError(err, OperationType.DELETE, path);
        } catch (formatted) {
          setSyncError(formatted as Error);
        }
      });
    },
    [uid]
  );

  const deleteCustomFood = useCallback(
    (foodId: string) => {
      if (!uid) {
        setLocalState((prev) => ({
          ...prev,
          foodLibrary: prev.foodLibrary.filter((f) => f.id !== foodId),
        }));
        return;
      }
      const path = `users/${uid}/customFoods/${foodId}`;
      void deleteDoc(doc(db, `users/${uid}/customFoods`, foodId)).catch((err) => {
        try {
          handleFirestoreError(err, OperationType.DELETE, path);
        } catch (formatted) {
          setSyncError(formatted as Error);
        }
      });
    },
    [uid]
  );

  // ─── Hydration Mutation (Debounced 1000ms for Firestore Quota Efficiency) ─
  const adjustWater = useCallback(
    (dateKey: string, deltaMl: number) => {
      if (!uid) {
        setLocalState((prev) => {
          const current = prev.waterByDate[dateKey] || 0;
          const next = clamp(current + deltaMl, 0, 10000);
          return {
            ...prev,
            waterByDate: { ...prev.waterByDate, [dateKey]: next },
          };
        });
        return;
      }

      setCloudWaterByDate((prev) => {
        const current = prev[dateKey] || 0;
        const next = clamp(current + deltaMl, 0, 10000);
        if (waterTimersRef.current[dateKey]) {
          window.clearTimeout(waterTimersRef.current[dateKey]);
        }
        waterTimersRef.current[dateKey] = window.setTimeout(() => {
          const waterPath = `users/${uid}/waterLogs/${dateKey}`;
          void setDoc(doc(db, `users/${uid}/waterLogs`, dateKey), {
            userId: uid,
            date: dateKey,
            waterMl: next,
            updatedAt: serverTimestamp(),
          }).catch((err) => {
            try {
              handleFirestoreError(err, OperationType.WRITE, waterPath);
            } catch (formatted) {
              setSyncError(formatted as Error);
            }
          });
        }, 1000);

        return { ...prev, [dateKey]: next };
      });
    },
    [uid]
  );

  // ─── Goals & Preferences Mutations ──────────────────────────────────────
  const updateGoals = useCallback(
    (goals: NutritionGoals) => {
      const normalized: NutritionGoals = {
        calories: clamp(Math.round(goals.calories), 800, 10000),
        protein: clamp(Math.round(goals.protein), 20, 600),
        carbs: clamp(Math.round(goals.carbs), 0, 1200),
        fats: clamp(Math.round(goals.fats), 10, 400),
        fiber: clamp(Math.round(goals.fiber), 0, 150),
        waterMl: clamp(Math.round(goals.waterMl), 500, 10000),
        weeklyWorkoutTarget: clamp(Math.round(goals.weeklyWorkoutTarget), 1, 14),
      };
      if (!uid) {
        setLocalState((prev) => ({ ...prev, goals: normalized }));
        return;
      }
      setCloudGoals(normalized);
      void updateDoc(doc(db, 'users', uid), {
        caloriesGoal: normalized.calories,
        proteinGoal: normalized.protein,
        carbsGoal: normalized.carbs,
        fatsGoal: normalized.fats,
        fiberGoal: normalized.fiber,
        waterGoalMl: normalized.waterMl,
        weeklyWorkoutTarget: normalized.weeklyWorkoutTarget,
        updatedAt: serverTimestamp(),
      }).catch((err) => {
        try {
          handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
        } catch (formatted) {
          setSyncError(formatted as Error);
        }
      });
    },
    [uid]
  );

  const updatePreferences = useCallback(
    (patch: Partial<UserPreferences>) => {
      if (!uid) {
        setLocalState((prev) => ({
          ...prev,
          preferences: { ...prev.preferences, ...patch },
        }));
        return;
      }
      setCloudPreferences((prev) => ({ ...prev, ...patch }));
      const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (patch.unitSystem !== undefined) payload.unitSystem = patch.unitSystem;
      if (patch.fastingMode !== undefined) payload.fastingMode = patch.fastingMode;
      if (patch.theme !== undefined) payload.theme = patch.theme;

      void updateDoc(doc(db, 'users', uid), payload).catch((err) => {
        try {
          handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
        } catch (formatted) {
          setSyncError(formatted as Error);
        }
      });
    },
    [uid]
  );

  // ─── Portable Backup Export / Import ────────────────────────────────────
  const exportBackup = useCallback((): string => {
    return JSON.stringify(
      {
        source: 'abdoapp.com',
        module: 'wellness-workout-nutrition',
        exportedAt: new Date().toISOString(),
        data: activeState,
      },
      null,
      2
    );
  }, [activeState]);

  const importBackup = useCallback(
    (jsonText: string): { ok: boolean; error?: string } => {
      try {
        const parsed = JSON.parse(jsonText);
        const candidate = parsed?.data && parsed?.module ? parsed.data : parsed;
        if (
          !candidate ||
          typeof candidate !== 'object' ||
          !Array.isArray(candidate.routines) ||
          !candidate.goals
        ) {
          return { ok: false, error: 'File does not match the AbdoApp wellness backup format.' };
        }
        const fallback = createInitialWellnessState();
        const nextGoals: NutritionGoals = {
          calories: clamp(Number(candidate.goals.calories) || fallback.goals.calories, 800, 10000),
          protein: clamp(Number(candidate.goals.protein) || fallback.goals.protein, 20, 600),
          carbs: clamp(Number(candidate.goals.carbs) || fallback.goals.carbs, 0, 1200),
          fats: clamp(Number(candidate.goals.fats) || fallback.goals.fats, 10, 400),
          fiber: clamp(Number(candidate.goals.fiber) || fallback.goals.fiber, 0, 150),
          waterMl: clamp(Number(candidate.goals.waterMl) || fallback.goals.waterMl, 500, 10000),
          weeklyWorkoutTarget: clamp(
            Number(candidate.goals.weeklyWorkoutTarget) || fallback.goals.weeklyWorkoutTarget,
            1,
            14
          ),
        };
        const nextPrefs: UserPreferences = {
          unitSystem: candidate.preferences?.unitSystem === 'imperial' ? 'imperial' : 'metric',
          fastingMode: Boolean(candidate.preferences?.fastingMode),
          theme: candidate.preferences?.theme === 'dark' ? 'dark' : 'light',
        };

        if (!uid) {
          setLocalState({
            version: 1,
            routines: candidate.routines,
            workoutLogs: Array.isArray(candidate.workoutLogs) ? candidate.workoutLogs : [],
            mealEntries: Array.isArray(candidate.mealEntries) ? candidate.mealEntries : [],
            waterByDate:
              candidate.waterByDate && typeof candidate.waterByDate === 'object'
                ? candidate.waterByDate
                : {},
            foodLibrary:
              Array.isArray(candidate.foodLibrary) && candidate.foodLibrary.length > 0
                ? candidate.foodLibrary
                : fallback.foodLibrary,
            goals: nextGoals,
            preferences: nextPrefs,
          });
          return { ok: true };
        }

        // Write imported routines & profile goals to Firestore in bounded batch
        const batch = writeBatch(db);
        batch.update(doc(db, 'users', uid), {
          unitSystem: nextPrefs.unitSystem,
          fastingMode: nextPrefs.fastingMode,
          theme: nextPrefs.theme,
          caloriesGoal: nextGoals.calories,
          proteinGoal: nextGoals.protein,
          carbsGoal: nextGoals.carbs,
          fatsGoal: nextGoals.fats,
          fiberGoal: nextGoals.fiber,
          waterGoalMl: nextGoals.waterMl,
          weeklyWorkoutTarget: nextGoals.weeklyWorkoutTarget,
          updatedAt: serverTimestamp(),
        });
        (candidate.routines as WorkoutRoutine[]).slice(0, 15).forEach((r) => {
          const rid = sanitizeId(r.id || createId('routine'));
          batch.set(doc(db, `users/${uid}/routines`, rid), {
            userId: uid,
            name: sanitizeText(r.name, 100, 'Routine'),
            category: VALID_CATEGORIES.includes(r.category) ? r.category : 'Strength',
            scheduleSlot: VALID_SLOTS.includes(r.scheduleSlot) ? r.scheduleSlot : 'Anytime',
            daysOfWeek: Array.isArray(r.daysOfWeek) ? r.daysOfWeek.slice(0, 7) : [],
            estimatedMinutes: clamp(Number(r.estimatedMinutes) || 30, 1, 300),
            description: sanitizeText(r.description || '', 300, ''),
            exercises: Array.isArray(r.exercises) && r.exercises.length > 0 ? r.exercises.slice(0, 25) : DEFAULT_ROUTINES[0].exercises,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        });
        void batch.commit().catch((err) => {
          try {
            handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
          } catch (formatted) {
            setSyncError(formatted as Error);
          }
        });
        return { ok: true };
      } catch {
        return { ok: false, error: 'Could not read JSON file. Please select a valid backup.' };
      }
    },
    [uid]
  );

  const resetToSampleData = useCallback(() => {
    if (!uid) {
      setLocalState((prev) => ({
        ...createInitialWellnessState(),
        preferences: prev.preferences,
      }));
      return;
    }
    void loadStarterRoutines();
  }, [uid, loadStarterRoutines]);

  const clearDailyLogs = useCallback(async () => {
    if (!uid) {
      setLocalState((prev) => ({
        ...prev,
        workoutLogs: [],
        mealEntries: [],
        waterByDate: {},
      }));
      return;
    }
    const batch = writeBatch(db);
    cloudWorkoutLogs.slice(0, 100).forEach((l) => {
      batch.delete(doc(db, `users/${uid}/workoutLogs`, l.id));
    });
    cloudMealEntries.slice(0, 100).forEach((m) => {
      batch.delete(doc(db, `users/${uid}/mealEntries`, m.id));
    });
    Object.keys(cloudWaterByDate)
      .slice(0, 50)
      .forEach((dateKey) => {
        batch.delete(doc(db, `users/${uid}/waterLogs`, dateKey));
      });
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${uid}`);
    }
  }, [uid, cloudWorkoutLogs, cloudMealEntries, cloudWaterByDate]);

  return {
    state: activeState,
    user,
    authReady,
    cloudLoading,
    cloudSeeded,
    authError,
    signInWithGoogle,
    signOutUser,
    loadStarterRoutines,
    addRoutine,
    updateRoutine,
    deleteRoutine,
    addWorkoutLog,
    deleteWorkoutLog,
    addMealEntry,
    deleteMealEntry,
    deleteCustomFood,
    adjustWater,
    updateGoals,
    updatePreferences,
    exportBackup,
    importBackup,
    resetToSampleData,
    clearDailyLogs,
  };
}
