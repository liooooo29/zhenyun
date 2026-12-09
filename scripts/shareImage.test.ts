// scripts/shareImage.test.ts — 分享图纯逻辑（一处决定：图长什么样＝主题的纸、排向、画框、性格）
// 红→绿：lib/share/shareImage.ts + lib/share/shareStyle.ts
// 「分享图随主题」：同一首诗，换主题换色、换排向（05/18 竖排）、换画框（04/06/18），
// 还换性格——每主题带上应用层的版式隐喻（themes.css 版式特色：宫格/鱼尾/雪点/墨晕/标尺……）。
import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { fitFontSize, shareSvg, type SharePoem } from '../lib/share/shareImage.ts';
import { styleOf } from '../lib/share/shareStyle.ts';
import { THEMES, getTheme } from '../lib/themes/themes.ts';
import { HEIKOU_PNG_B64, YUWEI_PNG_B64 } from '../lib/share/yuweiAsset.ts';
import { FROST_FRONDS, FROST_SPINE, FROST_TEETH, frostLayers } from '../lib/forms/frost.ts';
import { AURORA_GLOWS, AURORA_STARS } from '../lib/forms/aurora.ts';
import { HJ_SCENE, SHI_HALO, SHI_PAD_X, SHI_PAD_Y, SHI_RIGHT, SHI_SEAL, SHI_TOP, hjCssVars, hjLayout, hjSceneSvg } from '../lib/forms/shanshui.ts';

const poem: SharePoem = {
  title: '围炉夜话',
  formLabel: '唐诗 · 七绝',
  lines: ['大雪围炉酒暖时', '天涯此夜两相思', '欲将明月三千丈', '化作寒梅寄一枝'],
};
const t = (id: string) => getTheme(id);

describe('分享图＝主题的纸（色随主题走）', () => {
  it('背景是主题纸色，题与诗在图上，字是主题墨色', () => {
    const th = t('01');
    const img = shareSvg(poem, th);
    expect(img.svg).toContain(th.paper);   // 纸
    expect(img.svg).toContain(th.ink);     // 墨
    expect(img.svg).toContain('围炉夜话');
    expect(img.svg).toContain('大雪围炉酒暖时');
  });

  it('同一首诗，换主题换效果：各带各的色值，图不一样', () => {
    const a = shareSvg(poem, t('01')); // 绢素 · 印泥
    const b = shareSvg(poem, t('11')); // 朱拓碑帖（深底）
    expect(a.svg).toContain(t('01').paper);
    expect(b.svg).toContain(t('11').paper);
    expect(a.svg).not.toEqual(b.svg);
  });
});

describe('分享图＝主题的排向（05/18 竖排出竖图）', () => {
  it('竖排主题出竖排版式，列数随句数变宽', () => {
    const th = t('05');
    const img = shareSvg(poem, th);
    expect(img.svg).toContain('writing-mode:vertical-rl');
    const wide = shareSvg({ ...poem, lines: [...poem.lines, ...poem.lines, ...poem.lines] }, th);
    expect(wide.width).toBeGreaterThan(img.width); // 叶幅定数十栏：超幅才开新幅（05 真叶）
  });

  it('横排主题不出竖排，行数越多图越高', () => {
    const th = t('01');
    const img = shareSvg(poem, th);
    expect(img.svg).not.toContain('writing-mode:vertical-rl');
    const tall = shareSvg({ ...poem, lines: [...poem.lines, ...poem.lines] }, th);
    expect(tall.height).toBeGreaterThan(img.height);
  });
});

describe('分享图＝主题的画框（04 朱丝栏 / 06 宋椠版框 / 18 卷轴）', () => {
  it('04 朱丝栏：有朱色空心框', () => {
    const th = t('04');
    const img = shareSvg(poem, th);
    expect(img.svg).toMatch(/<rect[^>]*fill="none"[^>]*stroke="#9E2B25"|<rect[^>]*stroke="#9E2B25"[^>]*fill="none"/);
  });

  it('06 宋椠：有两重版框（双栏线）', () => {
    const img = shareSvg(poem, t('06'));
    expect(img.svg.split('fill="none"').length - 1).toBeGreaterThanOrEqual(2);
  });

  it('06 宋椠：纸面做旧（微斑＋边角暗晕＋洗斑）＋鱼尾（版面随真本对形）', () => {
    const img = shareSvg(poem, t('06'));
    expect(img.svg).toContain('kb-vig');
    expect(img.svg).toContain('kb-stain');
    expect(img.svg).toContain('data:image/png;base64,' + YUWEI_PNG_B64); // 鱼尾真素材（两面同素材）
  });

  it('鱼尾素材对账：YUWEI_PNG_B64 与 public/ink-assets/keben-yuwei.png 同一份', () => {
    const png = readFileSync(new URL('../public/ink-assets/keben-yuwei.png', import.meta.url));
    expect(YUWEI_PNG_B64).toBe(png.toString('base64'));
  });

  it('黑口素材对账：HEIKOU_PNG_B64 与 public/ink-assets/keben-heikou.png 同一份', () => {
    const png = readFileSync(new URL('../public/ink-assets/keben-heikou.png', import.meta.url));
    expect(HEIKOU_PNG_B64).toBe(png.toString('base64'));
  });

  it('18 长卷：有卷轴杆（副强调色横杆）', () => {
    const th = t('18');
    const img = shareSvg(poem, th);
    expect(img.svg).toMatch(new RegExp(`<rect[^>]*fill="${th.accent2}"`));
  });

  it('无框主题（01）不画空心框', () => {
    expect(shareSvg(poem, t('01')).svg).not.toContain('fill="none"');
  });
});

describe('fitFontSize：长句缩字不超宽（纯逻辑）', () => {
  it('短句用满基准字号', () => {
    expect(fitFontSize('短', 300, 44)).toBe(44);
  });
  it('长句按 1 字 1 缩，缩到即止', () => {
    expect(fitFontSize('一'.repeat(10), 300, 44)).toBe(30);
    expect(fitFontSize('a'.repeat(20), 110, 44, 1)).toBe(10); // 西文按 0.55 字宽
  });
  it('缩到下限不再缩（画不下的极端也留字）', () => {
    expect(fitFontSize('一'.repeat(100), 300, 44)).toBe(18);
  });
});

describe('分享图兜底', () => {
  it('题含 XML 特殊字符要转义', () => {
    const img = shareSvg({ ...poem, title: '炉&冰<雪>' }, t('01'));
    expect(img.svg).toContain('炉&amp;冰&lt;雪&gt;');
    expect(img.svg).not.toContain('炉&冰');
  });
  it('空诗不崩，仍是一张完整的图', () => {
    const img = shareSvg({ title: '', formLabel: '', lines: [] }, t('01'));
    expect(img.svg.startsWith('<svg')).toBe(true);
    expect(img.width).toBeGreaterThan(0);
    expect(img.height).toBeGreaterThan(0);
  });
});

/* ── 性格：每主题带上自己的版式隐喻（应用层 themes.css 版式特色的签名记号） ── */
const count = (svg: string, tag: string) => svg.split(tag).length - 1;

describe('分享图＝主题的性格（版式隐喻随主题走）', () => {
  it('01 绢素：绢纹底 + 大闲章阵（素心/观/藏）＋落款印入阵，章章上规模', () => {
    const svg = shareSvg(poem, t('01')).svg;
    expect(svg).toContain('id="silk"');
    expect(svg).toContain('>素<');   // 引首「素心」竖排双字分开落
    expect(svg).toContain('>观<');
    expect(svg).toContain('>藏<');
    // 阵＝四面印痕都上规模（最小边 ≥52px，构图件不是落点）：素心长方/观/藏/落款
    const faces = [...svg.matchAll(/<rect[^>]*width="(\d+)" height="(\d+)" rx="/g)]
      .map((m) => Math.min(Number(m[1]), Number(m[2])));
    expect(faces.filter((s) => s >= 52).length).toBeGreaterThanOrEqual(4);
  });

  it('01 印阵收成一簇：四章同区（纵贯 ≤420px），落款印是阵尾不孤悬', () => {
    const svg = shareSvg(poem, t('01')).svg;
    // 收阵钉（结构性）：四章印面的纵贯必须收成一簇——散成边条（引首贴顶、落款沉底）纵贯 800+ 即红
    const seals = [...svg.matchAll(/<rect x="([-\d.]+)" y="([-\d.]+)" width="([\d.]+)" height="([\d.]+)" rx="/g)]
      .map((m) => ({ y: Number(m[2]), h: Number(m[4]), w: Number(m[3]) }))
      .filter((r) => Math.min(r.w, r.h) >= 52);
    expect(seals.length).toBe(4); // 素心/观/藏/落款——别处不许再出印面
    const span = Math.max(...seals.map((r) => r.y + r.h)) - Math.min(...seals.map((r) => r.y));
    expect(span).toBeLessThan(420);
  });

  it('04 朱丝栏（竖排钞本）：红竖界行一根一栏＋红框双线＋题入首栏（宫格/横排＝红）', () => {
    const svg = shareSvg(poem, t('04')).svg;
    expect(svg).toContain('writing-mode:vertical-rl'); // 竖排钞本读向
    expect(svg).not.toContain('stroke-opacity="0.42"'); // 一字一格宫格死透
    const rules = [...svg.matchAll(/<line x1="[\d.]+" y1="[\d.]+" x2="[\d.]+" y2="[\d.]+"[^>]*stroke-opacity="0\.32"[^>]*\/>/g)];
    expect(rules.length).toBeGreaterThanOrEqual(5); // 朱红竖界行一根一栏（题＋四句＝5 栏）
    expect(count(svg, 'fill="none"')).toBeGreaterThanOrEqual(2); // 红框双线（外框＋内框）
    const xTitle = Number(svg.match(/<text x="([\d.]+)"[^>]*>围炉夜话/)![1]);
    const x1 = Number(svg.match(/<text x="([\d.]+)"[^>]*>大雪围炉酒暖时/)![1]);
    expect(xTitle).toBeGreaterThan(x1); // 题入首栏（最右起）
  });

  it('05 册页（竖排）：中缝敬观跋 + 「藏」印', () => {
    const svg = shareSvg(poem, t('05')).svg;
    expect(svg).toContain('后学敬观');
    expect(svg).toContain('>藏<');
  });

  it('05 真叶版面：密行紧列＋版框双边＋文末顺排（疏排/无框＝红）', () => {
    const svg = shareSvg(poem, t('05')).svg;
    const sp = Number(svg.match(/<text [^>]*letter-spacing="([\d.]+)"[^>]*>大雪围炉酒暖时/)![1]);
    expect(sp).toBeLessThanOrEqual(8); // 密行（0.1em 档）：真册页字块是写满的（海报疏排＝红）
    const x1 = Number(svg.match(/<text x="([\d.]+)"[^>]*>大雪围炉酒暖时/)![1]);
    const x2 = Number(svg.match(/<text x="([\d.]+)"[^>]*>天涯此夜两相思/)![1]);
    expect(x1 - x2).toBeLessThanOrEqual(110); // 紧列（列缝≈0.25 字宽）
    expect(count(svg, 'fill="none"')).toBeGreaterThanOrEqual(2); // 版框双边（无框＝红）
    const rules = [...svg.matchAll(/<line x1="[\d.]+" y1="[\d.]+" x2="[\d.]+" y2="[\d.]+"[^>]*stroke-opacity="0\.1"[^>]*\/>/g)];
    expect(rules.length).toBeGreaterThanOrEqual(8); // 界行随栏（十栏叶幅，缝上一根也不叠）
  });

  it('05 天头地脚 2:1＋折缝立中腰自占一缝＋晕带收细（天地等高/压栏/双线＝红）', () => {
    const img = shareSvg(poem, t('05'));
    const svg = img.svg;
    const m = svg.match(/<text x="[\d.]+" y="([\d.]+)"[^>]*font-size="([\d.]+)"[^>]*letter-spacing="([\d.]+)"[^>]*>大雪围炉酒暖时/)!;
    const yTop = Number(m[1]);
    const textEnd = yTop + 7 * (Number(m[2]) + Number(m[3])) - Number(m[3]);
    const bottom = img.height - textEnd;
    expect(yTop).toBeGreaterThanOrEqual(1.6 * bottom); // 天头≥1.6×地脚（真册页天大地小）
    const foldX = Number(svg.match(/<line x1="([\d.]+)" y1="0" x2="[\d.]+" y2="[\d.]+" stroke="[^"]+" stroke-width="2"/)![1]);
    const rules = [...svg.matchAll(/<line x1="([\d.]+)" y1="[\d.]+" x2="\1" y2="[\d.]+"[^>]*stroke-opacity="0\.1"/g)];
    const x1 = Number(svg.match(/<text x="([\d.]+)"[^>]*>大雪围炉酒暖时/)![1]);
    const x2 = Number(svg.match(/<text x="([\d.]+)"[^>]*>天涯此夜两相思/)![1]);
    const xKuan = Number(svg.match(/<text x="([\d.]+)"[^>]*>后学敬观/)![1]);
    const pitch = x1 - x2;
    // 居中跨缝构图：文在缝右、款在缝左（文＋款跨中缝，两叶分担）
    expect(x1).toBeGreaterThan(foldX);
    expect(xKuan).toBeLessThan(foldX);
    // 折缝立中腰（DOM .album-pages 50% 同语言）＋自占一缝：缝上叠界行＝双线违和＝红
    expect(Math.abs(foldX - (x1 - 1.5 * pitch))).toBeLessThanOrEqual(2);
    for (const r of rules) expect(Math.abs(Number(r[1]) - foldX)).toBeGreaterThanOrEqual(pitch / 2 - 1);
    expect(svg).toMatch(/<rect x="[\d.]+" y="0" width="(?:[1-9]|10)" height="[\d.]+" fill="url\(#[^"]+\)"\/>/); // 晕带收细 ≤10px
    expect(svg).toMatch(/<linearGradient[^>]*>[\s\S]*?stop-opacity="0\.0[0-7]"[\s\S]*?<\/linearGradient>/); // 晕峰≤7%（肥晕＝红）
  });

  it('05 题签真形＋款印成簇（浮签/款不随文＝红）', () => {
    const img = shareSvg(poem, t('05'));
    const svg = img.svg;
    const tx = Number(svg.match(/<text x="([\d.]+)"[^>]*>围炉夜话/)![1]);
    const ty = Number(svg.match(/<text x="[\d.]+" y="([\d.]+)"[^>]*>围炉夜话/)![1]);
    expect(tx).toBeGreaterThanOrEqual(0.72 * img.width); // 签条贴右上（浮在左＝红）
    expect(ty).toBeLessThanOrEqual(0.35 * img.height);
    const xKuan = Number(svg.match(/<text x="([\d.]+)"[^>]*>后学敬观/)![1]);
    const x4 = Number(svg.match(/<text x="([\d.]+)"[^>]*>化作寒梅寄一枝/)![1]);
    expect(xKuan).toBeLessThan(x4); // 款识列随文末（文末顺排）
    expect(count(svg, '>藏<')).toBeGreaterThanOrEqual(3); // 鉴藏散钤（孤印＝红）
  });

  it('05 开幅：横展幅面（真册叶横展，竖窄条＝红）', () => {
    const img = shareSvg(poem, t('05'));
    expect(img.width / img.height).toBeGreaterThanOrEqual(1.45); // 幅宽高比（宽度太窄＝红）
  });

  it('06 宋椠（竖排真形态）：一句一栏竖界行，版心随开走（右半叶｜版心｜左半叶）', () => {
    const th = t('06');
    const img = shareSvg(poem, th);
    expect(img.svg).toContain('writing-mode:vertical-rl'); // 竖排列（真刻本读向）
    expect(img.svg).toContain('data:image/png;base64,' + YUWEI_PNG_B64); // 鱼尾真素材
    // 界行＝栏间竖线（x1===x2，长度过半幅才算分栏线，不算装饰短线）
    const vseps = [...img.svg.matchAll(/<line x1="([\d.]+)" y1="([\d.]+)" x2="([\d.]+)" y2="([\d.]+)"/g)]
      .filter((m) => m[1] === m[3] && Number(m[4]) - Number(m[2]) > 200);
    expect(vseps.length).toBeGreaterThanOrEqual(4);
    // 版心居开中缝：黑口上下一对（真素材收形）、页次「一」落栏底（同页侧 KeBanXin 随开翻）
    expect(count(img.svg, 'data:image/png;base64,' + HEIKOU_PNG_B64)).toBe(2);
    expect(img.svg).toContain('>一<');
    const m = img.svg.match(new RegExp(`<rect x="(\\d+)"[^>]*width="44" height="4" fill="${th.ink}"`));
    expect(m).not.toBeNull();
    expect(Number(m![1]) + 22).toBeGreaterThan(img.width / 3);
    expect(Number(m![1]) + 22).toBeLessThan((img.width * 2) / 3);
    // 体裁标住版心（竖排小字），不再单开一列
    expect(img.svg).toContain('唐诗 · 七绝');
  });

  it('06 长词多开：每开一版心，页次随开翻（一/二/三）', () => {
    const long: SharePoem = { ...poem, lines: Array.from({ length: 23 }, (_, i) => `句${i + 1}`) };
    const img = shareSvg(long, t('06'));
    expect(count(img.svg, 'data:image/png;base64,' + HEIKOU_PNG_B64)).toBe(6); // 三开三对黑口
    expect(count(img.svg, 'data:image/png;base64,' + YUWEI_PNG_B64)).toBe(3); // 一开一鱼尾
    expect(img.svg).toContain('>一<');
    expect(img.svg).toContain('>二<');
    expect(img.svg).toContain('>三<');
  });

  it('06 满版收形：句列字径顶格收放＋版框收随内容（字小垂空＝红）', () => {
    const th = t('06');
    const img = shareSvg(poem, th);
    const l1 = img.svg.match(/<text [^>]*font-size="(\d+)"[^>]*>大雪围炉酒暖时/);
    expect(l1).not.toBeNull();
    expect(Number(l1![1])).toBeGreaterThanOrEqual(80); // 字径顶格（52 垂空＝红）
    expect(img.height).toBeLessThanOrEqual(950); // 版框收随内容（1350 竖幅空垂＝红）
  });

  it('06 同格统一：题列与正文字径同格（真刻本一字一格，两套字径打架＝红）', () => {
    const th = t('06');
    const svg = shareSvg(poem, th).svg;
    const tSizes = [...svg.matchAll(/<text [^>]*font-size="(\d+)"[^>]*>围炉夜话<\/text>/g)].map((m) => Number(m[1]));
    const lSize = Number(svg.match(/<text [^>]*font-size="(\d+)"[^>]*>大雪围炉酒暖时/)![1]);
    expect(Math.abs(Math.max(...tSizes) - lSize)).toBeLessThanOrEqual(2); // 题列同格（版心书名小字不算数，取最大）
  });

  it('06 均质：一族匠体吃全页＋做旧罩层柔边（散族/生边＝红）', () => {
    const th = t('06');
    const svg = shareSvg(poem, th).svg;
    const fams = new Set([...svg.matchAll(/font-family="([^"]+)"/g)].map((m) => m[1]));
    expect(fams.size).toBeLessThanOrEqual(1); // 分享面一族（正文/版心/页次散族＝红）
    expect(svg).toContain('kb-grain'); // 做旧罩层（颗粒罩字口与版框，数字刀口＝生边即红）
    const css = readFileSync(new URL('../styles/themes.css', import.meta.url), 'utf8');
    expect(css).toContain("font-family: 'Songti SC'"); // DOM 一族匠体（版心/行号/书耳同吃）
  });

  it('06 刀口微晕＋印形多样：字口晕边（生边＝红）＋藏印不全体（呆板方阵＝红）', () => {
    const th = t('06');
    const svg = shareSvg(poem, th).svg;
    expect(svg).toContain('paint-order="stroke"'); // 刀口微晕（字口不生）
    expect(svg).toMatch(/<circle[^>]*r="21"/); // 圆印一枚（印形制多样）
  });

  it('06 雕版三件：朱笔圈点＋藏印入边＋版心刻工名（kb00/kb05/kb08 真形）', () => {
    const th = t('06');
    const svg = shareSvg(poem, th).svg;
    // 朱笔圈点：句尾朱圈（kb00 朱圈真形）≥4
    const circles = [...svg.matchAll(/<circle [^>]*fill="none"[^>]*stroke="[^"]+"[^>]*\/>/g)];
    expect(circles.length).toBeGreaterThanOrEqual(4);
    // 藏印入边（kb08 满页藏印收边）：藏印面 ≥3
    expect(count(svg, '>藏<')).toBeGreaterThanOrEqual(3);
    // 版心刻工名（kb05 版心件：刻工姓名）
    expect(svg).toContain('勘韵刊');
  });

  it('07 冬素：梅枝横影＋风飘雪点（雪梅构图，不是满幅噪点）', () => {
    const svg = shareSvg(poem, t('07')).svg;
    expect(svg).toContain('id="plum"'); // 梅枝横影锚（右上入枝）
    expect(count(svg, '<circle')).toBeGreaterThanOrEqual(20); // 飘雪＋梅瓣
  });

  it('07 梅枝有骨（粗细收放），不是等粗灰抹布', () => {
    const svg = shareSvg(poem, t('07')).svg;
    // 抹布病：主枝 20px 等粗软条＋无差别糊＝灰板。枝要有骨：干粗 ≤12、梢细 ≤5、收放比 ≥2
    const widths = [...svg.matchAll(/<path [^>]*stroke-width="([\d.]+)"/g)].map((m) => Number(m[1]));
    expect(widths.length).toBeGreaterThanOrEqual(4); // 干＋侧枝＋梢在场
    expect(Math.max(...widths)).toBeLessThanOrEqual(12);
    expect(Math.min(...widths)).toBeLessThanOrEqual(5);
    expect(Math.max(...widths) / Math.min(...widths)).toBeGreaterThanOrEqual(2);
  });

  it('07 雪无污渍斑、梅点五瓣不成棉团', () => {
    const svg = shareSvg(poem, t('07')).svg;
    // 污渍钉：飘雪自带 fill-opacity——声量 ≥0.15、粒径 ≤8（0.08–0.12 大软斑＝纸上水渍）
    const snow = [...svg.matchAll(/<circle[^>]*r="([\d.]+)"[^>]*fill-opacity="([\d.]+)"[^>]*\/>/g)]
      .map((m) => ({ r: Number(m[1]), op: Number(m[2]) }));
    expect(snow.length).toBeGreaterThanOrEqual(15); // 飘雪在场
    for (const d of snow) {
      expect(d.op).toBeGreaterThanOrEqual(0.15);
      expect(d.r).toBeLessThanOrEqual(8);
    }
    // 棉团病：形态一（五瓣点梅）瓣 r6.5 重叠糊成坨——瓣收小（≤4）留缝才出五瓣形。
    // 二形态末两朵＝r6.5 六圆堆（回退优化前），不在本钉（见「二形态末两朵」钉）
    const petals = [...svg.matchAll(/<circle cx="[\d.]+" cy="[\d.]+" r="([\d.]+)"\/>/g)].map((m) => Number(m[1]));
    const five = petals.filter((r) => r <= 4); // 形态一：五瓣 r3＋蕊 r1.8
    expect(five.length).toBeGreaterThanOrEqual(15); // 三朵五瓣点梅在场
    expect(Math.max(...five)).toBeLessThanOrEqual(4);
  });

  it('07 二形态末两朵＝V 形俯仰一对（六圆堆回退优化前），不是两只形态一', () => {
    const svg = shareSvg(poem, t('07')).svg;
    // 俯仰骨架：第三枝 V 对开——仰枝上扬 188,238 ＋俯枝下垂 182,342（两路收在 262,280）
    expect(svg).toContain('M262 280C244 258 218 244 188 238'); // 仰枝
    expect(svg).toContain('M262 280C238 306 212 326 182 342'); // 俯枝
    // 花形：两组六圆堆（蕊 r4.5＋5 瓣 r6.5）＝优化前柔影一对；五瓣点梅只剩形态一三朵
    const big = [...svg.matchAll(/<circle cx="[\d.]+" cy="[\d.]+" r="([\d.]+)"\/>/g)].map((m) => Number(m[1]));
    expect(big.filter((r) => r === 6.5).length).toBe(10); // 末两朵 2×5 大瓣
    expect(big.filter((r) => r === 4.5).length).toBe(2); // 末两朵 2 蕊
  });

  it('07 雪檐＝雪堆带（波缘纸色），不是圆点阵', () => {
    const svg = shareSvg(poem, t('07')).svg;
    const bank = svg.match(/<path d="M0 0H[\s\S]*?" fill="([^"]+)"/);
    expect(bank).not.toBeNull();
    expect(bank![1]).toBe(t('07').paper2); // 雪和纸同族（不是描线）
    expect(bank![0]).toMatch(/[CT]/); // 波缘是曲线——直线拼的檐＝锯齿纸条
  });

  it('08 墨海：墨晕 + 飞白', () => {
    const svg = shareSvg(poem, t('08')).svg;
    expect(svg).toContain('radialGradient');
    expect(svg).toContain('<ellipse');
  });

  it('09 此刻：标尺刻度 + 「此刻」时间戳 + mono 行号', () => {
    const svg = shareSvg(poem, t('09')).svg;
    expect(svg).toContain('此刻');
    expect(svg).toContain('monospace');
    expect(svg).toMatch(/\d{2}:\d{2}/); // 时间戳（出图时刻）——「此刻」是真实时间不是布景
    expect(count(svg, '<line')).toBeGreaterThanOrEqual(20); // 顶沿标尺刻度
  });

  it('09 标尺骨力：基线 ≥2px ＋刻线长短两级（同高齿梳＝底纹即红）', () => {
    const svg = shareSvg(poem, t('09')).svg;
    const base = svg.match(/<line x1="80" y1="56"[^>]*stroke-width="(\d+(?:\.\d+)?)"/);
    expect(base).not.toBeNull(); // 基线钉在标尺位
    expect(Number(base![1])).toBeGreaterThanOrEqual(2); // 1px 发丝＝耳语
    const hs = [...svg.matchAll(/<line x1="[\d.]+" y1="56" x2="[\d.]+" y2="(\d+(?:\.\d+)?)"[^>]*\/>/g)]
      .map((m) => Number(m[1]) - 56)
      .filter((h) => h > 0);
    expect(hs.length).toBeGreaterThanOrEqual(20);
    expect(Math.max(...hs) / Math.min(...hs)).toBeGreaterThanOrEqual(1.5); // 长短两级分明
  });

  it('09 游标：「此刻」时间戳升声量＋朱色光标（灰 16px 光标＝耳语即红）', () => {
    const svg = shareSvg(poem, t('09')).svg;
    const mark = svg.match(/<text[^>]*>此刻[\s\S]*?<\/text>/);
    expect(mark).not.toBeNull();
    expect(Number(mark![0].match(/font-size="(\d+)"/)![1])).toBeGreaterThanOrEqual(20);
    expect(mark![0]).toContain(`fill="${t('09').ink}"`); // 墨色主声（ink2 灰＝耳语）
    expect(mark![0]).not.toContain(`fill="${t('09').ink2}"`);
    expect(mark![0]).toContain(`fill="${t('09').accent}"`); // ▌ 光标吃 accent 朱
    expect(mark![0]).toContain('▌');
  });

  it('10 山海：青绿山头放大到框底（山足踩框底，不是顶部细边）', () => {
    const th = t('10');
    const img = shareSvg(poem, th);
    const svg = img.svg;
    // 山是构图件：至少一叠山的山足钉在框底（y=H），山头高过画布一半
    const polys = [...svg.matchAll(/<polygon points="([^"]+)"/g)].map((m) =>
      m[1].split(' ').map((p) => p.split(',').map(Number)),
    );
    expect(polys.length).toBeGreaterThanOrEqual(2);
    expect(polys.some((pts) => pts.some(([, y]) => y === img.height))).toBe(true); // 山足到框底
    expect(polys.some((pts) => Math.min(...pts.map(([, y]) => y)) < img.height / 2)).toBe(true); // 山头过半幅
    expect(svg).toContain(`stroke="${th.accent2}"`); // 泥金勾脊
  });

  it('10 云雾隔层：纸色云雾带夹在山层间（波形 path 分层，不是死白条）', () => {
    const svg = shareSvg(poem, t('10')).svg;
    // 云雾＝纸色波形 path 分隔远岫/中峰/近丘——0 条即红（山层直接叠＝平贴剪影无纵深）
    const paths = [...svg.matchAll(/<path [^>]+>/g)].map((m) => m[0]);
    const mists = paths.filter((p) => p.includes(`fill="${t('10').paper}"`));
    expect(mists.length).toBeGreaterThanOrEqual(2); // 远岫脚下＋中峰脚下各一条
    // 波形边缘：d 里必有曲线段（C/Q/S/T），直线拼的雾＝几何条不是云
    for (const p of mists) {
      expect(p).toMatch(/d="[^"]*[CQST]/);
    }
  });

  it('10 云雾柔边：云带包在高斯滤镜里（刀切矢量边＝剪纸不是云）', () => {
    const svg = shareSvg(poem, t('10')).svg;
    // 边缘模糊是云的形：纸色云带必须走 feGaussianBlur 滤镜组，硬边即红
    expect(svg).toContain('feGaussianBlur');
    const gs = [...svg.matchAll(/<g filter="url\(#mistBlur\)">([\s\S]*?)<\/g>/g)].map((m) => m[1]);
    expect(gs.length).toBe(2); // 云海＋云脚各一组（隔层处各自柔边）
    for (const inner of gs) {
      expect(inner).toContain(`fill="${t('10').paper}"`);
    }
    // 远岫也柔边（远山如烟）：最远一层刀切多边形＝剪纸贴上去
    expect(svg).toMatch(/<g filter="url\(#farBlur\)">[\s\S]*?fill-opacity="0\.13"/);
  });

  it('11 朱拓：拓纹 + 界格厚排（一字一格）', () => {
    const svg = shareSvg(poem, t('11')).svg;
    expect(svg).toContain('id="rub"');
    expect(svg).toContain('font-weight="600"');
    expect(count(svg, '<rect')).toBeGreaterThanOrEqual(28);
  });

  it('11 拓包不匀：石花斑点＋拓包抹痕＋灯影晕（均匀网格降为残痕）', () => {
    const svg = shareSvg(poem, t('11')).svg;
    expect(svg).toContain('id="rubSmudge"'); // 拓包抹痕
    expect(svg).toContain('id="rubVig"');    // 灯影晕
    expect(count(svg, '<ellipse')).toBeGreaterThanOrEqual(6); // 石花斑
    expect(svg).toMatch(/id="rub"[\s\S]*?stroke-opacity="0\.0[123]"/); // 十字纹＝残痕级
  });

  it('11 碑刻残格：格线收淡＋刻痕浮雕＋断口，字重微起伏＝拓包不匀', () => {
    const th = t('11');
    const svg = shareSvg(poem, th).svg;
    // 格线收淡（≤0.14）
    const cellStrokes = [...svg.matchAll(/<rect[^>]*fill="none" stroke="[^"]+" stroke-opacity="([\d.]+)"\/>/g)].map((m) => Number(m[1]));
    expect(cellStrokes.length).toBeGreaterThanOrEqual(28);
    for (const o of cellStrokes) expect(o).toBeLessThanOrEqual(0.14);
    // 刻痕浮雕：格内受光／背光两道 L 形刻线
    expect(count(svg, 'stroke-opacity="0.05"')).toBeGreaterThanOrEqual(28);
    expect(count(svg, 'stroke-opacity="0.22"')).toBeGreaterThanOrEqual(28);
    // 断口：残格缺口（薄纸色条盖去一段格线）
    expect(
      count(svg, `height="2" fill="${th.paper}"`) + count(svg, `width="2" fill="${th.paper}"`),
    ).toBeGreaterThanOrEqual(3);
    // 字重微起伏：字透明度 0.93–1 确定性起伏（字词推导，同稿同图）
    const ops = [...svg.matchAll(/font-weight="600" fill-opacity="([\d.]+)"/g)].map((m) => Number(m[1]));
    expect(ops.length).toBeGreaterThanOrEqual(28);
    expect(new Set(ops).size).toBeGreaterThanOrEqual(3);
    for (const o of ops) {
      expect(o).toBeGreaterThanOrEqual(0.93);
      expect(o).toBeLessThanOrEqual(1);
    }
  });

  it('11 碑额双线：题下两道细线分额／文（同 .meta-sub 双线）', () => {
    const svg = shareSvg(poem, t('11')).svg;
    const rules = [...svg.matchAll(/<line x1="([\d.]+)" y1="([\d.]+)" x2="([\d.]+)" y2="([\d.]+)" stroke="[^"]+" stroke-width="1" stroke-opacity="0\.(14|09)"\/>/g)]
      .map((m) => ({ x1: Number(m[1]), y1: Number(m[2]), x2: Number(m[3]), y2: Number(m[4]), o: m[5] }));
    expect(rules.length).toBe(2); // 双线
    expect(new Set(rules.map((r) => r.o)).size).toBe(2); // 一浓一淡
    for (const r of rules) expect(r.x2 - r.x1).toBeGreaterThanOrEqual(1080 - 260); // 通栏
    expect(Math.abs(rules[0].y2 - rules[1].y2)).toBeLessThanOrEqual(6); // 两线相随
  });

  it('11 旧痕断角：右上／左下拓纸撕口，断缘带一线微光', () => {
    const th = t('11');
    const svg = shareSvg(poem, th).svg;
    const tears = [...svg.matchAll(new RegExp(`<polygon points="([\\d., ]+)" fill="${th.paper}" fill-opacity="0\\.97"/>`, 'g'))]
      .map((m) => m[1].split(' ').map((p) => p.split(',').map(Number)));
    expect(tears.length).toBe(2);
    expect(tears.some((pts) => pts.some((p) => p[0] >= 1070))).toBe(true); // 右上咬角
    expect(tears.some((pts) => pts.some((p) => p[0] <= 10))).toBe(true);   // 左下咬角
    // 断缘微光（旧痕边角合同）
    const rims = [...svg.matchAll(/<polyline points="[\d., ]+" fill="none" stroke="[^"]+" stroke-width="[\d.]+" stroke-opacity="0\.(13|12)"\/>/g)];
    expect(rims.length).toBe(2);
  });

  it('13 手札：楷体 + 横三折折光 + 灯下日期条 + 「某某足下」挪抬头', () => {
    const th = t('13');
    const img = shareSvg(poem, th);
    const svg = img.svg;
    expect(svg).toContain('Kai');          // 楷体字族
    expect(svg).toContain('灯下');
    expect(svg).toContain('某某足下'); // 尺牍启辞抬头
    // 折痕＝折光不是虚线（dashed 读作分隔线/删除线；旧札的折是柔光）
    expect(svg).not.toContain('stroke-dasharray');
    // 横三折两道：折光带全幅贯通、互不同高、带心落三等分位（0/1 道即红）
    const bands = [...svg.matchAll(/<rect x="0" y="([\d.]+)" width="1080" height="([\d.]+)" fill="url\(#crease\)"/g)]
      .map((m) => ({ y: Number(m[1]), h: Number(m[2]) }));
    expect(bands.length).toBe(2);
    expect(bands[0].y).not.toBe(bands[1].y);
    for (const [i, b] of bands.entries()) {
      expect(Math.abs(b.y + b.h / 2 - (img.height * (i + 1)) / 3)).toBeLessThanOrEqual(24);
    }
    // 抬头升声量：墨色开篇（灰小字＝小标题不是信文）
    const salEl = svg.match(/<text[^>]*>某某足下<\/text>/)![0];
    expect(salEl).toContain(`fill="${th.ink}"`);
    expect(salEl).not.toContain(th.ink2);
    // 挪抬真形：抬头比左缘日期条缩进两字（date 悬缘外，salutation 让出挪抬位）
    const salX = Number(svg.match(/<text x="([\d.]+)"[^>]*>某某足下/)![1]);
    const dateX = Number(svg.match(/<text x="([\d.]+)"[^>]*>五月廿五日/)![1]);
    expect(salX - dateX).toBeGreaterThanOrEqual(100);
    // 启辞先出：抬头 y 在诗行 y 之前（信札开口，诗是信文）
    const sal = svg.match(/<text[^>]*y="([\d.]+)"[^>]*>某某足下</);
    const first = svg.match(/<text[^>]*y="([\d.]+)"[^>]*>大雪围炉酒暖时</);
    expect(sal).not.toBeNull();
    expect(first).not.toBeNull();
    expect(Number(sal![1])).toBeLessThan(Number(first![1]));
  });

  it('14 书法字影：上朱场下纸面＋巨题纸字＋题首字影当图（杜甫集式）', () => {
    const th = t('14');
    const svg = shareSvg(poem, th).svg;
    // 场：满铺朱场（fieldInvert）＋纸面下块（0.36 起）——上朱下纸硬切
    expect(svg).toMatch(new RegExp(`<rect width="1080" height="\\d+" fill="${th.accent}"/>`));
    expect(svg).toMatch(new RegExp(`<rect x="0" y="\\d+" width="1080" height="\\d+" fill="${th.paper}"/>`));
    // 题：巨字（≥130）纸色贴左轴压朱场（字即图）
    const title = svg.match(/<text x="130" y="210" text-anchor="start" font-family="[^"]+" font-size="(1[3-9]\d)" fill="([^"]+)" letter-spacing="[\d.]+" font-weight="([6-9]00)">围炉夜话<\/text>/);
    expect(title).not.toBeNull();
    expect(title![2]).toBe(th.paper);
    // 题首字影：巨字影当图（墨 7% 声量衬底，上规模不是水印小样）
    const ghost = svg.match(/<text x="[\d.]+" y="[\d.]+" text-anchor="middle" font-family="[^"]+" font-size="([\d.]+)" fill="([^"]+)" fill-opacity="0\.07">围<\/text>/);
    expect(ghost).not.toBeNull();
    expect(ghost![2]).toBe(th.ink);
    expect(Number(ghost![1])).toBeGreaterThanOrEqual(500);
  });

  it('14 行墨字压字影：四行齐左步 170＋两档制＋家具/线件死', () => {
    const th = t('14');
    const svg = shareSvg(poem, th).svg;
    // 行墨字（inkLine：纸面墨字，字影衬底不压行）
    const rows = [...svg.matchAll(/<text x="(\d+)" y="(\d+)" text-anchor="start" font-size="(\d+)" fill="([^"]+)" letter-spacing="([\d.]+)">([^<]+)<\/text>/g)];
    expect(rows.length).toBe(poem.lines.length);
    expect(rows.map((m) => m[6]).join('')).toBe('大雪围炉酒暖时天涯此夜两相思欲将明月三千丈化作寒梅寄一枝');
    expect(rows.map((m) => Number(m[1])).join(',')).toBe('130,130,130,130'); // 齐左一顺（贴轴）
    for (let i = 1; i < rows.length; i++) expect(Number(rows[i][2]) - Number(rows[i - 1][2])).toBe(170);
    for (const m of rows) {
      expect(m[4]).toBe(th.ink); // 墨字（落纸面）
      expect(Number(m[3])).toBe(84); // 行字档
    }
    // 两档制：巨题/字影 ≥84、行字 84、极小 ≤30——中间号死（海报只有两档）
    for (const m of svg.matchAll(/font-size="([\d.]+)"/g)) {
      const s = Number(m[1]);
      expect(s >= 84 || s <= 30).toBe(true);
    }
    // 线件全撤（无签无划）；rect 只剩朱场＋纸面块＋朱文印
    expect(svg).not.toMatch(/<path[ >]|<circle[ >]|<line[ >]/);
    expect([...svg.matchAll(/<rect[ >]/g)].length).toBe(3);
  });

  it('14 极小信息＋朱文印＋画布几何：体裁缩角落小字，款印朱块纸字收右下（1080×1281）', () => {
    const th = t('14');
    const st = styleOf(th);
    const img = shareSvg(poem, th);
    const svg = img.svg;
    const labelY = 210 + Math.round(st.titleSize * 0.9); // horizontal() labelY 公式
    // 极小信息（细档 ≤30）：贴左轴、纸色、无签无划
    expect(svg).toContain(`<text x="130" y="${labelY}" text-anchor="start" font-family="${st.titleFont}" font-size="24" fill="${th.paper}" letter-spacing="6">唐诗 · 七绝</text>`);
    expect(svg).not.toMatch(/<line[ >]/);
    // 朱文印（不反转）：朱块纸字，收右下（纸面上的印是朱的）
    expect(svg).toContain(`<rect x="886" y="1131" width="64" height="64" rx="6" fill="${th.accent}"/>`);
    expect(svg).toContain(`<text x="918" y="1172" text-anchor="middle" font-size="22" fill="${th.paper}" letter-spacing="2">斟韵</text>`);
    // 画布几何（horizontal() 合同）：题 210＋行场 511 起步 170＋收 260
    expect(img.width).toBe(1080);
    expect(img.height).toBe(1281);
  });

  // ── 15 云山诗画（甲 云山留白＋案A 浅雾通铺，lib/forms/shanshui 一处定形）：
  // 生成云山景 hjSceneSvg() 纯函数（DOM innerHTML/分享嵌套同一字符串）＋诗写进留白（题跋浮画右上空场）＋
  // 朱印收块尾；字周天光双环细晕托字（SHI_HALO 画素两面同数）；一句一栏压径不折栏＋就带就写 ──
  it('15 云山景一处定形：hjSceneSvg 纯函数同参同串，DOM/分享两面同一字符串（嵌套 verbatim）', () => {
    expect(hjSceneSvg()).toBe(hjSceneSvg()); // 纯函数确定性（定种子 ridge）
    const svg = hjSceneSvg();
    expect(svg).toContain('viewBox="0 0 1788 1050"'); // 景幅契约
    expect(svg).toContain('width="100%" height="100%"'); // 两面皆满幅（DOM div / 分享嵌套）
    expect(shareSvg(poem, t('15')).svg).toContain(svg); // 两面同语言＝同一字符串（不是重画一遍）
  });

  it('15 云山构图：天光渐变＋朱日＋远中近三山＋云雾隔层＋水面小舟飞鸟（平远三段显生气）', () => {
    const svg = hjSceneSvg();
    // 天光三停（上暖下青）＋朱日一轮（唯一重彩点；圆点随形换钉：旧形死于 v2，云山新形活）
    expect(svg).toContain('<stop offset="0" stop-color="#F7F2E6"/>');
    expect(svg).toContain('<stop offset="0.62" stop-color="#EEF1EF"/>');
    expect(svg).toContain('<stop offset="1" stop-color="#E3EAEC"/>');
    expect(svg).toContain('<circle cx="600" cy="285" r="46" fill="#D98069" opacity="0.5"/>');
    // 远中近三山（层叠灰蓝，近浓远淡）：脊线 161 点折线三条
    expect(svg).toContain('fill="#A2B5BF" opacity="0.55"');
    expect(svg).toContain('fill="#6C8794" opacity="0.85"');
    expect(svg).toContain('fill="#415C6B"');
    expect([...svg.matchAll(/<path d="M[\d.]+ [\d.]+L/g)].length).toBe(3);
    // 云雾隔层（三条云带夹山层间，柔边 blur）＋水天一色＋小舟一只飞鸟三只
    expect([...svg.matchAll(/filter="url\(#hjMist\)"/g)].length).toBe(3);
    expect(svg).toContain('<rect y="945" width="1788" height="105" fill="#D9E3E4"/>');
    expect(svg).toContain('M452 972'); // 小舟（含桅）
    expect([...svg.matchAll(/q7 -7 14 0q7 -7 14 0/g)].length).toBe(3); // 飞鸟三只
  });

  it('15 题跋契约：诗入留白（浮画右上空场），留 56/44、浮位 89、右缘 54 画素', () => {
    expect(SHI_PAD_X).toBe(56);
    expect(SHI_PAD_Y).toBe(44);
    expect(SHI_TOP).toBe(89); // 浮位 5cqw：题跋起手在景上空场（诗写进留白，不设带框）
    expect(SHI_RIGHT).toBe(54); // 右缘让开 3cqw：块 hug 不贴死边
    expect(HJ_SCENE).toEqual({ w: 1788, h: 1050 }); // 生成景幅（横幅云山）
    expect(SHI_HALO[0]).toBeLessThan(SHI_HALO[1]); // 细晕双环内紧外软
  });

  it('15 分栏几何：6 栏（题4＋句7×4＋款印）顶格 72/栏距 100/带高随内容 592，右起 pitch 步进收块尾款印', () => {
    const layout = hjLayout(poem.title, poem.lines);
    expect(layout.cols).toHaveLength(6); // 题1＋句4＋款印1
    expect(layout.charPx).toBe(72); // 顶格 72（字有窗的存在感又不吞景，96 顶格随竖幅死）
    expect(layout.pitch).toBe(100); // ⌈72/0.72⌉（比径 0.72 不变）
    expect(layout.shiH).toBe(7 * 72 + 2 * SHI_PAD_Y); // 592 带高随内容收放（最长栏 7 字）
    expect(layout.blockW).toBeCloseTo(2 * SHI_PAD_X + (100 - 72) / 2 + 5 * 100 + 72 * SHI_SEAL, 5); // 702.32 hug 块宽
    const edge = HJ_SCENE.w - SHI_RIGHT - SHI_PAD_X; // 1678 块缘内留后
    expect(layout.cols[0].x).toBe(edge - 50); // 首栏中轴＝右缘−pitch/2＝1628
    for (let i = 1; i < layout.cols.length; i++) {
      expect(layout.cols[i - 1].x - layout.cols[i].x).toBe(layout.pitch); // 右起 pitch 步进
    }
    expect(layout.cols[0]).toMatchObject({ kind: 'title', text: '围炉夜话' }); // 题最右
    expect(layout.cols[5].kind).toBe('seal'); // 款印收块尾＝最左
    for (const c of layout.cols) {
      expect(c.x).toBeGreaterThan(SHI_PAD_X);
      expect(c.x).toBeLessThan(edge);
    }
  });

  it('15 字径随内容收放：顶格 72＋高度封顶 9 字 648（超长压径不折栏），空句占栏不塌句位', () => {
    // 三级取小装下：顶格 72 → 宽度装下 ⌊⌊1622/栏数⌋·0.72⌋（右缘让开后的栏场）→ 高度封顶 ⌊648/最长栏⌋；
    // 带高随内容收放（shiH＝最长栏×字径＋带留 2×44）——一句一栏不折（折续废）
    const five = hjLayout('围炉夜话', ['床前明月光', '疑是地上霜', '举头望明月', '低头思故乡']);
    expect(five.charPx).toBe(72); // 五言顶格（≤9 字高度不咬）
    expect(five.pitch).toBe(100); // ⌈72/0.72⌉（栏距随字径）
    expect(five.shiH).toBe(5 * 72 + 2 * SHI_PAD_Y); // 448 带高收放
    const tall = hjLayout('围炉夜话', ['一二三四五六七八九']); // 九字长句
    expect(tall.charPx).toBe(72); // ⌊648/9⌋＝72 恰好不咬顶格
    expect(tall.shiH).toBe(9 * 72 + 2 * SHI_PAD_Y); // 736
    const long = hjLayout('围炉夜话', ['一二三四五六七八九十十一二三']); // 14 字（十一＝两字）
    expect(long.cols).toHaveLength(3); // 题＋句＋款印（一句一栏，不折）
    expect(long.cols[1]).toMatchObject({ kind: 'line', text: '一二三四五六七八九十十一二三' }); // 整句一栏
    expect(long.cols[1].line).toBe(0); // 句序挂原句（校韵/韵脚按句找家）
    expect(long.charPx).toBe(46); // ⌊648/14⌋ 高度封顶压径
    expect(long.pitch).toBe(64); // ⌈46/0.72⌉
    expect(long.shiH).toBe(14 * 46 + 2 * SHI_PAD_Y); // 732
    const sparse = hjLayout('围炉夜话', ['床前明月光', '', '举头望明月']);
    expect(sparse.cols).toHaveLength(5); // 空句也占栏（右起句位不塌）
    expect(sparse.cols[2]).toMatchObject({ kind: 'line', text: '' }); // 空句在原位
  });

  it('15 多栏压测：26 栏块收在窗内（blockW≤右缘 1734＝1788−54），栏全落空场不穿左缘', () => {
    const lines = Array.from({ length: 22 }, (_, i) => `第${i + 1}句测试凑齐七字位`.slice(0, 7));
    const tags = new Map([[8, '下片'], [15, '三叠']]);
    const layout = hjLayout('围炉夜话', lines, tags);
    expect(layout.cols).toHaveLength(26); // 题1＋句22＋片签2＋款印1（压测满栏）
    expect(layout.charPx).toBe(44); // 宽度装下 ⌊⌊1622/26⌋·0.72⌋（右缘让开后的栏场 1622）
    expect(layout.pitch).toBe(62); // ⌈44/0.72⌉
    expect(layout.shiH).toBe(7 * 44 + 2 * SHI_PAD_Y); // 396 带高随内容收放
    expect(layout.blockW).toBeLessThanOrEqual(HJ_SCENE.w - SHI_RIGHT); // hug 块收在窗内（穿左缘＝红）
    for (const c of layout.cols) {
      expect(c.x).toBeGreaterThanOrEqual(SHI_PAD_X);
      expect(c.x).toBeLessThanOrEqual(HJ_SCENE.w - SHI_RIGHT - SHI_PAD_X);
    }
    for (let i = 1; i < layout.cols.length; i++) {
      expect(layout.cols[i - 1].x - layout.cols[i].x).toBe(layout.pitch); // 右起 pitch 步进
    }
    expect(layout.cols[0]).toMatchObject({ kind: 'title', text: '围炉夜话' }); // 题最右
    expect(layout.cols[25].kind).toBe('seal'); // 款印收块尾＝最左
  });

  it('15 分享细晕：天光双环晕托字（托字不托景），σ＝环径/2 两面同数——化开/纸片死透', () => {
    const svg = shareSvg(poem, t('15')).svg;
    const s = 1080 / HJ_SCENE.w; // 景满幅铺底：景满画布宽
    expect(svg).toContain('fill="#F7F2E6" filter="url(#hjHalo2)"'); // 外环软晕先垫（天光色）
    expect(svg).toContain('fill="#F7F2E6" filter="url(#hjHalo1)"'); // 内环紧晕压上
    // blur 三处各司其职：云雾柔边 1（景内）＋细晕双环 2——洗白遮罩借 blur 还魂＝死
    const sds = [...svg.matchAll(/stdDeviation="([\d.]+)"/g)].map((m) => Number(m[1]));
    expect(sds).toHaveLength(3);
    expect(sds).toContain(26); // 云雾柔边（景内 feGaussianBlur）
    const halos = sds.filter((v) => v !== 26).sort((a, b) => a - b);
    expect(halos[0]).toBeCloseTo((SHI_HALO[0] * s) / 2, 1); // σ1＝内环径/2（SHI_HALO 画素投影）
    expect(halos[1]).toBeCloseTo((SHI_HALO[1] * s) / 2, 1); // σ2＝外环径/2
    // 纸片/化开死透：字直落景上（细晕托字不托片）
    expect(svg).not.toContain('mask="url(');
    expect(svg).not.toContain('<filter id="hjFade"');
    expect(svg).not.toContain('stroke-opacity="0.18"'); // 无缘线
  });

  it('15 就带就写：读页带不设交互（作用域 .poem-page），台面行块进带可点改（LineBlock 竖排合同）', () => {
    const css = readFileSync(new URL('../styles/themes.css', import.meta.url), 'utf8');
    expect(css).toContain('.poem-page .canvas-frame-15 .hj-shi .poem-line'); // 不设交互只罩读页
    expect(css).toContain('.hj-shi .line-input'); // 台面编辑件随字径（行块删＝写在带上）
  });

  it('15 DOM 栏距/字径/带高/块宽 cqw 换算（画素→景窗宽 1788）：两面同语言字随窗走', () => {
    const layout = hjLayout(poem.title, poem.lines); // 6 栏标准款（题4＋句7×4＋款印）
    expect(hjCssVars(layout)).toEqual({
      '--hj-pitch': '5.593cqw', // 100 画素
      '--hj-char': '4.027cqw', // 72 画素
      '--hj-shi-h': '33.110cqw', // 592 画素（带高随内容收放）
      '--hj-block-w': '39.280cqw', // 702.32 画素（hug 块宽：2×56＋半缝 14＋5×100＋款印 1.06×72）
    });
    const css = readFileSync(new URL('../styles/themes.css', import.meta.url), 'utf8');
    for (const v of Object.values(hjCssVars(layout))) expect(css).toContain(v); // CSS SSR 兜底同值（一处改漏＝两面失同）
  });

  it('15 DOM 画景窗同语言：景比 1788/1050＋浮位 4.978cqw＋右缘 3.020cqw＋天光双环细晕', () => {
    const css = readFileSync(new URL('../styles/themes.css', import.meta.url), 'utf8');
    expect(css).toContain('aspect-ratio: 1788 / 1050'); // 生成景比（HJ_SCENE 两面同数）
    expect(css).toContain('.canvas-frame-15 .hj-huaxin svg'); // 景 svg 满幅铺底（hjSceneSvg innerHTML）
    // cqw 容器＝景窗（宽＝景宽 1788）：栏距/字径/带高/浮位画素投影，字随窗走
    expect(css).toContain('.canvas-frame-15 .hj-window {\n  overflow: hidden;\n  container-type: inline-size;');
    expect(css).toContain('height: var(--hj-shi-h'); // 带高随内容收放（hjCssVars 一处投影）
    const cqw3 = (v: number) => `${((v / HJ_SCENE.w) * 100).toFixed(3)}cqw`;
    expect(css).toContain(cqw3(SHI_TOP)); // 浮位 4.978cqw（诗入留白：右上空场）
    expect(css).toContain(cqw3(SHI_RIGHT)); // 右缘 3.020cqw（hug 让开不贴死边）
    expect(css).toContain(cqw3(SHI_PAD_X)); // 带左右留 3.132cqw
    expect(css).toContain(cqw3(SHI_PAD_Y)); // 带上下留 2.461cqw
    const cqw2 = (v: number) => ((v / HJ_SCENE.w) * 100).toFixed(2);
    expect(css).toContain(
      `text-shadow: 0 0 ${cqw2(SHI_HALO[0])}cqw #F7F2E6, 0 0 ${cqw2(SHI_HALO[1])}cqw #F7F2E6`,
    ); // 细晕双环（0.30/0.90cqw 天光色，分享字影同数）
    expect(css).not.toContain('max-height: 80cqw'); // 轻裁窗随竖幅死（横幅景全见，不裁高）
    expect(css).not.toContain('.hj-shi::before'); // 化开层死透
    expect(css).not.toMatch(/\.canvas-frame-15 \.hj-shi \{[^}]*box-shadow/); // 组无影无缘线
  });

  it('15 题款字读得清：画框破 doc880 收窄（字随窗走）＋出韵朱字不带 UI 波浪线', () => {
    const css = readFileSync(new URL('../styles/themes.css', import.meta.url), 'utf8');
    // 出韵＝朱字（朱改真形）；波浪下划线是横排 UI 校勘件——竖排翻到字侧成红 squiggle，不上画
    expect(css).toContain('.canvas-frame-15 .hj-shi .char-bad {');
    expect(css).toContain('text-decoration: none');
    // 画框破 doc 收窄两面同尺：读页 .doc 放宽到画框满宽；台面只宽画框不拆行纸（行纸仍是 760 纸面）——
    // 字径随窗走——顶格 72 画素（景宽 1788，hjCssVars 投影）
    expect(css).toContain('.doc:has(.canvas-frame-15.huajuan) {');
    expect(css).toContain('max-width: min(1507px, calc(100vw - 260px))');
    // 台面画框同读页框尺（doc 1507−56 padding ＝ 1451）：负 margin 破出 760 纸面，两侧对称
    expect(css).toContain('--hj-frame: min(1451px, calc(100vw - 316px))');
    expect(css).toContain('margin-inline: calc((100% - var(--hj-frame)) / 2)');
  });

  it('15 UI 小字读得清：ink2 两纸对比 ≥4.5（侧栏顶栏次要文字）＋themes.ts/themes.css 双处同值', () => {
    // 用户缺陷「背景可能导致字体看不清」：纸色从画心取（暗绢 #C6B78F）后 ink2 小字沉底（3.1/2.8）——提深到两纸都 ≥4.5
    const th = t('15');
    const lin = (c: number) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
    const lum = (hex: string) => {
      const n = parseInt(hex.slice(1), 16);
      return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
    };
    const cr = (a: string, b: string) => {
      const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
      return (hi + 0.05) / (lo + 0.05);
    };
    expect(cr(th.ink2, th.paper)).toBeGreaterThanOrEqual(4.5);
    expect(cr(th.ink2, th.paper2)).toBeGreaterThanOrEqual(4.5); // 面板衬色更深，是守门
    // 双处存值必同值：themes.ts ink2（分享图消费）与 themes.css --ink-2（UI 消费）一处改漏＝两面失同
    const css = readFileSync(new URL('../styles/themes.css', import.meta.url), 'utf8');
    const m = css.match(/\[data-theme='15'\] \{[\s\S]*?--ink-2: (#[0-9a-f]{6});/);
    expect(m).not.toBeNull();
    expect(m![1].toUpperCase()).toBe(th.ink2.toUpperCase());
  });

  it('15 分享画布横幅：1080×634 景全幅零裁（1050 投影），嵌套 hjSceneSvg() 整串', () => {
    const img = shareSvg(poem, t('15'));
    const s = 1080 / HJ_SCENE.w;
    expect(img.width).toBe(1080);
    expect(img.height).toBe(Math.round(HJ_SCENE.h * s)); // 634 横幅＝景全幅（零裁）
    expect(img.svg).toContain(hjSceneSvg()); // 嵌套 verbatim（两面同一字符串）
    expect(img.svg).not.toContain('data:image/jpeg'); // 扫描画心资产死（生成景替代）
  });

  it('15 share 题跋浮景上：右起分栏全落右上空场一行（y=浮位+带留），片签随句入列', () => {
    const img = shareSvg({ ...poem, segs: new Map([[1, '下片']]) }, t('15'));
    const s = 1080 / HJ_SCENE.w;
    const yTop = (SHI_TOP + SHI_PAD_Y) * s;
    const cols = [...img.svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)"(?![^>]*filter=)[^>]*writing-mode:vertical-rl/g)]
      .map((m) => ({ x: Number(m[1]), y: Number(m[2]) })); // 细晕字影（filter）不算栏——一栏一墨字
    expect(cols.length).toBe(7); // 题1＋句4＋片签1＋款印1（款印也入列画法，收块尾）
    for (const c of cols.slice(0, -1)) {
      expect(Math.abs(c.y - yTop)).toBeLessThanOrEqual(1); // 诗行同一起手（浮位＋带留）
      expect(c.x).toBeGreaterThanOrEqual(SHI_PAD_X * s - 1);
      expect(c.x).toBeLessThanOrEqual((HJ_SCENE.w - SHI_RIGHT - SHI_PAD_X) * s + 1); // 全落空场
    }
    for (let i = 1; i < cols.length; i++) expect(cols[i - 1].x).toBeGreaterThan(cols[i].x); // 右起递减
    expect(img.svg).toContain('下片'); // 片签随句入列（segs 带上）
  });

  it('15 款印钤正：印面见方随字径（1.06 倍），印文居中（dominant-baseline central——旧偏 ghost 修死）', () => {
    const img = shareSvg(poem, t('15'));
    const th = t('15');
    const layout = hjLayout(poem.title, poem.lines);
    const s = 1080 / HJ_SCENE.w;
    const g = img.svg.match(
      /<g><rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)" rx="[\d.]+" fill="([^"]+)"\/><text x="([\d.]+)" y="([\d.]+)"[^>]*dominant-baseline="central"[^>]*>斟韵<\/text><\/g>/,
    );
    expect(g).not.toBeNull();
    expect(g![5]).toBe(th.accent); // 朱印面（主题 accent，唯一重彩）
    expect(Number(g![3])).toBeCloseTo(Number(g![4]), 1); // 印面见方
    expect(Number(g![3]) / (layout.charPx * s)).toBeCloseTo(SHI_SEAL, 2); // 随字径 1.06（家具印盖邻栏＝死）
    expect(Number(g![6])).toBeCloseTo(Number(g![1]) + Number(g![3]) / 2, 1); // 印文中轴＝印面中轴
    expect(Number(g![7])).toBeCloseTo(Number(g![2]) + Number(g![4]) / 2, 1); // 印文中线＝印面中线
  });

  it('15 印钤角：款印收块尾，无题签印（圆点随形换钉：朱日回来了）', () => {
    const svg = shareSvg(poem, t('15')).svg;
    expect(svg).toContain('斟韵'); // 款印（收块尾）
    expect(svg).toContain('<circle'); // 朱日一轮（自绘圆点旧形死于 v2，云山新形活）
    expect(svg).not.toContain('>韵<'); // 题签印死（景无题签）
    const css = readFileSync(new URL('../styles/themes.css', import.meta.url), 'utf8');
    expect(css).toContain("content: '斟韵'"); // DOM 款印钤块尾（两面同语言）
  });

  it('16 活字：排版盘构图——行即字钉贴排（拆开与 04 字格；空铅铺满/歪角＝红）', () => {
    const svg = shareSvg(poem, t('16')).svg;
    // 拆撞车：不再铺满幅字格盘（34px 格＝04 宫格的形）
    expect(svg).not.toContain('id="case"');
    // 排版盘：托盘上规模（盘帮圈线是构图件）
    expect(svg).toContain('id="tray"');
    // 一字一物：字钉＝字数（28 字 28 块，空铅铺满死透）
    expect(count(svg, 'fill-opacity="0.14"')).toBe(28);
    expect(svg).toContain('fill-opacity="0.34"'); // 墨垢压痕（厚重本相）
    // 歪角死透：行即字钉正身贴排，只剩盘角散铅随手歪
    const degs = new Set([...svg.matchAll(/rotate\((-?[\d.]+) /g)].map((m) => m[1]));
    expect(degs.size).toBeLessThanOrEqual(2);
  });

  it('17 曲牌（竖排双谱）：题入首列＋大字曲词＋工尺小字双行＋板眼点圈（三件套旧词＝红）', () => {
    const th = t('17');
    const svg = shareSvg(poem, th).svg;
    expect(svg).toContain('writing-mode:vertical-rl'); // 竖排双谱读向
    expect(svg).not.toContain('♪'); // 韵脚音符旧词死透
    expect(svg).not.toContain('合 · 四'); // 眉批旧词死透
    const xTitle = Number(svg.match(/<text x="([\d.]+)"[^>]*>围炉夜话/)![1]);
    const x1 = Number(svg.match(/<text x="([\d.]+)"[^>]*>大雪围炉酒暖时/)![1]);
    expect(xTitle).toBeGreaterThan(x1); // 题入首列（最右起）
    expect(svg).toContain('合·'); // 工尺小字随句列（真双谱：大字曲词＋小字谱并排）
    // 板眼点圈：句收朱点实心、句中墨圈空心
    expect(svg).toMatch(/<circle[^>]*fill="[^"]+" fill-opacity="0\.6"\/>/);
    expect(svg).toMatch(/<circle[^>]*fill="none"[^>]*stroke="[^"]+"[^>]*\/>/);
  });

  it('18 长卷横展：横幅卷带（横长竖短）＋上下轴杆＋句列右起＋款记收卷尾（竖幅册页形＝红）', () => {
    const th = t('18');
    const img = shareSvg(poem, th);
    expect(img.width).toBeGreaterThan(img.height); // 横展（长卷横轴——竖幅即红）
    expect(img.height).toBeLessThanOrEqual(720); // 卷带高度（不是册页 1350）
    expect(img.svg).toContain('writing-mode:vertical-rl'); // 句列仍竖排（右起展读）
    // 句列右起（引首占最右区后，锚次序＋贴右区，不锚死中线）
    const x1 = Number(img.svg.match(/<text x="([\d.]+)"[^>]*>大雪围炉酒暖时/)![1]);
    const x4 = Number(img.svg.match(/<text x="([\d.]+)"[^>]*>化作寒梅寄一枝/)![1]);
    expect(x1).toBeGreaterThan(x4); // 右起递减
    expect(x1).toBeGreaterThan(img.width * 0.4); // 首句贴右半区
    expect(x4).toBeLessThan(img.width / 2); // 末句在左半
    // 卷束在两端（手卷的卷在左右）：圆头竖杆；上下通栏横杆＝挂轴镜框形，死
    expect(img.svg).not.toContain(`<rect x="0" y="0" width="${img.width}" height="28"`);
    expect(img.svg).toContain(`<rect x="4" y="10" width="24" height="${img.height - 20}" rx="12" fill="${th.accent2}"/>`);
    expect(img.svg).toContain(`<rect x="${img.width - 28}" y="10" width="24" height="${img.height - 20}" rx="12" fill="${th.accent2}"/>`);
    // 裱边两色：纸二色托底＋纸面贴边——带体直接怼画布＝糊
    expect(img.svg).toContain(`<rect width="${img.width}" height="${img.height}" fill="${th.paper2}"/>`);
    expect(img.svg).toContain(`<rect x="16" y="16" width="${img.width - 32}" height="${img.height - 32}" fill="${th.paper}"/>`);
    // 拖尾呼吸：款记不贴死左缘（卷尾留白垫后），仍收在左五分之一内
    const gx = Number(img.svg.match(/<text x="([\d.]+)"[^>]*>斟韵制/)![1]);
    expect(gx).toBeGreaterThanOrEqual(160);
    expect(gx).toBeLessThan(img.width * 0.2);
    // 引首＝横排大字（华亭墨妙式真形）：题字横排上规模且立在卷带中腰（小字浮空＝丑）
    const head = img.svg.match(/<text x="([\d.]+)" y="([\d.]+)" text-anchor="middle" font-family="[^"]+" font-size="(\d+)" font-weight="700" fill="[^"]+" letter-spacing="[\d.]+">围炉夜话<\/text>/);
    expect(head).not.toBeNull();
    expect(Number(head![3])).toBeGreaterThanOrEqual(100);
    expect(Math.abs(Number(head![2]) - img.height / 2)).toBeLessThanOrEqual(80); // 立中腰，不浮顶不坠底
  });

  it('19 今声：书脊 + 校红行号 + 校样朱笔贴行 + 「■ 今声」款（不用朱印）', () => {
    const th = t('19');
    const svg = shareSvg(poem, th).svg;
    expect(svg).toContain('今声');
    expect(svg).not.toContain('斟韵');
    expect(svg).toMatch(new RegExp(`<rect[^>]*width="10"[^>]*fill="${th.accent}"`)); // 钴蓝书脊
    expect(svg).toContain(`fill="${th.accent2}"`); // 校对红行号
    // 校样朱笔贴行：排印校对符号（空距/加空/接排/保留）随行序轮换，坐句尾基线（同 17 贴行）
    for (const ch of ['∨', '∧', '○']) {
      expect(svg).toMatch(new RegExp(`<text[^>]*>${ch}</text>`));
    }
  });

  it('20 云笺：Notes 白页卡（发丝描边 + 柔影）+ 苹果字阶', () => {
    const svg = shareSvg(poem, t('20')).svg;
    expect(svg).toContain('feDropShadow');
    expect(svg).toContain('rx="12"');
    expect(svg).toMatch(/SF Pro|PingFang/);
  });

  it('21 玄璃：极光底 + 磨砂玻璃卡（深玻璃）', () => {
    const svg = shareSvg(poem, t('21')).svg;
    expect(svg).toContain('radialGradient');
    expect(svg).toContain('rx="24"');
    expect(svg).toContain('fill-opacity="0.45"');
  });

  it('22 霜璃：晨光渐层＋霜花角（浅玻璃，拆开与 20 同脸）', () => {
    const svg = shareSvg(poem, t('22')).svg;
    expect(svg).toContain('id="dawn"');  // 晨光渐层（右上暖→左下冷）
    expect(svg).toContain('id="frost"'); // 霜花纹（咬角，霜从边缘结起）
    expect(svg).toContain('rx="24"');
    expect(svg).toContain('fill-opacity="0.6"');
  });

  it('字随主题：20 系统字阶无宋体，13 楷体，其余衬线', () => {
    expect(shareSvg(poem, t('20')).svg).not.toContain('Songti');
    expect(shareSvg(poem, t('13')).svg).toContain('LXGW');
    expect(shareSvg(poem, t('01')).svg).toContain('Songti');
  });
});

/* ── 目视返修：图上看着别扭的地方，钉住不许回去 ── */
describe('分享图目视返修（折痕/画上题/韵脚随句尾）', () => {
  it('13 折光不划过题区（横三折从题下走，题面干净）', () => {
    const svg = shareSvg(poem, t('13')).svg;
    const tops = [...svg.matchAll(/<rect x="0" y="([\d.]+)" width="1080" height="[\d.]+" fill="url\(#crease\)"/g)]
      .map((m) => Number(m[1]));
    expect(tops.length).toBe(2);
    expect(Math.min(...tops)).toBeGreaterThan(210); // 题基线之下
  });

  it('15 云山零遮罩：veil 洗白整套死透（hjVeil/--hj-veil-top 一概不许还魂；blur 只许云雾柔边＋细晕双环）', () => {
    const svg = shareSvg(poem, t('15')).svg;
    expect(svg).not.toContain('hjVeil');
    expect(svg.match(/<feGaussianBlur/g)).toHaveLength(3); // 云雾柔边 1＋细晕双环 2（洗白遮罩借 blur 还魂＝死）
    expect(svg).toContain('filter="url(#hjHalo1)"');
    expect(svg).not.toContain('mask="url('); // mask 死透（化开片随纸片死、veil 满幅罩画＝死）
    const css = readFileSync(new URL('../styles/themes.css', import.meta.url), 'utf8');
    expect(css).not.toContain('hjVeil');
    expect(css).not.toContain('--hj-veil-top'); // DOM veil 伪元素同死（题跋是真题识，不是 scrim 上的字）
  });

  it('15 题跋直写两面零压暗：生成景全亮铺底（hjDim 死），纸片/化开死透＝字直接落景上', () => {
    const img = shareSvg(poem, t('15'));
    // 分享面：生成景满幅铺底全亮零滤镜 → 题跋墨字直接落景上（细晕托字，无纸片）
    expect(img.svg).toContain(hjSceneSvg());
    expect(img.svg).not.toContain('<filter id="hjDim"'); // 压暗滤镜死（景是主角全亮）
    expect(img.svg).not.toContain('type="saturate"');
    expect(img.svg).not.toContain('type="linear" slope=');
    expect(img.svg).not.toContain('mask="url('); // 纸片死透（字直落景，绢纹/山色穿字而过）
    expect(img.svg).not.toContain('#b3a37c'); // 裱绢随挂裱死
    expect(img.svg).not.toContain('stroke-opacity="0.18"'); // 窗缘墨线随挂裱死（无窗）
    const css = readFileSync(new URL('../styles/themes.css', import.meta.url), 'utf8');
    expect(css).not.toMatch(/\.hj-huaxin\s*\{[^}]*\bfilter\s*:/); // DOM 景零压暗（两面同形）
    expect(css).not.toContain('url(#hjDim)');
    expect(css).not.toContain('padding: 88px 48px 52px'); // 挂裱边退场
    expect(css).not.toContain('background: #b3a37c');
    expect(css).not.toContain('shanshui-huaxin'); // 扫描画心资产死（生成景替代）
  });

  it('26 团扇：正圆扇面＋扇骨辐线十二＋扇柄，文居扇心（无骨/偏心＝红）', () => {
    const img = shareSvg(poem, t('26'));
    const svg = img.svg;
    expect(count(svg, '<circle')).toBeGreaterThanOrEqual(2); // 圆面＋轴心
    const spokes = [...svg.matchAll(/<line [^>]*stroke-opacity="0\.2"[^>]*\/>/g)].length;
    expect(spokes).toBe(12); // 扇骨十二根
    expect(svg).toContain('rx="6"'); // 扇柄
    const x1 = Number(svg.match(/<text x="([\d.]+)"[^>]*>大雪围炉酒暖时/)![1]);
    expect(Math.abs(x1 - img.width / 2)).toBeLessThan(30); // 文居扇心
  });

  it('17 小字谱列随句列（一列双行贴大字列左，长短句各归各）', () => {
    const img = shareSvg({ ...poem, lines: ['大雪围炉酒暖时', '冷'] }, t('17'));
    const notes = [...img.svg.matchAll(/<text x="([\d.]+)" y="[\d.]+" font-size="22"[^>]*style="writing-mode:vertical-rl">/g)]
      .map((m) => Number(m[1]))
      .sort((a, b) => b - a);
    expect(notes.length).toBe(4); // 两句各随小字双行
    const x1 = Number(img.svg.match(/<text x="([\d.]+)"[^>]*>大雪围炉酒暖时/)![1]);
    const x2 = Number(img.svg.match(/<text x="([\d.]+)"[^>]*>冷/)![1]);
    expect(notes[0]).toBeLessThan(x1); // 贴大字列左（不越行）
    expect(notes[2]).toBeLessThan(x2); // 长短句各归各
  });

  it('22 大霜枝让开落款印（大枝在左下生长，右下角只落印）', () => {
    const svg = shareSvg(poem, t('22')).svg;
    // 取三枝霜蕨里最大的一枝，它必须长在左下象限——右下角是落款印的，不许霜枝穿印
    const uses = [...svg.matchAll(/<use href="#frost" transform="translate\(([\d.]+) ([\d.]+)\)[^"]*scale\(([\d.]+)\)"/g)];
    expect(uses.length).toBe(3);
    const big = uses.reduce((a, b) => (Number(b[3]) > Number(a[3]) ? b : a));
    expect(Number(big[1])).toBeLessThan(shareSvg(poem, t('22')).width / 2);  // 左半
    expect(Number(big[2])).toBeGreaterThan(shareSvg(poem, t('22')).height / 2); // 下半
  });
});

/* ── 22 霜蕨换骨：真蕨三骨＋晶体画法（形一处定 lib/forms/frost.ts，两面同形）── */
describe('22 霜蕨换骨（主茎收梢/羽枝互生递减/晶体三层）', () => {
  const nums = (d: string) => d.match(/-?[\d.]+/g)!.map(Number);
  const reach = (d: string) => {
    const n = nums(d);
    return Math.hypot(n[n.length - 2] - n[0], n[n.length - 1] - n[1]);
  };

  it('主茎三段收梢（等粗光杆＝鱼骨刺即红）', () => {
    expect(FROST_SPINE.length).toBeGreaterThanOrEqual(3);
    for (let i = 1; i < FROST_SPINE.length; i++) {
      expect(FROST_SPINE[i].w).toBeLessThan(FROST_SPINE[i - 1].w); // 逐段收细
    }
    expect(FROST_SPINE[0].w / FROST_SPINE[FROST_SPINE.length - 1].w).toBeGreaterThanOrEqual(2.5);
  });

  it('羽枝互生递减（对生短钩即红：起点不成对、两侧各自向梢收）', () => {
    expect(FROST_FRONDS.length).toBeGreaterThanOrEqual(6);
    expect(new Set(FROST_FRONDS.map((f) => nums(f.d).slice(0, 2).join(','))).size).toBe(FROST_FRONDS.length);
    for (const side of ['u', 'd'] as const) {
      const rs = FROST_FRONDS.filter((f) => f.side === side).map((f) => reach(f.d));
      expect(rs.length).toBeGreaterThanOrEqual(3);
      for (let i = 1; i < rs.length; i++) expect(rs[i]).toBeLessThan(rs[i - 1]); // 向梢递减
      expect(Math.max(...rs) / Math.min(...rs)).toBeGreaterThanOrEqual(2);      // 收放比
    }
  });

  it('晶体画法：白芯实体（声量 ≥0.7）＋蓝影错位（同轴全灭即红）', () => {
    const layers = frostLayers('#0071E3');
    const core = layers.match(/id="frost-core" stroke="#FFFFFF" stroke-opacity="([\d.]+)"/);
    expect(core).not.toBeNull();
    expect(Number(core![1])).toBeGreaterThanOrEqual(0.7); // 白芯玻璃上要有声量
    const sh = layers.match(/id="frost-shadow" transform="translate\((-?[\d.]+) (-?[\d.]+)\)"/);
    expect(sh).not.toBeNull();
    expect(Math.abs(Number(sh![1])) + Math.abs(Number(sh![2]))).toBeGreaterThanOrEqual(2); // 影错位
  });

  it('两面同形对账：CSS data-URI 与 share defs 吃同一套 d', () => {
    const css = readFileSync(new URL('../styles/themes.css', import.meta.url), 'utf8');
    const svg = shareSvg(poem, t('22')).svg;
    for (const s of [...FROST_SPINE, ...FROST_FRONDS, ...FROST_TEETH]) {
      expect(css).toContain(s.d);
      expect(svg).toContain(s.d);
    }
  });

  it('CSS data-URI 引号闭合（内层双引号咬断 url()＝background 整条变 none 即红）', () => {
    const css = readFileSync(new URL('../styles/themes.css', import.meta.url), 'utf8');
    const i = css.indexOf("[data-theme='22'] .canvas-frame-22 {");
    const block = css.slice(i, css.indexOf('\n}', i)); // 规则体（payload 无换行无 }）
    const uris = block.match(/url\("data:image\/svg\+xml,[^"]+"\)/g) ?? [];
    expect(uris.length).toBe(3); // 三枚霜蕨各一条完整闭合的 url("…")（payload 内不得有 "）
  });
});

/* ── 21 玄璃夜空：四团釉光＋两级星（形一处定 lib/forms/aurora.ts，两面同语言）── */
describe('21 玄璃夜空（四团釉光/两级星/死件禁令）', () => {
  it('四团釉光成天（缺团即红：share 恰 4 团、团色即数据色）', () => {
    const svg = shareSvg(poem, t('21')).svg;
    expect((svg.match(/<ellipse /g) ?? []).length).toBe(4); // 21 面上椭圆只归釉光（画框/印/线全不画椭圆）
    for (const gl of AURORA_GLOWS) {
      expect(svg).toContain(`stop-color="rgb(${gl.rgb})"`); // 每团吃数据色（share 侧）
    }
  });

  it('星野两级（耳语即红：≥20 颗、恰两级、亮 ≥0.4、主次 2:1）', () => {
    const svg = shareSvg(poem, t('21')).svg;
    const ops = [...svg.matchAll(/<circle [^>]*fill-opacity="([\d.]+)"/g)].map((m) => Number(m[1]));
    expect(ops.length).toBeGreaterThanOrEqual(20);
    const tiers = [...new Set(ops)].sort((a, b) => b - a);
    expect(tiers.length).toBe(2);
    expect(tiers[0]).toBeGreaterThanOrEqual(0.4);
    expect(tiers[0] / tiers[1]).toBeGreaterThanOrEqual(2);
    expect(ops.length).toBe(AURORA_STARS.length); // 圆点全归星野（同文同画）
  });

  it('死件禁令（th.line 冒充釉光＝黑上黑死件即红）', () => {
    const svg = shareSvg(poem, t('21')).svg;
    expect(svg).not.toContain(`stop-color="${t('21').line}"`);
  });

  it('两面同天对账（DOM 釉光字面≠数据即红：rgba＋团心、星格两级有声量）', () => {
    const css = readFileSync(new URL('../styles/themes.css', import.meta.url), 'utf8');
    const i = css.indexOf("[data-theme='21'] .paper-grain {");
    const block = css.slice(i, css.indexOf('\n}', i));
    for (const gl of AURORA_GLOWS) {
      expect(block).toContain(`rgba(${gl.rgb}, ${gl.op})`); // 同色同声量
      expect(block).toContain(`at ${gl.xPct}% ${gl.yPct}%`); // 同团心
    }
    const tiers = [...block.matchAll(/var\(--ink\) (\d+)%/g)].map((m) => Number(m[1])).sort((a, b) => b - a);
    expect(tiers.length).toBe(2);
    expect(tiers[0]).toBeGreaterThanOrEqual(12); // 亮格有声量（耳语回潮即红）
    expect(tiers[0] / tiers[1]).toBeGreaterThanOrEqual(2); // 主次两级
  });
});

describe('分享图确定性（spec「分享图确定性」两条 Scenario：抖动由字词与序号推导，不随随机源变）', () => {
  it('同稿同图：同稿同主题两次 shareSvg 逐字节一致（全主题扫，09 除外——真实时间戳豁口）', () => {
    for (const th of THEMES) {
      if (th.id === '09') continue;
      const a = shareSvg(poem, th).svg;
      const b = shareSvg(poem, th).svg;
      expect(a).toEqual(b); // 任何时变/随机源混进构图即红（16 歪角/07 飘雪/06 做旧全要字词推导）
    }
  });

  it('时间戳只动文本：09 两次出图 mask「此刻 HH:MM」后逐字节一致（构图与抖动不动）', () => {
    const th = t('09');
    const mask = (s: string) => s.replace(/此刻 \d{2}:\d{2}/g, '此刻 __:__');
    const a = shareSvg(poem, th).svg;
    const b = shareSvg(poem, th).svg;
    expect(mask(a)).toEqual(mask(b));
    expect(a).toContain('此刻 '); // 时变成素确实只在时间戳文本里
  });
});

describe('两面词汇缺口收形（1.1 缺口列单 G1–G4：CSS 面签名记号补进分享面，词汇与 CSS 同数同词）', () => {
  it('G1 05 折缝细线＋乌丝栏界行：晕带收细（≤10px 峰≤7%，CSS ::after 同数）＋栏间淡界行 ink 10%', () => {
    const svg = shareSvg(poem, t('05')).svg;
    // 真折缝＝细线微晕（cy 系参照：折是一根线不是晕带）；晕是渐变不是贴条
    expect(svg).toMatch(/<linearGradient[^>]*>[\s\S]*?stop-opacity="0\.0[0-7]"[\s\S]*?<\/linearGradient>/); // 晕峰≤7%（肥晕＝红）
    expect(svg).toMatch(/<rect [^>]*fill="url\(#[^"]+\)"[^>]*\/>/);
    // 乌丝栏界行：栏左缘竖线（x1==x2），淡档 stroke-opacity="0.1"（刻本界行 1.0，此面比刻本淡一档）
    const rules = [...svg.matchAll(/<line x1="([\d.]+)" y1="[\d.]+" x2="\1" y2="[\d.]+"[^>]*stroke-opacity="0\.1"[^>]*\/>/g)];
    expect(rules.length).toBeGreaterThanOrEqual(5); // 界行随栏走（空栏也在：文尽栏在）
  });

  it('G2 08 墨月＋溅点：画月光不画月（大晕＋断口月边 268° 残弧）＋卫星溅点短锋一甩', () => {
    const svg = shareSvg(poem, t('08')).svg;
    // 断口月边：带缺口大弧（large-arc=1）——整圆/无弧即红（月边是残笔不是规环）
    expect(svg).toMatch(/<path d="M [\d.]+ [\d.]+ A [\d.]+ [\d.]+ 0 1 1 [\d.]+ [\d.]+" fill="none"/);
    // 溅点＝短锋一甩（圆头短线，不是圆点阵）；08 此前零 stroke-linecap
    const flicks = [...svg.matchAll(/<line [^>]*stroke-linecap="round"[^>]*\/>/g)];
    expect(flicks.length).toBeGreaterThanOrEqual(5);
  });

  it('G3 18 卷首题跋＋卷尾款记：「斟韵 · 夜录」住卷首（右杆侧）、「斟韵制」住卷尾（款印旁）', () => {
    const img = shareSvg(poem, t('18'));
    const svg = img.svg;
    expect(svg).toContain('斟韵 · 夜录'); // 卷首题跋（PoemPage .preface 静态行同词）
    expect(svg).toContain('斟韵制'); // 卷尾款记（PoemPage .colophon 同词）
    // 落角随排版：题跋在右四分之一外、款记在左五分之一内（不入正文列阵）
    const preX = Number(svg.match(/<text x="([\d.]+)"[^>]*>斟韵 · 夜录/)![1]);
    expect(preX).toBeGreaterThan(img.width * 0.75);
    const colX = Number(svg.match(/<text x="([\d.]+)"[^>]*>斟韵制/)![1]);
    expect(colX).toBeLessThan(img.width * 0.2);
  });

  it('G4 19 校红汉字行号：字形＝cnNum 汉字（numOf 合同），零补位 mono 归 09', () => {
    const svg = shareSvg(poem, t('19')).svg;
    expect(svg).toContain('>一</text>'); // 首行行号＝汉字「一」
    expect(svg).toContain('>二</text>');
    expect(svg).not.toContain('>01<'); // mono 零补位是 09 的词，19 不用
    expect(svg).toContain(`fill="${t('19').accent2}"`); // 校红未动
  });
});

describe('32 液态玻璃＝液面流光＋玻璃笺（DOM GlassCard 同语言）', () => {
  it('液底渐变＋frost 面＋rim 双描边＋顶光带，题行在图上', () => {
    const img = shareSvg(poem, t('32'));
    expect(img.svg).toContain('id="lgA"');          // 液面渐变
    expect(img.svg).toContain('fill-opacity="0.55"'); // 清玻璃面
    expect(img.svg).toContain('stroke-opacity="0.95"'); // rim 外光
    expect(img.svg).toContain('stroke-opacity="0.45"'); // 色散紫
    expect(img.svg).toContain('stroke-opacity="0.8"'); // 顶光带
    expect(img.svg).toContain('围炉夜话');
    expect(img.svg).toContain('大雪围炉酒暖时');
  });
});
