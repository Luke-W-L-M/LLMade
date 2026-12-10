// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test } from 'vitest';
import { initNavMenu } from '../../src/scripts/nav-menu';

let menu: HTMLDetailsElement;
let cleanup: () => void;

beforeEach(() => {
  document.body.innerHTML = `
    <details id="m" data-nav-menu open><summary>Menu</summary>
      <ul><li><a href="#work">Work</a></li></ul></details>
    <main><p id="outside">Page</p></main>`;
  menu = document.getElementById('m') as HTMLDetailsElement;
  cleanup = initNavMenu(menu);
});
afterEach(() => cleanup());

test('tapping a menu link closes the menu', () => {
  menu.querySelector('a')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  expect(menu.open).toBe(false);
});

test('tapping outside the menu closes it', () => {
  document.getElementById('outside')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  expect(menu.open).toBe(false);
});

test('Escape closes the menu and returns focus to Menu', () => {
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  expect(menu.open).toBe(false);
  expect(document.activeElement).toBe(menu.querySelector('summary'));
});

test('tapping Menu opens it and the outside-tap handler does not shut it again', () => {
  menu.open = false;
  menu.querySelector('summary')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  expect(menu.open).toBe(true);
});
