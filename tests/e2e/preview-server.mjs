import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import process from 'node:process';

const DIST_DIR = resolve(process.cwd(), 'dist');
const PORT = 4321;
const HOST = '127.0.0.1';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

function resolveStaticFile(urlPath) {
  const cleanUrl = normalize(decodeURIComponent(urlPath.split('?')[0] ?? '/')).replace(
    /^(\.\.[/\\])+/,
    '',
  );
  const candidate = resolve(DIST_DIR, cleanUrl.replace(/^\/+/, ''));

  if (!candidate.startsWith(DIST_DIR)) {
    return { filePath: join(DIST_DIR, '404.html'), statusCode: 404 };
  }

  if (existsSync(candidate) && statSync(candidate).isFile()) {
    return { filePath: candidate, statusCode: 200 };
  }

  const indexCandidate = join(candidate, 'index.html');
  if (existsSync(indexCandidate) && statSync(indexCandidate).isFile()) {
    return { filePath: indexCandidate, statusCode: 200 };
  }

  return { filePath: join(DIST_DIR, '404.html'), statusCode: 404 };
}

const server = createServer((req, res) => {
  const { filePath, statusCode } = resolveStaticFile(req.url ?? '/');
  const ext = extname(filePath);
  const contentType = MIME_TYPES[ext] ?? 'application/octet-stream';
  res.writeHead(statusCode, { 'Content-Type': contentType });
  createReadStream(filePath).pipe(res);
});

server.listen(PORT, HOST, () => {
  process.stdout.write(`Preview server listening at http://${HOST}:${PORT}\n`);
});
