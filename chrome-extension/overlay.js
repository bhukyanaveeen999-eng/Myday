// MyDay Global Blinking Alarm Overlay (Shadow DOM isolated)
(function () {
  if (window.top !== window) return;

  const isMyDayHost =
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1' ||
    window.location.hostname === 'myday-zrrp.onrender.com';

  // MyDay renders its own in-app blinking modal; inject on all other websites
  if (isMyDayHost) return;

  const HOST_ID = 'myday-global-alarm-host';

  function removeOverlay() {
    const existing = document.getElementById(HOST_ID);
    if (existing) existing.remove();
  }

  function renderOverlay(alarm) {
    if (!alarm || !alarm.title) {
      removeOverlay();
      return;
    }

    removeOverlay();

    const host = document.createElement('div');
    host.id = HOST_ID;
    host.style.cssText = 'all: initial; position: fixed; inset: 0; z-index: 2147483647; pointer-events: auto;';

    const shadow = host.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    style.textContent = `
      * { box-sizing: border-box; font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
      .scrim {
        position: fixed;
        inset: 0;
        display: grid;
        place-items: center;
        padding: 18px;
        background: rgba(15, 23, 42, 0.58);
        backdrop-filter: blur(8px);
        animation: fadeIn 0.18s ease-out;
      }
      @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
      .card {
        width: min(430px, 100%);
        display: grid;
        justify-items: center;
        text-align: center;
        padding: 26px 22px 22px;
        border-radius: 22px;
        border: 2px solid #6366f1;
        background: linear-gradient(165deg, #ffffff 0%, #eef2ff 100%);
        color: #0f172a;
        animation: pulseGlow 1.4s infinite ease-in-out;
      }
      @keyframes pulseGlow {
        0%, 100% {
          box-shadow: 0 28px 65px -12px rgba(79, 70, 229, 0.45), 0 0 0 4px rgba(99, 102, 241, 0.22);
          border-color: #6366f1;
        }
        50% {
          box-shadow: 0 28px 65px -12px rgba(239, 68, 68, 0.5), 0 0 0 11px rgba(239, 68, 68, 0.24);
          border-color: #ef4444;
        }
      }
      .badge {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 5px 12px;
        border-radius: 999px;
        background: #ef4444;
        color: #ffffff;
        font-size: 11px;
        font-weight: 800;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        animation: blinkBadge 0.9s infinite ease-in-out;
      }
      @keyframes blinkBadge {
        0%, 100% { opacity: 1; transform: scale(1); }
        50% { opacity: 0.72; transform: scale(1.05); }
      }
      .clock {
        margin-top: 14px;
        font-size: 44px;
        line-height: 1;
        animation: shake 0.65s infinite ease-in-out;
      }
      @keyframes shake {
        0%, 100% { transform: rotate(0deg); }
        25% { transform: rotate(-16deg); }
        75% { transform: rotate(16deg); }
      }
      .title {
        margin: 12px 0 4px;
        font-size: 21px;
        font-weight: 800;
        letter-spacing: -0.02em;
        color: #0f172a;
        word-break: break-word;
      }
      .desc {
        margin: 4px 0 0;
        color: #334155;
        font-size: 13.5px;
        line-height: 1.5;
      }
      .meta {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        margin-top: 12px;
        padding: 5px 12px;
        border-radius: 999px;
        background: #ffffff;
        border: 1px solid #c7d2fe;
        color: #4338ca;
        font-size: 12px;
        font-weight: 650;
      }
      .status {
        margin: 10px 0 0;
        color: #b45309;
        font-size: 12px;
        font-weight: 600;
      }
      .actions {
        width: 100%;
        display: grid;
        gap: 8px;
        margin-top: 18px;
      }
      button {
        display: inline-flex;
        min-height: 42px;
        width: 100%;
        align-items: center;
        justify-content: center;
        gap: 7px;
        padding: 0 16px;
        border-radius: 11px;
        font-size: 13.5px;
        font-weight: 700;
        cursor: pointer;
        border: 0;
      }
      button:active { transform: scale(0.97); }
      .btn-complete {
        background: linear-gradient(135deg, #059669, #10b981);
        color: #ffffff;
        box-shadow: 0 8px 20px -4px rgba(16, 185, 129, 0.45);
      }
      .btn-snooze {
        border: 1px solid #fde68a;
        background: #fffbeb;
        color: #92400e;
      }
      .btn-stop {
        border: 1px solid #cbd5e1;
        background: #ffffff;
        color: #0f172a;
      }
    `;

    const scrim = document.createElement('div');
    scrim.className = 'scrim';

    const card = document.createElement('div');
    card.className = 'card';

    const badge = document.createElement('div');
    badge.className = 'badge';
    badge.textContent = '🔔 WORK NEEDED NOW!';

    const clock = document.createElement('div');
    clock.className = 'clock';
    clock.textContent = '⏰';

    const title = document.createElement('h2');
    title.className = 'title';
    title.textContent = alarm.title;

    card.appendChild(badge);
    card.appendChild(clock);
    card.appendChild(title);

    if (alarm.description) {
      const desc = document.createElement('p');
      desc.className = 'desc';
      desc.textContent = alarm.description;
      card.appendChild(desc);
    }

    const meta = document.createElement('div');
    meta.className = 'meta';
    meta.textContent = `🕒 ${alarm.timeText || 'Scheduled now'}`;
    card.appendChild(meta);

    if (alarm.statusNote) {
      const status = document.createElement('p');
      status.className = 'status';
      status.textContent = alarm.statusNote;
      card.appendChild(status);
    }

    const actions = document.createElement('div');
    actions.className = 'actions';

    const sendAction = (action) => {
      removeOverlay();
      chrome.runtime
        .sendMessage({
          type: 'MYDAY_EXT_USER_ACTION',
          action,
          taskId: alarm.taskId || '',
        })
        .catch(() => {});
    };

    const completeBtn = document.createElement('button');
    completeBtn.type = 'button';
    completeBtn.className = 'btn-complete';
    completeBtn.textContent = '✓ Mark Done & Stop';
    completeBtn.addEventListener('click', () => sendAction('complete'));

    const snoozeBtn = document.createElement('button');
    snoozeBtn.type = 'button';
    snoozeBtn.className = 'btn-snooze';
    snoozeBtn.textContent = '💤 Snooze 5 min';
    snoozeBtn.addEventListener('click', () => sendAction('snooze'));

    const stopBtn = document.createElement('button');
    stopBtn.type = 'button';
    stopBtn.className = 'btn-stop';
    stopBtn.textContent = '🔇 Stop Alarm';
    stopBtn.addEventListener('click', () => sendAction('stop'));

    actions.appendChild(completeBtn);
    actions.appendChild(snoozeBtn);
    actions.appendChild(stopBtn);
    card.appendChild(actions);

    scrim.appendChild(card);
    shadow.appendChild(style);
    shadow.appendChild(scrim);
    document.documentElement.appendChild(host);
  }

  chrome.runtime.onMessage.addListener((message) => {
    if (!message) return;
    if (message.type === 'SHOW_ALARM') {
      renderOverlay(message.payload);
    } else if (message.type === 'HIDE_ALARM') {
      removeOverlay();
    }
  });

  const syncFromStorage = () => {
    chrome.storage.local.get(['activeAlarm'], (res) => {
      if (res.activeAlarm) renderOverlay(res.activeAlarm);
      else removeOverlay();
    });
  };

  syncFromStorage();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') syncFromStorage();
  });
})();
