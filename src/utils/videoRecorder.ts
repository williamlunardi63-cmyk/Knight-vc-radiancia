
export class VideoRecorder {
  private mediaRecorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private stream: MediaStream | null = null;

  constructor(canvas: HTMLCanvasElement, audioStream: MediaStream | null) {
    try {
      const canvasStream = canvas.captureStream(30); // 30 FPS
      if (audioStream) {
        this.stream = new MediaStream([
          ...canvasStream.getVideoTracks(),
          ...audioStream.getAudioTracks()
        ]);
      } else {
        this.stream = canvasStream;
      }

      this.mediaRecorder = new MediaRecorder(this.stream, {
        mimeType: 'video/webm;codecs=vp9,opus'
      });

      this.mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          this.chunks.push(e.data);
        }
      };
    } catch (e) {
      console.error('Failed to initialize MediaRecorder', e);
      // Fallback to basic webm if vp9 not supported
      try {
        if (this.stream) {
          this.mediaRecorder = new MediaRecorder(this.stream, {
            mimeType: 'video/webm'
          });
          this.mediaRecorder.ondataavailable = (e) => {
            if (e.data.size > 0) {
              this.chunks.push(e.data);
            }
          };
        }
      } catch (err) {
        console.error('Failed to initialize fallback MediaRecorder', err);
      }
    }
  }

  start() {
    if (this.mediaRecorder && this.mediaRecorder.state === 'inactive') {
      this.chunks = [];
      this.mediaRecorder.start();
    }
  }

  stop(): Promise<Blob | null> {
    return new Promise((resolve) => {
      if (!this.mediaRecorder || this.mediaRecorder.state === 'inactive') {
        resolve(null);
        return;
      }

      this.mediaRecorder.onstop = () => {
        const blob = new Blob(this.chunks, { type: 'video/webm' });
        resolve(blob);
      };

      this.mediaRecorder.stop();
    });
  }

  cancel() {
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      this.mediaRecorder.stop();
    }
    this.chunks = [];
  }
}
