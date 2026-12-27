// Strudel puts its own functions on the window for whoever writes code, and one of them is
// called open. This is the browser's own, taken before Strudel begins.
export const openPage: typeof window.open = window.open.bind(window);
