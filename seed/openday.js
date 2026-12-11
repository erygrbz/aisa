'use strict';
/* Open Day page — default content (editable in Panel → Pages → Open Day) */
const OPEN_DAY = {
  seo: { title: 'Open Day', description: 'Join us on campus for the AISA Open Day — tour the classrooms, meet our teachers and reserve a place for your family.' },
  hero: { eyebrow: "You're invited", title: 'Open Day *at AISA.*', lead: "Fill in your pass below — we'll keep a seat for your family and send everything you need." },
  event: { date: '2026-11-28', time: '11:00', end_time: '', place: 'AISA Campus, Alanya', map_url: '', open: true,
    closed_text: 'Registration for this Open Day is closed. Please contact our admissions team — we would be happy to arrange a visit.' },
  form: { seats_text: 'Limited places · *first come, first served*', button: 'Get my pass', note: 'By sending this form you agree that AISA may contact you about the Open Day.' },
  thanks: { title: 'Your pass *is ready.*', text: "Thank you, {parent_first}. We've saved a place for you and {child_first} on {date} at {time}. A confirmation is on its way by e-mail.",
    calendar_label: 'Add to calendar', reminder_note: 'The calendar event reminds you the day before and two hours before.' },
  calendar: { title: 'AISA Open Day', text: 'Open Day at the American International School of Alanya. Tour the classrooms, meet our teachers and ask your questions.', duration_hours: 3 },
  mail: { on: true, subject: 'Your Open Day pass · {date}', title: 'See you on {date_short}, {parent_first}!', text: "Thank you for registering for the AISA Open Day. We've saved a place for you and {child_first}.",
    signoff: 'Warm regards,\nAISA Admissions Team', team_on: true, team_to: '' },
};
module.exports = { OPEN_DAY };
