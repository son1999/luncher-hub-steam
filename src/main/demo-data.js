// Du lieu gia cho co dev HUB_DEMO=1. Khong bao gio ghi xuong store that.
const GAME = [
  [620, 'Portal 2'], [1145360, 'Hades'], [504230, 'Celeste'],
  [367520, 'Hollow Knight'], [413150, 'Stardew Valley'], [632470, 'Disco Elysium'],
  [427520, 'Factorio'], [105600, 'Terraria'], [1145350, 'Hades II'],
  [2379780, 'Balatro'], [588650, 'Dead Cells'], [646570, 'Slay the Spire'],
  [753640, 'Outer Wilds'], [264710, 'Subnautica'], [294100, 'RimWorld'],
  [268910, 'Cuphead'], [391540, 'Undertale'], [736260, 'Baba Is You'],
  [1123930, 'Return of the Obra Dinn'], [1092790, 'Inscryption'],
  [1794680, 'Vampire Survivors'], [881100, 'Noita'], [460950, 'Katana ZERO'],
  [257850, 'Hyper Light Drifter'], [553420, 'TUNIC'],
];

function demoData() {
  const accounts = [
    { id: 'demo-1', label: 'Acc chính', accountName: 'sonnt', steamId64: '1', needsReauth: false, hasGuard: false },
    { id: 'demo-2', label: 'Acc phụ 2', accountName: 'sonnt_alt', steamId64: '2', needsReauth: false, hasGuard: true },
    { id: 'demo-3', label: 'Acc mua sale', accountName: 'sonnt_sale', steamId64: '3', needsReauth: true, hasGuard: false },
  ];

  const games = GAME.map(([appid, name], i) => {
    const ownedBy = ['demo-1'];
    if (i % 3 === 0) ownedBy.push('demo-2');
    if (i % 5 === 0) ownedBy.push('demo-3');
    return { appid, name, ownedBy };
  });

  return {
    accounts,
    games,
    prefs: { pinned: [], sort: 'name', activeFilter: null, activeAccountId: 'demo-2' },
  };
}

module.exports = { demoData };
