// lib/flow/drafts.ts — 多稿落笔：数据形状与纯变更（一处决定）
// 「写哪种」选几样就出几稿，每样一首；稿与稿同题不同形式，各自落笔各自存档。
import type { Form } from '../poem/form';
import type { FormKey, GenJob } from './settings';
import type { UsageLike } from './stages';

export interface Draft {
  key: FormKey;
  form: Form;
  variant?: string | null; // 绝/律的五七变体（自写台的稿带；AI 稿没有）
  cipaiId: string | null;
  title: string;      // 落定前＝题（用户原话）；引擎题名落定后被覆盖
  subject: string;    // 题（用户原话全文）——存档与「再作」之用，不被覆盖
  lines: string[];
  styleIds: string[]; // 本次注入（展示＝注入，详情记录）
  refIds: string[];
  status: 'queued' | 'writing' | 'done' | 'error';
  err: string;
  thinking: number;   // 思考估算字（还没落句的空窗报它）
  startedAt: number | null;
  endedAt: number | null;
  usage: UsageLike | null;
  rhymeNote: string | null; // 落成后的校韵结果注（合韵「X」部 / 现代诗 · 不校韵）
  workId: string | null; // 存档 id（有则 upsert 幂等，不重复建条）
}

export function draftsFromPlan(plan: GenJob[]): Draft[] {
  return plan.map((j) => ({
    key: j.key,
    form: j.form,
    cipaiId: j.cipaiId,
    title: j.title,
    subject: j.title,
    lines: [],
    styleIds: [...j.styleIds],
    refIds: [...j.refIds],
    status: 'queued' as const,
    err: '',
    thinking: 0,
    startedAt: null,
    endedAt: null,
    usage: null,
    rhymeNote: null,
    workId: null,
  }));
}

/** 落定即存档（每稿一条近作，旧稿不覆盖）；无行无题的空稿不存 */
export function draftSavable(d: Draft): boolean {
  return d.status === 'done' && d.lines.some((l) => l.trim());
}
