import { ApiError, request } from './api.js';
import { allowedOrigins, appOrigin, defaultOrigin } from './origin.js';

const originSelect = document.querySelector('#origin');
const form = document.querySelector('#settings-form');
const status = document.querySelector('#status');
const connectionStatus = document.querySelector('#connection-status');

for (const origin of allowedOrigins) {
  const option = document.createElement('option');
  option.value = origin;
  option.textContent = origin.replace(/^https?:\/\//, '');
  originSelect.append(option);
}

async function getOrigin() {
  const { origin } = await chrome.storage.local.get('origin');
  try {
    return appOrigin(origin || defaultOrigin);
  } catch {
    return defaultOrigin;
  }
}

function writeStatus(element, message, kind = '') {
  element.textContent = message;
  element.className = `status ${kind}`;
}

originSelect.value = await getOrigin();

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const origin = appOrigin(originSelect.value);
  await chrome.storage.local.set({ origin });
  writeStatus(
    status,
    'Saved. Click ToDo in the toolbar to open quick capture.',
    'is-success',
  );
});

document
  .querySelector('#test-connection')
  .addEventListener('click', async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    writeStatus(connectionStatus, 'Checking…');
    try {
      const origin = appOrigin(originSelect.value);
      await request(origin, '/me');
      writeStatus(connectionStatus, 'Connected and signed in.', 'is-success');
    } catch (error) {
      if (error instanceof ApiError && error.status === 401)
        writeStatus(
          connectionStatus,
          'The address is reachable. Sign in to ToDo to use the toolbar.',
        );
      else
        writeStatus(
          connectionStatus,
          error instanceof Error ? error.message : 'Could not reach ToDo.',
          'is-error',
        );
    } finally {
      button.disabled = false;
    }
  });

document.querySelector('#open-planner').addEventListener('click', async () => {
  const origin = appOrigin(originSelect.value);
  await chrome.storage.local.set({ origin });
  await chrome.tabs.create({ url: origin + '/' });
});
