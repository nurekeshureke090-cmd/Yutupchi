/**
 * NurAuto Flow Bridge — orkestrator (v1.3.0).
 *
 * Barcha promptlarni bitta xabarda ("20 tasini birdaniga generatsiya qil va davom et")
 * yuboradi, 20 talik limitdan so'ng avtomatik "Next (8 tadan davom et)" yuborib,
 * tayyor rasmlarni oqim tarzida NurAuto sahifasiga qaytaradi.
 */

const FLOW_URL = 'https://labs.google/fx/ru/tools/flow';
const FLOW_MATCH = ['https://flow.google.com/*', 'https://labs.google/*'];

const jobs = new Map();

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function findFlowTabs() {
  const tabs = await chrome.tabs.query({ url: FLOW_MATCH });
  return tabs.filter((t) => t.id !== undefined);
}

function waitForTabReady(tabId, timeoutMs = 45000) {
  return new Promise((resolve) => {
    const deadline = Date.now() + timeoutMs;

    const check = async () => {
      if (Date.now() > deadline) { resolve(false); return; }
      try {
        const tab = await chrome.tabs.get(tabId);
        if (tab.status === 'complete') {
          await sleep(2500);
          resolve(true);
          return;
        }
      } catch {
        resolve(false);
        return;
      }
      setTimeout(check, 600);
    };

    check();
  });
}

async function pingTab(tabId, attempts = 5) {
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await chrome.tabs.sendMessage(tabId, { type: 'FLOW_PING' });
      if (res?.ok) return true;
    } catch {}
    await sleep(1500);
  }
  return false;
}

async function ensureProjectOnTab(tabId) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await chrome.tabs.sendMessage(tabId, {
        type: 'FLOW_ENSURE_PROJECT',
        timeoutMs: 18000,
      });
      if (res?.ok) return true;
    } catch {
      await waitForTabReady(tabId, 20000);
    }
    await sleep(1500);
  }
  return false;
}

async function ensureSingleFlowTab() {
  let tabs = await findFlowTabs();
  if (tabs.length === 0) {
    const created = await chrome.tabs.create({ url: FLOW_URL, active: true });
    await waitForTabReady(created.id);
    tabs = [created];
  } else {
    try {
      await chrome.tabs.update(tabs[0].id, { active: true });
    } catch {}
  }

  const tab = tabs[0];
  if (await pingTab(tab.id)) {
    await ensureProjectOnTab(tab.id);
    return tab;
  }
  return null;
}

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

async function runJob(jobId, items, emit) {
  const state = { cancelled: false };
  jobs.set(jobId, state);

  const total = items.length;
  emit({
    type: 'PROGRESS',
    done: 0,
    total,
    batchSize: 20,
    message: `Flow va "+ Новый проект" tayyorlanmoqda (${total} ta prompt)...`,
  });

  const tab = await ensureSingleFlowTab();
  if (!tab) {
    emit({
      type: 'ERROR',
      error: "Flow tabi ochilmadi yoki tizimga kirilmagan. flow.google.com'ga kirib, qayta urinib ko'ring.",
    });
    jobs.delete(jobId);
    return;
  }

  // Snapshot baseline URLs before sending master prompt
  const snapRes = await chrome.tabs.sendMessage(tab.id, { type: 'FLOW_SNAPSHOT_URLS' }).catch(() => null);
  const baselineSet = new Set(snapRes?.urls || []);
  const capturedSet = new Set();
  let capturedCount = 0;

  // Send 1 combined Master Prompt with all items + "20 tasini birdaniga generatsiya qil va davom et"
  const masterPrompt = buildMasterBatchPrompt(items);
  const sendRes = await chrome.tabs
    .sendMessage(tab.id, { type: 'FLOW_SEND_TEXT', text: masterPrompt })
    .catch((err) => ({ ok: false, error: err?.message }));

  if (!sendRes?.ok) {
    emit({
      type: 'ERROR',
      error: sendRes?.error || 'Master promptni yuborib bo\'lmadi',
    });
    jobs.delete(jobId);
    return;
  }

  let batchesSent = 1;
  let lastSentAt = Date.now();
  const maxBatches = Math.ceil(total / 4) + 3;

  emit({
    type: 'PROGRESS',
    done: 0,
    total,
    batchSize: 20,
    message: `Barcha ${total} ta prompt bitta ro'yxatda yuborildi (20 talik batch)...`,
  });

  while (capturedCount < total && !state.cancelled) {
    await sleep(2200);
    if (state.cancelled) break;

    const status = await chrome.tabs.sendMessage(tab.id, { type: 'FLOW_SNAPSHOT_URLS' }).catch(() => null);
    if (!status?.ok) continue;

    // Stream any newly generated images
    for (const src of status.urls || []) {
      if (baselineSet.has(src) || capturedSet.has(src)) continue;
      capturedSet.add(src);
      const targetItem = items[Math.min(capturedCount, total - 1)];
      capturedCount++;

      const imgRes = await chrome.tabs
        .sendMessage(tab.id, { type: 'FLOW_FETCH_IMAGE', src })
        .catch(() => null);

      if (imgRes?.ok && imgRes.base64) {
        emit({
          type: 'ITEM',
          id: targetItem.id,
          mimeType: imgRes.mimeType || 'image/png',
          base64: imgRes.base64,
          isVideo: false,
        });
      }

      emit({
        type: 'PROGRESS',
        done: Math.min(capturedCount, total),
        total,
        batchSize: batchesSent === 1 ? 20 : 8,
        message: `${Math.min(capturedCount, total)}/${total} rasm tayyor`,
      });
    }

    if (capturedCount >= total) break;

    const msSinceLastSend = Date.now() - lastSentAt;
    if (status.generating || msSinceLastSend < 12000) {
      continue;
    }

    // Wait 3s and verify Flow really paused (e.g. after 20-limit asking to continue with 8)
    await sleep(3000);
    const recheck = await chrome.tabs.sendMessage(tab.id, { type: 'FLOW_SNAPSHOT_URLS' }).catch(() => null);
    if (!recheck?.ok || recheck.generating) continue;

    if (batchesSent >= maxBatches) break;

    const nextPrompt = buildNextContinuationPrompt(items, capturedCount);
    const nextRes = await chrome.tabs
      .sendMessage(tab.id, { type: 'FLOW_SEND_TEXT', text: nextPrompt })
      .catch(() => null);

    if (nextRes?.ok) {
      batchesSent++;
      lastSentAt = Date.now();
      emit({
        type: 'PROGRESS',
        done: capturedCount,
        total,
        batchSize: 8,
        message: `20 talik limitdan so'ng "Next" (keyingi 8 ta) yuborildi (${capturedCount}/${total})...`,
      });
    }
  }

  jobs.delete(jobId);
  emit({
    type: 'DONE',
    stats: { done: capturedCount, total, cancelled: state.cancelled },
  });
}

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== 'nurauto') return;

  port.onMessage.addListener(async (msg) => {
    if (msg?.type === 'PING') {
      port.postMessage({ type: 'PONG', version: chrome.runtime.getManifest().version });
      return;
    }

    if (msg?.type === 'CANCEL') {
      const state = jobs.get(msg.jobId);
      if (state) state.cancelled = true;
      return;
    }

    if (msg?.type === 'START') {
      const { jobId, items } = msg;
      if (!Array.isArray(items) || items.length === 0) {
        port.postMessage({ type: 'ERROR', jobId, error: "Promptlar bo'sh" });
        return;
      }

      const emit = (payload) => {
        try {
          port.postMessage({ ...payload, jobId });
        } catch {}
      };

      try {
        await runJob(jobId, items, emit);
      } catch (err) {
        emit({ type: 'ERROR', error: err?.message || String(err) });
      }
    }
  });
});

chrome.runtime.onMessage.addListener((msg, _sender, respond) => {
  if (msg?.type === 'POPUP_STATUS') {
    (async () => {
      const tabs = await findFlowTabs();
      const settings = await chrome.storage.local.get('settings');
      respond({
        flowTabs: tabs.length,
        activeJobs: jobs.size,
        settings: settings.settings || {},
        version: chrome.runtime.getManifest().version,
      });
    })();
    return true;
  }

  if (msg?.type === 'OPEN_FLOW') {
    chrome.tabs.create({ url: FLOW_URL, active: true });
    respond({ ok: true });
    return false;
  }

  return false;
});
