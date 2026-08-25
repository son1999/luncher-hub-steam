(function (root) {
  const App = (root.App = root.App || {});
  const { el } = App.util;

  let phienDangCho = null;

  function huyPhienDangCho() {
    if (phienDangCho) {
      window.hub.auth.cancelQr(phienDangCho);
      phienDangCho = null;
    }
  }

  function dong(lopPhu) {
    huyPhienDangCho();
    lopPhu.classList.add('an');
    lopPhu.innerHTML = '';
  }

  function veLoi(hop, thongDiep) {
    const cu = hop.querySelector('.hop-loi');
    if (cu) cu.remove();
    const moTa = hop.querySelector('p');
    hop.insertBefore(el('div', { class: 'hop-loi', text: thongDiep }), moTa.nextSibling);
  }

  // Ma QR co thoi han ngan. Khi phien het gio thi ve ma moi thay vi de
  // nguoi dung quet mot ma da chet.
  async function veQr(hop, khung, xong, guiPhien) {
    khung.innerHTML = '';
    khung.appendChild(el('span', { class: 'dang-tai', text: 'Đang lấy mã…' }));

    try {
      const { sessionId, qrDataUrl } = await window.hub.auth.beginQr();
      phienDangCho = sessionId;

      khung.innerHTML = '';
      khung.appendChild(el('img', { src: qrDataUrl, alt: 'Mã QR đăng nhập Steam' }));

      guiPhien(sessionId, {})
        .then((acc) => { phienDangCho = null; xong(acc); })
        .catch((e) => {
          phienDangCho = null;
          if (/het gio/i.test(e.message)) veQr(hop, khung, xong, guiPhien);
          else veLoi(hop, e.message);
        });
    } catch (e) {
      khung.innerHTML = '';
      veLoi(hop, e.message);
    }
  }

  function veFormMatKhau(hop, than, xong, guiPhien) {
    than.innerHTML = '';

    const oTen = el('input', { name: 'accountName' });
    const oMatKhau = el('input', { name: 'password', type: 'password' });
    const oSecret = el('input', { name: 'sharedSecret', placeholder: 'để trống nếu không có' });
    const oIdentity = el('input', { name: 'identitySecret', placeholder: 'để trống nếu không có' });
    const oNhan = el('input', { name: 'label', placeholder: 'VD: Acc chính' });

    const nutLuu = el('button', { class: 'nut-chinh', text: 'Đăng nhập' });

    nutLuu.addEventListener('click', async () => {
      if (!oTen.value.trim() || !oMatKhau.value) {
        veLoi(hop, 'Nhập tên tài khoản và mật khẩu.');
        return;
      }
      nutLuu.disabled = true;
      nutLuu.textContent = 'Đang đăng nhập…';
      try {
        const { sessionId } = await window.hub.auth.credentials({
          accountName: oTen.value.trim(),
          password: oMatKhau.value,
          sharedSecret: oSecret.value.trim() || null,
        });
        const acc = await guiPhien(sessionId, {
          label: oNhan.value.trim() || null,
          password: oMatKhau.value,
          sharedSecret: oSecret.value.trim() || null,
          identitySecret: oIdentity.value.trim() || null,
        });
        xong(acc);
      } catch (e) {
        veLoi(hop, e.message);
        nutLuu.disabled = false;
        nutLuu.textContent = 'Đăng nhập';
      }
    });

    than.append(
      el('label', { text: 'Tên tài khoản Steam' }, [oTen]),
      el('label', { text: 'Mật khẩu' }, [oMatKhau]),
      el('label', { text: 'shared_secret' }, [oSecret]),
      el('div', { class: 'hop-ghi-chu', text: 'Có seed này thì app tự sinh mã Steam Guard, không phải mở điện thoại.' }),
      el('label', { text: 'identity_secret' }, [oIdentity]),
      el('div', { class: 'hop-ghi-chu', text: 'Dùng để tự phê duyệt đăng nhập. Cả hai seed được mã hoá bằng safeStorage và không rời máy này.' }),
      el('label', { text: 'Tên gợi nhớ' }, [oNhan]),
      el('div', { class: 'hop-hanh-dong' }, [nutLuu])
    );
  }

  function mo(lopPhu, { onXong, account }) {
    lopPhu.innerHTML = '';
    lopPhu.classList.remove('an');

    const than = el('div', {});
    const khungQr = el('div', { class: 'qr-khung' });

    const tabQr = el('button', { class: 'tab dang-chon', text: 'Quét mã QR' });
    const tabMatKhau = el('button', { class: 'tab', text: 'Tên và mật khẩu' });

    const hop = el('div', { class: 'hop' }, [
      el('button', { class: 'hop-dong', title: 'Đóng', text: '✕', onclick: () => dong(lopPhu) }),
      el('h2', { text: account ? `Đăng nhập lại "${account.label}"` : 'Thêm tài khoản Steam' }),
      el('p', {
        text: account
          ? 'Token của tài khoản này đã hết hạn. Đăng nhập lại để tiếp tục đồng bộ thư viện.'
          : 'Quét mã bằng Steam Mobile, hoặc đăng nhập bằng mật khẩu ngay tại đây.',
      }),
      el('div', { class: 'tab-hang' }, [tabQr, tabMatKhau]),
      than,
      el('div', { class: 'hop-hanh-dong' }, [
        el('button', { class: 'nut-ma', text: 'Đóng', onclick: () => dong(lopPhu) }),
      ]),
    ]);

    function hoanTat(acc) {
      dong(lopPhu);
      onXong(acc);
    }

    // Dang nhap lai phai cap nhat tai khoan dang co, khong duoc tao ban sao.
    function guiPhien(sessionId, extra) {
      return account
        ? window.hub.auth.reauth(Object.assign({ accountId: account.id, sessionId }, extra))
        : window.hub.auth.finish(Object.assign({ sessionId }, extra));
    }

    function chonQr() {
      tabQr.classList.add('dang-chon');
      tabMatKhau.classList.remove('dang-chon');
      than.innerHTML = '';
      than.appendChild(khungQr);
      veQr(hop, khungQr, hoanTat, guiPhien);
    }

    function chonMatKhau() {
      tabMatKhau.classList.add('dang-chon');
      tabQr.classList.remove('dang-chon');
      huyPhienDangCho();
      veFormMatKhau(hop, than, hoanTat, guiPhien);
    }

    tabQr.addEventListener('click', chonQr);
    tabMatKhau.addEventListener('click', chonMatKhau);

    lopPhu.appendChild(hop);
    chonQr();
  }

  App.authView = { mo };
})(typeof self !== 'undefined' ? self : globalThis);
