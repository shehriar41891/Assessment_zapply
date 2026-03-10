/**
 * Zapply - PTC Eightfold AI Job Application Autofill - Content Script
 * Fills form fields with typewriter effect: highlight field, type char-by-char, pause, next field.
 */

(function () {
  'use strict';

  const DEBUG = false;
  const CHAR_DELAY_MS = 45;
  const PAUSE_BETWEEN_FIELDS_MS = 320;
  const HIGHLIGHT_BEFORE_MS = 180;
  const ZAPPLY_HIGHLIGHT = 'zapply-highlight';

  function log(...args) {
    if (DEBUG) console.log('[Zapply]', ...args);
  }

  function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function norm(s) {
    if (typeof s !== 'string') return '';
    return s.toLowerCase().replace(/\s+/g, ' ').trim();
  }

  function highlightField(el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.focus();
    el.classList.add(ZAPPLY_HIGHLIGHT);
    el.style.setProperty('--zapply-orange', '#E67E22');
  }

  function unhighlightField(el) {
    el.classList.remove(ZAPPLY_HIGHLIGHT);
    el.style.removeProperty('--zapply-orange');
  }

  // Type into input/textarea one character at a time and dispatch events
  function setInputValue(el, value) {
    if (value === undefined || value === null) return;
    const v = String(value);
    el.value = v;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  async function typeIntoField(el, value) {
    const str = String(value);
    el.value = '';
    el.dispatchEvent(new Event('input', { bubbles: true }));
    for (let i = 0; i < str.length; i++) {
      el.value = str.slice(0, i + 1);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      await delay(CHAR_DELAY_MS);
    }
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function setSelectValue(select, value) {
    const v = String(value).toLowerCase();
    for (let i = 0; i < select.options.length; i++) {
      const opt = select.options[i];
      const text = norm(opt.text);
      const val = norm(opt.value || opt.text);
      if (val === v || text === v || text.includes(v) || val.includes(v)) {
        select.selectedIndex = i;
        select.dispatchEvent(new Event('change', { bubbles: true }));
        return true;
      }
    }
    return false;
  }

  function setCheckbox(el, checked) {
    if (el.checked !== checked) {
      el.click();
    }
  }

  function setRadio(group, value) {
    const v = norm(String(value));
    const inputs = Array.isArray(group) ? group : [].slice.call(group);
    for (const el of inputs) {
      const label = (el.closest('label') && el.closest('label').textContent) || '';
      const val = norm(el.value || '');
      const labelNorm = norm(label);
      if (val === v || labelNorm === v || labelNorm.includes(v) || val.includes(v)) {
        el.checked = true;
        el.dispatchEvent(new Event('change', { bubbles: true }));
        return true;
      }
    }
    return false;
  }

  // Get all inputs, selects, textareas
  function getAllFields() {
    const inputs = document.querySelectorAll('input:not([type="hidden"]):not([type="submit"]):not([type="button"]), select, textarea');
    return Array.from(inputs);
  }

  // Get label text for an element (associated label or parent/aria)
  function getFieldLabel(el) {
    const id = el.id;
    if (id) {
      const label = document.querySelector('label[for="' + id + '"]');
      if (label) return norm(label.textContent);
    }
    const parent = el.closest('label');
    if (parent) return norm(parent.textContent);
    const aria = el.getAttribute('aria-label');
    if (aria) return norm(aria);
    const placeholder = el.getAttribute('placeholder');
    if (placeholder) return norm(placeholder);
    const name = el.getAttribute('name');
    if (name) return norm(name);
    const parentDiv = el.closest('[class*="field"], [class*="input"], [class*="form"]');
    if (parentDiv) {
      const firstLabel = parentDiv.querySelector('label');
      if (firstLabel) return norm(firstLabel.textContent);
    }
    return '';
  }

  // Field mapping: keys match test-data.json structure
  const FIELD_MAPPING = [
    { keys: ['firstName'], patterns: ['first name', 'firstname', 'given name'], type: 'text' },
    { keys: ['lastName'], patterns: ['last name', 'lastname', 'surname', 'family name'], type: 'text' },
    { keys: ['email'], patterns: ['email', 'e-mail', 'email address'], type: 'text' },
    { keys: ['phoneNumber'], patterns: ['phone', 'phone number', 'telephone', 'mobile'], type: 'text' },
    { keys: ['phoneType'], patterns: ['phone type', 'phone type:', 'type of phone'], type: 'select' },
    { keys: ['currentAddress', 'street'], patterns: ['street', 'street address', 'address line', 'address 1'], type: 'text' },
    { keys: ['currentAddress', 'city'], patterns: ['city'], type: 'text' },
    { keys: ['currentAddress', 'state'], patterns: ['state', 'province'], type: 'text' },
    { keys: ['currentAddress', 'zipCode'], patterns: ['zip', 'postal', 'postal code', 'zipcode'], type: 'text' },
    { keys: ['currentAddress', 'country'], patterns: ['country'], type: 'text' },
    { keys: ['fullName'], patterns: ['full name', 'legal name', 'name (full)'], type: 'text' },
    { keys: ['lastUpdated'], patterns: ['date', 'last updated'], type: 'text' },
    { keys: ['commonQuestions', 'howDidYouHear'], patterns: ['how did you hear', 'how did you hear about', 'source', 'referral'], type: 'select' },
    { keys: ['disabilityStatus'], patterns: ['disability', 'voluntary self-identification', 'disability status'], type: 'select' },
    { keys: ['veteranStatus'], patterns: ['veteran', 'veteran status', 'veterans'], type: 'select' },
    { keys: ['willingToRelocate'], patterns: ['relocate', 'willing to relocate'], type: 'checkbox' },
    { keys: ['desiredSalary'], patterns: ['salary', 'salary expectation', 'compensation', 'desired salary'], type: 'text' },
    { keys: ['remoteWorkPreference'], patterns: ['remote', 'remote work', 'work preference', 'work arrangement'], type: 'select' },
    { keys: ['authorizedToWork'], patterns: ['legal permit', 'authorized to work', 'work authorization', 'permit to work'], type: 'select' },
    { keys: ['requireSponsorship'], patterns: ['sponsorship', 'visa sponsorship', 'require sponsorship'], type: 'select' },
  ];

  function getDataValue(data, keys) {
    let o = data;
    for (const k of keys) {
      o = o != null && typeof o === 'object' ? o[k] : undefined;
    }
    return o;
  }

  function matchLabel(labelStr, mapping) {
    for (const p of mapping.patterns) {
      if (labelStr.includes(p) || p.includes(labelStr)) return true;
    }
    return false;
  }

  // Inject highlight style once
  function ensureHighlightStyle() {
    if (document.getElementById('zapply-highlight-style')) return;
    const style = document.createElement('style');
    style.id = 'zapply-highlight-style';
    style.textContent =
      '.zapply-highlight { outline: 2px solid var(--zapply-orange, #E67E22) !important; outline-offset: 2px !important; box-shadow: 0 0 0 4px rgba(230, 126, 34, 0.25) !important; }';
    (document.head || document.documentElement).appendChild(style);
  }

  async function fillOneField(el, value, type) {
    if (value === undefined || value === null) return false;
    if (typeof value === 'boolean') {
      value = value ? 'Yes' : 'No';
    }
    ensureHighlightStyle();
    highlightField(el);
    await delay(HIGHLIGHT_BEFORE_MS);

    const tag = el.tagName.toLowerCase();
    if (tag === 'select') {
      setSelectValue(el, value);
      await delay(PAUSE_BETWEEN_FIELDS_MS);
      unhighlightField(el);
      return true;
    }
    if (tag === 'textarea') {
      await typeIntoField(el, value);
      await delay(PAUSE_BETWEEN_FIELDS_MS);
      unhighlightField(el);
      return true;
    }
    const inputType = (el.getAttribute('type') || 'text').toLowerCase();
    if (inputType === 'checkbox') {
      const truthy = value === true || value === 'yes' || value === 'true' || value === '1';
      setCheckbox(el, truthy);
      await delay(PAUSE_BETWEEN_FIELDS_MS);
      unhighlightField(el);
      return true;
    }
    if (inputType === 'radio') {
      const ok = setRadio(document.querySelectorAll('input[name="' + el.name + '"]'), value);
      await delay(PAUSE_BETWEEN_FIELDS_MS);
      unhighlightField(el);
      return ok;
    }
    await typeIntoField(el, value);
    await delay(PAUSE_BETWEEN_FIELDS_MS);
    unhighlightField(el);
    return true;
  }

  function collectFieldsToFill(data) {
    const fields = getAllFields();
    const toFill = [];
    for (const el of fields) {
      const labelStr = getFieldLabel(el);
      if (!labelStr) continue;
      for (const mapping of FIELD_MAPPING) {
        if (!matchLabel(labelStr, mapping)) continue;
        const value = getDataValue(data, mapping.keys);
        if (value === undefined || value === null || value === '') continue;
        toFill.push({ el, value, type: mapping.type });
        break;
      }
    }
    return toFill;
  }

  async function runAutofill(data) {
    const toFill = collectFieldsToFill(data);
    let filled = 0;
    for (const { el, value, type } of toFill) {
      try {
        if (await fillOneField(el, value, type)) {
          filled++;
          log('Filled field:', value);
        }
      } catch (e) {
        log('Error filling', e);
      }
    }

    // Optionally click "Next" / "Continue" after a short delay
    await delay(PAUSE_BETWEEN_FIELDS_MS);
    const nextButtons = document.querySelectorAll('button, a, [role="button"], input[type="submit"]');
    for (const btn of nextButtons) {
      const text = norm(btn.textContent || btn.value || btn.getAttribute('aria-label') || '');
      if (text.includes('next') || text === 'continue' || text.includes('continue')) {
        try {
          btn.click();
          log('Clicked Next/Continue');
        } catch (e) {}
        break;
      }
    }

    return filled;
  }

  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action !== 'autofill') return;

    chrome.runtime.sendMessage({ action: 'getTestData' }, (response) => {
      const data = response?.testData;
      if (!data) {
        sendResponse({ success: false, message: 'No test data loaded. Reload the extension and try again.' });
        return;
      }

      runAutofill(data)
        .then((filled) => {
          sendResponse({
            success: true,
            filled,
            message: filled > 0 ? 'Form fields filled.' : 'No matching fields found on this step. Try advancing or check the page.',
          });
        })
        .catch((e) => {
          sendResponse({ success: false, message: e.message || 'Autofill failed.' });
        });
    });

    return true; // async response
  });
})();
