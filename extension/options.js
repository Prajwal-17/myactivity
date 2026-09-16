import { appOrigin, defaultOrigin } from './origin.js';
const input = document.querySelector('#origin');
const status = document.querySelector('#status');
chrome.storage.local.get('origin').then(({ origin }) => {
  try {
    input.value = appOrigin(origin || defaultOrigin);
  } catch {
    input.value = defaultOrigin;
  }
});
document.querySelector('form').addEventListener('submit', async (event) => {
  event.preventDefault();
  try {
    const origin = appOrigin(input.value);
    await chrome.storage.local.set({ origin });
    input.value = origin;
    status.textContent = 'Ready. Click ToDo in your toolbar.';
  } catch (error) {
    status.textContent = error.message || 'Could not save this address.';
  }
});
