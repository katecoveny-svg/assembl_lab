// Regenerated from the live studio-v9.2 bundle (see studio-src/README.md).
import { MathUtils } from 'three';

class PhotoMatchEngine {
  constructor({
    renderer: renderer,
    scene: scene,
    camera: camera,
    controls: controls,
    sharedUniforms: sharedUniforms,
    terrainEngine: terrainEngine,
    sky: sky,
    skirtMesh: skirtMesh,
    deckContext: deckContext,
    backdropEl: backdropEl,
    onStateChange = () => {}
  }) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.controls = controls;
    this.sharedUniforms = sharedUniforms;
    this.terrainEngine = terrainEngine;
    this.sky = sky;
    this.skirtMesh = skirtMesh;
    this.deckContext = deckContext;
    this.backdropEl = backdropEl;
    this.onStateChange = onStateChange;
    this.active = false;
    this.hasPhoto = false;
    this.photoName = "";
    this._loadedImage = null;
    this._savedFog = scene.fog;
    this._savedCamState = null;
    this.eyeHeight = 1.55;
    this.horizonPitchDeg = 0;
    this.lensFov = 64;
    this.parcelBearingDeg = 0;
    this.detectedHorizonRatio = 0.48;
  }
  loadPhotoFile(file) {
    return new Promise((resolve, reject) => {
      if (!file) {
        reject(new Error("No photo file provided."));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        this.loadPhotoDataURL(reader.result, file.name).then(resolve).catch(reject);
      };
      reader.onerror = () => reject(new Error("Failed to read site photo."));
      reader.readAsDataURL(file);
    });
  }
  loadPhotoDataURL(dataUrl, name = "Site Photo") {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        this._loadedImage = img;
        this.hasPhoto = true;
        this.photoName = name;
        if (this.backdropEl) {
          this.backdropEl.src = dataUrl;
        }
        this.setActive(true);
        const alignRes = this.autoAlignHorizon();
        resolve({
          name: name,
          width: img.naturalWidth,
          height: img.naturalHeight,
          ...alignRes
        });
      };
      img.onerror = () => reject(new Error("Could not decode site photo image."));
      img.src = dataUrl;
    });
  }
  setActive(enable) {
    const next = !!enable;
    if (next === this.active) {
      if (next) {
        this._applyScenePhotoVisibility(true);
      }
      return;
    }
    if (next) {
      this._savedCamState = {
        pos: this.camera.position.clone(),
        target: this.controls.target.clone(),
        fov: this.camera.fov
      };
      this.active = true;
      this._applyScenePhotoVisibility(true);
      this.applyCameraAlignment();
    } else {
      this.active = false;
      this._applyScenePhotoVisibility(false);
      if (this._savedCamState) {
        this.camera.fov = this._savedCamState.fov;
        this.camera.position.copy(this._savedCamState.pos);
        this.controls.target.copy(this._savedCamState.target);
        this.camera.updateProjectionMatrix();
        this.controls.update();
      }
    }
    this.onStateChange(this.getState());
  }
  _applyScenePhotoVisibility(isPhoto) {
    document.body.classList.toggle("photo-mode", isPhoto);
    if (this.backdropEl) {
      this.backdropEl.classList.toggle("hidden", !isPhoto || !this.hasPhoto);
    }
    this.renderer.setClearAlpha(isPhoto ? 0 : 1);
    this.sharedUniforms.uPhotoMode.value = isPhoto ? 1 : 0;
    if (this.sky) {
      this.sky.visible = !isPhoto;
    }
    if (this.skirtMesh) {
      this.skirtMesh.visible = !isPhoto;
    }
    if (this.deckContext && this.deckContext.group) {
      this.deckContext.group.visible = !isPhoto;
    }
    this.scene.fog = isPhoto ? null : this._savedFog;
  }
  autoAlignHorizon() {
    let horizonRatio = 0.48;
    if (this._loadedImage) {
      const canvas = document.createElement("canvas");
      canvas.width = 240;
      canvas.height = 180;
      const ctx = canvas.getContext("2d", {
        willReadFrequently: true
      });
      ctx.drawImage(this._loadedImage, 0, 0, 240, 180);
      const data = ctx.getImageData(0, 0, 240, 180).data;
      const yMin = Math.floor(45);
      const yMax = Math.floor(135);
      const colHorizons = [];
      for (let c = 0; c < 24; c++) {
        const x = Math.floor((0.08 + c / 23 * 0.84) * 240);
        let bestY = Math.floor(86.39999999999999);
        let bestScore = -1000000000;
        for (let y = yMin; y <= yMax; y++) {
          let topLum = 0;
          let topSky = 0;
          let botLum = 0;
          let botGround = 0;
          const band = 6;
          for (let dy = 1; dy <= band; dy++) {
            const yt = Math.max(0, y - dy);
            const yb = Math.min(179, y + dy);
            const it = (yt * 240 + x) * 4;
            const ib = (yb * 240 + x) * 4;
            const rt = data[it];
            const gt = data[it + 1];
            const bt = data[it + 2];
            const rb = data[ib];
            const gb = data[ib + 1];
            const bb = data[ib + 2];
            topLum += rt * 0.299 + gt * 0.587 + bt * 0.114;
            topSky += (bt - rt) * 0.9 + (bt - gb * 0.25) * 0.35 + (rt + gt + bt) * 0.15;
            botLum += rb * 0.299 + gb * 0.587 + bb * 0.114;
            botGround += (gb - bb) * 0.85 + (rb - bb) * 0.55;
          }
          const lumDrop = (topLum - botLum) / band;
          const skyToGround = (topSky + botGround) / band;
          const centerPrior = -Math.abs(y / 180 - 0.47) * 42;
          const score = lumDrop * 0.75 + skyToGround * 0.65 + centerPrior;
          if (score > bestScore) {
            bestScore = score;
            bestY = y;
          }
        }
        colHorizons.push(bestY / 180);
      }
      colHorizons.sort((a, b) => a - b);
      const mid = Math.floor(colHorizons.length * 0.5);
      horizonRatio = Math.max(0.25, Math.min(0.75, colHorizons[mid]));
    }
    this.detectedHorizonRatio = horizonRatio;
    this.eyeHeight = 1.55;
    this.lensFov = 64;
    const rawPitch = (horizonRatio - 0.5) * this.lensFov * 0.78;
    this.horizonPitchDeg = Math.max(-15, Math.min(15, Math.round(rawPitch * 10) / 10));
    if (this.active) {
      this.applyCameraAlignment();
    }
    this.onStateChange(this.getState());
    return {
      horizonRatio: this.detectedHorizonRatio,
      eyeHeight: this.eyeHeight,
      lensFov: this.lensFov,
      horizonPitchDeg: this.horizonPitchDeg
    };
  }
  applyCameraAlignment() {
    const camY = (this.terrainEngine ? this.terrainEngine.getHeight(0, 10.2) : 0) + this.eyeHeight;
    const lookDist = 14;
    const pitchRad = MathUtils.degToRad(this.horizonPitchDeg);
    const targetY = camY + Math.tan(pitchRad) * lookDist;
    this.camera.fov = this.lensFov;
    this.camera.position.set(0, camY, 10.2);
    this.controls.target.set(0, targetY, 10.2 - lookDist);
    this.camera.updateProjectionMatrix();
    this.controls.update();
  }
  setEyeHeight(m) {
    this.eyeHeight = Math.max(0.8, Math.min(3.5, m));
    if (this.active) {
      this.applyCameraAlignment();
    }
    this.onStateChange(this.getState());
  }
  setHorizonPitch(deg) {
    this.horizonPitchDeg = Math.max(-15, Math.min(15, deg));
    if (this.active) {
      this.applyCameraAlignment();
    }
    this.onStateChange(this.getState());
  }
  setLensFov(fov2) {
    this.lensFov = Math.max(35, Math.min(85, fov2));
    if (this.active) {
      this.applyCameraAlignment();
    }
    this.onStateChange(this.getState());
  }
  setParcelBearing(deg) {
    this.parcelBearingDeg = (deg % 360 + 360) % 360;
    if (this.terrainEngine && this.terrainEngine.parcelGroup) {
      this.terrainEngine.parcelGroup.rotation.y = MathUtils.degToRad(this.parcelBearingDeg);
    }
    this.onStateChange(this.getState());
  }
  clearPhoto() {
    this.hasPhoto = false;
    this.photoName = "";
    this._loadedImage = null;
    if (this.backdropEl) {
      this.backdropEl.removeAttribute("src");
      this.backdropEl.classList.add("hidden");
    }
    this.setActive(false);
    this.onStateChange(this.getState());
  }
  getState() {
    return {
      active: this.active,
      hasPhoto: this.hasPhoto,
      photoName: this.photoName,
      eyeHeight: this.eyeHeight,
      horizonPitchDeg: this.horizonPitchDeg,
      lensFov: this.lensFov,
      parcelBearingDeg: this.parcelBearingDeg,
      detectedHorizonRatio: this.detectedHorizonRatio
    };
  }
}

export { PhotoMatchEngine };
