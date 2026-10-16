// Retain the storage key so existing installations keep their appearance.
export const themeStorageKey = 'todo-theme';

// Apply the saved appearance before paint; dark preserves the original workspace default.
export const themeScript = `(()=>{let theme='dark';try{const saved=localStorage.getItem('${themeStorageKey}');if(saved==='light'||saved==='dark')theme=saved}catch{}const dark=theme==='dark';document.documentElement.classList.toggle('dark',dark);document.documentElement.style.colorScheme=theme})()`;
