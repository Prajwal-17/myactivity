import { appOrigin } from './origin.js';
const frame = document.querySelector('#planner');
document
  .querySelector('#settings')
  .addEventListener('click', () => chrome.runtime.openOptionsPage());
try {
  const origin = appOrigin((await chrome.storage.local.get('origin')).origin);
  frame.src = origin + '/?extension=1';
  frame.hidden = false;
} catch {
  document.querySelector('#setup').hidden = false;
}
