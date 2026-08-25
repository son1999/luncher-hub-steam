(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else ((root.App = root.App || {}).libraryView = api);
})(typeof self !== 'undefined' ? self : globalThis, function () {
  function viewGames(games, opts) {
    const o = opts || {};
    const query = (o.query || '').trim().toLowerCase();
    const filterAccountId = o.filterAccountId || null;
    const sort = o.sort === 'owners' ? 'owners' : 'name';
    const pinned = new Set(o.pinned || []);

    // filter() da tra ve mang moi nen sort() ben duoi khong dung vao mang goc.
    const out = games.filter((g) => {
      if (filterAccountId && !g.ownedBy.includes(filterAccountId)) return false;
      if (query && !g.name.toLowerCase().includes(query)) return false;
      return true;
    });

    out.sort((a, b) => {
      const pa = pinned.has(a.appid) ? 0 : 1;
      const pb = pinned.has(b.appid) ? 0 : 1;
      if (pa !== pb) return pa - pb;
      if (sort === 'owners' && a.ownedBy.length !== b.ownedBy.length) {
        return b.ownedBy.length - a.ownedBy.length;
      }
      return a.name.localeCompare(b.name, 'vi');
    });

    return out;
  }

  return { viewGames };
});
