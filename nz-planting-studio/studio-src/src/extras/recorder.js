// 10-second branded walkthrough: a slow orbit of the current design, recorded from the live canvas
// into a composite frame with the assembl. wordmark, site and indicative total.
const DURATION_MS = 10000;

function pickMime() {
  const options = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  if (typeof MediaRecorder === 'undefined') return null;
  return options.find(t => MediaRecorder.isTypeSupported?.(t)) || '';
}

export class WalkthroughRecorder {
  constructor({ renderer, camera, controls, getMeta }) {
    this.renderer = renderer;
    this.camera = camera;
    this.controls = controls;
    this.getMeta = getMeta;
    this.state = 'idle';
    this.aspect = '16:9';
    this.blob = null;
    this.frames = 0;
    this.listeners = new Set();
  }

  on(fn) { this.listeners.add(fn); }
  _emit() { for (const fn of this.listeners) fn(this); }

  get progress() { return this.state === 'recording' ? Math.min(1, (performance.now() - this.t0) / DURATION_MS) : this.state === 'done' ? 1 : 0; }

  start() {
    if (this.state === 'recording') return false;
    const mime = pickMime();
    const [w, h] = this.aspect === '1:1' ? [1080, 1080] : this.aspect === '9:16' ? [1080, 1920] : [1280, 720];
    this.canvas = document.createElement('canvas');
    this.canvas.width = w;
    this.canvas.height = h;
    this.ctx = this.canvas.getContext('2d');
    this.meta = this.getMeta();
    this.blob = null;
    this.frames = 0;
    this.chunks = [];
    const target = this.controls.target.clone();
    const offset = this.camera.position.clone().sub(target);
    this.orbit = { target, radius: Math.hypot(offset.x, offset.z), height: offset.y, start: Math.atan2(offset.z, offset.x) };
    this.savedCam = { pos: this.camera.position.clone(), target: target.clone() };
    this.controls.enabled = false;
    this.t0 = performance.now();
    this.state = 'recording';
    this.drawFrame(); // first frame straight away so the stream has content
    if (mime !== null && this.canvas.captureStream) {
      const stream = this.canvas.captureStream(30);
      try {
        this.recorder = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 6_000_000 } : undefined);
        this.recorder.ondataavailable = e => { if (e.data && e.data.size) this.chunks.push(e.data); };
        this.recorder.onstop = () => {
          this.blob = new Blob(this.chunks, { type: this.recorder.mimeType || mime || 'video/webm' });
          this.state = 'done';
          this._emit();
        };
        this.recorder.start(500);
      } catch (err) {
        console.warn('Recorder unavailable', err);
        this.recorder = null;
      }
    }
    this._emit();
    return true;
  }

  // called every frame before render
  update() {
    if (this.state !== 'recording') return;
    const t = this.progress;
    const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    const a = this.orbit.start + ease * Math.PI * 0.42;
    const r = this.orbit.radius * (1 - 0.12 * Math.sin(Math.PI * t));
    this.camera.position.set(this.orbit.target.x + Math.cos(a) * r, this.orbit.target.y + this.orbit.height * (1 - 0.08 * t), this.orbit.target.z + Math.sin(a) * r);
    this.camera.lookAt(this.orbit.target);
    if (t >= 1) this.stop();
  }

  // called straight after render while the canvas still holds the frame
  drawFrame() {
    if (this.state !== 'recording' || !this.ctx) return;
    const src = this.renderer.domElement, ctx = this.ctx;
    const W = this.canvas.width, H = this.canvas.height;
    const s = Math.max(W / src.width, H / src.height);
    const dw = src.width * s, dh = src.height * s;
    ctx.fillStyle = '#21121F';
    ctx.fillRect(0, 0, W, H);
    try { ctx.drawImage(src, (W - dw) / 2, (H - dh) / 2, dw, dh); } catch { /* tainted or lost */ }
    const pad = Math.round(H * 0.045);
    const grad = ctx.createLinearGradient(0, H * 0.72, 0, H);
    grad.addColorStop(0, 'rgba(33,18,31,0)');
    grad.addColorStop(1, 'rgba(33,18,31,0.62)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, H * 0.72, W, H * 0.28);
    const big = Math.round(H * 0.052);
    ctx.font = `600 ${big}px "Instrument Sans", system-ui, sans-serif`;
    ctx.fillStyle = '#F9F6F2';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('assembl', pad, H - pad);
    const ww = ctx.measureText('assembl').width;
    ctx.fillStyle = '#D9BACB';
    ctx.fillText('.', pad + ww, H - pad);
    ctx.font = `500 ${Math.round(H * 0.022)}px "IBM Plex Mono", ui-monospace, monospace`;
    ctx.fillStyle = 'rgba(249,246,242,0.92)';
    ctx.textAlign = 'right';
    ctx.fillText(this.meta.site || '', W - pad, H - pad - Math.round(H * 0.034));
    ctx.fillText(this.meta.total ? `${this.meta.total} incl. GST · indicative` : '', W - pad, H - pad);
    ctx.textAlign = 'left';
    this.frames++;
  }

  stop() {
    if (this.state !== 'recording') return;
    this.controls.enabled = true;
    this.camera.position.copy(this.savedCam.pos);
    this.controls.target.copy(this.savedCam.target);
    this.controls.update();
    if (this.recorder && this.recorder.state !== 'inactive') {
      this.state = 'encoding';
      this.recorder.stop();
    } else {
      this.state = 'done';
    }
    this._emit();
  }
}
