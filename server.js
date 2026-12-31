'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '127.0.0.1';   // set HOST=0.0.0.0 to allow other machines
const ROOT = path.join(__dirname, 'public');

const TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.ttf': 'font/ttf'
};

function send(res, status, message) {
    res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(message);
}

const server = http.createServer((req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method not allowed');

    let pathname;
    try {
        pathname = decodeURIComponent(req.url.split('?')[0]);
    } catch {
        return send(res, 400, 'Bad request');
    }
    if (pathname.includes('\0')) return send(res, 400, 'Bad request');
    if (pathname === '/') pathname = '/index.html';

    const file = path.join(ROOT, pathname);
    if (!file.startsWith(ROOT + path.sep)) return send(res, 403, 'Forbidden');

    fs.stat(file, (err, stat) => {
        if (err || !stat.isFile()) return send(res, 404, 'Not found');
        res.writeHead(200, {
            'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream',
            'Content-Length': stat.size,
            'Cache-Control': 'no-cache'
        });
        if (req.method === 'HEAD') return res.end();
        fs.createReadStream(file)
            .on('error', () => res.destroy())
            .pipe(res);
    });
});

server.listen(PORT, HOST, () => {
    console.log(`Poster Studio running at http://localhost:${PORT}`);
});
