'use strict';
/* v1.23 — Blog ("Guides for AISA families"): page texts + three starter articles */
const PAGE = {
  seo: { title: 'Guides for families · AISA blog', description: 'Clear, practical guides for families: choosing an international school, learning in English, multicultural life and moving to Alanya.' },
  hero: { title: 'Guides for *AISA families*', lead: 'Clear, practical answers from our teachers and admissions team.', placeholder: 'What would you like to know? e.g. “English support”', search_btn: 'Search', popular_label: 'Popular:' },
  popular: [
    'Why should I choose an international school?',
    'What are the benefits of growing up in a multicultural school?',
    'How quickly will my child learn English?',
    'Is an international school right for my child?',
  ],
  topics: [
    { name: 'Choosing a school', color: '#53B8EA' },
    { name: 'International education', color: '#8A1531' },
    { name: 'Learning in English', color: '#E9B312' },
    { name: 'Life in Alanya', color: '#40A54A' },
    { name: 'Parenting', color: '#A99D90' },
    { name: 'University & careers', color: '#6d5fa6' },
  ],
  labels: { topics_title: 'Browse by topic', latest_title: 'Latest guides', all: 'All', more: 'Show more', empty: 'No guides found yet — ask us directly and we will answer.', articles: 'articles', min: 'min' },
  cta: { eyebrow: 'Still have questions?', title: 'Talk to our *admissions team*', text: 'Book a free campus visit — join a lesson, meet the teachers and ask anything.', button: 'Book a visit', url: '/admissions' },
  article: { toc_title: 'On this page', summary_title: 'In short', reviewed: 'Reviewed by AISA Admissions', ask_title: 'Have a question?', ask_text: 'Ask our admissions team on WhatsApp.', ask_btn: 'WhatsApp', related_title: 'Keep *reading*', share: 'Share', back: 'All guides' },
};

const POSTS = [
  {
    slug: 'why-choose-an-international-school', date: '2026-11-20', title: 'Why choose an international school? A guide for parents',
    category: 'Choosing a school', author: 'AISA Admissions Team', reviewed: true, featured: true,
    excerpt: 'What an international education really gives a child — and the questions to ask before you decide.',
    body: `<p>Choosing a school is one of the biggest decisions a family makes. More and more parents in Türkiye and around the world are asking the same question: is an international school the right choice for my child? This guide explains what an international education offers, who it suits, and what to look for when you visit.</p>
<h2>In short</h2>
<ul><li>An international school teaches a globally recognised curriculum in English, alongside classmates from many countries.</li><li>Children become confident, fluent communicators who are comfortable with different cultures.</li><li>The best way to decide is to visit, watch a real lesson and ask how the school supports new pupils.</li></ul>
<h2>What is an international school?</h2>
<p>An international school follows an internationally recognised curriculum — at AISA, an American curriculum — and teaches it in English. Classes usually bring together families from many nationalities, and teachers are trained to work with children from different backgrounds and with different first languages.</p>
<p>The focus is not only on what children learn, but on <strong>how</strong> they learn: asking questions, working on projects, presenting their ideas and thinking for themselves.</p>
<h2>Seven reasons families choose an international education</h2>
<ol><li><strong>Fluency in English that comes naturally.</strong> When English is the language of lessons, games and friendships, children don't just study it — they live in it.</li><li><strong>A curriculum that travels.</strong> An internationally recognised programme makes it easier to move between countries without starting again.</li><li><strong>Learning by thinking, not memorising.</strong> Inquiry and project-based learning build understanding that lasts.</li><li><strong>Friends from around the world.</strong> Growing up with classmates from many cultures builds empathy and an open mind.</li><li><strong>Confidence and communication.</strong> Regular presentations, debates and group work help children speak up with confidence.</li><li><strong>Small classes and personal attention.</strong> Teachers know each child well and notice early where they shine and where they need support.</li><li><strong>A wider choice of universities.</strong> A strong academic foundation in English opens doors to universities in Türkiye and abroad.</li></ol>
<blockquote>“We wanted our children to feel at home anywhere in the world. Here they learned that difference is something to be curious about.” — an AISA parent</blockquote>
<h2>Is an international school right for my child?</h2>
<p>International schools suit families who move between countries, families who plan for university abroad, and families who simply want their children to grow up bilingual and globally minded. Children do not need to speak English before they start: with the right support, most young children join in class within their first term.</p>
<h2>What to look for when you visit</h2>
<ul><li>Ask to watch a lesson at your child's age. Who is doing the talking — the teacher or the children?</li><li>Ask how new pupils are welcomed and how English support works in the first weeks.</li><li>Look at the clubs, sports and arts on offer — that is where friendships grow.</li><li>Ask how the school communicates with parents and shares progress.</li></ul>
<h2>Frequently asked questions</h2>
<h3>Does my child need to speak English before starting?</h3><p>No. Children who are new to English receive extra support, and most settle into lessons faster than parents expect.</p>
<h3>Can my child join in the middle of the school year?</h3><p>Often, yes — depending on available places. Our admissions team will explain the current situation for your child's grade.</p>
<h3>How do I find out about fees?</h3><p>Fees depend on the grade. Contact our admissions team or book a visit and we will share the current fees and payment options.</p>`,
  },
  {
    slug: 'benefits-of-growing-up-in-a-multicultural-school', date: '2026-11-16', title: 'Growing up in a multicultural school: 8 advantages for children',
    category: 'International education', author: 'AISA Admissions Team', reviewed: true,
    excerpt: 'Classmates from many countries shape how children think, communicate and see the world. Here is how.',
    body: `<p>Walk into a classroom at an international school and you might hear three or four languages before the bell rings. For children, sharing a classroom with friends from many countries is not just interesting — it shapes how they think, communicate and see the world for the rest of their lives.</p>
<h2>In short</h2>
<ul><li>A multicultural classroom builds empathy, curiosity and communication skills early.</li><li>Children learn to work with people who think differently — a skill every future employer values.</li><li>Many children leave school speaking more than one language with confidence.</li></ul>
<h2>1. Empathy becomes a habit</h2>
<p>When your best friend celebrates different holidays, eats different food at home and speaks another language with their parents, you learn very early that there is more than one "normal". Children in multicultural classrooms practise seeing the world through someone else's eyes every day.</p>
<h2>2. Curiosity instead of fear of difference</h2>
<p>Difference becomes something to ask about, not something to avoid. Children ask "how do you say that in your language?" and "what do you do on your holiday?" — and they listen to the answers.</p>
<h2>3. Stronger communication skills</h2>
<p>To be understood by friends with different first languages, children learn to explain clearly, listen carefully and use gestures, drawings and patience. These are the foundations of good communication at any age.</p>
<h2>4. Languages come naturally</h2>
<p>English is the shared language of the school, but children also pick up words and phrases from their friends' languages. Many leave school comfortable in two or more languages.</p>
<h2>5. Confidence in new situations</h2>
<p>Children who regularly welcome new classmates — and sometimes are the new classmate themselves — learn to adapt. Moving city, changing school or starting university abroad feels much less frightening.</p>
<h2>6. Better teamwork</h2>
<p>Project work in mixed groups teaches children that people solve problems in different ways — and that the best ideas often come from combining them.</p>
<h2>7. A wider view of the world</h2>
<p>History, geography and current events feel real when a classmate's family comes from the country you are studying. Lessons become conversations.</p>
<h2>8. Ready for a global future</h2>
<p>Universities and employers increasingly look for people who can work across cultures. Children who grow up in a multicultural school have been practising this since kindergarten.</p>
<blockquote>“My daughter's friends come from five different countries. She doesn't see borders — she sees friends.” — an AISA parent</blockquote>
<h2>FAQ</h2>
<h3>Will my child lose their own language and culture?</h3><p>No — a good international school celebrates every child's home culture. We encourage families to keep speaking their home language; strong home-language skills actually help children learn English.</p>
<h3>Is it hard for children to make friends when everyone is from somewhere different?</h3><p>Usually the opposite: almost everyone has been "the new child" at some point, so newcomers are welcomed quickly.</p>`,
  },
  {
    slug: 'child-does-not-speak-english-first-90-days', date: '2026-11-10', title: 'Your child doesn\'t speak English yet? The first 90 days',
    category: 'Learning in English', author: 'AISA Admissions Team', reviewed: true,
    excerpt: 'What settling in really looks like, week by week — and simple ways to help at home.',
    body: `<p>"My child doesn't speak any English — will they cope?" It is the question we hear most often from families. The honest answer: children are remarkably good at this. Here is what the first three months usually look like, and how you can help.</p>
<h2>In short</h2>
<ul><li>The first weeks are a "listening period": children understand far more than they say.</li><li>Most young children join in everyday classroom talk within their first term.</li><li>Keep speaking your home language at home — it helps, not hinders.</li></ul>
<h2>Weeks 1–3: watching and listening</h2>
<p>Many children are quiet at first. This is normal and healthy: they are listening, watching routines and working out how the classroom works. Visual timetables, gestures and a buddy help them feel safe.</p>
<h2>Weeks 4–8: first words and phrases</h2>
<p>Children start using key phrases — "Can I…?", "My turn", "I don't understand" — and join games and group work. Their understanding grows quickly because English is used all day, in every lesson and in the playground.</p>
<h2>Weeks 9–12: joining in</h2>
<p>By the end of the first term most young children follow lessons and take part in class discussions. Older children may take a little longer for academic writing, and extra support continues as long as it is needed.</p>
<h2>How you can help at home</h2>
<ul><li>Keep speaking your home language — strong first-language skills make learning English easier.</li><li>Read together every day, in any language.</li><li>Be patient with tiredness: learning in a new language is hard work for the brain.</li><li>Celebrate small wins and stay in touch with the class teacher.</li></ul>
<h2>Questions parents ask</h2>
<h3>Will my child fall behind in other subjects?</h3><p>Teachers adapt lessons with visuals and hands-on activities so that new learners keep learning maths, science and more while their English grows.</p>
<h3>Should we start English lessons before school begins?</h3><p>It can help, but it is not necessary. A few simple phrases and some English stories or songs are a lovely start.</p>`,
  },
];
module.exports = { PAGE, POSTS };
