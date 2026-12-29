/* The page's useful controls do not depend on Three.js or WebGL. */
(() => {
  const root = document.documentElement;
  const bar = document.querySelector('.bar');
  const links = [...bar.querySelectorAll('nav a')];
  const sections = links.map(a => document.querySelector(a.hash));
  const jobs = [...document.querySelectorAll('[data-job]')];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  // One scroll sample drives the timeline, the desk prop and the camera.
  const compact = matchMedia('(max-width: 760px), (max-aspect-ratio: 95/100)');
  const reading = window.portfolioReading = { compact, job: null, progress: 0 };
  let pending = false;
  function update() {
    pending = false;
    const height = Math.max(1, innerHeight);
    const line = bar.offsetHeight + Math.min(height * .25, 160);
    const max = root.scrollHeight - height;
    const tops = sections.map(section => section.getBoundingClientRect().top);
    const readingLine = height * (compact.matches ? .7 : .5);
    const current = jobs.find(job => {
      const r = job.getBoundingClientRect();
      return r.top <= readingLine && readingLine < r.bottom;
    });
    reading.job = current?.dataset.job ?? null;
    reading.progress = tops.reduce((sum, top) => sum + Math.min(1, Math.max(0, 1 - top / height)), 0);
    let active = -1;
    tops.forEach((top, i) => { if (top <= line) active = i; });
    if (max > 0 && scrollY >= max - 2) active = sections.length - 1;
    bar.classList.toggle('on', scrollY > Math.min(100, height * .15));
    links.forEach((link, i) => {
      if (i === active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    root.style.setProperty('--read-progress', max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0);
    jobs.forEach(job => job.classList.toggle('is-current', job === current));
  }
  function schedule() {
    if (!pending) {
      pending = true;
      requestAnimationFrame(update);
    }
  }
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule, { passive: true });
  addEventListener('load', schedule, { once: true });
  addEventListener('pageshow', schedule);
  document.fonts?.ready?.then(schedule);
  new MutationObserver(schedule).observe(root, { attributes: true, attributeFilter: ['class'] });
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(schedule).observe(document.body);
  update();

  if (!motion.matches && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('arrived');
        observer.unobserve(entry.target);
      });
    }, { threshold: .15 });
    document.querySelectorAll('.job .copy, .about .copy, .contact .copy').forEach(el => observer.observe(el));
  }
  const copy = document.querySelector('#copy');
  const status = document.querySelector('#copy-status');
  if (copy && navigator.clipboard?.writeText) {
    copy.hidden = false;
    let reset;
    copy.addEventListener('click', async () => {
      clearTimeout(reset);
      try {
        await navigator.clipboard.writeText(copy.dataset.email);
        copy.textContent = 'Copied';
        status.textContent = 'Email address copied to clipboard.';
      } catch {
        copy.textContent = 'Try again';
        status.textContent = 'Could not copy the email. You can use the email link instead.';
      }
      reset = setTimeout(() => { copy.textContent = 'Copy email'; status.textContent = ''; }, 2200);
    });
  }
})();
