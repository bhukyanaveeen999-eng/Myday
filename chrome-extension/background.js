// MyDay Companion Extension — Background Service Worker

function isInjectableUrl(url) {
  if (!url) return false;
  return url.startsWith('http://') || url.startsWith('https://');
}

function isMyDayUrl(url) {
  if (!url) return false;
  return (
    url.startsWith('http://localhost') ||
    url.startsWith('http://127.0.0.1') ||
    url.startsWith('https://myday-zrrp.onrender.com')
  );
}

async function showAlarmOnTab(tabId, url, alarmData) {
  if (!tabId || !isInjectableUrl(url) || isMyDayUrl(url)) return;
  try {
    await chrome.tabs.sendMessage(tabId, { type: 'SHOW_ALARM', payload: alarmData });
  } catch {
    // Tab was already open before extension load/reload; inject overlay.js dynamically
    try {
      await chrome.scripting.executeScript({
        target: { tabId },
        files: ['overlay.js'],
      });
      await chrome.tabs.sendMessage(tabId, { type: 'SHOW_ALARM', payload: alarmData });
    } catch {
      // Restricted page (e.g. Chrome Web Store)
    }
  }
}

async function hideAlarmOnAllTabs() {
  const tabs = await chrome.tabs.query({});
  for (const tab of tabs) {
    if (tab.id && isInjectableUrl(tab.url)) {
      chrome.tabs.sendMessage(tab.id, { type: 'HIDE_ALARM' }).catch(() => {});
    }
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || !message.type) return;

  if (message.type === 'MYDAY_EXT_ALARM_START') {
    const alarmData = message.payload;
    chrome.storage.local.set({ activeAlarm: alarmData, sourceTabId: sender.tab?.id ?? null }, async () => {
      const tabs = await chrome.tabs.query({});
      for (const tab of tabs) {
        if (tab.id) {
          void showAlarmOnTab(tab.id, tab.url, alarmData);
        }
      }
    });
    sendResponse({ ok: true });
    return true;
  }

  if (message.type === 'MYDAY_EXT_ALARM_STOP') {
    chrome.storage.local.remove('activeAlarm', () => {
      void hideAlarmOnAllTabs();
    });
    sendResponse({ ok: true });
    return true;
  }

  if (message.type === 'MYDAY_EXT_USER_ACTION') {
    chrome.storage.local.get(['sourceTabId'], () => {
      chrome.storage.local.remove('activeAlarm', async () => {
        await hideAlarmOnAllTabs();
        const tabs = await chrome.tabs.query({});
        for (const tab of tabs) {
          if (tab.id && isMyDayUrl(tab.url)) {
            chrome.tabs
              .sendMessage(tab.id, {
                type: 'MYDAY_EXT_ACTION_RELAY',
                action: message.action,
                taskId: message.taskId,
              })
              .catch(() => {});
          }
        }
      });
    });
    sendResponse({ ok: true });
    return true;
  }
});

// Ensure blinking overlay appears on EVERY tab switch
chrome.tabs.onActivated.addListener(({ tabId }) => {
  chrome.storage.local.get(['activeAlarm'], (res) => {
    if (!res.activeAlarm) return;
    chrome.tabs.get(tabId, (tab) => {
      if (chrome.runtime.lastError || !tab) return;
      void showAlarmOnTab(tab.id, tab.url, res.activeAlarm);
    });
  });
});

// Ensure blinking overlay appears when navigating to a new page while alarm is active
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status !== 'complete') return;
  chrome.storage.local.get(['activeAlarm'], (res) => {
    if (!res.activeAlarm) return;
    void showAlarmOnTab(tabId, tab.url, res.activeAlarm);
  });
});
