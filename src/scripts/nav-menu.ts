/** Closes the mobile <details> menu after a link tap, an outside tap or Escape. Returns a cleanup function. */
export function initNavMenu(menu: HTMLDetailsElement): () => void {
  const summary = menu.querySelector('summary');

  const onMenuClick = (e: Event) => {
    if ((e.target as Element).closest('a')) menu.open = false;
  };
  const onDocClick = (e: Event) => {
    if (menu.open && !menu.contains(e.target as Node)) menu.open = false;
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && menu.open) {
      menu.open = false;
      summary?.focus();
    }
  };

  menu.addEventListener('click', onMenuClick);
  document.addEventListener('click', onDocClick);
  document.addEventListener('keydown', onKey);
  return () => {
    menu.removeEventListener('click', onMenuClick);
    document.removeEventListener('click', onDocClick);
    document.removeEventListener('keydown', onKey);
  };
}
