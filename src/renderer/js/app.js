(function () {
  const { datState } = App;

  async function khoiTao() {
    const [accounts, games, prefs] = await Promise.all([
      window.hub.accounts.list(),
      window.hub.library.cached(),
      window.hub.prefs.get(),
    ]);
    datState({ accounts, games, prefs });
  }

  App.dangKyThayDoi(() => {
    document.getElementById('dongTrangThai').textContent =
      App.state.games.length ? `${App.state.games.length} game` : 'Chưa đồng bộ';
  });

  khoiTao();
})();
