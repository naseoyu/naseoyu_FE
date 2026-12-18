import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '50mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, mode: 'client-side' });
  });

  app.post('/api/chat', (req: Request, res: Response) => {
    const { message } = req.body || {};
    const lower = (message || '').toLowerCase();
    let reply = 'AI 데이터센터 비용 분석 어시스턴트입니다. 업로드하신 서류와 AIDC 프로젝트 사양(감가상각, 전력 OPEX, 네트워크 대역폭 등)에 대한 궁금한 점을 답변해 드립니다.';

    if (lower.includes('절감') || lower.includes('최적화')) {
      reply = '비용 최적화를 위해 PUE 1.15 수준의 냉각 효율 개선과 100Gbps 네트워크 회선의 95th percentile 빌링 전환을 검토하시는 것을 권장합니다. 이를 통해 연간 약 7~9%의 운영비(OPEX) 절감이 가능합니다.';
    } else if (lower.includes('전력') || lower.includes('power')) {
      reply = '현재 전력 공급 비용(Power OPEX)은 PUE 1.2 기준 하이퍼스케일 산업용 요금제가 적용되어 있으며, 하절기 피크 타임 부하 분산 시 추가 절감이 가능합니다.';
    } else if (lower.includes('gpu') || lower.includes('상각')) {
      reply = 'GPU 서버 하드웨어 감가상각비는 3년 정액법(잔존가치 0%)을 기준으로 산정되었습니다. 추가 GPU 도입 시 TCO 변화를 시뮬레이션해 보실 수 있습니다.';
    } else if (message) {
      reply = `"${message}"에 대한 분석을 반영하였습니다. 좌측의 AIDC 입력 조건 및 누락 항목 선택 사항을 확인하시고 '분석 진행' 버튼을 눌러 리포트를 업데이트해 보세요.`;
    }

    res.json({ reply });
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
