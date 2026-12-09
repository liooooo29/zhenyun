'use client';
// components/AppShell.tsx
// 入口 v4：说想 → 设置（AI 先手）→ 落笔（流程条过场）→ 干净诗页。
// 铁律：台上是诗，手艺收在后台——读诗页只放读的东西；机器后台只有一个入口〔详情〕（直呼其名）；
//       修改只有一个门〔再作〕→ 设置 →〔重新生成〕；每稿落定即入近作，不覆盖。
import { useEffect, useState } from 'react';
import FlowStrip from './editor/FlowStrip';
import ThemeMenu from './editor/ThemeMenu';
import Sidebar, { type WorkItem } from './editor/Sidebar';
import SayScreen from './editor/SayScreen';
import SettingsPanel from './editor/SettingsPanel';
import PoemPage from './editor/PoemPage';
import ActsBar from './editor/ActsBar';
import ManualWorkbench from './editor/ManualWorkbench';
import { useSession } from '@/lib/hooks/useSession';
import { usePoemState } from '@/lib/hooks/usePoemState';
import { checkRhyme, useEngineStatus, type CheckLine } from '@/lib/hooks/useEngine';
import { poemStateOfWork } from '@/lib/flow/manual';
import { blockedReason } from '@/lib/engine/selfcheck';
import SelfCheckGuide from './engine/SelfCheckGuide';
import { DEFAULT_THEME, getTheme } from '@/lib/themes/themes';
import { shareSvg } from '@/lib/share/shareImage';
import { downloadPng } from '@/lib/share/png';
import { cipaiNameOf, formLabel } from '@/lib/flow/settings';
import { resolveCipai, segsOf, visibleInscribe } from '@/lib/cipai';

export default function AppShell() {
  const {
    phase, settings, reco, drafts, idx, kept, current,
    say, editSubject, toggleForm, pickStyle, pickRef, setModel,
    startGen, again, keep, select, step, retry, loadWork, newWork, openManual, flowInput,
  } = useSession();
  const manual = usePoemState(); // 自写台状态机：写下的句子自动收进近作（不借 AI）
  const { status, refresh } = useEngineStatus();

  const [sayText, setSayText] = useState(''); // 说想那句话（进设置后由 settings.subject 接管）
  const [toast, setToast] = useState<string | null>(null);
  const [themeId, setThemeId] = useState<string>(() =>
    typeof document !== 'undefined' ? document.documentElement.dataset.theme ?? DEFAULT_THEME : DEFAULT_THEME,
  );

  // 读页校韵签名素材（韵脚点/出韵字）：key 防串稿——换稿先作废旧标记再校新的
  const [check, setCheck] = useState<{ k: string; lines: CheckLine[] } | null>(null);

  // AI 补字＝环境偏好（跟主题同级）：全局记住开关，localStorage 持久化（SSR 守卫读）
  const [aiOn, setAiOn] = useState<boolean>(() =>
    typeof localStorage !== 'undefined' ? localStorage.getItem('zhenyun:ai-suggest') === '1' : false,
  );
  const toggleAi = (on: boolean) => {
    setAiOn(on);
    try { localStorage.setItem('zhenyun:ai-suggest', on ? '1' : '0'); } catch { /* 隐私模式等存不下就只记本次 */ }
  };

  // 主题挂载：读设置并应用（持久化后即换肤）
  useEffect(() => {
    fetch('/api/settings')
      .then((r) => r.json())
      .then((d: { theme?: string }) => { if (d.theme) applyTheme(d.theme); })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function applyTheme(id: string) {
    document.documentElement.dataset.theme = id;
    setThemeId(id);
    fetch('/api/settings', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ theme: id }),
    }).catch(() => {});
  }
  const engineState = { claude: status.claude, codex: status.codex };
  const genBlocked = blockedReason(engineState); // 未就绪 → 生成禁用解释文案；就绪 → null

  function showToast(m: string) {
    setToast(m);
    setTimeout(() => setToast(null), 2500);
  }

  function handleCopy() {
    if (!current || !current.lines.some((l) => l.trim())) return;
    const txt = `《${current.title}》\n${current.lines.join('\n')}`;
    if (!navigator.clipboard) {
      showToast('复制不可用 · 请手动选择文本');
      return;
    }
    navigator.clipboard.writeText(txt)
      .then(() => showToast('已复制全文'))
      .catch(() => showToast('复制失败 · 请手动选择文本'));
  }

  // 〔分享〕：出一张随当前主题的分享图（换主题换效果：色/排向/画框都跟主题走）
  function handleShare() {
    if (!current || !hasText) return;
    // 可见句＋片签重排（与 15 竖排题款同吃：滤空句后句位不塌、片签跟句不随滤空错位）
    const { lines, segAt } = visibleInscribe(
      current.lines,
      segsOf(resolveCipai(current.cipaiId)?.variant.stanzas, current.lines.length),
    );
    const img = shareSvg(
      {
        title: current.title,
        formLabel: formLabel(current.key, cipaiNameOf(current.cipaiId), current.variant ?? null),
        lines,
        segs: segAt,
      },
      getTheme(themeId),
    );
    downloadPng(img, current.title || '未题')
      .then(() => showToast('已存分享图 · 随当前主题'))
      .catch(() => showToast('存图失败 · 请再试一次'));
  }

  // 〔用这稿〕：留下 + 报一声去处（其余各稿落定时已各自入近作）
  function handleKeep() {
    if (!current) return;
    keep();
    showToast(
      drafts.length > 1
        ? `已留下「${current.key}」· 其余 ${drafts.length - 1} 首也在近作`
        : '已留下 · 近作里找得到',
    );
  }

  const currentStreaming = current && (current.status === 'writing' || current.status === 'queued');
  const hasText = !!current && current.lines.some((l) => l.trim().length > 0);
  // 复制/分享的现身条件＝落成且有正文（新作、拟题、落笔中都不该看到这排动作）
  const showActions = current?.status === 'done' && hasText;

  // 落定稿本地校韵一次（书目走服务端默认）：流式中不打点防跳字；校不上就素面读诗（签名素材不挡读诗）
  const ckKey = current && !currentStreaming && hasText
    ? `${current.key}|${current.form}|${current.cipaiId ?? ''}|${current.lines.join('\n')}`
    : null;
  const checkLines = check && ckKey && check.k === ckKey ? check.lines : undefined;
  useEffect(() => {
    if (!ckKey || !current) { setCheck((c) => (c ? null : c)); return; }
    setCheck((c) => (c && c.k === ckKey ? c : null)); // 同 key 重跑不闪（内容没变就先留着旧标记）
    let alive = true;
    checkRhyme({ lines: current.lines, form: current.form, cipaiId: current.cipaiId ?? null })
      .then((r) => { if (alive) setCheck({ k: ckKey, lines: r.lines }); })
      .catch(() => { /* 签名素材而已 */ });
    return () => { alive = false; };
    // ckKey 含正文/形式/词牌：同一稿内容不变就不重校；deps 只认它（current 是它成键时的同一稿）
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ckKey]);

  return (
    <div className="paper-grain app-shell min-h-dvh bg-[var(--paper)] text-[var(--ink)] transition-colors">
      <h1 className="sr-only">斟韵 · 诗意创作台</h1>

      {/* 侧栏即集子：常驻，不计入落笔前决定数；自写台里点近作＝载回来接着写 */}
      <Sidebar
        currentId={phase === 'write' ? manual.workId : current?.workId ?? null}
        onLoad={(w: WorkItem) => {
          if (phase === 'write') manual.loadPoem(w.id, poemStateOfWork(w));
          else loadWork(w);
        }}
        onNew={() => { newWork(); manual.reset(); setSayText(''); }}
      />

      <div className="main-col">
        {genBlocked !== null && <SelfCheckGuide state={engineState} onRefresh={() => refresh(true)} />}

        {/* 工具行：复制 / 分享 / 环境簇（AI 补字＋主题）——复制分享只对落成的稿现身，环境偏好全局常驻 */}
        <div className="topbar">
          {showActions && (
            <>
              <button onClick={handleCopy} className="mode-link" title="复制全文到剪贴板">
                复制
              </button>
              <button onClick={handleShare} className="mode-link" title="存一张随当前主题的分享图">
                分享
              </button>
            </>
          )}
          <label
            className="manual-ai"
            title="开了才调你本机的 AI：停手 0.6 秒浮灰字（空行整句 / 打一半续尾），Tab 采纳 · Esc 清除。一次建议＝一次本机调用"
          >
            <input
              type="checkbox"
              checked={aiOn}
              onChange={(e) => toggleAi(e.target.checked)}
            />
            AI 补字
          </label>
          <ThemeMenu current={themeId} onSelect={applyTheme} />
        </div>

        {/* 渐进模糊檐口（progressive blur）：仅主题 21 起效，其余主题为零尺寸空壳 */}
        <div className="progressive-veil" aria-hidden>
          <i /><i /><i /><i /><i /><i />
        </div>

        {phase === 'say' && (
          <SayScreen value={sayText} onChange={setSayText} onGo={(s) => { setSayText(s); say(s); }} onManual={openManual} />
        )}

        {/* 自写台：不借 AI，选诗体逐句动笔，韵脚跟着走（写完自动收进近作） */}
        {phase === 'write' && (
          <main className="doc">
            <ManualWorkbench
              state={manual.state}
              onPatch={manual.setState}
              onReplace={manual.replaceLine}
              onAddLine={manual.addLine}
              aiOn={aiOn}
              theme={getTheme(themeId)}
            />
          </main>
        )}

        {phase === 'settings' && (
          <SettingsPanel
            settings={settings}
            pairs={reco.pairs}
            everGen={drafts.length > 0}
            genBlocked={genBlocked}
            onEditSubject={editSubject}
            onToggleForm={toggleForm}
            onPickStyle={pickStyle}
            onPickRef={pickRef}
            onSetModel={setModel}
            onGen={startGen}
            onToast={showToast}
          />
        )}

        {(phase === 'writing' || phase === 'done') && current && (
          <main className="doc">
            <PoemPage
              title={current.title}
              formLabel={formLabel(current.key, cipaiNameOf(current.cipaiId), current.variant ?? null)}
              lines={current.lines}
              free={current.form === 'modern'}
              streaming={!!currentStreaming}
              drafts={drafts}
              idx={idx}
              onSelect={select}
              onStep={step}
              themeId={themeId}
              checkLines={checkLines}
              cipaiId={current.cipaiId}
            />
            {/* 落笔中＝流程条过场（只演不问）；落成后收进〔详情〕，诗页不留 */}
            {currentStreaming && <FlowStrip makeInput={flowInput} />}
            {!currentStreaming && (
              <ActsBar
                draft={current}
                kept={kept}
                onKeep={handleKeep}
                onAgain={again}
                onRetry={() => retry(idx)}
              />
            )}
          </main>
        )}
      </div>

      {toast && (
        <div role="status" className="toast">
          {toast}
        </div>
      )}
    </div>
  );
}
