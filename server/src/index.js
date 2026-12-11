import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { config } from './config.js';
import { pool } from './db/pool.js';
import { UPLOAD_DIR } from './lib/upload.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import adminRoutes from './routes/admin.js';
import authRoutes from './routes/auth.js';
import dashboardRoutes from './routes/dashboard.js';
import eventRoutes from './routes/events.js';
import publicRoutes from './routes/public.js';
import { orgUploads, publicUploads } from './routes/uploads.js';

const app = express();
if (config.isProd) app.set('trust proxy', 1);

app.use(
  helmet({
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        'font-src': ["'self'", 'https://fonts.gstatic.com'],
        'img-src': ["'self'", 'data:', 'https:'],
        'frame-src': ["'self'", 'https://www.youtube.com', 'https://player.vimeo.com', 'https://www.google.com'],
      },
    },
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  }),
);
app.use(compression());
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

const limiter = (windowMs, limit, message) =>
  rateLimit({ windowMs, limit, standardHeaders: true, legacyHeaders: false, message: { error: message } });

app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '7d', index: false, dotfiles: 'ignore' }));

app.use('/api/auth/login', limiter(15 * 60_000, 20, 'Too many login attempts. Try again in a few minutes.'));
app.use('/api/auth/register', limiter(60 * 60_000, 20, 'Too many sign-ups from this address. Try again later.'));
app.use('/api/admin/auth/login', limiter(15 * 60_000, 20, 'Too many login attempts. Try again in a few minutes.'));
app.use('/api/public/events/:slug/register', limiter(15 * 60_000, 40, 'Too many registration attempts. Try again shortly.'));
app.use('/api/public/upload', limiter(60 * 60_000, 30, 'Upload limit reached. Try again later.'));

app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/uploads', orgUploads);
app.use('/api/public/upload', publicUploads);
app.use('/api/public', publicRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', notFoundHandler);

// In production the built React app is served by this same server (single deployable, no CORS).
const clientDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist, { maxAge: '1h', index: false }));
  app.get('/{*splat}', (req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

app.use(errorHandler);

const server = app.listen(config.port, () => console.log(`API listening on http://localhost:${config.port}`));

const shutdown = () => {
  server.close(() => pool.end().then(() => process.exit(0)));
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

export default app;
