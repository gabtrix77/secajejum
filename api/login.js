// Login do painel. Recebe {user, pass}, valida contra env vars e devolve cookie assinado.
const { checkCreds, makeCookie } = require('./_lib/auth');

async function readBody(req) {
  if (req.body) return typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  return await new Promise((resolve) => {
    let data = '';
    req.on('data', (c) => { data += c; if (data.length > 2000) req.destroy(); });
    req.on('end', () => { try { resolve(JSON.parse(data || '{}')); } catch { resolve({}); } });
    req.on('error', () => resolve({}));
  });
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') { res.statusCode = 405; return res.end(); }
  let body;
  try { body = await readBody(req); } catch { body = {}; }

  if (!checkCreds(body.user, body.pass)) {
    res.statusCode = 401;
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({ ok: false, error: 'Usuário ou senha inválidos' }));
  }

  res.setHeader('Set-Cookie', makeCookie(String(body.user)));
  res.setHeader('Content-Type', 'application/json');
  res.statusCode = 200;
  res.end(JSON.stringify({ ok: true }));
};
