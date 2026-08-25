const BUOC = [
  'Dang tat Steam',
  'Dang doi tai khoan',
  'Dang mo lai Steam',
  'Dang mo game',
];

function createSwitcher({ runCommand, runFile, openExternal, platform, steamExePath }) {
  async function start({ account, password, appid }, onProgress) {
    if (platform !== 'win32') {
      throw new Error(
        'Chuyen tai khoan chi chay duoc tren Windows. App dang chay tren ' +
        `${platform}, khong co registry Steam va steam.exe de thao tac.`
      );
    }

    const bao = (step) => onProgress({ step, total: BUOC.length, label: BUOC[step - 1] });

    bao(1);
    // Steam phai dong han truoc, neu khong no giu nguyen phien dang chay va
    // AutoLoginUser moi khong co tac dung.
    await runCommand('taskkill /IM steam.exe /F /T');

    bao(2);
    await runFile('reg', [
      'add', 'HKCU\\Software\\Valve\\Steam', '/v', 'AutoLoginUser',
      '/t', 'REG_SZ', '/d', account.accountName, '/f',
    ]);

    bao(3);
    await runFile(steamExePath, password ? ['-login', account.accountName, password] : []);

    if (account.hasGuard) {
      return { status: 'needs_guard' };
    }

    bao(4);
    openExternal(`steam://run/${appid}`);
    return { status: 'launching' };
  }

  function confirm(appid) {
    openExternal(`steam://run/${appid}`);
  }

  return { start, confirm, BUOC };
}

module.exports = { createSwitcher, BUOC };
