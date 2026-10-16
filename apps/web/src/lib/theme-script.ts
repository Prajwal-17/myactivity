// Read the legacy key once while existing installations move to the new name.
export const themeStorageKey = 'myactivity-theme';

// Apply the saved appearance before paint; dark preserves the original workspace default.
export const themeScript = `(()=>{let theme='dark';try{const saved=(localStorage.getItem('${themeStorageKey}')??localStorage.getItem('todo-theme'));if(saved==='light'||saved==='dark')theme=saved}catch{}const dark=theme==='dark';document.documentElement.classList.toggle('dark',dark);document.documentElement.style.colorScheme=theme})()`;
