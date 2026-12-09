import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Flame, Dumbbell, Droplets, Sparkles } from 'lucide-react';

export const FLUTTER_SPRING = {
  type: 'spring',
  stiffness: 420,
  damping: 34,
  mass: 0.85
};

export const FLUTTER_BOUNCE = {
  type: 'spring',
  stiffness: 520,
  damping: 22
};

export function FlutterScreen({ children, className = '', screenKey }) {
  return (
    <motion.div
      key={screenKey}
      initial={{ opacity: 0, y: 12, scale: 0.99 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -8, scale: 0.99 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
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
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, delay, ease: [0.22, 1, 0.36, 1] }}
      whileTap={interactive ? { scale: 0.985 } : undefined}
      onClick={onClick}
      className={`flutter-card relative overflow-hidden rounded-[26px] ${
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
  active = false,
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
      whileHover={{ scale: 1.06 }}
      whileTap={{ scale: 0.9 }}
      transition={FLUTTER_BOUNCE}
      className={`relative select-none touch-manipulation ${className}`}
      {...props}
    >
      {active && (
        <motion.span
          layoutId="iconActiveGlow"
          className="absolute inset-0 rounded-inherit bg-[#ccff00]/10 pointer-events-none"
        />
      )}
      {children}
    </motion.button>
  );
}

export function AnimatedTribeLogo({ size = 'md', onClick }) {
  const iconDim = size === 'lg' ? 'w-7 h-7' : 'w-5 h-5';
  const boxDim = size === 'lg' ? 'w-11 h-11 rounded-2xl' : 'w-8 h-8 rounded-xl';

  return (
    <motion.div
      onClick={onClick}
      whileHover={{ scale: 1.07, rotate: -3 }}
      whileTap={{ scale: 0.92, rotate: 4 }}
      transition={FLUTTER_BOUNCE}
      className={`relative flex items-center justify-center ${boxDim} bg-gradient-to-br from-[#ccff00]/25 via-[#ccff00]/10 to-cyan-500/15 border border-[#ccff00]/40 shadow-[0_0_18px_rgba(204,255,0,0.2)] cursor-pointer shrink-0 select-none`}
    >
      <motion.svg
        className={`${iconDim} text-[#ccff00] drop-shadow-[0_0_8px_rgba(204,255,0,0.55)]`}
        viewBox="0 0 24 24"
        fill="currentColor"
        initial={{ pathLength: 0.8, opacity: 0.9 }}
        animate={{ opacity: 1, scale: [1, 1.05, 1] }}
        transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
      >
        <path d="M4 4h16l-7 16h-4l5-12H4V4z" />
      </motion.svg>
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
  color = '#ccff00',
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
          transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
          style={{
            filter: `drop-shadow(0 0 6px ${color}66)`
          }}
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
      animate={
        active
          ? { scale: [1, 1.14, 0.98, 1.08, 1], rotate: [0, -4, 3, 0] }
          : { scale: 1 }
      }
      transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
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
      initial={triggerKey > 0 ? { scale: 1.35, y: -3 } : false}
      animate={{ scale: 1, y: 0 }}
      transition={FLUTTER_BOUNCE}
    >
      <Droplets className={className} />
    </motion.span>
  );
}

export function AnimatedDumbbellIcon({ className = 'w-5 h-5', active = false }) {
  return (
    <motion.span
      className="inline-flex items-center justify-center"
      animate={active ? { rotate: [-8, 8, -5, 0], scale: [1, 1.1, 1] } : {}}
      transition={active ? { duration: 1.8, repeat: Infinity, repeatDelay: 1.2 } : undefined}
    >
      <Dumbbell className={className} />
    </motion.span>
  );
}

export function AnimatedSparkIcon({ className = 'w-4 h-4' }) {
  return (
    <motion.span
      className="inline-flex items-center justify-center"
      animate={{ rotate: [0, 10, -8, 0], scale: [1, 1.12, 1] }}
      transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
    >
      <Sparkles className={className} />
    </motion.span>
  );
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
      className={`relative flex items-center gap-1 p-1 rounded-2xl bg-[#11131b]/95 border border-white/[0.08] shadow-inner ${className}`}
    >
      {tabs.map((tab) => {
        const isActive = activeId === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            className={`relative flex-1 py-2 px-3 rounded-xl text-xs font-condensed font-black uppercase tracking-wider transition-colors z-10 ${
              isActive ? 'text-black' : 'text-slate-400 hover:text-white'
            }`}
          >
            {isActive && (
              <motion.span
                layoutId={layoutId}
                transition={FLUTTER_SPRING}
                className="absolute inset-0 rounded-xl bg-[#ccff00] shadow-[0_4px_16px_rgba(204,255,0,0.3)] -z-10"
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
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={(e) => {
            if (e.target === e.currentTarget && onClose) onClose();
          }}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center sm:p-4"
        >
          <motion.div
            initial={{ y: 48, opacity: 0, scale: 0.97 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 40, opacity: 0, scale: 0.97 }}
            transition={FLUTTER_SPRING}
            className={`w-full ${maxWidth} bg-[#0d0f16] border border-white/[0.09] rounded-t-[30px] sm:rounded-[28px] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col`}
          >
            <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0">
              <div className="w-10 h-1 rounded-full bg-white/20" />
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
