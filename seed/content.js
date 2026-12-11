'use strict';
/* Demo content taken from the approved static design. Loaded once, on first start,
   when the database is empty. Everything here can be changed from the admin panel. */
const levels = require('./levels.json');
const careers = require('./careers.json');
const ALL = ['oo', 'ilk', 'orta', 'lise'];
const OUR_SCHOOL_STAGES = [
  { kicker: 'Early Years', level: 'oo', title: 'A home *away from home*', image: '', chips: ['Safe & nurturing', 'English through play'],
    text: 'For our youngest learners, AISA is a home away from home—a safe, nurturing environment where English is acquired naturally through play.' },
  { kicker: 'Primary School', level: 'ilk', title: 'From gentle guidance\nto *academic excellence*', image: '', chips: ['American curriculum', 'Mathematics', 'Science', 'Critical thinking'],
    text: 'As students advance to Primary School, we transition from gentle guidance to structured academic excellence.\n\nOur American curriculum uniquely balances creativity with discipline, ensuring mastery in core subjects like Mathematics and Science while fostering the critical thinking skills of tomorrow.' },
  { kicker: 'Our community', level: 'orta', title: 'A truly *international community*', image: '', chips: ['Cultural identity', 'Stability', 'Rigorous foundation'],
    text: "We honor your child's cultural identity within a truly international community, providing the stability and rigorous foundation they need to thrive." },
  { kicker: 'The future', level: 'lise', title: 'Prepared for *the world*', image: '', chips: [],
    text: "Here, every child is seen, safe, and prepared for the world's best universities." },
];
const OUR_SCHOOL_HERO = { eyebrow: 'Our School', title: 'A Secure Start to\n*Global Future*', lead: 'We offer a secure start to a global future.', image: '', video: '', video_label: 'Watch the film',
  btn1: { label: 'Our approach ↓', url: '#journey' }, btn2: { label: 'Book a visit', url: '/contact?topic=visit' } };
const OUR_SCHOOL_JOURNEY = { eyebrow: 'Our approach', title: "From first steps\nto *the world's best universities.*", stages: OUR_SCHOOL_STAGES };
const OUR_SCHOOL_PROMISE = { eyebrow: 'Our promise', text: "Here, every child is *seen, safe, and prepared* for the world's best universities.", pillars: [
  { word: 'Seen', level: 'oo', text: 'Every child is known by name, in small and caring classes.' },
  { word: 'Safe', level: 'ilk', text: 'A safe, nurturing environment — a home away from home.' },
  { word: 'Prepared', level: 'lise', text: "A rigorous foundation for the world's best universities." } ] };
const SL_IMG = n => `https://www.aisalanya.com/_next/image?url=%2Fimages%2Fstudent-life%2F${n}.jpg&w=1920&q=75`;
const STUDENT_LIFE = {
  seo: { title: 'Student Life', description: 'Clubs, athletics, arts and community service at the American International School of Alanya.' },
  hero: { big: 'Student *Life*', title: 'A world *beyond* the classroom.', show_index: true,
    intro: "Learning at AISA doesn't stop at the classroom door. Our Student Life programme brings academics together with social, artistic and athletic growth — so every student can discover what they love, make lasting friendships, build leadership skills and reach their full potential in a community where everyone belongs." },
  sections: [
    { title: 'Clubs & Activities', level: 'oo', tagline: 'Discover your passions, develop your leadership.', image: SL_IMG('club'), chips: ['Model UN', 'Robotics', 'Debate', 'Coding', 'Chess', 'Environmental projects'],
      text: "From Model UN and robotics to debate, coding, chess and environmental projects, our clubs turn curiosity into passion. And if the club you're looking for doesn't exist yet — we encourage you to start it." },
    { title: 'Athletics', level: 'ilk', tagline: 'Team spirit, discipline and character.', image: SL_IMG('athletics'), chips: ['Basketball', 'Volleyball', 'Swimming', 'Tennis'],
      text: 'Basketball, volleyball, swimming, tennis and more. Our athletics programme builds physical fitness — and, just as importantly, teamwork, resilience, discipline and fair play.' },
    { title: 'Arts & Culture', level: 'orta', tagline: 'Unleash your creativity, colour your world.', image: SL_IMG('arts'), chips: ['Visual arts', 'Music', 'Drama', 'Modern dance'],
      text: 'Visual arts, music, drama and modern dance give students the space to express themselves and explore other cultures. Exhibitions, concerts and plays throughout the year let them share their work with the whole school.' },
    { title: 'Community & Service', level: 'lise', tagline: 'Be part of the change, make your mark on the world.', image: SL_IMG('community'), chips: ['Local volunteering', 'International projects', 'Global citizenship'],
      text: 'From local volunteering to international social projects, our service programmes build empathy, awareness and global citizenship — and a real sense of responsibility towards the communities we belong to.' },
  ],
  end: { title: 'Great futures start with *happy beginnings.*', text: 'Come and see student life at AISA for yourself — clubs, games, rehearsals and all.',
    btn1: { label: 'Book a campus visit →', url: '/contact?topic=visit' }, btn2: { label: 'Apply online', url: '/admissions' } },
};
const AI_DEFAULTS = {
  enabled: true, provider: 'anthropic', fallback: true, anthropic_key: '', anthropic_model: 'claude-haiku-5-5', openai_key: '', openai_model: 'gpt-5-mini',
  name: 'AISA Assistant', length: 'medium', include_site: true,
  persona: 'Warm, friendly and professional — like a helpful member of the admissions team. Address parents politely.',
  rules: '',
  welcome_title: 'Ask me anything.', welcome_text: 'Admissions, grades, transport, clubs, the curriculum — in any language.',
  suggestions: ['Which grade would my child join?', 'Is there a school bus?', 'Do you offer scholarships?', 'Does my child need to speak English?', 'What clubs are there?'],
  show_desktop: true, show_mobile: true, privacy: 'AI answers from the AISA website · our admissions team confirms every decision',
  daily_limit: 40, retention_days: 90, log: true, whatsapp: '', whatsapp_text: '',
};
const CRM_DEFAULTS = {
  team_on: true, applicant_on: true, team_to: [], reply_to: '', site_url: '',
  mail: {
    subject: "We've received your application · {ref}",
    eyebrow: 'Application received',
    title: 'Thank you, {parent_first}.',
    text: "We're delighted that you are considering AISA for {student_first}. Your application for {grade} has reached our admissions team — here is what happens next.",
    steps_title: 'What happens next',
    steps: [
      { title: "We'll call you", text: 'A member of our admissions team will contact you within one working day to get to know your family.' },
      { title: 'Visit our campus', text: 'See AISA in action — meet our teachers, walk through the classrooms and ask anything you like.' },
      { title: 'Welcome to AISA', text: 'A short, friendly placement meeting helps us welcome {student_first} into the right class.' },
    ],
    button: 'Book a campus visit', button_url: '/contact?topic=visit',
    signoff: 'Warm regards,\nAISA Admissions Team',
    note: 'You are receiving this e-mail because you applied on our website. Your reference is {ref}.',
  },
};
const CONTACT_FORM = {
  eyebrow: 'Write to us', title: 'Send us *a message.*',
  text: 'Questions about admissions, a campus visit or anything else? Write to us and the right person will get back to you within one working day.',
  show_phone: true, show_email: true, show_telegram: true, show_address: true,
  note: 'We reply within one working day.', thanks: "We'll reply within one working day.",
};

const settings = {
  ai: AI_DEFAULTS,
  crm: CRM_DEFAULTS,
  general: {
    site_name: 'AISA – American International School of Alanya', site_short: 'AISA', school_year: '2026–2027',
    logo: '/img/logo.png', logo_mark: '/img/mark.png', favicon: '/img/mark.png', og_image: '',
    preloader_text: 'American International School of Alanya',
    meta_description: 'American International School of Alanya — a bilingual school from Early Years to High School on one campus in Alanya, Türkiye.',
    head_code: '',
  },
  contact: {
    address: 'Alanya / Antalya, Türkiye', phone: '+90 (242) XXX XX XX', email: 'info@aisa.k12.tr',
    admissions_phone: '+90 (242) XXX XX XX', admissions_email: 'admissions@aisa.k12.tr', careers_email: 'careers@aisa.k12.tr',
    directions_url: 'https://www.google.com/maps/search/?api=1&query=Alanya%2C%20Antalya',
    office_days: 'Mon–Fri', office_open: '08:00', office_close: '17:00', office_weekdays: '1-5',
  },
  social: { instagram: 'https://instagram.com/', facebook: 'https://facebook.com/', youtube: 'https://youtube.com/', linkedin: 'https://linkedin.com/', x: '', telegram: '' },
  header: {
    levels_label: 'Levels', levels_url: '/#kademeler', explore_label: 'Explore the level →',
    cta: { label: 'Apply Online', url: '/admissions' },
    nav: [
      { label: 'Our School', url: '/our-school', children: [
        { label: 'Our School', url: '/our-school', sub: 'A secure start to a global future' },
        { label: 'Campus', url: '/gallery', sub: 'Facilities and spaces' },
        { label: 'Student Life', url: '/student-life', sub: 'Clubs, sports, arts & service' } ] },
      { label: 'Academics', url: '/academics', children: [] },
      { label: 'News', url: '/news', children: [] },
      { label: 'Contact', url: '/contact', children: [] },
    ],
    openday: { eyebrow: 'Open day', title: 'Join us on campus\nSaturday, 17 October.', text: 'Tour the classrooms, meet our teachers and ask your questions.', link_label: 'Reserve your place →', link_url: '/events', show: true },
    mobile_extra: [{ label: 'Events', url: '/events' }, { label: 'Student Life', url: '/student-life' }],
  },
  footer: {
    motto: '“A journey that begins with curiosity and opens onto the world.”',
    cta: { label: 'Apply Online', url: '/admissions' },
    nav_title: 'Explore', contact_title: 'Contact',
    nav: [
      { label: 'Our School', url: '/our-school' }, { label: 'Academics', url: '/academics' }, { label: 'Campus', url: '/gallery' },
      { label: 'News', url: '/news' }, { label: 'Student Life', url: '/student-life' },
      { label: 'Apply online', url: '/admissions' }, { label: 'Contact', url: '/contact' }, { label: 'Privacy', url: '/legal/privacy-notice' },
    ],
    copyright: '© {year} American International School of Alanya',
    legal: [{ label: 'Privacy notice (KVKK)', url: '/legal/privacy-notice' }, { label: 'Cookie policy', url: '/legal/cookie-policy' }],
  },
  email: { smtp_host: '', smtp_port: '465', smtp_user: '', smtp_pass: '', smtp_from: '', notify_default: '', notify_application: '', notify_contact: '', notify_job: '', notify_newsletter: '' },
};

const pages = {
  home: {
    seo: { title: 'AISA – American International School of Alanya', description: '' },
    slider: { duration: 7, watch_label: 'Watch the film' },
    levels: { eyebrow: 'Our levels', title: 'Every letter, *a level*', text: "The four letters of our logo are the four stages of your child's journey at AISA: one continuous, consistent education from Early Years to High School.", explore_label: 'Explore', apply_label: 'Apply' },
    welcome: {
      eyebrow: 'Welcome',
      quote: 'Here, education is not a curriculum — it is a way of life. Our children learn to *ask questions*, to create together and to look at the world *with an open heart*.',
      sign_name: 'Mustafa Çakır', sign_role: 'Head of School',
      cards: [
        { kicker: 'Heritage', number: 56, title: 'Years of heritage', text: 'Educating generations in Alanya since 1970.' },
        { kicker: 'Classes', number: 18, title: 'Max. class size', text: 'Small, focused classes where every student is known.' },
        { kicker: 'Language', number: 12, title: 'Hours of English a week', text: 'Strong bilingual education from Early Years onwards.' },
        { kicker: 'Campus', number: 4, title: 'Levels, one campus', text: 'One continuous learning journey from age 3 to graduation.' },
      ],
    },
    news: { eyebrow: 'News & Announcements', title: "What's happening *at AISA?*", count: 6, board_eyebrow: 'For parents', board_title: 'Notice *Board*', board_text: 'Key dates and latest announcements', board_all: 'All announcements →' },
    testimonials: { eyebrow: 'Our parents', title: 'In their *own words*' },
    apply: { eyebrow: 'Admissions · 2026–2027', title: "Let's begin *your story* together", text: 'Apply in three short steps — our level coordinator will contact you within one working day to arrange a personal campus visit.' },
  },
  'our-school': {
    seo: { title: 'Our School', description: '' },
    hero: OUR_SCHOOL_HERO,
    journey: OUR_SCHOOL_JOURNEY,
    promise: OUR_SCHOOL_PROMISE,
  },
  academics: {
    seo: { title: 'Academics', description: '' },
    hero: { title: 'Explore our\n*curriculum.*', lead: 'Choose a subject area to see how it grows with your child — from Early Years to High School.' },
    subjects: [
      ['Languages', 'English, Turkish & more', { oo: ['Talk, sing, listen', 'Two languages every day through play and stories.', '12'], ilk: ['Read & write', 'Literacy in Turkish and English, a book a week.', '12'], orta: ['Express & argue', 'A second foreign language: German or Spanish.', '10+'], lise: ['Master', 'Advanced English, literature and debate.', '8+'] }],
      ['Mathematics', 'Number, logic & problem-solving', { oo: ['Count & compare', 'Patterns, shapes and numbers through games.', ''], ilk: ['Build fluency', 'Number sense, mental maths and problem-solving.', '6'], orta: ['Reason', 'Algebra, geometry and LGS preparation.', '5'], lise: ['Specialise', 'Advanced maths and YKS preparation.', '6'] }],
      ['Sciences', 'Curiosity & investigation', { oo: ['Wonder', 'Plants, weather and small creatures.', ''], ilk: ['Investigate', 'Hands-on experiments and an annual science fair.', '3'], orta: ['Experiment', 'STEM lab, physics, chemistry and biology basics.', '4'], lise: ['Research', 'Physics, chemistry and biology labs.', '6'] }],
      ['Technology', 'Coding, robotics & design', { oo: ['Explore', 'Simple sequencing games and building.', ''], ilk: ['Code', 'Block-based coding from Grade 1.', '2'], orta: ['Make', 'Robotics, 3D design and maker projects.', '2'], lise: ['Create', 'Programming electives and robotics team.', '2'] }],
      ['Arts', 'Music, visual arts & drama', { oo: ['Express', 'Daily art, songs and movement.', '4'], ilk: ['Create', 'Music, art and drama with specialists.', '4'], orta: ['Perform', 'Choir, ensembles and the school play.', '3'], lise: ['Portfolio', 'Art and music electives, concerts and exhibitions.', '2'] }],
      ['Sport & wellbeing', 'Body, mind & teamwork', { oo: ['Move', 'Little Movers and outdoor play.', '3'], ilk: ['Swim & play', 'Swimming and team games.', '3'], orta: ['Compete', 'School teams and tournaments.', '2'], lise: ['Lead', 'Team captains, fitness and wellbeing.', '2'] }],
      ['Social studies', 'History, society & the world', { oo: ['Belong', 'Family, friends and community.', ''], ilk: ['Discover', 'Local history and museum trips.', '2'], orta: ['Understand', 'History, geography and citizenship.', '3'], lise: ['Debate', 'History, philosophy and Model UN.', '4'] }],
    ].map(([name, sub, pl]) => ({
      name, sub, title: '', intro: '', image: '',
      per_level: Object.fromEntries(Object.entries(pl).map(([k, v]) => [k, { title: v[0], text: v[1], hours: v[2] }])),
    })),
    clubs: { eyebrow: 'Beyond the classroom', title: 'Clubs & *activities.*', items: [
      ['Robotics', 'STEM', ['ilk', 'orta', 'lise']], ['Coding', 'STEM', ['ilk', 'orta']], ['Young Scientists', 'STEM', ['oo', 'ilk']], ['Chess', 'Mind', ['ilk', 'orta', 'lise']],
      ['Model UN', 'Leadership', ['orta', 'lise']], ['Debate', 'Leadership', ['orta', 'lise']], ['Choir', 'Arts', ['oo', 'ilk', 'orta']], ['Drama', 'Arts', ['ilk', 'orta', 'lise']],
      ['Painting & ceramics', 'Arts', ALL], ['Swimming', 'Sports', ALL], ['Basketball', 'Sports', ['orta', 'lise']], ['Volleyball', 'Sports', ['orta', 'lise']],
      ['Little Movers', 'Sports', ['oo']], ['Eco Club', 'Community', ['ilk', 'orta', 'lise']], ['School newspaper', 'Community', ['orta', 'lise']], ['Story Time', 'Language', ['oo']],
    ].map(([name, category, lv]) => ({ name, category, levels: lv })) },
    cta: { title: 'See learning *in action.*', btn1: { label: 'Book a campus visit →', url: '/contact?topic=visit' }, btn2: { label: 'Apply online', url: '/admissions' } },
  },
  news: {
    seo: { title: 'News', description: '' },
    hero: { title: 'News &\n*announcements*' },
    categories: [{ name: 'News', color: '#53B8EA' }, { name: 'Achievement', color: '#8A1531' }, { name: 'Event', color: '#FDC821' }, { name: 'Trip', color: '#40A54A' }],
    board: { eyebrow: 'For parents', title: 'Notice *board*', all_label: 'All announcements →' },
    newsletter: { title: '', text: '', placeholder: 'Your email', button: 'Subscribe →', thanks: '✓ Thank you for subscribing.', show: true },
    related_title: 'Related *stories*',
  },
  events: {
    seo: { title: 'Events', description: '' },
    hero: { title: "What's on\n*at AISA*", text: "Every event, open day and holiday for the 2026–2027 school year — filtered for your child's level." },
    categories: [{ name: 'Academic', color: '#53B8EA' }, { name: 'Community', color: '#C99A0A' }, { name: 'Arts', color: '#8A1531' }, { name: 'Sports', color: '#40A54A' }, { name: 'Admissions', color: '#26211D' }, { name: 'Holiday', color: '#A99D90' }],
    subscribe: { eyebrow: 'Never miss a date', title: 'Subscribe to the school calendar', show: true },
  },
  admissions: {
    seo: { title: 'Admissions', description: '' },
    hero: { title: 'Apply to *AISA.*', lead: 'One form, about five minutes. Our admissions team will call you within one working day to arrange your visit.' },
    steps: { title: 'How it works', items: [
      { title: 'Apply online', sub: 'This form · 5 min' }, { title: 'Campus visit', sub: 'Meet the team' }, { title: 'Getting-to-know-you session', sub: 'Age-appropriate' },
      { title: 'Offer & registration', sub: 'Within 2 weeks' }, { title: 'Welcome to AISA', sub: 'Settling-in programme' } ] },
    help: { title: 'Questions?', text: 'Our admissions team is here Monday–Friday, 08:00–17:00.' },
    form: { relations: ['Mother', 'Father', 'Guardian'], visit_options: ['Weekday morning', 'Weekday afternoon', 'Saturday open day', 'Online meeting'], heard_options: ['Friends or family', 'Instagram', 'Google', 'Event or fair', 'Other'], thanks: '' },
    faq: { eyebrow: 'FAQ', title: 'Questions *families ask.*', items: [
      { q: 'When can my child start?', a: 'We welcome new students at the start of each school year and, when places are available, during the year.' },
      { q: 'Is there an entrance exam?', a: 'There is no formal exam for Early Years. From Primary School onwards we use short, friendly placement tasks.' },
      { q: 'Do you offer scholarships?', a: 'Yes. Scholarships are awarded through our annual scholarship exam. Sibling and early-registration discounts are also available.' },
      { q: 'Does my child need to speak English?', a: 'No. Our bilingual programme supports children at every level of English.' },
      { q: 'How long does the process take?', a: 'Most families receive a decision within two weeks of their visit.' } ] },
  },
  parents: {
    seo: { title: 'Parents', description: '' },
    hero: { greeting_name: 'AISA families.', school_day: 'School day 08:30–15:30' },
    portal: { eyebrow: 'Parent portal', title: 'Grades, attendance\nand messages.', text: "Sign in to follow your child's progress, message teachers and pay fees.", url: '', button: 'Open the parent portal →', ios: '', android: '' },
    tiles: { lunch: "Today's lunch", event: 'Next event', bus: 'School bus', bus_status: 'All routes on time', forms: 'Forms', forms_title: 'Absence, medical & trips' },
    lunch: { eyebrow: 'Lunch menu', title: 'This week *at the table.*', days: [
      ['Monday', [['Lentil soup', 'Soup'], ['Chicken with rice pilaf', 'Main'], ['Seasonal salad', 'Side'], ['Fruit', 'Dessert']]],
      ['Tuesday', [['Tomato soup', 'Soup'], ['Beef köfte & potatoes', 'Main'], ['Yoghurt & cucumber', 'Side'], ['Rice pudding', 'Dessert']]],
      ['Wednesday', [['Vegetable soup', 'Soup'], ['Baked fish & greens', 'Main'], ['Bulgur salad', 'Side'], ['Fruit', 'Dessert']]],
      ['Thursday', [['Yayla soup', 'Soup'], ['Vegetable lasagne', 'Main', true], ['Green salad', 'Side'], ['Semolina helva', 'Dessert']]],
      ['Friday', [['Chickpea soup', 'Soup'], ['Chicken wrap', 'Main'], ["Shepherd's salad", 'Side'], ['Ice cream', 'Dessert']]],
    ].map(([day, ds]) => ({ day, dishes: ds.map(([name, type, veg]) => ({ name, type, veg: !!veg })) })) },
    bus: { eyebrow: 'School bus', title: 'Routes & *times.*', routes: [
      ['Route 1 · Oba – Cikcilli', [['Oba', '07:20', '16:25'], ['Tosmur', '07:30', '16:15'], ['Cikcilli', '07:40', '16:05'], ['AISA Campus', '08:05', '15:45']]],
      ['Route 2 · Mahmutlar – Kestel', [['Mahmutlar', '07:10', '16:25'], ['Kargıcak', '07:22', '16:15'], ['Kestel', '07:35', '16:05'], ['AISA Campus', '08:05', '15:45']]],
      ['Route 3 · City centre', [['Saray', '07:30', '16:25'], ['Güller Pınarı', '07:40', '16:15'], ['Hacet', '07:48', '16:05'], ['AISA Campus', '08:05', '15:45']]],
    ].map(([name, st]) => ({ name, stops: st.map(([stop, morning, afternoon]) => ({ stop, morning, afternoon })) })) },
    forms: { eyebrow: 'Forms & documents', title: 'Everything you *might need.*', items: [
      ['Absence notification', 'Let us know when your child is away', 'PDF'], ['Medical information form', 'Allergies, medication and contacts', 'PDF'],
      ['Pick-up authorisation', 'Who may collect your child', 'PDF'], ['Trip permission slip', 'For off-campus activities', 'PDF'],
      ['Bus service request', 'Join or change a bus route', 'FORM'], ['Uniform order form', 'Sizes and prices', 'PDF'],
    ].map(([title, sub, badge]) => ({ title, sub, badge, file: '', url: '' })) },
    assoc: { eyebrow: "Parents' association", title: 'Better together,\n*for our children.*', text: 'Our parents’ association organises fairs, charity drives and family events, and gives families a voice in school life. Everyone is welcome.',
      btn1: { label: 'Join the association →', url: '/contact?topic=parents' }, btn2: { label: 'Volunteer', url: '/contact?topic=parents' },
      items: [{ when: '5 Dec', text: 'Winter fair · stalls and volunteers needed' }, { when: 'Monthly', text: 'Coffee morning with the Head of School' }, { when: 'Spring', text: 'Charity run for local causes' }] },
  },
  gallery: { seo: { title: 'Gallery', description: '' }, hero: { title: 'Photo\n*albums.*' }, years: ['2026–27', '2025–26', '2024–25'], empty: 'The {year} archive will appear here.' },
  contact: {
    seo: { title: 'Contact', description: '' },
    hero: { title: 'Find *us.*', map_label: 'AISA Campus', map_sub: 'Alanya / Antalya' },
    map: { embed: '' },
    form: CONTACT_FORM,
  },
  'student-life': STUDENT_LIFE,
};

const slides = [
  { tone: 't1', accent: '#FBF9F6', eyebrow: 'American International School of Alanya', title: 'Where curiosity\n*grows*.', text: 'From Early Years to High School — a school that knows every child, prepares them for the world and turns learning into an experience.', tab: 'AISA', video_label: 'A day at AISA · 2 min', button: { label: 'Explore our levels', url: '#kademeler' } },
  { tone: 'lt-oo', accent: '#53B8EA', eyebrow: 'Early Years · Ages 3–5', title: 'First steps,\n*the most caring* start.', text: "With our ASDF model, we support your child's academic, social, emotional and physical development.", tab: 'Early Years', video_label: 'Early Years · A day', button: { label: 'Early Years', url: '/early-years' } },
  { tone: 'lt-ilk', accent: '#FDC821', eyebrow: 'Primary School · Grades 1–4', title: 'Children who\n*love* to learn.', text: 'Strong foundations: a love of reading, coding and 12 hours of English a week.', tab: 'Primary School', video_label: 'Primary School · Reading hour', button: { label: 'Primary School', url: '/primary-school' } },
  { tone: 'lt-orta', accent: '#C9405E', eyebrow: 'Middle School · Grades 5–8', title: 'Success is\n*no accident*.', text: 'With one-to-one coaching and personal study plans, our students reach their LGS goals.', tab: 'Middle School', video_label: 'Middle School · In the lab', button: { label: 'Middle School', url: '/middle-school' } },
  { tone: 'lt-lise', accent: '#40A54A', eyebrow: 'High School · Grades 9–12', title: 'A door that\n*opens* to the world.', text: 'YKS preparation, university counselling abroad, Model UN and exchange programmes.', tab: 'High School', video_label: 'High School · Model UN', button: { label: 'High School', url: '/high-school' } },
].map(s => Object.assign({ image: '', video: '' }, s));

const body = (x, extra) => `<p class="first">${x} ${extra || 'It was a week to remember on our campus in Alanya — full of new faces, new friendships and the kind of small moments that make a school feel like home.'}</p>
<p>Teachers prepared each detail in advance so that every student and family felt welcome. Classrooms were arranged around children's interests, and older students volunteered as guides for the younger ones.</p>
<blockquote>“The best part was seeing the children walk in with a smile — and walk out with a new friend.”<small>AISA teacher</small></blockquote>
<h3>What happens next</h3>
<p>In the coming weeks, families will receive regular updates from class teachers, and our open classroom mornings will give parents a closer look at daily life at AISA.</p>`;
const news = [
  ['2026-09-18', 'News', ['oo'], 'lv', 'Settling-in week completed in Early Years', 'Our youngest students explored their new school together with their families.'],
  ['2026-09-14', 'News', ALL, 't2', 'Welcome to the 2026–2027 school year!', 'We welcomed our students to the new year with joy. Settling-in week is complete across all levels.', true],
  ['2026-09-10', 'Achievement', ['ilk', 'orta'], 'lv', 'Our robotics team reaches the international final', 'Our team of primary and middle school students has qualified for the final.'],
  ['2026-09-02', 'Event', ['lise'], 'lv', 'High School orientation day for new students', 'New Grade 9 students met their advisors and explored the campus.'],
  ['2026-07-24', 'Event', ['oo', 'ilk'], 't4', 'Summer School closing show', 'Our four-week summer school ended with a show prepared by the students.'],
  ['2026-07-12', 'Trip', ['orta'], 'lv', 'Middle School science camp in the Taurus Mountains', 'Three days of astronomy, geology and teamwork under the stars.'],
  ['2026-06-27', 'Achievement', ['orta'], 'lv', 'AISA students shine in LGS 2026', 'Our middle school students reached their goals with personal study plans.'],
  ['2026-06-20', 'News', ['lise'], 'lv', 'High School graduation ceremony', 'We sent our graduates off on their next journey, together with their families.'],
  ['2026-06-05', 'Event', ALL, 't2', 'End-of-year concert fills the theatre', 'Choirs, bands and soloists from every level shared the stage.'],
  ['2026-05-21', 'Trip', ['ilk'], 'lv', 'Primary School visits the Alanya Archaeology Museum', 'Grade 3 students brought their history project to life.'],
].map(([date, category, lv, tone, title, excerpt, featured]) => ({ date, category, levels: lv, tone, title, excerpt, featured: !!featured, image: '', body: body(excerpt), gallery: [], read_time: '3 min read', seo_description: '' }));

const notices = [
  ['2026-10-15', 'Switch to winter uniform', 'Deadline · all levels', ALL], ['2026-10-20', 'School bus routes updated', 'Transport office', ALL],
  ['2026-10-23', "Early Years parents' breakfast", '09:30 · Early Years building', ['oo']], ['2026-10-31', 'Term 1 club sign-ups close', 'Primary, middle and high school', ['ilk', 'orta', 'lise']],
  ['2026-11-04', 'LGS and YKS practice exam', '09:30 · Classrooms', ['orta', 'lise']], ['2026-11-30', 'Scholarship exam: pre-registration deadline', 'Online application form', ['orta', 'lise']],
].map(([date, title, sub, lv]) => ({ date, title, sub, levels: lv, url: '' }));

const events = [
  ['2026-09-14', 'First day of school', 'Academic', ALL, '08:30', 'Whole campus', 'Welcome back! Settling-in week begins for all levels.'],
  ['2026-09-25', 'Back-to-school picnic', 'Community', ALL, '17:00–20:00', 'School garden', 'Families, teachers and students together for an evening picnic.'],
  ['2026-10-09', 'Parent–teacher meetings', 'Academic', ['ilk', 'orta', 'lise'], '14:00–18:00', 'Classrooms', 'First-term meetings with homeroom teachers. Booking link sent by email.'],
  ['2026-10-17', 'Open day', 'Admissions', ALL, '10:00–13:00', 'Main entrance', 'Campus tours for prospective families. Meet teachers and ask your questions.'],
  ['2026-10-23', "Early Years parents' breakfast", 'Community', ['oo'], '09:30', 'Early Years building', 'A relaxed breakfast with teachers and other Early Years families.'],
  ['2026-10-29', 'Republic Day · school closed', 'Holiday', ALL, 'All day', '—', 'National holiday. Our Republic Day ceremony takes place on 28 October.', true],
  ['2026-10-31', 'Club sign-ups close', 'Academic', ['ilk', 'orta', 'lise'], 'All day', 'Online', 'Last day to choose term-one clubs.'],
  ['2026-11-04', 'LGS and YKS practice exam', 'Academic', ['orta', 'lise'], '09:30', 'Classrooms', 'Practice exam under real conditions, with individual feedback.'],
  ['2026-11-10', 'Atatürk Commemoration', 'Community', ALL, '09:05', 'Theatre', 'Commemoration ceremony prepared by our students.'],
  ['2026-11-14', 'Inter-school basketball tournament', 'Sports', ['orta', 'lise'], '10:00', 'Sports hall', 'AISA hosts schools from across the region.'],
  ['2026-11-20', 'Science fair', 'Academic', ['ilk', 'orta'], '13:00–16:00', 'STEM lab & library', 'Student projects on display — families welcome.'],
  ['2026-11-24', "Teachers' Day", 'Community', ALL, 'All day', 'Whole campus', 'A day to celebrate the people who teach us.'],
  ['2026-11-30', 'Scholarship exam: pre-registration deadline', 'Admissions', ['orta', 'lise'], '23:59', 'Online form', 'Register online for the annual scholarship exam.'],
  ['2026-12-05', 'Winter fair', 'Community', ALL, '11:00–16:00', 'School garden', "Stalls, food and music organised by our parents' association."],
  ['2026-12-12', 'Scholarship exam', 'Admissions', ['orta', 'lise'], '10:00', 'Main building', 'Annual scholarship exam for Middle and High School applicants.'],
  ['2026-12-18', 'Winter concert', 'Arts', ALL, '18:00', 'Theatre', 'Choirs, bands and soloists from every level.'],
  ['2027-01-01', "New Year's Day", 'Holiday', ALL, '—', '—', 'School closed.', true],
  ['2027-01-22', 'End of first term', 'Academic', ALL, '12:30', '—', 'Reports are shared with families. Mid-year break begins.'],
].map(([date, title, category, lv, time, location, text, holiday]) => ({ date, title, category, levels: lv, time, location, text, holiday: !!holiday }));

const testimonials = [
  ['oo', 'Zeynep A.', 'Early Years parent', 'The settling-in was so caring, we felt at ease straight away.', '0:48'],
  ['ilk', 'Ayşe K.', 'Primary School parent', 'My daughter runs to school every morning.', '0:52'],
  ['orta', 'Mehmet D.', 'Middle School parent', 'In his LGS year he gained confidence, not stress.', '1:05'],
  ['lise', 'Elif S.', 'High School parent', 'Truly a school that opens onto the world.', '0:56'],
  ['lise', 'Can D.', 'Alumnus · 2025', 'This is where I learned to believe in myself.', '1:12'],
  ['ilk', 'Burak T.', 'Primary School parent', "The robotics club changed my son's dreams.", '0:44'],
].map(([level, name, role, quote, length]) => ({ level, name, role, quote, length, image: '', video: '' }));

const albumCaps = ['Morning circle', 'Robotics final', 'Graduation day', 'Garden time', 'Science fair', 'Winter concert', 'Basketball tournament', 'Reading corner', 'Model UN', 'Art studio'];
const albums = [
  ['Welcome back 2026', '2026-09-14', 'all', 24], ['Early Years settling-in week', '2026-09-18', 'oo', 18], ['Robotics international final', '2026-09-10', 'orta', 32],
  ['High School orientation day', '2026-09-02', 'lise', 21], ['Summer School show', '2026-07-24', 'oo', 40], ['Science camp in the mountains', '2026-07-12', 'orta', 56],
  ['Graduation 2026', '2026-06-20', 'lise', 64], ['End-of-year concert', '2026-06-05', 'all', 38], ['Museum trip', '2026-05-21', 'ilk', 27],
].map(([title, date, level]) => ({ title, date, year: '2026–27', level, cover: '', download: '', photos: albumCaps.map((c, i) => ({ image: '', caption: `${title} · ${i + 1}`, video: '' })) }));

const legal = [
  { title: 'Privacy notice', _slug: 'privacy-notice', updated: 'Last updated: 1 October 2026', body: '<p class="first">This privacy notice explains how American International School of Alanya (“AISA”) processes personal data under the Turkish Personal Data Protection Law No. 6698 (KVKK).</p><h3>Data we collect</h3><p>When you fill in a form on this website we collect the details you provide, such as your name, phone number, e-mail address and information about your child.</p><h3>Why we use it</h3><p>We use this information only to respond to your enquiry, manage the admissions process or evaluate job applications.</p><h3>Your rights</h3><p>You can ask us at any time to access, correct or delete your data by writing to info@aisa.k12.tr.</p><p><em>Placeholder text — the school’s legal team will provide the final notice.</em></p>' },
  { title: 'Cookie policy', _slug: 'cookie-policy', updated: 'Last updated: 1 October 2026', body: '<p class="first">This website uses only the cookies needed for it to work, such as remembering a session when staff sign in to the admin panel.</p><p>If analytics are added later, this page will be updated to explain them.</p><p><em>Placeholder text — to be confirmed by the school.</em></p>' },
];

const jobs = careers.jobs;

module.exports = { AI_DEFAULTS, CRM_DEFAULTS, CONTACT_FORM, STUDENT_LIFE, settings, pages, collections: { levels, slides, news, notices, events, testimonials, jobs, albums, legal } };
