let preference = 'dark';

function applyTheme() {
  document.documentElement.dataset.theme = preference;
  const select = document.getElementById('appearance');
  if (select) select.value = preference;
}

async function loadTheme() {
  try {
    const stored = await chrome.storage.local.get('theme');
    if (stored.theme === 'light' || stored.theme === 'dark')
      preference = stored.theme;
  } catch {
    /* Keep the original dark appearance if storage is unavailable. */
  }
  applyTheme();
}

applyTheme();
void loadTheme();
document.addEventListener('DOMContentLoaded', () => {
  applyTheme();
  document
    .getElementById('appearance')
    ?.addEventListener('change', async (event) => {
      preference = event.target.value;
      applyTheme();
      try {
        await chrome.storage.local.set({ theme: preference });
      } catch {
        /* Keep this session's appearance. */
      }
    });
});
chrome.storage.onChanged?.addListener((changes, area) => {
  if (area !== 'local' || !changes.theme) return;
  const value = changes.theme.newValue;
  preference = value === 'light' || value === 'dark' ? value : 'dark';
  applyTheme();
});
