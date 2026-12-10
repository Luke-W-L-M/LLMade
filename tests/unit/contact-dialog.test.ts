// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test } from 'vitest';
import { initContactDialog } from '../../src/scripts/contact-dialog';

let dialog: HTMLDialogElement;
let opener: HTMLAnchorElement;
let cleanup: () => void;

beforeEach(() => {
  document.body.innerHTML = `
    <a href="#contact" data-contact-open id="opener">me@example.com</a>
    <dialog id="contact-box"><button type="button" data-contact-close aria-label="Close">×</button>
      <div class="inner"><a href="https://wa.me/1">WhatsApp</a></div></dialog>`;
  dialog = document.getElementById('contact-box') as HTMLDialogElement;
  opener = document.getElementById('opener') as HTMLAnchorElement;
  if (typeof dialog.showModal !== 'function') {
    dialog.showModal = function () { this.open = true; };
    dialog.close = function () { this.open = false; };
  }
  cleanup = initContactDialog(document);
});
afterEach(() => cleanup());

function clickOn(el: Element) {
  const ev = new MouseEvent('click', { bubbles: true, cancelable: true });
  el.dispatchEvent(ev);
  return ev;
}

test('opens on an opener click and stops the jump to #contact', () => {
  const ev = clickOn(opener);
  expect(dialog.open).toBe(true);
  expect(ev.defaultPrevented).toBe(true);
});

test('the × closes it and focuses the opener', () => {
  clickOn(opener);
  clickOn(dialog.querySelector('[data-contact-close]')!);
  expect(dialog.open).toBe(false);
  expect(document.activeElement).toBe(opener);
});

test('Escape (cancel) closes it and focuses the opener', () => {
  clickOn(opener);
  dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
  expect(dialog.open).toBe(false);
  expect(document.activeElement).toBe(opener);
});

test('a click on the backdrop (the dialog itself) closes it', () => {
  clickOn(opener);
  clickOn(dialog);
  expect(dialog.open).toBe(false);
});

test('a click inside the box keeps it open', () => {
  clickOn(opener);
  clickOn(dialog.querySelector('.inner')!);
  expect(dialog.open).toBe(true);
});

test('on a browser without <dialog>, the email link still jumps to #contact', () => {
  cleanup();
  (dialog as unknown as { showModal?: unknown }).showModal = undefined;
  cleanup = initContactDialog(document);
  expect(clickOn(opener).defaultPrevented).toBe(false);
});
