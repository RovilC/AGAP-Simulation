// Phone mirror: the REAL updated AGAP app (assets/app-proto, inlined at build time) runs in an iframe inside the
// side phone. Each frame the walkthrough state is turned into an app frame and handed to the app's SIM driver
// (src/appdriver.inline.js), which shows the right screen, data, notifications and the operator's taps.
import { APP_HTML } from './appproto.js';

// Screen keys still used by the drying/alert beats → the new app's screen ids
const OLD = { mon_k: '15', mon_b: '21', tuyo: '24', paglamig: '17', tapos_bio: 'ST_TAPOS_BIO', nawalan: '18', pagpili: '19', ihanda_bio: '20', bumalik: '23', tahanan: '25' };
const OLD_TAPS = {
  nawalan: { next: '[data-go="19"]' }, pagpili: { yes: '[data-act="bioYes"]' }, ihanda_bio: { ready: '[data-act="bioReady"]', tick3: '[data-act="prepTick"][data-arg="2"]' },
  bumalik: { yes: '[data-act="useGrid"]' }, tuyo: { save: '[data-act="saveDone"]' }, tapos_bio: { done: '[data-act="saveDone"]' },
};
const BATCH_SCREENS = new Set(['15', '21', '06', '18', '19', '20', '23', '22']);
const DONE_SCREENS = new Set(['17', '24', 'ST_TAPOS_BIO']);

export function appFrame(s) {
  const a = s.app; let screen = a.screen, tapSel = a.tapSel || null;
  if (OLD[screen]) { if (a.tap) tapSel = a.tap === 'banner' ? '.headsup' : (OLD_TAPS[screen] || {})[a.tap] || null; screen = OLD[screen]; }
  const mode = a.modeKey === 'Electric' ? 'Kuryente' : 'Biomass';
  const st = {
    scenario: 'orig', loggedIn: true, remember: true, connected: true, connType: 'wifi', permOK: true, notifAllowed: true, tutorialSeen: true,
    power: s.grid ? 'grid' : 'none', allowBattery: true, battery: Math.round(s.batt), operator: 'Mang Jun',
    form: { fish: 'Galunggong', target: s.target || 17.2, temp: a.setTemp || 68 },
  };
  if (BATCH_SCREENS.has(screen) || a.batchOn) {
    st.batch = { active: true, fish: 'Galunggong', initial: 26.4, target: s.target || 17.2, temp: a.setTemp || 68, mode, heat: a.heatState || 'on', starter: 'Mang Jun',
      durH: s.totalH, bioStart: 0, autoDropDone: true, batNotified: true, notified: { 1: true, 2: true, 3: true }, drop: a.chipWarn ? 14 : 0, refuel: !!a.refuel };
  }
  if (DONE_SCREENS.has(screen) || screen === '25') {
    st.lastDone = { id: 'hsim', date: 'Ngayon', fish: 'Galunggong', initial: 26.4, final: 17.2, target: 17.2, hours: s.totalH, mode: mode, starter: 'Mang Jun', status: 'done', temp: a.setTemp || 68 };
    if (screen === '25') st.history = [st.lastDone];
    else st.batch = Object.assign({}, st.lastDone, { active: false, h: s.totalH, mode, durH: s.totalH });
    if (screen === '17') st.cooling = true;
  }
  if (screen === '20') st.prep = (a.prep || [false, false, false]).slice();
  Object.assign(st, a.st || {});
  const live = st.batch && st.batch.active ? { h: s.simH, w: Math.max(s.target || 17.2, s.weight > 0.1 ? s.weight : 26.4), t: s.temp, hu: s.hum } : null;
  let notif = a.notif || null;
  if (!notif && a.banner) notif = { id: 'b:' + a.banner.title, icon: 'thermometer', tone: 'warning', title: a.banner.title, desc: a.banner.body };
  const prep = a.load ? { phase: a.load.phase, tray: a.load.tray, w: a.load.phase === 'tare' ? +s.weight.toFixed(2) : +(+a.load.w).toFixed(2) } : null;
  return { screen, st, live, notif, prep, tap: tapSel ? { sel: tapSel, u: a.tapU } : null };
}

let frame = null, ifr = null;
export function renderPhone(el, s) {
  if (!el) return;
  if (!ifr) {
    ifr = document.createElement('iframe'); ifr.className = 'app-frame'; ifr.title = 'AGAP app'; ifr.setAttribute('tabindex', '-1');
    ifr.srcdoc = APP_HTML;
  }
  // the walkthrough panel is rebuilt on every scenario / tab change: move the same app into the new phone
  if (ifr.parentNode !== el) { el.innerHTML = ''; el.appendChild(ifr); }
  frame = appFrame(s);
  const w = ifr.contentWindow;
  if (w && w.SIM && w.SIM.ready) { try { w.SIM.apply(frame); } catch (e) { console.warn('app mirror', e); } }
}
// title of the current app screen (for the small phone in the operator's hand)
export function currentAppTitle() {
  const w = ifr && ifr.contentWindow; if (!w || !w.SIM || !frame) return '';
  return w.SIM.title(frame.screen).replace(/^(State_|ST_)?[A-Z]?\d*[a-z]?_?/, '').replace(/_/g, ' · ');
}
export function appScreenId() { return frame ? frame.screen : ''; }
