(function (root) {
  const App = (root.App = root.App || {});
  const nguoiNghe = [];

  const state = {
    accounts: [],
    games: [],
    prefs: { pinned: [], sort: 'name', activeFilter: null },
    query: '',
    dangTai: false,
    loi: [],
  };

  function datState(patch) {
    Object.assign(state, patch);
    for (const cb of nguoiNghe) cb(state);
  }

  function dangKyThayDoi(cb) {
    nguoiNghe.push(cb);
  }

  App.state = state;
  App.datState = datState;
  App.dangKyThayDoi = dangKyThayDoi;
})(typeof self !== 'undefined' ? self : globalThis);
