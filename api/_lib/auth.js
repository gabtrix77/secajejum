// Autenticação simples do painel: cookie assinado com HMAC-SHA256.
const crypto = require('crypto');

const SECRET = process.env.SESSION_SECRET || 'troque-este-segredo-em-producao';
const COOKIE = 'sk_admin';
const MAX_AGE = 60 * 60 * 12; // 12 horas

function sign(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const mac = crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
  return `${body}.${mac}`;
}

function verify(token) {
  if (!token || token.indexOf('.') < 0) return null;
  const [body, mac] = token.split('.');
  const expect = crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
  if (mac.length !== expect.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(expect))) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString());
    if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch { return null; }
}

function makeCookie(user) {
  const token = sign({ u: user, exp: Math.floor(Date.now() / 1000) + MAX_AGE });
  return `${COOKIE}=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${MAX_AGE}`;
}
function clearCookie() {
  return `${COOKIE}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`;
}
function readCookie(req) {
  const raw = req.headers.cookie || '';
  const m = raw.match(new RegExp('(?:^|; )' + COOKIE + '=([^;]+)'));
  return m ? decodeURIComponent(m[1]) : null;
}
function isAuthed(req) {
  return !!verify(readCookie(req));
}

// Comparação de credenciais resistente a timing.
function checkCreds(user, pass) {
  const U = process.env.ADMIN_USER || '';
  const P = process.env.ADMIN_PASS || '';
  if (!U || !P) return false;
  const a = crypto.createHash('sha256').update(String(user)).digest();
  const b = crypto.createHash('sha256').update(U).digest();
  const c = crypto.createHash('sha256').update(String(pass)).digest();
  const d = crypto.createHash('sha256').update(P).digest();
  return crypto.timingSafeEqual(a, b) && crypto.timingSafeEqual(c, d);
}

module.exports = { makeCookie, clearCookie, isAuthed, checkCreds };
