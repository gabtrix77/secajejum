const { clearCookie } = require('./_lib/auth');

module.exports = async (req, res) => {
  res.setHeader('Set-Cookie', clearCookie());
  res.setHeader('Content-Type', 'application/json');
  res.statusCode = 200;
  res.end(JSON.stringify({ ok: true }));
};
