// Tiny bridge so screens can re-render the current route without importing the app.
let fn = null;
export const setRenderer = f => { fn = f; };
export const rerender = () => fn && fn();
export const go = hash => { if (location.hash === hash) rerender(); else location.hash = hash; };
