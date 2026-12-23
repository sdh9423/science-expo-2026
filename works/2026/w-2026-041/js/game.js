import { ELEMENTS, getReactionBetween, getCompound, getMatchup, REACTIONS } from './elements.js';
import { sound } from './audio.js';

const MATCH_TIME = 60;
const PLAYER_COLORS = ['#38bdf8', '#f43f5e', '#4ade80', '#facc15', '#c084fc', '#fb923c'];

export class BattleEngine {
  constructor(canvas, callbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.callbacks = callbacks; // { onHudUpdate, onReaction, onUltimate, onMatchEnd }

    this.arenaWidth = 960;
    this.arenaHeight = 540;
    this.walls = [];
    this.bushes = [];

    this.running = false;
    this.paused = false;
    this.lastTime = 0;
    this.rafId = null;

    this.timer = MATCH_TIME;
    this.countdown = 3.0;
    this.lastCountdownInt = 3;
    this.matchActive = false;
    this.screenShake = 0;
    this.impactFlashes = [];

    this.players = [];
    this.projectiles = [];
    this.zones = [];
    this.orbs = [];
    this.particles = [];
    this.floatingTexts = [];
    this.shockwaves = [];
    this.reactionLog = [];
    this.remoteInputs = new Map(); // playerId -> { mx, my, atk, skill, ult }

    this.orbSpawnTimer = 2.5;
    this.keys = new Set();
    this._bindKeys();
  }

  _bindKeys() {
    this._onKeyDown = (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        if (this.running) e.preventDefault();
      }
      this.keys.add(e.code);
    };
    this._onKeyUp = (e) => {
      this.keys.delete(e.code);
    };
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    this._onBlur = () => this.keys.clear();
    window.addEventListener('blur', this._onBlur);
  }

  destroy() {
    this.stop();
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
  }

  setRemoteInput(playerId, input) {
    this.remoteInputs.set(playerId, { ...input, mx: Number.isFinite(input.mx) ? Math.max(-1, Math.min(1,input.mx)) : 0, my: Number.isFinite(input.my) ? Math.max(-1, Math.min(1,input.my)) : 0, at: performance.now() });
  }

  /**
   * fighters: Array<{ id, name, el1, el2, control: 'remote'|'kb1'|'kb2'|'ai', padIndex?: number }>
   */
  startMatch(fighters, options = {}) {
    // 인원수에 따라 맵 크기 동적 확장 (2명: 960x540, 3~4명: 1160x652, 5~6명: 1360x765)
    this.remoteInputs.clear();
    this.keys.clear();
    this.overdriveAnnounced = false;
    this.hudElapsed = 0;
    this.teamMode = options.mode === 'team';
    this.mapId = options.map === 'random' ? ['classic','cross','open'][Math.floor(Math.random()*3)] : options.map || 'classic';
    const count = fighters.length;
    if (count <= 2) {
      this.arenaWidth = 960;
      this.arenaHeight = 540;
    } else if (count <= 4) {
      this.arenaWidth = 1160;
      this.arenaHeight = 652;
    } else {
      this.arenaWidth = 1360;
      this.arenaHeight = 765;
    }
    this.canvas.width = this.arenaWidth;
    this.canvas.height = this.arenaHeight;

    const sx = this.arenaWidth / 960;
    const sy = this.arenaHeight / 540;
    this.walls = [
      { x: 220 * sx, y: 120 * sy, w: 64 * sx, h: 110 * sy },
      { x: 220 * sx, y: 310 * sy, w: 64 * sx, h: 110 * sy },
      { x: 676 * sx, y: 120 * sy, w: 64 * sx, h: 110 * sy },
      { x: 676 * sx, y: 310 * sy, w: 64 * sx, h: 110 * sy },
      { x: 440 * sx, y: 230 * sy, w: 80 * sx, h: 80 * sy }
    ];
    this.bushes = [
      { x: 110 * sx, y: 270 * sy, r: 52 * sx },
      { x: 850 * sx, y: 270 * sy, r: 52 * sx },
      { x: 480 * sx, y: 85 * sy, r: 48 * sx },
      { x: 480 * sx, y: 455 * sy, r: 48 * sx }
    ];

    if (this.mapId === 'cross') this.walls = [[350,155,65,110],[545,275,65,110],[545,155,65,45],[350,340,65,45]].map(([x,y,w,h])=>({x:x*sx,y:y*sy,w:w*sx,h:h*sy}));
    if (this.mapId === 'open') { this.walls = [[290,245,90,50],[580,245,90,50]].map(([x,y,w,h])=>({x:x*sx,y:y*sy,w:w*sx,h:h*sy})); this.bushes=[]; }
    this.timer = options.duration || MATCH_TIME;
    this.countdown = 2.6;
    this.lastCountdownInt = 3;
    this.matchActive = false;
    this.screenShake = 0;
    this.impactFlashes = [];

    this.projectiles = [];
    this.zones = [];
    this.orbs = [];
    this.particles = [];
    this.floatingTexts = [];
    this.shockwaves = [];
    this.reactionLog = [];
    this.orbSpawnTimer = 2.5;

    const spawns = [
      { x: 100, y: 110 },
      { x: this.arenaWidth - 100, y: this.arenaHeight - 110 },
      { x: this.arenaWidth - 100, y: 110 },
      { x: 100, y: this.arenaHeight - 110 },
      { x: this.arenaWidth / 2, y: 75 },
      { x: this.arenaWidth / 2, y: this.arenaHeight - 75 }
    ];

    this.players = fighters.map((f, idx) => {
      const sp = spawns[idx % spawns.length];
      const team = idx % 2;
      const player = this._createPlayer(idx, f, this.teamMode ? (team ? this.arenaWidth-100 : 100) : sp.x, this.teamMode ? this.arenaHeight*(0.2+Math.floor(idx/2)*0.3) : sp.y);
      player.team = team; player.combos=0;
      if(this.teamMode) player.teamColor = team ? '#fb7185' : '#38bdf8';
      return player;
    });

    this.callbacks.onHudUpdate?.(this.getHudSnapshot());

    if (!this.running) {
      this.running = true;
      this.lastTime = performance.now();
      const loop = (now) => {
        if (!this.running) return;
        const dt = Math.min(0.05, (now - this.lastTime) / 1000);
        this.lastTime = now;
        if (!this.paused) {
          this.update(dt);
        }
        this.render();
        this.rafId = requestAnimationFrame(loop);
      };
      this.rafId = requestAnimationFrame(loop);
    }
  }

  stop() {
    this.running = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  _createPlayer(index, f, x, y) {
    const el = ELEMENTS[f.el1];
    const el2 = ELEMENTS[f.el2];
    const compound = getCompound(f.el1, f.el2);
    return {
      index,
      id: f.id,
      name: f.name || `${index + 1}P`,
      control: f.control || 'ai', // 'remote' | 'kb1' | 'kb2' | 'ai'
      padIndex: f.padIndex ?? (f.control === 'kb2' ? 1 : 0),
      teamColor: PLAYER_COLORS[index % PLAYER_COLORS.length],
      el,
      el2,
      compound,
      spawnX: x,
      spawnY: y,
      x,
      y,
      vx: 0,
      vy: 0,
      aimX: x < this.arenaWidth / 2 ? 1 : -1,
      aimY: 0,
      hp: el.hp,
      maxHp: el.hp,
      energy: 0,
      kills: 0,
      damageDealt: 0,
      pickups: 0,
      streak: 0,
      bestStreak: 0,
      deaths: 0,
      respawnTimer: 0,
      hitFlash: 0,
      atkCd: 0,
      skillCd: 0,
      dashTime: 0,
      dashVx: 0,
      dashVy: 0,
      invuln: 0,
      shieldTime: 0,
      reflectTime: 0,
      catalystTime: 0,
      burnTime: 0,
      corrodeTime: 0,
      rustTime: 0,
      stunTime: 0,
      lastAttacker: null,
      lastTagElement: null,
      lastTagTimer: 0,
      aiThinkTimer: 0,
      aiStrafeDir: 1
    };
  }

  update(dt) {
    if (!this.matchActive) {
      this.countdown -= dt;
      const curInt = Math.ceil(this.countdown);
      if (curInt < this.lastCountdownInt && curInt >= 1) {
        this.lastCountdownInt = curInt;
        sound.countdown(false);
      }
      if (this.countdown <= 0) {
        this.matchActive = true;
        sound.countdown(true);
        this._spawnFloatingText(this.arenaWidth / 2, this.arenaHeight / 2 - 40, 'BATTLE START!', '#38bdf8', 30);
      }
      this.callbacks.onHudUpdate?.(this.getHudSnapshot());
      return;
    }

    this.timer = Math.max(0, this.timer - dt);
    if (this.timer <= 0) {
      this._finishMatch();
      return;
    }

    const isOverdrive = this.timer <= 15;
    if (isOverdrive && !this.overdriveAnnounced) {
      this.overdriveAnnounced = true;
      sound.countdown(true);
      this._spawnFloatingText(this.arenaWidth/2, this.arenaHeight/2 - 60, "OVERDRIVE!", "#facc15", 32);
    }
    this.orbSpawnTimer -= dt * (isOverdrive ? 1.6 : 1);
    if (this.orbSpawnTimer <= 0 && this.orbs.length < 5) {
      this._spawnOrb();
      this.orbSpawnTimer = 4.2 + Math.random() * 2.0;
    }

    for (const p of this.players) {
      this._updatePlayer(p, dt, isOverdrive);
    }

    this._resolvePlayerCollisions();
    this._updateProjectiles(dt);
    this._updateZones(dt);
    this._updateOrbs(dt);
    this._updateEffects(dt);

    if (this.screenShake > 0) {
      this.screenShake = Math.max(0, this.screenShake - dt * 28);
    }

    this.hudElapsed += dt;
    if (this.hudElapsed >= 0.1) { this.hudElapsed = 0; this.callbacks.onHudUpdate?.(this.getHudSnapshot()); }
  }

  _friendly(a,b) { return a && b && (a === b || (this.teamMode && a.team === b.team)); }

  _findNearestEnemy(p) {
    let best = null;
    let bestDist = Infinity;
    for (const other of this.players) {
      if (this._friendly(other,p) || other.respawnTimer > 0) continue;
      const d = Math.hypot(other.x - p.x, other.y - p.y);
      const score = d + (this._lineBlocked(p, other) ? 500 : 0);
      if (score < bestDist) {
        bestDist = score;
        best = other;
      }
    }
    return best;
  }

  _updatePlayer(p, dt, isOverdrive) {
    // 부활 대기 처리
    if (p.respawnTimer > 0) {
      p.respawnTimer -= dt;
      if (p.respawnTimer <= 0) {
        p.x = p.spawnX;
        p.y = p.spawnY;
        p.vx = 0;
        p.vy = 0;
        p.hp = p.maxHp;
        p.invuln = 1.5;
        p.dashTime = p.shieldTime = p.reflectTime = p.catalystTime = 0;
        p.lastTagElement = p.lastAttacker = null;
        p.lastTagTimer = 0;
        p.atkCd = p.skillCd = 0;
        p.burnTime = 0;
        p.corrodeTime = 0;
        p.rustTime = 0;
        p.stunTime = 0;
        this._spawnShockwave(p.x, p.y, p.teamColor, 55);
      }
      return;
    }

    const enemy = this._findNearestEnemy(p);
    const cdMult = (p.el.category === "alkali" ? 1.10 : 1) * (p.catalystTime > 0 ? 2.0 : 1.0) * (isOverdrive ? 1.3 : 1.0);

    p.atkCd = Math.max(0, p.atkCd - dt * cdMult);
    p.skillCd = Math.max(0, p.skillCd - dt * cdMult);
    p.invuln = Math.max(0, p.invuln - dt);
    p.hitFlash = Math.max(0, p.hitFlash - dt);
    p.shieldTime = Math.max(0, p.shieldTime - dt);
    p.reflectTime = Math.max(0, p.reflectTime - dt);
    p.catalystTime = Math.max(0, p.catalystTime - dt);
    p.lastTagTimer = Math.max(0, p.lastTagTimer - dt);
    if (p.lastTagTimer <= 0) p.lastTagElement = null;

    p.energy = Math.min(100, p.energy + dt * (isOverdrive ? 3.5 : 1.8) * (p.el.category === "metalloid" ? 1.25 : 1));

    if (p.burnTime > 0) {
      p.burnTime -= dt;
      this._applyDirectDamage(p, p.lastAttacker, dt * 4.5);
      if (Math.random() < 0.25) this._spawnParticle(p.x, p.y, '#fb7185', 3, 0.3);
    }
    if (p.corrodeTime > 0) {
      p.corrodeTime -= dt;
      this._applyDirectDamage(p, p.lastAttacker, dt * 5.2);
      if (Math.random() < 0.25) this._spawnParticle(p.x, p.y, '#a3e635', 3, 0.3);
    }
    if (p.rustTime > 0) p.rustTime -= dt;

    if (p.respawnTimer > 0) return;

    if (p.stunTime > 0) {
      p.stunTime -= dt;
      p.vx *= 0.85;
      p.vy *= 0.85;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      this._clampAndResolveWalls(p);
      return;
    }

    if (p.dashTime > 0) {
      p.dashTime -= dt;
      p.x += p.dashVx * dt;
      p.y += p.dashVy * dt;
      this._spawnParticle(p.x, p.y, p.el.color, 5, 0.25);
      this._clampAndResolveWalls(p);

      if (p.el2.id === 'Na' || p.compound.type === 'alloy_charge') {
        for (const other of this.players) {
          if (this._friendly(other,p) || other.respawnTimer > 0 || other.invuln > 0) continue;
          const dist = Math.hypot(other.x - p.x, other.y - p.y);
          if (dist < p.el.radius + other.el.radius + 16) {
            this._damagePlayer(other, p, 18, p.aimX * 420, p.aimY * 420);
            other.invuln = 0.25;
            sound.explosion();
            this._spawnShockwave(other.x, other.y, '#fb923c', 75);
          }
        }
      }
      return;
    }

    // 입력 읽기
    let moveX = 0;
    let moveY = 0;
    let wantAtk = false;
    let wantSkill = false;
    let wantUlt = false;

    if (p.control === 'ai') {
      const ai = this._computeAI(p, enemy, dt);
      moveX = ai.mx;
      moveY = ai.my;
      wantAtk = ai.atk;
      wantSkill = ai.skill;
      wantUlt = ai.ult;
    } else if (p.control === 'remote') {
      const inp = this.remoteInputs.get(p.id);
      if (inp && performance.now() - inp.at < 350) {
        moveX = inp.mx;
        moveY = inp.my;
        wantAtk = inp.atk;
        wantSkill = inp.skill;
        wantUlt = inp.ult;
      }
    } else if (p.control === 'kb1') {
      if (this.keys.has('KeyW')) moveY -= 1;
      if (this.keys.has('KeyS')) moveY += 1;
      if (this.keys.has('KeyA')) moveX -= 1;
      if (this.keys.has('KeyD')) moveX += 1;
      wantAtk = this.keys.has('KeyF');
      wantSkill = this.keys.has('KeyG');
      wantUlt = this.keys.has('KeyH') || this.keys.has('KeyR');
    } else if (p.control === 'kb2') {
      if (this.keys.has('ArrowUp')) moveY -= 1;
      if (this.keys.has('ArrowDown')) moveY += 1;
      if (this.keys.has('ArrowLeft')) moveX -= 1;
      if (this.keys.has('ArrowRight')) moveX += 1;
      wantAtk = this.keys.has('Numpad7') || this.keys.has('KeyJ') || this.keys.has('Comma');
      wantSkill = this.keys.has('Numpad8') || this.keys.has('KeyK') || this.keys.has('Period');
      wantUlt = this.keys.has('Numpad9') || this.keys.has('KeyL') || this.keys.has('Slash');
    }

    // 게임패드 입력 병합
    if (p.control !== 'ai' && p.control !== 'remote' && navigator.getGamepads) {
      const pad = navigator.getGamepads()[p.padIndex];
      if (pad) {
        const ax = pad.axes[0] || 0;
        const ay = pad.axes[1] || 0;
        if (Math.abs(ax) > 0.22) moveX += ax;
        if (Math.abs(ay) > 0.22) moveY += ay;
        if (pad.buttons[12]?.pressed) moveY -= 1;
        if (pad.buttons[13]?.pressed) moveY += 1;
        if (pad.buttons[14]?.pressed) moveX -= 1;
        if (pad.buttons[15]?.pressed) moveX += 1;
        if (pad.buttons[2]?.pressed || pad.buttons[0]?.pressed) wantAtk = true;
        if (pad.buttons[1]?.pressed || pad.buttons[3]?.pressed) wantSkill = true;
        if (pad.buttons[5]?.pressed || pad.buttons[7]?.pressed || pad.buttons[4]?.pressed) wantUlt = true;
      }
    }

    const len = Math.hypot(moveX, moveY);
    if (len > 0) {
      moveX /= Math.max(1, len);
      moveY /= Math.max(1, len);
    }

    // 오토에임: 가장 가까운 적이 있으면 조준 방향을 적에게 자동 고정!
    if (enemy) {
      const dx = enemy.x - p.x;
      const dy = enemy.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      p.aimX = dx / d;
      p.aimY = dy / d;
    } else if (len > 0) {
      p.aimX = moveX;
      p.aimY = moveY;
    }

    let speedMult = p.el.category === "nonmetal" ? 1.07 : 1.0;
    if (p.rustTime > 0) speedMult *= 0.65;
    if (p.catalystTime > 0) speedMult *= 1.25;

    const targetVx = moveX * p.el.speed * speedMult;
    const targetVy = moveY * p.el.speed * speedMult;
    p.vx += (targetVx - p.vx) * Math.min(1, dt * 15);
    p.vy += (targetVy - p.vy) * Math.min(1, dt * 15);

    p.x += p.vx * dt;
    p.y += p.vy * dt;
    this._clampAndResolveWalls(p);

    if (wantUlt && p.energy >= 100 && enemy) {
      this._castUltimate(p, enemy);
    } else if (wantSkill && p.skillCd <= 0) {
      this._castSkill(p, enemy);
    } else if (wantAtk && p.atkCd <= 0) {
      this._fireBasicAttack(p);
    }
  }

  _lineBlocked(a,b) {
    const steps = Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/16);
    for(let i=1;i<steps;i++) if(this._pointHitsWall(a.x+(b.x-a.x)*i/steps,a.y+(b.y-a.y)*i/steps,3)) return true;
    return false;
  }

  _computeAI(p, enemy, dt) {
    p.aiThinkTimer -= dt;
    if (p.aiThinkTimer <= 0) {
      p.aiThinkTimer = 0.35 + Math.random() * 0.45;
      p.aiStrafeDir = Math.random() < 0.5 ? 1 : -1;
    }

    let mx = 0;
    let my = 0;
    let dist = 999;

    // 가까운 오브 우선
    let targetOrb = null;
    let bestOrbDist = 200;
    for (const orb of this.orbs) {
      const od = Math.hypot(orb.x - p.x, orb.y - p.y);
      if (od < bestOrbDist) {
        bestOrbDist = od;
        targetOrb = orb;
      }
    }

    if (targetOrb) {
      const odx = targetOrb.x - p.x;
      const ody = targetOrb.y - p.y;
      const od = Math.hypot(odx, ody) || 1;
      mx = odx / od;
      my = ody / od;
    } else if (enemy) {
      const dx = enemy.x - p.x;
      const dy = enemy.y - p.y;
      dist = Math.hypot(dx, dy) || 1;
      const nx = dx / dist;
      const ny = dy / dist;
      const pref = p.el.id === 'Na' || p.el.id === 'Fe' ? 120 : 220;
      if (dist > pref + 40) {
        mx = nx;
        my = ny;
      } else if (dist < pref - 40) {
        mx = -nx;
        my = -ny;
      }
      mx += -ny * 0.7 * p.aiStrafeDir;
      my += nx * 0.7 * p.aiStrafeDir;
    }

    if (enemy) dist = Math.hypot(enemy.x-p.x,enemy.y-p.y);
    const angle = Math.atan2(my,mx);
    if (Math.hypot(mx,my)>0.1) {
      for (const offset of [0,0.65,-0.65,1.3,-1.3,2.2,-2.2,Math.PI]) {
        const a=angle+offset;
        if (!this._pointHitsWall(p.x+Math.cos(a)*65,p.y+Math.sin(a)*65,p.el.radius+4)) { mx=Math.cos(a); my=Math.sin(a); break; }
      }
    }
    return {
      mx,
      my,
      atk: Boolean(enemy && dist < 440 && !this._lineBlocked(p,enemy)),
      skill: Boolean(enemy && p.skillCd <= 0 && dist < 340),
      ult: Boolean(enemy && p.energy >= 100 && dist < 340)
    };
  }

  // 원소 카테고리별 개성 있는 기본 공격!
  _fireBasicAttack(p) {
    p.atkCd = p.el.attackCooldown;
    sound.shoot();
    const baseAngle = Math.atan2(p.aimY, p.aimX);
    p.firePose = 0.13;
    this._impact(p.x + p.aimX * 27, p.y + p.aimY * 27, p.el.color, 0.45, baseAngle);
    const id = p.el.id;
    const cat = p.el.category;

    if (cat === 'alkali') {
      for (let i = -1; i <= 1; i++) {
        const a = baseAngle + i * 0.22;
        this.projectiles.push({
          owner: p,
          elementId: id,
          x: p.x + Math.cos(a) * 26,
          y: p.y + Math.sin(a) * 26,
          vx: Math.cos(a) * p.el.projectileSpeed,
          vy: Math.sin(a) * p.el.projectileSpeed,
          radius: 11,
          damage: Math.round(p.el.attackDamage * 0.72),
          color: p.el.color,
          life: 0.58
        });
      }
    } else if (cat === 'halogen') {
      for (let i = -0.5; i <= 0.5; i += 1) {
        const a = baseAngle + i * 0.16;
        this.projectiles.push({
          owner: p,
          elementId: id,
          x: p.x + Math.cos(a) * 24,
          y: p.y + Math.sin(a) * 24,
          vx: Math.cos(a) * p.el.projectileSpeed,
          vy: Math.sin(a) * p.el.projectileSpeed,
          radius: 9,
          damage: Math.round(p.el.attackDamage * 0.78),
          color: p.el.color,
          life: 1.0
        });
      }
    } else if (cat === 'transition' || cat === 'post_transition') {
      this.projectiles.push({
        owner: p,
        elementId: id,
        x: p.x + Math.cos(baseAngle) * 28,
        y: p.y + Math.sin(baseAngle) * 28,
        vx: Math.cos(baseAngle) * p.el.projectileSpeed,
        vy: Math.sin(baseAngle) * p.el.projectileSpeed,
        radius: 15,
        damage: p.el.attackDamage,
        color: p.el.color,
        life: 0.92
      });
    } else {
      this.projectiles.push({
        owner: p,
        elementId: id,
        x: p.x + Math.cos(baseAngle) * 24,
        y: p.y + Math.sin(baseAngle) * 24,
        vx: Math.cos(baseAngle) * p.el.projectileSpeed,
        vy: Math.sin(baseAngle) * p.el.projectileSpeed,
        radius: 10,
        damage: p.el.attackDamage,
        color: p.el.color,
        life: 1.2,
        pierce: cat === 'noble'
      });
    }
  }

  _castSkill(p, enemy) {
    p.skillCd = p.el2.skillCooldown;
    this._impact(p.x, p.y, p.el2.color, 1.1);
    this._spawnShockwave(p.x, p.y, p.el2.color, 65);
    const id = p.el2.id;
    const cat = p.el2.category;

    if (id === 'H') {
      sound.dash();
      p.dashTime = 0.22;
      p.dashVx = p.aimX * 820;
      p.dashVy = p.aimY * 820;
      p.invuln = 0.22;
      this.zones.push({
        owner: p, elementId: 'H', x: p.x, y: p.y, radius: 46,
        damagePerSec: 10, color: 'rgba(56, 189, 248, 0.28)', borderColor: '#38bdf8', life: 2.2
      });
    } else if (cat === 'alkali') {
      sound.dash();
      p.dashTime = 0.28;
      p.dashVx = p.aimX * 700;
      p.dashVy = p.aimY * 700;
    } else if (cat === 'nonmetal' || cat === 'alkaline_earth') {
      sound.skill();
      const baseAngle = Math.atan2(p.aimY, p.aimX);
    p.firePose = 0.13;
    this._impact(p.x + p.aimX * 27, p.y + p.aimY * 27, p.el.color, 0.45, baseAngle);
      for (let i = -2; i <= 2; i++) {
        const a = baseAngle + i * 0.2;
        this.projectiles.push({
          owner: p, elementId: id,
          x: p.x + Math.cos(a) * 26, y: p.y + Math.sin(a) * 26,
          vx: Math.cos(a) * 500, vy: Math.sin(a) * 500,
          radius: 10, damage: 8, color: p.el2.color, life: 0.78, applyBurn: id === 'O' || id === 'S' || id === 'P'
        });
      }
    } else if (cat === 'halogen') {
      sound.skill();
      const tx = Math.max(80, Math.min(this.arenaWidth - 80, p.x + p.aimX * 165));
      const ty = Math.max(80, Math.min(this.arenaHeight - 80, p.y + p.aimY * 165));
      this.zones.push({
        owner: p, elementId: id, x: tx, y: ty, radius: 82,
        damagePerSec: 13, color: 'rgba(163, 230, 53, 0.24)', borderColor: p.el2.color, life: 4.0, applyCorrode: true
      });
    } else if (cat === 'transition' || cat === 'post_transition' || cat === 'metalloid') {
      sound.shield();
      p.shieldTime = (cat === 'transition' || cat === 'post_transition') ? 2.4 : 1.6;
      this._spawnShockwave(p.x, p.y, p.el2.color, 105);
      if (enemy) {
        const dist = Math.hypot(enemy.x - p.x, enemy.y - p.y);
        if (dist < 115) {
          const nx = (enemy.x - p.x) / (dist || 1);
          const ny = (enemy.y - p.y) / (dist || 1);
          this._damagePlayer(enemy, p, 12, nx * 420, ny * 420, id);
        }
      }
    } else {
      sound.skill();
      for (let k = 0; k < 2; k++) {
        const spread = (k - 0.5) * 0.08;
        const a = Math.atan2(p.aimY, p.aimX) + spread;
        this.projectiles.push({
          owner: p, elementId: id,
          x: p.x + Math.cos(a) * 26, y: p.y + Math.sin(a) * 26,
          vx: Math.cos(a) * 860, vy: Math.sin(a) * 860,
          radius: 10, damage: 11, color: p.el2.color, life: 0.9, pierce: true
        });
      }
    }
  }

  _castUltimate(p, enemy) {
    p.energy = 0;
    sound.explosion();
    this.screenShake = 9;
    const comp = p.compound;
    const type = comp.type;
    this._impact(p.x, p.y, comp.color, 2.4);
    this._spawnShockwave(p.x, p.y, comp.color, 155);

    this.callbacks.onUltimate?.({
      playerName: p.name,
      teamColor: p.teamColor,
      formula: comp.formula,
      name: comp.name,
      ultName: comp.ultName,
      color: comp.color
    });

    this._spawnFloatingText(p.x, p.y - 40, `⚗️ ${comp.formula} · ${comp.ultName}!`, comp.color, 18);

    if (type === 'steam_heal' || type === 'pure_H') {
      if (type === 'steam_heal') {
        p.hp = Math.min(p.maxHp, p.hp + 18);
        this._spawnFloatingText(p.x, p.y - 18, '+18 HP', '#38bdf8', 14);
      }
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 * i) / 8;
        this.projectiles.push({
          owner: p,
          elementId: p.el.id,
          x: p.x + Math.cos(a) * 25,
          y: p.y + Math.sin(a) * 25,
          vx: Math.cos(a) * 590,
          vy: Math.sin(a) * 590,
          radius: 13,
          damage: 16,
          color: comp.color,
          life: 1.2
        });
      }
      this._spawnShockwave(p.x, p.y, comp.color, 150);
    } else if (type === 'crystal_stun' || type === 'flash_stun') {
      this._spawnVfxBurst(p.x, p.y, comp.color, 'crystal');
      this._spawnShockwave(p.x, p.y, comp.color, 195);
      for (const other of this.players) {
        if (this._friendly(other,p) || other.respawnTimer > 0) continue;
        if (Math.hypot(other.x - p.x, other.y - p.y) < 195) {
          const mult = other.el.id === 'Ne' ? 0.5 : 1;
          other.stunTime = Math.max(other.stunTime, (type === 'crystal_stun' ? 1.8 : 1.4) * mult);
          this._damagePlayer(other, p, 22, 0, 0);
        }
      }
    } else if (type === 'acid_wave' || type === 'pure_Cl') {
      const a = Math.atan2(enemy.y - p.y, enemy.x - p.x);
      this.projectiles.push({
        owner: p,
        elementId: 'Cl',
        x: p.x + Math.cos(a) * 30,
        y: p.y + Math.sin(a) * 30,
        vx: Math.cos(a) * 550,
        vy: Math.sin(a) * 550,
        radius: 30,
        damage: 25,
        color: comp.color,
        life: 1.5,
        applyCorrode: true,
        pierce: true
      });
    } else if (type === 'peroxide_boom' || type === 'pure_Na') {
      const nearWater = this.orbs.some((o) => o.type === 'H2O' && Math.hypot(o.x - p.x, o.y - p.y) < 160);
      const dmg = nearWater ? 34 : 25;
      this._spawnShockwave(p.x, p.y, comp.color, 190);
      for (const other of this.players) {
        if (this._friendly(other,p) || other.respawnTimer > 0) continue;
        const dist = Math.hypot(other.x - p.x, other.y - p.y);
        if (dist < 190) {
          const nx = (other.x - p.x) / (dist || 1);
          const ny = (other.y - p.y) / (dist || 1);
          other.burnTime = Math.max(other.burnTime, 2.5);
          this._damagePlayer(other, p, dmg, nx * 520, ny * 520);
        }
      }
    } else if (type === 'hydride_nova') {
      this._spawnShockwave(p.x, p.y, comp.color, 150);
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 * i) / 8;
        this.projectiles.push({
          owner: p,
          elementId: 'H',
          x: p.x + Math.cos(a) * 24,
          y: p.y + Math.sin(a) * 24,
          vx: Math.cos(a) * 620,
          vy: Math.sin(a) * 620,
          radius: 12,
          damage: 15,
          color: comp.color,
          life: 1.2
        });
      }
    } else if (type === 'thermite_blast' || type === 'pure_Fe') {
      const a = Math.atan2(enemy.y - p.y, enemy.x - p.x);
      const tx = p.x + Math.cos(a) * 95;
      const ty = p.y + Math.sin(a) * 95;
      this._spawnShockwave(tx, ty, comp.color, 175);
      for (const other of this.players) {
        if (this._friendly(other,p) || other.respawnTimer > 0) continue;
        if (Math.hypot(other.x - tx, other.y - ty) < 175) {
          other.rustTime = Math.max(other.rustTime, 3.0);
          this._damagePlayer(other, p, 28, Math.cos(a) * 460, Math.sin(a) * 460);
        }
      }
    } else if (type === 'magnetic_acid' || type === 'toxic_burn_cloud' || type === 'pure_O') {
      this.zones.push({
        owner: p,
        elementId: p.el2.id,
        x: enemy.x,
        y: enemy.y,
        radius: 115,
        damagePerSec: 18,
        color: 'rgba(190, 242, 100, 0.24)',
        borderColor: comp.color,
        life: 3.6,
        applyBurn: type === 'toxic_burn_cloud' || type === 'pure_O',
        applyCorrode: type === 'magnetic_acid' || type === 'toxic_burn_cloud',
        pullForce: type === 'magnetic_acid' || type === 'pure_O' ? 110 : 0
      });
    } else if (type === 'metal_hydride') {
      p.shieldTime = 2.6;
      this._spawnShockwave(p.x, p.y, comp.color, 120);
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 * i) / 8;
        this.projectiles.push({
          owner: p,
          elementId: 'H',
          x: p.x + Math.cos(a) * 24,
          y: p.y + Math.sin(a) * 24,
          vx: Math.cos(a) * 520,
          vy: Math.sin(a) * 520,
          radius: 11,
          damage: 14,
          color: comp.color,
          life: 1.0
        });
      }
    } else if (type === 'alloy_charge') {
      p.dashTime = 0.34;
      p.dashVx = p.aimX * 820;
      p.dashVy = p.aimY * 820;
      p.invuln = 0.36;
      this._spawnShockwave(p.x, p.y, comp.color, 130);
    } else if (type === 'plasma_beam' || type === 'uv_beam' || type === 'excimer_acid') {
      const baseAngle = Math.atan2(enemy.y - p.y, enemy.x - p.x);
      for (let k = -1; k <= 1; k++) {
        const a = baseAngle + k * 0.14;
        this.projectiles.push({
          owner: p,
          elementId: p.el2.id,
          x: p.x + Math.cos(a) * 26,
          y: p.y + Math.sin(a) * 26,
          vx: Math.cos(a) * 900,
          vy: Math.sin(a) * 900,
          radius: 12,
          damage: 15,
          color: comp.color,
          life: 1.0,
          pierce: true,
          applyBurn: type === 'uv_beam',
          applyCorrode: type === 'excimer_acid'
        });
      }
    } else if (type === 'reflect_barrier') {
      p.reflectTime = 2.8;
      p.burnTime = 0;
      p.corrodeTime = 0;
      p.rustTime = 0;
      this._spawnShockwave(p.x, p.y, comp.color, 130);
    } else {
      // default_ult: 비반응/혼합 조합용 기본 원소 과부하 폭발
      this._spawnShockwave(p.x, p.y, comp.color, 175);
      for (const other of this.players) {
        if (this._friendly(other,p) || other.respawnTimer > 0) continue;
        const dist = Math.hypot(other.x - p.x, other.y - p.y);
        if (dist < 175) {
          const nx = (other.x - p.x) / (dist || 1);
          const ny = (other.y - p.y) / (dist || 1);
          this._damagePlayer(other, p, 26, nx * 420, ny * 420);
        }
      }
    }
  }

  _resolvePlayerCollisions() {
    for (let i = 0; i < this.players.length; i++) {
      const p1 = this.players[i];
      if (p1.respawnTimer > 0) continue;
      for (let j = i + 1; j < this.players.length; j++) {
        const p2 = this.players[j];
        if (p2.respawnTimer > 0) continue;
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const dist = Math.hypot(dx, dy) || 1;
        const minDist = p1.el.radius + p2.el.radius;
        if (dist < minDist) {
          const overlap = (minDist - dist) / 2;
          const nx = dx / dist;
          const ny = dy / dist;
          p1.x -= nx * overlap;
          p1.y -= ny * overlap;
          p2.x += nx * overlap;
          p2.y += ny * overlap;
          this._clampAndResolveWalls(p1);
          this._clampAndResolveWalls(p2);
        }
      }
    }
  }

  _clampAndResolveWalls(p) {
    const r = p.el.radius;
    p.x = Math.max(r + 14, Math.min(this.arenaWidth - r - 14, p.x));
    p.y = Math.max(r + 14, Math.min(this.arenaHeight - r - 14, p.y));

    for (const w of this.walls) {
      const closestX = Math.max(w.x, Math.min(p.x, w.x + w.w));
      const closestY = Math.max(w.y, Math.min(p.y, w.y + w.h));
      const dx = p.x - closestX;
      const dy = p.y - closestY;
      const distSq = dx * dx + dy * dy;
      if (distSq < r * r) {
        const dist = Math.sqrt(distSq) || 0.001;
        const overlap = r - dist;
        p.x += (dx / dist) * overlap;
        p.y += (dy / dist) * overlap;
      }
    }
  }

  _pointHitsWall(x, y, radius) {
    for (const w of this.walls) {
      if (x + radius > w.x && x - radius < w.x + w.w && y + radius > w.y && y - radius < w.y + w.h) {
        return true;
      }
    }
    return false;
  }

  _updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;
      proj.life -= dt;

      if (Math.random() < 0.45) {
        this._spawnParticle(proj.x, proj.y, proj.color, 3, 0.2);
      }

      if (
        proj.life <= 0 ||
        proj.x < 16 ||
        proj.x > this.arenaWidth - 16 ||
        proj.y < 16 ||
        proj.y > this.arenaHeight - 16 ||
        (!proj.pierce && this._pointHitsWall(proj.x, proj.y, proj.radius))
      ) {
        for (let s = 0; s < 4; s++) {
          this._spawnParticle(proj.x, proj.y, proj.color, 4, 0.22, 'spark');
        }
        this.projectiles.splice(i, 1);
        continue;
      }

      for (const target of this.players) {
        if (this._friendly(target,proj.owner) || target.respawnTimer > 0) continue;
        const dist = Math.hypot(target.x - proj.x, target.y - proj.y);
        if (dist < target.el.radius + proj.radius) {
          if (proj.hitTargets?.has(target.id)) continue;
          if (target.reflectTime > 0) {
            proj.owner = target;
            proj.hitTargets = new Set();
            proj.elementId = target.el.id;
            proj.vx = -proj.vx * 1.15;
            proj.vy = -proj.vy * 1.15;
            proj.color = '#f0abfc';
            sound.shield();
            this._spawnFloatingText(target.x, target.y - 25, '반사!', '#f0abfc', 14);
            break;
          }

          if (target.invuln <= 0) {
            if (proj.pierce) (proj.hitTargets ??= new Set()).add(target.id);
            const d = Math.hypot(proj.vx, proj.vy) || 1;
            this._damagePlayer(target, proj.owner, proj.damage, (proj.vx / d) * 160, (proj.vy / d) * 160, proj.elementId);

            if (proj.applyBurn) {
              const mult = target.el.id === 'Ne' ? 0.5 : 1;
              target.burnTime = Math.max(target.burnTime, 2.8 * mult);
            }
            if (proj.applyCorrode) {
              const mult = target.el.id === 'Ne' ? 0.5 : 1;
              target.corrodeTime = Math.max(target.corrodeTime, 3.0 * mult);
            }

          }

          if (!proj.pierce) {
            this.projectiles.splice(i, 1);
          }
          break;
        }
      }

      // 공중 투사체 간 화학 반응 충돌!
      if (this.projectiles[i] === proj) {
        for (let j = i - 1; j >= 0; j--) {
          const other = this.projectiles[j];
          if (this._friendly(other.owner,proj.owner)) continue;
          const dist = Math.hypot(other.x - proj.x, other.y - proj.y);
          if (dist < proj.radius + other.radius + 4) {
            const reaction = getReactionBetween(proj.elementId, other.elementId);
            if (reaction) {
              const mx = (proj.x + other.x) / 2;
              const my = (proj.y + other.y) / 2;
              sound.reaction();
              this._spawnShockwave(mx, my, reaction.color, 90);
              this._spawnFloatingText(mx, my - 18, reaction.equation, reaction.color, 14);
              this.reactionLog.push(reaction);
              this.callbacks.onReaction?.(reaction);
              if (!other.pierce) this.projectiles.splice(j, 1);
              if (!proj.pierce) {
                const idx = this.projectiles.indexOf(proj);
                if (idx >= 0) this.projectiles.splice(idx, 1);
              }
              break;
            }
          }
        }
      }
    }
  }

  _checkAndTriggerReaction(target, attacker, incomingElementId) {
    if (target.respawnTimer > 0 || target.invuln > 0 || this._friendly(target,attacker)) return;
    if (target.lastTagElement && target.lastTagTimer > 0 && target.lastTagElement !== incomingElementId) {
      const reaction = getReactionBetween(target.lastTagElement, incomingElementId);
      if (reaction) {
        this._triggerReaction(reaction, target, attacker);
        if(attacker) { attacker.combos++; attacker.energy=Math.min(100,attacker.energy+10); this._spawnFloatingText(target.x,target.y-85,`COMBO ×${attacker.combos}`, '#fde047',20); }
        target.lastTagElement = null;
        target.lastTagTimer = 0;
        return;
      }
    }
    const bodyReaction = getReactionBetween(target.el.id, incomingElementId);
    if (bodyReaction && Math.random() < 0.45) {
      this._triggerReaction(bodyReaction, target, attacker);
      return;
    }
    target.lastTagElement = incomingElementId;
    target.lastTagTimer = attacker?.el.category === "halogen" ? 5 : 3.5;
  }

  _triggerReaction(reaction, target, attacker) {
    if(target.respawnTimer > 0 || target.invuln > 0 || this._friendly(target,attacker)) return;
    sound.reaction();
    sound.explosion();
    this.screenShake = 7;

    const debuffMult = target.el.category === 'noble' ? 0.5 : 1.0;

    if (reaction.bonusDamage) {
      this._applyDirectDamage(target, attacker, reaction.bonusDamage);
      this._spawnFloatingText(target.x, target.y - 36, `-${reaction.bonusDamage} 반응!`, reaction.color, 17);
    }
    if (reaction.status === 'crystallized') {
      target.stunTime = Math.max(target.stunTime, reaction.duration * debuffMult);
    } else if (reaction.status === 'rust') {
      target.rustTime = Math.max(target.rustTime, reaction.duration * debuffMult);
    } else if (reaction.status === 'corrode') {
      target.corrodeTime = Math.max(target.corrodeTime, reaction.duration * debuffMult);
    } else if (reaction.status === 'knockback' && attacker) {
      const dx = target.x - attacker.x;
      const dy = target.y - attacker.y;
      const d = Math.hypot(dx, dy) || 1;
      target.vx += (dx / d) * 440;
      target.vy += (dy / d) * 440;
    }

    this._spawnShockwave(target.x, target.y, reaction.color, 115);
    this._spawnFloatingText(target.x, target.y - 58, reaction.equation, reaction.color, 15);
    this.reactionLog.push(reaction);
    this.callbacks.onReaction?.(reaction);
  }

  _updateZones(dt) {
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      z.life -= dt;
      if (z.life <= 0) {
        this.zones.splice(i, 1);
        continue;
      }

      for (const target of this.players) {
        if (this._friendly(target,z.owner) || target.respawnTimer > 0) continue;
        const dx = z.x - target.x;
        const dy = z.y - target.y;
        const dist = Math.hypot(dx, dy);

        if (dist < z.radius + target.el.radius) {
          const mult = target.shieldTime > 0 ? 0.4 : 1;
          const dmg = z.damagePerSec * dt * mult;
          this._applyDirectDamage(target, z.owner, dmg);
          if(z.elementId && target.lastTagElement !== z.elementId) this._checkAndTriggerReaction(target,z.owner,z.elementId);
          z.owner.energy = Math.min(100, z.owner.energy + dmg * 0.7);

          if (z.applyBurn) target.burnTime = Math.max(target.burnTime, 1.0);
          if (z.applyCorrode) target.corrodeTime = Math.max(target.corrodeTime, 1.0);
          if (z.pullForce && dist > 10) {
            target.x += (dx / dist) * z.pullForce * dt;
            target.y += (dy / dist) * z.pullForce * dt;
          }
        }
      }
    }
  }

  _spawnOrb() {
    const types = ['H2O', 'E_MINUS', 'CATALYST'];
    const type = types[Math.floor(Math.random() * types.length)];
    for (let tries = 0; tries < 10; tries++) {
      const x = 110 + Math.random() * (this.arenaWidth - 220);
      const y = 80 + Math.random() * (this.arenaHeight - 160);
      if (!this._pointHitsWall(x, y, 20)) {
        this.orbs.push({ type, x, y, radius: 16, bob: Math.random() * Math.PI * 2 });
        return;
      }
    }
  }

  _updateOrbs(dt) {
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const orb = this.orbs[i];
      orb.bob += dt * 4;

      for (const p of this.players) {
        if (p.respawnTimer > 0) continue;
        if (Math.hypot(p.x - orb.x, p.y - orb.y) < p.el.radius + orb.radius) {
          this._collectOrb(p, orb);
          this.orbs.splice(i, 1);
          break;
        }
      }
    }
  }

  _collectOrb(p, orb) {
    p.pickups++;
    sound.pickup();
    if (orb.type === 'H2O') {
      const hasAlkali = p.el.category === 'alkali' || p.el2.category === 'alkali';
      if (hasAlkali) {
        const r = REACTIONS['Na+H2O'];
        this._spawnShockwave(p.x, p.y, '#f97316', 180);
        for (const other of this.players) {
          if (this._friendly(other,p) || other.respawnTimer > 0) continue;
          if (Math.hypot(other.x - p.x, other.y - p.y) < 180) {
            this._triggerReaction(r, other, p);
          }
        }
        p.energy = Math.min(100, p.energy + 25);
      } else {
        p.hp = Math.min(p.maxHp, p.hp + 24);
        this._spawnFloatingText(p.x, p.y - 24, '+24 HP (H₂O)', '#38bdf8', 14);
      }
    } else if (orb.type === 'E_MINUS') {
      p.energy = Math.min(100, p.energy + 28);
      this._spawnFloatingText(p.x, p.y - 24, '+28% e⁻', '#facc15', 14);
    } else if (orb.type === 'CATALYST') {
      p.catalystTime = 5.0;
      this._spawnFloatingText(p.x, p.y - 24, 'MnO₂ 촉매!', '#c084fc', 14);
    }
  }

  _applyDirectDamage(target, attacker, dmg) {
    if (target.respawnTimer > 0 || target.invuln > 0 || this._friendly(target,attacker)) return;
    if (attacker) target.lastAttacker = attacker;
    if (target.el.category === "transition" || target.el.category === "post_transition") dmg *= 0.92;
    const actual = Math.min(target.hp, Math.max(0,dmg));
    if (attacker && attacker !== target) attacker.damageDealt += actual;
    target.hp = Math.max(0, target.hp - dmg);
    if (target.hp <= 0) {
      this._handleKO(target, attacker || target.lastAttacker);
    }
  }

  _damagePlayer(target, attacker, rawDmg, kbX, kbY, elementId = null) {
    if (target.respawnTimer > 0 || target.invuln > 0 || this._friendly(target,attacker)) return;
    sound.hit();
    const shieldMult = target.shieldTime > 0 ? 0.4 : 1.0;
    const matchup = elementId ? getMatchup(elementId, target.el.id) : { mult: 1.0, label: '', color: '#ffffff' };
    const dmg = Math.max(1, Math.round(rawDmg * shieldMult * matchup.mult * (attacker?.el.category === "alkaline_earth" ? 1.08 : 1)));
    target.hitFlash = 0.16;
    target.impactAngle = Math.atan2(kbY, kbX);
    target.lastAttacker = attacker;

    const kbResist = (target.el.category === 'transition' || target.el.category === 'post_transition') ? 0.5 : 1.0;
    target.vx += kbX * kbResist;
    target.vy += kbY * kbResist;

    if (attacker) {
      attacker.energy = Math.min(100, attacker.energy + dmg * 0.55);
    }
    target.energy = Math.min(100, target.energy + dmg * 0.2);

    const dmgLabel = matchup.label ? `-${dmg} ${matchup.label}` : `-${dmg}`;
    this._spawnFloatingText(target.x, target.y - 26, dmgLabel, matchup.color, matchup.label ? 16 : 15);
    const strength = Math.min(1.8, 0.65 + dmg / 22);
    const color = elementId ? ELEMENTS[elementId]?.color : attacker?.el.color;
    this.screenShake = Math.max(this.screenShake, 3.5 * strength);
    this._impact(target.x, target.y, color || '#ffffff', strength, target.impactAngle);
    this._spawnShockwave(target.x, target.y, color || '#ffffff', 32 + strength * 23);

    this._applyDirectDamage(target, attacker, dmg);
    if(elementId && target.respawnTimer <= 0) this._checkAndTriggerReaction(target, attacker, elementId);
  }

  _handleKO(victim, killer) {
    victim.deaths += 1;
    victim.streak = 0;
    victim.respawnTimer = 3.0;
    sound.explosion();
    this.screenShake = 8;
    this._impact(victim.x, victim.y, victim.teamColor, 2.5);
    this._spawnVfxBurst(victim.x, victim.y, victim.teamColor, 'explosion');
    this._spawnShockwave(victim.x, victim.y, victim.teamColor, 115);
    if (killer && killer !== victim) {
      killer.kills += 1;
      killer.streak++;
      killer.bestStreak = Math.max(killer.bestStreak,killer.streak);
      if(killer.streak >= 2) this._spawnFloatingText(killer.x,killer.y-55, `${killer.streak} 연속 KO!`, "#fde047", 20);
      killer.energy = Math.min(100, killer.energy + 30);
      this._spawnFloatingText(victim.x, victim.y - 16, `💀 ${killer.name} KO!`, killer.teamColor, 18);
    } else {
      this._spawnFloatingText(victim.x, victim.y - 16, `💀 KO!`, '#e2e8f0', 18);
    }
  }

  _impact(x, y, color, strength, angle = null) {
    if (this.impactFlashes.length >= 48) this.impactFlashes.shift();
    this.impactFlashes.push({x, y, color, strength, life: 0.20, maxLife: 0.20, angle: angle ?? Math.random()*Math.PI*2});
    for (let i = 0; i < Math.ceil(12 * strength); i++) {
      this._spawnParticle(x, y, i % 3 === 0 ? '#ffffff' : color, 3 + Math.random()*3, 0.22 + Math.random()*0.25, i % 4 === 0 ? 'shard' : 'spark');
      const pt = this.particles[this.particles.length - 1];
      const a = angle === null ? Math.random()*Math.PI*2 : angle + (Math.random()-0.5)*2.8;
      const speed = (100 + Math.random()*260)*strength;
      pt.vx = Math.cos(a)*speed; pt.vy = Math.sin(a)*speed;
    }
  }

  _spawnParticle(x, y, color, size, life, shape = 'dot') {
    if (this.particles.length >= 850) this.particles.shift();
    const a = Math.random() * Math.PI * 2;
    const s = shape === 'smoke' ? 18 + Math.random() * 45 : 55 + Math.random() * 170;
    this.particles.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      color,
      size,
      life,
      maxLife: life,
      shape,
      rot: Math.random() * Math.PI * 2
    });
  }

  _spawnVfxBurst(x, y, color, kind = 'explosion') {
    if (kind === 'crystal') {
      this._spawnShockwave(x, y, '#ffffff', 85);
      for (let i = 0; i < 16; i++) {
        this._spawnParticle(x, y, i % 2 === 0 ? color : '#ffffff', 6, 0.55, 'shard');
      }
    } else {
      this._spawnShockwave(x, y, '#ffffff', 65);
      for (let i = 0; i < 14; i++) {
        this._spawnParticle(x, y, i % 3 === 0 ? '#ffffff' : color, 5, 0.45, 'spark');
      }
      for (let i = 0; i < 6; i++) {
        this._spawnParticle(x, y, color, 10, 0.55, 'smoke');
      }
    }
  }

  _spawnShockwave(x, y, color, maxRadius) {
    this.shockwaves.push({ x, y, color, radius: 12, maxRadius, life: 0.35, maxLife: 0.35 });
  }

  _spawnFloatingText(x, y, text, color, size = 15) {
    this.floatingTexts.push({ x, y, text, color, size, life: 1.0, maxLife: 1.0 });
  }

  _updateEffects(dt) {
    this.impactFlashes = this.impactFlashes.filter(f => (f.life -= dt) > 0);
    for (const p of this.players) p.firePose = Math.max(0, (p.firePose || 0) - dt);
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= Math.exp(-3 * dt);
      pt.vy *= Math.exp(-3 * dt);
      pt.life -= dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      sw.radius = 12 + (sw.maxRadius - 12) * (1 - sw.life / sw.maxLife);
      if (sw.life <= 0) this.shockwaves.splice(i, 1);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y -= 32 * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  _finishMatch() {
    this.stop();
    sound.victory();
    const sorted = [...this.players].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths || b.damageDealt - a.damageDealt || b.hp - a.hp);
    this.callbacks.onMatchEnd?.({
      teamScores: this.teamMode ? [0,1].map(t=>this.players.filter(p=>p.team===t).reduce((n,p)=>n+p.kills,0)) : null,
      rankings: sorted.map((p) => ({
        id: p.id,
        name: p.name,
        el1: p.el.symbol,
        el2: p.el2.symbol,
        formula: p.compound.formula,
        kills: p.kills,
        deaths: p.deaths,
        damageDealt: Math.round(p.damageDealt), pickups: p.pickups, bestStreak: p.bestStreak,
        combos:p.combos, color: p.teamColor
      })),
      reactionLog: this.reactionLog
    });
  }

  getHudSnapshot() {
    const topKills = Math.max(...this.players.map((p) => p.kills), 0);
    return {
      timer: Math.ceil(this.timer),
      mapId:this.mapId, teamScores:this.teamMode ? [0,1].map(t=>this.players.filter(p=>p.team===t).reduce((n,p)=>n+p.kills,0)) : null,
      overdrive: this.matchActive && this.timer <= 15,
      players: this.players.map((p) => ({
        id: p.id,
        index: p.index,
        name: p.name,
        teamColor: p.teamColor,
        el: p.el,
        el2: p.el2,
        compound: p.compound,
        hp: Math.ceil(p.hp),
        maxHp: p.maxHp,
        energy: Math.floor(p.energy),
        skillCd: Math.max(0, Number(p.skillCd.toFixed(1))),
        skillMaxCd: p.el2.skillCooldown,
        kills: p.kills,
        deaths: p.deaths,
        damageDealt: Math.round(p.damageDealt), pickups: p.pickups, bestStreak: p.bestStreak,
        isLeader: topKills > 0 && p.kills === topKills,
        dead: p.respawnTimer > 0,
        respawn: Math.ceil(p.respawnTimer),
        stunned: p.stunTime > 0,
        burning: p.burnTime > 0,
        corroding: p.corrodeTime > 0,
        rusted: p.rustTime > 0,
        shielded: p.shieldTime > 0 || p.reflectTime > 0,
        catalyst: p.catalystTime > 0
      }))
    };
  }

  render() {
    const ctx = this.ctx;
    ctx.save();

    ctx.fillStyle = '#090d1a';
    ctx.fillRect(0, 0, this.arenaWidth, this.arenaHeight);
    if (this.screenShake > 0 && !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      ctx.translate((Math.random() - 0.5) * this.screenShake * 2, (Math.random() - 0.5) * this.screenShake * 2);
    }

    ctx.fillStyle = '#090d1a';
    ctx.fillRect(0, 0, this.arenaWidth, this.arenaHeight);

    // 바닥 그리드
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.07)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= this.arenaWidth; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.arenaHeight);
      ctx.stroke();
    }
    for (let y = 0; y <= this.arenaHeight; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(this.arenaWidth, y);
      ctx.stroke();
    }

    // 은신 수풀/증기 구역
    for (const b of this.bushes) {
      ctx.fillStyle = 'rgba(45, 212, 191, 0.14)';
      ctx.strokeStyle = 'rgba(45, 212, 191, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 애니메이션 장판
    const now = performance.now();
    for (const z of this.zones) {
      ctx.fillStyle = z.color;
      ctx.strokeStyle = z.borderColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 회전하는 내부 파동 링
      const innerR = z.radius * (0.45 + 0.35 * ((Math.sin(now * 0.005) + 1) / 2));
      ctx.save();
      ctx.globalAlpha = 0.45;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.arc(z.x, z.y, innerR, now * 0.002, now * 0.002 + Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 오브
    for (const orb of this.orbs) {
      const oy = orb.y + Math.sin(orb.bob) * 4;
      const color = orb.type === 'E_MINUS' ? '#facc15' : orb.type === 'CATALYST' ? '#c084fc' : '#38bdf8';
      const label = orb.type === 'E_MINUS' ? 'e⁻' : orb.type === 'CATALYST' ? 'MnO₂' : 'H₂O';
      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(orb.x, oy, orb.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#090d1a';
      ctx.font = 'bold 11px "JetBrains Mono", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, orb.x, oy);
    }

    // 실험대 엄폐물 벽
    for (const w of this.walls) {
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2;
      ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.strokeRect(w.x, w.y, w.w, w.h);
    }

    for (const sw of this.shockwaves) {
      ctx.strokeStyle = sw.color;
      ctx.globalAlpha = Math.max(0, sw.life / sw.maxLife);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    for (const proj of this.projectiles) {
      this._renderProjectile(proj);
    }

    const topKills = Math.max(...this.players.map((p) => p.kills), 0);
    for (const p of this.players) {
      if (p.respawnTimer <= 0) {
        this._renderPlayer(p, topKills > 0 && p.kills === topKills);
      }
    }

    for (const f of this.impactFlashes) {
      const t = f.life / f.maxLife;
      const r = (22 + (1-t)*35)*f.strength;
      ctx.save(); ctx.translate(f.x,f.y); ctx.rotate(f.angle);
      const glow = ctx.createRadialGradient(0,0,0,0,0,r);
      glow.addColorStop(0, f.color); glow.addColorStop(1,'transparent');
      ctx.globalAlpha = t*0.48; ctx.fillStyle = glow;
      ctx.fillRect(-r,-r,r*2,r*2);
      ctx.globalAlpha = t*0.85; ctx.fillStyle = '#ffffff';
      for(let i=0;i<4;i++) { ctx.rotate(Math.PI/4); ctx.beginPath(); ctx.moveTo(-r,0); ctx.lineTo(0,-3*f.strength*t); ctx.lineTo(r,0); ctx.lineTo(0,3*f.strength*t); ctx.closePath(); ctx.fill(); }
      ctx.restore();
    }
    for (const pt of this.particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.save();
      ctx.globalAlpha = pt.shape === 'smoke' ? alpha * 0.42 : alpha;
      ctx.fillStyle = pt.color;
      ctx.translate(pt.x, pt.y);
      if (pt.shape === 'spark') {
        ctx.rotate(Math.atan2(pt.vy, pt.vx));
        ctx.fillRect(-pt.size * 4 * alpha, -1.5 * alpha, pt.size * 5 * alpha, 3 * alpha);
      } else if (pt.shape === 'shard') {
        ctx.rotate(pt.rot + (1 - alpha) * 4);
        ctx.beginPath();
        ctx.moveTo(0, -pt.size * 1.4);
        ctx.lineTo(pt.size * 0.8, 0);
        ctx.lineTo(0, pt.size * 1.4);
        ctx.lineTo(-pt.size * 0.8, 0);
        ctx.closePath();
        ctx.fill();
      } else if (pt.shape === 'smoke') {
        const rGrow = pt.size * (1 + (1 - alpha) * 1.4);
        ctx.beginPath();
        ctx.arc(0, 0, rGrow, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    for (const ft of this.floatingTexts) {
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.fillStyle = ft.color;
      ctx.font = `900 ${ft.size * (1 + 0.35 * Math.max(0, (ft.life - 0.8)/0.2))}px "Noto Sans KR", sans-serif`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = "#090d1a"; ctx.lineWidth = 4; ctx.lineJoin = "round";
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.globalAlpha = 1;
    }

    if (!this.matchActive && this.countdown > 0) {
      ctx.fillStyle = 'rgba(9, 13, 26, 0.45)';
      ctx.fillRect(0, 0, this.arenaWidth, this.arenaHeight);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 72px "Space Grotesk", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(Math.ceil(this.countdown)), this.arenaWidth / 2, this.arenaHeight / 2);
    }

    ctx.strokeStyle = this.timer <= 15 ? '#f43f5e' : '#1e293b';
    ctx.lineWidth = 4;
    ctx.strokeRect(12, 12, this.arenaWidth - 24, this.arenaHeight - 24);
    ctx.restore();
  }

  _renderProjectile(proj) {
    const ctx = this.ctx;
    const angle = Math.atan2(proj.vy, proj.vx);
    const id = proj.elementId;
    const cat = ELEMENTS[proj.elementId]?.category;
    ctx.save();
    ctx.translate(proj.x, proj.y);
    ctx.rotate(angle);
    const trail = ctx.createLinearGradient(-48,0,0,0);
    trail.addColorStop(0,'transparent'); trail.addColorStop(1,proj.color);
    ctx.fillStyle = trail; ctx.globalAlpha = 0.65;
    ctx.beginPath(); ctx.moveTo(-48,0); ctx.lineTo(0,-proj.radius*0.55); ctx.lineTo(0,proj.radius*0.55); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
    ctx.shadowColor = proj.color;
    ctx.shadowBlur = 14;

    if (cat === 'noble') {
      // 비활성 기체 관통 레이저 빔
      ctx.fillStyle = proj.color;
      ctx.fillRect(-16, -4, 32, 8);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-12, -1.8, 24, 3.6);
    } else if (cat === 'halogen') {
      // 할로젠 독침 다트
      ctx.fillStyle = proj.color;
      ctx.beginPath();
      ctx.moveTo(proj.radius + 6, 0);
      ctx.lineTo(-proj.radius, -proj.radius * 0.75);
      ctx.lineTo(-proj.radius * 0.4, 0);
      ctx.lineTo(-proj.radius, proj.radius * 0.75);
      ctx.closePath();
      ctx.fill();
    } else if (cat === 'transition' || cat === 'post_transition') {
      // 금속 회전 톱니 해머
      ctx.rotate(performance.now() * 0.015);
      ctx.fillStyle = proj.color;
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 * i) / 8;
        const rad = i % 2 === 0 ? proj.radius + 3 : proj.radius - 3;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (cat === 'alkali') {
      // 알칼리 금속 폭발 화염 슬래시
      ctx.fillStyle = proj.color;
      ctx.beginPath();
      ctx.arc(0, 0, proj.radius + 2, -0.9, 0.9);
      ctx.lineTo(-proj.radius * 0.5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(2, 0, proj.radius * 0.45, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // H, O: 혜성 꼬리가 달린 플라즈마/화염구
      ctx.fillStyle = proj.color;
      ctx.beginPath();
      ctx.moveTo(proj.radius, 0);
      ctx.lineTo(-proj.radius * 2.2, -proj.radius * 0.55);
      ctx.lineTo(-proj.radius * 1.5, 0);
      ctx.lineTo(-proj.radius * 2.2, proj.radius * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, proj.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(2, 0, proj.radius * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _renderPlayer(p, isLeader) {
    const ctx = this.ctx;
    const r = p.el.radius * (1 + 0.10 * (p.hitFlash / 0.16) - 0.07 * ((p.firePose || 0)/0.13));
    const now = performance.now();

    if(p.lastTagElement && p.lastTagTimer>0) { ctx.save(); ctx.fillStyle=ELEMENTS[p.lastTagElement]?.color || '#fff'; ctx.font='bold 13px sans-serif'; ctx.textAlign='center'; ctx.fillText('◇ '+p.lastTagElement+' '+p.lastTagTimer.toFixed(1),p.x,p.y+r+25); ctx.restore(); }
    // 궁극기 MAX 황금 펄스 링
    if (p.energy >= 100) {
      const pulse = 1 + Math.sin(now * 0.01) * 0.12;
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, (r + 12) * pulse, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 쉴드 / 반사
    if (p.shieldTime > 0 || p.reflectTime > 0) {
      ctx.strokeStyle = p.reflectTime > 0 ? '#f0abfc' : '#cbd5e1';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r + 9, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 보어 모형 전자 껍질 궤도 + 원자가 전자들
    const orbitR = r + 10;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, orbitR, 0, Math.PI * 2);
    ctx.stroke();

    const valence = p.el.valence || 1;
    for (let i = 0; i < valence; i++) {
      const a = now * 0.003 + (Math.PI * 2 * i) / valence;
      ctx.fillStyle = i === 0 ? p.el2.color : '#fde047';
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(a) * orbitR, p.y + Math.sin(a) * orbitR, i === 0 ? 4.5 : 2.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // 방향성 플라즈마 포구 (조준 방향)
    const aimAngle = Math.atan2(p.aimY, p.aimX);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(aimAngle);
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = p.teamColor;
    ctx.lineWidth = 2;
    ctx.fillRect(r - 4, -5, 13, 10);
    ctx.strokeRect(r - 4, -5, 13, 10);
    ctx.restore();

    // 플레이어 색상 링
    ctx.strokeStyle = p.teamColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r + 3, 0, Math.PI * 2);
    ctx.stroke();

    // 원소 본체 (금속은 8각형 코어, 나머지는 빛나는 구체)
    const grad = ctx.createRadialGradient(p.x - r * 0.3, p.y - r * 0.3, 4, p.x, p.y, r);
    grad.addColorStop(0, p.hitFlash > 0 ? '#ffffff' : p.el.bgGradient[1]);
    grad.addColorStop(1, p.hitFlash > 0 ? '#ffffff' : p.el.bgGradient[0]);

    ctx.fillStyle = grad;
    ctx.shadowColor = p.el.color;
    ctx.shadowBlur = p.energy >= 100 ? 22 : 12;
    ctx.beginPath();
    if (p.el.category === 'transition' || p.el.category === 'post_transition') {
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 * i) / 8 + Math.PI / 8;
        if (i === 0) ctx.moveTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r);
        else ctx.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r);
      }
      ctx.closePath();
    } else {
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.shadowBlur = 0;

    // 캐릭터 바이저(눈) - 조준 방향을 바라봄
    const eyeOffX = p.aimX * 4;
    const eyeOffY = p.aimY * 4 - 4;
    ctx.fillStyle = '#090d1a';
    ctx.fillRect(p.x + eyeOffX - 8, p.y + eyeOffY - 3, 16, 6);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(p.x + eyeOffX - 6, p.y + eyeOffY - 1.5, 4, 3);
    ctx.fillRect(p.x + eyeOffX + 2, p.y + eyeOffY - 1.5, 4, 3);

    if (p.stunTime > 0) {
      ctx.fillStyle = 'rgba(254, 240, 138, 0.5)';
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2;
      ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
      ctx.strokeRect(p.x - r, p.y - r, r * 2, r * 2);
    }

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${p.el.symbol}+${p.el2.symbol}`, p.x, p.y + 8);

    // 머리 위 체력바 & 이름
    const barW = 48;
    const barX = p.x - barW / 2;
    const barY = p.y - r - 20;
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(barX, barY, barW, 6);
    ctx.fillStyle = p.teamColor;
    ctx.fillRect(barX, barY, barW * Math.max(0, p.hp / p.maxHp), 6);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 11px "Noto Sans KR", sans-serif';
    ctx.fillText(`${isLeader ? '👑 ' : ''}${p.name}`, p.x, barY - 8);
  }
}
