// ============================================================
// ことり村 — 絵本タッチ 2D Canvas レンダラー
// ============================================================

import { GRID_W, GRID_H, TILE_SIZE, SEASONS, BUILDINGS, BIRD_SPECIES, MAX_BUILDING_LEVEL } from './data.js?v=0.1.3';

const SPECIES_MAP = Object.fromEntries(BIRD_SPECIES.map((s) => [s.id, s]));

function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawEggShape(ctx, cx, cy, rx, ry) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - ry);
  ctx.bezierCurveTo(cx + rx * 0.95, cy - ry * 0.85, cx + rx * 1.05, cy + ry * 0.85, cx, cy + ry);
  ctx.bezierCurveTo(cx - rx * 1.05, cy + ry * 0.85, cx - rx * 0.95, cy - ry * 0.85, cx, cy - ry);
  ctx.closePath();
}

export class VillageRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.ambientParticles = [];
    this.initAmbientParticles();
  }

  initAmbientParticles() {
    this.ambientParticles = [];
    for (let i = 0; i < 72; i++) {
      this.ambientParticles.push({
        x: Math.random() * GRID_W * TILE_SIZE,
        y: Math.random() * GRID_H * TILE_SIZE,
        vx: 8 + Math.random() * 14,
        vy: 10 + Math.random() * 14,
        size: 3 + Math.random() * 4,
        phase: Math.random() * Math.PI * 2,
        rot: Math.random() * Math.PI * 2,
      });
    }
  }

  getVisibleTileBounds(state, margin = 2) {
    const gridW = state.gridW || GRID_W;
    const gridH = state.gridH || GRID_H;
    const halfW = this.viewW / 2 / state.camera.zoom;
    const halfH = this.viewH / 2 / state.camera.zoom;
    const minWorldX = state.camera.x - halfW;
    const maxWorldX = state.camera.x + halfW;
    const minWorldY = state.camera.y - halfH;
    const maxWorldY = state.camera.y + halfH;
    return {
      minX: Math.max(0, Math.floor(minWorldX / TILE_SIZE) - margin),
      maxX: Math.min(gridW - 1, Math.ceil(maxWorldX / TILE_SIZE) + margin),
      minY: Math.max(0, Math.floor(minWorldY / TILE_SIZE) - margin),
      maxY: Math.min(gridH - 1, Math.ceil(maxWorldY / TILE_SIZE) + margin),
      minWorldX,
      maxWorldX,
      minWorldY,
      maxWorldY,
    };
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width * dpr));
    const h = Math.max(1, Math.floor(rect.height * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.dpr = dpr;
    this.viewW = rect.width;
    this.viewH = rect.height;
  }

  getNightFactor(timeOfDay) {
    let sunset = 0;
    let night = 0;
    if (timeOfDay >= 0.48 && timeOfDay < 0.64) {
      sunset = Math.sin(((timeOfDay - 0.48) / 0.16) * Math.PI);
    } else if (timeOfDay >= 0.92 || timeOfDay < 0.08) {
      const t = timeOfDay >= 0.92 ? timeOfDay - 0.92 : timeOfDay + 0.08;
      sunset = Math.sin((t / 0.16) * Math.PI) * 0.7;
    }

    if (timeOfDay >= 0.58 && timeOfDay <= 0.94) {
      if (timeOfDay < 0.68) night = (timeOfDay - 0.58) / 0.1;
      else if (timeOfDay > 0.84) night = (0.94 - timeOfDay) / 0.1;
      else night = 1;
    }
    return { night: Math.max(0, Math.min(1, night)), sunset: Math.max(0, Math.min(1, sunset)) };
  }

  render(state, dt) {
    this.resize();
    const ctx = this.ctx;
    const dpr = this.dpr;
    const season = SEASONS[state.season] || SEASONS.spring;
    const time = state.animTime;
    const { night, sunset } = state.alwaysDay
      ? { night: 0, sunset: 0 }
      : this.getNightFactor(state.timeOfDay);

    ctx.save();
    ctx.scale(dpr, dpr);

    // 外側の背景（温かみのある草の遠景）
    ctx.fillStyle = season.grassEdge;
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    // カメラ変換
    ctx.translate(this.viewW / 2, this.viewH / 2);
    ctx.scale(state.camera.zoom, state.camera.zoom);
    ctx.translate(-state.camera.x, -state.camera.y);

    const gridW = state.gridW || GRID_W;
    const gridH = state.gridH || GRID_H;
    const worldW = gridW * TILE_SIZE;
    const worldH = gridH * TILE_SIZE;

    // 村の台座フレーム（絵本ジオラマ風）
    ctx.save();
    ctx.shadowColor = 'rgba(40, 30, 15, 0.22)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 10;
    roundRectPath(ctx, -10, -10, worldW + 20, worldH + 20, 22);
    ctx.fillStyle = '#e7d7b8';
    ctx.fill();
    ctx.restore();

    roundRectPath(ctx, -4, -4, worldW + 8, worldH + 8, 16);
    ctx.fillStyle = season.grassA;
    ctx.fill();

    const bounds = this.getVisibleTileBounds(state, 3);

    // 1. 地形タイル（草地＆川・ビューポートカリング対応）
    this.drawTerrain(ctx, state, season, time, bounds);

    // 2. こみち＆お花畑＆橋（地面レイヤー）
    this.drawGroundStructures(ctx, state, season, time, bounds);

    // 3. 配置プレビュー（建築・撤去モード）
    if (state.hoverTile) {
      this.drawHoverOverlay(ctx, state, season, time);
    }

    // 4. 立体オブジェクト（建物＋地上の鳥をY座標でソート、空飛ぶ鳥はさらに手前に）
    const drawables = [];
    const flyingBirds = [];
    for (let y = bounds.minY; y <= bounds.maxY; y++) {
      for (let x = bounds.minX; x <= bounds.maxX; x++) {
        const b = state.grid[y][x].building;
        if (!b || b.partOf) continue;
        if (b.type === 'path' || b.type === 'bridge' || b.type === 'flowers') continue;
        const size = BUILDINGS[b.type]?.size || 1;
        drawables.push({
          sortY: (y + size - 0.15) * TILE_SIZE,
          kind: 'building',
          x,
          y,
          b,
        });
      }
    }

    for (const bird of state.birds) {
      if (
        bird.x < bounds.minWorldX - 96 ||
        bird.x > bounds.maxWorldX + 96 ||
        bird.y < bounds.minWorldY - 96 ||
        bird.y > bounds.maxWorldY + 96
      ) {
        continue;
      }
      if (bird.state === 'fly' && bird.altitude > 6) {
        flyingBirds.push(bird);
      } else {
        drawables.push({
          sortY: bird.y,
          kind: 'bird',
          bird,
        });
      }
    }

    drawables.sort((a, b) => a.sortY - b.sortY);

    for (const item of drawables) {
      if (item.kind === 'building') {
        this.drawBuilding(ctx, item.x, item.y, item.b, season, time, night, state);
      } else {
        this.drawBird(ctx, item.bird, time, state);
      }
    }

    // 屋根や木の上をふわっと飛ぶ鳥たち
    flyingBirds.sort((a, b) => a.y - b.y);
    for (const bird of flyingBirds) {
      this.drawBird(ctx, bird, time, state);
    }

    // 5. 選択中の建物ハイライト
    this.drawSelectionHighlights(ctx, state, time);

    // 6. 季節のパーティクル（花びら・綿毛・落ち葉・雪）
    this.updateAndDrawAmbientParticles(ctx, season, dt, time, worldW, worldH, bounds);

    // 7. 夕焼け・夜間の照明
    if (sunset > 0.01 || night > 0.01) {
      const lightBounds = this.getVisibleTileBounds(state, 3);
      this.drawLightingOverlay(ctx, state, worldW, worldH, sunset, night, time, lightBounds);
    }

    // 8. 浮かび上がるフィードバック（ハート・たまご・コンボ文字）
    this.drawFloatingTexts(ctx, state);

    ctx.restore();
  }

  drawTerrain(ctx, state, season, time, bounds) {
    const gridW = state.gridW || GRID_W;
    const gridH = state.gridH || GRID_H;
    const minY = bounds ? bounds.minY : 0;
    const maxY = bounds ? bounds.maxY : gridH - 1;
    const minX = bounds ? bounds.minX : 0;
    const maxX = bounds ? bounds.maxX : gridW - 1;
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const cell = state.grid[y][x];
        const px = x * TILE_SIZE;
        const py = y * TILE_SIZE;

        if (cell.terrain === 'water') {
          ctx.fillStyle = (x + y) % 2 === 0 ? season.waterA : season.waterB;
          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);

          // 岸辺のやさしい縁取り
          ctx.fillStyle = 'rgba(255, 250, 232, 0.35)';
          if (y > 0 && state.grid[y - 1][x].terrain !== 'water') {
            ctx.fillRect(px, py, TILE_SIZE, 5);
          }
          if (y < gridH - 1 && state.grid[y + 1][x].terrain !== 'water') {
            ctx.fillRect(px, py + TILE_SIZE - 4, TILE_SIZE, 4);
          }
          if (x > 0 && state.grid[y][x - 1].terrain !== 'water') {
            ctx.fillRect(px, py, 4, TILE_SIZE);
          }
          if (x < gridW - 1 && state.grid[y][x + 1].terrain !== 'water') {
            ctx.fillRect(px + TILE_SIZE - 4, py, 4, TILE_SIZE);
          }

          // 水面のキラキラ波紋
          const waveOffset = Math.sin(time * 2.2 + x * 0.9 + y * 0.7) * 4;
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
          ctx.lineWidth = 2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(px + 12 + waveOffset, py + 20);
          ctx.quadraticCurveTo(px + 22 + waveOffset, py + 17, px + 32 + waveOffset, py + 20);
          ctx.moveTo(px + 22 - waveOffset, py + 38);
          ctx.quadraticCurveTo(px + 31 - waveOffset, py + 35, px + 40 - waveOffset, py + 38);
          ctx.stroke();

          // ときどき睡蓮の葉
          if (cell.decoSeed > 0.86 && !cell.building) {
            ctx.fillStyle = '#5fa85a';
            ctx.beginPath();
            ctx.arc(px + 30, py + 30, 8, 0.3, Math.PI * 2 - 0.3);
            ctx.lineTo(px + 30, py + 30);
            ctx.fill();
            if (cell.decoSeed > 0.93) {
              ctx.fillStyle = '#ffd1e0';
              ctx.beginPath();
              ctx.arc(px + 29, py + 29, 3.2, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        } else {
          ctx.fillStyle = (x + y) % 2 === 0 ? season.grassA : season.grassB;
          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);

          if (!cell.building) {
            if (cell.decoSeed > 0.72) {
              const gx = px + 14 + (cell.decoSeed * 37) % 26;
              const gy = py + 16 + (cell.decoSeed * 53) % 26;
              ctx.strokeStyle = season.grassEdge;
              ctx.lineWidth = 1.6;
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(gx, gy);
              ctx.lineTo(gx - 3, gy - 5);
              ctx.moveTo(gx, gy);
              ctx.lineTo(gx + 3, gy - 5);
              ctx.stroke();
            }
            if (cell.decoSeed < 0.12 && state.season !== 'winter') {
              const fx = px + 16 + (cell.decoSeed * 190) % 24;
              const fy = py + 16 + (cell.decoSeed * 240) % 24;
              ctx.fillStyle = '#fff9d6';
              ctx.beginPath();
              ctx.arc(fx, fy, 2.3, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      }
    }

    if (state.tool !== 'inspect') {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = 1;
      const startX = minX;
      const endX = Math.min(gridW, maxX + 1);
      const startY = minY;
      const endY = Math.min(gridH, maxY + 1);
      for (let x = startX; x <= endX; x++) {
        ctx.beginPath();
        ctx.moveTo(x * TILE_SIZE, startY * TILE_SIZE);
        ctx.lineTo(x * TILE_SIZE, endY * TILE_SIZE);
        ctx.stroke();
      }
      for (let y = startY; y <= endY; y++) {
        ctx.beginPath();
        ctx.moveTo(startX * TILE_SIZE, y * TILE_SIZE);
        ctx.lineTo(endX * TILE_SIZE, y * TILE_SIZE);
        ctx.stroke();
      }
    }
  }

  drawGroundStructures(ctx, state, season, time, bounds) {
    const gridW = state.gridW || GRID_W;
    const gridH = state.gridH || GRID_H;
    const minY = bounds ? bounds.minY : 0;
    const maxY = bounds ? bounds.maxY : gridH - 1;
    const minX = bounds ? bounds.minX : 0;
    const maxX = bounds ? bounds.maxX : gridW - 1;
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const b = state.grid[y][x].building;
        if (!b) continue;
        const px = x * TILE_SIZE;
        const py = y * TILE_SIZE;

        if (b.type === 'path') {
          this.drawPath(ctx, state, x, y, px, py);
        } else if (b.type === 'bridge') {
          this.drawBridge(ctx, state, x, y, px, py);
        } else if (b.type === 'flowers') {
          this.drawFlowers(ctx, px, py, time, x + y * 7, season);
        }
      }
    }
  }

  drawPath(ctx, state, x, y, px, py) {
    const gridW = state.gridW || GRID_W;
    const gridH = state.gridH || GRID_H;
    const isConnect = (nx, ny) => {
      if (nx < 0 || ny < 0 || nx >= gridW || ny >= gridH) return false;
      const nb = state.grid[ny][nx].building;
      return nb && (nb.type === 'path' || nb.type === 'bridge');
    };

    const n = isConnect(x, y - 1);
    const s = isConnect(x, y + 1);
    const w = isConnect(x - 1, y);
    const e = isConnect(x + 1, y);

    const cx = px + TILE_SIZE / 2;
    const cy = py + TILE_SIZE / 2;
    const roadW = 28;

    ctx.fillStyle = '#d4b587';
    ctx.beginPath();
    ctx.arc(cx, cy, roadW / 2 + 2, 0, Math.PI * 2);
    ctx.fill();
    if (n) ctx.fillRect(cx - roadW / 2 - 2, py, roadW + 4, TILE_SIZE / 2);
    if (s) ctx.fillRect(cx - roadW / 2 - 2, cy, roadW + 4, TILE_SIZE / 2);
    if (w) ctx.fillRect(px, cy - roadW / 2 - 2, TILE_SIZE / 2, roadW + 4);
    if (e) ctx.fillRect(cx, cy - roadW / 2 - 2, TILE_SIZE / 2, roadW + 4);

    ctx.fillStyle = '#ebd4ae';
    ctx.beginPath();
    ctx.arc(cx, cy, roadW / 2 - 1, 0, Math.PI * 2);
    ctx.fill();
    if (n) ctx.fillRect(cx - roadW / 2 + 1, py, roadW - 2, TILE_SIZE / 2);
    if (s) ctx.fillRect(cx - roadW / 2 + 1, cy, roadW - 2, TILE_SIZE / 2);
    if (w) ctx.fillRect(px, cy - roadW / 2 + 1, TILE_SIZE / 2, roadW - 2);
    if (e) ctx.fillRect(cx, cy - roadW / 2 + 1, TILE_SIZE / 2, roadW - 2);

    ctx.fillStyle = '#dec092';
    ctx.beginPath();
    ctx.ellipse(cx - 5, cy - 3, 4.5, 3, 0.2, 0, Math.PI * 2);
    ctx.ellipse(cx + 6, cy + 4, 4, 2.8, -0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  drawBridge(ctx, state, x, y, px, py) {
    const gridW = state.gridW || GRID_W;
    const gridH = state.gridH || GRID_H;
    const leftLand = x > 0 && state.grid[y][x - 1].terrain !== 'water';
    const rightLand = x < gridW - 1 && state.grid[y][x + 1].terrain !== 'water';
    const upLand = y > 0 && state.grid[y - 1][x].terrain !== 'water';
    const downLand = y < gridH - 1 && state.grid[y + 1][x].terrain !== 'water';
    const upBridge = y > 0 && state.grid[y - 1][x].building?.type === 'bridge';
    const downBridge = y < gridH - 1 && state.grid[y + 1][x].building?.type === 'bridge';
    const leftBridge = x > 0 && state.grid[y][x - 1].building?.type === 'bridge';
    const rightBridge = x < gridW - 1 && state.grid[y][x + 1].building?.type === 'bridge';
    const hasVerticalSpan = upLand || downLand || upBridge || downBridge;
    const hasHorizontalSpan = leftLand || rightLand || leftBridge || rightBridge;
    const vertical = hasVerticalSpan && !hasHorizontalSpan
      ? true
      : hasHorizontalSpan && !hasVerticalSpan
      ? false
      : Boolean(state.gridRotated);

    ctx.save();
    if (vertical) {
      ctx.fillStyle = 'rgba(40, 60, 80, 0.22)';
      ctx.fillRect(px + 10, py + 4, TILE_SIZE - 16, TILE_SIZE);
      ctx.fillStyle = '#b97e48';
      ctx.fillRect(px + 9, py, TILE_SIZE - 18, TILE_SIZE);
      for (let i = 4; i < TILE_SIZE; i += 8) {
        ctx.fillStyle = i % 16 === 4 ? '#cc9158' : '#b27640';
        ctx.fillRect(px + 11, py + i, TILE_SIZE - 22, 6);
      }
      ctx.fillStyle = '#8b572d';
      ctx.fillRect(px + 8, py, 4, TILE_SIZE);
      ctx.fillRect(px + TILE_SIZE - 12, py, 4, TILE_SIZE);
    } else {
      ctx.fillStyle = 'rgba(40, 60, 80, 0.22)';
      ctx.fillRect(px, py + 12, TILE_SIZE, TILE_SIZE - 18);
      ctx.fillStyle = '#b97e48';
      ctx.fillRect(px, py + 9, TILE_SIZE, TILE_SIZE - 18);
      for (let i = 3; i < TILE_SIZE; i += 8) {
        ctx.fillStyle = i % 16 === 3 ? '#cc9158' : '#b27640';
        ctx.fillRect(px + i, py + 11, 6, TILE_SIZE - 22);
      }
      ctx.fillStyle = '#8b572d';
      ctx.fillRect(px, py + 8, TILE_SIZE, 4);
      ctx.fillRect(px, py + TILE_SIZE - 12, TILE_SIZE, 4);
      ctx.fillStyle = '#6f4220';
      ctx.fillRect(px + 6, py + 6, 5, 7);
      ctx.fillRect(px + TILE_SIZE - 11, py + 6, 5, 7);
      ctx.fillRect(px + 6, py + TILE_SIZE - 13, 5, 7);
      ctx.fillRect(px + TILE_SIZE - 11, py + TILE_SIZE - 13, 5, 7);
    }
    ctx.restore();
  }

  drawFlowers(ctx, px, py, time, seed, season) {
    ctx.fillStyle = season.id === 'winter' ? 'rgba(210, 230, 238, 0.6)' : 'rgba(130, 185, 92, 0.55)';
    roundRectPath(ctx, px + 5, py + 6, TILE_SIZE - 10, TILE_SIZE - 12, 12);
    ctx.fill();

    const palette =
      season.id === 'winter'
        ? ['#ffffff', '#cce8ff', '#ffd6e7']
        : season.id === 'autumn'
        ? ['#ff9e44', '#f4d35e', '#e76f51']
        : ['#ff8fb1', '#ffd166', '#ffffff', '#b892ff'];

    const spots = [
      [15, 17], [30, 14], [42, 22],
      [18, 34], [33, 31], [40, 41], [24, 43],
    ];
    spots.forEach(([ox, oy], i) => {
      const sway = Math.sin(time * 2.4 + seed + i) * 1.4;
      const fx = px + ox + sway;
      const fy = py + oy;
      ctx.fillStyle = '#5da34c';
      ctx.beginPath();
      ctx.ellipse(fx, fy + 4, 4, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = palette[(seed + i) % palette.length];
      ctx.beginPath();
      ctx.arc(fx, fy, 4.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff199';
      ctx.beginPath();
      ctx.arc(fx, fy, 1.7, 0, Math.PI * 2);
      ctx.fill();
    });

    if (season.id !== 'winter' && seed % 2 === 0) {
      const bx = px + 28 + Math.sin(time * 2.1 + seed) * 14;
      const by = py + 24 + Math.cos(time * 3.2 + seed) * 9;
      const wing = 2.5 + Math.abs(Math.sin(time * 14 + seed)) * 2.5;
      ctx.fillStyle = '#fff59d';
      ctx.beginPath();
      ctx.ellipse(bx - 2, by, wing, 2.4, -0.3, 0, Math.PI * 2);
      ctx.ellipse(bx + 2, by, wing, 2.4, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawBuilding(ctx, tx, ty, b, season, time, night, state) {
    const size = BUILDINGS[b.type]?.size || 1;
    const span = TILE_SIZE * size;
    const px = tx * TILE_SIZE;
    const py = ty * TILE_SIZE;
    const cx = px + span / 2;

    const age = Math.max(0, time - (b.placedAt || 0));
    let scaleX = 1;
    let scaleY = 1;
    if (age < 0.35) {
      const p = age / 0.35;
      const bounce = Math.sin(p * Math.PI * 2) * (1 - p) * 0.22;
      scaleX = 1 + bounce;
      scaleY = 1 - bounce;
    }

    ctx.save();
    ctx.translate(cx, py + span - 4);
    ctx.scale(scaleX, scaleY);
    ctx.translate(-cx, -(py + span - 4));

    const lit = night > 0.25;

    switch (b.type) {
      case 'tree':
        this.drawTree(ctx, px, py, season, time, tx * 3 + ty * 7);
        break;
      case 'rock':
        this.drawRock(ctx, px, py, season, tx * 5 + ty * 11);
        break;
      case 'nestbox':
        this.drawNestbox(ctx, px, py, time, lit);
        break;
      case 'treehouse':
        this.drawTreehouse(ctx, px, py, season, time, lit);
        break;
      case 'birdmanor':
        this.drawBirdManor(ctx, px, py, time, lit);
        break;
      case 'treevilla':
        this.drawTreeVilla(ctx, px, py, season, time, lit);
        break;
      case 'bakery':
        this.drawBakery(ctx, px, py, time, lit);
        break;
      case 'farm':
        this.drawFarm(ctx, px, py, time);
        break;
      case 'grandfarm':
        this.drawGrandFarm(ctx, px, py, time, lit);
        break;
      case 'lumber':
        this.drawLumber(ctx, px, py, lit);
        break;
      case 'quarry':
        this.drawQuarry(ctx, px, py, lit);
        break;
      case 'craftguild':
        this.drawCraftGuild(ctx, px, py, time, lit);
        break;
      case 'cafe':
        this.drawCafe(ctx, px, py, time, lit);
        break;
      case 'marche':
        this.drawMarche(ctx, px, py, time, lit);
        break;
      case 'perchpark':
        this.drawPerchPark(ctx, px, py, time);
        break;
      case 'windmill':
        this.drawWindmill(ctx, px, py, time, lit);
        break;
      case 'birdbath':
        this.drawBirdBath(ctx, px, py, time, lit);
        break;
      case 'grandbath':
        this.drawGrandBath(ctx, px, py, season, time, lit);
        break;
      case 'belltower':
        this.drawBellTower(ctx, px, py, time, lit);
        break;
      case 'concerthall':
        this.drawConcertHall(ctx, px, py, time, lit);
        break;
      case 'lamp':
        this.drawLamp(ctx, px, py, lit);
        break;
      case 'bench':
        this.drawBench(ctx, px, py);
        break;
      case 'fountain':
        this.drawFountain(ctx, px, py, time);
        break;
      case 'grandfountain':
        this.drawGrandFountain(ctx, px, py, season, time, lit);
        break;
      case 'mailbox':
        this.drawMailbox(ctx, px, py);
        break;
      default:
        break;
    }

    const level = Math.max(1, Math.min(MAX_BUILDING_LEVEL, b.level || 1));
    if (level >= 2) {
      this.drawBuildingLevelAccent(ctx, px, py, level, time, span);
    }

    if (b.synergies && b.synergies.length > 0 && state.showSynergyBadges) {
      const pulse = 0.85 + Math.sin(time * 4 + tx + ty) * 0.15;
      ctx.save();
      ctx.translate(px + span - 9, py + 7);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = '#ffcf4d';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, size >= 2 ? 6.5 : 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  drawBuildingLevelAccent(ctx, px, py, level, time, span = TILE_SIZE) {
    // Lv.4〜5 のきらきらパーティクル
    if (level >= 4) {
      const count = level >= 5 ? (span > TILE_SIZE ? 5 : 3) : 2;
      for (let i = 0; i < count; i++) {
        const phase = time * 2.4 + i * 2.1 + px * 0.03 + py * 0.02;
        const sx = px + 10 + ((i * 22 + Math.sin(phase) * 9 + span) % (span - 20));
        const sy = py + 14 + Math.cos(phase * 1.1) * (span > TILE_SIZE ? 16 : 7);
        const alpha = 0.45 + Math.abs(Math.sin(phase * 1.6)) * 0.55;
        const r = level >= 5 ? 2.6 : 1.9;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = level >= 5 ? '#ffe066' : '#fff5b8';
        ctx.beginPath();
        ctx.moveTo(sx, sy - r * 1.5);
        ctx.lineTo(sx + r * 0.55, sy - r * 0.55);
        ctx.lineTo(sx + r * 1.5, sy);
        ctx.lineTo(sx + r * 0.55, sy + r * 0.55);
        ctx.lineTo(sx, sy + r * 1.5);
        ctx.lineTo(sx - r * 0.55, sy + r * 0.55);
        ctx.lineTo(sx - r * 1.5, sy);
        ctx.lineTo(sx - r * 0.55, sy - r * 0.55);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // 左上にコンパクトなレベルバッジ（右上のシナジーバッジと重ならない配置）
    const styles = {
      2: { bg: '#fff6da', border: '#d9a441', text: '#7a4d12', label: 'Lv2' },
      3: { bg: '#ffe79e', border: '#cf8a22', text: '#6e3c08', label: 'Lv3' },
      4: { bg: '#ffd27d', border: '#c96528', text: '#6b2809', label: 'Lv4' },
      5: { bg: '#ffbd4a', border: '#b83c24', text: '#fffdf7', label: '★5' },
    };
    const st = styles[level] || styles[2];
    const bw = 22;
    const bh = 12;
    const bx = px + 3;
    const by = py + 3;

    ctx.save();
    roundRectPath(ctx, bx, by, bw, bh, 6);
    ctx.fillStyle = st.bg;
    ctx.fill();
    ctx.strokeStyle = st.border;
    ctx.lineWidth = 1.25;
    ctx.stroke();

    ctx.fillStyle = st.text;
    ctx.font = '900 8px "Zen Maru Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(st.label, bx + bw / 2, by + bh / 2 + 0.4);
    ctx.restore();
  }

  // ---- 2x2 大型（上位互換）施設 7種 ----

  // 1. ことり大樹のヴィラ（2x2 おうち上位）
  drawTreeVilla(ctx, px, py, season, time, lit) {
    const span = TILE_SIZE * 2;
    const cx = px + span / 2;
    const sway = Math.sin(time * 1.5 + px * 0.02) * 1.6;
    this.drawShadow(ctx, cx, py + span - 10, 46, 15);

    // どっしりした大樹の幹と根
    ctx.fillStyle = '#8b5732';
    ctx.strokeStyle = '#4e301a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 24, py + span - 10);
    ctx.quadraticCurveTo(cx - 18, py + 72, cx - 16, py + 44);
    ctx.lineTo(cx + 16, py + 44);
    ctx.quadraticCurveTo(cx + 18, py + 72, cx + 26, py + span - 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 下の入口アーチ＆木のステップ
    ctx.fillStyle = '#5a361d';
    ctx.beginPath();
    ctx.arc(cx, py + span - 22, 8.5, Math.PI, 0);
    ctx.lineTo(cx + 8.5, py + span - 10);
    ctx.lineTo(cx - 8.5, py + span - 10);
    ctx.closePath();
    ctx.fill();

    // 豊かな大樹の葉（季節対応）
    const blobs = [
      [cx - 26 + sway, py + 46, 24, season.treeLeaf],
      [cx + 26 + sway, py + 46, 24, season.treeLeaf],
      [cx - 16 + sway, py + 28, 25, season.treeLeaf2],
      [cx + 16 + sway, py + 28, 25, season.treeLeaf2],
      [cx + sway, py + 20, 26, season.treeLeaf],
      [cx + sway, py + 42, 27, season.treeLeaf2],
    ];
    for (const [bx, by, br, col] of blobs) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }

    // 枝に並ぶ3つのミニ巣箱ヴィラ
    const cottages = [
      [cx - 30, py + 44, '#e0644d'],
      [cx + 8, py + 44, '#e89c46'],
      [cx - 11, py + 22, '#d95b4b'],
    ];
    for (const [hx, hy, roofCol] of cottages) {
      ctx.fillStyle = '#fff5df';
      ctx.strokeStyle = '#5e3c22';
      ctx.lineWidth = 1.4;
      roundRectPath(ctx, hx, hy + 7, 22, 16, 3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = roofCol;
      ctx.beginPath();
      ctx.moveTo(hx - 3, hy + 9);
      ctx.lineTo(hx + 11, hy - 1);
      ctx.lineTo(hx + 25, hy + 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 丸窓
      ctx.fillStyle = lit ? '#ffdf6b' : '#9ed4e8';
      ctx.beginPath();
      ctx.arc(hx + 11, hy + 15, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 下の小さな花飾り
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(cx - 28, py + span - 14, 3.2, 0, Math.PI * 2);
    ctx.arc(cx + 28, py + span - 14, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. ガラス温室の大農園（2x2 農園上位）
  drawGrandFarm(ctx, px, py, time, lit) {
    const span = TILE_SIZE * 2;
    this.drawShadow(ctx, px + span / 2, py + span - 8, 48, 12);

    // 広い木枠と耕地
    ctx.fillStyle = '#b48052';
    ctx.strokeStyle = '#7c522d';
    ctx.lineWidth = 2;
    roundRectPath(ctx, px + 6, py + 8, span - 12, span - 16, 10);
    ctx.fill();
    ctx.stroke();

    // 左上：アーチ型ガラス温室
    ctx.fillStyle = lit ? 'rgba(255, 232, 150, 0.88)' : 'rgba(215, 245, 255, 0.85)';
    ctx.strokeStyle = '#608c9e';
    ctx.lineWidth = 1.8;
    roundRectPath(ctx, px + 12, py + 14, 48, 42, 12);
    ctx.fill();
    ctx.stroke();

    // 温室内の元気な緑と赤い実
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = '#58a84d';
      ctx.beginPath();
      ctx.arc(px + 22 + i * 14, py + 43, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#eb5d6c';
      ctx.beginPath();
      ctx.arc(px + 20 + i * 14, py + 41, 2.2, 0, Math.PI * 2);
      ctx.arc(px + 25 + i * 14, py + 44, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    // 温室のガラス格子
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(px + 28, py + 15);
    ctx.lineTo(px + 28, py + 55);
    ctx.moveTo(px + 44, py + 15);
    ctx.lineTo(px + 44, py + 55);
    ctx.moveTo(px + 13, py + 32);
    ctx.lineTo(px + 59, py + 32);
    ctx.stroke();

    // 右上：ミニ風車小屋
    const wx = px + 84;
    const wy = py + 34;
    ctx.fillStyle = '#f7ebd4';
    ctx.strokeStyle = '#6b4728';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(wx - 11, py + 56);
    ctx.lineTo(wx - 8, py + 24);
    ctx.lineTo(wx + 8, py + 24);
    ctx.lineTo(wx + 11, py + 56);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#d96550';
    ctx.beginPath();
    ctx.arc(wx, py + 24, 9, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 回転する風車の羽
    ctx.save();
    ctx.translate(wx, py + 26);
    ctx.rotate(time * 1.4);
    ctx.strokeStyle = '#7a4f2b';
    ctx.fillStyle = '#fff5dc';
    ctx.lineWidth = 1.3;
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -18);
      ctx.stroke();
      ctx.fillRect(1, -17, 5, 11);
      ctx.strokeRect(1, -17, 5, 11);
    }
    ctx.restore();

    // 下半分：豊かな黄金の麦＆ひまわり畝
    const sway = Math.sin(time * 2.2 + px) * 1.4;
    for (let r = 0; r < 2; r++) {
      const ry = py + 70 + r * 18;
      ctx.fillStyle = '#99663c';
      ctx.fillRect(px + 14, ry, span - 28, 6);
      for (let c = 0; c < 8; c++) {
        const fx = px + 20 + c * 10.5 + sway;
        if ((r + c) % 4 === 0) {
          ctx.fillStyle = '#f5c542';
          ctx.beginPath();
          ctx.arc(fx, ry - 4, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#6b4220';
          ctx.beginPath();
          ctx.arc(fx, ry - 4, 2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.strokeStyle = '#f2c94c';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(fx, ry + 3);
          ctx.lineTo(fx + sway * 0.6, ry - 7);
          ctx.stroke();
        }
      }
    }
  }

  // 3. 森のクラフト工房（2x2 木材＆石材ギルド）
  drawCraftGuild(ctx, px, py, time, lit) {
    const span = TILE_SIZE * 2;
    const cx = px + span / 2;
    this.drawShadow(ctx, cx, py + span - 10, 48, 13);

    // 煙突とけむり
    ctx.fillStyle = '#8e867c';
    ctx.strokeStyle = '#4e473f';
    ctx.lineWidth = 1.5;
    roundRectPath(ctx, px + 76, py + 12, 12, 22, 2);
    ctx.fill();
    ctx.stroke();
    this.drawSmoke(ctx, px + 82, py + 12, time, px * 0.1);

    // 石積み基礎＋木造の本館
    ctx.fillStyle = '#d4cdc2';
    ctx.strokeStyle = '#5c4d3c';
    ctx.lineWidth = 1.8;
    roundRectPath(ctx, px + 14, py + 44, span - 28, 46, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#b98350';
    roundRectPath(ctx, px + 16, py + 44, span - 32, 24, 3);
    ctx.fill();

    // 大きな切妻屋根（スレート＆木枠）
    ctx.fillStyle = '#5b6f82';
    ctx.strokeStyle = '#384654';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(px + 8, py + 48);
    ctx.lineTo(cx, py + 14);
    ctx.lineTo(px + span - 8, py + 48);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 歯車エンブレム（回転アニメ）
    ctx.save();
    ctx.translate(cx, py + 34);
    ctx.rotate(time * 0.9);
    ctx.fillStyle = '#f2c15a';
    ctx.strokeStyle = '#7a4f2b';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#5b6f82';
    ctx.beginPath();
    ctx.arc(0, 0, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 大きな工房窓＆アーチ扉
    ctx.fillStyle = lit ? '#ffdf6b' : '#b2d8eb';
    ctx.strokeStyle = '#5c3f26';
    ctx.lineWidth = 1.4;
    roundRectPath(ctx, px + 24, py + 54, 18, 14, 3);
    ctx.fill();
    ctx.stroke();
    roundRectPath(ctx, px + 70, py + 54, 18, 14, 3);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#7c4c28';
    roundRectPath(ctx, cx - 9, py + 62, 18, 28, 4);
    ctx.fill();
    ctx.stroke();

    // 左手前の丸太積み
    const logs = [
      [px + 18, py + 95],
      [px + 26, py + 95],
      [px + 22, py + 89],
    ];
    for (const [lx, ly] of logs) {
      ctx.fillStyle = '#8b572d';
      ctx.beginPath();
      ctx.arc(lx, ly, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e5c191';
      ctx.beginPath();
      ctx.arc(lx, ly, 3.0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 右手前の切り石ブロック積み
    const stones = [
      [px + 78, py + 91, 14, 7, '#b5afa5'],
      [px + 86, py + 84, 13, 7, '#d9d3c9'],
      [px + 76, py + 84, 11, 7, '#c7c1b7'],
    ];
    for (const [sx, sy, sw, sh, col] of stones) {
      ctx.fillStyle = col;
      ctx.strokeStyle = '#5c554c';
      ctx.lineWidth = 1.2;
      roundRectPath(ctx, sx, sy, sw, sh, 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // 4. ことりマルシェ（2x2 青空市場）
  drawMarche(ctx, px, py, time, lit) {
    const span = TILE_SIZE * 2;
    const cx = px + span / 2;
    this.drawShadow(ctx, cx, py + span - 8, 48, 12);

    // 石畳の市場ベース
    ctx.fillStyle = '#efe2c8';
    ctx.strokeStyle = '#c4a478';
    ctx.lineWidth = 2;
    roundRectPath(ctx, px + 6, py + 10, span - 12, span - 18, 12);
    ctx.fill();
    ctx.stroke();

    // 左屋台（赤白しましまテント）
    ctx.fillStyle = '#a36b3f';
    roundRectPath(ctx, px + 14, py + 36, 38, 22, 3);
    ctx.fill();
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#e36451' : '#fff8eb';
      ctx.fillRect(px + 12 + i * 7, py + 22, 7.2, 16);
    }
    ctx.strokeStyle = '#7a4528';
    ctx.lineWidth = 1.5;
    roundRectPath(ctx, px + 12, py + 22, 42, 16, 4);
    ctx.stroke();

    // 右屋台（ハニー黄＆白しましまテント）
    ctx.fillStyle = '#a36b3f';
    roundRectPath(ctx, px + 60, py + 36, 38, 22, 3);
    ctx.fill();
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#f2b138' : '#fff8eb';
      ctx.fillRect(px + 58 + i * 7, py + 22, 7.2, 16);
    }
    ctx.strokeStyle = '#7a4528';
    roundRectPath(ctx, px + 58, py + 22, 42, 16, 4);
    ctx.stroke();

    // 並ぶパンと果物カゴ
    const goods = [
      [px + 22, py + 45, '#e8963c'],
      [px + 33, py + 45, '#e85866'],
      [px + 44, py + 45, '#f2cc59'],
      [px + 68, py + 45, '#6eb85c'],
      [px + 79, py + 45, '#f09441'],
      [px + 90, py + 45, '#fff3cc'],
    ];
    for (const [gx, gy, col] of goods) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(gx, gy, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 手前のパラソル付きテラス席×2
    const tables = [px + 34, px + 78];
    for (const tx of tables) {
      ctx.fillStyle = '#d49d62';
      ctx.strokeStyle = '#7a4f2b';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(tx, py + 80, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = lit ? '#ffe68c' : '#fff9ea';
      ctx.beginPath();
      ctx.arc(tx - 3, py + 79, 2.5, 0, Math.PI * 2);
      ctx.arc(tx + 4, py + 81, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // 上空のひらひらガーランド旗
    const flagColors = ['#f06c5b', '#ffd166', '#67c3ea', '#7cc96f', '#ff99b8'];
    ctx.strokeStyle = '#8b5e34';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(px + 14, py + 16);
    ctx.quadraticCurveTo(cx, py + 24, px + span - 14, py + 16);
    ctx.stroke();
    flagColors.forEach((col, i) => {
      const fx = px + 22 + i * 17;
      const fy = py + 18 + Math.sin((i / 4) * Math.PI) * 3 + Math.sin(time * 4 + i) * 0.8;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(fx - 4, fy);
      ctx.lineTo(fx + 4, fy);
      ctx.lineTo(fx, fy + 7);
      ctx.closePath();
      ctx.fill();
    });
  }

  // 5. 湯けむり大バードバス（2x2 露天温泉上位）
  drawGrandBath(ctx, px, py, season, time, lit) {
    const span = TILE_SIZE * 2;
    const cx = px + span / 2;
    const cy = py + span / 2 + 4;
    this.drawShadow(ctx, cx, py + span - 8, 48, 13);

    // 竹垣の背景フェンス
    ctx.fillStyle = '#c8b26e';
    ctx.strokeStyle = '#7a6835';
    ctx.lineWidth = 1.4;
    roundRectPath(ctx, px + 10, py + 10, span - 20, 16, 4);
    ctx.fill();
    ctx.stroke();
    for (let x = px + 18; x < px + span - 14; x += 8) {
      ctx.beginPath();
      ctx.moveTo(x, py + 10);
      ctx.lineTo(x, py + 26);
      ctx.stroke();
    }

    // 岩組みの大湯船
    ctx.fillStyle = '#9aa0a6';
    ctx.strokeStyle = '#595f66';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 46, 34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // あったかターコイズ温泉湯
    ctx.fillStyle = lit ? '#84ddf2' : '#73d1ea';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 1, 38, 26, 0, 0, Math.PI * 2);
    ctx.fill();

    // ゆらめく波紋
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 1.8;
    const wOff = Math.sin(time * 2.4 + px) * 4;
    ctx.beginPath();
    ctx.ellipse(cx - 10 + wOff * 0.4, cy - 3, 14, 7, 0, 0.2, Math.PI - 0.2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(cx + 12 - wOff * 0.4, cy + 8, 12, 6, 0, Math.PI + 0.3, Math.PI * 2 - 0.3);
    ctx.stroke();

    // 湯船まわりの丸い温泉岩
    const rocks = [
      [cx - 38, cy - 16, 11],
      [cx + 38, cy - 14, 12],
      [cx - 34, cy + 20, 10],
      [cx + 34, cy + 22, 11],
      [cx, cy - 30, 13],
    ];
    for (const [rx, ry, rr] of rocks) {
      ctx.fillStyle = '#aeb4ba';
      ctx.strokeStyle = '#595f66';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(rx, ry, rr, rr * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 温泉マークの提灯（右上にぽわんと点灯）
    ctx.fillStyle = lit ? '#ffdd73' : '#f0715b';
    ctx.strokeStyle = '#7a3524';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(px + 92, py + 24, 6, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 立ちのぼるふわふわ湯気
    for (let i = 0; i < 4; i++) {
      const phase = (time * 0.65 + i * 0.27) % 1;
      const sx = cx - 20 + i * 14 + Math.sin(time * 2 + i * 2) * 4;
      const sy = cy - 4 - phase * 26;
      ctx.fillStyle = `rgba(255, 255, 255, ${(1 - phase) * 0.62})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 4 + phase * 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 6. さえずり音楽堂（2x2 ランドマーク上位）
  drawConcertHall(ctx, px, py, time, lit) {
    const span = TILE_SIZE * 2;
    const cx = px + span / 2;
    this.drawShadow(ctx, cx, py + span - 8, 50, 14);

    // ステージ土台（石段）
    ctx.fillStyle = '#e7dbc6';
    ctx.strokeStyle = '#8b6d4b';
    ctx.lineWidth = 1.8;
    roundRectPath(ctx, px + 8, py + 62, span - 16, 38, 12);
    ctx.fill();
    ctx.stroke();

    // 木造の半円ドームシェル
    ctx.fillStyle = '#f2c166';
    ctx.strokeStyle = '#7c4c24';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, py + 64, 42, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // ドームの赤い装飾アーチ屋根
    ctx.fillStyle = '#d96550';
    ctx.beginPath();
    ctx.arc(cx, py + 64, 44, Math.PI + 0.12, -0.12);
    ctx.arc(cx, py + 64, 34, -0.12, Math.PI + 0.12, true);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 音楽ステージ内部（夜は黄金ライトアップ）
    ctx.fillStyle = lit ? '#ffe68c' : '#fff5df';
    ctx.beginPath();
    ctx.arc(cx, py + 64, 29, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // ステージ中央の小さな譜面台・金の鳥レリーフ
    ctx.fillStyle = '#f3b549';
    ctx.strokeStyle = '#8a5214';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(cx, py + 18, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 木の観客ベンチ2列
    ctx.fillStyle = '#b97e48';
    ctx.strokeStyle = '#6b4220';
    ctx.lineWidth = 1.3;
    roundRectPath(ctx, px + 22, py + 74, 28, 7, 3);
    ctx.fill();
    ctx.stroke();
    roundRectPath(ctx, px + 62, py + 74, 28, 7, 3);
    ctx.fill();
    ctx.stroke();
    roundRectPath(ctx, px + 34, py + 86, 44, 7, 3);
    ctx.fill();
    ctx.stroke();

    // ふわっと舞う音符（♪ / ♫）
    const notes = ['♪', '♫', '♪'];
    notes.forEach((n, i) => {
      const p = (time * 0.55 + i * 0.34) % 1;
      const nx = cx - 22 + i * 22 + Math.sin(time * 2.5 + i) * 5;
      const ny = py + 52 - p * 34;
      ctx.save();
      ctx.globalAlpha = Math.sin(p * Math.PI);
      ctx.fillStyle = i % 2 === 0 ? '#e85d75' : '#e69524';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(n, nx, ny);
      ctx.restore();
    });
  }

  // 7. たまごの大噴水広場（2x2 かざり上位）
  drawGrandFountain(ctx, px, py, season, time, lit) {
    const span = TILE_SIZE * 2;
    const cx = px + span / 2;
    const cy = py + span / 2;
    this.drawShadow(ctx, cx, py + span - 8, 48, 12);

    // 明るい石畳広場ベース
    ctx.fillStyle = '#efe6d5';
    ctx.strokeStyle = '#bba88c';
    ctx.lineWidth = 2;
    roundRectPath(ctx, px + 6, py + 6, span - 12, span - 12, 16);
    ctx.fill();
    ctx.stroke();

    // 4隅の季節の花壇
    const corners = [
      [px + 18, py + 18],
      [px + span - 18, py + 18],
      [px + 18, py + span - 18],
      [px + span - 18, py + span - 18],
    ];
    const flowerCol = season.id === 'winter' ? '#a6dcff' : season.id === 'autumn' ? '#f08a42' : '#ff8fb1';
    for (const [fx, fy] of corners) {
      ctx.fillStyle = '#6eb85c';
      ctx.beginPath();
      ctx.arc(fx, fy, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = flowerCol;
      ctx.beginPath();
      ctx.arc(fx - 2.5, fy - 2, 2.8, 0, Math.PI * 2);
      ctx.arc(fx + 3, fy + 1.5, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // 大きな大理石の噴水池
    ctx.fillStyle = '#e5ded2';
    ctx.strokeStyle = '#8b8072';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy + 2, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = lit ? '#8be2fa' : '#73cceb';
    ctx.beginPath();
    ctx.arc(cx, cy + 2, 27, 0, Math.PI * 2);
    ctx.fill();

    // 2段目ボウル
    ctx.fillStyle = '#f5f0e6';
    ctx.strokeStyle = '#8b8072';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(cx, cy - 2, 15, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 黄金のたまごシンボル像
    ctx.fillStyle = '#ffd666';
    ctx.strokeStyle = '#a86b18';
    ctx.lineWidth = 1.6;
    drawEggShape(ctx, cx, cy - 12, 8.5, 11.5);
    ctx.fill();
    ctx.stroke();

    // きらめく4方向の噴水アーチ
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 2;
    const pulse = Math.sin(time * 5) * 2;
    const dirs = [-1, 1];
    for (const d of dirs) {
      ctx.beginPath();
      ctx.moveTo(cx, cy - 18);
      ctx.quadraticCurveTo(cx + d * 16, cy - 28 - pulse, cx + d * 21, cy + 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, cy - 26 - pulse * 0.6, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  drawShadow(ctx, cx, y, rx, ry) {
    ctx.fillStyle = 'rgba(42, 54, 28, 0.22)';
    ctx.beginPath();
    ctx.ellipse(cx, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  drawSmoke(ctx, x, y, time, seed = 0) {
    for (let i = 0; i < 3; i++) {
      const phase = (time * 0.65 + i * 0.33 + seed) % 1;
      const sx = x + Math.sin(phase * 5 + seed) * 4 + phase * 6;
      const sy = y - phase * 22;
      const r = 3 + phase * 5;
      ctx.fillStyle = `rgba(255, 253, 248, ${(1 - phase) * 0.65})`;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawTree(ctx, px, py, season, time, seed) {
    const cx = px + TILE_SIZE / 2;
    const sway = Math.sin(time * 1.8 + seed) * 1.8;
    this.drawShadow(ctx, cx, py + 47, 17, 7);

    ctx.fillStyle = '#8d5b36';
    roundRectPath(ctx, cx - 5, py + 28, 10, 20, 3);
    ctx.fill();

    ctx.fillStyle = season.treeLeaf;
    ctx.beginPath();
    ctx.arc(cx - 10 + sway, py + 23, 13, 0, Math.PI * 2);
    ctx.arc(cx + 10 + sway, py + 23, 13, 0, Math.PI * 2);
    ctx.arc(cx + sway, py + 12, 15, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = season.treeLeaf2;
    ctx.beginPath();
    ctx.arc(cx - 4 + sway, py + 10, 9, 0, Math.PI * 2);
    ctx.arc(cx + 8 + sway, py + 19, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  // 赤い屋根の巣箱（丸い出入り口＆止まり木付き！）
  drawNestbox(ctx, px, py, time, lit) {
    const cx = px + TILE_SIZE / 2;
    this.drawShadow(ctx, cx, py + 48, 22, 8);

    // 煙突＋けむり
    ctx.fillStyle = '#a85a48';
    ctx.fillRect(px + 37, py + 4, 8, 15);
    this.drawSmoke(ctx, px + 41, py + 3, time, px * 0.1);

    // 巣箱の壁（あたたかいクリーム木目）
    ctx.fillStyle = '#fff3de';
    ctx.strokeStyle = '#6b472f';
    ctx.lineWidth = 1.6;
    roundRectPath(ctx, px + 9, py + 21, 38, 27, 5);
    ctx.fill();
    ctx.stroke();

    // 赤い三角屋根
    ctx.fillStyle = '#d96550';
    ctx.beginPath();
    ctx.moveTo(px + 4, py + 25);
    ctx.lineTo(cx, py + 4);
    ctx.lineTo(px + 52, py + 25);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 屋根ハイライト
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px + 11, py + 21);
    ctx.lineTo(cx, py + 9);
    ctx.stroke();

    // 巣箱の丸い出入り口＋止まり木
    ctx.fillStyle = lit ? '#ffdd73' : '#5e3c24';
    ctx.strokeStyle = '#7a4f30';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(px + 21, py + 34, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 止まり木の棒
    ctx.fillStyle = '#b47a44';
    roundRectPath(ctx, px + 14, py + 41, 14, 3.5, 1.5);
    ctx.fill();
    ctx.strokeStyle = '#6b472f';
    ctx.lineWidth = 1;
    ctx.stroke();

    // 小さな丸窓
    ctx.fillStyle = lit ? '#ffe07d' : '#9ad0ec';
    ctx.strokeStyle = '#7a4f30';
    ctx.lineWidth = 1.5;
    roundRectPath(ctx, px + 32, py + 30, 11, 11, 5);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(px + 37.5, py + 30);
    ctx.lineTo(px + 37.5, py + 41);
    ctx.moveTo(px + 32, py + 35.5);
    ctx.lineTo(px + 43, py + 35.5);
    ctx.stroke();
  }

  // もりのおうち（ツリーハウス風丸太のおうち）
  drawTreehouse(ctx, px, py, season, time, lit) {
    const cx = px + TILE_SIZE / 2;
    this.drawShadow(ctx, cx, py + 48, 23, 8);

    // 後ろの木の葉の冠
    const sway = Math.sin(time * 1.7 + px) * 1.2;
    ctx.fillStyle = season.treeLeaf;
    ctx.beginPath();
    ctx.arc(px + 11 + sway, py + 16, 10, 0, Math.PI * 2);
    ctx.arc(px + 45 + sway, py + 17, 10, 0, Math.PI * 2);
    ctx.fill();

    // 丸太壁
    ctx.fillStyle = '#b77b47';
    ctx.strokeStyle = '#5e3c22';
    ctx.lineWidth = 1.5;
    roundRectPath(ctx, px + 8, py + 21, 40, 27, 5);
    ctx.fill();
    ctx.stroke();

    // 丸太ライン
    ctx.strokeStyle = '#925d30';
    ctx.lineWidth = 1.2;
    for (let ly = py + 26; ly <= py + 43; ly += 5) {
      ctx.beginPath();
      ctx.moveTo(px + 9, ly);
      ctx.lineTo(px + 47, ly);
      ctx.stroke();
    }

    // 森グリーンの屋根
    ctx.fillStyle = '#4e8a62';
    ctx.strokeStyle = '#365e44';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(px + 3, py + 25);
    ctx.lineTo(cx, py + 4);
    ctx.lineTo(px + 53, py + 25);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // アーチ入口＋小さな止まり木
    ctx.fillStyle = '#6c3f20';
    roundRectPath(ctx, px + 14, py + 31, 11, 17, 5);
    ctx.fill();

    // 窓
    ctx.fillStyle = lit ? '#ffe07d' : '#a8dbf0';
    ctx.strokeStyle = '#5e3c22';
    roundRectPath(ctx, px + 30, py + 29, 13, 12, 3);
    ctx.fill();
    ctx.stroke();
  }

  // ペンションことり館（たまごエンブレム付き）
  drawBirdManor(ctx, px, py, time, lit) {
    const cx = px + TILE_SIZE / 2;
    this.drawShadow(ctx, cx, py + 49, 25, 9);

    ctx.fillStyle = '#fff2df';
    ctx.strokeStyle = '#6f4c35';
    ctx.lineWidth = 1.5;
    roundRectPath(ctx, px + 5, py + 15, 46, 34, 4);
    ctx.fill();
    ctx.stroke();

    // 優雅な屋根
    ctx.fillStyle = '#c85b6a';
    ctx.beginPath();
    ctx.moveTo(px + 2, py + 19);
    ctx.lineTo(px + 13, py + 3);
    ctx.lineTo(px + 43, py + 3);
    ctx.lineTo(px + 54, py + 19);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 中央の三角破風
    ctx.fillStyle = '#fff5e7';
    ctx.beginPath();
    ctx.moveTo(cx - 11, py + 19);
    ctx.lineTo(cx, py + 5);
    ctx.lineTo(cx + 11, py + 19);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 黄金のたまごエンブレム
    ctx.fillStyle = '#f5c754';
    ctx.strokeStyle = '#b57d24';
    ctx.lineWidth = 1;
    drawEggShape(ctx, cx, py + 14, 3.2, 4.1);
    ctx.fill();
    ctx.stroke();

    // 窓×4
    const winCol = lit ? '#ffe17a' : '#9ed4ee';
    const wins = [
      [px + 9, py + 23],
      [px + 38, py + 23],
      [px + 9, py + 35],
      [px + 38, py + 35],
    ];
    wins.forEach(([wx, wy]) => {
      ctx.fillStyle = winCol;
      ctx.strokeStyle = '#6f4c35';
      ctx.lineWidth = 1.3;
      roundRectPath(ctx, wx, wy, 9, 8, 2);
      ctx.fill();
      ctx.stroke();
    });

    // 中央アーチ玄関
    ctx.fillStyle = '#995b38';
    roundRectPath(ctx, cx - 6, py + 32, 12, 17, 5);
    ctx.fill();
    ctx.stroke();
  }

  // きのみパン屋さん（たまご看板付き）
  drawBakery(ctx, px, py, time, lit) {
    const cx = px + TILE_SIZE / 2;
    this.drawShadow(ctx, cx, py + 48, 23, 8);

    ctx.fillStyle = '#b96949';
    ctx.fillRect(px + 38, py + 5, 8, 15);
    this.drawSmoke(ctx, px + 42, py + 4, time, 2.2);

    ctx.fillStyle = '#fff3d9';
    ctx.strokeStyle = '#6f482c';
    ctx.lineWidth = 1.5;
    roundRectPath(ctx, px + 7, py + 18, 42, 30, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#d98a42';
    ctx.beginPath();
    ctx.moveTo(px + 4, py + 22);
    ctx.lineTo(px + 10, py + 7);
    ctx.lineTo(px + 46, py + 7);
    ctx.lineTo(px + 52, py + 22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 屋根上の「きのみ＆たまごパン看板」
    ctx.fillStyle = '#fff5db';
    ctx.strokeStyle = '#7c4c24';
    ctx.lineWidth = 1.3;
    roundRectPath(ctx, cx - 11, py + 8, 22, 10, 4);
    ctx.fill();
    ctx.stroke();
    // たまごマーク＋木の実
    ctx.fillStyle = '#f4c26b';
    drawEggShape(ctx, cx - 4, py + 13, 3, 3.8);
    ctx.fill();
    ctx.fillStyle = '#e05a5a';
    ctx.beginPath();
    ctx.arc(cx + 4, py + 13.5, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5da34c';
    ctx.fillRect(cx + 3.4, py + 10, 1.5, 2.2);

    // しましまオーニング
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#e36451' : '#fff8eb';
      ctx.fillRect(px + 9 + i * 6.3, py + 22, 6.4, 7);
    }

    // ショーウィンドウ＆ドア
    ctx.fillStyle = lit ? '#ffe17a' : '#ffedc2';
    ctx.strokeStyle = '#7c4c24';
    roundRectPath(ctx, px + 11, py + 32, 18, 12, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#d9843b';
    ctx.beginPath();
    ctx.ellipse(px + 16, py + 40, 3.2, 2, 0, 0, Math.PI * 2);
    ctx.ellipse(px + 24, py + 40, 3.2, 2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#9c5f34';
    roundRectPath(ctx, px + 33, py + 32, 11, 16, 3);
    ctx.fill();
  }

  // ことり農園（黄金の麦と赤い木の実）
  drawFarm(ctx, px, py, time) {
    ctx.fillStyle = '#b48052';
    roundRectPath(ctx, px + 5, py + 8, TILE_SIZE - 10, TILE_SIZE - 14, 8);
    ctx.fill();

    const sway = Math.sin(time * 2.2 + px) * 1.5;
    for (let r = 0; r < 3; r++) {
      const ry = py + 15 + r * 12;
      ctx.fillStyle = '#99663c';
      ctx.fillRect(px + 10, ry, TILE_SIZE - 20, 5);

      for (let c = 0; c < 4; c++) {
        const cx = px + 14 + c * 9 + sway;
        if ((r + c) % 3 === 0) {
          // 木の実（ベリー）の茂み
          ctx.fillStyle = '#4e9649';
          ctx.beginPath();
          ctx.arc(cx, ry, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#e85368';
          ctx.beginPath();
          ctx.arc(cx - 1.5, ry - 0.5, 1.5, 0, Math.PI * 2);
          ctx.arc(cx + 1.8, ry + 0.6, 1.5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // 黄金の麦
          ctx.strokeStyle = '#f2c94c';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(cx, ry + 3);
          ctx.lineTo(cx + sway * 0.6, ry - 6);
          ctx.stroke();
        }
      }
    }

    ctx.strokeStyle = '#d6a46c';
    ctx.lineWidth = 2.2;
    ctx.strokeRect(px + 6, py + 9, TILE_SIZE - 12, TILE_SIZE - 16);
  }

  drawLumber(ctx, px, py, lit) {
    const cx = px + TILE_SIZE / 2;
    this.drawShadow(ctx, cx, py + 47, 22, 8);

    ctx.fillStyle = '#a87447';
    ctx.strokeStyle = '#5e3c22';
    ctx.lineWidth = 1.5;
    roundRectPath(ctx, px + 8, py + 20, 27, 25, 3);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#735036';
    ctx.beginPath();
    ctx.moveTo(px + 4, py + 23);
    ctx.lineTo(px + 21, py + 8);
    ctx.lineTo(px + 39, py + 23);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = lit ? '#ffdd73' : '#a8d5ea';
    ctx.fillRect(px + 15, py + 28, 10, 9);
    ctx.strokeRect(px + 15, py + 28, 10, 9);

    const logs = [
      [px + 40, py + 41],
      [px + 46, py + 41],
      [px + 43, py + 36],
    ];
    logs.forEach(([lx, ly]) => {
      ctx.fillStyle = '#8b572d';
      ctx.beginPath();
      ctx.arc(lx, ly, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e5c191';
      ctx.beginPath();
      ctx.arc(lx, ly, 2.7, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // こけ岩（季節の苔・雪をまとった丸い自然岩）
  drawRock(ctx, px, py, season, seed = 0) {
    const cx = px + TILE_SIZE / 2;
    this.drawShadow(ctx, cx, py + 45, 20, 7);

    const flip = seed % 2 === 0 ? 1 : -1;
    ctx.save();
    ctx.translate(cx, 0);
    ctx.scale(flip, 1);

    // 後ろのサブ岩
    ctx.fillStyle = '#9aa0a6';
    ctx.strokeStyle = '#5c6066';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(-9, py + 37, 10, 8, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // メインの丸岩
    ctx.fillStyle = '#b4b9be';
    ctx.beginPath();
    ctx.moveTo(-14, py + 43);
    ctx.quadraticCurveTo(-16, py + 24, 1, py + 22);
    ctx.quadraticCurveTo(16, py + 23, 15, py + 41);
    ctx.quadraticCurveTo(2, py + 46, -14, py + 43);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 岩のハイライト面
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.beginPath();
    ctx.ellipse(-2, py + 31, 8.5, 4.2, -0.25, 0, Math.PI * 2);
    ctx.fill();

    // 苔キャップ（冬は雪、秋はオリーブ苔、春夏はみずみずしい緑苔）
    const mossMain =
      season.id === 'winter'
        ? '#f2f7fa'
        : season.id === 'autumn'
        ? '#8fa353'
        : '#6eb85c';
    const mossLight =
      season.id === 'winter'
        ? '#ffffff'
        : season.id === 'autumn'
        ? '#aebf6b'
        : '#8bd174';

    ctx.fillStyle = mossMain;
    ctx.beginPath();
    ctx.ellipse(1, py + 25, 10.5, 4.6, 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = mossLight;
    ctx.beginPath();
    ctx.ellipse(-2, py + 24, 5.5, 2.5, -0.1, 0, Math.PI * 2);
    ctx.fill();

    // 手前の小石
    ctx.fillStyle = '#8b9197';
    ctx.strokeStyle = '#5c6066';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(11, py + 42, 5.5, 3.8, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  // いしわり工房（石積みの小屋＋切り出した石材＋つるはし）
  drawQuarry(ctx, px, py, lit) {
    const cx = px + TILE_SIZE / 2;
    this.drawShadow(ctx, cx, py + 47, 23, 8);

    // 石壁の小屋
    ctx.fillStyle = '#cfc9be';
    ctx.strokeStyle = '#5c554c';
    ctx.lineWidth = 1.5;
    roundRectPath(ctx, px + 7, py + 21, 28, 24, 3);
    ctx.fill();
    ctx.stroke();

    // 石積み目地ライン
    ctx.strokeStyle = 'rgba(92, 85, 76, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px + 8, py + 31);
    ctx.lineTo(px + 34, py + 31);
    ctx.moveTo(px + 8, py + 38);
    ctx.lineTo(px + 34, py + 38);
    ctx.stroke();

    // スレート屋根
    ctx.fillStyle = '#627385';
    ctx.strokeStyle = '#3f4a57';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(px + 3, py + 23);
    ctx.lineTo(px + 21, py + 9);
    ctx.lineTo(px + 39, py + 23);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 窓（夜はあたたかく点灯）
    ctx.fillStyle = lit ? '#ffdd73' : '#b7d7e8';
    ctx.strokeStyle = '#5c554c';
    ctx.lineWidth = 1.2;
    roundRectPath(ctx, px + 14, py + 27, 11, 9, 2);
    ctx.fill();
    ctx.stroke();

    // 右側に積み上げた切り石ブロック
    const blocks = [
      [px + 37, py + 39, 11, 6, '#b8b3aa'],
      [px + 40, py + 33, 10, 6, '#d6d1c8'],
      [px + 38, py + 28, 9, 5, '#c4bfb6'],
    ];
    for (const [bx, by, bw, bh, col] of blocks) {
      ctx.fillStyle = col;
      ctx.strokeStyle = '#5c554c';
      ctx.lineWidth = 1.1;
      roundRectPath(ctx, bx, by, bw, bh, 1.8);
      ctx.fill();
      ctx.stroke();
    }

    // 立てかけたミニつるはし
    ctx.strokeStyle = '#8b572d';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(px + 10, py + 44);
    ctx.lineTo(px + 14, py + 35);
    ctx.stroke();
    ctx.strokeStyle = '#5f6973';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(px + 11, py + 34);
    ctx.quadraticCurveTo(px + 14.5, py + 33.5, px + 17.5, py + 36.5);
    ctx.stroke();
  }

  drawCafe(ctx, px, py, time, lit) {
    const cx = px + TILE_SIZE / 2;
    this.drawShadow(ctx, cx, py + 48, 24, 8);

    ctx.fillStyle = '#fff9f0';
    ctx.strokeStyle = '#604535';
    ctx.lineWidth = 1.5;
    roundRectPath(ctx, px + 7, py + 15, 35, 32, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#5e9c76';
    roundRectPath(ctx, px + 5, py + 7, 39, 12, 4);
    ctx.fill();
    ctx.stroke();

    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#5e9c76' : '#fffdf8';
      ctx.fillRect(px + 8 + i * 6.5, py + 19, 6.5, 6);
    }

    ctx.fillStyle = lit ? '#ffe07c' : '#bfe3f2';
    roundRectPath(ctx, px + 11, py + 28, 16, 12, 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#8d5b36';
    roundRectPath(ctx, px + 30, py + 29, 9, 18, 3);
    ctx.fill();

    // テラスパラソル
    ctx.fillStyle = '#f4a261';
    ctx.beginPath();
    ctx.arc(px + 45, py + 34, 8, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#7c4c24';
    ctx.beginPath();
    ctx.moveTo(px + 45, py + 34);
    ctx.lineTo(px + 45, py + 46);
    ctx.stroke();
  }

  // とまり木広場（ブランコ＆止まり木スタンド）
  drawPerchPark(ctx, px, py, time) {
    ctx.fillStyle = '#8ad167';
    roundRectPath(ctx, px + 4, py + 6, TILE_SIZE - 8, TILE_SIZE - 12, 10);
    ctx.fill();

    ctx.strokeStyle = '#fff9ee';
    ctx.lineWidth = 2.4;
    roundRectPath(ctx, px + 6, py + 8, TILE_SIZE - 12, TILE_SIZE - 16, 8);
    ctx.stroke();

    // 木製ブランコフレーム
    ctx.strokeStyle = '#8d5b36';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(px + 14, py + 41);
    ctx.lineTo(px + 18, py + 15);
    ctx.lineTo(px + 38, py + 15);
    ctx.lineTo(px + 42, py + 41);
    ctx.stroke();

    // ゆらゆら揺れる止まり木ブランコ
    const swing = Math.sin(time * 2.8 + px) * 3.2;
    ctx.strokeStyle = '#d9b07e';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(px + 23, py + 15);
    ctx.lineTo(px + 23 + swing, py + 30);
    ctx.moveTo(px + 33, py + 15);
    ctx.lineTo(px + 33 + swing, py + 30);
    ctx.stroke();

    ctx.strokeStyle = '#b77b47';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px + 21 + swing, py + 30);
    ctx.lineTo(px + 35 + swing, py + 30);
    ctx.stroke();

    // 小さな鈴
    ctx.fillStyle = '#f5c749';
    ctx.beginPath();
    ctx.arc(px + 28 + swing, py + 24, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  drawWindmill(ctx, px, py, time, lit) {
    const cx = px + TILE_SIZE / 2;
    this.drawShadow(ctx, cx, py + 49, 20, 8);

    ctx.fillStyle = '#f6ebd8';
    ctx.strokeStyle = '#6f4e37';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - 14, py + 48);
    ctx.lineTo(cx - 9, py + 12);
    ctx.lineTo(cx + 9, py + 12);
    ctx.lineTo(cx + 14, py + 48);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#cf5c46';
    ctx.beginPath();
    ctx.moveTo(cx - 12, py + 14);
    ctx.lineTo(cx, py - 2);
    ctx.lineTo(cx + 12, py + 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = lit ? '#ffdf78' : '#9ad0ec';
    ctx.beginPath();
    ctx.arc(cx, py + 24, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#8b572d';
    roundRectPath(ctx, cx - 5, py + 36, 10, 12, 4);
    ctx.fill();

    ctx.save();
    ctx.translate(cx, py + 14);
    ctx.rotate(time * 1.15);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.strokeStyle = '#6d4426';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -21);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 248, 231, 0.92)';
      ctx.strokeStyle = '#b98952';
      ctx.lineWidth = 1;
      ctx.fillRect(1, -20, 6, 14);
      ctx.strokeRect(1, -20, 6, 14);
    }
    ctx.fillStyle = '#6d4426';
    ctx.beginPath();
    ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // わき水バードバス（石造りのあったか水浴び場）
  drawBirdBath(ctx, px, py, time, lit) {
    const cx = px + TILE_SIZE / 2;
    this.drawShadow(ctx, cx, py + 46, 25, 10);

    // 石の縁
    ctx.fillStyle = '#9aa0a6';
    ctx.strokeStyle = '#5f6368';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(cx, py + 32, 23, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // きらめく湧き水
    ctx.fillStyle = '#7ad6ec';
    ctx.beginPath();
    ctx.ellipse(cx, py + 32, 18, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // 水面の波紋
    const ripple = (time * 0.9) % 1;
    ctx.strokeStyle = `rgba(255, 255, 255, ${(1 - ripple) * 0.7})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(cx, py + 32, 4 + ripple * 12, 2.5 + ripple * 7, 0, 0, Math.PI * 2);
    ctx.stroke();

    // 岩のアクセント
    ctx.fillStyle = '#7e868d';
    ctx.beginPath();
    ctx.arc(px + 10, py + 24, 6, 0, Math.PI * 2);
    ctx.arc(px + 44, py + 22, 7, 0, Math.PI * 2);
    ctx.arc(px + 46, py + 39, 5, 0, Math.PI * 2);
    ctx.fill();

    // 竹筒からの湧き水と木製アーチ看板
    ctx.fillStyle = '#6aa84f';
    ctx.save();
    ctx.translate(px + 14, py + 20);
    ctx.rotate(0.4);
    ctx.fillRect(0, 0, 11, 3.5);
    ctx.restore();
    // 水しぶきライン
    ctx.strokeStyle = 'rgba(235, 252, 255, 0.9)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(px + 23, py + 24);
    ctx.quadraticCurveTo(px + 25, py + 28, px + 24, py + 31);
    ctx.stroke();

    // 小さな看板
    ctx.fillStyle = '#8d5b36';
    ctx.fillRect(px + 30, py + 4, 2, 15);
    ctx.fillRect(px + 44, py + 4, 2, 15);
    ctx.fillRect(px + 28, py + 5, 20, 3);
    ctx.fillStyle = lit ? '#45b2c9' : '#3a9db3';
    ctx.fillRect(px + 32, py + 8, 12, 9);
    ctx.fillStyle = '#fff8ee';
    ctx.font = 'bold 8.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('水', px + 38, py + 15.5);

    // 立ちのぼるやわらか湯気・ミスト
    for (let i = 0; i < 3; i++) {
      const p = (time * 0.65 + i * 0.33) % 1;
      const sx = cx - 8 + i * 8 + Math.sin(p * 6 + i) * 3;
      const sy = py + 30 - p * 18;
      ctx.fillStyle = `rgba(255, 255, 255, ${(1 - p) * 0.58})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 3 + p * 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // しあわせの鐘楼（てっぺんに黄金のたまご飾り）
  drawBellTower(ctx, px, py, time, lit) {
    const cx = px + TILE_SIZE / 2;
    this.drawShadow(ctx, cx, py + 49, 20, 8);

    ctx.fillStyle = '#fff4e0';
    ctx.strokeStyle = '#6f4e37';
    ctx.lineWidth = 1.5;
    roundRectPath(ctx, cx - 12, py + 8, 24, 41, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = lit ? '#ffdc75' : '#655046';
    roundRectPath(ctx, cx - 7, py + 14, 14, 15, 6);
    ctx.fill();

    // ゆらゆら揺れる黄金の鐘
    const swing = Math.sin(time * 2.2) * 0.16;
    ctx.save();
    ctx.translate(cx, py + 16);
    ctx.rotate(swing);
    ctx.fillStyle = '#f4c542';
    ctx.beginPath();
    ctx.moveTo(-4, 9);
    ctx.quadraticCurveTo(-4, 1, 0, 1);
    ctx.quadraticCurveTo(4, 1, 4, 9);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#d45d4c';
    ctx.beginPath();
    ctx.moveTo(cx - 16, py + 11);
    ctx.lineTo(cx, py - 10);
    ctx.lineTo(cx + 16, py + 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // てっぺんの黄金たまご飾り
    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = '#b57d24';
    ctx.lineWidth = 1.1;
    drawEggShape(ctx, cx, py - 12.5, 3.6, 4.6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#8b572d';
    roundRectPath(ctx, cx - 5, py + 36, 10, 13, 4);
    ctx.fill();
  }

  drawLamp(ctx, px, py, lit) {
    const cx = px + TILE_SIZE / 2;
    this.drawShadow(ctx, cx, py + 46, 8, 4);
    ctx.fillStyle = '#4c4640';
    ctx.fillRect(cx - 2, py + 18, 4, 28);
    roundRectPath(ctx, cx - 6, py + 43, 12, 4, 2);
    ctx.fill();

    ctx.fillStyle = lit ? '#ffe680' : '#f4ead2';
    ctx.strokeStyle = '#4c4640';
    ctx.lineWidth = 1.5;
    roundRectPath(ctx, cx - 6, py + 9, 12, 11, 3);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#4c4640';
    ctx.beginPath();
    ctx.moveTo(cx - 9, py + 10);
    ctx.lineTo(cx, py + 4);
    ctx.lineTo(cx + 9, py + 10);
    ctx.closePath();
    ctx.fill();
  }

  drawBench(ctx, px, py) {
    const cx = px + TILE_SIZE / 2;
    this.drawShadow(ctx, cx, py + 42, 17, 5);
    ctx.fillStyle = '#6d4426';
    ctx.fillRect(px + 14, py + 34, 4, 9);
    ctx.fillRect(px + 38, py + 34, 4, 9);
    ctx.fillStyle = '#c9884c';
    ctx.strokeStyle = '#6d4426';
    ctx.lineWidth = 1.3;
    roundRectPath(ctx, px + 10, py + 23, 36, 7, 2);
    ctx.fill();
    ctx.stroke();
    roundRectPath(ctx, px + 9, py + 31, 38, 6, 2);
    ctx.fill();
    ctx.stroke();
  }

  // たまごの噴水（中央に白いたまご像）
  drawFountain(ctx, px, py, time) {
    const cx = px + TILE_SIZE / 2;
    const cy = py + 32;
    this.drawShadow(ctx, cx, py + 44, 22, 8);

    ctx.fillStyle = '#d8d3c8';
    ctx.strokeStyle = '#8b8378';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 21, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#7ecde6';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 16, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // 台座
    ctx.fillStyle = '#e5e0d5';
    ctx.fillRect(cx - 4, py + 18, 8, 13);
    ctx.beginPath();
    ctx.ellipse(cx, py + 19, 8, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // たまごモニュメント
    ctx.fillStyle = '#fffdf7';
    ctx.strokeStyle = '#b6ada0';
    ctx.lineWidth = 1.2;
    drawEggShape(ctx, cx, py + 13, 5.2, 6.8);
    ctx.fill();
    ctx.stroke();

    // 水しぶき
    ctx.strokeStyle = 'rgba(235, 250, 255, 0.9)';
    ctx.lineWidth = 2;
    const arc = Math.sin(time * 6) * 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - 4, py + 19);
    ctx.quadraticCurveTo(cx - 10, py + 9 + arc, cx - 13, cy);
    ctx.moveTo(cx + 4, py + 19);
    ctx.quadraticCurveTo(cx + 10, py + 9 - arc, cx + 13, cy);
    ctx.stroke();
  }

  // 赤い巣箱ポスト
  drawMailbox(ctx, px, py) {
    const cx = px + TILE_SIZE / 2;
    this.drawShadow(ctx, cx, py + 46, 9, 4);
    ctx.fillStyle = '#7d502e';
    ctx.fillRect(cx - 2.5, py + 26, 5, 20);
    ctx.fillStyle = '#d94d4d';
    ctx.strokeStyle = '#732424';
    ctx.lineWidth = 1.4;
    roundRectPath(ctx, cx - 8, py + 14, 16, 14, 3);
    ctx.fill();
    ctx.stroke();
    // 三角屋根キャップ
    ctx.beginPath();
    ctx.moveTo(cx - 10, py + 15);
    ctx.lineTo(cx, py + 8);
    ctx.lineTo(cx + 10, py + 15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff5e4';
    ctx.fillRect(cx - 5, py + 20, 10, 2.5);
  }

  // ---- 住鳥キャラクター描画 ----
  drawBird(ctx, bird, time, state) {
    const sp = SPECIES_MAP[bird.speciesId] || BIRD_SPECIES[0];
    const walking = bird.state === 'walk';
    const flying = bird.state === 'fly';
    const alt = bird.altitude || 0;
    const hop = walking ? Math.abs(Math.sin(time * 13 + bird.seed)) * 5.2 : 0;
    const petBounce = bird.petTimer > 0 ? Math.abs(Math.sin(time * 18)) * 5.5 : 0;
    const facing = bird.dir >= 0 ? 1 : -1;

    const x = bird.x;
    const y = bird.y - alt - hop - petBounce;

    ctx.save();
    // 地面の影（飛んでいる時は少し小さく薄く）
    const shadowScale = Math.max(0.45, 1 - alt / 55);
    ctx.fillStyle = `rgba(42, 54, 28, ${0.22 * shadowScale})`;
    ctx.beginPath();
    ctx.ellipse(bird.x, bird.y + 4, 9.5 * shadowScale, 4 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // 選択・ホバーリング
    if (state.selectedBirdId === bird.id || state.hoverBirdId === bird.id) {
      ctx.strokeStyle = '#ff9f43';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(bird.x, bird.y + 4, 13, 6, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.translate(x, y);
    ctx.scale(facing, 1);
    if (flying) {
      ctx.rotate(0.12);
    }

    // 尾羽
    const tailWag = Math.sin(time * (bird.petTimer > 0 ? 20 : 6) + bird.seed) * 0.22;
    if (sp.tailStyle === 'rooster') {
      // ニワトリのふさふさアーチ尾羽（gemini-svg4.svg 準拠）
      ctx.save();
      ctx.translate(-7.5, -7.2);
      ctx.rotate(tailWag * 0.7);
      ctx.fillStyle = sp.tailColor || '#f0eadb';
      ctx.strokeStyle = '#5c4d3c';
      ctx.lineWidth = 1.15;
      const plumes = [
        { cx1: -2.5, cy1: -11.5, ex: -9.8, ey: -12.2, cx2: -5.2, cy2: -5.2 },
        { cx1: -4.8, cy1: -8.2, ex: -12.8, ey: -7.2, cx2: -6.2, cy2: -2.4 },
        { cx1: -5.0, cy1: -3.8, ex: -11.4, ey: -1.0, cx2: -5.0, cy2: 0.8 },
      ];
      for (const pl of plumes) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(pl.cx1, pl.cy1, pl.ex, pl.ey);
        ctx.quadraticCurveTo(pl.cx2, pl.cy2, 0.6, 2.2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    } else {
      ctx.save();
      ctx.translate(-8, -6);
      ctx.rotate(tailWag);
      ctx.fillStyle = sp.wing;
      ctx.strokeStyle = '#4a3525';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(0, -1);
      ctx.lineTo(-8, -4.5);
      ctx.lineTo(-7, 1.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 足（水浴び中・飛行中は隠す）
    if (bird.activity !== 'bath' && !flying) {
      ctx.strokeStyle = sp.legColor || '#d98a36';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-2.5, -1);
      ctx.lineTo(-2.5, 3.5);
      ctx.moveTo(2.5, -1);
      ctx.lineTo(2.5, 3.5);
      ctx.stroke();
    }

    // まるまるボディ
    const rx = sp.round ? 9.4 : 8.8;
    const ry = sp.round ? 8.2 : 7.0;
    ctx.fillStyle = sp.body;
    ctx.strokeStyle = '#4a3525';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(0, -7, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // お腹の明るい色
    ctx.fillStyle = sp.belly;
    ctx.beginPath();
    ctx.ellipse(1.5, -5.2, rx * 0.65, ry * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();

    // ごま模様（ごまニワトリなど）
    if (sp.speckles) {
      ctx.fillStyle = sp.speckles;
      const dots = [
        [-4.2, -9.8, 1.05],
        [-1.4, -10.8, 0.95],
        [1.8, -9.2, 1.0],
        [-3.0, -5.6, 0.9],
        [4.2, -6.4, 0.95],
      ];
      for (const [dx, dy, dr] of dots) {
        ctx.beginPath();
        ctx.arc(dx, dy, dr, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 頭（小鳥らしく一体感ある丸み）
    const hx = sp.round ? 3.2 : 4.6;
    const hy = sp.round ? -13.2 : -14;
    const hr = sp.round ? 6.8 : 6.1;
    ctx.fillStyle = sp.head;
    ctx.strokeStyle = '#4a3525';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(hx, hy, hr, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 冠羽（オカメインコ）・羽角（フクロウ）・赤いトサカ（ニワトリ）
    if (sp.crest === 'ears') {
      ctx.fillStyle = sp.wing;
      ctx.beginPath();
      ctx.moveTo(hx - 5, hy - 4);
      ctx.lineTo(hx - 6.5, hy - 9.5);
      ctx.lineTo(hx - 1.5, hy - 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(hx + 1.5, hy - 6);
      ctx.lineTo(hx + 5, hy - 9.5);
      ctx.lineTo(hx + 5.2, hy - 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (sp.crest === 'comb') {
      ctx.fillStyle = '#e01e24';
      ctx.strokeStyle = '#8a161a';
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(hx - 4.2, hy - hr + 2.2);
      ctx.quadraticCurveTo(hx - 5.2, hy - hr - 3.2, hx - 2.2, hy - hr - 2.2);
      ctx.quadraticCurveTo(hx - 1.2, hy - hr - 5.8, hx + 1.2, hy - hr - 2.6);
      ctx.quadraticCurveTo(hx + 3.2, hy - hr - 5.2, hx + 4.4, hy - hr - 1.4);
      ctx.quadraticCurveTo(hx + 5.8, hy - hr + 0.5, hx + 3.6, hy - hr + 2.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (sp.crest) {
      ctx.strokeStyle = sp.crest;
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(hx - 1, hy - hr + 1);
      ctx.quadraticCurveTo(hx - 3, hy - hr - 6, hx - 6, hy - hr - 4);
      ctx.moveTo(hx + 1, hy - hr + 1);
      ctx.quadraticCurveTo(hx, hy - hr - 5, hx - 2.5, hy - hr - 5.5);
      ctx.stroke();
    }

    // 目の周りのアイリング（メジロ・フクロウ・ニワトリ）
    if (sp.eyeRing) {
      ctx.fillStyle = sp.eyeRing;
      ctx.beginPath();
      ctx.arc(hx + 2.1, hy - 0.8, 2.7, 0, Math.PI * 2);
      ctx.fill();
    }

    // ほっぺ（オカメインコの赤ほっぺ・スズメの黒ほっぺ・文鳥の白ほっぺ・ニワトリの耳たぶ等）
    if (sp.cheek) {
      ctx.fillStyle = sp.cheek;
      ctx.beginPath();
      ctx.arc(hx + 0.8, hy + 2.0, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // 肉垂（ニワトリの赤いアゴひげ）
    if (sp.wattle) {
      ctx.fillStyle = sp.wattle;
      ctx.strokeStyle = '#8a161a';
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.moveTo(hx + hr - 2.6, hy + 1.2);
      ctx.quadraticCurveTo(hx + hr + 1.4, hy + 2.8, hx + hr - 0.3, hy + 6.0);
      ctx.quadraticCurveTo(hx + hr - 2.8, hy + 6.2, hx + hr - 3.6, hy + 3.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // くちばし
    ctx.fillStyle = sp.beak;
    ctx.strokeStyle = '#4a3525';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    if (sp.beakStyle === 'long') {
      ctx.moveTo(hx + hr - 1, hy - 1.4);
      ctx.lineTo(hx + hr + 7.2, hy + 0.3);
      ctx.lineTo(hx + hr - 1, hy + 1.8);
    } else if (sp.beakStyle === 'flat') {
      roundRectPath(ctx, hx + hr - 1.5, hy - 1.2, 6.2, 3.6, 1.8);
    } else if (sp.beakStyle === 'curved') {
      ctx.moveTo(hx + hr - 1.5, hy - 1.6);
      ctx.quadraticCurveTo(hx + hr + 4.2, hy - 1.0, hx + hr + 2.5, hy + 2.8);
      ctx.lineTo(hx + hr - 1.5, hy + 1.6);
    } else if (sp.beakStyle === 'plump') {
      ctx.moveTo(hx + hr - 1.5, hy - 2.1);
      ctx.quadraticCurveTo(hx + hr + 4.8, hy + 0.2, hx + hr - 1.5, hy + 2.4);
    } else if (sp.beakStyle === 'tiny') {
      ctx.moveTo(hx + hr - 1.2, hy - 1.2);
      ctx.lineTo(hx + hr + 2.4, hy + 0.2);
      ctx.lineTo(hx + hr - 1.2, hy + 1.4);
    } else {
      ctx.moveTo(hx + hr - 1.2, hy - 1.5);
      ctx.lineTo(hx + hr + 4.2, hy + 0.2);
      ctx.lineTo(hx + hr - 1.2, hy + 1.8);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 目（なでられ中・水浴び中・お昼寝中はにっこり `^`）
    ctx.strokeStyle = '#2d1e15';
    ctx.fillStyle = '#2d1e15';
    if (bird.petTimer > 0 || bird.activity === 'bath' || bird.state === 'nap') {
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(hx + 2.1, hy - 0.4, 1.9, Math.PI, 0);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(hx + 2.1, hy - 0.8, 1.45, 0, Math.PI * 2);
      ctx.fill();
      // ちいさな瞳のハイライト
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(hx + 2.5, hy - 1.2, 0.45, 0, Math.PI * 2);
      ctx.fill();
    }

    // 翼（飛行中・なでなで中はパタパタ羽ばたく！）
    const flapSpeed = flying ? 26 : bird.petTimer > 0 ? 22 : 0;
    const flap = flapSpeed > 0 ? Math.sin(time * flapSpeed + bird.seed) : 0;
    ctx.save();
    ctx.translate(-1.5, -7.8);
    ctx.rotate(flying ? -0.55 + flap * 0.75 : bird.petTimer > 0 ? -0.35 + flap * 0.45 : 0.12);
    ctx.fillStyle = sp.wing;
    ctx.strokeStyle = '#4a3525';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.ellipse(-1, 0, flying ? 6.8 : 5.4, flying ? 3.8 : 3.5, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (sp.wingLines) {
      ctx.strokeStyle = sp.wingLines;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(-3.4, -0.8);
      ctx.quadraticCurveTo(-0.5, -0.4, 2.2, 0.8);
      ctx.moveTo(-3.0, 0.8);
      ctx.quadraticCurveTo(-0.4, 1.1, 1.8, 2.0);
      ctx.stroke();
    }
    ctx.restore();

    // 水浴び中はキラキラ水しぶき！
    if (bird.activity === 'bath') {
      const splash = Math.abs(Math.sin(time * 9 + bird.seed));
      ctx.fillStyle = 'rgba(235, 252, 255, 0.92)';
      ctx.beginPath();
      ctx.arc(-9, -4 - splash * 5, 1.8, 0, Math.PI * 2);
      ctx.arc(9, -5 - (1 - splash) * 5, 1.6, 0, Math.PI * 2);
      ctx.arc(0, -20 - splash * 3, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // エモート吹き出し
    if (bird.emote && bird.emoteTimer > 0 && !bird.speechText) {
      const floatY = Math.sin(time * 5 + bird.seed) * 2;
      ctx.save();
      ctx.fillStyle = 'rgba(255, 252, 244, 0.92)';
      ctx.strokeStyle = '#d7c3a2';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(x, y - 30 + floatY, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = '11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(bird.emote, x, y - 29.5 + floatY);
      ctx.restore();
    }

    // セリフ吹き出し
    if (bird.speechText && bird.speechTimer > 0) {
      ctx.save();
      ctx.font = 'bold 11.5px "Zen Maru Gothic", "M PLUS Rounded 1c", sans-serif';
      const padX = 10;
      const tw = ctx.measureText(bird.speechText).width;
      const bw = tw + padX * 2;
      const bh = 24;
      const bx = x - bw / 2;
      const by = y - 49;

      ctx.fillStyle = 'rgba(255, 251, 242, 0.96)';
      ctx.strokeStyle = '#d99a5b';
      ctx.lineWidth = 1.6;
      roundRectPath(ctx, bx, by, bw, bh, 11);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#4a3525';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(bird.speechText, x, by + bh / 2 + 0.5);
      ctx.restore();
    }
  }

  drawHoverOverlay(ctx, state, season, time) {
    const gridW = state.gridW || GRID_W;
    const gridH = state.gridH || GRID_H;
    const { x, y } = state.hoverTile;
    if (x < 0 || y < 0 || x >= gridW || y >= gridH) return;
    const px = x * TILE_SIZE;
    const py = y * TILE_SIZE;

    if (state.tool === 'remove') {
      const cellB = state.grid[y][x].building;
      const ax = cellB?.partOf ? cellB.partOf.x : x;
      const ay = cellB?.partOf ? cellB.partOf.y : y;
      const anchorB = cellB ? state.grid[ay]?.[ax]?.building : null;
      const span = TILE_SIZE * (BUILDINGS[anchorB?.type]?.size || 1);
      ctx.fillStyle = anchorB ? 'rgba(235, 94, 85, 0.34)' : 'rgba(255, 255, 255, 0.14)';
      ctx.strokeStyle = anchorB ? '#e6534a' : 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 2;
      roundRectPath(ctx, ax * TILE_SIZE + 2, ay * TILE_SIZE + 2, span - 4, span - 4, 8);
      ctx.fill();
      ctx.stroke();
      return;
    }

    if (state.tool === 'build' && state.selectedBuildingId) {
      const bSize = BUILDINGS[state.selectedBuildingId]?.size || 1;
      const bSpan = TILE_SIZE * bSize;
      const check = state.canPlace(x, y, state.selectedBuildingId);
      ctx.fillStyle = check.ok ? 'rgba(130, 214, 120, 0.38)' : 'rgba(235, 94, 85, 0.36)';
      ctx.strokeStyle = check.ok ? '#3d9942' : '#d64545';
      ctx.lineWidth = 2.2;
      roundRectPath(ctx, px + 2, py + 2, bSpan - 4, bSpan - 4, 10);
      ctx.fill();
      ctx.stroke();

      ctx.save();
      ctx.globalAlpha = check.ok ? 0.78 : 0.45;
      const previewObj = { type: state.selectedBuildingId, placedAt: 0 };
      if (state.selectedBuildingId === 'dig_water') {
        ctx.fillStyle = season.waterA;
        roundRectPath(ctx, px + 4, py + 4, TILE_SIZE - 8, TILE_SIZE - 8, 8);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(px + 14, py + 23);
        ctx.quadraticCurveTo(px + 24, py + 19, px + 34, py + 23);
        ctx.moveTo(px + 20, py + 36);
        ctx.quadraticCurveTo(px + 30, py + 32, px + 40, py + 36);
        ctx.stroke();
      } else if (state.selectedBuildingId === 'fill_land') {
        ctx.fillStyle = season.grassA;
        roundRectPath(ctx, px + 4, py + 4, TILE_SIZE - 8, TILE_SIZE - 8, 8);
        ctx.fill();
        ctx.strokeStyle = season.grassEdge;
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(px + 22, py + 32);
        ctx.lineTo(px + 19, py + 25);
        ctx.moveTo(px + 22, py + 32);
        ctx.lineTo(px + 25, py + 25);
        ctx.moveTo(px + 36, py + 34);
        ctx.lineTo(px + 33, py + 28);
        ctx.moveTo(px + 36, py + 34);
        ctx.lineTo(px + 39, py + 28);
        ctx.stroke();
      } else if (state.selectedBuildingId === 'path') {
        this.drawPath(ctx, state, x, y, px, py);
      } else if (state.selectedBuildingId === 'bridge') {
        this.drawBridge(ctx, state, x, y, px, py);
      } else if (state.selectedBuildingId === 'flowers') {
        this.drawFlowers(ctx, px, py, time, x + y, season);
      } else {
        this.drawBuilding(ctx, x, y, previewObj, season, time, 0, state);
      }
      ctx.restore();

      if (check.ok) {
        const previewSynergies = state.previewSynergiesAt(x, y, state.selectedBuildingId);
        if (previewSynergies.length > 0) {
          const cx = px + bSpan / 2;
          const cy = py + bSpan / 2;
          ctx.save();
          ctx.strokeStyle = '#ffbe3d';
          ctx.lineWidth = 3;
          ctx.setLineDash([5, 4]);
          previewSynergies.forEach((syn) => {
            const nx = syn.nx * TILE_SIZE + TILE_SIZE / 2;
            const ny = syn.ny * TILE_SIZE + TILE_SIZE / 2;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(nx, ny);
            ctx.stroke();

            ctx.fillStyle = '#ffcf4d';
            ctx.beginPath();
            ctx.arc(nx, ny, 5, 0, Math.PI * 2);
            ctx.fill();
          });
          ctx.setLineDash([]);

          const label = `✨ ${previewSynergies[0].label}`;
          ctx.font = 'bold 12px "Zen Maru Gothic", sans-serif';
          const tw = ctx.measureText(label).width;
          roundRectPath(ctx, cx - tw / 2 - 8, py - 24, tw + 16, 20, 10);
          ctx.fillStyle = '#fff5d6';
          ctx.strokeStyle = '#f2a93b';
          ctx.lineWidth = 1.6;
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#8b4e16';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, cx, py - 13.5);
          ctx.restore();
        }
      }
    }
  }

  drawSelectionHighlights(ctx, state, time) {
    if (state.selectedTile) {
      const { x, y } = state.selectedTile;
      const cellB = state.grid[y]?.[x]?.building;
      const ax = cellB?.partOf ? cellB.partOf.x : x;
      const ay = cellB?.partOf ? cellB.partOf.y : y;
      const anchorB = state.grid[ay]?.[ax]?.building;
      const span = TILE_SIZE * (BUILDINGS[anchorB?.type]?.size || 1);
      const pulse = 0.5 + Math.sin(time * 5) * 0.5;
      ctx.strokeStyle = `rgba(255, 168, 52, ${0.65 + pulse * 0.35})`;
      ctx.lineWidth = 2.8;
      roundRectPath(
        ctx,
        ax * TILE_SIZE + 2,
        ay * TILE_SIZE + 2,
        span - 4,
        span - 4,
        12
      );
      ctx.stroke();
    }
  }

  updateAndDrawAmbientParticles(ctx, season, dt, time, worldW, worldH, bounds) {
    for (const p of this.ambientParticles) {
      p.x += (p.vx + Math.sin(time * 1.2 + p.phase) * 8) * dt;
      p.y += p.vy * dt;
      p.rot += dt * 1.4;
      if (p.x > worldW + 20) p.x = -20;
      if (p.y > worldH + 20) {
        p.y = -20;
        p.x = Math.random() * worldW;
      }
      if (
        bounds &&
        (p.x < bounds.minWorldX - 24 ||
          p.x > bounds.maxWorldX + 24 ||
          p.y < bounds.minWorldY - 24 ||
          p.y > bounds.maxWorldY + 24)
      ) {
        continue;
      }

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      if (season.particleType === 'petal') {
        ctx.fillStyle = 'rgba(255, 198, 218, 0.85)';
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (season.particleType === 'leaf') {
        ctx.fillStyle = p.phase > 3 ? 'rgba(232, 114, 52, 0.82)' : 'rgba(244, 178, 66, 0.82)';
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 1.1, p.size * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (season.particleType === 'snow') {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.55, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(255, 253, 224, 0.72)';
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  drawLightingOverlay(ctx, state, worldW, worldH, sunset, night, time, bounds) {
    if (sunset > 0.01) {
      ctx.fillStyle = `rgba(255, 138, 76, ${sunset * 0.22})`;
      ctx.fillRect(-10, -10, worldW + 20, worldH + 20);
    }

    if (night > 0.01) {
      ctx.fillStyle = `rgba(26, 36, 74, ${night * 0.42})`;
      ctx.fillRect(-10, -10, worldW + 20, worldH + 20);

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const gridW = state.gridW || GRID_W;
      const gridH = state.gridH || GRID_H;
      const minY = bounds ? bounds.minY : 0;
      const maxY = bounds ? bounds.maxY : gridH - 1;
      const minX = bounds ? bounds.minX : 0;
      const maxX = bounds ? bounds.maxX : gridW - 1;
      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          const b = state.grid[y][x].building;
          if (!b || b.partOf) continue;
          const def = BUILDINGS[b.type];
          const lv = Math.max(1, b.level || 1);
          if (!def || (!def.lightSource && !(b.type === 'fountain' && lv >= 4))) continue;
          const size = def.size || 1;
          const cx = (x + size / 2) * TILE_SIZE;
          const cy = (y + size / 2) * TILE_SIZE;
          const baseRadius = size >= 2 ? 105 : b.type === 'lamp' ? 74 : 62;
          const radius = baseRadius + (lv - 1) * (b.type === 'lamp' ? 10 : 8);
          const flicker = 0.94 + Math.sin(time * 4 + x * 2 + y) * 0.06;
          const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, radius * flicker);
          grad.addColorStop(0, `rgba(255, 218, 128, ${night * 0.42})`);
          grad.addColorStop(0.5, `rgba(255, 190, 95, ${night * 0.16})`);
          grad.addColorStop(1, 'rgba(255, 180, 80, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(cx, cy, radius * flicker, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  drawFloatingTexts(ctx, state) {
    for (const ft of state.floatingTexts) {
      const alpha = Math.max(0, Math.min(1, ft.life / ft.maxLife));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = 'bold 13px "Zen Maru Gothic", "M PLUS Rounded 1c", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(255, 250, 240, 0.95)';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color || '#6d4426';
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }
}
