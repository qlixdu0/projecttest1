export class XRManager {
  constructor(renderer, enterVrBtn, callbacks = {}) {
    this.renderer = renderer;
    this.enterVrBtn = enterVrBtn;
    this.callbacks = callbacks;

    this.currentSession = null;
    this.isSupported = false;

    this._bindEvents();
  }

  _bindEvents() {
    this.enterVrBtn.addEventListener('click', () => {
      if (this.currentSession) {
        this.endSession();
      } else {
        this.startSession();
      }
    });
  }

  async init() {
    if (!('xr' in navigator)) {
      this.isSupported = false;
      this.enterVrBtn.textContent = 'WebXR Desteklenmiyor';
      this.enterVrBtn.disabled = true;
      return false;
    }

    try {
      this.isSupported = await navigator.xr.isSessionSupported('immersive-vr');
    } catch {
      this.isSupported = false;
    }

    if (this.isSupported) {
      this.enterVrBtn.textContent = 'Enter VR';
      this.enterVrBtn.disabled = false;
    } else {
      this.enterVrBtn.textContent = 'VR Başlığı Bulunamadı';
      this.enterVrBtn.disabled = true;
    }

    return this.isSupported;
  }

  async startSession() {
    if (!this.isSupported || this.currentSession) return;

    const sessionInit = {
      optionalFeatures: ['hand-tracking', 'local-floor', 'bounded-floor']
    };

    try {
      const session = await navigator.xr.requestSession('immersive-vr', sessionInit);
      this.currentSession = session;

      await this._configureReferenceSpace(session);
      await this.renderer.xr.setSession(session);

      this.enterVrBtn.textContent = 'Exit VR';

      const enabledFeatures = session.enabledFeatures;
      if (enabledFeatures && !enabledFeatures.has('hand-tracking')) {
        this.callbacks.onStatusMessage?.(
          'VR oturumu açıldı ancak Hand Tracking desteklenmiyor veya kapalı. Quest ayarlarından El Takibini etkinleştirin.',
          'error'
        );
      }

      session.addEventListener('end', () => this._handleSessionEnded(), { once: true });
      this.callbacks.onSessionStart?.(session);
    } catch (err) {
      this.callbacks.onStatusMessage?.(
        `WebXR oturumu başlatılamadı: ${err.message}`,
        'error'
      );
    }
  }

  async _configureReferenceSpace(session) {
    const fallbacks = ['local-floor', 'local', 'viewer'];
    for (const spaceType of fallbacks) {
      try {
        await session.requestReferenceSpace(spaceType);
        this.renderer.xr.setReferenceSpaceType(spaceType);
        return spaceType;
      } catch {
        // Fallback
      }
    }
    return 'local';
  }

  async endSession() {
    if (this.currentSession) {
      await this.currentSession.end();
    }
  }

  _handleSessionEnded() {
    this.currentSession = null;
    this.enterVrBtn.textContent = this.isSupported ? 'Enter VR' : 'VR Kullanılamıyor';
    this.callbacks.onSessionEnd?.();
  }
}
