// AI Nutrition & Smart Food Parser Engine
// Provides USDA-standard nutrition database, natural language parsing, and speech-ready macro computation.

export const USDA_FOOD_DATABASE = [
  // PROTEINS & MEATS (per 100g raw/standard cooked, or per standard serving)
  {
    keywords: ['chicken breast', 'chicken', 'grilled chicken', 'baked chicken'],
    name: 'Chicken Breast (Cooked, Skinless)',
    servingUnit: 'g',
    servingSize: 100,
    calories: 165,
    protein: 31,
    carbs: 0,
    fat: 3.6,
    fiber: 0,
    category: 'Protein'
  },
  {
    keywords: ['egg', 'eggs', 'boiled egg', 'boiled eggs', 'hard boiled egg', 'fried egg', 'scrambled egg', 'scrambled eggs', 'whole egg'],
    name: 'Whole Large Egg',
    servingUnit: 'piece',
    servingSize: 1, // 1 large egg ~50g
    calories: 74,
    protein: 6.3,
    carbs: 0.4,
    fat: 5.0,
    fiber: 0,
    category: 'Protein'
  },
  {
    keywords: ['egg white', 'egg whites'],
    name: 'Egg Whites',
    servingUnit: 'piece',
    servingSize: 1, // 1 large egg white ~33g
    calories: 17,
    protein: 3.6,
    carbs: 0.2,
    fat: 0.1,
    fiber: 0,
    category: 'Protein'
  },
  {
    keywords: ['whey', 'whey protein', 'protein powder', 'protein scoop', 'scoop of protein', 'isolate', 'protein shake'],
    name: 'Whey Protein Powder',
    servingUnit: 'scoop',
    servingSize: 1, // 1 standard scoop ~30g
    calories: 120,
    protein: 24,
    carbs: 2.5,
    fat: 1.5,
    fiber: 0,
    category: 'Protein'
  },
  {
    keywords: ['salmon', 'grilled salmon', 'baked salmon', 'salmon fillet'],
    name: 'Atlantic Salmon (Cooked)',
    servingUnit: 'g',
    servingSize: 100,
    calories: 206,
    protein: 22,
    carbs: 0,
    fat: 12.3,
    fiber: 0,
    category: 'Protein'
  },
  {
    keywords: ['paneer', 'cottage cheese', 'indian paneer', 'raw paneer'],
    name: 'Paneer (Cottage Cheese)',
    servingUnit: 'g',
    servingSize: 100,
    calories: 265,
    protein: 18.3,
    carbs: 3.4,
    fat: 20.8,
    fiber: 0,
    category: 'Protein'
  },
  {
    keywords: ['tofu', 'firm tofu'],
    name: 'Firm Tofu',
    servingUnit: 'g',
    servingSize: 100,
    calories: 83,
    protein: 10,
    carbs: 2,
    fat: 5.3,
    fiber: 1,
    category: 'Protein'
  },
  {
    keywords: ['greek yogurt', 'greek yoghurt', 'plain greek yogurt'],
    name: 'Greek Yogurt (Non-fat / 0%)',
    servingUnit: 'g',
    servingSize: 100,
    calories: 59,
    protein: 10.2,
    carbs: 3.6,
    fat: 0.4,
    fiber: 0,
    category: 'Dairy'
  },
  {
    keywords: ['tuna', 'canned tuna', 'tuna in water'],
    name: 'Canned Tuna in Water (Drained)',
    servingUnit: 'g',
    servingSize: 100,
    calories: 116,
    protein: 26,
    carbs: 0,
    fat: 1.0,
    fiber: 0,
    category: 'Protein'
  },
  {
    keywords: ['ground beef', 'mince', 'beef'],
    name: 'Lean Ground Beef (90/10)',
    servingUnit: 'g',
    servingSize: 100,
    calories: 215,
    protein: 26,
    carbs: 0,
    fat: 12,
    fiber: 0,
    category: 'Protein'
  },

  // GRAINS, CARBS & BREAD
  {
    keywords: ['white rice', 'rice', 'cooked white rice', 'steamed rice', 'basmati rice'],
    name: 'White Rice (Cooked)',
    servingUnit: 'g',
    servingSize: 100, // 1 cup cooked ~158g
    calories: 130,
    protein: 2.7,
    carbs: 28.2,
    fat: 0.3,
    fiber: 0.4,
    category: 'Carbs'
  },
  {
    keywords: ['brown rice', 'cooked brown rice'],
    name: 'Brown Rice (Cooked)',
    servingUnit: 'g',
    servingSize: 100,
    calories: 112,
    protein: 2.6,
    carbs: 23.5,
    fat: 0.9,
    fiber: 1.8,
    category: 'Carbs'
  },
  {
    keywords: ['oats', 'oatmeal', 'rolled oats', 'porridge'],
    name: 'Rolled Oats (Dry)',
    servingUnit: 'g',
    servingSize: 50, // standard half cup dry ~40-50g
    calories: 190,
    protein: 6.5,
    carbs: 34,
    fat: 3.5,
    fiber: 5,
    category: 'Carbs'
  },
  {
    keywords: ['bread', 'white bread', 'slice of bread', 'toast'],
    name: 'White Bread',
    servingUnit: 'slice',
    servingSize: 1,
    calories: 79,
    protein: 2.7,
    carbs: 15,
    fat: 1.0,
    fiber: 0.8,
    category: 'Carbs'
  },
  {
    keywords: ['whole wheat bread', 'brown bread', 'wholemeal bread', 'wheat toast'],
    name: 'Whole Wheat Bread',
    servingUnit: 'slice',
    servingSize: 1,
    calories: 82,
    protein: 4.0,
    carbs: 13.8,
    fat: 1.1,
    fiber: 2.0,
    category: 'Carbs'
  },
  {
    keywords: ['roti', 'chapati', 'phulka', 'rotis', 'chapatis'],
    name: 'Whole Wheat Roti / Chapati (Without Ghee)',
    servingUnit: 'piece',
    servingSize: 1, // standard 40g medium roti
    calories: 104,
    protein: 3.2,
    carbs: 20.1,
    fat: 0.5,
    fiber: 2.8,
    category: 'Carbs'
  },
  {
    keywords: ['sweet potato', 'baked sweet potato', 'boiled sweet potato'],
    name: 'Sweet Potato (Cooked)',
    servingUnit: 'g',
    servingSize: 100,
    calories: 86,
    protein: 1.6,
    carbs: 20.1,
    fat: 0.1,
    fiber: 3.0,
    category: 'Carbs'
  },
  {
    keywords: ['potato', 'boiled potato', 'baked potato'],
    name: 'Potato (Boiled)',
    servingUnit: 'g',
    servingSize: 100,
    calories: 87,
    protein: 1.9,
    carbs: 20.1,
    fat: 0.1,
    fiber: 1.8,
    category: 'Carbs'
  },
  {
    keywords: ['pasta', 'cooked pasta', 'spaghetti', 'penne'],
    name: 'Pasta (Cooked, Plain)',
    servingUnit: 'g',
    servingSize: 100,
    calories: 158,
    protein: 5.8,
    carbs: 30.9,
    fat: 0.9,
    fiber: 1.8,
    category: 'Carbs'
  },

  // FRUITS & VEGGIES
  {
    keywords: ['banana', 'bananas', 'medium banana', 'ripe banana'],
    name: 'Fresh Banana (Medium ~118g)',
    servingUnit: 'piece',
    servingSize: 1,
    calories: 105,
    protein: 1.3,
    carbs: 27,
    fat: 0.3,
    fiber: 3.1,
    category: 'Fruits'
  },
  {
    keywords: ['apple', 'apples', 'red apple', 'green apple'],
    name: 'Fresh Apple (Medium ~180g)',
    servingUnit: 'piece',
    servingSize: 1,
    calories: 95,
    protein: 0.5,
    carbs: 25,
    fat: 0.3,
    fiber: 4.4,
    category: 'Fruits'
  },
  {
    keywords: ['blueberries', 'blueberry'],
    name: 'Blueberries (Fresh)',
    servingUnit: 'g',
    servingSize: 100,
    calories: 57,
    protein: 0.7,
    carbs: 14.5,
    fat: 0.3,
    fiber: 2.4,
    category: 'Fruits'
  },
  {
    keywords: ['avocado', 'half avocado'],
    name: 'Avocado (Fresh)',
    servingUnit: 'g',
    servingSize: 100, // half avocado ~100g
    calories: 160,
    protein: 2.0,
    carbs: 8.5,
    fat: 14.7,
    fiber: 6.7,
    category: 'Healthy Fats'
  },
  {
    keywords: ['broccoli', 'steamed broccoli'],
    name: 'Broccoli (Cooked)',
    servingUnit: 'g',
    servingSize: 100,
    calories: 35,
    protein: 2.4,
    carbs: 7.2,
    fat: 0.4,
    fiber: 3.3,
    category: 'Vegetables'
  },
  {
    keywords: ['spinach', 'baby spinach'],
    name: 'Spinach (Fresh Raw)',
    servingUnit: 'g',
    servingSize: 100,
    calories: 23,
    protein: 2.9,
    carbs: 3.6,
    fat: 0.4,
    fiber: 2.2,
    category: 'Vegetables'
  },

  // FATS, NUTS & DAIRY LIQUIDS
  {
    keywords: ['peanut butter', 'pb'],
    name: 'Peanut Butter (Smooth/Crunchy)',
    servingUnit: 'tbsp',
    servingSize: 1, // 1 tbsp ~16g
    calories: 95,
    protein: 4.0,
    carbs: 3.5,
    fat: 8.0,
    fiber: 1.0,
    category: 'Healthy Fats'
  },
  {
    keywords: ['almonds', 'almond'],
    name: 'Almonds (Raw)',
    servingUnit: 'g',
    servingSize: 28, // ~23 almonds / 1 oz
    calories: 164,
    protein: 6.0,
    carbs: 6.1,
    fat: 14.2,
    fiber: 3.5,
    category: 'Healthy Fats'
  },
  {
    keywords: ['olive oil', 'oil', 'extra virgin olive oil'],
    name: 'Olive Oil',
    servingUnit: 'tbsp',
    servingSize: 1, // 1 tbsp ~14g
    calories: 119,
    protein: 0,
    carbs: 0,
    fat: 13.5,
    fiber: 0,
    category: 'Healthy Fats'
  },
  {
    keywords: ['milk', 'whole milk', 'cow milk'],
    name: 'Whole Milk (3.25%)',
    servingUnit: 'ml',
    servingSize: 250, // 1 cup/glass ~250ml
    calories: 149,
    protein: 7.7,
    carbs: 11.7,
    fat: 8.0,
    fiber: 0,
    category: 'Dairy'
  },
  {
    keywords: ['almond milk', 'unsweetened almond milk'],
    name: 'Almond Milk (Unsweetened)',
    servingUnit: 'ml',
    servingSize: 250,
    calories: 30,
    protein: 1.0,
    carbs: 1.0,
    fat: 2.5,
    fiber: 0.5,
    category: 'Dairy'
  },
  {
    keywords: ['curd', 'dahi', 'yogurt'],
    name: 'Indian Curd / Plain Dahi',
    servingUnit: 'g',
    servingSize: 100, // 1 small bowl ~100g
    calories: 61,
    protein: 3.5,
    carbs: 4.7,
    fat: 3.3,
    fiber: 0,
    category: 'Dairy'
  },
  {
    keywords: ['dal', 'yellow dal', 'cooked dal', 'lentils'],
    name: 'Cooked Lentil Dal (Tadka)',
    servingUnit: 'bowl',
    servingSize: 1, // 1 medium bowl ~150g
    calories: 160,
    protein: 9.0,
    carbs: 22.0,
    fat: 4.0,
    fiber: 6.0,
    category: 'Protein'
  },
  {
    keywords: ['pizza', 'slice of pizza', 'pepperoni pizza'],
    name: 'Pizza Slice (Standard Cheese/Veg)',
    servingUnit: 'slice',
    servingSize: 1,
    calories: 272,
    protein: 12,
    carbs: 32,
    fat: 10,
    fiber: 2,
    category: 'Cheat Meal'
  }
];

// Unit conversions & standard mappings
const UNIT_SYNONYMS = {
  g: ['g', 'gm', 'gram', 'grams'],
  kg: ['kg', 'kilo', 'kilogram', 'kilos'],
  ml: ['ml', 'milliliter', 'milliliters'],
  slice: ['slice', 'slices'],
  piece: ['piece', 'pieces', 'pcs', 'unit', 'units', 'whole'],
  tbsp: ['tbsp', 'tablespoon', 'tablespoons', 'spoon', 'spoons'],
  tsp: ['tsp', 'teaspoon', 'teaspoons'],
  cup: ['cup', 'cups', 'glass', 'glasses'],
  bowl: ['bowl', 'bowls', 'katori'],
  scoop: ['scoop', 'scoops']
};

// Natural language numbers
const WORD_TO_NUMBER = {
  'a': 1, 'an': 1, 'one': 1, 'two': 2, 'three': 3, 'four': 4,
  'five': 5, 'six': 6, 'seven': 7, 'eight': 8, 'nine': 9, 'ten': 10,
  'half': 0.5, 'quarter': 0.25, 'single': 1, 'double': 2, 'couple': 2
};

/**
 * Parses freeform natural language text like:
 * "I ate 2 boiled eggs, 2 slices of whole wheat bread with 1 tbsp peanut butter, and a medium banana"
 * returns list of recognized items with calculated real calories and macros.
 */
export function parseFoodSentenceWithAI(text) {
  if (!text || typeof text !== 'string') return [];

  // Clean text and split by conjunctions: 'and', 'with', 'plus', comma, semicolon
  const cleaned = text
    .toLowerCase()
    .replace(/\bi ate\b|\bi had\b|\bi drank\b|\bi consumed\b|\bfor breakfast\b|\bfor lunch\b|\bfor dinner\b|\bjust had\b/gi, '')
    .trim();

  // Split on delimiters (commas, 'and', 'with', '+')
  const clauses = cleaned
    .split(/,|\band\b|\bwith\b|\bplus\b|\+|\n/g)
    .map(c => c.trim())
    .filter(Boolean);

  const parsedItems = [];

  for (const clause of clauses) {
    const item = parseSingleClause(clause);
    if (item) {
      parsedItems.push(item);
    }
  }

  return parsedItems;
}

function parseSingleClause(clause) {
  let text = clause.trim();
  if (!text) return null;

  // Extract quantity & unit
  // Patterns like "200g", "2 slices", "1.5 cups", "1 scoop", "2", "half"
  let quantity = null;
  let unit = null;

  // 1. Look for word numbers at start: "two eggs", "a banana"
  for (const [word, num] of Object.entries(WORD_TO_NUMBER)) {
    const wordRegex = new RegExp(`^${word}\\b`, 'i');
    if (wordRegex.test(text)) {
      quantity = num;
      text = text.replace(wordRegex, '').trim();
      break;
    }
  }

  // 2. Look for numeric patterns: "200 g", "200g", "150g", "2.5", "1/2"
  const numRegex = /^(\d+(?:\.\d+)?|\d+\/\d+)(?:\s*([a-zA-Z]+))?(?:\b|$)/;
  const numMatch = text.match(numRegex);
  if (numMatch) {
    if (quantity === null) {
      let rawNum = numMatch[1];
      if (rawNum.includes('/')) {
        const [num, den] = rawNum.split('/');
        quantity = parseFloat(num) / parseFloat(den);
      } else {
        quantity = parseFloat(rawNum);
      }
    }
    const potentialUnit = (numMatch[2] || '').toLowerCase();
    const resolved = resolveUnit(potentialUnit);
    if (resolved) {
      unit = resolved;
      text = text.replace(numRegex, '').trim();
    } else {
      text = text.replace(/^(\d+(?:\.\d+)?|\d+\/\d+)\s*/, '').trim();
    }
  }

  // 3. Fallback quantity if still null
  if (quantity === null) {
    quantity = 1;
  }

  // Check if unit is in the remaining text
  if (!unit) {
    for (const [canonical, synonyms] of Object.entries(UNIT_SYNONYMS)) {
      for (const syn of synonyms) {
        const uRegex = new RegExp(`\\b${syn}\\b`, 'i');
        if (uRegex.test(text)) {
          unit = canonical;
          text = text.replace(uRegex, '').trim();
          break;
        }
      }
      if (unit) break;
    }
  }

  // Strip connecting words like "of", "cooked", "raw", "fresh", "medium", "large"
  let sizeMultiplier = 1;
  if (/\blarge\b/i.test(text)) { sizeMultiplier = 1.25; text = text.replace(/\blarge\b/i, ''); }
  if (/\bsmall\b/i.test(text)) { sizeMultiplier = 0.75; text = text.replace(/\bsmall\b/i, ''); }
  if (/\bmedium\b/i.test(text)) { text = text.replace(/\bmedium\b/i, ''); }
  text = text.replace(/\bof\b|\bcooked\b|\bfresh\b/gi, '').trim();

  // Match against USDA food database
  const matchedFood = matchFoodInDatabase(text);

  if (matchedFood) {
    // Calculate multiplier based on base serving size and unit
    const multiplier = calculateServingMultiplier(matchedFood, quantity, unit, sizeMultiplier);

    const calories = Math.round(matchedFood.calories * multiplier);
    const protein = Number((matchedFood.protein * multiplier).toFixed(1));
    const carbs = Number((matchedFood.carbs * multiplier).toFixed(1));
    const fat = Number((matchedFood.fat * multiplier).toFixed(1));
    const fiber = Number(((matchedFood.fiber || 0) * multiplier).toFixed(1));

    // Display formatted amount e.g. "2 pieces" or "200 g" or "1 scoop"
    const amountLabel = unit 
      ? `${quantity} ${unit}`
      : `${quantity} ${matchedFood.servingUnit}`;

    return {
      id: `ai_item_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      name: matchedFood.name,
      amount: amountLabel,
      calories,
      protein,
      carbs,
      fat,
      fiber,
      category: matchedFood.category,
      rawQuery: clause
    };
  }

  // Fallback estimation for unknown food
  // Intelligent estimation using standard caloric density
  const estimatedCalories = Math.round(180 * quantity * sizeMultiplier);
  const estimatedProtein = Number((8 * quantity * sizeMultiplier).toFixed(1));
  const estimatedCarbs = Number((22 * quantity * sizeMultiplier).toFixed(1));
  const estimatedFat = Number((6 * quantity * sizeMultiplier).toFixed(1));

  return {
    id: `ai_item_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    name: text.charAt(0).toUpperCase() + text.slice(1) || 'Custom Meal',
    amount: `${quantity} ${unit || 'serving'}`,
    calories: estimatedCalories,
    protein: estimatedProtein,
    carbs: estimatedCarbs,
    fat: estimatedFat,
    fiber: 2,
    category: 'Estimated',
    rawQuery: clause
  };
}

function resolveUnit(str) {
  if (!str) return null;
  const s = str.toLowerCase();
  for (const [canonical, synonyms] of Object.entries(UNIT_SYNONYMS)) {
    if (synonyms.includes(s)) return canonical;
  }
  return null;
}

function matchFoodInDatabase(query) {
  const cleanQuery = query.toLowerCase().trim();
  if (!cleanQuery) return null;

  // Exact match first
  for (const food of USDA_FOOD_DATABASE) {
    if (food.keywords.some(k => k === cleanQuery)) {
      return food;
    }
  }

  // Substring match
  for (const food of USDA_FOOD_DATABASE) {
    if (food.keywords.some(k => cleanQuery.includes(k) || k.includes(cleanQuery))) {
      return food;
    }
  }

  return null;
}

function calculateServingMultiplier(food, qty, unit, sizeMultiplier) {
  let multiplier = 1;

  if (food.servingUnit === 'g') {
    if (unit === 'g') {
      multiplier = qty / food.servingSize;
    } else if (unit === 'kg') {
      multiplier = (qty * 1000) / food.servingSize;
    } else if (unit === 'cup' || unit === 'bowl') {
      // 1 cup standard density ~150g
      multiplier = (qty * 150) / food.servingSize;
    } else {
      // default assumed 1 serving = 100g
      multiplier = qty;
    }
  } else if (food.servingUnit === 'ml') {
    if (unit === 'ml') {
      multiplier = qty / food.servingSize;
    } else if (unit === 'cup' || unit === 'glass') {
      multiplier = (qty * 250) / food.servingSize;
    } else {
      multiplier = qty;
    }
  } else {
    // piece, scoop, slice, tbsp
    multiplier = qty;
  }

  return Math.max(0.1, multiplier * sizeMultiplier);
}

/**
 * Calculates BMR and TDEE based on Athlete Profile:
 * Mifflin-St Jeor equation:
 * Men: BMR = (10 × weight_kg) + (6.25 × height_cm) - (5 × age) + 5
 */
export function calculateAthleteMetabolicTargets(weightKg, heightCm, age = 25, gender = 'male', goal = 'cut') {
  const bmr = (10 * weightKg) + (6.25 * heightCm) - (5 * age) + (gender === 'male' ? 5 : -161);
  // Moderately active (lifting 4-5x a week) multiplier = 1.55
  const tdee = Math.round(bmr * 1.55);

  let targetCalories = tdee;
  if (goal === 'cut') {
    targetCalories = Math.round(tdee - 500); // 500 kcal deficit ~0.5kg/week fat loss
  } else if (goal === 'bulk') {
    targetCalories = Math.round(tdee + 300); // 300 kcal lean surplus
  }

  // Macronutrient split:
  // High protein: 2.2g per kg bodyweight
  const proteinGrams = Math.round(weightKg * 2.2);
  const proteinCals = proteinGrams * 4;

  // Moderate fats: 25% of calories
  const fatCals = targetCalories * 0.25;
  const fatGrams = Math.round(fatCals / 9);

  // Remaining calories for carbohydrates
  const carbCals = Math.max(0, targetCalories - proteinCals - fatCals);
  const carbGrams = Math.round(carbCals / 4);

  return {
    bmr: Math.round(bmr),
    tdee,
    targetCalories,
    proteinGrams,
    carbGrams,
    fatGrams
  };
}
