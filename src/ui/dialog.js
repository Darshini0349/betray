// A small modal helper shared by Settings and the pause menu.
// - a dimmed backdrop that blocks the screen behind (click it to close, if allowed)
// - focus moves in, Tab stays inside, and focus goes back where it was on close
// - keys pressed inside never reach the game (arrows on a slider won't dodge or move the map)

const FOCUSABLE = 'button, input, select, textarea, [tabindex]:not([tabindex="-1"])';

export function openDialog(root, { html, label, onClose, onKey, closeOnBackdrop = true, className = '' }) {
  const before = document.activeElement;
  const back = document.createElement('div');
  back.className = 'modal-backdrop';
  // tabindex -1: clicking the sheet's text keeps focus inside it, so Esc and Tab still work
  back.innerHTML = `<section class="sheet ${className}" role="dialog" aria-modal="true" aria-label="${label}" tabindex="-1">${html}</section>`;
  const sheet = back.firstElementChild;
  root.appendChild(back);

  let closed = false;
  function close(reason) {
    if (closed) return;
    closed = true;
    back.remove();
    if (before && document.contains(before)) before.focus({ preventScroll: true });
    onClose?.(reason);
  }

  back.addEventListener('pointerdown', (e) => {
    if (e.target === back && closeOnBackdrop) close('backdrop');
  });
  back.addEventListener('mousedown', (e) => {
    if (e.target === back) e.preventDefault(); // clicking the dim area doesn't drop focus out of the dialog
  });
  back.addEventListener('keydown', (e) => {
    e.stopPropagation(); // the game listens on window: keep these keys to ourselves
    if (e.code === 'Tab') {
      const items = [...sheet.querySelectorAll(FOCUSABLE)].filter((el) => !el.disabled);
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
      return;
    }
    onKey?.(e, close);
  });

  return { el: sheet, close };
}
