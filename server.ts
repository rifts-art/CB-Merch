import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import publicCatalogHandler from './netlify/functions/public-catalog';
import adminAuthHandler from './netlify/functions/admin-auth';
import adminOverviewHandler from './netlify/functions/admin-overview';
import adminProductsHandler from './netlify/functions/admin-products';
import adminAnnouncementsHandler from './netlify/functions/admin-announcements';
import adminCmsHandler from './netlify/functions/admin-cms';
import adminTeamHandler from './netlify/functions/admin-team';
import adminMediaHandler from './netlify/functions/admin-media';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const functionHandlers: Record<string, (req: Request) => Promise<Response>> = {
  'public-catalog': publicCatalogHandler,
  'admin-auth': adminAuthHandler,
  'admin-overview': adminOverviewHandler,
  'admin-products': adminProductsHandler,
  'admin-announcements': adminAnnouncementsHandler,
  'admin-cms': adminCmsHandler,
  'admin-team': adminTeamHandler,
  'admin-media': adminMediaHandler,
};

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Capture raw JSON/text body for forwarding to Web Request handlers
  app.use('/api', express.raw({ type: '*/*', limit: '2mb' }));

  app.all('/api/:fn', async (req, res) => {
    const fnName = req.params.fn;
    const fnHandler = functionHandlers[fnName];
    if (!fnHandler) {
      res.status(404).json({ error: `Unknown endpoint: ${fnName}` });
      return;
    }

    try {
      const protocol = req.headers['x-forwarded-proto']?.toString() || req.protocol || 'http';
      const host = req.headers.host || `localhost:${PORT}`;
      const fullUrl = `${protocol}://${host}${req.originalUrl}`;

      const headers = new Headers();
      for (const [key, val] of Object.entries(req.headers)) {
        if (val === undefined) continue;
        if (Array.isArray(val)) {
          for (const v of val) headers.append(key, v);
        } else {
          headers.set(key, val);
        }
      }

      const method = req.method.toUpperCase();
      const hasBody = method !== 'GET' && method !== 'HEAD';
      const bodyBuffer = hasBody && Buffer.isBuffer(req.body) && req.body.length > 0 ? req.body : undefined;

      const webReq = new Request(fullUrl, {
        method,
        headers,
        body: bodyBuffer ? new Uint8Array(bodyBuffer) : undefined,
      });

      const webRes = await fnHandler(webReq);

      res.status(webRes.status);
      const setCookies = typeof webRes.headers.getSetCookie === 'function'
        ? webRes.headers.getSetCookie()
        : [];
      webRes.headers.forEach((value, key) => {
        if (key.toLowerCase() === 'set-cookie') return;
        res.setHeader(key, value);
      });
      if (setCookies.length > 0) {
        res.setHeader('Set-Cookie', setCookies);
      } else {
        const singleCookie = webRes.headers.get('set-cookie');
        if (singleCookie) res.setHeader('Set-Cookie', singleCookie);
      }

      const buf = Buffer.from(await webRes.arrayBuffer());
      res.send(buf);
    } catch (err) {
      console.error(`/api/${fnName} error:`, err);
      res.status(500).json({ error: 'Internal server error.' });
    }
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
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CBMerch dev server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
