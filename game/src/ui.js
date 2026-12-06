// STAR DRIFT: Salvage Run — the DOM interface.
// One file, one job: the HUD bars, the salvage log, the corner buttons and
// every full-screen state (title, dock shop, pause, game over, victory).
// It owns no game logic; main.js tells it what to show and what happened.

import { SHOP, CREDIT_TARGET } from './config.js';

export class UI {
  constructor() {
    this.el = (id) => document.getElementById(id);
    this.creditsEl = this.el('credits');
    this.fuelFill = this.el('fuelFill');
    this.fuelVal = this.el('fuelVal');
    this.hullFill = this.el('hullFill');
    this.hullVal = this.el('hullVal');
    this.objHave = this.el('objHave');
    this.objNeed = this.el('objNeed');
    this.timerEl = this.el('timer');
    this.logEntries = this.el('logEntries');
    this.banner = this.el('banner');
    this.overlay = this.el('overlay');
    this.screenBox = this.el('screenBox');
    this.btnMute = this.el('btnMute');
    this.btnPause = this.el('btnPause');
    this.status = this.el('status');
    this.objNeed.textContent = String(CREDIT_TARGET);
    this.logLines = [];
    this.onLaunch = null;
    this.onResume = null;
    this.onRestart = null;
    this.onBuy = null;
    this.onLeaveDock = null;
    this.onMute = null;
    this.onPause = null;
    this.btnMute.addEventListener('click', () => this.onMute && this.onMute());
    this.btnPause.addEventListener('click', () => this.onPause && this.onPause());
  }

  setMuted(muted) {
    this.btnMute.textContent = muted ? 'SOUND: OFF' : 'SOUND: ON';
  }

  updateHUD(state) {
    this.creditsEl.textContent = String(Math.floor(state.credits));
    const fuelPct = Math.max(0, Math.min(100, (state.fuel / state.fuelMax) * 100));
    const hullPct = Math.max(0, Math.min(100, (state.hull / state.hullMax) * 100));
    this.fuelFill.style.width = `${fuelPct}%`;
    this.fuelVal.textContent = String(Math.floor(state.fuel));
    this.hullFill.style.width = `${hullPct}%`;
    this.hullVal.textContent = String(Math.floor(state.hull));
    this.objHave.textContent = String(Math.floor(state.credits));
    const t = Math.max(0, Math.ceil(state.timeLeft));
    const mm = Math.floor(t / 60);
    const ss = String(t % 60).padStart(2, '0');
    this.timerEl.textContent = `${mm}:${ss}`;
    this.timerEl.classList.toggle('low', t <= 30 && state.phase === 'playing');
    this.fuelFill.style.background = fuelPct < 25
      ? 'linear-gradient(90deg, #ff5d5d, #ff9d5c)'
      : 'linear-gradient(90deg, #2fa8ff, #7ee0ff)';
  }

  addLog(text, kind) {
    this.logLines.push({ text, kind: kind || 'info' });
    if (this.logLines.length > 6) this.logLines.shift();
    this.logEntries.innerHTML = this.logLines
      .map((l) => `<div class="entry ${l.kind}">${escapeHtml(l.text)}</div>`)
      .join('');
  }

  clearLog() {
    this.logLines = [];
    this.logEntries.innerHTML = '';
  }

  showBanner(text, style) {
    this.banner.textContent = text;
    this.banner.className = `panel ${style || ''}`;
  }

  hideBanner() {
    this.banner.className = 'panel';
    this.banner.textContent = '';
  }

  show(html) {
    this.screenBox.innerHTML = html;
    this.overlay.classList.remove('hidden');
  }

  hide() {
    this.overlay.classList.add('hidden');
    this.screenBox.innerHTML = '';
  }

  showTitle(best) {
    this.show(`
      <h1>STAR DRIFT</h1>
      <p class="tag">SALVAGE RUN &mdash; a 3-minute sector, one ship, everything worth grabbing.</p>
      <div class="objective-box">Earn <b>${CREDIT_TARGET} credits</b> before the sector clock runs out.
      Chart planets, scan anomalies, strip salvage &mdash; and don't run dry.</div>
      <div class="controls">
        <div><b>WASD / Arrows</b> &mdash; thrust</div>
        <div><b>Hold mouse / touch</b> &mdash; steer toward pointer</div>
        <div><b>SPACE</b> &mdash; tractor beam (pull salvage in)</div>
        <div><b>E</b> &mdash; dock at a station</div>
        <div><b>P</b> &mdash; pause &nbsp; <b>M</b> &mdash; mute</div>
        <div><b>R</b> &mdash; restart after a run ends</div>
      </div>
      <button class="big-btn" id="btnLaunch" type="button">LAUNCH &gt;</button>
      <div class="best">${best > 0 ? `BEST HAUL: ${best} cr` : 'No hauls yet &mdash; the sector is waiting.'}</div>
    `);
    this.el('btnLaunch').addEventListener('click', () => this.onLaunch && this.onLaunch());
  }

  showShop(station, state) {
    const items = SHOP.map((item, i) => {
      const owned = state.upgrades.has(item.id);
      const locked = item.needs && !state.upgrades.has(item.needs);
      const afford = state.credits >= item.cost;
      const disabled = owned || locked || !afford;
      const tag = owned ? 'OWNED' : locked ? `NEEDS ${item.needs === 'engine2' ? 'MK II' : item.needs}` : `BUY — ${item.cost} cr`;
      return `<div class="shop-item ${owned ? 'owned' : ''}">
        <div class="nm">${item.name}<small>${item.desc}</small></div>
        <span class="cost">${item.cost} cr</span>
        <button type="button" data-buy="${item.id}" ${disabled ? 'disabled' : ''}>${tag}</button>
      </div>`;
    }).join('');
    this.show(`
      <h2>DOCKED &mdash; ${station.name}</h2>
      <p class="tag">Station services. Your credits: <b style="color:#ffd75e">${Math.floor(state.credits)} cr</b>
      &nbsp;|&nbsp; Fuel ${Math.floor(state.fuel)}/${state.fuelMax} &nbsp;|&nbsp; Hull ${Math.floor(state.hull)}/${state.hullMax}</p>
      <div class="shop-list">${items}</div>
      <button class="big-btn" id="btnUndock" type="button">UNDOCK (E)</button>
      <div class="hint">Keys 1&ndash;${SHOP.length} buy an item &middot; the sector clock is paused while docked.</div>
    `);
    this.el('btnUndock').addEventListener('click', () => this.onLeaveDock && this.onLeaveDock());
    this.screenBox.querySelectorAll('[data-buy]').forEach((btn) => {
      btn.addEventListener('click', () => this.onBuy && this.onBuy(btn.getAttribute('data-buy')));
    });
  }

  refreshShop(station, state) {
    // Re-render the shop in place so prices and owned states stay truthful.
    this.showShop(station, state);
  }

  showPause() {
    this.show(`
      <h2>PAUSED</h2>
      <p class="tag">The sector waits. Your ship is holding position.</p>
      <button class="big-btn" id="btnResume" type="button">RESUME (P)</button>
      <div class="hint">Press P or click Resume to keep flying.</div>
    `);
    this.el('btnResume').addEventListener('click', () => this.onResume && this.onResume());
  }

  showGameOver(stats, best, reason) {
    this.show(`
      <h2>${reason === 'win' ? 'SECTOR CLEARED!' : reason === 'dry' ? 'STRANDED' : 'SHIP LOST'}</h2>
      <p class="tag">${reason === 'win'
        ? 'Target smashed. The salvage guild is already spending your bonus.'
        : reason === 'dry'
          ? 'Out of fuel, drifting cold. The recovery tug is on its way &mdash; the haul is what it is.'
          : 'Hull integrity zero. Your escape pod made it; the ship did not.'}</p>
      <div class="stats">
        <div>Credits hauled<b>${Math.floor(stats.credits)} cr</b></div>
        <div>Target<b>${CREDIT_TARGET} cr</b></div>
        <div>Salvage collected<b>${stats.collected}</b></div>
        <div>Sites charted<b>${stats.discovered} / 9</b></div>
        <div>Time in sector<b>${stats.timeUsed}s</b></div>
        <div>Best haul<b>${best} cr</b></div>
      </div>
      <button class="big-btn" id="btnAgain" type="button">FLY AGAIN (R)</button>
      <div class="hint">Same charted sector, new luck every run.</div>
    `);
    this.el('btnAgain').addEventListener('click', () => this.onRestart && this.onRestart());
  }

  announce(text) {
    this.status.textContent = text;
  }
}

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
