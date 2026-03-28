class VisualizerService {
  private audioContext: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private source: MediaElementAudioSourceNode | null = null;
  private dataArray: Uint8Array | null = null;
  private isInitialized = false;

  initialize(audioElement: HTMLAudioElement): boolean {
    if (this.isInitialized && this.audioContext && this.analyser) {
      return true;
    }

    if (!audioElement || !audioElement.src) {
      return false;
    }

    try {
      this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      this.analyser = this.audioContext.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.8;

      try {
        this.source = this.audioContext.createMediaElementSource(audioElement);
        this.source.connect(this.analyser);
        this.analyser.connect(this.audioContext.destination);
      } catch (sourceError: any) {
        // If source already exists, just connect analyser to destination
        if (sourceError.name === 'InvalidStateError') {
          this.analyser.connect(this.audioContext.destination);
        } else {
          throw sourceError;
        }
      }

      this.dataArray = new Uint8Array(this.analyser.frequencyBinCount);
      this.isInitialized = true;
      return true;
    } catch (error) {
      console.error('[VisualizerService] Failed to initialize:', error);
      return false;
    }
  }

  getAnalyser(): AnalyserNode | null {
    return this.analyser;
  }

  getDataArray(): Uint8Array | null {
    return this.dataArray;
  }

  getFrequencyData(): Uint8Array | null {
    if (!this.analyser || !this.dataArray) {
      return null;
    }
    const frequencyData = new Uint8Array(this.dataArray.length);
    this.analyser.getByteFrequencyData(frequencyData);
    return frequencyData;
  }

  resume(): Promise<void> {
    if (this.audioContext && this.audioContext.state === 'suspended') {
      return this.audioContext.resume();
    }
    return Promise.resolve();
  }

  isReady(): boolean {
    return this.isInitialized && this.analyser !== null && this.dataArray !== null;
  }
}

export const visualizerService = new VisualizerService();
