(function () {
  const { datState, util } = App;
  const { el } = util;

  const luoi = document.getElementById('luoiGame');
  const danhSachAcc = document.getElementById('danhSachAcc');
  const dongTrangThai = document.getElementById('dongTrangThai');
  const nutSapXep = document.getElementById('nutSapXep');
  const lopPhu = document.getElementById('lopPhu');

  App.dangKyThayDoi(veLai);

  function veLai() {
    App.accounts.veDanhSach(danhSachAcc, { onLoc, onXoa, onDangNhapLai });
    nutSapXep.textContent =
      App.state.prefs.sort === 'owners' ? 'Sắp theo số acc' : 'Sắp theo tên';

    if (App.state.dangTai) {
      veKhungXuong();
      dongTrangThai.textContent = 'Đang đồng bộ…';
      return;
    }

    if (veTrangThaiRong()) {
      dongTrangThai.textContent = '';
      return;
    }

    const soHien = App.library.veLuoi(luoi, moGame, doiGhim);
    dongTrangThai.textContent =
      soHien === App.state.games.length ? `${soHien} game` : `${soHien} / ${App.state.games.length} game`;
  }

  function veKhungXuong() {
    luoi.innerHTML = '';
    for (let i = 0; i < 12; i++) luoi.appendChild(el('div', { class: 'khung-xuong' }));
  }

  function veTrangThaiRong() {
    if (App.state.accounts.length === 0) {
      luoi.innerHTML = '';
      luoi.appendChild(el('div', { class: 'trong' }, [
        el('h3', { text: 'Chưa có tài khoản nào' }),
        el('p', { text: 'Thêm tài khoản Steam đầu tiên để gộp thư viện game của nhiều acc lại một chỗ.' }),
        el('button', {
          class: 'nut-chinh',
          text: '+ Thêm tài khoản',
          onclick: () => document.getElementById('nutThemAcc').click(),
        }),
      ]));
      return true;
    }

    if (App.state.games.length === 0) {
      luoi.innerHTML = '';
      luoi.appendChild(el('div', { class: 'trong' }, [
        el('h3', { text: 'Chưa đồng bộ thư viện' }),
        el('p', { text: 'Bấm "Đồng bộ thư viện" để tải danh sách game từ các tài khoản đã thêm.' }),
        el('button', {
          class: 'nut-chinh',
          text: '↻ Đồng bộ thư viện',
          onclick: () => document.getElementById('nutDongBo').click(),
        }),
      ]));
      return true;
    }

    return false;
  }

  document.getElementById('oTim').addEventListener('input', (e) => {
    datState({ query: e.target.value });
  });

  nutSapXep.addEventListener('click', async () => {
    const moi = App.state.prefs.sort === 'owners' ? 'name' : 'owners';
    datState({ prefs: await window.hub.prefs.set({ sort: moi }) });
  });

  document.getElementById('nutDongBo').addEventListener('click', async () => {
    datState({ dangTai: true });
    try {
      const kq = await window.hub.library.refresh();
      datState({
        games: kq.games,
        loi: kq.errors,
        dangTai: false,
        accounts: await window.hub.accounts.list(),
      });
    } catch (e) {
      datState({ dangTai: false, loi: [{ message: e.message }] });
    }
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

  document.getElementById('nutThemAcc').addEventListener('click', () => {
    App.authView.mo(lopPhu, { onXong: taiLaiTaiKhoan });
  });

  function onDangNhapLai(acc) {
    App.authView.mo(lopPhu, { onXong: taiLaiTaiKhoan, account: acc });
  }

  async function taiLaiTaiKhoan() {
    datState({ accounts: await window.hub.accounts.list() });
  }

  async function doiGhim(appid) {
    const dang = App.state.prefs.pinned;
    const moi = dang.includes(appid) ? dang.filter((x) => x !== appid) : dang.concat(appid);
    datState({ prefs: await window.hub.prefs.set({ pinned: moi }) });
  }

  function moGame(g, accountId) {
    App.switcherView.chay(lopPhu, { accountId, appid: g.appid, tenGame: g.name });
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
