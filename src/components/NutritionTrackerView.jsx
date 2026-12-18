import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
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
  RotateCcw,
  Edit2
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
import { apiDeleteMeal, apiLogMeal, apiUpdateWater } from '../utils/apiClient';
import { launchSunriseConfetti, showSunriseToast } from '../utils/celebrate';

export default function NutritionTrackerView({
  nutritionToday,
  setNutritionToday,
  nutritionLogs,
  setNutritionLogs,
  userProfile,
  setUserProfile,
  onRecordActivity
}) {
  const todayDateStr = getLocalDateString();
  const [selectedDate, setSelectedDate] = useState(todayDateStr);
  const [showHistoryModal, setShowHistoryModal] = useState(false);

  // Active day log resolution (lookup from nutritionLogs or fallback to nutritionToday/empty)
  const activeDayLog = (nutritionLogs && nutritionLogs.find(l => l.date === selectedDate)) || 
    (selectedDate === todayDateStr 
      ? (nutritionToday || { date: todayDateStr, waterGlasses: 0, meals: [] }) 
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

  // Manual Add / Edit Modal state
  const [showAddMealModal, setShowAddMealModal] = useState(false);
  const [editingMealId, setEditingMealId] = useState(null);
  const [mealName, setMealName] = useState('');
  const [mealCategory, setMealCategory] = useState('Breakfast');
  const [mealCals, setMealCals] = useState('');
  const [mealProtein, setMealProtein] = useState('');
  const [mealCarbs, setMealCarbs] = useState('');
  const [mealFat, setMealFat] = useState('');

  const openAddMealModal = () => {
    setEditingMealId(null);
    setMealName('');
    setMealCategory(targetCategory || 'Breakfast');
    setMealCals('');
    setMealProtein('');
    setMealCarbs('');
    setMealFat('');
    setShowAddMealModal(true);
  };

  const openEditMealModal = (meal) => {
    setEditingMealId(meal.id);
    setMealName(meal.name || '');
    setMealCategory(meal.category || 'Breakfast');
    setMealCals(String(meal.calories ?? ''));
    setMealProtein(String(meal.protein ?? ''));
    setMealCarbs(String(meal.carbs ?? ''));
    setMealFat(String(meal.fat ?? ''));
    setShowAddMealModal(true);
  };

  // Athlete Metabolic Target Advisor Modal
  const [showAdvisor, setShowAdvisor] = useState(false);
  const [advisorGoal, setAdvisorGoal] = useState('cut'); // 'cut', 'bulk', 'maintain'

  useEffect(() => {
    if (!showAdvisor && !showAddMealModal && !showHistoryModal) return;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setShowAdvisor(false);
        setShowAddMealModal(false);
        setShowHistoryModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showAdvisor, showAddMealModal, showHistoryModal]);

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

    const currentLogs = (nutritionLogs || []).filter(Boolean);
    const exists = currentLogs.some(l => l.date === selectedDate);
    const updatedLogs = exists
      ? currentLogs.map(l => l.date === selectedDate ? updatedDay : l)
      : [...currentLogs, updatedDay];
    updatedLogs.sort((a, b) => String(b?.date || '').localeCompare(String(a?.date || '')));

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
    const totalAddedKcal = parsedPreviewItems.reduce((sum, i) => sum + (Number(i.calories) || 0), 0);
    showSunriseToast(`+${totalAddedKcal} kcal logged ⚡`);
    if (totalAddedKcal >= 400) launchSunriseConfetti(18);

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

    newMeals.forEach(m => {
      apiLogMeal({ ...m, date: selectedDate }).catch(() => {});
    });

    if (onRecordActivity) {
      const sumCals = Math.round(newMeals.reduce((s, m) => s + (m.calories || 0), 0));
      const sumProtein = Math.round(newMeals.reduce((s, m) => s + (m.protein || 0), 0));
      onRecordActivity({
        type: 'nutrition',
        date: selectedDate,
        title: `AI Logged ${newMeals.length} ${newMeals.length > 1 ? 'Items' : 'Item'} (${targetCategory})`,
        description: `${sumCals} kcal • ${sumProtein}g Protein`,
        icon: 'Utensils',
        badgeColor: 'lime'
      });
    }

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
    apiUpdateWater(delta, selectedDate, nextWater).catch(() => {});
    if (onRecordActivity) {
      onRecordActivity({
        type: 'water',
        date: selectedDate,
        title: delta > 0 ? 'Logged Water' : 'Adjusted Water Intake',
        description: `${nextWater * glassVolumeMl} ml (${nextWater} glasses)`,
        icon: 'Droplets',
        badgeColor: 'cyan'
      });
    }
  };

  // Manual meal add / edit
  const handleAddManualMeal = (e) => {
    e.preventDefault();
    if (!mealName || !mealCals) return;

    if (editingMealId) {
      const updatedMeals = mealsList.map(m =>
        m.id === editingMealId
          ? {
              ...m,
              name: mealName,
              category: mealCategory,
              calories: parseInt(mealCals, 10) || 0,
              protein: parseInt(mealProtein || 0, 10),
              carbs: parseInt(mealCarbs || 0, 10),
              fat: parseInt(mealFat || 0, 10)
            }
          : m
      );
      updateNutritionState(updatedMeals);
      if (onRecordActivity) {
        onRecordActivity({
          type: 'nutrition',
          date: selectedDate,
          title: `Edited ${mealCategory}: ${mealName}`,
          description: `${parseInt(mealCals, 10) || 0} kcal • ${parseInt(mealProtein || 0, 10)}g P`,
          icon: 'Utensils',
          badgeColor: 'lime'
        });
      }
    } else {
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
      apiLogMeal({ ...newMeal, date: selectedDate }).catch(() => {});

      if (onRecordActivity) {
        onRecordActivity({
          type: 'nutrition',
          date: selectedDate,
          title: `Logged ${newMeal.category}: ${newMeal.name}`,
          description: `${newMeal.calories} kcal • ${newMeal.protein}g P`,
          icon: 'Utensils',
          badgeColor: 'lime'
        });
      }
    }

    setEditingMealId(null);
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
    userProfile.currentWeightKg || userProfile.startingWeightKg || 61.4,
    userProfile.heightCm || 175,
    25,
    'male',
    advisorGoal
  );

  const applyMetabolicTargets = () => {
    setUserProfile(prev => ({
      ...prev,
      dailyCalorieGoal: metabolicStats.targetCalories,
      dailyProteinGoal: metabolicStats.proteinGrams,
      dailyCarbsGoal: metabolicStats.carbGrams,
      dailyFatGoal: metabolicStats.fatGrams
    }));
    if (onRecordActivity) {
      onRecordActivity({
        type: 'nutrition',
        date: todayDateStr,
        title: 'Updated Metabolic Targets',
        description: `${metabolicStats.targetCalories} kcal • ${metabolicStats.proteinGrams}g P • ${metabolicStats.carbGrams}g C • ${metabolicStats.fatGrams}g F`,
        icon: 'Sparkles',
        badgeColor: 'lime'
      });
    }
    setShowAdvisor(false);
    setAddedSuccessAlert(true);
    setTimeout(() => setAddedSuccessAlert(false), 4000);
  };

  // Totals for the AI preview
  const round1 = (v) => Math.round((Number(v) || 0) * 10) / 10;
  const previewTotalCals = Math.round(parsedPreviewItems?.reduce((s, i) => s + (i.calories || 0), 0) || 0);
  const previewTotalProtein = round1(parsedPreviewItems?.reduce((s, i) => s + (i.protein || 0), 0) || 0);
  const previewTotalCarbs = round1(parsedPreviewItems?.reduce((s, i) => s + (i.carbs || 0), 0) || 0);
  const previewTotalFat = round1(parsedPreviewItems?.reduce((s, i) => s + (i.fat || 0), 0) || 0);

  return (
    <div className="space-y-6 pb-12 select-none">
      
      {/* Header and Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-condensed font-black text-[#16151a] tracking-wider uppercase flex items-center gap-2.5">
            <Apple className="w-8 h-8 text-[#ff5a1f]" />
            AI Calorie & Nutrition Engine
          </h1>
          <p className="text-xs text-[#8a8578] mt-0.5 font-sans">
            Say or type what you ate—our AI food engine parses exact amounts, calculates verified USDA calories, and logs your macros instantly.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowAdvisor(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-[#faf5ee] border border-[#efe8dc] hover:border-[#ff5a1f] text-[#4a463d] hover:text-[#ff5a1f] text-xs font-bold transition-colors font-mono"
          >
            <Calculator className="w-3.5 h-3.5 text-[#ff5a1f]" /> Target Advisor
          </button>
          <button
            onClick={openAddMealModal}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-[#faf5ee] border border-[#efe8dc] hover:border-[#ff5a1f] text-[#ff5a1f] text-xs font-bold transition-colors font-mono"
          >
            <Plus className="w-3.5 h-3.5 text-[#ff5a1f]" /> Manual Entry
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* INTERACTIVE DATE NAVIGATOR & PAST LOGS ACCESS */}
      {/* ========================================================================= */}
      <div className="p-3.5 rounded-2xl bg-white border border-[#efe8dc] shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center justify-between sm:justify-start gap-2">
          <button
            onClick={handlePrevDay}
            className="p-2 rounded-xl bg-white hover:bg-[#faf5ee] border border-[#efe8dc] text-[#4a463d] hover:text-[#16151a] transition-colors"
            title="Previous Day"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="relative flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-white border border-[#efe8dc]">
            <Calendar className="w-4 h-4 text-[#ff5a1f]" />
            <span className="text-xs sm:text-sm font-condensed font-black text-[#16151a] uppercase tracking-wider">
              {formatDateLabel(selectedDate)}
            </span>
            <span className="text-[11px] font-mono text-[#8a8578]">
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
                ? 'opacity-30 cursor-not-allowed bg-white border border-[#efe8dc] text-[#8a8578]'
                : 'bg-white hover:bg-[#faf5ee] border border-[#efe8dc] text-[#4a463d] hover:text-[#16151a]'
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
              className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white hover:bg-[#faf5ee] border border-[#efe8dc] text-[#ff5a1f] text-xs font-mono font-bold transition-colors"
            >
              <RotateCcw className="w-3 h-3" /> Jump to Today
            </button>
          )}

          <button
            onClick={() => setShowHistoryModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white hover:bg-[#faf5ee] text-[#4a463d] hover:text-[#16151a] border border-[#efe8dc] hover:border-[#ff5a1f] text-xs font-mono font-bold transition-all shadow-sm"
          >
            <History className="w-3.5 h-3.5 text-[#ff5a1f]" />
            <span>Past Days Logbook</span>
          </button>
        </div>
      </div>

      {/* Historical Log Indicator Banner */}
      {selectedDate !== todayDateStr && (
        <div className="p-3.5 rounded-2xl bg-white border border-[#ff5a1f]/40 flex items-center justify-between gap-2 text-xs animate-fade-in shadow-lg">
          <div className="flex items-center gap-2 text-[#4a463d]">
            <Clock className="w-4 h-4 text-[#ff5a1f] shrink-0" />
            <span>
              Viewing historical log for <strong className="text-[#16151a] font-mono">{selectedDate}</strong>. Any meal additions or edits will be saved to this date.
            </span>
          </div>
          <button
            onClick={() => setSelectedDate(todayDateStr)}
            className="px-3 py-1 rounded-lg bg-[#ff5a1f] hover:bg-[#e84b12] text-white font-condensed font-black text-xs uppercase shrink-0"
          >
            Back to Today
          </button>
        </div>
      )}

      {/* ========================================================================= */}
      {/* AI SMART FOOD PARSER CARD */}
      {/* ========================================================================= */}
      <div className="p-6 rounded-3xl bg-white border border-[#efe8dc] shadow-2xl relative overflow-hidden">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-[#ff5a1f]/15 border border-[#ff5a1f]/30 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-[#ff5a1f]" />
            </div>
            <span className="text-xs font-condensed font-black uppercase tracking-wider text-[#ff5a1f]">
              AI Natural Language & Voice Calorie Tracker
            </span>
          </div>
          <span className="text-[11px] font-mono text-[#8a8578] hidden sm:block">
            Verified USDA Nutrition Science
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
              placeholder="e.g. 3 eggs, 2 toast"
              className="w-full pl-4 pr-12 py-3.5 rounded-2xl bg-white border border-[#efe8dc] text-[#16151a] placeholder-slate-500 text-sm font-medium focus:border-[#ff5a1f] focus:outline-none shadow-inner"
            />
            
            {/* Voice Dictation Button */}
            <button
              type="button"
              aria-label={isListening ? 'Stop voice dictation' : 'Speak your meal'}
              onClick={toggleSpeechRecognition}
              className={`absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-xl transition-all ${
                isListening 
                  ? 'bg-rose-500 text-white animate-pulse' 
                  : 'text-[#8a8578] hover:text-[#ff5a1f] hover:bg-[#faf5ee]'
              }`}
              title={isListening ? "Listening... click to stop" : "Speak your meal (Voice Dictation)"}
            >
              {isListening ? <Mic className="w-4 h-4 animate-bounce" /> : <Mic className="w-4 h-4" />}
            </button>
          </div>

          <button
            type="button"
            aria-label="Calculate calories from food description"
            onClick={() => handleAnalyzeSentence()}
            className="px-5 py-3.5 rounded-2xl bg-[#ff5a1f] hover:bg-[#e84b12] text-white font-condensed font-black text-sm uppercase tracking-wider shadow-lg shadow-[#ff5a1f]/25 transition-all flex items-center gap-2 hover:scale-[1.02] shrink-0"
          >
            <Sparkles className="w-4 h-4 text-white" />
            <span className="hidden sm:inline">Calculate Calories</span>
          </button>
        </div>

        {isListening && (
          <div className="mt-2 text-xs font-semibold text-rose-400 flex items-center gap-1.5 animate-pulse">
            <span className="w-2 h-2 rounded-full bg-rose-500"></span> Listening to your voice... Speak naturally now.
          </div>
        )}

        {speechError && (
          <div className="mt-2 text-xs font-semibold text-amber-600">
            {speechError}
          </div>
        )}

        {/* Quick Suggestion Chips */}
        <div className="mt-3.5 flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-[#8a8578] font-bold shrink-0 text-[11px] uppercase tracking-wider font-mono mr-1">Try:</span>
          {examplePrompts.map((prompt, i) => (
            <button
              key={i}
              onClick={() => {
                setNaturalInput(prompt);
                handleAnalyzeSentence(prompt);
              }}
              className="px-2.5 py-1 rounded-xl bg-white hover:bg-[#faf5ee] text-[#4a463d] hover:text-[#16151a] border border-[#efe8dc] text-[11px] transition-colors font-mono text-left"
            >
              {prompt.length > 34 ? `${prompt.slice(0, 34).trim()}…` : prompt}
            </button>
          ))}
        </div>

        {/* AI PARSED BREAKDOWN PREVIEW */}
        {parsedPreviewItems && (
          <div className="mt-6 pt-5 border-t border-[#efe8dc] animate-fade-in">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 gap-2">
              <div>
                <h3 className="font-condensed font-black uppercase tracking-wider text-[#16151a] text-base flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-[#ff5a1f]" />
                  AI Nutritional Analysis Breakdown
                </h3>
                <p className="text-xs text-[#8a8578]">
                  Identified {parsedPreviewItems.length} items. Review real calories and macros before logging:
                </p>
              </div>

              {/* Meal category select */}
              <div className="flex items-center gap-2">
                <span className="text-xs text-[#8a8578] font-bold font-mono">Log As:</span>
                <select
                  value={targetCategory}
                  onChange={(e) => setTargetCategory(e.target.value)}
                  className="px-3 py-1.5 rounded-xl bg-white border border-[#efe8dc] text-[#16151a] text-xs font-bold focus:border-[#ff5a1f] focus:outline-none"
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
                  className="p-3.5 rounded-2xl bg-white border border-[#efe8dc] flex items-center justify-between shadow-md"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="font-bold text-[#16151a] text-sm">{item.name}</h4>
                      <span className="px-2 py-0.5 rounded bg-white text-[10px] font-mono text-[#ff5a1f] font-bold border border-[#efe8dc]">
                        {item.amount}
                      </span>
                    </div>
                    <div className="text-xs text-[#8a8578] mt-1 flex items-center gap-2.5 font-mono">
                      <span className="text-[#16151a] font-bold">{item.calories} kcal</span>
                      <span>•</span>
                      <span className="text-[#ff5a1f]">{item.protein}g Protein</span>
                      <span>•</span>
                      <span className="text-[#4a463d]">{item.carbs}g Carbs</span>
                      <span>•</span>
                      <span className="text-[#8a8578]">{item.fat}g Fat</span>
                    </div>
                  </div>

                  <button
                    onClick={() => handleRemovePreviewItem(item.id)}
                    className="p-1 text-[#8a8578] hover:text-rose-400 transition-colors"
                    title="Remove item"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            {/* Total Summary & Confirm Action */}
            <div className="mt-4 p-4 rounded-2xl bg-white border border-[#efe8dc] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-6 text-sm">
                <div>
                  <div className="text-[10px] font-mono font-bold text-[#8a8578] uppercase">Total Real Calories</div>
                  <div className="text-3xl font-condensed font-black text-[#ff5a1f]">{previewTotalCals} kcal</div>
                </div>
                <div className="h-8 w-px bg-[#faf5ee]"></div>
                <div className="flex items-center gap-4 text-xs font-mono">
                  <div>
                    <span className="text-[#8a8578] block text-[10px] uppercase font-bold">Protein</span>
                    <span className="text-[#ff5a1f] font-bold text-base">{previewTotalProtein}g</span>
                  </div>
                  <div>
                    <span className="text-[#8a8578] block text-[10px] uppercase font-bold">Carbs</span>
                    <span className="text-[#16151a] font-bold text-base">{previewTotalCarbs}g</span>
                  </div>
                  <div>
                    <span className="text-[#8a8578] block text-[10px] uppercase font-bold">Fat</span>
                    <span className="text-[#8a8578] font-bold text-base">{previewTotalFat}g</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setParsedPreviewItems(null)}
                  className="px-4 py-2 rounded-xl bg-white hover:bg-[#faf5ee] text-[#8a8578] hover:text-[#16151a] border border-[#efe8dc] font-semibold text-xs transition-colors"
                >
                  Discard
                </button>
                <button
                  onClick={handleConfirmAddAIItems}
                  className="px-5 py-2.5 rounded-xl bg-[#ff5a1f] hover:bg-[#e84b12] text-white font-condensed font-black text-xs sm:text-sm uppercase tracking-wider shadow-lg shadow-[#ff5a1f]/25 transition-all flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4 stroke-[3]" /> Add All to Today's {targetCategory}
                </button>
              </div>
            </div>

          </div>
        )}

        {addedSuccessAlert && (
          <div className="mt-4 p-3.5 rounded-2xl bg-[#ff5a1f]/15 border border-[#ff5a1f]/40 text-[#ff5a1f] text-xs font-bold flex items-center gap-2 animate-bounce-short">
            <CheckCircle2 className="w-4 h-4" /> Successfully calculated and added to your daily calorie tracker!
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* MACRONUTRIENT & CALORIE PROGRESS CARDS */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        
        {/* Calories Ring / Card */}
        <div className="p-5 rounded-3xl bg-white border border-[#efe8dc] shadow-xl flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#8a8578]">Calories Consumed</span>
              <Flame className="w-4 h-4 text-[#ff5a1f]" />
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-4xl font-condensed font-black text-[#16151a]">{totalCals.toLocaleString()}</span>
              <span className="text-xs font-mono font-bold text-[#8a8578]">/ {calGoal} kcal</span>
            </div>
            <div className="mt-2 text-xs font-mono font-bold">
              {calGoal - totalCals >= 0 ? (
                <span className="text-[#ff5a1f]">{(calGoal - totalCals).toLocaleString()} kcal remaining</span>
              ) : (
                <span className="text-rose-400">{(totalCals - calGoal).toLocaleString()} kcal over budget</span>
              )}
            </div>
          </div>
          <div className="w-full bg-white border border-[#efe8dc]/50 h-2 rounded-full overflow-hidden mt-4">
            <div className="bg-[#ff5a1f] h-full rounded-full transition-all" style={{ width: `${calPct}%` }}></div>
          </div>
        </div>

        {/* Protein */}
        <div className="p-5 rounded-3xl bg-white border border-[#efe8dc] shadow-xl flex flex-col justify-between">
          <div>
            <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#ff5a1f] mb-1">Protein Target</div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-4xl font-condensed font-black text-[#16151a]">{totalProtein}</span>
              <span className="text-xs font-mono font-bold text-[#8a8578]">/ {proteinGoal}g</span>
            </div>
            <div className="mt-2 text-xs font-mono text-[#8a8578]">{proteinPct}% of muscle target</div>
          </div>
          <div className="w-full bg-white border border-[#efe8dc]/50 h-2 rounded-full overflow-hidden mt-4">
            <div className="bg-[#ff5a1f] h-full rounded-full transition-all" style={{ width: `${proteinPct}%` }}></div>
          </div>
        </div>

        {/* Carbs */}
        <div className="p-5 rounded-3xl bg-white border border-[#efe8dc] shadow-xl flex flex-col justify-between">
          <div>
            <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#4a463d] mb-1">Carbohydrates</div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-4xl font-condensed font-black text-[#16151a]">{totalCarbs}</span>
              <span className="text-xs font-mono font-bold text-[#8a8578]">/ {carbsGoal}g</span>
            </div>
            <div className="mt-2 text-xs font-mono text-[#8a8578]">{carbsPct}% of energy fuel</div>
          </div>
          <div className="w-full bg-white border border-[#efe8dc]/50 h-2 rounded-full overflow-hidden mt-4">
            <div className="bg-white/80 h-full rounded-full transition-all" style={{ width: `${carbsPct}%` }}></div>
          </div>
        </div>

        {/* Fat */}
        <div className="p-5 rounded-3xl bg-white border border-[#efe8dc] shadow-xl flex flex-col justify-between">
          <div>
            <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#8a8578] mb-1">Healthy Fats</div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-4xl font-condensed font-black text-[#16151a]">{totalFat}</span>
              <span className="text-xs font-mono font-bold text-[#8a8578]">/ {fatGoal}g</span>
            </div>
            <div className="mt-2 text-xs font-mono text-[#8a8578]">{fatPct}% of hormonal limit</div>
          </div>
          <div className="w-full bg-white border border-[#efe8dc]/50 h-2 rounded-full overflow-hidden mt-4">
            <div className="bg-[#8e95a5] h-full rounded-full transition-all" style={{ width: `${fatPct}%` }}></div>
          </div>
        </div>

      </div>

      {/* ========================================================================= */}
      {/* HYDRATION STATION */}
      {/* ========================================================================= */}
      <div className="p-6 rounded-3xl bg-white border border-[#efe8dc] shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-[#efe8dc] gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white border border-[#efe8dc] flex items-center justify-center">
              <Droplets className="w-5 h-5 text-[#ff5a1f]" />
            </div>
            <div>
              <h3 className="font-condensed font-black uppercase text-[#16151a] tracking-wide text-lg">Hydration Station</h3>
              <p className="text-xs text-[#8a8578]">Water intake directly supports nutrient delivery and strength endurance</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-2xl font-condensed font-black text-[#ff5a1f]">
              {(totalWaterMl / 1000).toFixed(2)}L <span className="text-xs font-mono font-normal text-[#8a8578]">/ {(waterGoalMl / 1000).toFixed(1)}L Goal</span>
            </span>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => handleAddWater(-1)}
                className="w-8 h-8 rounded-xl bg-white hover:bg-[#faf5ee] border border-[#efe8dc] text-[#4a463d] font-mono font-bold text-sm transition-colors"
              >
                -
              </button>
              <button
                onClick={() => handleAddWater(1)}
                className="px-3.5 py-1.5 rounded-xl bg-[#ff5a1f] hover:bg-[#e84b12] text-white font-condensed font-black uppercase tracking-wider text-xs shadow-md shadow-[#ff5a1f]/20 flex items-center gap-1 transition-all"
              >
                <Plus className="w-3.5 h-3.5 stroke-[3]" /> 250 ml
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
                    ? 'bg-[#ff5a1f]/15 border-[#ff5a1f]/60 text-[#ff5a1f] shadow-md shadow-[#ff5a1f]/10 scale-105'
                    : 'bg-white border-[#efe8dc] text-zinc-600 hover:border-zinc-500'
                }`}
                title={`Glass ${i + 1} (250ml)`}
              >
                <Droplets className={`w-4 h-4 ${isFull ? 'fill-[#ff5a1f] text-[#ff5a1f]' : ''}`} />
                <span className="text-[9px] font-mono font-bold mt-1">{i + 1}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* TODAY'S MEAL LOG (Categorized) */}
      {/* ========================================================================= */}
      <div className="rounded-3xl bg-white border border-[#efe8dc] shadow-xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#efe8dc] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h3 className="font-condensed font-black uppercase text-[#16151a] tracking-wider text-lg">
              {selectedDate === todayDateStr ? "Today's Meals Log" : `${selectedDate} Meals Log`}
            </h3>
            {selectedDate === todayDateStr && (
              <span className="px-2 py-0.5 rounded-full bg-[#ff5a1f]/15 border border-[#ff5a1f]/40 text-[#ff5a1f] text-[10px] font-mono font-bold">
                Live
              </span>
            )}
          </div>
          <span className="text-xs text-[#8a8578] font-mono font-bold">
            {mealsList.length === 1 ? '1 Item Logged' : `${mealsList.length} Items Logged`}
          </span>
        </div>

        {mealsList.length === 0 ? (
          <div className="py-12 text-center text-[#8a8578] text-sm">
            {selectedDate === todayDateStr 
              ? "No meals logged today yet. Type what you ate above to start tracking!"
              : `No meals recorded for ${selectedDate}.`}
          </div>
        ) : (
          <div className="divide-y divide-[#efe8dc]">
            {mealsList.map((meal) => (
              <div key={meal.id} className="p-4 flex items-center justify-between hover:bg-[#faf5ee] transition-colors">
                <div>
                  <div className="flex items-center flex-wrap gap-1.5 sm:gap-2">
                    <span className="px-2 py-0.5 rounded-lg bg-white border border-[#efe8dc] text-[10px] font-mono font-bold text-[#4a463d] uppercase shrink-0">
                      {meal.category}
                    </span>
                    <h4 className="font-bold text-[#16151a] text-sm">{meal.name}</h4>
                    {meal.time && (
                      <span className="text-[10px] font-mono text-[#ff5a1f] bg-[#ff5a1f]/10 border border-[#ff5a1f]/30 px-1.5 py-0.5 rounded-md whitespace-nowrap shrink-0">
                        {meal.time}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-[#8a8578] mt-1 flex items-center gap-3 font-mono">
                    <span className="text-[#16151a] font-bold">{meal.calories} kcal</span>
                    <span>•</span>
                    <span className="text-[#ff5a1f]">{meal.protein}g Protein</span>
                    <span>•</span>
                    <span className="text-[#4a463d]">{meal.carbs}g Carbs</span>
                    <span>•</span>
                    <span className="text-[#8a8578]">{meal.fat}g Fat</span>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => openEditMealModal(meal)}
                    className="text-[#8a8578] hover:text-[#ff5a1f] p-1.5 rounded-lg hover:bg-white transition-colors"
                    title="Edit meal"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDeleteMeal(meal.id)}
                    className="text-[#8a8578] hover:text-rose-400 p-1.5 rounded-lg hover:bg-white transition-colors"
                    title="Delete meal"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* METABOLIC TARGET ADVISOR MODAL */}
      {/* ========================================================================= */}
      {showAdvisor && (typeof document !== 'undefined' ? createPortal(
        <div onClick={() => setShowAdvisor(false)} className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-[#16151a]/70 backdrop-blur-sm animate-fade-in">
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-lg bg-white border border-[#efe8dc] rounded-3xl p-6 shadow-2xl relative max-h-[85dvh] overflow-y-auto no-scrollbar">
            <h2 className="text-xl font-condensed font-black uppercase text-[#16151a] tracking-wider mb-2 flex items-center gap-2">
              <Calculator className="w-5 h-5 text-[#ff5a1f]" />
              Smart Metabolic Target Advisor
            </h2>
            <p className="text-xs text-[#8a8578] mb-4">
              Calculated using the clinical Mifflin-St Jeor equation based on your body metrics.
            </p>

            {/* Goal Toggle */}
            <div className="flex bg-white border border-[#efe8dc] p-1 rounded-2xl mb-4 gap-1">
              {[
                { id: 'cut', label: 'Fat Loss (Cut -500 kcal)' },
                { id: 'maintain', label: 'Maintain (TDEE)' },
                { id: 'bulk', label: 'Lean Bulk (+300 kcal)' }
              ].map(g => (
                <button
                  key={g.id}
                  onClick={() => setAdvisorGoal(g.id)}
                  className={`flex-1 py-2 rounded-xl text-xs font-condensed font-black uppercase tracking-wider transition-all ${
                    advisorGoal === g.id
                      ? 'bg-[#ff5a1f] text-white shadow-md'
                      : 'text-[#8a8578] hover:text-[#16151a] hover:bg-[#faf5ee]'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>

            {/* Calculated Values Card */}
            <div className="p-4 rounded-2xl bg-white border border-[#efe8dc] space-y-3 mb-4 font-mono">
              <div className="flex justify-between text-xs text-[#8a8578]">
                <span>Basal Metabolic Rate (BMR):</span>
                <span className="text-[#16151a] font-bold">{metabolicStats.bmr} kcal/day</span>
              </div>
              <div className="flex justify-between text-xs text-[#8a8578]">
                <span>Maintenance Energy (TDEE):</span>
                <span className="text-[#16151a] font-bold">{metabolicStats.tdee} kcal/day</span>
              </div>
              <div className="pt-2 border-t border-[#efe8dc] flex justify-between items-center text-sm">
                <span className="text-[#ff5a1f] font-bold">Recommended Calorie Target:</span>
                <span className="text-[#ff5a1f] font-condensed font-black text-2xl">{metabolicStats.targetCalories} kcal</span>
              </div>
              <div className="flex justify-between text-xs text-[#4a463d] pt-2 border-t border-[#efe8dc]">
                <span>Protein: <strong className="text-[#ff5a1f]">{metabolicStats.proteinGrams}g</strong></span>
                <span>Carbs: <strong className="text-[#16151a]">{metabolicStats.carbGrams}g</strong></span>
                <span>Fats: <strong className="text-[#8a8578]">{metabolicStats.fatGrams}g</strong></span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#efe8dc]">
              <button
                type="button"
                onClick={() => setShowAdvisor(false)}
                className="px-4 py-2 rounded-xl bg-white border border-[#efe8dc] text-[#4a463d] hover:text-[#16151a] text-xs font-bold transition-colors"
              >
                Close
              </button>
              <button
                type="button"
                onClick={applyMetabolicTargets}
                className="px-5 py-2.5 rounded-xl bg-[#ff5a1f] hover:bg-[#e84b12] text-white font-condensed font-black uppercase tracking-wider text-xs shadow-md shadow-[#ff5a1f]/25 transition-all"
              >
                Apply These Targets
              </button>
            </div>
          </div>
        </div>,
        document.body
      ) : null)}

      {/* ========================================================================= */}
      {/* MANUAL ADD MEAL MODAL */}
      {/* ========================================================================= */}
      {showAddMealModal && (typeof document !== 'undefined' ? createPortal(
        <div onClick={() => setShowAddMealModal(false)} className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-[#16151a]/70 backdrop-blur-sm animate-fade-in">
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-white border border-[#efe8dc] rounded-3xl p-6 shadow-2xl max-h-[85dvh] overflow-y-auto no-scrollbar">
            <h2 className="text-xl font-condensed font-black uppercase text-[#16151a] tracking-wider mb-4 flex items-center gap-2">
              {editingMealId ? <Edit2 className="w-5 h-5 text-[#ff5a1f]" /> : <Plus className="w-5 h-5 text-[#ff5a1f]" />}
              {editingMealId ? 'Edit Meal Entry' : 'Manual Meal Entry'}
            </h2>

            <form onSubmit={handleAddManualMeal} className="space-y-4">
              <div>
                <label className="block text-xs font-mono font-bold uppercase text-[#8a8578] mb-1">Meal Name</label>
                <input
                  type="text"
                  placeholder="e.g. 150g Sirloin Steak with Asparagus"
                  value={mealName}
                  onChange={(e) => setMealName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#efe8dc] text-[#16151a] text-sm focus:border-[#ff5a1f] focus:outline-none"
                  required
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-xs font-mono font-bold uppercase text-[#8a8578] mb-1">Category</label>
                <select
                  value={mealCategory}
                  onChange={(e) => setMealCategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#efe8dc] text-[#16151a] text-sm focus:border-[#ff5a1f] focus:outline-none"
                >
                  <option value="Breakfast">Breakfast</option>
                  <option value="Lunch">Lunch</option>
                  <option value="Dinner">Dinner</option>
                  <option value="Snacks">Snacks / Pre-Workout</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-mono font-bold text-[#8a8578] mb-1">Calories (kcal)</label>
                  <input
                    type="number"
                    placeholder="e.g. 450"
                    value={mealCals}
                    onChange={(e) => setMealCals(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#efe8dc] text-[#16151a] font-mono text-sm focus:border-[#ff5a1f] focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono font-bold text-[#8a8578] mb-1">Protein (g)</label>
                  <input
                    type="number"
                    placeholder="e.g. 40"
                    value={mealProtein}
                    onChange={(e) => setMealProtein(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#efe8dc] text-[#16151a] font-mono text-sm focus:border-[#ff5a1f] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono font-bold text-[#8a8578] mb-1">Carbs (g)</label>
                  <input
                    type="number"
                    placeholder="e.g. 25"
                    value={mealCarbs}
                    onChange={(e) => setMealCarbs(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#efe8dc] text-[#16151a] font-mono text-sm focus:border-[#ff5a1f] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono font-bold text-[#8a8578] mb-1">Fats (g)</label>
                  <input
                    type="number"
                    placeholder="e.g. 15"
                    value={mealFat}
                    onChange={(e) => setMealFat(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#efe8dc] text-[#16151a] font-mono text-sm focus:border-[#ff5a1f] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#efe8dc]">
                <button
                  type="button"
                  onClick={() => {
                    setEditingMealId(null);
                    setShowAddMealModal(false);
                  }}
                  className="px-4 py-2 rounded-xl bg-white border border-[#efe8dc] text-[#4a463d] hover:text-[#16151a] font-semibold text-sm transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#ff5a1f] hover:bg-[#e84b12] text-white font-condensed font-black uppercase tracking-wider text-sm shadow-md shadow-[#ff5a1f]/25 transition-all"
                >
                  {editingMealId ? 'Update Meal' : 'Save Meal'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      ) : null)}

      {/* ========================================================================= */}
      {/* HISTORICAL DAYS NUTRITION LOGBOOK MODAL */}
      {/* ========================================================================= */}
      {showHistoryModal && (typeof document !== 'undefined' ? createPortal(
        <div
          onClick={() => setShowHistoryModal(false)}
          className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-4 bg-[#16151a]/70 backdrop-blur-sm animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white border border-[#efe8dc] rounded-3xl shadow-2xl overflow-hidden max-h-[85dvh] flex flex-col animate-scale-up"
          >
            {/* Modal Header */}
            <div className="p-4 bg-white border-b border-[#efe8dc] flex items-center justify-between">
              <div>
                <span className="text-[10px] font-mono font-bold uppercase text-[#ff5a1f] tracking-wider">
                  Calorie & Macro Archive
                </span>
                <h3 className="text-lg font-condensed font-black text-[#16151a] uppercase tracking-wider">
                  Daily Nutrition History
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close nutrition history"
                onClick={() => setShowHistoryModal(false)}
                className="w-8 h-8 rounded-full bg-white hover:bg-[#faf5ee] border border-[#efe8dc] text-[#4a463d] hover:text-[#16151a] flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Days List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {(!nutritionLogs || nutritionLogs.length === 0) ? (
                <div className="p-8 text-center text-[#8a8578] text-sm">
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
                          ? 'bg-white border-[#ff5a1f]/60 shadow-lg' 
                          : 'bg-[#faf5ee] border-[#efe8dc] hover:border-[#ff5a1f]/40'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-bold text-[#16151a]">
                            {log.date}
                          </span>
                          {isToday && (
                            <span className="px-2 py-0.5 rounded-full bg-[#ff5a1f] text-white text-[10px] font-condensed font-black uppercase">
                              Today
                            </span>
                          )}
                          {isCurrent && !isToday && (
                            <span className="px-2 py-0.5 rounded-full bg-white border border-[#efe8dc] text-[#ff5a1f] text-[10px] font-mono font-bold">
                              Viewing
                            </span>
                          )}
                        </div>

                        <div className="text-right">
                          <span className="font-condensed font-black text-lg text-[#16151a]">
                            {dayCals.toLocaleString()}
                          </span>
                          <span className="text-[10px] font-mono text-[#8a8578] font-bold ml-1">
                            / {calGoal} kcal
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-[#8a8578] pt-2 border-t border-[#efe8dc]">
                        <div className="flex items-center gap-3 font-mono">
                          <span className="text-[#ff5a1f] font-bold">{dayP}g P</span>
                          <span>•</span>
                          <span className="text-[#4a463d] font-bold">{dayC}g C</span>
                          <span>•</span>
                          <span className="text-[#8a8578] font-bold">{dayF}g F</span>
                        </div>

                        <div className="flex items-center gap-2 text-[#8a8578] font-mono">
                          <span>{log.meals.length} meals</span>
                          <span>•</span>
                          <span className="text-[#ff5a1f] font-bold">{log.waterGlasses || 0} gls</span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-white border-t border-[#efe8dc] flex items-center justify-between">
              <span className="text-xs text-[#8a8578] font-mono">
                {nutritionLogs?.length || 0} Daily Records Saved
              </span>
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                className="px-4 py-2 rounded-xl bg-white hover:bg-[#faf5ee] border border-[#efe8dc] text-[#16151a] text-xs font-bold transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>,
        document.body
      ) : null)}

    </div>
  );
}
