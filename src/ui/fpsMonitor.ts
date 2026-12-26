import type * as THREE from 'three';

/**
 * Lightweight rolling FPS + frame time + WebGL telemetry monitor pinned to the left side of the screen.
 */
export class FPSMonitor {
  private readonly el: HTMLElement;
  private frames = 0;
  private accumMs = 0;
  private accumWorkMs = 0;
  private visible = true;

  constructor() {
    this.el = document.getElementById('fps-monitor')!;
  }

  public setVisible(show: boolean): void {
    this.visible = show;
    this.el.classList.toggle('hidden', !show);
  }

  public tick(dtSec: number, workMs: number, renderer: THREE.WebGLRenderer): void {
    if (!this.visible) return;
    this.frames++;
    this.accumMs += dtSec * 1000;
    this.accumWorkMs += workMs;

    if (this.accumMs >= 300) {
      const fps = Math.round((this.frames * 1000) / this.accumMs);
      const avgMs = (this.accumMs / this.frames).toFixed(1);
      const avgWork = (this.accumWorkMs / this.frames).toFixed(1);
      const calls = renderer.info.render.calls;
      const trisK = (renderer.info.render.triangles / 1000).toFixed(1);

      this.el.textContent = `FPS: ${fps} (${avgMs}ms · cpu ${avgWork}ms)\nDRAW: ${calls} · ${trisK}k tris`;
      this.el.classList.remove('fps-good', 'fps-mid', 'fps-low');
      if (fps >= 52) {
        this.el.classList.add('fps-good');
      } else if (fps >= 34) {
        this.el.classList.add('fps-mid');
      } else {
        this.el.classList.add('fps-low');
      }

      this.frames = 0;
      this.accumMs = 0;
      this.accumWorkMs = 0;
    }
  }
}
