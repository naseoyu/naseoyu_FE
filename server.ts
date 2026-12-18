import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import { Readable } from 'stream';

// [BE1 연동] BE(FastAPI: BE2 API + BE1 intake/Agent) 주소. 화면 라우팅 전에 BE 인증·견적·이력과 기존 분석·채팅 요청을 전달한다.
const BE_API_BASE = (process.env.BE_API_BASE || 'http://127.0.0.1:8010').replace(/\/$/, '');
const BE_PROXY_PATHS = ['/v1/intake', '/v1/analyses', '/v1/chat', '/v1/usage', '/v1/auth', '/v1/dashboard-history'];

async function proxyToBackend(req: Request, res: Response) {
  const target = `${BE_API_BASE}${req.originalUrl}`;
  const headers: Record<string, string> = {};
  for (const h of ['content-type', 'accept', 'last-event-id', 'idempotency-key', 'authorization']) {
    const v = req.headers[h];
    if (typeof v === 'string') headers[h] = v;
  }
  const hasBody = !['GET', 'HEAD'].includes(req.method);
  try {
    const upstream = await fetch(target, {
      method: req.method,
      headers,
      body: hasBody ? (Readable.toWeb(req) as unknown as BodyInit) : undefined,
      // Node fetch 는 스트림 본문에 duplex 지정이 필요
      ...(hasBody ? ({ duplex: 'half' } as Record<string, unknown>) : {}),
    });
    res.status(upstream.status);
    upstream.headers.forEach((value, key) => {
      if (!['content-encoding', 'content-length', 'transfer-encoding', 'connection'].includes(key)) {
        res.setHeader(key, value);
      }
    });
    if (!upstream.body) return res.end();
    const stream = Readable.fromWeb(upstream.body as any);
    res.on('close', () => stream.destroy());
    stream.on('error', () => res.destroy()); // SSE 연결 종료 시 업스트림도 닫음
    stream.pipe(res);
  } catch (err) {
    console.error('[BE proxy] error:', err);
    if (!res.headersSent) {
      res.status(502).json({
        code: 'BACKEND_UNAVAILABLE',
        error: `분석 서버(${BE_API_BASE})에 연결할 수 없습니다. BE 서버 실행 여부를 확인해 주세요.`,
      });
    }
  }
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
async function startServer() {
  const app = express();
  // [BE1 연동] JSON 파서보다 먼저 등록해야 multipart/JSON 본문을 그대로 전달할 수 있다
  for (const p of BE_PROXY_PATHS) app.use(p, proxyToBackend);
  app.use(express.json({ limit: '50mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    // 분석·채팅(OpenAI)은 BE 가 담당한다. FE 서버는 LLM 키를 갖지 않는다.
    res.json({ ok: true, backend: BE_API_BASE });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
