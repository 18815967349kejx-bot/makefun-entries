// Keyboard and mouse: arrows / A,D pitch and roll, W/S throttle,
// mouse position steers like a stick, wheel trims throttle, Space brake,
// P pause, R restart, M mute, 1-3 pick a sortie on the menu.

export function makeInput(canvas) {
  const keys = new Set();
  const mouse = { x: 0.5, y: 0.5, active: false };
  const pressed = new Set();

  addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (!e.repeat) pressed.add(e.key.toLowerCase());
    keys.add(e.key.toLowerCase());
  });
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  canvas.addEventListener('mousemove', (e) => {
    mouse.x = e.clientX / innerWidth;
    mouse.y = e.clientY / innerHeight;
    mouse.active = true;
  });
  canvas.addEventListener('mouseleave', () => { mouse.active = false; });
  let wheelThrottle = 0;
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    wheelThrottle += e.deltaY < 0 ? 0.06 : -0.06;
  }, { passive: false });
  const clicks = [];
  canvas.addEventListener('click', (e) => clicks.push({ x: e.clientX, y: e.clientY }));

  return {
    controls() {
      let roll = 0, pitch = 0, throttleDelta = 0;
      if (keys.has('arrowleft') || keys.has('a')) roll -= 1;
      if (keys.has('arrowright') || keys.has('d')) roll += 1;
      if (keys.has('arrowup')) pitch -= 1;
      if (keys.has('arrowdown')) pitch += 1;
      if (mouse.active && roll === 0 && pitch === 0) {
        const dx = (mouse.x - 0.5) * 2, dy = (mouse.y - 0.52) * 2;
        if (Math.abs(dx) > 0.07) roll = Math.max(-1, Math.min(1, dx * 1.5));
        if (Math.abs(dy) > 0.07) pitch = Math.max(-1, Math.min(1, -dy * 1.35));
      }
      if (keys.has('w') || keys.has('shift')) throttleDelta += 1;
      if (keys.has('s') || keys.has('control')) throttleDelta -= 1;
      if (keys.has(' ')) throttleDelta -= 2.2;
      throttleDelta += wheelThrottle * 8;
      wheelThrottle = 0;
      return { roll, pitch, throttleDelta };
    },
    takePressed() {
      const out = [...pressed];
      pressed.clear();
      return out;
    },
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
  };
}
