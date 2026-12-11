'use strict';
/* Blog ("Guides"): the article is one pasted rich-text body. Everything else is derived from it:
   - table of contents from the H2 headings
   - reading time from the word count
   - an H2 called "In short" / "Key takeaways" / "Summary" → the highlighted summary box at the top
   - an H2 called "FAQ" / "Frequently asked questions" / "Questions parents ask" → accordion + FAQPage data
     (each H3 inside it is a question, the paragraphs after it are the answer; "Q:" / bold-line questions work too)
   - the first paragraph → excerpt (when no summary was written) */
const strip = s => String(s || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&rsquo;|&lsquo;/g, "'").replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();
const slugify = s => strip(s).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'section';

const SUMMARY = /^(in short|key takeaways?|summary|at a glance|tl;?dr|özet|kısaca|в двух словах|коротко)\b/i;
const FAQ = /^(faq|faqs|frequently asked questions?|questions (parents|families) ask|common questions|your questions|sık sorulan sorular|sss)\b/i;

function process(html) {
  html = String(html || '').replace(/<h1(\s[^>]*)?>/gi, '<h2>').replace(/<\/h1>/gi, '</h2>');
  /* split into: lead (before the first H2) and sections */
  const parts = html.split(/(<h2[^>]*>[\s\S]*?<\/h2>)/i);
  let lead = parts[0] || '';
  const sections = [];
  for (let i = 1; i < parts.length; i += 2) sections.push({ head: parts[i], title: strip(parts[i]), body: parts[i + 1] || '' });
  let takeaways = [], faq = [];
  const keep = [];
  sections.forEach(s => {
    if (SUMMARY.test(s.title) && !takeaways.length) {
      takeaways = (s.body.match(/<li[^>]*>[\s\S]*?<\/li>/gi) || []).map(x => x.replace(/^<li[^>]*>|<\/li>$/gi, '').trim()).filter(x => strip(x));
      if (!takeaways.length) takeaways = (s.body.match(/<p[^>]*>[\s\S]*?<\/p>/gi) || []).map(x => x.replace(/^<p[^>]*>|<\/p>$/gi, '').trim()).filter(x => strip(x));
      return;
    }
    if (FAQ.test(s.title) && !faq.length) { faq = parseFaq(s.body); if (faq.length) { s.faq = true; s.faqTitle = s.title; return; } }
    keep.push(s);
  });
  /* ids + table of contents */
  const used = {};
  const toc = [];
  let body = lead;
  keep.forEach(s => {
    let id = slugify(s.title); while (used[id]) id += '-2'; used[id] = 1;
    toc.push({ id, title: s.title.replace(/^\d+[.)]\s*/, '') });
    body += `<h2 id="${id}">${s.head.replace(/^<h2[^>]*>|<\/h2>$/gi, '')}</h2>` + s.body;
  });
  const faqTitle = (sections.find(s => s.faq) || {}).faqTitle || '';
  /* the first real paragraph is the lede */
  body = body.replace(/<p(\s[^>]*)?>(?!\s*(<br\s*\/?>)?\s*<\/p>)/i, '<p class="lede">');
  /* blank paragraphs from pasting */
  body = body.replace(/<p[^>]*>\s*(<br\s*\/?>\s*)*<\/p>/gi, '');
  const words = strip(html).split(' ').filter(Boolean).length;
  const firstP = (body.match(/<p class="lede">([\s\S]*?)<\/p>/i) || [])[1] || '';
  return { html: body, toc, takeaways, faq, faqTitle, words, minutes: Math.max(1, Math.round(words / 220)), firstText: strip(firstP) };
}

function parseFaq(body) {
  const out = [];
  /* H3 questions */
  const h3 = body.split(/(<h3[^>]*>[\s\S]*?<\/h3>)/i);
  if (h3.length > 2) {
    for (let i = 1; i < h3.length; i += 2) { const q = strip(h3[i]); const a = (h3[i + 1] || '').trim(); if (q && strip(a)) out.push({ q, a }); }
    return out;
  }
  /* paragraph questions: "Q: …" or a bold-only / question-mark paragraph followed by the answer */
  const ps = body.match(/<(p|ul|ol)[^>]*>[\s\S]*?<\/\1>/gi) || [];
  let cur = null;
  ps.forEach(p => {
    const t = strip(p);
    const isQ = /^(q|s|soru)\s*[:.]/i.test(t) || (/^<p[^>]*>\s*<(strong|b)>[\s\S]*<\/(strong|b)>\s*<\/p>$/i.test(p) && t.length < 200) || (/\?$/.test(t) && t.length < 200 && /^<p/i.test(p));
    if (isQ) { if (cur && cur.a) out.push(cur); cur = { q: t.replace(/^(q|s|soru)\s*[:.]\s*/i, ''), a: '' }; }
    else if (cur) cur.a += p.replace(/^(<p[^>]*>)\s*(a|c|cevap)\s*[:.]\s*/i, '$1');
  });
  if (cur && cur.a) out.push(cur);
  return out;
}

/* simple relevance search over title / summary / category / text */
function search(posts, q) {
  const words = String(q || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').split(/[^a-z0-9ğüşıöç]+/).filter(w => w.length > 2 && !STOP.has(w));
  if (!words.length) return posts;
  const norm = s => strip(s).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');
  return posts.map(p => {
    const T = norm(p.title), E = norm(p.excerpt) + ' ' + norm(p.category), B = norm(p.body);
    let sc = 0; words.forEach(w => { const st = w.length > 5 ? w.slice(0, -2) : w; if (T.includes(st)) sc += 5; if (E.includes(st)) sc += 2; if (B.includes(st)) sc += 1; });
    return { p, sc };
  }).filter(x => x.sc >= Math.min(4, words.length)).sort((a, b) => b.sc - a.sc).map(x => x.p);
}
const STOP = new Set(['the', 'and', 'for', 'are', 'what', 'why', 'how', 'should', 'can', 'does', 'will', 'with', 'from', 'that', 'this', 'your', 'you', 'our', 'into', 'about', 'when', 'which', 'who', 'have', 'has', 'mi', 'mı', 'ne', 'nasil', 'neden', 'icin', 'bir', 've']);

const COLORS = ['#53B8EA', '#E9B312', '#40A54A', '#8A1531', '#A99D90', '#6d5fa6', '#2f9e8f', '#D9465C'];
function topics(P, posts) {
  const list = (P.topics || []).filter(t => t && t.name);
  return list.map((t, i) => ({ name: t.name, color: t.color || COLORS[i % COLORS.length], slug: slugify(t.name), n: posts.filter(p => p.category === t.name).length }));
}

module.exports = { process, search, topics, strip, slugify };
