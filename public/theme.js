// Runs before the page draws, so the chosen look never flashes the wrong way first.
try { if (localStorage.getItem('look') === 'dark') document.documentElement.dataset.look = 'dark'; } catch {}
