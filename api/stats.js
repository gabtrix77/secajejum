// Retorna as métricas agregadas. Protegido por cookie de sessão.
const store = require('./_lib/store');
const { isAuthed } = require('./_lib/auth');

module.exports = async (req, res) => {
  if (!isAuthed(req)) { res.statusCode = 401; return res.end(JSON.stringify({ ok: false })); }

  // reset opcional: POST /api/stats?reset=1
  if (req.method === 'POST' && req.url.includes('reset=1')) {
    await store.reset();
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({ ok: true, reset: true }));
  }

  const data = await store.getAll();
  const meta = data.meta || {};

  // Monta o funil ordenado por índice de passo
  const indices = Object.keys(data.steps || {}).map(Number).sort((a, b) => a - b);
  const funnel = indices.map((idx) => ({
    index: idx,
    label: (data.labels && data.labels[idx]) || `Passo ${idx}`,
    views: data.steps[idx] || 0,
  }));

  const start = funnel.length ? funnel[0].views : 0;
  funnel.forEach((s, k) => {
    s.pctOfStart = start ? Math.round((s.views / start) * 100) : 0;
    const prev = k > 0 ? funnel[k - 1].views : s.views;
    s.dropFromPrev = prev ? Math.round(((prev - s.views) / prev) * 100) : 0;
  });

  // Top cliques (agrupa por passo::texto)
  const clicks = Object.entries(data.clicks || {})
    .map(([k, v]) => {
      const sep = k.indexOf('::');
      return { step: Number(k.slice(0, sep)), text: k.slice(sep + 2), count: v };
    })
    .sort((a, b) => b.count - a.count)
    .slice(0, 40);

  const sessions = meta.sessions || 0;
  const completed = meta.completed || 0;

  res.setHeader('Content-Type', 'application/json');
  res.statusCode = 200;
  res.end(JSON.stringify({
    ok: true,
    storage: store.useRedis ? 'redis' : 'local (dev)',
    summary: {
      sessions,
      completed,
      completionRate: sessions ? Math.round((completed / sessions) * 100) : 0,
      exitShown: meta.exit_shown || 0,
      exitClick: meta.exit_click || 0,
      exitRate: (meta.exit_shown || 0) ? Math.round(((meta.exit_click || 0) / meta.exit_shown) * 100) : 0,
    },
    funnel,
    clicks,
  }));
};
