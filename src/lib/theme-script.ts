export const themeStorageKey = 'todo-theme';

// Apply the saved appearance before paint; the provider handles later changes.
export const themeScript = `(()=>{let theme='system';try{const saved=localStorage.getItem('${themeStorageKey}');if(saved==='light'||saved==='dark')theme=saved}catch{}const dark=theme==='dark'||(theme==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',dark);document.documentElement.style.colorScheme=dark?'dark':'light'})()`;
