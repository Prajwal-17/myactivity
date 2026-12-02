export function keyboardModifiers() {
  const appleDevice = /^(Mac|iPhone|iPad|iPod)/.test(navigator.platform);
  return appleDevice
    ? { alt: 'Option', command: 'Cmd' }
    : { alt: 'Alt', command: 'Ctrl' };
}
