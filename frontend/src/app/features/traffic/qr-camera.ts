import { Component, ElementRef, OnDestroy, AfterViewInit, input, output, viewChild } from '@angular/core';

@Component({
  selector: 'ct-qr-camera',
  template: `
    <video #camera autoplay muted playsinline [attr.aria-label]="ar() ? 'كاميرا التحقق' : 'QR camera'"></video>
    <button type="button" class="btn btn-outline" (click)="cancel.emit()">{{ ar() ? 'إغلاق الكاميرا' : 'Close camera' }}</button>
  `,
  styles: `
    :host { display:grid; gap:.6rem; justify-items:center; }
    video { background:#101c2e; width:min(100%,26rem); max-height:44vh; border-radius:var(--r); }
  `,
})
export class QrCamera implements AfterViewInit, OnDestroy {
  readonly ar = input.required<boolean>();
  readonly code = output<string>();
  readonly cancel = output<void>();
  readonly unavailable = output<void>();
  private readonly video = viewChild.required<ElementRef<HTMLVideoElement>>('camera');
  private stream?: MediaStream;
  private timer?: number;
  private closed = false;

  async ngAfterViewInit() {
    try {
      const video = this.video().nativeElement;
      this.stream = await navigator.mediaDevices.getUserMedia({video: {facingMode:{ideal:'environment'}}, audio:false});
      if (this.closed) return this.stop();
      video.srcObject = this.stream;
      await video.play();
      const {default: decode} = await import('jsqr');
      if (this.closed) return;
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 800 / Math.max(video.videoWidth, video.videoHeight));
      canvas.width = Math.round(video.videoWidth * scale);
      canvas.height = Math.round(video.videoHeight * scale);
      const context = canvas.getContext('2d', {willReadFrequently:true})!;
      this.timer = window.setInterval(() => {
        if (video.readyState < 2) return;
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        const frame = context.getImageData(0, 0, canvas.width, canvas.height);
        const qr = decode(frame.data, frame.width, frame.height, {inversionAttempts:'dontInvert'});
        if (qr) {
          this.stop();
          this.code.emit(qr.data);
        }
      }, 240);
    } catch {
      if (!this.closed) this.unavailable.emit();
      this.stop();
    }
  }

  private stop() {
    this.closed = true;
    window.clearInterval(this.timer);
    this.stream?.getTracks().forEach(track => track.stop());
  }

  ngOnDestroy() { this.stop(); }
}
