'use client';
// components/editor/HuajuanPoem.tsx — 15 云山诗画题跋（读页/自写台共用）：诗写进留白——
// 题跋浮画右上空场（楷书竖排右起＋款印收块尾），细晕托字直落景上（无纸片无带框）。
// 分栏几何 lib/forms/shanshui hjLayout 一处定形（右起单排、栏距自适配、一句一栏、带高随内容收放）；
// 栏距/字径/带高画素→cqw（hjCssVars）：字随窗走，与分享同语言。款印不进 children（CSS ::after 收块尾）。
import type { CSSProperties, ReactNode } from 'react';
import { hjCssVars, type HjLayout } from '@/lib/forms/shanshui';

export default function HuajuanPoem({ hj, children }: { hj: HjLayout; children: ReactNode }) {
  return <div className="hj-shi" style={hjCssVars(hj) as CSSProperties}>{children}</div>;
}
