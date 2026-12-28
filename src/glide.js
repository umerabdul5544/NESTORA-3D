// How the page itself moves. The wheel rolls out softly (Lenis) instead of jumping in steps, and what comes into view rises with Motion,
// which hands its movement to the browser's own animation engine: it stays smooth even while the palace is being drawn.
import Lenis from 'lenis';
import { animate } from 'motion/mini';
import { inView, stagger } from 'motion';

export const still = matchMedia('(prefers-reduced-motion: reduce)').matches, SOFT = [.16, 1, .3, 1];
// fingers keep the browser's own scrolling, which is already soft; so does anyone who asked for less movement
export const glide = still ? null : new Lenis({ lerp: .13, wheelMultiplier: 1, prevent: (n) => n.id === 'menu', autoRaf: false });
if (glide) { document.documentElement.classList.add('glides'); const roll = (t) => { glide.raf(t); requestAnimationFrame(roll); }; requestAnimationFrame(roll); }

export const toTop = () => (glide ? glide.scrollTo(0, { immediate: true, force: true }) : scrollTo({ top: 0, behavior: 'instant' }));
export function links() {
  if (!glide) return;
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('a[href^="#"]'); if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; const to = document.getElementById(a.hash.slice(1)); if (!to) return;
    e.preventDefault(); history.pushState(null, '', a.hash); const far = Math.abs(to.getBoundingClientRect().top) / innerHeight;
    glide.scrollTo(a.hash === '#top' ? 0 : to, { duration: Math.min(2.4, 1 + far * .12), easing: (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2) });
    if (!to.hasAttribute('tabindex')) { to.tabIndex = -1; to.addEventListener('blur', () => to.removeAttribute('tabindex'), { once: true }); } to.focus({ preventScroll: true });      // the keyboard goes on from here as well
  });
}
// one or several things come up out of a soft fade; afterwards the style sheet is in charge again
export function rise(el, { y = 22, time = .9, each = 0, delay = 0 } = {}) {
  if (still) return; const all = el.length === undefined ? [el] : [...el]; if (!all.length) return;
  return animate(all, { opacity: [0, 1], transform: [`translateY(${y}px)`, 'translateY(0px)'] }, { duration: time, ease: SOFT, delay: each ? stagger(each, { startDelay: delay }) : delay }).then(() => all.forEach((q) => { q.style.opacity = q.style.transform = ''; }));
}
export const seen = (el, f) => { const stop = inView(el, () => { stop(); f(); }, { margin: '0px 0px -8% 0px' }); };
