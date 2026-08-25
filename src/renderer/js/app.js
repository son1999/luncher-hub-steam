(function () {
  const { datState, util } = App;
  const { el } = util;

  const luoi = document.getElementById('luoiGame');
  const danhSachAcc = document.getElementById('danhSachAcc');
  const dongTrangThai = document.getElementById('dongTrangThai');
  const nutSapXep = document.getElementById('nutSapXep');
  const tieuDeSection = document.getElementById('tieuDeSection');
  const avatarActive = document.getElementById('avatarActive');
  const lopPhu = document.getElementById('lopPhu');

  const toastVung = el('div', { class: 'toast-vung' });
  document.body.appendChild(toastVung);

  // Toast tu dong sau 5s, tru loai loi (muc 4.5).
  function toast(thongDiep, loai) {
    const t = el('div', { class: `toast ${loai || ''}`, text: thongDiep });
    toastVung.appendChild(t);
    if (loai !== 'loi') setTimeout(() => t.remove(), 5000);
    else t.addEventListener('click', () => t.remove());
  }
  App.toast = toast;

  App.dangKyThayDoi(veLai);

  function veLai() {
    App.accounts.veDanhSach(danhSachAcc, { onLoc, onXoa, onDangNhapLai });
    App.accounts.veAvatarTopBar(avatarActive);

    nutSapXep.textContent =
      App.state.prefs.sort === 'owners' ? 'Sắp theo số acc' : 'Sắp theo tên';

    const accLoc = App.state.accounts.find((a) => a.id === App.state.prefs.activeFilter);
    tieuDeSection.textContent = accLoc ? `Thư viện · ${accLoc.label}` : 'Thư viện của bạn';

    if (App.state.dangTai) {
      luoi.innerHTML = '';
      for (let i = 0; i < 10; i++) luoi.appendChild(el('div', { class: 'khung-xuong' }));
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

  function veTrangThaiRong() {
    if (App.state.accounts.length === 0) {
      luoi.innerHTML = '';
      luoi.appendChild(el('div', { class: 'trong' }, [
        el('h3', { text: 'Chưa có tài khoản nào' }),
        el('p', { text: 'Thêm tài khoản Steam đầu tiên để gộp thư viện game của nhiều acc lại một chỗ.' }),
        el('button', { class: 'nut-chinh', text: '+ Thêm tài khoản', onclick: moThemTaiKhoan }),
      ]));
      return true;
    }

    if (App.state.games.length === 0) {
      luoi.innerHTML = '';
      luoi.appendChild(el('div', { class: 'trong' }, [
        el('h3', { text: 'Chưa đồng bộ thư viện' }),
        el('p', { text: 'Tải danh sách game từ các tài khoản đã thêm để bắt đầu.' }),
        el('button', { class: 'nut-chinh', text: '↻ Đồng bộ thư viện', onclick: dongBo }),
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

  async function dongBo() {
    datState({ dangTai: true });
    try {
      const kq = await window.hub.library.refresh();
      datState({
        games: kq.games,
        loi: kq.errors,
        dangTai: false,
        accounts: await window.hub.accounts.list(),
      });
      if (kq.errors.length) {
        for (const e of kq.errors) toast(`${e.label || 'Tài khoản'}: ${e.message}`, 'loi');
      } else {
        toast(`Đồng bộ xong · ${kq.games.length} game`);
      }
    } catch (e) {
      datState({ dangTai: false });
      toast(e.message, 'loi');
    }
  }
  document.getElementById('nutDongBo').addEventListener('click', dongBo);

  function moThemTaiKhoan() {
    App.authView.mo(lopPhu, { onXong: taiLaiTaiKhoan });
  }
  document.getElementById('nutThemAcc').addEventListener('click', moThemTaiKhoan);
  document.getElementById('nutThemAccRail').addEventListener('click', moThemTaiKhoan);

  function onDangNhapLai(acc) {
    App.authView.mo(lopPhu, { onXong: taiLaiTaiKhoan, account: acc });
  }

  async function taiLaiTaiKhoan(acc) {
    datState({ accounts: await window.hub.accounts.list() });
    if (acc) toast(`Đã thêm ${acc.label || 'tài khoản'}`);
  }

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

  async function doiGhim(appid) {
    const dang = App.state.prefs.pinned;
    const moi = dang.includes(appid) ? dang.filter((x) => x !== appid) : dang.concat(appid);
    datState({ prefs: await window.hub.prefs.set({ pinned: moi }) });
  }

  function moGame(g, accountId) {
    App.switcherView.chay(lopPhu, { accountId, appid: g.appid, tenGame: g.name });
  }

  // Esc dong modal (muc 4.6).
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !lopPhu.classList.contains('an')) {
      const nutDong = lopPhu.querySelector('.hop-dong');
      if (nutDong) nutDong.click();
    }
  });

  (async function khoiTao() {
    const [accounts, games, prefs] = await Promise.all([
      window.hub.accounts.list(),
      window.hub.library.cached(),
      window.hub.prefs.get(),
    ]);
    datState({ accounts, games, prefs });
  })();
})();
