(function (root) {
  const App = (root.App = root.App || {});
  const { el, ganAnhGame, mauAcc } = App.util;

  function nhanAcc(id) {
    const a = App.state.accounts.find((x) => x.id === id);
    return a ? a.label : '(đã xoá)';
  }

  function veThe(g, onPlay, onGhim) {
    const anh = el('img', { alt: '', loading: 'lazy' });

    const dangGhim = App.state.prefs.pinned.includes(g.appid);

    const noiDungPhu = [el('div', { class: 'the-ten', text: g.name })];
    if (g.ownedBy.length > 1) {
      noiDungPhu.push(el('select', { class: 'the-chon-acc' },
        g.ownedBy.map((id) => el('option', { value: id, text: nhanAcc(id) }))));
    }
    const nutPlay = el('button', { class: 'the-play', text: '▶ CHƠI' });
    noiDungPhu.push(nutPlay);

    const the = el('div', { class: 'the-game' }, [
      anh,
      el('div', {
        class: 'dai-so-huu',
        title: `Có ở: ${g.ownedBy.map(nhanAcc).join(', ')}`,
      }, g.ownedBy.map((id) => {
        const doan = el('span', {});
        doan.style.background = mauAcc(id);
        return doan;
      })),
      el('button', {
        class: `the-ghim${dangGhim ? ' dang-ghim' : ''}`,
        title: dangGhim ? 'Bỏ ghim' : 'Ghim lên đầu',
        text: '★',
        onclick: (e) => { e.stopPropagation(); onGhim(g.appid); },
      }),
      el('div', { class: 'the-phu' }, noiDungPhu),
    ]);

    ganAnhGame(anh, g.appid, () => {
      the.insertBefore(el('div', { class: 'the-khong-anh', text: g.name }), anh.nextSibling);
    });

    nutPlay.addEventListener('click', (e) => {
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
