// lib/share/shareImage.ts — 分享图纯逻辑（一处决定：图长什么样）
// 「分享图随主题」：色（纸/墨/朱）、排向（05/06/18 竖排）、画框（04 朱丝栏 / 06 宋椠版框 / 18 卷轴）、
// 性格（字体与版式隐喻，见 shareStyle.ts）——都取自当前 ThemeDef，换主题整张图就换效果。
// 输出自足 SVG（纯函数，可测）；栅格化与下载在 lib/share/png.ts（浏览器胶水）。
import type { ThemeDef } from '../themes/themes';
import { kaiPlan } from '../flow/kai';
import { numOf } from '../text/cnNum';
import { HJ_PAL, HJ_SCENE, SHI_HALO, SHI_PAD_Y, SHI_SEAL, SHI_TOP, hjLayout, hjSceneSvg } from '../forms/shanshui';
import { esc, q, styleOf, type ShareGeo } from './shareStyle';

export interface SharePoem {
  title: string;
  formLabel: string;
  lines: string[];
  segs?: ReadonlyMap<number, string>; // 片签（词分片）：句首标片、首片不标——15 竖排随句入列
}

export interface ShareImage {
  svg: string;
  width: number;
  height: number;
}

/** 字宽估算：1 汉字＝1 字号，西文≈0.55（估宽缩字用） */
function emWidthOf(text: string): number {
  let w = 0;
  for (const ch of text) w += /[⺀-鿿　-〿＀-￯]/.test(ch) ? 1 : 0.55;
  return Math.round(w * 100) / 100; // 防 0.55 累加的浮点毛刺（floor 缩字会差 1）
}

/** 长句缩字不超宽：按字宽把字号压进 maxWidth，压到下限为止 */
export function fitFontSize(text: string, maxWidth: number, base: number, min = 18): number {
  const units = emWidthOf(text);
  if (units <= 0) return base;
  return Math.max(min, Math.min(base, Math.floor(maxWidth / units)));
}

interface Col { text: string; size: number; fill: string; spacing: number; font: string }

export function shareSvg(poem: SharePoem, theme: ThemeDef): ShareImage {
  if (theme.id === '05') return ceye(poem, theme); // 册页真叶：叶幅定数＋版框界行（竖排通例不收册叶版形）
  if (theme.id === '15') return huajuan(poem, theme); // 山水画卷：生成云山景＋诗写留白（细晕托字），不入横竖排通例
  if (theme.id === '18') return juan(poem, theme); // 长卷横展：横幅卷带（竖排册页形不收长卷）
  return theme.dir === 'v' ? vertical(poem, theme) : horizontal(poem, theme);
}

/* ── 05 册页真叶：叶幅定数（十栏）——版框双边＋乌丝栏界行＋文末顺排（空栏补满，文尽栏在）；
   密行紧列（0.1em 气口、列缝 0.25 字宽——真册页的舒展靠天头地脚叶边，不靠字间空）；
   天头地脚 2:1；折缝细线立栏块中腰；题签双框贴右上；款识低格随文末＋名章鉴藏成簇——
   DOM .album 同语言不同像素（cy 系参照：密行满叶/版框立块/天大地小）── */
function ceye(poem: SharePoem, theme: ThemeDef): ShareImage {
  const st = styleOf(theme);
  const SIZE = 68, SP = 7, COLW = 82, PITCH = 99; // 字径/沿列气口/栏宽/栏距（列缝 17≈0.25 字宽）
  const TOP = 150, BOT = 70, LM = 52, FP = 16; // 天头/地脚/叶边/框内余
  const n = poem.lines.length;
  const slots = Math.max(10, n + 1); // 叶幅定数：题住签条不占栏、款占一栏、空栏补满
  const maxLen = Math.max(...poem.lines.map((l) => [...l].length), 1);
  const textH = maxLen * (SIZE + SP) - SP;
  const H = TOP + textH + BOT;
  const W = slots * PITCH - (PITCH - COLW) + 2 * FP + 2 * LM;
  const xOf = (i: number) => W - LM - FP - COLW / 2 - i * PITCH;
  const foldX = (xOf(0) + xOf(slots - 1)) / 2;
  const body: string[] = [];
  body.push(`<rect width="${W}" height="${H}" fill="${theme.paper}"/>`);
  // 做旧轻斑（固定斑位：同稿同图，字词推导不带随机）
  body.push(`<ellipse cx="${q(W * 0.22)}" cy="${q(H * 0.3)}" rx="${q(W * 0.18)}" ry="${q(H * 0.16)}" fill="${theme.ink}" fill-opacity="0.022"/>`);
  body.push(`<ellipse cx="${q(W * 0.78)}" cy="${q(H * 0.72)}" rx="${q(W * 0.16)}" ry="${q(H * 0.14)}" fill="${theme.ink}" fill-opacity="0.028"/>`);
  // 折缝＝一根细线＋微晕（真折缝是线不是晕带；肥晕＝污渍）
  body.push(
    `<defs><linearGradient id="ceye-fold" x1="0" y1="0" x2="1" y2="0">` +
      `<stop offset="0" stop-color="${theme.ink}" stop-opacity="0"/>` +
      `<stop offset="0.5" stop-color="${theme.ink}" stop-opacity="0.05"/>` +
      `<stop offset="1" stop-color="${theme.ink}" stop-opacity="0"/></linearGradient></defs>`,
  );
  body.push(`<rect x="${q(foldX - 3)}" y="0" width="6" height="${H}" fill="url(#ceye-fold)"/>`);
  body.push(`<line x1="${q(foldX)}" y1="0" x2="${q(foldX)}" y2="${H}" stroke="${theme.line}" stroke-width="2"/>`);
  // 版框双边（外粗内细）：框圈字块，天地在框外
  const fx = LM, fy = TOP - FP, fw = W - 2 * LM, fh = textH + 2 * FP;
  body.push(`<rect x="${fx}" y="${fy}" width="${fw}" height="${fh}" fill="none" stroke="${theme.ink}" stroke-opacity="0.28" stroke-width="2"/>`);
  body.push(`<rect x="${fx + 4}" y="${fy + 4}" width="${fw - 8}" height="${fh - 8}" fill="none" stroke="${theme.ink}" stroke-opacity="0.16" stroke-width="1"/>`);
  // 乌丝栏界行：每栏左缘一根（空栏也在）；缝上不叠（折缝自占一缝，双线叠缝＝违和）
  for (let i = 0; i < slots; i++) {
    const lx = xOf(i) - COLW / 2;
    if (Math.abs(lx - foldX) < PITCH / 2) continue;
    body.push(`<line x1="${q(lx)}" y1="${TOP}" x2="${q(lx)}" y2="${TOP + textH}" stroke="${theme.ink}" stroke-opacity="0.1" stroke-width="1"/>`);
  }
  // 句列（右起，密行）：居中跨缝案——文＋款对半补两缘，跨中缝两叶分担
  const before = Math.ceil((slots - (n + 1)) / 2);
  poem.lines.forEach((line, i) => {
    const size = fitFontSize(line, textH, SIZE);
    body.push(`<text x="${q(xOf(before + i))}" y="${TOP}" font-family="${st.poemFont}" font-size="${size}" fill="${theme.ink}" letter-spacing="${SP}" style="writing-mode:vertical-rl">${esc(line)}</text>`);
  });
  // 款识列（文末顺排）：「后学敬观」低格小字，名章鉴藏成簇收脚
  const kx = xOf(before + n);
  const kEnd = TOP + 30 + 4 * 30;
  body.push(`<text x="${q(kx)}" y="${TOP + 30}" font-family="${st.titleFont}" font-size="26" fill="${theme.ink2}" letter-spacing="4" style="writing-mode:vertical-rl">后学敬观</text>`);
  body.push(
    `<g><rect x="${q(kx - 17)}" y="${q(kEnd + 18)}" width="34" height="34" rx="3" fill="${theme.accent}"/>` +
      `<text x="${q(kx)}" y="${q(kEnd + 41)}" text-anchor="middle" font-size="13" fill="${theme.paper}" letter-spacing="1">斟韵</text></g>`,
  );
  body.push(
    `<g><rect x="${q(kx - 15)}" y="${q(kEnd + 62)}" width="30" height="30" rx="2" fill="${theme.accent}" fill-opacity="0.6"/>` +
      `<text x="${q(kx)}" y="${q(kEnd + 83)}" text-anchor="middle" font-size="14" fill="${theme.paper}">藏</text></g>`,
  );
  // 鉴藏散钤叶角（一圆一方）
  body.push(
    `<g><circle cx="${q(LM + 34)}" cy="${q(H - BOT - 6)}" r="20" fill="${theme.accent}" fill-opacity="0.6"/>` +
      `<text x="${q(LM + 34)}" y="${q(H - BOT + 2)}" text-anchor="middle" font-size="16" fill="${theme.paper}">藏</text></g>`,
  );
  body.push(
    `<g><rect x="${q(W - 48)}" y="${q(H - 50)}" width="40" height="40" rx="2" fill="${theme.accent}" fill-opacity="0.6"/>` +
      `<text x="${q(W - 28)}" y="${q(H - 22)}" text-anchor="middle" font-size="16" fill="${theme.paper}">藏</text></g>`,
  );
  // 体裁小字（DOM 页眉同语言：题跋信息住页角，不占栏）
  if (poem.formLabel) body.push(`<text x="${LM}" y="52" font-family="${st.titleFont}" font-size="22" fill="${theme.ink2}" letter-spacing="4">${esc(poem.formLabel)}</text>`);
  // 题签真形：双框签条贴右上叶角（微压框缘，浮签挂缘外＝死）
  const sx = W - 150, sy = 6, sw = 34, sh = 150;
  body.push(`<rect x="${sx}" y="${sy}" width="${sw}" height="${sh}" fill="${theme.paper2}" stroke="${theme.ink}" stroke-opacity="0.3" stroke-width="1.5"/>`);
  body.push(`<rect x="${sx + 4}" y="${sy + 4}" width="${sw - 8}" height="${sh - 8}" fill="none" stroke="${theme.ink}" stroke-opacity="0.2" stroke-width="1"/>`);
  body.push(`<text x="${q(sx + sw / 2)}" y="${sy + 24}" text-anchor="middle" font-family="${st.titleFont}" font-size="22" fill="${theme.ink}" letter-spacing="3" style="writing-mode:vertical-rl">${esc(poem.title || '未题')}</text>`);
  return { svg: wrap(W, H, body, st.poemFont), width: W, height: H };
}

/* ── 横排：题·体裁小字·诗，纵自上而下；字号字距随主题性格走 ── */
function horizontal(poem: SharePoem, theme: ThemeDef): ShareImage {
  const st = styleOf(theme);
  const W = 1080, PAD = 130;
  const n = poem.lines.length;
  // 题居上（210）：15 另走 huajuan（生成云山景＋诗写留白），横排通例无游移
  const foot = 260;
  const titleY = 210;
  const labelY = titleY + Math.round(st.titleSize * 0.9);
  const sepY = labelY + 48;
  const lineTop = sepY + 118;
  const H = lineTop + Math.max(0, n - 1) * st.lineStep + foot;
  const cx = W / 2;
  const type = st.fieldInvert ? theme.paper : theme.ink; // 字色（14 题/信息纸字压朱场）
  // 左轴压排（14 海报）：题/信息贴 130 轴；行随 stagger 咬合错落（无 stagger＝再进 130 起排）
  const xs = poem.lines.map((_, i) =>
    st.flushLeft ? PAD + (st.stagger ? st.stagger[i % st.stagger.length] : 130) : cx,
  );
  const sizes = poem.lines.map((line, i) =>
    fitFontSize(line, st.flushLeft ? W - PAD - xs[i] : (W - 2 * PAD) / st.emFactor, st.lineSize),
  );
  const lineWidths = poem.lines.map((line, i) => emWidthOf(line) * sizes[i] + line.length * st.lineSpacing);
  const g: ShareGeo = {
    W, H, PAD, cx, n, titleY, lineTop, lineStep: st.lineStep,
    sealAt: { x: W - PAD - 64, y: H - 150 },
    lines: poem.lines, lineWidths, formLabel: poem.formLabel, title: poem.title,
  };

  const body: string[] = [];
  body.push(`<rect width="${W}" height="${H}" fill="${st.fieldInvert ? theme.accent : theme.paper}"/>`);
  body.push(st.back(g, theme));
  body.push(frameOf(W, H, theme, 'h'));

  if (poem.title) {
    if (st.flushLeft) {
      // 巨题贴左轴砸上去（字即图，fit 护长题不越界）
      const size = fitFontSize(poem.title, W - 2 * PAD, st.titleSize);
      body.push(`<text x="${PAD}" y="${titleY}" text-anchor="start" font-family="${st.titleFont}" font-size="${size}" fill="${type}" letter-spacing="${st.titleSpacing}" font-weight="${st.titleWeight ?? 700}">${esc(poem.title)}</text>`);
    } else {
      body.push(`<text x="${cx}" y="${titleY}" text-anchor="middle" font-family="${st.titleFont}" font-size="${st.titleSize}" fill="${theme.ink}" letter-spacing="${st.titleSpacing}">${esc(poem.title)}</text>`);
    }
  }
  if (poem.formLabel) {
    if (st.labelTiny) {
      // 14 极小信息：角落小字（两档制的细档）——海报只有巨字＋极小，中间号死
      body.push(`<text x="${PAD}" y="${labelY}" text-anchor="start" font-family="${st.titleFont}" font-size="24" fill="${type}" letter-spacing="6">${esc(poem.formLabel)}</text>`);
    } else {
      body.push(`<text x="${cx}" y="${labelY}" text-anchor="middle" font-family="${st.titleFont}" font-size="28" fill="${theme.ink2}" letter-spacing="6">${esc(poem.formLabel)}</text>`);
      body.push(`<line x1="${cx - 70}" y1="${sepY}" x2="${cx + 70}" y2="${sepY}" stroke="${theme.line}" stroke-width="2"/>`);
    }
  }
  poem.lines.forEach((line, i) => {
    const y = lineTop + i * st.lineStep;
    body.push(st.lineRender(line, xs[i], y, sizes[i], type, st.lineSpacing, theme));
    if (st.num) body.push(st.num(i, PAD - 56, y, theme));
  });

  body.push(st.front(g, theme));
  return { svg: wrap(W, H, body, st.poemFont), width: W, height: H };
}

/* ── 15 云山诗画：诗写进留白（甲 云山留白＋案A 浅雾通铺）——生成云山景 hjSceneSvg() 满幅铺底
   （DOM innerHTML/分享嵌套同一字符串，两面同语言），题跋墨字浮画右上空场：天光双环细晕托字
   （SHI_HALO 画素投影，σ＝环径/2＝DOM text-shadow 同数）＋楷书竖排右起＋款印收块尾（印文居中）；
   画布横幅 1080×634（景全幅零裁）；就带就写 ── */
function huajuan(poem: SharePoem, theme: ThemeDef): ShareImage {
  const st = styleOf(theme);
  const layout = hjLayout(poem.title, poem.lines, poem.segs);
  const W = 1080;
  const s = W / HJ_SCENE.w; // 画素→分享投影（景满幅铺底：景满画布宽）
  const H = Math.round(HJ_SCENE.h * s); // 634 横幅＝景全幅（零裁）
  const yTop = (SHI_TOP + SHI_PAD_Y) * s; // 题跋浮位＋带留（浮画右上空场）
  const size = layout.charPx * s;
  const sealCol = layout.cols[layout.cols.length - 1]; // 款印收块尾（最左栏）
  const g: ShareGeo = {
    W, H, PAD: 0, cx: W / 2, n: poem.lines.length,
    titleY: 0, lineTop: 0, lineStep: 0,
    sealAt: { x: sealCol.x * s - 32, y: yTop }, // 块尾锚（款印自画，noSeal）
    lines: poem.lines, lineWidths: poem.lines.map(() => 0), formLabel: poem.formLabel, title: poem.title,
  };

  const body: string[] = [];
  // 细晕 defs：天光字影双环高斯（σ＝环径/2＝DOM text-shadow blur 同数）——托字不托景
  body.push(
    `<defs><filter id="hjHalo2" x="-25%" y="-25%" width="150%" height="150%"><feGaussianBlur stdDeviation="${q((SHI_HALO[1] * s) / 2)}"/></filter>` +
      `<filter id="hjHalo1" x="-25%" y="-25%" width="150%" height="150%"><feGaussianBlur stdDeviation="${q((SHI_HALO[0] * s) / 2)}"/></filter></defs>`,
  );
  body.push(hjSceneSvg()); // 云山景嵌套（同一字符串）：景是主角全亮铺底
  // 题跋栏（楷书竖排右起）：题/片签/句（一句一栏）/款印收块尾——字直接落景（细晕托字），无纸片
  for (const c of layout.cols) {
    const x = q(c.x * s);
    if (c.kind === 'seal') {
      const side = size * SHI_SEAL; // 印面见方随字径（家具印盖邻栏＝死）
      body.push(
        `<g><rect x="${q(x - side / 2)}" y="${q(yTop)}" width="${q(side)}" height="${q(side)}" rx="${q(size * 0.12)}" fill="${theme.accent}"/>` +
        `<text x="${x}" y="${q(yTop + side / 2)}" text-anchor="middle" dominant-baseline="central" font-family="${st.titleFont}" font-size="${q(size * 0.5)}" fill="${HJ_PAL.sky}" style="writing-mode:vertical-rl">${esc(c.text)}</text></g>`,
      );
      continue;
    }
    const isTag = c.kind === 'tag';
    const font = isTag ? st.titleFont : st.poemFont;
    const fs = q(isTag ? size * 0.62 : size);
    const txt = esc(c.text);
    // 细晕托字（托字不托景）：外环软晕先垫、内环紧晕压上，墨字压顶——字浮景上，山色穿字而过
    body.push(
      `<text x="${x}" y="${q(yTop)}" font-family="${font}" font-size="${fs}" fill="${HJ_PAL.sky}" filter="url(#hjHalo2)" style="writing-mode:vertical-rl">${txt}</text>`,
    );
    body.push(
      `<text x="${x}" y="${q(yTop)}" font-family="${font}" font-size="${fs}" fill="${HJ_PAL.sky}" filter="url(#hjHalo1)" style="writing-mode:vertical-rl">${txt}</text>`,
    );
    body.push(
      `<text x="${x}" y="${q(yTop)}" font-family="${font}" font-size="${fs}" fill="${isTag ? theme.ink2 : theme.ink}" style="writing-mode:vertical-rl">${txt}</text>`,
    );
  }
  body.push(st.front(g, theme));
  return { svg: wrap(W, H, body, st.poemFont), width: W, height: H };
}

/* ── 18 长卷横展：横幅卷带——上下轴杆（frameOf 'h'）、题签引首（右）、句列右起、款印收卷尾（左）；
   DOM .scroll-in 同语言（引首/句列/款记一字一列，右起展读；题签「X一首」同 .pre-title）── */
function juan(poem: SharePoem, theme: ThemeDef): ShareImage {
  const st = styleOf(theme);
  const H = 620; // 卷带高（横展：画心横长竖短——竖幅册页形死）
  const TOP = 96; // 天头
  const P = 112; // 列距（同竖排 GAP）
  const n = poem.lines.length;
  const W = 882 + P * n; // 引首区 680（大字块 520＋气口）＋句列 n 距＋款记位恒 202（卷尾拖尾垫后）
  const slipX = W - 200; // 夜录边款（引首脚下，锚尾让开轴头）
  const guaX = W - 680 - P * n; // 款记列（卷尾，恒 202）
  const type = theme.ink;

  const body: string[] = [];
  // 裱边两色（纸二色托底＋纸面贴边）：卷带不是怼画布的裸条
  body.push(`<rect width="${W}" height="${H}" fill="${theme.paper2}"/>`);
  body.push(`<rect x="16" y="16" width="${W - 32}" height="${H - 32}" fill="${theme.paper}"/>`);
  // 卷束在两端（手卷的卷在左右）：圆头竖杆出轴；上下不设通栏杆（挂轴镜框形死）
  body.push(`<rect x="4" y="10" width="24" height="${H - 20}" rx="12" fill="${theme.accent2}"/>`);
  body.push(`<rect x="${W - 28}" y="10" width="24" height="${H - 20}" rx="12" fill="${theme.accent2}"/>`);
  // 引首＝横排大字（华亭墨妙式真形）：题字满幅立卷带中腰，夜录边款一行收脚下（DOM .preface 同语言）
  body.push(`<text x="${W - 360}" y="${q(H / 2 + 42)}" text-anchor="middle" font-family="${st.titleFont}" font-size="118" font-weight="700" fill="${type}" letter-spacing="12">${esc(poem.title || '未题')}</text>`);
  body.push(`<text x="${slipX}" y="${q(H / 2 + 142)}" text-anchor="end" font-family="${st.titleFont}" font-size="20" fill="${theme.ink2}" letter-spacing="6">斟韵 · 夜录</text>`);
  // 句列（右起）：行号钉列首＋整句一列（DOM .col-wrap 同语言）
  poem.lines.forEach((line, i) => {
    const x = W - 680 - P * i; // 句列右起，让开引首区 680
    const size = fitFontSize(line, H - 2 * TOP, 62);
    body.push(`<text x="${x}" y="${TOP - 36}" text-anchor="middle" font-size="18" fill="${theme.ink2}">${esc(numOf(theme.numeral, i + 1))}</text>`);
    body.push(`<text x="${x}" y="${TOP}" font-family="${st.poemFont}" font-size="${size}" fill="${type}" letter-spacing="4" style="writing-mode:vertical-rl">${esc(line)}</text>`);
  });
  // 款记＋朱印收卷尾（左端）：DOM .colophon 同语言
  body.push(`<text x="${guaX}" y="${TOP}" font-family="${st.titleFont}" font-size="20" fill="${theme.ink2}" letter-spacing="6" style="writing-mode:vertical-rl">斟韵制</text>`);
  body.push(
    `<g><rect x="${guaX - 34}" y="${TOP + 150}" width="56" height="56" rx="6" fill="${theme.accent}"/>` +
    `<text x="${guaX - 6}" y="${TOP + 187}" text-anchor="middle" font-size="20" fill="${theme.paper}" letter-spacing="2">斟韵</text></g>`,
  );
  return { svg: wrap(W, H, body, st.poemFont), width: W, height: H };
}

/* ── 竖排（05/06/18）：一列一句，自右向左；题为最右列，体裁小字随款（06 住版心不单开列）；
   06 版心随开走：kaiPlan 按半叶分组（同页侧 KaiStack 版心占缝半叶收十栏），
   每开中缝插一版心位（右半叶｜版心｜左半叶），页次随开翻 ── */
function vertical(poem: SharePoem, theme: ThemeDef): ShareImage {
  const st = styleOf(theme);
  const H = st.vHeight ?? 1350, TOP = st.vTop ?? 170, GAP = st.vGap ?? 112;
  const heads: Col[] = [];
  if (poem.title) heads.push({ text: poem.title, size: st.vLine ?? 60, fill: theme.ink, spacing: 6, font: st.titleFont }); // 卷题列同格（真刻本一字一格，两套字径打架）
  if (poem.formLabel && !st.noLabelCol) heads.push({ text: poem.formLabel, size: 28, fill: theme.ink2, spacing: 3, font: st.titleFont });
  const lineCols: Col[] = poem.lines.map((line) => ({ text: line, size: st.vLine ?? 52, fill: theme.ink, spacing: st.lineSpacing ?? 4, font: st.poemFont })); // 沿列字距吃 lineSpacing（05 舒展：疏可走马）

  const sizes = theme.frame === 'keben' && poem.lines.length ? kaiPlan(poem.lines.length, 10).sizes : [];
  // slot 序列（右起）：题 → 每开（右半叶｜版心位 null｜左半叶）；非版心主题＝一顺排
  const entries: (Col | null)[] = [...heads];
  if (sizes.length) {
    let at = 0;
    for (const n of sizes) {
      const half = Math.ceil(n / 2);
      entries.push(...lineCols.slice(at, at + half), null, ...lineCols.slice(at + half, at + n));
      at += n;
    }
  } else {
    entries.push(...lineCols);
  }
  if (!entries.length) entries.push({ text: ' ', size: 52, fill: theme.ink, spacing: 0, font: st.poemFont });

  const W = 320 + entries.length * GAP + st.padRight;
  const xs = entries.map((_, i) => W - 130 - st.padRight - i * GAP);
  const colXs: number[] = [];
  const banXs: { x: number; folio: number }[] = [];
  entries.forEach((e, i) => (e ? colXs.push(xs[i]) : banXs.push({ x: xs[i], folio: banXs.length + 1 })));
  const g: ShareGeo = {
    W, H, PAD: 130, cx: W / 2, n: poem.lines.length, titleY: TOP, lineTop: TOP, lineStep: GAP,
    sealAt: { x: 60, y: H - 124 },
    lines: poem.lines, lineWidths: poem.lines.map(() => 0),
    sizes: poem.lines.map((line) => fitFontSize(line, H - 2 * TOP, st.vLine ?? 52)), // 竖排收放后字径（06 朱圈随字径）
    formLabel: poem.formLabel, title: poem.title, colXs, banXs,
  };

  const body: string[] = [];
  body.push(`<rect width="${W}" height="${H}" fill="${theme.paper}"/>`);
  body.push(st.back(g, theme));
  body.push(frameOf(W, H, theme, 'v'));

  entries.forEach((c, i) => {
    if (!c) return; // 版心位归 kebenMark（front 层）画
    const x = xs[i];
    const size = fitFontSize(c.text, H - 2 * TOP, c.size);
    const bleed = st.inkBleed ? ` stroke="${c.fill}" stroke-width="${q(st.inkBleed)}" paint-order="stroke"` : ''; // 刀口微晕（06：字口晕边）
    body.push(`<text x="${x}" y="${TOP}" font-family="${c.font}" font-size="${size}" fill="${c.fill}" letter-spacing="${c.spacing}"${bleed} style="writing-mode:vertical-rl">${esc(c.text)}</text>`);
  });

  body.push(st.front(g, theme));
  return { svg: wrap(W, H, body, st.poemFont), width: W, height: H };
}

/* ── 画框：随主题——无 | 朱丝栏框 | 宋椠双栏版框 | 卷轴杆 ── */
function frameOf(W: number, H: number, theme: ThemeDef, dir: 'h' | 'v'): string {
  if (theme.frame === 'box') {
    return `<rect x="40" y="40" width="${W - 80}" height="${H - 80}" fill="none" stroke="${theme.accent}" stroke-width="3"/>`;
  }
  if (theme.frame === 'keben') {
    return (
      `<rect x="36" y="36" width="${W - 72}" height="${H - 72}" fill="none" stroke="${theme.ink}" stroke-width="5"/>` +
      `<rect x="54" y="54" width="${W - 108}" height="${H - 108}" fill="none" stroke="${theme.ink}" stroke-width="2"/>`
    );
  }
  if (theme.frame === 'scroll') {
    // 横轴（横排）杆在上下；长卷（竖排）杆在左右两端
    return dir === 'h'
      ? `<rect x="0" y="0" width="${W}" height="28" fill="${theme.accent2}"/><rect x="0" y="${H - 28}" width="${W}" height="28" fill="${theme.accent2}"/>`
      : `<rect x="0" y="0" width="28" height="${H}" fill="${theme.accent2}"/><rect x="${W - 28}" y="0" width="28" height="${H}" fill="${theme.accent2}"/>`;
  }
  return '';
}

function wrap(W: number, H: number, body: string[], font: string): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${font}">` +
    body.join('') +
    '</svg>'
  );
}
