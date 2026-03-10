document.getElementById('autofillBtn').addEventListener('click', async () => {
  const btn = document.getElementById('autofillBtn');
  const status = document.getElementById('status');
  btn.disabled = true;
  status.className = 'status';
  status.textContent = 'Running autofill...';

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) {
      status.className = 'status error';
      status.textContent = 'No active tab found.';
      return;
    }
    if (!tab.url || !tab.url.includes('eightfold.ai')) {
      status.className = 'status warn';
      status.textContent = 'Open a PTC/Eightfold job application page first.';
      return;
    }

    chrome.tabs.sendMessage(tab.id, { action: 'autofill' }, (response) => {
      btn.disabled = false;
      if (chrome.runtime.lastError) {
        status.className = 'status error';
        status.textContent = 'Error: ' + chrome.runtime.lastError.message;
        return;
      }
      if (response?.success) {
        status.className = 'status success';
        status.textContent = response.message || 'Autofill completed.';
        if (response.filled) status.textContent += ' Filled ' + response.filled + ' field(s).';
      } else {
        status.className = 'status ' + (response?.warn ? 'warn' : 'error');
        status.textContent = response?.message || 'Autofill could not complete.';
      }
    });
  } catch (e) {
    btn.disabled = false;
    status.className = 'status error';
    status.textContent = 'Error: ' + (e.message || 'Unknown error');
  }
});
