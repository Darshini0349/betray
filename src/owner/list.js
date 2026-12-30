// The owner's list, without the page: how a player is shown, searched and saved as a spreadsheet file.

const ACTS = ['', 'Act I', 'Act II', 'Act III', 'Finished'];
const HOW = { 'google.com': 'Google', password: 'Email', phone: 'Phone' };

export const asDate = (t) => (t?.toDate ? t.toDate() : t instanceof Date ? t : null);
const two = (n) => String(n).padStart(2, '0');
export function when(t) {
  const d = asDate(t);
  return d ? `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}` : '';
}

// "+919876543210" -> "+91 98765 43210" (spreadsheets turn a bare number into 9.19E+11)
export const phoneWords = (p) => (p ? p.replace(/^(\+91)(\d{5})(\d{5})$/, '$1 $2 $3').replace(/^(\+\d{2})(\d+)$/, '$1 $2') : '');

export const COLUMNS = [
  ['name', 'Name'],
  ['email', 'Email'],
  ['phone', 'Phone'],
  ['how', 'Logs in with'],
  ['joined', 'Joined'],
  ['seen', 'Last played'],
  ['act', 'Is at'],
  ['tries', 'Tries'],
  ['best', 'Hardest lie'],
];

export const row = (p) => ({
  id: p.id,
  name: String(p.name ?? ''),
  email: p.email ? `${p.email}${p.checked ? '' : ' (not checked)'}` : '',
  phone: phoneWords(p.phone),
  how: HOW[p.way] ?? '',
  joined: when(p.joined),
  seen: when(p.seen),
  act: ACTS[p.act] ?? '',
  tries: String(p.tries ?? 0),
  best: String(p.best ?? 0),
});

export function search(rows, words) {
  const w = words.trim().toLowerCase();
  if (!w) return rows;
  const digits = w.replace(/[\s()+-]/g, '');
  const isNumber = /^\d{3,}$/.test(digits);
  return rows.filter((r) => [r.name, r.email, r.how, r.act].some((v) => v.toLowerCase().includes(w)) || (isNumber && r.phone.replace(/\D/g, '').includes(digits)));
}

export function totals(players, now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return {
    all: players.length,
    today: players.filter((p) => asDate(p.joined) >= start).length,
    finished: players.filter((p) => p.act === 4).length,
  };
}

// A name like "=cmd()" would run as a formula in a spreadsheet: a ' in front makes it plain text.
const cell = (v) => {
  const safe = /^[=+\-@\t\r]/.test(v) && !/^\+[\d ]+$/.test(v) ? `'${v}` : v;
  return `"${safe.replaceAll('"', '""')}"`;
};
export const csv = (rows) => `\uFEFF${[COLUMNS.map(([, title]) => title), ...rows.map((r) => COLUMNS.map(([key]) => r[key]))].map((line) => line.map(cell).join(',')).join('\r\n')}\r\n`;
