// Load default test data when extension is installed
chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get(['testData'], (result) => {
    if (!result.testData) {
      fetch(chrome.runtime.getURL('test-data.json'))
        .then((r) => r.json())
        .then((data) => {
          chrome.storage.local.set({ testData: data });
        })
        .catch(() => {});
    }
  });
});

// Serve test data; fetch from packaged JSON if not in storage yet
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'getTestData') {
    chrome.storage.local.get(['testData'], (result) => {
      if (result.testData) {
        sendResponse({ testData: result.testData });
        return;
      }
      fetch(chrome.runtime.getURL('test-data.json'))
        .then((r) => r.json())
        .then((data) => {
          chrome.storage.local.set({ testData: data });
          sendResponse({ testData: data });
        })
        .catch(() => sendResponse({ testData: null }));
    });
    return true; // keep channel open for async sendResponse
  }
});
