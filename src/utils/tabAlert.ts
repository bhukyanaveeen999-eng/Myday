const ALERT_ICON_RED =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#ef4444"/><path d="M12 6v7M12 16.5v.5" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/></svg>'
  );

const ALERT_ICON_INDIGO =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#4f46e5"/><path d="M12 6v7M12 16.5v.5" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/></svg>'
  );

let blinkIntervalId: number | null = null;
let originalTitle: string | null = null;
let originalFavicon: string | null = null;

function getFaviconLink(): HTMLLinkElement | null {
  if (typeof document === 'undefined') return null;
  return document.querySelector<HTMLLinkElement>('link[rel="icon"]');
}

export function startTabBlink(taskTitle: string): void {
  if (typeof document === 'undefined') return;
  stopTabBlink();

  originalTitle = document.title;
  const link = getFaviconLink();
  if (link) {
    originalFavicon = link.getAttribute('href');
  }

  let tick = false;
  const update = () => {
    tick = !tick;
    document.title = tick
      ? `🔴 ⏰ ${taskTitle} — DUE NOW!`
      : `🔔 WORK NEEDED! — MyDay`;
    if (link) {
      link.setAttribute('href', tick ? ALERT_ICON_RED : ALERT_ICON_INDIGO);
    }
  };

  update();
  blinkIntervalId = window.setInterval(update, 700);
}

export function stopTabBlink(): void {
  if (typeof document === 'undefined') return;
  if (blinkIntervalId !== null) {
    window.clearInterval(blinkIntervalId);
    blinkIntervalId = null;
  }
  if (originalTitle !== null) {
    document.title = originalTitle;
    originalTitle = null;
  }
  const link = getFaviconLink();
  if (link && originalFavicon !== null) {
    link.setAttribute('href', originalFavicon);
    originalFavicon = null;
  }
}
