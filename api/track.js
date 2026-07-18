// Recebe eventos do quiz e incrementa contadores. Público (chamado pelo front).
const store = require('./_lib/store');

async function readBody(req) {
  if (req.body) return typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  return await new Promise((resolve) => {
    let data = '';
    req.on('data', (c) => { data += c; if (data.length > 4000) req.destroy(); });
    req.on('end', () => { try { resolve(JSON.parse(data || '{}')); } catch { resolve({}); } });
    req.on('error', () => resolve({}));
  });
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') { res.statusCode = 405; return res.end(); }
  let ev;
  try { ev = await readBody(req); } catch { res.statusCode = 400; return res.end(); }

  const type = String(ev.t || '');
  const i = Math.max(0, Math.min(999, parseInt(ev.i, 10) || 0));
  const label = String(ev.label || '').slice(0, 90);

  try {
    switch (type) {
      case 'session_start': await store.incrMeta('sessions'); break;
      case 'step_view': await store.incrStep(i, label); break;
      case 'click': if (label) await store.incrClick(i, label); break;
      case 'funnel_complete': await store.incrMeta('completed'); break;
      case 'exit_shown': await store.incrMeta('exit_shown'); break;
      case 'exit_click': await store.incrMeta('exit_click'); break;
      default: break;
    }
  } catch (e) { /* nunca quebra o front */ }

  res.statusCode = 204;
  res.end();
};
