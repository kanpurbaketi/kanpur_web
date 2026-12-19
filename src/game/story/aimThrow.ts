/*
 A pointer to throw at (stage 3: the sickle, from the scooter). A ring on the picture that the mouse moves (or, on a
 phone, that jumps to where the picture is touched); a click, Space or the touch lets go: `onFire` gets where the pointer
 was (px). The story says what was hit.
*/
export class AimThrow {
  /** the pointer (px) */
  x = innerWidth / 2;
  y = innerHeight * 0.42;
  onFire: ((x: number, y: number) => void) | null = null;
  private el = document.createElement('div');
  private on = false;

  constructor() {
    this.el.className = 'aim-throw';
    this.el.hidden = true;
    document.body.appendChild(this.el);
    if (!document.getElementById('aim-throw-css')) {
      const st = document.createElement('style');
      st.id = 'aim-throw-css';
      st.textContent = `
  .aim-throw { position: fixed; left: 0; top: 0; z-index: 31; pointer-events: none; }
  .aim-throw::before { content: ''; position: absolute; left: -17px; top: -17px; width: 34px; height: 34px; border-radius: 50%; border: 2.5px solid #fff; box-shadow: 0 0 0 1.5px rgba(0,0,0,.6), inset 0 0 0 1.5px rgba(0,0,0,.45); }
  .aim-throw::after { content: ''; position: absolute; left: -3px; top: -3px; width: 6px; height: 6px; border-radius: 50%; background: #d23a1c; box-shadow: 0 0 0 1px #fff; }`;
      document.head.appendChild(st);
    }
  }

  start(): void {
    if (this.on) return;
    this.on = true;
    this.x = innerWidth / 2; this.y = innerHeight * 0.42;
    this.el.hidden = false;
    this.draw();
    addEventListener('mousemove', this.mouse);
    addEventListener('pointerdown', this.tap, true);
    addEventListener('keydown', this.key, true);
  }

  stop(): void {
    if (!this.on) return;
    this.on = false;
    this.el.hidden = true;
    removeEventListener('mousemove', this.mouse);
    removeEventListener('pointerdown', this.tap, true);
    removeEventListener('keydown', this.key, true);
  }

  /** the pointer put somewhere (a test's steady hand) */
  put(x: number, y: number): void { this.x = x; this.y = y; this.draw(); }
  fire(): void { if (this.on) this.onFire?.(this.x, this.y); }

  private draw(): void { this.el.style.transform = `translate(${this.x}px, ${this.y}px)`; }

  private mouse = (e: MouseEvent): void => {
    if (document.pointerLockElement) { this.x += e.movementX; this.y += e.movementY; } else { this.x = e.clientX; this.y = e.clientY; }
    this.x = Math.max(0, Math.min(innerWidth, this.x)); this.y = Math.max(0, Math.min(innerHeight, this.y));
    this.draw();
  };

  private tap = (e: PointerEvent): void => {
    if ((e.target as HTMLElement).closest?.('#menu-btn, button')) return;
    if (e.pointerType !== 'mouse' || !document.pointerLockElement) { this.x = e.clientX; this.y = e.clientY; this.draw(); }
    e.stopPropagation();
    this.fire();
  };

  private key = (e: KeyboardEvent): void => {
    if (e.code !== 'Space' || e.repeat) return;
    e.preventDefault(); e.stopPropagation();
    this.fire();
  };
}
