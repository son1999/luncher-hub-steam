(function (root) {
  const App = (root.App = root.App || {});
  const { el, chuDaiDien } = App.util;

  function demGame(accountId) {
    return App.state.games.filter((g) => g.ownedBy.includes(accountId)).length;
  }

  // Moi trang thai deu co nhan chu di kem, khong truyen tai chi bang mau.
  function trangThai(acc) {
    if (App.state.prefs.activeAccountId === acc.id) {
      return { lop: 'trang-thai-song', nhanLop: 'song', nhan: 'Đang đăng nhập trong Steam' };
    }
    if (acc.needsReauth) {
      return { lop: 'trang-thai-canh-bao', nhanLop: 'canh-bao', nhan: 'Token hết hạn' };
    }
    return { lop: 'trang-thai-san-sang', nhanLop: '', nhan: 'Sẵn sàng' };
  }

  function veThe(acc, handlers) {
    const dangLoc = App.state.prefs.activeFilter === acc.id;
    const dangSong = App.state.prefs.activeAccountId === acc.id;
    const tt = trangThai(acc);

    const nhanTrangThai = el('div', { class: `acc-trang-thai ${tt.nhanLop}` }, [
      el('span', { text: tt.nhan }),
    ]);
    if (acc.needsReauth) {
      nhanTrangThai.appendChild(el('button', {
        class: 'acc-lien-ket',
        text: 'Đăng nhập lại',
        onclick: (e) => { e.stopPropagation(); handlers.onDangNhapLai(acc); },
      }));
    }

    return el('div', {
      // Pulse Edge chi danh cho tai khoan dang dang nhap trong Steam.
      class: `the-acc${dangLoc ? ' dang-loc' : ''}${dangSong ? ' pulse-edge' : ''}`,
      title: dangLoc ? 'Bấm lần nữa để bỏ lọc' : 'Bấm để chỉ xem game của tài khoản này',
      onclick: () => handlers.onLoc(dangLoc ? null : acc.id),
    }, [
      el('div', { class: `acc-avatar ${tt.lop}`, text: chuDaiDien(acc.label) }),
      el('div', { class: 'acc-than' }, [
        el('div', { class: 'acc-ten', text: acc.label }),
        el('div', { class: 'acc-username', text: acc.accountName }),
      ]),
      el('div', { class: 'acc-so', text: String(demGame(acc.id)) }),
      nhanTrangThai,
      el('div', { class: 'acc-hanh-dong' }, [
        el('button', {
          class: 'acc-lien-ket nguy-hiem',
          text: 'Xoá',
          onclick: (e) => { e.stopPropagation(); handlers.onXoa(acc); },
        }),
      ]),
    ]);
  }

  function veDanhSach(container, handlers) {
    container.innerHTML = '';
    if (App.state.accounts.length === 0) {
      container.appendChild(el('div', {
        class: 'canh-rong',
        text: 'Chưa có tài khoản nào.',
      }));
      return;
    }
    for (const acc of App.state.accounts) container.appendChild(veThe(acc, handlers));
  }

  // Avatar tren top bar hien tai khoan dang dang nhap, kem presence ring.
  function veAvatarTopBar(container) {
    container.innerHTML = '';
    const acc = App.state.accounts.find((a) => a.id === App.state.prefs.activeAccountId);
    if (!acc) {
      container.appendChild(el('span', { class: 'avatar-trong', text: 'Chưa đăng nhập' }));
      return;
    }
    container.appendChild(el('div', {
      class: 'acc-avatar trang-thai-song',
      title: `Đang đăng nhập trong Steam: ${acc.label}`,
      text: chuDaiDien(acc.label),
    }));
  }

  App.accounts = { veDanhSach, veAvatarTopBar };
})(typeof self !== 'undefined' ? self : globalThis);
