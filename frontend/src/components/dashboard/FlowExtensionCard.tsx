'use client';

import { motion } from 'framer-motion';
import { Check, Chrome, Download, Loader2, RefreshCw } from 'lucide-react';

interface Props {
  status: 'checking' | 'ready' | 'missing';
  version: string | null;
  onRecheck: () => void;
  accent: string;
}

const STEPS = [
  'Kengaytmani (.zip) yuklab oling (v1.1.0 — "+ Новый проект" tugmasini avtomatik bosadi)',
  'Kompyuterda Chrome (yoki telefonda Mises / Kiwi Browser) ichida chrome://extensions sahifasini ochib, "Developer mode"ni yoqing',
  '"Load unpacked" (yoki "+ from .zip") bosib, kengaytmani yuklang',
  'flow.google.com\'ga Google akkauntingiz bilan kiring — kengaytma o\'zi "+ Новый проект" bosib, promptni yuboradi',
];

export default function FlowExtensionCard({ status, version, onRecheck, accent }: Props) {
  if (status === 'ready') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-xl border px-4 py-3"
        style={{ borderColor: 'rgba(34,197,94,0.25)', background: 'rgba(34,197,94,0.06)' }}
      >
        <div className="flex items-center gap-2.5">
          <Check size={15} className="shrink-0 text-green-400" />
          <p className="text-[13px] font-medium text-green-300">
            Flow Bridge ulandi (+ Новый проект avtomatik bosiladi)
          </p>
          {version && (
            <span className="badge badge-neutral ml-auto shrink-0 text-[10px]">v{version}</span>
          )}
        </div>
        <p className="mt-1.5 text-[11px] leading-[1.5] text-[var(--text-muted)]">
          Promptlar avtomatik flow.google.com&apos;dagi &quot;+ Новый проект&quot; ichiga yozilib generatsiya qilinadi.
        </p>
      </motion.div>
    );
  }

  if (status === 'checking') {
    return (
      <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <Loader2 size={15} className="shrink-0 animate-spin text-[var(--text-muted)]" />
          <p className="text-[13px] text-[var(--text-secondary)]">Kengaytma tekshirilmoqda...</p>
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="card"
      style={{ borderColor: 'rgba(251,191,36,0.2)' }}
    >
      <div className="flex items-start gap-3">
        <span
          className="grid h-10 w-10 shrink-0 place-items-center rounded-xl"
          style={{ background: `${accent}1f`, color: accent }}
        >
          <Chrome size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-semibold text-white">
            Flow&apos;da &quot;+ Новый проект&quot; va promptni avtomatik bosish uchun Flow Bridge (v1.1.0) kerak
          </p>
          <p className="mt-1 text-[12px] leading-[1.55] text-[var(--text-tertiary)]">
            Brauzer xavfsizligi sababli oddiy veb-sahifa boshqa sayt (flow.google.com) ichidagi tugmalarni
            kengaytmasiz bosa olmaydi. Telefonda <strong>Mises Browser</strong> yoki <strong>Kiwi Browser</strong>,
            kompyuterda esa <strong>Chrome</strong> orqali kengaytmani bir marta o&apos;rnating.
          </p>
        </div>
      </div>

      <ol className="mt-4 space-y-2">
        {STEPS.map((step, i) => (
          <li key={i} className="flex gap-2.5 text-[12px] leading-[1.55] text-[var(--text-secondary)]">
            <span
              className="mt-0.5 grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full font-mono text-[10px] font-semibold"
              style={{ background: `${accent}1f`, color: accent }}
            >
              {i + 1}
            </span>
            {step}
          </li>
        ))}
      </ol>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <a
          href="/extension/nurauto-flow-extension.zip"
          download
          className="btn btn-primary btn-sm"
        >
          <Download size={14} /> Kengaytmani yuklab olish (v1.1.0)
        </a>
        <button type="button" onClick={onRecheck} className="btn btn-secondary btn-sm">
          <RefreshCw size={14} /> Qayta tekshirish
        </button>
      </div>
    </motion.div>
  );
}
