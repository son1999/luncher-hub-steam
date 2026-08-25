(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else ((root.App = root.App || {}).gameArt = api);
})(typeof self !== 'undefined' ? self : globalThis, function () {
  const CDN = 'https://cdn.cloudflare.steamstatic.com/steam/apps';

  // Poster doc truoc vi no la thu ta muon hien; header la duong lui khi
  // game cu hoac indie khong co poster.
  function artUrls(appid) {
    const id = String(appid);
    return [`${CDN}/${id}/library_600x900.jpg`, `${CDN}/${id}/header_460x215.jpg`];
  }

  // Goc vang kim cho hai appid lien nhau ra hai mau cach xa nhau.
  function fallbackColors(appid) {
    const hue = Math.round((Number(appid) * 137.508) % 360);
    return [`hsl(${hue} 30% 20%)`, `hsl(${(hue + 40) % 360} 26% 11%)`];
  }

  return { artUrls, fallbackColors };
});
