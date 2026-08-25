const { mergeLibraries } = require('../shared/library-merge.js');

const API = 'https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/';

class TokenHetHanError extends Error {}

function createLibrary({ fetchImpl }) {
  const goi = fetchImpl || fetch;

  async function fetchOwnedGames(accessToken, steamId64) {
    const url =
      `${API}?access_token=${encodeURIComponent(accessToken)}` +
      `&steamid=${encodeURIComponent(steamId64)}` +
      '&include_appinfo=true&include_played_free_games=true';

    const res = await goi(url);

    if (res.status === 401 || res.status === 403) {
      throw new TokenHetHanError('Token het han hoac bi thu hoi. Can dang nhap lai.');
    }
    if (!res.ok) {
      throw new Error(`Steam tra ve HTTP ${res.status}.`);
    }

    const text = await res.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch (e) {
      throw new Error('Khong doc duoc phan hoi tu Steam (khong phai JSON).');
    }

    const games = (json.response && json.response.games) || [];
    return games.map((g) => ({ appid: g.appid, name: g.name }));
  }

  async function refreshLibrary(accounts, layToken) {
    const perAccount = [];
    const errors = [];
    const accountStates = {};

    for (const acc of accounts) {
      try {
        const token = await layToken(acc);
        const games = await fetchOwnedGames(token, acc.steamId64);
        perAccount.push({ accountId: acc.id, games });
        accountStates[acc.id] = 'ok';
      } catch (e) {
        // Mot tai khoan hong khong duoc lam hong ca lan dong bo.
        accountStates[acc.id] = e instanceof TokenHetHanError ? 'needs_reauth' : 'error';
        errors.push({ accountId: acc.id, label: acc.label, message: e.message });
      }
    }

    return { games: mergeLibraries(perAccount), errors, accountStates };
  }

  return { fetchOwnedGames, refreshLibrary };
}

module.exports = { createLibrary, TokenHetHanError };
