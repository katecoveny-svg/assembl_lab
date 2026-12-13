// The homepage loader (index.html, between the loader:begin and loader:end markers), readable source. index.html carries
// the minified build: node agency-home/showcase/tools/build-loader.mjs (needs esbuild). Kate, 13 Dec: the word is the
// progress bar. Thousands of tiny lights drift on a plum ground over a faint ghost of the wordmark; as the page really
// loads they fly in on curved paths and settle into the letters in reading order (a, s, s, e, m, b, l); at 100% the last
// ones snap home with a ripple, the crisp title fades in under them and "what's possible." gathers from small dusty-rose
// lights; then the lights lift off to where the cave's glow-worms are in its first frame while the cave fades in under them.
(function () {
        var d = document.documentElement, root = document.getElementById('ld'), cv = document.getElementById('ld-c');
        if (!root || !cv || !d.classList.contains('loading') || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        var W = innerWidth, H = innerHeight, tall = W / H < 0.85;
        // the cave's first-frame glow-worms (wide and tall frames, units of viewport height from the centre): where the
        // lights that spelt the word fly to at the hand-over, so they become the glow-worms the visitor flies into
        var S = tall ? 'eoac_hiZr_gmah9gmW-9i0WZ9YhKP9g_Zm7gkX97YvWe7mtBk7n2BE7YNWQ7W7Tj7qPuW5osGs5VeTx5qAjs5kCis5pAT15ieij5hK2U5hIuE5ZUSf5kb3r3YJqP3V4Wi3evs33oMtA3iV733oYom3WRUs3Yvrc3or3d3YEUH3pY-k3kU193eq4U3WRW51icsK1YN-A1qx9J1nVmi1nr3U1lHrF1qq2i1opvk1ZdeO1mBq41dT631bOgE1aBbcspzoh4ltq4snQNXyWhccqbP87yVcUj4hKbcwak9tyosrhwcIlZ-W3o90iKs3ybwhxwnrbzskz302qUtJ4eso9uek5KmoKp40hG_SodheyskRp92hpoPycgk6ynpqqwqogJim84huiG7A8bpbc4ban42Z4h2qaBWVulA7usqum5qnMcXwn2tb8iueuupG73sqffSwp7OXgXReuqe1kwyfDn4yaX8Jyd5uksZFkjsYxLBud3dOea4_6ygynr2iDuE0YdRkymtOc0iR6X2fJqm0X9jV0gBjs6f4XiyXuduqaJMzyap6KyXLn42qkbT-oV1U0YAegucaTMyliqz6qsNF0jq4m4pNeO2YJYmqZbLG0Wpijum00rwZAoYwfH6lqZSjowWyhE6aJ_NyXP9bmXEknymFnC0cyjj4is1rsVbPb0dwUMukamQ0b5gkuiE6X8oh1Z8cGpvqVus3sonuEwqs3d4Wr87yWuchyberqqYHcTsc2nPw' : 'koRF_gIZ29lJMr9iLa09jyOZ9njHL9jqXK7iTRJ7dpPG7gQPf7iyQ17gnPL7jLOi7pCKs7LJIU7MrKP5eXaH5gawD5fkaT5oc2R5GbBC58oXr5xy9H529_75gbSb5fSu65lPeq5Y1SD5orGF3gb5B39RE73dmZ2377F93fQ6j3P7C03Q3PP3n4Ue3UWq03a7Wq3BSFo3cQkK3XmRJ3hOY53neU738tLt3pwb53ds633P-Mz3RNKH3oHbt3U8TA3-QZa3Q8DA3PPm63X3TM38fEC3pcId3w9uE3ZoSw3URNM3WtUe3mOWd3KJId36neV3OnA93tdnG3zm-t3R8Qc3ocOR3IwRa3mjVk3kvWB3i8pR3WOVD38_hF3RqTl3zceJ3s5u23YMuh1e29b1chSs1dGRm1tY6j1q08e1RgCT1Wqud1-DNo1nks31moWV1n98a15IiT1VRR71uSux1eAu6196LA1LHrM1lM_71-rj51XXSH1qcTZ1lya81jU3e11tuA1ZjWy1yhtb1PPBG1YUrQ1dFab1jRxJ1ViQE1Mhdw11Mk31R5rU11roc1GTKs1e2Sf19dZW1TWnb19tL-1k4se1UiSX1sNu-1JcOq1XMWR1T0R_1U0JF1oHK01U5Pz1Y9XG1u__71u6jEw2FxZqeIpm0RqSXqPpWdupevK0v3AZorkr1yrhqry7sdD4usWm6JTVYy2FT-0RGcSwyPeZqBYgMwta_vwqHqb216i4ugg_SuzpRuqWWOJq2Uif047EfqE3D6uSLeusUYdD2lM408dmjQqCTeuoEVeJuYXTluQqBKsIzQYw1clw8svQ5oZUZNuBsAQucFsWqF0Nw0RiUvyi3vrsZ4el4dKtT6Xtjt0u6n78yEI1saxfv4Xrehwp7u-4P7Y1oaDh-4LNFxsyEZ2yUGXbuGGNgyEIrtkB5Zmskd-ps8LhiygTiPuWYjpsrxlHoS_NguN1cG4DGTMuBXao2z9JSutd9ssyGRuuZPk70WRWd40OvK6mZki68JMGyt5tLqgD7tsph1skzegx216NHwtt6G6gggIyqAPryq9v7yDDjx0x9gx26NZasSaa84MWEGuJTvW-yOdDw1kf707aXXoRnoc4OKC00qvZS2F5DVqD7Ldurf9nsk8kW-ICbpw-WfCuzFvG4qPYM6IlhmyfnlcwfdYpswLe20v6pByeF3noWBNg0i_6r6voAZ0tDogujHrY6caMj0xobM4ahrp2IGBaqRVjQmQIqf6edeq6lRnS67nSX64XQxyTaY503UPn0T6YQosB8ByrFg9q2pYEoBzU_uv08WyRscO8Xz-xwt5euoome6qp4xV0U1n_yCGhRwIWbl2SWvj0K_bAonx5h8bnGmuXqbtyD3e6ui08R2u3TxuhQrMwj6m64t_jQwsa-AuTdXzuwEaXy2fRBqBzFEs3rRm4ui4kuZxs7wzHKoooSiLsncdg0zFhyymoka-27WuqrY9L0GndDw73jM84Vjd2';
        var A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', G = [], i, j, v;
        for (i = 0; i < S.length; i += 5) {
          for (v = 0, j = 0; j < 5; j++) v = v * 64 + A.indexOf(S.charAt(i + j));
          var gx = W / 2 + ((v >>> 18) / 4095 * 2.5 - 1.25) * H, gy = ((v >>> 6) & 4095) / 4095 * H;
          if (gx > 2 && gx < W - 2 && gy > 2 && gy < H - 2) G.push(gx, gy);
        }
        // the renderer: a 2D canvas of glow points. It runs in a worker where it can (so it keeps moving while the page
        // compiles shaders), otherwise on the page. Messages in: init, word (targets), p (progress), fin, go, stop.
        function R(self) {
          var cv, cx, W, H, dpr, N, X, Y, PX, PY, FL, SP, SL, nl, SX, SY, AX, AY, BX, BY, TX, TY, TS, TD, ST, AL, A0, A1, CO, SZ, PH, spr = [], G, nw = 0, ns = 0, lw = 0, ls = 0;
          var t0 = 0, lt = 0, t = 0, f = 0, sh = .025, ph = 0, tF = 0, tS = 0, tH = 0, man = false, run = true, sent = {}, wl = 0, wr = 1, wy = 0;
          var RA = typeof requestAnimationFrame != 'undefined' ? requestAnimationFrame : null, raf = RA ? function (c) { RA(c); } : function (c) { setTimeout(function () { c(performance.now()); }, 16); };
          var loop = function (n) { if (!man) fr(n); };
          var sd = 7919, rnd = function () { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
          function mk(w, h) { var c = typeof OffscreenCanvas != 'undefined' ? new OffscreenCanvas(w, h) : document.createElement('canvas'); c.width = w; c.height = h; return c; }
          function sprite(core, halo, rc, rh) {
            var r = Math.ceil(rh * dpr) + 1, c = mk(2 * r, 2 * r), g = c.getContext('2d'), gr = g.createRadialGradient(r, r, 0, r, r, rh * dpr), k = rc / rh;
            gr.addColorStop(0, 'rgba(' + core + ',1)'); gr.addColorStop(k, 'rgba(' + core + ',1)'); gr.addColorStop(k + .1, 'rgba(' + halo + ',.4)');
            gr.addColorStop(k + .32, 'rgba(' + halo + ',.11)'); gr.addColorStop(1, 'rgba(' + halo + ',0)');
            g.fillStyle = gr; g.fillRect(0, 0, 2 * r, 2 * r); c.r = r; return c;
          }
          var sm = function (u) { u = u < 0 ? 0 : u > 1 ? 1 : u; return u * u * (3 - 2 * u); };
          // a slow curl-noise field: the drift of the waiting lights and the swirl on their way in
          function cu(x, y, k) {
            var a = x * .0061 + t * .21, b = y * .0083 - t * .17, c = (x + y) * .0042 + t * .13, q = .0025 * Math.cos(c);
            k[0] = -.0083 * Math.sin(a) * Math.sin(b) + q; k[1] = -(.0061 * Math.cos(a) * Math.cos(b) + q);
          }
          var kv = [0, 0];
          function fly(i, x1, y1, dur, up) {
            var x0 = X[i], y0 = Y[i], dx = x1 - x0, dy = y1 - y0, D = Math.sqrt(dx * dx + dy * dy) || 1, px = -dy / D, py = dx / D, s = rnd() < .5 ? -1 : 1, b = D * (.14 + rnd() * .26) * s;
            SX[i] = x0; SY[i] = y0; TX[i] = x1; TY[i] = y1; TS[i] = t; TD[i] = dur; ST[i] = up ? 3 : 1;
            if (up) { AX[i] = x0 + (rnd() - .5) * 90; AY[i] = y0 - 60 - rnd() * 120; BX[i] = x1 + (rnd() - .5) * 70; BY[i] = y1 - 20 - rnd() * 50; TS[i] = t + rnd() * .4; }
            else { AX[i] = x0 + dx * .3 + px * b; AY[i] = y0 + dy * .3 + py * b; BX[i] = x1 - dx * .12 + px * b * .3; BY[i] = y1 - dy * .12 + py * b * .3; }
          }
          function init(m) {
            cv = m.cv; W = m.w; H = m.h; dpr = m.dpr; N = m.n; G = m.g; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cx = cv.getContext('2d');
            var F = function () { return new Float32Array(N); };
            X = F(); Y = F(); PX = F(); PY = F(); FL = F(); SX = F(); SY = F(); AX = F(); AY = F(); BX = F(); BY = F(); TX = F(); TY = F(); TS = F(); TD = F(); AL = F(); A0 = F(); A1 = F(); PH = F();
            ST = new Uint8Array(N); CO = new Uint8Array(N); SZ = new Uint8Array(N); SP = new Uint8Array(N); SL = new Int32Array(N);
            // warm white mostly, a sixth glow-worm blue-green, a few dusty rose; three sizes, pin-sharp cores
            var cols = [['255,251,246', '255,220,198'], ['226,250,255', '88,200,232'], ['242,216,221', '145,106,112']], sz = [[.55, 2.2], [.8, 3.2], [1.05, 4.6], [1.35, 6]], ks = Math.min(1.3, Math.max(1, Math.sqrt(W * H / 1260000)));
            for (var c = 0; c < 3; c++) for (var s = 0; s < 4; s++) spr.push(sprite(cols[c][0], cols[c][1], sz[s][0] * ks, sz[s][1] * ks));
            for (var i = 0; i < N; i++) {
              X[i] = rnd() * W; Y[i] = rnd() * H; var r = rnd();
              CO[i] = r < .84 ? 0 : r < .97 ? 1 : 2; r = rnd(); SZ[i] = r < .32 ? 0 : r < .84 ? 1 : 2;
              A0[i] = .32 + rnd() * .42; A1[i] = .92 + rnd() * .08; PH[i] = rnd() * 6.283;
            }
          }
          function word(m) {
            var w = m.w, s = m.s; nw = Math.min(w.length / 3, N); ns = Math.min(s.length / 3, N - nw); wl = 1e9; wr = -1e9;
            for (var i = 0; i < nw; i++) { TX[i] = w[i * 3]; TY[i] = w[i * 3 + 1]; wl = Math.min(wl, TX[i]); wr = Math.max(wr, TX[i]); wy += TY[i] / nw; if (ST[i] == 2) { X[i] = TX[i]; Y[i] = TY[i]; } }
            for (i = 0; i < ns; i++) { var k = nw + i; TX[k] = s[i * 3]; TY[k] = s[i * 3 + 1]; CO[k] = 2; SZ[k] = rnd() < .75 ? 0 : 1; A0[k] *= .8; }
          }
          function post(k) { if (!sent[k]) { sent[k] = 1; self.postMessage({ t: k }); } }
          function fr(now) {
            if (!run) return;
            if (!t0) t0 = lt = now;
            t = (now - t0) / 1000; var dt = Math.min(.05, Math.max(0, (now - lt) / 1000)), i, u, e, o, a, x, y, sp, b; lt = now;
            // what the word shows: real loading, never quicker than the minimum choreography (1.8 s), eased so a jump in
            // loading still builds letter by letter
            var cap = Math.min(Math.max(f, .62 * (1 - Math.exp(-t / 1.1))), t / 1.8);
            sh += (cap - sh) * (1 - Math.exp(-dt / (ph ? .14 : .2)));
            if (cap >= 1 && sh > .996) sh = 1;
            var burst = 0;
            while (lw < nw && (lw + .5) / nw <= sh) { fly(lw, TX[lw], TY[lw], ph ? .4 + rnd() * .18 : t < .8 ? .45 + rnd() * .3 : .62 + rnd() * .36); TS[lw] += Math.min(ph ? .12 : .35, burst++ * .0025); lw++; }
            if (ph == 1 && sh >= 1) {
              var left = 0; for (i = 0; i < nw; i++) if (ST[i] != 2) left++;
              if (left <= nw * .03 || t - tF > .9 || !nw) {
                for (i = 0; i < nw; i++) if (ST[i] != 2) fly(i, TX[i], TY[i], .22, 0);
                ph = 2; tS = t; post('snapped');
              }
            }
            if (ph >= 2) {
              while (ls < ns && (t - tS - .15) / .4 >= (ls + .5) / ns) { fly(nw + ls, TX[nw + ls], TY[nw + ls], .45 + rnd() * .15, 0); ls++; }
              if (t - tS > (ns ? .75 : 0)) post('sub');
              if (t - tS > (ns ? 1.05 : .2)) { post('ready'); if (ph == 2) ph = 3; }
            }
            if (ph == 4 && t - tH > 2.4) { run = false; cx.clearRect(0, 0, cv.width, cv.height); cv.width = cv.height = 1; post('gone'); return; }
            cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, cv.width, cv.height); cx.lineWidth = Math.max(1, dpr * .8); cx.lineCap = 'round';
            // the ripple across the word as the last lights snap home
            var rw = (wr - wl) * .16 + 30, rx = wl - rw + (t - tS) / .6 * (wr - wl + 2 * rw); nl = 0;
            for (i = 0; i < N; i++) {
              o = ST[i]; sp = SZ[i];
              if (o == 0) {
                cu(X[i], Y[i], kv); X[i] += kv[0] * 1300 * dt + Math.sin(PH[i]) * 1.5 * dt; Y[i] += kv[1] * 1300 * dt + .9 * dt;
                if (X[i] < -8) X[i] += W + 16; else if (X[i] > W + 8) X[i] -= W + 16; if (Y[i] < -8) Y[i] += H + 16; else if (Y[i] > H + 8) Y[i] -= H + 16;
                a = A0[i] * (.75 + .25 * Math.sin(t * 1.3 + PH[i])); x = X[i]; y = Y[i];
              } else if (o == 1 || o == 3) {
                u = (t - TS[i]) / TD[i];
                if (u <= 0) { x = X[i]; y = Y[i]; a = o == 3 ? AL[i] : A0[i]; }
                else {
                  if (u > 1) u = 1;
                  e = o == 3 ? (u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : 1 - Math.pow(1 - u, 3);
                  var q = 1 - e;
                  x = q * q * q * SX[i] + 3 * q * q * e * AX[i] + 3 * q * e * e * BX[i] + e * e * e * TX[i];
                  y = q * q * q * SY[i] + 3 * q * q * e * AY[i] + 3 * q * e * e * BY[i] + e * e * e * TY[i];
                  if (o == 1) { cu(x, y, kv); var sw = Math.sin(Math.PI * u) * (1 - u) * 1900; x += kv[0] * sw; y += kv[1] * sw; a = A0[i] + (A1[i] - A0[i]) * e; }
                  else a = AL[i] * (1 - sm((u - .55) / .45));
                  if (u >= 1) { if (o == 1) { ST[i] = 2; X[i] = TX[i]; Y[i] = TY[i]; FL[i] = t; } else { a = 0; ST[i] = 4; } }
                }
                if (o == 1) { X[i] = x; Y[i] = y; }
              } else if (o == 2) {
                x = X[i]; y = Y[i]; a = A1[i] * (.88 + .12 * Math.sin(t * 2.1 + PH[i]));
                b = Math.exp(-(t - FL[i]) / .16); if (b > .3) { a = 1; sp++; }
                if (ph >= 2 && i < nw) { b = (TX[i] - rx) / rw; b = Math.exp(-b * b); a = Math.min(1, a + b); if (b > .25) sp = Math.min(3, sp + 1); }
              } else continue;
              if (a < .01) continue;
              AL[i] = a;
              var im = spr[CO[i] * 4 + Math.min(3, sp)], r = im.r;
              if (o == 2) { SP[i] = Math.min(3, sp); SL[nl++] = i; continue; }
              cx.globalAlpha = a;
              cx.drawImage(im, x * dpr - r, y * dpr - r);
              // a short trail of light behind a flying point (6 to 10 px), fading
              if ((o == 1 || o == 3) && dt > 0) {
                var vx = x - PX[i], vy = y - PY[i], vl = Math.sqrt(vx * vx + vy * vy);
                if (vl > .3 && vl < 80) {
                  var L = Math.min(10, vl / dt * .05) / vl; vx *= L; vy *= L;
                  cx.strokeStyle = CO[i] == 1 ? 'rgba(170,230,250,1)' : CO[i] == 2 ? 'rgba(240,210,216,1)' : 'rgba(255,240,226,1)';
                  cx.globalAlpha = a * .45; cx.beginPath(); cx.moveTo(x * dpr, y * dpr); cx.lineTo((x - vx * .5) * dpr, (y - vy * .5) * dpr); cx.stroke();
                  cx.globalAlpha = a * .16; cx.beginPath(); cx.moveTo((x - vx * .5) * dpr, (y - vy * .5) * dpr); cx.lineTo((x - vx) * dpr, (y - vy) * dpr); cx.stroke();
                }
              }
              PX[i] = x; PY[i] = y;
            }
            // the settled letters, added up so the finished word is bright
            cx.globalCompositeOperation = 'lighter';
            for (var z = 0; z < nl; z++) { i = SL[z]; var jm = spr[CO[i] * 4 + SP[i]], jr = jm.r; cx.globalAlpha = AL[i] * .9; cx.drawImage(jm, Math.round(X[i] * dpr) - jr, Math.round(Y[i] * dpr) - jr); }
            cx.globalCompositeOperation = 'source-over';
            if (!man) raf(loop);
          }
          self.onmessage = function (ev) {
            var m = ev.data;
            if (m.t == 'init') { init(m); raf(loop); }
            else if (m.t == 'word') word(m);
            else if (m.t == 'p') f = Math.max(f, m.f);
            else if (m.t == 'fin') { f = 1; if (!ph) { ph = 1; tF = t; } }
            else if (m.t == 'go') { if (ph < 4) { ph = 4; tH = t; for (var i = 0; i < N; i++) if (ST[i] != 4 && G.length) { var k = Math.floor(rnd() * G.length / 2) * 2; AL[i] = AL[i] || A0[i]; fly(i, G[k] + (rnd() - .5) * 10, G[k + 1] + (rnd() - .5) * 10, 1.4 + rnd() * .55, 1); } } }
            else if (m.t == 'stop') { run = false; if (cv) cv.width = cv.height = 1; }
            else if (m.t == 'man') { man = true; t0 = 0; }
            else if (m.t == 'tick') fr(m.now);
          };
        }
        // where the letters are: each glyph of the real title, measured in the page and drawn offscreen, so the lights
        // land exactly on the DOM letters that fade in under them
        function samp(el, cnt) {
          var cs = getComputedStyle(el), fs = parseFloat(cs.fontSize), rs = [], tw = document.createTreeWalker(el, 4), nd, k, r, rg = document.createRange();
          while ((nd = tw.nextNode())) for (k = 0; k < nd.length; k++) { if (/\s/.test(nd.data[k])) continue; rg.setStart(nd, k); rg.setEnd(nd, k + 1); r = rg.getBoundingClientRect(); if (r.width) rs.push([nd.data[k], r.left, r.top, r.right, r.bottom]); }
          if (!rs.length) return new Float32Array(0);
          var L = 1e9, T = 1e9, Rt = -1e9, B = -1e9; rs.forEach(function (q) { L = Math.min(L, q[1]); T = Math.min(T, q[2]); Rt = Math.max(Rt, q[3]); B = Math.max(B, q[4]); });
          L -= 8; T -= 8; Rt += 8; B += 8;
          var s = fs < 110 ? 2 : 1, w = Math.ceil((Rt - L) * s), h = Math.ceil((B - T) * s), c = document.createElement('canvas'); c.width = w; c.height = h;
          var g = c.getContext('2d'); g.font = cs.fontWeight + ' ' + fs * s + 'px ' + cs.fontFamily; g.textBaseline = 'alphabetic'; g.fillStyle = '#fff';
          var asc = g.measureText('H').fontBoundingBoxAscent || fs * s * .93;
          rs.forEach(function (q) { g.fillText(q[0], (q[1] - L) * s, (q[2] - T) * s + asc); });
          var dt = g.getImageData(0, 0, w, h).data, n = 0, x, y, out = [];
          for (k = 3; k < dt.length; k += 4) if (dt[k] > 140) n++;
          var st = Math.sqrt(n / cnt), sd = 31337, rn = function () { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
          for (y = 0; y < h; y += st) for (x = 0; x < w; x += st) {
            var px = Math.min(w - 1, Math.floor(x + rn() * st)), py = Math.min(h - 1, Math.floor(y + rn() * st));
            if (dt[(py * w + px) * 4 + 3] > 140) { var cxp = L + (px + .5) / s, li = 0, bd = 1e9; rs.forEach(function (q, z) { var dd = Math.abs((q[1] + q[3]) / 2 - cxp); if (dd < bd) { bd = dd; li = z; } }); out.push([cxp, T + (py + .5) / s, li, rn()]); }
          }
          for (k = out.length - 1; k > 0; k--) { x = Math.floor(rn() * (k + 1)); y = out[k]; out[k] = out[x]; out[x] = y; }
          out = out.slice(0, cnt).sort(function (p, q) { return p[2] - q[2] || p[3] - q[3]; });
          var fa = new Float32Array(out.length * 3); out.forEach(function (p, z) { fa[z * 3] = p[0]; fa[z * 3 + 1] = p[1]; fa[z * 3 + 2] = p[2]; });
          return fa;
        }
        var n = Math.round(Math.max(1400, Math.min(4200, W * H / 380))), send, rr, gr, rdy = 0, gone = 0, wk = null;
        var on = function (m) {
          if (m.t == 'snapped') d.classList.add('ld-snap');
          else if (m.t == 'sub') d.classList.add('ld-sub');
          else if (m.t == 'ready') { rdy = 1; if (rr) rr(); }
          else if (m.t == 'gone') { gone = 1; if (gr) gr(); if (wk) setTimeout(function () { wk.terminate(); }, 50); }
        };
        var msg = { t: 'init', w: W, h: H, dpr: Math.min(2, devicePixelRatio || 1), n: n, g: G };
        try {
          // the worker only where OffscreenCanvas in a worker is proven (Chrome, Firefox); Safari and every iOS browser draw on the page
          var ua = navigator.userAgent;
          if (!window.__ldMain && /Chrome\/|Firefox\//.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua) && cv.transferControlToOffscreen && typeof OffscreenCanvas != 'undefined' && OffscreenCanvas.prototype.getContext) {
            wk = new Worker(URL.createObjectURL(new Blob(['(' + R + ')(self)'], { type: 'text/javascript' })));
            wk.onmessage = function (e) { on(e.data); }; send = function (m) { wk.postMessage(m); };
            msg.cv = cv.transferControlToOffscreen(); wk.postMessage(msg, [msg.cv]);
          }
        } catch (e) { wk = null; }
        if (!wk) { var me = { postMessage: on }; R(me); send = function (m) { me.onmessage({ data: m }); }; msg.cv = cv; send(msg); }
        root.classList.add('cv');
        window.__ld = {
          set: function (f) { send({ t: 'p', f: f }); },
          finish: function () { send({ t: 'fin' }); return new Promise(function (r) { if (rdy) r(); else rr = r; }); },
          handover: function () { send({ t: 'go' }); return new Promise(function (r) { if (gone) r(); else gr = r; }); },
          stop: function () { send({ t: 'stop' }); if (wk) setTimeout(function () { wk.terminate(); }, 50); },
          _send: function (m) { send(m); }
        };
        var nw = Math.round(n * .7), sub = Math.round(n * .19), fl = document.fonts, go = function () {
          var t1 = document.querySelector('.title .t1'), t2 = document.querySelector('.title .t2');
          if (t1 && t2) send({ t: 'word', w: samp(t1, nw), s: samp(t2, sub) }); window.__ldw = 1;
        };
        Promise.all([fl ? fl.load('600 80px "Instrument Sans"') : 0, fl ? fl.load('500 80px "Instrument Sans"') : 0,
          new Promise(function (r) { if (document.readyState == 'loading') document.addEventListener('DOMContentLoaded', r); else r(); })]).then(go, go);
      })();
