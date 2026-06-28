export type FighterState = 'idle' | 'attack' | 'special' | 'hit' | 'block' | 'dead';

interface Fighter {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  dir: 1 | -1;
  state: FighterState;
  stateTimer: number;
  color: string;
  atkColor: string;
  name: string;
  phase: number;
}

interface Particle {
  x: number; y: number;
  vx: number; vy: number;
  life: number; maxLife: number;
  color: string; size: number;
}

interface FloatText {
  x: number; y: number; vy: number;
  text: string; color: string;
  life: number; maxLife: number;
  size: number;
}

export interface GameCallbacks {
  onGameOver: (winner: 'player' | 'enemy') => void;
  onMoveUsed: (name: string, damage: number) => void;
}

export class CombatGame {
  private ctx: CanvasRenderingContext2D;
  private W: number;
  private H: number;
  private player: Fighter;
  private enemy: Fighter;
  private particles: Particle[] = [];
  private floats: FloatText[] = [];
  private cb: GameCallbacks;
  private rafId = 0;
  private lastT = 0;
  private frame = 0;
  private enemyTimer = 0;
  private enemyInterval = 3000;
  private running = false;
  private screenShake = 0;

  constructor(canvas: HTMLCanvasElement, cb: GameCallbacks) {
    this.ctx = canvas.getContext('2d')!;
    this.W = canvas.width;
    this.H = canvas.height;
    this.cb = cb;

    const groundY = this.H * 0.72;
    this.player = {
      x: this.W * 0.22,
      y: groundY,
      hp: 100, maxHp: 100,
      dir: 1,
      state: 'idle', stateTimer: 0,
      color: '#4488ff', atkColor: '#88ccff',
      name: 'PLAYER', phase: 0,
    };
    this.enemy = {
      x: this.W * 0.78,
      y: groundY,
      hp: 100, maxHp: 100,
      dir: -1,
      state: 'idle', stateTimer: 0,
      color: '#ff3344', atkColor: '#ff8888',
      name: 'ENEMY', phase: Math.PI,
    };
  }

  start() {
    this.running = true;
    this.lastT = performance.now();
    this.loop(this.lastT);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.rafId);
  }

  reset() {
    this.player.hp = this.player.maxHp;
    this.player.state = 'idle';
    this.player.stateTimer = 0;
    this.enemy.hp = this.enemy.maxHp;
    this.enemy.state = 'idle';
    this.enemy.stateTimer = 0;
    this.particles = [];
    this.floats = [];
    this.enemyTimer = 0;
    this.running = true;
  }

  triggerMove(name: string, damage: number, color: string, type: string) {
    if (!this.running) return;
    if (this.player.state === 'dead' || this.enemy.state === 'dead') return;

    this.player.state = type === 'special' ? 'special' : 'attack';
    this.player.stateTimer = 700;
    this.player.atkColor = color;

    setTimeout(() => {
      if (!this.running) return;
      const actualDmg = damage + Math.floor(Math.random() * 5);
      this.enemy.hp = Math.max(0, this.enemy.hp - actualDmg);
      this.enemy.state = 'hit';
      this.enemy.stateTimer = 350;
      this.screenShake = 8;

      this.spawnHit(this.enemy.x, this.enemy.y - 70, color, 20);
      this.addFloat(this.enemy.x, this.enemy.y - 110, `-${actualDmg}`, color, 28);
      this.addFloat(this.player.x, this.player.y - 140, name.toUpperCase(), '#ffffff', 18);

      this.cb.onMoveUsed(name, actualDmg);

      if (this.enemy.hp <= 0) {
        this.enemy.state = 'dead';
        setTimeout(() => this.cb.onGameOver('player'), 1800);
      }
    }, 280);
  }

  private enemyAttack() {
    if (this.enemy.state === 'dead' || this.player.state === 'dead') return;
    this.enemy.state = 'attack';
    this.enemy.stateTimer = 700;

    const dmg = 6 + Math.floor(Math.random() * 14);
    setTimeout(() => {
      if (!this.running) return;
      this.player.hp = Math.max(0, this.player.hp - dmg);
      this.player.state = 'hit';
      this.player.stateTimer = 350;
      this.screenShake = 5;

      this.spawnHit(this.player.x, this.player.y - 70, '#ff3344', 12);
      this.addFloat(this.player.x, this.player.y - 110, `-${dmg}`, '#ff5566', 28);

      if (this.player.hp <= 0) {
        this.player.state = 'dead';
        setTimeout(() => this.cb.onGameOver('enemy'), 1800);
      }
    }, 280);
  }

  private spawnHit(x: number, y: number, color: string, count: number) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.3;
      const speed = 2 + Math.random() * 5;
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2,
        life: 500 + Math.random() * 300,
        maxLife: 800,
        color,
        size: 2 + Math.random() * 5,
      });
    }
  }

  private addFloat(x: number, y: number, text: string, color: string, size: number) {
    this.floats.push({ x, y, vy: -1.2, text, color, life: 1400, maxLife: 1400, size });
  }

  private loop(t: number) {
    if (!this.running) return;
    const dt = Math.min(t - this.lastT, 50);
    this.lastT = t;
    this.frame++;
    this.update(dt);
    this.draw();
    this.rafId = requestAnimationFrame(tt => this.loop(tt));
  }

  private update(dt: number) {
    for (const f of [this.player, this.enemy]) {
      f.phase += dt * 0.003;
      if (f.stateTimer > 0) {
        f.stateTimer -= dt;
        if (f.stateTimer <= 0 && f.state !== 'dead') f.state = 'idle';
      }
    }

    if (this.enemy.state === 'idle' && this.player.state !== 'dead') {
      this.enemyTimer += dt;
      if (this.enemyTimer >= this.enemyInterval) {
        this.enemyTimer = 0;
        this.enemyInterval = 2000 + Math.random() * 2500;
        this.enemyAttack();
      }
    }

    this.particles = this.particles.filter(p => {
      p.x += p.vx; p.y += p.vy; p.vy += 0.2;
      p.life -= dt;
      return p.life > 0;
    });

    this.floats = this.floats.filter(f => {
      f.y += f.vy; f.life -= dt;
      return f.life > 0;
    });

    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 0.04);
  }

  private draw() {
    const { ctx, W, H } = this;
    ctx.save();

    if (this.screenShake > 0) {
      const s = this.screenShake;
      ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    }

    // Background
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#06060f');
    grad.addColorStop(1, '#0f0818');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    const floorY = H * 0.72;

    // Glowing floor line
    ctx.shadowColor = '#4433ff';
    ctx.shadowBlur = 20;
    ctx.strokeStyle = '#3322cc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, floorY);
    ctx.lineTo(W, floorY);
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Floor perspective grid
    ctx.strokeStyle = '#1a1030';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 10; i++) {
      const x = (W / 10) * i;
      ctx.beginPath();
      ctx.moveTo(x, floorY);
      ctx.lineTo(W / 2 + (x - W / 2) * 0.1, H);
      ctx.stroke();
    }
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      const y = floorY + (H - floorY) * t;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    // Background glow orbs
    this.drawGlowOrb(W * 0.15, floorY - 10, 80, '#4488ff22');
    this.drawGlowOrb(W * 0.85, floorY - 10, 80, '#ff334422');

    // Draw fighters
    this.drawFighter(this.player);
    this.drawFighter(this.enemy);

    // Particles
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;

    // Floating texts
    ctx.textAlign = 'center';
    for (const ft of this.floats) {
      const alpha = Math.min(1, (ft.life / ft.maxLife) * 3);
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.fillStyle = ft.color;
      ctx.shadowColor = ft.color;
      ctx.shadowBlur = 10;
      ctx.font = `bold ${ft.size}px monospace`;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;

    // HUD
    this.drawHUD();
    ctx.restore();
  }

  private drawGlowOrb(x: number, y: number, r: number, color: string) {
    const { ctx } = this;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'transparent');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawFighter(f: Fighter) {
    const { ctx } = this;
    const bob = f.state === 'idle' ? Math.sin(f.phase) * 3 : 0;
    const isHit = f.state === 'hit';
    const isDead = f.state === 'dead';
    const isAtk = f.state === 'attack' || f.state === 'special';
    const isBlock = f.state === 'block';

    const shake = isHit ? (Math.random() - 0.5) * 10 : 0;

    ctx.save();
    ctx.translate(f.x + shake, f.y + bob);
    ctx.scale(f.dir, 1);

    if (isDead) {
      ctx.rotate(Math.PI / 2 * Math.min(1, 1 - f.stateTimer / 500));
      ctx.globalAlpha = 0.4;
    }

    if (isAtk) ctx.translate(20, 0);

    const col = isHit ? '#ffffff' : f.color;
    ctx.strokeStyle = col;
    ctx.fillStyle = col;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.shadowColor = isHit ? '#ffffff' : f.color;
    ctx.shadowBlur = isHit ? 20 : 8;

    const S = 1; // scale factor

    // Shadow on ground
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 12 * S, 22 * S, 7 * S, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = col;
    ctx.shadowColor = isHit ? '#ffffff' : f.color;
    ctx.shadowBlur = isHit ? 20 : 8;

    // Head
    ctx.beginPath();
    ctx.arc(0, -85 * S, 14 * S, 0, Math.PI * 2);
    ctx.fill();

    // Body
    ctx.beginPath();
    ctx.moveTo(0, -71 * S);
    ctx.lineTo(0, -22 * S);
    ctx.stroke();

    // Arm angles
    const armSwing = Math.sin(f.phase * 1.5) * 0.12;

    if (isBlock) {
      // Both arms crossed
      ctx.beginPath();
      ctx.moveTo(0, -58 * S);
      ctx.lineTo(-20 * S, -42 * S);
      ctx.moveTo(0, -58 * S);
      ctx.lineTo(20 * S, -42 * S);
      ctx.stroke();
    } else if (isAtk) {
      // Back arm
      ctx.beginPath();
      ctx.moveTo(0, -58 * S);
      ctx.lineTo(-18 * S, -40 * S);
      ctx.stroke();

      // Extended punch arm
      ctx.strokeStyle = f.atkColor;
      ctx.fillStyle = f.atkColor;
      ctx.lineWidth = 5;
      ctx.shadowColor = f.atkColor;
      ctx.shadowBlur = 20;
      ctx.beginPath();
      ctx.moveTo(0, -58 * S);
      ctx.lineTo(45 * S, -55 * S);
      ctx.stroke();

      // Fist / energy
      if (f.state === 'special') {
        ctx.beginPath();
        ctx.arc(45 * S, -55 * S, 14 * S, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(45 * S, -55 * S, 8 * S, 0, Math.PI * 2);
        ctx.fill();
      }

      // Attack burst ring
      const prog = Math.max(0, 1 - f.stateTimer / 700);
      if (prog < 0.6) {
        const r = prog * 60;
        ctx.globalAlpha = (0.6 - prog) * 1.5;
        ctx.beginPath();
        ctx.arc(45 * S, -55 * S, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      ctx.strokeStyle = col;
      ctx.fillStyle = col;
      ctx.lineWidth = 4;
      ctx.shadowColor = isHit ? '#ffffff' : f.color;
      ctx.shadowBlur = 8;
    } else {
      // Normal arms swinging
      ctx.beginPath();
      ctx.moveTo(0, -58 * S);
      ctx.lineTo(-18 * S, (-38 + armSwing * 15) * S);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -58 * S);
      ctx.lineTo(18 * S, (-38 - armSwing * 15) * S);
      ctx.stroke();
    }

    // Legs
    const legSwing = isDead ? 0 : Math.sin(f.phase * 1.5) * 0.18;
    ctx.strokeStyle = col;
    ctx.lineWidth = 4;

    ctx.beginPath();
    ctx.moveTo(0, -22 * S);
    ctx.lineTo(-12 * S + legSwing * 12, 12 * S);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, -22 * S);
    ctx.lineTo(12 * S - legSwing * 12, 12 * S);
    ctx.stroke();

    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
  }

  private drawHUD() {
    const { ctx, W } = this;
    const barW = Math.min(220, W * 0.28);
    const barH = 22;
    const barY = 18;

    this.drawBar(18, barY, barW, barH, this.player);
    this.drawBar(W - 18 - barW, barY, barW, barH, this.enemy);

    ctx.fillStyle = '#ffffff33';
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('VS', W / 2, barY + barH - 4);
  }

  private drawBar(x: number, y: number, w: number, h: number, f: Fighter) {
    const { ctx } = this;
    const pct = Math.max(0, f.hp / f.maxHp);
    const barCol = pct > 0.5 ? f.color : pct > 0.25 ? '#ffaa00' : '#ff2200';

    ctx.fillStyle = '#0a0a18';
    ctx.fillRect(x, y, w, h);

    ctx.fillStyle = barCol;
    ctx.shadowColor = barCol;
    ctx.shadowBlur = 8;
    ctx.fillRect(x, y, w * pct, h);
    ctx.shadowBlur = 0;

    ctx.strokeStyle = f.color + '88';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, h);

    ctx.fillStyle = '#ffffff';
    ctx.font = '11px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`${f.name}  ${Math.ceil(f.hp)}/${f.maxHp}`, x + 4, y + h - 5);
  }
}
