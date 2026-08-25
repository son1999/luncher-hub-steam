let accounts = [];
let games = [];
let pendingGuardAppid = null;

const accountListEl = document.getElementById('accountList');
const gameGridEl = document.getElementById('gameGrid');
const statusLineEl = document.getElementById('statusLine');
const searchBoxEl = document.getElementById('searchBox');

// ---------- Accounts ----------
async function loadAccounts() {
  accounts = await window.hub.accounts.list();
  renderAccounts();
}

function renderAccounts() {
  accountListEl.innerHTML = '';
  if (accounts.length === 0) {
    accountListEl.innerHTML = '<p style="color:var(--text-dim);font-size:12px;">Chưa có tài khoản nào.</p>';
    return;
  }
  for (const acc of accounts) {
    const slot = document.createElement('div');
    slot.className = 'slot';
    slot.innerHTML = `
      <div class="slot-led ${acc.hasGuard ? 'guard' : ''}"></div>
      <div class="slot-label">${escapeHtml(acc.label)}</div>
      <div class="slot-username">${escapeHtml(acc.username)}</div>
      <button class="slot-remove" data-id="${acc.id}">Xoá</button>
    `;
    slot.querySelector('.slot-remove').addEventListener('click', async (e) => {
      e.stopPropagation();
      if (confirm(`Xoá tài khoản "${acc.label}"?`)) {
        await window.hub.accounts.remove(acc.id);
        await loadAccounts();
      }
    });
    accountListEl.appendChild(slot);
  }
}

function accountLabel(id) {
  const a = accounts.find((x) => x.id === id);
  return a ? a.label : '(đã xoá)';
}

// ---------- Add account modal ----------
const addAccountModal = document.getElementById('addAccountModal');
document.getElementById('addAccountBtn').addEventListener('click', () => {
  addAccountModal.classList.remove('hidden');
});
document.getElementById('cancelAddAccount').addEventListener('click', () => {
  addAccountModal.classList.add('hidden');
});
document.getElementById('addAccountForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  await window.hub.accounts.add({
    label: fd.get('label'),
    username: fd.get('username'),
    password: fd.get('password') || null,
    steamId64: fd.get('steamId64'),
    apiKey: fd.get('apiKey'),
    hasGuard: fd.get('hasGuard') === 'on',
    rememberPassword: fd.get('rememberPassword') === 'on',
  });
  e.target.reset();
  addAccountModal.classList.add('hidden');
  await loadAccounts();
});

// ---------- Library ----------
document.getElementById('refreshBtn').addEventListener('click', async () => {
  statusLineEl.textContent = 'Đang đồng bộ thư viện từ Steam API…';
  const { games: fetched, errors } = await window.hub.library.refresh();
  games = fetched;
  renderGames(games);
  statusLineEl.textContent =
    errors.length > 0
      ? `Đồng bộ xong với ${errors.length} lỗi: ${errors.join(' | ')}`
      : `Đồng bộ xong · ${games.length} game duy nhất trong toàn bộ ${accounts.length} tài khoản.`;
});

searchBoxEl.addEventListener('input', () => {
  const q = searchBoxEl.value.trim().toLowerCase();
  renderGames(q ? games.filter((g) => g.name.toLowerCase().includes(q)) : games);
});

function renderGames(list) {
  gameGridEl.innerHTML = '';
  for (const g of list) {
    const card = document.createElement('div');
    card.className = 'game-card';

    const owners = g.ownedBy.map(accountLabel);
    const ledDots = g.ownedBy.map(() => '<span class="dot"></span>').join('');

    let ownerControl;
    if (g.ownedBy.length === 1) {
      ownerControl = `<div style="font-size:11px;color:var(--text-dim);margin-bottom:8px;">${escapeHtml(owners[0])}</div>`;
    } else {
      ownerControl = `<select class="owner-select" style="width:100%;margin-bottom:8px;background:var(--panel-raised);color:var(--text);border:1px solid var(--border);border-radius:6px;padding:5px;font-size:11px;">
        ${g.ownedBy.map((id) => `<option value="${id}">${escapeHtml(accountLabel(id))}</option>`).join('')}
      </select>`;
    }

    card.innerHTML = `
      <div class="game-cover" style="${g.icon ? `background-image:url('${g.icon}')` : ''}">${g.icon ? '' : 'no icon'}</div>
      <div class="game-body">
        <p class="game-name">${escapeHtml(g.name)}</p>
        <div class="game-leds">${ledDots}</div>
        ${ownerControl}
        <button class="play-btn">▶ PLAY</button>
      </div>
    `;

    card.querySelector('.play-btn').addEventListener('click', async (ev) => {
      const btn = ev.currentTarget;
      const accountId =
        g.ownedBy.length === 1 ? g.ownedBy[0] : card.querySelector('.owner-select').value;
      btn.disabled = true;
      btn.textContent = 'Đang chuyển…';
      try {
        const result = await window.hub.switcher.start({ accountId, appid: g.appid });
        if (result.status === 'needs_guard') {
          pendingGuardAppid = g.appid;
          document.getElementById('guardModal').classList.remove('hidden');
        } else {
          setTimeout(() => window.hub.switcher.confirm({ appid: g.appid }), 6000);
        }
      } finally {
        setTimeout(() => {
          btn.disabled = false;
          btn.textContent = '▶ PLAY';
        }, 2500);
      }
    });

    gameGridEl.appendChild(card);
  }
}

document.getElementById('guardDoneBtn').addEventListener('click', async () => {
  document.getElementById('guardModal').classList.add('hidden');
  if (pendingGuardAppid) {
    await window.hub.switcher.confirm({ appid: pendingGuardAppid });
    pendingGuardAppid = null;
  }
});

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// ---------- Init ----------
(async function init() {
  await loadAccounts();
  games = await window.hub.library.cached();
  renderGames(games);
  if (games.length) {
    statusLineEl.textContent = `Đang hiển thị dữ liệu từ lần đồng bộ trước · ${games.length} game.`;
  }
})();
