// Keyboard + mouse input. Tracks held keys, pressed-this-frame edges, and mouse clicks
// in canvas coordinates (the canvas is letterboxed, so clicks are scaled back).

export const KEYS = {
  p1: { left: 'KeyA', right: 'KeyD', jump: 'KeyW', crouch: 'KeyS', light: 'KeyF', heavy: 'KeyG' },
  p2: { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', crouch: 'ArrowDown', light: 'KeyK', heavy: 'KeyL' },
};

export class Input {
  constructor(canvas) {
    this.held = new Set();
    this.pressed = new Set(); // edge-triggered: cleared each frame by endFrame()
    this.mouse = { x: 0, y: 0, clicked: false, down: false };
    this.canvas = canvas;
    this._onKeyDown = (e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.held.add(e.code);
    };
    this._onKeyUp = (e) => this.held.delete(e.code);
    this._onMouseMove = (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
      this.mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
    };
    this._onMouseDown = (e) => {
      this._onMouseMove(e);
      this.mouse.down = true;
      this.mouse.clicked = true;
    };
    this._onMouseUp = () => { this.mouse.down = false; };
    this._onBlur = () => { this.held.clear(); this.pressed.clear(); };
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    canvas.addEventListener('mousemove', this._onMouseMove);
    canvas.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
  }

  down(code) { return this.held.has(code); }
  hit(code) { return this.pressed.has(code); }
  click() { return this.mouse.clicked; }
  inside(rect) {
    const m = this.mouse;
    return m.x >= rect.x && m.x <= rect.x + rect.w && m.y >= rect.y && m.y <= rect.y + rect.h;
  }
  endFrame() {
    this.pressed.clear();
    this.mouse.clicked = false;
  }
}

// Reads one player's intent from the input device, relative to the opponent:
// moving away from the foe while on the ground is a block, not a retreat step.
export function readPlayerIntent(input, map, facing) {
  const away = facing === 1 ? map.left : map.right;
  const toward = facing === 1 ? map.right : map.left;
  return {
    move: (input.down(toward) ? 1 : 0) - (input.down(away) ? 1 : 0),
    awayHeld: input.down(away),
    towardHeld: input.down(toward),
    jump: input.hit(map.jump),
    crouch: input.down(map.crouch),
    light: input.hit(map.light),
    heavy: input.hit(map.heavy),
  };
}
