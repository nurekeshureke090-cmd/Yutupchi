/**
 * flow.google.com ichida ishlaydigan agent (v1.1.0).
 *
 * 1. Agar bosh sahifada ("+ Новый проект" / "+ New project") turgan bo'lsa —
 *    avtomatik "+ Новый проект" tugmasini bosib, loyiha oynasi ochilishini kutadi.
 * 2. Prompt maydoniga matnni yozadi → Generate / Создать tugmasini bosadi →
 *    natija paydo bo'lishini kutib, media'ni base64 ga o'girib qaytaradi.
 */

(() => {
  'use strict';

  const SEL = self.FLOW_SELECTORS;
  const NEW_PROJ_PHRASES = self.NEW_PROJECT_PHRASES || [
    'новый проект',
    'создать проект',
    'new project',
    'create project',
    'start project',
    'nuevo proyecto',
  ];
  const SUBMIT_PHRASES = self.SUBMIT_BUTTON_PHRASES || [
    'generate',
    'create',
    'создать',
    'сгенерировать',
    'отправить',
    'arrow_upward',
    'arrow_forward',
    'send',
  ];
  const RATE_PHRASES = self.RATE_LIMIT_PHRASES || [];
  const FAIL_PHRASES = self.FAILURE_PHRASES || [];

  let overrides = {};
  chrome.storage.local.get('selectorOverrides').then((r) => {
    overrides = r.selectorOverrides || {};
  }).catch(() => {});

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function isVisible(el) {
    if (!el || !el.isConnected) return false;
    const style = getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  /** Selektor ro'yxatidan birinchi topilgan ko'rinadigan elementni qaytaradi */
  function findOne(key) {
    const list = [].concat(overrides[key] || [], SEL[key] || []);
    for (const sel of list) {
      let nodes;
      try {
        nodes = document.querySelectorAll(sel);
      } catch {
        continue;
      }
      for (const node of nodes) {
        if (isVisible(node)) return node;
      }
    }
    return null;
  }

  function findAll(key) {
    const list = [].concat(overrides[key] || [], SEL[key] || []);
    const out = [];
    for (const sel of list) {
      try {
        out.push(...document.querySelectorAll(sel));
      } catch { /* noop */ }
    }
    return out;
  }

  /** Haqiqiy foydalanuvchi bosishiga o'xshash hodisalar zanjiri */
  function simulateClick(el) {
    if (!el) return;
    try {
      el.scrollIntoView({ block: 'center', inline: 'center' });
    } catch { /* noop */ }
    const opts = { bubbles: true, cancelable: true, view: window };
    el.dispatchEvent(new PointerEvent('pointerdown', opts));
    el.dispatchEvent(new MouseEvent('mousedown', opts));
    el.dispatchEvent(new PointerEvent('pointerup', opts));
    el.dispatchEvent(new MouseEvent('mouseup', opts));
    el.click();
  }

  /**
   * Bosh sahifadagi "+ Новый проект" / "+ New project" tugmasini topish
   */
  function findNewProjectButton() {
    const bySelector = findOne('newProjectButton');
    if (bySelector) return bySelector;

    const candidates = document.querySelectorAll('button, a, [role="button"]');
    for (const el of candidates) {
      if (!isVisible(el)) continue;
      const text = ((el.innerText || el.textContent || '') + ' ' + (el.getAttribute('aria-label') || ''))
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase();
      if (!text) continue;
      if (NEW_PROJ_PHRASES.some((phrase) => text.includes(phrase))) {
        return el;
      }
    }
    return null;
  }

  /**
   * Agar promptInput ko'rinmasa, "+ Новый проект" tugmasini bosib,
   * loyiha muharriri va prompt maydoni ochilishini kutadi.
   */
  async function ensureProjectWorkspace(maxWaitMs = 20000) {
    let input = findOne('promptInput');
    if (input) return { ok: true, input, clickedNewProject: false };

    const deadline = Date.now() + maxWaitMs;
    let clicked = false;

    while (Date.now() < deadline) {
      input = findOne('promptInput');
      if (input) {
        return { ok: true, input, clickedNewProject: clicked };
      }

      if (!clicked) {
        const newProjBtn = findNewProjectButton();
        if (newProjBtn) {
          console.log('[NurAuto] "+ Новый проект" tugmasi topildi, bosilmoqda...');
          simulateClick(newProjBtn);
          clicked = true;
          await sleep(1200);
          continue;
        }
      }

      await sleep(500);
    }

    input = findOne('promptInput');
    if (input) return { ok: true, input, clickedNewProject: clicked };

    return { ok: false, input: null, clickedNewProject: clicked };
  }

  /**
   * Prompt maydoni yonidagi Generate / Создать / Arrow tugmasini topish
   */
  function findSubmitButton(inputEl) {
    const direct = findOne('submitButton');
    if (direct) return direct;

    // 1. Sahifadagi barcha aktiv tugmalardan matn/aria-label bo'yicha qidirish
    const allBtns = document.querySelectorAll('button:not([disabled]), [role="button"]:not([aria-disabled="true"])');
    for (const btn of allBtns) {
      if (!isVisible(btn)) continue;
      const label = (
        (btn.getAttribute('aria-label') || '') +
        ' ' +
        (btn.getAttribute('title') || '') +
        ' ' +
        (btn.innerText || btn.textContent || '')
      )
        .toLowerCase()
        .trim();
      if (SUBMIT_PHRASES.some((p) => label.includes(p))) {
        return btn;
      }
    }

    // 2. Prompt input konteyneri ichidagi oxirgi aktiv tugmani topish (masalan, strelka ikonka tugmasi)
    let container = inputEl?.parentElement;
    for (let depth = 0; depth < 5 && container && container !== document.body; depth++) {
      const buttons = Array.from(
        container.querySelectorAll('button:not([disabled]), [role="button"]:not([aria-disabled="true"])')
      ).filter((b) => isVisible(b));

      if (buttons.length > 0) {
        // O'ng/oxirgi tugma odatda Submit/Send tugmasi bo'ladi
        return buttons[buttons.length - 1];
      }
      container = container.parentElement;
    }

    return null;
  }

  /**
   * React boshqaradigan input'ga qiymat yozish.
   */
  function setInputValue(el, value) {
    if (el.isContentEditable || el.getAttribute('contenteditable') === 'true') {
      el.focus();
      const sel = window.getSelection();
      if (sel) {
        sel.removeAllRanges();
        const range = document.createRange();
        range.selectNodeContents(el);
        sel.addRange(range);
      }
      document.execCommand('insertText', false, value);
      if ((el.innerText || '').trim() !== value.trim()) {
        el.textContent = value;
      }
      el.dispatchEvent(new InputEvent('input', { bubbles: true, data: value, inputType: 'insertText' }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return;
    }

    const proto = el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;

    el.focus();
    if (setter) setter.call(el, value);
    else el.value = value;

    el.dispatchEvent(new InputEvent('input', { bubbles: true, data: value, inputType: 'insertText' }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  /** Sahifada limit/xato matnini qidirish */
  function scanPageText(phrases) {
    const text = (document.body?.innerText || '').toLowerCase();
    return phrases.find((p) => text.includes(p)) || null;
  }

  /** Hozirgi media elementlarining src to'plami — yangisini farqlash uchun */
  function mediaFingerprint() {
    const set = new Set();
    for (const el of findAll('resultMedia')) {
      const src = el.currentSrc || el.src || el.getAttribute('src');
      if (src) set.add(src);
    }
    return set;
  }

  /** Generatsiya tugashini kutish: yangi media src paydo bo'lsa qaytaradi */
  async function waitForNewMedia(before, timeoutMs) {
    const deadline = Date.now() + timeoutMs;

    while (Date.now() < deadline) {
      const limitHit = scanPageText(RATE_PHRASES);
      if (limitHit) {
        return { rateLimited: true, phrase: limitHit };
      }

      const failed = scanPageText(FAIL_PHRASES);

      for (const el of findAll('resultMedia')) {
        const src = el.currentSrc || el.src || el.getAttribute('src');
        if (!src || before.has(src)) continue;
        if (src.startsWith('data:image/svg')) continue;

        if (el.tagName === 'VIDEO' && el.readyState < 1) continue;

        return { src, isVideo: el.tagName === 'VIDEO' || el.tagName === 'SOURCE' };
      }

      if (failed && !findOne('loadingIndicator')) {
        return { failed: true, phrase: failed };
      }

      await sleep(700);
    }

    return { timeout: true };
  }

  /** Media URL'ni base64 ga o'girish */
  async function fetchAsBase64(src) {
    const res = await fetch(src, { credentials: 'include' });
    if (!res.ok) throw new Error(`Media yuklanmadi: HTTP ${res.status}`);

    const blob = await res.blob();
    const buf = await blob.arrayBuffer();
    const bytes = new Uint8Array(buf);

    let binary = '';
    const CHUNK = 0x8000;
    for (let i = 0; i < bytes.length; i += CHUNK) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
    }

    return {
      base64: btoa(binary),
      mimeType: blob.type || 'application/octet-stream',
      size: blob.size,
    };
  }

  /** Bitta promptni Flow'da generatsiya qilish */
  async function generate(item, timeoutMs) {
    const ensured = await ensureProjectWorkspace(20000);
    const input = ensured.input;

    if (!input) {
      return {
        ok: false,
        error: 'Prompt maydoni topilmadi — flow.google.com da "+ Новый проект" ichiga kirganingizni tekshiring',
        fatal: true,
      };
    }

    if (ensured.clickedNewProject) {
      await sleep(800);
    }

    const before = mediaFingerprint();

    setInputValue(input, item.prompt);
    await sleep(450);

    const btn = findSubmitButton(input);
    if (btn) {
      simulateClick(btn);
    } else {
      input.dispatchEvent(new KeyboardEvent('keydown', {
        key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true,
      }));
      input.dispatchEvent(new KeyboardEvent('keyup', {
        key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true,
      }));
    }

    const result = await waitForNewMedia(before, timeoutMs);

    if (result.rateLimited) {
      return { ok: false, rateLimited: true, error: `Limit: ${result.phrase}` };
    }
    if (result.failed) {
      return { ok: false, error: `Flow xatosi: ${result.phrase}` };
    }
    if (result.timeout) {
      return { ok: false, error: `Vaqt tugadi (${Math.round(timeoutMs / 1000)}s)` };
    }

    try {
      const media = await fetchAsBase64(result.src);
      return {
        ok: true,
        mimeType: media.mimeType,
        base64: media.base64,
        size: media.size,
        isVideo: result.isVideo || media.mimeType.startsWith('video/'),
      };
    } catch (err) {
      return { ok: false, error: err.message || 'Media o\'qilmadi' };
    }
  }

  // ── Background bilan aloqa ──
  chrome.runtime.onMessage.addListener((msg, _sender, respond) => {
    if (msg?.type === 'FLOW_PING') {
      respond({
        ok: true,
        ready: Boolean(findOne('promptInput') || findNewProjectButton()),
        hasInput: Boolean(findOne('promptInput')),
        hasNewProjectBtn: Boolean(findNewProjectButton()),
        url: location.href,
      });
      return false;
    }

    if (msg?.type === 'FLOW_ENSURE_PROJECT') {
      ensureProjectWorkspace(msg.timeoutMs || 20000)
        .then((res) => respond({ ok: res.ok, clickedNewProject: res.clickedNewProject, url: location.href }))
        .catch((err) => respond({ ok: false, error: err?.message || String(err) }));
      return true;
    }

    if (msg?.type === 'FLOW_GENERATE') {
      generate(msg.item, msg.timeoutMs || 180000)
        .then(respond)
        .catch((err) => respond({ ok: false, error: err?.message || String(err) }));
      return true;
    }

    return false;
  });

  console.log('[NurAuto] Flow agent v1.1.0 yuklandi:', location.href);
})();
