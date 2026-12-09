const CONFETTI_COLORS = ['#ff5a1f', '#ffd23f', '#0e9f8f', '#16151a'];

export function launchSunriseConfetti(count = 28) {
  if (typeof document === 'undefined') return;
  for (let i = 0; i < count; i += 1) {
    const piece = document.createElement('div');
    piece.className = 'sunrise-conf';
    const duration = (1.2 + Math.random() * 1.2).toFixed(2);
    const spin = Math.round(Math.random() * 720 - 360);
    piece.style.left = `${Math.round(Math.random() * 100)}vw`;
    piece.style.top = '-20px';
    piece.style.background = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
    piece.style.setProperty('--t', `${duration}s`);
    piece.style.setProperty('--r', `${spin}deg`);
    piece.style.transform = `rotate(${Math.round(Math.random() * 360)}deg)`;
    piece.style.borderRadius = `${i % 3 ? 50 : 2}px`;
    document.body.appendChild(piece);
    setTimeout(() => {
      piece.remove();
    }, 2600);
  }
}

export function showSunriseToast(message) {
  if (typeof document === 'undefined' || !message) return;
  document.querySelectorAll('.sunrise-toast').forEach((el) => el.remove());
  const toast = document.createElement('div');
  toast.className = 'sunrise-toast';
  toast.textContent = message;
  document.body.appendChild(toast);
  setTimeout(() => {
    toast.remove();
  }, 2400);
}
