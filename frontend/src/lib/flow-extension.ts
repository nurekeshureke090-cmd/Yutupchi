/**
 * NurAuto Flow Bridge kengaytmasi va Tampermonkey Userscript bilan aloqa.
 *
 * Kengaytma flow.google.com'ni avtomatlashtiradi: "+ Новый проект" bosadi,
 * promptni yozadi, Generate bosadi va natijani qaytaradi.
 */

const PAGE = 'nurauto';
const EXT = 'nurauto-ext';

export const EXTENSION_NAME = 'NurAuto Flow Bridge';

export interface FlowItem {
  id: string;
  prompt: string;
  mode: 'image' | 'video';
}

export interface FlowProgress {
  phase: 'preparing' | 'sending' | 'generating' | 'uploading' | 'done' | 'error';
  current: number;
  total: number;
  batchSize: number;
  message: string;
}

export interface FlowMedia {
  id: string;
  mimeType: string;
  base64: string;
  isVideo: boolean;
}

export interface FlowRunResult {
  media: FlowMedia[];
  errors: Array<{ id: string; error: string }>;
  cancelled: boolean;
}

interface ExtMessage {
  source: string;
  type: string;
  jobId?: string;
  version?: string;
  done?: number;
  current?: number;
  total?: number;
  batchSize?: number;
  message?: string;
  id?: string;
  mimeType?: string;
  base64?: string;
  isVideo?: boolean;
  error?: string;
  stats?: { done: number; total: number; cancelled: boolean };
}

function post(msg: Record<string, unknown>): void {
  window.postMessage({ source: PAGE, ...msg }, '*');
  if (msg.type === 'PING') {
    window.postMessage({ source: 'nurauto-web', type: 'NURAUTO_EXT_PING' }, '*');
  } else if (msg.type === 'START') {
    const payload = {
      source: 'nurauto-web',
      type: 'NURAUTO_RUN_FLOW',
      jobId: msg.jobId,
      items: msg.items,
      ts: Date.now(),
    };
    window.postMessage(payload, '*');
    // Shared DOM attribute bridge for Firefox/Android Tampermonkey sandbox
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-nurauto-job', JSON.stringify(payload));
    }
  } else if (msg.type === 'CANCEL') {
    window.postMessage({ source: 'nurauto-web', type: 'NURAUTO_CANCEL_FLOW', jobId: msg.jobId }, '*');
    if (typeof document !== 'undefined') {
      document.documentElement.removeAttribute('data-nurauto-job');
    }
  }
}

/**
 * Kengaytma yoki Userscript o'rnatilganini tekshirish.
 */
export function isExtensionInstalled(): boolean {
  if (typeof document === 'undefined') return false;
  return Boolean(
    document.querySelector('meta[name="nurauto-flow-extension"], meta[name="nurauto-flow-ext"]')
  );
}

/** Kengaytma versiyasi (o'rnatilmagan bo'lsa null) */
export function extensionVersion(): string | null {
  if (typeof document === 'undefined') return null;
  const meta = document.querySelector(
    'meta[name="nurauto-flow-extension"], meta[name="nurauto-flow-ext"]'
  );
  return meta?.getAttribute('content') ?? null;
}

/**
 * Kengaytmani ping qilish — haqiqatan javob berishini yoki meta belgisini tekshiradi.
 */
export function pingExtension(timeoutMs = 2000): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (isExtensionInstalled()) return Promise.resolve(true);

  return new Promise((resolve) => {
    let settled = false;

    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.removeEventListener('message', onMessage);
      clearInterval(metaCheck);
      resolve(ok);
    };

    const onMessage = (event: MessageEvent<ExtMessage>) => {
      const data = event.data;
      if (!data || data.source !== EXT) return;
      if (
        data.type === 'PONG' ||
        data.type === 'READY' ||
        data.type === 'NURAUTO_EXT_PONG' ||
        data.type === 'NURAUTO_EXT_READY'
      ) {
        finish(true);
      }
    };

    window.addEventListener('message', onMessage);
    post({ type: 'PING' });

    const metaCheck = setInterval(() => {
      if (isExtensionInstalled()) {
        finish(true);
      }
    }, 200);

    setTimeout(() => {
      finish(isExtensionInstalled());
    }, timeoutMs);
  });
}

/**
 * Promptlarni Flow'da generatsiya qilish.
 */
export function runFlow(
  items: FlowItem[],
  handlers: {
    onProgress?: (p: FlowProgress) => void;
    onMedia?: (m: FlowMedia) => void;
  } = {}
): { promise: Promise<FlowRunResult>; cancel: () => void } {
  const jobId = `job-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const media: FlowMedia[] = [];
  const errList: Array<{ id: string; error: string }> = [];

  let cancel = () => { /* replaced below */ };

  const promise = new Promise<FlowRunResult>((resolve, reject) => {
    if (typeof window === 'undefined') {
      reject(new Error('Brauzer muhiti kerak'));
      return;
    }

    let finished = false;
    let lastDomEventTs = 0;

    const cleanup = () => {
      window.removeEventListener('message', onMessage);
      clearInterval(domPoll);
    };

    const finish = (cancelled: boolean) => {
      if (finished) return;
      finished = true;
      cleanup();
      resolve({ media, errors: errList, cancelled });
    };

    const fail = (error: string) => {
      if (finished) return;
      finished = true;
      cleanup();
      reject(new Error(error));
    };

    const handleExtPayload = (msg: ExtMessage) => {
      if (!msg || msg.source !== EXT) return;
      if (msg.jobId && msg.jobId !== jobId) return;

      switch (msg.type) {
        case 'PROGRESS':
        case 'NURAUTO_FLOW_PROGRESS':
          handlers.onProgress?.({
            phase: 'generating',
            current: msg.done ?? msg.current ?? 0,
            total: msg.total ?? items.length,
            batchSize: msg.batchSize ?? 20,
            message: msg.message ?? '',
          });
          break;

        case 'ITEM':
        case 'NURAUTO_FLOW_ITEM': {
          if (!msg.id || !msg.base64) break;
          if (media.some((m) => m.id === msg.id)) break;
          const item: FlowMedia = {
            id: msg.id,
            mimeType: msg.mimeType ?? 'image/png',
            base64: msg.base64,
            isVideo: Boolean(msg.isVideo),
          };
          media.push(item);
          handlers.onMedia?.(item);
          break;
        }

        case 'ITEM_ERROR':
          if (msg.id) errList.push({ id: msg.id, error: msg.error ?? "Noma'lum xato" });
          break;

        case 'DONE':
        case 'NURAUTO_FLOW_DONE':
          finish(Boolean(msg.stats?.cancelled));
          break;

        case 'ERROR':
          fail(msg.error ?? 'Kengaytma xatosi');
          break;

        case 'DISCONNECTED':
          fail('Kengaytma uzildi');
          break;
      }
    };

    const onMessage = (event: MessageEvent<ExtMessage>) => {
      handleExtPayload(event.data);
    };

    window.addEventListener('message', onMessage);

    // Poll shared DOM attribute for Firefox Tampermonkey events
    const domPoll = setInterval(() => {
      if (typeof document === 'undefined') return;
      const raw = document.documentElement.getAttribute('data-nurauto-event');
      if (!raw) return;
      try {
        const parsed = JSON.parse(raw) as { ts?: number; payload?: ExtMessage };
        if (parsed.ts && parsed.ts > lastDomEventTs && parsed.payload) {
          lastDomEventTs = parsed.ts;
          handleExtPayload({ ...parsed.payload, source: EXT });
        }
      } catch {
        // ignore invalid json
      }
    }, 400);

    cancel = () => {
      post({ type: 'CANCEL', jobId });
      finish(true);
    };

    handlers.onProgress?.({
      phase: 'preparing',
      current: 0,
      total: items.length,
      batchSize: 20,
      message: 'Flow ochilmoqda...',
    });

    post({ type: 'START', jobId, items });
  });

  return { promise, cancel: () => cancel() };
}
