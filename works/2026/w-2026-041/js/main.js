import { ELEMENTS, ELEMENT_ORDER, REACTIONS, COMPOUNDS, SCIENCE_TIPS, getCompound } from './elements.js';
import { BattleEngine } from './game.js';
import { sound } from './audio.js';

const screenLobby = document.getElementById('screen-lobby');
const screenBattle = document.getElementById('screen-battle');
const rosterListEl = document.getElementById('roster-list');
const rosterCountEl = document.getElementById('roster-count');
const gamepadStatusEl = document.getElementById('gamepad-status');

const reactionBanner = document.getElementById('reaction-banner');
const reactionEq = document.getElementById('reaction-eq');
const reactionDesc = document.getElementById('reaction-desc');
let bannerTimer = null;

const modalResult = document.getElementById('modal-result');
const modalGuide = document.getElementById('modal-guide');

const canvas = document.getElementById('battle-canvas');
const engine = new BattleEngine(canvas, {
  onHudUpdate: updateHud,
  onReaction: showReactionBanner,
  onUltimate: showUltCutin,
  onMatchEnd: showResultModal
});

// 참가자 로스터: 처음에는 비어 있음 (QR/버튼으로 추가)
let roster = [];
let phase = "lobby";
const esc = v => String(v).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;", "'":"&#39;"}[c]));
let aiCounter = 1;

let ws = null;
let roomCode = '';
let lastWsStateSent = 0;

initHostConnection();
renderRoster();
renderGuideModal();
refreshGamepadStatus();
startScienceTipTicker();

function startScienceTipTicker() {
  const tipEl = document.getElementById('science-tip-bar');
  if (!tipEl || SCIENCE_TIPS.length === 0) return;
  let idx = 0;
  tipEl.textContent = SCIENCE_TIPS[0];
  setInterval(() => {
    idx = (idx + 1) % SCIENCE_TIPS.length;
    tipEl.textContent = SCIENCE_TIPS[idx];
  }, 5500);
}

window.addEventListener('gamepadconnected', refreshGamepadStatus);
window.addEventListener('gamepaddisconnected', refreshGamepadStatus);

function refreshGamepadStatus() {
  if (!navigator.getGamepads) return;
  const pads = Array.from(navigator.getGamepads()).filter(Boolean);
  if (pads.length === 0) {
    gamepadStatusEl.textContent = '🎮 패드 미연결';
    gamepadStatusEl.classList.remove('connected');
  } else {
    gamepadStatusEl.textContent = `🎮 패드 ${pads.length}대 연결됨`;
    gamepadStatusEl.classList.add('connected');
  }
}

async function initHostConnection() {
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  ws = new WebSocket(`${proto}//${location.host}`);

  ws.onopen = () => {
    ws.send(JSON.stringify({ type: 'host_create' }));
  };

  ws.onmessage = async (e) => {
    const msg = JSON.parse(e.data);
    if (msg.type === 'room_created') {
      roomCode = msg.roomCode;
      document.getElementById('host-room-code').textContent = roomCode;
      try {
        const res = await fetch('/api/info');
        const info = await res.json();
        const joinUrl = `${info.joinBaseUrl}?room=${roomCode}`;
        document.getElementById('host-join-url').textContent = joinUrl;
        document.getElementById('host-qr-img').src =
          `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(joinUrl)}`;
      } catch {
        document.getElementById('host-join-url').textContent = `${location.origin}/play.html?room=${roomCode}`;
      }
      return;
    }

    if (msg.type === 'player_joined') {
      if (roster.length >= 6 || phase !== "lobby") return;
      roster.push({
        id: msg.playerId,
        name: msg.name,
        el1: 'H',
        el2: 'O',
        control: 'remote',
        ready: false
      });
      sound.pickup();
      renderRoster();
      return;
    }

    if (msg.type === 'player_pick') {
      const p = roster.find((x) => x.id === msg.playerId);
      if (p && phase === "lobby" && ELEMENTS[msg.el1] && ELEMENTS[msg.el2]) {
        p.el1 = msg.el1;
        p.el2 = msg.el2;
        renderRoster();
      }
      return;
    }

    if (msg.type === 'player_ready') {
      const p = roster.find((x) => x.id === msg.playerId);
      if (p) {
        p.ready = msg.ready;
        sound.pickup();
        renderRoster();
      }
      return;
    }

    if (msg.type === 'player_left') {
      engine.remoteInputs.delete(msg.playerId);
      const fighter = engine.players.find(p=>p.id===msg.playerId);
      if (fighter && phase === "battle") fighter.control = "ai";
      roster = roster.filter((x) => x.id !== msg.playerId);
      renderRoster();
      return;
    }

    if (msg.type === 'player_input') {
      engine.setRemoteInput(msg.playerId, {
        mx: msg.mx,
        my: msg.my,
        atk: msg.atk,
        skill: msg.skill,
        ult: msg.ult
      });
    }
  };
}

// 로컬 참가자 / AI 봇 빠른 추가 버튼
document.getElementById('btn-toggle-kb1').addEventListener('click', () => {
  toggleLocalPlayer('kb1', '1P (키보드/패드)', 'H', 'O');
});
document.getElementById('btn-toggle-kb2').addEventListener('click', () => {
  toggleLocalPlayer('kb2', '2P (키보드/패드)', 'Fe', 'O');
});

function toggleLocalPlayer(id, name, el1, el2) {
  const idx = roster.findIndex((x) => x.id === id);
  if (idx >= 0) {
    roster.splice(idx, 1);
  } else if (roster.length < 6) {
    roster.push({ id, name, el1, el2, control: id, ready: true });
  }
  sound.pickup();
  renderRoster();
}

document.getElementById('btn-add-ai').addEventListener('click', () => {
  if (roster.length >= 6) return;
  const rand = () => ELEMENT_ORDER[Math.floor(Math.random() * ELEMENT_ORDER.length)];
  const e1 = rand();
  let e2 = rand();
  if (e2 === e1) e2 = ELEMENT_ORDER[(ELEMENT_ORDER.indexOf(e1) + 1) % ELEMENT_ORDER.length];
  roster.push({
    id: `ai-${aiCounter}`,
    name: `AI 봇 ${aiCounter}`,
    el1: e1,
    el2: e2,
    control: 'ai',
    ready: true
  });
  aiCounter += 1;
  sound.pickup();
  renderRoster();
});

document.getElementById('btn-clear-ai').addEventListener('click', () => {
  roster = roster.filter((x) => x.control !== 'ai');
  renderRoster();
});

function renderRoster() {
  rosterCountEl.textContent = String(roster.length);
  rosterListEl.innerHTML = '';

  for (const p of roster) {
    const comp = getCompound(p.el1, p.el2);
    const card = document.createElement('div');
    card.className = `roster-card ${p.ready ? 'is-ready' : ''}`;

    const roleTag = p.control === 'remote' ? '📱 스마트폰' : p.control === 'ai' ? '🤖 AI' : '⌨️ 로컬';
    const readyText = p.ready ? 'READY' : '선택 중';

    let selectHtml = '';
    if (p.control !== 'remote') {
      const opts = (selected) =>
        ELEMENT_ORDER.map((id) => `<option value="${id}" ${id === selected ? 'selected' : ''}>${id} (${ELEMENTS[id].name})</option>`).join('');
      selectHtml = `
        <div class="roster-local-picks">
          <select data-pid="${p.id}" data-slot="el1">${opts(p.el1)}</select>
          <select data-pid="${p.id}" data-slot="el2">${opts(p.el2)}</select>
        </div>
      `;
    }

    card.innerHTML = `
      <div class="roster-card-top">
        <span>${roleTag} · ${esc(p.name)}</span>
        <span class="roster-badge ${p.ready ? 'ready' : ''}">${readyText}</span>
      </div>
      <div class="roster-compound">⚗️ ${p.el1} + ${p.el2} → ${comp.formula} (${comp.ultName})</div>
      ${selectHtml}
    `;
    rosterListEl.appendChild(card);
  }

  rosterListEl.querySelectorAll('select').forEach((sel) => {
    sel.addEventListener('change', (e) => {
      const pid = e.target.dataset.pid;
      const slot = e.target.dataset.slot;
      const target = roster.find((x) => x.id === pid);
      if (target) {
        target[slot] = e.target.value;
        renderRoster();
      }
    });
  });
}

// 사운드 & 도감
const btnMute = document.getElementById('btn-mute');
btnMute.addEventListener('click', () => {
  const muted = sound.toggleMute();
  btnMute.textContent = muted ? '🔇 음소거' : '🔊 사운드 ON';
});

document.getElementById('btn-guide').addEventListener('click', () => modalGuide.classList.remove('hidden'));
document.getElementById('btn-close-guide').addEventListener('click', () => modalGuide.classList.add('hidden'));

document.getElementById('btn-start-match').addEventListener('click', startBattle);
document.getElementById('btn-quit-match').addEventListener('click', returnToLobby);
document.getElementById('btn-back-lobby').addEventListener('click', () => {
  modalResult.classList.add('hidden');
  returnToLobby();
});
document.getElementById('btn-rematch').addEventListener('click', () => {
  modalResult.classList.add('hidden');
  startBattle();
});

function startBattle() {
  const mode=document.getElementById("match-mode").value;
  while (roster.length < (mode === "team" ? 6 : 2)) {
    // 최소 2명 맞추기 위해 AI 1명 자동 추가
    document.getElementById('btn-add-ai').click();
  }
  phase = "battle";
  sound.ensureContext();
  screenLobby.classList.remove('active');
  screenBattle.classList.add('active');
  reactionBanner.classList.add('hidden');
  engine.startMatch(roster, { duration: 60, mode, map:document.getElementById("match-map").value });
}

function returnToLobby() {
  phase = "lobby";
  for(const p of roster) if(p.control === "remote") p.ready = false;
  renderRoster();
  engine.stop();
  screenBattle.classList.remove('active');
  screenLobby.classList.add('active');
  if (ws && ws.readyState === 1) {
    ws.send(JSON.stringify({ type: 'state', phase: 'lobby', players: [] }));
  }
}

function updateHud(snap) {
  document.getElementById('hud-timer').textContent = String(snap.timer) + (snap.teamScores ? ` | 청 ${snap.teamScores[0]} : ${snap.teamScores[1]} 홍` : "") + ` · ${({classic:"클래식",cross:"교차로",open:"광장"})[snap.mapId] || ""}`;
  document.getElementById("overdrive-label").hidden = !snap.overdrive;
  const board = document.getElementById('brawl-scoreboard');
  board.innerHTML = snap.players
    .map(
      (p) => `
      <div class="brawl-chip" style="border-color:${p.teamColor}">
        <div class="brawl-chip-top">
          <span style="color:${p.teamColor}">${p.isLeader ? '👑 ' : ''}${esc(p.name)} (${p.compound.formula})</span>
          <span>${p.kills} KO</span>
        </div>
        <div class="brawl-chip-bars">
          <div class="bar-wrap" style="height:7px"><div class="bar-fill" style="width:${Math.max(0, (p.hp / p.maxHp) * 100)}%;background:${p.teamColor}"></div></div>
          <div class="bar-wrap energy-bar" style="height:5px"><div class="bar-fill energy" style="width:${p.energy}%"></div></div>
        </div>
      </div>`
    )
    .join('');

  // 스마트폰 컨트롤러들로 상태 브로드캐스트 (~10Hz)
  const now = performance.now();
  if (ws && ws.readyState === 1 && now - lastWsStateSent > 90) {
    lastWsStateSent = now;
    ws.send(
      JSON.stringify({
        type: 'state',
        phase: 'battle',
        timer: snap.timer,
        players: snap.players.map((p) => ({
          id: p.id,
          hp: p.hp,
          maxHp: p.maxHp,
          energy: p.energy,
          skillCd: p.skillCd,
          kills: p.kills,
          dead: p.dead,
          compound: { formula: p.compound.formula }
        }))
      })
    );
  }
}

let ultCutinTimer = null;
function showUltCutin({ playerName, teamColor, formula, name, ultName, color }) {
  const overlay = document.getElementById('ult-cutin');
  const casterEl = document.getElementById('ult-cutin-caster');
  const formulaEl = document.getElementById('ult-cutin-formula');
  const nameEl = document.getElementById('ult-cutin-name');

  casterEl.textContent = `⚡ ${playerName} · ${name} 합성!`;
  casterEl.style.color = teamColor;
  formulaEl.textContent = formula;
  formulaEl.style.color = color;
  nameEl.textContent = `${ultName}!!`;

  overlay.classList.remove('hidden');
  // 애니메이션 재시작
  overlay.style.animation = 'none';
  overlay.offsetHeight;
  overlay.style.animation = '';

  if (ultCutinTimer) clearTimeout(ultCutinTimer);
  ultCutinTimer = setTimeout(() => overlay.classList.add('hidden'), 1450);
}

function showReactionBanner(reaction) {
  reactionEq.textContent = `⚡ ${reaction.equation}`;
  reactionDesc.textContent = `${reaction.title} (${reaction.effectDesc})`;
  reactionBanner.style.borderColor = reaction.color;
  reactionBanner.classList.remove('hidden');

  if (bannerTimer) clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => reactionBanner.classList.add('hidden'), 3000);
}

function showResultModal({ rankings, reactionLog, teamScores }) {
  const teamWinner = teamScores ? (teamScores[0]===teamScores[1]?"무승부":teamScores[0]>teamScores[1]?"청팀 승리":"홍팀 승리") : null;
  phase = "result";
  if(ws?.readyState === 1) ws.send(JSON.stringify({type:"state",phase:"result",players:[],winnerText:teamWinner || rankings[0]?.name || ""}));
  const top = rankings[0];
  document.getElementById('result-title').textContent = teamWinner ? `${teamWinner} (${teamScores.join(" : ")})` : top ? `🏆 1위: ${top.name} (${top.formula})!` : '경기 종료';

  const medals = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣', '6️⃣'];
  document.getElementById('result-rankings').innerHTML = rankings
    .map(
      (r, idx) => `
      <div class="rank-row" style="border-left: 4px solid ${r.color}">
        <span>${medals[idx] || ''} ${esc(r.name)} <small style="color:#fde047">(${r.el1}+${r.el2} → ${r.formula})</small></span>
        <span>${r.kills} KO / ${r.deaths} 데스<br><small>콤보 ${r.combos} · 피해량 ${r.damageDealt} · 오브 ${r.pickups} · 최대 연속 KO ${r.bestStreak}</small></span>
      </div>`
    )
    .join('');

  const list = document.getElementById('result-reaction-list');
  const uniqueMap = new Map();
  for (const r of reactionLog) uniqueMap.set(r.equation, r);

  if (uniqueMap.size === 0) {
    list.innerHTML = '<li style="color:#94a3b8">이번 난투에서는 특수 화학 반응이 발동하지 않았습니다.</li>';
  } else {
    list.innerHTML = Array.from(uniqueMap.values())
      .map((r) => `<li><strong style="color:${r.color}">${r.equation}</strong> — ${r.title}</li>`)
      .join('');
  }

  modalResult.classList.remove('hidden');
}

function renderGuideModal() {
  const grid = document.getElementById('guide-content');
  const matchupHtml = ELEMENT_ORDER.map((id) => {
    const el = ELEMENTS[id];
    return `
      <div class="guide-item">
        <span class="eq" style="color:${el.color}">${el.symbol} · ${el.name} (${el.group})</span>
        <span style="color:#4ade80">👍 유리: ${el.strongAgainst}</span><br/>
        <span style="color:#fb7185">👎 불리: ${el.weakAgainst}</span>
      </div>`;
  }).join('');

  const compoundHtml = Object.entries(COMPOUNDS)
    .map(
      ([pair, c]) => `
      <div class="guide-item">
        <span class="eq" style="color:${c.color}">${pair.replace('+', ' + ')} → ${c.formula}</span>
        <strong>${c.name} · ${c.ultName}</strong><br/>
        <span style="color:#94a3b8">${c.desc}</span>
      </div>`
    )
    .join('');

  const reactionHtml = Object.values(REACTIONS)
    .map(
      (r) => `
      <div class="guide-item">
        <span class="eq" style="color:${r.color}">${r.equation}</span>
        <strong>${r.title}</strong><br/>
        <span style="color:#94a3b8">${r.effectDesc}</span>
      </div>`
    )
    .join('');

  grid.innerHTML = matchupHtml + compoundHtml + reactionHtml;
}
