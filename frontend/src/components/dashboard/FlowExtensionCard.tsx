'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { Check, ChevronDown, Download, RefreshCw, Sparkles } from 'lucide-react';

interface Props {
  status: 'checking' | 'ready' | 'missing';
  version: string | null;
  onRecheck: () => void;
  accent: string;
}

export default function FlowExtensionCard({ status, version, onRecheck, accent }: Props) {
  const [showOptionalExt, setShowOptionalExt] = useState(false);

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
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-xl border px-4 py-3"
      style={{ borderColor: `${accent}33`, background: `${accent}0a` }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <Sparkles size={15} style={{ color: accent }} className="shrink-0" />
          <p className="text-[13px] font-medium text-white">
            Bepul 16:9 AI Rasm generatori tayyor (kengaytmasiz ham to&apos;liq ishlaydi)
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowOptionalExt((v) => !v)}
          className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-white transition-colors"
        >
          <span>PK Chrome kengaytmasi (ixtiyoriy)</span>
          <ChevronDown
            size={13}
            className={`transition-transform duration-200 ${showOptionalExt ? 'rotate-180' : ''}`}
          />
        </button>
      </div>

      {showOptionalExt && (
        <div className="mt-3 border-t border-white/[0.06] pt-3 space-y-2.5 text-[12px] text-[var(--text-secondary)]">
          <p className="text-[11px] text-[var(--text-tertiary)]">
            Kompyuterdagi Chrome brauzerida flow.google.com oynasini avtomatik boshqarish uchun ixtiyoriy kengaytma:
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/extension/nurauto-flow-extension.zip"
              download
              className="btn btn-secondary btn-sm"
            >
              <Download size={13} /> Flow Bridge (.zip v1.1.0)
            </a>
            <button type="button" onClick={onRecheck} className="btn btn-ghost btn-sm">
              <RefreshCw size={13} /> Tekshirish
            </button>
          </div>
        </div>
      )}
    </motion.div>
  );
}
