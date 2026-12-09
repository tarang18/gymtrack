import React from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Flame, Dumbbell, Droplets, TrendingUp } from 'lucide-react';

export const FLUTTER_SPRING = {
  type: 'spring',
  stiffness: 380,
  damping: 32,
  mass: 0.85
};

export const FLUTTER_BOUNCE = {
  type: 'spring',
  stiffness: 460,
  damping: 26
};

export function FlutterScreen({ children, className = '', screenKey }) {
  return (
    <motion.div
      key={screenKey}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transformTemplate={({ y }) => (y === 0 || y === '0px' || y === undefined ? 'none' : `translateY(${y})`)}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function FlutterCard({
  children,
  className = '',
  interactive = true,
  onClick,
  delay = 0,
  ...props
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, delay, ease: [0.22, 1, 0.36, 1] }}
      whileTap={interactive ? { scale: 0.985 } : undefined}
      onClick={onClick}
      className={`flutter-card relative overflow-hidden rounded-3xl ${
        onClick ? 'cursor-pointer' : ''
      } ${className}`}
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
      whileHover={{ scale: 1.04 }}
      whileTap={{ scale: 0.92 }}
      transition={FLUTTER_BOUNCE}
      className={`relative select-none touch-manipulation ${className}`}
      {...props}
    >
      {children}
    </motion.button>
  );
}

export function AnimatedTribeLogo({ size = 'md', onClick }) {
  const iconDim = size === 'lg' ? 'w-6 h-6' : 'w-4 h-4';
  const boxDim = size === 'lg' ? 'w-10 h-10 rounded-2xl' : 'w-8 h-8 rounded-xl';

  return (
    <motion.div
      onClick={onClick}
      whileTap={{ scale: 0.93 }}
      transition={FLUTTER_BOUNCE}
      className={`flex items-center justify-center ${boxDim} bg-[#C8F135] text-black cursor-pointer shrink-0 select-none`}
    >
      <svg className={iconDim} viewBox="0 0 24 24" fill="currentColor">
        <path d="M5 4h14l-6.2 16H8.8l4.4-12H5V4z" />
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
  color = '#C8F135',
  trackColor = 'rgba(255,255,255,0.08)',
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
      className={`relative flex items-center gap-1 p-1 rounded-2xl bg-[#14161A] border border-white/[0.07] ${className}`}
    >
      {tabs.map((tab) => {
        const isActive = activeId === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            className={`relative flex-1 py-2 px-3 rounded-xl text-xs font-semibold transition-colors z-10 ${
              isActive ? 'text-black' : 'text-slate-400 hover:text-white'
            }`}
          >
            {isActive && (
              <motion.span
                layoutId={layoutId}
                transition={FLUTTER_SPRING}
                className="absolute inset-0 rounded-xl bg-[#C8F135] -z-10"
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
          className="fixed inset-0 z-[80] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
        >
          <motion.div
            initial={{ y: 44, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 36, opacity: 0 }}
            transition={FLUTTER_SPRING}
            className={`w-full ${maxWidth} bg-[#14161A] border border-white/[0.08] rounded-t-[28px] sm:rounded-3xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col`}
          >
            <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0">
              <div className="w-10 h-1 rounded-full bg-white/15" />
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
  return typeof document !== 'undefined' ? createPortal(sheet, document.body) : sheet;
}
