import React, { useEffect, useState } from 'react';
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type HTMLMotionProps,
  type Variants,
} from 'framer-motion';
import confetti from 'canvas-confetti';

export const SPRING_SNAPPY = { type: 'spring' as const, stiffness: 440, damping: 32, mass: 0.8 };
export const SPRING_GENTLE = { type: 'spring' as const, stiffness: 280, damping: 26, mass: 0.9 };
export const EASE_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

export function useIsMobile(breakpoint = 700): boolean {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia(`(max-width: ${breakpoint}px)`).matches : false
  );

  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${breakpoint}px)`);
    const onChange = (event: MediaQueryListEvent) => setIsMobile(event.matches);
    setIsMobile(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [breakpoint]);

  return isMobile;
}

export const staggerContainerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.055,
      delayChildren: 0.03,
    },
  },
};

export const staggerItemVariants: Variants = {
  hidden: { opacity: 0, y: 12, scale: 0.985 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.36, ease: EASE_EXPO },
  },
};

export const AnimatedPage: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = '',
}) => {
  const reduced = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.16, ease: EASE_EXPO }}
    >
      {children}
    </motion.div>
  );
};

export const StaggerList: React.FC<HTMLMotionProps<'div'>> = ({ children, ...props }) => (
  <motion.div
    variants={staggerContainerVariants}
    initial="hidden"
    animate="visible"
    {...props}
  >
    {children}
  </motion.div>
);

export const StaggerItem: React.FC<HTMLMotionProps<'div'>> = ({ children, ...props }) => (
  <motion.div variants={staggerItemVariants} {...props}>
    {children}
  </motion.div>
);

export const AnimatedNumber: React.FC<{ value: number; suffix?: string }> = ({ value, suffix = '' }) => {
  const reduced = useReducedMotion();
  const motionVal = useMotionValue(0);
  const rounded = useTransform(motionVal, (latest) => `${Math.round(latest)}${suffix}`);

  useEffect(() => {
    if (reduced) {
      motionVal.set(value);
      return;
    }
    const controls = animate(motionVal, value, {
      duration: 0.35,
      ease: EASE_EXPO,
    });
    return () => controls.stop();
  }, [value, reduced, motionVal]);

  return <motion.span>{rounded}</motion.span>;
};

interface AnimatedModalProps {
  isOpen: boolean;
  onClose: () => void;
  disabled?: boolean;
  className?: string;
  maxWidth?: number;
  role?: 'dialog' | 'alertdialog';
  ariaLabelledBy?: string;
  ariaDescribedBy?: string;
  children: React.ReactNode;
}

export const AnimatedModal: React.FC<AnimatedModalProps> = ({
  isOpen,
  onClose,
  disabled = false,
  className = 'editor-modal',
  maxWidth,
  role = 'dialog',
  ariaLabelledBy,
  ariaDescribedBy,
  children,
}) => {
  const isMobile = useIsMobile();
  const reduced = useReducedMotion();

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="modal-scrim"
          role="presentation"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onKeyDown={(event) => {
            if (event.key === 'Escape' && !disabled) onClose();
          }}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !disabled) onClose();
          }}
        >
          <motion.section
            className={className}
            style={maxWidth ? { maxWidth } : undefined}
            role={role}
            aria-modal="true"
            aria-labelledby={ariaLabelledBy}
            aria-describedby={ariaDescribedBy}
            initial={
              reduced
                ? { opacity: 0 }
                : isMobile
                  ? { opacity: 0, y: 72 }
                  : { opacity: 0, y: 16, scale: 0.96 }
            }
            animate={
              reduced
                ? { opacity: 1 }
                : isMobile
                  ? { opacity: 1, y: 0 }
                  : { opacity: 1, y: 0, scale: 1 }
            }
            exit={
              reduced
                ? { opacity: 0 }
                : isMobile
                  ? { opacity: 0, y: 64 }
                  : { opacity: 0, y: 10, scale: 0.97 }
            }
            transition={SPRING_SNAPPY}
          >
            {isMobile && <div className="mobile-sheet-handle" aria-hidden="true" />}
            {children}
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export function celebrateTaskComplete(target?: HTMLElement | null): void {
  if (typeof window === 'undefined') return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  let origin = { x: 0.5, y: 0.55 };
  if (target) {
    const rect = target.getBoundingClientRect();
    origin = {
      x: Math.min(0.95, Math.max(0.05, (rect.left + rect.width / 2) / window.innerWidth)),
      y: Math.min(0.95, Math.max(0.05, (rect.top + rect.height / 2) / window.innerHeight)),
    };
  }

  void confetti({
    particleCount: 28,
    spread: 58,
    startVelocity: 24,
    gravity: 0.95,
    scalar: 0.78,
    ticks: 110,
    origin,
    colors: ['#2563eb', '#10b981', '#f59e0b', '#60a5fa', '#34d399'],
    disableForReducedMotion: true,
  });
}
