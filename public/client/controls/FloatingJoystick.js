// Modular eFootball-Style Dynamic Floating Follow-Thumb Joystick
// Touch anywhere on the left half of the screen: base spawns under thumb AND follows thumb when dragged past radius!

export function initFloatingJoystick({ joyWrap, joyZone, joyKnob, touchState, isBlockedFn }) {
  if (!joyZone || !joyKnob) return { reset: () => {} };

  const JOY_MAX = 46;
  let activeId = null;
  let center = { x: 0, y: 0 };

  function getRestCenter() {
    const r = joyZone.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  function applyVisualPosition(cx, cy, kx, ky, floating) {
    if (joyWrap) {
      if (floating) {
        const half = (joyZone.offsetWidth || 112) / 2;
        joyWrap.style.position = "fixed";
        joyWrap.style.left = `${Math.round(cx - half)}px`;
        joyWrap.style.top = `${Math.round(cy - half)}px`;
        joyWrap.style.bottom = "auto";
        joyWrap.classList.add("is-floating");
      } else {
        joyWrap.style.position = "";
        joyWrap.style.left = "";
        joyWrap.style.top = "";
        joyWrap.style.bottom = "";
        joyWrap.classList.remove("is-floating");
      }
    }
    joyKnob.style.transform = `translate(${kx.toFixed(1)}px, ${ky.toFixed(1)}px)`;
  }

  function updateThumb(clientX, clientY) {
    let dx = clientX - center.x;
    let dy = clientY - center.y;
    const dist = Math.hypot(dx, dy);

    // eFootball Follow-Thumb Mechanic: if thumb pulls past JOY_MAX, drag the base along with the thumb!
    if (dist > JOY_MAX) {
      const excess = dist - JOY_MAX;
      const ux = dx / dist;
      const uy = dy / dist;
      center.x += ux * excess;
      center.y += uy * excess;
      dx = ux * JOY_MAX;
      dy = uy * JOY_MAX;
    }

    applyVisualPosition(center.x, center.y, dx, dy, true);
    touchState.mx = dx / JOY_MAX;
    touchState.mz = dy / JOY_MAX;
    touchState.run = Math.hypot(dx, dy) / JOY_MAX > 0.62;
  }

  function reset() {
    activeId = null;
    touchState.mx = 0;
    touchState.mz = 0;
    touchState.run = false;
    applyVisualPosition(0, 0, 0, 0, false);
  }

  function isInteractiveUiTarget(el) {
    if (!el || !el.closest) return false;
    if (el.closest("#joy-zone") || el.closest("#joy-wrap")) return false;
    return Boolean(
      el.closest("button, input, select, a, .minimap-radar, .party-row-card, .chat-widget, .keypad-modal:not(.hidden)")
    );
  }

  // Direct touch on the visible joystick base
  joyZone.addEventListener("pointerdown", (e) => {
    if (isBlockedFn?.()) return;
    e.preventDefault();
    e.stopPropagation();
    activeId = e.pointerId;
    center = { x: e.clientX, y: e.clientY };
    updateThumb(e.clientX, e.clientY);
  });

  // Dynamic eFootball zone: touching ANY empty spot in the left 45% of screen spawns & follows joystick!
  window.addEventListener(
    "pointerdown",
    (e) => {
      if (activeId !== null || isBlockedFn?.()) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (e.pointerType === "mouse") return; // Mouse uses WASD + drag-camera; touch gets floating joystick
      if (e.clientX > window.innerWidth * 0.46 || e.clientY < 88) return;
      if (isInteractiveUiTarget(e.target)) return;

      activeId = e.pointerId;
      center = { x: e.clientX, y: e.clientY };
      updateThumb(e.clientX, e.clientY);
    },
    { passive: true }
  );

  window.addEventListener("pointermove", (e) => {
    if (e.pointerId !== activeId) return;
    updateThumb(e.clientX, e.clientY);
  });

  const endHandler = (e) => {
    if (e.pointerId !== activeId) return;
    reset();
  };
  window.addEventListener("pointerup", endHandler);
  window.addEventListener("pointercancel", endHandler);

  return { reset, isPointerOwned: (pid) => pid === activeId };
}
