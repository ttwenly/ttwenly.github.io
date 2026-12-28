'use strict';

(() => {
  const $ = id => document.getElementById(id);
  const story = $('story');
  const scenes = { welcome: $('welcome'), envelope: $('envelope-scene'), reading: $('reading'), final: $('final') };
  const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
  let state = 'welcome';
  let activeScene = 'welcome';
  let noClicks = 0;

  const setState = next => {
    state = next;
    story.dataset.state = next;
  };
  const pause = ms => new Promise(resolve => window.setTimeout(resolve, motionPreference.matches ? 10 : ms));
  const focusHeading = scene => {
    const heading = scenes[scene].querySelector('h1, h2');
    if (heading) {
      try { heading.focus({ preventScroll: true }); } catch (_) { heading.focus(); }
    }
  };
  function showScene(next, focus = true) {
    scenes[activeScene].hidden = true;
    scenes[activeScene].classList.remove('leaving');
    activeScene = next;
    scenes[next].hidden = false;
    window.scrollTo(0, 0);
    if (focus) focusHeading(next);
  }

  $('no').addEventListener('click', () => {
    if (state !== 'welcome') return;
    noClicks++;
    if (noClicks === 1) {
      $('no').classList.add('no-nudge');
      $('no-message').textContent = 'Хорошо, сюрприз никуда не денется ♡';
    } else {
      $('no').classList.remove('no-nudge');
      $('no-message').textContent = 'Можешь посмотреть, когда захочешь.';
    }
  });

  $('yes').addEventListener('click', async () => {
    if (state !== 'welcome') return;
    setState('transition');
    $('yes').disabled = true;
    $('no').disabled = true;
    scenes.welcome.classList.add('leaving');
    await pause(370);
    setState('envelope');
    showScene('envelope');
  });

  async function openEnvelope() {
    if (state !== 'envelope') return;
    setState('opening');
    $('open-envelope').disabled = true;
    $('open-hint').disabled = true;
    scenes.envelope.classList.add('opening');
    await pause(3690);
    scenes.envelope.classList.remove('opening');
    scenes.envelope.classList.add('opened');
    $('open-envelope').hidden = true;
    $('envelope-caption').hidden = true;
    $('ready-caption').hidden = false;
    $('letter-preview').disabled = false;
    setState('opened');
    // Focus a stationary control; touch users can also tap the physical letter.
    $('read-letter').focus({ preventScroll: true });
  }
  $('open-envelope').addEventListener('click', openEnvelope);
  $('open-hint').addEventListener('click', openEnvelope);

  async function openLetter() {
    if (state !== 'opened') return;
    setState('unfolding');
    $('letter-preview').disabled = true;
    $('read-letter').disabled = true;
    scenes.envelope.classList.remove('opened');
    scenes.envelope.classList.add('unfolding');
    await pause(840);
    setState('reading');
    showScene('reading', false);
    const reveals = Array.from(scenes.reading.querySelectorAll('.reveal'));
    const delays = [120, 170, 360, 750, 900, 800, 650, 550];
    for (let i = 0; i < reveals.length; i++) {
      await pause(delays[i] || 550);
      reveals[i].classList.add('visible');
      if (i === 0) focusHeading('reading');
    }
    $('finish').disabled = false;
  }
  $('letter-preview').addEventListener('click', openLetter);
  $('read-letter').addEventListener('click', openLetter);

  function celebrate() {
    if (motionPreference.matches) return;
    const container = $('confetti');
    container.replaceChildren();
    const colors = ['#c87999', '#e8aabc', '#c4a2c9', '#d4af75', '#f6cdd6'];
    const fragment = document.createDocumentFragment();
    for (let i = 0; i < 43; i++) {
      const piece = document.createElement('span');
      const heart = i % 5 === 0;
      piece.className = 'confetti-piece' + (heart ? ' heart' : '');
      if (heart) piece.textContent = '♡';
      piece.style.setProperty('--x', (i * 37 % 100) + '%');
      piece.style.setProperty('--size', (5 + Math.random() * 6) + 'px');
      piece.style.setProperty('--color', colors[i % colors.length]);
      piece.style.setProperty('--duration', (3 + Math.random() * 2.2) + 's');
      piece.style.setProperty('--delay', (Math.random() * .9) + 's');
      piece.style.setProperty('--sway', (Math.random() * 140 - 70) + 'px');
      piece.style.setProperty('--spin', (Math.random() * 650 - 325) + 'deg');
      fragment.appendChild(piece);
    }
    container.appendChild(fragment);
    window.setTimeout(() => { container.replaceChildren(); }, 6500);
  }

  $('finish').addEventListener('click', async () => {
    if (state !== 'reading' || $('finish').disabled) return;
    setState('finishing');
    $('finish').disabled = true;
    scenes.reading.classList.add('leaving');
    await pause(370);
    setState('final');
    document.body.classList.add('celebrated');
    showScene('final');
    celebrate();
  });
})();
