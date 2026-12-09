import { engineStatus } from '@/lib/engine/PoetryEngine';
import { clearDetectCache } from '@/lib/engine/detect';

export async function GET(req: Request) {
  // 「重新检测」按钮带 ?fresh=1：清探测缓存真重探（平时走缓存，避免每 15s 轮询都 spawn）
  if (new URL(req.url).searchParams.get('fresh') === '1') clearDetectCache();
  const status = await engineStatus();
  return Response.json({
    ok: status.claude.state === 'ready' || status.codex.state === 'ready',
    engines: {
      claude: { state: status.claude.state, version: status.claude.version, error: status.claude.error ?? null },
      codex: { state: status.codex.state, version: status.codex.version, error: status.codex.error ?? null },
    },
    busy: status.busy,
    hint: '斟韵调用本机已登录的 CLI 作引擎，不配置 API Key；生成消耗该登录的套餐内用量额度。未就绪时编辑器仍可写作，仅 AI 功能受限',
  });
}