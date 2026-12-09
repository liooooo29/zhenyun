'use client';
// components/editor/FrameShell.tsx
// 画框素材合同一处：canvas-frame-XX + 06 宋椠版框（文武双边，keben）+ 01 落款印 / 13 封缄印 + 09 此刻实时钟——
// 读页（PoemPage）/自写台（ManualWorkbench）共吃此件，改框只改这里。
// 06 版心走 KaiStack 每开一栏（KeBanXin，中缝），不在此件；
// 书耳＝栏外题签小舌（06 版刻，调用方按主题决定传不传，耳文＝词牌或题名）；
// 15 山水画卷/18 长卷各有专用卷式（huajuan/scroll），不走此件；14 海报题由调用方塞在 children 里。
import type { ReactNode } from 'react';
import type { ThemeDef } from '@/lib/themes/themes';
import NowStamp from './NowStamp';

export default function FrameShell({
  theme, hasText, ear, children,
}: {
  theme: ThemeDef;
  hasText: boolean; // 01 落款印 / 13 封缄印只随有正文的稿落
  ear?: string; // 书耳题签（06 版刻：栏外小舌题词牌/题名）
  children: ReactNode;
}) {
  return (
    <div className={`canvas-frame canvas-frame-${theme.id}${theme.frame === 'box' ? ' box-frame' : ''}${theme.frame === 'keben' ? ' keben-frame' : ''}`}>
      {ear && <i className="shuer">{ear}</i>}
      {theme.id === '09' && <NowStamp />}
      {theme.id === '13' && <div className="canvas-taitou" aria-hidden>某某足下</div>}
      {children}
      {(theme.id === '01' || theme.id === '13') && hasText && <div className="canvas-seal" aria-hidden>斟韵</div>}
    </div>
  );
}
