const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
const server = http.createServer((request, response) => {
    try {
        const url = new URL(request.url, 'http://localhost');
        if (url.pathname.startsWith('/api/')) {
            response.writeHead(503, { 'Content-Type': 'application/json' });
            return response.end(JSON.stringify({ error: 'As funções do servidor estão disponíveis no ambiente Netlify.' }));
        }
        const pathname = decodeURIComponent(url.pathname).replace(/\/$/, '/index.html');
        const file = path.resolve(root, '.' + pathname);
        const relative = path.relative(root, file);
        const type = mime[path.extname(file).toLowerCase()];
        if (relative.startsWith('..') || path.isAbsolute(relative) || relative.split(path.sep).some(part => part.startsWith('.')) || !type) {
            response.writeHead(403); return response.end('Forbidden');
        }
        fs.readFile(file, (error, data) => {
            if (error) { response.writeHead(404); return response.end('Not found'); }
            response.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' });
            response.end(data);
        });
    } catch (_) { response.writeHead(400); response.end('Bad request'); }
});
if (require.main === module) server.listen(Number(process.env.PORT || 4173), '127.0.0.1', () => console.log('Prévia FR32: http://127.0.0.1:' + server.address().port));
module.exports = server;
