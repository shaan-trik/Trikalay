// A browser keeps the graphics memory of a picture that has left the page until it finds the time to clean up. On a phone that
// may be too late, so it is given back at once.
export const release = (el) => setTimeout(() => {
  if (el.isConnected) return;
  for (const kind of ['webgl2', 'webgl']) el.getContext(kind)?.getExtension('WEBGL_lose_context')?.loseContext();
  Object.assign(el, { width: 1, height: 1 });
}, 0);
