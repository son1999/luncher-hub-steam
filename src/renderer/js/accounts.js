(function (root) {
  const App = (root.App = root.App || {});
  const { el, mauAcc } = App.util;

  function demGame(accountId) {
    return App.state.games.filter((g) => g.ownedBy.includes(accountId)).length;
  }

  function veThe(acc, handlers) {
    const dangLoc = App.state.prefs.activeFilter === acc.id;

    const vach = el('span', { class: 'the-acc-vach' });
    vach.style.background = mauAcc(acc.id);

    const con = [
      vach,
      el('div', { class: 'the-acc-nhan', text: acc.label }),
      el('div', { class: 'the-acc-phu', text: acc.accountName }),
      el('div', { class: 'the-acc-so', text: String(demGame(acc.id)) }),
    ];

    if (acc.needsReauth) {
      con.push(el('div', { class: 'the-acc-canh-bao' }, [
        el('span', { text: 'Token hết hạn' }),
        el('button', {
          class: 'the-acc-hanh-dong',
          text: 'Đăng nhập lại',
          onclick: (e) => { e.stopPropagation(); handlers.onDangNhapLai(acc); },
        }),
      ]));
    }

    con.push(el('button', {
      class: 'the-acc-hanh-dong nguy-hiem',
      text: 'Xoá',
      onclick: (e) => { e.stopPropagation(); handlers.onXoa(acc); },
    }));

    return el('div', {
      class: `the-acc${dangLoc ? ' dang-loc' : ''}`,
      title: dangLoc ? 'Bấm lần nữa để bỏ lọc' : 'Bấm để chỉ xem game của tài khoản này',
      onclick: () => handlers.onLoc(dangLoc ? null : acc.id),
    }, con);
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

  App.accounts = { veDanhSach };
})(typeof self !== 'undefined' ? self : globalThis);
