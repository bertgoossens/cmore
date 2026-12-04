// Header-stijl bij scrollen
const header = document.getElementById('header');
const onScroll = () => header.classList.toggle('scrolled', window.scrollY > 40);
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();

// Mobiel menu
const mobileMenu = document.getElementById('mobileMenu');
const setMenu = open => {
  mobileMenu.classList.toggle('open', open);
  mobileMenu.setAttribute('aria-hidden', String(!open));
  document.body.style.overflow = open ? 'hidden' : '';
};
document.getElementById('burger').addEventListener('click', () => setMenu(true));
document.getElementById('menuClose').addEventListener('click', () => setMenu(false));
mobileMenu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setMenu(false)));

// Elementen laten verschijnen bij scrollen
const io = new IntersectionObserver(entries => {
  entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
}, { threshold: 0.12 });
document.querySelectorAll('.reveal').forEach(el => io.observe(el));

// Fotogalerij: filteren per ruimte
const tiles = [...document.querySelectorAll('#masonry button')];
document.querySelectorAll('.filters button').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.filters button').forEach(b => b.classList.toggle('active', b === btn));
    const f = btn.dataset.filter;
    tiles.forEach(t => { t.hidden = f !== 'all' && t.dataset.cat !== f; });
  });
});

// Lightbox
const lb = document.getElementById('lightbox');
const lbImg = document.getElementById('lbImg');
const lbCount = document.getElementById('lbCount');
let current = [];
let index = 0;

const show = i => {
  index = (i + current.length) % current.length;
  const img = current[index].querySelector('img');
  lbImg.src = img.src;
  lbImg.alt = img.alt;
  lbCount.textContent = `${index + 1} / ${current.length}`;
};
const openLb = tile => {
  current = tiles.filter(t => !t.hidden);
  show(current.indexOf(tile));
  lb.classList.add('open');
  document.body.style.overflow = 'hidden';
};
const closeLb = () => {
  lb.classList.remove('open');
  document.body.style.overflow = '';
};

tiles.forEach(t => t.addEventListener('click', () => openLb(t)));
document.getElementById('lbClose').addEventListener('click', closeLb);
document.getElementById('lbPrev').addEventListener('click', () => show(index - 1));
document.getElementById('lbNext').addEventListener('click', () => show(index + 1));
lb.addEventListener('click', e => { if (e.target === lb) closeLb(); });
document.addEventListener('keydown', e => {
  if (!lb.classList.contains('open')) return;
  if (e.key === 'Escape') closeLb();
  if (e.key === 'ArrowLeft') show(index - 1);
  if (e.key === 'ArrowRight') show(index + 1);
});

// Swipen op mobiel
let touchX = null;
lb.addEventListener('touchstart', e => { touchX = e.touches[0].clientX; }, { passive: true });
lb.addEventListener('touchend', e => {
  if (touchX === null) return;
  const dx = e.changedTouches[0].clientX - touchX;
  if (Math.abs(dx) > 50) show(index + (dx < 0 ? 1 : -1));
  touchX = null;
});

document.getElementById('year').textContent = new Date().getFullYear();

// ---- Datums ----
// Lokale datum, niet toISOString(): die rekent naar UTC en schuift in België een dag terug.
const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const fromIso = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = fromIso(s); d.setDate(d.getDate() + n); return iso(d); };
const today = new Date(); today.setHours(0, 0, 0, 0);
const todayIso = iso(today);

// ---- Beschikbaarheidskalender ----
// In iCal is de einddatum de vertrekdag: die dag is dus niet bezet (de volgende gast kan dan aankomen).
// Klik een aankomst- en een vertrekdag aan; die komen meteen in het contactformulier.
const fIn = document.getElementById('fIn'), fOut = document.getElementById('fOut');
const fmtDay = s => fromIso(s).toLocaleDateString('nl-BE', { weekday: 'short', day: 'numeric', month: 'long' });
const nightsBetween = (a, b) => Math.round((fromIso(b) - fromIso(a)) / 864e5);
let bookedSet = new Set();
let calStatus = 'loading';
let selIn = null, selOut = null;
const view = new Date(today); view.setDate(1);

function loadBookings(data) {
  bookedSet = new Set();
  (data.booked || []).forEach(b => {
    for (let d = b.start; d < b.end; d = addDays(d, 1)) bookedSet.add(d);
  });
}

// Is er een bezette nacht tussen aankomst en vertrek?
function overlapsBooking(a, b) {
  for (let d = a; d < b; d = addDays(d, 1)) if (bookedSet.has(d)) return true;
  return false;
}

function pickDay(k) {
  if (!selIn || selOut || k <= selIn || overlapsBooking(selIn, k)) {
    selIn = k; selOut = null;
  } else {
    selOut = k;
  }
  fIn.value = selIn || '';
  fOut.value = selOut || '';
  fOut.min = addDays(selIn, 1);
  renderCalendar();
}

function month(base) {
  const y = base.getFullYear(), m = base.getMonth();
  const startDow = (new Date(y, m, 1).getDay() + 6) % 7, dim = new Date(y, m + 1, 0).getDate();
  const el = document.createElement('div'); el.className = 'month';
  const title = document.createElement('h3');
  title.textContent = new Date(y, m, 1).toLocaleDateString('nl-BE', { month: 'long', year: 'numeric' });
  const dow = document.createElement('div'); dow.className = 'dow'; dow.setAttribute('aria-hidden', 'true');
  ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'].forEach(n => { const s = document.createElement('span'); s.textContent = n; dow.appendChild(s); });
  const g = document.createElement('div'); g.className = 'days';
  for (let i = 0; i < startDow; i++) { const e = document.createElement('div'); e.className = 'cday empty'; g.appendChild(e); }
  for (let day = 1; day <= dim; day++) {
    const k = iso(new Date(y, m, day));
    const label = fromIso(k).toLocaleDateString('nl-BE', { weekday: 'long', day: 'numeric', month: 'long' });
    // Een bezette dag mag wel de vertrekdag zijn, als alle nachten ervoor vrij zijn.
    const canCheckout = selIn && !selOut && k > selIn && !overlapsBooking(selIn, k);
    let c;
    if (k < todayIso) {
      c = document.createElement('div'); c.className = 'cday past';
    } else if (bookedSet.has(k) && !canCheckout) {
      c = document.createElement('div'); c.className = 'cday booked'; c.title = 'Bezet';
      c.setAttribute('aria-label', label + ', bezet');
    } else {
      c = document.createElement('button'); c.type = 'button';
      c.className = 'cday ' + (bookedSet.has(k) ? 'booked checkout' : 'free');
      c.setAttribute('aria-label', label + (bookedSet.has(k) ? ', enkel als vertrekdag' : ', vrij'));
      c.addEventListener('click', () => pickDay(k));
    }
    c.textContent = day;
    if (k === selIn || k === selOut) { c.classList.add('sel'); c.setAttribute('aria-pressed', 'true'); }
    else if (selIn && selOut && k > selIn && k < selOut) c.classList.add('in-range');
    if (k === todayIso) c.classList.add('today');
    g.appendChild(c);
  }
  el.append(title, dow, g);
  return el;
}

// ---- Prijs voor de gekozen periode ----
const quoteBox = document.getElementById('quote');
const euro = n => '€' + n.toLocaleString('nl-BE');
const priceQuote = () => (fIn.value && fOut.value > fIn.value ? CMorePrices.quote(fIn.value, fOut.value) : null);

function renderQuote() {
  const q = priceQuote();
  quoteBox.hidden = !q;
  if (!q) return;
  const row = (label, value, cls) => {
    const r = document.createElement('div'); r.className = 'quote-row' + (cls ? ' ' + cls : '');
    const b = document.createElement('b'); b.textContent = value;
    r.append(label, b);
    return r;
  };
  const rows = q.lines.map(l => row(`${l.nights} ${l.nights === 1 ? 'nacht' : 'nachten'} × ${euro(l.rate)}`, euro(l.nights * l.rate)));
  rows.push(row('Eindschoonmaak', euro(q.cleaning)), row('Totaal', euro(q.total), 'quote-total'));
  const note = document.createElement('p'); note.className = 'quote-note';
  note.textContent = `Bij aankomst betaal je ook een waarborg van ${euro(q.deposit)}, die je terugkrijgt. Deze prijs is een richtprijs; je krijgt een bevestiging per e-mail.`;
  quoteBox.replaceChildren(...rows, note);
  if (q.tooShort) {
    const w = document.createElement('p'); w.className = 'quote-warn';
    w.textContent = `Je verblijft minimum ${CMorePrices.MIN_NIGHTS} nachten.`;
    quoteBox.prepend(w);
  }
}

function renderCalendar() {
  renderQuote();
  const box = document.getElementById('calMonths');
  const m2 = new Date(view); m2.setMonth(m2.getMonth() + 1);
  box.replaceChildren(month(view), month(m2));
  const mName = d => d.toLocaleDateString('nl-BE', { month: 'long' });
  document.getElementById('calRange').textContent = mName(view) + ' – ' + mName(m2) + ' ' + m2.getFullYear();
  const first = new Date(today); first.setDate(1);
  document.getElementById('calPrev').disabled = view <= first;

  const pick = document.getElementById('calPick');
  pick.replaceChildren();
  if (selIn && selOut) {
    const n = nightsBetween(selIn, selOut);
    pick.append(`${fmtDay(selIn)} → ${fmtDay(selOut)} · ${n} ${n === 1 ? 'nacht' : 'nachten'} · `);
    const a = document.createElement('a'); a.href = '#contact'; a.textContent = 'Vraag deze periode aan →';
    pick.appendChild(a);
  } else if (selIn) {
    pick.textContent = `Aankomst ${fmtDay(selIn)} — kies nu je vertrekdag.`;
  } else {
    pick.textContent = 'Klik op je aankomstdag en daarna op je vertrekdag.';
  }

  const s = document.getElementById('calStatus');
  s.className = 'cal-status' + (calStatus === 'ok' ? '' : ' demo');
  s.innerHTML = '<span class="dot"></span> ';
  s.append({
    loading: 'Beschikbaarheid laden…',
    ok: 'Automatisch gesynchroniseerd met onze boekingen.',
    manual: 'De kalender is nog niet gesynchroniseerd.',
    error: 'De kalender kon niet geladen worden. Probeer het later opnieuw.',
  }[calStatus]);
}

document.getElementById('calPrev').addEventListener('click', () => { view.setMonth(view.getMonth() - 1); renderCalendar(); });
document.getElementById('calNext').addEventListener('click', () => { view.setMonth(view.getMonth() + 1); renderCalendar(); });

// Datums in het formulier aanpassen werkt ook de kalender bij.
function syncFromForm() {
  selIn = fIn.value || null;
  selOut = selIn && fOut.value > selIn ? fOut.value : null;
  if (selIn) { const v = fromIso(selIn); view.setFullYear(v.getFullYear(), v.getMonth(), 1); }
  renderCalendar();
}
fIn.min = todayIso;
fIn.addEventListener('change', () => {
  fOut.min = fIn.value ? addDays(fIn.value, 1) : todayIso;
  if (fIn.value && fOut.value && fOut.value <= fIn.value) fOut.value = addDays(fIn.value, 1);
  syncFromForm();
});
fOut.addEventListener('change', syncFromForm);

renderCalendar();
fetch('/api/availability', { cache: 'no-store' })
  .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then(data => { loadBookings(data); calStatus = data.synced ? 'ok' : 'manual'; renderCalendar(); })
  .catch(() => { calStatus = 'error'; renderCalendar(); });

// ---- Contactformulier ----
// Geen server nodig: het formulier stelt een mailto-link samen en opent het e-mailprogramma van de bezoeker.
const MAIL_TO = 'joke_wouters@hotmail.com';
const contactForm = document.getElementById('contactForm');
const formMsg = document.getElementById('formMsg');
const fmtDate = s => s ? fromIso(s).toLocaleDateString('nl-BE', { day: 'numeric', month: 'long', year: 'numeric' }) : '-';

contactForm.addEventListener('submit', e => {
  e.preventDefault();
  contactForm.querySelectorAll('.field').forEach(f => f.classList.remove('invalid'));
  const f = contactForm.elements;
  const bad = [];
  if (f.name.value.trim().length < 2) bad.push(f.name);
  if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(f.email.value.trim())) bad.push(f.email);
  if (fIn.value && fOut.value && fOut.value <= fIn.value) bad.push(fOut);
  if (bad.length) {
    bad.forEach(el => el.closest('.field').classList.add('invalid'));
    bad[0].focus();
    formMsg.className = 'form-msg';
    formMsg.textContent = 'Controleer de gemarkeerde velden.';
    return;
  }
  const q = priceQuote();
  const periode = fIn.value ? `${fmtDate(fIn.value)} – ${fmtDate(fOut.value)}` : 'nog niet gekozen';
  const subject = 'Aanvraag C-More' + (fIn.value ? ` ${fmtDate(fIn.value)} – ${fmtDate(fOut.value)}` : '');
  const body = [
    f.message.value.trim(),
    '',
    `Periode: ${periode}`,
    `Aantal personen: ${f.guests.value}`,
    `Huisdier: ${f.pets.checked ? 'ja' : 'nee'}`,
    ...(q ? [`Richtprijs: ${q.nights} nachten ${euro(q.stay)} + eindschoonmaak ${euro(q.cleaning)} = ${euro(q.total)} (waarborg ${euro(q.deposit)})`] : []),
    '',
    `Naam: ${f.name.value.trim()}`,
    `E-mail: ${f.email.value.trim()}`,
    `Telefoon: ${f.phone.value.trim() || '-'}`,
  ].join('\n').trim();
  window.location.href = `mailto:${MAIL_TO}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  formMsg.className = 'form-msg ok';
  formMsg.textContent = 'Je e-mailprogramma wordt geopend. Vergeet niet op verzenden te klikken.';
});
