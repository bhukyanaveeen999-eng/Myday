import React from 'react';
import { motion } from 'framer-motion';
import { CalendarDays, CheckSquare, FileText } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EASE_EXPO, SPRING_GENTLE, StaggerItem, StaggerList } from './MotionPrimitives';

export const AuthFrame: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="auth-screen">
    <aside className="auth-story" aria-label="About MyDay">
      <motion.div
        className="auth-orb auth-orb-1"
        aria-hidden="true"
        animate={{ y: [0, -18, 0], x: [0, 12, 0], scale: [1, 1.06, 1] }}
        transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        className="auth-orb auth-orb-2"
        aria-hidden="true"
        animate={{ y: [0, 16, 0], x: [0, -14, 0], scale: [1, 1.08, 1] }}
        transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut' }}
      />

      <Link className="brand-link" to="/login" aria-label="MyDay sign in" style={{ position: 'relative', zIndex: 1 }}>
        <motion.span
          className="brand-symbol"
          initial={{ scale: 0.8, rotate: -10, opacity: 0 }}
          animate={{ scale: 1, rotate: 0, opacity: 1 }}
          transition={SPRING_GENTLE}
        >
          <svg width={18} height={18} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="3" y="4" width="18" height="17" rx="4" stroke="currentColor" strokeWidth="2.1" />
            <path d="M8 2.5V5.5M16 2.5V5.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
            <path d="M8.5 13.5L11 16L16 10.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </motion.span>
        <span className="brand-copy">MyDay</span>
      </Link>

      <motion.div
        className="auth-story-copy"
        style={{ position: 'relative', zIndex: 1 }}
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: EASE_EXPO }}
      >
        <div className="eyebrow">Personal productivity</div>
        <h2>Stay on top of your tasks, schedule, and notes.</h2>
        <p>A fast, focused workspace built to keep your daily priorities clear and synced across devices.</p>
        <StaggerList className="auth-highlights">
          <StaggerItem className="auth-highlight"><CheckSquare /><span>Prioritized tasks with instant search &amp; filters</span></StaggerItem>
          <StaggerItem className="auth-highlight"><CalendarDays /><span>Clean monthly calendar &amp; daily agenda view</span></StaggerItem>
          <StaggerItem className="auth-highlight"><FileText /><span>Auto-saved notes with local draft recovery</span></StaggerItem>
        </StaggerList>
      </motion.div>

      <div className="auth-story-foot" style={{ position: 'relative', zIndex: 1 }}>MyDay Workspace</div>
    </aside>

    <main className="auth-panel">
      <motion.div
        className="auth-card"
        initial={{ opacity: 0, y: 16, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.42, ease: EASE_EXPO }}
      >
        <Link className="auth-mobile-brand" to="/login">
          <span className="brand-symbol">
            <svg width={16} height={16} viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect x="3" y="4" width="18" height="17" rx="4" stroke="currentColor" strokeWidth="2.1" />
              <path d="M8 2.5V5.5M16 2.5V5.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
              <path d="M8.5 13.5L11 16L16 10.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          MyDay
        </Link>
        {children}
      </motion.div>
    </main>
  </div>
);
