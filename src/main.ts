// Duck Exhibition controller: scroll/touch/key progress u in [0, 3], lens drag, caption copy and kicker,
// latitude ruler ink, iOS Safari top/bottom bar tint (solid #top-bar / #bottom-dock + theme-color),
// the works on the Act IV arc (works.ts) with clicks on their dots and a link list for screen readers.

import { MonographAudio } from './audio';
import { CHAPTERS } from './chapters';
import { SpatialStage } from './stage';
import { layoutWorks, readWorks } from './works';

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** htunteza.com sends a first visit to its home page here, then again 30 days after the last view
 * (duck_station, the inline gate in the home page head). The key and the value are shared with that gate. */
const SEEN_KEY = 'htb-exhibition-seen';

function markSeen(): void {
  try {
    localStorage.setItem(SEEN_KEY, String(Date.now()));
  } catch {
    // Storage blocked: the gate cannot read it either, so it shows the home page.
  }
}

/** Site pages: relative on htunteza.com (and beta); anywhere else (a clone, a local server) the same paths on
 * htunteza.com, so no link is dead outside the site. */
const SITE = /(^|\.)htunteza\.com$/.test(location.hostname) ? '' : 'https://htunteza.com';
const siteUrl = (u: string): string => (u.startsWith('/') && !u.startsWith('//') ? SITE + u : u);

function boot(): void {
  if (SITE) {
    for (const a of document.querySelectorAll<HTMLAnchorElement>('a[href^="/"]')) a.href = siteUrl(a.getAttribute('href')!);
  }
  markSeen();
  const canvas = document.getElementById('stage-canvas') as HTMLCanvasElement;
  /** Phone breakpoint, same as the CSS (max-width: 860px). */
  const PHONE = window.matchMedia('(max-width: 860px)');
  const setData = (el: HTMLElement, key: string, value: string) => {
    if (el.dataset[key] !== value) el.dataset[key] = value;
  };
  let lastOpacity = '';
  const audio = new MonographAudio();
  const stage = new SpatialStage(canvas);

  const htmlEl = document.documentElement;
  let metaTheme = document.querySelector('meta[name="theme-color"]');
  const topBar = document.getElementById('top-bar')!;
  const bottomDock = document.getElementById('bottom-dock')!;
  const liveCoordsEl = document.getElementById('live-coords')!;
  const monographPane = document.getElementById('monograph')!;
  const editorialCard = document.getElementById('editorial-card')!;
  const chHeadlineEl = document.getElementById('ch-headline')!;
  const chBodyEl = document.getElementById('ch-body')!;
  const chLinksEl = document.getElementById('ch-links')!;
  const railStops = Array.from(document.querySelectorAll<HTMLButtonElement>('.rail-stop'));
  const railList = document.querySelector<HTMLElement>('.rail-list');
  const railNames = railStops.map((btn) => btn.querySelector<HTMLElement>('.stop-name')!);
  let lastRailU = '';
  const btnSound = document.getElementById('btn-sound') as HTMLButtonElement;

  // The works: from the page data (the site writes them at each publish), placed on the arc by works.ts.
  const works = readWorks();
  const arc = layoutWorks(works);
  stage.setWorks(arc.nodes, arc.tailPoints);
  const fillCount = (text: string) => text.replace('{works}', String(works.length));
  for (const c of CHAPTERS) {
    c.lensCaption = fillCount(c.lensCaption);
    for (const l of c.links) l.label = fillCount(l.label);
  }
  // Canvas dots cannot take focus: the same links as a list for screen readers and keyboards.
  const worksList = document.getElementById('works-list');
  if (worksList) {
    worksList.replaceChildren(
      ...arc.nodes.map((n) => {
        const li = document.createElement('li');
        const a = document.createElement('a');
        a.href = siteUrl(n.url);
        a.textContent = `${n.year} · ${n.label}`;
        li.append(a);
        return li;
      })
    );
  }

  let renderedChapterIdx = 0;
  let lastTopHex = '';
  let lastBottomHex = '';
  let lastHorizonY = window.innerHeight;
  let quackCount = 0;

  /** Put one act's headline, body and links into the caption (no other side effects). */
  function setCopy(idx: number): void {
    const c = CHAPTERS[idx];
    // Keep hyphenated words (e.g. Uncertainty-aware) on one line.
    chHeadlineEl.replaceChildren(
      ...c.headline.split(/(\S+-\S+)/).map((part) => {
        if (!/\S-\S/.test(part)) return document.createTextNode(part);
        const span = document.createElement('span');
        span.style.whiteSpace = 'nowrap';
        span.textContent = part;
        return span;
      })
    );
    chBodyEl.textContent = c.body;

    if (c.links.length > 0) {
      chLinksEl.hidden = false;
      chLinksEl.innerHTML = c.links
        .map((l) => {
          const attrs = l.external ? ' target="_blank" rel="noopener"' : '';
          // ↗ only for another site (new tab); a site page opens in the same tab (→), as on htunteza.com
          return `<a href="${siteUrl(l.href)}"${attrs}>${l.label}<span aria-hidden="true"> ${l.external ? '↗' : '→'}</span></a>`;
        })
        .join('');
    } else {
      chLinksEl.hidden = true;
      chLinksEl.innerHTML = '';
    }
  }

  /**
   * Size the caption band to the longest act's text at the current width, so the text starts at the
   * same place in every act and the band leaves no large gap under the shortest act.
   */
  function fitCaptionBand(): void {
    let tallest = 0;
    for (let i = 0; i < CHAPTERS.length; i++) {
      setCopy(i);
      const h = chLinksEl.getBoundingClientRect().bottom - liveCoordsEl.getBoundingClientRect().top;
      tallest = Math.max(tallest, h);
    }
    setCopy(renderedChapterIdx);
    const phone = PHONE.matches;
    // Phone: the band also holds a 22px gap above the dock; desktop: a small breathing gap.
    const cap = Math.ceil(tallest + (phone ? 22 + 12 : 8));
    htmlEl.style.setProperty('--cap', `${cap}px`);
  }

  function renderChapterCopy(idx: number): void {
    setCopy(idx);

    railStops.forEach((btn, i) => {
      const active = i === idx;
      btn.classList.toggle('is-active', active);
      if (active) btn.setAttribute('aria-current', 'step');
      else btn.removeAttribute('aria-current');
    });
  }

  renderChapterCopy(0);
  fitCaptionBand();
  stage.resize();
  document.fonts?.ready.then(() => {
    fitCaptionBand();
    stage.resize();
  });

  stage.onFrameUpdate = (st) => {
    lastHorizonY = st.horizonY;

    // 1. Dynamic browser chrome tinting for BOTH iOS 26 Liquid Glass Safari (top + bottom edge sampling)
    //    AND iOS 15–18 / macOS Safari 18.6 (<meta name="theme-color">).
    if (st.topHex !== lastTopHex || st.bottomHex !== lastBottomHex) {
      const topChanged = st.topHex !== lastTopHex;
      lastTopHex = st.topHex;
      lastBottomHex = st.bottomHex;
      topBar.style.backgroundColor = st.topHex;
      topBar.style.setProperty('--top-bar-bg', st.topHex);
      bottomDock.style.backgroundColor = st.bottomHex;
      bottomDock.style.setProperty('--dock-bg', st.bottomHex);
      canvas.style.backgroundColor = st.bottomHex;
      htmlEl.style.backgroundColor = st.topHex;
      document.body.style.backgroundColor = st.topHex;
      htmlEl.style.colorScheme = st.isPaperTop ? 'light' : 'dark';

      // Re-insert <meta name="theme-color"> node when topHex changes so WebKit / Safari immediately re-evaluates chrome tint
      if (topChanged) {
        const nextMeta = document.createElement('meta');
        nextMeta.name = 'theme-color';
        nextMeta.id = 'meta-theme-color';
        nextMeta.content = st.topHex;
        if (metaTheme && metaTheme.parentNode) {
          metaTheme.parentNode.replaceChild(nextMeta, metaTheme);
        } else {
          document.head.appendChild(nextMeta);
        }
        metaTheme = nextMeta;
      }
    }

    // 2. Ink per zone (writes only when the value changes, so no style work on still frames).
    setData(htmlEl, 'topInk', st.isPaperTop ? 'paper' : 'dark');
    setData(htmlEl, 'edInk', st.isPaperEditorial ? 'paper' : 'dark');
    setData(htmlEl, 'dockInk', st.isPaperDock ? 'paper' : 'dark');
    // Each act stop takes the ink of the ground behind it (the horizon can cross the ruler).
    // Read every rect first, then write, so the layout is computed once per frame.
    const stopMids = railStops.map((btn) => {
      const r = btn.getBoundingClientRect();
      return r.top + r.height * 0.5;
    });
    // Phone ruler: the place name sits higher than its tick, so it can lie on the other side of the horizon.
    const nameMids = railNames.map((el) => {
      const r = el.getBoundingClientRect();
      return r.top + r.height * 0.5;
    });
    railStops.forEach((btn, i) => setData(btn, 'ink', st.horizonY > stopMids[i] ? 'paper' : 'dark'));
    railNames.forEach((el, i) => setData(el, 'ink', st.horizonY > nameMids[i] ? 'paper' : 'dark'));

    // Phone ruler: the marker and the filled line follow the scroll position (0 to 3).
    const u = st.u.toFixed(4);
    if (u !== lastRailU) {
      lastRailU = u;
      railList?.style.setProperty('--u', u);
    }

    // 3. Swap the caption copy at the midpoint between acts.
    if (st.activeChapterIndex !== renderedChapterIdx) {
      renderedChapterIdx = st.activeChapterIndex;
      renderChapterCopy(renderedChapterIdx);
      audio.playChapterChime(renderedChapterIdx);
    }

    const opacity = st.chapterOpacity.toFixed(3);
    if (opacity !== lastOpacity) {
      lastOpacity = opacity;
      editorialCard.style.opacity = opacity;
    }

    // 4. One-line kicker: place, live coordinates between acts, period.
    // Phones: 38 characters or fewer, so the kicker fits one line at 14 px (Calm type: meta 14 px or more; show less).
    const isMobile = PHONE.matches;
    let kicker: string;
    if (st.u > 2.55) {
      kicker = isMobile
        ? '04 · Yangon → Bangkok → Trondheim'
        : '04 / 04 · Pyinmana (19.74°N) → Yangon → Bangkok → Trondheim';
    } else if (st.u < 0.35 && st.activeChapterIndex === 0) {
      kicker = isMobile
        ? '01 · Yangon 16.84°N · 2012–2019 · BDS'
        : '01 / 04 · From Pyinmana (19.74°N) · Yangon · 2012–2019 · BDS';
    } else {
      const i0 = Math.max(0, Math.min(2, Math.floor(st.u)));
      const i1 = Math.max(0, Math.min(2, i0 + 1));
      const frac = Math.max(0, Math.min(1, st.u - i0));
      const lat = lerp(CHAPTERS[i0].lat, CHAPTERS[i1].lat, frac);
      const lon = lerp(CHAPTERS[i0].lon, CHAPTERS[i1].lon, frac);
      const activeChap = CHAPTERS[Math.min(2, st.activeChapterIndex)];
      kicker = isMobile
        ? `${activeChap.index} · ${lat.toFixed(2)}°N · ${activeChap.period}`
        : `${activeChap.index} / 04 · ${lat.toFixed(2)}°N, ${lon.toFixed(2)}°E · ${activeChap.place} · ${activeChap.period}`;
    }
    if (kicker !== liveCoordsEl.textContent) liveCoordsEl.textContent = kicker;
  };

  stage.renderImmediate();

  // Pointer & Click Interactions (Desktop + Touch + iOS Safari dynamic viewport ResizeObserver)
  const isZoomed = () => (window.visualViewport?.scale ?? 1) > 1.01;
  const syncZoomState = () => htmlEl.classList.toggle('is-zoomed', isZoomed());
  let lastFitWidth = window.innerWidth;
  const handleResize = () => {
    syncZoomState();
    // Re-fit the caption band only when the width changes (text wrap), not on iOS toolbar height jitter.
    if (window.innerWidth !== lastFitWidth) {
      lastFitWidth = window.innerWidth;
      fitCaptionBand();
    }
    stage.resize();
  };
  window.addEventListener('resize', handleResize, { passive: true });
  window.addEventListener('load', handleResize, { passive: true });
  window.visualViewport?.addEventListener('resize', handleResize, { passive: true });
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => stage.resize());
    ro.observe(editorialCard);
    ro.observe(bottomDock);
  }

  window.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType === 'touch') return;
      stage.setPointer(e.clientX, e.clientY);
    },
    { passive: true }
  );

  /** Act IV: the work dot under the point, if any (a small radius, so a tap that steers the lens rarely hits one). */
  const dotAt = (x: number, y: number) => {
    if (stage.currentU < 2.6) return null;
    const r = PHONE.matches ? 14 : 10;
    let best: (typeof stage.workHits)[number] | null = null;
    let bestD = r;
    for (const h of stage.workHits) {
      const d = Math.hypot(h.x - x, h.y - y);
      if (d <= bestD) {
        best = h;
        bestD = d;
      }
    }
    return best;
  };
  canvas.addEventListener('mousemove', (e) => {
    const hit = dotAt(e.clientX, e.clientY);
    canvas.style.cursor = hit ? 'pointer' : '';
    canvas.title = hit ? hit.label : '';
  });

  canvas.addEventListener('click', (e) => {
    const dot = dotAt(e.clientX, e.clientY);
    if (dot) {
      location.href = siteUrl(dot.url);
      return;
    }
    const hitDuck = stage.pokeAt(e.clientX, e.clientY);
    if (hitDuck) {
      quackCount++;
      audio.playQuack();
    }
  });

  // Wheel / Trackpad Continuous Scrub with Gentle Snap-to-Act on Pause
  let wheelSnapTimer: number | null = null;
  window.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const normDelta = Math.max(-140, Math.min(140, e.deltaY));
      stage.nudgeScroll(normDelta * 0.0022);
      if (wheelSnapTimer !== null) window.clearTimeout(wheelSnapTimer);
      wheelSnapTimer = window.setTimeout(() => {
        wheelSnapTimer = null;
        stage.setChapter(Math.round(stage.targetU));
      }, 240);
    },
    { passive: false }
  );

  // Touch: the canvas steers the lens; a swipe on the caption or the dock scrubs acts.
  let touchStartX = 0;
  let touchStartY = 0;

  canvas.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length !== 1 || isZoomed()) return;
      const t = e.touches[0];
      touchStartX = t.clientX;
      touchStartY = t.clientY;
      stage.setPointer(t.clientX, Math.max(54, t.clientY - 20));
    },
    { passive: true }
  );

  canvas.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches.length !== 1 || isZoomed()) return;
      const t = e.touches[0];
      stage.setPointer(t.clientX, Math.max(54, t.clientY - 20));
    },
    { passive: true }
  );

  canvas.addEventListener(
    'touchend',
    (e) => {
      if (e.changedTouches.length === 1) {
        const t = e.changedTouches[0];
        if (Math.hypot(t.clientX - touchStartX, t.clientY - touchStartY) < 10) {
          if (stage.pokeAt(t.clientX, t.clientY)) {
            quackCount++;
            audio.playQuack();
          }
        }
      }
    },
    { passive: true }
  );

  const attachSwipeScrubber = (el: HTMLElement) => {
    let lastX = 0;
    let lastY = 0;
    let swiping = false;
    el.addEventListener(
      'touchstart',
      (e) => {
        if (e.touches.length !== 1) return;
        lastX = e.touches[0].clientX;
        lastY = e.touches[0].clientY;
        swiping = false;
      },
      { passive: true }
    );
    el.addEventListener(
      'touchmove',
      (e) => {
        if (e.touches.length !== 1 || isZoomed()) return;
        const dx = lastX - e.touches[0].clientX;
        const dy = lastY - e.touches[0].clientY;
        const primary = Math.abs(dx) > Math.abs(dy) ? dx : dy;
        if (Math.abs(primary) > 6) {
          swiping = true;
          lastX = e.touches[0].clientX;
          lastY = e.touches[0].clientY;
          stage.nudgeScroll(primary * 0.007);
        }
      },
      { passive: true }
    );
    el.addEventListener(
      'touchend',
      () => {
        if (swiping) {
          swiping = false;
          stage.setChapter(Math.round(stage.targetU));
        }
      },
      { passive: true }
    );
  };

  attachSwipeScrubber(monographPane);
  attachSwipeScrubber(bottomDock);

  railStops.forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.act || 0);
      stage.setChapter(idx);
    });
  });

  // Sound is on by default: open the audio context on a tap, click or key (browser rule). iOS counts
  // touchend and pointerup as a tap, not touchstart or a touch pointerdown, and a swipe may not count.
  // So the listeners stay until the context runs (they were `once`, and a first swipe used them up).
  const UNLOCK_EVENTS = ['pointerup', 'touchend', 'click', 'keydown'] as const;
  const unlockAudio = () => {
    if (!audio.unlock()) return;
    for (const ev of UNLOCK_EVENTS) window.removeEventListener(ev, unlockAudio);
  };
  for (const ev of UNLOCK_EVENTS) window.addEventListener(ev, unlockAudio, { passive: true });

  // Mute is a toggle button: raised (not pressed) = sound on; pressed = muted. The label stays "Mute".
  btnSound.addEventListener('click', () => {
    const muted = audio.toggleMute();
    btnSound.setAttribute('aria-pressed', muted ? 'true' : 'false');
  });

  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key >= '1' && e.key <= '4') {
      stage.setChapter(Number(e.key) - 1);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowRight' || e.key === 'PageDown') {
      e.preventDefault();
      stage.setChapter(Math.min(CHAPTERS.length - 1, Math.round(stage.targetU) + 1));
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft' || e.key === 'PageUp') {
      e.preventDefault();
      stage.setChapter(Math.max(0, Math.round(stage.targetU) - 1));
    } else if (e.key === 'q' || e.key === 'Q') {
      quackCount++;
      stage.triggerDuckHop();
      audio.playQuack();
    } else if (e.key === 'm' || e.key === 'M') {
      btnSound.click();
    }
  });


  // Headless Verification & Studio Inspection Hook
  (window as unknown as Record<string, unknown>).__monograph = {
    /** Act IV: the work dots on screen after the last draw (url, label, x, y). */
    hits: () => stage.workHits,
    setChapter: (idx: number, immediate = false) => {
      stage.setChapter(idx, immediate);
      if (immediate) stage.renderImmediate();
    },
    setProgress: (u: number) => {
      stage.targetU = u;
      stage.currentU = u;
      stage.renderImmediate();
    },
    moveLens: (x: number, y: number) => {
      stage.setPointer(x, y);
      for (let i = 0; i < 35; i++) stage.renderImmediate();
    },
    quack: () => {
      quackCount++;
      stage.triggerDuckHop();
      stage.renderImmediate();
    },
    getState: () => ({
      u: stage.currentU,
      chapter: renderedChapterIdx,
      themeColor: metaTheme?.getAttribute('content'),
      topHex: lastTopHex,
      bottomHex: lastBottomHex,
      topInk: htmlEl.dataset.topInk,
      edInk: htmlEl.dataset.edInk,
      dockInk: htmlEl.dataset.dockInk,
      coordsText: liveCoordsEl.textContent,
      horizonY: lastHorizonY,
      stageRect: stage.getStageRect(),
      loupe: stage.getLoupeState(),
      quackCount,
    }),
  };
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
