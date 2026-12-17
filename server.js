const http = require('http');
const fs = require('fs');
const path = require('path');

const root = __dirname;
const pageRoot = fs.existsSync(path.join(root, 'index.html')) ? root : path.join(root, 'Página de vendas');
const env = {};
try {
  fs.readFileSync(path.join(root, '.env'), 'utf8').split(/\r?\n/).forEach(line => {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (match) env[match[1]] = match[2].trim();
  });
} catch {}

const port = Number(env.PORT || 3000);
const apiKey = env.ATENAS_API_KEY;
const mime = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.png':'image/png', '.mp4':'video/mp4' };

function send(res, status, body, type='application/json; charset=utf-8') {
  res.writeHead(status, { 'Content-Type': type, 'Access-Control-Allow-Origin': '*' });
  if (Buffer.isBuffer(body)) return res.end(body);
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
}

function serve(pathname, res) {
  const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\//, '');
  const file = path.resolve(pageRoot, relative);
  if (!file.startsWith(path.resolve(pageRoot))) return send(res, 403, { error: 'Acesso negado' });
  fs.readFile(file, (err, data) => {
    if (err) return send(res, 404, { error: 'Arquivo não encontrado' });
    send(res, 200, data, mime[path.extname(file).toLowerCase()] || 'application/octet-stream');
  });
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, { 'Access-Control-Allow-Origin':'*', 'Access-Control-Allow-Headers':'Content-Type', 'Access-Control-Allow-Methods':'GET,POST,OPTIONS' });
    return res.end();
  }
  if (req.method === 'POST' && req.url === '/api/pix/create') {
    if (!apiKey) return send(res, 500, { error: 'ATENAS_API_KEY não configurada' });
    let raw = '';
    req.on('data', chunk => { raw += chunk; if (raw.length > 100000) req.destroy(); });
    req.on('end', async () => {
      try {
        const input = JSON.parse(raw || '{}');
        const amount = Number(input.amount);
        if (!Number.isFinite(amount) || amount < 1) return send(res, 400, { error: 'Valor inválido' });
        const payload = {
          amount: Number(amount.toFixed(2)),
          description: input.description || 'Pedido ENFEITES CX',
          external_id: input.external_id || `pedido-${Date.now()}`,
          expiration: 1800,
          product: { id: 'arvore-natal-120cm', name: 'Árvore Natal Grande Decorada 87 Enfeites 120cm Verde Nevada' }
        };
        const response = await fetch('https://atenaspay.com.br/api/pix/create', {
          method: 'POST',
          headers: { 'x-api-key': apiKey, 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await response.json();
        send(res, response.status, data);
      } catch (error) {
        send(res, 502, { error: 'Não foi possível criar o Pix', detail: error.message });
      }
    });
    return;
  }
  serve(req.url.split('?')[0], res);
});

server.listen(port, () => console.log(`Checkout em http://localhost:${port}`));
