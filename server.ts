import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleApiRequest } from './server/supabaseStore.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '6mb' }));

  app.all('/api/*', async (req, res) => {
    const queryIndex = req.originalUrl.indexOf('?');
    const queryParams =
      queryIndex >= 0 ? new URLSearchParams(req.originalUrl.slice(queryIndex + 1)) : undefined;
    const cleanPath = queryIndex >= 0 ? req.originalUrl.slice(0, queryIndex) : req.originalUrl;

    const result = await handleApiRequest(
      req.method.toUpperCase(),
      cleanPath,
      (req.body && typeof req.body === 'object' ? req.body : null) as Record<string, unknown> | null,
      req.headers.authorization || null,
      queryParams
    );

    res.status(result.status).json(result.data);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Norvik server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
