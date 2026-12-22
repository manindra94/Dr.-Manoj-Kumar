import express, { Request, Response, NextFunction } from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { apiRouter } from './server/routes';

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  // Middleware for parsing JSON & form bodies
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // Handle malformed JSON request bodies cleanly with JSON 400
  app.use((err: any, req: Request, res: Response, next: NextFunction) => {
    if (err && (err instanceof SyntaxError || err.type === 'entity.parse.failed') && 'body' in err) {
      res.status(400).json({ success: false, error: 'Malformed JSON request payload' });
      return;
    }
    if (err && err.type === 'entity.too.large') {
      res.status(413).json({ success: false, error: 'Request payload exceeds the 10 MB limit' });
      return;
    }
    next(err);
  });

  // Mount API routes FIRST
  app.use('/api', apiRouter);

  // Vite middleware for development vs static build in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });

    // In Vite 6 middlewareMode with hmr:false/ws:false, vite:client-inject still
    // injects port 24678 into /@vite/client and runs transport.connect(...), which
    // logs a failing WebSocket error and unhandled rejection behind HTTPS proxies.
    // Serve the official client exports (updateStyle, removeStyle, createHotContext,
    // injectQuery, ErrorOverlay) with the disabled HMR WebSocket connect skipped.
    app.get('/@vite/client', async (_req: Request, res: Response, next: NextFunction) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result) {
          next();
          return;
        }
        const patched = result.code
          .replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* HMR WebSocket disabled in proxy middleware mode */'
          )
          .replace(
            'send(data) {\n        wsTransport.send(data);\n      }',
            'send() {\n        return Promise.resolve();\n      }'
          )
          .replace(
            'console.debug("[vite] connecting...");',
            '/* HMR WebSocket disabled */'
          );
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.send(patched);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  // Global Express error handler — never leak HTML stack traces
  app.use((err: any, req: Request, res: Response, _next: NextFunction) => {
    console.error('[Server] Unhandled error on', req.method, req.originalUrl, err);
    if (res.headersSent) return;
    const status = typeof err?.status === 'number' && err.status >= 400 && err.status < 600 ? err.status : 500;
    const message = status >= 500 ? 'Internal server error' : (err?.message || 'Request failed');
    res.status(status).json({ success: false, error: message });
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Server] CSIR-IMMT Portfolio API & Frontend running on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[Server] Fatal startup error:', err);
  process.exit(1);
});
