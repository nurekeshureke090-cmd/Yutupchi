// ==UserScript==
// @name         NurAuto Flow Bridge (Auto + Новый проект & Prompt)
// @namespace    https://nurautoklentga.vercel.app/
// @version      1.2.0
// @description  Avtomatik ravishda flow.google.com da "+ Новый проект" tugmasini bosadi, promptni kiritadi va natijani NurAuto studiyasiga qaytaradi.
// @author       NurAuto
// @match        https://nurautoklentga.vercel.app/*
// @match        https://*.vercel.app/*
// @match        http://localhost:3000/*
// @match        https://flow.google.com/*
// @match        https://*.flow.google.com/*
// @match        https://labs.google/*
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_addValueChangeListener
// @grant        GM_openInTab
// @grant        unsafeWindow
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';

  const VERSION = '1.2.0';
  const JOB_KEY = 'nurauto_flow_job_v1';
  const EVENT_KEY = 'nurauto_flow_event_v1';
  const pageWin = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;

  const isFlowSite =
    location.hostname.includes('flow.google.com') ||
    location.hostname.includes('labs.google');

  function setStore(key, val) {
    const serialized = JSON.stringify(val);
    try {
      if (typeof GM_setValue === 'function') {
        GM_setValue(key, serialized);
        return;
      }
    } catch {}
    try {
      localStorage.setItem(key, serialized);
    } catch {}
  }

  function getStore(key) {
    try {
      if (typeof GM_getValue === 'function') {
        const raw = GM_getValue(key, null);
        if (raw) return JSON.parse(raw);
      }
    } catch {}
    try {
      const raw = localStorage.getItem(key);
      if (raw) return JSON.parse(raw);
    } catch {}
    return null;
  }

  // ============================================================================
  // PART 1: NURAUTO STUDIO PAGE BRIDGE (nurautoklentga.vercel.app)
  // ============================================================================
  if (!isFlowSite) {
    function injectMeta() {
      const head = document.head || document.documentElement;
      if (!document.querySelector('meta[name="nurauto-flow-extension"]')) {
        const m1 = document.createElement('meta');
        m1.name = 'nurauto-flow-extension';
        m1.content = VERSION;
        head.appendChild(m1);
      }
      if (!document.querySelector('meta[name="nurauto-flow-ext"]')) {
        const m2 = document.createElement('meta');
        m2.name = 'nurauto-flow-ext';
        m2.content = VERSION;
        head.appendChild(m2);
      }
    }
    injectMeta();

    function sendToPage(payload) {
      const full = { source: 'nurauto-ext', ...payload };
      try {
        pageWin.postMessage(full, '*');
      } catch {}
      try {
        window.postMessage(full, '*');
      } catch {}
      try {
        document.documentElement.setAttribute(
          'data-nurauto-event',
          JSON.stringify({ ts: Date.now() + Math.random(), payload: full })
        );
      } catch {}
    }

    sendToPage({ type: 'READY', version: VERSION });

    let lastEventTs = 0;
    function handleIncomingEvent(raw) {
      if (!raw) return;
      let evt = raw;
      if (typeof raw === 'string') {
        try {
          evt = JSON.parse(raw);
        } catch {
          return;
        }
      }
      if (!evt || !evt.ts || evt.ts <= lastEventTs) return;
      lastEventTs = evt.ts;
      if (evt.payload) {
        sendToPage(evt.payload);
      }
    }

    try {
      if (typeof GM_addValueChangeListener === 'function') {
        GM_addValueChangeListener(EVENT_KEY, (_name, _oldVal, newVal) => {
          handleIncomingEvent(newVal);
        });
      }
    } catch {}

    let lastJobTs = 0;

    function startJobRequest(jobId, items) {
      if (!Array.isArray(items) || items.length === 0) return;
      const job = {
        id: jobId || 'job-' + Date.now(),
        items,
        currentIndex: 0,
        status: 'pending',
        createdAt: Date.now(),
      };
      setStore(JOB_KEY, job);

      sendToPage({
        type: 'PROGRESS',
        jobId: job.id,
        done: 0,
        total: items.length,
        batchSize: items.length,
        message: 'flow.google.com ochilmoqda va "+ Новый проект" bosilmoqda...',
      });

      const targetUrl = 'https://labs.google/fx/ru/tools/flow';
      try {
        if (typeof GM_openInTab === 'function') {
          GM_openInTab(targetUrl, { active: true, insert: true });
        } else {
          pageWin.open(targetUrl, '_blank');
        }
      } catch {
        pageWin.open(targetUrl, '_blank');
      }
    }

    // Poll shared DOM attribute for jobs triggered by the React app
    setInterval(() => {
      injectMeta();
      const evt = getStore(EVENT_KEY);
      if (evt) handleIncomingEvent(evt);

      const rawJob = document.documentElement.getAttribute('data-nurauto-job');
      if (rawJob) {
        try {
          const parsed = JSON.parse(rawJob);
          if (parsed && parsed.ts && parsed.ts > lastJobTs && Array.isArray(parsed.items)) {
            lastJobTs = parsed.ts;
            document.documentElement.removeAttribute('data-nurauto-job');
            startJobRequest(parsed.jobId, parsed.items);
          }
        } catch {}
      }
    }, 400);

    function onWindowMessage(event) {
      const msg = event.data;
      if (!msg) return;
      if (msg.source !== 'nurauto' && msg.source !== 'nurauto-web') return;

      if (msg.type === 'PING' || msg.type === 'NURAUTO_EXT_PING') {
        injectMeta();
        sendToPage({ type: 'PONG', version: VERSION });
        return;
      }

      if (msg.type === 'CANCEL' || msg.type === 'NURAUTO_CANCEL_FLOW') {
        setStore(JOB_KEY, null);
        return;
      }

      if (msg.type === 'START' || msg.type === 'NURAUTO_RUN_FLOW') {
        const ts = msg.ts || Date.now();
        if (ts <= lastJobTs) return;
        lastJobTs = ts;
        startJobRequest(msg.jobId, msg.items);
      }
    }

    window.addEventListener('message', onWindowMessage);
    if (pageWin !== window) {
      try {
        pageWin.addEventListener('message', onWindowMessage);
      } catch {}
    }

    return;
  }

  // ============================================================================
  // PART 2: GOOGLE FLOW AUTOMATION AGENT (flow.google.com / labs.google)
  // ============================================================================
  function emitToStudio(payload) {
    setStore(EVENT_KEY, { ts: Date.now() + Math.random(), payload });
  }

  function sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  function isVisible(el) {
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return false;
    const style = getComputedStyle(el);
    return style.visibility !== 'hidden' && style.display !== 'none' && style.opacity !== '0';
  }

  function humanClick(el) {
    if (!el) return false;
    try {
      el.scrollIntoView({ block: 'center', behavior: 'instant' });
    } catch {}
    const rect = el.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const opts = { bubbles: true, cancelable: true, view: pageWin, clientX: x, clientY: y };
    el.dispatchEvent(new PointerEvent('pointerdown', opts));
    el.dispatchEvent(new MouseEvent('mousedown', opts));
    el.dispatchEvent(new PointerEvent('pointerup', opts));
    el.dispatchEvent(new MouseEvent('mouseup', opts));
    el.click();
    return true;
  }

  function findPromptInput() {
    const selectors = [
      'textarea[placeholder*="Опишите" i]',
      'textarea[placeholder*="Введите" i]',
      'textarea[placeholder*="Создайте" i]',
      'textarea[placeholder*="промпт" i]',
      'textarea[placeholder*="prompt" i]',
      'textarea[placeholder*="describe" i]',
      'textarea[placeholder*="create" i]',
      'textarea[placeholder*="generate" i]',
      'div[contenteditable="true"][role="textbox"]',
      'div[contenteditable="true"]',
      'textarea:not([disabled])',
    ];
    for (const sel of selectors) {
      try {
        const list = document.querySelectorAll(sel);
        for (const el of list) {
          if (isVisible(el)) return el;
        }
      } catch {}
    }
    return null;
  }

  function findNewProjectButton() {
    const phrases = [
      'новый проект',
      '+ новый проект',
      'создать проект',
      'new project',
      '+ new project',
      'create project',
      'start project',
      'yangi loyiha',
    ];
    const nodes = document.querySelectorAll('button, a, [role="button"]');
    for (const el of nodes) {
      if (!isVisible(el)) continue;
      const text = ((el.innerText || el.textContent || '') + ' ' + (el.getAttribute('aria-label') || ''))
        .trim()
        .toLowerCase();
      if (!text || text.length > 80) continue;
      if (phrases.some((p) => text.includes(p))) {
        return el;
      }
    }
    return null;
  }

  function setPromptValue(el, text) {
    el.focus();
    if (el.isContentEditable || el.getAttribute('contenteditable') === 'true') {
      el.textContent = '';
      el.dispatchEvent(new InputEvent('input', { bubbles: true }));
      try {
        const sel = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents(el);
        sel.removeAllRanges();
        sel.addRange(range);
        document.execCommand('insertText', false, text);
      } catch {
        el.textContent = text;
      }
      if ((el.textContent || '').trim() !== text.trim()) {
        el.textContent = text;
      }
      el.dispatchEvent(new InputEvent('input', { bubbles: true, data: text, inputType: 'insertText' }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return;
    }

    const proto =
      el instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    if (setter) setter.call(el, text);
    else el.value = text;

    el.dispatchEvent(new InputEvent('input', { bubbles: true, data: text, inputType: 'insertText' }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function findSubmitButton(inputEl) {
    const words = [
      'создать',
      'сгенерировать',
      'отправить',
      'generate',
      'create',
      'submit',
      'run',
      'arrow_upward',
      'arrow_forward',
      'send',
      'auto_awesome',
      'spark',
    ];
    const buttons = document.querySelectorAll('button:not([disabled]), [role="button"]:not([aria-disabled="true"])');
    for (const btn of buttons) {
      if (!isVisible(btn)) continue;
      const label = (
        (btn.innerText || btn.textContent || '') +
        ' ' +
        (btn.getAttribute('aria-label') || '') +
        ' ' +
        (btn.getAttribute('title') || '')
      )
        .trim()
        .toLowerCase();
      if (words.some((w) => label.includes(w))) {
        if (!label.includes('новый проект') && !label.includes('new project')) {
          return btn;
        }
      }
    }

    if (inputEl) {
      let parent = inputEl.parentElement;
      for (let i = 0; i < 5 && parent; i++) {
        const localBtns = Array.from(parent.querySelectorAll('button:not([disabled])')).filter(isVisible);
        if (localBtns.length > 0) {
          return localBtns[localBtns.length - 1];
        }
        parent = parent.parentElement;
      }
    }
    return null;
  }

  function snapshotMediaUrls() {
    const set = new Set();
    const els = document.querySelectorAll('img[src], video[src], video source[src]');
    for (const el of els) {
      const src = el.currentSrc || el.src || el.getAttribute('src');
      if (src) set.add(src);
    }
    return set;
  }

  async function waitForNewMedia(beforeSet, timeoutMs) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const els = document.querySelectorAll('img[src], video[src], video source[src]');
      for (const el of els) {
        const src = el.currentSrc || el.src || el.getAttribute('src');
        if (!src || beforeSet.has(src)) continue;
        if (src.startsWith('data:image/svg')) continue;
        // Skip small avatars/icons
        if (el.tagName === 'IMG' && el.naturalWidth > 0 && el.naturalWidth < 200) continue;
        return {
          src,
          isVideo: el.tagName === 'VIDEO' || el.tagName === 'SOURCE',
        };
      }
      await sleep(1000);
    }
    return null;
  }

  async function fetchAsBase64(src) {
    const res = await fetch(src, { credentials: 'include' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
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
      mimeType: blob.type || 'image/png',
    };
  }

  function showFloatingBanner(text) {
    let banner = document.getElementById('nurauto-flow-banner');
    if (!banner) {
      banner = document.createElement('div');
      banner.id = 'nurauto-flow-banner';
      banner.style.cssText =
        'position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:2147483647;background:linear-gradient(135deg,#7c3aed,#db2777);color:#fff;padding:10px 18px;border-radius:999px;font-family:system-ui,sans-serif;font-size:13px;font-weight:700;box-shadow:0 8px 28px rgba(0,0,0,0.45);pointer-events:none;white-space:nowrap;';
      document.body.appendChild(banner);
    }
    banner.textContent = '⚡ NurAuto: ' + text;
  }

  let busy = false;

  async function processActiveJob() {
    if (busy) return;
    const job = getStore(JOB_KEY);
    if (!job || !Array.isArray(job.items) || job.items.length === 0) return;
    if (Date.now() - (job.createdAt || 0) > 15 * 60 * 1000) {
      setStore(JOB_KEY, null);
      return;
    }

    const idx = job.currentIndex || 0;
    if (idx >= job.items.length) {
      setStore(JOB_KEY, null);
      return;
    }

    busy = true;
    try {
      const currentItem = job.items[idx];
      showFloatingBanner(`Tayyorlanmoqda (${idx + 1}/${job.items.length})...`);

      let input = findPromptInput();
      if (!input) {
        for (let wait = 0; wait < 25; wait++) {
          input = findPromptInput();
          if (input) break;

          const newProjBtn = findNewProjectButton();
          if (newProjBtn) {
            showFloatingBanner('"+ Новый проект" tugmasi bosilmoqda...');
            humanClick(newProjBtn);
            await sleep(2500);
          } else {
            await sleep(800);
          }
        }
      }

      input = findPromptInput();
      if (!input) {
        showFloatingBanner('Loyiha oynasi ochilishi kutilmoqda...');
        busy = false;
        return;
      }

      const beforeMedia = snapshotMediaUrls();

      showFloatingBanner(`Prompt yozilmoqda (${idx + 1}/${job.items.length})...`);
      emitToStudio({
        type: 'PROGRESS',
        jobId: job.id,
        done: idx,
        total: job.items.length,
        batchSize: job.items.length,
        message: `Flow: prompt yozilmoqda (${idx + 1}/${job.items.length})...`,
      });

      setPromptValue(input, currentItem.prompt);
      await sleep(700);

      const submitBtn = findSubmitButton(input);
      showFloatingBanner('Generatsiya boshlanmoqda...');
      if (submitBtn) {
        humanClick(submitBtn);
      } else {
        input.dispatchEvent(
          new KeyboardEvent('keydown', {
            key: 'Enter',
            code: 'Enter',
            keyCode: 13,
            which: 13,
            bubbles: true,
          })
        );
      }

      job.currentIndex = idx + 1;
      setStore(JOB_KEY, job);

      showFloatingBanner(`Generatsiya kutilmoqda (${idx + 1}/${job.items.length})...`);
      emitToStudio({
        type: 'PROGRESS',
        jobId: job.id,
        done: idx,
        total: job.items.length,
        batchSize: job.items.length,
        message: `Flow'da generatsiya qilinmoqda (${idx + 1}/${job.items.length})...`,
      });

      const found = await waitForNewMedia(beforeMedia, 120000);
      if (found && found.src) {
        try {
          const mediaData = await fetchAsBase64(found.src);
          emitToStudio({
            type: 'ITEM',
            jobId: job.id,
            id: currentItem.id,
            mimeType: mediaData.mimeType,
            base64: mediaData.base64,
            isVideo: found.isVideo,
          });
        } catch {}
      }

      if (job.currentIndex >= job.items.length) {
        emitToStudio({
          type: 'DONE',
          jobId: job.id,
          stats: { done: job.items.length, total: job.items.length, cancelled: false },
        });
        showFloatingBanner('Barcha kadrlar tayyor! NurAuto sahifasiga qayting ✓');
        setStore(JOB_KEY, null);
      }
    } catch (err) {
      console.error('[NurAuto Userscript Error]', err);
    } finally {
      busy = false;
    }
  }

  setInterval(processActiveJob, 1500);
  setTimeout(processActiveJob, 800);
})();
