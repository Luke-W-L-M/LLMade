/** Contact box opened from the hero's email: ×, Escape or a tap outside closes it; focus goes back. */
export function initContactDialog(root: Document): () => void {
  const dialog = root.getElementById('contact-box') as HTMLDialogElement | null;
  if (!dialog) return () => {};
  let opener: HTMLElement | null = null;

  const close = () => {
    if (dialog.open) dialog.close();
    opener?.focus();
  };
  const onDocClick = (e: Event) => {
    const t = (e.target as Element).closest('[data-contact-open]') as HTMLElement | null;
    if (!t || typeof dialog.showModal !== 'function') return; // no <dialog>: the link jumps to #contact
    e.preventDefault();
    opener = t;
    dialog.showModal();
  };
  const onDialogClick = (e: Event) => {
    const target = e.target as Element;
    if (target === dialog || target.closest('[data-contact-close]')) close();
  };
  const onCancel = (e: Event) => {
    e.preventDefault();
    close();
  };

  root.addEventListener('click', onDocClick);
  dialog.addEventListener('click', onDialogClick);
  dialog.addEventListener('cancel', onCancel);
  return () => {
    root.removeEventListener('click', onDocClick);
    dialog.removeEventListener('click', onDialogClick);
    dialog.removeEventListener('cancel', onCancel);
  };
}
