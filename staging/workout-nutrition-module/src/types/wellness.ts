export type WorkoutCategory = 'Strength' | 'Cardio' | 'Mobility' | 'Core';

export type ScheduleSlot =
  | 'After Fajr'
  | 'Morning'
  | 'Midday'
  | 'After Asr'
  | 'Evening'
  | 'Anytime';

export type MealSlotKey = 'meal_1' | 'meal_2' | 'meal_3' | 'meal_4';

export interface ExerciseTemplate {
  id: string;
  name: string;
  muscleGroup: string;
  sets: number;
  reps: string;
  weightKg: number;
  restSeconds: number;
  notes?: string;
}

export interface WorkoutRoutine {
  id: string;
  name: string;
  category: WorkoutCategory;
  scheduleSlot: ScheduleSlot;
  daysOfWeek: number[]; // 0 = Sun, 1 = Mon, ... 6 = Sat
  estimatedMinutes: number;
  description: string;
  exercises: ExerciseTemplate[];
}

export interface LoggedSet {
  setNumber: number;
  targetReps: string;
  actualReps: string;
  weightKg: number;
  completed: boolean;
}

export interface LoggedExercise {
  exerciseId: string;
  name: string;
  muscleGroup: string;
  restSeconds: number;
  sets: LoggedSet[];
}

export interface WorkoutLog {
  id: string;
  date: string; // YYYY-MM-DD
  routineId: string;
  routineName: string;
  category: WorkoutCategory;
  durationMinutes: number;
  caloriesBurned: number;
  totalVolumeKg: number;
  completedSets: number;
  totalSets: number;
  exercises: LoggedExercise[];
  completedAt: string;
  notes?: string;
}

export interface FoodItem {
  id: string;
  name: string;
  servingLabel: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  fiber: number;
  isCustom?: boolean;
}

export interface MealEntry {
  id: string;
  date: string; // YYYY-MM-DD
  slot: MealSlotKey;
  name: string;
  servingLabel: string;
  servings: number;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  fiber: number;
  loggedAt: string;
}

export interface NutritionGoals {
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  fiber: number;
  waterMl: number;
  weeklyWorkoutTarget: number;
}

export interface UserPreferences {
  unitSystem: 'metric' | 'imperial';
  fastingMode: boolean;
  theme: 'light' | 'dark';
}

export interface WellnessState {
  version: number;
  routines: WorkoutRoutine[];
  workoutLogs: WorkoutLog[];
  mealEntries: MealEntry[];
  waterByDate: Record<string, number>;
  foodLibrary: FoodItem[];
  goals: NutritionGoals;
  preferences: UserPreferences;
}

export type ActiveTab = 'overview' | 'workouts' | 'nutrition' | 'goals';
