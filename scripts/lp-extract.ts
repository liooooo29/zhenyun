// scripts/lp-extract.ts — LyricPatterns《欽定詞譜》数字本缺 4 调逐字抽取器（产 scripts/lp-supplement.json 夹具）
// 源：blankego/LyricPatterns（MIT）src/a818-821.html；用法：bun scripts/lp-extract.ts [源目录]（默认 /tmp/lp-src）
// 机械规则：含 ○/● 的 <p>＝体块；块内按 <br>/<p>/换行 切行；谱行前一非谱行＝其例词行（成对）；
//          首例词行前一行＝作者；体块前最近的单行短块（≤24 字）＝节名（后出者覆盖）；
//          a821 清平调辞：一行一首（李白三首各有谱＝三体，rowsAsVariants）；「水調歌」节起为他调，止步不取。
// 逐字转录：繁体例词进 example、谱行原样 HTML 进 pattern；简体字段＝opencc tw→cn 机转。AI 不写格律数据。
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require_ = createRequire(import.meta.url);
const { Converter } = require_('opencc-js') as { Converter: (opts: { from: string; to: string }) => (s: string) => string };
const t2s = Converter({ from: 'tw', to: 'cn' });

const SRC_DIR = process.argv[2] ?? '/tmp/lp-src';
const OUT = path.resolve(import.meta.dirname, 'lp-supplement.json');

interface RawRow { example: string; exampleSimp: string; pattern: string }
interface RawBlock { section: string; sectionTrad: string; author: string; authorTrad: string; rows: RawRow[] }
interface RawTune {
  id: string;
  name: string;
  nameTrad: string;
  alias: string[];
  pinyins: string[];
  page: string;
  blocks: RawBlock[];
}

const PAGES = [
  { file: 'a818.html', id: 'jiuzhangji', name: '九张机', nameTrad: '九張機', alias: ['醉留客'], pinyins: ['jiuzhangji', 'jzj'], stopAt: null as string | null, rowsAsVariants: false },
  { file: 'a819.html', id: 'meihuaqu', name: '梅花曲', nameTrad: '梅花曲', alias: [], pinyins: ['meihuaqu', 'mhq'], stopAt: null, rowsAsVariants: false },
  { file: 'a820.html', id: 'bomei', name: '薄媚', nameTrad: '薄媚', alias: [], pinyins: ['bomei', 'bm'], stopAt: null, rowsAsVariants: false },
  { file: 'a821.html', id: 'qingpingdiaoci', name: '清平调辞', nameTrad: '清平調辭', alias: ['清平调'], pinyins: ['qingpingdiaoci', 'qpdc'], stopAt: '水調歌', rowsAsVariants: true },
];

const stripTags = (s: string) => s.replace(/<[^>]*>/g, '').trim();

function parsePage(raw: string, stopAt: string | null, rowsAsVariants: boolean): RawBlock[] {
  const blocks: RawBlock[] = [];
  let sectionTrad = '';
  for (const m of raw.matchAll(/<p>([\s\S]*?)<\/p>/g)) {
    // 谱行须原样留存（<font>＝韵脚着色），只有例词/人名行去标签
    const lines = m[1]
      .split(/<br\s*\/?>|<\/?p>|\r?\n/)
      .map((l) => l.trim())
      .filter((l) => stripTags(l) !== '');
    const isTone = (l: string) => /[○●]/.test(l);
    const text = lines.map(stripTags).join('');
    if (!lines.some(isTone)) {
      // 非体块：止步先于节名；单行短块＝节名（后出者覆盖，吸收「董穎」类游名）
      if (stopAt && text.startsWith(stopAt)) break;
      if (lines.length === 1 && text.length <= 24) sectionTrad = stripTags(lines[0]);
      continue;
    }
    const firstTone = lines.findIndex(isTone);
    const authorTrad = firstTone >= 2 ? stripTags(lines[firstTone - 2]) : '';
    const rows: RawRow[] = [];
    for (let i = 0; i < lines.length; i++) {
      if (!isTone(lines[i])) continue;
      const exampleTrad = lines[i - 1] === undefined || isTone(lines[i - 1]) ? '' : stripTags(lines[i - 1]);
      if (exampleTrad === '') throw new Error(`谱行无例词行：${lines[i].slice(0, 30)}`);
      rows.push({ example: exampleTrad, exampleSimp: t2s(exampleTrad), pattern: lines[i] });
    }
    const shared = {
      section: t2s(sectionTrad),
      sectionTrad,
      author: t2s(authorTrad),
      authorTrad,
    };
    if (rowsAsVariants) {
      for (const row of rows) blocks.push({ ...shared, rows: [row] });
    } else {
      blocks.push({ ...shared, rows });
    }
  }
  return blocks;
}

const tunes: RawTune[] = PAGES.map((p) => {
  const raw = fs.readFileSync(path.join(SRC_DIR, p.file), 'utf8');
  return {
    id: p.id,
    name: p.name,
    nameTrad: p.nameTrad,
    alias: p.alias,
    pinyins: p.pinyins,
    page: p.file,
    blocks: parsePage(raw, p.stopAt, p.rowsAsVariants),
  };
});

fs.writeFileSync(OUT, JSON.stringify({
  source: 'blankego/LyricPatterns（MIT）《欽定詞譜》数字本（src/a818-821.html）逐字转录；简体字段＝opencc tw→cn 机转；AI 未写格律数据',
  extracted: '2026-11-10',
  tunes,
}, null, 2));

for (const t of tunes) console.log(`${t.id}（${t.name}）：${t.blocks.length} 体`);
