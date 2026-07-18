/* Seca Jejum — rastreamento do quiz + oferta de saída (downsell).
   Não depende de internals do Inlead: observa o DOM visível. */
(function () {
  'use strict';

  /* ====================================================================
     CONFIG DA OFERTA DE SAÍDA (downsell)
     -> Para ATIVAR: enabled: true e preencha o link do checkout mais barato.
     ==================================================================== */
  var DOWNSELL = {
    enabled: true,
    link: 'https://pay.wiapy.com/RJlHAQIIu6s',
    selo: 'Oferta única de saída',
    titulo: 'Espere! Um plano mais acessível pra você 👇',
    texto: 'Antes de ir, liberamos uma condição especial do seu Plano Personalizado por um valor muito menor. Só aparece agora e não volta.',
    de: '',        // <<< opcional: ex 'R$ 47' (preço riscado)
    por: '',       // <<< opcional: ex 'R$ 19,90' (some se vazio)
    botao: 'QUERO A CONDIÇÃO ESPECIAL',
    recusar: 'Não quero, vou perder essa condição'
  };

  var API = '/api/track';

  /* -------------------- util -------------------- */
  function sid() {
    try {
      var s = localStorage.getItem('sk_sid');
      if (!s) { s = Date.now().toString(36) + Math.random().toString(36).slice(2, 8); localStorage.setItem('sk_sid', s); }
      return s;
    } catch (e) { return 'anon'; }
  }
  var SID = sid();

  function send(type, data) {
    try {
      var body = JSON.stringify(Object.assign({ t: type, sid: SID }, data || {}));
      if (navigator.sendBeacon) navigator.sendBeacon(API, new Blob([body], { type: 'application/json' }));
      else fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body, keepalive: true });
    } catch (e) {}
  }

  /* -------------------- sessão -------------------- */
  try {
    if (!sessionStorage.getItem('sk_started')) { sessionStorage.setItem('sk_started', '1'); send('session_start'); }
  } catch (e) {}

  var completed = false, exitShown = false;
  try { completed = sessionStorage.getItem('sk_completed') === '1'; exitShown = sessionStorage.getItem('sk_exit') === '1'; } catch (e) {}

  /* -------------------- detecção de passos -------------------- */
  var stepIndex = 0, lastSig = '', seen = {};

  function signature() {
    var mc = document.querySelector('.main-content') || document.getElementById('__next');
    if (!mc) return { sig: '', label: '' };
    var head = mc.querySelector('h1, h2, h3');
    var label = ((head ? head.textContent : '') || '').trim().replace(/\s+/g, ' ').slice(0, 90);
    var opts = mc.querySelectorAll('button, [role="button"], a');
    var sig = label + '|' + opts.length + '|' + (opts[0] ? (opts[0].textContent || '').trim().slice(0, 20) : '');
    return { sig: sig, label: label || ('Passo ' + (stepIndex + 1)) };
  }

  function checkStep() {
    var c = signature();
    if (!c.sig || c.sig === lastSig) return;
    lastSig = c.sig;
    stepIndex++;
    if (!seen[stepIndex]) { seen[stepIndex] = 1; send('step_view', { i: stepIndex, label: c.label }); }
    // conclusão do funil: apareceu o link de checkout
    if (!completed && document.querySelector('a[href*="wiapy"], a[href*="pay."]')) {
      completed = true;
      try { sessionStorage.setItem('sk_completed', '1'); } catch (e) {}
      send('funnel_complete');
      armExit();
    }
  }

  var to;
  var obs = new MutationObserver(function () { clearTimeout(to); to = setTimeout(checkStep, 250); });
  obs.observe(document.body, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', checkStep);
  setTimeout(checkStep, 400);
  if (completed) armExit();

  /* -------------------- cliques -------------------- */
  document.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('button, a, [role="button"]');
    if (!el) return;
    if (el.getAttribute && el.getAttribute('data-sk-ignore')) return;
    var txt = (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 60);
    if (txt) send('click', { i: stepIndex, label: txt });
  }, true);

  /* -------------------- oferta de saída -------------------- */
  function armExit() {
    if (!completed) return;
    try { history.pushState({ sk: 1 }, '', location.href); } catch (e) {}
    window.addEventListener('popstate', onPop);
    document.addEventListener('mouseout', onMouseOut);
  }
  function onPop() { if (trigger()) { try { history.pushState({ sk: 1 }, '', location.href); } catch (e) {} } }
  function onMouseOut(e) { if (e.clientY <= 0 && !e.relatedTarget) trigger(); }

  function trigger() {
    if (exitShown) return false;
    exitShown = true;
    try { sessionStorage.setItem('sk_exit', '1'); } catch (e) {}
    send('exit_shown');
    if (DOWNSELL.enabled) showPopup();
    return true;
  }

  function showPopup() {
    if (document.getElementById('sk-exit')) return;
    var css = '#sk-exit{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;'
      + 'background:rgba(6,10,12,.72);padding:20px;font-family:Inter,"Segoe UI",Roboto,Arial,sans-serif;animation:skf .2s ease}'
      + '@keyframes skf{from{opacity:0}to{opacity:1}}'
      + '#sk-exit .box{background:#fff;max-width:440px;width:100%;border-radius:20px;padding:28px 24px;text-align:center;'
      + 'box-shadow:0 30px 80px rgba(0,0,0,.4);animation:sks .25s cubic-bezier(.2,.9,.3,1.2)}'
      + '@keyframes sks{from{transform:translateY(24px) scale(.96)}to{transform:none}}'
      + '#sk-exit .selo{display:inline-block;background:#fee2e2;color:#b91c1c;font-weight:700;font-size:12px;'
      + 'letter-spacing:.05em;text-transform:uppercase;padding:6px 14px;border-radius:999px;margin-bottom:14px}'
      + '#sk-exit h3{font-size:22px;font-weight:800;color:#0b1220;margin:0 0 8px;line-height:1.25}'
      + '#sk-exit p{font-size:15px;color:#52525b;margin:0 0 18px;line-height:1.5}'
      + '#sk-exit .preco{margin:0 0 18px}#sk-exit .de{color:#94a3b8;text-decoration:line-through;font-size:16px;margin-right:8px}'
      + '#sk-exit .por{color:#0f766e;font-weight:800;font-size:30px}'
      + '#sk-exit .cta{display:block;background:#14b8a6;color:#fff;font-weight:800;font-size:17px;text-decoration:none;'
      + 'padding:16px;border-radius:14px;box-shadow:0 10px 24px rgba(20,184,166,.4)}'
      + '#sk-exit .no{display:block;background:none;border:none;color:#94a3b8;font-size:13px;margin-top:14px;cursor:pointer;width:100%}';
    var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

    var ov = document.createElement('div'); ov.id = 'sk-exit';
    ov.innerHTML =
      '<div class="box">'
      + '<span class="selo">' + esc(DOWNSELL.selo) + '</span>'
      + '<h3>' + esc(DOWNSELL.titulo) + '</h3>'
      + '<p>' + esc(DOWNSELL.texto) + '</p>'
      + (DOWNSELL.por ? ('<div class="preco">' + (DOWNSELL.de ? '<span class="de">' + esc(DOWNSELL.de) + '</span>' : '') + '<span class="por">' + esc(DOWNSELL.por) + '</span></div>') : '')
      + '<a class="cta" href="' + esc(DOWNSELL.link) + '" data-sk-ignore="1" id="sk-cta">' + esc(DOWNSELL.botao) + '</a>'
      + '<button class="no" id="sk-no">' + esc(DOWNSELL.recusar) + '</button>'
      + '</div>';
    document.body.appendChild(ov);

    document.getElementById('sk-cta').addEventListener('click', function () { send('exit_click'); });
    document.getElementById('sk-no').addEventListener('click', function () { ov.remove(); });
    ov.addEventListener('click', function (e) { if (e.target === ov) ov.remove(); });
  }

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
})();
