# ⚡ FitPulse - Elite Gym Workout & Body Tracker

A modern, high-performance web application designed for serious athletes to track **daily bodyweight**, **physique progress photos**, **live workout sessions**, **progressive overload**, **tape measurements**, and **nutrition**.

Built with **React**, **Vite**, and **Tailwind CSS**.

---

## 🚀 Key Features

### 1. ⚖️ Daily Weight & Body Composition
- **Daily Weigh-Ins**: Log daily morning weight with body fat percentage, mood/energy rating, and notes.
- **7-Day Moving Average**: Automatic smoothing trendline to filter out daily water weight fluctuations.
- **Interactive SVG Chart**: Interactive progression curve with target goal reference line, hover tooltips, and customizable time ranges (7D, 30D, 90D, All).
- **Target Goal & Rate of Change**: Real-time progress bar, weekly pace calculation (+/- kg per week), and BMI calculator.
- **CSV Export**: One-click download of your entire weight log history.

### 2. 📸 Body Image & Physique Check-Ins
- **Progress Photo Gallery**: Log check-in photos with date, weight at check-in, pose category (*Front Relaxed, Front Flexed, Side Profile, Back Spread, Back Flexed, Legs*), and notes.
- **Interactive Before & After Split Slider**: Smooth split scrubber allowing you to slide between any two check-in dates to reveal physical changes in real-time.
- **Side-by-Side Dual View**: Instant comparison cards with days-between and weight delta calculations.
- **Local Optimization**: Uploaded images are compressed to high-efficiency data URLs and stored securely in local browser storage.

### 3. 🏋️‍♂️ Gym Workouts & Live Session Tracker
- **Live Workout Mode**:
  - Live elapsed workout stopwatch.
  - Set logger: Set #, previous reference weights, weight, reps, RPE (Rate of Perceived Exertion), and set type (*Warm-up, Working, Drop set, Failure*).
  - Checkmark completion with auto-rest timer trigger.
  - **PR Detection Engine**: Automatically detects when you hit a new Personal Record (1RM or max weight/reps) on any lift, triggering a celebratory alert!
- **Pre-Built Routines**: Push, Pull, Legs, Upper Body, and Custom templates.
- **Exercise Library**: 50+ built-in exercises categorized by muscle groups (*Chest, Back, Legs, Shoulders, Arms, Core, Cardio*).
- **PR Hall of Fame**: Tracks all-time personal records and estimated 1-Rep Max (1RM) using the Brzycki scientific power formula.
- **Workout Logbook**: History of all completed sessions with total volume moved (tonnage) and duration.

### 4. ⏱️ Floating Rest Timer
- Persistent countdown timer accessible from any screen with audible chime and visual alerts.
- Quick preset buttons (30s, 60s, 90s, 2m, 3m), +15s adjustment, pause, and reset.

### 5. 📏 Body Circumference & Measurements
- Track key anatomical sites: Chest, Shoulders, Waist, Hips, Left/Right Biceps, Left/Right Thighs, Calves, and Neck.
- Interactive anatomical human body SVG map highlighting measured zones.
- Metric (cm) and Imperial (inches) toggle.

### 6. 🧠 AI Smart Food & Real Calorie Engine
- **Natural Language Food Parsing**: Simply type or speak what you ate (e.g. *"I ate 3 boiled eggs, 2 slices whole wheat bread with 1 tbsp peanut butter and a banana"*).
- **Real Calorie & Macro Calculation**: Automatically extracts quantities and computes verified USDA calories, protein (g), carbs (g), fats (g), and dietary fiber.
- **Voice Dictation**: Tap the microphone icon and speak your meals directly into the app using the Web Speech API.
- **Metabolic Target Advisor**: Calculates real Basal Metabolic Rate (BMR) and Total Daily Energy Expenditure (TDEE) with Mifflin-St Jeor equation for Cut (-500 kcal), Lean Bulk (+300 kcal), or Maintenance.
- **Hydration Station**: Interactive water glasses with liquid progress bar and customizable daily hydration target.

### 7. 📊 Consistency Engine & Heatmap
- 365-Day GitHub-style activity contribution heatmap.
- Muscle group volume balance distribution.
- Daily consistency streak counter with flame badge.

### 8. 💾 Data Persistence & Backup
- Automatic local storage synchronization.
- JSON backup export and import.
- **"Load 30-Day Elite Demo Data"** button to immediately explore the app with realistic data.

---

## 🛠️ Tech Stack

- **Framework**: React 18 + Vite 5
- **Styling**: Tailwind CSS
- **Icons**: Lucide React
- **Audio**: Web Audio API (native zero-dependency chimes)
- **State Management**: Reactive React Hooks with persistent browser storage

---

## 💻 Running on Localhost

### Prerequisites
- Node.js (v18+)
- npm or pnpm

### Quick Start
```bash
# 1. Clone repository
git clone https://github.com/ShauryaKharb2025/fitpulse-gym-tracker.git
cd fitpulse-gym-tracker

# 2. Install dependencies
npm install

# 3. Start development server
npm run dev
```

Open your browser and navigate to:
```
http://localhost:5173
```

---

## 📄 License
MIT License. Built for peak performance.
