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
    if (next !== 'welcome') stopWelcomePhrases();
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

  // One phrase at a time, measured against the actual visible interactive elements.
  const phraseLayer = $('welcome-phrases');
  const phraseElement = $('welcome-phrase');
  const phrases = ['дап', 'дэ', 'халасо', 'утииии', 'бедненький', '((((', '))))',
    'сам че думаешь', 'ни', 'цц ц цц', 'смущаешь', 'атстанььь)', 'курить хачу',
    'аааоаоаоаоа', 'к тебе хочу', 'я скучаю', 'ацо', 'милашка', 'ну цооо', 'пакажии'];
  let phraseBag = [], lastPhrase = '', lastPosition = null;
  let phraseStart, phraseTicker, phraseGuard;
  const phraseObstacles = () => Array.from(document.querySelectorAll(
    '#welcome .hero-ornament, #welcome .flourish, #welcome-title, #welcome .subtitle, #yes, #no, #music-toggle, #cat-button, #cat-bubble.speaking'
  )).map(el => el.getBoundingClientRect()).filter(r => r.width && r.height);
  function nextPhrase() {
    if (!phraseBag.length) {
      phraseBag = phrases.slice();
      for (let i = phraseBag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [phraseBag[i], phraseBag[j]] = [phraseBag[j], phraseBag[i]];
      }
      if (phraseBag[phraseBag.length - 1] === lastPhrase)
        [phraseBag[0], phraseBag[phraseBag.length - 1]] = [phraseBag[phraseBag.length - 1], phraseBag[0]];
    }
    lastPhrase = phraseBag.pop();
    return lastPhrase;
  }
  const phraseFits = (r, obstacles, gap = 12) => !obstacles.some(o =>
    r.left < o.right + gap && r.right > o.left - gap &&
    r.top < o.bottom + gap && r.bottom > o.top - gap);
  function phraseBounds() {
    const b = phraseLayer.getBoundingClientRect();
    const v = window.visualViewport;
    return { left: Math.max(b.left, v ? v.offsetLeft + 12 : b.left),
      right: Math.min(b.right, v ? v.offsetLeft + v.width - 12 : b.right),
      top: Math.max(b.top, v ? v.offsetTop + 12 : b.top),
      bottom: Math.min(b.bottom, v ? v.offsetTop + v.height - 12 : b.bottom), origin: b };
  }
  function showWelcomePhrase() {
    if (state !== 'welcome' || document.hidden) return;
    phraseElement.classList.remove('is-visible');
    phraseElement.textContent = nextPhrase();
    const { width, height } = phraseElement.getBoundingClientRect();
    const b = phraseBounds(), obstacles = phraseObstacles();
    const minX = b.left + 3, maxX = b.right - width - 3;
    const minY = b.top + 9, maxY = b.bottom - height - 9;
    if (maxX < minX || maxY < minY || !width || !height) return;
    const candidates = [];
    // Random coordinates plus a grid fallback for very narrow or short displays.
    function consider(x, y) {
      const r = { left: x, right: x + width, top: y - 5, bottom: y + height + 8 };
      if (phraseFits(r, obstacles)) candidates.push({ x, y });
    }
    for (let i = 0; i < 90; i++)
      consider(minX + Math.random() * (maxX - minX), minY + Math.random() * (maxY - minY));
    if (!candidates.length)
      for (let y = minY; y <= maxY + .01; y += 12)
        for (let x = minX; x <= maxX + .01; x += 12) consider(x, y);
    if (!candidates.length) { consider(minX, maxY); consider(maxX, minY); consider(maxX, maxY); }
    if (!candidates.length) return;
    const different = lastPosition && candidates.filter(p => Math.hypot(p.x - lastPosition.x, p.y - lastPosition.y) > 65);
    const pool = different && different.length ? different : candidates;
    const pos = pool[Math.floor(Math.random() * pool.length)];
    lastPosition = pos;
    phraseElement.style.left = (pos.x - b.origin.left) + 'px';
    phraseElement.style.top = (pos.y - b.origin.top) + 'px';
    void phraseElement.offsetWidth;
    phraseElement.classList.add('is-visible');
  }
  function guardWelcomePhrase() {
    if (!phraseElement.classList.contains('is-visible')) return;
    const r = phraseElement.getBoundingClientRect(), b = phraseBounds();
    // The No button can move and the cat can open a bubble. Hide rather than cover either.
    if (!phraseFits(r, phraseObstacles(), 5) ||
        r.left < b.left || r.right > b.right || r.top < b.top || r.bottom > b.bottom)
      phraseElement.classList.remove('is-visible');
  }
  function stopWelcomePhrases() {
    window.clearTimeout(phraseStart);
    window.clearInterval(phraseTicker);
    window.clearInterval(phraseGuard);
    phraseLayer.hidden = true;
    phraseElement.classList.remove('is-visible');
  }
  phraseStart = window.setTimeout(() => {
    if (state !== 'welcome') return;
    showWelcomePhrase();
    phraseTicker = window.setInterval(showWelcomePhrase, 3000);
    phraseGuard = window.setInterval(guardWelcomePhrase, 100);
  }, 700);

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
      ...($('music-toggle') ? [$('music-toggle').getBoundingClientRect()] : []),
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
  const catPhrases = ["С днём рождения, мяу!","Мяу, я тебя люблю!","Мяу, погладь меня!","Мур-мур, держи мою лапку!","Мяу, ты самая чудесная!","Обнимаю тебя лапками ♡","Мяу, лови кошачий поцелуй!","Мурр, сегодня все звёздочки для тебя!","Мяу, желаю много вкусняшек!","Мяу, пусть у тебя всё будет хорошо!"];
  catButton.addEventListener('click', () => {
    const phrase = catPhrases[catLine];
    catLine = (catLine + 1) % catPhrases.length;
    catBubble.textContent = phrase;
    catBubble.classList.add('speaking');
    catButton.classList.remove('petted');
    void catButton.offsetWidth;
    catButton.classList.add('petted');
    window.clearTimeout(catTimer);
    catTimer = window.setTimeout(() => {
      catBubble.classList.remove('speaking');
      catButton.classList.remove('petted');
    }, 4100);
  });
  }


  // Start only from a real gesture: iOS Safari blocks autoplay with sound.
  const music = $('background-music');
  const musicToggle = $('music-toggle');
  if (music && musicToggle) {
    // Pick one local track per page load, avoiding immediate repeats when storage is available.
    const tracks = ['./music.m4a', './music/non-stop.m4a', './music/strip-club.m4a',
      './music/kiss-me.m4a', './music/contract.m4a', './music/lullaby.m4a'];
    const lastTrackKey = 'alina-birthday.last-track';
    let lastTrack = null;
    try { lastTrack = localStorage.getItem(lastTrackKey); } catch (_) {}
    const choices = tracks.filter(track => track !== lastTrack);
    const selectedTrack = choices[Math.floor(Math.random() * choices.length)];
    music.src = selectedTrack;
    try { localStorage.setItem(lastTrackKey, selectedTrack); } catch (_) {}
    let requested = false;
    let autoAttempted = false;
    let musicRequest = 0;
    try { music.volume = .38; } catch (_) {}
    function updateMusic() {
      const active = requested && !music.paused && !music.ended;
      musicToggle.classList.toggle('is-on', active);
      musicToggle.classList.toggle('is-loading', requested && !active);
      // While loading, the same button cancels the pending play.
      const label = requested ? 'Выключить музыку' : 'Включить музыку';
      musicToggle.setAttribute('aria-pressed', String(requested));
      musicToggle.setAttribute('aria-label', label);
      musicToggle.title = label;
    }
    function stopMusic() {
      requested = false;
      musicRequest++;
      music.pause();
      updateMusic();
    }
    function startMusic(automatic = false) {
      if (requested) return;
      requested = true;
      const attempt = ++musicRequest;
      updateMusic();
      try {
        const playback = music.play();
        if (playback && typeof playback.catch === 'function') playback.catch(() => {
          if (attempt !== musicRequest) return;
          requested = false;
          if (automatic) autoAttempted = false;
          updateMusic();
        });
      } catch (_) {
        if (attempt === musicRequest) { requested = false; if (automatic) autoAttempted = false; updateMusic(); }
      }
    }
    musicToggle.addEventListener('click', () => {
      autoAttempted = true;
      if (requested) stopMusic(); else startMusic();
    });
    document.addEventListener('click', event => {
      if (autoAttempted || musicToggle.contains(event.target)) return;
      autoAttempted = true;
      startMusic(true);
    }, true);
    // Touch pointerup is a trusted activation even if the playful No moved.
    document.addEventListener('pointerup', event => {
      if (event.pointerType === 'touch' && !autoAttempted && !musicToggle.contains(event.target)) {
        autoAttempted = true;
        startMusic(true);
      }
    }, true);
    music.addEventListener('play', updateMusic);
    music.addEventListener('playing', updateMusic);
    music.addEventListener('pause', () => { if (music.paused) requested = false; updateMusic(); });
    music.addEventListener('waiting', updateMusic);
    music.addEventListener('error', () => { requested = false; updateMusic(); });
    updateMusic();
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

  $('final-heart').addEventListener('click', () => {
    $('final-heart').setAttribute('aria-pressed', 'true');
  });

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
