'use client';
// lib/hooks/useSession.ts
// 会话状态机：说想 → 设置（AI 先手，逐项可改）→ 落笔（多稿落笔）→ 成诗（干净诗页）
// 修改只有一个门：〔再作〕→ 设置 →〔重新生成〕；每稿落定即入近作（各自存档，不覆盖）。
// 「写哪种」选几样出几稿并发落笔（队列三路上限）；引擎抖动重试契约照旧（仅「退出码」重试一次）。
import { useCallback, useMemo, useRef, useState } from 'react';
import { generatePoem, type CheckLine } from './useEngine';
import type { Form } from '@/lib/poem/form';
import { landedLines } from '@/lib/engine/extract';
import { rhymeNoteOf, type FlowInput } from '@/lib/flow/stages';
import {
  defaultCipaiId, defaultSettings, draftPlan, expectedLines, faNoteOf, keyOfForm,
  pickRef, pickStyle, recoOf, reseedSettings, titleOf, toggleForm,
  type GenJob, type RecoOf, type Settings,
} from '@/lib/flow/settings';
import { draftsFromPlan, type Draft } from '@/lib/flow/drafts';

export type Phase = 'say' | 'settings' | 'writing' | 'done' | 'write';

/** 近作一条（/api/save 的载荷）：title＝诗题（题的首句），subject 为「题」全文（「再作」预填用，旧档没有） */
export interface WorkLike {
  id: string;
  title: string;
  subject?: string;
  form: string;
  variant?: string | null; // 绝/律的五七变体（自写台的稿带；AI 稿没有）
  cipaiId?: string | null;
  lines: string[];
  styleIds?: string[];
  refIds?: string[];
  extra?: string;
  book?: string;
  loneGoose?: string;
}

interface Session {
  phase: Phase;
  settings: Settings;
  drafts: Draft[];
  idx: number;
  kept: boolean;
}

const freshSettings = (): Settings => ({
  subject: '', forms: ['七绝'], styleId: null, refId: null, touched: { style: false, ref: false }, model: '',
});

export function useSession() {
  const [sess, setSess] = useState<Session>({
    phase: 'say', settings: freshSettings(), drafts: [], idx: 0, kept: false,
  });
  const sessRef = useRef(sess);
  sessRef.current = sess;
  // 代数：换代（重新生成/载入/新作）后，旧代在跑的 run 只存档不补字（防跨代串写）
  const genIdRef = useRef(0);

  // 荐法候选与种子随题而生（改题 ⇒ 重新荐过）
  const reco: RecoOf = useMemo(() => recoOf(sess.settings.subject), [sess.settings.subject]);

  const patchDraft = useCallback((i: number, p: Partial<Draft>) => {
    setSess((c) => ({ ...c, drafts: c.drafts.map((d, k) => (k === i ? { ...d, ...p } : d)) }));
  }, []);

  // 存档（upsert 幂等）：每稿一条近作；存好广播刷新侧栏
  const persist = useCallback(async (
    i: number,
    w: { title: string; subject: string; form: Form; cipaiId: string | null; lines: string[]; styleIds: string[]; refIds: string[]; workId: string | null },
  ) => {
    if (!w.lines.some((l) => l.trim())) return;
    try {
      const r = await fetch('/api/save', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          id: w.workId ?? undefined,
          title: w.title, subject: w.subject,
          form: w.form, cipaiId: w.cipaiId, lines: w.lines,
          styleIds: w.styleIds, refIds: w.refIds,
          extra: '', book: 'pingshui', loneGoose: 'off',
        }),
      });
      const out = (await r.json()) as { id?: string };
      if (out?.id) patchDraft(i, { workId: out.id });
      if (typeof window !== 'undefined') window.dispatchEvent(new Event('works:changed'));
    } catch { /* 静默：这次没存上不挡读诗，下次变更再试 */ }
  }, [patchDraft]);

  // 单稿跑一轮：落句合并 + 思考帧照旧；「退出码」重试一次，空闲超时/取消绝不自动重跑
  const run = useCallback(async (i: number, job: GenJob) => {
    const gid = genIdRef.current; // 本代；换代后 patch 一律不进（只存档）
    const patch = (p: Partial<Draft>) => { if (genIdRef.current === gid) patchDraft(i, p); };
    const startedAt = Date.now();
    patch({
      status: 'writing', lines: [], title: job.title, err: '', thinking: 0,
      startedAt, endedAt: null, usage: null, rhymeNote: null,
    });
    try {
      let res: Awaited<ReturnType<typeof generatePoem>>;
      // 引擎偶发退出码错误（本机路由器瞬时故障）→ 自动重试一次。
      // 重试契约（与 drivers/frames.ts 互指）：仅消息含「退出码」＝CLI 真实退出码可重试；
      // 空闲超时/取消是我们的决定，绝不自动重跑（240s 撞墙×2 白等 8 分钟的教训）
      for (let attempt = 1; ; attempt++) {
        try {
          res = await generatePoem(
            { form: job.form, cipaiId: job.cipaiId, title: job.title, styleIds: job.styleIds, refIds: job.refIds, extra: '', book: 'pingshui', model: job.model },
            (text) => {
              const lines = landedLines(text);
              if (lines.length) patch({ lines });
            },
            (tokens) => patch({ thinking: tokens }),
          );
          break;
        } catch (e) {
          const msg = e instanceof Error ? e.message : '生成失败';
          if (attempt === 1 && msg.includes('退出码')) continue;
          throw e;
        }
      }
      const check = res.check as { lines?: CheckLine[] } | null;
      const lines = res.lines.filter((l) => l.trim());
      // 诗题＝题的首句（不采引擎自拟）；整句是题，只进详情
      const title = titleOf(job.title) || '未题';
      patch({
        title, lines, status: 'done', endedAt: Date.now(),
        usage: res.usage ?? null, rhymeNote: rhymeNoteOf(check?.lines),
      });
      // 落定即入近作（各自存档，不覆盖；换代后落的旧稿也照入）
      void persist(i, {
        title, subject: job.title, form: job.form, cipaiId: job.cipaiId,
        lines, styleIds: job.styleIds, refIds: job.refIds,
        workId: genIdRef.current === gid ? sessRef.current.drafts[i]?.workId ?? null : null,
      });
    } catch (e) {
      patch({ status: 'error', err: e instanceof Error ? e.message : '生成失败', endedAt: Date.now() });
    }
  }, [patchDraft, persist]);

  /* ── 阶段动作 ── */

  // 说想 → 设置：AI 先手（拟写哪种与词牌、荐诗风/参考一对）
  const say = useCallback((subject: string) => {
    const r = recoOf(subject);
    genIdRef.current++; // 换代：旧代在跑的 run 只存档
    setSess((c) => ({
      ...c, phase: 'settings',
      settings: defaultSettings(subject, r.seed),
      drafts: [], idx: 0, kept: false,
    }));
  }, []);

  // 题[定]：改题 ⇒ 写法重新荐过（荐角标回来）；写哪种不动
  const editSubject = useCallback((subject: string) => {
    const r = recoOf(subject);
    setSess((c) => ({ ...c, settings: reseedSettings(c.settings, subject, r.seed) }));
  }, []);

  const applyToggleForm = useCallback((key: Settings['forms'][number]) => {
    setSess((c) => ({ ...c, settings: toggleForm(c.settings, key) }));
  }, []);

  const applyStyle = useCallback((styleId: string | null) => {
    setSess((c) => ({ ...c, settings: pickStyle(c.settings, styleId, reco.pairs) }));
  }, [reco.pairs]);

  const applyRef = useCallback((refId: string | null) => {
    setSess((c) => ({ ...c, settings: pickRef(c.settings, refId, reco.pairs) }));
  }, [reco.pairs]);

  // model 是工作台旋钮：空＝跟随 CLI 默认（不进荐法、不随题重荐）
  const applyModel = useCallback((model: string) => {
    setSess((c) => ({ ...c, settings: { ...c.settings, model } }));
  }, []);

  // 〔作诗/重新生成〕：按「写哪种」出稿计划逐稿并发落笔（旧稿已各自入近作，不覆盖）
  const startGen = useCallback(() => {
    const c = sessRef.current;
    genIdRef.current++; // 换代：重新生成的旧稿入近作，但旧 run 不碰新稿
    const plan = draftPlan(c.settings, reco.cipaiId ?? defaultCipaiId);
    const drafts = draftsFromPlan(plan);
    setSess((s) => ({ ...s, phase: 'writing', drafts, idx: 0, kept: false }));
    plan.forEach((job, i) => void run(i, job));
  }, [reco.cipaiId, run]);

  // 〔再作〕：回设置（预填）——修改的唯一门
  const again = useCallback(() => {
    setSess((s) => ({ ...s, phase: 'settings' }));
  }, []);

  // 〔或自己写 →〕：进自写台（不借 AI；稿与存档归 usePoemState 管）
  const openManual = useCallback(() => {
    setSess((s) => ({ ...s, phase: 'write' }));
  }, []);

  // 〔用这稿〕：留下（升到近作顶）
  const keep = useCallback(() => {
    const c = sessRef.current;
    const d = c.drafts[c.idx];
    if (!d) return;
    setSess((s) => ({ ...s, kept: true }));
    void persist(c.idx, {
      title: d.title, subject: d.subject, form: d.form, cipaiId: d.cipaiId,
      lines: d.lines, styleIds: d.styleIds, refIds: d.refIds, workId: d.workId,
    });
  }, [persist]);

  const select = useCallback((i: number) => {
    setSess((s) => (s.drafts[i] ? { ...s, idx: i } : s));
  }, []);

  const step = useCallback((di: number) => {
    setSess((s) => {
      const n = s.drafts.length;
      if (!n) return s;
      return { ...s, idx: (s.idx + di + n) % n };
    });
  }, []);

  // 再试（单稿失败）：同题同法重跑这稿
  const retry = useCallback((i: number) => {
    const d = sessRef.current.drafts[i];
    if (!d || d.status === 'writing') return;
    void run(i, {
      key: d.key, form: d.form, cipaiId: d.cipaiId,
      title: d.subject, styleIds: d.styleIds, refIds: d.refIds,
      model: sessRef.current.settings.model, // model 是工作台旋钮：重试按当前旋钮跑
    });
  }, [run]);

  // 侧栏近作载入：读诗页直入（写法照录这稿，不再荐）
  const loadWork = useCallback((w: WorkLike) => {
    const form = (w.form === 'ci' || w.form === 'modern' || w.form === 'lvshi' ? w.form : 'jueju') as Form;
    const key = keyOfForm(form);
    const subject = w.subject?.trim() ? w.subject : w.title;
    const d: Draft = {
      key, form, variant: w.variant ?? null, cipaiId: w.cipaiId ?? null,
      title: w.title || '未题', subject,
      lines: [...w.lines], styleIds: [...(w.styleIds ?? [])], refIds: [...(w.refIds ?? [])],
      status: 'done', err: '', thinking: 0,
      startedAt: null, endedAt: null, usage: null, rhymeNote: null,
      workId: w.id,
    };
    genIdRef.current++; // 换代：载入读旧作，掐掉别的在跑
    setSess({
      phase: 'done',
      settings: {
        subject, forms: [key],
        styleId: w.styleIds?.[0] ?? null, refId: w.refIds?.[0] ?? null,
        touched: { style: true, ref: true }, // 这稿的写法是定过的，不再标「荐」
        model: sessRef.current.settings.model, // 工作台旋钮不随载入重置
      },
      drafts: [d], idx: 0, kept: true,
    });
  }, []);

  // ＋新作：回说想
  const newWork = useCallback(() => {
    genIdRef.current++; // 换代
    setSess({ phase: 'say', settings: freshSettings(), drafts: [], idx: 0, kept: false });
  }, []);

  /* ── 派生 ── */

  const busy = sess.drafts.some((d) => d.status === 'writing' || d.status === 'queued');
  const phase: Phase = sess.phase === 'writing' && !busy ? 'done' : sess.phase;
  const current = sess.drafts[sess.idx] ?? null;

  // 生成流程事实（FlowStrip 与详情共用一套注；「法」用明白句子，理由不印）
  const flowInput = useCallback((): FlowInput => {
    const d = sessRef.current.drafts[sessRef.current.idx];
    if (!d) {
      return {
        streaming: false, err: '', xingNote: '（空）', faNote: '', faReason: '',
        landed: 0, total: 1, elapsedSec: 0, modern: false, rhymeNote: null,
      };
    }
    return {
      streaming: d.status === 'writing' || d.status === 'queued',
      err: d.status === 'error' ? d.err : '',
      xingNote: d.subject.length > 12 ? `${d.subject.slice(0, 12)}…` : d.subject || '（空）',
      faNote: faNoteOf(d.key, d.styleIds[0] ?? null, d.refIds[0] ?? null),
      faReason: '',
      landed: d.lines.length,
      total: expectedLines(d.form, d.cipaiId),
      elapsedSec: Math.max(0, Math.floor(((d.endedAt ?? Date.now()) - (d.startedAt ?? Date.now())) / 1000)),
      thinking: d.thinking || undefined,
      modern: d.form === 'modern',
      rhymeNote: d.rhymeNote,
    };
  }, []);

  return {
    phase, settings: sess.settings, reco, drafts: sess.drafts, idx: sess.idx, kept: sess.kept,
    current, busy,
    say, editSubject,
    toggleForm: applyToggleForm, pickStyle: applyStyle, pickRef: applyRef, setModel: applyModel,
    startGen, again, keep, select, step, retry,
    loadWork, newWork, openManual, flowInput,
  };
}
