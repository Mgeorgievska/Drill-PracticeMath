import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const files = {
  '/': ['index.html', 'text/html'],
  '/index.html': ['index.html', 'text/html'],
  '/style.css': ['style.css', 'text/css'],
  '/app.mjs': ['app.mjs', 'text/javascript'],
  '/math.mjs': ['math.mjs', 'text/javascript'],
};
const host = '127.0.0.1';
const port = Number(process.env.PORT ?? 4173);

createServer(async (request, response) => {
  const pathname = request.url.split('?')[0];
  if (!Object.hasOwn(files, pathname)) {
    response.writeHead(404).end();
    return;
  }
  const [file, type] = files[pathname];
  try {
    const contents = await readFile(new URL(file, import.meta.url));
    response.writeHead(200, { 'Content-Type': `${type}; charset=utf-8` });
    response.end(contents);
  } catch {
    response.writeHead(500).end();
  }
}).listen(port, host, () => console.log(`MathPractice http://${host}:${port}`));
