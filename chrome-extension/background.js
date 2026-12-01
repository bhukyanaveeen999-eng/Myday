// MyDay Companion Extension — Background Service Worker

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || !message.type) return;

  if (message.type === 'MYDAY_EXT_ALARM_START') {
    const alarmData = message.payload;
    chrome.storage.local.set({ activeAlarm: alarmData, sourceTabId: sender.tab?.id ?? null }, () => {
      chrome.tabs.query({}, (tabs) => {
        for (const tab of tabs) {
          if (tab.id) {
            chrome.tabs.sendMessage(tab.id, { type: 'SHOW_ALARM', payload: alarmData }).catch(() => {});
          }
        }
      });
    });
    sendResponse({ ok: true });
    return true;
  }

  if (message.type === 'MYDAY_EXT_ALARM_STOP') {
    chrome.storage.local.remove('activeAlarm', () => {
      chrome.tabs.query({}, (tabs) => {
        for (const tab of tabs) {
          if (tab.id) {
            chrome.tabs.sendMessage(tab.id, { type: 'HIDE_ALARM' }).catch(() => {});
          }
        }
      });
    });
    sendResponse({ ok: true });
    return true;
  }

  if (message.type === 'MYDAY_EXT_USER_ACTION') {
    // User clicked Mark Done / Snooze / Stop from any webpage
    chrome.storage.local.get(['sourceTabId'], (res) => {
      chrome.storage.local.remove('activeAlarm', () => {
        chrome.tabs.query({}, (tabs) => {
          for (const tab of tabs) {
            if (tab.id) {
              chrome.tabs.sendMessage(tab.id, { type: 'HIDE_ALARM' }).catch(() => {});
              // Forward action to the MyDay tab(s)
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
      if (res.sourceTabId && message.action === 'focus') {
        chrome.tabs.update(res.sourceTabId, { active: true }).catch(() => {});
      }
    });
    sendResponse({ ok: true });
    return true;
  }
});
