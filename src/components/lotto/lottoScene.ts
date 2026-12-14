/**
 * Сцена лототрона: объёмная физика шаров и отрисовка на canvas.
 *
 * Шары живут в 3D внутри сферы (x, y, z), камера смотрит чуть сверху:
 * дальние шары меньше и темнее, ближние перекрывают их. Цифра напечатана на шаре
 * дважды (с двух сторон), как на настоящих лотерейных шарах, и крутится вместе с ним.
 * Вытянутый шар поднимается по трубе из верхней точки сферы, проходит изгиб
 * и скатывается в жёлоб — там вытянутые шары и лежат рядком.
 */

/* ---------- Геометрия (логические px) ---------- */
export const S = 440;
export const H = 500;
export const CX = S / 2;
export const CY = 272;
export const R = 156;
export const BALL_R = 19;
export const STAR = 10;
const TAU = Math.PI * 2;
/** Наклон камеры (смотрим чуть сверху) */
const TILT = 0.2;
const COS_T = Math.cos(TILT);
const SIN_T = Math.sin(TILT);
/** Перспектива: чем больше, тем слабее */
const FOCAL = 1500;

/** Верхняя точка сферы на экране — туда входит труба */
const POLE_Y = CY - R * COS_T;
const BOTTOM_Y = CY + R * COS_T;
const TUBE_IN = BALL_R + 7;
const BEND_Y = 64;
const BEND_R = 24;
const RAIL_Y = BEND_Y - BEND_R;
const RAIL_X0 = CX + BEND_R;
const RAIL_END = S - 50;

export const DIGIT_COLORS = [
  '#f43f5e',
  '#fb8c1e',
  '#facc15',
  '#22c55e',
  '#0ea5e9',
  '#3b5bdb',
  '#8b5cf6',
  '#ec4899',
  '#14b8a6',
  '#84cc16',
  '#fbbf24',
];
/** Светлые шары — тёмная цифра, остальные — белая */
const DARK_TEXT = new Set([2, 9, 10]);

export type Ball = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  d: number;
  hidden: boolean;
  /** Куда смотрит одна из двух напечатанных цифр (вторая — с обратной стороны) */
  nx: number;
  ny: number;
  nz: number;
  tx: number;
  ty: number;
  tz: number;
  /** free — в сфере, tube — едет по трубе, rail — лежит в жёлобе */
  mode: 'free' | 'tube' | 'rail';
  /** Экранные координаты для трубы и жёлоба */
  sx: number;
  sy: number;
};

export type DrawState = {
  t0: number;
  dur: number;
  d: number;
  chosen: Ball | null;
  /** Место в жёлобе и сколько всего шаров в номере */
  slot: number;
  slots: number;
};

/** Доли времени шара: перемешивание → засасывание к горловине → труба и жёлоб */
export const MIX_END = 0.62;
export const SUCK_END = 0.76;

function gauss() {
  return (Math.random() + Math.random() + Math.random() - 1.5) * 2;
}

export function makeBall(d: number, x: number, y: number, z = 0): Ball {
  const a = Math.random() * TAU;
  const nz = 0.3 + Math.random() * 0.7;
  const s = Math.sqrt(1 - nz * nz);
  return {
    x,
    y,
    z,
    vx: 0,
    vy: 0,
    vz: 0,
    d,
    hidden: false,
    nx: Math.cos(a) * s,
    ny: Math.sin(a) * s,
    nz,
    tx: 0,
    ty: 0,
    tz: 0,
    mode: 'free',
    sx: 0,
    sy: 0,
  };
}

/** 30 шаров в чаше на дне, цифры вперемешку */
export function makeBalls(sets = 3): Ball[] {
  const digits = Array.from({ length: sets * 10 }, (_, i) => i % 10);
  for (let i = digits.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [digits[i], digits[j]] = [digits[j], digits[i]];
  }
  return digits.map((d) => {
    const a = Math.random() * TAU;
    const rho = Math.sqrt(Math.random()) * R * 0.62;
    return makeBall(d, CX + Math.cos(a) * rho, CY + R * 0.45 - Math.random() * R * 0.35, Math.sin(a) * rho);
  });
}

const insidePole = () => ({ x: CX, y: CY - (R - BALL_R - 4), z: 0 });

/** Шары из жёлоба — обратно в сферу (новый победитель) */
export function returnBalls(balls: Ball[]): Ball[] {
  const p = insidePole();
  const out = balls.filter((b) => b.d !== STAR);
  for (const b of out) {
    if (b.mode === 'free' && !b.hidden) continue;
    b.mode = 'free';
    b.hidden = false;
    b.x = p.x + (Math.random() - 0.5) * 8;
    b.y = p.y + 6;
    b.z = (Math.random() - 0.5) * 8;
    b.vx = (Math.random() - 0.5) * 240;
    b.vy = 260;
    b.vz = (Math.random() - 0.5) * 240;
  }
  return out;
}

/** Подбросить случайный шар (новый зритель в чате) */
export function kick(balls: Ball[], skip: Ball | null) {
  const pool = balls.filter((b) => b.mode === 'free' && !b.hidden && b !== skip);
  const b = pool[Math.floor(Math.random() * pool.length)];
  if (!b) return;
  b.vy -= 520 + Math.random() * 320;
  b.vx += (Math.random() - 0.5) * 360;
  b.vz += (Math.random() - 0.5) * 360;
}

/** Шар нужной цифры поближе к горловине (если такого нет — добавим) */
export function pickBall(balls: Ball[], d: number): Ball {
  const p = insidePole();
  const pool = balls.filter((b) => b.mode === 'free' && !b.hidden && b.d === d);
  pool.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y, a.z - p.z) - Math.hypot(b.x - p.x, b.y - p.y, b.z - p.z));
  if (pool[0]) return pool[0];
  const ball = makeBall(d, CX, CY, 0);
  balls.push(ball);
  return ball;
}

/* ---------- Путь по трубе и жёлобу (экранные координаты) ---------- */

function pathAt(dist: number, endX: number): { x: number; y: number } {
  const startY = POLE_Y + TUBE_IN;
  const l1 = startY - BEND_Y;
  const l2 = (Math.PI / 2) * BEND_R;
  if (dist <= l1) return { x: CX, y: startY - dist };
  if (dist <= l1 + l2) {
    const a = Math.PI + (dist - l1) / BEND_R;
    return { x: CX + BEND_R + Math.cos(a) * BEND_R, y: BEND_Y + Math.sin(a) * BEND_R };
  }
  return { x: Math.min(endX, RAIL_X0 + (dist - l1 - l2)), y: RAIL_Y };
}

function pathLength(endX: number) {
  return POLE_Y + TUBE_IN - BEND_Y + (Math.PI / 2) * BEND_R + (endX - RAIL_X0);
}

/** Открытый конец жёлоба — отсюда шар вылетает в свою ячейку */
export const EXIT_X = RAIL_END + BALL_R + 2;
export const EXIT_Y = RAIL_Y;

/* ---------- Физика ---------- */

function rotate(b: Ball, ax: number, ay: number, az: number, ang: number) {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const dot = ax * b.nx + ay * b.ny + az * b.nz;
  const cx = ay * b.nz - az * b.ny;
  const cy = az * b.nx - ax * b.nz;
  const cz = ax * b.ny - ay * b.nx;
  const x = b.nx * c + cx * s + ax * dot * (1 - c);
  const y = b.ny * c + cy * s + ay * dot * (1 - c);
  const z = b.nz * c + cz * s + az * dot * (1 - c);
  const len = Math.hypot(x, y, z) || 1;
  b.nx = x / len;
  b.ny = y / len;
  b.nz = z / len;
}

/** Шар катится: ось вращения перпендикулярна скорости */
function roll(b: Ball, vx: number, vy: number, vz: number, dt: number) {
  const sp = Math.hypot(vx, vy, vz);
  if (sp < 4) return;
  // ω ~ (контакт снизу/сзади) × v
  let ax = -vy - vz * 0.6;
  let ay = vx;
  let az = vx * 0.6;
  const len = Math.hypot(ax, ay, az);
  if (len < 1e-6) return;
  ax /= len;
  ay /= len;
  az /= len;
  rotate(b, ax, ay, az, (sp * dt) / BALL_R);
}

/** Шаг физики. Возвращает число сильных столкновений (для звука). */
export function stepPhysics(balls: Ball[], dt: number, now: number, wind: number, draw: DrawState | null): number {
  const u = draw ? (now - draw.t0) / draw.dur : 0;
  const w = Math.min(1.3, wind);
  const lim = R - BALL_R - 2;
  const pole = insidePole();
  const lifted = (b: Ball) => !!draw && b === draw.chosen && u >= MIX_END;

  for (const b of balls) {
    if (b.hidden || b.mode === 'rail') continue;

    if (lifted(b)) {
      if (u < SUCK_END) {
        // Засасывает к горловине
        b.vx += (pole.x - b.x) * 75 * dt;
        b.vy += (pole.y - b.y) * 75 * dt;
        b.vz += (pole.z - b.z) * 75 * dt;
        b.vx *= 1 - 7 * dt;
        b.vy *= 1 - 7 * dt;
        b.vz *= 1 - 7 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.z += b.vz * dt;
        roll(b, b.vx, b.vy, b.vz, dt);
      } else {
        // Труба → изгиб → жёлоб
        const end = EXIT_X;
        const p = Math.min(1, (u - SUCK_END) / (1 - SUCK_END));
        const e = p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;
        const pos = pathAt(e * pathLength(end), end);
        const dx = pos.x - (b.mode === 'tube' ? b.sx : pos.x);
        const dy = pos.y - (b.mode === 'tube' ? b.sy : pos.y);
        b.mode = 'tube';
        b.sx = pos.x;
        b.sy = pos.y;
        if (dt > 0) roll(b, dx / dt, dy / dt, 0, dt);
        // К выходу шар поворачивается цифрой к зрителю
        const f = Math.min(1, Math.max(0, (p - 0.55) / 0.45)) * 0.25;
        if (f > 0) {
          const nx = b.nx * (1 - f);
          const ny = b.ny * (1 - f);
          const nz = Math.abs(b.nz) * (1 - f) + f;
          const len = Math.hypot(nx, ny, nz) || 1;
          b.nx = nx / len;
          b.ny = ny / len;
          b.nz = nz / len;
        }
      }
      continue;
    }

    const dx0 = b.x - CX;
    const dy0 = b.y - CY;
    // Поддув из сопла на дне: шары поднимаются по оси и падают у стенок
    const rho = Math.hypot(dx0, b.z);
    const jet = Math.exp(-((rho / (R * 0.42)) ** 2));
    const low = Math.max(0, Math.min(1, (dy0 + R * 0.35) / (R * 1.2) + 0.35));
    b.tx += (-b.tx * 2.6 + gauss() * 9) * dt;
    b.ty += (-b.ty * 2.6 + gauss() * 9) * dt;
    b.tz += (-b.tz * 2.6 + gauss() * 9) * dt;
    b.vx += b.tx * w * 820 * dt;
    b.vz += b.tz * w * 820 * dt;
    b.vy += (1500 - w * 4300 * jet * low + b.ty * w * 640) * dt;
    const damp = 1 - (0.4 + (1 - Math.min(1, w)) * 1.4) * dt;
    b.vx *= damp;
    b.vy *= damp;
    b.vz *= damp;
    const sp = Math.hypot(b.vx, b.vy, b.vz);
    if (sp > 1500) {
      b.vx *= 1500 / sp;
      b.vy *= 1500 / sp;
      b.vz *= 1500 / sp;
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;

    const dx = b.x - CX;
    const dy = b.y - CY;
    const dist = Math.hypot(dx, dy, b.z) || 1;
    if (dist > lim) {
      const nx = dx / dist;
      const ny = dy / dist;
      const nz = b.z / dist;
      b.x = CX + nx * lim;
      b.y = CY + ny * lim;
      b.z = nz * lim;
      const vn = b.vx * nx + b.vy * ny + b.vz * nz;
      if (vn > 0) {
        const e = 0.3 + 0.45 * Math.min(1, w);
        b.vx = (b.vx - (1 + e) * vn * nx) * 0.96;
        b.vy = (b.vy - (1 + e) * vn * ny) * 0.96;
        b.vz = (b.vz - (1 + e) * vn * nz) * 0.96;
      }
    }
    roll(b, b.vx, b.vy, b.vz, dt);
  }

  // Столкновения в объёме: несколько проходов, чтобы чаша в покое не дрожала
  let hits = 0;
  const min = BALL_R * 2;
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < balls.length; i++) {
      const a = balls[i];
      if (a.hidden || a.mode !== 'free' || lifted(a)) continue;
      for (let j = i + 1; j < balls.length; j++) {
        const b = balls[j];
        if (b.hidden || b.mode !== 'free' || lifted(b)) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dz = b.z - a.z;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= min * min || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const ny = dy / d;
        const nz = dz / d;
        const push = (min - d) / 2;
        a.x -= nx * push;
        a.y -= ny * push;
        a.z -= nz * push;
        b.x += nx * push;
        b.y += ny * push;
        b.z += nz * push;
        if (pass > 0) continue;
        const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny + (b.vz - a.vz) * nz;
        if (rel < 0) {
          const imp = -0.88 * rel;
          a.vx -= imp * nx;
          a.vy -= imp * ny;
          a.vz -= imp * nz;
          b.vx += imp * nx;
          b.vy += imp * ny;
          b.vz += imp * nz;
          if (-rel > 380) hits++;
        }
      }
    }
  }
  return hits;
}

/* ---------- Отрисовка ---------- */

function mix(hex: string, to: number, f: number) {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (to - v) * f));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

function layer(k: number, w = S, h = H) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * k);
  c.height = Math.ceil(h * k);
  const g = c.getContext('2d')!;
  g.scale(k, k);
  return { c, g };
}

function chrome(g: CanvasRenderingContext2D, x0: number, x1: number) {
  const gr = g.createLinearGradient(x0, 0, x1, 0);
  gr.addColorStop(0, '#15171d');
  gr.addColorStop(0.22, '#8d94a3');
  gr.addColorStop(0.36, '#eef1f6');
  gr.addColorStop(0.52, '#6a7180');
  gr.addColorStop(0.78, '#b4bac6');
  gr.addColorStop(1, '#14161c');
  return gr;
}

/** Экранная позиция шара в сфере: наклон камеры + лёгкая перспектива */
function project(b: Ball) {
  const dx = b.x - CX;
  const dy = b.y - CY;
  const depth = b.z * COS_T - dy * SIN_T;
  const s = FOCAL / (FOCAL - depth);
  return { x: CX + dx * s, y: CY + (dy * COS_T + b.z * SIN_T) * s, s, depth };
}

function tubePath(g: CanvasRenderingContext2D) {
  g.beginPath();
  g.moveTo(CX, POLE_Y + 6);
  g.lineTo(CX, BEND_Y);
  g.arc(CX + BEND_R, BEND_Y, BEND_R, Math.PI, Math.PI * 1.5);
  g.lineTo(RAIL_END + BALL_R + 4, RAIL_Y);
}

export class LottoRenderer {
  private ctx: CanvasRenderingContext2D;
  private k = 1;
  private base: HTMLCanvasElement[] = [];
  private gloss: HTMLCanvasElement | null = null;
  private back: HTMLCanvasElement | null = null;
  private front: HTMLCanvasElement | null = null;
  private tube: HTMLCanvasElement | null = null;
  private air = Array.from({ length: 26 }, () => ({ x: CX + (Math.random() - 0.5) * 60, y: BOTTOM_Y - Math.random() * R, s: 0.5 + Math.random() }));

  constructor(
    private canvas: HTMLCanvasElement,
    private accent: string,
  ) {
    this.ctx = canvas.getContext('2d')!;
  }

  resize(cssWidth: number) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.k = (Math.max(120, cssWidth) / S) * dpr;
    this.canvas.width = Math.round(S * this.k);
    this.canvas.height = Math.round(H * this.k);
    this.build();
  }

  /** Перерисовать слои (после загрузки шрифта или смены размера) */
  build() {
    // Шары рисуем с запасом по разрешению — ближние в перспективе крупнее
    const k = this.k * 1.2;
    const r = BALL_R;
    const size = r * 2 + 4;
    const o = r + 2;
    this.base = DIGIT_COLORS.map((color) => {
      const { c, g } = layer(k, size, size);
      const gr = g.createRadialGradient(o - r * 0.34, o - r * 0.4, r * 0.05, o, o, r);
      gr.addColorStop(0, mix(color, 255, 0.6));
      gr.addColorStop(0.3, mix(color, 255, 0.12));
      gr.addColorStop(0.75, color);
      gr.addColorStop(1, mix(color, 0, 0.55));
      g.fillStyle = gr;
      g.beginPath();
      g.arc(o, o, r, 0, TAU);
      g.fill();
      return c;
    });
    {
      const { c, g } = layer(k, size, size);
      // Мягкая тень по краю (ложится и на цифру)
      const sh = g.createRadialGradient(o - r * 0.25, o - r * 0.3, r * 0.3, o, o, r * 1.02);
      sh.addColorStop(0, 'rgba(0,0,0,0)');
      sh.addColorStop(0.7, 'rgba(0,0,0,0.05)');
      sh.addColorStop(1, 'rgba(0,0,0,0.5)');
      g.fillStyle = sh;
      g.beginPath();
      g.arc(o, o, r, 0, TAU);
      g.fill();
      // Глянцевый блик-«окно»
      g.save();
      g.translate(o - r * 0.36, o - r * 0.46);
      g.rotate(-0.55);
      g.scale(1, 0.55);
      const sp = g.createRadialGradient(0, 0, 0, 0, 0, r * 0.46);
      sp.addColorStop(0, 'rgba(255,255,255,0.95)');
      sp.addColorStop(0.45, 'rgba(255,255,255,0.4)');
      sp.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = sp;
      g.beginPath();
      g.arc(0, 0, r * 0.46, 0, TAU);
      g.fill();
      g.restore();
      // Отражённый свет снизу
      const rim = g.createRadialGradient(o + r * 0.2, o + r * 0.75, 0, o + r * 0.2, o + r * 0.75, r * 0.5);
      rim.addColorStop(0, 'rgba(255,255,255,0.22)');
      rim.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = rim;
      g.beginPath();
      g.arc(o, o, r, 0, TAU);
      g.fill();
      this.gloss = c;
    }
    this.back = this.buildBack(this.k);
    this.front = this.buildFront(this.k);
    this.tube = this.buildTube(this.k);
  }

  private buildBack(k: number) {
    const { c, g } = layer(k);
    // Тень на полу
    const fl = g.createRadialGradient(CX, H - 16, 10, CX, H - 16, 180);
    fl.addColorStop(0, 'rgba(0,0,0,0.7)');
    fl.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = fl;
    g.fillRect(0, H - 64, S, 64);

    // Пьедестал
    const top = BOTTOM_Y - 8;
    g.beginPath();
    g.moveTo(CX - 46, top);
    g.lineTo(CX + 46, top);
    g.lineTo(CX + 96, H - 30);
    g.lineTo(CX - 96, H - 30);
    g.closePath();
    const ped = g.createLinearGradient(CX - 96, 0, CX + 96, 0);
    ped.addColorStop(0, '#0a0b0f');
    ped.addColorStop(0.3, '#383d4a');
    ped.addColorStop(0.46, '#565c6b');
    ped.addColorStop(0.62, '#1f232c');
    ped.addColorStop(1, '#08090c');
    g.fillStyle = ped;
    g.fill();
    g.fillStyle = chrome(g, CX - 124, CX + 124);
    g.beginPath();
    g.ellipse(CX, H - 26, 124, 12, 0, 0, TAU);
    g.fill();
    g.fillStyle = '#0c0d11';
    g.beginPath();
    g.ellipse(CX, H - 30, 118, 9, 0, 0, TAU);
    g.fill();
    g.save();
    g.shadowColor = `rgba(${this.accent}, 1)`;
    g.shadowBlur = 14;
    g.strokeStyle = `rgba(${this.accent}, 0.95)`;
    g.lineWidth = 2.5;
    g.beginPath();
    g.ellipse(CX, H - 30, 112, 7.5, 0, 0, Math.PI);
    g.stroke();
    g.restore();

    // Задняя стенка стекла
    const bk = g.createRadialGradient(CX, CY + 20, R * 0.1, CX, CY, R);
    bk.addColorStop(0, 'rgba(8,10,16,0.6)');
    bk.addColorStop(0.8, 'rgba(16,19,28,0.45)');
    bk.addColorStop(1, 'rgba(255,255,255,0.08)');
    g.fillStyle = bk;
    g.beginPath();
    g.arc(CX, CY, R, 0, TAU);
    g.fill();

    // Задняя половина экваториального пояса (за шарами)
    g.strokeStyle = 'rgba(160,168,182,0.35)';
    g.lineWidth = 3;
    g.beginPath();
    g.ellipse(CX, CY, R, R * SIN_T, 0, Math.PI, TAU);
    g.stroke();

    // Сопло поддува на дне
    const ny = BOTTOM_Y - 10;
    g.fillStyle = chrome(g, CX - 30, CX + 30);
    g.beginPath();
    g.ellipse(CX, ny, 30, 9, 0, 0, TAU);
    g.fill();
    g.fillStyle = '#0b0c10';
    for (let i = -2; i <= 2; i++) {
      g.beginPath();
      g.ellipse(CX + i * 9, ny - 1, 2.4, 1.2, 0, 0, TAU);
      g.fill();
    }
    const glow = g.createRadialGradient(CX, ny - 4, 2, CX, ny - 4, 60);
    glow.addColorStop(0, `rgba(${this.accent}, 0.3)`);
    glow.addColorStop(1, `rgba(${this.accent}, 0)`);
    g.fillStyle = glow;
    g.beginPath();
    g.ellipse(CX, ny - 8, 60, 26, 0, 0, TAU);
    g.fill();
    return c;
  }

  private buildFront(k: number) {
    const { c, g } = layer(k);
    // Френель: к краю стекло светлее
    const fr = g.createRadialGradient(CX, CY, R * 0.72, CX, CY, R);
    fr.addColorStop(0, 'rgba(255,255,255,0)');
    fr.addColorStop(1, 'rgba(255,255,255,0.16)');
    g.fillStyle = fr;
    g.beginPath();
    g.arc(CX, CY, R, 0, TAU);
    g.fill();
    // Толщина стекла: две окружности
    g.strokeStyle = 'rgba(255,255,255,0.34)';
    g.lineWidth = 1.4;
    g.beginPath();
    g.arc(CX, CY, R, 0, TAU);
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.08)';
    g.lineWidth = 1;
    g.beginPath();
    g.arc(CX, CY, R - 4, 0, TAU);
    g.stroke();

    // Отражение «окна» слева и блик
    g.lineCap = 'round';
    const refl = g.createLinearGradient(CX - R, CY - R, CX - R * 0.3, CY + R * 0.2);
    refl.addColorStop(0, 'rgba(255,255,255,0)');
    refl.addColorStop(0.4, 'rgba(255,255,255,0.42)');
    refl.addColorStop(1, 'rgba(255,255,255,0)');
    g.strokeStyle = refl;
    g.lineWidth = 12;
    g.beginPath();
    g.arc(CX, CY, R - 16, Math.PI * 1.02, Math.PI * 1.36);
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.18)';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(CX, CY, R - 32, Math.PI * 1.08, Math.PI * 1.26);
    g.stroke();
    const spot = g.createRadialGradient(CX - R * 0.42, CY - R * 0.6, 0, CX - R * 0.42, CY - R * 0.6, 12);
    spot.addColorStop(0, 'rgba(255,255,255,0.8)');
    spot.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = spot;
    g.beginPath();
    g.arc(CX - R * 0.42, CY - R * 0.6, 12, 0, TAU);
    g.fill();
    g.strokeStyle = `rgba(${this.accent}, 0.35)`;
    g.lineWidth = 4;
    g.beginPath();
    g.arc(CX, CY, R - 7, Math.PI * 0.1, Math.PI * 0.38);
    g.stroke();

    // Передняя половина экваториального пояса — хром с болтами
    g.strokeStyle = chrome(g, CX - R, CX + R);
    g.lineWidth = 6;
    g.beginPath();
    g.ellipse(CX, CY, R + 1, R * SIN_T + 1, 0, 0, Math.PI);
    g.stroke();
    g.fillStyle = '#e9edf3';
    for (let i = 1; i < 12; i++) {
      const a = (i / 12) * Math.PI;
      g.beginPath();
      g.arc(CX + Math.cos(a) * (R + 1), CY + Math.sin(a) * (R * SIN_T + 1), 1.4, 0, TAU);
      g.fill();
    }

    // Нижний воротник — сфера стоит на пьедестале
    g.fillStyle = chrome(g, CX - 46, CX + 46);
    g.beginPath();
    g.ellipse(CX, BOTTOM_Y + 2, 46, 9, 0, 0, TAU);
    g.fill();
    return c;
  }

  private buildTube(k: number) {
    const { c, g } = layer(k);
    const w = BALL_R * 2 + 8;
    g.lineCap = 'butt';
    g.lineJoin = 'round';
    // Контур стеклянной трубы: широкая линия минус внутренняя
    tubePath(g);
    g.strokeStyle = 'rgba(255,255,255,0.3)';
    g.lineWidth = w + 3;
    g.stroke();
    g.globalCompositeOperation = 'destination-out';
    g.lineWidth = w;
    g.stroke();
    g.globalCompositeOperation = 'source-over';
    g.strokeStyle = 'rgba(255,255,255,0.05)';
    g.lineWidth = w;
    g.stroke();
    // Блик вдоль трубы
    g.strokeStyle = 'rgba(255,255,255,0.28)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(CX - w / 2 + 5, POLE_Y + 2);
    g.lineTo(CX - w / 2 + 5, BEND_Y);
    g.arc(CX + BEND_R, BEND_Y, BEND_R + w / 2 - 5, Math.PI, Math.PI * 1.5);
    g.lineTo(RAIL_END, RAIL_Y - w / 2 + 5);
    g.stroke();
    // Открытый конец жёлоба: хромированное кольцо
    g.fillStyle = chrome(g, RAIL_END + BALL_R - 2, RAIL_END + BALL_R + 10);
    g.beginPath();
    g.ellipse(RAIL_END + BALL_R + 4, RAIL_Y, 5, w / 2 + 3, 0, 0, TAU);
    g.fill();
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.beginPath();
    g.ellipse(RAIL_END + BALL_R + 5, RAIL_Y, 2.5, w / 2 - 2, 0, 0, TAU);
    g.fill();
    // Воротник в верхней точке сферы
    g.fillStyle = chrome(g, CX - w / 2 - 12, CX + w / 2 + 12);
    g.beginPath();
    g.ellipse(CX, POLE_Y + 4, w / 2 + 12, 7, 0, 0, TAU);
    g.fill();
    g.fillStyle = 'rgba(0,0,0,0.5)';
    g.beginPath();
    g.ellipse(CX, POLE_Y + 3, w / 2 - 1, 3.5, 0, 0, TAU);
    g.fill();
    // Хомуты на трубе
    for (const y of [POLE_Y - 26, BEND_Y + 8]) {
      g.fillStyle = chrome(g, CX - w / 2 - 3, CX + w / 2 + 3);
      g.fillRect(CX - w / 2 - 3, y, w + 6, 5);
    }
    return c;
  }

  private drawBall(g: CanvasRenderingContext2D, b: Ball, x: number, y: number, s: number, shade: number, tilt: boolean) {
    const r = BALL_R * s;
    g.drawImage(this.base[b.d], x - r - 2 * s, y - r - 2 * s, r * 2 + 4 * s, r * 2 + 4 * s);

    // Цифра напечатана дважды: показываем ту сторону, что к камере
    let ny = b.ny;
    let nz = b.nz;
    if (tilt) {
      ny = b.ny * COS_T + b.nz * SIN_T;
      nz = b.nz * COS_T - b.ny * SIN_T;
    }
    let nx = b.nx;
    if (nz < 0) {
      nx = -nx;
      ny = -ny;
      nz = -nz;
    }
    if (nz > 0.05) {
      const len = Math.hypot(nx, ny);
      const ux = len > 1e-4 ? nx / len : 0;
      const uy = len > 1e-4 ? ny / len : 0;
      const m = nz - 1;
      g.save();
      g.beginPath();
      g.arc(x, y, r - 0.5, 0, TAU);
      g.clip();
      g.translate(x + nx * r * 0.88, y + ny * r * 0.88);
      g.transform(1 + m * ux * ux, m * ux * uy, m * ux * uy, 1 + m * uy * uy, 0, 0);
      g.globalAlpha = Math.min(1, nz * 1.7);
      const dark = DARK_TEXT.has(b.d);
      g.font = `700 ${(r * (b.d === STAR ? 1 : 1.18)).toFixed(1)}px Oswald, "Arial Narrow", sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const label = b.d === STAR ? '★' : String(b.d);
      g.lineWidth = r * 0.12;
      g.strokeStyle = dark ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.35)';
      g.strokeText(label, 0, r * 0.04);
      g.fillStyle = dark ? '#1a1b22' : '#ffffff';
      g.fillText(label, 0, r * 0.04);
      if (b.d === 6 || b.d === 9) {
        g.fillRect(-r * 0.22, r * 0.52, r * 0.44, r * 0.1);
      }
      g.restore();
    }
    if (this.gloss) g.drawImage(this.gloss, x - r - 2 * s, y - r - 2 * s, r * 2 + 4 * s, r * 2 + 4 * s);
    if (shade > 0.01) {
      g.fillStyle = `rgba(4,5,9,${shade.toFixed(3)})`;
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
    }
  }

  render(balls: Ball[], draw: DrawState | null, now: number, dt: number, wind: number, energy: number, armed: boolean) {
    const g = this.ctx;
    g.setTransform(this.k, 0, 0, this.k, 0, 0);
    g.clearRect(0, 0, S, H);

    // Свет за машиной — ярче, когда чат разгоняет
    const glow = g.createRadialGradient(CX, CY, R * 0.3, CX, CY, R * 1.4);
    glow.addColorStop(0, `rgba(${this.accent}, ${0.07 + energy * 0.26 + Math.min(1, wind) * 0.06})`);
    glow.addColorStop(1, `rgba(${this.accent}, 0)`);
    g.fillStyle = glow;
    g.fillRect(0, 0, S, H);

    if (this.back) g.drawImage(this.back, 0, 0, S, H);

    // Поток воздуха из сопла
    if (wind > 0.25) {
      g.fillStyle = `rgba(255,255,255,${Math.min(0.24, wind * 0.18)})`;
      for (const p of this.air) {
        p.y -= (140 + wind * 560) * p.s * dt;
        p.x += (Math.random() - 0.5) * 30 * dt;
        if (p.y < CY - R * 0.5) {
          p.y = BOTTOM_Y - 14;
          p.x = CX + (Math.random() - 0.5) * 50;
        }
        g.fillRect(p.x, p.y, 1.3, 7 * p.s);
      }
    }

    // Шары в сфере: дальние раньше
    const chosen = draw?.chosen ?? null;
    const inside = balls
      .filter((b) => !b.hidden && b.mode === 'free')
      .map((b) => ({ b, p: project(b) }))
      .sort((a, b) => a.p.depth - b.p.depth);
    for (const { b, p } of inside) {
      if (b === chosen) {
        const halo = g.createRadialGradient(p.x, p.y, BALL_R * 0.5, p.x, p.y, BALL_R * 2.8);
        halo.addColorStop(0, 'rgba(255, 226, 150, 0.7)');
        halo.addColorStop(1, 'rgba(255, 226, 150, 0)');
        g.fillStyle = halo;
        g.beginPath();
        g.arc(p.x, p.y, BALL_R * 2.8, 0, TAU);
        g.fill();
      }
      const shade = b === chosen ? 0 : Math.max(0, 0.42 * (1 - (p.depth / R + 1) / 2) - 0.04);
      this.drawBall(g, b, p.x, p.y, p.s, shade, true);
    }

    if (this.front) g.drawImage(this.front, 0, 0, S, H);

    // Шары в трубе и в жёлобе
    for (const b of balls) {
      if (b.hidden || (b.mode !== 'tube' && b.mode !== 'rail')) continue;
      if (b.mode === 'tube') {
        const halo = g.createRadialGradient(b.sx, b.sy, BALL_R * 0.5, b.sx, b.sy, BALL_R * 2.4);
        halo.addColorStop(0, 'rgba(255, 226, 150, 0.55)');
        halo.addColorStop(1, 'rgba(255, 226, 150, 0)');
        g.fillStyle = halo;
        g.beginPath();
        g.arc(b.sx, b.sy, BALL_R * 2.4, 0, TAU);
        g.fill();
      }
      this.drawBall(g, b, b.sx, b.sy, 1, 0, false);
    }

    if (this.tube) g.drawImage(this.tube, 0, 0, S, H);

    // Горловина подсвечивается, когда можно тянуть шар
    if (armed) {
      const pulse = 0.5 + 0.5 * Math.sin(now / 230);
      g.save();
      g.shadowColor = `rgba(${this.accent}, 0.95)`;
      g.shadowBlur = 16 * pulse;
      g.strokeStyle = `rgba(${this.accent}, ${0.45 + pulse * 0.5})`;
      g.lineWidth = 2.5;
      g.beginPath();
      g.ellipse(CX, POLE_Y + 4, BALL_R + 20, 8.5, 0, 0, TAU);
      g.stroke();
      g.restore();
    }
  }
}
