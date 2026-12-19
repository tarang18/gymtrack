import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Flame, Dumbbell, Droplets, TrendingUp } from 'lucide-react';
import { useAppTheme } from '../utils/theme';

export const FLUTTER_SPRING = {
  type: 'spring',
  stiffness: 460,
  damping: 32,
  mass: 0.75
};

export const FLUTTER_BOUNCE = {
  type: 'spring',
  stiffness: 500,
  damping: 26
};

export function AnimatedCounter({ value = 0, duration = 650, suffix = '', decimals = 0, className = '' }) {
  const numericTarget = Number(value) || 0;
  const [displayVal, setDisplayVal] = useState(numericTarget);
  const fromRef = useRef(0);

  useEffect(() => {
    const startVal = fromRef.current;
    let rafId = 0;
    const start = performance.now();
    const step = (now) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 4);
      const current = startVal + (numericTarget - startVal) * eased;
      fromRef.current = current;
      setDisplayVal(decimals > 0 ? Number(current.toFixed(decimals)) : Math.round(current));
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        fromRef.current = numericTarget;
      }
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [numericTarget, duration, decimals]);

  return (
    <span className={className}>
      {displayVal.toLocaleString('en-US', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals
      })}
      {suffix}
    </span>
  );
}

export function FlutterScreen({ children, className = '', screenKey }) {
  return (
    <motion.div
      key={screenKey}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function FlutterCard({
  children,
  className = '',
  interactive = false,
  accent = '',
  onClick,
  delay = 0,
  ...props
}) {
  const isTappable = Boolean(onClick) || Boolean(interactive);
  const accentRing =
    accent === 'coral'
      ? 'hover:border-[#ff5a1f]/50 hover:shadow-[0_14px_30px_rgba(255,90,31,0.14)]'
      : accent === 'teal'
      ? 'hover:border-[#0e9f8f]/50 hover:shadow-[0_14px_30px_rgba(14,159,143,0.14)]'
      : accent === 'gold'
      ? 'hover:border-[#ffd23f]/65 hover:shadow-[0_14px_30px_rgba(255,210,63,0.16)]'
      : accent === 'emerald'
      ? 'hover:border-[#1DB954]/50 hover:shadow-[0_14px_30px_rgba(29,185,84,0.16)]'
      : onClick
      ? 'hover:border-[#ff5a1f]/45 hover:shadow-[0_12px_28px_rgba(255,90,31,0.12)]'
      : '';
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, delay: Math.min(delay, 0.08), ease: [0.22, 1, 0.36, 1] }}
      whileHover={isTappable ? { y: -2, scale: 1.01 } : { y: -1 }}
      whileTap={isTappable ? { scale: 0.985 } : { scale: 0.996 }}
      onClick={onClick}
      className={`flutter-card relative overflow-hidden transition-all ${
        onClick ? 'cursor-pointer' : ''
      } ${accentRing} ${className}`}
      {...props}
    >
      {children}
    </motion.div>
  );
}

export function InteractiveIconButton({
  children,
  className = '',
  onClick,
  title,
  type = 'button',
  ...props
}) {
  return (
    <motion.button
      type={type}
      title={title}
      onClick={onClick}
      whileHover={{ scale: 1.06, rotate: -1.5 }}
      whileTap={{ scale: 0.91 }}
      transition={FLUTTER_BOUNCE}
      className={`relative select-none touch-manipulation ${className}`}
      {...props}
    >
      {children}
    </motion.button>
  );
}

export function AnimatedTribeLogo({ size = 'md', onClick }) {
  const { isDark } = useAppTheme();
  const iconDim = size === 'lg' ? 'w-7 h-7' : 'w-6 h-6';
  const boxDim = size === 'lg' ? 'w-10 h-10 rounded-2xl' : 'w-8 h-8 rounded-xl';

  return (
    <motion.div
      onClick={onClick}
      whileTap={{ scale: 0.93 }}
      transition={FLUTTER_BOUNCE}
      className={`flex items-center justify-center ${boxDim} cursor-pointer shrink-0 select-none overflow-hidden transition-colors ${
        isDark
          ? 'bg-gradient-to-br from-[#1d2230] to-[#12151e] border border-[#ff5a1f]/45 shadow-[0_3px_0_#07080b,0_0_14px_rgba(255,90,31,0.22)]'
          : 'bg-gradient-to-br from-[#ff7438] via-[#ff5a1f] to-[#d4430f] shadow-[0_3px_0_#c73f0e]'
      }`}
    >
      <svg className={iconDim} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        {/* Rising Solar Horizon Arc */}
        <path
          d="M14 48 A18 18 0 0 1 50 48 Z"
          fill={isDark ? '#ff5a1f' : '#ffd23f'}
          fillOpacity={isDark ? '0.92' : '0.95'}
        />
        {/* Crisp Geometric TRIBE Bolt-T Crest */}
        <path
          d="M17 17 H47 L43.5 25 H34 L27.5 47 H19 L25.5 25 H17 Z"
          fill={isDark ? '#ffd23f' : '#ffffff'}
        />
      </svg>
    </motion.div>
  );
}

export function GoogleGLogo({ className = 'w-5 h-5' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.22 1.16-3.24 0-5.99-2.19-6.97-5.14H1.02v3.14C3.03 21.14 7.19 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.03 14.01c-.25-.73-.39-1.51-.39-2.31s.14-1.58.39-2.31V6.25H1.02A11.98 11.98 0 0 0 0 11.7c0 1.94.46 3.77 1.02 5.45l4.01-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.19 0 3.03 2.86 1.02 6.85l4.01 3.14C6.01 6.94 8.76 4.75 12 4.75Z"
      />
    </svg>
  );
}

export function AnimatedProgressRing({
  progress = 0,
  size = 64,
  strokeWidth = 5.5,
  color = '#ff5a1f',
  trackColor = '#efe8dc',
  children
}) {
  const clamped = Math.max(0, Math.min(100, Number(progress) || 0));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const targetOffset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90 overflow-visible">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          style={clamped > 0 ? { filter: `drop-shadow(0 0 5px ${color}40)` } : undefined}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: targetOffset }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        {children}
      </div>
    </div>
  );
}

export function AnimatedFlameIcon({ className = 'w-4 h-4', active = true }) {
  return (
    <motion.span
      className="inline-flex items-center justify-center"
      animate={active ? { scale: [1, 1.08, 1] } : { scale: 1 }}
      transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
    >
      <Flame className={className} />
    </motion.span>
  );
}

export function AnimatedDropletIcon({ className = 'w-4 h-4', triggerKey = 0 }) {
  return (
    <motion.span
      key={triggerKey}
      className="inline-flex items-center justify-center"
      initial={triggerKey > 0 ? { scale: 1.3, y: -2 } : false}
      animate={{ scale: 1, y: 0 }}
      transition={FLUTTER_BOUNCE}
    >
      <Droplets className={className} />
    </motion.span>
  );
}

export function AnimatedDumbbellIcon({ className = 'w-4 h-4', active = false }) {
  return (
    <motion.span
      className="inline-flex items-center justify-center"
      animate={active ? { rotate: [-6, 6, 0] } : {}}
      transition={active ? { duration: 1.6, repeat: Infinity, repeatDelay: 1.5 } : undefined}
    >
      <Dumbbell className={className} />
    </motion.span>
  );
}

export function AnimatedSparkIcon({ className = 'w-4 h-4' }) {
  return <TrendingUp className={className} />;
}

export function SpringPillTabs({
  tabs,
  activeId,
  onChange,
  layoutId = 'springTabPill',
  className = ''
}) {
  return (
    <div
      className={`relative flex items-center gap-1 p-1.5 rounded-full bg-white border border-[#efe8dc] shadow-[0_4px_16px_rgba(22,21,26,0.06)] ${className}`}
    >
      {tabs.map((tab) => {
        const isActive = activeId === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            className={`relative flex-1 py-2 px-3 rounded-full text-xs font-bold transition-colors z-10 ${
              isActive ? 'text-white' : 'text-[#8a8578] hover:text-[#16151a]'
            }`}
          >
            {isActive && (
              <motion.span
                layoutId={layoutId}
                transition={FLUTTER_SPRING}
                className="absolute inset-0 rounded-full bg-[#ff5a1f] shadow-[0_2px_0_#c73f0e] -z-10"
              />
            )}
            <span className="relative z-10">{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function FlutterBottomSheet({ isOpen, onClose, children, maxWidth = 'max-w-md' }) {
  const sheet = (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={(e) => {
            if (e.target === e.currentTarget && onClose) onClose();
          }}
          className="fixed inset-0 z-[90] bg-[#16151a]/65 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
        >
          <motion.div
            initial={{ y: 44, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 36, opacity: 0 }}
            transition={FLUTTER_SPRING}
            className={`w-full ${maxWidth} bg-white border border-[#efe8dc] text-[#16151a] rounded-t-[28px] sm:rounded-3xl shadow-2xl overflow-hidden max-h-[90dvh] flex flex-col`}
          >
            <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0">
              <div className="w-10 h-1 rounded-full bg-[#e8e0d2]" />
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
  return typeof document !== 'undefined' ? createPortal(sheet, document.body) : sheet;
}
