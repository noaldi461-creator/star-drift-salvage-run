// STAR DRIFT: Salvage Run — keyboard, mouse and touch input.
// One file, one job: turn raw device events into one clean state the game
// loop reads (thrust vector, tractor held, pressed-once keys, pointer).

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set(); // keys pressed since last takePressed()
    this.mouse = { x: 0, y: 0, down: false, inside: false };
    this.touch = { active: false, x: 0, y: 0 };
    this.onFirstGesture = null;
    this._gestureSeen = false;

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (!e.repeat) {
        this.keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key);
        this.pressed.add(e.key.length === 1 ? e.key.toLowerCase() : e.key);
      }
      this._gesture();
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
    });
    window.addEventListener('blur', () => this.keys.clear());

    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
      this.mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
      this.mouse.inside = true;
    });
    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0) this.mouse.down = true;
      this._gesture();
    });
    window.addEventListener('mouseup', () => { this.mouse.down = false; });
    canvas.addEventListener('mouseleave', () => { this.mouse.inside = false; });

    canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const t = e.touches[0];
      const r = canvas.getBoundingClientRect();
      this.touch.active = true;
      this.touch.x = ((t.clientX - r.left) / r.width) * canvas.width;
      this.touch.y = ((t.clientY - r.top) / r.height) * canvas.height;
      this._gesture();
    }, { passive: false });
    canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      const t = e.touches[0];
      const r = canvas.getBoundingClientRect();
      this.touch.x = ((t.clientX - r.left) / r.width) * canvas.width;
      this.touch.y = ((t.clientY - r.top) / r.height) * canvas.height;
    }, { passive: false });
    canvas.addEventListener('touchend', () => { this.touch.active = false; });
  }

  _gesture() {
    if (!this._gestureSeen) {
      this._gestureSeen = true;
      if (this.onFirstGesture) this.onFirstGesture();
    }
  }

  // Keys pressed since the last call (edge-triggered actions like dock, pause).
  takePressed() {
    const out = this.pressed;
    this.pressed = new Set();
    return out;
  }

  has(...names) {
    return names.some((n) => this.keys.has(n));
  }

  // Normalised thrust vector from WASD / arrow keys.
  keyVector() {
    let x = 0;
    let y = 0;
    if (this.has('a', 'ArrowLeft')) x -= 1;
    if (this.has('d', 'ArrowRight')) x += 1;
    if (this.has('w', 'ArrowUp')) y -= 1;
    if (this.has('s', 'ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.hypot(x, y);
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  get tractorHeld() {
    return this.has(' ') || this.mouse.down || this.touch.active;
  }

  // Pointer position in canvas pixels (mouse, or touch point when touching).
  pointer() {
    if (this.touch.active) return { x: this.touch.x, y: this.touch.y, active: true };
    if (this.mouse.inside) return { x: this.mouse.x, y: this.mouse.y, active: this.mouse.down };
    return { x: 0, y: 0, active: false };
  }
}
