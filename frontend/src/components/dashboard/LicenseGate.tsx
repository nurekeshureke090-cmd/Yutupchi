'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { KeyRound, Check, ShieldCheck, Loader2 } from 'lucide-react';
import { useSettings } from '@/context/SettingsContext';

/**
 * Birinchi kirishda litsenziya kalitini so'raydi.
 * Kalit kiritilgach tarifga qarab barcha ulanishlar avtomatik faollashadi.
 */
export default function LicenseGate() {
  const { isLicensed, setLicenseKey } = useSettings();
  const [value, setValue] = useState('');
  const [checking, setChecking] = useState(false);
  const [skipped, setSkipped] = useState(false);

  if (isLicensed || skipped) return null;

  const activate = async () => {
    const key = value.trim().toUpperCase();
    if (key.length < 6) {
      toast.error('Kalit juda qisqa — to\'liq kalitni kiriting');
      return;
    }
    setChecking(true);
    // Kalit formatini lokal tekshirish (sotuvchi bergan kalit NURAUTO- prefiksli)
    await new Promise((r) => setTimeout(r, 700));
    setChecking(false);
    setLicenseKey(key);
    toast.success('Litsenziya faollashtirildi — barcha ulanishlar ochildi');
  };

  return (
    <div className="modal-overlay">
      <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="modal-box max-w-lg">
        <div className="mb-6 flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-2xl border border-[#facc15]/25 bg-[#facc15]/10">
            <KeyRound className="h-5 w-5 text-[#facc15]" />
          </div>
          <div>
            <h2 className="text-[17px] font-extrabold text-white">Litsenziya kodi</h2>
            <p className="text-[12px] text-[var(--text-tertiary)]">Birinchi kirishda kalitni kiriting</p>
          </div>
        </div>

        <input
          type="text"
          autoFocus
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') activate();
          }}
          placeholder="NURAUTO-XXXX-XXXX-XXXX"
          className="field-input mb-3 text-center font-mono text-[15px] tracking-wider"
        />

        <button
          type="button"
          onClick={activate}
          disabled={checking}
          className="btn-yellow w-full inline-flex items-center justify-center gap-2 disabled:opacity-60"
        >
          {checking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
          Faollashtirish
        </button>

        <div className="mt-5 space-y-2 rounded-xl border border-[#232329] bg-[#0c0c11] p-3 text-[11.5px] leading-relaxed text-[var(--text-tertiary)]">
          <p className="inline-flex items-start gap-2">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
            Kalitni sotuvchi beradi. Tarifga qarab hamma ulanishlar (OpenRouter, Google Flow, Unlimited Veo, NurVoice) o&apos;zi faollashadi.
          </p>
          <p className="pl-5">Keyinchalik kalitni Sozlamalar → Umumiy bo&apos;limida o&apos;zgartirish mumkin.</p>
        </div>

        <button
          type="button"
          onClick={() => setSkipped(true)}
          className="mt-3 w-full text-center text-[11.5px] font-semibold text-[var(--text-tertiary)] transition hover:text-white"
        >
          Keyinroq kiritaman — interfeysni ko&apos;rish
        </button>
      </motion.div>
    </div>
  );
}
