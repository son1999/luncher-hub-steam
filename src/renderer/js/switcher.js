(function (root) {
  const App = (root.App = root.App || {});
  const { el } = App.util;

  const NHAN = ['Đang tắt Steam', 'Đang đổi tài khoản', 'Đang mở lại Steam', 'Đang mở game'];

  function chay(lopPhu, { accountId, appid, tenGame }) {
    lopPhu.innerHTML = '';
    lopPhu.classList.remove('an');

    const cacBuoc = NHAN.map((nhan) =>
      el('div', { class: 'buoc' }, [el('span', { class: 'buoc-cham' }), el('span', { text: nhan })])
    );

    const than = el('div', { class: 'buoc-hang' }, cacBuoc);
    const hanhDong = el('div', { class: 'hop-hanh-dong' });
    const moTa = el('p', { text: 'Steam sẽ đăng xuất rồi đăng nhập lại, mất khoảng 5 đến 15 giây.' });

    const hop = el('div', { class: 'hop' }, [
      el('button', { class: 'hop-dong', title: 'Đóng', text: '✕', onclick: () => dong() }),
      el('h2', { text: tenGame }),
      moTa,
      than,
      hanhDong,
    ]);
    lopPhu.appendChild(hop);

    const boLangNghe = window.hub.onSwitchProgress(({ step }) => {
      cacBuoc.forEach((b, i) => {
        b.classList.toggle('xong', i < step - 1);
        b.classList.toggle('dang-chay', i === step - 1);
      });
    });

    function dong() {
      boLangNghe();
      lopPhu.classList.add('an');
      lopPhu.innerHTML = '';
    }

    // Tai khoan vua switch sang la tai khoan dang dang nhap trong Steam.
    // Day la trang thai "song" duy nhat app biet duoc, va la thu Pulse Edge
    // ma hoa.
    async function danhDauDangSong() {
      const prefs = await window.hub.prefs.set({ activeAccountId: accountId });
      App.datState({ prefs });
    }

    window.hub.switcher
      .start({ accountId, appid })
      .then((kq) => {
        danhDauDangSong();
        if (kq.status === 'needs_guard') {
          moTa.textContent =
            'Steam đang hỏi mã Steam Guard. Nhập mã vào cửa sổ Steam rồi bấm tiếp tục.';
          if (kq.guardCode) hop.insertBefore(el('div', { class: 'ma-guard', text: kq.guardCode }), than);
          hanhDong.appendChild(el('button', {
            class: 'nut-chinh',
            text: 'Đã đăng nhập xong, mở game',
            onclick: async () => { await window.hub.switcher.confirm({ appid }); dong(); },
          }));
        } else {
          cacBuoc.forEach((b) => { b.classList.remove('dang-chay'); b.classList.add('xong'); });
          setTimeout(dong, 1200);
        }
      })
      .catch((e) => {
        moTa.textContent = e.message;
        moTa.style.color = 'var(--ember-red)';
        hanhDong.appendChild(el('button', { class: 'nut-phu', text: 'Đóng', onclick: dong }));
      });
  }

  App.switcherView = { chay };
})(typeof self !== 'undefined' ? self : globalThis);
