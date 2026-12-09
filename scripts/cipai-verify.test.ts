// scripts/cipai-verify.test.ts — 词表常驻自检（例词回测的常驻形态）
// 只从落盘字段重跑结构闸：pingze→lines（句字数）、example 标点拆句、韵位行号、换韵组序、旧表兼容。
// 数据换代（重跑 import-cipu.ts）后本测试即是回归网。
import { describe, expect, test } from 'bun:test';
import { parseSep, splitExample } from './lib/cipai-convert';

interface Variant { id: string; label: string; lines: number[]; rhymes: number[] | number[][]; stanzas: number[]; tone: string; example: string; pingze: string[] }
interface Tune { id: string; name: string; variants: Variant[] }
const data = require('../lib/cipai/cipai.json') as { legacy: Record<string, string>; cipai: Tune[] };
const legacy = require('../lib/cipai/cipai-legacy.json') as { cipai: Array<{ id: string; name: string; lines: number[]; rhymes: number[] | number[][]; stanzas: number[] }> };

const allVariants = data.cipai.flatMap((t) => t.variants.map((v) => ({ tune: t, v })));

describe('词表结构自洽（五闸从存储字段重跑）', () => {
  test('规模：牌/体在量级上', () => {
    expect(data.cipai.length).toBeGreaterThanOrEqual(700);
    expect(allVariants.length).toBeGreaterThanOrEqual(2000);
  });

  test('pingze 拆句＝lines（句数与句字数逐一相等，无残段）', () => {
    const bad: string[] = [];
    for (const { v } of allVariants) {
      if (v.pingze.length === 0) continue; // 旧谱体（#L）无平仄串——旧表时代即无，不硬造
      const lens: number[] = [];
      let base = 0;
      for (const sep of v.pingze) {
        const ps = parseSep(sep, base);
        if (ps.some((p) => p.residue)) { bad.push(`${v.id} 残段`); break; }
        lens.push(...ps.map((p) => p.len));
        base += ps.reduce((a, p) => a + p.len, 0);
      }
      if (JSON.stringify(lens) !== JSON.stringify(v.lines)) bad.push(`${v.id} 句字数 ${JSON.stringify(lens)}≠${JSON.stringify(v.lines)}`);
    }
    expect(bad.slice(0, 5)).toEqual([]);
  });

  test('例词标点拆句＝lines（字数复原）', () => {
    const bad: string[] = [];
    for (const { v } of allVariants) {
      if (!v.example) continue;
      const lens = splitExample(v.example);
      if (JSON.stringify(lens) !== JSON.stringify(v.lines)) bad.push(`${v.id} 例词 ${JSON.stringify(lens)}≠${JSON.stringify(v.lines)}`);
    }
    expect(bad.slice(0, 5)).toEqual([]);
  });

  test('韵位行号在界内不重复；换韵组按位置序、组内升序', () => {
    const bad: string[] = [];
    for (const { v } of allVariants) {
      const groups = (Array.isArray(v.rhymes[0]) ? v.rhymes : [v.rhymes]) as number[][];
      const flat = groups.flat();
      if (flat.some((i) => i < 0 || i >= v.lines.length)) bad.push(`${v.id} 韵位出界`);
      if (new Set(flat).size !== flat.length) bad.push(`${v.id} 韵位重复`);
      if (groups.some((g) => JSON.stringify(g) !== JSON.stringify([...g].sort((a, b) => a - b)))) bad.push(`${v.id} 组内乱序`);
      if (groups.length > 1 && groups.some((g, i) => i > 0 && g[0] < groups[i - 1][0])) bad.push(`${v.id} 组序错`);
    }
    expect(bad.slice(0, 5)).toEqual([]);
  });

  test('标签规矩：#0＝正体，余＝又一体（例词首句）', () => {
    const bad = allVariants
      .filter(({ v }) => (v.id.endsWith('#0') ? v.label !== '正体' : !v.label.startsWith('又一体')))
      .map(({ v }) => `${v.id} ${v.label}`);
    expect(bad.slice(0, 5)).toEqual([]);
  });
});

describe('旧表兼容（旧存档续命）', () => {
  test('旧十牌的 id 都在新表（认领不断链）', () => {
    const ids = new Set(data.cipai.map((t) => t.id));
    expect(legacy.cipai.filter((e) => !ids.has(e.id)).map((e) => e.id)).toEqual([]);
  });

  test('legacy 映射指向真实存在的体', () => {
    const variantIds = new Set(allVariants.map(({ v }) => v.id));
    expect(Object.entries(data.legacy).filter(([, to]) => !variantIds.has(to))).toEqual([]);
  });

  test('十牌全部有 legacy 映射（无全同体的由旧谱体注入兜住）', () => {
    const unmapped = legacy.cipai.map((e) => e.id).filter((id) => !data.legacy[id]);
    expect(unmapped).toEqual([]);
  });

  test('旧存档方案不变：映射体的句式/韵位/分片与旧表逐字段相等', () => {
    // 这是「旧存档照常载入」的机器保证：不管映射落到 couyun 全同体还是旧谱体（#L），
    // 旧存档校验用的句式/韵位/分片必须与旧表一字不差。
    const bad: string[] = [];
    for (const o of legacy.cipai) {
      const target = allVariants.find(({ v }) => v.id === data.legacy[o.id])?.v;
      if (!target) { bad.push(`${o.id} 映射体缺失`); continue; }
      if (JSON.stringify(target.lines) !== JSON.stringify(o.lines)
        || JSON.stringify(target.rhymes) !== JSON.stringify(o.rhymes)
        || JSON.stringify(target.stanzas) !== JSON.stringify(o.stanzas)) {
        bad.push(`${o.id} 与旧表不一致`);
      }
    }
    expect(bad).toEqual([]);
  });
});
