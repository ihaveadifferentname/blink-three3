// Plays the films of the app on the phones (src/app): <div class="phone" data-film="send">. The page holds one screen of each film;
// the rest comes from /flows/<film>.svg when the phone comes into view. A film stops while nobody can see it, when somebody
// presses the pause button, and it never starts for people who switched off motion.
(() => {
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const still = matchMedia('(prefers-reduced-motion: reduce)'), files = {};
  let count = 0;
  const file = (name) => (files[name] ??= fetch(`/flows/${name}.svg`).then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); }));
  const EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)';

  class Film {
    runs = false; moves = new Set(); go = null; timer = 0; left = 0; since = 0; on = null;
    constructor(phone) {
      this.phone = phone; this.stage = phone.querySelector('.shots'); this.finger = phone.querySelector('.tap');
      this.box = phone.closest('.pic, .snap');
      this.box?.querySelector('[data-pause]')?.addEventListener('click', () => { this.stopped = this.runs; if (this.runs) this.pause(); else this.play(); });
      if (still.matches) this.show();
    }
    show() { this.box?.classList.toggle('is-paused', !this.runs); }
    async play() {
      if (this.runs) return;
      this.runs = true; this.show();
      this.moves.forEach((m) => m.play());
      if (this.go) this.tick();
      if (this.started) return;
      this.started = true;
      try { await this.load(); } catch { this.started = false; return; }
      this.roll();
    }
    pause() {
      if (!this.runs) return;
      this.runs = false; this.show(); clearTimeout(this.timer);
      if (this.go) this.left -= performance.now() - this.since;
      this.moves.forEach((m) => m.pause());
    }
    // A clock that stands still while the film does
    tick() { this.since = performance.now(); this.timer = setTimeout(() => { const go = this.go; this.go = null; go(); }, Math.max(0, this.left)); }
    wait(ms) { return new Promise((go) => { this.go = go; this.left = ms; if (this.runs) this.tick(); }); }
    async move(el, frames, duration, more) {
      const m = el.animate(frames, { duration, easing: EASE, ...more });
      this.moves.add(m); if (!this.runs) m.pause();
      await m.finished.catch(() => {});
      this.moves.delete(m);
    }
    async load() {
      const text = (await file(this.phone.dataset.film)).replace(/§/g, `f${++count}`);
      const film = new DOMParser().parseFromString(text, 'image/svg+xml').documentElement;
      this.shots = $$('.shot', film).map((g) => document.importNode(g, true));
      this.poster = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      this.poster.append(...this.stage.childNodes);
      this.shots.forEach((g) => { g.style.display = 'none'; g.steps = JSON.parse(g.dataset.steps); });
      this.stage.append(this.poster, ...this.shots);
      this.on = this.poster;
    }
    state(shot, s = 0) { $$('[data-at]', shot).forEach((g) => { g.style.display = g.dataset.at.split(' ').includes(String(s)) ? '' : 'none'; }); }
    async come(shot, how) {
      const old = this.on; this.on = shot;
      $$('.ty', shot).forEach((x) => { x.full ??= x.textContent; x.textContent = x.full; });
      $$('.sc, .th', shot).forEach((x) => { x.style.transform = ''; });
      this.state(shot, shot.steps[0].s);
      shot.at = 0;
      if (how === 'fade' && shot.steps[0].scroll) { shot.at = shot.steps[0].scroll; shot.querySelector('.sc').style.transform = `translateY(${shot.at}px)`; }
      if (old === shot) return;
      if (how === 'back') this.stage.insertBefore(shot, old); else this.stage.append(shot);
      shot.style.display = '';
      const x = (v) => ({ transform: `translateX(${v}px)` }), y = (v) => ({ transform: `translateY(${v}px)` });
      if (how === 'fade') await this.move(shot, [{ opacity: 0 }, { opacity: 1 }], 240, { easing: 'ease' });
      else if (how === 'up') await this.move(shot, [y(780), y(0)], 380);
      else if (how === 'back') await Promise.all([this.move(old, [x(0), x(362)], 340), this.move(shot, [x(-110), x(0)], 340)]);
      else await Promise.all([this.move(old, [x(0), x(-110)], 340), this.move(shot, [x(362), x(0)], 340)]);
      old.style.display = 'none';
    }
    async tap([x, y]) {
      this.finger.setAttribute('transform', `translate(${x} ${y})`);
      const [wave, dot] = this.finger.children;
      this.move(wave, [{ opacity: 0, transform: 'scale(0.5)' }, { opacity: 0.95, transform: 'scale(0.6)', offset: 0.3 }, { opacity: 0, transform: 'scale(2.1)' }], 620, { easing: 'ease-out' });
      this.move(dot, [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], 560, { easing: 'linear' });
      await this.wait(400);
    }
    async drag(shot, [x, y], by) {
      const thumb = shot.querySelector('.th'), dot = this.finger.children[1];
      this.finger.setAttribute('transform', `translate(${x} ${y})`);
      await this.move(dot, [{ opacity: 0 }, { opacity: 1 }], 180, { fill: 'forwards' });
      const way = [{ transform: 'translateX(0px)' }, { transform: `translateX(${by}px)` }], pull = { easing: 'cubic-bezier(0.5, 0, 0.3, 1)' };
      this.move(dot, way, 620, pull);
      await this.move(thumb, way, 620, pull);
      thumb.style.transform = `translateX(${by}px)`;
      dot.getAnimations().forEach((m) => m.cancel());
      await this.wait(180);
    }
    async type(shot) {
      const word = $$('.ty', shot).find((x) => !x.closest('[style*="none"]'));
      if (!word) return;
      word.textContent = '';
      for (const letter of word.full) { word.textContent += letter; await this.wait(letter === ' ' ? 90 : 55); }
    }
    async roll() {
      for (;;) for (const [i, shot] of this.shots.entries()) {
        await this.come(shot, i ? shot.steps[0].come ?? 'next' : 'fade');
        for (const step of shot.steps) {
          this.state(shot, step.s);
          if (step.type) await this.type(shot);
          if (step.scroll !== undefined && step.scroll !== shot.at) {
            const list = shot.querySelector('.sc'), to = { transform: `translateY(${step.scroll}px)` };
            await this.move(list, [{ transform: `translateY(${shot.at}px)` }, to], 300 + Math.min(500, Math.abs(step.scroll - shot.at)), { easing: 'cubic-bezier(0.4, 0, 0.2, 1)' });
            Object.assign(list.style, to); shot.at = step.scroll;
          }
          await this.wait(step.hold ?? 0);
          if (step.drag) await this.drag(shot, step.tap, step.drag); else if (step.tap) await this.tap(step.tap);
        }
      }
    }
  }

  const seen = new IntersectionObserver((list) => list.forEach(({ target, isIntersecting }) => {
    const film = target.film;
    if (!isIntersecting) film.pause(); else if (!film.stopped && !still.matches) film.play();
  }), { threshold: 0.25 });
  const find = () => $$('.phone[data-film]').forEach((phone) => { if (!phone.film) { phone.film = new Film(phone); seen.observe(phone); } });
  find();
  // pages that go on without a reload
  ['blink:more', 'blinkdev:page'].forEach((x) => document.addEventListener(x, find));
})();
