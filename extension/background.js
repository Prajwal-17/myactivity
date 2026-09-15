const defaultOrigin = 'https://arc.prajwalreddy-dev.workers.dev';
chrome.action.onClicked.addListener(async () => {
  const { origin = defaultOrigin } = await chrome.storage.local.get('origin');
  try {
    const url = new URL(origin);
    if (url.protocol !== 'https:' || url.username || url.password)
      throw new Error('Invalid origin');
    await chrome.tabs.create({ url: url.origin + '/' });
  } catch {
    await chrome.runtime.openOptionsPage();
  }
});
