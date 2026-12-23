import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

app.use(express.json({ limit: '2mb' }));

// Graceful stubs for optional Hostinger PHP endpoints so the PWA boots cleanly in Guest Mode
app.get('/abdo-api.php', (req, res) => {
  if (req.query.action === 'health') {
    return res.json({
      ok: true,
      mode: 'local-preview',
      google_client_id: '',
      apple_client_id: ''
    });
  }
  return res.status(501).json({
    ok: false,
    error: 'Cloud account sync requires the PHP/MySQL backend. You can use ABDO offline in Guest Mode.'
  });
});

app.post('/abdo-api.php', (_req, res) => {
  return res.status(501).json({
    ok: false,
    error: 'Cloud account sync requires the PHP/MySQL backend. You can use ABDO offline in Guest Mode.'
  });
});

app.all(['/abdo-sync.php', '/abdo-cron.php', '/push/*.php'], (_req, res) => {
  return res.status(501).json({
    ok: false,
    error: 'Push sync endpoint is disabled in local preview.'
  });
});

// Prevent static exposure of backend source files, scripts, and internal configs
const BLOCKED_PREFIXES = ['/api/', '/tools/', '/node_modules/'];
const BLOCKED_FILES = new Set([
  '/server.js',
  '/package.json',
  '/package-lock.json',
  '/.htaccess',
  '/.gitignore'
]);
const BLOCKED_EXTENSIONS = /\.(php|sql|py|yml|yaml|md)$/i;

app.use((req, res, next) => {
  const reqPath = req.path;
  if (
    BLOCKED_FILES.has(reqPath) ||
    BLOCKED_PREFIXES.some((prefix) => reqPath.startsWith(prefix)) ||
    BLOCKED_EXTENSIONS.test(reqPath)
  ) {
    return res.status(404).send('Not found');
  }
  return next();
});

// Serve static PWA files
app.use(
  express.static(__dirname, {
    index: 'index.html',
    dotfiles: 'ignore',
    setHeaders(res, filePath) {
      if (
        filePath.endsWith('index.html') ||
        filePath.endsWith('sw.js') ||
        filePath.endsWith('site-config.json') ||
        filePath.endsWith('manifest.json') ||
        filePath.includes(`${path.sep}data${path.sep}`) ||
        filePath.includes(`${path.sep}brand${path.sep}`) ||
        filePath.endsWith(`push${path.sep}client.js`)
      ) {
        res.setHeader('Cache-Control', 'no-cache');
      }
      if (filePath.endsWith('sw.js')) {
        res.setHeader('Service-Worker-Allowed', '/');
      }
    }
  })
);

app.get('/', (_req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`ABDO dev server running at http://${HOST}:${PORT}`);
});
