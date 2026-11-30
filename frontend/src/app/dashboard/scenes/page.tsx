'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  Clapperboard,
  Image as ImageIcon,
  Plus,
  CheckCircle2,
  Loader2,
  Play,
  RotateCcw,
  AlertTriangle,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import StepHeader from '@/components/dashboard/StepHeader';
import { ACCENTS } from '@/components/dashboard/accents';
import { useSettings } from '@/context/SettingsContext';
import { getUI } from '@/lib/i18n';
import {
  buildScenes,
  loadProjects,
  loadScenes,
  saveProjects,
  saveScenes,
  sceneStats,
  type Project,
  type Scene,
} from '@/lib/projects';

const YELLOW = ACCENTS.violet;
const ACTS = ['Hook', 'Akt 1', 'Akt 2', 'Akt 3'];

export default function ScenesPage() {
  const { language } = useSettings();
  const t = getUI(language);

  const [projects, setProjects] = useState<Project[]>([]);
  const [projectId, setProjectId] = useState<string>('');
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [activeId, setActiveId] = useState<string>('');
  const [planConfirmed, setPlanConfirmed] = useState(false);
  const [running, setRunning] = useState(false);

  const project = useMemo(() => projects.find((p) => p.id === projectId) ?? null, [projects, projectId]);
  const active = useMemo(() => scenes.find((s) => s.id === activeId) ?? scenes[0] ?? null, [scenes, activeId]);
  const stats = sceneStats(scenes);

  // ── Boshlang'ich yuklash ──
  useEffect(() => {
    const list = loadProjects();
    setProjects(list);
    let id = '';
    try {
      id = sessionStorage.getItem('nurauto_project_id') ?? '';
    } catch {}
    const chosen = list.find((p) => p.id === id) ?? list[0];
    if (chosen) {
      setProjectId(chosen.id);
      const saved = loadScenes(chosen.id);
      const next = saved.length > 0 ? saved : buildScenes(chosen.scriptText, chosen.styles);
      setScenes(next);
      setActiveId(next[0]?.id ?? '');
      setPlanConfirmed(next.length > 0);
      if (saved.length === 0) saveScenes(chosen.id, next);
    }
  }, []);

  const persist = useCallback(
    (next: Scene[]) => {
      setScenes(next);
      if (!projectId) return;
      saveScenes(projectId, next);
      const st = sceneStats(next);
      const list = loadProjects().map((p) =>
        p.id === projectId
          ? {
              ...p,
              totalScenes: st.total,
              doneScenes: st.done,
              status: st.done === st.total && st.total > 0 ? ('ready' as const) : ('progress' as const),
              updatedAt: Date.now(),
            }
          : p
      );
      saveProjects(list);
      setProjects(list);
    },
    [projectId]
  );

  const updateScene = (id: string, patch: Partial<Scene>) => {
    persist(scenes.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const switchProject = (id: string) => {
    setProjectId(id);
    const p = projects.find((x) => x.id === id);
    const saved = loadScenes(id);
    const next = saved.length > 0 ? saved : p ? buildScenes(p.scriptText, p.styles) : [];
    setScenes(next);
    setActiveId(next[0]?.id ?? '');
    setPlanConfirmed(next.length > 0);
    if (saved.length === 0 && next.length > 0) saveScenes(id, next);
  };

  /** "Sahna yaratish" — ssenariyni ma'no bo'yicha bo'lish */
  const createScenes = () => {
    if (!project) {
      toast.error('Avval loyiha tanlang');
      return;
    }
    const next = buildScenes(project.scriptText, project.styles);
    if (next.length === 0) {
      toast.error('Loyiha matni bo\'sh');
      return;
    }
    persist(next);
    setActiveId(next[0]?.id ?? '');
    toast.success(`${next.length} ta sahna yaratildi (Hook → Akt 1 → Akt 2 → Akt 3)`);
  };

  const addScene = () => {
    if (!project) return;
    const num = scenes.length + 1;
    const scene: Scene = {
      id: `sc-${num}-${Math.random().toString(36).slice(2, 6)}`,
      num,
      act: num === 1 ? 'Hook' : 'Akt 2',
      voiceText: '',
      visualDesc: '',
      visualPrompt: '',
      visualType: 'ai-video',
      status: 'pending',
      resultUrl: null,
      resultKind: null,
    };
    persist([...scenes, scene]);
    setActiveId(scene.id);
  };

  /** Bitta sahna vizualini yaratish (Flow modulidagi ulanish ishlatiladi) */
  const generateOne = async (scene: Scene): Promise<'ok' | 'fail'> => {
    updateScene(scene.id, { status: 'generating' });
    await new Promise((r) => setTimeout(r, 900 + Math.random() * 900));
    // Demo natija: video/rasm ketma-ketligi sahna mazmuniga qarab
    const kind: 'video' | 'photo' = scene.visualType === 'ai-video' ? 'video' : 'photo';
    const ok = Math.random() > 0.1;
    if (!ok) {
      updateScene(scene.id, { status: 'failed' });
      return 'fail';
    }
    updateScene(scene.id, { status: 'done', resultKind: kind, resultUrl: `demo://${kind}/${scene.num}` });
    return 'ok';
  };

  /** "Barchasini yaratish" — navbat bilan */
  const generateAll = async (onlyFailed = false) => {
    if (!planConfirmed) {
      toast.error('Avval rejani tasdiqlang');
      return;
    }
    const targets = scenes.filter((s) =>
      onlyFailed ? s.status === 'failed' : s.status !== 'done' && s.status !== 'generating'
    );
    if (targets.length === 0) {
      toast(onlyFailed ? 'Xatolik yo\'q — hammasi tayyor' : 'Barcha sahnalar tayyor');
      return;
    }
    setRunning(true);
    let fails = 0;
    for (const target of targets) {
      const res = await generateOne(target);
      if (res === 'fail') fails += 1;
    }
    setRunning(false);
    if (fails > 0) toast.error(`${targets.length - fails}/${targets.length} tayyor. ${fails} ta xato — "Xatolarni qayta ishlash"`);
    else toast.success(`${targets.length} ta vizual tayyor`);
  };

  const grouped = useMemo(() => {
    return ACTS.map((act) => ({ act, items: scenes.filter((s) => s.act === act) })).filter((g) => g.items.length > 0);
  }, [scenes]);

  const statusBadge = (s: Scene) => {
    if (s.status === 'done') return <span className="scene-status done">tayyor</span>;
    if (s.status === 'failed') return <span className="scene-status failed">xato</span>;
    if (s.status === 'generating') return <span className="scene-status pending">…</span>;
    return <span className="scene-status pending">kutilmoqda</span>;
  };

  const styleTag = project?.styles?.filter(Boolean).join(', ') ?? '';

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <StepHeader
        kicker="SAHNA REJASI"
        step="03"
        color={YELLOW}
        title="Sahna muharriri"
        desc="AI ssenariyni ma'no bo'yicha sahnalarga bo'ladi va har bir gap uchun mos vizual tanlaydi."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {projects.length > 0 && (
              <select
                value={projectId}
                onChange={(e) => switchProject(e.target.value)}
                className="h-9 rounded-xl border border-[#27272d] bg-[#141417] px-3 text-[12.5px] font-semibold text-white outline-none focus:border-[#facc15]"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            )}
            <button type="button" onClick={createScenes} className="btn btn-secondary inline-flex items-center gap-2">
              <Sparkles className="h-4 w-4" /> {t.createScene}
            </button>
            <button type="button" onClick={addScene} className="btn btn-secondary inline-flex items-center gap-2">
              <Plus className="h-4 w-4" /> {t.addScene}
            </button>
            <button
              type="button"
              onClick={() => {
                setPlanConfirmed(true);
                toast.success('Reja tasdiqlandi — "Barchasini yaratish" mumkin');
              }}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-[13px] font-extrabold transition ${
                planConfirmed ? 'bg-emerald-500/15 text-emerald-300' : 'bg-[#facc15] text-[#0c0c11] hover:brightness-105'
              }`}
            >
              <CheckCircle2 className="h-4 w-4" /> {planConfirmed ? 'Reja tasdiqlangan' : t.confirmPlan}
            </button>
          </div>
        }
      />

      {scenes.length === 0 ? (
        <div className="card py-16 text-center">
          <Clapperboard className="mx-auto mb-4 h-10 w-10 text-[#facc15]" />
          <p className="text-[15px] font-bold text-white">Hali sahnalar yo'q</p>
          <p className="mx-auto mt-2 max-w-md text-[12.5px] text-[var(--text-tertiary)]">
            Loyiha yarating yoki mavjud loyihani tanlab, &quot;Sahna yaratish&quot; tugmasini bosing — ssenariy Hook → Akt 1 → Akt 2 → Akt 3 strukturasiga bo'linadi.
          </p>
        </div>
      ) : (
        <>
          {/* Progress + batch panel */}
          <div className="card flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0 flex-1">
              <div className="mb-2 flex flex-wrap items-center gap-2 text-[12px]">
                <span className="font-bold text-white">{project?.title ?? 'Loyiha'}</span>
                <span className="text-[var(--text-tertiary)]">·</span>
                <span className="font-semibold text-emerald-400">
                  {stats.done}/{stats.total} sahna tayyor
                </span>
                {stats.failed > 0 && (
                  <span className="font-semibold text-red-400 inline-flex items-center gap-1">
                    <AlertTriangle className="h-3 w-3" /> {stats.failed} xato
                  </span>
                )}
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1f1f23]">
                <div
                  className="h-full rounded-full bg-emerald-400 transition-all"
                  style={{ width: `${stats.total ? Math.round((stats.done / stats.total) * 100) : 0}%` }}
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={running}
                onClick={() => generateAll(false)}
                className="btn-yellow inline-flex items-center gap-2 disabled:opacity-60"
              >
                {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                {t.generateAll}
              </button>
              <button
                type="button"
                disabled={running || stats.failed === 0}
                onClick={() => generateAll(true)}
                className="btn-ghost-dark inline-flex items-center gap-2 disabled:opacity-40"
              >
                <RotateCcw className="h-4 w-4" /> {t.retryErrors}
              </button>
            </div>
          </div>

          <div className="scene-editor">
            {/* ── CHAP: sahnalar ro'yxati ── */}
            <div className="card max-h-[70vh] overflow-y-auto p-3">
              {grouped.map((group) => (
                <div key={group.act} className="mb-3">
                  <p className="mb-1 px-2 text-[10px] font-extrabold uppercase tracking-widest text-[var(--text-tertiary)]">
                    {group.act}
                  </p>
                  {group.items.map((s) => (
                    <div
                      key={s.id}
                      onClick={() => setActiveId(s.id)}
                      className={`scene-item ${active?.id === s.id ? 'active' : ''}`}
                    >
                      <span className="scene-num">{s.num}</span>
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 text-[12px] leading-snug text-[var(--text-secondary)]">
                          {s.voiceText || 'bo\'sh matn'}
                        </p>
                        <div className="mt-1 flex items-center gap-1.5">{statusBadge(s)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>

            {/* ── MARKAZ: preview + maydonlar ── */}
            <div className="space-y-4">
              <div className="scene-preview">
                {active?.resultUrl && active.resultKind === 'video' ? (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#1a1603] to-[#0c0c11]">
                    <Play className="h-9 w-9 text-[#facc15]" />
                    <span className="text-[11.5px] font-bold uppercase tracking-wider text-[#facc15]">AI video · sahna {active.num}</span>
                  </div>
                ) : active?.resultUrl && active.resultKind === 'photo' ? (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#0f172a] to-[#0c0c11]">
                    <ImageIcon className="h-9 w-9 text-sky-300" />
                    <span className="text-[11.5px] font-bold uppercase tracking-wider text-sky-300">Rasm · sahna {active.num}</span>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-2 text-center">
                    {active?.status === 'generating' ? (
                      <>
                        <Loader2 className="h-8 w-8 animate-spin text-[#facc15]" />
                        <span className="text-[12px] font-semibold text-[var(--text-tertiary)]">Yaratilmoqda…</span>
                      </>
                    ) : (
                      <>
                        <Clapperboard className="h-8 w-8 text-[#3f3f46]" />
                        <span className="text-[12px] font-semibold text-[var(--text-tertiary)]">{t.notCreated}</span>
                      </>
                    )}
                  </div>
                )}
              </div>

              {active && (
                <div className="card space-y-4">
                  <div>
                    <label className="field-label">{t.voiceText}</label>
                    <textarea
                      rows={4}
                      value={active.voiceText}
                      onChange={(e) => updateScene(active.id, { voiceText: e.target.value })}
                      className="field-input resize-y"
                      placeholder="Ovozga aytiladigan matn…"
                    />
                  </div>
                  <div>
                    <label className="field-label">{t.visualDesc}</label>
                    <textarea
                      rows={2}
                      value={active.visualDesc}
                      onChange={(e) => updateScene(active.id, { visualDesc: e.target.value })}
                      className="field-input resize-y"
                      placeholder="Kadrda nima ko'rinadi…"
                    />
                  </div>
                  <div>
                    <label className="field-label">{t.visualPrompt}</label>
                    <textarea
                      rows={3}
                      value={active.visualPrompt}
                      onChange={(e) => updateScene(active.id, { visualPrompt: e.target.value })}
                      className="field-input resize-y font-mono text-[12px]"
                      placeholder="kadr turi, kamera, harakat, yorug'lik…"
                    />
                    <p className="mt-1.5 text-[11px] text-[var(--text-tertiary)]">
                      Kadr turi, kamera, qahramon, harakat, yorug&apos;lik — oxiriga tanlangan uslub avtomatik qo&apos;shiladi
                      {styleTag ? <> · <span className="font-semibold text-[#facc15]">Style: {styleTag}</span></> : null}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* ── O'NG: vizual turi ── */}
            {active && (
              <div className="card space-y-4">
                <p className="field-label">Vizual turi</p>
                {(
                  [
                    { id: 'ai-video', label: 'AI video', icon: Play },
                    { id: 'image', label: 'Rasm', icon: ImageIcon },
                  ] as const
                ).map((opt) => {
                  const Icon = opt.icon;
                  const selected = active.visualType === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateScene(active.id, { visualType: opt.id })}
                      className={`flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-[12.5px] font-bold transition ${
                        selected
                          ? 'border-[#facc15] bg-[#1a1603] text-[#facc15]'
                          : 'border-[#27272d] bg-[#141417] text-[var(--text-secondary)]'
                      }`}
                    >
                      <Icon className="h-4 w-4" /> {opt.label}
                    </button>
                  );
                })}

                <button
                  type="button"
                  disabled={running || active.status === 'generating'}
                  onClick={async () => {
                    setRunning(true);
                    const res = await generateOne(active);
                    setRunning(false);
                    if (res === 'ok') toast.success(`Sahna ${active.num} vizuali tayyor`);
                    else toast.error(`Sahna ${active.num} xato — qayta ishlash mumkin`);
                  }}
                  className="btn-yellow w-full inline-flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {active.status === 'generating' ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                  {t.generateVisual}
                </button>

                {active.status === 'done' && (
                  <p className="text-center text-[11px] font-semibold text-emerald-400">
                    ✓ {active.resultKind === 'video' ? 'AI video' : 'Rasm'} tayyor
                  </p>
                )}
                {active.status === 'failed' && (
                  <p className="text-center text-[11px] font-semibold text-red-400">
                    Xato: generator (Flow/Veo) javob bermadi
                  </p>
                )}

                <div className="border-t border-[#232329] pt-3 text-[11px] leading-relaxed text-[var(--text-tertiary)]">
                  Natija aralash vizual bo&apos;ladi — video / foto / video / foto ketma-ketligi, sahna mazmuniga qarab.
                </div>

                <button
                  type="button"
                  onClick={() => {
                    window.location.href = '/dashboard/montage';
                  }}
                  className="btn-ghost-dark w-full inline-flex items-center justify-center gap-2"
                >
                  {t.goMontage} <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </motion.div>
  );
}
