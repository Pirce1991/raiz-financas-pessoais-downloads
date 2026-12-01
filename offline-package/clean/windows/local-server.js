// Local Raiz server and direct JSON storage for the Windows edition.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { execFile } = require('node:child_process');
const root = path.resolve(__dirname);
const port = Number(process.env.RAIZ_PORT || 3025);
let dataDir = path.resolve(process.env.RAIZ_STORAGE_DIR || path.join(os.homedir(), 'Documents', 'Raiz-Dados'));
const configPath = process.env.RAIZ_STORAGE_CONFIG || '';
const dataFile = () => path.join(dataDir, 'raiz-dados.json');
const backupFile = () => path.join(dataDir, 'raiz-dados.anterior.json');
const types = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.json':'application/json; charset=utf-8', '.webmanifest':'application/manifest+json; charset=utf-8', '.svg':'image/svg+xml; charset=utf-8', '.png':'image/png', '.ico':'image/x-icon', '.sql':'text/plain; charset=utf-8' };
function sendJson(res, status, value) { res.writeHead(status, { 'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store' }); res.end(JSON.stringify(value)); }
function localRequest(req) {
  const host = String(req.headers.host || '').split(':')[0];
  if (host && host !== '127.0.0.1' && host !== 'localhost') return false;
  const origin = req.headers.origin;
  return !origin || origin === `http://127.0.0.1:${port}` || origin === `http://localhost:${port}`;
}
function selectDirectory() {
  return new Promise((resolve, reject) => {
    const command = "Add-Type -AssemblyName System.Windows.Forms; $d=New-Object System.Windows.Forms.FolderBrowserDialog; $d.Description='Choose where Raiz saves its data'; $d.ShowNewFolderButton=$true; if($d.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK){[Console]::Write($d.SelectedPath)}";
    execFile('powershell.exe', ['-NoProfile', '-STA', '-WindowStyle', 'Hidden', '-Command', command], { windowsHide:true, maxBuffer:1024*1024 }, (error, stdout) => {
      if (error) return reject(error);
      resolve(String(stdout || '').trim());
    });
  });
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = ''; let size = 0;
    req.on('data', chunk => { size += chunk.length; if (size > 10 * 1024 * 1024) { reject(new Error('Payload too large')); req.destroy(); } else body += chunk; });
    req.on('end', () => { try { resolve(JSON.parse(body || 'null')); } catch { reject(new Error('Invalid JSON')); } });
    req.on('error', reject);
  });
}
async function handleApi(req, res, pathname) {
  if (!localRequest(req)) return sendJson(res, 403, { error:'Local Raiz requests only' });
  if (pathname === '/api/storage/status' && req.method === 'GET') return sendJson(res, 200, { native:true, path:dataDir, fileName:'raiz-dados.json' });
  if (pathname === '/api/data' && req.method === 'GET') {
    try { const contents = await fs.promises.readFile(dataFile(), 'utf8'); res.writeHead(200, { 'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store' }); return res.end(contents); }
    catch (error) { if (error.code === 'ENOENT') return sendJson(res, 200, null); return sendJson(res, 500, { error:'Nao foi possivel ler os dados.' }); }
  }
  if (pathname === '/api/data' && req.method === 'PUT') {
    try {
      const snapshot = await readBody(req);
      if (!snapshot || !['accounts','entries','obligations','recurringRules','budgets'].every(key => Array.isArray(snapshot[key]))) return sendJson(res, 400, { error:'Invalid Raiz data format' });
      await fs.promises.mkdir(dataDir, { recursive:true });
      try { const oldData = await fs.promises.readFile(dataFile()); if (oldData.length) await fs.promises.writeFile(backupFile(), oldData); } catch (error) { if (error.code !== 'ENOENT') throw error; }
      await fs.promises.writeFile(dataFile(), JSON.stringify(snapshot, null, 2), 'utf8');
      return sendJson(res, 200, { saved:true, path:dataDir });
    } catch (error) { return sendJson(res, 500, { error:error.message }); }
  }
  if (pathname === '/api/storage/select' && req.method === 'POST') {
    try {
      const selected = await selectDirectory();
      if (!selected) return sendJson(res, 200, { cancelled:true });
      dataDir = path.resolve(selected);
      await fs.promises.mkdir(dataDir, { recursive:true });
      if (configPath) { await fs.promises.mkdir(path.dirname(configPath), { recursive:true }); await fs.promises.writeFile(configPath, dataDir, 'utf8'); }
      return sendJson(res, 200, { native:true, path:dataDir, fileName:'raiz-dados.json' });
    } catch (error) { return sendJson(res, 500, { error:'Nao foi possivel escolher a pasta: ' + error.message }); }
  }
  return sendJson(res, 404, { error:'Not found' });
}
http.createServer((req, res) => {
  let pathname;
  try { pathname = decodeURIComponent(new URL(req.url, `http://127.0.0.1:${port}`).pathname); }
  catch { res.writeHead(400).end('Bad request'); return; }
  if (pathname.startsWith('/api/')) { handleApi(req, res, pathname); return; }
  const target = path.resolve(root, '.' + pathname);
  if (target !== root && !target.startsWith(root + path.sep)) { res.writeHead(403).end('Forbidden'); return; }
  fs.stat(target, (statError, stat) => {
    const file = !statError && stat.isDirectory() ? path.join(target, 'index.html') : target;
    fs.readFile(file, (error, bytes) => {
      if (error) { res.writeHead(404).end('Not found'); return; }
      res.writeHead(200, { 'Content-Type':types[path.extname(file)] || 'application/octet-stream', 'X-Content-Type-Options':'nosniff' });
      res.end(bytes);
    });
  });
}).listen(port, '127.0.0.1', () => console.log(`Raiz available at http://127.0.0.1:${port}`));
