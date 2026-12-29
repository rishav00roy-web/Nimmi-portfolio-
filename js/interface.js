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
    }, { rootMargin: '0px 0px -6% 0px' });
    document.querySelectorAll('.job .copy, .review .copy, .about .copy, .contact .copy').forEach(el => {
      el.classList.add('arriving');
      observer.observe(el);
    });
  }
  // Slide each contact card sideways when it would hang off the screen.
  document.querySelectorAll('.social li').forEach(item => {
    const card = item.querySelector('.card');
    const settle = () => {
      const icon = item.getBoundingClientRect();
      const left = icon.left + icon.width / 2 - card.offsetWidth / 2;
      const spare = root.clientWidth - 12 - card.offsetWidth;
      item.style.setProperty('--shift', Math.max(12, Math.min(left, spare)) - left + 'px');
    };
    item.addEventListener('pointerenter', settle);
    item.addEventListener('focusin', settle);
  });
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

// A local enquiry builder. Only the visitor's email app sends the message.
(() => {
  const panel = document.querySelector('#enquiry');
  if (!panel) return;
  const steps = [
    ['What brings you here?', 'A professional question', 'Sharing an idea', 'Just saying hello'],
    ['Which area interests you?', 'Medical scribing', 'AI note review', 'Clinical data', 'Insurance claims', 'Other'],
    ['Who are you writing for?', 'A clinic or hospital', 'A company', 'Myself'],
    ['When would you like a reply?', 'This week', 'This month', 'No rush'],
    ['What would help next?', 'An email reply', 'A short call', 'Nothing, just a note']
  ];
  const answers = [];
  const title = panel.querySelector('h3');
  const choices = panel.querySelector('.choices');
  const back = panel.querySelector('button');
  const progress = panel.querySelector('progress');
  function render(focus = true) {
    const i = answers.length;
    const done = i === steps.length;
    panel.querySelector('small').textContent = done ? '5 of 5 complete' : 'Question ' + (i+1) + ' of 5';
    progress.value = Math.min(i+1,5);
    title.textContent = done ? 'Review your email' : steps[i][0];
    choices.replaceChildren();
    back.hidden = !i;
    if (done) {
      const summary = document.createElement('p');
      summary.textContent = answers.join(' · ');
      const email = document.createElement('a');
      email.className = 'key';
      email.textContent = 'Open email draft';
      const body = 'Hi Nimmi,\n\n' + answers.map((answer,n) => steps[n][0] + ' ' + answer).join('\n') + '\n\n';
      email.href = document.querySelector('.mail').href + '?subject=' + encodeURIComponent(answers[0]+' | '+answers[1]) + '&body=' + encodeURIComponent(body);
      const reset = document.createElement('button');
      reset.textContent = 'Start over';
      reset.onclick = () => { answers.length = 0; render(); };
      choices.append(summary, email, reset);
    } else {
      for (const answer of steps[i].slice(1)) {
        const button = document.createElement('button');
        button.textContent = answer;
        button.onclick = () => { answers.push(answer); render(); };
        choices.append(button);
      }
    }
    if (focus) title.focus({preventScroll:true});
  }
  back.onclick = () => { answers.pop(); render(); };
  render(false);
  panel.hidden = false;
})();
