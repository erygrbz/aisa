/* Shared behaviour for every page: header, mobile menu, video modal, footer "top" link. */
(function () {
  'use strict';
  var q = function (s, r) { return (r || document).querySelector(s); };
  var qa = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* page data injected by the server */
  var pdEl = document.getElementById('pd');
  window.PD = pdEl ? JSON.parse(pdEl.textContent) : {};

  window.AISA = window.AISA || {};
  AISA.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  /* *word* -> <em>word</em>, new line -> <br> (same rule as the server) */
  AISA.em = function (s) { return AISA.esc(s).replace(/\*([^*]+)\*/g, '<em>$1</em>').replace(/\r?\n/g, '<br>'); };
  AISA.img = function (src, alt) { return src ? '<img class="fill" src="' + AISA.esc(src) + '" alt="' + AISA.esc(alt || '') + '" loading="lazy">' : ''; };

  /* ---------- header ---------- */
  var nav = q('#nav');
  if (nav && document.body.classList.contains('home')) {
    var onS = function () { nav.classList.toggle('solid', window.scrollY > 60); };
    addEventListener('scroll', onS, { passive: true }); onS();
  }
  /* mobile: contact sheet, rotating AI questions, close the menu before the assistant opens */
  var mcs = q('#mcs'), mcsOv = q('#mcsOv'), mbnCt = q('#mbnCt');
  function sheet(o) { if (!mcs) return; mcs.classList.toggle('on', o); mcsOv.classList.toggle('on', o); }
  if (mbnCt) mbnCt.addEventListener('click', function () { sheet(true); });
  if (mcsOv) mcsOv.addEventListener('click', function () { sheet(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') sheet(false); });
  qa('[data-mclose]').forEach(function (b) { b.addEventListener('click', function () { var m = q('#mnav'); if (m) m.classList.remove('open'); }); });
  var mq = q('#mbnQ'), ms = q('#mbnS'), qs = [];
  try { qs = ms ? JSON.parse(ms.textContent) : []; } catch (e) {}
  if (mq && qs.length > 1 && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
    var qi = 0; setInterval(function () { mq.classList.add('out'); setTimeout(function () { qi = (qi + 1) % qs.length; mq.textContent = qs[qi]; mq.classList.remove('out'); }, 350); }, 3400);
  }
  var mnav = q('#mnav'), burger = q('#burger');
  function closeMenu() { if (mnav) mnav.classList.remove('open'); if (burger) burger.setAttribute('aria-expanded', 'false'); }
  if (burger && mnav) {
    burger.addEventListener('click', function () { mnav.classList.add('open'); burger.setAttribute('aria-expanded', 'true'); });
    q('#mx').addEventListener('click', closeMenu);
    qa('#mnav a').forEach(function (a) { a.addEventListener('click', closeMenu); });
  }
  qa('.hd-menu>li').forEach(function (li) {
    var a = li.querySelector(':scope>a');
    if (!li.querySelector('.hd-mega,.hd-dd')) return;
    a.addEventListener('click', function (e) {
      if (matchMedia('(hover:hover)').matches) return;
      e.preventDefault();
      var o = li.classList.contains('open');
      qa('.hd-menu>li').forEach(function (x) { x.classList.remove('open'); });
      if (!o) li.classList.add('open');
    });
  });
  qa('.hd-mega a,.hd-dd a').forEach(function (a) {
    a.addEventListener('click', function () { qa('.hd-menu>li').forEach(function (x) { x.classList.remove('open'); }); a.blur(); });
  });
  document.addEventListener('click', function (e) { if (!e.target.closest('.hd-menu')) qa('.hd-menu>li').forEach(function (x) { x.classList.remove('open'); }); });
  var acc = q('#hdAcc');
  if (acc) acc.addEventListener('click', function () { acc.classList.toggle('open'); acc.nextElementSibling.classList.toggle('open'); });

  /* ---------- video modal ---------- */
  var vm = q('#vmx'), vf = q('#vmxF'), vertical = false;
  function embed(u) {
    vertical = false;
    u = String(u || '').trim();
    var m = u.match(/(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/|live\/|v\/)|youtu\.be\/)([\w-]{11})/i);
    if (m) { vertical = /\/shorts\//i.test(u); return '<iframe src="https://www.youtube-nocookie.com/embed/' + m[1] + '?autoplay=1&rel=0&playsinline=1" title="YouTube" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen></iframe>'; }
    m = u.match(/vimeo\.com\/(?:video\/)?(\d+)/);
    if (m) return '<iframe src="https://player.vimeo.com/video/' + m[1] + '?autoplay=1" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>';
    if (u) return '<video src="' + AISA.esc(u) + '" controls autoplay playsinline></video>';
    return '';
  }
  AISA.openVideo = function (u, title) {
    if (!vm) return;
    var h = embed(u);
    vf.classList.toggle('v', vertical);
    vf.innerHTML = h || '<div class="soon"><b>' + AISA.esc(title || '') + '</b><span>This video will be available soon.</span></div>';
    vm.hidden = false; requestAnimationFrame(function () { vm.classList.add('open'); });
    document.body.style.overflow = 'hidden';
  };
  AISA.closeVideo = function () {
    if (!vm || vm.hidden) return;
    vm.classList.remove('open'); vf.innerHTML = ''; document.body.style.overflow = '';
    setTimeout(function () { vm.hidden = true; }, 250);
  };
  document.addEventListener('click', function (e) {
    var v = e.target.closest('[data-video]');
    if (v) { e.preventDefault(); AISA.openVideo(v.getAttribute('data-video'), v.getAttribute('data-vtitle')); return; }
    if (e.target.closest('[data-vclose]') || e.target === vm) AISA.closeVideo();
  });
  addEventListener('keydown', function (e) { if (e.key === 'Escape') { AISA.closeVideo(); closeMenu(); } });

  /* ---------- misc ---------- */
  var top = q('#ftxTop');
  if (top) top.addEventListener('click', function (e) { e.preventDefault(); scrollTo({ top: 0, behavior: 'smooth' }); });
  document.addEventListener('click', function (e) { var a = e.target.closest('a[href="#"]'); if (a) e.preventDefault(); });

  /* POST JSON / FormData to the API; resolves with the JSON answer */
  AISA.post = function (url, body) {
    var opts = { method: 'POST', headers: { Accept: 'application/json' }, credentials: 'same-origin' };
    if (body instanceof FormData) opts.body = body;
    else { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body); }
    return fetch(url, opts).then(function (r) { return r.json().catch(function () { return { ok: false, error: 'server' }; }); })
      .catch(function () { return { ok: false, error: 'network' }; });
  };
  AISA.formError = function (res) {
    if (res && res.error === 'rate') return 'Too many attempts — please wait a few minutes and try again.';
    if (res && res.error === 'network') return 'We could not reach the server. Please check your connection and try again.';
    if (res && res.error === 'invalid') return 'Please check the highlighted fields and try again.';
    return 'Something went wrong. Please try again, or call us.';
  };
})();
