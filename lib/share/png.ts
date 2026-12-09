// lib/share/png.ts — 分享图浏览器胶水：SVG 栅格化成 PNG 并下载
// 只做 DOM 转换（图长什么样在 shareImage.ts 纯逻辑里决定）；验收走 preview 实点。
import type { ShareImage } from './shareImage';

/** 出图即存：2× 栅格化（分享图要经得起放大看），文件名＝诗题 */
export async function downloadPng(img: ShareImage, name: string): Promise<void> {
  const url = URL.createObjectURL(new Blob([img.svg], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const el = new Image();
    await new Promise<void>((resolve, reject) => {
      el.onload = () => resolve();
      el.onerror = () => reject(new Error('svg 载入失败'));
      el.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = img.width * 2;
    canvas.height = img.height * 2;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas 不可用');
    ctx.drawImage(el, 0, 0, canvas.width, canvas.height);
    const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!png) throw new Error('png 导出失败');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(png);
    a.download = `${name}.png`;
    document.body.appendChild(a); // 有的浏览器不认游离锚点的下载
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000); // 撤早了下载起不了步
  } finally {
    URL.revokeObjectURL(url);
  }
}
