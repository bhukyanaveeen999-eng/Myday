// Bridge between the MyDay web app and the Chrome Extension background worker

window.addEventListener('message', (event) => {
  if (event.source !== window) return;
  const data = event.data;
  if (!data || data.source !== 'myday-app') return;

  if (data.type === 'MYDAY_EXT_ALARM_START' || data.type === 'MYDAY_EXT_ALARM_STOP') {
    chrome.runtime.sendMessage({ type: data.type, payload: data.payload }).catch(() => {});
  }
});

chrome.runtime.onMessage.addListener((message) => {
  if (!message || message.type !== 'MYDAY_EXT_ACTION_RELAY') return;
  window.postMessage(
    {
      source: 'myday-extension',
      type: 'MYDAY_EXT_ACTION',
      action: message.action,
      taskId: message.taskId,
    },
    '*'
  );
});
