/* Deterministic animation timing helpers shared across all scenes */
window.DM = {
  clamp01(v) {
    return Math.max(0, Math.min(1, v));
  },
  seg(t, start, end) {
    if (end <= start) return t >= end ? 1 : 0;
    return this.clamp01((t - start) / (end - start));
  },
  easeOutCubic(x) {
    const t = this.clamp01(x);
    return 1 - Math.pow(1 - t, 3);
  },
  easeInOutCubic(x) {
    const t = this.clamp01(x);
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  },
  easeOutExpo(x) {
    const t = this.clamp01(x);
    return t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
  },
  lerp(a, b, x) {
    return a + (b - a) * x;
  },
  revealStyle(el, p, yShift = 18) {
    if (!el) return;
    const e = this.easeOutCubic(p);
    el.style.opacity = e.toFixed(4);
    el.style.transform = `translate3d(0, ${(1 - e) * yShift}px, 0)`;
  },
  setStrokeDraw(el, length, p) {
    if (!el) return;
    const e = this.easeInOutCubic(p);
    el.style.strokeDasharray = `${length}`;
    el.style.strokeDashoffset = `${length * (1 - e)}`;
  },
  pointAlong(pathEl, p) {
    if (!pathEl) return { x: 0, y: 0, angle: 0 };
    const total = pathEl.getTotalLength();
    const d = this.clamp01(p) * total;
    const pt = pathEl.getPointAtLength(d);
    const pt2 = pathEl.getPointAtLength(Math.min(total, d + 2));
    const angle = Math.atan2(pt2.y - pt.y, pt2.x - pt.x) * (180 / Math.PI);
    return { x: pt.x, y: pt.y, angle };
  }
};
