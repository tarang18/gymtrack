import React, { useState, useEffect } from 'react';
import { 
  Apple, 
  Droplets, 
  Plus, 
  Trash2, 
  PieChart, 
  Sparkles, 
  Check, 
  Mic, 
  MicOff, 
  Send, 
  Calculator, 
  Flame, 
  ArrowRight,
  Info,
  ChevronDown,
  CheckCircle2,
  Calendar,
  ChevronLeft,
  ChevronRight,
  History,
  Clock,
  X,
  RotateCcw
} from 'lucide-react';
import { 
  parseFoodSentenceWithAI, 
  calculateAthleteMetabolicTargets,
  USDA_FOOD_DATABASE 
} from '../utils/nutritionAiEngine';
import { 
  getLocalDateString, 
  getFormattedDate, 
  getFormattedTime 
} from '../utils/dateUtils';
import { apiDeleteMeal } from '../utils/apiClient';

export default function NutritionTrackerView({
  nutritionToday,
  setNutritionToday,
  nutritionLogs,
  setNutritionLogs,
  userProfile,
  setUserProfile
}) {
  const todayDateStr = getLocalDateString();
  const [selectedDate, setSelectedDate] = useState(todayDateStr);
  const [showHistoryModal, setShowHistoryModal] = useState(false);

  // Active day log resolution (lookup from nutritionLogs or fallback to nutritionToday/empty)
  const activeDayLog = (nutritionLogs && nutritionLogs.find(l => l.date === selectedDate)) || 
    (selectedDate === todayDateStr 
      ? (nutritionToday || { date: todayDateStr, waterGlasses: 8, meals: [] }) 
      : { date: selectedDate, waterGlasses: 0, meals: [] });

  // AI Input state
  const [naturalInput, setNaturalInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [speechError, setSpeechError] = useState('');
  const [parsedPreviewItems, setParsedPreviewItems] = useState(null);
  const [targetCategory, setTargetCategory] = useState(() => {
    const hour = new Date().getHours();
    if (hour < 11) return 'Breakfast';
    if (hour < 16) return 'Lunch';
    if (hour < 19) return 'Snacks';
    return 'Dinner';
  });
  const [addedSuccessAlert, setAddedSuccessAlert] = useState(false);

  // Manual Add Modal state
  const [showAddMealModal, setShowAddMealModal] = useState(false);
  const [mealName, setMealName] = useState('');
  const [mealCategory, setMealCategory] = useState('Breakfast');
  const [mealCals, setMealCals] = useState('');
  const [mealProtein, setMealProtein] = useState('');
  const [mealCarbs, setMealCarbs] = useState('');
  const [mealFat, setMealFat] = useState('');

  // Athlete Metabolic Target Advisor Modal
  const [showAdvisor, setShowAdvisor] = useState(false);
  const [advisorGoal, setAdvisorGoal] = useState('cut'); // 'cut', 'bulk', 'maintain'

  // Macro Totals for the active day
  const mealsList = activeDayLog.meals || [];
  const totalCals = mealsList.reduce((sum, m) => sum + (m.calories || 0), 0);
  const totalProtein = Math.round(mealsList.reduce((sum, m) => sum + (m.protein || 0), 0));
  const totalCarbs = Math.round(mealsList.reduce((sum, m) => sum + (m.carbs || 0), 0));
  const totalFat = Math.round(mealsList.reduce((sum, m) => sum + (m.fat || 0), 0));

  const calGoal = userProfile.dailyCalorieGoal || 2800;
  const proteinGoal = userProfile.dailyProteinGoal || 160;
  const carbsGoal = userProfile.dailyCarbsGoal || 320;
  const fatGoal = userProfile.dailyFatGoal || 90;

  const calPct = Math.min(100, Math.round((totalCals / calGoal) * 100));
  const proteinPct = Math.min(100, Math.round((totalProtein / proteinGoal) * 100));
  const carbsPct = Math.min(100, Math.round((totalCarbs / carbsGoal) * 100));
  const fatPct = Math.min(100, Math.round((totalFat / fatGoal) * 100));

  // Water tracking for active day
  const waterGlasses = activeDayLog.waterGlasses || 0;
  const glassVolumeMl = 250;
  const totalWaterMl = waterGlasses * glassVolumeMl;
  const waterGoalMl = userProfile.dailyWaterGoalMl || 3500;
  const totalGlassesGoal = Math.ceil(waterGoalMl / glassVolumeMl);

  // Master updater for the active day's log (persists to nutritionLogs and syncs to backend)
  const updateNutritionState = (newMeals, newWater = waterGlasses) => {
    const updatedDay = {
      date: selectedDate,
      waterGlasses: newWater,
      meals: newMeals
    };

    const currentLogs = nutritionLogs || [];
    const exists = currentLogs.some(l => l.date === selectedDate);
    const updatedLogs = exists
      ? currentLogs.map(l => l.date === selectedDate ? updatedDay : l)
      : [...currentLogs, updatedDay];
    updatedLogs.sort((a, b) => b.date.localeCompare(a.date));

    if (setNutritionLogs) setNutritionLogs(updatedLogs);
    if (selectedDate === todayDateStr && setNutritionToday) {
      setNutritionToday(updatedDay);
    }
  };

  // Date Navigation Helpers
  const handlePrevDay = () => {
    const d = new Date(selectedDate + 'T00:00:00');
    d.setDate(d.getDate() - 1);
    setSelectedDate(d.toISOString().split('T')[0]);
  };

  const handleNextDay = () => {
    const d = new Date(selectedDate + 'T00:00:00');
    d.setDate(d.getDate() + 1);
    const nextStr = d.toISOString().split('T')[0];
    if (nextStr <= todayDateStr) {
      setSelectedDate(nextStr);
    }
  };

  const formatDateLabel = (dStr) => {
    if (dStr === todayDateStr) return 'Today';
    const yDay = new Date(Date.now() - 86400000).toISOString().split('T')[0];
    if (dStr === yDay) return 'Yesterday';
    const d = new Date(dStr + 'T00:00:00');
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', weekday: 'short' });
  };

  // Example prompts for quick clicks
  const examplePrompts = [
    "3 boiled eggs and 2 slices whole wheat bread with 1 tbsp peanut butter",
    "200g grilled chicken breast, 1 cup white rice and 100g steamed broccoli",
    "1 scoop whey protein with 300ml whole milk and 1 medium banana",
    "2 whole wheat roti with 1 bowl paneer and 1 bowl curd",
    "100g rolled oats with 200ml milk, 1 scoop whey and 20g almonds"
  ];

  // Speech Recognition (Web Speech API)
  const toggleSpeechRecognition = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setSpeechError('Speech recognition is not supported in this browser. Please type your meal.');
      setTimeout(() => setSpeechError(''), 4000);
      return;
    }

    if (isListening) {
      setIsListening(false);
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = 'en-US';

      recognition.onstart = () => {
        setIsListening(true);
        setSpeechError('');
      };

      recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        setNaturalInput(transcript);
        handleAnalyzeSentence(transcript);
        setIsListening(false);
      };

      recognition.onerror = (event) => {
        setSpeechError('Could not capture audio. Please type instead.');
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognition.start();
    } catch (e) {
      setIsListening(false);
      setSpeechError('Voice dictation unavailable.');
    }
  };

  // Analyze natural language input
  const handleAnalyzeSentence = (textToAnalyze = naturalInput) => {
    if (!textToAnalyze || !textToAnalyze.trim()) return;

    const items = parseFoodSentenceWithAI(textToAnalyze);
    if (items.length === 0) {
      setSpeechError('Could not identify specific food items. Try: "2 eggs and 1 slice toast"');
      setTimeout(() => setSpeechError(''), 4000);
      return;
    }

    setParsedPreviewItems(items);
  };

  // Confirm and Add AI parsed items to today's nutrition
  const handleConfirmAddAIItems = () => {
    if (!parsedPreviewItems || parsedPreviewItems.length === 0) return;

    const newMeals = parsedPreviewItems.map(item => ({
      id: `meal_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      name: `${item.name} (${item.amount})`,
      category: targetCategory,
      calories: item.calories,
      protein: item.protein,
      carbs: item.carbs,
      fat: item.fat,
      time: getFormattedTime(new Date()),
      timestamp: new Date().toISOString()
    }));

    updateNutritionState([...mealsList, ...newMeals]);

    // Reset AI panel
    setParsedPreviewItems(null);
    setNaturalInput('');
    setAddedSuccessAlert(true);
    setTimeout(() => setAddedSuccessAlert(false), 4000);
  };

  // Remove single item from AI preview before adding
  const handleRemovePreviewItem = (id) => {
    setParsedPreviewItems(prev => prev.filter(item => item.id !== id));
  };

  // Water handlers
  const handleAddWater = (delta = 1) => {
    const nextWater = Math.max(0, waterGlasses + delta);
    updateNutritionState(mealsList, nextWater);
  };

  // Manual meal add
  const handleAddManualMeal = (e) => {
    e.preventDefault();
    if (!mealName || !mealCals) return;

    const newMeal = {
      id: `meal_${Date.now()}`,
      name: mealName,
      category: mealCategory,
      calories: parseInt(mealCals, 10),
      protein: parseInt(mealProtein || 0, 10),
      carbs: parseInt(mealCarbs || 0, 10),
      fat: parseInt(mealFat || 0, 10),
      time: getFormattedTime(new Date()),
      timestamp: new Date().toISOString()
    };

    updateNutritionState([...mealsList, newMeal]);

    setMealName('');
    setMealCals('');
    setMealProtein('');
    setMealCarbs('');
    setMealFat('');
    setShowAddMealModal(false);
  };

  const handleDeleteMeal = (id) => {
    const nextMeals = mealsList.filter(m => m.id !== id);
    updateNutritionState(nextMeals);
    apiDeleteMeal(id, selectedDate).catch(() => {});
  };

  // Calculate metabolic targets
  const metabolicStats = calculateAthleteMetabolicTargets(
    userProfile.startingWeightKg || 78,
    userProfile.heightCm || 178,
    25,
    'male',
    advisorGoal
  );

  const applyMetabolicTargets = () => {
    setUserProfile({
      ...userProfile,
      dailyCalorieGoal: metabolicStats.targetCalories,
      dailyProteinGoal: metabolicStats.proteinGrams,
      dailyCarbsGoal: metabolicStats.carbGrams,
      dailyFatGoal: metabolicStats.fatGrams
    });
    setShowAdvisor(false);
    alert(`Applied metabolic targets: ${metabolicStats.targetCalories} kcal • ${metabolicStats.proteinGrams}g Protein • ${metabolicStats.carbGrams}g Carbs • ${metabolicStats.fatGrams}g Fat`);
  };

  // Totals for the AI preview
  const previewTotalCals = parsedPreviewItems?.reduce((s, i) => s + i.calories, 0) || 0;
  const previewTotalProtein = parsedPreviewItems?.reduce((s, i) => s + i.protein, 0) || 0;
  const previewTotalCarbs = parsedPreviewItems?.reduce((s, i) => s + i.carbs, 0) || 0;
  const previewTotalFat = parsedPreviewItems?.reduce((s, i) => s + i.fat, 0) || 0;

  return (
    <div className="space-y-6 pb-12">
      
      {/* Header and Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight flex items-center gap-2.5">
            <Apple className="w-8 h-8 text-emerald-400" />
            AI Calorie & Nutrition Intelligence
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Say or type what you ate—our AI food engine parses exact amounts, calculates real USDA calories, and logs your macros instantly.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowAdvisor(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs font-bold transition-colors"
          >
            <Calculator className="w-3.5 h-3.5 text-cyan-400" /> Target Advisor
          </button>
          <button
            onClick={() => setShowAddMealModal(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs font-bold transition-colors"
          >
            <Plus className="w-3.5 h-3.5" /> Manual Entry
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* INTERACTIVE DATE NAVIGATOR & PAST LOGS ACCESS */}
      {/* ========================================================================= */}
      <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800/90 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center justify-between sm:justify-start gap-2">
          <button
            onClick={handlePrevDay}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
            title="Previous Day"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="relative flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-950/80 border border-slate-800">
            <Calendar className="w-4 h-4 text-purple-400" />
            <span className="text-xs sm:text-sm font-black text-white">
              {formatDateLabel(selectedDate)}
            </span>
            <span className="text-[11px] font-mono text-slate-400">
              ({selectedDate})
            </span>
            <input
              type="date"
              max={todayDateStr}
              value={selectedDate}
              onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
              className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
              title="Pick date from calendar"
            />
          </div>

          <button
            onClick={handleNextDay}
            disabled={selectedDate >= todayDateStr}
            className={`p-2 rounded-xl transition-colors ${
              selectedDate >= todayDateStr
                ? 'opacity-30 cursor-not-allowed bg-slate-800/50 text-slate-600'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white'
            }`}
            title="Next Day"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto">
          {selectedDate !== todayDateStr && (
            <button
              onClick={() => setSelectedDate(todayDateStr)}
              className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-purple-300 text-xs font-bold transition-colors"
            >
              <RotateCcw className="w-3 h-3" /> Jump to Today
            </button>
          )}

          <button
            onClick={() => setShowHistoryModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-purple-600/20 hover:bg-purple-600/30 text-purple-300 border border-purple-500/30 text-xs font-bold transition-all shadow-sm"
          >
            <History className="w-3.5 h-3.5 text-purple-400" />
            <span>Past Days Logbook</span>
          </button>
        </div>
      </div>

      {/* Historical Log Indicator Banner */}
      {selectedDate !== todayDateStr && (
        <div className="p-3 rounded-2xl bg-purple-950/40 border border-purple-500/40 flex items-center justify-between gap-2 text-xs animate-fade-in">
          <div className="flex items-center gap-2 text-purple-200">
            <Clock className="w-4 h-4 text-purple-400 shrink-0" />
            <span>
              Viewing historical log for <strong>{selectedDate}</strong>. Any meal additions, edits, or water logs will be permanently saved to this date.
            </span>
          </div>
          <button
            onClick={() => setSelectedDate(todayDateStr)}
            className="px-2.5 py-1 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-extrabold text-[11px] shrink-0"
          >
            Back to Today
          </button>
        </div>
      )}

      {/* ========================================================================= */}
      {/* AI SMART FOOD PARSER CARD */}
      {/* ========================================================================= */}
      <div className="p-6 rounded-3xl bg-gradient-to-r from-emerald-950/40 via-slate-900 to-teal-950/30 border border-emerald-500/35 shadow-2xl relative overflow-hidden">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-emerald-400" />
            </div>
            <span className="text-xs font-black uppercase tracking-wider text-emerald-400">
              AI Natural Language & Voice Calorie Tracker
            </span>
          </div>
          <span className="text-[11px] font-bold text-slate-400 hidden sm:block">
            Powered by Verified USDA Nutrition Science
          </span>
        </div>

        {/* Input Bar with Speech Recognition & Submit */}
        <div className="relative flex items-center gap-2">
          <div className="relative flex-1">
            <input
              type="text"
              value={naturalInput}
              onChange={(e) => setNaturalInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAnalyzeSentence()}
              placeholder="e.g. 'I ate 3 boiled eggs, 2 slices whole wheat toast with 1 tbsp peanut butter and a banana'"
              className="w-full pl-4 pr-12 py-3.5 rounded-2xl bg-slate-950/80 border border-slate-700/80 text-white placeholder-slate-500 text-sm font-medium focus:border-emerald-500 focus:outline-none shadow-inner"
            />
            
            {/* Voice Dictation Button */}
            <button
              onClick={toggleSpeechRecognition}
              className={`absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-xl transition-all ${
                isListening 
                  ? 'bg-rose-500 text-white animate-pulse' 
                  : 'text-slate-400 hover:text-emerald-400 hover:bg-slate-800'
              }`}
              title={isListening ? "Listening... click to stop" : "Speak your meal (Voice Dictation)"}
            >
              {isListening ? <Mic className="w-4 h-4 animate-bounce" /> : <Mic className="w-4 h-4" />}
            </button>
          </div>

          <button
            onClick={() => handleAnalyzeSentence()}
            className="px-5 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-black font-extrabold text-sm shadow-lg shadow-emerald-500/20 transition-all flex items-center gap-2 hover:scale-[1.02] shrink-0"
          >
            <Sparkles className="w-4 h-4 fill-black" />
            <span className="hidden sm:inline">Calculate Calories</span>
          </button>
        </div>

        {isListening && (
          <div className="mt-2 text-xs font-semibold text-rose-400 flex items-center gap-1.5 animate-pulse">
            <span className="w-2 h-2 rounded-full bg-rose-500"></span> Listening to your voice... Speak naturally now.
          </div>
        )}

        {speechError && (
          <div className="mt-2 text-xs font-semibold text-amber-400">
            {speechError}
          </div>
        )}

        {/* Quick Suggestion Chips */}
        <div className="mt-3.5 flex items-center gap-2 overflow-x-auto pb-1 text-xs">
          <span className="text-slate-500 font-bold shrink-0 text-[11px] uppercase tracking-wider">Try:</span>
          {examplePrompts.map((prompt, i) => (
            <button
              key={i}
              onClick={() => {
                setNaturalInput(prompt);
                handleAnalyzeSentence(prompt);
              }}
              className="px-3 py-1 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 text-slate-300 border border-slate-700/60 whitespace-nowrap text-xs transition-colors"
            >
              "{prompt.slice(0, 36)}..."
            </button>
          ))}
        </div>

        {/* AI PARSED BREAKDOWN PREVIEW */}
        {parsedPreviewItems && (
          <div className="mt-6 pt-5 border-t border-slate-800/80 animate-fade-in">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 gap-2">
              <div>
                <h3 className="font-extrabold text-white text-base flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  AI Nutritional Analysis Breakdown
                </h3>
                <p className="text-xs text-slate-400">
                  Identified {parsedPreviewItems.length} items. Review real calories and macros before logging:
                </p>
              </div>

              {/* Meal category select */}
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400 font-bold">Log As:</span>
                <select
                  value={targetCategory}
                  onChange={(e) => setTargetCategory(e.target.value)}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-xs font-bold focus:border-emerald-500 focus:outline-none"
                >
                  <option value="Breakfast">Breakfast</option>
                  <option value="Lunch">Lunch</option>
                  <option value="Dinner">Dinner</option>
                  <option value="Snacks">Snacks / Pre-Workout</option>
                </select>
              </div>
            </div>

            {/* Individual Recognized Items List */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 my-3">
              {parsedPreviewItems.map(item => (
                <div 
                  key={item.id}
                  className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 flex items-center justify-between shadow-md"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="font-bold text-white text-sm">{item.name}</h4>
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px] font-mono text-emerald-400 font-bold">
                        {item.amount}
                      </span>
                    </div>
                    <div className="text-xs text-slate-400 mt-1 flex items-center gap-2.5 font-mono">
                      <span className="text-white font-bold">{item.calories} kcal</span>
                      <span>•</span>
                      <span className="text-cyan-400">{item.protein}g Protein</span>
                      <span>•</span>
                      <span className="text-amber-400">{item.carbs}g Carbs</span>
                      <span>•</span>
                      <span className="text-rose-400">{item.fat}g Fat</span>
                    </div>
                  </div>

                  <button
                    onClick={() => handleRemovePreviewItem(item.id)}
                    className="p-1 text-slate-500 hover:text-rose-400 transition-colors"
                    title="Remove item"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            {/* Total Summary & Confirm Action */}
            <div className="mt-4 p-4 rounded-2xl bg-slate-900 border border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-6 text-sm">
                <div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase">Total Real Calories</div>
                  <div className="text-2xl font-black text-emerald-400 font-mono">{previewTotalCals} kcal</div>
                </div>
                <div className="h-8 w-px bg-slate-800"></div>
                <div className="flex items-center gap-4 text-xs font-mono">
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-bold">Protein</span>
                    <span className="text-cyan-400 font-bold text-base">{previewTotalProtein}g</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-bold">Carbs</span>
                    <span className="text-amber-400 font-bold text-base">{previewTotalCarbs}g</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-bold">Fat</span>
                    <span className="text-rose-400 font-bold text-base">{previewTotalFat}g</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setParsedPreviewItems(null)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs transition-colors"
                >
                  Discard
                </button>
                <button
                  onClick={handleConfirmAddAIItems}
                  className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-xs sm:text-sm shadow-lg shadow-emerald-500/25 transition-all flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4 stroke-[3]" /> Add All to Today's {targetCategory}
                </button>
              </div>
            </div>

          </div>
        )}

        {addedSuccessAlert && (
          <div className="mt-4 p-3 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center gap-2 animate-bounce-short">
            <CheckCircle2 className="w-4 h-4" /> Successfully calculated and added to your daily calorie tracker!
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* MACRONUTRIENT & CALORIE PROGRESS CARDS */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        
        {/* Calories Ring / Card */}
        <div className="p-5 rounded-3xl bg-slate-900 border border-slate-800 shadow-xl flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Calories Consumed</span>
              <Flame className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-3xl font-black text-white font-mono">{totalCals.toLocaleString()}</span>
              <span className="text-xs font-bold text-slate-400">/ {calGoal} kcal</span>
            </div>
            <div className="mt-2 text-xs font-semibold">
              {calGoal - totalCals >= 0 ? (
                <span className="text-emerald-400">{(calGoal - totalCals).toLocaleString()} kcal remaining</span>
              ) : (
                <span className="text-rose-400">{(totalCals - calGoal).toLocaleString()} kcal over budget</span>
              )}
            </div>
          </div>
          <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden mt-4">
            <div className="bg-emerald-400 h-full rounded-full transition-all" style={{ width: `${calPct}%` }}></div>
          </div>
        </div>

        {/* Protein */}
        <div className="p-5 rounded-3xl bg-slate-900 border border-slate-800 shadow-xl flex flex-col justify-between">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-cyan-400 mb-1">Protein Target</div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-3xl font-black text-white font-mono">{totalProtein}</span>
              <span className="text-xs font-bold text-slate-400">/ {proteinGoal}g</span>
            </div>
            <div className="mt-2 text-xs font-semibold text-slate-400">{proteinPct}% of muscle target</div>
          </div>
          <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden mt-4">
            <div className="bg-cyan-400 h-full rounded-full transition-all" style={{ width: `${proteinPct}%` }}></div>
          </div>
        </div>

        {/* Carbs */}
        <div className="p-5 rounded-3xl bg-slate-900 border border-slate-800 shadow-xl flex flex-col justify-between">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-amber-400 mb-1">Carbohydrates</div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-3xl font-black text-white font-mono">{totalCarbs}</span>
              <span className="text-xs font-bold text-slate-400">/ {carbsGoal}g</span>
            </div>
            <div className="mt-2 text-xs font-semibold text-slate-400">{carbsPct}% of energy fuel</div>
          </div>
          <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden mt-4">
            <div className="bg-amber-400 h-full rounded-full transition-all" style={{ width: `${carbsPct}%` }}></div>
          </div>
        </div>

        {/* Fat */}
        <div className="p-5 rounded-3xl bg-slate-900 border border-slate-800 shadow-xl flex flex-col justify-between">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-rose-400 mb-1">Healthy Fats</div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-3xl font-black text-white font-mono">{totalFat}</span>
              <span className="text-xs font-bold text-slate-400">/ {fatGoal}g</span>
            </div>
            <div className="mt-2 text-xs font-semibold text-slate-400">{fatPct}% of hormonal limit</div>
          </div>
          <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden mt-4">
            <div className="bg-rose-400 h-full rounded-full transition-all" style={{ width: `${fatPct}%` }}></div>
          </div>
        </div>

      </div>

      {/* ========================================================================= */}
      {/* HYDRATION STATION */}
      {/* ========================================================================= */}
      <div className="p-6 rounded-3xl bg-gradient-to-r from-slate-900 via-slate-900 to-cyan-950/30 border border-cyan-500/30 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-800 gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center">
              <Droplets className="w-5 h-5 text-cyan-400" />
            </div>
            <div>
              <h3 className="font-extrabold text-white text-base">Hydration Station</h3>
              <p className="text-xs text-slate-400">Water intake directly supports nutrient delivery and strength endurance</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xl font-black text-cyan-400 font-mono">
              {(totalWaterMl / 1000).toFixed(2)}L <span className="text-xs text-slate-400">/ {(waterGoalMl / 1000).toFixed(1)}L Goal</span>
            </span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => handleAddWater(-1)}
                className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-sm"
              >
                -
              </button>
              <button
                onClick={() => handleAddWater(1)}
                className="px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-black font-extrabold text-xs shadow-md shadow-cyan-500/20 flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5 stroke-[3]" /> +250ml
              </button>
            </div>
          </div>
        </div>

        {/* Glasses Grid */}
        <div className="mt-5 grid grid-cols-7 sm:grid-cols-14 gap-2">
          {Array.from({ length: totalGlassesGoal }).map((_, i) => {
            const isFull = i < waterGlasses;
            return (
              <button
                key={i}
                onClick={() => handleAddWater(isFull ? -1 : 1)}
                className={`py-3 rounded-xl border flex flex-col items-center justify-center transition-all ${
                  isFull
                    ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-400 shadow-md shadow-cyan-500/10 scale-105'
                    : 'bg-slate-800/40 border-slate-700/60 text-slate-600 hover:border-slate-600'
                }`}
                title={`Glass ${i + 1} (250ml)`}
              >
                <Droplets className={`w-4 h-4 ${isFull ? 'fill-cyan-400 text-cyan-400' : ''}`} />
                <span className="text-[9px] font-mono font-bold mt-1">{i + 1}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* TODAY'S MEAL LOG (Categorized) */}
      {/* ========================================================================= */}
      <div className="rounded-3xl bg-slate-900 border border-slate-800 shadow-xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h3 className="font-extrabold text-white text-base">
              {selectedDate === todayDateStr ? "Today's Meals Log" : `${selectedDate} Meals Log`}
            </h3>
            {selectedDate === todayDateStr && (
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] font-bold">
                Live
              </span>
            )}
          </div>
          <span className="text-xs text-slate-400 font-semibold">{mealsList.length} Items Logged</span>
        </div>

        {mealsList.length === 0 ? (
          <div className="py-12 text-center text-slate-500 text-sm">
            {selectedDate === todayDateStr 
              ? "No meals logged today yet. Type what you ate above to start tracking!"
              : `No meals recorded for ${selectedDate}.`}
          </div>
        ) : (
          <div className="divide-y divide-slate-800/60">
            {mealsList.map((meal) => (
              <div key={meal.id} className="p-4 flex items-center justify-between hover:bg-slate-800/30 transition-colors">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px] font-bold text-slate-400 uppercase">
                      {meal.category}
                    </span>
                    <h4 className="font-bold text-white text-sm">{meal.name}</h4>
                    {meal.time && (
                      <span className="text-[10px] font-mono text-purple-400 bg-purple-950/60 border border-purple-500/30 px-1.5 py-0.5 rounded">
                        {meal.time}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-400 mt-1 flex items-center gap-3 font-mono">
                    <span className="text-white font-bold">{meal.calories} kcal</span>
                    <span>•</span>
                    <span className="text-cyan-400">{meal.protein}g Protein</span>
                    <span>•</span>
                    <span className="text-amber-400">{meal.carbs}g Carbs</span>
                    <span>•</span>
                    <span className="text-rose-400">{meal.fat}g Fat</span>
                  </div>
                </div>

                <button
                  onClick={() => handleDeleteMeal(meal.id)}
                  className="text-slate-500 hover:text-rose-400 p-1 rounded transition-colors"
                  title="Delete meal"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* METABOLIC TARGET ADVISOR MODAL */}
      {/* ========================================================================= */}
      {showAdvisor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-700 rounded-3xl p-6 shadow-2xl relative">
            <h2 className="text-xl font-extrabold text-white mb-2 flex items-center gap-2">
              <Calculator className="w-5 h-5 text-cyan-400" />
              Smart Metabolic Target Advisor
            </h2>
            <p className="text-xs text-slate-400 mb-4">
              Calculated using the clinical Mifflin-St Jeor equation based on your body metrics.
            </p>

            {/* Goal Toggle */}
            <div className="flex bg-slate-800/80 p-1 rounded-xl mb-4">
              {[
                { id: 'cut', label: 'Fat Loss (Cut -500 kcal)' },
                { id: 'maintain', label: 'Maintain (TDEE)' },
                { id: 'bulk', label: 'Lean Bulk (+300 kcal)' }
              ].map(g => (
                <button
                  key={g.id}
                  onClick={() => setAdvisorGoal(g.id)}
                  className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all ${
                    advisorGoal === g.id
                      ? 'bg-emerald-500 text-black shadow-md'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>

            {/* Calculated Values Card */}
            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3 mb-4 font-mono">
              <div className="flex justify-between text-xs text-slate-400">
                <span>Basal Metabolic Rate (BMR):</span>
                <span className="text-white font-bold">{metabolicStats.bmr} kcal/day</span>
              </div>
              <div className="flex justify-between text-xs text-slate-400">
                <span>Maintenance Energy (TDEE):</span>
                <span className="text-white font-bold">{metabolicStats.tdee} kcal/day</span>
              </div>
              <div className="pt-2 border-t border-slate-800 flex justify-between text-sm">
                <span className="text-emerald-400 font-bold">Recommended Calorie Target:</span>
                <span className="text-emerald-400 font-black text-lg">{metabolicStats.targetCalories} kcal</span>
              </div>
              <div className="flex justify-between text-xs text-slate-300 pt-2 border-t border-slate-800/60">
                <span>Protein (2.2g/kg): <strong className="text-cyan-400">{metabolicStats.proteinGrams}g</strong></span>
                <span>Carbs: <strong className="text-amber-400">{metabolicStats.carbGrams}g</strong></span>
                <span>Fats: <strong className="text-rose-400">{metabolicStats.fatGrams}g</strong></span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setShowAdvisor(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold"
              >
                Close
              </button>
              <button
                type="button"
                onClick={applyMetabolicTargets}
                className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-xs shadow-md"
              >
                Apply These Targets
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MANUAL ADD MEAL MODAL */}
      {/* ========================================================================= */}
      {showAddMealModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-3xl p-6 shadow-2xl">
            <h2 className="text-xl font-extrabold text-white mb-4 flex items-center gap-2">
              <Plus className="w-5 h-5 text-emerald-400" /> Manual Meal Entry
            </h2>

            <form onSubmit={handleAddManualMeal} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-400 mb-1">Meal Name</label>
                <input
                  type="text"
                  placeholder="e.g. 150g Sirloin Steak with Asparagus"
                  value={mealName}
                  onChange={(e) => setMealName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white text-sm focus:border-emerald-500 focus:outline-none"
                  required
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-400 mb-1">Category</label>
                <select
                  value={mealCategory}
                  onChange={(e) => setMealCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white text-sm focus:border-emerald-500 focus:outline-none"
                >
                  <option value="Breakfast">Breakfast</option>
                  <option value="Lunch">Lunch</option>
                  <option value="Dinner">Dinner</option>
                  <option value="Snacks">Snacks / Pre-Workout</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-400 mb-1">Calories (kcal)</label>
                  <input
                    type="number"
                    placeholder="e.g. 450"
                    value={mealCals}
                    onChange={(e) => setMealCals(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white font-mono text-sm focus:border-emerald-500 focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-400 mb-1">Protein (g)</label>
                  <input
                    type="number"
                    placeholder="e.g. 40"
                    value={mealProtein}
                    onChange={(e) => setMealProtein(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white font-mono text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-400 mb-1">Carbs (g)</label>
                  <input
                    type="number"
                    placeholder="e.g. 25"
                    value={mealCarbs}
                    onChange={(e) => setMealCarbs(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white font-mono text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-400 mb-1">Fats (g)</label>
                  <input
                    type="number"
                    placeholder="e.g. 15"
                    value={mealFat}
                    onChange={(e) => setMealFat(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white font-mono text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowAddMealModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-semibold text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-sm shadow-md"
                >
                  Save Meal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* HISTORICAL DAYS NUTRITION LOGBOOK MODAL */}
      {/* ========================================================================= */}
      {showHistoryModal && (
        <div 
          onClick={() => setShowHistoryModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-fade-in"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-[#0e111a] border border-slate-700/80 rounded-3xl shadow-2xl overflow-hidden max-h-[85vh] flex flex-col animate-scale-up"
          >
            {/* Modal Header */}
            <div className="p-4 bg-slate-950/80 border-b border-slate-800 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-extrabold uppercase text-purple-400 tracking-wider">
                  Calorie & Macro Archive
                </span>
                <h3 className="text-lg font-black text-white italic">
                  Daily Nutrition History
                </h3>
              </div>
              <button 
                onClick={() => setShowHistoryModal(false)}
                className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Days List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {(!nutritionLogs || nutritionLogs.length === 0) ? (
                <div className="p-8 text-center text-slate-400 text-sm">
                  No previous day logs saved yet. Log today's meals to begin building your nutritional archive!
                </div>
              ) : (
                nutritionLogs.map((log) => {
                  const dayCals = log.meals.reduce((s, m) => s + (m.calories || 0), 0);
                  const dayP = Math.round(log.meals.reduce((s, m) => s + (m.protein || 0), 0));
                  const dayC = Math.round(log.meals.reduce((s, m) => s + (m.carbs || 0), 0));
                  const dayF = Math.round(log.meals.reduce((s, m) => s + (m.fat || 0), 0));
                  const isCurrent = log.date === selectedDate;
                  const isToday = log.date === todayDateStr;

                  return (
                    <div 
                      key={log.date}
                      onClick={() => {
                        setSelectedDate(log.date);
                        setShowHistoryModal(false);
                      }}
                      className={`p-3.5 rounded-2xl border transition-all cursor-pointer group ${
                        isCurrent 
                          ? 'bg-purple-950/40 border-purple-500/60 shadow-lg' 
                          : 'bg-slate-900 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-bold text-white">
                            {log.date}
                          </span>
                          {isToday && (
                            <span className="px-2 py-0.5 rounded-full bg-purple-500 text-white text-[10px] font-black uppercase">
                              Today
                            </span>
                          )}
                          {isCurrent && !isToday && (
                            <span className="px-2 py-0.5 rounded-full bg-slate-800 text-purple-300 text-[10px] font-bold">
                              Viewing
                            </span>
                          )}
                        </div>

                        <div className="text-right">
                          <span className="font-mono font-black text-sm text-white">
                            {dayCals.toLocaleString()}
                          </span>
                          <span className="text-[10px] text-slate-400 font-bold ml-1">
                            / {calGoal} kcal
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-slate-400 pt-2 border-t border-slate-800/80">
                        <div className="flex items-center gap-3 font-medium">
                          <span className="text-purple-300 font-semibold">{dayP}g P</span>
                          <span>•</span>
                          <span className="text-sky-300 font-semibold">{dayC}g C</span>
                          <span>•</span>
                          <span className="text-emerald-300 font-semibold">{dayF}g F</span>
                        </div>

                        <div className="flex items-center gap-2 text-slate-400">
                          <span>{log.meals.length} meals</span>
                          <span>•</span>
                          <span className="text-cyan-400 font-semibold">{log.waterGlasses || 0} gls</span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-slate-950/80 border-t border-slate-800 flex items-center justify-between">
              <span className="text-xs text-slate-400">
                {nutritionLogs?.length || 0} Daily Records Saved
              </span>
              <button
                onClick={() => setShowHistoryModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
