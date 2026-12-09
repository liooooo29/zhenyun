'use client';
// components/editor/ManualWorkbench.tsx
// 自写台：不借 AI，一笔一笔自己写——选诗体出句数骨架与韵位，逐句动笔，
// 行尾韵印 + 韵印浮层共吃一份校验（本地规则即时，不经 AI）；现代诗免韵。
// 「AI 补字」是环境偏好（右上全局簇开关、localStorage 记住，默认关＝进门纯手写）：
// 开了才调本机 CLI：停手 0.6s 浮灰字（空行整句/半句续尾），Tab 采纳。
// 稿与存档归 usePoemState（AppShell 持有，侧栏点击可载回来接着写）。
// 画框素材随主题（合同同读页）：横排吃 FrameShell / 05 竖排折叶 / 18 卷轴横展 / 15 山水画卷；
// 词牌分片：长调（≥14 句）双栏 ci-duo，余者分片显示同读页——横排/画卷隔断线（17 双小节线随主题 CSS）、
// 卷轴 ci-tag-col 片签、05/06 竖排片签插栏（一开连续，首片不标）。
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import type { PoemState } from '@/lib/hooks/usePoemState';
import { checkRhyme, type CheckLine, type RhymeResult } from '@/lib/hooks/useEngine';
import { useGhostSuggest } from '@/lib/hooks/useGhostSuggest';
import type { GhostTyping } from '@/lib/engine/suggest';
import {
  MANUAL_TYPES, formOfManual, manualTypeOf, resizeLines, scaffoldOf, variantOfManual,
  type ManualType,
} from '@/lib/flow/manual';
import { cipaiNameOf, cipaiOptions, defaultCipaiId, formLabel } from '@/lib/flow/settings';
import { canonicalVariantId, resolveCipai, segsOf } from '@/lib/cipai/index.ts';
import { hjLayout, hjSceneSvg } from '@/lib/forms/shanshui';
import type { ThemeDef } from '@/lib/themes/themes';
import { defaultBookFor } from '@/lib/rhyme/engine';
import LineBlock from './LineBlock';
import KaiStack from './KaiStack';
import CheckPanel from './CheckPanel';
import FrameShell from './FrameShell';
import InkSeaLayer from './InkSeaLayer';
import HuajuanPoem from './HuajuanPoem';
import SelectInk from './SelectInk';

export default function ManualWorkbench({
  state, onPatch, onReplace, onAddLine, aiOn, theme,
}: {
  state: PoemState;
  onPatch: (p: Partial<PoemState>) => void;
  onReplace: (index: number, text: string) => void;
  onAddLine: () => void;
  aiOn: boolean; // 环境偏好（AppShell 托管、localStorage 记住）：开了才调本机 AI 浮灰字
  theme: ThemeDef; // 画框素材随主题（AppShell 递 getTheme(themeId)）
}) {
  // 校验一处跑（防抖 400ms，跟随行编辑即时重算）：行尾韵印与校验带共吃这份结果
  const [result, setResult] = useState<RhymeResult | null>(null);
  const [checkErr, setCheckErr] = useState('');
  useEffect(() => {
    if (state.form === 'modern') { setResult(null); setCheckErr(''); return; }
    let alive = true;
    const t = setTimeout(() => {
      checkRhyme({
        lines: state.lines,
        form: state.form,
        cipaiId: state.cipaiId,
        book: state.book,
        loneGoose: state.loneGoose === 'off' ? undefined : state.loneGoose,
      })
        .then((r) => { if (alive) { setResult(r); setCheckErr(''); } })
        .catch((e) => { if (alive) setCheckErr(e instanceof Error ? e.message : '校验失败'); });
    }, 400);
    return () => { alive = false; clearTimeout(t); };
  }, [state.lines, state.form, state.cipaiId, state.book, state.loneGoose]);

  // 换诗体/词牌：出对应句数骨架（留字不丢）+ 韵书跟形态走（词→词林、其余→平水，可再手换）
  const applyType = (t: ManualType, cipaiId: string | null) => {
    const form = formOfManual(t);
    const cid = form === 'ci' ? cipaiId ?? state.cipaiId ?? defaultCipaiId : state.cipaiId;
    onPatch({
      form,
      variant: variantOfManual(t),
      cipaiId: cid,
      lines: resizeLines(state.lines, scaffoldOf(t, cid).length),
      book: defaultBookFor(form) ?? state.book,
    });
  };

  // 点「词」还没选过词牌：直接弹词牌下拉（选过则就地换体，不打扰）
  const [cipaiOpen, setCipaiOpen] = useState(0);
  const pickType = (t: ManualType) => {
    if (t === '词' && state.cipaiId == null) setCipaiOpen((n) => n + 1);
    applyType(t, state.cipaiId);
  };

  // AI 补字：开了停手 0.6s 浮灰字——空行整句、打一半续尾；Tab 采纳即落盘（可还原）
  const [typing, setTyping] = useState<GhostTyping | null>(null);
  const { ghost, dismiss } = useGhostSuggest(
    {
      lines: state.lines, form: state.form, cipaiId: state.cipaiId, book: state.book,
      styleIds: state.styleIds, refIds: state.refIds, variant: state.variant, typing,
    },
    (i, t) => { setTyping(null); onReplace(i, t); },
    aiOn,
  );

  const cur = manualTypeOf(state.form, state.variant);
  const checkLines: CheckLine[] | undefined = result?.lines;

  // 布局随主题（合同同读页）：卷轴先判（18 也是竖排字），余下 05 折叶 / 15 画卷 / 横排画框
  const vertical = theme.dir === 'v';
  const scroll = theme.frame === 'scroll';
  const scrollRef = useRef<HTMLDivElement>(null);
  // 卷轴开卷即展卷首（最右）：初始视口落卷首，换体裁句数变再拉一次
  useEffect(() => {
    const el = scrollRef.current;
    if (scroll && el) el.scrollTo({ left: el.scrollWidth });
  }, [scroll, state.lines.length]);

  // 词牌分片（与读页共吃 segsOf）：每片 [start,end)+片题；长调（≥14 句）双栏陈列；
  // 片界行查表 segAt 供隔断线/卷轴片签就位（首片不标）
  const segs = segsOf(resolveCipai(state.cipaiId)?.variant.stanzas, state.lines.length);
  const segAt = new Map<number, string>();
  for (const s of segs ?? []) if (s.start > 0) segAt.set(s.start, s.label);
  const longCi = !!segs && state.lines.length >= 14;

  // 行块（自写台动作集）：竖排主题给 v 形（折叶列/卷轴列都吃竖排行合同，同读页）；
  // band＝15 诗塘带进带就写（字距 0 一栏一格，编辑件 em 律收窄）
  const lineEl = (i: number, band?: boolean) => (
    <LineBlock
      key={i}
      index={i}
      lines={state.lines}
      checkLines={checkLines}
      vertical={band || vertical}
      band={band}
      numeral={theme.numeral}
      ghostText={ghost && ghost.index === i ? ghost.text : undefined}
      onGhostDismiss={dismiss}
      onDraftChange={(idx, txt) => setTyping(txt ? { index: idx, text: txt } : null)}
      onAction={(a) => {
        setTyping(null);
        onReplace(a.index, a.text);
      }}
    />
  );
  const addBtn = state.form === 'modern' && (
    <button type="button" className="manual-addline" onClick={onAddLine} title="现代诗想写几行写几行">
      ＋ 加一行
    </button>
  );

  // 行区：长调双栏（上阕 | 下阕）/ 逐行堆叠；「＋加一行」只随现代诗（无分片）
  const rowsArea = longCi && segs ? (
    <div className="ci-duo">
      {segs.map((seg) => (
        <section key={seg.start} className="ci-duo-col">
          <div className="ci-col-tag">{seg.label}</div>
          {state.lines.slice(seg.start, seg.end).map((_, k) => lineEl(seg.start + k))}
        </section>
      ))}
    </div>
  ) : (
    <div className="manual-lines">
      {/* 分片隔断线同读页（17 双小节线随主题 CSS）：片界行前插一条，首片不标 */}
      {state.lines.map((_, i) => (
        <Fragment key={i}>
          {segAt.has(i) && <div className="stanza-break"><span>{segAt.get(i)}</span></div>}
          {lineEl(i)}
        </Fragment>
      ))}
      {addBtn}
    </div>
  );

  // 题 + 诗体 + 词牌：定了体就出骨架与韵位（各布局共用）
  const head = (
    <div className="manual-head">
      <input
        className="input-ink manual-title"
        value={state.title}
        onChange={(e) => onPatch({ title: e.target.value })}
        placeholder="诗题（可不写）"
        aria-label="诗题"
      />
      <div className="set-chips" role="group" aria-label="诗体">
        {MANUAL_TYPES.map((t) => (
          <button
            key={t}
            className={`chip-paper${cur === t ? ' on' : ''}`}
            aria-pressed={cur === t}
            onClick={() => pickType(t)}
          >
            {t}
          </button>
        ))}
      </div>
      {state.form === 'ci' && (
        <SelectInk
          value={canonicalVariantId(state.cipaiId ?? defaultCipaiId ?? '')}
          options={cipaiOptions()}
          onChange={(id) => applyType('词', id)}
          ariaLabel="词牌"
          title="换词牌换句数骨架（一牌多体，可搜牌名/拼音）"
          searchable
          width={320}
          openSignal={cipaiOpen}
        />
      )}
    </div>
  );
  // 韵印浮标＋浮层：右下常驻「韵」印（出韵红点计数），点开出色带换字与韵书/孤雁（现代诗整套不显）
  const checkPanel = (
    <CheckPanel state={state} result={result} err={checkErr} onPatch={onPatch} />
  );

  // ── 卷轴（18）：卷首题跋 → 诗列（右起）→ 卷尾落款；横轴滚动 ──
  // 韵印浮标/浮层是 fixed 界面件：必须放 animate-poem-in 容器外——入场动画持着恒等 transform
  // 会给子孙建 containing block，fixed 会被钉进文档流（2026-11-12 实证）
  if (scroll) {
    return (
      <>
        <div className="manual-doc animate-poem-in">
          {head}
          <div className="scroll-wrap">
            <div className="scroll" ref={scrollRef}>
              <div className="scroll-in">
                <div className="preface">{state.title ? `${state.title}一首` : '未题'}<br />斟韵 · 夜录</div>
                {state.lines.map((_, i) => (
                  <Fragment key={i}>
                    {/* 片签同读页卷轴（ci-tag-col）：片界列前插竖签，首片不标 */}
                    {segAt.has(i) && (
                      <div className="col-wrap ci-tag-col"><span className="ci-tag-v">{segAt.get(i)}</span></div>
                    )}
                    <div className="col-wrap">{lineEl(i)}</div>
                  </Fragment>
                ))}
                <div className="colophon">斟韵制<b className="seal">斟韵</b></div>
              </div>
            </div>
          </div>
          {addBtn}
        </div>
        {checkPanel}
      </>
    );
  }

  // 形态层种子＝题名|体裁（与读页同种子——同诗两面形一致，一处决定）；06 版心小字也吃它
  const label = formLabel(state.form === 'ci' ? '词' : state.form === 'modern' ? '现代诗' : '七绝', cipaiNameOf(state.cipaiId), state.variant ?? null);
  // 书耳题签（06 版刻栏外小舌）：耳文＝词牌（题词牌），无牌题名兜底
  const ear = theme.frame === 'keben' ? (cipaiNameOf(state.cipaiId) || state.title || undefined) : undefined;

  // ── 竖排列（05 册页 / 06 宋椠）：折叶合同（globals .vcols）——列右起、满开下折；中缝/题跋/藏印走 CSS；
  //    词＝一开连续栏（片签插栏间，首片不标），05/06 同式（2026-11-17 定案，叠叶废）──
  if (vertical) {
    const segTagAt = new Map<number, string>();
    for (const s of segs ?? []) if (s.start > 0) segTagAt.set(s.start, s.label);
    // 词片签/行块各算一栏，折开与空栏交给 KaiStack（kaiPlan 一处定）
    const colNodes: ReactNode[] = [];
    state.lines.forEach((_, i) => {
      if (segTagAt.has(i)) colNodes.push(<span key={`t${i}`} className="ci-tag-v"><i>{segTagAt.get(i)}</i></span>);
      colNodes.push(<Fragment key={i}>{lineEl(i)}</Fragment>);
      // 17 竖排双谱：工尺小字双行随句列（读页同式）
      if (theme.id === '17') {
        const GC = ['合', '四', '一', '上', '尺', '工', '凡'];
        const gc = (start: number, k: number) => Array.from({ length: k }, (_, m) => GC[(start + m) % 7]).join('·');
        colNodes.push(<div key={`n1${i}`} className="yp-note">{gc(i * 3, 4)}</div>);
        colNodes.push(<div key={`n2${i}`} className="yp-note">{gc(i * 5 + 3, 3)}</div>);
      }
    });
    const cols = (
          <div className="flex flex-col gap-7 vcols album">
            {/* 诗列区：中缝褶皱随各开居中，款记不计入；词的片签插栏间（一开连续）；
                06 版心插每开半栏缝（右半叶｜版心｜左半叶），页次随开翻 */}
            <KaiStack items={colNodes} ci={!!segs} banxinLabel={theme.frame === 'keben' ? label : undefined} tiqian={theme.id === '05' ? (state.title || cipaiNameOf(state.cipaiId) || undefined) : undefined} />
            <div className="colophon">斟韵制<b className="seal">斟韵</b></div>
          </div>
    );
    return (
      <>
        <div className="manual-doc animate-poem-in">
          {head}
          {/* 06 宋椠：竖列住版框里（版心随开走 KaiStack）；05 册页无框直排 */}
          {theme.frame === 'keben' ? (
            <FrameShell theme={theme} hasText={state.lines.some((l) => l.trim())} ear={ear}>{cols}</FrameShell>
          ) : cols}
          {addBtn}
        </div>
        {checkPanel}
      </>
    );
  }

  // ── 山水画卷（15）＝云山诗画（生成景＋诗入留白，huajuan 合同同读页，shanshui 一处定形）——
  //    就带就写：行块竖排进题跋块（LineBlock 点行就地改字，05/06 就栏编辑同法），行块删（v6 纸面行块＝重复展示死）；
  //    块随字收（hug 块宽贴右，浮画右上空场，细晕托字无纸片）；题吃 head 输入框（20 云笺镜工作台同法，景上题是显示件）；
  //    一句一栏不折 ──
  if (theme.id === '15') {
    const hj = hjLayout(state.title || '未题', state.lines, segAt);
    const colNodes: ReactNode[] = [];
    hj.cols.forEach((c, i) => {
      if (c.kind === 'seal') return; // 款印收块尾：CSS ::after（最左栏，分享同语言）
      if (c.kind === 'title') { colNodes.push(<h1 key="title" className="poem-title">{c.text}</h1>); return; }
      if (c.kind === 'tag') { colNodes.push(<span key={`t${i}`} className="ci-tag-v">{c.text}</span>); return; }
      colNodes.push(<Fragment key={`l${i}`}>{lineEl(c.line ?? -1, true)}</Fragment>);
    });
    return (
      <>
        <div className="manual-doc animate-poem-in">
          {head}
          <div className="canvas-frame canvas-frame-15 huajuan">
            <div className="hj-window">
              <HuajuanPoem hj={hj}>{colNodes}</HuajuanPoem>
              <div className="hj-huaxin" dangerouslySetInnerHTML={{ __html: hjSceneSvg() }} />
            </div>
          </div>
          {addBtn}
        </div>
        {checkPanel}
      </>
    );
  }

  // ── 横排：画框吃主题（01 闲章落款印 / 04 朱丝栏 / 06 宋椠版心栏…）；14 海报题入框 ──
  const formSeed = `${state.title}|${label}`;
  return (
    <>
      <div className="manual-doc animate-poem-in">
        {head}
        <FrameShell theme={theme} hasText={state.lines.some((l) => l.trim())} ear={ear}>
          {/* 形态层（形随诗走）：08 墨海景窗笔触 / 17 曲牌谱面；06 宋椠＝纸性贴图表面；题＋行随落盘跟画 */}
          {theme.form === 'ink-sea' && <InkSeaLayer seedText={formSeed} motifText={`${state.title} ${state.lines.join(' ')}`} />}
          {/* 14 海报题字入框（镜工作台）：题面大字在框内，head 输入框留给落笔改题 */}
          {theme.id === '14' && state.title && <div className="poster-title">{state.title}</div>}
          {/* 20 云笺 Notes 真形题上纸（镜工作台）：题＋体裁小字住进白页卡（同读页/分享面 cardBack 同语言） */}
          {theme.id === '20' && (
            <>
              <div className="poem-title">{state.title || '未题'}</div>
              <div className="meta-sub"><span>{label}</span></div>
            </>
          )}
          {rowsArea}
        </FrameShell>
      </div>
      {checkPanel}
    </>
  );
}
