// Gemini's live flagship theatre and spotlights (index.html on main at d665129), moved out of the page unchanged except:
// the hero studio's iframe now loads when the theatre comes near the screen (it sat at the top of the old page and loaded
// at once; under the LiDAR flight it would compete with the flight for the GPU).
    (function () {
  const stage = document.getElementById('hero-stage');
  const poster = document.getElementById('hero-poster');
  const frame = document.getElementById('hero-frame');
  const statusText = document.getElementById('stage-status-text');
  const fullLink = document.getElementById('hero-open-full');
  const overlayFullLink = document.getElementById('hero-overlay-full');
  const kicker = document.getElementById('hero-kicker');
  const heading = document.getElementById('hero-heading');
  const desc = document.getElementById('hero-desc');
  const tablist = document.getElementById('hero-tablist');
  const tabs = [...tablist.querySelectorAll('.stage-tab')];
  const btnToggle = document.getElementById('btn-toggle-title');
  const btnEnter = document.getElementById('btn-enter-3d');
  const btnFs = document.getElementById('btn-stage-fs');

  let activeTab = tabs[0];

  // load the live studio only when the theatre is close to the screen
  const wake = () => { if (!frame.getAttribute('src')) frame.setAttribute('src', frame.dataset.src); };
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { wake(); io.disconnect(); } }, { rootMargin: '600px 0px' });
    io.observe(stage);
  } else wake();

  function markHeroLive() {
    stage.classList.add('is-live');
    stage.classList.remove('is-switching');
    statusText.textContent = activeTab?.dataset.status || 'Live WebGPU · Drag to Orbit';
  }

  // Listen for exact first-frame paint from our zero-chrome ?embed=hero studios
  window.addEventListener('message', (e) => {
    if (!e.data || e.data.type !== 'assembl-hero-ready') return;
    if (e.source === frame.contentWindow) {
      markHeroLive();
    } else {
      document.querySelectorAll('.spotlight-frame iframe').forEach((ifr) => {
        if (e.source === ifr.contentWindow) {
          ifr.parentElement.classList.add('is-ready');
        }
      });
    }
  });

  function setExploring(on) {
    stage.classList.toggle('is-exploring', on);
    btnToggle.setAttribute('aria-pressed', String(on));
    btnToggle.textContent = on ? 'Show Title' : 'Explore 3D';
  }

  function activateTab(tab, userTriggered, scrollIntoHero) {
    if (!tab) return;
    activeTab = tab;
    tabs.forEach((t) => {
      const active = t === tab;
      t.setAttribute('aria-selected', String(active));
      t.tabIndex = active ? 0 : -1;
    });
    tab.scrollIntoView({ block: 'nearest', inline: 'nearest' });

    const embedSrc = tab.dataset.embed;
    const fullSrc = tab.dataset.full;
    const title = tab.dataset.title || '';

    if (tab.dataset.poster) poster.src = tab.dataset.poster;
    if (frame.getAttribute('src') !== embedSrc) {
      stage.classList.remove('is-live');
      stage.classList.add('is-switching');
      statusText.textContent = 'Warming ' + title + '…';
      frame.setAttribute('src', embedSrc);
      frame.title = title + ' — Live WebGPU 3D';
    }

    fullLink.href = fullSrc;
    overlayFullLink.href = fullSrc;
    kicker.textContent = tab.dataset.kicker || '';
    heading.textContent = title;
    desc.textContent = tab.dataset.desc || '';

    if (userTriggered) setExploring(true);
    if (scrollIntoHero) {
      document.getElementById('live-stage').scrollIntoView({ behavior: 'smooth', block: 'start' });
      wake();
    }
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => activateTab(tab, true, false));
    tab.addEventListener('keydown', (e) => {
      let next = -1;
      if (e.key === 'ArrowRight') next = (index + 1) % tabs.length;
      else if (e.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = tabs.length - 1;
      if (next >= 0) {
        e.preventDefault();
        tabs[next].focus();
        tabs[next].scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    });
  });

  btnEnter.addEventListener('click', () => setExploring(true));
  btnToggle.addEventListener('click', () => setExploring(!stage.classList.contains('is-exploring')));

  document.querySelectorAll('[data-jump-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = document.getElementById(btn.dataset.jumpTab);
      if (target) activateTab(target, true, true);
    });
  });

  btnFs.addEventListener('click', () => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else if (stage.requestFullscreen) {
      stage.requestFullscreen().catch(() => { window.open(fullLink.href, '_blank', 'noopener'); });
    } else {
      window.open(fullLink.href, '_blank', 'noopener');
    }
  });
  document.addEventListener('fullscreenchange', () => {
    btnFs.textContent = document.fullscreenElement ? 'Exit Fullscreen ✕' : 'Fullscreen ⛶';
  });

  // Click-to-hydrate zero-chrome Dusk Spotlights (max 1 inline spotlight live at once)
  const spotlightFrames = [...document.querySelectorAll('.spotlight-frame')];
  function disposeSpotlight(el) {
    if (!el) return;
    const existing = el.querySelector('iframe');
    if (existing) existing.remove();
    el.classList.remove('is-ready');
    const exitBtn = el.querySelector('.spotlight-exit');
    if (exitBtn) exitBtn.hidden = true;
  }
  function hydrateSpotlight(id) {
    const el = document.getElementById(id);
    if (!el || el.querySelector('iframe')) return;
    spotlightFrames.forEach((other) => { if (other !== el) disposeSpotlight(other); });
    const ifr = document.createElement('iframe');
    ifr.src = el.dataset.liveSrc;
    ifr.title = el.dataset.liveTitle || 'Live WebGPU 3D Studio';
    ifr.allow = 'fullscreen; web-share';
    el.appendChild(ifr);
    const exitBtn = el.querySelector('.spotlight-exit');
    if (exitBtn) exitBtn.hidden = false;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  document.querySelectorAll('[data-hydrate-target]').forEach((btn) => {
    btn.addEventListener('click', () => hydrateSpotlight(btn.dataset.hydrateTarget));
  });
  document.querySelectorAll('[data-dispose-target]').forEach((btn) => {
    btn.addEventListener('click', () => disposeSpotlight(document.getElementById(btn.dataset.disposeTarget)));
  });
})();
