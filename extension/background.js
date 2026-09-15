const defaultOrigin = 'https://arc.prajwalreddy-dev.workers.dev';
let opening;

async function openPlanner() {
  const { origin = defaultOrigin } = await chrome.storage.local.get('origin');
  let url;
  try {
    url = new URL(origin);
    if (url.protocol !== 'https:' || url.username || url.password)
      throw new Error('Invalid origin');
  } catch {
    await chrome.runtime.openOptionsPage();
    return;
  }

  const { plannerWindow } = await chrome.storage.session.get('plannerWindow');
  if (plannerWindow?.origin === url.origin) {
    try {
      await chrome.windows.update(plannerWindow.id, {
        focused: true,
        state: 'normal',
      });
      return;
    } catch {
      // A closed window is replaced on the next toolbar click.
      await chrome.storage.session.remove('plannerWindow');
    }
  }

  const current = await chrome.windows.getLastFocused();
  const width = Math.min(420, current.width || 420);
  const height = Math.min(680, current.height || 680);
  const window = await chrome.windows.create({
    url: url.origin + '/',
    type: 'popup',
    width,
    height,
    focused: true,
  });
  if (window?.id !== undefined)
    await chrome.storage.session.set({
      plannerWindow: { id: window.id, origin: url.origin },
    });
}

chrome.action.onClicked.addListener(() => {
  // Repeated clicks while Chrome creates the popup must not create duplicates.
  if (!opening)
    opening = openPlanner().finally(() => {
      opening = undefined;
    });
  return opening;
});

chrome.windows.onRemoved.addListener(async (id) => {
  const { plannerWindow } = await chrome.storage.session.get('plannerWindow');
  if (plannerWindow?.id === id)
    await chrome.storage.session.remove('plannerWindow');
});
