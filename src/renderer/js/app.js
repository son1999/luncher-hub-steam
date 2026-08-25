(function () {
  const { datState } = App;
  const luoi = document.getElementById('luoiGame');
  const dongTrangThai = document.getElementById('dongTrangThai');

  App.dangKyThayDoi(() => {
    const soHien = App.library.veLuoi(luoi, moGame, doiGhim);
    dongTrangThai.textContent = App.state.games.length
      ? (soHien === App.state.games.length ? `${soHien} game` : `${soHien} / ${App.state.games.length} game`)
      : 'Chua dong bo';
  });

  document.getElementById('oTim').addEventListener('input', (e) => {
    datState({ query: e.target.value });
  });

  async function doiGhim(appid) {
    const dang = App.state.prefs.pinned;
    const moi = dang.includes(appid) ? dang.filter((x) => x !== appid) : dang.concat(appid);
    datState({ prefs: await window.hub.prefs.set({ pinned: moi }) });
  }

  function moGame(g, accountId) {
    // Task 15 thay bang lop phu tien trinh.
    window.hub.switcher.start({ accountId, appid: g.appid });
  }

  (async function khoiTao() {
    const [accounts, games, prefs] = await Promise.all([
      window.hub.accounts.list(),
      window.hub.library.cached(),
      window.hub.prefs.get(),
    ]);
    datState({ accounts, games, prefs });
  })();
})();
