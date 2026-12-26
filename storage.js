'use strict';

const portalStorage = (() => {
  const preview = parent !== window && location.search === '?preview';
  const fallback = [new Map(), new Map()];
  function get(key, session=false) {
    if (preview) return null;
    const memory = fallback[session ? 1 : 0];
    if (memory.has(key)) return memory.get(key);
    try {
      return (session ? sessionStorage : localStorage).getItem(key);
    } catch { return null; }
  }
  function set(key, value, session=false) {
    if (preview) return;
    const memory = fallback[session ? 1 : 0];
    try {
      (session ? sessionStorage : localStorage).setItem(key, value);
      memory.delete(key);
    } catch {
      memory.set(key, String(value));
    }
  }
  return {get, set};
})();
