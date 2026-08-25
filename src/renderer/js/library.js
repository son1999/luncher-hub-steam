(function (root) {
  const App = (root.App = root.App || {});
  const { el, ganAnhGame } = App.util;

  function nhanAcc(id) {
    const a = App.state.accounts.find((x) => x.id === id);
    return a ? a.label : '(đã xoá)';
  }

  function veThe(g, onPlay, onGhim) {
    const anh = el('img', { alt: '', loading: 'lazy' });
    const dangGhim = App.state.prefs.pinned.includes(g.appid);

    const dieuKhien = [el('button', { class: 'the-play', text: '▶ Chơi' })];
    if (g.ownedBy.length > 1) {
      dieuKhien.push(el('select', { class: 'the-chon-acc' },
        g.ownedBy.map((id) => el('option', { value: id, text: nhanAcc(id) }))));
    }

    const con = [
      anh,
      el('div', { class: 'the-play-vung' }, dieuKhien),
      el('div', { class: 'the-chan' }, [el('div', { class: 'the-ten', text: g.name })]),
      el('button', {
        class: `the-ghim${dangGhim ? ' dang-ghim' : ''}`,
        title: dangGhim ? 'Bỏ ghim' : 'Ghim lên đầu',
        text: '★',
        onclick: (e) => { e.stopPropagation(); onGhim(g.appid); },
      }),
    ];

    // So tai khoan so huu la du lieu, nen hien bang chip mono chu khong to mau.
    if (g.ownedBy.length > 1) {
      con.push(el('div', {
        class: 'the-chip',
        title: `Có ở: ${g.ownedBy.map(nhanAcc).join(', ')}`,
        text: `×${g.ownedBy.length}`,
      }));
    }

    const the = el('div', { class: 'the-game' }, con);

    ganAnhGame(anh, g.appid, () => {
      the.insertBefore(el('div', { class: 'the-khong-anh', text: g.name }), anh.nextSibling);
    });

    dieuKhien[0].addEventListener('click', (e) => {
      e.stopPropagation();
      const chon = the.querySelector('.the-chon-acc');
      onPlay(g, chon ? chon.value : g.ownedBy[0]);
    });

    return the;
  }

  function veLuoi(container, onPlay, onGhim) {
    const danhSach = App.libraryView.viewGames(App.state.games, {
      query: App.state.query,
      filterAccountId: App.state.prefs.activeFilter,
      sort: App.state.prefs.sort,
      pinned: App.state.prefs.pinned,
    });

    container.innerHTML = '';
    for (const g of danhSach) container.appendChild(veThe(g, onPlay, onGhim));
    return danhSach.length;
  }

  App.library = { veLuoi };
})(typeof self !== 'undefined' ? self : globalThis);
