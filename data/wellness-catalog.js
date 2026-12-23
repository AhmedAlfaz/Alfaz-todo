/*
 * ABDO Proprietary Wellness, Workouts, Anatomy & Nutrition Catalog (v2)
 * Copyright-clean, offline-first, trilingual (EN / AR / RU).
 * Scientific reference baselines:
 *   - WHO 2020 Guidelines on Physical Activity and Sedentary Behaviour (150-300 min/wk moderate aerobic + >=2 days/wk strength).
 *   - ACSM Resistance Training & Functional Fitness Scientific Principles.
 *   - WHO Healthy Diet Fact Sheet (fiber >=25-32g/day, fats 20-35% kcal, free sugars <10%, hydration ~30-35 ml/kg).
 *   - Safe clinical calorie floors (>=1200 kcal women, >=1500 kcal men) & Mifflin-St Jeor BMR reference.
 */
(function (root) {
  'use strict';

  function round1(n) {
    return Math.round((Number(n) || 0) * 10) / 10;
  }

  function makeFood(id, cat, name, nameAr, nameRu, unitType, servingGrams, servingLabel, servingLabelAr, servingLabelRu, p100Cal, p100Pro, p100Carb, p100Fat, p100Fib) {
    var factor = (Number(servingGrams) || 100) / 100;
    return {
      id: id,
      cat: cat,
      name: name,
      nameAr: nameAr,
      nameRu: nameRu,
      unitType: unitType === 'ml' ? 'ml' : 'g',
      servingGrams: Number(servingGrams) || 100,
      servingLabel: servingLabel,
      servingLabelAr: servingLabelAr,
      servingLabelRu: servingLabelRu,
      per100: {
        calories: Math.round(p100Cal),
        protein: round1(p100Pro),
        carbs: round1(p100Carb),
        fats: round1(p100Fat),
        fiber: round1(p100Fib)
      },
      calories: Math.round(p100Cal * factor),
      protein: round1(p100Pro * factor),
      carbs: round1(p100Carb * factor),
      fats: round1(p100Fat * factor),
      fiber: round1(p100Fib * factor)
    };
  }

  function makeEx(cfg) {
    return {
      id: cfg.id,
      name: cfg.name,
      nameAr: cfg.nameAr,
      nameRu: cfg.nameRu,
      muscleGroup: cfg.muscleGroup,
      muscleGroupAr: cfg.muscleGroupAr,
      muscleGroupRu: cfg.muscleGroupRu,
      muscleKey: cfg.muscleKey,
      primaryMuscles: cfg.primaryMuscles || [cfg.muscleKey],
      secondaryMuscles: cfg.secondaryMuscles || [],
      equipment: cfg.equipment || 'none',
      level: cfg.level || 'all',
      sets: cfg.sets || 3,
      reps: cfg.reps || '12',
      weightKg: cfg.weightKg || 0,
      restSeconds: cfg.restSeconds || 60,
      guideEn: cfg.guideEn || '',
      guideAr: cfg.guideAr || '',
      guideRu: cfg.guideRu || ''
    };
  }

  var WHO_GUIDELINES = {
    aerobicModerateMinPerWeek: 150,
    aerobicOptimalMinPerWeek: 300,
    strengthDaysPerWeekMin: 2,
    fiberGramsMin: 25,
    fiberGramsOptimal: 32,
    waterMlPerKg: 33,
    safeCalorieFloorFemale: 1200,
    safeCalorieFloorMale: 1500,
    safeWeeklyLossDeficitKcal: 400,
    safeWeeklyGainSurplusKcal: 250
  };

  // Canonical anatomical muscle regions (Front + Back SVG diagram)
  var ANATOMY_MUSCLES = [
    { key: 'chest', side: 'front', en: 'Chest', ar: 'الصدر', ru: 'Грудь' },
    { key: 'shoulders', side: 'both', en: 'Shoulders', ar: 'الأكتاف', ru: 'Плечи' },
    { key: 'biceps', side: 'front', en: 'Biceps', ar: 'البايسبس', ru: 'Бицепс' },
    { key: 'triceps', side: 'back', en: 'Triceps', ar: 'الترايسبس', ru: 'Трицепс' },
    { key: 'forearms', side: 'both', en: 'Forearms', ar: 'الساعدان', ru: 'Предплечья' },
    { key: 'abs', side: 'front', en: 'Abs & Core', ar: 'البطن والوسط', ru: 'Пресс и кор' },
    { key: 'obliques', side: 'front', en: 'Obliques', ar: 'الخصر والجانبيات', ru: 'Косые мышцы' },
    { key: 'traps', side: 'back', en: 'Upper Back & Traps', ar: 'أعلى الظهر والرقبة', ru: 'Трапеции и верх спины' },
    { key: 'lats', side: 'back', en: 'Lats & Mid-Back', ar: 'المجنص والظهر', ru: 'Широчайшие мышцы' },
    { key: 'lower_back', side: 'back', en: 'Lower Back', ar: 'أسفل الظهر', ru: 'Поясница' },
    { key: 'glutes', side: 'back', en: 'Glutes', ar: 'الأرداف', ru: 'Ягодицы' },
    { key: 'quads', side: 'front', en: 'Quads', ar: 'الأفخاذ الأمامية', ru: 'Квадрицепсы' },
    { key: 'hamstrings', side: 'back', en: 'Hamstrings', ar: 'الأفخاذ الخلفية', ru: 'Бицепс бедра' },
    { key: 'calves', side: 'back', en: 'Calves', ar: 'السمانة', ru: 'Икры' },
    { key: 'cardio', side: 'front', en: 'Cardio & Heart', ar: 'القلب واللياقة', ru: 'Кардио и сердце' },
    { key: 'mobility', side: 'both', en: 'Mobility & Joints', ar: 'المرونة والمفاصل', ru: 'Мобильность и суставы' }
  ];

  // 48 Curated, Copyright-Clean Trilingual Exercises (used in Muscle Explorer + Programs)
  var EXERCISE_LIBRARY = [
    // --- CHEST (5) ---
    makeEx({
      id: 'lib_pushup', name: 'Push-Ups (Standard or Incline)', nameAr: 'ضغط أرضي (أو مائل)', nameRu: 'Отжимания (классические или от опоры)',
      muscleGroup: 'Chest & Triceps', muscleGroupAr: 'الصدر والترايسبس', muscleGroupRu: 'Грудь и трицепс', muscleKey: 'chest',
      primaryMuscles: ['chest'], secondaryMuscles: ['triceps', 'shoulders', 'abs'], equipment: 'none', level: 'all', sets: 3, reps: '12', restSeconds: 60,
      guideEn: 'Place hands slightly wider than shoulders with body in one straight line. Inhale lowering chest with control, exhale pressing back up without sagging hips.',
      guideAr: 'ضع اليدين أوسع قليلاً من الكتفين مع استقامة الجسم كخط واحد. خذ شهيقاً أثناء النزول بالصدر بتحكّم، وازفر عند الدفع للأعلى دون هبوط الحوض.',
      guideRu: 'Поставьте руки чуть шире плеч, тело образует прямую линию. На вдохе плавно опустите грудь, на выдохе выжмите себя вверх без прогиба поясницы.'
    }),
    makeEx({
      id: 'lib_wall_pushup', name: 'Wall / Counter Incline Push-Ups', nameAr: 'ضغط مائل على الحائط أو سطح مرتفع', nameRu: 'Отжимания от стены или высокой опоры',
      muscleGroup: 'Chest & Shoulders', muscleGroupAr: 'الصدر والأكتاف', muscleGroupRu: 'Грудь и плечи', muscleKey: 'chest',
      primaryMuscles: ['chest'], secondaryMuscles: ['shoulders', 'triceps'], equipment: 'none', level: 'beginner', sets: 3, reps: '12', restSeconds: 50,
      guideEn: 'Stand arm-length from a sturdy wall or counter. Bend elbows at ~45° to bring chest close, then press back smoothly.',
      guideAr: 'قف على بُعد ذراع من حائط أو طاولة ثابتة. اثنِ المرفقين بزاوية مريحة مقترباً بصدرك، ثم ادفع للخلف بسلاسة.',
      guideRu: 'Встаньте на расстоянии вытянутых рук от стены. Согните локти под углом ~45° и плавно оттолкнитесь обратно.'
    }),
    makeEx({
      id: 'lib_incline_db_press', name: 'Incline Dumbbell Press', nameAr: 'ضغط دمبل مائل للصدر العلوي', nameRu: 'Жим гантелей на наклонной скамье',
      muscleGroup: 'Upper Chest', muscleGroupAr: 'الصدر العلوي', muscleGroupRu: 'Верх груди', muscleKey: 'chest',
      primaryMuscles: ['chest'], secondaryMuscles: ['shoulders', 'triceps'], equipment: 'dumbbells', level: 'intermediate', sets: 4, reps: '10', weightKg: 20, restSeconds: 90,
      guideEn: 'Set bench to 30° incline and plant feet firmly. Lower dumbbells beside upper chest with elbows at ~45°, then press up smoothly.',
      guideAr: 'اضبط المقعد بزاوية ٣٠ درجة وثبّت القدمين جيداً. أنزل الدمبل بمحاذاة أعلى الصدر بمرفقين بزاوية ٤٥ درجة ثم ادفع للأعلى بتحكّم.',
      guideRu: 'Установите скамью под 30°, стопы плотно на полу. Опускайте гантели к верху груди с локтями под 45°, затем плавно жмите вверх.'
    }),
    makeEx({
      id: 'lib_flat_bench_press', name: 'Flat Barbell or Dumbbell Bench Press', nameAr: 'ضغط صدر مستوٍ بالبار أو الدمبل', nameRu: 'Жим штанги или гантелей лёжа',
      muscleGroup: 'Chest', muscleGroupAr: 'الصدر', muscleGroupRu: 'Грудь', muscleKey: 'chest',
      primaryMuscles: ['chest'], secondaryMuscles: ['triceps', 'shoulders'], equipment: 'gym', level: 'intermediate', sets: 4, reps: '8', weightKg: 50, restSeconds: 105,
      guideEn: 'Pinch shoulder blades lightly onto the bench. Inhale lowering weight to mid-chest, pause briefly, and exhale pressing steadily up.',
      guideAr: 'ثبّت لوحي الكتف على المقعد برفق. خذ شهيقاً عند إنزال الوزن لمنتصف الصدر بتحكّم، وازفر أثناء الدفع بثبات للأعلى.',
      guideRu: 'Сведите лопатки на скамье. На вдохе опустите вес к середине груди, сделайте короткую паузу и на выдохе уверенно выжмите вверх.'
    }),
    makeEx({
      id: 'lib_db_fly', name: 'Dumbbell Chest Fly (Floor or Bench)', nameAr: 'تفتيح صدر بالدمبل', nameRu: 'Разведение гантелей для груди',
      muscleGroup: 'Chest', muscleGroupAr: 'الصدر', muscleGroupRu: 'Грудь', muscleKey: 'chest',
      primaryMuscles: ['chest'], secondaryMuscles: ['shoulders'], equipment: 'dumbbells', level: 'intermediate', sets: 3, reps: '12', weightKg: 10, restSeconds: 60,
      guideEn: 'Keep a soft bend in elbows and open arms wide until a gentle chest stretch is felt, then hug weights back together above chest.',
      guideAr: 'حافظ على انثناءة خفيفة بالمرفقين وافتح الذراعين جانباً حتى تشعر بتمدد لطيف بالصدر، ثم اجمعهما للأعلى كعناق.',
      guideRu: 'Сохраняйте лёгкий изгиб в локтях, разведите руки до комфортного растяжения груди, затем плавно сведите их над грудью.'
    }),

    // --- SHOULDERS (4) ---
    makeEx({
      id: 'lib_ohp_seated', name: 'Seated Dumbbell Overhead Press', nameAr: 'ضغط كتف جالس بالدمبل', nameRu: 'Жим гантелей на плечи сидя',
      muscleGroup: 'Shoulders', muscleGroupAr: 'الأكتاف', muscleGroupRu: 'Плечи', muscleKey: 'shoulders',
      primaryMuscles: ['shoulders'], secondaryMuscles: ['triceps', 'traps'], equipment: 'dumbbells', level: 'all', sets: 3, reps: '10', weightKg: 14, restSeconds: 75,
      guideEn: 'Sit tall with core braced and dumbbells at ear height. Exhale pressing overhead without arching lower back, inhale lowering slowly.',
      guideAr: 'اجلس بظهر مستقيم وشدّ البطن مع وضع الدمبل بمستوى الأذنين. ازفر أثناء الدفع للأعلى دون تقويس أسفل الظهر، وانزل ببطء.',
      guideRu: 'Сядьте ровно, напрягите кор, гантели на уровне ушей. На выдохе выжмите вверх без прогиба в пояснице, на вдохе плавно опустите.'
    }),
    makeEx({
      id: 'lib_lateral_raise', name: 'Dumbbell Lateral Raises', nameAr: 'رفرفة جانبية للأكتاف بالدمبل', nameRu: 'Махи гантелями в стороны',
      muscleGroup: 'Side Delts', muscleGroupAr: 'الكتف الجانبي', muscleGroupRu: 'Средние дельты', muscleKey: 'shoulders',
      primaryMuscles: ['shoulders'], secondaryMuscles: ['traps'], equipment: 'dumbbells', level: 'all', sets: 3, reps: '14', weightKg: 6, restSeconds: 60,
      guideEn: 'Stand tall with soft elbows and raise dumbbells out to shoulder height leading with elbows, then lower slowly for 2 seconds.',
      guideAr: 'قف باستقامة وارفع الدمبل للجانبين حتى مستوى الكتف دون هزّ الجسم، ثم أنزلهما ببطء خلال ثانيتين.',
      guideRu: 'Стоя ровно, поднимите гантели через стороны до уровня плеч с мягкими локтями и плавно опустите за 2 секунды.'
    }),
    makeEx({
      id: 'lib_face_pull', name: 'Cable or Band Face Pulls', nameAr: 'سحب كابل أو حبل للوجه (كتف خلفي)', nameRu: 'Тяга каната к лицу (задние дельты)',
      muscleGroup: 'Rear Delts & Posture', muscleGroupAr: 'الكتف الخلفي والقوام', muscleGroupRu: 'Задние дельты и осанка', muscleKey: 'shoulders',
      primaryMuscles: ['shoulders', 'traps'], secondaryMuscles: ['lats'], equipment: 'gym', level: 'all', sets: 3, reps: '15', weightKg: 14, restSeconds: 60,
      guideEn: 'Pull rope toward forehead while pulling hands apart and squeezing shoulder blades together. Pause 1 second at peak.',
      guideAr: 'اسحب الحبل باتجاه الجبهة مع فتح اليدين للخارج وعصر لوحي الكتف معاً، واثبت ثانية واحدة عند القمة.',
      guideRu: 'Тяните канат ко лбу, разводя кисти в стороны и сводя лопатки. Задержитесь на 1 секунду в пиковой точке.'
    }),
    makeEx({
      id: 'lib_ytw_posture', name: 'Standing Y-T-W Posture Raises', nameAr: 'رفعات استقامة الكتف والظهر (Y-T-W)', nameRu: 'Подъёмы рук Y-T-W для осанки',
      muscleGroup: 'Shoulders & Upper Back', muscleGroupAr: 'الأكتاف وأعلى الظهر', muscleGroupRu: 'Плечи и верх спины', muscleKey: 'shoulders',
      primaryMuscles: ['shoulders', 'traps'], secondaryMuscles: ['lower_back'], equipment: 'none', level: 'beginner', sets: 3, reps: '12', restSeconds: 45,
      guideEn: 'Hinge slightly forward with flat back and smoothly form Y, T, and W shapes with thumbs pointing up to strengthen posture muscles.',
      guideAr: 'انحنِ قليلاً للأمام بظهر مستقيم وشكّل بذراعيك الحروف (Y و T و W) مع توجيه الإبهام للأعلى لتقوية عضلات القوام.',
      guideRu: 'Слегка наклонитесь с ровной спиной и плавно формируйте руками буквы Y, T и W большими пальцами вверх.'
    }),

    // --- BACK: LATS, TRAPS, LOWER BACK (6) ---
    makeEx({
      id: 'lib_pullup', name: 'Pull-Ups / Assisted Pull-Ups', nameAr: 'عقلة (أو عقلة بمساعدة)', nameRu: 'Подтягивания (или с поддержкой)',
      muscleGroup: 'Lats & Upper Back', muscleGroupAr: 'المجنص وأعلى الظهر', muscleGroupRu: 'Широчайшие и верх спины', muscleKey: 'back',
      primaryMuscles: ['lats'], secondaryMuscles: ['biceps', 'traps', 'forearms'], equipment: 'gym', level: 'intermediate', sets: 4, reps: '8', restSeconds: 90,
      guideEn: 'Grip bar slightly wider than shoulders. Drive elbows down toward ribs until chin clears bar, then lower with full control.',
      guideAr: 'أمسك البار أوسع قليلاً من الكتفين. اسحب المرفقين للأسفل باتجاه الجانبين حتى يتجاوز الذقن البار ثم انزل بتحكّم.',
      guideRu: 'Возьмитесь чуть шире плеч. Тяните локти вниз к рёбрам до подъёма подбородка выше перекладины, затем плавно опуститесь.'
    }),
    makeEx({
      id: 'lib_lat_pulldown', name: 'Wide-Grip Lat Pulldown', nameAr: 'سحب علوي واسع للظهر (المجنص)', nameRu: 'Тяга верхнего блока широким хватом',
      muscleGroup: 'Lats', muscleGroupAr: 'المجنص والظهر', muscleGroupRu: 'Широчайшие мышцы', muscleKey: 'back',
      primaryMuscles: ['lats'], secondaryMuscles: ['biceps', 'traps', 'forearms'], equipment: 'gym', level: 'all', sets: 4, reps: '10', weightKg: 40, restSeconds: 75,
      guideEn: 'Sit tall with chest lifted slightly. Pull bar toward upper chest by driving elbows down, pause, and extend arms smoothly.',
      guideAr: 'اجلس باستقامة مع رفع الصدر قليلاً. اسحب البار لأعلى الصدر بدفع المرفقين للأسفل، واثبت لحظة ثم عد ببطء.',
      guideRu: 'Сядьте ровно, слегка приподняв грудь. Тяните рукоять к верху груди, опуская локти вниз, и плавно верните вверх.'
    }),
    makeEx({
      id: 'lib_db_row', name: 'Single-Arm Dumbbell Row', nameAr: 'سحب دمبل بذراع واحدة للظهر', nameRu: 'Тяга гантели одной рукой в наклоне',
      muscleGroup: 'Lats & Mid-Back', muscleGroupAr: 'الظهر والمجنص', muscleGroupRu: 'Спина и широчайшие', muscleKey: 'back',
      primaryMuscles: ['lats', 'traps'], secondaryMuscles: ['biceps', 'forearms', 'lower_back'], equipment: 'dumbbells', level: 'all', sets: 3, reps: '12', weightKg: 18, restSeconds: 75,
      guideEn: 'Support one hand on a bench with flat back. Pull dumbbell toward your hip keeping elbow close to torso, then lower fully.',
      guideAr: 'اسند يداً واحدة على المقعد بظهر مستوٍ. اسحب الدمبل باتجاه الحوض مع إبقاء المرفق قريباً من الجسم ثم أنزله بتحكّم.',
      guideRu: 'Упритесь одной рукой в скамью, спина ровная. Тяните гантель к поясу, ведя локоть вдоль корпуса, затем плавно опустите.'
    }),
    makeEx({
      id: 'lib_seated_cable_row', name: 'Seated Cable Row', nameAr: 'سحب أرضي جالس بالكابل', nameRu: 'Горизонтальная тяга блока сидя',
      muscleGroup: 'Mid-Back & Traps', muscleGroupAr: 'وسط وأعلى الظهر', muscleGroupRu: 'Середина спины', muscleKey: 'back',
      primaryMuscles: ['lats', 'traps'], secondaryMuscles: ['biceps', 'lower_back'], equipment: 'gym', level: 'all', sets: 3, reps: '12', weightKg: 35, restSeconds: 75,
      guideEn: 'Keep torso upright without swinging. Pull handle to lower ribs while squeezing shoulder blades together, then return smoothly.',
      guideAr: 'حافظ على استقامة الجذع دون أرجحة. اسحب المقبض نحو أسفل الصدر مع عصر لوحي الكتف ثم أعده بتحكّم.',
      guideRu: 'Держите корпус ровно без раскачивания. Тяните рукоять к нижней части груди, сводя лопатки, затем плавно верните.'
    }),
    makeEx({
      id: 'lib_superman', name: 'Prone Back Extensions (Superman)', nameAr: 'تمديد الظهر الأرضي (سوبرمان)', nameRu: 'Разгибание спины лёжа («Лодочка»)',
      muscleGroup: 'Lower Back', muscleGroupAr: 'أسفل الظهر', muscleGroupRu: 'Поясница', muscleKey: 'back',
      primaryMuscles: ['lower_back'], secondaryMuscles: ['glutes', 'traps'], equipment: 'none', level: 'all', sets: 3, reps: '12', restSeconds: 45,
      guideEn: 'Lie face down with neck neutral. Gently lift chest and legs a few centimeters off the mat, pause 2 seconds, and lower calmly.',
      guideAr: 'استلقِ على بطنك برقبة مستقيمة. ارفع الصدر والساقين قليلاً عن الأرض بتحكّم، اثبت ثانيتين ثم انزل بهدوء.',
      guideRu: 'Лягте на живот, шея в нейтральном положении. Плавно приподнимите грудь и ноги на пару сантиметров, задержитесь на 2 сек.'
    }),
    makeEx({
      id: 'lib_bird_dog', name: 'Bird-Dog Spine Stabilizer', nameAr: 'توازن الذراع والساق المعاكسة (دعم الظهر)', nameRu: 'Упражнение «Птица-собака»',
      muscleGroup: 'Lower Back & Core', muscleGroupAr: 'أسفل الظهر والبطن', muscleGroupRu: 'Поясница и кор', muscleKey: 'back',
      primaryMuscles: ['lower_back', 'abs'], secondaryMuscles: ['glutes', 'shoulders'], equipment: 'none', level: 'beginner', sets: 3, reps: '12', restSeconds: 45,
      guideEn: 'From hands and knees, extend opposite arm and leg smoothly while keeping hips level and core braced. Alternate sides slowly.',
      guideAr: 'من وضعية الارتكاز على اليدين والركبتين، مدّ ذراعاً مع الساق المعاكسة ببطء مع ثبات الحوض والبطن، ثم بدّل بين الجانبين.',
      guideRu: 'Из упора на ладони и колени плавно вытяните противоположную руку и ногу, удерживая таз ровно. Чередуйте стороны.'
    }),

    // --- ARMS: BICEPS, TRICEPS, FOREARMS (6) ---
    makeEx({
      id: 'lib_db_bicep_curl', name: 'Alternating Dumbbell Bicep Curls', nameAr: 'بايسبس تبادلي بالدمبل', nameRu: 'Сгибания рук с гантелями на бицепс',
      muscleGroup: 'Biceps', muscleGroupAr: 'البايسبس', muscleGroupRu: 'Бицепс', muscleKey: 'arms',
      primaryMuscles: ['biceps'], secondaryMuscles: ['forearms'], equipment: 'dumbbells', level: 'all', sets: 3, reps: '12', weightKg: 10, restSeconds: 60,
      guideEn: 'Keep elbows tucked at your sides. Curl dumbbell up while rotating palm upward, squeeze briefly, and lower without swinging.',
      guideAr: 'ثبّت المرفقين بجانب جسمك. ارفع الدمبل للأعلى مع لفّ الكف لأعلى، اعصر العضلة لحظة ثم انزل ببطء دون أرجحة.',
      guideRu: 'Держите локти прижатыми к корпусу. Поднимайте гантель с разворотом ладони вверх, без раскачки, и плавно опускайте.'
    }),
    makeEx({
      id: 'lib_hammer_curl', name: 'Dumbbell Hammer Curls', nameAr: 'بايسبس مطرقة بالدمبل (بايسبس وساعد)', nameRu: 'Сгибания «Молоток» с гантелями',
      muscleGroup: 'Biceps & Forearms', muscleGroupAr: 'البايسبس والساعد', muscleGroupRu: 'Бицепс и предплечья', muscleKey: 'arms',
      primaryMuscles: ['biceps', 'forearms'], secondaryMuscles: [], equipment: 'dumbbells', level: 'all', sets: 3, reps: '12', weightKg: 10, restSeconds: 60,
      guideEn: 'Hold dumbbells with palms facing each other (thumbs up). Curl smoothly toward shoulders keeping wrists straight and steady.',
      guideAr: 'أمسك الدمبل بحيث تتقابل الكفّان (الإبهام للأعلى). ارفع بتحكّم نحو الكتفين مع استقامة الرسغين.',
      guideRu: 'Держите гантели ладонями друг к другу. Сгибайте руки к плечам, сохраняя запястья ровными и стабильными.'
    }),
    makeEx({
      id: 'lib_tricep_dips', name: 'Chair or Bench Tricep Dips', nameAr: 'غطس ترايسبس على الكرسي أو المقعد', nameRu: 'Обратные отжимания на трицепс от скамьи',
      muscleGroup: 'Triceps', muscleGroupAr: 'الترايسبس', muscleGroupRu: 'Трицепс', muscleKey: 'arms',
      primaryMuscles: ['triceps'], secondaryMuscles: ['shoulders', 'chest'], equipment: 'none', level: 'all', sets: 3, reps: '12', restSeconds: 50,
      guideEn: 'Place hands on a sturdy bench behind you with hips close to the edge. Bend elbows to ~90° and press back up strongly.',
      guideAr: 'ضع اليدين على كرسي أو مقعد ثابت خلفك مع إبقاء الحوض قريباً منه. اثنِ المرفقين حتى ٩٠ درجة ثم ادفع للأعلى.',
      guideRu: 'Обопритесь руками о край устойчивой скамьи, таз близко к опоре. Согните локти до ~90° и мощно выжмите себя вверх.'
    }),
    makeEx({
      id: 'lib_overhead_tricep', name: 'Overhead Dumbbell Tricep Extension', nameAr: 'تمديد ترايسبس خلف الرأس بالدمبل', nameRu: 'Французский жим гантели из-за головы',
      muscleGroup: 'Triceps', muscleGroupAr: 'الترايسبس', muscleGroupRu: 'Трицепс', muscleKey: 'arms',
      primaryMuscles: ['triceps'], secondaryMuscles: ['shoulders'], equipment: 'dumbbells', level: 'all', sets: 3, reps: '12', weightKg: 12, restSeconds: 60,
      guideEn: 'Hold one dumbbell with both hands overhead, elbows pointing forward. Lower behind head gently and extend smoothly upward.',
      guideAr: 'أمسك دمبل واحداً بكلتا اليدين فوق الرأس مع توجيه المرفقين للأمام. أنزله خلف الرأس بتحكّم ثم مدّه للأعلى.',
      guideRu: 'Держите гантель обеими руками над головой, локти направлены вперёд. Плавно опустите за голову и разогните руки.'
    }),
    makeEx({
      id: 'lib_cable_pushdown', name: 'Cable Rope Tricep Pushdowns', nameAr: 'دفع كابل حبل للترايسبس', nameRu: 'Разгибание рук на трицепс в блоке',
      muscleGroup: 'Triceps', muscleGroupAr: 'الترايسبس', muscleGroupRu: 'Трицепс', muscleKey: 'arms',
      primaryMuscles: ['triceps'], secondaryMuscles: ['forearms'], equipment: 'gym', level: 'all', sets: 3, reps: '12', weightKg: 18, restSeconds: 60,
      guideEn: 'Lock elbows gently to your ribs. Push rope downward and flare ends slightly at the bottom, then return with control.',
      guideAr: 'ثبّت المرفقين بجانب الضلوع. ادفع الحبل للأسفل وافتحه قليلاً في الأسفل لعصر الترايسبس ثم عُد ببطء.',
      guideRu: 'Зафиксируйте локти у корпуса. Разгибайте руки вниз, слегка разводя концы каната внизу, затем плавно верните.'
    }),
    makeEx({
      id: 'lib_farmers_carry', name: "Farmer's Carry (Grip & Forearms)", nameAr: 'مشية المزارع (تقوية الساعد والقبضة)', nameRu: 'Прогулка фермера (хват и предплечья)',
      muscleGroup: 'Forearms & Traps', muscleGroupAr: 'الساعدان وأعلى الظهر', muscleGroupRu: 'Предплечья и трапеции', muscleKey: 'arms',
      primaryMuscles: ['forearms', 'traps'], secondaryMuscles: ['abs', 'shoulders'], equipment: 'dumbbells', level: 'all', sets: 3, reps: '40s', weightKg: 16, restSeconds: 60,
      guideEn: 'Hold heavy dumbbells at your sides, shoulders pulled back and down. Walk steadily with tall posture and tight core.',
      guideAr: 'أمسك دمبل بوزن مناسب على جانبيك مع شد الكتفين للخلف والأسفل. امشِ بخطوات ثابتة وظهر مستقيم وبطن مشدود.',
      guideRu: 'Возьмите тяжёлые гантели по бокам, плечи отведены назад. Идите уверенно, удерживая осанку и напряжённый кор.'
    }),

    // --- LEGS: QUADS, HAMSTRINGS, GLUTES, CALVES (10) ---
    makeEx({
      id: 'lib_bw_squat', name: 'Bodyweight Squats', nameAr: 'سكوات بوزن الجسم', nameRu: 'Приседания с собственным весом',
      muscleGroup: 'Quads & Glutes', muscleGroupAr: 'الأفخاذ الأمامية والأرداف', muscleGroupRu: 'Квадрицепс и ягодицы', muscleKey: 'legs',
      primaryMuscles: ['quads', 'glutes'], secondaryMuscles: ['hamstrings', 'abs'], equipment: 'none', level: 'all', sets: 3, reps: '15', restSeconds: 60,
      guideEn: 'Feet shoulder-width apart, toes slightly out. Sit hips back keeping chest lifted and knees tracking over toes, then drive up.',
      guideAr: 'باعد القدمين بعرض الكتفين. انزل بالحوض للخلف مع رفع الصدر ومحاذاة الركبتين لأصابع القدم، ثم اصعد بثبات.',
      guideRu: 'Стопы на ширине плеч, носки чуть врозь. Отводите таз назад с ровной спиной, колени по линии стоп, затем встаньте.'
    }),
    makeEx({
      id: 'lib_chair_squat', name: 'Chair-Assisted Sit-to-Stand Squats', nameAr: 'سكوات بمساعدة الكرسي (آمن للمفاصل)', nameRu: 'Приседания к стулу (бережные)',
      muscleGroup: 'Quads & Glutes', muscleGroupAr: 'الأفخاذ والأرداف', muscleGroupRu: 'Ноги и ягодицы', muscleKey: 'legs',
      primaryMuscles: ['quads', 'glutes'], secondaryMuscles: ['abs'], equipment: 'none', level: 'beginner', sets: 3, reps: '10', restSeconds: 60,
      guideEn: 'Stand in front of a sturdy chair. Slowly lower hips until you lightly tap the seat, then stand up smoothly through both heels.',
      guideAr: 'قف أمام كرسي ثابت. انزل بالحوض ببطء حتى تلامس المقعد برفق دون ارتماء، ثم انهض بثبات من خلال القدمين.',
      guideRu: 'Встаньте перед устойчивым стулом. Медленно опустите таз до лёгкого касания сиденья и плавно поднимитесь.'
    }),
    makeEx({
      id: 'lib_goblet_squat', name: 'Dumbbell Goblet Squat', nameAr: 'سكوات كوب (جوبلت) بالدمبل', nameRu: 'Гоблет-приседания с гантелью',
      muscleGroup: 'Quads & Glutes', muscleGroupAr: 'الأفخاذ الأمامية والأرداف', muscleGroupRu: 'Квадрицепс и ягодицы', muscleKey: 'legs',
      primaryMuscles: ['quads', 'glutes'], secondaryMuscles: ['abs', 'traps'], equipment: 'dumbbells', level: 'all', sets: 4, reps: '10', weightKg: 16, restSeconds: 75,
      guideEn: 'Hold one dumbbell vertically against your chest. Squat deep keeping elbows inside knees and back straight, then stand tall.',
      guideAr: 'احمل دمبل عمودياً أمام صدرك. انزل سكوات عميق مع إبقاء المرفقين داخل الركبتين وظهر مستقيم، ثم اصعد بقوة.',
      guideRu: 'Держите гантель вертикально у груди. Опускайтесь в присед с ровной спиной, локти внутри коленей, затем мощно встаньте.'
    }),
    makeEx({
      id: 'lib_barbell_squat', name: 'Barbell Back Squat', nameAr: 'سكوات خلفي بالبار', nameRu: 'Приседания со штангой на спине',
      muscleGroup: 'Quads & Glutes', muscleGroupAr: 'الأفخاذ والأرداف', muscleGroupRu: 'Квадрицепс и ягодицы', muscleKey: 'legs',
      primaryMuscles: ['quads', 'glutes'], secondaryMuscles: ['hamstrings', 'lower_back', 'abs'], equipment: 'gym', level: 'intermediate', sets: 4, reps: '8', weightKg: 60, restSeconds: 120,
      guideEn: 'Rest bar across upper traps, brace core tightly. Inhale descending until thighs reach parallel, then exhale driving up through midfoot.',
      guideAr: 'ثبّت البار على عضلات أعلى الظهر وشدّ البطن. خذ شهيقاً وانزل بتحكّم حتى توازي الفخذان الأرض، ثم ازفر واصعد من منتصف القدم.',
      guideRu: 'Расположите гриф на трапециях, напрягите кор. На вдохе присядьте до параллели бёдер с полом, на выдохе мощно встаньте.'
    }),
    makeEx({
      id: 'lib_rdl', name: 'Romanian Deadlift (Barbell or Dumbbells)', nameAr: 'رفعة ميتة رومانية (أفخاذ خلفية وأرداف)', nameRu: 'Румынская тяга (бицепс бедра)',
      muscleGroup: 'Hamstrings & Glutes', muscleGroupAr: 'الأفخاذ الخلفية والأرداف', muscleGroupRu: 'Бицепс бедра и ягодицы', muscleKey: 'glutes',
      primaryMuscles: ['hamstrings', 'glutes'], secondaryMuscles: ['lower_back', 'forearms'], equipment: 'dumbbells', level: 'intermediate', sets: 4, reps: '10', weightKg: 40, restSeconds: 90,
      guideEn: 'Keep knees softly bent and back flat. Push hips straight back sliding weights down legs until hamstrings stretch, then squeeze glutes to stand.',
      guideAr: 'أبقِ الركبتين مثنيتين قليلاً والظهر مستقيماً تماماً. ادفع الحوض للخلف مع إنزال الوزن بمحاذاة الساق حتى تشعر بشد الخلفية ثم اصعد بعصر الأرداف.',
      guideRu: 'Колени слегка согнуты, спина ровная. Отводите таз назад, ведя вес вдоль ног до растяжения задней поверхности бедра, затем выпрямитесь.'
    }),
    makeEx({
      id: 'lib_reverse_lunge', name: 'Alternating Reverse Lunges', nameAr: 'طعنات خلفية بالتبادل', nameRu: 'Обратные выпады поочерёдно',
      muscleGroup: 'Quads & Glutes', muscleGroupAr: 'الأفخاذ والأرداف', muscleGroupRu: 'Ноги и ягодицы', muscleKey: 'legs',
      primaryMuscles: ['quads', 'glutes'], secondaryMuscles: ['hamstrings', 'calves'], equipment: 'none', level: 'all', sets: 3, reps: '12', restSeconds: 60,
      guideEn: 'Step one foot back and lower rear knee gently toward floor while keeping front shin upright. Push through front heel to return.',
      guideAr: 'ارجع بقدم واحدة للخلف وانزل بالركبة الخلفية بلطف نحو الأرض مع استقامة الجذع، ثم ادفع بالكعب الأمامي للعودة.',
      guideRu: 'Шагните одной ногой назад и плавно опустите заднее колено к полу, корпус ровный. Оттолкнитесь передней стопой обратно.'
    }),
    makeEx({
      id: 'lib_bulgarian_split', name: 'Bulgarian Split Squat', nameAr: 'سكوات بلغاري لساق واحدة', nameRu: 'Болгарские сплит-приседания',
      muscleGroup: 'Quads & Glutes', muscleGroupAr: 'الأفخاذ والأرداف', muscleGroupRu: 'Квадрицепс и ягодицы', muscleKey: 'legs',
      primaryMuscles: ['quads', 'glutes'], secondaryMuscles: ['hamstrings', 'abs'], equipment: 'dumbbells', level: 'intermediate', sets: 3, reps: '10', weightKg: 12, restSeconds: 75,
      guideEn: 'Place rear foot on a bench behind you. Lower straight down with control keeping torso tall, then drive up through front foot.',
      guideAr: 'ضع مشط القدم الخلفية على مقعد خلفك. انزل عمودياً بتحكّم مع الحفاظ على التوازن، ثم ادفع للأعلى بالقدم الأمامية.',
      guideRu: 'Положите подъём задней стопы на скамью. Плавно опуститесь вниз, удерживая баланс, затем поднимитесь усилием передней ноги.'
    }),
    makeEx({
      id: 'lib_glute_bridge', name: 'Glute Bridges / Hip Thrust', nameAr: 'جسر الأرداف / رفع الحوض', nameRu: 'Ягодичный мостик',
      muscleGroup: 'Glutes & Hamstrings', muscleGroupAr: 'الأرداف والأفخاذ الخلفية', muscleGroupRu: 'Ягодицы и бицепс бедра', muscleKey: 'glutes',
      primaryMuscles: ['glutes'], secondaryMuscles: ['hamstrings', 'lower_back'], equipment: 'none', level: 'all', sets: 3, reps: '15', restSeconds: 45,
      guideEn: 'Lie on back with knees bent and feet flat. Drive through heels lifting hips until shoulders-to-knees form a straight line; squeeze glutes 1 sec.',
      guideAr: 'استلقِ على ظهرك مع ثني الركبتين. ادفع بالكعبين وارفع الحوض حتى يستقيم الجسم من الكتف للركبة واعصر الأرداف ثانية.',
      guideRu: 'Лягте на спину, ноги согнуты. Оттолкнитесь пятками и поднимите таз в одну линию с корпусом, сожмите ягодицы на 1 сек.'
    }),
    makeEx({
      id: 'lib_sumo_squat', name: 'Wide Sumo Squats', nameAr: 'سكوات واسع (سومو)', nameRu: 'Приседания сумо',
      muscleGroup: 'Glutes & Inner Thighs', muscleGroupAr: 'الأرداف والفخذان', muscleGroupRu: 'Ягодицы и внутренняя часть бедра', muscleKey: 'glutes',
      primaryMuscles: ['glutes', 'quads'], secondaryMuscles: ['hamstrings'], equipment: 'none', level: 'all', sets: 3, reps: '15', restSeconds: 60,
      guideEn: 'Take a wide stance with toes turned out 30–45°. Lower hips straight down keeping chest proud, then press through heels.',
      guideAr: 'قف بوقفة واسعة مع توجيه أصابع القدمين للخارج قليلاً. انزل بالحوض للأسفل بصدر مرفوع ثم اصعد بقوة.',
      guideRu: 'Поставьте ноги широко, носки развёрнуты на 30–45°. Опускайте таз вертикально вниз с ровной спиной, затем поднимитесь.'
    }),
    makeEx({
      id: 'lib_calf_raise', name: 'Standing Calf Raises', nameAr: 'رفع السمانة واقفاً', nameRu: 'Подъёмы на носки стоя',
      muscleGroup: 'Calves', muscleGroupAr: 'السمانة', muscleGroupRu: 'Икры', muscleKey: 'legs',
      primaryMuscles: ['calves'], secondaryMuscles: [], equipment: 'none', level: 'all', sets: 3, reps: '16', restSeconds: 45,
      guideEn: 'Stand tall holding support if needed. Rise high onto balls of feet, pause 1 full second at top, and lower heels slowly.',
      guideAr: 'قف باستقامة (مع الاستناد الخفيف إن احتجت). ارتفع على أمشاط القدمين واثبت ثانية كاملة بالأعلى ثم انزل ببطء.',
      guideRu: 'Стоя ровно, поднимитесь максимально высоко на носки, задержитесь на 1 секунду вверху и медленно опустите пятки.'
    }),

    // --- CORE: ABS & OBLIQUES (6) ---
    makeEx({
      id: 'lib_plank', name: 'Forearm Plank Hold', nameAr: 'ثبات بلانك على الساعدين', nameRu: 'Планка на предплечьях',
      muscleGroup: 'Abs & Deep Core', muscleGroupAr: 'البطن والوسط', muscleGroupRu: 'Пресс и глубокий кор', muscleKey: 'core',
      primaryMuscles: ['abs'], secondaryMuscles: ['obliques', 'shoulders', 'lower_back'], equipment: 'none', level: 'all', sets: 3, reps: '45s', restSeconds: 45,
      guideEn: 'Elbows directly under shoulders, glutes and abs gently braced. Keep body in one straight line and breathe steadily throughout.',
      guideAr: 'ضع المرفقين تحت الكتفين مباشرة، وشدّ البطن والأرداف مع استقامة الجسم وتنفّس بهدوء وانتظام.',
      guideRu: 'Локти строго под плечами, пресс и ягодицы в тонусе. Держите тело прямой линией и дышите ровно.'
    }),
    makeEx({
      id: 'lib_deadbug', name: 'Slow Controlled Dead Bugs', nameAr: 'تمرين الثبات البطيء للبطن العميق', nameRu: 'Медленный «Мёртвый жук»',
      muscleGroup: 'Deep Core & Abs', muscleGroupAr: 'البطن العميق', muscleGroupRu: 'Глубокий кор', muscleKey: 'core',
      primaryMuscles: ['abs'], secondaryMuscles: ['obliques', 'lower_back'], equipment: 'none', level: 'all', sets: 3, reps: '12', restSeconds: 45,
      guideEn: 'Press lower back gently flat against mat. Slowly lower opposite arm and leg while exhaling, then return before switching.',
      guideAr: 'ثبّت أسفل الظهر ملامساً للأرض. أنزل الذراع والساق المعاكسة ببطء مع الزفير دون تقوّس الظهر، ثم عُد وبدّل.',
      guideRu: 'Прижмите поясницу к коврику. На выдохе медленно опустите противоположную руку и ногу, не отрывая спину, затем смените.'
    }),
    makeEx({
      id: 'lib_side_plank', name: 'Side Plank Hold (Each Side)', nameAr: 'بلانك جانبي للخصر (لكل جانب)', nameRu: 'Боковая планка (на каждую сторону)',
      muscleGroup: 'Obliques & Core', muscleGroupAr: 'الخصر والجانبيات', muscleGroupRu: 'Косые мышцы живота', muscleKey: 'core',
      primaryMuscles: ['obliques'], secondaryMuscles: ['abs', 'shoulders', 'glutes'], equipment: 'none', level: 'all', sets: 3, reps: '35s', restSeconds: 45,
      guideEn: 'Stack elbow under shoulder and lift hips into a clean side line (bend bottom knee for an easier version). Breathe calmly.',
      guideAr: 'ضع المرفق تحت الكتف وارفع الحوض بخط جانبي مستقيم (يمكن ثني الركبة السفلية للتسهيل)، وتنفّس بهدوء.',
      guideRu: 'Локоть под плечом, поднимите таз в ровную боковую линию (для облегчения согните нижнее колено). Дышите ровно.'
    }),
    makeEx({
      id: 'lib_hollow_hold', name: 'Hollow Body Hold', nameAr: 'ثبات الجسم المجوّف للبطن', nameRu: 'Удержание «Лодочка» на спине',
      muscleGroup: 'Abs', muscleGroupAr: 'البطن', muscleGroupRu: 'Пресс', muscleKey: 'core',
      primaryMuscles: ['abs'], secondaryMuscles: ['obliques', 'quads'], equipment: 'none', level: 'intermediate', sets: 3, reps: '30s', restSeconds: 45,
      guideEn: 'Lie on back, press lower back into floor, lift shoulder blades and legs slightly off mat into a gentle banana curve.',
      guideAr: 'استلقِ على ظهرك مع إلصاق أسفل الظهر بالأرض، وارفع الكتفين والساقين قليلاً مع شد عضلات البطن.',
      guideRu: 'Лягте на спину, прижмите поясницу к полу, приподнимите лопатки и прямые ноги, удерживая напряжение пресса.'
    }),
    makeEx({
      id: 'lib_russian_twist', name: 'Controlled Seated Torso Twists', nameAr: 'تدوير الجذع جالساً (للخصر والبطن)', nameRu: 'Скручивания корпуса сидя',
      muscleGroup: 'Obliques & Abs', muscleGroupAr: 'الخصر والبطن', muscleGroupRu: 'Косые мышцы и пресс', muscleKey: 'core',
      primaryMuscles: ['obliques', 'abs'], secondaryMuscles: [], equipment: 'none', level: 'all', sets: 3, reps: '16', restSeconds: 45,
      guideEn: 'Sit with heels on floor and lean back slightly with long spine. Rotate ribcage slowly left and right with controlled breath.',
      guideAr: 'اجلس مع تثبيت الكعبين وميل خفيف للخلف بظهر مستقيم. دوّر الجزء العلوي ببطء يميناً ويساراً بتحكّم.',
      guideRu: 'Сядьте с опорой на пятки, слегка отклонив прямую спину. Плавно поворачивайте корпус влево и вправо.'
    }),
    makeEx({
      id: 'lib_leg_raise', name: 'Lying Bent-Knee / Straight Leg Raises', nameAr: 'رفع الساقين للبطن السفلي', nameRu: 'Подъёмы ног лёжа на нижний пресс',
      muscleGroup: 'Lower Abs', muscleGroupAr: 'البطن السفلي', muscleGroupRu: 'Нижний пресс', muscleKey: 'core',
      primaryMuscles: ['abs'], secondaryMuscles: ['quads'], equipment: 'none', level: 'intermediate', sets: 3, reps: '12', restSeconds: 50,
      guideEn: 'Keep lower back anchored to mat. Lift legs up smoothly and lower slowly only as far as your lower back stays flat.',
      guideAr: 'ثبّت أسفل الظهر على الأرض. ارفع الساقين للأعلى ثم أنزلهما ببطء إلى الحد الذي يظل معه الظهر ملامساً للأرض.',
      guideRu: 'Удерживайте поясницу прижатой к полу. Поднимайте ноги вверх и медленно опускайте, сохраняя контроль спины.'
    }),

    // --- CARDIO & CONDITIONING (5) ---
    makeEx({
      id: 'lib_zone2_walk', name: 'Zone 2 Brisk Walk (WHO Standard)', nameAr: 'مشي سريع منتظم (المنطقة الثانية)', nameRu: 'Быстрая ходьба Зона 2 (стандарт ВОЗ)',
      muscleGroup: 'Cardiovascular', muscleGroupAr: 'القلب وحرق الدهون', muscleGroupRu: 'Кардио и жиросжигание', muscleKey: 'cardio',
      primaryMuscles: ['cardio'], secondaryMuscles: ['calves', 'quads', 'glutes'], equipment: 'none', level: 'all', sets: 1, reps: '25m', restSeconds: 30,
      guideEn: 'Walk briskly at a steady conversational pace — heart rate elevated, able to speak full sentences comfortably.',
      guideAr: 'امشِ بخطى سريعة منتظمة بإيقاع يسمح بالتحدث بجمل كاملة مع ارتفاع مريح في نبض القلب.',
      guideRu: 'Идите в бодром равномерном темпе, при котором пульс повышен, но вы можете спокойно говорить фразами.'
    }),
    makeEx({
      id: 'lib_high_knee_march', name: 'Brisk High-Knee Marches', nameAr: 'مشي سريع بالمكان مع رفع الركبتين', nameRu: 'Активный марш с поднятием коленей',
      muscleGroup: 'Cardio & Core', muscleGroupAr: 'القلب واللياقة والبطن', muscleGroupRu: 'Кардио и кор', muscleKey: 'cardio',
      primaryMuscles: ['cardio'], secondaryMuscles: ['quads', 'abs'], equipment: 'none', level: 'all', sets: 3, reps: '60s', restSeconds: 40,
      guideEn: 'March rhythmically lifting knees to hip level while swinging opposite arms. Soft landings keep it completely joint-friendly.',
      guideAr: 'امشِ بالمكان بإيقاع نشيط مع رفع الركبتين لمستوى الحوض وتحريك الذراعين بالتبادل بهبوط لطيف على المفاصل.',
      guideRu: 'Энергично шагайте на месте, поднимая колени до уровня таза и активно работая руками, мягко приземляясь.'
    }),
    makeEx({
      id: 'lib_step_jacks', name: 'Low-Impact Step Jacks / Jumping Jacks', nameAr: 'فتح وضم جانبي (خفيف أو بالقفز)', nameRu: 'Шаги-джеки / прыжки «звёздочка»',
      muscleGroup: 'Full-Body Cardio', muscleGroupAr: 'كارديو كامل الجسم', muscleGroupRu: 'Кардио всего тела', muscleKey: 'cardio',
      primaryMuscles: ['cardio'], secondaryMuscles: ['shoulders', 'calves'], equipment: 'none', level: 'all', sets: 3, reps: '45s', restSeconds: 35,
      guideEn: 'Step side-to-side (or hop lightly) while raising arms smoothly overhead. Keep rhythm steady and breathing continuous.',
      guideAr: 'اخطُ يميناً ويساراً (أو اقفز بخفة) مع رفع الذراعين فوق الرأس بإيقاع منتظم وتنفّس متواصل.',
      guideRu: 'Делайте боковые шаги (или лёгкие прыжки), одновременно поднимая руки над головой в ровном ритме.'
    }),
    makeEx({
      id: 'lib_mountain_climber', name: 'Slow Controlled Mountain Climbers', nameAr: 'تسلّق الجبل بإيقاع متحكّم', nameRu: 'Альпинист в контролируемом темпе',
      muscleGroup: 'Cardio & Core', muscleGroupAr: 'اللياقة والبطن', muscleGroupRu: 'Кардио и кор', muscleKey: 'cardio',
      primaryMuscles: ['cardio', 'abs'], secondaryMuscles: ['shoulders', 'quads'], equipment: 'none', level: 'intermediate', sets: 3, reps: '40s', restSeconds: 45,
      guideEn: 'From a strong high-plank position, drive one knee smoothly toward chest then switch while keeping hips steady.',
      guideAr: 'من وضعية البلانك العالي، اسحب ركبة نحو الصدر بسلاسة ثم بدّل مع الأخرى دون رفع الحوض للأعلى.',
      guideRu: 'Из высокой планки поочерёдно подтягивайте колени к груди, удерживая таз стабильным и не задирая его вверх.'
    }),
    makeEx({
      id: 'lib_incline_treadmill', name: 'Incline Walk or Stationary Cycling', nameAr: 'مشي على السير المائل أو دراجة ثابتة', nameRu: 'Ходьба в горку или велотренажёр',
      muscleGroup: 'Cardio & Legs', muscleGroupAr: 'القلب والأرجل', muscleGroupRu: 'Кардио и ноги', muscleKey: 'cardio',
      primaryMuscles: ['cardio'], secondaryMuscles: ['glutes', 'calves', 'quads'], equipment: 'gym', level: 'all', sets: 1, reps: '20m', restSeconds: 30,
      guideEn: 'Maintain moderate incline (4–8%) or light-moderate cycling resistance without gripping rails heavily; keep posture upright.',
      guideAr: 'حافظ على ميل متوسط (٤–٨٪) أو مقاومة دراجة مريحة مع استقامة الظهر وتجنب الاتكاء على المقابض.',
      guideRu: 'Поддерживайте умеренный наклон (4–8%) или среднее сопротивление без опоры всем весом на поручни.'
    }),

    // --- MOBILITY, BALANCE & RECOVERY (6) ---
    makeEx({
      id: 'lib_cat_cow', name: 'Cat-Cow Spinal Mobility', nameAr: 'مرونة العمود الفقري (القط والجمل)', nameRu: 'Мобильность позвоночника «Кошка-Корова»',
      muscleGroup: 'Spine & Back', muscleGroupAr: 'العمود الفقري والظهر', muscleGroupRu: 'Позвоночник и спина', muscleKey: 'mobility',
      primaryMuscles: ['mobility', 'lower_back'], secondaryMuscles: ['traps', 'abs'], equipment: 'none', level: 'all', sets: 2, reps: '12', restSeconds: 30,
      guideEn: 'On hands and knees, inhale gently arching back and lifting gaze; exhale rounding spine smoothly like a cat.',
      guideAr: 'على اليدين والركبتين، خذ شهيقاً مع تقويس لطيف للظهر ورفع النظر، وازفر مع تكوير الظهر للأعلى بسلاسة.',
      guideRu: 'На четвереньках на вдохе мягко прогнитесь, поднимая взгляд; на выдохе плавно округлите спину вверх.'
    }),
    makeEx({
      id: 'lib_child_pose', name: 'Extended Child Pose Stretch', nameAr: 'إطالة السجود الممتد لتحرير الظهر', nameRu: 'Поза ребёнка с вытяжением спины',
      muscleGroup: 'Lower Back & Shoulders', muscleGroupAr: 'أسفل الظهر والكتفان', muscleGroupRu: 'Поясница и плечи', muscleKey: 'mobility',
      primaryMuscles: ['mobility', 'lower_back'], secondaryMuscles: ['lats', 'shoulders'], equipment: 'none', level: 'all', sets: 2, reps: '45s', restSeconds: 30,
      guideEn: 'Sit hips back toward heels and walk fingers forward gently. Breathe deeply into your lower ribs to release back tension.',
      guideAr: 'أرجع الحوض نحو الكعبين ومدّ الذراعين للأمام بلطف، وتنفّس بعمق لتحرير توتر أسفل الظهر والكتفين.',
      guideRu: 'Опустите таз к пяткам и мягко вытяните руки вперёд. Глубоко дышите, расслабляя поясницу и плечи.'
    }),
    makeEx({
      id: 'lib_hip_90_90', name: '90/90 Hip Mobility Switches', nameAr: 'مرونة مفاصل الحوض 90/90', nameRu: 'Перекаты 90/90 для тазобедренных суставов',
      muscleGroup: 'Hips & Glutes', muscleGroupAr: 'الحوض والأرداف', muscleGroupRu: 'Таз и ягодицы', muscleKey: 'mobility',
      primaryMuscles: ['mobility', 'glutes'], secondaryMuscles: ['hamstrings'], equipment: 'none', level: 'all', sets: 2, reps: '12', restSeconds: 30,
      guideEn: 'Sit with both knees bent at 90° and smoothly rotate knees from one side to the other keeping chest tall.',
      guideAr: 'اجلس مع ثني الركبتين بزاوية ٩٠ درجة وبدّل توجيههما ببطء من جانب لآخر مع إبقاء الصدر مرفوعاً.',
      guideRu: 'Сидя с согнутыми под 90° коленями, плавно переводите их из одной стороны в другую, удерживая спину ровно.'
    }),
    makeEx({
      id: 'lib_open_book', name: 'Open-Book Thoracic Rotations', nameAr: 'تدوير الصدر وأعلى الظهر (الكتاب المفتوح)', nameRu: 'Скручивания грудного отдела «Книжка»',
      muscleGroup: 'Upper Back & Chest', muscleGroupAr: 'أعلى الظهر والصدر', muscleGroupRu: 'Грудной отдел спины', muscleKey: 'mobility',
      primaryMuscles: ['mobility', 'traps'], secondaryMuscles: ['chest', 'shoulders'], equipment: 'none', level: 'all', sets: 2, reps: '10', restSeconds: 30,
      guideEn: 'Lie on side with knees stacked. Open top arm across your body toward the opposite floor while following your hand with your eyes.',
      guideAr: 'استلقِ على جانبك مع ضم الركبتين، وافتح الذراع العلوية للجهة المقابلة ببطء مع متابعة اليد بعينيك.',
      guideRu: 'Лягте на бок, колени вместе. Плавно раскройте верхнюю руку в противоположную сторону, провожая кисть взглядом.'
    }),
    makeEx({
      id: 'lib_hip_flexor_stretch', name: 'Half-Kneeling Hip Flexor Stretch', nameAr: 'إطالة عضلات الحوض الأمامية', nameRu: 'Растяжка сгибателей бедра с колена',
      muscleGroup: 'Hips & Quads', muscleGroupAr: 'الحوض والأفخاذ الأمامية', muscleGroupRu: 'Таз и передняя часть бедра', muscleKey: 'mobility',
      primaryMuscles: ['mobility', 'quads'], secondaryMuscles: ['glutes'], equipment: 'none', level: 'all', sets: 2, reps: '40s', restSeconds: 30,
      guideEn: 'Kneel on one knee (padded mat), gently tuck tailbone and shift hips slightly forward until front hip feels an easy stretch.',
      guideAr: 'ارتكز على ركبة واحدة (فوق بساط)، وادفع الحوض قليلاً للأمام باستقامة حتى تشعر بإطالة مريحة مقدمة الفخذ.',
      guideRu: 'Встаньте на одно колено, слегка подкрутите таз и мягко подайтесь вперёд до приятного растяжения передней части бедра.'
    }),
    makeEx({
      id: 'lib_single_leg_balance', name: 'Single-Leg Balance & Heel-to-Toe Stand', nameAr: 'توازن الساق الواحدة وتقوية الكاحل', nameRu: 'Баланс на одной ноге и укрепление стопы',
      muscleGroup: 'Balance & Calves', muscleGroupAr: 'التوازن والكاحل والسمانة', muscleGroupRu: 'Баланс и голеностоп', muscleKey: 'mobility',
      primaryMuscles: ['mobility', 'calves'], secondaryMuscles: ['glutes', 'abs'], equipment: 'none', level: 'beginner', sets: 2, reps: '30s', restSeconds: 30,
      guideEn: 'Stand beside a chair or wall for safety. Lift one foot slightly off the floor and hold tall posture for 20–30 seconds per side.',
      guideAr: 'قف بجانب كرسي أو حائط للأمان. ارفع قدماً واحدة قليلاً عن الأرض وحافظ على توازنك ٢٠–٣٠ ثانية لكل جهة.',
      guideRu: 'Встаньте рядом со стулом для опоры. Приподнимите одну стопу от пола и удерживайте ровный баланс 20–30 секунд.'
    })
  ];

  // Helper to reuse library definitions inside programs while overriding sets/reps/weight/id cleanly
  var EX_BY_ID = {};
  for (var i = 0; i < EXERCISE_LIBRARY.length; i++) {
    EX_BY_ID[EXERCISE_LIBRARY[i].id] = EXERCISE_LIBRARY[i];
  }

  function refEx(libId, overrides) {
    var base = EX_BY_ID[libId];
    var out = {};
    var k;
    if (base) {
      for (k in base) {
        if (Object.prototype.hasOwnProperty.call(base, k)) {
          out[k] = Array.isArray(base[k]) ? base[k].slice() : base[k];
        }
      }
      out.libId = libId;
    }
    if (overrides) {
      for (k in overrides) {
        if (Object.prototype.hasOwnProperty.call(overrides, k)) {
          out[k] = overrides[k];
        }
      }
    }
    return out;
  }

  // 12 Comprehensive, Scientifically Structured Workout Programs (EN / AR / RU)
  var WORKOUT_PROGRAMS = [
    // 1. Home Bodyweight Essentials (existing ID preserved)
    {
      id: 'prog_home_bodyweight',
      icon: 'home',
      level: 'all',
      equipment: 'none',
      goal: 'strength',
      weeklyTarget: 4,
      titleEn: 'Home Bodyweight Essentials',
      titleAr: 'تمارين منزلية بدون أدوات',
      titleRu: 'Домашние тренировки без инвентаря',
      subtitleEn: 'Full-body strength & cardio at home using zero equipment',
      subtitleAr: 'قوة شاملة ولياقة في المنزل بوزن الجسم فقط دون أي معدات',
      subtitleRu: 'Сила и кардио дома с собственным весом без оборудования',
      warmUpEn: '5 min light marching, arm circles, hip openers & gentle squats',
      warmUpAr: '٥ دقائق إحماء خفيف: مشي بالمكان، تدوير الكتفين والحوض وسكوات خفيف',
      warmUpRu: '5 мин разминки: шаги на месте, круги руками и лёгкие приседания',
      routines: [
        {
          id: 'rt_home_full_a',
          name: 'Home Full Body A',
          nameAr: 'جسم كامل منزلي (أ)',
          nameRu: 'Всё тело дома (А)',
          category: 'Strength',
          scheduleSlot: 'Morning',
          daysOfWeek: [1, 4],
          estimatedMinutes: 30,
          description: 'Balanced push, squat, and core session with zero equipment.',
          descriptionAr: 'جلسة متوازنة للضغط والسكوات والبطن بوزن الجسم فقط.',
          descriptionRu: 'Сбалансированная тренировка всего тела без инвентаря.',
          exercises: [
            refEx('lib_bw_squat', { id: 'ex_h_squat', sets: 3, reps: '15' }),
            refEx('lib_pushup', { id: 'ex_h_pushup', sets: 3, reps: '12' }),
            refEx('lib_glute_bridge', { id: 'ex_h_bridge', sets: 3, reps: '15' }),
            refEx('lib_superman', { id: 'ex_h_superman', sets: 3, reps: '12' }),
            refEx('lib_plank', { id: 'ex_h_plank', sets: 3, reps: '40s' })
          ]
        },
        {
          id: 'rt_home_cardio_core',
          name: 'Low-Impact Home Cardio & Core',
          nameAr: 'كارديو منزلي لطيف وبطن',
          nameRu: 'Щадящее домашнее кардио и кор',
          category: 'Cardio',
          scheduleSlot: 'Evening',
          daysOfWeek: [2, 5],
          estimatedMinutes: 25,
          description: 'Joint-friendly heart rate conditioning and deep core stability.',
          descriptionAr: 'رفع اللياقة القلبية بلطف على المفاصل مع تقوية عضلات البطن.',
          descriptionRu: 'Бережное кардио для суставов и укрепление глубокого кора.',
          exercises: [
            refEx('lib_high_knee_march', { id: 'ex_h_march', sets: 3, reps: '60s' }),
            refEx('lib_reverse_lunge', { id: 'ex_h_lunge', sets: 3, reps: '12' }),
            refEx('lib_deadbug', { id: 'ex_h_deadbug', sets: 3, reps: '12' }),
            refEx('lib_bird_dog', { id: 'ex_h_bird_dog', sets: 3, reps: '12' })
          ]
        }
      ]
    },

    // 2. Gentle Beginner Foundation (existing ID preserved)
    {
      id: 'prog_beginner_starter',
      icon: 'seedling',
      level: 'beginner',
      equipment: 'none',
      goal: 'beginner',
      weeklyTarget: 3,
      titleEn: 'Gentle Beginner Foundation',
      titleAr: 'بداية متدرّجة للمبتدئين',
      titleRu: 'Плавный старт для начинающих',
      subtitleEn: '3 short, joint-safe sessions per week to build a lasting habit',
      subtitleAr: '٣ جلسات قصيرة ولطيفة أسبوعياً لبناء عادة صحية ثابتة دون إرهاق',
      subtitleRu: '3 короткие бережные тренировки в неделю для устойчивой привычки',
      warmUpEn: '5 min easy walking & gentle shoulder/ankle mobility',
      warmUpAr: '٥ دقائق مشي هادئ وتحريك لطيف للكتفين والكاحلين',
      warmUpRu: '5 мин спокойной ходьбы и мягкой разминки суставов',
      routines: [
        {
          id: 'rt_beg_foundation',
          name: 'Beginner Full-Body Basics',
          nameAr: 'أساسيات الحركة للمبتدئين',
          nameRu: 'Базовая тренировка для новичков',
          category: 'Strength',
          scheduleSlot: 'Anytime',
          daysOfWeek: [0, 2, 4],
          estimatedMinutes: 20,
          description: 'Safe, controlled movements ideal for starting from scratch.',
          descriptionAr: 'حركات آمنة وبطيئة مثالية للبدء من الصفر وبناء الثقة البدنية.',
          descriptionRu: 'Безопасные контролируемые движения для комфортного старта.',
          exercises: [
            refEx('lib_chair_squat', { id: 'ex_b_chair_sq', sets: 3, reps: '10' }),
            refEx('lib_wall_pushup', { id: 'ex_b_wall_push', sets: 3, reps: '12' }),
            refEx('lib_glute_bridge', { id: 'ex_b_glute', sets: 3, reps: '12' }),
            refEx('lib_zone2_walk', { id: 'ex_b_walk', name: '10-Min Comfortable Brisk Walk', nameAr: '١٠ دقائق مشي مريح نشيط', nameRu: '10 мин комфортной ходьбы', sets: 1, reps: '10m' })
          ]
        }
      ]
    },

    // 3. Women's Tone, Strength & Vitality (existing ID preserved)
    {
      id: 'prog_women_balance',
      icon: 'sparkles',
      level: 'all',
      equipment: 'minimal',
      goal: 'tone',
      weeklyTarget: 4,
      titleEn: "Women's Tone, Strength & Vitality",
      titleAr: 'برنامج التوازن والرشاقة للنساء',
      titleRu: 'Женский баланс, тонус и энергия',
      subtitleEn: 'Lower-body tone, posture strength, core & gentle cardio at home',
      subtitleAr: 'شد وتقوية متوازنة للجسم والقوام والبطن وكارديو لطيف بالمنزل أو بأوزان خفيفة',
      subtitleRu: 'Тонус ног и ягодиц, красивая осанка, кор и мягкое кардио дома',
      warmUpEn: '5 min hip circles, cat-cow stretches & light stepping',
      warmUpAr: '٥ دقائق تحريك الحوض وإطالة الظهر ومشي خفيف',
      warmUpRu: '5 мин кругов тазом, растяжки «кошка-корова» и лёгкой ходьбы',
      routines: [
        {
          id: 'rt_wom_lower',
          name: 'Glutes, Legs & Core Sculpt',
          nameAr: 'نحت الأرجل والأرداف والوسط',
          nameRu: 'Ягодицы, ноги и тонкая талия',
          category: 'Strength',
          scheduleSlot: 'Morning',
          daysOfWeek: [1, 4],
          estimatedMinutes: 30,
          description: 'Targeted lower-body and core conditioning with bodyweight or light dumbbells.',
          descriptionAr: 'تمارين متناسقة للجزء السفلي والوسط بوزن الجسم أو دمبل خفيف.',
          descriptionRu: 'Укрепление нижней части тела и кора без тяжестей или с лёгкими гантелями.',
          exercises: [
            refEx('lib_sumo_squat', { id: 'ex_w_sumo', sets: 3, reps: '15' }),
            refEx('lib_glute_bridge', { id: 'ex_w_thrust', sets: 3, reps: '15' }),
            refEx('lib_reverse_lunge', { id: 'ex_w_lunge', sets: 3, reps: '12' }),
            refEx('lib_side_plank', { id: 'ex_w_side_plank', sets: 3, reps: '30s' })
          ]
        },
        {
          id: 'rt_wom_upper_flow',
          name: 'Posture, Arms & Light Cardio Flow',
          nameAr: 'استقامة القوام والذراعان واللياقة',
          nameRu: 'Осанка, руки и лёгкое кардио',
          category: 'Mobility',
          scheduleSlot: 'Evening',
          daysOfWeek: [2, 6],
          estimatedMinutes: 25,
          description: 'Upper-back posture, toned arms, and refreshing aerobic movement.',
          descriptionAr: 'شد الذراعين وتقوية أعلى الظهر مع حركة هوائية منعشة.',
          descriptionRu: 'Красивая осанка, тонус рук и бодрящее кардио.',
          exercises: [
            refEx('lib_wall_pushup', { id: 'ex_w_incline_push', sets: 3, reps: '12' }),
            refEx('lib_ytw_posture', { id: 'ex_w_ytw', sets: 3, reps: '12' }),
            refEx('lib_tricep_dips', { id: 'ex_w_tricep', sets: 3, reps: '12' }),
            refEx('lib_zone2_walk', { id: 'ex_w_walk', name: '15-Min Brisk Walk or Dance Cardio', nameAr: '١٥ دقيقة مشي سريع أو حركة هوائية', nameRu: '15 мин быстрой ходьбы или кардио', sets: 1, reps: '15m' })
          ]
        }
      ]
    },

    // 4. WHO 150-Min Walking & Fat Burn (existing ID preserved)
    {
      id: 'prog_fat_loss_walk',
      icon: 'fire',
      level: 'all',
      equipment: 'none',
      goal: 'fat_loss',
      weeklyTarget: 5,
      titleEn: 'WHO 150-Min Walking & Fat Burn',
      titleAr: 'المشي وحرق الدهون (معيار منظمة الصحة)',
      titleRu: 'Ходьба 150 мин и жиросжигание (ВОЗ)',
      subtitleEn: 'Meets WHO 150-300 min/week aerobic + 2 strength days for safe fat loss',
      subtitleAr: 'يحقّق توصية منظمة الصحة العالمية (١٥٠ دقيقة مشي أسبوعياً + يومَي مقاومة) لحرق آمن ومستدام',
      subtitleRu: 'Соответствует нормам ВОЗ: 150 мин ходьбы + 2 силовые для безопасного снижения веса',
      warmUpEn: '5 min relaxed walk building gradually into brisk pace',
      warmUpAr: '٥ دقائق مشي هادئ يتدرّج إلى المشي السريع المريح',
      warmUpRu: '5 мин спокойной ходьбы с плавным ускорением темпа',
      routines: [
        {
          id: 'rt_who_walk',
          name: 'WHO Zone 2 Brisk Walk (35 min)',
          nameAr: 'مشي سريع لحرق الدهون (٣٥ دقيقة)',
          nameRu: 'Быстрая ходьба Зона 2 (35 мин)',
          category: 'Cardio',
          scheduleSlot: 'Morning',
          daysOfWeek: [0, 2, 4],
          estimatedMinutes: 35,
          description: 'Steady conversational-pace brisk walk for heart health and fat oxidation.',
          descriptionAr: 'مشي سريع بإيقاع منتظم يحسّن صحة القلب ويحرق الدهون بأمان تام.',
          descriptionRu: 'Равномерная быстрая ходьба для здоровья сердца и сжигания жира.',
          exercises: [
            refEx('lib_zone2_walk', { id: 'ex_fl_warm', name: 'Easy Warm-Up Walk', nameAr: 'مشي إحماء هادئ', nameRu: 'Разминочная ходьба', sets: 1, reps: '5m' }),
            refEx('lib_zone2_walk', { id: 'ex_fl_brisk', sets: 1, reps: '25m' }),
            refEx('lib_hip_flexor_stretch', { id: 'ex_fl_cool', name: 'Cool-Down Walk & Leg Stretch', nameAr: 'تهدئة وإطالة الساقين', nameRu: 'Заминка и растяжка ног', sets: 1, reps: '5m' })
          ]
        },
        {
          id: 'rt_who_circuit',
          name: 'Metabolic Strength Preserve Circuit',
          nameAr: 'دائرة مقاومة لحفظ العضل أثناء التخسيس',
          nameRu: 'Круговая силовая для сохранения мышц',
          category: 'Strength',
          scheduleSlot: 'After Asr',
          daysOfWeek: [1, 4],
          estimatedMinutes: 25,
          description: 'WHO-recommended twice-weekly strength training to protect muscle mass.',
          descriptionAr: 'تمرين المقاومة الموصى به مرتين أسبوعياً للحفاظ على الكتلة العضلية أثناء إنقاص الوزن.',
          descriptionRu: 'Силовая 2 раза в неделю по стандарту ВОЗ для защиты мышц.',
          exercises: [
            refEx('lib_bw_squat', { id: 'ex_fl_sq', sets: 3, reps: '15' }),
            refEx('lib_pushup', { id: 'ex_fl_push', sets: 3, reps: '12' }),
            refEx('lib_reverse_lunge', { id: 'ex_fl_step', sets: 3, reps: '12' }),
            refEx('lib_plank', { id: 'ex_fl_plank', sets: 3, reps: '45s' })
          ]
        }
      ]
    },

    // 5. Gym Strength & Muscle Builder (existing ID preserved)
    {
      id: 'prog_gym_strength',
      icon: 'dumbbell',
      level: 'intermediate',
      equipment: 'gym',
      goal: 'muscle',
      weeklyTarget: 5,
      titleEn: 'Gym Strength & Muscle Builder',
      titleAr: 'القوة وبناء العضل في الصالة الرياضية',
      titleRu: 'Сила и рост мышц в зале',
      subtitleEn: 'Structured push, pull, legs, cardio & core split for progressive strength',
      subtitleAr: 'تقسيم متكامل (دفع، سحب، أرجل، كارديو وبطن) لبناء القوة والكتلة العضلية',
      subtitleRu: 'Классический сплит: жим, тяга, ноги, кардио и кор для прогресса силы',
      warmUpEn: '5-8 min light incline walk + 2 light warm-up sets on first exercise',
      warmUpAr: '٥–٨ دقائق مشي خفيف + جولتان إحماء بأوزان خفيفة لأول تمرين',
      warmUpRu: '5–8 мин ходьбы + 2 лёгких разминочных подхода в первом упражнении',
      routines: [
        {
          id: 'routine_upper_push',
          name: 'Upper Body Push & Core',
          nameAr: 'دفع علوي وعضلات البطن',
          nameRu: 'Жим на верх тела и кор',
          category: 'Strength',
          scheduleSlot: 'After Fajr',
          daysOfWeek: [1, 4],
          estimatedMinutes: 45,
          description: 'Compound pressing movements paired with stability core work.',
          descriptionAr: 'تمارين دفع مركبة مع تقوية وثبات عضلات البطن والوسط.',
          descriptionRu: 'Базовые жимовые упражнения в сочетании со стабилизацией кора.',
          exercises: [
            refEx('lib_incline_db_press', { id: 'ex_incline_db', weightKg: 24 }),
            refEx('lib_ohp_seated', { id: 'ex_ohp', weightKg: 18 }),
            refEx('lib_pushup', { id: 'ex_pushups', name: 'Controlled Tempo Push-Ups', nameAr: 'ضغط أرضي بإيقاع متحكّم', nameRu: 'Отжимания в контролируемом темпе', sets: 3, reps: '15' }),
            refEx('lib_lateral_raise', { id: 'ex_lateral_raise', weightKg: 8 }),
            refEx('lib_plank', { id: 'ex_plank', sets: 3, reps: '60s' })
          ]
        },
        {
          id: 'routine_lower_power',
          name: 'Lower Body Foundation',
          nameAr: 'أساسيات الجزء السفلي',
          nameRu: 'База для нижней части тела',
          category: 'Strength',
          scheduleSlot: 'After Asr',
          daysOfWeek: [2, 5],
          estimatedMinutes: 50,
          description: 'Squat, hinge, and single-leg strength for durable athletic conditioning.',
          descriptionAr: 'تمارين السكوات والرفع الميت والساق الواحدة لبناء قوة سفلية متينة.',
          descriptionRu: 'Приседания, тяги и упражнения на одну ногу для силы и выносливости.',
          exercises: [
            refEx('lib_barbell_squat', { id: 'ex_goblet_squat', weightKg: 70 }),
            refEx('lib_rdl', { id: 'ex_rdl', weightKg: 60 }),
            refEx('lib_bulgarian_split', { id: 'ex_split_squat', weightKg: 14 }),
            refEx('lib_calf_raise', { id: 'ex_calf_raise', weightKg: 20 })
          ]
        },
        {
          id: 'routine_pull_back',
          name: 'Back, Pull & Posture',
          nameAr: 'الظهر والسحب واستقامة القوام',
          nameRu: 'Спина, тяга и осанка',
          category: 'Strength',
          scheduleSlot: 'Morning',
          daysOfWeek: [3, 6],
          estimatedMinutes: 40,
          description: 'Posterior chain pull strength and upper-back posture alignment.',
          descriptionAr: 'تقوية عضلات السحب والظهر العلوي وتحسين استقامة القوام.',
          descriptionRu: 'Укрепление мышц спины и улучшение осанки.',
          exercises: [
            refEx('lib_pullup', { id: 'ex_pullups' }),
            refEx('lib_db_row', { id: 'ex_db_row', weightKg: 26 }),
            refEx('lib_face_pull', { id: 'ex_face_pull', weightKg: 15 }),
            refEx('lib_hammer_curl', { id: 'ex_hammer_curl', weightKg: 12 })
          ]
        },
        {
          id: 'routine_mobility_cardio',
          name: 'Zone 2 Brisk Walk & Mobility',
          nameAr: 'مشي سريع ومرونة المفاصل',
          nameRu: 'Быстрая ходьба и мобильность',
          category: 'Mobility',
          scheduleSlot: 'Morning',
          daysOfWeek: [0],
          estimatedMinutes: 35,
          description: 'Low-impact aerobic base paired with hip, thoracic, and shoulder mobility.',
          descriptionAr: 'كارديو منخفض الشدة مع تمارين مرونة للحوض والظهر والكتفين.',
          descriptionRu: 'Щадящее кардио и упражнения на подвижность таза, спины и плеч.',
          exercises: [
            refEx('lib_zone2_walk', { id: 'ex_brisk_walk', sets: 1, reps: '25m' }),
            refEx('lib_hip_90_90', { id: 'ex_hip_90_90' }),
            refEx('lib_open_book', { id: 'ex_thoracic' })
          ]
        },
        {
          id: 'routine_core_express',
          name: '15-Min Core & Conditioning',
          nameAr: '١٥ دقيقة بطن ولياقة سريعة',
          nameRu: '15-минутный кор и тонус',
          category: 'Core',
          scheduleSlot: 'Evening',
          daysOfWeek: [1, 3, 5],
          estimatedMinutes: 15,
          description: 'Short, focused core endurance session requiring zero equipment.',
          descriptionAr: 'جلسة قصيرة ومركزة لتحمّل عضلات البطن بدون أي أدوات.',
          descriptionRu: 'Короткая тренировка на выносливость кора без инвентаря.',
          exercises: [
            refEx('lib_deadbug', { id: 'ex_deadbug' }),
            refEx('lib_side_plank', { id: 'ex_side_plank', reps: '40s' }),
            refEx('lib_hollow_hold', { id: 'ex_hollow' })
          ]
        }
      ]
    },

    // 6. Joint Mobility, Posture & Back Relief (existing ID preserved)
    {
      id: 'prog_mobility_desk',
      icon: 'heart',
      level: 'all',
      equipment: 'none',
      goal: 'mobility',
      weeklyTarget: 4,
      titleEn: 'Joint Mobility, Posture & Back Relief',
      titleAr: 'المرونة وتخفيف آلام الظهر والمفاصل',
      titleRu: 'Мобильность суставов и здоровая спина',
      subtitleEn: 'Gentle daily decompression for desk workers, joints & active recovery',
      subtitleAr: 'إطالات لطيفة ومرونة يومية للعمل المكتبي والمفاصل واستعادة النشاط',
      subtitleRu: 'Мягкая разгрузка спины и суставов для офисной работы и восстановления',
      warmUpEn: '2 min slow nasal breathing and gentle neck/shoulder rolls',
      warmUpAr: 'دقيقتان تنفس عميق هادئ وتدوير لطيف للرقبة والكتفين',
      warmUpRu: '2 мин глубокого дыхания и мягкого вращения плечами',
      routines: [
        {
          id: 'rt_mob_back',
          name: 'Spine, Hips & Neck Decompression',
          nameAr: 'تحرير الظهر والرقبة والحوض',
          nameRu: 'Разгрузка спины, шеи и таза',
          category: 'Mobility',
          scheduleSlot: 'Evening',
          daysOfWeek: [0, 2, 4, 6],
          estimatedMinutes: 18,
          description: 'Zero-impact stretches to relieve stiffness from long sitting.',
          descriptionAr: 'إطالات هادئة تماماً لتخفيف تيبّس الجلوس الطويل وتنشيط الدورة الدموية.',
          descriptionRu: 'Бережная растяжка для снятия напряжения после долгого сидения.',
          exercises: [
            refEx('lib_cat_cow', { id: 'ex_m_catcow' }),
            refEx('lib_child_pose', { id: 'ex_m_child' }),
            refEx('lib_hip_flexor_stretch', { id: 'ex_m_hip' }),
            refEx('lib_open_book', { id: 'ex_m_thor' })
          ]
        }
      ]
    },

    // 7. NEW — Home Dumbbell Full-Body Hypertrophy
    {
      id: 'prog_home_dumbbells',
      icon: 'dumbbell',
      level: 'intermediate',
      equipment: 'dumbbells',
      goal: 'muscle',
      weeklyTarget: 4,
      titleEn: 'Home Dumbbell Muscle Builder',
      titleAr: 'بناء العضل بالدمبل في المنزل',
      titleRu: 'Рост мышц с гантелями дома',
      subtitleEn: 'Complete upper, lower & full-body hypertrophy using only adjustable dumbbells',
      subtitleAr: 'برنامج متكامل لبناء العضل والقوة في المنزل باستخدام زوج دمبل فقط',
      subtitleRu: 'Полноценная гипертрофия дома с одной парой разборных гантелей',
      warmUpEn: '5 min brisk stepping, shoulder rotations & 1 light warm-up set',
      warmUpAr: '٥ دقائق إحماء نشط وتدوير الكتفين وجولة تسخين خفيفة',
      warmUpRu: '5 мин разминки, круги плечами и 1 лёгкий подход',
      routines: [
        {
          id: 'rt_hdb_upper',
          name: 'Dumbbell Upper Body Strength',
          nameAr: 'الجزء العلوي بالدمبل',
          nameRu: 'Верх тела с гантелями',
          category: 'Strength',
          scheduleSlot: 'Morning',
          daysOfWeek: [1, 4],
          estimatedMinutes: 40,
          description: 'Chest, back, shoulders and arms using only dumbbells.',
          descriptionAr: 'تقوية الصدر والظهر والأكتاف والذراعين بالدمبل فقط.',
          descriptionRu: 'Грудь, спина, плечи и руки только с гантелями.',
          exercises: [
            refEx('lib_incline_db_press', { id: 'ex_hdb_press', weightKg: 16 }),
            refEx('lib_db_row', { id: 'ex_hdb_row', weightKg: 18 }),
            refEx('lib_ohp_seated', { id: 'ex_hdb_ohp', weightKg: 12 }),
            refEx('lib_db_bicep_curl', { id: 'ex_hdb_curl', weightKg: 10 }),
            refEx('lib_overhead_tricep', { id: 'ex_hdb_tri', weightKg: 12 })
          ]
        },
        {
          id: 'rt_hdb_lower',
          name: 'Dumbbell Legs, Glutes & Core',
          nameAr: 'الأرجل والأرداف والبطن بالدمبل',
          nameRu: 'Ноги, ягодицы и кор с гантелями',
          category: 'Strength',
          scheduleSlot: 'After Asr',
          daysOfWeek: [2, 5],
          estimatedMinutes: 35,
          description: 'Goblet squats, Romanian deadlifts, split squats & grip conditioning.',
          descriptionAr: 'سكوات كوب ورفعة رومانية وبلغاري وتقوية الساعدين والبطن.',
          descriptionRu: 'Гоблет-присед, румынская тяга, выпады и кор.',
          exercises: [
            refEx('lib_goblet_squat', { id: 'ex_hdb_goblet', weightKg: 18 }),
            refEx('lib_rdl', { id: 'ex_hdb_rdl', weightKg: 16 }),
            refEx('lib_bulgarian_split', { id: 'ex_hdb_split', weightKg: 10 }),
            refEx('lib_farmers_carry', { id: 'ex_hdb_carry', weightKg: 16 }),
            refEx('lib_plank', { id: 'ex_hdb_plank', reps: '45s' })
          ]
        }
      ]
    },

    // 8. NEW — Ramadan & Fasting Smart Maintenance
    {
      id: 'prog_ramadan_smart',
      icon: 'moon',
      level: 'all',
      equipment: 'none',
      goal: 'fasting',
      weeklyTarget: 4,
      titleEn: 'Ramadan & Fasting Smart Fitness',
      titleAr: 'برنامج رمضان والصيام الذكي',
      titleRu: 'Умный фитнес в Рамадан и пост',
      subtitleEn: 'Hydration-smart timing: gentle pre-Iftar walk + post-Taraweeh muscle preserve',
      subtitleAr: 'توقيت ذكي يراعي الصيام: مشي ومرونة قبل الإفطار + مقاومة خفيفة بعد التراويح لحفظ العضل',
      subtitleRu: 'Бережный режим в пост: прогулка до ифтара + силовая после таравиха',
      warmUpEn: '3 min calm breathing & gentle joint circles (never train to exhaustion while fasting)',
      warmUpAr: '٣ دقائق تنفس هادئ وتحريك المفاصل بلطف دون إجهاد أثناء الصيام',
      warmUpRu: '3 мин спокойного дыхания и мягкой суставной разминки',
      routines: [
        {
          id: 'rt_ram_pre_iftar',
          name: 'Pre-Iftar Gentle Walk & Mobility',
          nameAr: 'مشي ومرونة هادئة قبل الإفطار',
          nameRu: 'Лёгкая прогулка и мобильность до ифтара',
          category: 'Mobility',
          scheduleSlot: 'After Asr',
          daysOfWeek: [0, 2, 4],
          estimatedMinutes: 25,
          description: 'Low-intensity walking & spine relief 45 min before Maghrib.',
          descriptionAr: 'مشي لطيف وتحرير للظهر قبل المغرب بـ ٤٥ دقيقة دون استنزاف السوائل.',
          descriptionRu: 'Спокойная ходьба и растяжка за 45 минут до Магриба.',
          exercises: [
            refEx('lib_zone2_walk', { id: 'ex_ram_walk', sets: 1, reps: '18m' }),
            refEx('lib_cat_cow', { id: 'ex_ram_catcow' }),
            refEx('lib_child_pose', { id: 'ex_ram_child' })
          ]
        },
        {
          id: 'rt_ram_post_taraweeh',
          name: 'Post-Iftar Strength Preservation',
          nameAr: 'مقاومة حفظ العضل بعد الإفطار والتراويح',
          nameRu: 'Силовая для сохранения мышц после ифтара',
          category: 'Strength',
          scheduleSlot: 'Evening',
          daysOfWeek: [1, 3, 5],
          estimatedMinutes: 25,
          description: 'Short, focused full-body resistance session once well-hydrated.',
          descriptionAr: 'جلسة مقاومة قصيرة وفعّالة بعد شرب الماء الكافي للحفاظ على القوة والعضل.',
          descriptionRu: 'Короткая эффективная силовая после полноценного восполнения воды.',
          exercises: [
            refEx('lib_bw_squat', { id: 'ex_ram_sq', sets: 3, reps: '12' }),
            refEx('lib_pushup', { id: 'ex_ram_push', sets: 3, reps: '10' }),
            refEx('lib_glute_bridge', { id: 'ex_ram_glute', sets: 3, reps: '12' }),
            refEx('lib_deadbug', { id: 'ex_ram_core', sets: 3, reps: '10' })
          ]
        }
      ]
    },

    // 9. NEW — Classic Push / Pull / Legs (PPL Gym)
    {
      id: 'prog_push_pull_legs',
      icon: 'bolt',
      level: 'advanced',
      equipment: 'gym',
      goal: 'muscle',
      weeklyTarget: 6,
      titleEn: 'Push / Pull / Legs Hypertrophy Split',
      titleAr: 'تقسيم دفع / سحب / أرجل للتضخيم (للصالة)',
      titleRu: 'Сплит Жим / Тяга / Ноги (гипертрофия)',
      subtitleEn: 'High-volume 6-day gym split targeting every major muscle group twice weekly',
      subtitleAr: 'برنامج متقدم بالصالة الرياضية يستهدف كل عضلة مرتين أسبوعياً بأعلى كفاءة',
      subtitleRu: 'Продвинутый 6-дневный сплит в зале: каждая группа мышц 2 раза в неделю',
      warmUpEn: '5 min cardio + progressive warm-up ramps on compound lifts',
      warmUpAr: '٥ دقائق إحماء هوائي + مجموعتا تسخين متدرج لأول تمرين مركب',
      warmUpRu: '5 мин кардио + разминочные подходы в базовом упражнении',
      routines: [
        {
          id: 'rt_ppl_push',
          name: 'Push Day (Chest, Shoulders & Triceps)',
          nameAr: 'يوم الدفع (الصدر والأكتاف والترايسبس)',
          nameRu: 'День жима (грудь, плечи, трицепс)',
          category: 'Strength',
          scheduleSlot: 'Morning',
          daysOfWeek: [1, 4],
          estimatedMinutes: 50,
          description: 'Complete pressing strength & hypertrophy for front upper body.',
          descriptionAr: 'تضخيم وقوة الصدر والأكتاف الأمامية والجانبية والترايسبس.',
          descriptionRu: 'Базовые и изолирующие жимы для груди, плеч и трицепса.',
          exercises: [
            refEx('lib_flat_bench_press', { id: 'ex_ppl_bench', weightKg: 60 }),
            refEx('lib_incline_db_press', { id: 'ex_ppl_incline', weightKg: 22 }),
            refEx('lib_ohp_seated', { id: 'ex_ppl_ohp', weightKg: 16 }),
            refEx('lib_lateral_raise', { id: 'ex_ppl_lat', weightKg: 8 }),
            refEx('lib_cable_pushdown', { id: 'ex_ppl_tri', weightKg: 20 })
          ]
        },
        {
          id: 'rt_ppl_pull',
          name: 'Pull Day (Back, Rear Delts & Biceps)',
          nameAr: 'يوم السحب (الظهر والكتف الخلفي والبايسبس)',
          nameRu: 'День тяги (спина, задние дельты, бицепс)',
          category: 'Strength',
          scheduleSlot: 'Morning',
          daysOfWeek: [2, 5],
          estimatedMinutes: 50,
          description: 'Vertical and horizontal pulling for width, thickness & arm strength.',
          descriptionAr: 'سحب عمودي وأفقي لبناء عرض وسماكة الظهر وقوة الذراعين.',
          descriptionRu: 'Вертикальные и горизонтальные тяги для ширины и толщины спины.',
          exercises: [
            refEx('lib_lat_pulldown', { id: 'ex_ppl_latpull', weightKg: 45 }),
            refEx('lib_seated_cable_row', { id: 'ex_ppl_row', weightKg: 40 }),
            refEx('lib_face_pull', { id: 'ex_ppl_face', weightKg: 15 }),
            refEx('lib_db_bicep_curl', { id: 'ex_ppl_bicep', weightKg: 12 }),
            refEx('lib_hammer_curl', { id: 'ex_ppl_hammer', weightKg: 12 })
          ]
        },
        {
          id: 'rt_ppl_legs',
          name: 'Legs & Core Power Day',
          nameAr: 'يوم الأرجل والأرداف والبطن',
          nameRu: 'День ног, ягодиц и пресса',
          category: 'Strength',
          scheduleSlot: 'After Asr',
          daysOfWeek: [3, 6],
          estimatedMinutes: 50,
          description: 'Quads, hamstrings, glutes, calves & core stability.',
          descriptionAr: 'تطوير شامل للأفخاذ الأمامية والخلفية والأرداف والسمانة والبطن.',
          descriptionRu: 'Полная проработка квадрицепсов, задней поверхности бедра, ягодиц и икр.',
          exercises: [
            refEx('lib_barbell_squat', { id: 'ex_ppl_squat', weightKg: 70 }),
            refEx('lib_rdl', { id: 'ex_ppl_rdl', weightKg: 60 }),
            refEx('lib_bulgarian_split', { id: 'ex_ppl_split', weightKg: 14 }),
            refEx('lib_calf_raise', { id: 'ex_ppl_calf', weightKg: 25 }),
            refEx('lib_leg_raise', { id: 'ex_ppl_abs' })
          ]
        }
      ]
    },

    // 10. NEW — 4-Day Upper / Lower Athletic Split
    {
      id: 'prog_upper_lower',
      icon: 'layer',
      level: 'intermediate',
      equipment: 'gym',
      goal: 'strength',
      weeklyTarget: 4,
      titleEn: '4-Day Upper / Lower Athletic Split',
      titleAr: 'تقسيم علوي / سفلي الرياضي (٤ أيام)',
      titleRu: 'Сплит Верх / Низ (4 дня)',
      subtitleEn: 'Gold-standard 4-day balance between strength progress and full recovery',
      subtitleAr: 'أفضل توازن عالمي من ٤ أيام أسبوعياً بين التطور العضلي والاستشفاء الكامل',
      subtitleRu: 'Оптимальный 4-дневный баланс прогресса силы и восстановления',
      warmUpEn: '5 min dynamic mobility + 2 light activation sets',
      warmUpAr: '٥ دقائق مرونة ديناميكية + مجموعتا تفعيل خفيفتان',
      warmUpRu: '5 мин динамической разминки + 2 лёгких подхода',
      routines: [
        {
          id: 'rt_ul_upper',
          name: 'Upper Body Strength & Balance',
          nameAr: 'الجزء العلوي (قوة وتوازن)',
          nameRu: 'Сила верха тела',
          category: 'Strength',
          scheduleSlot: 'Morning',
          daysOfWeek: [1, 4],
          estimatedMinutes: 45,
          description: 'Balanced chest/back antagonist supersets plus shoulder and arm finishers.',
          descriptionAr: 'توازن دقيق بين عضلات الدفع والسحب مع الأكتاف والذراعين.',
          descriptionRu: 'Сбалансированная проработка груди, спины, плеч и рук.',
          exercises: [
            refEx('lib_flat_bench_press', { id: 'ex_ul_bench', weightKg: 55 }),
            refEx('lib_seated_cable_row', { id: 'ex_ul_row', weightKg: 40 }),
            refEx('lib_ohp_seated', { id: 'ex_ul_ohp', weightKg: 16 }),
            refEx('lib_lat_pulldown', { id: 'ex_ul_lat', weightKg: 42 }),
            refEx('lib_db_fly', { id: 'ex_ul_fly', weightKg: 10 })
          ]
        },
        {
          id: 'rt_ul_lower',
          name: 'Lower Body Power & Core',
          nameAr: 'الجزء السفلي والبطن',
          nameRu: 'Сила низа тела и кор',
          category: 'Strength',
          scheduleSlot: 'After Asr',
          daysOfWeek: [2, 5],
          estimatedMinutes: 45,
          description: 'Squat, posterior chain hinge, calves & deep core stability.',
          descriptionAr: 'سكوات ورفعة رومانية وسمانة وثبات بطن عميق.',
          descriptionRu: 'Приседания, румынская тяга, икры и стабильность кора.',
          exercises: [
            refEx('lib_barbell_squat', { id: 'ex_ul_squat', weightKg: 65 }),
            refEx('lib_rdl', { id: 'ex_ul_rdl', weightKg: 55 }),
            refEx('lib_reverse_lunge', { id: 'ex_ul_lunge', weightKg: 12 }),
            refEx('lib_calf_raise', { id: 'ex_ul_calf', weightKg: 20 }),
            refEx('lib_plank', { id: 'ex_ul_plank', reps: '50s' })
          ]
        }
      ]
    },

    // 11. NEW — 20-Min Express Cardio & Core Burn
    {
      id: 'prog_hiit_conditioning',
      icon: 'flame',
      level: 'intermediate',
      equipment: 'none',
      goal: 'fat_loss',
      weeklyTarget: 4,
      titleEn: '20-Min Express Cardio & Core Burn',
      titleAr: '٢٠ دقيقة لياقة وحرق سريع بدون أدوات',
      titleRu: '20-минутное экспресс-кардио и кор',
      subtitleEn: 'Time-efficient stamina & calorie burn for busy schedules — zero equipment',
      subtitleAr: 'جلسات قصيرة وفعّالة لرفع اللياقة وحرق السعرات لأصحاب الجداول المزدحمة بدون أدوات',
      subtitleRu: 'Эффективные 20-минутные сессии для выносливости и сжигания калорий без инвентаря',
      warmUpEn: '3 min marching, arm swings & gentle torso twists',
      warmUpAr: '٣ دقائق مشي نشط بالمكان وتحريك الذراعين والجذع',
      warmUpRu: '3 мин активного шага, махов руками и поворотов корпуса',
      routines: [
        {
          id: 'rt_hiit_cardio',
          name: 'Express Stamina Intervals',
          nameAr: 'فواصل اللياقة والتحمّل السريعة',
          nameRu: 'Интервалы выносливости',
          category: 'Cardio',
          scheduleSlot: 'Morning',
          daysOfWeek: [1, 4],
          estimatedMinutes: 20,
          description: 'Alternating high-energy cardio bursts and active recovery.',
          descriptionAr: 'فواصل كارديو نشيطة ومتوازنة ترفع معدل الحرق في ٢٠ دقيقة.',
          descriptionRu: 'Бодрые кардио-интервалы с контролируемым отдыхом.',
          exercises: [
            refEx('lib_high_knee_march', { id: 'ex_hiit_march', sets: 3, reps: '50s' }),
            refEx('lib_step_jacks', { id: 'ex_hiit_jacks', sets: 3, reps: '45s' }),
            refEx('lib_bw_squat', { id: 'ex_hiit_sq', sets: 3, reps: '15' }),
            refEx('lib_mountain_climber', { id: 'ex_hiit_climb', sets: 3, reps: '40s' })
          ]
        },
        {
          id: 'rt_hiit_core',
          name: 'Core Endurance & Waist Sculpt',
          nameAr: 'تحمّل البطن ونحت الخصر',
          nameRu: 'Выносливость пресса и талия',
          category: 'Core',
          scheduleSlot: 'Evening',
          daysOfWeek: [2, 5],
          estimatedMinutes: 18,
          description: '360-degree core stability targeting front abs, obliques & lower back.',
          descriptionAr: 'تقوية شاملة للبطن والجانبيات وأسفل الظهر بوزن الجسم.',
          descriptionRu: 'Круговая проработка пресса, косых мышц и поясницы.',
          exercises: [
            refEx('lib_plank', { id: 'ex_hc_plank', sets: 3, reps: '45s' }),
            refEx('lib_russian_twist', { id: 'ex_hc_twist', sets: 3, reps: '16' }),
            refEx('lib_side_plank', { id: 'ex_hc_side', sets: 3, reps: '30s' }),
            refEx('lib_leg_raise', { id: 'ex_hc_leg', sets: 3, reps: '12' })
          ]
        }
      ]
    },

    // 12. NEW — 50+ Balance, Bone & Joint Strength
    {
      id: 'prog_senior_joint_care',
      icon: 'shield',
      level: 'beginner',
      equipment: 'minimal',
      goal: 'mobility',
      weeklyTarget: 3,
      titleEn: '50+ Balance, Bone & Joint Care',
      titleAr: 'القوة والتوازن وحماية المفاصل (+٥٠)',
      titleRu: 'Баланс, кости и суставы (50+)',
      subtitleEn: 'WHO-recommended functional strength, fall-prevention balance & joint care',
      subtitleAr: 'برنامج آمن وموصى به صحياً لتقوية العظام والتوازن وحماية الركبتين والظهر',
      subtitleRu: 'Функциональная сила, баланс и бережная забота о суставах по нормам ВОЗ',
      warmUpEn: '4 min gentle walking, ankle circles & calm deep breathing',
      warmUpAr: '٤ دقائق مشي هادئ وتحريك الكاحلين وتنفس عميق مريح',
      warmUpRu: '4 мин мягкой ходьбы, вращения голеностопом и глубокого дыхания',
      routines: [
        {
          id: 'rt_sen_strength',
          name: 'Functional Strength & Posture',
          nameAr: 'القوة الوظيفية واستقامة القوام',
          nameRu: 'Функциональная сила и осанка',
          category: 'Strength',
          scheduleSlot: 'Morning',
          daysOfWeek: [0, 3],
          estimatedMinutes: 22,
          description: 'Chair-supported leg strength, gentle wall pressing & upper-back posture.',
          descriptionAr: 'تقوية الأرجل بمساعدة الكرسي وضغط لطيف على الحائط وتحسين القوام.',
          descriptionRu: 'Укрепление ног со стулом, мягкие отжимания от стены и осанка.',
          exercises: [
            refEx('lib_chair_squat', { id: 'ex_sen_sq', sets: 3, reps: '10' }),
            refEx('lib_wall_pushup', { id: 'ex_sen_push', sets: 3, reps: '10' }),
            refEx('lib_ytw_posture', { id: 'ex_sen_ytw', sets: 2, reps: '10' }),
            refEx('lib_calf_raise', { id: 'ex_sen_calf', sets: 2, reps: '12' })
          ]
        },
        {
          id: 'rt_sen_balance',
          name: 'Balance, Mobility & Easy Walk',
          nameAr: 'التوازن والمرونة والمشي الهادئ',
          nameRu: 'Баланс, мобильность и лёгкая прогулка',
          category: 'Mobility',
          scheduleSlot: 'Evening',
          daysOfWeek: [2, 5],
          estimatedMinutes: 20,
          description: 'Single-leg stability, spine comfort & refreshing gentle walking.',
          descriptionAr: 'تمارين اتزان لطيفة وإطالات مريحة للظهر ومشي منشّط للدورة الدموية.',
          descriptionRu: 'Устойчивость, комфорт позвоночника и бодрящая лёгкая прогулка.',
          exercises: [
            refEx('lib_single_leg_balance', { id: 'ex_sen_bal' }),
            refEx('lib_cat_cow', { id: 'ex_sen_cat' }),
            refEx('lib_bird_dog', { id: 'ex_sen_bird', sets: 2, reps: '8' }),
            refEx('lib_zone2_walk', { id: 'ex_sen_walk', sets: 1, reps: '12m' })
          ]
        }
      ]
    }
  ];

  var FOOD_CATEGORIES = [
    { key: 'all', en: 'All', ar: 'الكل', ru: 'Все' },
    { key: 'breakfast', en: 'Breakfast & Dairy', ar: 'فطور وألبان', ru: 'Завтрак и молочные' },
    { key: 'proteins', en: 'Proteins & Legumes', ar: 'بروتين وبقول', ru: 'Белки и бобовые' },
    { key: 'carbs', en: 'Grains & Breads', ar: 'حبوب وخبز', ru: 'Крупы и хлеб' },
    { key: 'arabic_meals', en: 'Everyday Meals', ar: 'أكلات يومية', ru: 'Готовые блюда' },
    { key: 'produce', en: 'Fruits & Veggies', ar: 'فواكه وخضار', ru: 'Фрукты и овощи' },
    { key: 'snacks_nuts', en: 'Dates, Nuts & Fats', ar: 'تمر ومكسرات', ru: 'Финики и орехи' },
    { key: 'drinks', en: 'Drinks', ar: 'مشروبات', ru: 'Напитки' }
  ];

  // 64 everyday trilingual foods & drinks with accurate per-100g/ml & standard serving nutrition
  var FOOD_LIBRARY = [
    // --- Breakfast & Dairy (11) ---
    makeFood('food_oats_dates', 'breakfast', 'Oatmeal with Dates & Almonds', 'شوفان بالتمر واللوز', 'Овсянка с финиками и миндалём', 'g', 280, '1 bowl (80g dry oats)', 'طبق (٨٠ جم شوفان)', '1 порция (80 г)', 157, 5.7, 24.3, 4.3, 3.2),
    makeFood('food_oats_dry', 'breakfast', 'Rolled Oats (Dry)', 'شوفان خام', 'Овсяные хлопья (сухие)', 'g', 50, '1/2 cup (50g)', 'نصف كوب (٥٠ جم)', '1/2 чашки (50 г)', 379, 13.2, 67.7, 6.5, 10.1),
    makeFood('food_boiled_egg', 'breakfast', 'Boiled Egg', 'بيض مسلوق', 'Варёное яйцо', 'g', 50, '1 large egg (50g)', 'بيضة كبيرة (٥٠ جم)', '1 крупное яйцо (50 г)', 155, 12.6, 1.1, 10.6, 0),
    makeFood('food_eggs_avocado', 'breakfast', '3 Scrambled Eggs & Avocado Toast', '٣ بيضات مع توست أفوكادو', '3 яйца с тостом и авокадо', 'g', 240, '3 eggs + 1 slice toast', '٣ بيضات + شريحة توست', '3 яйца + 1 тост', 196, 10.4, 11.7, 11.7, 2.9),
    makeFood('food_quraish_cheese', 'breakfast', 'Quraish / Cottage Cheese (Low-Fat)', 'جبن قريش قليل الدسم', 'Творог / сыр курейш обезжиренный', 'g', 100, '100g portion', 'قطعة (١٠٠ جم)', 'Порция 100 г', 98, 11.5, 3.4, 4.0, 0),
    makeFood('food_feta_cheese', 'breakfast', 'White Feta Cheese', 'جبن أبيض فيتا', 'Сыр фета белый', 'g', 40, '2 tbsp / 40g', 'ملعقتان (٤٠ جم)', '2 ст. л. (40 г)', 264, 14.2, 4.1, 21.3, 0),
    makeFood('food_labneh', 'breakfast', 'Strained Labneh', 'لبنة طازجة', 'Лабне (густой йогурт)', 'g', 50, '2 tbsp (50g)', 'ملعقتان (٥٠ جم)', '2 ст. л. (50 г)', 155, 7.0, 4.5, 12.0, 0),
    makeFood('food_greek_yogurt', 'breakfast', 'Greek Yogurt (Plain)', 'زبادي يوناني سادة', 'Греческий йогурт натуральный', 'g', 170, '1 cup (170g)', 'علبة (١٧٠ جم)', '1 баночка (170 г)', 73, 10.0, 3.8, 1.9, 0),
    makeFood('food_plain_yogurt', 'breakfast', 'Natural Yogurt', 'زبادي بلدي عادي', 'Натуральный йогурт', 'g', 120, '1 small cup (120g)', 'كوب صغير (١٢٠ جم)', '1 стаканчик (120 г)', 61, 3.5, 4.7, 3.3, 0),
    makeFood('food_milk_lowfat', 'breakfast', 'Low-Fat Milk', 'حليب قليل الدسم', 'Молоко 1.5%', 'ml', 250, '1 cup (250ml)', 'كوب (٢٥٠ مل)', '1 стакан (250 мл)', 46, 3.3, 4.8, 1.5, 0),
    makeFood('food_whey_banana', 'breakfast', 'Whey Protein Shake & Banana', 'مخفوق واي بروتين مع موزة', 'Протеиновый коктейль с бананом', 'g', 150, '1 scoop + 1 banana', 'سكوب + موزة', '1 порция + банан', 157, 18.0, 19.3, 1.3, 2.0),

    // --- Proteins & Legumes (13) ---
    makeFood('food_chicken_breast', 'proteins', 'Grilled Chicken Breast', 'صدر دجاج مشوي', 'Куриная грудка гриль', 'g', 150, '150g cooked', '١٥٠ جم مطهو', '150 г готовой', 165, 31.0, 0, 3.6, 0),
    makeFood('food_chicken_thigh', 'proteins', 'Roasted Chicken Thigh (Skinless)', 'ورك دجاج مشوي بدون جلد', 'Куриное бедро без кожи', 'g', 150, '150g cooked', '١٥٠ جم مطهو', '150 г готового', 195, 25.0, 0, 10.2, 0),
    makeFood('food_lean_beef', 'proteins', 'Lean Grilled Beef Steak', 'لحم بقري مشوي قليل الدهن', 'Постная говядина на гриле', 'g', 150, '150g cooked', '١٥٠ جم مطهو', '150 г готовой', 210, 29.0, 0, 9.8, 0),
    makeFood('food_kofta_grilled', 'proteins', 'Grilled Beef Kofta', 'كفتة لحم مشوية', 'Кюфта из говядины на гриле', 'g', 120, '3 skewers (120g)', '٣ أصابع (١٢٠ جم)', '3 шпажки (120 г)', 245, 21.5, 3.2, 16.0, 0.4),
    makeFood('food_salmon_grilled', 'proteins', 'Baked Salmon Fillet', 'فيليه سلمون مشوي', 'Запечённый лосось', 'g', 150, '150g fillet', 'شريحة ١٥٠ جم', 'Филе 150 г', 208, 20.4, 0, 13.4, 0),
    makeFood('food_tilapia_grilled', 'proteins', 'Grilled Tilapia (Bolti) Fish', 'سمك بلطي مشوي', 'Тилапия на гриле', 'g', 180, '1 medium fish (180g)', 'سمكة متوسطة (١٨٠ جم)', '1 средняя рыба (180 г)', 128, 26.2, 0, 2.7, 0),
    makeFood('food_tuna_drained', 'proteins', 'Canned Tuna (Drained)', 'تونة مصفّاة', 'Тунец консервированный', 'g', 120, '1 drained can (120g)', 'علبة مصفاة (١٢٠ جم)', '1 банка (120 г)', 132, 28.0, 0, 1.5, 0),
    makeFood('food_shrimp_grilled', 'proteins', 'Grilled Shrimp', 'جمبري مشوي', 'Креветки на гриле', 'g', 120, '120g cooked', '١٢٠ جم مطهو', '120 г готовых', 99, 24.0, 0.2, 0.3, 0),
    makeFood('food_ful_medames', 'proteins', 'Ful Medames (Fava Beans)', 'فول مدمس بالليمون والكمون', 'Фуль медамес (бобы)', 'g', 150, '1 medium bowl (150g)', 'طبق متوسط (١٥٠ جم)', '1 тарелка (150 г)', 110, 7.6, 19.6, 0.5, 5.4),
    makeFood('food_taameya', 'proteins', 'Taameya / Falafel (Baked/Light)', 'طعمية / فلافل', 'Фалафель', 'g', 75, '3 medium pieces (75g)', '٣ أقراص متوسطة (٧٥ جم)', '3 шт (75 г)', 285, 11.5, 28.0, 14.5, 5.0),
    makeFood('food_lentils_cooked', 'proteins', 'Cooked Red/Brown Lentils', 'عدس مطبوخ', 'Варёная чечевица', 'g', 150, '3/4 cup cooked (150g)', 'ثلاثة أرباع كوب (١٥٠ جم)', '3/4 чашки (150 г)', 116, 9.0, 20.1, 0.4, 7.9),
    makeFood('food_hummus', 'proteins', 'Chickpea Hummus Dip', 'حمص بالطحينة', 'Хумус из нута', 'g', 60, '3 tbsp (60g)', '٣ ملاعق كبيرة (٦٠ جم)', '3 ст. л. (60 г)', 166, 7.9, 14.3, 9.6, 6.0),
    makeFood('food_liver_grilled', 'proteins', 'Grilled Beef/Chicken Liver', 'كبدة مشوية', 'Печень на гриле', 'g', 120, '120g cooked', '١٢٠ جم مطهو', '120 г готовой', 165, 25.0, 3.8, 4.9, 0),

    // --- Grains & Breads (9) ---
    makeFood('food_baladi_bread', 'carbs', 'Wholegrain Baladi Bread', 'خبز بلدي أسمر', 'Цельнозерновая лепёшка балади', 'g', 80, '1 medium loaf (80g)', 'رغيف بلدي متوسط (٨٠ جم)', '1 лепёшка (80 г)', 255, 9.2, 51.0, 1.8, 6.2),
    makeFood('food_whole_toast', 'carbs', 'Whole Wheat Toast Slice', 'توست قمح كامل', 'Тост цельнозерновой', 'g', 35, '1 slice (35g)', 'شريحة واحدة (٣٥ جم)', '1 ломтик (35 г)', 247, 13.0, 41.3, 3.4, 7.0),
    makeFood('food_basmati_rice', 'carbs', 'Cooked Basmati / White Rice', 'أرز بسمتي أو أبيض مطبوخ', 'Варёный рис басмати', 'g', 150, '1 cup cooked (150g)', 'كوب مطبوخ (١٥٠ جم)', '1 чашка (150 г)', 130, 2.7, 28.2, 0.3, 0.4),
    makeFood('food_brown_rice', 'carbs', 'Cooked Brown Rice', 'أرز بني مطبوخ', 'Варёный бурый рис', 'g', 150, '1 cup cooked (150g)', 'كوب مطبوخ (١٥٠ جم)', '1 чашка (150 г)', 123, 2.7, 25.6, 1.0, 1.6),
    makeFood('food_quinoa_cooked', 'carbs', 'Cooked Quinoa', 'كينوا مطبوخة', 'Варёная киноа', 'g', 150, '1 cup cooked (150g)', 'كوب مطبوخ (١٥٠ جم)', '1 чашка (150 г)', 120, 4.4, 21.3, 1.9, 2.8),
    makeFood('food_buckwheat', 'carbs', 'Cooked Buckwheat (Grechka)', 'حنطة سوداء مطبوخة', 'Гречневая каша варёная', 'g', 150, '1 cup cooked (150g)', 'كوب مطبوخ (١٥٠ جم)', '1 чашка (150 г)', 92, 3.4, 19.9, 0.6, 2.7),
    makeFood('food_pasta_cooked', 'carbs', 'Cooked Pasta', 'مكرونة مسلوقة', 'Варёные макароны', 'g', 150, '1 cup cooked (150g)', 'كوب مطبوخ (١٥٠ جم)', '1 чашка (150 г)', 131, 5.0, 25.0, 1.1, 1.8),
    makeFood('food_potato_boiled', 'carbs', 'Boiled or Baked Potato', 'بطاطس مسلوقة أو مشوية', 'Варёный / печёный картофель', 'g', 150, '1 medium potato (150g)', 'حبة متوسطة (١٥٠ جم)', '1 средний клубень (150 г)', 87, 1.9, 20.1, 0.1, 1.8),
    makeFood('food_sweet_potato', 'carbs', 'Baked Sweet Potato', 'بطاطا حلوة مشوية', 'Запечённый батат', 'g', 150, '1 medium (150g)', 'حبة متوسطة (١٥٠ جم)', '1 средний батат (150 г)', 90, 2.0, 20.7, 0.2, 3.3),

    // --- Everyday Arabic & Balanced Meals (8) ---
    makeFood('food_chicken_quinoa', 'arabic_meals', 'Grilled Chicken & Quinoa Bowl', 'صدر دجاج مشوي مع كينوا', 'Курица гриль с киноа', 'g', 330, '180g chicken + 150g quinoa', '١٨٠ جم دجاج + ١٥٠ جم كينوا', '180 г курицы + 150 г киноа', 170, 15.8, 14.5, 4.5, 2.1),
    makeFood('food_salmon_veg', 'arabic_meals', 'Baked Salmon, Rice & Greens', 'سلمون مشوي مع أرز وخضار', 'Лосось с рисом и зеленью', 'g', 340, '170g salmon + 1 cup rice', '١٧٠ جم سلمون + كوب أرز', '170 г лосося + 1 чашка риса', 182, 12.4, 15.3, 7.6, 1.5),
    makeFood('food_lentil_soup', 'arabic_meals', 'Spiced Red Lentil Soup', 'شوربة عدس أحمر', 'Суп из красной чечевицы', 'g', 280, '1 large bowl (280g)', 'طبق كبير (٢٨٠ جم)', '1 тарелка (280 г)', 96, 5.4, 15.0, 1.8, 3.6),
    makeFood('food_chicken_kabsa', 'arabic_meals', 'Chicken Kabsa (Balanced Portion)', 'كبسة دجاج (حصة متوازنة)', 'Кабса с курицей', 'g', 320, '1 medium plate (320g)', 'طبق متوسط (٣٢٠ جم)', '1 средняя порция (320 г)', 168, 10.6, 19.5, 5.2, 1.2),
    makeFood('food_koshari', 'arabic_meals', 'Egyptian Koshari (Medium Bowl)', 'كشري مصري (طبق متوسط)', 'Египетский кошари', 'g', 300, '1 medium bowl (300g)', 'طبق متوسط (٣٠٠ جم)', '1 средняя тарелка (300 г)', 155, 5.3, 27.5, 2.6, 3.5),
    makeFood('food_molokhia', 'arabic_meals', 'Molokhia Stew (Home Style)', 'ملوخية مطبوخة', 'Молохия (традиционный суп)', 'g', 200, '1 bowl (200g)', 'طبق (٢٠٠ جم)', '1 тарелка (200 г)', 62, 3.4, 5.2, 3.1, 2.4),
    makeFood('food_beef_shawarma_bowl', 'arabic_meals', 'Lean Beef Rice & Tahini Bowl', 'طبق لحم وأرز وسلطة طحينة', 'Говядина с рисом и тахини', 'g', 340, '160g beef + rice & salad', '١٦٠ جم لحم + أرز وسلطة', '160 г говядины + рис и салат', 188, 13.5, 17.1, 7.1, 1.8),
    makeFood('food_tuna_salad', 'arabic_meals', 'Olive Oil Tuna & Chickpea Salad', 'سلطة تونة بالحمص وزيت الزيتون', 'Салат с тунцом и нутом', 'g', 260, '1 bowl (260g)', 'طبق سلطة (٢٦٠ جم)', '1 порция (260 г)', 146, 14.6, 10.0, 5.0, 2.3),

    // --- Fruits & Veggies (10) ---
    makeFood('food_banana', 'produce', 'Banana', 'موز', 'Банан', 'g', 120, '1 medium banana (120g)', 'موزة متوسطة (١٢٠ جم)', '1 средний банан (120 г)', 89, 1.1, 22.8, 0.3, 2.6),
    makeFood('food_apple', 'produce', 'Apple', 'تفاح', 'Яблоко', 'g', 180, '1 medium apple (180g)', 'تفاحة متوسطة (١٨٠ جم)', '1 среднее яблоко (180 г)', 52, 0.3, 13.8, 0.2, 2.4),
    makeFood('food_orange', 'produce', 'Orange', 'برتقال', 'Апельсин', 'g', 150, '1 medium orange (150g)', 'برتقالة متوسطة (١٥٠ جم)', '1 средний апельсин (150 г)', 47, 0.9, 11.8, 0.1, 2.4),
    makeFood('food_watermelon', 'produce', 'Watermelon', 'بطيخ طازج', 'Арбуз', 'g', 200, '1 generous wedge (200g)', 'شريحة كبيرة (٢٠٠ جم)', '1 крупный ломтик (200 г)', 30, 0.6, 7.6, 0.2, 0.4),
    makeFood('food_berries', 'produce', 'Mixed Berries / Strawberries', 'فراولة أو توت مشكل', 'Ягоды / клубника', 'g', 100, '1 cup (100g)', 'كوب (١٠٠ جم)', '1 чашка (100 г)', 42, 0.8, 9.5, 0.3, 2.6),
    makeFood('food_avocado', 'produce', 'Fresh Avocado', 'أفوكادو طازج', 'Свежий авокадо', 'g', 75, '1/2 medium avocado (75g)', 'نصف حبة (٧٥ جم)', '1/2 авокадо (75 г)', 160, 2.0, 8.5, 14.7, 6.7),
    makeFood('food_green_salad', 'produce', 'Mixed Green Salad (No Dressing)', 'سلطة خضراء طازجة', 'Свежий овощной салат', 'g', 180, '1 large bowl (180g)', 'طبق كبير (١٨٠ جم)', '1 большая порция (180 г)', 22, 1.2, 4.1, 0.2, 1.9),
    makeFood('food_cucumber', 'produce', 'Fresh Cucumber', 'خيار طازج', 'Свежий огурец', 'g', 100, '1 medium (100g)', 'حبة متوسطة (١٠٠ جم)', '1 средний огурец (100 г)', 15, 0.7, 3.6, 0.1, 0.5),
    makeFood('food_tomato', 'produce', 'Fresh Tomato', 'طماطم طازجة', 'Свежий помидор', 'g', 120, '1 medium (120g)', 'حبة متوسطة (١٢٠ جم)', '1 средний помидор (120 г)', 18, 0.9, 3.9, 0.2, 1.2),
    makeFood('food_broccoli', 'produce', 'Steamed Broccoli / Mixed Veggies', 'خضار سوتيه أو بروكلي', 'Брокколи / овощи на пару', 'g', 120, '1 cup (120g)', 'كوب (١٢٠ جم)', '1 чашка (120 г)', 35, 2.4, 7.2, 0.4, 3.3),

    // --- Dates, Nuts & Healthy Fats (7) ---
    makeFood('food_dates_medjool', 'snacks_nuts', 'Medjool / Sukkari Dates', 'تمر مجدول أو سكري', 'Финики Меджул / Суккари', 'g', 45, '3 dates (45g)', '٣ تمرات (٤٥ جم)', '3 финика (45 г)', 277, 1.8, 75.0, 0.2, 6.7),
    makeFood('food_dates_walnuts', 'snacks_nuts', '3 Dates & Raw Walnuts', '٣ تمرات مع جوز نيء', '3 финика с грецкими орехами', 'g', 65, '3 dates + 20g walnuts', '٣ تمرات + ٢٠ جم جوز', '3 финика + 20 г орехов', 400, 7.2, 58.0, 20.5, 6.7),
    makeFood('food_almonds', 'snacks_nuts', 'Raw Almonds', 'لوز نيء', 'Сырой миндаль', 'g', 28, '1 handful (28g)', 'حفنة صغيرة (٢٨ جم)', '1 горсть (28 г)', 579, 21.2, 21.6, 49.9, 12.5),
    makeFood('food_walnuts', 'snacks_nuts', 'Raw Walnuts', 'عين جمل (جوز) نيء', 'Грецкие орехи', 'g', 28, '1 handful (28g)', 'حفنة صغيرة (٢٨ جم)', '1 горсть (28 г)', 654, 15.2, 13.7, 65.2, 6.7),
    makeFood('food_peanut_butter', 'snacks_nuts', 'Natural Peanut Butter', 'زبدة فول سوداني طبيعية', 'Натуральная арахисовая паста', 'g', 16, '1 tbsp (16g)', 'ملعقة كبيرة (١٦ جم)', '1 ст. л. (16 г)', 588, 25.1, 20.0, 50.4, 6.0),
    makeFood('food_olive_oil', 'snacks_nuts', 'Extra Virgin Olive Oil', 'زيت زيتون بكر ممتاز', 'Оливковое масло Extra Virgin', 'ml', 14, '1 tbsp (14ml)', 'ملعقة كبيرة (١٤ مل)', '1 ст. л. (14 мл)', 884, 0, 0, 100.0, 0),
    makeFood('food_tahini', 'snacks_nuts', 'Sesame Tahini', 'طحينة سمسم', 'Кунжутная тахини', 'g', 15, '1 tbsp (15g)', 'ملعقة كبيرة (١٥ جم)', '1 ст. л. (15 г)', 595, 17.0, 21.2, 53.8, 9.3),

    // --- Healthy & Everyday Drinks (6) ---
    makeFood('food_arabic_coffee', 'drinks', 'Arabic / Black Coffee (Unsweetened)', 'قهوة عربية أو سوداء بدون سكر', 'Кофе без сахара', 'ml', 150, '1 cup (150ml)', 'فنجان / كوب (١٥٠ مل)', '1 чашка (150 мл)', 2, 0.1, 0, 0, 0),
    makeFood('food_green_tea', 'drinks', 'Green Tea / Mint Tea (Unsweetened)', 'شاي أخضر أو نعناع بدون سكر', 'Зелёный чай без сахара', 'ml', 250, '1 mug (250ml)', 'كوب (٢٥٠ مل)', '1 кружка (250 мл)', 1, 0, 0.2, 0, 0),
    makeFood('food_karkadeh', 'drinks', 'Hibiscus (Karkadeh) — Lightly Sweetened', 'كركديه قليل السكر', 'Каркаде (слабосладкий)', 'ml', 250, '1 glass (250ml)', 'كوب (٢٥٠ مل)', '1 стакан (250 мл)', 24, 0, 6.0, 0, 0),
    makeFood('food_orange_juice', 'drinks', 'Fresh Orange Juice (No Added Sugar)', 'عصير برتقال طازج طبيعي', 'Свежевыжатый апельсиновый сок', 'ml', 200, '1 glass (200ml)', 'كوب (٢٠٠ مل)', '1 стакан (200 мл)', 45, 0.7, 10.4, 0.2, 0.2),
    makeFood('food_laban_ayran', 'drinks', 'Laban / Ayran (Fermented Yogurt Drink)', 'لبن رايب / عيران', 'Айран / кефир', 'ml', 250, '1 glass (250ml)', 'كوب (٢٥٠ مل)', '1 стакан (250 мл)', 42, 2.8, 3.6, 1.8, 0),
    makeFood('food_lemon_mint', 'drinks', 'Fresh Lemon Mint (Low Sugar)', 'ليمون بالنعناع خفيف السكر', 'Лимонад с мятой (мало сахара)', 'ml', 250, '1 glass (250ml)', 'كوب (٢٥٠ مل)', '1 стакан (250 мл)', 28, 0.1, 7.0, 0, 0.1)
  ];

  // 10 Holistic Motivation Badges (Islamic + Athletic + Self-Development)
  var WELLNESS_BADGES = [
    { id: 'first_workout', icon: 'rocket', tier: 'bronze', titleEn: 'Strong Start', titleAr: 'البداية القوية', titleRu: 'Сильный старт', descEn: 'Completed your first logged workout session', descAr: 'أتممت أول جلسة تمرين مسجّلة بنجاح', descRu: 'Завершена первая тренировка' },
    { id: 'streak_3', icon: 'flame', tier: 'silver', titleEn: '3-Day Momentum', titleAr: 'زخم ٣ أيام متتالية', titleRu: '3 дня подряд', descEn: 'Trained 3 consecutive days without breaking rhythm', descAr: 'التزام رياضي لثلاثة أيام متواصلة', descRu: '3 тренировочных дня подряд' },
    { id: 'streak_7', icon: 'crown', tier: 'gold', titleEn: 'Unstoppable Week', titleAr: 'أسبوع الانضباط الذهبي', titleRu: 'Золотая неделя', descEn: 'Maintained a 7-day active streak', descAr: 'حافظت على سلسلة التزام ٧ أيام متتالية', descRu: 'Серия из 7 активных дней' },
    { id: 'who_150_week', icon: 'shield', tier: 'gold', titleEn: 'WHO 150-Min Champion', titleAr: 'بطل معيار منظمة الصحة', titleRu: 'Чемпион нормы ВОЗ (150 мин)', descEn: 'Reached 150+ active minutes in a single week', descAr: 'أنجزت ١٥٠ دقيقة نشاط بدني أو أكثر في أسبوع واحد', descRu: 'Достигнуто 150+ активных минут за неделю' },
    { id: 'hydration_hero', icon: 'droplet', tier: 'silver', titleEn: 'Hydration Guardian', titleAr: 'حارس الترطيب والماء', titleRu: 'Страж гидратации', descEn: 'Hit 100% of your daily water goal', descAr: 'بلغت ١٠٠٪ من هدف شرب الماء اليومي', descRu: 'Выполнена 100% дневная норма воды' },
    { id: 'dawn_warrior', icon: 'sun', tier: 'gold', titleEn: 'Barakah of Dawn', titleAr: 'بركة البكور والفجر', titleRu: 'Благословение рассвета', descEn: 'Logged a morning or post-Fajr workout', descAr: 'أنجزت تمريناً في الصباح الباكر أو بعد الفجر', descRu: 'Выполнена утренняя или послефаджровая тренировка' },
    { id: 'nutrition_balance', icon: 'leaf', tier: 'silver', titleEn: 'Mindful Nourishment', titleAr: 'تغذية واعية ومتوازنة', titleRu: 'Осознанное питание', descEn: 'Logged 3+ meals within a balanced calorie day', descAr: 'سجّلت ٣ وجبات أو أكثر بتوازن صحي في يوم واحد', descRu: 'Записано 3+ сбалансированных приёма пищи за день' },
    { id: 'pr_breaker', icon: 'trophy', tier: 'gold', titleEn: 'Personal Record Breaker', titleAr: 'كاسر الرقم القياسي', titleRu: 'Новый личный рекорд', descEn: 'Surpassed your previous best weight or volume', descAr: 'تجاوزت أعلى رقم سابق لك في التمرين', descRu: 'Превзойдён предыдущий личный рекорд' },
    { id: 'fasting_discipline', icon: 'moon', tier: 'gold', titleEn: 'Fasting Steadfastness', titleAr: 'ثبات الصائم القوي', titleRu: 'Стойкость постящегося', descEn: 'Completed a smart workout on a fasting day', descAr: 'أنجزت تمريناً ذكياً متوازناً في يوم صيام', descRu: 'Тренировка выполнена в день поста' },
    { id: 'sessions_10', icon: 'medal', tier: 'gold', titleEn: 'Steadfast Athlete (10+)', titleAr: 'المداوم القوي (+١٠ جلسات)', titleRu: 'Упорный атлет (10+)', descEn: 'Completed 10 or more total workout sessions', descAr: 'أتممت ١٠ جلسات تمرين أو أكثر بفضل الله', descRu: 'Завершено 10 и более тренировок' }
  ];

  root.ABDO_WELLNESS_CATALOG = {
    version: 2,
    whoGuidelines: WHO_GUIDELINES,
    anatomyMuscles: ANATOMY_MUSCLES,
    exerciseLibrary: EXERCISE_LIBRARY,
    workoutPrograms: WORKOUT_PROGRAMS,
    foodCategories: FOOD_CATEGORIES,
    foodLibrary: FOOD_LIBRARY,
    badges: WELLNESS_BADGES
  };
})(typeof window !== 'undefined' ? window : globalThis);
