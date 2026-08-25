(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else ((root.App = root.App || {}).libraryMerge = api);
})(typeof self !== 'undefined' ? self : globalThis, function () {
  function mergeLibraries(perAccount) {
    const merged = new Map();
    for (const { accountId, games } of perAccount) {
      for (const g of games) {
        if (!merged.has(g.appid)) {
          merged.set(g.appid, { appid: g.appid, name: g.name, ownedBy: [] });
        }
        const entry = merged.get(g.appid);
        // Mot acc co the tra ve game trung; chu so huu phai la tap hop.
        if (!entry.ownedBy.includes(accountId)) entry.ownedBy.push(accountId);
      }
    }
    return Array.from(merged.values()).sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  }

  return { mergeLibraries };
});
