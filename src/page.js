// Everything that is ordinary page: menu, paint choice, reveals and the contact form.
import { links, rise, seen, still } from './glide.js';
const THUMBS = import.meta.glob('./thumbs/*.webp', { eager: true, query: '?inline', import: 'default' });   // carried inside the script, so they cannot go missing
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const ENDPOINT = import.meta.env.VITE_BOOKING_ENDPOINT || '';

export function setupPage({ PAINTS }) {
  // menu
  const menu = $('#menu'), open = $('.menu-open'); const shut = () => menu.close();
  links(); open.addEventListener('click', () => { menu.showModal(); rise($$('nav a', menu), { y: 30, time: .7, each: .028, delay: .12 }); }); $('.menu-close').addEventListener('click', shut); $$('a', menu).forEach((a) => a.addEventListener('click', shut));

  // headings arrive word by word
  $$('[data-split]').forEach((el) => { const words = el.textContent.trim().split(/ /); el.setAttribute('aria-label', el.textContent.trim()); if (!/^H\d$/.test(el.tagName)) el.setAttribute('role', 'text'); el.replaceChildren(...words.flatMap((w, i) => { const o = document.createElement('span'), n = document.createElement('span'); o.className = 'w'; o.setAttribute('aria-hidden', 'true'); n.style.setProperty('--i', i); n.textContent = w; o.append(n); return i ? [' ', o] : [o]; })); });
  $$('.specs div').forEach((d) => d.style.setProperty('--i', [...d.parentNode.children].indexOf(d)));

  // one choice of finish, used by the house and carried into the form
  const list = $('.paints'), chosen = $('#paint-name'), summary = $('#b-paint');
  list.append(...PAINTS.map((p, i) => { const l = document.createElement('label'), r = document.createElement('input'), s = document.createElement('span'); r.type = 'radio'; r.name = 'paint'; r.value = p.id; r.checked = !i; r.setAttribute('aria-label', p.name); s.style.setProperty('--c', p.hex); const pic = THUMBS['./thumbs/' + p.id + '.webp']; if (pic) s.innerHTML = '<img src="' + pic + '" width="300" height="240" alt="">'; l.append(r, s); r.addEventListener('change', () => { chosen.textContent = p.name; summary.value = p.id; document.dispatchEvent(new CustomEvent('paint', { detail: p })); }); return l; }));
  summary.append(...PAINTS.map((p) => new Option(p.name, p.id)));
  summary.addEventListener('change', () => { const r = $(`input[name=paint][value=${summary.value}]`); r.checked = true; r.dispatchEvent(new Event('change')); });

  // the header steps aside while reading down and returns on the way up; the 3D controls leave with the story
  const root = document.documentElement, sheet = $('.sheet'); let lastY = scrollY, sheetTop = 0; const mark = (n, on) => { if (root.classList.contains(n) !== on) root.classList.toggle(n, on); }, where = () => { sheetTop = sheet.getBoundingClientRect().top + scrollY; }; where(); addEventListener('resize', where); document.fonts?.ready.then(where);
  addEventListener('scroll', () => { const y = scrollY, t = sheetTop - y; mark('leaving', t < innerHeight * .9); mark('on-sheet', t < 60); if (Math.abs(y - lastY) > 6) { mark('away', t < innerHeight * .5 && y > lastY); lastY = y; } }, { passive: true });
  $('.top').addEventListener('focusin', () => root.classList.remove('away'));

  // reveals: once, small, only for what is still below the fold
  if (!still && 'IntersectionObserver' in window) $$('[data-in]').forEach((el) => { el.classList.add('wait'); seen(el, () => { rise(el, { y: 26 }); el.classList.remove('wait'); }); });
  // two things after the story still follow the scroll: the gallery slides sideways and the years fill with light
  const strip = $('.strip'), rail = $('.rail'), gal = $('.gallery'), years = $$('.story b'), wide = matchMedia('(min-width: 761px) and (prefers-reduced-motion: no-preference)');
  const flow = () => { const h = innerHeight; if (scrollY < sheetTop - h * 1.2) return; if (wide.matches) { const r = gal.getBoundingClientRect(), run = r.height - h; if (r.top < h && r.bottom > 0) rail.style.transform = `translate3d(${-Math.min(1, Math.max(0, -r.top / run)) * Math.max(0, rail.scrollWidth - strip.clientWidth)}px,0,0)`; } else rail.style.transform = '';
    for (const b of years) { const r = b.getBoundingClientRect(); if (r.top < h && r.bottom > 0) b.style.setProperty('--fill', Math.round(Math.min(1, Math.max(0, (h * .92 - r.top) / (h * .55))) * 100) + '%'); } };
  const size = () => { gal.style.height = wide.matches ? innerHeight + Math.max(0, rail.scrollWidth - strip.clientWidth) + 'px' : ''; flow(); }; size(); addEventListener('resize', size); document.fonts?.ready.then(size); let due = 0; addEventListener('scroll', () => { if (!due) due = requestAnimationFrame(() => { due = 0; flow(); }); }, { passive: true });

  // the form
  const form = $('#booking'), say = $('#booking-status'), btn = $('button[type=submit]', form);
  const rules = { 'b-name': (v) => v.trim().length > 1 || 'Enter your name.', 'b-contact': (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) || /^\+?[\d\s()-]{7,20}$/.test(v.trim()) || 'Enter a phone number or an email address.' };
  const check = (id) => { const el = $('#' + id), r = rules[id](el.value), err = $(`#${id}-error`); err.textContent = r === true ? '' : r; el.setAttribute('aria-invalid', String(r !== true)); return r === true; };
  for (const id in rules) { const el = $('#' + id); el.addEventListener('blur', () => { if (el.value) check(id); }); el.addEventListener('input', () => { if (el.getAttribute('aria-invalid') === 'true') check(id); }); }
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); const bad = Object.keys(rules).filter((id) => !check(id)); if (bad.length) { $('#' + bad[0]).focus(); return; }
    if (!ENDPOINT) { say.dataset.kind = 'error'; say.textContent = 'This form is not connected to an inbox yet, so nothing was sent.'; return; }
    btn.disabled = true; btn.textContent = 'Sending'; say.textContent = '';
    try { const r = await fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(form))), signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error(r.status); say.dataset.kind = 'ok'; say.textContent = 'Request sent. We will reply soon.'; form.reset(); }
    catch { say.dataset.kind = 'error'; say.textContent = 'The request did not go through. Your details are still here, so please try again.'; }
    btn.disabled = false; btn.textContent = 'Send my request';
  });
}
