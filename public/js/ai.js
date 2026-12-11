/* AISA AI assistant (site widget) */
(function () {
'use strict';
const R = document.getElementById('axw'); if (!R) return;
const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
const CFG = JSON.parse((document.getElementById('axwCfg') || {}).textContent || '{}');
const OV = $('#axwOv'), RES = $('#axwRes'), IN = $('#axwIn');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mobile = () => matchMedia('(max-width:760px)').matches;
const KEY = 'aisaAI';
let st = { session: '', msgs: [] };
try { st = Object.assign(st, JSON.parse(sessionStorage.getItem(KEY) || '{}')); } catch (e) { /* private mode */ }
if (!st.session) st.session = Math.random().toString(36).slice(2) + Date.now().toString(36);
const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify({ session: st.session, msgs: st.msgs.slice(-20) })); } catch (e) { /* ignore */ } };
let busy = false, turn = null;

/* interface words in the visitor's language (the answer itself always comes in their language from the AI) */
const I18N = {
  en: { whatsapp: "Continue on WhatsApp", wa_q: "Prefer to talk to a person?", wa_b: "Continue live on WhatsApp", wa_sub: "Live chat with our team", wamsg: "Hello AISA! I was chatting with the website assistant and would like to continue with a person.", wamy: "My question:", asked: 'You asked', apply: 'Apply online →', visit: 'Book a campus visit', call: 'Call us', contact: 'Contact us', events: 'See events', levels: 'Explore levels', up: 'Helpful', down: 'Not helpful', limit: "You've reached today's question limit. Please contact our admissions team — we're happy to help.", many: 'Too many questions in a short time — please wait a moment and try again.', fail: "Sorry, I can't answer right now.", callus: 'Please call us on ' },
  tr: { whatsapp: "WhatsApp'tan devam et", wa_q: "Bir kişiyle konuşmak ister misiniz?", wa_b: "WhatsApp'tan canlı devam et", wa_sub: "Ekibimizle canlı görüşme", wamsg: "Merhaba AISA! Web sitesindeki asistanla konuşuyordum, bir yetkiliyle devam etmek istiyorum.", wamy: "Sorum:", asked: 'Sorunuz', apply: 'Online başvur →', visit: 'Kampüs ziyareti planla', call: 'Bizi arayın', contact: 'Bize ulaşın', events: 'Etkinlikleri gör', levels: 'Kademeleri incele', up: 'Faydalı', down: 'Faydalı değil', limit: 'Bugünkü soru sınırına ulaştınız. Lütfen kabul ekibimizle iletişime geçin — memnuniyetle yardımcı oluruz.', many: 'Kısa sürede çok fazla soru geldi — lütfen biraz bekleyip tekrar deneyin.', fail: 'Üzgünüz, şu anda cevap veremiyorum.', callus: 'Lütfen bizi arayın: ' },
  ru: { whatsapp: "Продолжить в WhatsApp", wa_q: "Хотите поговорить с человеком?", wa_b: "Продолжить в WhatsApp", wa_sub: "Живой чат с нашей командой", wamsg: "Здравствуйте, AISA! Я общался(ась) с ассистентом на сайте и хотел(а) бы продолжить с сотрудником.", wamy: "Мой вопрос:", asked: 'Ваш вопрос', apply: 'Подать заявку →', visit: 'Записаться на визит', call: 'Позвонить нам', contact: 'Связаться с нами', events: 'Мероприятия', levels: 'Ступени обучения', up: 'Полезно', down: 'Не помогло', limit: 'Вы достигли дневного лимита вопросов. Пожалуйста, свяжитесь с нашей приёмной комиссией — мы с радостью поможем.', many: 'Слишком много вопросов за короткое время — подождите немного и попробуйте снова.', fail: 'Извините, сейчас я не могу ответить.', callus: 'Позвоните нам: ' },
  uk: { whatsapp: "Продовжити у WhatsApp", wa_q: "Бажаєте поговорити з людиною?", wa_b: "Продовжити у WhatsApp", wa_sub: "Живий чат з нашою командою", wamsg: "Вітаю, AISA! Я спілкувався(лась) з асистентом на сайті й хотів(ла) би продовжити з працівником.", wamy: "Моє питання:", asked: 'Ваше питання', apply: 'Подати заявку →', visit: 'Записатися на візит', call: 'Зателефонувати', contact: "Зв'язатися з нами", events: 'Події', levels: 'Рівні навчання', up: 'Корисно', down: 'Не допомогло', limit: 'Ви досягли денного ліміту запитань. Будь ласка, зверніться до нашої приймальної комісії — ми з радістю допоможемо.', many: 'Забагато запитань за короткий час — зачекайте трохи й спробуйте знову.', fail: 'Вибачте, зараз я не можу відповісти.', callus: 'Зателефонуйте нам: ' },
  de: { whatsapp: "Weiter auf WhatsApp", wa_q: "Lieber mit einem Menschen sprechen?", wa_b: "Live auf WhatsApp weiterchatten", wa_sub: "Live-Chat mit unserem Team", wamsg: "Hallo AISA! Ich habe mit dem Website-Assistenten gechattet und würde gern mit einer Person weitersprechen.", wamy: "Meine Frage:", asked: 'Ihre Frage', apply: 'Online bewerben →', visit: 'Schulbesuch buchen', call: 'Rufen Sie uns an', contact: 'Kontakt', events: 'Veranstaltungen', levels: 'Schulstufen entdecken', up: 'Hilfreich', down: 'Nicht hilfreich', limit: 'Sie haben das heutige Fragenlimit erreicht. Bitte kontaktieren Sie unser Aufnahmeteam – wir helfen gern.', many: 'Zu viele Fragen in kurzer Zeit – bitte warten Sie einen Moment.', fail: 'Entschuldigung, ich kann gerade nicht antworten.', callus: 'Bitte rufen Sie uns an: ' },
  fr: { whatsapp: "Continuer sur WhatsApp", wa_q: "Vous préférez parler à quelqu'un ?", wa_b: "Continuer en direct sur WhatsApp", wa_sub: "Chat en direct avec notre équipe", wamsg: "Bonjour AISA ! J'échangeais avec l'assistant du site et j'aimerais continuer avec une personne.", wamy: "Ma question :", asked: 'Votre question', apply: 'Postuler en ligne →', visit: 'Réserver une visite', call: 'Nous appeler', contact: 'Nous contacter', events: 'Voir les événements', levels: 'Découvrir les niveaux', up: 'Utile', down: 'Pas utile', limit: "Vous avez atteint la limite de questions pour aujourd'hui. Contactez notre équipe d'admission — nous serons ravis de vous aider.", many: 'Trop de questions en peu de temps — veuillez patienter un instant.', fail: 'Désolé, je ne peux pas répondre pour le moment.', callus: 'Appelez-nous au ' },
  ar: { whatsapp: "المتابعة عبر واتساب", wa_q: "هل تفضّل التحدث مع شخص؟", wa_b: "تابع المحادثة مباشرة عبر واتساب", wa_sub: "محادثة مباشرة مع فريقنا", wamsg: "مرحباً AISA! كنت أتحدث مع مساعد الموقع وأود المتابعة مع أحد الموظفين.", wamy: "سؤالي:", asked: 'سؤالك', apply: 'قدّم طلبك الآن ←', visit: 'احجز زيارة للمدرسة', call: 'اتصل بنا', contact: 'تواصل معنا', events: 'الفعاليات', levels: 'المراحل الدراسية', up: 'مفيد', down: 'غير مفيد', limit: 'لقد وصلت إلى الحد اليومي للأسئلة. يرجى التواصل مع فريق القبول — يسعدنا مساعدتك.', many: 'أسئلة كثيرة في وقت قصير — يرجى الانتظار قليلاً ثم المحاولة مجدداً.', fail: 'عذراً، لا أستطيع الإجابة الآن.', callus: 'يرجى الاتصال بنا على ' },
  fa: { whatsapp: "ادامه در واتساپ", wa_q: "ترجیح می‌دهید با یک نفر صحبت کنید؟", wa_b: "ادامهٔ گفتگوی زنده در واتساپ", wa_sub: "گفتگوی زنده با تیم ما", wamsg: "سلام AISA! با دستیار وب‌سایت گفتگو می‌کردم و می‌خواهم با یک نفر ادامه دهم.", wamy: "پرسش من:", asked: 'پرسش شما', apply: 'ثبت‌نام آنلاین ←', visit: 'رزرو بازدید از مدرسه', call: 'با ما تماس بگیرید', contact: 'ارتباط با ما', events: 'رویدادها', levels: 'مقاطع تحصیلی', up: 'مفید', down: 'مفید نبود', limit: 'به سقف روزانه پرسش‌ها رسیده‌اید. لطفاً با تیم پذیرش ما تماس بگیرید — با کمال میل کمک می‌کنیم.', many: 'پرسش‌های زیادی در زمان کوتاه — لطفاً کمی صبر کنید و دوباره تلاش کنید.', fail: 'متأسفم، الان نمی‌توانم پاسخ دهم.', callus: 'لطفاً با ما تماس بگیرید: ' },
};
const RTL = ['ar', 'fa', 'he', 'ur'];
const tl = l => I18N[l] || I18N.en;
function guess(q) {
  q = String(q || '');
  if (/[پچژگ]/.test(q)) return 'fa';
  if (/[\u0600-\u06FF]/.test(q)) return 'ar';
  if (/[\u0400-\u04FF]/.test(q)) return /[іїєґ]/i.test(q) ? 'uk' : 'ru';
  if (/[ğışİĞŞ]/.test(q) || /\b(mı|mi|mu|mü|var|nasıl|nedir|okul|okulu|kayıt|kayit|ücret|ucret|merhaba|servis|sınıf|sinif|hangi|kaç|kac|çocuğum|cocugum)\b/i.test(q)) return 'tr';
  if (/[äöüßÄÖÜ]/.test(q) || /\b(ich|ist|gibt|mein|kind|schule|wie|welche)\b/i.test(q)) return 'de';
  if (/\b(est|mon|enfant|école|quelle|pouvez|vous)\b/i.test(q)) return 'fr';
  return 'en';
}
const ACT = {
  apply: '/admissions', visit: '/contact?topic=visit', call: CFG.tel || '/contact', contact: '/contact', events: '/events', levels: '/#kademeler', whatsapp: CFG.wa ? 'https://wa.me/' + CFG.wa : '',
};
const WA_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 00-8.6 15.1L2 22l5-1.3A10 10 0 1012 2zm4.5 12.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 01-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 00-.7.3 3 3 0 00-.9 2.2 5.2 5.2 0 001.1 2.8 11.9 11.9 0 004.6 4c1.7.7 2.3.8 3.2.7a2.7 2.7 0 001.8-1.3 2.2 2.2 0 00.2-1.3c-.1-.1-.3-.2-.5-.3z"/></svg>';
let curLang = 'en';
function lastQ() { for (let i = st.msgs.length - 1; i >= 0; i--) if (st.msgs[i].role === 'user') return st.msgs[i].content; return ''; }
function lastId() { for (let i = st.msgs.length - 1; i >= 0; i--) if (st.msgs[i].id) return st.msgs[i].id; return null; }
function waHref() { const L = tl(curLang); const q = lastQ(); const text = (CFG.wa_text || L.wamsg) + (q ? '\n\n' + L.wamy + ' ' + q.slice(0, 400) : ''); return 'https://wa.me/' + CFG.wa + '?text=' + encodeURIComponent(text); }
function setLang(l) { curLang = l || 'en'; const L = tl(curLang); $$('.axw-lang [data-l]').forEach(e => e.classList.toggle('on', e.dataset.l === curLang)); $$('[data-wa-q]').forEach(e => { e.textContent = L.wa_q; }); $$('[data-wa-b]').forEach(e => { e.textContent = L.wa_b; }); const lv = $('.axw-live'); if (lv) lv.dir = RTL.includes(curLang) ? 'rtl' : ''; }
const SUG = (CFG.suggestions && CFG.suggestions.length ? CFG.suggestions : ['Which grade would my child join?', 'Is there a school bus?', 'Do you offer scholarships?']);

function format(t) {
  const lines = esc(t).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').split(/\n/);
  let html = '', list = false, para = [];
  const flush = () => { if (para.length) { html += '<p>' + para.join('<br>') + '</p>'; para = []; } };
  lines.forEach(l => {
    const m = l.match(/^\s*[-•*]\s+(.*)/);
    if (m) { flush(); if (!list) { html += '<ul>'; list = true; } html += '<li>' + m[1] + '</li>'; return; }
    if (list) { html += '</ul>'; list = false; }
    if (!l.trim()) flush(); else para.push(l);
  });
  flush(); if (list) html += '</ul>';
  return html.replace(/(^|[\s(])(\/(?:admissions|contact|events|news|our-school|academics|student-life|gallery|early-years|primary-school|middle-school|high-school)[\w\-?=#&]*)/g, '$1<a href="$2">$2</a>');
}
const SPK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.8 4.6L18.5 9l-4.7 1.6L12 15l-1.8-4.4L5.5 9l4.7-1.4z" fill="currentColor"/><path d="M18.5 15l.8 2 2 .8-2 .7-.8 2-.8-2-2-.7 2-.8z" fill="currentColor"/></svg>';
const IC_DOC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/></svg>';
const IC_CAL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>';
const IC_TEL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M22 16.9v3a2 2 0 01-2.2 2 19.8 19.8 0 01-8.6-3.1 19.5 19.5 0 01-6-6A19.8 19.8 0 012.1 4.2 2 2 0 014.1 2h3a2 2 0 012 1.7c.1.9.4 1.8.7 2.7a2 2 0 01-.5 2.1L8 9.8a16 16 0 006 6l1.3-1.3a2 2 0 012.1-.4c.9.3 1.8.6 2.7.7a2 2 0 011.7 2z"/></svg>';
const KC = ['#2F8FC4', '#B98A00', '#B0304E', '#2F8A3B', '#7D7062', '#2F8FC4'];
function hello() {
  const h = new Date().getHours(), g = h < 12 ? 'Good morning,' : h < 18 ? 'Good afternoon,' : 'Good evening,';
  return [g, CFG.welcome_title || 'How can we help?'];
}
let twT = null;
function typeHello() {
  const el = $('.axw-empty h3', RES); if (!el) return;
  const [a, b] = hello(), full = a.length + b.length; let i = 0; clearInterval(twT);
  const render = k => esc(a.slice(0, k)) + (k > a.length ? '<br><em>' + esc(b.slice(0, k - a.length)) + '</em>' : '') + '<span class="cur"></span>';
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) { el.innerHTML = render(full); return; }
  el.innerHTML = render(0); setTimeout(() => { twT = setInterval(() => { i++; el.innerHTML = render(i); if (i >= full) clearInterval(twT); }, 40); }, 450);
}
function empty() {
  turn = null;
  const third = CFG.wa
    ? `<a class="wa" href="https://wa.me/${esc(CFG.wa)}" target="_blank" rel="noopener" data-wa="tools"><span class="ic">${WA_SVG}</span><span><b>WhatsApp</b><small>Live chat</small></span></a>`
    : `<a class="wa" href="${esc(CFG.tel || '/contact')}"><span class="ic">${IC_TEL}</span><span><b>Call us</b><small>${esc(CFG.phone || 'Contact us')}</small></span></a>`;
  RES.innerHTML = `<div class="axw-empty"><div class="axw-st d2"><span class="axw-orb"><span class="h"></span>${SPK}</span><h3>${esc(hello()[0])}<br><em>${esc(hello()[1])}</em></h3><p class="sub">${esc(CFG.welcome_text || '')}</p></div>
    <div class="axw-acts3 axw-st d3"><a class="ap" href="/admissions" data-go="apply"><span class="ic">${IC_DOC}</span><span><b>Apply online</b><small>About 5 minutes</small></span><span class="ar">→</span></a>
    <a class="bk" href="/contact?topic=visit" data-go="visit"><span class="ic">${IC_CAL}</span><span><b>Book a visit</b><small>Meet us on campus</small></span></a>${third}</div>
    <div class="axw-pop axw-st d4"><h6>Popular questions</h6>${SUG.slice(0, 5).map((q, i) => `<button type="button" class="axw-try" style="--k:${KC[i]}"><em>0${i + 1}</em><span>${esc(q)}</span><s>→</s></button>`).join('')}</div></div>`;
  $$('.axw-try', RES).forEach(b => b.onclick = () => ask($('span', b).textContent));
}
function newTurn(q, lang) {
  const e = $('.axw-empty', RES); if (e) e.remove();
  const l = lang || guess(q);
  turn = document.createElement('div'); turn.className = 'axw-turn'; turn.lang = l; if (RTL.includes(l)) turn.dir = 'rtl';
  turn.innerHTML = `<div class="axw-q"><span class="ql">${esc(tl(l).asked)}</span><b dir="auto">${esc(q)}</b></div>`; RES.appendChild(turn); return turn;
}
function bubble(t) { const w = document.createElement('div'); w.className = 'axw-ar'; w.innerHTML = '<span class="av">' + SPK + '</span><div class="axw-a"></div>'; t.appendChild(w); return $('.axw-a', w); }
function human(t) {
  $$('.axw-human', RES).forEach(e => e.remove()); if (!CFG.wa || !t) return;
  const L = tl(curLang); const h = document.createElement('a'); h.className = 'axw-human'; h.href = 'https://wa.me/' + CFG.wa; h.target = '_blank'; h.rel = 'noopener'; h.dataset.wa = 'live';
  h.innerHTML = `<span class="wi">${WA_SVG}</span><span><b>${esc(L.wa_q)}</b><small>${esc(L.wa_b)}</small></span><span class="go">→</span>`; t.appendChild(h);
}
function answer(el, m) {
  const L = tl(m.lang); const t = el.closest('.axw-turn'); if (m.lang) setLang(m.lang);
  if (t && m.lang) { t.lang = m.lang; t.dir = RTL.includes(m.lang) ? 'rtl' : ''; const ql = $('.ql', t); if (ql) ql.textContent = L.asked; }
  el.className = 'axw-a'; el.innerHTML = format(m.content); if (t && !(m.actions || []).includes('whatsapp')) human(t);
  const acts = (m.actions || []).filter(a => ACT[a]);
  const row = document.createElement('div'); row.className = 'axw-acts';
  row.innerHTML = acts.map(a => a === 'whatsapp' ? `<a class="wa" href="${esc(ACT.whatsapp)}" target="_blank" rel="noopener" data-wa="answer">${WA_SVG}${esc(L.whatsapp || I18N.en.whatsapp)}</a>` : `<a href="${esc(ACT[a])}" data-act="${a}">${esc(L[a] || I18N.en[a])}</a>`).join('') + (m.id ? `<span class="axw-rate"><button type="button" data-v="1" aria-label="${esc(L.up)}" title="${esc(L.up)}" class="${m.rating === 1 ? 'on' : ''}">👍</button><button type="button" data-v="-1" aria-label="${esc(L.down)}" title="${esc(L.down)}" class="${m.rating === -1 ? 'on' : ''}">👎</button></span>` : '');
  el.appendChild(row);
  $$('[data-act]', row).forEach(a => a.addEventListener('click', () => { if (m.id) fetch('/api/ai/event', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: m.id, action: a.dataset.act, session: st.session }) }).catch(() => {}); }));
  $$('.axw-rate button', row).forEach(b => b.onclick = () => { m.rating = +b.dataset.v; save(); $$('.axw-rate button', row).forEach(x => x.classList.toggle('on', x === b)); post('/api/ai/rate', { id: m.id, value: m.rating, session: st.session }).catch(() => {}); });
}
const scroll = () => requestAnimationFrame(() => { if (turn) RES.scrollTop = turn.offsetTop - 12 > RES.scrollTop ? turn.offsetTop - 12 : RES.scrollHeight; });
function post(url, body) { return fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json().then(j => Object.assign({ status: r.status }, j))); }
async function ask(q) {
  q = String(q || '').trim(); if (!q || busy) return;
  busy = true; IN.value = ''; if (mobile()) IN.blur();
  const t = newTurn(q); const a = bubble(t); a.innerHTML = '<span class="axw-typing"><i></i><i></i><i></i></span>'; scroll();
  st.msgs.push({ role: 'user', content: q });
  try {
    const r = await post('/api/ai/chat', { messages: st.msgs.map(m => ({ role: m.role, content: m.content })), session: st.session, source: mobile() ? 'mobile' : 'site', page: location.pathname + location.search });
    if (!r.ok) throw r;
    const m = { role: 'assistant', content: r.answer || '…', actions: r.actions || [], id: r.id || null, lang: r.lang || guess(q) };
    st.msgs.push(m); answer(a, m);
  } catch (e) {
    st.msgs.pop();
    a.className = 'axw-a err';
    const L = tl(guess(q));
    a.textContent = e && e.error === 'limit' ? L.limit : e && e.status === 429 ? L.many : L.fail + (CFG.phone ? ' ' + L.callus + CFG.phone + '.' : '');
  }
  save(); busy = false; scroll();
}
function restore() {
  if (!st.msgs.length) return empty();
  RES.innerHTML = ''; let t = null;
  st.msgs.forEach((m, i) => { if (m.role === 'user') t = newTurn(m.content, (st.msgs[i + 1] || {}).lang); else if (t) { answer(bubble(t), m); } });
  RES.scrollTop = RES.scrollHeight;
}
function open(o) {
  OV.classList.toggle('on', o); document.body.classList.toggle('axw-open', o);
  document.documentElement.style.overflow = o ? 'hidden' : '';
  if (o && $('.axw-empty', RES)) typeHello();
  if (o && !mobile()) setTimeout(() => IN.focus(), 650);
}
/* WhatsApp live chat: fill in the message with the last question, then count the click */
document.addEventListener('click', e => {
  const a = e.target.closest('[data-wa]'); if (!a || !CFG.wa) return;
  a.href = waHref();
  fetch('/api/ai/event', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'whatsapp', id: lastId(), session: st.session, place: a.dataset.wa, page: location.pathname, lang: curLang, source: mobile() ? 'mobile' : 'site' }) }).catch(() => {});
}, true);
/* start-screen buttons are counted like the answer action links */
document.addEventListener('click', e => { const a = e.target.closest('[data-go]'); if (a) fetch('/api/ai/event', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: a.dataset.go, session: st.session, place: 'tools' }) }).catch(() => {}); }, true);
/* wiring */
restore(); { const la = st.msgs.slice().reverse().find(m => m.lang); setLang(la ? la.lang : 'en'); }
$$('[data-axw-open]').forEach(b => b.addEventListener('click', () => open(true)));
$$('[data-axw-close]').forEach(b => b.addEventListener('click', () => open(false)));
OV.addEventListener('click', e => { if (e.target === OV) open(false); });
$('#axwF').addEventListener('submit', e => { e.preventDefault(); ask(IN.value); });
document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); open(true); } if (e.key === 'Escape' && OV.classList.contains('on')) open(false); });
/* voice input (Chrome / Safari) */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition, mic = $('#axwMic');
if (SR && mic) {
  mic.hidden = false; let rec = null;
  mic.onclick = () => {
    if (rec) { rec.stop(); return; }
    rec = new SR(); rec.lang = navigator.language || 'en-GB'; rec.interimResults = true; mic.classList.add('on'); IN.placeholder = 'Listening…';
    rec.onresult = e => { IN.value = [...e.results].map(r => r[0].transcript).join(''); if (e.results[e.results.length - 1].isFinal) { rec.stop(); ask(IN.value); } };
    rec.onend = () => { mic.classList.remove('on'); IN.placeholder = 'Ask anything…'; rec = null; }; rec.onerror = rec.onend; rec.start();
  };
}
})();
