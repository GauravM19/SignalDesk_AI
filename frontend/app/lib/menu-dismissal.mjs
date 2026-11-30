/** Close the disclosure without stealing focus from an outside control. */
export function closeMenu(details, restoreFocus = false) {
  if (!details?.open) return;
  details.open = false;
  if (restoreFocus) details.querySelector('summary')?.focus();
}

export function watchMenuDismissal(details, document) {
  const outside = event => {
    if (event.target && !details.contains(event.target)) closeMenu(details);
  };
  document.addEventListener('pointerdown', outside);
  document.addEventListener('focusin', outside);
  return () => {
    document.removeEventListener('pointerdown', outside);
    document.removeEventListener('focusin', outside);
  };
}
