/* Shared winter challenge data. The app keeps its local copy if a request fails. */
(() => {
  'use strict';
  const endpoint = 'https://exktpyeuzfdhiqctmcna.supabase.co/rest/v1/winter_challenge_state';
  const publicKey = 'sb_publishable_51onVqatwK-iZ3gZzStPSw_M2o3-93x';
  const metaKey = 'winter_vacation_2027_sync_v1';
  const backupKey = 'winter_vacation_2027_before_sync';
  const clone = value => JSON.parse(JSON.stringify(value));
  const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  function equal(a, b) {
    if (a === b) return true;
    if (Array.isArray(a) && Array.isArray(b)) {
      return a.length === b.length && a.every((value, index) => equal(value, b[index]));
    }
    if (!isObject(a) || !isObject(b)) return false;
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length &&
      keys.every(key => Object.hasOwn(b, key) && equal(a[key], b[key]));
  }
  const shared = value => clone({ children: value.children, rewardThreshold: value.rewardThreshold });

  // Apply only changes made on this device, preserving changes to other fields.
  function mergeChanges(base, local, remote) {
    if (equal(base, local)) return clone(remote);
    if (!isObject(base) || !isObject(local) || !isObject(remote)) return clone(local);
    const result = clone(remote);
    for (const key of new Set([...Object.keys(base), ...Object.keys(local)])) {
      if (!(key in local)) {
        if (key in base) delete result[key];
      } else if (!(key in base)) {
        result[key] = clone(local[key]);
      } else if (!equal(base[key], local[key])) {
        result[key] = mergeChanges(base[key], local[key], remote[key] ?? null);
      }
    }
    return result;
  }
  function readMeta() {
    try { return JSON.parse(localStorage.getItem(metaKey) || 'null'); }
    catch { return null; }
  }
  let meta = readMeta();
  let busy = false;
  let timer;
  const status = document.getElementById('winter-sync-status');
  const button = document.getElementById('winter-sync-connect');
  function message(text) { status.textContent = text; }
  function saveMeta(value) {
    meta = value;
    localStorage.setItem(metaKey, JSON.stringify(value));
  }
  async function request(suffix, method = 'GET', body) {
    const response = await fetch(endpoint + suffix, {
      method,
      headers: { apikey: publicKey, 'Content-Type': 'application/json', Prefer: 'return=representation' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) })
    });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    return response.json();
  }
  async function readRow() {
    const rows = await request('?id=eq.1&select=id,data,revision');
    return rows[0] || null;
  }
  function applyData(data) {
    if (!isObject(data?.children?.child1) || !isObject(data?.children?.child2)) {
      throw new Error('Invalid shared data');
    }
    state.children = clone(data.children);
    state.rewardThreshold = data.rewardThreshold ?? 100;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    renderApp();
  }
  async function sync() {
    if (!meta || busy) return;
    busy = true;
    try {
      for (let attempt = 0; attempt < 3; attempt++) {
        const row = await readRow();
        if (!row) throw new Error('Shared record unavailable');
        const local = shared(state);
        const merged = mergeChanges(meta.base, local, row.data);
        let revision = row.revision;
        if (!equal(merged, row.data)) {
          revision = Number(row.revision) + 1;
          const updated = await request('?id=eq.1&revision=eq.' + row.revision, 'PATCH', { data: merged, revision });
          if (!updated.length) continue;
        }
        // Preserve edits made while the request was in flight.
        const latest = shared(state);
        const finalData = mergeChanges(local, latest, merged);
        saveMeta({ base: merged, revision });
        if (!equal(latest, finalData)) applyData(finalData);
        message('서버 동기화 완료 · ' + new Date().toLocaleTimeString('ko-KR'));
        if (!equal(finalData, merged)) queueWinterSync();
        return;
      }
      throw new Error('Concurrent update');
    } catch {
      message('서버 동기화 실패 · 이 기기 기록은 보존됩니다. 다시 시도해 주세요.');
    } finally { busy = false; }
  }
  window.queueWinterSync = function () {
    if (!meta) return;
    clearTimeout(timer);
    timer = setTimeout(sync, 500);
  };
  button.addEventListener('click', async () => {
    if (busy) return;
    if (meta) { await sync(); return; }
    busy = true;
    try {
      message('서버 기록 확인 중…');
      const row = await readRow();
      if (row) {
        if (!confirm('서버 기록을 이 기기에 불러올까요? 현재 기기 기록은 별도로 백업합니다.')) {
          message('연결하지 않았습니다.'); return;
        }
        localStorage.setItem(backupKey, JSON.stringify(state));
        applyData(row.data);
        saveMeta({ base: row.data, revision: row.revision });
      } else {
        if (!confirm('현재 기기 기록을 공유 서버에 처음 저장할까요?')) {
          message('연결하지 않았습니다.'); return;
        }
        const data = shared(state);
        const created = await request('', 'POST', { id: 1, data, revision: 0 });
        if (!created.length) throw new Error('Insert not confirmed');
        saveMeta({ base: data, revision: 0 });
      }
      button.textContent = '지금 동기화';
      message('서버 연결 완료');
    } catch {
      message('서버 연결 실패 · 기록은 이 기기에 남아 있습니다.');
    } finally { busy = false; }
    if (meta) await sync();
  });
  if (meta) {
    button.textContent = '지금 동기화';
    sync();
  }
  setInterval(() => { if (!document.hidden && meta) sync(); }, 15000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && meta) sync(); });
})();
