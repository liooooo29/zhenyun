'use client';
// lib/hooks/usePoemState.ts
// 诗稿状态机：行数组 + 操作（替换/补全/插入）+ 改笔史 + 自动保存（防抖 1.5s）
// state 与 versions 合并为单快照：改笔记账在纯 updater 里一次完成（React StrictMode 双调不双记）
import { useCallback, useEffect, useRef, useState } from 'react';
import { recordOp, revertOp, type VersionOp } from '../poem/versions.ts';
import type { Variant } from '../flow/manual.ts';

export type Form = 'jueju' | 'lvshi' | 'ci' | 'modern';

export interface PoemState {
  title: string;
  intent: string; // 心有所想原文（生成后 title 会被引擎题名覆盖，重生成/换体裁以 intent 为准）
  form: Form;
  variant: Variant | null; // 绝/律的五七变体（自写台选诗体留下；AI 稿没有）
  cipaiId: string | null;
  lines: string[];
  styleIds: string[];
  refIds: string[];
  extra: string;
  book: 'pingshui' | 'cilin' | 'xinyun';
  loneGoose: 'off' | 'out' | 'in';
}

export interface PoemActions {
  setState: (patch: Partial<PoemState>) => void;
  setLine: (index: number, text: string) => void;
  addLine: () => void;                                // ＋加一行（现代诗自由句数）
  replaceLine: (index: number, text: string) => void; // 入改笔史（重写/补全采纳）
  revertAt: (at: number) => void;                     // 回此笔：行复原 + 裁剪改笔史
  clearVersions: () => void;                          // 整稿重生成/载入前清改笔史
  reset: () => void;                                  // ＋新作：清稿并换新存档 id
  loadPoem: (id: string, s: PoemState) => void;       // 侧栏近作点击载入
}

const EMPTY: PoemState = {
  title: '',
  intent: '',
  lines: ['', '', '', ''],
  form: 'jueju',
  variant: null,
  cipaiId: null,
  styleIds: [],
  refIds: [],
  extra: '',
  book: 'pingshui',
  loneGoose: 'off',
};

interface Snapshot { state: PoemState; versions: VersionOp[] }

export function usePoemState() {
  const [snap, setSnap] = useState<Snapshot>({ state: EMPTY, versions: [] });
  const [workId, setWorkId] = useState<string | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { state, versions } = snap;

  // 自动保存（防抖 1.5s）→ /api/save；空稿不存；收好后广播刷新侧栏近作
  useEffect(() => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      if (!state.title && state.lines.every((l) => !l.trim())) return;
      fetch('/api/save', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...state, id: workId ?? undefined }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { id?: string } | null) => {
          if (d?.id && d.id !== workId) setWorkId(d.id);
          if (typeof window !== 'undefined') window.dispatchEvent(new Event('works:changed'));
        })
        .catch(() => { /* 静默：下次变更再试 */ });
    }, 1500);
    return () => { if (saveTimer.current) clearTimeout(saveTimer.current); };
  }, [state, workId]);

  const setState = useCallback((patch: Partial<PoemState>) => {
    setSnap((c) => ({ ...c, state: { ...c.state, ...patch } }));
  }, []);

  const setLine = useCallback((index: number, text: string) => {
    setSnap((c) => {
      const lines = [...c.state.lines];
      lines[index] = text;
      return { ...c, state: { ...c.state, lines } };
    });
  }, []);

  // ＋加一行（现代诗自由句数）
  const addLine = useCallback(() => {
    setSnap((c) => ({ ...c, state: { ...c.state, lines: [...c.state.lines, ''] } }));
  }, []);

  // 行级落笔：唯一记账口（重写/补全采纳）
  const replaceLine = useCallback((index: number, text: string) => {
    setSnap((c) => {
      const before = c.state.lines[index] ?? '';
      if (before === text) return c;
      const lines = [...c.state.lines];
      lines[index] = text;
      return {
        state: { ...c.state, lines },
        versions: recordOp(c.versions, { index, before, after: text, at: Date.now() }),
      };
    });
  }, []);

  // 回此笔：行复原到 before，改笔史裁掉本笔 + 同行更晚的笔（不再记账）
  const revertAt = useCallback((at: number) => {
    setSnap((c) => {
      const r = revertOp(c.versions, at);
      if (!r) return c;
      const lines = [...c.state.lines];
      lines[r.index] = r.before;
      return { state: { ...c.state, lines }, versions: r.versions };
    });
  }, []);

  const clearVersions = useCallback(() => setSnap((c) => ({ ...c, versions: [] })), []);

  // ＋新作：清稿并换新存档 id（旧稿已在侧栏近作）
  const reset = useCallback(() => {
    setWorkId(null);
    setSnap({ state: { ...EMPTY, lines: [...EMPTY.lines], styleIds: [], refIds: [] }, versions: [] });
  }, []);

  // 侧栏近作载入：整稿替换 + 沿用其存档 id
  const loadPoem = useCallback((id: string, s: PoemState) => {
    setWorkId(id);
    setSnap({
      state: { ...EMPTY, ...s, lines: [...s.lines], styleIds: [...s.styleIds], refIds: [...s.refIds] },
      versions: [],
    });
  }, []);

  return { state, versions, workId, setState, setLine, addLine, replaceLine, revertAt, clearVersions, reset, loadPoem };
}
