// Utility functions for FitPulse Gym Tracker

export function kgToLbs(kg) {
  return Number((kg * 2.20462).toFixed(1));
}

export function lbsToKg(lbs) {
  return Number((lbs / 2.20462).toFixed(1));
}

export function cmToInches(cm) {
  return Number((cm / 2.54).toFixed(1));
}

export function inchesToCm(inches) {
  return Number((inches * 2.54).toFixed(1));
}

export function calculateBMI(weightKg, heightCm) {
  if (!weightKg || !heightCm) return { bmi: 0, category: 'Unknown', color: 'text-gray-400' };
  const heightM = heightCm / 100;
  const bmi = Number((weightKg / (heightM * heightM)).toFixed(1));

  let category = 'Normal weight';
  let color = 'text-emerald-400';

  if (bmi < 18.5) {
    category = 'Underweight';
    color = 'text-amber-400';
  } else if (bmi >= 25 && bmi < 29.9) {
    category = 'Overweight / Muscular';
    color = 'text-cyan-400';
  } else if (bmi >= 30) {
    category = 'High Body Mass';
    color = 'text-rose-400';
  }

  return { bmi, category, color };
}

// Brzycki formula for estimated 1-Rep Max
export function calculate1RM(weight, reps) {
  if (!weight || !reps || reps <= 0) return 0;
  if (reps === 1) return weight;
  // Brzycki: Weight / (1.0278 - (0.0278 * Reps))
  const oneRM = weight / (1.0278 - (0.0278 * Math.min(reps, 15)));
  return Math.round(oneRM * 2) / 2; // round to nearest 0.5kg
}

// Calculate rolling 7-day moving average to filter daily water weight noise
export function calculateMovingAverage(logs, windowSize = 7) {
  const sorted = [...logs].sort((a, b) => new Date(a.date) - new Date(b.date));
  return sorted.map((entry, index) => {
    const start = Math.max(0, index - windowSize + 1);
    const windowSlice = sorted.slice(start, index + 1);
    const avg = windowSlice.reduce((sum, item) => sum + item.weightKg, 0) / windowSlice.length;
    return {
      ...entry,
      movingAvgKg: Number(avg.toFixed(2))
    };
  });
}

// Compress and resize user uploaded photos to clean base64 data URLs
export function processUploadedImage(file, maxWidth = 800, quality = 0.8) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target.result;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = (err) => reject(err);
    };
    reader.onerror = (err) => reject(err);
  });
}

// Sound chime for timer completion using Web Audio API (zero external audio files needed!)
export function playBeepSound(frequency = 880, duration = 0.25) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(frequency, ctx.currentTime);
    
    // Quick ramp up and down to prevent clicking
    gain.gain.setValueAtTime(0.01, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch (e) {
    console.warn('Audio not allowed yet without user interaction', e);
  }
}
