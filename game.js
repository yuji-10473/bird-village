// ============================================================
// ことり村 — 街づくりシミュレーション コアエンジン
// ============================================================

import {
  APP_VERSION,
  GRID_W,
  GRID_H,
  TILE_SIZE,
  SEASONS,
  CATEGORIES,
  BUILDINGS,
  SYNERGY_RULES,
  VILLAGE_RANKS,
  BIRD_SPECIES,
  BIRD_NAMES,
  BIRD_PERSONALITIES,
  PET_QUOTES,
  QUESTS,
  MAX_BUILDING_LEVEL,
  LEVEL_UNLOCK_MISSIONS,
  isUpgradeableBuilding,
  getBuildingLevelStats,
  getUpgradeCost,
  getTotalInvestedCost,
  SHOP_FEE_RATE,
  SHOP_RESOURCES,
  calcShopBuyAmount,
  calcShopSellPoints,
} from './data.js?v=0.1.3';
import { CozyAudio } from './audio.js?v=0.1.3';
import { VillageRenderer } from './renderer.js?v=0.1.3';

const SAVE_KEY = 'kotori_village_save_v1';

class BirdVillageGame {
  constructor() {
    this.canvas = document.getElementById('village-canvas');
    this.renderer = new VillageRenderer(this.canvas);
    this.audio = new CozyAudio();

    this.state = this.createInitialState();
    this.loadGame();

    this.uiDirty = true;
    this.lastFrame = performance.now();
    this.prodTimer = 0;
    this.saveTimer = 0;
    this.isDraggingCamera = false;
    this.isPainting = false;
    this.dragMoved = false;
    this.dragStart = { x: 0, y: 0, camX: 0, camY: 0 };
    this.activePointers = new Map();
    this.pinchStartDist = null;
    this.pinchStartZoom = 1;
    this.keys = new Set();
    this.portraitQuery = window.matchMedia('(orientation: portrait)');
    this.isPortrait = this.portraitQuery.matches;
    this.userToggledQuests = false;
    this.shopOpen = false;
    this.shopMode = 'buy'; // 'buy' | 'sell'

    this.bindEvents();
    const verEl = document.getElementById('app-version');
    if (verEl) verEl.textContent = `Ver ${APP_VERSION}`;
    this.syncLayoutMode(true);
    this.recomputeVillageMetrics(false);
    this.syncBirdsToCapacity(false);
    this.renderUI();
    requestAnimationFrame((t) => this.loop(t));
  }

  createInitialState() {
    const grid = [];
    for (let y = 0; y < GRID_H; y++) {
      const row = [];
      for (let x = 0; x < GRID_W; x++) {
        const riverCenter = 27.2 + Math.sin((y - 9) * 0.42 + 0.5) * 1.9;
        const isRiver = Math.abs(x - riverCenter) < 1.15;
        // 西側の森のほとりにある小さな自然の池
        const isPond = Math.hypot((x - 9.2) * 0.9, (y - 26.5) * 1.1) < 2.2;
        const isWater = isRiver || isPond;
        row.push({
          terrain: isWater ? 'water' : 'grass',
          building: null,
          decoSeed: Math.abs((Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1),
        });
      }
      grid.push(row);
    }

    const state = {
      villageName: 'そよかぜことり村',
      resources: { eggs: 120, wood: 45, food: 24, stone: 20 },
      rates: { eggs: 0, wood: 0, food: 0, stone: 0 },
      happiness: 0,
      rank: 1,
      points: 0,
      unlockedBuildingLevel: 1,
      rocksSeeded: true,
      day: 1,
      timeOfDay: 0.28,
      alwaysDay: false,
      season: 'spring',
      speed: 1,
      tool: 'inspect', // 'inspect' | 'build' | 'remove'
      selectedCategory: 'home',
      selectedBuildingId: 'nestbox',
      hoverTile: null,
      hoverBirdId: null,
      selectedTile: null,
      selectedBirdId: null,
      showSynergyBadges: true,
      photoMode: false,
      questsCollapsed: false,
      gridW: GRID_W,
      gridH: GRID_H,
      gridRotated: false,
      animTime: 0,
      camera: {
        x: 21.5 * TILE_SIZE,
        y: 17.8 * TILE_SIZE,
        zoom: Math.max(1.0, Math.min(1.45, Math.min(window.innerWidth / 1280, window.innerHeight / 860) * 1.15)),
        targetX: null,
        targetY: null,
      },
      grid,
      birds: [],
      nextBirdId: 1,
      claimedQuests: [],
      stats: {
        totalPets: 0,
        synergyCount: 0,
        buildingsPlaced: 0,
      },
      floatingTexts: [],
      canPlace: (x, y, id) => this.canPlace(x, y, id),
      previewSynergiesAt: (x, y, id) => this.previewSynergiesAt(x, y, id),
      countBuilding: (id) => this.countBuilding(id),
    };

    const placeInit = (x, y, type) => {
      if (grid[y]?.[x]?.terrain === 'grass' && !grid[y][x].building) {
        grid[y][x].building = { type, level: 1, placedAt: 0, synergies: [] };
      }
    };

    // 最初の巣箱と小さな広場（48x36 マップの中央付近）
    placeInit(20, 17, 'nestbox');
    placeInit(19, 17, 'mailbox');
    placeInit(20, 18, 'path');
    placeInit(21, 18, 'path');
    placeInit(22, 18, 'path');
    placeInit(21, 17, 'flowers');
    placeInit(22, 17, 'bench');
    placeInit(19, 18, 'lamp');

    // 広大な谷に点在する自然な森（初期ほのぼの度バランス維持）
    const trees = [
      [14, 11], [15, 11], [16, 12],
      [14, 22], [15, 23],
      [23, 12], [24, 13],
      [31, 13], [32, 14], [32, 21], [31, 22],
      [6, 6], [7, 7], [40, 6], [41, 7],
      [7, 29], [12, 27], [38, 28], [39, 29], [24, 30],
    ];
    trees.forEach(([tx, ty]) => placeInit(tx, ty, 'tree'));

    // 川辺や池のほとりの自然なこけ岩
    const rocks = [
      [24, 15], [25, 16], [23, 21],
      [17, 20], [30, 16], [31, 18],
      [11, 24], [25, 5],
    ];
    rocks.forEach(([rx, ry]) => placeInit(rx, ry, 'rock'));

    return state;
  }

  // ---- 座標変換（横 24x18 ⇄ 縦 18x24 の 90°回転） ----
  tileToPortrait(x, y) {
    return { x: GRID_H - 1 - y, y: x };
  }

  tileToLandscape(x, y) {
    return { x: y, y: GRID_H - 1 - x };
  }

  worldToPortrait(wx, wy) {
    return { x: GRID_H * TILE_SIZE - wy, y: wx };
  }

  worldToLandscape(wx, wy) {
    return { x: wy, y: GRID_H * TILE_SIZE - wx };
  }

  // ---- マルチタイル（1x1 / 2x2）ヘルパー ----
  stampBuilding(grid, ax, ay, buildingObj) {
    const size = BUILDINGS[buildingObj.type]?.size || 1;
    grid[ay][ax].building = buildingObj;
    for (let dy = 0; dy < size; dy++) {
      for (let dx = 0; dx < size; dx++) {
        if (dx === 0 && dy === 0) continue;
        if (grid[ay + dy]?.[ax + dx]) {
          grid[ay + dy][ax + dx].building = {
            partOf: { x: ax, y: ay },
            type: buildingObj.type,
          };
        }
      }
    }
  }

  getBuildingAnchor(x, y) {
    const cell = this.state.grid[y]?.[x];
    if (!cell?.building) return null;
    if (cell.building.partOf) {
      const { x: ax, y: ay } = cell.building.partOf;
      const anchor = this.state.grid[ay]?.[ax]?.building;
      if (!anchor || anchor.partOf) return null;
      return { x: ax, y: ay, building: anchor, size: BUILDINGS[anchor.type]?.size || 1 };
    }
    return { x, y, building: cell.building, size: BUILDINGS[cell.building.type]?.size || 1 };
  }

  mapFootprintTopLeft(ax, ay, size, mapTile) {
    let minX = Infinity;
    let minY = Infinity;
    for (let dy = 0; dy < size; dy++) {
      for (let dx = 0; dx < size; dx++) {
        const p = mapTile(ax + dx, ay + dy);
        if (p.x < minX) minX = p.x;
        if (p.y < minY) minY = p.y;
      }
    }
    return { x: minX, y: minY };
  }

  setGridOrientation(portrait) {
    const wantRotated = Boolean(portrait);
    const s = this.state;
    if (s.gridRotated === wantRotated) return;

    const mapTile = wantRotated ? (x, y) => this.tileToPortrait(x, y) : (x, y) => this.tileToLandscape(x, y);
    const mapWorld = wantRotated ? (x, y) => this.worldToPortrait(x, y) : (x, y) => this.worldToLandscape(x, y);

    const prevSelectedAnchor = s.selectedTile
      ? this.getBuildingAnchor(s.selectedTile.x, s.selectedTile.y)
      : null;

    const newW = wantRotated ? GRID_H : GRID_W;
    const newH = wantRotated ? GRID_W : GRID_H;
    const newGrid = Array.from({ length: newH }, () => new Array(newW));
    const anchors = [];

    for (let y = 0; y < s.gridH; y++) {
      for (let x = 0; x < s.gridW; x++) {
        const oldCell = s.grid[y][x];
        if (oldCell.building && !oldCell.building.partOf) {
          anchors.push({ x, y, building: oldCell.building, size: BUILDINGS[oldCell.building.type]?.size || 1 });
        }
        const dest = mapTile(x, y);
        newGrid[dest.y][dest.x] = {
          terrain: oldCell.terrain,
          building: null,
          decoSeed: oldCell.decoSeed,
        };
      }
    }

    for (const item of anchors) {
      const nextPos = this.mapFootprintTopLeft(item.x, item.y, item.size, mapTile);
      this.stampBuilding(newGrid, nextPos.x, nextPos.y, item.building);
    }

    s.grid = newGrid;
    s.gridW = newW;
    s.gridH = newH;
    s.gridRotated = wantRotated;

    for (const bird of s.birds) {
      const home = mapTile(bird.homeX, bird.homeY);
      bird.homeX = home.x;
      bird.homeY = home.y;

      const pos = mapWorld(bird.x, bird.y);
      bird.x = pos.x;
      bird.y = pos.y;

      const start = mapWorld(bird.startX, bird.startY);
      bird.startX = start.x;
      bird.startY = start.y;

      const target = mapWorld(bird.targetX, bird.targetY);
      bird.targetX = target.x;
      bird.targetY = target.y;
    }

    const camPos = mapWorld(s.camera.x, s.camera.y);
    s.camera.x = camPos.x;
    s.camera.y = camPos.y;
    if (s.camera.targetX !== null && s.camera.targetY !== null) {
      const camTarget = mapWorld(s.camera.targetX, s.camera.targetY);
      s.camera.targetX = camTarget.x;
      s.camera.targetY = camTarget.y;
    }

    if (prevSelectedAnchor) {
      s.selectedTile = this.mapFootprintTopLeft(
        prevSelectedAnchor.x,
        prevSelectedAnchor.y,
        prevSelectedAnchor.size,
        mapTile
      );
    } else if (s.selectedTile) {
      s.selectedTile = mapTile(s.selectedTile.x, s.selectedTile.y);
    }
    if (s.hoverTile) {
      s.hoverTile = mapTile(s.hoverTile.x, s.hoverTile.y);
    }

    for (const ft of s.floatingTexts) {
      const p = mapWorld(ft.x, ft.y);
      ft.x = p.x;
      ft.y = p.y;
    }
  }

  // ---- 保存・復元 ----
  saveGame() {
    try {
      const s = this.state;
      const buildings = [];
      const waterTiles = [];
      for (let y = 0; y < s.gridH; y++) {
        for (let x = 0; x < s.gridW; x++) {
          const cell = s.grid[y][x];
          const c = s.gridRotated ? this.tileToLandscape(x, y) : { x, y };
          if (cell.terrain === 'water') {
            waterTiles.push([c.x, c.y]);
          }
          const b = cell.building;
          if (b && !b.partOf) {
            const size = BUILDINGS[b.type]?.size || 1;
            const bc = s.gridRotated
              ? this.mapFootprintTopLeft(x, y, size, (tx, ty) => this.tileToLandscape(tx, ty))
              : { x, y };
            buildings.push([bc.x, bc.y, b.type, b.level || 1]);
          }
        }
      }
      const payload = {
        villageName: s.villageName,
        resources: s.resources,
        rank: s.rank,
        points: s.points,
        unlockedBuildingLevel: s.unlockedBuildingLevel,
        rocksSeeded: s.rocksSeeded,
        day: s.day,
        timeOfDay: s.timeOfDay,
        alwaysDay: s.alwaysDay,
        season: s.season,
        claimedQuests: s.claimedQuests,
        stats: s.stats,
        mapW: GRID_W,
        mapH: GRID_H,
        waterTiles,
        buildings,
        birds: s.birds.map((b) => {
          const home = s.gridRotated ? this.tileToLandscape(b.homeX, b.homeY) : { x: b.homeX, y: b.homeY };
          return {
            id: b.id,
            name: b.name,
            speciesId: b.speciesId,
            personalityId: b.personalityId,
            friendship: b.friendship,
            homeX: home.x,
            homeY: home.y,
          };
        }),
        nextBirdId: s.nextBirdId,
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage errors
    }
  }

  loadGame() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (!data || !Array.isArray(data.buildings)) return;

      const s = this.state;
      s.villageName = data.villageName || s.villageName;
      if (data.resources) {
        s.resources = {
          eggs: data.resources.eggs ?? s.resources.eggs,
          wood: data.resources.wood ?? s.resources.wood,
          food: data.resources.food ?? s.resources.food,
          stone: typeof data.resources.stone === 'number' ? data.resources.stone : 25,
        };
      }
      if (data.rank) s.rank = data.rank;
      if (typeof data.points === 'number') s.points = Math.max(0, Math.floor(data.points));
      if (data.day) s.day = data.day;
      if (typeof data.timeOfDay === 'number') s.timeOfDay = data.timeOfDay;
      if (typeof data.alwaysDay === 'boolean') s.alwaysDay = data.alwaysDay;
      if (data.season && SEASONS[data.season]) s.season = data.season;
      if (Array.isArray(data.claimedQuests)) s.claimedQuests = data.claimedQuests;
      if (data.stats) s.stats = { ...s.stats, ...data.stats };
      if (data.nextBirdId) s.nextBirdId = data.nextBirdId;

      const savedW = typeof data.mapW === 'number' ? data.mapW : 24;
      const savedH = typeof data.mapH === 'number' ? data.mapH : 18;
      const offsetX = savedW < GRID_W ? Math.floor((GRID_W - savedW) / 2) : 0;
      const offsetY = savedH < GRID_H ? Math.floor((GRID_H - savedH) / 2) : 0;
      const isLegacySmallMap = savedW < GRID_W || savedH < GRID_H;

      const hasCustomTerrain = Array.isArray(data.waterTiles);
      for (let y = 0; y < GRID_H; y++) {
        for (let x = 0; x < GRID_W; x++) {
          const inOldArea =
            x >= offsetX && x < offsetX + savedW && y >= offsetY && y < offsetY + savedH;
          if (!isLegacySmallMap || inOldArea) {
            s.grid[y][x].building = null;
            if (hasCustomTerrain) s.grid[y][x].terrain = 'grass';
          }
        }
      }
      if (hasCustomTerrain) {
        for (const [wx, wy] of data.waterTiles) {
          const tx = wx + offsetX;
          const ty = wy + offsetY;
          if (s.grid[ty]?.[tx]) s.grid[ty][tx].terrain = 'water';
        }
      }
      let maxLoadedLv = 1;
      let hasRock = false;
      for (const entry of data.buildings) {
        const [rawX, rawY, type, rawLevel] = entry;
        const x = rawX + offsetX;
        const y = rawY + offsetY;
        const size = BUILDINGS[type]?.size || 1;
        if (
          BUILDINGS[type] &&
          x >= 0 &&
          y >= 0 &&
          x + size <= GRID_W &&
          y + size <= GRID_H
        ) {
          const level = isUpgradeableBuilding(type)
            ? Math.max(1, Math.min(MAX_BUILDING_LEVEL, Number(rawLevel) || 1))
            : 1;
          if (level > maxLoadedLv) maxLoadedLv = level;
          if (type === 'rock') hasRock = true;
          this.stampBuilding(s.grid, x, y, { type, level, placedAt: 0, synergies: [] });
        }
      }
      if (!data.rocksSeeded && !hasRock) {
        const fallbackRocks = [
          [24, 15], [25, 16], [23, 21],
          [17, 20], [30, 16], [31, 18],
          [11, 24], [25, 5],
        ];
        for (const [rx, ry] of fallbackRocks) {
          if (s.grid[ry]?.[rx]?.terrain === 'grass' && !s.grid[ry][rx].building) {
            s.grid[ry][rx].building = { type: 'rock', level: 1, placedAt: 0, synergies: [] };
          }
        }
      }
      s.rocksSeeded = true;
      if (typeof data.unlockedBuildingLevel === 'number') {
        s.unlockedBuildingLevel = Math.max(maxLoadedLv, Math.min(MAX_BUILDING_LEVEL, Math.floor(data.unlockedBuildingLevel)));
      } else {
        s.unlockedBuildingLevel = maxLoadedLv;
      }

      s.birds = [];
      if (Array.isArray(data.birds)) {
        for (const b of data.birds) {
          const hx = (typeof b.homeX === 'number' ? b.homeX : 8) + offsetX;
          const hy = (typeof b.homeY === 'number' ? b.homeY : 8) + offsetY;
          s.birds.push(this.instantiateBird(b, hx, hy));
        }
      }
    } catch {
      // ignore malformed save
    }
  }

  resetVillage() {
    localStorage.removeItem(SAVE_KEY);
    this.state = this.createInitialState();
    this.syncLayoutMode(true);
    this.recomputeVillageMetrics(false);
    this.syncBirdsToCapacity(false);
    this.audio.playClick();
    this.showToast('あたらしい原っぱからことり村をはじめました！🌱');
    this.renderUI();
  }

  // ---- ヘルパー・建築判定 ----
  countBuilding(typeId) {
    let count = 0;
    for (let y = 0; y < this.state.gridH; y++) {
      for (let x = 0; x < this.state.gridW; x++) {
        const b = this.state.grid[y][x].building;
        if (b && !b.partOf && b.type === typeId) count++;
      }
    }
    return count;
  }

  hasResources(cost) {
    const r = this.state.resources;
    return (
      r.eggs >= (cost.eggs || 0) &&
      r.wood >= (cost.wood || 0) &&
      r.food >= (cost.food || 0) &&
      r.stone >= (cost.stone || 0)
    );
  }

  formatResources(res, prefix = '') {
    if (!res) return '';
    const parts = [];
    if (res.eggs) parts.push(`${prefix}🥚${res.eggs}`);
    if (res.wood) parts.push(`${prefix}🪵${res.wood}`);
    if (res.food) parts.push(`${prefix}🌾${res.food}`);
    if (res.stone) parts.push(`${prefix}🪨${res.stone}`);
    return parts.join(' ');
  }

  canPlace(x, y, buildingId) {
    const def = BUILDINGS[buildingId];
    if (!def) return { ok: false, reason: '不明な建物' };
    const size = def.size || 1;
    if (x < 0 || y < 0 || x + size > this.state.gridW || y + size > this.state.gridH) {
      return { ok: false, reason: size >= 2 ? '2×2のスペースが村の外にはみ出しています' : '村の外です' };
    }
    if (this.state.rank < def.unlockRank) {
      return { ok: false, reason: `村ランク★${def.unlockRank}で解放されます` };
    }
    for (let dy = 0; dy < size; dy++) {
      for (let dx = 0; dx < size; dx++) {
        const cell = this.state.grid[y + dy][x + dx];
        if (cell.building) {
          if (def.isTerrainTool) {
            return {
              ok: false,
              reason: def.targetTerrain === 'grass' ? '先に橋などをかたづけてね' : '建物がある場所は掘れません',
            };
          }
          return { ok: false, reason: size >= 2 ? '2×2の範囲にすでに何か建っています' : 'すでに何か建っています' };
        }
        if (def.placeOn === 'water' && cell.terrain !== 'water') {
          return { ok: false, reason: def.isTerrainTool ? '川の上だけ埋め立てできます' : '川の上にだけ置けます' };
        }
        if (def.placeOn === 'land' && cell.terrain !== 'grass') {
          return { ok: false, reason: def.isTerrainTool ? 'すでに川です' : size >= 2 ? '2×2すべて草地の上に置いてね' : '草地の上にだけ置けます' };
        }
      }
    }
    if (!this.hasResources(def.cost)) {
      return { ok: false, reason: 'たまご・材料がたりません' };
    }
    return { ok: true };
  }

  getNeighbors(x, y, size = 1) {
    const res = [];
    for (let ny = y - 1; ny <= y + size; ny++) {
      for (let nx = x - 1; nx <= x + size; nx++) {
        if (nx >= x && nx < x + size && ny >= y && ny < y + size) continue;
        if (nx >= 0 && ny >= 0 && nx < this.state.gridW && ny < this.state.gridH) {
          res.push({ x: nx, y: ny, cell: this.state.grid[ny][nx] });
        }
      }
    }
    return res;
  }

  previewSynergiesAt(x, y, buildingId) {
    const matches = [];
    const size = BUILDINGS[buildingId]?.size || 1;
    const neighbors = this.getNeighbors(x, y, size);

    for (const rule of SYNERGY_RULES) {
      if (rule.source !== buildingId) continue;
      for (const nb of neighbors) {
        const matchWater = rule.near.includes('water') && nb.cell.terrain === 'water';
        const matchB = nb.cell.building && rule.near.includes(nb.cell.building.type);
        if (matchWater || matchB) {
          matches.push({ label: rule.label, nx: nb.x, ny: nb.y });
          break;
        }
      }
    }

    const targetKey = buildingId === 'dig_water' ? 'water' : buildingId;
    const seenAnchors = new Set();
    for (const nb of neighbors) {
      const nbType = nb.cell.building?.type;
      if (!nbType) continue;
      const anchor = this.getBuildingAnchor(nb.x, nb.y);
      const aKey = anchor ? `${anchor.x},${anchor.y}` : `${nb.x},${nb.y}`;
      if (seenAnchors.has(aKey)) continue;
      seenAnchors.add(aKey);
      for (const rule of SYNERGY_RULES) {
        if (rule.source === nbType && rule.near.includes(targetKey)) {
          matches.push({ label: rule.label, nx: nb.x, ny: nb.y });
        }
      }
    }

    return matches;
  }

  placeBuilding(x, y, buildingId) {
    const check = this.canPlace(x, y, buildingId);
    if (!check.ok) {
      if (!this.isPainting) {
        this.audio.playError();
        this.addFloatingText(
          x * TILE_SIZE + TILE_SIZE / 2,
          y * TILE_SIZE + 14,
          check.reason,
          '#c94a4a'
        );
      }
      return false;
    }

    const def = BUILDINGS[buildingId];
    this.state.resources.eggs -= def.cost.eggs || 0;
    this.state.resources.wood -= def.cost.wood || 0;
    this.state.resources.food -= def.cost.food || 0;
    this.state.resources.stone -= def.cost.stone || 0;

    if (def.isTerrainTool) {
      this.state.grid[y][x].terrain = def.targetTerrain;
      if (def.targetTerrain === 'water') {
        for (const bird of this.state.birds) {
          const btx = Math.floor(bird.x / TILE_SIZE);
          const bty = Math.floor(bird.y / TILE_SIZE);
          if (btx === x && bty === y && bird.state !== 'fly') {
            const dest = this.pickBirdDestination(bird);
            bird.startX = bird.x;
            bird.startY = bird.y;
            bird.targetX = dest.x;
            bird.targetY = dest.y;
            bird.flightDist = Math.max(24, Math.hypot(dest.x - bird.x, dest.y - bird.y));
            bird.state = 'fly';
          }
        }
      }

      const prevSynergies = this.state.stats.synergyCount;
      this.recomputeVillageMetrics(true);

      const cx = x * TILE_SIZE + TILE_SIZE / 2;
      const cy = y * TILE_SIZE + 16;
      if (this.state.stats.synergyCount > prevSynergies) {
        this.audio.playSynergy();
        this.addFloatingText(cx, cy - 8, '✨ 川辺コンボ発動！', '#d4821c');
      } else if (def.targetTerrain === 'water') {
        this.audio.playSplash();
        this.addFloatingText(cx, cy, '🌊 川ができた！', '#2b86ad');
      } else {
        this.audio.playPlace();
        this.addFloatingText(cx, cy, '🌿 うめたてた！', '#3d7a3c');
      }

      this.saveGame();
      this.uiDirty = true;
      return true;
    }

    const size = def.size || 1;
    this.stampBuilding(this.state.grid, x, y, {
      type: buildingId,
      level: 1,
      placedAt: this.state.animTime,
      synergies: [],
    });
    this.state.stats.buildingsPlaced++;

    const prevSynergies = this.state.stats.synergyCount;
    this.recomputeVillageMetrics(true);
    this.syncBirdsToCapacity(true);

    const cx = (x + size / 2) * TILE_SIZE;
    const cy = y * TILE_SIZE + 16;

    if (this.state.stats.synergyCount > prevSynergies) {
      this.audio.playSynergy();
      const b = this.state.grid[y][x].building;
      const synLabel = b.synergies[0]?.label || 'ほのぼのコンボ！';
      this.addFloatingText(cx, cy - 8, `✨ ${synLabel}`, '#d4821c');
    } else {
      this.audio.playPlace();
      this.addFloatingText(cx, cy, `${def.icon} 完成！`, '#3d7a3c');
    }

    this.saveGame();
    this.uiDirty = true;
    return true;
  }

  getNextLevelUnlockMission() {
    const unlocked = this.state.unlockedBuildingLevel || 1;
    if (unlocked >= MAX_BUILDING_LEVEL) return null;
    return LEVEL_UNLOCK_MISSIONS.find((m) => m.targetLevel === unlocked + 1) || null;
  }

  canCompleteLevelUnlock(mission) {
    if (!mission) return { ok: false, reason: '開放済みです' };
    if ((this.state.unlockedBuildingLevel || 1) >= mission.targetLevel) {
      return { ok: false, reason: 'すでに開放済みです' };
    }
    if (this.state.rank < (mission.minRank || 1)) {
      return { ok: false, reason: `村ランク★${mission.minRank}以上で挑戦できます` };
    }
    if (!this.hasResources(mission.cost)) {
      return { ok: false, reason: 'たまご・材料がたりません' };
    }
    return { ok: true };
  }

  completeLevelUnlockMission() {
    const mission = this.getNextLevelUnlockMission();
    const check = this.canCompleteLevelUnlock(mission);
    if (!check.ok) {
      this.audio.playError();
      this.showToast(`🔒 ${check.reason}`);
      return false;
    }

    this.state.resources.eggs -= mission.cost.eggs || 0;
    this.state.resources.wood -= mission.cost.wood || 0;
    this.state.resources.food -= mission.cost.food || 0;
    this.state.resources.stone -= mission.cost.stone || 0;
    this.state.unlockedBuildingLevel = mission.targetLevel;

    this.audio.playFanfare();
    this.showToast(
      `🔨 開放ミッション「${mission.title}」達成！すべての施設を Lv.${mission.targetLevel} まで強化できるようになりました！`,
      4800
    );
    this.saveGame();
    this.renderUI();
    return true;
  }

  upgradeBuilding(x, y) {
    const anchor = this.getBuildingAnchor(x, y);
    if (!anchor) return false;
    const { x: ax, y: ay, building: b, size } = anchor;
    if (!isUpgradeableBuilding(b.type)) return false;

    const currentLevel = Math.max(1, Math.min(MAX_BUILDING_LEVEL, b.level || 1));
    if (currentLevel >= MAX_BUILDING_LEVEL) return false;
    if (currentLevel >= (this.state.unlockedBuildingLevel || 1)) {
      this.audio.playError();
      this.showToast(`🔒 Lv.${currentLevel + 1} への強化は開放ミッションで解禁できます！`);
      return false;
    }

    const cost = getUpgradeCost(b.type, currentLevel);
    if (!cost || !this.hasResources(cost)) {
      this.audio.playError();
      this.showToast('たまご・材料がたりません！');
      return false;
    }

    this.state.resources.eggs -= cost.eggs || 0;
    this.state.resources.wood -= cost.wood || 0;
    this.state.resources.food -= cost.food || 0;
    this.state.resources.stone -= cost.stone || 0;

    b.level = currentLevel + 1;
    b.placedAt = this.state.animTime;

    this.recomputeVillageMetrics(true);
    this.syncBirdsToCapacity(true);

    const def = BUILDINGS[b.type];
    const cx = (ax + size / 2) * TILE_SIZE;
    const cy = ay * TILE_SIZE + 14;
    this.audio.playLevelUp(b.level);
    this.addFloatingText(
      cx,
      cy,
      b.level >= MAX_BUILDING_LEVEL ? `👑 ${def.name} Lv.5 MAX！` : `⬆️ Lv.${b.level}！`,
      b.level >= MAX_BUILDING_LEVEL ? '#d47412' : '#3b8244'
    );
    if (b.level >= MAX_BUILDING_LEVEL) {
      this.showToast(`👑 「${def.name}」が最大レベル（Lv.5 MAX）になりました！`);
    }

    this.saveGame();
    this.uiDirty = true;
    return true;
  }

  removeBuilding(x, y) {
    const anchor = this.getBuildingAnchor(x, y);
    if (!anchor) return false;
    const { x: ax, y: ay, building: b, size } = anchor;

    const invested = getTotalInvestedCost(b.type, b.level || 1);
    const refEggs = Math.floor((invested.eggs || 0) * 0.5);
    const refWood = Math.floor((invested.wood || 0) * 0.5);
    const refFood = Math.floor((invested.food || 0) * 0.5);
    const refStone = Math.floor((invested.stone || 0) * 0.5);
    this.state.resources.eggs += refEggs;
    this.state.resources.wood += refWood;
    this.state.resources.food += refFood;
    this.state.resources.stone += refStone;

    for (let dy = 0; dy < size; dy++) {
      for (let dx = 0; dx < size; dx++) {
        if (this.state.grid[ay + dy]?.[ax + dx]) {
          this.state.grid[ay + dy][ax + dx].building = null;
        }
      }
    }
    if (this.state.selectedTile?.x === ax && this.state.selectedTile?.y === ay) {
      this.state.selectedTile = null;
    }

    this.audio.playRemove();
    this.addFloatingText(
      (ax + size / 2) * TILE_SIZE,
      ay * TILE_SIZE + 18,
      refEggs > 0 ? `かたづけ (+🥚${refEggs})` : 'かたづけ',
      '#7a5c45'
    );

    this.recomputeVillageMetrics(false);
    this.syncBirdsToCapacity(false);
    this.saveGame();
    this.uiDirty = true;
    return true;
  }

  recomputeVillageMetrics(allowRankUp = true) {
    let happiness = 0;
    let totalSynergies = 0;
    const rates = { eggs: 2, wood: 1, food: 1, stone: 1 };

    for (let y = 0; y < this.state.gridH; y++) {
      for (let x = 0; x < this.state.gridW; x++) {
        const b = this.state.grid[y][x].building;
        if (!b || b.partOf) continue;
        const def = BUILDINGS[b.type];
        if (!def) continue;

        const neighbors = this.getNeighbors(x, y, def.size || 1);
        const activeSynergies = [];
        let mult = 1;
        let bonusHappy = 0;

        for (const rule of SYNERGY_RULES) {
          if (rule.source !== b.type) continue;
          const found = neighbors.some((nb) => {
            if (rule.near.includes('water') && nb.cell.terrain === 'water') return true;
            if (nb.cell.building && rule.near.includes(nb.cell.building.type)) return true;
            return false;
          });
          if (found) {
            activeSynergies.push(rule);
            mult += rule.bonusMult;
            bonusHappy += rule.bonusHappiness;
          }
        }

        b.synergies = activeSynergies;
        totalSynergies += activeSynergies.length;

        const stats = getBuildingLevelStats(b.type, b.level || 1);
        happiness += stats.happiness + bonusHappy;
        if (stats.produces) {
          rates.eggs += Math.round((stats.produces.eggs || 0) * mult);
          rates.wood += Math.round((stats.produces.wood || 0) * mult);
          rates.food += Math.round((stats.produces.food || 0) * mult);
          rates.stone += Math.round((stats.produces.stone || 0) * mult);
        }
      }
    }

    const birdBonus = this.state.birds.reduce((sum, b) => sum + Math.min(5, b.friendship), 0);
    this.state.happiness = Math.round(happiness + birdBonus);
    this.state.rates = rates;
    this.state.stats.synergyCount = totalSynergies;

    let newRank = 1;
    for (const r of VILLAGE_RANKS) {
      if (this.state.happiness >= r.minHappiness) newRank = r.rank;
    }

    if (newRank > this.state.rank) {
      const prevRank = this.state.rank;
      this.state.rank = newRank;
      if (allowRankUp) {
        for (let r = prevRank + 1; r <= newRank; r++) {
          const rInfo = VILLAGE_RANKS.find((item) => item.rank === r);
          if (rInfo?.reward) {
            this.state.resources.eggs += rInfo.reward.eggs || 0;
            this.state.resources.wood += rInfo.reward.wood || 0;
            this.state.resources.food += rInfo.reward.food || 0;
            this.state.resources.stone += rInfo.reward.stone || 0;
            this.state.points += rInfo.reward.points || 0;
          }
        }
        const info = VILLAGE_RANKS.find((r) => r.rank === newRank);
        const ptsText = info?.reward?.points ? `（ボーナス ✨+${info.reward.points}P）` : '';
        this.audio.playFanfare();
        this.showToast(
          `🎉 村ランク ★${newRank}「${info.title}」になりました！（★${prevRank}→★${newRank}）${ptsText}`,
          5200
        );
      }
    }
  }

  // ---- 住鳥管理＆AI ----
  getBirdCapacity() {
    let cap = 0;
    for (let y = 0; y < this.state.gridH; y++) {
      for (let x = 0; x < this.state.gridW; x++) {
        const b = this.state.grid[y][x].building;
        if (b && !b.partOf && BUILDINGS[b.type]?.capacity) {
          cap += getBuildingLevelStats(b.type, b.level || 1).capacity;
        }
      }
    }
    return Math.max(2, cap);
  }

  getHomeTiles() {
    const homes = [];
    for (let y = 0; y < this.state.gridH; y++) {
      for (let x = 0; x < this.state.gridW; x++) {
        const b = this.state.grid[y][x].building;
        if (b && !b.partOf && BUILDINGS[b.type]?.capacity) {
          homes.push({ x, y, cap: getBuildingLevelStats(b.type, b.level || 1).capacity });
        }
      }
    }
    return homes;
  }

  instantiateBird(seedData, hx, hy) {
    const spawnX = (hx + 0.5) * TILE_SIZE + (Math.random() - 0.5) * 20;
    const spawnY = (hy + 0.9) * TILE_SIZE + 8;
    return {
      id: seedData.id,
      name: seedData.name,
      speciesId: seedData.speciesId,
      personalityId: seedData.personalityId,
      friendship: seedData.friendship ?? 1,
      homeX: hx,
      homeY: hy,
      x: spawnX,
      y: spawnY,
      startX: spawnX,
      startY: spawnY,
      targetX: spawnX,
      targetY: spawnY,
      altitude: 0,
      flightDist: 0,
      dir: Math.random() < 0.5 ? -1 : 1,
      state: 'idle', // 'idle' | 'walk' | 'fly' | 'activity' | 'nap'
      activity: null,
      pendingActivity: null,
      timer: 1 + Math.random() * 2.5,
      petTimer: 0,
      emote: null,
      emoteTimer: 0,
      speechText: null,
      speechTimer: 0,
      seed: Math.random() * 100,
    };
  }

  syncBirdsToCapacity(announce = true) {
    const cap = this.getBirdCapacity();
    const homes = this.getHomeTiles();

    while (this.state.birds.length > cap) {
      this.state.birds.pop();
    }

    while (this.state.birds.length < cap) {
      const usedNames = new Set(this.state.birds.map((b) => b.name));
      const pool = BIRD_NAMES.filter((n) => !usedNames.has(n));
      const name = pool.length > 0
        ? pool[Math.floor(Math.random() * pool.length)]
        : `ことり${this.state.nextBirdId}`;
      const speciesCounts = new Map();
      for (const b of this.state.birds) {
        speciesCounts.set(b.speciesId, (speciesCounts.get(b.speciesId) || 0) + 1);
      }
      let species = BIRD_SPECIES[0];
      let minCount = Infinity;
      for (const sp of BIRD_SPECIES) {
        const cnt = speciesCounts.get(sp.id) || 0;
        if (cnt < minCount) {
          minCount = cnt;
          species = sp;
        }
      }
      const personality = BIRD_PERSONALITIES[Math.floor(Math.random() * BIRD_PERSONALITIES.length)];
      const home = homes[this.state.birds.length % Math.max(1, homes.length)] || { x: Math.floor(this.state.gridW / 2), y: Math.floor(this.state.gridH / 2) };

      const bird = this.instantiateBird(
        {
          id: this.state.nextBirdId++,
          name,
          speciesId: species.id,
          personalityId: personality.id,
          friendship: 1,
        },
        home.x,
        home.y
      );
      bird.emote = '✨';
      bird.emoteTimer = 3.5;
      this.state.birds.push(bird);

      if (announce) {
        const icon = species.icon || '🐦';
        this.audio.playChirp(species.pitch, species.voice);
        this.showToast(`${icon} 新しい住鳥「${bird.name}」（${species.name}）が村に飛んできました！`);
        this.addFloatingText(bird.x, bird.y - 28, `${icon} ${bird.name}が仲間入り！`, '#d96550');
      }
    }
  }

  isTileWalkable(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= this.state.gridW || ty >= this.state.gridH) return false;
    const cell = this.state.grid[ty][tx];
    if (cell.terrain === 'water') {
      return cell.building?.type === 'bridge';
    }
    return true;
  }

  pickBirdDestination(bird) {
    const personality = BIRD_PERSONALITIES.find((p) => p.id === bird.personalityId);
    const interestTiles = [];
    const pathTiles = [];

    for (let y = 0; y < this.state.gridH; y++) {
      for (let x = 0; x < this.state.gridW; x++) {
        const b = this.state.grid[y][x].building;
        if (!b || b.partOf) continue;
        const def = BUILDINGS[b.type];
        const size = def?.size || 1;
        if (b.type === 'path' || b.type === 'bridge') {
          pathTiles.push({ x, y, size: 1, activity: null });
        } else if (def?.activity || b.type === 'flowers' || b.type === 'fountain' || b.type === 'grandfountain') {
          const weight = personality && (def?.activity === personality.favorite || b.type === personality.favorite) ? 3 : 1;
          for (let w = 0; w < weight; w++) {
            interestTiles.push({
              x,
              y,
              size,
              activity: def?.activity || (b.type === 'flowers' ? 'flowers' : 'admire'),
            });
          }
        } else if (b.type === 'tree' && Math.hypot(x - bird.homeX, y - bird.homeY) <= 10) {
          interestTiles.push({ x, y, size: 1, activity: 'nap' });
        }
      }
    }

    const roll = Math.random();
    if (interestTiles.length > 0 && roll < 0.62) {
      const pick = interestTiles[Math.floor(Math.random() * interestTiles.length)];
      const span = pick.size || 1;
      return {
        x: (pick.x + (span >= 2 ? 0.45 + Math.random() * 1.1 : 0.5)) * TILE_SIZE + (Math.random() - 0.5) * 14,
        y: (pick.y + (span >= 2 ? (pick.activity === 'bath' ? 0.75 + Math.random() * 0.65 : 1.1 + Math.random() * 0.6) : pick.activity === 'bath' ? 0.62 : 0.78)) * TILE_SIZE,
        nextActivity: pick.activity,
      };
    }

    if (pathTiles.length > 0 && roll < 0.85) {
      const pick = pathTiles[Math.floor(Math.random() * pathTiles.length)];
      return {
        x: (pick.x + 0.5) * TILE_SIZE + (Math.random() - 0.5) * 12,
        y: (pick.y + 0.55) * TILE_SIZE,
        nextActivity: null,
      };
    }

    for (let tries = 0; tries < 10; tries++) {
      const tx = Math.max(1, Math.min(this.state.gridW - 2, Math.floor(bird.x / TILE_SIZE) + Math.floor(Math.random() * 7) - 3));
      const ty = Math.max(1, Math.min(this.state.gridH - 2, Math.floor(bird.y / TILE_SIZE) + Math.floor(Math.random() * 7) - 3));
      if (this.isTileWalkable(tx, ty)) {
        return {
          x: (tx + 0.5) * TILE_SIZE + (Math.random() - 0.5) * 18,
          y: (ty + 0.6) * TILE_SIZE + (Math.random() - 0.5) * 14,
          nextActivity: null,
        };
      }
    }
    return { x: bird.x, y: bird.y, nextActivity: null };
  }

  finishBirdArrival(bird, activityEmote) {
    bird.x = bird.targetX;
    bird.y = bird.targetY;
    bird.altitude = 0;
    if (bird.pendingActivity) {
      bird.state = bird.pendingActivity === 'nap' ? 'nap' : 'activity';
      bird.activity = bird.pendingActivity;
      bird.emote = activityEmote[bird.activity] || '♪';
      bird.emoteTimer = 4.5;
      bird.timer = 4.2 + Math.random() * 4.5;
    } else {
      bird.state = 'idle';
      bird.activity = null;
      bird.timer = 1.6 + Math.random() * 2.5;
    }
    bird.pendingActivity = null;
  }

  updateBirds(dt) {
    const activityEmote = {
      bath: '💧',
      bakery: '🥐',
      cafe: '☕',
      park: '🪶',
      bench: '♪',
      flowers: '🌼',
      nap: '💤',
      farm: '🌾',
      admire: '✨',
    };

    for (const bird of this.state.birds) {
      if (bird.petTimer > 0) bird.petTimer = Math.max(0, bird.petTimer - dt);
      if (bird.emoteTimer > 0) bird.emoteTimer = Math.max(0, bird.emoteTimer - dt);
      if (bird.speechTimer > 0) {
        bird.speechTimer = Math.max(0, bird.speechTimer - dt);
        if (bird.speechTimer <= 0) bird.speechText = null;
      }

      if (bird.state === 'fly') {
        const dx = bird.targetX - bird.x;
        const dy = bird.targetY - bird.y;
        const dist = Math.hypot(dx, dy);
        const speed = 78;

        if (dist < 5) {
          this.finishBirdArrival(bird, activityEmote);
        } else {
          const step = Math.min(dist, speed * dt);
          bird.x += (dx / dist) * step;
          bird.y += (dy / dist) * step;
          if (Math.abs(dx) > 1) bird.dir = dx >= 0 ? 1 : -1;

          const total = Math.max(1, bird.flightDist);
          const traveled = Math.hypot(bird.x - bird.startX, bird.y - bird.startY);
          const progress = Math.max(0, Math.min(1, traveled / total));
          bird.altitude = Math.sin(progress * Math.PI) * 28;
        }
      } else if (bird.state === 'walk') {
        const dx = bird.targetX - bird.x;
        const dy = bird.targetY - bird.y;
        const dist = Math.hypot(dx, dy);

        const curTx = Math.floor(bird.x / TILE_SIZE);
        const curTy = Math.floor(bird.y / TILE_SIZE);
        const curB = this.state.grid[curTy]?.[curTx]?.building;
        const onPath = curB && (curB.type === 'path' || curB.type === 'bridge');
        const speed = onPath ? 54 : 38;

        if (dist < 4) {
          this.finishBirdArrival(bird, activityEmote);
        } else {
          const step = Math.min(dist, speed * dt);
          const nx = bird.x + (dx / dist) * step;
          const ny = bird.y + (dy / dist) * step;
          const nextTx = Math.floor(nx / TILE_SIZE);
          const nextTy = Math.floor(ny / TILE_SIZE);

          if (this.isTileWalkable(nextTx, nextTy)) {
            bird.x = nx;
            bird.y = ny;
            if (Math.abs(dx) > 1) bird.dir = dx >= 0 ? 1 : -1;
          } else {
            // 川に出会ったらふわっと羽ばたいて飛んで渡る！
            bird.startX = bird.x;
            bird.startY = bird.y;
            bird.flightDist = Math.max(24, dist);
            bird.state = 'fly';
          }
        }
      } else {
        bird.altitude = 0;
        bird.timer -= dt;
        if (bird.timer <= 0) {
          const dest = this.pickBirdDestination(bird);
          const dist = Math.hypot(dest.x - bird.x, dest.y - bird.y);
          bird.startX = bird.x;
          bird.startY = bird.y;
          bird.targetX = dest.x;
          bird.targetY = dest.y;
          bird.flightDist = Math.max(24, dist);
          bird.pendingActivity = dest.nextActivity;
          bird.activity = null;
          // 遠い目的地やときどき気まぐれに空を飛ぶ
          const shouldFly = dist > 145 || (dist > 70 && Math.random() < 0.28);
          bird.state = shouldFly ? 'fly' : 'walk';
        }
      }
    }
  }

  petBird(bird) {
    const sp = BIRD_SPECIES.find((s) => s.id === bird.speciesId);
    bird.petTimer = 2.0;
    bird.friendship = Math.min(99, bird.friendship + 1);
    bird.speechText = PET_QUOTES[Math.floor(Math.random() * PET_QUOTES.length)];
    bird.speechTimer = 3.2;
    this.state.stats.totalPets++;
    this.state.selectedBirdId = bird.id;
    this.state.selectedTile = null;

    // ほっこりお礼たまご
    const gift = 2;
    this.state.resources.eggs += gift;
    this.audio.playHeart(sp?.pitch || 1.0, sp?.voice);
    this.addFloatingText(bird.x, bird.y - (bird.altitude || 0) - 28, `♥ +🥚${gift}`, '#e85d75');

    this.recomputeVillageMetrics(true);
    this.uiDirty = true;
  }

  // ---- クエスト ----
  getActiveQuests() {
    return QUESTS.filter((q) => !this.state.claimedQuests.includes(q.id)).slice(0, 3);
  }

  claimQuest(questId) {
    const q = QUESTS.find((item) => item.id === questId);
    if (!q || this.state.claimedQuests.includes(questId)) return;
    if (!q.check(this.state)) return;

    this.state.claimedQuests.push(questId);
    this.state.resources.eggs += q.reward.eggs || 0;
    this.state.resources.wood += q.reward.wood || 0;
    this.state.resources.food += q.reward.food || 0;
    this.state.resources.stone += q.reward.stone || 0;

    this.audio.playFanfare();
    this.showToast(
      `🎁 お願い「${q.title}」達成！ ${this.formatResources(q.reward, '+')}`,
      4200
    );
    this.saveGame();
    this.renderUI();
  }

  // ---- メインループ ----
  loop(now) {
    const rawDt = Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    const simDt = rawDt * this.state.speed;

    this.state.animTime += rawDt;

    this.updateCamera(rawDt);

    if (simDt > 0) {
      // 「ずっと昼」モードでも日数は150秒ごとに進み、毎日ほのぼのPが付与される
      this.state.timeOfDay += simDt / 150;
      if (this.state.timeOfDay >= 1) {
        const daysPassed = Math.floor(this.state.timeOfDay);
        this.state.timeOfDay -= daysPassed;
        this.state.day += daysPassed;
        const dailyPts = Math.max(0, Math.floor(this.state.happiness)) * daysPassed;
        if (dailyPts > 0) {
          this.state.points += dailyPts;
          this.audio.playEgg();
          this.showToast(`🌅 ${this.state.day}日目！ほのぼのボーナス ✨+${dailyPts}P 獲得！`, 4200);
        }
        this.saveGame();
        this.uiDirty = true;
      }

      this.updateBirds(simDt);

      this.prodTimer += simDt;
      if (this.prodTimer >= 6.0) {
        this.prodTimer -= 6.0;
        this.produceResources();
      }
    }

    for (let i = this.state.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.state.floatingTexts[i];
      ft.y -= 24 * rawDt;
      ft.life -= rawDt;
      if (ft.life <= 0) this.state.floatingTexts.splice(i, 1);
    }

    this.saveTimer += rawDt;
    if (this.saveTimer >= 12) {
      this.saveTimer = 0;
      this.saveGame();
    }

    this.renderer.render(this.state, rawDt);

    if (this.uiDirty) {
      this.uiDirty = false;
      this.renderUI();
    }

    requestAnimationFrame((t) => this.loop(t));
  }

  produceResources() {
    const r = this.state.rates;
    this.state.resources.eggs += r.eggs;
    this.state.resources.wood += r.wood;
    this.state.resources.food += r.food;
    this.state.resources.stone += r.stone;

    const producers = [];
    for (let y = 0; y < this.state.gridH; y++) {
      for (let x = 0; x < this.state.gridW; x++) {
        const b = this.state.grid[y][x].building;
        if (b && !b.partOf && BUILDINGS[b.type]?.produces) {
          producers.push({ x, y, type: b.type, level: b.level || 1, size: BUILDINGS[b.type]?.size || 1 });
        }
      }
    }
    if (producers.length > 0) {
      const sample = producers[Math.floor(Math.random() * producers.length)];
      const p = getBuildingLevelStats(sample.type, sample.level).produces || {};
      const parts = [];
      if (p.eggs) parts.push(`🥚+${p.eggs}`);
      if (p.wood) parts.push(`🪵+${p.wood}`);
      if (p.food) parts.push(`🌾+${p.food}`);
      if (p.stone) parts.push(`🪨+${p.stone}`);
      if (parts.length) {
        this.addFloatingText(
          (sample.x + sample.size / 2) * TILE_SIZE,
          sample.y * TILE_SIZE + 12,
          parts.join(' '),
          '#8c5a2b'
        );
      }
    }
    this.uiDirty = true;
  }

  addFloatingText(x, y, text, color) {
    this.state.floatingTexts.push({ x, y, text, color, life: 1.5, maxLife: 1.5 });
  }

  updateCamera(dt) {
    const cam = this.state.camera;
    const panSpeed = 420 / cam.zoom;
    let moved = false;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) { cam.x -= panSpeed * dt; moved = true; }
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) { cam.x += panSpeed * dt; moved = true; }
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) { cam.y -= panSpeed * dt; moved = true; }
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) { cam.y += panSpeed * dt; moved = true; }

    if (moved) {
      cam.targetX = null;
      cam.targetY = null;
    } else if (cam.targetX !== null && cam.targetY !== null) {
      cam.x += (cam.targetX - cam.x) * Math.min(1, dt * 7);
      cam.y += (cam.targetY - cam.y) * Math.min(1, dt * 7);
      if (Math.hypot(cam.targetX - cam.x, cam.targetY - cam.y) < 2) {
        cam.targetX = null;
        cam.targetY = null;
      }
    }

    const maxX = this.state.gridW * TILE_SIZE;
    const maxY = this.state.gridH * TILE_SIZE;
    cam.x = Math.max(0, Math.min(maxX, cam.x));
    cam.y = Math.max(0, Math.min(maxY, cam.y));
  }

  // ---- レイアウト自動切替（縦長 / 横長） ----
  computeIdealZoom() {
    const rect = this.canvas.getBoundingClientRect();
    const w = rect.width || window.innerWidth;
    const h = rect.height || window.innerHeight;
    if (this.isPortrait) {
      return Math.max(0.65, Math.min(1.15, Math.min(w / 960, h / 1100) * 1.05));
    }
    return Math.max(0.95, Math.min(1.45, Math.min(w / 1280, h / 860) * 1.15));
  }

  updateHudOffsetVar() {
    const hud = document.getElementById('top-hud');
    if (!hud) return;
    const h = Math.ceil(hud.getBoundingClientRect().height);
    if (h > 0) {
      document.documentElement.style.setProperty('--top-hud-height', `${h}px`);
    }
  }

  syncLayoutMode(adjustZoom = false) {
    const prevPortrait = this.isPortrait;
    this.isPortrait = this.portraitQuery.matches;
    document.body.classList.toggle('layout-portrait', this.isPortrait);
    this.setGridOrientation(this.isPortrait);

    if (!this.userToggledQuests) {
      this.state.questsCollapsed = this.isPortrait && window.innerHeight < 700;
    }

    this.updateHudOffsetVar();

    if (adjustZoom || prevPortrait !== this.isPortrait) {
      requestAnimationFrame(() => {
        this.updateHudOffsetVar();
        this.state.camera.zoom = this.computeIdealZoom();
      });
    }
  }

  // ---- 座標変換・入力 ----
  screenToWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const cam = this.state.camera;
    return {
      x: (sx - rect.width / 2) / cam.zoom + cam.x,
      y: (sy - rect.height / 2) / cam.zoom + cam.y,
    };
  }

  findBirdAt(wx, wy) {
    let best = null;
    let bestDist = 24;
    for (const bird of this.state.birds) {
      const by = bird.y - (bird.altitude || 0) - 8;
      const d = Math.hypot(bird.x - wx, by - wy);
      if (d < bestDist) {
        bestDist = d;
        best = bird;
      }
    }
    return best;
  }

  bindEvents() {
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    this.canvas.addEventListener('pointerdown', (e) => {
      this.canvas.setPointerCapture(e.pointerId);
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (this.activePointers.size === 2) {
        const pts = [...this.activePointers.values()];
        this.pinchStartDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        this.pinchStartZoom = this.state.camera.zoom;
        this.isDraggingCamera = false;
        this.isPainting = false;
        this.dragMoved = true;
        return;
      }

      const isRightOrMiddle = e.button === 1 || e.button === 2;
      const world = this.screenToWorld(e.clientX, e.clientY);
      const tx = Math.floor(world.x / TILE_SIZE);
      const ty = Math.floor(world.y / TILE_SIZE);

      this.dragMoved = false;
      this.dragStart = {
        x: e.clientX,
        y: e.clientY,
        camX: this.state.camera.x,
        camY: this.state.camera.y,
      };

      if (isRightOrMiddle || this.state.tool === 'inspect') {
        this.isDraggingCamera = true;
      } else if (
        this.state.tool === 'build' &&
        ['path', 'flowers', 'tree', 'rock', 'bridge', 'dig_water', 'fill_land'].includes(this.state.selectedBuildingId)
      ) {
        this.isPainting = true;
        this.placeBuilding(tx, ty, this.state.selectedBuildingId);
      } else if (this.state.tool === 'build') {
        this.placeBuilding(tx, ty, this.state.selectedBuildingId);
      } else if (this.state.tool === 'remove') {
        this.isPainting = true;
        this.removeBuilding(tx, ty);
      }
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (this.activePointers.has(e.pointerId)) {
        this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }
      if (this.activePointers.size === 2 && this.pinchStartDist) {
        const pts = [...this.activePointers.values()];
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        if (dist > 0) {
          this.state.camera.zoom = Math.max(0.25, Math.min(2.0, this.pinchStartZoom * (dist / this.pinchStartDist)));
        }
        return;
      }

      const world = this.screenToWorld(e.clientX, e.clientY);
      const tx = Math.floor(world.x / TILE_SIZE);
      const ty = Math.floor(world.y / TILE_SIZE);
      this.state.hoverTile = tx >= 0 && ty >= 0 && tx < this.state.gridW && ty < this.state.gridH ? { x: tx, y: ty } : null;

      if (this.state.tool === 'inspect') {
        const hb = this.findBirdAt(world.x, world.y);
        this.state.hoverBirdId = hb ? hb.id : null;
        this.canvas.style.cursor = this.isDraggingCamera && this.dragMoved
          ? 'grabbing'
          : hb
          ? 'pointer'
          : 'grab';
      } else {
        this.state.hoverBirdId = null;
        this.canvas.style.cursor = this.state.tool === 'remove' ? 'not-allowed' : 'crosshair';
      }

      if (this.isDraggingCamera) {
        const dx = e.clientX - this.dragStart.x;
        const dy = e.clientY - this.dragStart.y;
        if (Math.hypot(dx, dy) > 5) {
          this.dragMoved = true;
          this.state.camera.targetX = null;
          this.state.camera.targetY = null;
          this.state.camera.x = this.dragStart.camX - dx / this.state.camera.zoom;
          this.state.camera.y = this.dragStart.camY - dy / this.state.camera.zoom;
        }
      } else if (this.isPainting && this.state.hoverTile) {
        if (this.state.tool === 'build') {
          this.placeBuilding(tx, ty, this.state.selectedBuildingId);
        } else if (this.state.tool === 'remove') {
          this.removeBuilding(tx, ty);
        }
      }
    });

    const endPointer = (e) => {
      this.activePointers.delete(e.pointerId);
      if (this.activePointers.size < 2) {
        this.pinchStartDist = null;
      }
      if (e.type === 'pointerup' && this.isDraggingCamera && !this.dragMoved && e.button === 0 && this.state.tool === 'inspect') {
        const world = this.screenToWorld(e.clientX, e.clientY);
        const bird = this.findBirdAt(world.x, world.y);
        if (bird) {
          this.petBird(bird);
        } else {
          const tx = Math.floor(world.x / TILE_SIZE);
          const ty = Math.floor(world.y / TILE_SIZE);
          const anchor = tx >= 0 && ty >= 0 && tx < this.state.gridW && ty < this.state.gridH
            ? this.getBuildingAnchor(tx, ty)
            : null;
          if (anchor) {
            this.state.selectedTile = { x: anchor.x, y: anchor.y };
            this.state.selectedBirdId = null;
            this.audio.playClick();
            this.uiDirty = true;
          } else {
            this.state.selectedTile = null;
            this.state.selectedBirdId = null;
            this.uiDirty = true;
          }
        }
      }
      if (this.activePointers.size === 0) {
        this.isDraggingCamera = false;
        this.isPainting = false;
      }
    };

    this.canvas.addEventListener('pointerup', endPointer);
    this.canvas.addEventListener('pointercancel', endPointer);

    this.canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.1 : 0.91;
        this.state.camera.zoom = Math.max(0.25, Math.min(2.0, this.state.camera.zoom * factor));
      },
      { passive: false }
    );

    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT') return;
      this.keys.add(e.code);
      if (e.code === 'Escape') {
        if (this.shopOpen) {
          this.closeShopModal();
        } else {
          this.setTool('inspect');
        }
      }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));

    document.getElementById('btn-inspect').addEventListener('click', () => this.setTool('inspect'));
    document.getElementById('btn-remove').addEventListener('click', () => this.setTool('remove'));
    document.getElementById('btn-speed').addEventListener('click', () => {
      this.state.speed = this.state.speed === 1 ? 2 : this.state.speed === 2 ? 0 : 1;
      this.audio.playClick();
      this.renderUI();
    });
    document.getElementById('btn-day-mode').addEventListener('click', () => {
      this.state.alwaysDay = !this.state.alwaysDay;
      this.audio.playClick();
      this.showToast(this.state.alwaysDay ? '☀️ いつでも晴天モードにしました' : '🌙 朝・夕・夜の移ろいモードにしました');
      this.renderUI();
    });
    document.getElementById('btn-season').addEventListener('click', () => {
      const order = ['spring', 'summer', 'autumn', 'winter'];
      const next = order[(order.indexOf(this.state.season) + 1) % order.length];
      this.state.season = next;
      this.audio.playClick();
      this.showToast(`${SEASONS[next].icon} 季節を「${SEASONS[next].name}」にしました`);
      this.saveGame();
      this.renderUI();
    });
    document.getElementById('btn-bgm').addEventListener('click', () => {
      const on = this.audio.toggleBgm();
      this.showToast(on ? '🎵 オルゴールBGMをオンにしました' : '🔇 BGMをオフにしました');
      this.renderUI();
    });
    document.getElementById('btn-villagers').addEventListener('click', () => this.openVillagerModal());
    document.getElementById('btn-close-modal').addEventListener('click', () => this.closeVillagerModal());
    document.getElementById('villager-modal').addEventListener('click', (e) => {
      if (e.target.id === 'villager-modal') this.closeVillagerModal();
    });
    document.getElementById('btn-shop').addEventListener('click', () => this.openShopModal());
    document.getElementById('btn-close-shop').addEventListener('click', () => this.closeShopModal());
    document.getElementById('shop-modal').addEventListener('click', (e) => {
      if (e.target.id === 'shop-modal') this.closeShopModal();
    });
    document.getElementById('tab-shop-buy').addEventListener('click', () => {
      this.shopMode = 'buy';
      this.audio.playClick();
      this.renderShopModal();
    });
    document.getElementById('tab-shop-sell').addEventListener('click', () => {
      this.shopMode = 'sell';
      this.audio.playClick();
      this.renderShopModal();
    });
    document.getElementById('btn-photo').addEventListener('click', () => {
      this.state.photoMode = !this.state.photoMode;
      document.body.classList.toggle('photo-mode', this.state.photoMode);
      this.audio.playClick();
    });
    document.getElementById('btn-exit-photo').addEventListener('click', () => {
      this.state.photoMode = false;
      document.body.classList.remove('photo-mode');
      this.audio.playClick();
    });
    document.getElementById('btn-zoom-in').addEventListener('click', () => {
      this.state.camera.zoom = Math.min(2.0, this.state.camera.zoom * 1.18);
    });
    document.getElementById('btn-zoom-out').addEventListener('click', () => {
      this.state.camera.zoom = Math.max(0.25, this.state.camera.zoom / 1.18);
    });
    document.getElementById('btn-center').addEventListener('click', () => {
      const cx = 21.5 * TILE_SIZE;
      const cy = 17.8 * TILE_SIZE;
      const target = this.state.gridRotated ? this.worldToPortrait(cx, cy) : { x: cx, y: cy };
      this.state.camera.targetX = target.x;
      this.state.camera.targetY = target.y;
      this.audio.playClick();
    });
    document.getElementById('btn-toggle-quests').addEventListener('click', () => {
      this.userToggledQuests = true;
      this.state.questsCollapsed = !this.state.questsCollapsed;
      this.audio.playClick();
      this.renderQuests();
    });

    const onViewportChange = () => {
      this.syncLayoutMode(false);
      this.renderQuests();
    };
    if (this.portraitQuery.addEventListener) {
      this.portraitQuery.addEventListener('change', onViewportChange);
    } else if (this.portraitQuery.addListener) {
      this.portraitQuery.addListener(onViewportChange);
    }
    window.addEventListener('resize', () => this.updateHudOffsetVar());
    if (typeof ResizeObserver !== 'undefined') {
      const hud = document.getElementById('top-hud');
      if (hud) {
        new ResizeObserver(() => this.updateHudOffsetVar()).observe(hud);
      }
    }
    document.getElementById('btn-reset').addEventListener('click', () => {
      if (window.confirm('村を最初から作り直しますか？（現在の村はリセットされます）')) {
        this.resetVillage();
      }
    });
    document.getElementById('btn-close-inspector').addEventListener('click', () => {
      this.state.selectedTile = null;
      this.state.selectedBirdId = null;
      this.renderUI();
    });
  }

  setTool(tool, buildingId = null) {
    this.state.tool = tool;
    if (buildingId) this.state.selectedBuildingId = buildingId;
    if (tool !== 'inspect') {
      this.state.selectedTile = null;
      this.state.selectedBirdId = null;
    }
    this.audio.playClick();
    this.renderUI();
  }

  // ---- UI描画 ----
  showToast(message, duration = 3200) {
    const container = document.getElementById('toast-container');
    const el = document.createElement('div');
    el.className = 'toast-item';
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      el.classList.add('fade-out');
      setTimeout(() => el.remove(), 350);
    }, duration);
  }

  renderUI() {
    const s = this.state;
    const rankInfo = VILLAGE_RANKS.find((r) => r.rank === s.rank) || VILLAGE_RANKS[0];
    const nextRank = VILLAGE_RANKS.find((r) => r.rank === s.rank + 1);

    document.getElementById('res-eggs').textContent = Math.floor(s.resources.eggs);
    document.getElementById('res-wood').textContent = Math.floor(s.resources.wood);
    document.getElementById('res-food').textContent = Math.floor(s.resources.food);
    document.getElementById('res-stone').textContent = Math.floor(s.resources.stone);
    document.getElementById('rate-eggs').textContent = `+${s.rates.eggs}`;
    document.getElementById('rate-wood').textContent = `+${s.rates.wood}`;
    document.getElementById('rate-food').textContent = `+${s.rates.food}`;
    document.getElementById('rate-stone').textContent = `+${s.rates.stone}`;

    document.getElementById('stat-birds').textContent = `${s.birds.length}/${this.getBirdCapacity()}`;
    document.getElementById('stat-happiness').textContent = s.happiness;
    const shopPtsEl = document.getElementById('shop-btn-pts');
    if (shopPtsEl) shopPtsEl.textContent = `${Math.floor(s.points)}P`;
    const rankEl = document.getElementById('rank-badge');
    rankEl.textContent = `★${s.rank} ${rankInfo.title}`;
    rankEl.className = `rank-pill rank-${Math.max(1, Math.min(10, s.rank))}`;
    document.getElementById('rank-next').textContent = nextRank
      ? `次のランクまで ♥${Math.max(0, nextRank.minHappiness - s.happiness)}`
      : '最高ランク達成！✨';

    const season = SEASONS[s.season];
    document.getElementById('day-badge').textContent = `${season.icon} ${s.day}日目`;
    document.getElementById('btn-season').textContent = `${season.icon} ${season.name.split('（')[0]}`;
    document.getElementById('btn-speed').textContent =
      s.speed === 0 ? '⏸ 停止中' : s.speed === 2 ? '⏩ 2倍速' : '▶ ふつう';
    document.getElementById('btn-day-mode').textContent = s.alwaysDay ? '☀️ ずっと昼' : '🌅 昼夜あり';
    document.getElementById('btn-bgm').textContent = this.audio.bgmEnabled ? '🎵 BGM ON' : '🎵 BGM OFF';

    document.getElementById('btn-inspect').classList.toggle('active', s.tool === 'inspect');
    document.getElementById('btn-remove').classList.toggle('active', s.tool === 'remove');

    const catEl = document.getElementById('category-tabs');
    catEl.innerHTML = '';
    for (const cat of CATEGORIES) {
      const btn = document.createElement('button');
      btn.className = `cat-tab ${s.selectedCategory === cat.id && s.tool === 'build' ? 'active' : ''}`;
      btn.innerHTML = `<span>${cat.icon}</span><span>${cat.name}</span>`;
      btn.addEventListener('click', () => {
        s.selectedCategory = cat.id;
        const firstInCat = Object.values(BUILDINGS).find(
          (b) => b.category === cat.id && b.unlockRank <= s.rank
        );
        this.setTool('build', firstInCat ? firstInCat.id : s.selectedBuildingId);
      });
      catEl.appendChild(btn);
    }

    const listEl = document.getElementById('building-list');
    listEl.innerHTML = '';
    const items = Object.values(BUILDINGS).filter((b) => b.category === s.selectedCategory);
    for (const b of items) {
      const locked = s.rank < b.unlockRank;
      const affordable = this.hasResources(b.cost);
      const selected = s.tool === 'build' && s.selectedBuildingId === b.id;

      const card = document.createElement('button');
      card.className = `build-card ${selected ? 'selected' : ''} ${locked ? 'locked' : ''} ${!affordable && !locked ? 'unaffordable' : ''}`;
      card.title = b.desc;

      const costsText = this.formatResources(b.cost);

      card.innerHTML = `
        ${(b.size || 1) >= 2 ? '<span class="build-size-tag">2×2</span>' : ''}
        <div class="build-icon">${locked ? '🔒' : b.icon}</div>
        <div class="build-name">${b.name}</div>
        <div class="build-cost">${locked ? `★${b.unlockRank}で解放` : costsText}</div>
      `;

      card.addEventListener('click', () => {
        if (locked) {
          this.audio.playError();
          this.showToast(`🔒 「${b.name}」は村ランク★${b.unlockRank}で解放されます！`);
          return;
        }
        this.setTool('build', b.id);
      });
      listEl.appendChild(card);
    }

    const hintEl = document.getElementById('tool-hint');
    if (s.tool === 'inspect') {
      hintEl.textContent = '🐦 みる・なでるモード：鳥さんをクリックしてなでなで（お礼に🥚たまご）！建物クリックで詳細表示';
    } else if (s.tool === 'remove') {
      hintEl.textContent = '🧹 かたづけモード：クリックで建物を撤去（たまご・材料の半分が戻ります）';
    } else {
      const def = BUILDINGS[s.selectedBuildingId];
      hintEl.textContent = def ? `${def.icon} ${def.name}：${def.desc}` : '';
    }

    this.renderQuests();
    this.renderInspector();
    if (this.shopOpen) {
      this.renderShopModal();
    }
  }

  renderQuests() {
    const panel = document.getElementById('quest-panel');
    const toggleBtn = document.getElementById('btn-toggle-quests');
    const readyBadge = document.getElementById('quest-ready-badge');
    const qList = document.getElementById('quest-list');
    const unlockMission = this.getNextLevelUnlockMission();
    const maxRegular = unlockMission ? 2 : 3;
    const active = this.getActiveQuests().slice(0, maxRegular);
    qList.innerHTML = '';

    const collapsed = !!this.state.questsCollapsed;
    if (panel) panel.classList.toggle('collapsed', collapsed);
    if (toggleBtn) {
      toggleBtn.textContent = collapsed ? '▾' : '▴';
      toggleBtn.setAttribute('aria-expanded', String(!collapsed));
    }

    const unlockCheck = unlockMission ? this.canCompleteLevelUnlock(unlockMission) : { ok: false };
    const readyCount = active.filter((q) => q.check(this.state)).length + (unlockCheck.ok ? 1 : 0);
    if (readyBadge) {
      if (readyCount > 0) {
        readyBadge.textContent = `🎁 ${readyCount}件達成可！`;
        readyBadge.classList.remove('hidden');
      } else {
        readyBadge.classList.add('hidden');
      }
    }

    if (!unlockMission && active.length === 0) {
      qList.innerHTML = '<div class="quest-done-all">✨ すべてのお願い＆レベル開放を達成しました！自由に鳥の村を楽しんでね🥚🐦</div>';
      return;
    }

    if (unlockMission) {
      const rankOk = this.state.rank >= (unlockMission.minRank || 1);
      const canUnlock = unlockCheck.ok;
      const mCard = document.createElement('div');
      mCard.className = `quest-card unlock-mission ${canUnlock ? 'ready' : ''}`;
      mCard.innerHTML = `
        <div class="quest-title"><span class="quest-badge-lv">Lv.${unlockMission.targetLevel}開放</span>🔨 ${unlockMission.title}</div>
        <div class="quest-desc">${unlockMission.desc}</div>
        ${!rankOk ? `<div class="quest-req-lock">🔒 村ランク★${unlockMission.minRank}以上で挑戦可</div>` : ''}
        <div class="quest-footer">
          <span class="quest-reward">消費: ${this.formatResources(unlockMission.cost)}</span>
          <button class="quest-unlock-btn ${canUnlock ? 'ready' : 'disabled'}">${canUnlock ? '開放する！' : '準備中'}</button>
        </div>
      `;
      mCard.querySelector('.quest-unlock-btn').addEventListener('click', () => this.completeLevelUnlockMission());
      qList.appendChild(mCard);
    }

    for (const q of active) {
      const ready = q.check(this.state);
      const card = document.createElement('div');
      card.className = `quest-card ${ready ? 'ready' : ''}`;
      card.innerHTML = `
        <div class="quest-title">${ready ? '🎁' : '📋'} ${q.title}</div>
        <div class="quest-desc">${q.desc}</div>
        <div class="quest-footer">
          <span class="quest-reward">報酬: ${this.formatResources(q.reward)}</span>
          ${ready ? '<button class="quest-claim-btn">うけとる！</button>' : ''}
        </div>
      `;
      if (ready) {
        card.querySelector('.quest-claim-btn').addEventListener('click', () => this.claimQuest(q.id));
      }
      qList.appendChild(card);
    }
  }

  renderInspector() {
    const panel = document.getElementById('inspector-panel');
    const body = document.getElementById('inspector-body');
    const s = this.state;

    if (s.selectedBirdId) {
      const bird = s.birds.find((b) => b.id === s.selectedBirdId);
      if (bird) {
        const sp = BIRD_SPECIES.find((item) => item.id === bird.speciesId);
        const pers = BIRD_PERSONALITIES.find((p) => p.id === bird.personalityId);
        panel.classList.remove('hidden');
        body.innerHTML = `
          <div class="insp-title">${sp?.icon || '🐦'} ${bird.name} <span class="insp-sub">(${sp?.name || ''})</span></div>
          <div class="insp-row">せいかく：<strong>${pers?.label || 'のんびり'}</strong></div>
          <div class="insp-row">なつき度：<strong>♥ ${bird.friendship}</strong></div>
          <div class="insp-actions">
            <button id="insp-pet-btn" class="pill-btn primary">✋ なでなでする (+🥚2)</button>
          </div>
        `;
        document.getElementById('insp-pet-btn').addEventListener('click', () => this.petBird(bird));
        return;
      }
    }

    if (s.selectedTile) {
      const anchor = this.getBuildingAnchor(s.selectedTile.x, s.selectedTile.y);
      if (anchor) {
        const { x, y, building: b } = anchor;
        const def = BUILDINGS[b.type];
        const upgradeable = isUpgradeableBuilding(b.type);
        const curStats = getBuildingLevelStats(b.type, b.level || 1);
        const lv = curStats.level;
        const synHtml = b.synergies?.length
          ? b.synergies.map((syn) => `<span class="syn-chip">✨ ${syn.label}</span>`).join('')
          : '<span class="insp-muted">相性のいい施設を隣に置くとコンボ発動！</span>';
        const prodParts = [];
        if (curStats.produces?.eggs) prodParts.push(`🥚+${curStats.produces.eggs}`);
        if (curStats.produces?.wood) prodParts.push(`🪵+${curStats.produces.wood}`);
        if (curStats.produces?.food) prodParts.push(`🌾+${curStats.produces.food}`);
        if (curStats.produces?.stone) prodParts.push(`🪨+${curStats.produces.stone}`);

        const lvBadge = upgradeable
          ? `<span class="lv-pill lv-${lv}">${lv >= MAX_BUILDING_LEVEL ? '👑 Lv.5 MAX' : `Lv.${lv}`}</span>`
          : '';

        let upgradeHtml = '';
        if (upgradeable) {
          const unlockedCap = s.unlockedBuildingLevel || 1;
          if (lv >= MAX_BUILDING_LEVEL) {
            upgradeHtml = `
              <div class="insp-upgrade">
                <div class="insp-max-banner">👑 最大レベル（Lv.5 MAX）達成！</div>
              </div>
            `;
          } else if (lv >= unlockedCap) {
            const mission = this.getNextLevelUnlockMission();
            const unlockCheck = this.canCompleteLevelUnlock(mission);
            const rankOk = mission ? s.rank >= (mission.minRank || 1) : false;
            const mCost = mission ? this.formatResources(mission.cost) : '';
            upgradeHtml = mission
              ? `
                <div class="insp-upgrade">
                  <div class="insp-lock-box">
                    <div class="insp-lock-title">🔒 Lv.${lv + 1} 強化は未開放</div>
                    <div class="insp-lock-desc">🔨 ${mission.title}${!rankOk ? `（村ランク★${mission.minRank}以上）` : ''}</div>
                    <div class="insp-upgrade-cost ${unlockCheck.ok ? '' : 'short'}">開放費用：${mCost}</div>
                    <button id="insp-unlock-mission-btn" class="pill-btn primary insp-upgrade-btn ${unlockCheck.ok ? '' : 'unaffordable'}">🔨 Lv.${mission.targetLevel} 強化を開放する</button>
                  </div>
                </div>
              `
              : '';
          } else {
            const nextStats = getBuildingLevelStats(b.type, lv + 1);
            const cost = getUpgradeCost(b.type, lv);
            const canAfford = this.hasResources(cost);
            const deltas = [];
            const dHappy = nextStats.happiness - curStats.happiness;
            if (dHappy > 0) deltas.push(`♥ +${dHappy}`);
            const dCap = nextStats.capacity - curStats.capacity;
            if (dCap > 0) deltas.push(`🐦 +${dCap}羽`);
            if (nextStats.produces?.eggs) {
              const d = nextStats.produces.eggs - (curStats.produces?.eggs || 0);
              if (d > 0) deltas.push(`🥚+${d}`);
            }
            if (nextStats.produces?.wood) {
              const d = nextStats.produces.wood - (curStats.produces?.wood || 0);
              if (d > 0) deltas.push(`🪵+${d}`);
            }
            if (nextStats.produces?.food) {
              const d = nextStats.produces.food - (curStats.produces?.food || 0);
              if (d > 0) deltas.push(`🌾+${d}`);
            }
            if (nextStats.produces?.stone) {
              const d = nextStats.produces.stone - (curStats.produces?.stone || 0);
              if (d > 0) deltas.push(`🪨+${d}`);
            }
            if (b.type === 'lamp') deltas.push('💡 光の範囲UP');

            const costText = this.formatResources(cost);

            upgradeHtml = `
              <div class="insp-upgrade">
                <div class="insp-upgrade-head">
                  <span>レベルアップ</span>
                  <span>Lv.${lv} → Lv.${lv + 1}</span>
                </div>
                <div class="insp-upgrade-deltas">${deltas.map((d) => `<span class="delta-chip">${d}</span>`).join('')}</div>
                <div class="insp-upgrade-cost ${canAfford ? '' : 'short'}">必要：${costText}</div>
                <button id="insp-upgrade-btn" class="pill-btn primary insp-upgrade-btn ${canAfford ? '' : 'unaffordable'}">⬆️ レベルアップ (Lv.${lv + 1})</button>
              </div>
            `;
          }
        }

        panel.classList.remove('hidden');
        body.innerHTML = `
          <div class="insp-title">${def.icon} ${def.name} ${lvBadge}</div>
          <div class="insp-desc">${def.desc}</div>
          <div class="insp-row">ほのぼの度：<strong>♥ +${curStats.happiness}</strong>${curStats.capacity ? ` / 定員：<strong>🐦 ${curStats.capacity}羽</strong>` : ''}</div>
          ${prodParts.length ? `<div class="insp-row">生産：<strong>${prodParts.join(' ')}</strong></div>` : ''}
          <div class="insp-synergies">${synHtml}</div>
          ${upgradeHtml}
        `;
        const upBtn = document.getElementById('insp-upgrade-btn');
        if (upBtn) {
          upBtn.addEventListener('click', () => this.upgradeBuilding(x, y));
        }
        const unlockBtn = document.getElementById('insp-unlock-mission-btn');
        if (unlockBtn) {
          unlockBtn.addEventListener('click', () => this.completeLevelUnlockMission());
        }
        return;
      }
    }

    panel.classList.add('hidden');
  }

  openVillagerModal() {
    const modal = document.getElementById('villager-modal');
    const grid = document.getElementById('villager-grid');
    grid.innerHTML = '';

    for (const bird of this.state.birds) {
      const sp = BIRD_SPECIES.find((item) => item.id === bird.speciesId);
      const pers = BIRD_PERSONALITIES.find((p) => p.id === bird.personalityId);
      const card = document.createElement('div');
      card.className = 'villager-card';
      card.innerHTML = `
        <div class="villager-avatar" style="background:${sp?.body || '#c88b55'}">${sp?.icon || '🐦'}</div>
        <div class="villager-info">
          <div class="villager-name">${bird.name}</div>
          <div class="villager-meta">${sp?.name || ''} ・ ${pers?.label || ''}</div>
          <div class="villager-hearts">なつき度 ♥ ${bird.friendship}</div>
        </div>
        <button class="pill-btn small">カメラ</button>
      `;
      card.querySelector('button').addEventListener('click', () => {
        this.state.camera.targetX = bird.x;
        this.state.camera.targetY = bird.y;
        this.state.selectedBirdId = bird.id;
        this.state.selectedTile = null;
        this.setTool('inspect');
        this.closeVillagerModal();
        this.petBird(bird);
      });
      grid.appendChild(card);
    }

    modal.classList.remove('hidden');
    this.audio.playClick();
  }

  closeVillagerModal() {
    document.getElementById('villager-modal').classList.add('hidden');
  }

  // ---- ショップ（ほのぼのP ⇄ 各資源・手数料10%） ----
  buyResourceWithPoints(resourceId, spendPoints) {
    const pts = Math.floor(spendPoints);
    if (pts <= 0 || this.state.points < pts) {
      this.audio.playError();
      this.showToast('✨ ほのぼのPがたりません！');
      return false;
    }
    const gain = calcShopBuyAmount(resourceId, pts);
    if (gain <= 0) {
      this.audio.playError();
      this.showToast('交換できる量が0未満です（もう少し多いPで交換してね）');
      return false;
    }
    const item = SHOP_RESOURCES.find((r) => r.id === resourceId);
    this.state.points -= pts;
    this.state.resources[resourceId] += gain;
    this.audio.playEgg();
    this.showToast(`🛍️ ✨${pts}P → ${item.icon}${item.name} +${gain} に交換しました！`);
    this.saveGame();
    this.renderUI();
    return true;
  }

  sellResourceForPoints(resourceId, sellAmount) {
    const amt = Math.floor(sellAmount);
    if (amt <= 0 || Math.floor(this.state.resources[resourceId] || 0) < amt) {
      this.audio.playError();
      this.showToast('売却する資源がたりません！');
      return false;
    }
    const gainPts = calcShopSellPoints(resourceId, amt);
    if (gainPts <= 0) {
      this.audio.playError();
      this.showToast('獲得ポイントが0Pになるため売却できません');
      return false;
    }
    const item = SHOP_RESOURCES.find((r) => r.id === resourceId);
    this.state.resources[resourceId] -= amt;
    this.state.points += gainPts;
    this.audio.playEgg();
    this.showToast(`💰 ${item.icon}${item.name} ${amt} → ✨+${gainPts}P に売却しました！`);
    this.saveGame();
    this.renderUI();
    return true;
  }

  openShopModal() {
    this.shopOpen = true;
    document.getElementById('shop-modal').classList.remove('hidden');
    this.audio.playClick();
    this.renderShopModal();
  }

  closeShopModal() {
    this.shopOpen = false;
    document.getElementById('shop-modal').classList.add('hidden');
  }

  renderShopModal() {
    const s = this.state;
    const pts = Math.floor(s.points);
    const remainSec = Math.max(1, Math.ceil((1 - s.timeOfDay) * 150));

    document.getElementById('shop-points').textContent = `${pts.toLocaleString()} P`;
    document.getElementById('shop-daily-info').textContent = `🌅 毎日 +♥${s.happiness}P（次まで約${remainSec}秒）`;

    const stockEl = document.getElementById('shop-stock-strip');
    stockEl.innerHTML = SHOP_RESOURCES.map(
      (r) => `<span class="shop-stock-chip">${r.icon} ${r.name}: ${Math.floor(s.resources[r.id] || 0)}</span>`
    ).join('');

    const isBuy = this.shopMode === 'buy';
    document.getElementById('tab-shop-buy').classList.toggle('active', isBuy);
    document.getElementById('tab-shop-sell').classList.toggle('active', !isBuy);
    document.getElementById('shop-fee-note').textContent = isBuy
      ? `✨ ほのぼのPを各資源へ交換します（手数料 ${Math.round(SHOP_FEE_RATE * 100)}% 込みの受取量を表示）`
      : `💰 余った資源を ✨ ほのぼのPへ売却します（手数料 ${Math.round(SHOP_FEE_RATE * 100)}% 込みの獲得Pを表示）`;

    const grid = document.getElementById('shop-grid');
    grid.innerHTML = '';

    for (const item of SHOP_RESOURCES) {
      const card = document.createElement('div');
      card.className = 'shop-card';
      const stock = Math.floor(s.resources[item.id] || 0);

      card.innerHTML = `
        <div class="shop-card-head">
          <span class="shop-card-title">${item.icon} ${item.name}</span>
          <span class="shop-card-rate">${item.rateLabel}</span>
        </div>
        <div class="shop-btn-grid"></div>
      `;

      const btnGrid = card.querySelector('.shop-btn-grid');

      if (isBuy) {
        const actions = [
          ...item.buyPresets.map((p) => ({ label: `${p}P`, spend: p })),
          { label: `ぜんぶ (${pts}P)`, spend: pts },
        ];
        for (const act of actions) {
          const gain = calcShopBuyAmount(item.id, act.spend);
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'shop-action-btn';
          btn.disabled = act.spend <= 0 || pts < act.spend || gain <= 0;
          btn.innerHTML = `
            <span class="shop-action-cost">${act.label}</span>
            <span class="shop-action-gain">→ ${item.icon}+${gain}</span>
          `;
          btn.addEventListener('click', () => this.buyResourceWithPoints(item.id, act.spend));
          btnGrid.appendChild(btn);
        }
      } else {
        const halfStock = Math.floor(stock / 2);
        const actions = [
          ...item.sellPresets.map((amt) => ({ label: `${item.icon}${amt} 売る`, amount: amt })),
          { label: `半分 (${item.icon}${halfStock})`, amount: halfStock },
        ];
        for (const act of actions) {
          const gainPts = calcShopSellPoints(item.id, act.amount);
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'shop-action-btn';
          btn.disabled = act.amount <= 0 || stock < act.amount || gainPts <= 0;
          btn.innerHTML = `
            <span class="shop-action-cost">${act.label}</span>
            <span class="shop-action-gain">→ ✨+${gainPts}P</span>
          `;
          btn.addEventListener('click', () => this.sellResourceForPoints(item.id, act.amount));
          btnGrid.appendChild(btn);
        }
      }

      grid.appendChild(card);
    }
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__birdVillage = new BirdVillageGame();
});
