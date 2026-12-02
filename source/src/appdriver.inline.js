/* Runs INSIDE the embedded AGAP app (iframe). The simulation calls window.SIM.apply(frame) every frame:
   frame = { screen, st, live, notif, tap: { sel, u } }
   - screen/st: which app screen to show and the app state it needs (login, connection, form, batch, …).
     When they change, the app state is rebuilt from scratch so scrubbing back and forth always matches.
   - live: numbers that change every frame (drying hours, weight, temperature, humidity).
   - notif: an Android-style heads-up notification to show (once per id).
   - tap: where the operator's finger is (a CSS selector in the app) and how far into the tap. */
(function () {
  'use strict';
  window.__SIM = true;
  const M = window.M, H = window.H;
  // numbers come from the simulation, not from the app's own drying clock
  const W0 = M.weight, T0 = M.temp, U0 = M.hum, D0 = M.dur;
  M.weight = (b) => { b = b || window.S.batch; return b && b.w != null ? b.w : W0(b); };
  M.temp = (b) => { b = b || window.S.batch; return b && b.t != null ? Math.round(b.t) : T0(b); };
  M.hum = (b) => { b = b || window.S.batch; return b && b.hu != null ? Math.round(b.hu) : U0(b); };
  M.dur = (b) => { b = b || window.S.batch; return b && b.durH ? b.durH : D0(b); };
  M.lossShare = ((L0) => (p) => { const b = window.S.batch; if (b && b.w != null) return Math.max(0, Math.min(1, (b.initial - b.w) / Math.max(0.01, b.initial - b.target))); return L0(p); })(M.lossShare);

  const deep = (t, s) => { for (const k in s) { const v = s[k]; if (v && typeof v === 'object' && !Array.isArray(v)) { if (!t[k] || typeof t[k] !== 'object' || Array.isArray(t[k])) t[k] = {}; deep(t[k], v); } else t[k] = Array.isArray(v) ? v.slice() : v; } };
  let key = null, lastLive = 0, liveKey = '', notifId = null;
  const scr = () => document.getElementById('screen');

  function rebuild(screen, st) {
    const S = window.S, f = window.__fresh('orig');
    Object.keys(S).forEach((k) => delete S[k]); Object.assign(S, f);
    S.settings.sound = false; S.notifAllowed = true; S.permOK = true; S.tutorialSeen = true; S.notifs = S.notifs.filter((n) => !n.unread);
    deep(S, st || {});
    window.closeOverlay && window.closeOverlay();
    window.go(screen, { replace: true });
    window.__clearTimers && window.__clearTimers();
    deep(S, st || {}); // screens' enter() may reset fields; put ours back
    window.rerender && window.rerender();
    notifId = null; scr().querySelectorAll('.headsup,.toast').forEach((e) => { if (!e.classList.contains('nonav') || screen !== 'L08') e.remove(); });
  }
  function showNotif(n) {
    if (!n) { if (notifId) { scr().querySelectorAll('.headsup').forEach((e) => e.remove()); notifId = null; } return; }
    if (n.id === notifId) return;
    notifId = n.id; scr().querySelectorAll('.headsup').forEach((e) => e.remove());
    const item = Object.assign({}, n); delete item.go;
    window.notify(item);
    const el = scr().querySelector('.headsup'); if (el) el.dataset.sim = n.id;
  }
  function showTap(t) {
    let rip = scr().querySelector('.sim-tap');
    const el = t && t.sel && scr().querySelector(t.sel);
    if (!el) { if (rip) rip.remove(); return; }
    if (!rip) { rip = document.createElement('div'); rip.className = 'sim-tap'; rip.innerHTML = '<i></i><b></b>'; scr().appendChild(rip); }
    const r = el.getBoundingClientRect(), sr = scr().getBoundingClientRect();
    rip.style.left = (r.left - sr.left + r.width / 2) + 'px'; rip.style.top = (r.top - sr.top + r.height / 2) + 'px';
    const u = t.u; rip.style.opacity = u < 0.15 ? u / 0.15 : u > 0.85 ? (1 - u) / 0.15 : 1;
    rip.firstChild.style.transform = 'translate(-50%,-50%) scale(' + (0.35 + 1.2 * Math.min(1, Math.max(0, (u - 0.35) / 0.5))) + ')';
    rip.firstChild.style.opacity = u > 0.35 ? 1 - Math.min(1, (u - 0.35) / 0.55) : 0.9;
  }
  // "Ihanda ang makina": show the live tare and fish weight from the simulation inside the app's own rows
  let prepKey = '';
  function showPrep(pr, force) {
    const k = pr ? JSON.stringify(pr) : ''; if (k === prepKey && !force) return; prepKey = k;
    if (!pr) return;
    const rows = scr().querySelectorAll('.stack > .card'); if (rows.length < 4) return;
    const txt = (i) => rows[i].querySelector('.p');
    const kg = (w) => w.toFixed(w < 10 ? 2 : 1) + ' kg';
    if (pr.phase === 'tare' && txt(0)) txt(0).innerHTML = 'Tinitimbang ang walang laman na tray… <b>' + kg(pr.w) + '</b> <span class="spinner s" style="display:inline-block;vertical-align:middle"></span>';
    if (pr.phase !== 'tare' && txt(0)) txt(0).innerHTML = 'Tapos · tray <b>2.52 kg</b> → itinakdang <b>0.00 kg</b>';
    if ((pr.phase === 'load' || pr.phase === 'done') && txt(1)) {
      const pct = Math.min(100, pr.w / 26.4 * 100).toFixed(0);
      txt(1).innerHTML = 'Tray <b>' + pr.tray + '/6</b> · <b>' + kg(pr.w) + '</b> na isda' +
        '<span style="display:block;height:6px;border-radius:4px;background:var(--line);margin-top:8px;overflow:hidden"><span style="display:block;height:100%;width:' + pct + '%;background:var(--blue)"></span></span>';
    }
    if (pr.phase !== 'tare' && txt(3)) txt(3).innerHTML = 'Timbangan: <b>' + kg(pr.w) + '</b>';
  }
  window.SIM = {
    ready: true,
    apply(fr) {
      const k = fr.screen + '|' + JSON.stringify(fr.st || {});
      let fresh = false;
      if (k !== key) { key = k; rebuild(fr.screen, fr.st); liveKey = ''; fresh = true; }
      showPrep(/^S11[ab]$/.test(fr.screen) ? fr.prep : null, fresh);
      if (fr.live && window.S.batch) {
        const lk = JSON.stringify(fr.live); const now = performance.now();
        if (lk !== liveKey && now - lastLive > 200) { liveKey = lk; lastLive = now; Object.assign(window.S.batch, fr.live); if (window.curScreen && !document.querySelector('#screen .ovl')) window.rerender(); else window.rerender(); }
      }
      showNotif(fr.notif || null);
      showTap(fr.tap || null);
    },
    title(id) { const d = window.SCREENS[id]; return d && d.name ? d.name : id; },
  };
})();
