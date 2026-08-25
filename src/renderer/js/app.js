(function () {
  const { datState } = App;
  const luoi = document.getElementById('luoiGame');
  const danhSachAcc = document.getElementById('danhSachAcc');
  const dongTrangThai = document.getElementById('dongTrangThai');
  const nutSapXep = document.getElementById('nutSapXep');

  App.dangKyThayDoi(() => {
    App.accounts.veDanhSach(danhSachAcc, { onLoc, onXoa, onDangNhapLai });

    const soHien = App.library.veLuoi(luoi, moGame, doiGhim);
    dongTrangThai.textContent = App.state.games.length
      ? (soHien === App.state.games.length ? `${soHien} game` : `${soHien} / ${App.state.games.length} game`)
      : 'Chưa đồng bộ';

    nutSapXep.textContent =
      App.state.prefs.sort === 'owners' ? 'Sắp theo số acc' : 'Sắp theo tên';
  });

  document.getElementById('oTim').addEventListener('input', (e) => {
    datState({ query: e.target.value });
  });

  nutSapXep.addEventListener('click', async () => {
    const moi = App.state.prefs.sort === 'owners' ? 'name' : 'owners';
    datState({ prefs: await window.hub.prefs.set({ sort: moi }) });
  });

  async function onLoc(accountId) {
    datState({ prefs: await window.hub.prefs.set({ activeFilter: accountId }) });
  }

  async function onXoa(acc) {
    if (!confirm(`Xoá tài khoản "${acc.label}"?`)) return;
    await window.hub.accounts.remove(acc.id);
    datState({
      accounts: await window.hub.accounts.list(),
      prefs: await window.hub.prefs.get(),
    });
  }

  // Task 14 noi man hinh dang nhap lai vao day.
  function onDangNhapLai() {}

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
