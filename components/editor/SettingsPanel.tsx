'use client';
// components/editor/SettingsPanel.tsx
// 设置面板：AI 先手（拟题荐法），逐项可改；一项一行 · 一项一个改法 · 一维一件。
// 「荐」角标＝AI 的默认还没动过，动过即摘；诗风与参考成对，动一个另一个跟着重荐（波及明说）。
import { useState } from 'react';
import { FORM_KEYS, type FormKey, type Settings } from '@/lib/flow/settings';
import type { RecoPair } from '@/lib/styles/recommend';
import { getRef } from '@/lib/styles/recommend';
import { getShifeng } from '@/lib/styles/shifeng';

const STYLE_OFF = '直抒胸臆（不注入）';
const REF_OFF = '不师法';

function refName(id: string): string {
  const r = getRef(id);
  if (!r) return id;
  return r.author ? `${r.author}《${r.title}》` : `《${r.title}》`;
}

export default function SettingsPanel({
  settings, pairs, everGen, genBlocked,
  onEditSubject, onToggleForm, onPickStyle, onPickRef, onSetModel, onGen, onToast,
}: {
  settings: Settings;
  pairs: RecoPair[];
  everGen: boolean;               // 已生成过 ⇒ 按钮「重新生成」
  genBlocked: string | null;      // 非空＝生成被禁用的解释
  onEditSubject: (subject: string) => void;
  onToggleForm: (key: FormKey) => void;
  onPickStyle: (styleId: string | null) => void;
  onPickRef: (refId: string | null) => void;
  onSetModel: (model: string) => void;
  onGen: () => void;
  onToast: (msg: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [openChips, setOpenChips] = useState<'style' | 'ref' | null>(null);

  // 换▾ 候选：荐法对里的去重名单；「直抒胸臆/不师法」永远可选（不注入的出口）
  const styleOpts: (string | null)[] = [null, ...Array.from(new Set(pairs.map((p) => p.style.id)))];
  const refOpts: (string | null)[] = [null, ...Array.from(new Set(pairs.map((p) => p.ref.id)))];

  const recTag = (on: boolean) => (on ? null : <span className="rec-tag">荐</span>);

  function commitSubject() {
    const v = draft.trim();
    setEditing(false);
    if (!v || v === settings.subject) return;
    onEditSubject(v);
    onToast('题改了 · 写法重新荐过');
  }

  return (
    <div className="set-wrap animate-poem-in">
      <div className="set-hint">
        AI 拟好了题与写法 · 逐项可改 · 「荐」＝AI 的默认，动过就摘 · 按「{everGen ? '重新生成' : '作诗'}」定格
      </div>

      {/* 题：全文一行（用户那句话就是题），[改/定] 一个改法 */}
      <div className="set-row">
        <span className="lb">题</span>
        {editing ? (
          <input
            className="val-edit"
            value={draft}
            autoFocus
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') { e.preventDefault(); commitSubject(); }
              if (e.key === 'Escape') setEditing(false);
            }}
          />
        ) : (
          <span className="val">{settings.subject}</span>
        )}
        <span className="act">
          <button
            className="mode-link"
            onClick={() => {
              if (editing) commitSubject();
              else { setDraft(settings.subject); setEditing(true); setOpenChips(null); }
            }}
          >
            {editing ? '定' : '改'}
          </button>
        </span>
      </div>

      {/* 写哪种：多选管形式，选几样出几首（至少留一样）；没有「一首/三首」量词 */}
      <div className="set-row">
        <span className="lb">写哪种</span>
        <span className="val set-multi">
          {FORM_KEYS.map((k) => (
            <button
              key={k}
              className={`chip-paper${settings.forms.includes(k) ? ' on' : ''}`}
              aria-pressed={settings.forms.includes(k)}
              onClick={() => onToggleForm(k)}
            >
              {k}
            </button>
          ))}
        </span>
      </div>

      {/* 诗风：换▾ 点选；动它 ⇒ 参考跟着重荐 */}
      <div className="set-row">
        <span className="lb">诗风</span>
        <span className="val">
          {settings.styleId ? getShifeng(settings.styleId)?.name ?? settings.styleId : STYLE_OFF}
          {recTag(settings.touched.style)}
        </span>
        <span className="act">
          <button className="mode-link" onClick={() => setOpenChips(openChips === 'style' ? null : 'style')} aria-expanded={openChips === 'style'}>
            换▾
          </button>
        </span>
      </div>
      {openChips === 'style' && (
        <div className="set-chips" role="group" aria-label="诗风">
          {styleOpts.map((id) => (
            <button
              key={id ?? 'off'}
              className={`chip-paper${settings.styleId === id ? ' on' : ''}`}
              onClick={() => { onPickStyle(id); setOpenChips(null); }}
            >
              {id ? getShifeng(id)?.name ?? id : STYLE_OFF}
            </button>
          ))}
        </div>
      )}

      {/* 参考：换▾ 点选；动它 ⇒ 诗风跟着重荐 */}
      <div className="set-row">
        <span className="lb">参考</span>
        <span className="val">
          {settings.refId ? refName(settings.refId) : '（不注入）'}
          {recTag(settings.touched.ref)}
        </span>
        <span className="act">
          <button className="mode-link" onClick={() => setOpenChips(openChips === 'ref' ? null : 'ref')} aria-expanded={openChips === 'ref'}>
            换▾
          </button>
        </span>
      </div>
      {openChips === 'ref' && (
        <div className="set-chips" role="group" aria-label="参考">
          {refOpts.map((id) => (
            <button
              key={id ?? 'off'}
              className={`chip-paper${settings.refId === id ? ' on' : ''}`}
              onClick={() => { onPickRef(id); setOpenChips(null); }}
            >
              {id ? refName(id) : REF_OFF}
            </button>
          ))}
        </div>
      )}

      <div className="set-foot">
        <input
          className="set-model"
          value={settings.model}
          onChange={(e) => onSetModel(e.target.value)}
          placeholder="模型（空＝默认）"
          title="可选：指定模型（透传 --model / -m）；留空＝跟随 CLI 默认"
          aria-label="模型（可选）"
        />
        <button
          className="btn-stamp"
          onClick={onGen}
          disabled={!!genBlocked}
          title={genBlocked ?? (everGen ? '按现在这单重新生成（旧稿入近作，不覆盖）' : '落笔，诗落纸上')}
        >
          {everGen ? '重新生成' : '作诗'}
        </button>
      </div>
    </div>
  );
}
