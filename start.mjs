// Opens the site on this computer: node start.mjs  (or double-click start.cmd)
// If there is a song in assets/ and no edit of it yet, the page prepare.html makes it once and saves it there as edit.dat.
import { createServer } from 'node:http'; import { readFile, readdir, stat, writeFile } from 'node:fs/promises'; import { extname, join, normalize, sep } from 'node:path'; import { spawn } from 'node:child_process';
const root = import.meta.dirname, assets = join(root, 'assets'), port = Number(process.argv[2] || 4300), quiet = process.argv.includes('--quiet'), at = `http://localhost:${port}`;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
async function look() { // what is in assets/ right now
  const all = await readdir(assets), song = all.find((f) => /\.(mp3|m4a|wav|flac|ogg|opus)$/i.test(f)), list = {}; if (song) list.song = song; if (all.includes('edit.dat')) list.edit = 'edit.dat';
  const text = JSON.stringify(list) + '\n'; if (await readFile(join(assets, 'list.json'), 'utf8').catch(() => '') !== text) await writeFile(join(assets, 'list.json'), text); return list;
}
let list = await look();
createServer(async (req, res) => {
  try {
    if (req.method === 'PUT' && req.url === '/assets/edit.dat' && req.headers.origin === at) { const parts = []; for await (const p of req) parts.push(p); await writeFile(join(assets, 'edit.dat'), Buffer.concat(parts)); list = await look(); res.writeHead(204); return res.end(); }
    const path = decodeURIComponent(new URL(req.url, at).pathname); let file = normalize(join(root, path)); if (file !== root && !file.startsWith(root + sep)) throw 0;
    if (path === '/assets/list.json') list = await look();
    if (path === '/' ) { list = await look(); if (list.song && !list.edit) { res.writeHead(302, { Location: '/prepare.html' }); return res.end(); } }
    if (path === '/original.dat' && list.song) file = join(assets, list.song); // download managers steal files with a music name
    if (!extname(file) && await stat(file + '.html').catch(() => null)) file += '.html'; // /elements
    if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
    const body = await readFile(file); res.writeHead(200, { 'Content-Type': types[extname(file).toLowerCase()] || 'application/octet-stream', 'Content-Length': body.length, 'Cache-Control': 'no-store' }); res.end(body);
  } catch { res.writeHead(404); res.end('Not found'); }
}).listen(port, '127.0.0.1', () => { console.log(`The site is open at ${at}\nKeep this window open while you look at it. Close it when you are done.`); if (!quiet && process.platform === 'win32') spawn('cmd', ['/c', 'start', '', at], { stdio: 'ignore' }); });
