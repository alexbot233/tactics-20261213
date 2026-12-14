// Input handling: keyboard and mouse mapped to game actions.

export function createInput(canvas, state, actions) {
  // actions: { onConfirm, onCancel, onMove(dx,dy), onHoverTile(x,y), onClickTile(x,y), onEndTurn, onCycle(dir), onRestart }

  function tileFromEvent(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const px = (e.clientX - rect.left) * scaleX;
    const py = (e.clientY - rect.top) * scaleY;
    const tx = Math.floor(px / actions.tileSize);
    const ty = Math.floor(py / actions.tileSize);
    return { x: tx, y: ty, px, py, inMap: ty >= 0 && ty < actions.mapH && tx >= 0 && tx < actions.mapW };
  }

  canvas.addEventListener('mousemove', (e) => {
    const t = tileFromEvent(e);
    if (t.inMap) actions.onHoverTile(t.x, t.y);
  });

  canvas.addEventListener('mouseleave', () => {
    // no-op; keep last cursor
  });

  canvas.addEventListener('click', (e) => {
    const t = tileFromEvent(e);
    if (t.inMap) {
      actions.onClickTile(t.x, t.y);
    } else {
      // click in HUD area could be ignored; confirm on non-map click not helpful
    }
  });

  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    actions.onCancel();
  });

  window.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();
    let handled = true;
    switch (key) {
      case 'arrowup':
      case 'w':
        actions.onMove(0, -1);
        break;
      case 'arrowdown':
      case 's':
        actions.onMove(0, 1);
        break;
      case 'arrowleft':
      case 'a':
        actions.onMove(-1, 0);
        break;
      case 'arrowright':
      case 'd':
        actions.onMove(1, 0);
        break;
      case 'enter':
      case ' ':
        actions.onConfirm();
        break;
      case 'escape':
      case 'backspace':
        actions.onCancel();
        break;
      case 'tab':
        actions.onCycle(e.shiftKey ? -1 : 1);
        break;
      case 'e':
        actions.onEndTurn();
        break;
      case 'r':
        actions.onRestart();
        break;
      default:
        handled = false;
    }
    if (handled) e.preventDefault();
  });
}
