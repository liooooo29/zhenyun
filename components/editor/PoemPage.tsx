'use client';
// components/editor/PoemPage.tsx
// 干净诗页：题 · 形式小字 · 诗——这页纸是给读诗的人的，机器后台在 ⋯→详情。
// 主题素材随纸走：画框/布景吃 themes.css 合同（04 朱丝栏 / 06 宋椠鱼尾 / 01 闲章落款印…）；
// 05 册页竖排、18 卷轴横展、15 山水画卷各有专用卷首；行块吃工作台 .poem-line 素材合同
// （行号一/二/三 + 逐字 span 供宫格/铅块字级素材），读页行不设交互。
// 多稿时形式小字那行带翻页（‹ › + 实例名 + n/N）；流式中在句尾亮笔。
import { Fragment, useEffect, useRef, type ReactNode } from 'react';
import type { FormKey } from '@/lib/flow/settings';
import { cipaiNameOf } from '@/lib/flow/settings';
import type { CheckLine } from '@/lib/hooks/useEngine';
import { resolveCipai, segsOf } from '@/lib/cipai';
import { hjLayout, hjSceneSvg } from '@/lib/forms/shanshui';
import { getTheme, proofMarkOf } from '@/lib/themes/themes';
import { noWidth } from './LineBlock';
import { numOf } from '@/lib/text/cnNum';
import FrameShell from './FrameShell';
import KaiStack from './KaiStack';
import InkSeaLayer from './InkSeaLayer';
import HuajuanPoem from './HuajuanPoem';
import GlassCard from '@/components/liquid-glass/glass-card';

export default function PoemPage({
  title, formLabel, lines, free, streaming, drafts, idx, onSelect, onStep, themeId, checkLines, cipaiId,
}: {
  title: string;
  formLabel: string;      // 唐诗 · 七绝 / 宋词 · 如梦令 / 现代诗（只用实例名）
  lines: string[];
  free: boolean;          // 现代诗：自由行，疏排
  streaming: boolean;
  drafts: { key: FormKey }[]; // 多稿翻页（键＝实例名）
  idx: number;
  onSelect: (i: number) => void;
  onStep: (di: number) => void;
  themeId: string;        // 画框素材随主题（themes.css 按 [data-theme] 长材料）
  checkLines?: CheckLine[]; // 校韵签名素材：韵脚点/出韵字（落定稿校一次，流式中不带）
  cipaiId?: string | null;  // 词牌分片素材：片界行首出隔断线/片题（17 双小节线、18 片题签）
}) {
  const n = drafts.length;
  const theme = getTheme(themeId);
  const vertical = theme.dir === 'v';          // 竖排 05/06/18
  const scroll = theme.frame === 'scroll';     // 卷轴仅 18
  const scrollRef = useRef<HTMLDivElement>(null);
  const total = lines.length + (streaming ? 1 : 0); // 序号槽宽把流式中的下一句算上

  // 词牌分片（上阕/下阕…）：与自写台共吃 segsOf；片界行首出隔断/片题（首片不标）
  const segs = segsOf(resolveCipai(cipaiId)?.variant.stanzas, lines.length);
  const segAt = new Map<number, string>();
  for (const s of segs ?? []) if (s.start > 0) segAt.set(s.start, s.label);

  // 书耳题签（06 版刻栏外小舌）：耳文＝词牌（题词牌），无牌题名兜底
  const ear = theme.frame === 'keben' ? (cipaiNameOf(cipaiId) || title || undefined) : undefined;

  // 卷轴开卷即展卷首（最右）：初始视口落卷首，进卷/换稿再拉一次
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ left: el.scrollWidth });
  }, [scroll, idx]);

  // 一行：吃 .poem-line 素材合同（逐字 span 供宫格/铅块字级素材；读页无行级交互）
  // 签名素材照 LineBlock 合同摆：出韵末字 char-bad、韵脚句尾 rhyme-dot（只显形不设交互）
  const row = (i: number, text: string) => {
    const cl = checkLines?.[i];
    const chars = [...text];
    return (
      <div className={`poem-line w-full text-left${vertical ? ' v' : ''}`} key={i}>
        <span className="line-no" style={noWidth(vertical, total, i + 1, theme.numeral)}>{numOf(theme.numeral, i + 1)}</span>
        <span className={`line-chars${free ? ' free' : ''}`}>
          {chars.map((ch, j) => (
            <span key={j} className={cl?.status === '出韵' && j === chars.length - 1 ? 'char-bad' : undefined}>{ch}</span>
          ))}
          {cl?.isRhyme && <i className="rhyme-dot" role="img" aria-label="韵脚" />}
        </span>
        {/* 校样朱笔（19 今声显形）：排印校对符号贴行句尾，随行序轮换；其余主题 CSS 隐身 */}
        <i className="proof-mark" aria-hidden="true">{proofMarkOf(i)}</i>
      </div>
    );
  };
  const caretRow = (
    <div className={`poem-line w-full text-left${vertical ? ' v' : ''}`}>
      <span className="line-no" style={noWidth(vertical, total, lines.length + 1, theme.numeral)}>{numOf(theme.numeral, lines.length + 1)}</span>
      {/* 光标套格：外层 span 进逐字素材合同（字格/铅块发格给它），内层条保自己的样式不被格子压 */}
      <span className={`line-chars${free ? ' free' : ''}`}><span><span className="caret" /></span></span>
    </div>
  );

  // 题与 meta 分件：15 题款归画（题住画心），体裁/翻页 UI 出画心落纸面（hj-meta）
  const titleEl = (
    /* 14 海报题字＝唯一题（吃主题字级）；其余主题标准题 */
    <h1 className={theme.id === '14' ? 'poem-title poster-title' : 'poem-title'}>{title || '未题'}</h1>
  );
  const metaRow = (
    <div className="meta-sub">
      <span>{formLabel}</span>
      {n > 1 && (
        <span className="pager">
          <button className="arrow" onClick={() => onStep(-1)} aria-label="上一稿">‹</button>
          <button className="arrow" onClick={() => onStep(1)} aria-label="下一稿">›</button>
          {drafts.map((d, i) => (
            <button
              key={d.key}
              className={i === idx ? 'on' : ''}
              aria-current={i === idx ? 'true' : undefined}
              onClick={() => onSelect(i)}
            >
              {d.key}
            </button>
          ))}
          <span className="pos">{idx + 1}/{n}</span>
        </span>
      )}
    </div>
  );
  const header = (
    <>
      {titleEl}
      {metaRow}
    </>
  );

  // ── 卷轴（18）：卷首题跋 → 诗列（右起）→ 卷尾落款付印；横轴滚动 ──
  if (scroll) {
    return (
      <div className="animate-poem-in poem-page">
        {header}
        <div className="scroll-wrap">
          <div className="scroll" ref={scrollRef}>
            <div className="scroll-in">
              <div className="preface"><span className="pre-title">{title || '未题'}</span><br />斟韵 · 夜录</div>
              {lines.map((l, i) => (
                <Fragment key={i}>
                  {segAt.has(i) && (
                    <div className="col-wrap ci-tag-col">
                      <span className="ci-tag-v">{segAt.get(i)}</span>
                    </div>
                  )}
                  <div className="col-wrap">
                    <div className="animate-poem-in" style={{ animationDelay: `${Math.min(i, 6) * 60}ms` }}>{row(i, l)}</div>
                  </div>
                </Fragment>
              ))}
              {streaming && <div className="col-wrap">{caretRow}</div>}
              <div className="colophon">斟韵制<b className="seal">斟韵</b></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── 竖排列（05 册页 / 06 宋椠）：writing-mode 下 flex-col 沿块轴右起；中缝/题跋/藏印走 CSS；
  //    词＝一开连续栏（片签插栏间，首片不标），05/06 同式（2026-11-17 定案，叠叶废）──
  if (vertical) {
    // 词片签/诗行/续笔各算一栏，折开与空栏交给 KaiStack（kaiPlan 一处定）
    const colNodes: ReactNode[] = [];
    // 06 卷题列（kb01 真形：题列在正文最右、字级压正文；分享 heads 同语言）；04 题入首栏同式
    if ((theme.frame === 'keben' || theme.id === '04') && title) colNodes.push(<div key="kt" className="keben-title-col">{title}</div>);
    lines.forEach((l, i) => {
      if (segAt.has(i)) colNodes.push(<span key={`t${i}`} className="ci-tag-v"><i>{segAt.get(i)}</i></span>);
      colNodes.push(
        <div key={i} className="animate-poem-in" style={{ animationDelay: `${Math.min(i, 6) * 60}ms` }}>{row(i, l)}</div>,
      );
      // 案2 竖排双谱：工尺小字双行随句列（大字曲词右、小字谱左——q09 真双谱）
      if (theme.id === '17') {
        const GC = ['合', '四', '一', '上', '尺', '工', '凡'];
        const gc = (start: number, k: number) => Array.from({ length: k }, (_, m) => GC[(start + m) % 7]).join('·');
        colNodes.push(<div key={`n1${i}`} className="yp-note">{gc(i * 3, 4)}</div>);
        colNodes.push(<div key={`n2${i}`} className="yp-note">{gc(i * 5 + 3, 3)}</div>);
      }
    });
    if (streaming) colNodes.push(<div key="caret" className="animate-poem-in">{caretRow}</div>);
    // 05 款识列（真叶文末顺排）：「后学敬观」低格小字＋名章收脚（款印成簇，分享 ceye 同语言）
    if (theme.id === '05') colNodes.push(<div key="gk" className="album-colophon"><span className="kuan-line">后学敬观</span><i className="name-seal">斟韵</i></div>);
    const cols = (
          <div className="flex flex-col gap-7 vcols album">
            {/* 诗列区：中缝褶皱随各开居中，款记不计入；词的片签插栏间（一开连续）；
                06 版心插每开半栏缝（右半叶｜版心｜左半叶），页次随开翻 */}
            <KaiStack items={colNodes} ci={!!segs} banxinLabel={theme.frame === 'keben' ? formLabel : undefined} banxinBook={theme.frame === 'keben' ? (title || undefined) : undefined} tiqian={theme.id === '05' ? (title || cipaiNameOf(cipaiId) || undefined) : undefined} fillCols={theme.id === '05' ? 10 : undefined} />
            <div className="colophon">斟韵制<b className="seal">斟韵</b></div>
          </div>
    );
    return (
      <div className="animate-poem-in poem-page">
        {header}
        {/* 06 宋椠/04 朱丝栏：竖列住版框里（版心随开走 KaiStack）；05 册页无框直排 */}
        {theme.frame ? (
          <FrameShell theme={theme} hasText={lines.some((l) => l.trim())} ear={ear}>{cols}</FrameShell>
        ) : cols}
      </div>
    );
  }

  // ── 山水画卷（15）＝云山诗画（甲 云山留白＋案A 浅雾通铺）：生成云山景满幅铺底（hjSceneSvg 一处定形，
  //    DOM innerHTML/分享嵌套同一字符串，两面同语言），题跋浮画右上空场（hjLayout 同分享：右起、一句一栏压径不折、
  //    空句占栏、带随字收），细晕托字直落景上（无纸片无带框）；款印收块尾（CSS ::after）；
  //    体裁/翻页 UI 出画落纸面（hj-meta）；题款吃全句（校韵记号按原句序） ──
  if (theme.id === '15') {
    const hj = hjLayout(title || '未题', lines, segAt);
    const colNodes: ReactNode[] = [];
    hj.cols.forEach((c, i) => {
      if (c.kind === 'seal') return; // 款印收块尾：CSS ::after（最左栏，分享同语言）
      if (c.kind === 'title') { colNodes.push(<Fragment key="title">{titleEl}</Fragment>); return; }
      if (c.kind === 'tag') { colNodes.push(<span key={`t${i}`} className="ci-tag-v">{c.text}</span>); return; }
      colNodes.push(<Fragment key={`l${i}`}>{row(c.line ?? -1, c.text)}</Fragment>);
    });
    if (streaming) colNodes.push(<Fragment key="caret">{caretRow}</Fragment>);
    return (
      <div className="animate-poem-in poem-page">
        <div className="hj-meta">{metaRow}</div>
        <div className="canvas-frame canvas-frame-15 huajuan">
          <div className="hj-window">
            <HuajuanPoem hj={hj}>{colNodes}</HuajuanPoem>
            <div className="hj-huaxin" dangerouslySetInnerHTML={{ __html: hjSceneSvg() }} />
          </div>
        </div>
      </div>
    );
  }

  // ── 横排：题在上，画框吃主题（01 闲章+落款印 / 04 朱丝栏 / 06 宋椠双鱼尾…）──
  // 20 云笺例外：Notes 真形题在纸上——header 住进白页卡（与分享面 cardBack 满幅含题同语言）
  const body = (
    <>
      {/* 14 书法字影：题首字大字影当图（形随题走，衬诗行——分享 shuBack 同语言） */}
      {theme.id === '14' && <i className="ghost-char" aria-hidden>{(title || '未题').slice(0, 1)}</i>}
      {theme.id !== '20' && header}
      <FrameShell theme={theme} hasText={lines.some((l) => l.trim())} ear={ear}>
        {theme.id === '20' && header}
        {/* 形态层（形随诗走）：08 墨海景窗笔触；06 宋椠的形＝纸性贴图表面（styles 层），
            17 曲牌＝竖排双谱（列＋小字列，PoemPage 竖排分支）；流式只看题（形不闪），落定吃全诗＋句读 */}
        {theme.form === 'ink-sea' && <InkSeaLayer seedText={`${title}|${formLabel}`} motifText={streaming ? title : `${title} ${lines.join(' ')}`} />}
        <div className="verse">
          {lines.map((l, i) => (
            <Fragment key={i}>
              {segAt.has(i) && <div className="stanza-break"><span>{segAt.get(i)}</span></div>}
              {row(i, l)}
            </Fragment>
          ))}
          {streaming && caretRow}
        </div>
      </FrameShell>
    </>
  );
  // 32 液态玻璃：题行落玻璃笺上（GlassCard 真折射引擎＝components/liquid-glass，MIT），
  // 液面流光铺底随卡弯曲（折射感真渲）；分享 glassBack 同语言不同像素
  if (theme.id === '32') {
    return (
      <div className="animate-poem-in poem-page">
        <div className="liquid-back" aria-hidden />
        <GlassCard
          className="liquid-card"
          blur={3}
          tint={0.55}
          optics={{ dispersion: 0.6, light: 0.5, cursorLight: true, bendDepth: 0.9, refraction: 1.2 }}
        >{body}</GlassCard>
      </div>
    );
  }
  return (
    <div className="animate-poem-in poem-page">
      {body}
    </div>
  );
}
