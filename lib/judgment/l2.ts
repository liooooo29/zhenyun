// lib/judgment/l2.ts
// L2 体裁判定解析：引擎输出 → { form, cipaiId, confidence, reason }；校验 + 兜底
// 判定只前置定 form（生成契约不变）；置信度低要明说（导语里落判词）。
import { resolveCipai } from '../cipai/index.ts';
import type { Form } from '../hooks/usePoemState';

export interface L2Hit {
  form: Form;
  cipaiId: string | null;
  confidence: 'high' | 'low';
  reason: string; // 判词一句（≤15字），进结果导语
}

const FORMS: Form[] = ['jueju', 'lvshi', 'ci', 'modern'];

const REASON_BY_RULE: Record<Form, string> = {
  jueju: '四句收得住，余味宜留在言外',
  lvshi: '八句铺得开，容得下起承转合',
  ci: '长短句起伏，衬得此想',
  modern: '语感是现代，自由分行更贴',
};

// 解析并校验引擎输出；关键字段缺失/非法 → null（调用方兜底）
export function parseL2(parsed: unknown): L2Hit | null {
  if (!parsed || typeof parsed !== 'object') return null;
  const o = parsed as Record<string, unknown>;
  const form = o.form;
  if (typeof form !== 'string' || !FORMS.includes(form as Form)) return null;

  let cipaiId: string | null = null;
  if (form === 'ci') {
    const raw = typeof o.cipaiId === 'string' ? o.cipaiId.trim() : '';
    cipaiId = resolveCipai(raw) ? raw : null; // 非法 id 收敛为 null（交词牌下拉默认）
  }

  const confidence: 'high' | 'low' = o.confidence === 'low' ? 'low' : 'high';
  const rawReason = typeof o.reason === 'string' ? o.reason.trim() : '';
  // 判词限 20 字内，超长截断（导语是一行文案，不是小作文）
  const reason = rawReason ? [...rawReason].slice(0, 20).join('') : REASON_BY_RULE[form as Form];

  return { form: form as Form, cipaiId, confidence, reason };
}
