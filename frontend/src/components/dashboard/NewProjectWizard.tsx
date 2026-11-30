'use client';

import { useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { X, Upload, Sparkles, Check } from 'lucide-react';
import { useSettings } from '@/context/SettingsContext';
import { getUI } from '@/lib/i18n';
import { createProject, detectLanguage, saveProjects, loadProjects, type ProjectFormat } from '@/lib/projects';

const FORMATS: Array<{ value: ProjectFormat; label: string; hint: string }> = [
  { value: '16:9', label: '16:9', hint: 'YouTube' },
  { value: '9:16', label: '9:16', hint: 'Shorts' },
  { value: '1:1', label: '1:1', hint: 'Kvadrat' },
  { value: '4:5', label: '4:5', hint: 'Portret' },
];

const GENRES = [
  'Tarixiy hujjatli film',
  'Qahramonlar hikoyasi',
  'True crime',
  'Ilmiy ommabop',
  'Biografiya',
  'Shorts',
  'Slayd-shou',
];

const STYLES = [
  { id: 'avto', label: 'Avto', prompt: '' },
  { id: 'fotorealizm', label: 'Fotorealizm', prompt: 'photorealistic, cinematic lighting, 8k' },
  { id: '2d', label: '2D illyustratsiya', prompt: '2D illustration, flat colors, clean lines' },
  { id: '3d', label: '3D illyustratsiya', prompt: '3D illustration, Pixar style, soft lighting' },
  { id: 'anime', label: 'Anime', prompt: 'anime style, vibrant colors, detailed' },
  { id: 'stikmen', label: 'Stikmen', prompt: 'stickman style, minimalist, black background' },
  { id: 'custom', label: "O'z uslubim", prompt: '' },
];

interface Props {
  open: boolean;
  onClose: () => void;
  onCreated: (projectId: string) => void;
}

export default function NewProjectWizard({ open, onClose, onCreated }: Props) {
  const { language, characters, addCharacter } = useSettings();
  const t = getUI(language);
  const [step, setStep] = useState(1);
  const [topic, setTopic] = useState('');
  const [scriptText, setScriptText] = useState('');
  const [detectedLang, setDetectedLang] = useState('');
  const [format, setFormat] = useState<ProjectFormat>('16:9');
  const [genre, setGenre] = useState<string>(GENRES[0] ?? "Tarixiy hujjatli film");
  const [selectedStyles, setSelectedStyles] = useState<string[]>(['avto']);
  const [customStyle, setCustomStyle] = useState('');
  const [selectedCharacterId, setSelectedCharacterId] = useState<string | null>(null);
  const [charName, setCharName] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const canContinue = topic.trim().length >= 2 && scriptText.trim().length >= 20;

  const handleContinue = () => {
    if (!canContinue) {
      toast.error('Mavzu va matn kiriting (matn kamida 20 belgi)');
      return;
    }
    setDetectedLang(detectLanguage(scriptText));
    setStep(2);
  };

  const toggleStyle = (id: string) => {
    setSelectedStyles((prev) => (prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]));
  };

  const autoPickStyle = () => {
    const text = (topic + ' ' + scriptText).toLowerCase();
    let picked = 'avto';
    if (text.includes('jinoyat') || text.includes('crime') || text.includes('qotil') || text.includes('seyf')) picked = 'fotorealizm';
    else if (text.includes('tarix') || text.includes('history') || text.includes('imperiya') || text.includes('urush')) picked = 'fotorealizm';
    else if (text.includes('multfilm') || text.includes('anime') || text.includes('bolalar')) picked = 'anime';
    else if (text.includes('ilm') || text.includes('science') || text.includes('texnolog')) picked = '2d';
    setSelectedStyles([picked]);
    toast.success(`Uslub avtomatik tanlandi: ${STYLES.find((s) => s.id === picked)?.label}`);
  };

  const handleCharacterUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const name = charName.trim() || file.name.replace(/\.[^.]+$/, '');
      addCharacter({ name, imageDataUrl: dataUrl });
      setCharName('');
      toast.success('Personaj saqlandi — endi har safar qayta yuklash shart emas');
    };
    reader.readAsDataURL(file);
  };

  const handleCreate = () => {
    const project = createProject({
      title: topic.trim(),
      topic: topic.trim(),
      scriptText: scriptText.trim(),
      detectedLanguage: detectedLang || detectLanguage(scriptText),
      format,
      genre,
      styles: selectedStyles,
      customStyle: customStyle.trim(),
      characterId: selectedCharacterId,
    });
    const all = loadProjects();
    saveProjects([project, ...all]);
    toast.success('Loyiha yaratildi!');
    setStep(1);
    setTopic('');
    setScriptText('');
    setDetectedLang('');
    setSelectedStyles(['avto']);
    setCustomStyle('');
    onCreated(project.id);
    onClose();
  };

  const progress = useMemo(() => (step === 1 ? 50 : 100), [step]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="modal-overlay"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            className="modal-box"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between">
              <h3 className="text-[18px] font-extrabold text-white">
                {step === 1 ? t.step1Topic : t.step2Settings}
              </h3>
              <button type="button" onClick={onClose} className="icon-button" aria-label={t.cancel}>
                <X size={20} />
              </button>
            </div>

            <div className="wizard-progress mb-6">
              <div className="wizard-progress-fill" style={{ width: `${progress}%` }} />
            </div>

            {step === 1 && (
              <div className="space-y-4">
                <div>
                  <label className="field-label">{t.topicName}</label>
                  <input
                    type="text"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder={t.topicExample}
                    className="field-input"
                  />
                </div>
                <div>
                  <label className="field-label">{t.readyText}</label>
                  <textarea
                    rows={8}
                    value={scriptText}
                    onChange={(e) => setScriptText(e.target.value)}
                    placeholder="Ovozga aylantiriladigan to'liq ssenariy matnini shu yerga joylashtiring..."
                    className="field-input font-mono text-[12px] leading-[1.6]"
                  />
                  <p className="mt-2 text-[11px] text-[var(--text-tertiary)]">{t.readyTextHint}</p>
                  <p className="mt-1 text-[11px] text-[var(--text-muted)]">{scriptText.length} belgi</p>
                </div>
                {detectedLang && (
                  <p className="rounded-lg border border-emerald-500/20 bg-emerald-500/[0.06] px-3 py-2 text-[12px] text-emerald-300">
                    ✓ {t.detectedLang}: {detectedLang}
                  </p>
                )}
                <div className="flex items-center justify-between gap-3 pt-2">
                  <button type="button" onClick={onClose} className="btn-ghost-dark">{t.cancel}</button>
                  <button type="button" onClick={handleContinue} className="btn-yellow">{t.continueBtn}</button>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-5">
                <div>
                  <label className="field-label">{t.videoFormat}</label>
                  <div className="format-grid">
                    {FORMATS.map((f) => (
                      <button
                        key={f.value}
                        type="button"
                        onClick={() => setFormat(f.value)}
                        className={`format-card ${format === f.value ? 'active' : ''}`}
                      >
                        <div className="text-[16px] font-extrabold text-white">{f.label}</div>
                        <div className="text-[11px] text-[var(--text-tertiary)]">{f.hint}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="field-label">{t.genre}</label>
                  <div className="chip-row">
                    {GENRES.map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setGenre(g)}
                        className={`genre-chip ${genre === g ? 'active' : ''}`}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="field-label">{t.addCharacter}</label>
                  <p className="mb-2 text-[11px] text-[var(--text-tertiary)]">{t.characterHint}</p>
                  {characters.length > 0 && (
                    <div className="mb-3 flex flex-wrap gap-2">
                      {characters.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setSelectedCharacterId(selectedCharacterId === c.id ? null : c.id)}
                          className={`relative overflow-hidden rounded-xl border-2 transition ${selectedCharacterId === c.id ? 'border-[#facc15]' : 'border-transparent'}`}
                          title={c.name}
                        >
                          <img src={c.imageDataUrl} alt={c.name} className="h-14 w-14 object-cover" />
                          {selectedCharacterId === c.id && (
                            <span className="absolute inset-0 grid place-items-center bg-black/40 text-[#facc15]">
                              <Check size={18} />
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={charName}
                      onChange={(e) => setCharName(e.target.value)}
                      placeholder="Personaj nomi"
                      className="field-input flex-1"
                    />
                    <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleCharacterUpload} />
                    <button type="button" onClick={() => fileRef.current?.click()} className="btn-ghost-dark inline-flex items-center gap-2">
                      <Upload size={14} /> Rasm yuklash
                    </button>
                  </div>
                </div>

                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <label className="field-label !mb-0">{t.visualStyle}</label>
                    <button type="button" onClick={autoPickStyle} className="btn-ghost-dark inline-flex items-center gap-1.5 !py-1.5 !px-3 text-[12px]">
                      <Sparkles size={13} /> {t.autoStyle}
                    </button>
                  </div>
                  <div className="style-grid">
                    {STYLES.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => toggleStyle(s.id)}
                        className={`style-card ${selectedStyles.includes(s.id) ? 'active' : ''}`}
                      >
                        <div className="text-[13px] font-bold text-white">{s.label}</div>
                      </button>
                    ))}
                  </div>
                  <p className="mt-2 text-[11px] text-[var(--text-tertiary)]">Uslublarni aralashtirish mumkin (masalan 2D + true crime)</p>
                  {selectedStyles.includes('custom') && (
                    <textarea
                      rows={2}
                      value={customStyle}
                      onChange={(e) => setCustomStyle(e.target.value)}
                      placeholder={t.customStyle}
                      className="field-input mt-3"
                    />
                  )}
                </div>

                <div className="flex items-center justify-between gap-3 pt-2">
                  <button type="button" onClick={() => setStep(1)} className="btn-ghost-dark">{t.back}</button>
                  <div className="flex gap-2">
                    <button type="button" onClick={onClose} className="btn-ghost-dark">{t.cancel}</button>
                    <button type="button" onClick={handleCreate} className="btn-yellow">{t.createProject}</button>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
