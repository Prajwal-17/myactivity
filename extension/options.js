const input = document.querySelector('#origin');
const status = document.querySelector('#status');
chrome.storage.local.get('origin').then(({ origin }) => {
  input.value = origin || 'https://arc.prajwalreddy-dev.workers.dev';
});
document.querySelector('form').addEventListener('submit', async (event) => {
  event.preventDefault();
  try {
    const url = new URL(input.value.trim());
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      url.pathname !== '/' ||
      url.search ||
      url.hash
    )
      throw new Error();
    await chrome.storage.local.set({ origin: url.origin });
    input.value = url.origin;
    status.textContent = 'Ready. Click Arc in your toolbar.';
  } catch {
    status.textContent =
      'Enter an HTTPS address without a path, query, or fragment.';
  }
});
