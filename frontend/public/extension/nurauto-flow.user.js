// ==UserScript==
// @name         NurAuto Flow Bridge (Auto + Новый проект, 20->8 Batch & Next)
// @namespace    https://nurautoklentga.vercel.app/
// @version      1.3.0
// @description  flow.google.com da "+ Новый проект" bosadi, barcha promptlarni bitta xabarda yuborib "20 tasini birdaniga generatsiya qil va davom et" deydi, limitdan keyin avtomatik "Next (8 tadan davom et)" yuboradi.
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

  const VERSION = '1.3.0';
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
      let m1 = document.querySelector('meta[name="nurauto-flow-extension"]');
      if (!m1) {
        m1 = document.createElement('meta');
        m1.name = 'nurauto-flow-extension';
        head.appendChild(m1);
      }
      m1.content = VERSION;

      let m2 = document.querySelector('meta[name="nurauto-flow-ext"]');
      if (!m2) {
        m2 = document.createElement('meta');
        m2.name = 'nurauto-flow-ext';
        head.appendChild(m2);
      }
      m2.content = VERSION;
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
        stage: 'need_initial_send',
        capturedCount: 0,
        capturedUrls: [],
        batchesSent: 0,
        lastSentAt: 0,
        createdAt: Date.now(),
      };
      setStore(JOB_KEY, job);

      sendToPage({
        type: 'PROGRESS',
        jobId: job.id,
        done: 0,
        total: items.length,
        batchSize: 20,
        message: 'flow.google.com ochilmoqda va barcha promptlar bitta ro\'yxatda yuborilmoqda...',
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
      'textarea[placeholder*="Что вы хотите" i]',
      'textarea[placeholder*="хотите создать" i]',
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

  /**
   * Check if Google Flow is currently busy generating ("Остановить" button or "%" progress visible)
   */
  function isFlowGenerating() {
    const buttons = document.querySelectorAll('button, [role="button"]');
    for (const btn of buttons) {
      if (!isVisible(btn)) continue;
      const txt = (
        (btn.innerText || btn.textContent || '') +
        ' ' +
        (btn.getAttribute('aria-label') || '') +
        ' ' +
        (btn.getAttribute('title') || '')
      )
        .trim()
        .toLowerCase();
      if (
        txt === 'остановить' ||
        txt.includes('остановить') ||
        txt === 'stop' ||
        txt.includes('stop generating')
      ) {
        return true;
      }
    }

    // Also check for active percentage indicator like "99 %" or "45 %" on cards
    const allSpans = document.querySelectorAll('span, div');
    for (const el of allSpans) {
      if (el.children.length > 0) continue;
      const t = (el.textContent || '').trim();
      if (/^\d{1,2}\s*%$/.test(t) && isVisible(el)) {
        return true;
      }
    }

    return false;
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
    // Never click submit if "Остановить" is visible!
    if (isFlowGenerating()) return null;

    const forbidden = [
      'остановить',
      'stop',
      'cancel',
      'отмена',
      'новый проект',
      'new project',
      'корзина',
      'свернуть',
      'collapse',
      'trash',
      'add',
      'добавить',
      'прикрепить',
    ];

    if (inputEl) {
      const inputRect = inputEl.getBoundingClientRect();
      let parent = inputEl.parentElement;
      for (let i = 0; i < 5 && parent; i++) {
        const localBtns = Array.from(
          parent.querySelectorAll('button:not([disabled]), [role="button"]:not([aria-disabled="true"])')
        ).filter((btn) => {
          if (!isVisible(btn)) return false;
          const label = (
            (btn.innerText || btn.textContent || '') +
            ' ' +
            (btn.getAttribute('aria-label') || '') +
            ' ' +
            (btn.getAttribute('title') || '')
          )
            .trim()
            .toLowerCase();
          if (label === '+') return false;
          if (forbidden.some((f) => label.includes(f))) return false;
          const r = btn.getBoundingClientRect();
          // Skip "+" attachment button on the far left of the input box
          if (r.left < inputRect.left + 48 && label.length <= 2) return false;
          return true;
        });

        if (localBtns.length > 0) {
          // Pick the rightmost button inside the prompt box (the Send button)
          localBtns.sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left);
          return localBtns[localBtns.length - 1];
        }
        parent = parent.parentElement;
      }
    }

    const words = [
      'создать',
      'сгенерировать',
      'отправить',
      'generate',
      'create',
      'submit',
      'arrow_upward',
      'arrow_forward',
      'send',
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
      if (forbidden.some((f) => label.includes(f))) continue;
      if (words.some((w) => label.includes(w))) {
        return btn;
      }
    }
    return null;
  }

  /**
   * Build ONE single master prompt containing all prompts numbered 1..N
   * plus the instruction to generate 20 at once and continue.
   */
  function buildMasterBatchPrompt(items) {
    if (items.length === 1) {
      return `${items[0].prompt}\n\nUshbu prompt bo'yicha 16:9 formatda 1 ta rasm generatsiya qil.`;
    }

    const numberedList = items
      .map((item, idx) => `${idx + 1}. ${item.prompt}`)
      .join('\n\n');

    return (
      `Quyidagi ${items.length} ta sahna uchun barcha rasm promptlari ro'yxati:\n\n` +
      `${numberedList}\n\n` +
      `MUHIM TOPSHIRIQ: Yuqoridagi promptlarning har biri uchun 1 tadan (16:9 formatda) jami 20 tasini birdaniga generatsiya qil va to'xtamasdan davom et! (Generate 20 images at once for the numbered prompts above, 1 image per prompt in 16:9 aspect ratio, and continue!)`
    );
  }

  /**
   * Build the "Next" continuation prompt when the 20-image limit pauses and asks to continue with 8 at a time.
   */
  function buildNextContinuationPrompt(items, startIdx) {
    const remaining = items.slice(startIdx, startIdx + 8);
    if (remaining.length === 0) {
      return 'Next — qolgan rasmlarni 8 tadan birdaniga generatsiya qilishda davom et! (Continue generating the next 8 images at once!)';
    }
    const subList = remaining
      .map((item, idx) => `${startIdx + idx + 1}. ${item.prompt}`)
      .join('\n');

    return (
      `Next — ha, keyingi 8 tasini birdaniga generatsiya qilishda davom et! (Continue generating the next batch of 8 images at once):\n\n` +
      `${subList}`
    );
  }

  function getGeneratedImageUrls() {
    const urls = [];
    const imgs = document.querySelectorAll('img[src]');
    for (const img of imgs) {
      const src = img.currentSrc || img.src || img.getAttribute('src');
      if (!src) continue;
      if (src.startsWith('data:image/svg')) continue;
      const rect = img.getBoundingClientRect();
      const w = img.naturalWidth || rect.width;
      const h = img.naturalHeight || rect.height;
      // Only include real generated images, not tiny icons/avatars
      if (w >= 180 && h >= 100) {
        if (!urls.includes(src)) {
          urls.push(src);
        }
      }
    }
    return urls;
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

  async function sendTextToFlowChat(text) {
    const input = findPromptInput();
    if (!input) return false;
    if (isFlowGenerating()) return false;

    setPromptValue(input, text);
    await sleep(650);

    if (isFlowGenerating()) return false;

    const submitBtn = findSubmitButton(input);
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
    return true;
  }

  let busy = false;

  async function processActiveJob() {
    if (busy) return;
    const job = getStore(JOB_KEY);
    if (!job || !Array.isArray(job.items) || job.items.length === 0) return;

    // Ignore jobs older than 30 minutes
    if (Date.now() - (job.createdAt || 0) > 30 * 60 * 1000) {
      setStore(JOB_KEY, null);
      return;
    }

    busy = true;
    try {
      // Ensure we are inside a project workspace (click "+ Новый проект" if on dashboard)
      let input = findPromptInput();
      if (!input) {
        const newProjBtn = findNewProjectButton();
        if (newProjBtn) {
          showFloatingBanner('"+ Новый проект" tugmasi bosilmoqda...');
          humanClick(newProjBtn);
          await sleep(2500);
          busy = false;
          return;
        }
        showFloatingBanner('Flow loyiha oynasi ochilishi kutilmoqda...');
        busy = false;
        return;
      }

      // STAGE 1: Send the single combined Master Prompt containing all prompts!
      if (!job.stage || job.stage === 'need_initial_send') {
        if (isFlowGenerating()) {
          showFloatingBanner('Flow band — tugashi kutilmoqda...');
          busy = false;
          return;
        }

        // Snapshot existing images before we send the master prompt
        job.baselineUrls = getGeneratedImageUrls();
        job.capturedUrls = [];
        job.capturedCount = 0;

        const masterPrompt = buildMasterBatchPrompt(job.items);
        showFloatingBanner(
          `Barcha ${job.items.length} ta prompt bitta xabarda yuborilmoqda (20 talik batch)...`
        );

        const sent = await sendTextToFlowChat(masterPrompt);
        if (sent) {
          job.stage = 'monitoring_batches';
          job.batchesSent = 1;
          job.lastSentAt = Date.now();
          job.lastNewImageAt = Date.now();
          setStore(JOB_KEY, job);

          emitToStudio({
            type: 'PROGRESS',
            jobId: job.id,
            done: 0,
            total: job.items.length,
            batchSize: 20,
            message: `Barcha ${job.items.length} ta prompt bitta ro'yxatda Flow'ga yuborildi (generatsiya boshlandi)...`,
          });
          showFloatingBanner(
            `Yuborildi! Rasmlar generatsiyasi kutilmoqda (0/${job.items.length})...`
          );
          await sleep(4000);
        }
        busy = false;
        return;
      }

      // STAGE 2: Monitor generated images & auto-send "Next (8 tadan davom et)" when batch pauses!
      if (job.stage === 'monitoring_batches') {
        const baselineSet = new Set(job.baselineUrls || []);
        const capturedSet = new Set(job.capturedUrls || []);
        const currentUrls = getGeneratedImageUrls();

        // Stream any newly completed images back to NurAuto Studio
        for (const src of currentUrls) {
          if (baselineSet.has(src) || capturedSet.has(src)) continue;
          const itemIndex = job.capturedCount || 0;
          const targetItem = job.items[Math.min(itemIndex, job.items.length - 1)];

          capturedSet.add(src);
          job.capturedUrls = Array.from(capturedSet);
          job.capturedCount = (job.capturedCount || 0) + 1;
          job.lastNewImageAt = Date.now();
          setStore(JOB_KEY, job);

          try {
            const mediaData = await fetchAsBase64(src);
            emitToStudio({
              type: 'ITEM',
              jobId: job.id,
              id: targetItem.id,
              mimeType: mediaData.mimeType,
              base64: mediaData.base64,
              isVideo: false,
            });
          } catch {}

          emitToStudio({
            type: 'PROGRESS',
            jobId: job.id,
            done: Math.min(job.capturedCount, job.items.length),
            total: job.items.length,
            batchSize: job.batchesSent === 1 ? 20 : 8,
            message: `Flow'da rasm tayyor bo'ldi (${Math.min(job.capturedCount, job.items.length)}/${job.items.length})`,
          });
        }

        // Check if all requested items have been generated!
        if ((job.capturedCount || 0) >= job.items.length) {
          emitToStudio({
            type: 'DONE',
            jobId: job.id,
            stats: {
              done: job.items.length,
              total: job.items.length,
              cancelled: false,
            },
          });
          showFloatingBanner(`Barcha ${job.items.length} ta rasm tayyor! ✓`);
          setStore(JOB_KEY, null);
          busy = false;
          return;
        }

        // Check if Flow is still actively generating ("Остановить" button or "%" indicator)
        const generatingNow = isFlowGenerating();
        const msSinceLastSend = Date.now() - (job.lastSentAt || 0);

        if (generatingNow || msSinceLastSend < 12000) {
          showFloatingBanner(
            `Generatsiya davom etmoqda (${job.capturedCount || 0}/${job.items.length})...`
          );
          busy = false;
          return;
        }

        // Flow is no longer showing "Остановить"! Wait 3s and re-verify it really paused
        await sleep(3000);
        if (isFlowGenerating()) {
          busy = false;
          return;
        }

        // Re-check if all items finished during the 3s pause
        if ((job.capturedCount || 0) >= job.items.length) {
          busy = false;
          return;
        }

        // Limit of 20 (or 8) reached and Flow is asking "8 tadan davom etaymi?" -> Send "Next"!
        const maxBatches = Math.ceil(job.items.length / 4) + 3;
        if ((job.batchesSent || 1) >= maxBatches) {
          emitToStudio({
            type: 'DONE',
            jobId: job.id,
            stats: {
              done: job.capturedCount || 0,
              total: job.items.length,
              cancelled: false,
            },
          });
          showFloatingBanner(`Generatsiya yakunlandi (${job.capturedCount || 0}/${job.items.length}) ✓`);
          setStore(JOB_KEY, null);
          busy = false;
          return;
        }

        const nextPrompt = buildNextContinuationPrompt(job.items, job.capturedCount || 0);
        showFloatingBanner(
          `"Next" yuborilmoqda — keyingi 8 ta rasm (${job.capturedCount || 0}/${job.items.length})...`
        );

        const sentNext = await sendTextToFlowChat(nextPrompt);
        if (sentNext) {
          job.batchesSent = (job.batchesSent || 1) + 1;
          job.lastSentAt = Date.now();
          setStore(JOB_KEY, job);

          emitToStudio({
            type: 'PROGRESS',
            jobId: job.id,
            done: job.capturedCount || 0,
            total: job.items.length,
            batchSize: 8,
            message: `20 talik limitdan so'ng "Next" (keyingi 8 ta) yuborildi (${job.capturedCount || 0}/${job.items.length})...`,
          });
          await sleep(4000);
        }
      }
    } catch (err) {
      console.error('[NurAuto Userscript Error]', err);
    } finally {
      busy = false;
    }
  }

  setInterval(processActiveJob, 1800);
  setTimeout(processActiveJob, 900);
})();
