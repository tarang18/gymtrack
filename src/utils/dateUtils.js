// Real-Time Date & Timing Synchronization Utilities for GymTrack

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * Returns YYYY-MM-DD in the user's local timezone (safe against UTC rollover)
 */
export function getLocalDateString(d = new Date()) {
  const dateObj = typeof d === 'string' ? new Date(d) : d;
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, '0');
  const day = String(dateObj.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns formatted local date e.g. "Tuesday, Nov 24, 2026"
 */
export function getFormattedDate(d = new Date(), options = {}) {
  const dateObj = typeof d === 'string' ? new Date(d) : d;
  return dateObj.toLocaleDateString('en-US', {
    weekday: options.weekday || 'long',
    month: options.month || 'short',
    day: 'numeric',
    year: 'numeric'
  });
}

/**
 * Returns formatted local time string e.g. "3:35 PM" or "3:35:10 PM"
 */
export function getFormattedTime(d = new Date(), showSeconds = false) {
  const dateObj = typeof d === 'string' ? new Date(d) : d;
  return dateObj.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    ...(showSeconds ? { second: '2-digit' } : {})
  });
}

/**
 * Returns 3-letter abbreviation of current day: "Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"
 */
export function getTodayDayKey(d = new Date()) {
  const dateObj = typeof d === 'string' ? new Date(d) : d;
  return DAY_NAMES[dateObj.getDay()];
}

/**
 * Automatically updates weeklySplit items so that today's actual day is marked isToday: true
 */
export function syncWeeklySplitWithRealDate(split, d = new Date()) {
  if (!Array.isArray(split)) return split;
  const todayKey = getTodayDayKey(d);
  return split.map(item => ({
    ...item,
    isToday: item.day === todayKey,
    status: item.day === todayKey ? 'active' : item.focus === 'Rest' ? 'rest' : 'upcoming'
  }));
}

/**
 * Returns human-friendly relative timestamp
 */
export function formatRelativeTimestamp(isoString) {
  if (!isoString) return '';
  try {
    const d = new Date(isoString);
    const now = new Date();
    const isToday = d.toDateString() === now.toDateString();
    
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    const isYesterday = d.toDateString() === yesterday.toDateString();

    const timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    if (isToday) return `Today at ${timeStr}`;
    if (isYesterday) return `Yesterday at ${timeStr}`;
    return `${d.toLocaleDateString([], { month: 'short', day: 'numeric' })} at ${timeStr}`;
  } catch {
    return isoString;
  }
}
