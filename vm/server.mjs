import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { compile } from './compiler.mjs';
import { VirtualMachine } from './machine.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 4646);
  http.createServer((req, res) => {
    if (req.method === 'POST' && req.url === '/api/exec') {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        try {
          const { source } = JSON.parse(body || '{}');
          const program = compile(source || '');
          const vm = new VirtualMachine({ gcThreshold: 8 });
          const result = vm.run(program);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true, program, result }));
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: err.message }));
        }
      });
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(fs.readFileSync(path.join(ROOT, 'public/index.html'), 'utf8'));
  }).listen(port, () => console.log(`ARNAB x VM Studio running on http://localhost:${port}`));
}
