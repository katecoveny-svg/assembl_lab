/* Mammograms, year on year: small shared helpers for the 3D pages (classic script, loaded before any module).
   MGL.o(opts)        renderer options: WebGPU only on desktop browsers that have it, WebGL2 everywhere else
                      (phones, tablets, Safari). ?gpu=webgl or ?gpu=webgpu overrides. If WebGPU reports an error the
                      page reloads once on WebGL2, so a dropped frame can never leave a black screen.
   MGL.watch(r)       hooks that WebGPU error check onto a renderer after init().
   MGL.pr(state,dt)   drawing resolution: min(devicePixelRatio, 2), stepped down by 0.25 (not below 1) only when
                      the last 90 frames averaged slower than 24 ms, and stepped back up when there is room.
   MGL.idle()         a pause that lets the browser paint and handle input between heavy steps.
   MGL.status(t)      the loading line under the title; MGL.ready() lifts the loading veil. */
(function () {
  const q = new URLSearchParams(location.search).get('gpu');
  const ua = navigator.userAgent || '';
  const touch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 1;
  const webkitOnly = /AppleWebKit/.test(ua) && !/Chrome|Chromium|Edg\//.test(ua);
  let fellBack = false; try { fellBack = sessionStorage.getItem('mgl-webgl') === '1'; } catch (e) {}
  const useGPU = q === 'webgpu' ? true : q === 'webgl' ? false : !!navigator.gpu && !touch && !webkitOnly && !fellBack;
  const M = window.MGL = {
    webgpu: useGPU,
    o(opts) { return useGPU ? opts : Object.assign({}, opts, { forceWebGL: true }); },
    watch(r) {
      try {
        const dev = r && r.backend && r.backend.device;
        if (!dev || !dev.addEventListener) return;
        dev.addEventListener('uncapturederror', (e) => {
          console.warn('WebGPU error, switching to WebGL2', e.error && e.error.message);
          try { if (sessionStorage.getItem('mgl-webgl') !== '1') { sessionStorage.setItem('mgl-webgl', '1'); location.reload(); } } catch (x) {}
        });
        if (dev.lost) dev.lost.then((info) => { if (info && info.reason !== 'destroyed') { try { sessionStorage.setItem('mgl-webgl', '1'); } catch (x) {} location.reload(); } });
      } catch (e) {}
    },
    pr(s, dt) {
      const max = Math.min(window.devicePixelRatio || 1, 2);
      if (s.pr == null) { s.pr = max; s.acc = 0; s.n = 0; s.calm = 0; }
      if (dt > 0 && dt < 250) { s.acc += dt; s.n++; }
      if (s.n >= 90) {
        const avg = s.acc / s.n; s.acc = 0; s.n = 0;
        if (avg > 24 && s.pr > 1) s.pr = Math.max(1, s.pr - 0.25);
        else if (avg < 13 && s.pr < max && ++s.calm > 3) { s.pr = Math.min(max, s.pr + 0.25); s.calm = 0; }
      }
      return Math.min(s.pr, max);
    },
    idle() { return new Promise((res) => (window.requestIdleCallback ? requestIdleCallback(() => res(), { timeout: 60 }) : setTimeout(res, 16))); },
    frame() { return new Promise((res) => requestAnimationFrame(() => res())); },
    status(t) { const el = document.getElementById('mglStatus'); if (el) el.textContent = t; },
    ready() { document.documentElement.classList.add('mgl-ready'); const v = document.getElementById('mglVeil'); if (v) setTimeout(() => v.remove(), 1600); },
  };
  // never leave the veil up: if the 3D cannot start, the page underneath still works
  setTimeout(() => { if (!document.documentElement.classList.contains('mgl-ready')) M.ready(); }, 25000);
})();
