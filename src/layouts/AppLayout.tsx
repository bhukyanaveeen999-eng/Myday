import React, { Suspense, lazy, useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate, useOutlet } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, CalendarDays, CheckSquare, FileText, LayoutDashboard, LogOut, Settings } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useDynamicToasts } from '../context/ToastContext';
import { useSupabaseConnection } from '../hooks/useSupabaseConnection';
import { useTaskReminders } from '../hooks/useTaskReminders';
import { taskService } from '../services/taskService';
import { AnimatedPage, SPRING_SNAPPY } from '../components/MotionPrimitives';

const WelcomeIntro3D = lazy(() =>
  import('../components/WelcomeIntro3D').then((m) => ({ default: m.WelcomeIntro3D }))
);

const navItems = [
  { name: 'Overview', to: '/dashboard', icon: LayoutDashboard },
  { name: 'Tasks', to: '/tasks', icon: CheckSquare },
  { name: 'Calendar', to: '/calendar', icon: CalendarDays },
  { name: 'Notes', to: '/notes', icon: FileText },
  { name: 'Settings', to: '/settings', icon: Settings },
];

const routeNames: Record<string, string> = {
  '/dashboard': 'Overview',
  '/tasks': 'Tasks',
  '/calendar': 'Calendar',
  '/notes': 'Notes',
  '/settings': 'Settings',
};

const BrandMark: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect x="3" y="4" width="18" height="17" rx="4" stroke="currentColor" strokeWidth="2.1" />
    <path d="M8 2.5V5.5M16 2.5V5.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
    <path d="M8.5 13.5L11 16L16 10.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const AppLayout: React.FC = () => {
  const { user, signOut } = useAuth();
  const { showPendingReminder } = useDynamicToasts();
  const navigate = useNavigate();
  const location = useLocation();
  const outlet = useOutlet();
  const connection = useSupabaseConnection();
  useTaskReminders(user?.id);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const [notifPermission, setNotifPermission] = useState<string>(() =>
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission
  );
  const [introDone, setIntroDone] = useState(false);
  const email = user?.email ?? 'MyDay member';
  const initial = email.charAt(0).toUpperCase();
  const firstName = String(user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'there').split(/[ ._-]/)[0];

  const handleIntroComplete = () => {
    setIntroDone(true);
  };

  useEffect(() => {
    if (!introDone || !user?.id) return;
    let active = true;

    const checkPending = async () => {
      try {
        const pending = await taskService.getTasks('pending');
        if (active && pending.length > 0) {
          showPendingReminder(pending);
        }
      } catch {
        // Ignore transient network errors for background nudge
      }
    };

    const initialTimer = window.setTimeout(() => void checkPending(), 4500);
    const intervalId = window.setInterval(() => void checkPending(), 10 * 60 * 1000);

    return () => {
      active = false;
      window.clearTimeout(initialTimer);
      window.clearInterval(intervalId);
    };
  }, [introDone, user?.id, showPendingReminder]);

  const handleLogout = async () => {
    setSignOutError(null);
    try {
      await signOut();
      navigate('/login', { replace: true });
    } catch (error) {
      setSignOutError(error instanceof Error ? error.message : 'Could not sign out. Please try again.');
    }
  };

  return (
    <div className="app-shell">
      {!introDone && (
        <Suspense fallback={null}>
          <WelcomeIntro3D userName={firstName} onComplete={handleIntroComplete} />
        </Suspense>
      )}
      <AnimatePresence>
        {(!connection.isConfigured || connection.isReachable === false) && (
          <motion.div
            className="connection-banner"
            role="status"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22 }}
          >
            {!connection.isConfigured
              ? 'Connect Supabase in your local environment to sync tasks and notes.'
              : `Connection check: ${connection.error || 'Could not reach Supabase.'}`}
          </motion.div>
        )}
      </AnimatePresence>

      <aside className="app-sidebar" aria-label="Main sidebar">
        <NavLink to="/dashboard" className="brand-link" aria-label="MyDay home">
          <motion.span
            className="brand-symbol"
            whileHover={{ rotate: -6, scale: 1.06 }}
            whileTap={{ scale: 0.94 }}
            transition={SPRING_SNAPPY}
          >
            <BrandMark size={18} />
          </motion.span>
          <span>
            <span className="brand-copy">MyDay</span>
            <span className="brand-subtitle">Personal workspace</span>
          </span>
        </NavLink>

        <div className="nav-caption">Workspace</div>
        <nav className="primary-nav" aria-label="Primary navigation">
          {navItems.map(({ name, to, icon: Icon }) => {
            const isActive = location.pathname === to || (to === '/dashboard' && location.pathname === '/');
            return (
              <NavLink key={to} to={to} className={isActive ? 'active' : ''}>
                {isActive && (
                  <motion.span
                    layoutId="sidebar-active-pill"
                    className="sidebar-active-pill"
                    transition={SPRING_SNAPPY}
                  />
                )}
                <motion.span
                  className="nav-item-inner"
                  whileHover={{ x: 2 }}
                  whileTap={{ scale: 0.97 }}
                  transition={{ duration: 0.14 }}
                >
                  <Icon aria-hidden="true" />
                  <span>{name}</span>
                </motion.span>
              </NavLink>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <motion.span
            className="user-avatar"
            aria-hidden="true"
            whileHover={{ scale: 1.06 }}
            transition={SPRING_SNAPPY}
          >
            {initial}
          </motion.span>
          <div className="user-meta">
            <strong title={email}>{email}</strong>
            <span>Signed in</span>
          </div>
          <motion.button
            className="icon-button"
            type="button"
            onClick={handleLogout}
            aria-label="Sign out"
            title="Sign out"
            whileHover={{ scale: 1.08 }}
            whileTap={{ scale: 0.92 }}
            transition={SPRING_SNAPPY}
          >
            <LogOut />
          </motion.button>
        </div>
      </aside>

      <div className="app-main">
        <header className="app-topbar">
          <span className="mobile-brand">
            <motion.span
              className="brand-symbol"
              whileTap={{ scale: 0.92, rotate: -6 }}
              transition={SPRING_SNAPPY}
            >
              <BrandMark size={15} />
            </motion.span>
            MyDay
          </span>
          <span className="topbar-title">
            {routeNames[location.pathname] || 'Workspace'}
          </span>
          <div className="topbar-right">
            {notifPermission === 'default' && (
              <button
                type="button"
                className="button-secondary"
                style={{ minHeight: 30, padding: '0 10px', fontSize: 12 }}
                onClick={async () => {
                  try {
                    const res = await Notification.requestPermission();
                    setNotifPermission(res);
                  } catch {
                    // ignore
                  }
                }}
              >
                🔔 Enable pop-ups
              </button>
            )}
            <span className="topbar-date">
              {new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date())}
            </span>
            <motion.div whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.9 }} transition={SPRING_SNAPPY}>
              <NavLink
                to="/settings"
                className="icon-button"
                aria-label="Notification and reminder settings"
                title="Reminder settings"
              >
                <Bell />
              </NavLink>
            </motion.div>
          </div>
        </header>

        {signOutError && <div className="connection-banner" role="alert">{signOutError}</div>}

        <main className="app-content" key={user?.id}>
          {outlet && (
            <AnimatedPage key={location.pathname}>
              {outlet}
            </AnimatedPage>
          )}
        </main>
      </div>

      <nav className="mobile-nav" aria-label="Primary navigation">
        {navItems.map(({ name, to, icon: Icon }) => {
          const isActive = location.pathname === to || (to === '/dashboard' && location.pathname === '/');
          return (
            <NavLink key={to} to={to} aria-label={name} className={isActive ? 'active' : ''}>
              {isActive && (
                <motion.span
                  layoutId="mobile-active-pill"
                  className="mobile-active-pill"
                  transition={SPRING_SNAPPY}
                />
              )}
              <motion.span
                className="mobile-nav-inner"
                whileTap={{ scale: 0.88 }}
                animate={isActive ? { y: -1 } : { y: 0 }}
                transition={SPRING_SNAPPY}
              >
                <Icon aria-hidden="true" />
                <span>{name}</span>
              </motion.span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
};
