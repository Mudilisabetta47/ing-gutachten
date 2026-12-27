/**
 * Framework-free scroll and pointer effects. Only transform, opacity, clip-path
 * and a short blur are written, so scrolling never triggers layout.
 */

const clamp = (v: number) => Math.min(1, Math.max(0, v));
/** Position of v between from and to, as 0..1. */
const range = (v: number, from: number, to: number) => clamp((v - from) / (to - from));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** How each following picture is uncovered; every act gets its own gesture. */
const UNCOVER = [
  (t: number) => `circle(${(t * 82).toFixed(2)}% at 50% 62%)`, // iris around the grille
  (t: number) => `inset(0 ${((1 - t) * 100).toFixed(2)}% 0 0)`, // wipe across
  (t: number) => `inset(${((1 - t) * 100).toFixed(2)}% 0 0 0)`, // rises from below
];

/**
 * A tall section with a pinned stage. The stage opens to full bleed as it
 * arrives; scrolling on uncovers one picture after the other and hands the
 * caption over.
 */
export function sceneFrame(section: HTMLElement) {
  const box = section.getBoundingClientRect();
  const view = window.innerHeight;
  // While the stage is pinned it owns the whole screen: the header steps aside.
  if (box.height && box.top <= 1 && box.bottom >= view - 1) document.documentElement.dataset.immersive = 'true';
  else delete document.documentElement.dataset.immersive;
  if (!box.height || box.bottom < 0 || box.top > view) return;

  const stage = section.querySelector<HTMLElement>('[data-stage]');
  const layers = section.querySelectorAll<HTMLElement>('[data-layer]');
  if (!stage || !layers.length) return;
  const count = layers.length;
  const p = range(-box.top, 0, box.height - view) * count;
  const entry = ease(range(view - box.top, view * 0.25, view));

  stage.style.clipPath = `inset(${((1 - entry) * 9).toFixed(2)}% ${((1 - entry) * 7).toFixed(2)}%)`;

  layers.forEach((layer, i) => {
    const uncovered = i === 0 ? 1 : ease(range(p, i - 0.34, i + 0.06));
    layer.style.visibility = uncovered > 0 ? 'visible' : 'hidden';
    if (i > 0) layer.style.clipPath = UNCOVER[(i - 1) % UNCOVER.length]!(uncovered);
    const picture = layer.firstElementChild as HTMLElement | null;
    const local = range(p, i - 0.34, i + 1);
    if (picture) picture.style.transform = `scale(${(1.16 - 0.14 * local).toFixed(4)}) translateY(${((0.5 - local) * 1.6).toFixed(3)}%)`;
  });

  // The first picture starts almost dark: the lights come on as you scroll.
  const shade = section.querySelector<HTMLElement>('[data-shade]');
  if (shade) shade.style.opacity = (0.72 * (1 - ease(range(p, 0, 0.45)))).toFixed(3);

  section.querySelectorAll<HTMLElement>('[data-text]').forEach((text, i) => {
    const enter = i === 0 ? entry : ease(range(p, i - 0.1, i + 0.2));
    const leave = i === count - 1 ? 0 : ease(range(p, i + 0.62, i + 0.88));
    const shown = enter * (1 - leave);
    text.style.opacity = shown.toFixed(3);
    text.style.transform = `translate3d(0, ${((1 - enter) * 42 - leave * 42).toFixed(1)}px, 0)`;
    text.style.filter = shown > 0.99 ? 'none' : `blur(${((1 - shown) * 12).toFixed(1)}px)`;
  });

  section.querySelectorAll<HTMLElement>('[data-bar]').forEach((bar, i) => {
    bar.style.transform = `scaleX(${range(p, i, i + 1).toFixed(4)})`;
  });
}

/** A full-bleed picture that widens from a framed window while it scrolls in. */
export function windowFrame(el: HTMLElement) {
  const box = el.getBoundingClientRect();
  const view = window.innerHeight;
  if (!box.height || box.bottom < 0 || box.top > view) return;
  const t = ease(range(view - box.top, 0, view * 0.85));
  el.style.clipPath = t >= 1 ? 'none' : `inset(${((1 - t) * 7).toFixed(2)}% ${((1 - t) * 9).toFixed(2)}% 0)`;
}

/** Runs an effect on every scroll frame; does nothing for reduced motion. */
export function onScrollFrame(el: HTMLElement, frame: (el: HTMLElement) => void) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
  const run = () => frame(el);
  run();
  window.addEventListener('scroll', run, { passive: true });
  window.addEventListener('resize', run);
  return () => {
    window.removeEventListener('scroll', run);
    window.removeEventListener('resize', run);
  };
}

/** The element leans a few pixels towards a precise pointer. */
export function magnetic(el: HTMLElement, strength = 0.22, limit = 7) {
  if (!window.matchMedia('(pointer: fine) and (prefers-reduced-motion: no-preference)').matches) return () => {};
  let x = 0;
  let y = 0;
  const pull = (value: number) => Math.max(-limit, Math.min(limit, value * strength));
  const move = (e: PointerEvent) => {
    const box = el.getBoundingClientRect();
    // Measure from the resting position, not from where the element has moved to.
    x = pull(e.clientX - (box.left - x + box.width / 2));
    y = pull(e.clientY - (box.top - y + box.height / 2));
    el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
  };
  const leave = () => {
    x = y = 0;
    el.style.transform = '';
  };
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerleave', leave);
  return () => {
    el.removeEventListener('pointermove', move);
    el.removeEventListener('pointerleave', leave);
  };
}
