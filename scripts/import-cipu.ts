// scripts/import-cipu.ts — couyun 词谱一次性导入器：bun scripts/import-cipu.ts [源目录]
// 源：hulbji/couyun（MIT）couyun/ci_pu/——ci_index.json ＋ ci_list/cipai_*.json
// 每体先机械修复（repairVariant：复制不创作，字字有出处，留痕 note）再过五闸（G1 例词拆句复原 / G2 字数 / G3 韵位落点 / G4 残段 / G5 标点拆句），
// 不过＝进 lib/cipai/cipai-blacklist.json（附原因），绝不带病入库；格式级意外直接抛。
// 补谱：couyun 缺而《钦定词谱》有的 4 调（九张机/梅花曲/薄媚/清平调辞）走 LP 夹具＋机械适配（见 scripts/lib/cipai-lp.ts）。
// 落盘：lib/cipai/cipai.json（一牌多体，#0＝正体）＋ legacy 映射（旧十牌 → 具体体，旧存档续命）。
import fs from 'node:fs';
import path from 'node:path';
import { convertVariant, repairVariant, type RawVariant } from './lib/cipai-convert';
import { lpVariant, type LpTune } from './lib/cipai-lp';

const SRC = process.argv[2] ?? '/tmp/couyun/couyun/ci_pu';
const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'lib/cipai/cipai.json');
const BLACKLIST = path.join(ROOT, 'lib/cipai/cipai-blacklist.json');
const SOURCE_NOTE = 'hulbji/couyun（MIT）整理自《钦定词谱》与龙榆生《唐宋词格律》；补谱：blankego/LyricPatterns（MIT）《欽定詞譜》数字本（九张机/梅花曲/薄媚/清平调辞，逐字转录夹具）；机器转换＋例词回测入库，AI 未写格律数据';

interface LegacyEntry {
  id: string; name: string; lines: number[]; rhymes: number[] | number[][]; stanzas: number[];
  tone?: string; example?: string; note?: string; alias?: string[];
}
interface IndexRec {
  idx: number; names: string[]; pinyins?: string[]; full: string;
  type: [string, number, string[]]; long_exist?: boolean; longExist?: boolean;
}

// 旧表（现网人工核过的参照，cipai-legacy.json）：认领旧 id ＋ 对表 ＋ 旧存档体映射
const legacy = JSON.parse(fs.readFileSync(path.join(ROOT, 'lib/cipai/cipai-legacy.json'), 'utf8')) as { cipai: LegacyEntry[] };
const legacyByName = new Map(legacy.cipai.map((e) => [e.name, e]));

const index = JSON.parse(fs.readFileSync(path.join(SRC, 'ci_index.json'), 'utf8')) as IndexRec[] | Record<string, IndexRec>;
const recs = Array.isArray(index) ? index : Object.values(index);
recs.sort((a, b) => a.idx - b.idx);

const blacklist: Array<Record<string, unknown>> = [];
const outCipai: Array<Record<string, unknown>> = [];
const usedIds = new Set<string>();
const stats = { tunes: 0, variants: 0, ok: 0, multi: 0, noZero: 0, stanzasFolded: 0, stanzasFixed: 0, stanzasOpen: 0 };
const gateFails: Record<string, number> = {};
const noZeroNames: string[] = [];

for (const rec of recs) {
  const file = path.join(SRC, 'ci_list', `cipai_${rec.idx}.json`);
  const variants = JSON.parse(fs.readFileSync(file, 'utf8')) as Array<RawVariant & { ge_lyu_str?: string; origin_trad?: string }>;

  const name = rec.names[0] ?? rec.full;
  // 旧 id 认领：牌名对上旧表就沿用旧 id（旧存档里的 cipaiId 不断链）；否则拼音满拼，撞车加序
  let id = legacyByName.get(name)?.id ?? rec.full;
  for (let n = 2; usedIds.has(id); n++) id = `${legacyByName.get(name)?.id ?? rec.full}-${n}`;
  usedIds.add(id);

  const converted: Array<Record<string, unknown>> = [];

  variants.forEach((v, vi) => {
    stats.variants += 1;
    let rep;
    let r;
    try {
      // 先机械修复（复制不创作：和声剥离/缝隙归并/按整片平仄串截齐/缺条回补，每处留痕），再过闸
      rep = repairVariant(v, name, vi);
      r = convertVariant(rep.raw);
    } catch (e) {
      const reason = `G0 ${e instanceof Error ? e.message : String(e)}`;
      blacklist.push({ tune: name, tuneId: id, variant: vi, reason });
      gateFails[reason.slice(0, 12)] = (gateFails[reason.slice(0, 12)] ?? 0) + 1;
      return;
    }
    if ('fail' in r) {
      blacklist.push({ tune: name, tuneId: id, variant: vi, reason: r.fail });
      gateFails[r.fail.slice(0, 2)] = (gateFails[r.fail.slice(0, 2)] ?? 0) + 1;
      return;
    }
    stats.ok += 1;

    // 分片：机器对折 → 旧表人工值回填（只给 #0、句数对上才用）→ 否则整篇一片（不硬猜，不显分阕）
    let stanzas = r.stanzas;
    if (stanzas.length === 2) stats.stanzasFolded += 1;
    else if (vi === 0) {
      const fix = legacyByName.get(name)?.stanzas;
      if (fix && fix.reduce((a, b) => a + b, 0) === r.lines.length) { stanzas = fix; stats.stanzasFixed += 1; }
      else stats.stanzasOpen += 1;
    } else stats.stanzasOpen += 1;

    const firstPhrase = (rep.raw.ci_sep[0] ?? '').split('　')[0] ?? '';
    converted.push({
      id: `${id}#${vi}`,
      label: vi === 0 ? '正体' : `又一体（${firstPhrase}）`,
      lines: r.lines,
      rhymes: r.rhymes,
      stanzas,
      tone: r.tone,
      example: rep.raw.origin ?? '',
      pingze: rep.raw.ge_lyu_sep,
      ...(rep.notes.length ? { note: rep.notes.join('；') } : {}),
    });
  });

  if (converted.length === 0) continue; // 全军覆没的牌不入库（黑名单里有迹）
  if (converted.length > 1) stats.multi += 1;
  if (!converted.some((c) => (c.id as string).endsWith('#0'))) { stats.noZero += 1; noZeroNames.push(name); }
  stats.tunes += 1;
  outCipai.push({
    id,
    name,
    // 别名并集：couyun 索引别名 ＋ 旧表别名（两源都有据；搜索/过滤用）
    alias: [...new Set([...(rec.names.slice(1)), ...(legacyByName.get(name)?.alias ?? [])])],
    pinyins: rec.pinyins ?? [],
    longExist: !!(rec.long_exist ?? rec.longExist),
    defaultBook: 'cilin',
    variants: converted,
  });
}

// 补谱：《钦定词谱》有而 couyun 缺的 4 调（九张机/梅花曲/薄媚/清平调辞）。
// 源＝blankego/LyricPatterns（MIT）《欽定詞譜》数字本；scripts/lp-extract.ts 产逐字夹具 scripts/lp-supplement.json，
// 这里只走纯机械适配（复制不创作，闸不过进黑名单），别名/拼音照夹具，longExist 无龙谱故 false。
const lpFixture = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/lp-supplement.json'), 'utf8')) as { tunes: LpTune[] };
for (const t of lpFixture.tunes) {
  let id = t.id;
  for (let n = 2; usedIds.has(id); n++) id = `${t.id}-${n}`;
  usedIds.add(id);
  const converted: Array<Record<string, unknown>> = [];
  t.blocks.forEach((b, vi) => {
    stats.variants += 1;
    try {
      const v = lpVariant(b, vi);
      stats.ok += 1;
      converted.push({
        id: `${id}#${vi}`,
        label: v.label,
        lines: v.lines,
        rhymes: v.rhymes,
        stanzas: v.stanzas,
        tone: v.tone,
        example: v.example,
        pingze: v.pingze,
        ...(v.note ? { note: v.note } : {}),
      });
    } catch (e) {
      const reason = `G0 LP ${e instanceof Error ? e.message : String(e)}`;
      blacklist.push({ tune: t.name, tuneId: id, variant: vi, reason });
      gateFails[reason.slice(0, 12)] = (gateFails[reason.slice(0, 12)] ?? 0) + 1;
    }
  });
  if (converted.length === 0) continue;
  if (converted.length > 1) stats.multi += 1;
  if (!converted.some((c) => (c.id as string).endsWith('#0'))) { stats.noZero += 1; noZeroNames.push(t.name); }
  stats.tunes += 1;
  outCipai.push({
    id,
    name: t.name,
    alias: t.alias,
    pinyins: t.pinyins,
    longExist: false,
    defaultBook: 'cilin',
    variants: converted,
  });
}

// 旧十牌 → 新体映射。全同（句式＋韵位逐字段相等）＝映射到该体（旧体＝又一体也照映）；
// 没有全同体＝旧表本身就是第二个文献源（旧例词＋注文带编辑判断，如清平乐「下片首句可押可不押」），
// 原样注入为旧谱体再映射——复制不创作，旧存档的句式/韵位/分片纹丝不动。
const legacyMap: Record<string, string> = {};
const legacyReport: string[] = [];
let legacyInjected = 0;
for (const o of legacy.cipai) {
  const tune = outCipai.find((c) => c.id === o.id) as { variants: Array<Record<string, unknown>> } | undefined;
  if (!tune) { legacyReport.push(`✗ ${o.id} ${o.name}：新表缺牌`); continue; }
  // 全同＝句式＋韵位＋分片三字段逐位相等（修复后句式/韵位相同的体分片可能不同——分片不合不算全同，防映射翻面）
  const exact = tune.variants.find((v) =>
    JSON.stringify(v.lines) === JSON.stringify(o.lines) && JSON.stringify(v.rhymes) === JSON.stringify(o.rhymes)
    && JSON.stringify(v.stanzas) === JSON.stringify(o.stanzas));
  if (exact) {
    legacyMap[o.id] = exact.id as string;
    const zero = (exact.id as string).endsWith('#0');
    legacyReport.push(`✓ ${o.id} ${o.name} → ${exact.id}${zero ? '' : '（旧体＝又一体）'}`);
    continue;
  }
  const firstPhrase = (o.example ?? '').split(/[，。；、？！,;?!]/)[0]?.trim() ?? '';
  const injectedId = `${o.id}#L`;
  tune.variants.push({
    id: injectedId,
    label: `又一体（${firstPhrase}）`,
    lines: o.lines,
    rhymes: o.rhymes,
    stanzas: o.stanzas,
    tone: o.tone ?? '',
    example: o.example ?? '',
    pingze: [],
    note: o.note ?? '',
  });
  legacyMap[o.id] = injectedId;
  legacyInjected += 1;
  legacyReport.push(`＋ ${o.id} ${o.name} → ${injectedId}（旧谱体注入：${firstPhrase}，句式/韵位/注文照旧表）`);
}

fs.writeFileSync(OUT, JSON.stringify({ source: SOURCE_NOTE, compiled: '2026-11-10', legacy: legacyMap, cipai: outCipai }, null, 1));
fs.writeFileSync(BLACKLIST, JSON.stringify({ note: '五闸不过、不入库的体（可循迹人工核对）', fails: gateFails, items: blacklist }, null, 1));

console.log(`牌 ${stats.tunes} / 体 ${stats.ok} 入库（多体牌 ${stats.multi}，正体阵亡只剩又一体的牌 ${stats.noZero}）`);
if (noZeroNames.length) console.log('  正体阵亡:', noZeroNames.join(' '));
console.log('闸不过分布:', gateFails);
console.log(`分片：对折 ${stats.stanzasFolded} · 旧值回填 ${stats.stanzasFixed} · 整篇一片 ${stats.stanzasOpen}`);
console.log('旧十牌 → 新体映射:');
for (const line of legacyReport) console.log(' ', line);
if (legacyInjected) console.log(`  （旧谱体注入 ${legacyInjected} 个体，复制旧表字段不创作）`);
console.log(`落盘 ${path.relative(ROOT, OUT)}（${(fs.statSync(OUT).size / 1024 / 1024).toFixed(2)}MB）+ ${path.relative(ROOT, BLACKLIST)}`);
