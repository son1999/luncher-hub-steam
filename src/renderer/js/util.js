(function (root) {
  const App = (root.App = root.App || {});

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));
  }

  function el(tag, props, children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (k === 'class') node.className = v;
      else if (k.startsWith('on')) node.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === 'text') node.textContent = v;
      else node.setAttribute(k, v);
    }
    for (const con of children || []) {
      node.appendChild(typeof con === 'string' ? document.createTextNode(con) : con);
    }
    return node;
  }

  // Thu lan luot poster doc roi header. Het duong thi ve gradient va goi
  // onHetDuong de noi goi ve ten game len tren, de mat mang van doc duoc
  // thu vien.
  function ganAnhGame(imgEl, appid, onHetDuong) {
    const urls = App.gameArt.artUrls(appid);
    let i = 0;
    function thu() {
      if (i >= urls.length) {
        const [c1, c2] = App.gameArt.fallbackColors(appid);
        imgEl.removeAttribute('src');
        imgEl.style.background = `linear-gradient(160deg, ${c1}, ${c2})`;
        if (onHetDuong) onHetDuong();
        return;
      }
      imgEl.src = urls[i++];
    }
    imgEl.addEventListener('error', thu);
    thu();
  }

  // Chi so tai khoan quyet dinh sac do tren dai so huu. Dung chi so on dinh
  // theo thu tu them vao chu khong theo thu tu hien thi.
  function mauAcc(accountId) {
    const i = App.state.accounts.findIndex((a) => a.id === accountId);
    return `var(--acc-${(i < 0 ? 0 : i % 6) + 1})`;
  }

  App.util = { escapeHtml, el, ganAnhGame, mauAcc };
})(typeof self !== 'undefined' ? self : globalThis);
