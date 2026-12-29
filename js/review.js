/* "Spot what the AI missed": tap the lines of the draft that do not match the conversation.
   The words are in index.html. A line with a [data-fix] inside it is a mistake. Works without 3D. */
(() => {
  const section = document.querySelector('#review');
  if (!section) return;
  const lines = [...section.querySelectorAll('.draft button')];
  const fixOf = (line) => line.querySelector('[data-fix]');
  const wrong = lines.filter(fixOf);
  const original = new Map(lines.map((line) => [line, line.innerHTML]));
  const found = section.querySelector('.found');
  const why = section.querySelector('.why');
  const action = section.querySelector('.verdict button');
  let left = new Set(wrong);

  /** Nimmi acts this out when the 3D room is running (see js/home.js). */
  const react = (kind) => {
    if (window.portfolioReading) window.portfolioReading.reaction = { kind, at: performance.now() / 1000 };
  };

  function correct(line) {
    left.delete(line);
    const slip = fixOf(line);
    const before = document.createElement('del');
    const after = document.createElement('ins');
    before.textContent = slip.textContent;
    after.textContent = slip.dataset.fix;
    slip.replaceWith(before, ' ', after);
    line.classList.add('fixed');
  }

  function score() {
    found.textContent = `${wrong.length - left.size} of ${wrong.length} found`;
    action.textContent = left.size ? 'Show me the answers' : 'Start again';
  }

  for (const line of lines)
    line.addEventListener('click', () => {
      if (left.has(line)) {
        correct(line);
        react('cheer');
        why.textContent = line.dataset.why + (left.size ? '' : ' That’s all three. The note is ready for the doctor to check.');
      } else {
        if (!line.matches('.fixed')) {
          line.classList.add('fine');
          react('doubt');
        }
        why.textContent = line.dataset.why;
      }
      score();
      why.scrollIntoView({ block: 'nearest' }); // on phones the reason can sit below the screen
    });

  action.addEventListener('click', () => {
    if (left.size) {
      left.forEach(correct);
      why.textContent = 'The knee, the allergy and the follow-up were wrong. The corrections are marked in the note.';
    } else {
      left = new Set(wrong);
      lines.forEach((line) => {
        line.innerHTML = original.get(line);
        line.classList.remove('fixed', 'fine');
      });
      why.textContent = '';
    }
    score();
  });

  section.hidden = false;
  document.querySelector('.job .try').hidden = false;
})();
