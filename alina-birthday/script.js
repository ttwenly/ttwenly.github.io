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

  // The playful secondary button dodges every attempt, including a touch on iOS.
  const noButton = $('no');
  noButton.style.position = 'relative';
  noButton.style.zIndex = '2';
  noButton.style.transition = 'transform .2s cubic-bezier(.2,.8,.25,1)';
  $('yes').style.position = 'relative';
  $('yes').style.zIndex = '3';

  function dodgeNo(event) {
    if (state !== 'welcome') return;
    event.preventDefault();

    const rect = noButton.getBoundingClientRect();
    // Read the current interpolated translation, so rapid taps do not accumulate errors.
    const matrix = window.getComputedStyle(noButton).transform;
    const values = matrix === 'none' ? [] : matrix.slice(matrix.indexOf('(') + 1, -1).split(',').map(Number);
    const tx = values.length === 16 ? values[12] : (values[4] || 0);
    const ty = values.length === 16 ? values[13] : (values[5] || 0);
    const baseX = rect.left - tx;
    const baseY = rect.top - ty;
    const viewport = window.visualViewport;
    const pad = window.getComputedStyle(story);
    const edge = name => Math.max(18, parseFloat(pad[name]) || 0);
    const left = (viewport ? viewport.offsetLeft : 0) + edge('paddingLeft');
    const top = (viewport ? viewport.offsetTop : 0) + edge('paddingTop');
    const right = (viewport ? viewport.offsetLeft + viewport.width : window.innerWidth) - edge('paddingRight') - rect.width;
    const bottom = (viewport ? viewport.offsetTop + viewport.height : window.innerHeight) - edge('paddingBottom') - rect.height;
    if (right < left || bottom < top) return;

    const cx = (left + right) / 2;
    const cy = (top + bottom) / 2;
    const blocked = [
      $('yes').getBoundingClientRect(),
      $('welcome-title').getBoundingClientRect(),
      scenes.welcome.querySelector('.subtitle').getBoundingClientRect(),
      ...($('cat-button') ? [$('cat-button').getBoundingClientRect()] : []),
      ...($('cat-bubble') && $('cat-bubble').classList.contains('speaking') ? [$('cat-bubble').getBoundingClientRect()] : [])
    ];
    const overlaps = (x, y, other, gap = 9) =>
      x < other.right + gap && x + rect.width > other.left - gap &&
      y < other.bottom + gap && y + rect.height > other.top - gap;
    const points = [[left,cy],[right,top],[cx,bottom],[left,top],[right,cy],[left,bottom],[cx,top],[right,bottom]];
    const candidates = points.filter(([x,y]) =>
      Math.hypot(x - rect.left, y - rect.top) > Math.min(90, (right-left)/2) &&
      !blocked.some(other => overlaps(x,y,other)) &&
      !(Number.isFinite(event.clientX) && event.clientX >= x-5 && event.clientX <= x+rect.width+5 &&
        event.clientY >= y-5 && event.clientY <= y+rect.height+5)
    );
    if (!candidates.length) return;
    // Rotate through safe positions in different directions.
    const [x,y] = candidates[noClicks++ % candidates.length];
    noButton.style.transform = 'translate3d(' + (x-baseX) + 'px,' + (y-baseY) + 'px,0)';
  }

  if (window.PointerEvent) noButton.addEventListener('pointerdown', dodgeNo);
  noButton.addEventListener('click', event => {
    // Keyboard activation and older touch browsers also get the playful effect.
    if (!window.PointerEvent || event.detail === 0) dodgeNo(event);
    else event.preventDefault();
  });
  const resetNoPosition = () => {
    if (state === 'welcome') noButton.style.transform = '';
  };
  window.addEventListener('resize', resetNoPosition);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', resetNoPosition);


  // Each tap advances the conversation, independently of the birthday scene.
  const catButton = $('cat-button');
  const catBubble = $('cat-bubble');
  if (catButton && catBubble) {
  let catLine = 0;
  let catTimer;
  const catPhrases = ['С днём рождения, мяу!', 'Мяу, я тебя люблю!', 'Мяу, погладь меня!'];
  // Native Russian voices, when present on the device; never use a network TTS API.
  let localRussianVoice = null;
  const findCatVoice = () => {
    if (!window.speechSynthesis) return;
    try {
      localRussianVoice = window.speechSynthesis.getVoices().find(voice =>
        /^ru(?:[-_]|$)/i.test(voice.lang) && voice.localService
      ) || null;
    } catch (_) { localRussianVoice = null; }
  };
  findCatVoice();
  if (window.speechSynthesis && typeof window.speechSynthesis.addEventListener === 'function')
    window.speechSynthesis.addEventListener('voiceschanged', findCatVoice);

  function sayCatPhrase(phrase) {
    if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) return;
    try {
      findCatVoice();
      if (!localRussianVoice) return;
      window.speechSynthesis.cancel();
      const utterance = new window.SpeechSynthesisUtterance(phrase);
      utterance.voice = localRussianVoice;
      utterance.lang = 'ru-RU';
      utterance.rate = .92;
      utterance.pitch = 1.30;
      window.speechSynthesis.speak(utterance);
    } catch (_) { /* The text bubble remains available on every device. */ }
  }
  catButton.addEventListener('click', () => {
    const phrase = catPhrases[catLine];
    catLine = (catLine + 1) % catPhrases.length;
    catBubble.textContent = phrase;
    catBubble.classList.add('speaking');
    catButton.classList.remove('petted');
    void catButton.offsetWidth;
    catButton.classList.add('petted');
    sayCatPhrase(phrase);
    window.clearTimeout(catTimer);
    catTimer = window.setTimeout(() => {
      catBubble.classList.remove('speaking');
      catButton.classList.remove('petted');
    }, 4100);
  });
  }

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
