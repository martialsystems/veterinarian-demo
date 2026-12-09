/*! Martial Web Studios chat widget. (c) 2026 Martial Systems LLC. All rights reserved. */
(function () {
  'use strict';
  if (window.__mwsChat) return;
  window.__mwsChat = 1;
  var d = document, w = window;
  var me = d.currentScript || d.querySelector('script[data-mws-chat]');
  var ds = (me && me.dataset) || {};
  var attrs = {};
  ['business', 'accent', 'greeting', 'endpoint', 'config', 'position', 'demo', 'bottom', 'bottomNarrow', 'narrow'].forEach(function (k) { if (ds[k]) attrs[k] = ds[k]; });
  function merge(extra) { return Object.assign({ business: d.title || 'us', accent: '#1f4f8a', endpoint: '/api/chat', position: 'right', bottom: '16px', narrow: '480px' }, extra, attrs, w.MWSChatConfig || {}); }
  var cfg = merge({});
  var demo = cfg.demo === true || cfg.demo === 'true' ||
    (cfg.demo !== false && cfg.demo !== 'false' && w.location.hostname.indexOf('github.io') !== -1);
  var P = 'mws-chat';
  var side = cfg.position === 'left' ? 'left' : 'right';
  var low = cfg.bottomNarrow || cfg.bottom;
  var clearProp = '--' + P + '-bottom-narrow';
  var topProp = '--' + P + '-top';
  var mq = w.matchMedia('(max-width:' + cfg.narrow + ')');
  // Lift the button (and panel) above a site's own fixed bottom bar on narrow screens.
  // --mws-chat-bottom-narrow is set from the measured bar height when one is present.
  function lift(sel, add) {
    return '.' + P + sel + '{bottom:calc(' + cfg.bottom + add + ')}@media (max-width:' + cfg.narrow + '){.' + P + sel + '{bottom:calc(var(' + clearProp + ',' + low + ')' + add + ')}}';
  }
  function barClearance() {
    if (!d.body || !mq.matches) return 0;
    var vh = w.innerHeight, vw = w.innerWidth, max = 0;
    var xs = [vw * 0.25, vw * 0.5, vw * 0.75];
    for (var i = 0; i < xs.length; i++) {
      var stack = d.elementsFromPoint(xs[i], Math.max(0, vh - 2));
      for (var j = 0; j < stack.length; j++) {
        var el = stack[j];
        if (!el || el === btn || el === d.body || el === d.documentElement) continue;
        if (el.classList && (el.classList.contains(P) || el.classList.contains(P + '-btn'))) continue;
        if (el.closest && el.closest('.mws-dock')) continue;
        if (panel && (el === panel || panel.contains(el))) continue;
        var cs = w.getComputedStyle(el);
        if (cs.position !== 'fixed' || cs.display === 'none' || cs.visibility === 'hidden') continue;
        if (parseFloat(cs.opacity) === 0) continue;
        var r = el.getBoundingClientRect();
        if (r.width < vw * 0.45 || r.height < 20 || r.height > vh * 0.45) continue;
        if (r.bottom < vh - 4 || r.top >= vh) continue;
        var need = vh - r.top;
        if (need > max) max = need;
      }
    }
    return max;
  }
  // Slim fixed or sticky bar along the top (a "sample site" strip): the open panel stays below it.
  function topClearance() {
    if (!d.body) return 0;
    var vw = w.innerWidth, max = 0, xs = [vw * 0.25, vw * 0.5, vw * 0.75];
    for (var i = 0; i < xs.length; i++) {
      var stack = d.elementsFromPoint(xs[i], 2);
      for (var j = 0; j < stack.length; j++) {
        var el = stack[j];
        if (!el || el === d.body || el === d.documentElement || el === btn) continue;
        if (el.classList && el.classList.contains(P)) continue;
        if (el.closest && el.closest('.mws-dock')) continue;
        var cs = w.getComputedStyle(el);
        if ((cs.position !== 'fixed' && cs.position !== 'sticky') || cs.display === 'none' || cs.visibility === 'hidden') continue;
        var r = el.getBoundingClientRect();
        if (r.width < vw * 0.45 || r.height > 48 || r.top > 2 || r.bottom <= 2) continue;
        if (r.bottom > max) max = r.bottom;
      }
    }
    return max;
  }
  var clearT;
  function applyClearance() {
    var bar = barClearance();
    if (bar) d.documentElement.style.setProperty(clearProp, (Math.round(bar) + 16) + 'px');
    else d.documentElement.style.removeProperty(clearProp);
    var top = topClearance();
    d.documentElement.style.setProperty(topProp, Math.max(Math.round(top) + 8, demo && !top ? 48 : 0, 8) + 'px');
  }
  function scheduleClear() {
    if (clearT) return;
    clearT = w.requestAnimationFrame(function () { clearT = 0; applyClearance(); });
  }
  function watchClearance() {
    applyClearance();
    w.addEventListener('resize', scheduleClear);
    if (w.visualViewport) {
      w.visualViewport.addEventListener('resize', scheduleClear);
      w.visualViewport.addEventListener('scroll', scheduleClear);
    }
    if (mq.addEventListener) mq.addEventListener('change', scheduleClear);
    else if (mq.addListener) mq.addListener(scheduleClear);
    if (w.ResizeObserver && d.body) new w.ResizeObserver(scheduleClear).observe(d.body);
    if (w.MutationObserver && d.body) new w.MutationObserver(scheduleClear).observe(d.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden'] });
  }

  // Page load: one small fixed button. Fixed positioning, so nothing on the page moves.
  var css = d.createElement('style');
  css.textContent = lift('-btn', '') + '.' + P + '-btn{position:fixed;' + side + ':16px;z-index:2147483000;width:56px;height:56px;border-radius:50%;border:0;padding:0;background:' + cfg.accent + ';color:#fff;box-shadow:0 4px 14px rgba(0,0,0,.25);cursor:pointer;display:flex;align-items:center;justify-content:center}.' + P + '-btn:focus-visible{outline:3px solid #fff;box-shadow:0 0 0 6px ' + cfg.accent + '}.' + P + '-btn svg{width:26px;height:26px}@media print{.' + P + '-btn{display:none}}';
  d.head.appendChild(css);
  var btn = d.createElement('button');
  btn.type = 'button';
  btn.className = P + '-btn';
  btn.setAttribute('aria-label', 'Chat with ' + cfg.business);
  btn.setAttribute('aria-haspopup', 'dialog');
  btn.setAttribute('aria-expanded', 'false');
  btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-5 4v-4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zm3 6.5a1.5 1.5 0 1 0 0 .01zm5 0a1.5 1.5 0 1 0 0 .01zm5 0a1.5 1.5 0 1 0 0 .01z"/></svg>';
  btn.addEventListener('click', toggle, { once: false });
  (d.body ? Promise.resolve() : new Promise(function (r) { d.addEventListener('DOMContentLoaded', r); }))
    .then(function () {
      // A page can ship a static contact dock (links work without JS). Its Chat button replaces the floating one.
      var dockChat = d.querySelector('.mws-dock-chat');
      if (dockChat) { btn = dockChat; btn.hidden = false; btn.addEventListener('click', toggle); }
      else d.body.appendChild(btn);
      watchClearance();
    });

  var panel, log, input, form, sendBtn, opened = false, busy = false, built = null;
  var history = [], lead = { sent: false, name: '', phone: '', email: '' };
  var misses = 0, dismissedAt = -1, card = null, talk, body;

  function toggle() { opened ? close() : open(); }

  function open() {
    applyClearance();
    (built || (built = build())).then(function () {
      opened = true;
      panel.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      d.addEventListener('keydown', onKey, true);
      input.focus();
    });
  }

  function close() {
    if (!panel) return;
    opened = false;
    panel.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
    d.removeEventListener('keydown', onKey, true);
    btn.focus();
  }

  // First click only: optional JSON config, then styles, panel DOM and listeners.
  function build() {
    var load = cfg.config
      ? fetch(cfg.config, { credentials: 'same-origin' }).then(function (r) { return r.ok ? r.json() : {}; })
          .catch(function () { return {}; })
      : Promise.resolve({});
    return load.then(function (extra) {
      cfg = merge(extra || {});
      var a = cfg.accent, c = '.' + P;
      var s = d.createElement('style');
      s.id = P + '-css';
      s.textContent = [
        lift('', ' + 64px'),
        c + '{position:fixed;' + side + ':16px;z-index:2147483001;width:min(370px,calc(100vw - 32px));height:min(700px,88vh,calc(100vh - ' + cfg.bottom + ' - 64px - var(' + topProp + ',8px)));height:min(700px,88dvh,calc(100dvh - ' + cfg.bottom + ' - 64px - var(' + topProp + ',8px)));display:flex;flex-direction:column;background:#fff;color:#1b1b1b;border-radius:14px;box-shadow:0 12px 40px rgba(0,0,0,.28);font:16px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;overflow:hidden;animation:' + P + '-in .18s ease-out}',
        c + '[hidden],' + c + ' [hidden]{display:none!important}',
        '@keyframes ' + P + '-in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}',
        '@media (prefers-reduced-motion:reduce){' + c + '{animation:none}}',
        c + ' *{box-sizing:border-box}',
        c + '-head{display:flex;align-items:center;gap:8px;padding:10px 14px;background:' + a + ';color:#fff}',
        c + '-ht{flex:1;min-width:0}',
        c + '-head h2{margin:0;font-size:16px;line-height:1.3;font-weight:600;color:#fff;font-family:inherit}',
        c + '-sub{margin:1px 0 0;font-size:12px;line-height:1.3;color:#fff}',
        c + '-x{background:transparent;border:0;color:#fff;font-size:26px;line-height:1;width:44px;height:44px;margin:-8px -8px -8px 0;cursor:pointer;border-radius:8px}',
        c + '-x:focus-visible,' + c + '-send:focus-visible,' + c + '-link:focus-visible{outline:3px solid #1b1b1b;outline-offset:2px}',
        c + '-note{margin:0;padding:6px 14px;font-size:13px;background:#f3f3f3;color:#3d3d3d;border-bottom:1px solid #e2e2e2}',
        c + '-body{flex:1;overflow-y:auto;padding:12px 14px;overscroll-behavior:contain}',
        c + '-log{display:flex;flex-direction:column;gap:8px}',
        c + '-m{max-width:92%;padding:7px 12px;font-size:15px;line-height:1.4;border-radius:12px;white-space:pre-wrap;overflow-wrap:anywhere;margin:0}',
        c + '-m{display:flow-root}',
        c + '-t{float:right;margin:3px 0 -3px 10px;font-size:11px;line-height:1.5;color:#595959}',
        c + '-me .' + P + '-t{color:#fff}',
        c + '-typing{align-self:flex-start;display:flex;align-items:center;gap:8px;margin:0;padding:8px 12px;border-radius:12px 12px 12px 4px;background:#f0f0f0;color:#3d3d3d;font-size:14px}',
        c + '-dots{display:inline-flex;gap:4px}',
        c + '-dots i{width:6px;height:6px;border-radius:50%;background:#595959;animation:' + P + '-b 1.2s infinite ease-in-out both}',
        c + '-dots i:nth-child(2){animation-delay:.2s}',
        c + '-dots i:nth-child(3){animation-delay:.4s}',
        '@keyframes ' + P + '-b{0%,80%,100%{opacity:.25}40%{opacity:1}}',
        '@media (prefers-reduced-motion:reduce){' + c + '-dots i{animation:none;opacity:.7}}',
        c + '-bot{align-self:flex-start;background:#f0f0f0;color:#1b1b1b;border-bottom-left-radius:4px}',
        c + '-a{color:inherit;text-decoration:underline;font-weight:600}',
        c + '-a:focus-visible{outline:2px solid #1b1b1b;outline-offset:2px}',
        c + '-me{align-self:flex-end;background:' + a + ';color:#fff;border-bottom-right-radius:4px}',
        c + '-card{display:block;gap:0;margin:8px 0 2px;padding:8px 10px 10px;border:1px solid #c9c9c9;border-radius:12px;background:#fafafa}',
        c + '-card h3{margin:0 0 1px;padding:1px 2px;font-size:15px;line-height:1.25;font-family:inherit;color:#1b1b1b}',
        c + '-card p{margin:0 0 4px;font-size:13px;line-height:1.3;color:#3d3d3d}',
        c + '-grid{display:grid;grid-template-columns:1fr 1fr;gap:0 8px}',
        c + '-grid>div{min-width:0}',
        c + '-grid>.' + P + '-wide{grid-column:1/-1}',
        c + '-card label{display:block;font-size:13px;font-weight:600;line-height:1.25;margin:5px 0 2px;color:#1b1b1b}',
        c + '-card label span{font-weight:400;color:#4a4a4a}',
        c + '-card input,' + c + '-card textarea{display:block;margin:0;max-width:100%;width:100%;font:inherit;font-size:16px;line-height:1.25;height:36px;min-height:0;padding:5px 9px;border:1px solid #767676;border-radius:8px;color:#1b1b1b;background:#fff;box-shadow:none}',
        c + '-card textarea{height:36px;min-height:36px;max-height:120px;resize:vertical}',
        c + '-card [aria-invalid="true"]{border-color:#b00020;border-width:2px}',
        c + '-card input:focus,' + c + '-card textarea:focus,' + c + '-form input:focus{outline:2px solid ' + a + ';outline-offset:1px}',
        c + '-hint{display:block;font-size:12px;line-height:1.3;color:#4a4a4a;margin-top:2px}',
        c + '-err{color:#b00020!important;font-weight:600;font-size:13px!important;margin:6px 0 0!important}',
        c + '-consent{font-size:12px!important;line-height:1.3!important;margin:4px 0 0!important}',
        c + '-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:6px}',
        c + '-row .' + P + '-send{min-height:40px}',
        c + '-link{background:none;border:0;padding:6px 2px;min-height:32px;font:inherit;font-size:14px;color:#1b1b1b;text-decoration:underline;cursor:pointer}',
        c + '-talk{padding:2px 12px;border-top:1px solid #e2e2e2;text-align:right}',
        c + '-form{display:flex;gap:8px;padding:10px;border-top:1px solid #e2e2e2;margin:0}',
        c + '-form input{flex:1;min-width:0;font:inherit;font-size:16px;padding:10px 12px;border:1px solid #767676;border-radius:10px;color:#1b1b1b;background:#fff}',
        c + '-send{font:inherit;font-weight:600;padding:0 16px;min-height:44px;border:0;border-radius:10px;background:' + a + ';color:#fff;cursor:pointer}',
        c + '-send[disabled]{opacity:.6;cursor:default}',
        c + '-sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}',
        '@media (max-width:480px){' + c + '{' + side + ':0;bottom:calc(var(' + clearProp + ',' + low + ') + env(safe-area-inset-bottom,0px))!important;width:100vw;height:calc(100vh - var(' + clearProp + ',' + low + ') - env(safe-area-inset-bottom,0px) - var(' + topProp + ',12px));height:calc(100dvh - var(' + clearProp + ',' + low + ') - env(safe-area-inset-bottom,0px) - var(' + topProp + ',12px));border-radius:14px 14px 0 0}}',
        '@media print{' + c + '{display:none}}'
      ].join('');
      d.head.appendChild(s);

      panel = d.createElement('div');
      panel.className = P;
      panel.id = P + '-panel';
      panel.hidden = true;
      panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-modal', 'true');
      panel.setAttribute('aria-labelledby', P + '-title');
      panel.innerHTML =
        '<div class="' + P + '-head"><div class="' + P + '-ht"><h2 id="' + P + '-title"></h2>' +
        (demo ? '<p class="' + P + '-sub">Demo: sample replies, nothing is sent.</p>' : '') + '</div>' +
        '<button type="button" class="' + P + '-x" aria-label="Close chat">&times;</button></div>' +
        (cfg.notice ? '<p class="' + P + '-note ' + P + '-notice"></p>' : '') +
        '<div class="' + P + '-body" role="region" aria-label="Conversation" tabindex="0">' +
        '<div class="' + P + '-log" role="log" aria-live="polite" aria-relevant="additions"></div></div>' +
        '<div class="' + P + '-talk"><button type="button" class="' + P + '-link"></button></div>' +
        '<form class="' + P + '-form"><label class="' + P + '-sr" for="' + P + '-in">Type your message</label>' +
        '<input id="' + P + '-in" type="text" autocomplete="off" maxlength="500" placeholder="Type a question">' +
        '<button type="submit" class="' + P + '-send">Send</button></form>';
      var h2 = panel.querySelector('h2');
      h2.innerHTML = '<span class="' + P + '-sr">Chat with </span>';
      h2.appendChild(d.createTextNode(cfg.business));
      if (cfg.notice) panel.querySelector('.' + P + '-notice').textContent = cfg.notice;
      body = panel.querySelector('.' + P + '-body');
      log = panel.querySelector('.' + P + '-log');
      form = panel.querySelector('form');
      input = form.querySelector('input');
      sendBtn = panel.querySelector('.' + P + '-send');
      talk = panel.querySelector('.' + P + '-talk');
      talk.firstChild.textContent = cfg.talkLabel || 'Talk to a person';
      talk.firstChild.addEventListener('click', function () { showCard(true); });
      panel.querySelector('.' + P + '-x').addEventListener('click', close);
      form.addEventListener('submit', onSubmit);
      d.body.appendChild(panel);
      applyClearance();
      add('bot', cfg.greeting || ('Hi! Ask me anything about ' + cfg.business + '.'));
    });
  }

  function onKey(e) {
    if (!opened) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.key !== 'Tab') return;
    var f = [].filter.call(panel.querySelectorAll('button,input,textarea,a[href],[tabindex="0"]'), function (el) { return !el.disabled && !el.closest('[hidden]'); });
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1], cur = d.activeElement;
    if (!panel.contains(cur)) { e.preventDefault(); first.focus(); }
    else if (e.shiftKey && cur === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && cur === last) { e.preventDefault(); first.focus(); }
  }

  function add(who, text) {
    var p = d.createElement('p');
    p.className = P + '-m ' + P + '-' + who;
    if (who === 'me') { var sr = d.createElement('span'); sr.className = P + '-sr'; sr.textContent = 'You: '; p.appendChild(sr); }
    if (who === 'bot') linkify(p, text); else p.appendChild(d.createTextNode(text));
    var now = new Date(), tm = d.createElement('time');
    tm.className = P + '-t'; tm.setAttribute('aria-hidden', 'true'); tm.dateTime = now.toISOString();
    tm.textContent = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    p.appendChild(tm);
    log.appendChild(p);
    scroll();
  }
  // [label](href) in bot text becomes a link; only same-site relative hrefs are allowed.
  function linkify(p, text) {
    var re = /\[([^\]]{1,60})\]\((\.\/[^)\s]*|#[^)\s]*|[a-z0-9-]+\.html(?:#[^)\s]*)?)\)/gi, last = 0, m;
    while ((m = re.exec(text))) {
      p.appendChild(d.createTextNode(text.slice(last, m.index)));
      var a = d.createElement('a');
      a.href = m[2]; a.textContent = m[1]; a.className = P + '-a';
      a.addEventListener('click', function () { if (w.innerWidth <= 960) close(); });
      p.appendChild(a);
      last = re.lastIndex;
    }
    p.appendChild(d.createTextNode(text.slice(last)));
  }
  function scroll() { body.scrollTop = body.scrollHeight; }
  // "Assistant is typing" row while a reply is on its way. Not a message, so it never lands in the history.
  var typingEl = null;
  function typing(on) {
    if (!on) { if (typingEl && typingEl.parentNode) typingEl.parentNode.removeChild(typingEl); typingEl = null; return; }
    if (typingEl) return;
    typingEl = d.createElement('p');
    typingEl.className = P + '-typing';
    typingEl.innerHTML = '<span class="' + P + '-dots" aria-hidden="true"><i></i><i></i><i></i></span><span>Assistant is typing</span>';
    log.appendChild(typingEl);
    scroll();
  }

  function onSubmit(e) {
    e.preventDefault();
    var text = input.value.trim().slice(0, 500);
    if (!text || busy) return;
    input.value = '';
    add('me', text);
    history.push({ role: 'user', content: text });
    sniff(text);
    busy = true; sendBtn.disabled = true;
    typing(true);
    (demo ? demoReply(text) : liveReply()).then(function (r) {
      typing(false);
      history.push({ role: 'assistant', content: r.text });
      add('bot', r.text);
      busy = false; sendBtn.disabled = false;
      if (r.contact) { misses++; if (!lead.sent && (dismissedAt < 0 || misses - dismissedAt >= 2)) return showCard(false); }
      input.focus();
    });
  }

  // Inline contact card: shown when the bot can't answer, or from "Talk to a person".
  function field(id, label, type, extra) {
    return '<label for="' + P + '-c-' + id + '">' + label + '</label><input id="' + P + '-c-' + id + '" name="' + id + '" type="' + type + '" ' + (extra || '') + '>';
  }
  function showCard(manual) {
    if (lead.sent && !manual) return;
    if (card) { card.querySelector('input').focus({ preventScroll: true }); revealCard(manual); return; }
    var phoneOnly = !!cfg.phoneOnly;
    card = d.createElement('form');
    card.className = P + '-card';
    card.setAttribute('aria-labelledby', P + '-c-title');
    card.noValidate = true;
    card.innerHTML =
      '<h3 id="' + P + '-c-title" tabindex="-1"></h3><p class="' + P + '-c-intro"></p>' +
      '<div class="' + P + '-grid"><div>' + field('name', 'Name', 'text', 'autocomplete="name" maxlength="80" required aria-required="true"') + '</div>' +
      '<div>' + field('phone', 'Phone' + (phoneOnly ? '' : ' <span>(or email)</span>'), 'tel', 'autocomplete="tel" maxlength="25"' + (phoneOnly ? ' required aria-required="true"' : '')) + '</div>' +
      (phoneOnly ? '' : '<div class="' + P + '-wide">' + field('email', 'Email <span>(or phone)</span>', 'email', 'autocomplete="email" maxlength="120"') + '</div>') +
      '<div class="' + P + '-wide"><label for="' + P + '-c-note"><b class="' + P + '-c-notelabel"></b> <span>(optional)</span></label>' +
      '<textarea id="' + P + '-c-note" name="note" maxlength="300" rows="2" aria-describedby="' + P + '-c-hint"></textarea>' +
      '<span class="' + P + '-hint" id="' + P + '-c-hint"></span></div></div>' +
      '<p class="' + P + '-err" id="' + P + '-c-err" role="alert"></p>' +
      '<div class="' + P + '-row"><button type="submit" class="' + P + '-send">Send</button>' +
      '<button type="button" class="' + P + '-link ' + P + '-c-later">Not now</button></div>' +
      '<p class="' + P + '-consent"></p>';
    card.querySelector('h3').textContent = cfg.contactTitle || 'Leave your details';
    card.querySelector('.' + P + '-c-intro').textContent = cfg.contactIntro || ('Someone from ' + cfg.business + ' will get back to you.');
    card.querySelector('.' + P + '-c-notelabel').textContent = cfg.noteLabel || 'Short note';
    card.querySelector('.' + P + '-hint').textContent = cfg.noteHint || 'What can we help with? (300 characters max)';
    card.querySelector('.' + P + '-consent').textContent = cfg.consent || ('By sending, you agree that ' + cfg.business + ' may contact you about your question.');
    var err = card.querySelector('.' + P + '-err');
    err.hidden = true;
    var f = function (n) { return card.querySelector('[name="' + n + '"]'); };
    if (f('name') && lead.name) f('name').value = lead.name;
    if (f('phone') && lead.phone) f('phone').value = lead.phone;
    if (f('email') && lead.email) f('email').value = lead.email;
    card.querySelector('.' + P + '-c-later').addEventListener('click', function () { removeCard(); if (!manual) dismissedAt = misses; input.focus(); });
    card.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = { name: f('name').value.trim(), phone: f('phone').value.trim(), email: f('email') ? f('email').value.trim() : '', note: f('note').value.trim().slice(0, 300) };
      var bad = [], msg = [];
      [].forEach.call(card.querySelectorAll('input'), function (el) { el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); });
      if (!v.name) { bad.push('name'); msg.push('Please enter your name.'); }
      var digits = v.phone.replace(/\D/g, '');
      var phoneOk = digits.length >= 10 && digits.length <= 15, emailOk = /^[^\s@<>()]+@[^\s@<>()]+\.[a-z]{2,}$/i.test(v.email);
      if (phoneOnly) { if (!phoneOk) { bad.push('phone'); msg.push('Please enter a phone number with area code.'); } }
      else if (v.phone && !phoneOk) { bad.push('phone'); msg.push('Please check the phone number (include the area code).'); }
      else if (v.email && !emailOk) { bad.push('email'); msg.push('Please check the email address.'); }
      else if (!v.phone && !v.email) { bad.push('phone', 'email'); msg.push('Please enter a phone number or an email.'); }
      if (bad.length) {
        bad.forEach(function (n) { f(n).setAttribute('aria-invalid', 'true'); f(n).setAttribute('aria-describedby', P + '-c-err'); });
        err.textContent = msg.join(' '); err.hidden = false;
        f(bad[0]).focus();
        return;
      }
      err.hidden = true;
      var sb = card.querySelector('.' + P + '-send');
      sb.disabled = true; sb.textContent = 'Sending…';
      (demo ? new Promise(function (r) { setTimeout(function () { r({ ok: true }); }, 450); }) : postLead(v)).then(function (j) {
        if (!j.ok) {
          sb.disabled = false; sb.textContent = 'Send';
          err.textContent = j.error || 'Sorry, that did not send. Please call us instead.'; err.hidden = false;
          return;
        }
        lead.sent = true; lead.name = v.name;
        removeCard();
        talk.hidden = true;
        var t = (cfg.contactThanks || (demo ? 'Thanks{name}! This is a demo, so nothing was sent. On a live site, your details would go to the team by email.' : 'Thanks{name}! We got your details and will be in touch soon.'))
          .replace('{name}', v.name ? ', ' + v.name.split(' ')[0] : '');
        history.push({ role: 'assistant', content: t });
        add('bot', t);
        input.focus();
      });
    });
    talk.hidden = true;
    body.appendChild(card);
    revealCard(manual);
    card.querySelector('h3').focus({ preventScroll: true });
  }
  // Card sits in the message flow, below the reply that triggered it. Scroll to the bottom so the whole
  // card shows, but never past the top of that reply: it stays fully visible above the card.
  function revealCard(manual) {
    var bots = log.querySelectorAll('.' + P + '-bot'), bot = bots[bots.length - 1];
    var max = body.scrollHeight - body.clientHeight, to = max;
    if (!manual && bot) to = Math.min(max, body.scrollTop + bot.getBoundingClientRect().top - body.getBoundingClientRect().top - 8);
    body.scrollTop = Math.max(0, to);
  }
  function removeCard() { if (card) { card.parentNode.removeChild(card); card = null; } talk.hidden = lead.sent; }

  function postLead(v) {
    return fetch(cfg.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'lead', lead: v, messages: history.slice(-12), page: w.location.pathname })
    }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok && j.ok === true, error: j.error }; }); })
      .catch(function () { return { ok: false }; });
  }
  // Pull contact details out of what the visitor typed.
  var EMAIL = /[^\s@<>()]+@[^\s@<>()]+\.[a-z]{2,}/i;
  var PHONE = /(\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/;
  var NAME = /\b(?:my name is|this is|name's|name is)\s+([a-z][a-z'-]+(?:\s+[a-z][a-z'-]+)?)/i;
  var NAME2 = /\b(?:i am|i'm|im)\s+([a-z][a-z'-]+(?:\s+[a-z][a-z'-]+)?)/i;
  var INTENT = /\b(quote|estimate|appointment|appt|book|schedule|call ?back|call me|inspection|consult)/i;
  var NOT_NAME = /^(looking|worried|calling about|sorry|thinking|curious|hoping|needing|wanting|available|free|busy|done|ready|able|going|getting|interested|wondering|trying|calling|here|not|just|a|an|the|new|sick|having|in|at|on|so|very|good|fine|ok)\b/i;
  function sniff(t) {
    var m;
    if (!lead.email && (m = t.match(EMAIL))) lead.email = m[0];
    if (!lead.phone && (m = t.match(PHONE))) lead.phone = m[0];
    if (!lead.name && ((m = t.match(NAME)) || ((EMAIL.test(t) || PHONE.test(t)) && (m = t.match(NAME2)))) && !NOT_NAME.test(m[1])) lead.name = cap(m[1].replace(/\s+(and|my|at|phone|number|email)$/i, ''));
    if (!lead.name && (lead.phone || lead.email)) {
      var rest = t.replace(EMAIL, '').replace(PHONE, '').replace(/[,;:.!]/g, ' ').trim();
      if (/^[a-z][a-z'-]+(\s+[a-z][a-z'-]+)?$/i.test(rest) && !NOT_NAME.test(rest)) lead.name = cap(rest);
    }
  }
  function cap(x) { return x.replace(/\b\w/g, function (c) { return c.toUpperCase(); }); }
  function hasLead() { return !lead.sent && !!(lead.phone || (lead.email && !cfg.phoneOnly)) && !!(lead.name || history.some(function (h) { return h.role === 'user' && INTENT.test(h.content); })); }


  function liveReply() {
    var ctl = w.AbortController ? new AbortController() : null;
    var t = setTimeout(function () { ctl && ctl.abort(); }, 20000);
    return fetch(cfg.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: history.slice(-12), page: w.location.pathname, leadSent: lead.sent }),
      signal: ctl && ctl.signal
    }).then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function (j) {
        if (j.lead) lead.sent = true;
        return { text: j.reply || j.error || 'Sorry, chat is unavailable right now.', contact: !!j.needsContact || !j.reply };
      })
      .catch(function () { return { text: 'Sorry, chat is unavailable right now. Please call us instead.', contact: true }; })
      .then(function (x) { clearTimeout(t); return x; });
  }

  // github.io demos: canned answers, never calls the endpoint.
  // Order: safety (priority) > the specific item asked about > topic answers.
  // A named item that isn't in the config gets an honest "not listed" + contact card,
  // never a different item's answer.
  var ASK = /\b(how much|price|prices|pricing|cost|costs|charge|rates?|do you \w+|can i (get|order|buy)|is there|are there|any)\b|\$/;
  var PRICE = /\b(how much|price|prices|pricing|cost|costs|charge|rates?)\b|\$/;
  var STOP = ('a an the for of is are am be was it its this that these those what whats how much many does do did you your yours u ur i me my we us our to in on at by with and or about tell know want wanted need like would could can get got any some have has had sell make carry offer order buy price prices pricing cost costs charge rate rates please thanks thank hi hello hey there here today now one ones much more less per each just only also really very quick question give much big small large mini kind type sort') .split(' ');
  function hit(low, k) {
    var m = new RegExp('(^|[^a-z0-9])(' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')' + (k.length < 4 ? 's?($|[^a-z0-9])' : '')).exec(low);
    return m ? { at: m.index + m[1].length, len: k.length } : null;
  }
  // Quote the visitor's words only when the question is a plain "do you have X / how much is X"
  // and X is a short, clean noun phrase we know nothing about. Otherwise say it generically.
  var FRAME = /^(?:(?:hi|hey|hello)[,!]?\s+)?(?:do you (?:guys )?(?:have|sell|make|carry|offer|stock)|how much (?:is|are|for|does|do)|what(?:'s| is| are) the price (?:of|for)|price (?:of|for)|can i (?:get|order|buy)|is there|are there|got|any)\s+(?:an?|the|some|any|your)?\s*/;
  function cleanThing(low, known) {
    var q = low.replace(/[?.!]+\s*$/, '').trim();
    var m = FRAME.exec(q);
    if (!m) return '';
    var t = q.slice(m[0].length).replace(/\s+(?:cost|costs|here|too|today|please)$/, '').trim();
    var words = t.split(/\s+/);
    if (!t || words.length > 2 || !/^[a-z][a-z' -]*$/.test(t)) return '';
    if (words.some(function (wd) { return wd.length < 3 || STOP.indexOf(wd) !== -1 || (cfg.stop || []).indexOf(wd) !== -1 || known.some(function (k) { return k.indexOf(wd) !== -1 || wd.indexOf(k) === 0; }); })) return '';
    return t;
  }
  var YES = /^\s*(?:yes|yeah|yep|yup|sure|ok|okay|please|yes please|sure thing|sounds good|that works|let'?s do it|do it)\b[\s.!]*(?:please)?[\s.!]*$/;
  var NO = /^\s*(?:no|nope|nah|not now|no thanks|no thank you|maybe later|not right now|i'?m good|im good)\b[\s.!]*$/;
  var pending = null, lastQ = '';
  function demoReply(text) {
    var low = text.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/\u00e9/g, 'e');
    // Pending next-step question (offered at the end of the last answer): a bare yes/no answers it.
    var asked = pending; pending = null;
    // n = { q: short follow-up question (optional), y: reply to "yes", c: "yes" opens the contact card }.
    // The question is appended only to answers that do not already ask for contact.
    var done = function (t, c, n) {
      var q = '';
      if (n && !c) {
        if (/\?\s*$/.test(t)) pending = n;
        else if (n.q && n.q !== lastQ) { t += '\n' + n.q; q = n.q; pending = n; }
      }
      lastQ = q;
      return new Promise(function (res) { setTimeout(function () { res({ text: t, contact: !!c }); }, 450 + Math.min(t.length * 4, 500)); });
    };
    if (asked && (asked.y || asked.c) && YES.test(low)) return done(asked.c ? (cfg.leadAsk || 'Happy to help with that. Leave your name and a phone number or email below.') : asked.y, !!asked.c);
    if (asked && NO.test(low)) return done(cfg.noThanks || 'No problem. Ask me anything else about ' + cfg.business + '.');
    var pri = (cfg.answers || []).filter(function (qa) { return qa.priority && (qa.k || []).some(function (k) { return hit(low, k); }); })[0];
    if (pri) return done(pri.a);
    if (hasLead()) {
      lead.sent = true;
      if (card) removeCard();
      if (talk) talk.hidden = true;
      return done((cfg.leadThanks || 'Thanks{name}! On the live site, your details would go straight to the team by email.').replace('{name}', lead.name ? ', ' + lead.name : ''));
    }
    // 1. Items: every alias hit, then drop hits covered by a longer hit ("fruit tart" beats "tart").
    var hits = [];
    (cfg.items || []).forEach(function (it) { (it.k || []).forEach(function (k) { var h = hit(low, k); if (h) hits.push({ it: it, at: h.at, end: h.at + h.len }); }); });
    hits = hits.filter(function (h) { return !hits.some(function (o) { return o !== h && o.at <= h.at && o.end >= h.end && (o.end - o.at) > (h.end - h.at); }); });
    var items = [];
    hits.forEach(function (h) { if (items.indexOf(h.it) === -1) items.push(h.it); });
    if (items.length) {
      var wantsPrice = PRICE.test(low), contact = false;
      var parts = items.slice(0, 3).map(function (it) { if (wantsPrice && it.noPrice) { contact = true; return it.noPrice; } if (it.contact) contact = true; return it.a; });
      return done(parts.join(' '), contact, items.length === 1 ? (items[0].n || cfg.itemNext) : null);
    }
    // 2. Topics: generic words count for little, specific nouns for more.
    var generic = cfg.generic || ['how much', 'price', 'prices', 'cost', 'menu', 'when', 'where', 'call', 'phone', 'contact', 'open', 'today'];
    var best = null, score = 0, specific = false;
    (cfg.answers || []).forEach(function (qa) {
      if (qa.priority) return;
      var sc = 0, sp = false;
      (qa.k || []).forEach(function (k) { if (hit(low, k)) { if (generic.indexOf(k) !== -1) sc += 0.5; else { sc += k.length > 4 ? 2 : 1; sp = true; } } });
      if (sc > score) { score = sc; best = qa; specific = sp; }
    });
    // 3. Asked about a thing we have nothing on? Say so, offer the card.
    var known = [];
    (cfg.answers || []).concat(cfg.items || []).forEach(function (qa) { (qa.k || []).forEach(function (k) { if (hit(low, k)) known.push(k); }); });
    var rest = low.replace(/[^a-z0-9' -]/g, ' ').split(/\s+/).filter(function (wd) {
      return wd.length > 2 && STOP.indexOf(wd) === -1 && (cfg.stop || []).indexOf(wd) === -1 && !known.some(function (k) { return k.indexOf(wd) !== -1 || wd.indexOf(k) === 0; });
    });
    if (INTENT.test(text) && score < 2) return done(cfg.leadAsk || 'Happy to help with that. Leave your name and a phone number or email below.', true);
    if (ASK.test(low) && !specific && rest.length) {
      var thing = cleanThing(low, known);
      return done(thing ? (cfg.noItem || 'I don\'t see "{thing}" on this site. Leave your details below and the team can answer it.').replace('{thing}', thing)
        : (cfg.noItemGeneric || 'I don\'t see that on this site, but the team can answer it. Leave your details below.'), true);
    }
    if (best) return done(best.a, best.contact, best.n);
    return done(cfg.fallback || 'I\'m not sure about that one. Leave your details below and someone will get back to you.', true);
  }
})();
