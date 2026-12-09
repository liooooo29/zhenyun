'use client';
// components/editor/NowStamp.tsx — 09 此刻：右上角实时钟（挂 FrameShell，随主题一处开关）。
// 「删尽浮饰，唯余此刻」：此刻要实感——每秒跳字的真实时间，不是布景；
// 打字机光标的闪由 CSS .now-caret 管（prefers-reduced-motion 停闪）。
import { useEffect, useState } from 'react';

export default function NowStamp() {
  const [now, setNow] = useState('');
  useEffect(() => {
    const fmt = () => {
      const d = new Date();
      setNow(
        `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`,
      );
    };
    fmt();
    const id = setInterval(fmt, 1000);
    return () => clearInterval(id);
  }, []);
  if (!now) return null; // 首帧不留空壳
  return (
    <span className="now-stamp" aria-hidden>
      此刻 {now} <i className="now-caret">▌</i>
    </span>
  );
}
