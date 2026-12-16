// Ready-made starting points for a typed note: meeting notes, one-on-one,
// weekly review, lecture, project and reading notes. Each gives a title
// (with the date where it helps) and headings with empty lists to fill in.

import { fmtDate } from './util.js';

const text = (t) => (t ? [{ type: 'text', text: t }] : undefined);
const h = (t) => ({ type: 'heading', attrs: { level: 2 }, content: text(t) });
const p = (t = '') => ({ type: 'paragraph', content: text(t) });
const ul = (n = 1) => ({ type: 'bulletList', content: Array.from({ length: n }, () => ({ type: 'listItem', content: [p()] })) });
const ol = (n = 3) => ({ type: 'orderedList', attrs: { start: 1 }, content: Array.from({ length: n }, () => ({ type: 'listItem', content: [p()] })) });
const todo = (n = 1) => ({ type: 'taskList', content: Array.from({ length: n }, () => ({ type: 'taskItem', attrs: { checked: false }, content: [p()] })) });

// The Monday of this week, for "Week of 14 Dec".
const monday = () => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; };

export const TEMPLATES = [
  { id: 'meeting', name: 'Meeting', title: () => `Meeting, ${fmtDate(Date.now())}`, blocks: () => [h('Who'), p(), h('Agenda'), ul(), h('Notes'), p(), h('Decisions'), ul(), h('Actions'), todo()] },
  { id: 'one-on-one', name: 'One-on-one', title: () => `One-on-one, ${fmtDate(Date.now())}`, blocks: () => [h('How things are going'), p(), h('Their topics'), ul(), h('My topics'), ul(), h('Feedback'), p(), h('Next steps'), todo()] },
  { id: 'weekly', name: 'Weekly review', title: () => `Week of ${fmtDate(monday().getTime())}`, blocks: () => [h('Wins'), ul(), h('What didn’t go well'), ul(), h('What I learnt'), p(), h('Next week’s priorities'), ol(3), h('Loose ends'), todo()] },
  { id: 'lecture', name: 'Lecture', title: () => `Lecture, ${fmtDate(Date.now())}`, blocks: () => [h('Topic'), p(), h('Key ideas'), ul(), h('Notes'), p(), h('Questions'), ul(), h('Summary in my own words'), p()] },
  { id: 'project', name: 'Project', title: () => '', blocks: () => [h('Goal'), p(), h('Why it matters'), p(), h('Milestones'), todo(3), h('Risks'), ul(), h('Notes'), p()] },
  { id: 'reading', name: 'Book or article', title: () => '', blocks: () => [h('The big idea'), p(), h('Quotes'), { type: 'blockquote', content: [p()] }, h('What I’ll do differently'), ul()] },
];

// { title, doc } for a template id.
export function fromTemplate(id) {
  const t = TEMPLATES.find((x) => x.id === id);
  if (!t) return null;
  return { title: t.title(), doc: { type: 'doc', content: t.blocks() } };
}
