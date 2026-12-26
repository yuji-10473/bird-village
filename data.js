// ============================================================
// ことり村 — データ定義 (建物・鳥種・クエスト・季節・ランク)
// ============================================================

export const APP_VERSION = '0.1.3';
export const GRID_W = 48;
export const GRID_H = 36;
export const TILE_SIZE = 56;
// 建築・強化・開放コストの全体調整倍率（1.0が標準、好みで1か所だけ変更可能）
export const COST_MULTIPLIER = 1.0;

export const SEASONS = {
  spring: {
    id: 'spring',
    name: '春（さくら）',
    icon: '🌸',
    grassA: '#a7d77c',
    grassB: '#9dcf72',
    grassEdge: '#8bc060',
    waterA: '#7ccbe6',
    waterB: '#6bc0de',
    treeLeaf: '#f6a8bf',
    treeLeaf2: '#fbc6d6',
    particleType: 'petal',
    ambientTint: 'rgba(255, 240, 245, 0.04)',
  },
  summer: {
    id: 'summer',
    name: '夏（みどり）',
    icon: '🌻',
    grassA: '#94cf6a',
    grassB: '#88c55e',
    grassEdge: '#74b24c',
    waterA: '#65c4e8',
    waterB: '#53b6de',
    treeLeaf: '#58a84d',
    treeLeaf2: '#74c261',
    particleType: 'dandelion',
    ambientTint: 'rgba(255, 250, 220, 0.03)',
  },
  autumn: {
    id: 'autumn',
    name: '秋（もみじ）',
    icon: '🍁',
    grassA: '#c6c973',
    grassB: '#bcc068',
    grassEdge: '#a8ac56',
    waterA: '#6eb8d4',
    waterB: '#5eaac7',
    treeLeaf: '#df6c3d',
    treeLeaf2: '#f09c42',
    particleType: 'leaf',
    ambientTint: 'rgba(255, 210, 150, 0.05)',
  },
  winter: {
    id: 'winter',
    name: '冬（ゆき）',
    icon: '❄️',
    grassA: '#e4eff2',
    grassB: '#dae8ec',
    grassEdge: '#c5d8de',
    waterA: '#7fb5cf',
    waterB: '#6fa7c2',
    treeLeaf: '#84a89d',
    treeLeaf2: '#e9f4f7',
    particleType: 'snow',
    ambientTint: 'rgba(210, 235, 255, 0.06)',
  },
};

export const CATEGORIES = [
  { id: 'nature', name: 'みち・自然', icon: '🌿' },
  { id: 'home', name: '巣箱・おうち', icon: '🏠' },
  { id: 'shop', name: 'おみせ・施設', icon: '🥐' },
  { id: 'decor', name: 'かざり', icon: '⛲' },
];

export const BUILDINGS = {
  // --- みち・自然 ---
  path: {
    id: 'path',
    name: 'こみち',
    category: 'nature',
    icon: '🌿',
    desc: '鳥たちがぴょんぴょん歩きやすくなる石畳の小道。',
    cost: { eggs: 6, wood: 0, food: 0 },
    unlockRank: 1,
    placeOn: 'land',
    walkable: true,
    happiness: 0.5,
  },
  bridge: {
    id: 'bridge',
    name: '木の橋',
    category: 'nature',
    icon: '🌉',
    desc: '川の上にかけられる温もりある木製の橋。川辺の散策に◎',
    cost: { eggs: 22, wood: 12, food: 0 },
    unlockRank: 1,
    placeOn: 'water',
    walkable: true,
    happiness: 2,
  },
  tree: {
    id: 'tree',
    name: '季節の木',
    category: 'nature',
    icon: '🌳',
    desc: '季節で色づく木。枝陰で鳥たちがうたた寝します。',
    cost: { eggs: 12, wood: 0, food: 0 },
    unlockRank: 1,
    placeOn: 'land',
    happiness: 2,
    tag: 'nature',
  },
  flowers: {
    id: 'flowers',
    name: 'お花畑',
    category: 'nature',
    icon: '🌼',
    desc: 'ちょうちょが舞うお花畑。カフェや巣箱の隣に◎',
    cost: { eggs: 18, wood: 0, food: 0 },
    unlockRank: 1,
    placeOn: 'land',
    walkable: true,
    happiness: 3,
    tag: 'nature',
  },
  rock: {
    id: 'rock',
    name: 'こけ岩',
    category: 'nature',
    icon: '🪨',
    desc: 'やわらかな苔がむした丸い岩。いしわり工房やバードバスの隣に◎',
    cost: { eggs: 15, wood: 0, food: 0 },
    unlockRank: 1,
    placeOn: 'land',
    happiness: 2,
    tag: 'nature',
  },
  dig_water: {
    id: 'dig_water',
    name: '川をほる',
    category: 'nature',
    icon: '🌊',
    desc: '草地を掘って川や池をつくります。カフェや農園・バードバスの隣に◎',
    cost: { eggs: 18, wood: 0, food: 0, stone: 3 },
    unlockRank: 1,
    placeOn: 'land',
    isTerrainTool: true,
    targetTerrain: 'water',
    tag: 'terrain',
  },
  fill_land: {
    id: 'fill_land',
    name: 'うめたてる',
    category: 'nature',
    icon: '🟩',
    desc: '川を石材で埋め立てて草地に戻します（橋は先にかたづけてね）。',
    cost: { eggs: 15, wood: 0, food: 0, stone: 6 },
    unlockRank: 1,
    placeOn: 'water',
    isTerrainTool: true,
    targetTerrain: 'grass',
    tag: 'terrain',
  },

  // --- 巣箱・おうち ---
  nestbox: {
    id: 'nestbox',
    name: '赤い屋根の巣箱',
    category: 'home',
    icon: '🏠',
    desc: '鳥が2羽くらす、止まり木付きのあたたかい巣箱ハウス。',
    cost: { eggs: 52, wood: 18, food: 7 },
    unlockRank: 1,
    placeOn: 'land',
    capacity: 2,
    happiness: 4,
    produces: { eggs: 3 },
    lightSource: true,
    tag: 'home',
  },
  treehouse: {
    id: 'treehouse',
    name: 'もりのおうち',
    category: 'home',
    icon: '🪵',
    desc: '木のぬくもりいっぱいのツリーハウス。鳥が3羽すめます。',
    cost: { eggs: 130, wood: 48, food: 20 },
    unlockRank: 2,
    placeOn: 'land',
    capacity: 3,
    happiness: 7,
    produces: { eggs: 5 },
    lightSource: true,
    tag: 'home',
  },
  birdmanor: {
    id: 'birdmanor',
    name: 'ペンションことり館',
    category: 'home',
    icon: '🏡',
    desc: 'みんなの憧れペンション！鳥が4羽にぎやかに暮らします。',
    cost: { eggs: 300, wood: 78, food: 52, stone: 56 },
    unlockRank: 4,
    placeOn: 'land',
    capacity: 4,
    happiness: 14,
    produces: { eggs: 10 },
    lightSource: true,
    tag: 'home',
  },
  treevilla: {
    id: 'treevilla',
    name: 'ことり大樹のヴィラ',
    category: 'home',
    icon: '🌳',
    size: 2,
    desc: '【2×2大型】大樹に巣箱が並ぶシンボル住宅！鳥が8羽にぎやかに暮らします。',
    cost: { eggs: 560, wood: 165, food: 75, stone: 64 },
    unlockRank: 5,
    placeOn: 'land',
    capacity: 8,
    happiness: 28,
    produces: { eggs: 18 },
    lightSource: true,
    tag: 'home',
  },

  // --- おみせ・施設 ---
  bakery: {
    id: 'bakery',
    name: 'きのみパン屋さん',
    category: 'shop',
    icon: '🥐',
    desc: '焼きたての木の実パンで食料とたまごを生み出します。',
    cost: { eggs: 70, wood: 21, food: 0 },
    unlockRank: 1,
    placeOn: 'land',
    happiness: 5,
    produces: { eggs: 6, food: 5 },
    lightSource: true,
    tag: 'shop',
    activity: 'bakery',
  },
  farm: {
    id: 'farm',
    name: 'ことり農園',
    category: 'shop',
    icon: '🌾',
    desc: '麦や木の実を育てる農園。食料と木材を収穫！',
    cost: { eggs: 60, wood: 14, food: 0 },
    unlockRank: 1,
    placeOn: 'land',
    happiness: 3,
    produces: { food: 6, wood: 3 },
    tag: 'farm',
    activity: 'farm',
  },
  lumber: {
    id: 'lumber',
    name: 'きこり小屋',
    category: 'shop',
    icon: '🪓',
    desc: '森の恵みから木材をコツコツ集めます。木の隣で効率UP！',
    cost: { eggs: 52, wood: 9, food: 7 },
    unlockRank: 1,
    placeOn: 'land',
    happiness: 2,
    produces: { wood: 7 },
    lightSource: true,
    tag: 'work',
  },
  quarry: {
    id: 'quarry',
    name: 'いしわり工房',
    category: 'shop',
    icon: '⛏️',
    desc: '石をコツコツ整えて石材を集めます。こけ岩や川の隣で効率UP！',
    cost: { eggs: 64, wood: 18, food: 7 },
    unlockRank: 1,
    placeOn: 'land',
    happiness: 3,
    produces: { stone: 7 },
    lightSource: true,
    tag: 'work',
  },
  cafe: {
    id: 'cafe',
    name: 'さえずりカフェ',
    category: 'shop',
    icon: '☕',
    desc: '鳥たちがまったりおしゃべりするテラス付きカフェ。',
    cost: { eggs: 150, wood: 36, food: 24 },
    unlockRank: 2,
    placeOn: 'land',
    happiness: 10,
    produces: { eggs: 12, food: 2 },
    lightSource: true,
    tag: 'shop',
    activity: 'cafe',
  },
  perchpark: {
    id: 'perchpark',
    name: 'とまり木広場',
    category: 'shop',
    icon: '🪶',
    desc: 'ブランコや止まり木が大人気の遊び場！ほのぼの度が大きくUP。',
    cost: { eggs: 140, wood: 32, food: 20 },
    unlockRank: 2,
    placeOn: 'land',
    happiness: 16,
    produces: { eggs: 4 },
    tag: 'fun',
    activity: 'park',
  },
  windmill: {
    id: 'windmill',
    name: 'かざぐるま小屋',
    category: 'shop',
    icon: '🌬️',
    desc: 'そよ風で回る風車。周囲のパン屋さんや農園の収穫をUP！',
    cost: { eggs: 230, wood: 54, food: 30, stone: 34 },
    unlockRank: 3,
    placeOn: 'land',
    happiness: 10,
    produces: { food: 5, eggs: 6 },
    lightSource: true,
    tag: 'boost',
  },
  birdbath: {
    id: 'birdbath',
    name: 'わき水バードバス',
    category: 'shop',
    icon: '🛁',
    desc: 'あったか湧き水の水浴び場。鳥たちがパシャパシャ極楽気分♪',
    cost: { eggs: 320, wood: 60, food: 42, stone: 52 },
    unlockRank: 3,
    placeOn: 'land',
    happiness: 24,
    produces: { eggs: 16 },
    lightSource: true,
    tag: 'fun',
    activity: 'bath',
  },
  belltower: {
    id: 'belltower',
    name: 'しあわせの鐘楼',
    category: 'shop',
    icon: '🔔',
    desc: 'やさしい鐘の音がひびく村のシンボル。みんなの幸せを大きくUP！',
    cost: { eggs: 540, wood: 110, food: 80, stone: 95 },
    unlockRank: 7,
    placeOn: 'land',
    happiness: 38,
    produces: { eggs: 22 },
    lightSource: true,
    tag: 'landmark',
  },
  grandfarm: {
    id: 'grandfarm',
    name: 'ガラス温室の大農園',
    category: 'shop',
    icon: '🌻',
    size: 2,
    desc: '【2×2大型】温室と風車つきの大農園！食料と木材をたっぷり収穫できます。',
    cost: { eggs: 460, wood: 120, food: 48, stone: 96 },
    unlockRank: 3,
    placeOn: 'land',
    happiness: 18,
    produces: { food: 22, wood: 8 },
    lightSource: true,
    tag: 'farm',
    activity: 'farm',
  },
  craftguild: {
    id: 'craftguild',
    name: '森のクラフト工房',
    category: 'shop',
    icon: '⚙️',
    size: 2,
    desc: '【2×2大型】製材と石工が一体になった大型工房！木材と石材をまとめて大量生産。',
    cost: { eggs: 520, wood: 135, food: 60, stone: 110 },
    unlockRank: 4,
    placeOn: 'land',
    happiness: 16,
    produces: { wood: 20, stone: 20 },
    lightSource: true,
    tag: 'work',
  },
  marche: {
    id: 'marche',
    name: 'ことりマルシェ',
    category: 'shop',
    icon: '🎪',
    size: 2,
    desc: '【2×2大型】テント屋根が並ぶ青空市場！たまごと食料をたっぷり生み出します。',
    cost: { eggs: 700, wood: 165, food: 100, stone: 115 },
    unlockRank: 5,
    placeOn: 'land',
    happiness: 34,
    produces: { eggs: 32, food: 14 },
    lightSource: true,
    tag: 'shop',
    activity: 'cafe',
  },
  grandbath: {
    id: 'grandbath',
    name: '湯けむり大バードバス',
    category: 'shop',
    icon: '♨️',
    size: 2,
    desc: '【2×2大型】岩組みの露天大温泉！たくさんの鳥さんが極楽の水浴びを楽しみます。',
    cost: { eggs: 820, wood: 180, food: 105, stone: 190 },
    unlockRank: 6,
    placeOn: 'land',
    happiness: 52,
    produces: { eggs: 30 },
    lightSource: true,
    tag: 'fun',
    activity: 'bath',
  },
  concerthall: {
    id: 'concerthall',
    name: 'さえずり音楽堂',
    category: 'shop',
    icon: '🎵',
    size: 2,
    desc: '【2×2大型】鳥たちの大合奏がひびく森のホール！村のほのぼの度を劇的にUP。',
    cost: { eggs: 1240, wood: 295, food: 190, stone: 270 },
    unlockRank: 8,
    placeOn: 'land',
    happiness: 78,
    produces: { eggs: 48 },
    lightSource: true,
    tag: 'landmark',
    activity: 'park',
  },

  // --- かざり ---
  lamp: {
    id: 'lamp',
    name: 'あたたか街灯',
    category: 'decor',
    icon: '🏮',
    desc: '夕方や夜にやさしく道を照らすレトロな街灯。',
    cost: { eggs: 28, wood: 7, food: 0, stone: 7 },
    unlockRank: 1,
    placeOn: 'land',
    happiness: 4,
    lightSource: true,
    tag: 'decor',
  },
  bench: {
    id: 'bench',
    name: '木のベンチ',
    category: 'decor',
    icon: '🪑',
    desc: 'お散歩中の鳥たちがちょこんとひと休みできるベンチ。',
    cost: { eggs: 24, wood: 10, food: 0 },
    unlockRank: 1,
    placeOn: 'land',
    happiness: 4,
    tag: 'decor',
    activity: 'bench',
  },
  fountain: {
    id: 'fountain',
    name: 'たまごの噴水',
    category: 'decor',
    icon: '⛲',
    desc: '真っ白なたまご像が輝く、広場にぴったりの噴水。',
    cost: { eggs: 110, wood: 16, food: 12, stone: 28 },
    unlockRank: 2,
    placeOn: 'land',
    happiness: 12,
    tag: 'decor',
  },
  grandfountain: {
    id: 'grandfountain',
    name: 'たまごの大噴水広場',
    category: 'decor',
    icon: '🏛️',
    size: 2,
    desc: '【2×2大型】黄金たまご像がきらめく石畳の大広場！街の中心を華やかに彩ります。',
    cost: { eggs: 600, wood: 100, food: 65, stone: 215 },
    unlockRank: 6,
    placeOn: 'land',
    happiness: 46,
    lightSource: true,
    tag: 'decor',
  },
  mailbox: {
    id: 'mailbox',
    name: '赤い巣箱ポスト',
    category: 'decor',
    icon: '📮',
    desc: '巣箱の前に置くとほっこりする羽根マーク付きポスト。',
    cost: { eggs: 32, wood: 4, food: 0 },
    unlockRank: 1,
    placeOn: 'land',
    happiness: 4,
    tag: 'decor',
  },
};

// 隣接コンボ（ほのぼのシナジー）ルール
export const MAX_BUILDING_LEVEL = 5;
export const UPGRADEABLE_CATEGORIES = new Set(['home', 'shop', 'decor']);

const LEVEL_PROD_MULT = [1, 1.35, 1.75, 2.25, 2.9];
const LEVEL_HAPPY_MULT = [1, 1.35, 1.75, 2.25, 2.85];
const LEVEL_UPGRADE_COST_MULT = [1.0, 1.6, 2.5, 3.8]; // index = currentLevel - 1

export function isUpgradeableBuilding(buildingId) {
  const def = BUILDINGS[buildingId];
  return Boolean(def && UPGRADEABLE_CATEGORIES.has(def.category));
}

export function getBuildingLevelStats(buildingId, level = 1) {
  const def = BUILDINGS[buildingId];
  if (!def) return { level: 1, happiness: 0, capacity: 0, produces: null };
  const lv = isUpgradeableBuilding(buildingId)
    ? Math.max(1, Math.min(MAX_BUILDING_LEVEL, Math.floor(level) || 1))
    : 1;
  const idx = lv - 1;
  const happiness = lv === 1
    ? (def.happiness || 0)
    : Math.max((def.happiness || 0) + idx, Math.round((def.happiness || 0) * LEVEL_HAPPY_MULT[idx]));
  const capacity = def.capacity
    ? def.capacity + idx * ((def.size || 1) >= 2 ? 2 : 1)
    : 0;

  let produces = null;
  if (def.produces) {
    produces = {};
    for (const key of ['eggs', 'wood', 'food', 'stone']) {
      const base = def.produces[key] || 0;
      if (base > 0) {
        produces[key] = lv === 1
          ? base
          : Math.max(base + idx, Math.round(base * LEVEL_PROD_MULT[idx]));
      }
    }
  }
  return { level: lv, happiness, capacity, produces };
}

export function getUpgradeCost(buildingId, currentLevel = 1) {
  if (!isUpgradeableBuilding(buildingId)) return null;
  const lv = Math.max(1, Math.floor(currentLevel) || 1);
  if (lv >= MAX_BUILDING_LEVEL) return null;
  const def = BUILDINGS[buildingId];
  const mult = LEVEL_UPGRADE_COST_MULT[lv - 1];
  const eggs = def.cost.eggs ? Math.max(10, Math.round(def.cost.eggs * mult)) : 0;
  const wood = def.cost.wood ? Math.max(2, Math.round(def.cost.wood * mult)) : 0;
  const food = def.cost.food ? Math.max(2, Math.round(def.cost.food * mult)) : 0;
  const stone = def.cost.stone ? Math.max(2, Math.round(def.cost.stone * mult)) : 0;
  return { eggs, wood, food, stone };
}

export function getTotalInvestedCost(buildingId, level = 1) {
  const def = BUILDINGS[buildingId];
  if (!def) return { eggs: 0, wood: 0, food: 0, stone: 0 };
  const total = {
    eggs: def.cost.eggs || 0,
    wood: def.cost.wood || 0,
    food: def.cost.food || 0,
    stone: def.cost.stone || 0,
  };
  const lv = Math.max(1, Math.min(MAX_BUILDING_LEVEL, Math.floor(level) || 1));
  for (let i = 1; i < lv; i++) {
    const c = getUpgradeCost(buildingId, i);
    if (c) {
      total.eggs += c.eggs;
      total.wood += c.wood;
      total.food += c.food;
      total.stone += c.stone;
    }
  }
  return total;
}

// 施設レベル上限開放ミッション（資源を使って段階的に開放）
export const LEVEL_UNLOCK_MISSIONS = [
  {
    id: 'unlock_lv2',
    targetLevel: 2,
    title: 'ことり大工のはじまり',
    desc: '資源を集めて大工道具をそろえ、全施設の Lv.2 強化を開放しよう！',
    minRank: 1,
    cost: { eggs: 160, wood: 60, food: 30, stone: 0 },
  },
  {
    id: 'unlock_lv3',
    targetLevel: 3,
    title: 'あたたか改築プラン',
    desc: '丈夫な木材と石材を用意して、全施設の Lv.3 強化を開放しよう！',
    minRank: 2,
    cost: { eggs: 460, wood: 160, food: 95, stone: 85 },
  },
  {
    id: 'unlock_lv4',
    targetLevel: 4,
    title: '匠のからくり工房',
    desc: 'こだわりの資材を集めて、きらめく Lv.4 強化を開放しよう！',
    minRank: 4,
    cost: { eggs: 1150, wood: 320, food: 220, stone: 230 },
  },
  {
    id: 'unlock_lv5',
    targetLevel: 5,
    title: '伝説のマスター建築',
    desc: '村みんなの力を結集し、最高峰の Lv.5 MAX 強化を開放しよう！',
    minRank: 6,
    cost: { eggs: 2350, wood: 600, food: 420, stone: 460 },
  },
];

if (COST_MULTIPLIER !== 1) {
  const scaleCostObj = (cost) => {
    for (const key of ['eggs', 'wood', 'food', 'stone']) {
      if (cost[key]) cost[key] = Math.max(1, Math.round(cost[key] * COST_MULTIPLIER));
    }
  };
  for (const b of Object.values(BUILDINGS)) scaleCostObj(b.cost);
  for (const m of LEVEL_UNLOCK_MISSIONS) scaleCostObj(m.cost);
}

export const SYNERGY_RULES = [
  {
    source: 'bakery',
    near: ['farm', 'windmill'],
    label: '焼きたてコンボ！',
    bonusMult: 0.35,
    bonusHappiness: 4,
  },
  {
    source: 'farm',
    near: ['windmill', 'water'],
    label: 'ゆたかな恵み！',
    bonusMult: 0.35,
    bonusHappiness: 3,
  },
  {
    source: 'lumber',
    near: ['tree'],
    label: '森のめぐみ！',
    bonusMult: 0.3,
    bonusHappiness: 2,
  },
  {
    source: 'quarry',
    near: ['rock', 'water', 'lumber'],
    label: '名石の採掘！',
    bonusMult: 0.35,
    bonusHappiness: 4,
  },
  {
    source: 'cafe',
    near: ['flowers', 'water', 'fountain', 'grandfountain'],
    label: 'すてきなテラス席！',
    bonusMult: 0.35,
    bonusHappiness: 6,
  },
  {
    source: 'nestbox',
    near: ['flowers', 'perchpark', 'birdbath', 'bakery', 'mailbox', 'marche'],
    label: 'ごきげんなご近所！',
    bonusMult: 0.25,
    bonusHappiness: 5,
  },
  {
    source: 'treehouse',
    near: ['tree', 'birdbath', 'flowers', 'perchpark', 'grandbath'],
    label: '森の特等席！',
    bonusMult: 0.25,
    bonusHappiness: 6,
  },
  {
    source: 'birdmanor',
    near: ['fountain', 'grandfountain', 'belltower', 'birdbath', 'grandbath', 'cafe', 'concerthall'],
    label: 'あこがれの街並み！',
    bonusMult: 0.3,
    bonusHappiness: 8,
  },
  {
    source: 'birdbath',
    near: ['tree', 'water', 'bench', 'rock'],
    label: '極楽の水浴び場！',
    bonusMult: 0.3,
    bonusHappiness: 8,
  },
  {
    source: 'treevilla',
    near: ['flowers', 'fountain', 'grandfountain', 'birdbath', 'grandbath', 'concerthall', 'marche'],
    label: '大樹のにぎわい！',
    bonusMult: 0.3,
    bonusHappiness: 12,
  },
  {
    source: 'grandfarm',
    near: ['water', 'windmill', 'bakery', 'marche'],
    label: 'みのりの大収穫！',
    bonusMult: 0.35,
    bonusHappiness: 10,
  },
  {
    source: 'craftguild',
    near: ['tree', 'rock', 'water', 'lumber', 'quarry'],
    label: '匠の資材工場！',
    bonusMult: 0.35,
    bonusHappiness: 10,
  },
  {
    source: 'marche',
    near: ['bakery', 'grandfarm', 'cafe', 'fountain', 'grandfountain', 'treevilla'],
    label: 'にぎわい市場！',
    bonusMult: 0.35,
    bonusHappiness: 14,
  },
  {
    source: 'grandbath',
    near: ['tree', 'rock', 'water', 'bench', 'treevilla'],
    label: '極上の湯めぐり！',
    bonusMult: 0.3,
    bonusHappiness: 16,
  },
  {
    source: 'concerthall',
    near: ['treevilla', 'birdmanor', 'grandfountain', 'belltower', 'marche', 'grandbath'],
    label: '森の大合奏！',
    bonusMult: 0.35,
    bonusHappiness: 22,
  },
];

// 村ランク定義
export const SHOP_FEE_RATE = 0.1;

export const SHOP_RESOURCES = [
  {
    id: 'eggs',
    name: 'たまご',
    icon: '🥚',
    unitsPerPoint: 2.0,
    rateLabel: '1P = 🥚2.0（手数料10%）',
    buyPresets: [10, 50, 100],
    sellPresets: [20, 100, 500],
  },
  {
    id: 'wood',
    name: 'もくざい',
    icon: '🪵',
    unitsPerPoint: 0.6,
    rateLabel: '1P = 🪵0.6（手数料10%）',
    buyPresets: [10, 50, 100],
    sellPresets: [10, 50, 100],
  },
  {
    id: 'food',
    name: 'しょくりょう',
    icon: '🌾',
    unitsPerPoint: 0.5,
    rateLabel: '1P = 🌾0.5（手数料10%）',
    buyPresets: [10, 50, 100],
    sellPresets: [10, 50, 100],
  },
  {
    id: 'stone',
    name: 'せきざい',
    icon: '🪨',
    unitsPerPoint: 0.5,
    rateLabel: '1P = 🪨0.5（手数料10%）',
    buyPresets: [10, 50, 100],
    sellPresets: [10, 50, 100],
  },
];

export function calcShopBuyAmount(resourceId, spendPoints) {
  const item = SHOP_RESOURCES.find((r) => r.id === resourceId);
  if (!item || spendPoints <= 0) return 0;
  return Math.floor(spendPoints * (1 - SHOP_FEE_RATE) * item.unitsPerPoint);
}

export function calcShopSellPoints(resourceId, sellAmount) {
  const item = SHOP_RESOURCES.find((r) => r.id === resourceId);
  if (!item || sellAmount <= 0) return 0;
  return Math.floor((sellAmount / item.unitsPerPoint) * (1 - SHOP_FEE_RATE));
}

export const VILLAGE_RANKS = [
  { rank: 1, title: 'はじまりの止まり木', minHappiness: 0, reward: null },
  { rank: 2, title: 'さえずり小道の村', minHappiness: 90, reward: { eggs: 60, wood: 20, food: 12, stone: 15, points: 20 } },
  { rank: 3, title: '羽ばたくわき水郷', minHappiness: 170, reward: { eggs: 100, wood: 30, food: 20, stone: 30, points: 40 } },
  { rank: 4, title: '木もれびの鳥の街', minHappiness: 290, reward: { eggs: 160, wood: 45, food: 30, stone: 50, points: 60 } },
  { rank: 5, title: '花さかマルシェの街', minHappiness: 460, reward: { eggs: 240, wood: 65, food: 45, stone: 70, points: 90 } },
  { rank: 6, title: '湯けむりさえずり郷', minHappiness: 700, reward: { eggs: 340, wood: 90, food: 65, stone: 100, points: 130 } },
  { rank: 7, title: '鐘の音ひびく大都会', minHappiness: 1020, reward: { eggs: 480, wood: 120, food: 90, stone: 140, points: 180 } },
  { rank: 8, title: 'かなでの森の大音楽郷', minHappiness: 1450, reward: { eggs: 650, wood: 160, food: 120, stone: 190, points: 250 } },
  { rank: 9, title: '星ふる天空のことり都', minHappiness: 2000, reward: { eggs: 900, wood: 220, food: 170, stone: 260, points: 350 } },
  { rank: 10, title: '伝説のことり楽園', minHappiness: 2800, reward: { eggs: 1500, wood: 350, food: 260, stone: 400, points: 600 } },
];

// 鳥種定義（キャンバス描画パラメータ付き）
export const BIRD_SPECIES = [
  {
    id: 'sparrow',
    name: 'スズメ',
    body: '#c88b55',
    belly: '#f7ebd6',
    wing: '#9d6233',
    head: '#8e552c',
    beak: '#f2b84b',
    cheek: '#4a3525',
    crest: null,
    eyeRing: null,
    beakStyle: 'short',
    round: false,
    pitch: 1.0,
  },
  {
    id: 'shimaenaga',
    name: 'シマエナガ',
    body: '#ffffff',
    belly: '#fffdf8',
    wing: '#cfd6dc',
    head: '#ffffff',
    beak: '#4b4642',
    cheek: '#ffd6de',
    crest: null,
    eyeRing: null,
    beakStyle: 'tiny',
    round: true,
    pitch: 1.32,
  },
  {
    id: 'rooster',
    name: '白ニワトリ',
    icon: '🐓',
    body: '#faf7f0',
    belly: '#e8dfd0',
    wing: '#f2ebdd',
    head: '#faf7f0',
    beak: '#f0c14b',
    cheek: '#f7e28b',
    crest: 'comb',
    wattle: '#e01e24',
    tailStyle: 'rooster',
    tailColor: '#f0eadb',
    wingLines: '#9e8f7b',
    legColor: '#f0c14b',
    eyeRing: '#f7e28b',
    beakStyle: 'short',
    round: true,
    pitch: 0.78,
    voice: 'rooster',
  },
  {
    id: 'mejiro',
    name: 'メジロ',
    body: '#88bc4c',
    belly: '#f2efcc',
    wing: '#699935',
    head: '#88bc4c',
    beak: '#4f4a43',
    cheek: null,
    crest: null,
    eyeRing: '#ffffff',
    beakStyle: 'short',
    round: false,
    pitch: 1.22,
  },
  {
    id: 'rooster_brown',
    name: '茶ニワトリ',
    icon: '🐓',
    body: '#c96a38',
    belly: '#efd2a8',
    wing: '#9e4822',
    head: '#d97a3c',
    beak: '#f0c14b',
    cheek: '#f7d97e',
    crest: 'comb',
    wattle: '#e01e24',
    tailStyle: 'rooster',
    tailColor: '#2f4a3c',
    wingLines: '#6e2f16',
    legColor: '#e8b33e',
    eyeRing: '#f7df8c',
    beakStyle: 'short',
    round: true,
    pitch: 0.74,
    voice: 'rooster',
  },
  {
    id: 'cockatiel',
    name: 'オカメインコ',
    body: '#f7e79c',
    belly: '#fff8d4',
    wing: '#e6cf72',
    head: '#fae57c',
    beak: '#f2b694',
    cheek: '#f06c5b',
    crest: '#f5d24c',
    eyeRing: null,
    beakStyle: 'curved',
    round: false,
    pitch: 1.15,
  },
  {
    id: 'rooster_gold',
    name: 'こがねニワトリ',
    icon: '🐓',
    body: '#f5c45e',
    belly: '#fff0c2',
    wing: '#df9f34',
    head: '#f7cf6d',
    beak: '#eb9e2d',
    cheek: '#f7a588',
    crest: 'comb',
    wattle: '#e01e24',
    tailStyle: 'rooster',
    tailColor: '#d48628',
    wingLines: '#9c681c',
    legColor: '#e8a22f',
    eyeRing: '#fff2c6',
    beakStyle: 'short',
    round: true,
    pitch: 0.84,
    voice: 'rooster',
  },
  {
    id: 'buncho',
    name: '桜文鳥',
    body: '#9fa6b0',
    belly: '#d8dce0',
    wing: '#78808c',
    head: '#3c3f45',
    beak: '#f07b8a',
    cheek: '#ffffff',
    crest: null,
    eyeRing: null,
    beakStyle: 'plump',
    round: true,
    pitch: 1.18,
  },
  {
    id: 'rooster_black',
    name: '黒ニワトリ',
    icon: '🐓',
    body: '#3a3e48',
    belly: '#5e6370',
    wing: '#282b33',
    head: '#323640',
    beak: '#f0b840',
    cheek: '#7d8394',
    crest: 'comb',
    wattle: '#e62229',
    tailStyle: 'rooster',
    tailColor: '#265c52',
    wingLines: '#7d8596',
    legColor: '#cfa23e',
    eyeRing: '#f5df8e',
    beakStyle: 'short',
    round: true,
    pitch: 0.68,
    voice: 'rooster',
  },
  {
    id: 'budgie',
    name: 'セキセイインコ',
    body: '#67c3ea',
    belly: '#c6eefc',
    wing: '#469bc7',
    head: '#ffffff',
    beak: '#f0c45c',
    cheek: '#3d7cc9',
    crest: null,
    eyeRing: null,
    beakStyle: 'curved',
    round: false,
    pitch: 1.25,
  },
  {
    id: 'rooster_speckled',
    name: 'ごまニワトリ',
    icon: '🐓',
    body: '#c5cbd2',
    belly: '#eceff2',
    wing: '#9199a4',
    head: '#dfe3e8',
    beak: '#f0c14b',
    cheek: '#f3c9b4',
    crest: 'comb',
    wattle: '#e01e24',
    tailStyle: 'rooster',
    tailColor: '#545c66',
    wingLines: '#525861',
    speckles: '#5f6773',
    legColor: '#f0c14b',
    eyeRing: '#f7e28b',
    beakStyle: 'short',
    round: true,
    pitch: 0.80,
    voice: 'rooster',
  },
  {
    id: 'kingfisher',
    name: 'カワセミ',
    body: '#2aa6c7',
    belly: '#f29544',
    wing: '#1c7ea1',
    head: '#2aa6c7',
    beak: '#3e3a38',
    cheek: '#f5b06e',
    crest: null,
    eyeRing: null,
    beakStyle: 'long',
    round: false,
    pitch: 1.28,
  },
  {
    id: 'owl',
    name: 'フクロウ',
    body: '#a68263',
    belly: '#efe0ca',
    wing: '#7d5d42',
    head: '#9b7657',
    beak: '#e5a93c',
    cheek: null,
    crest: 'ears',
    eyeRing: '#f7ead6',
    beakStyle: 'tiny',
    round: true,
    pitch: 0.62,
  },
  {
    id: 'duck',
    name: 'アヒル',
    body: '#fffdf7',
    belly: '#ffffff',
    wing: '#eef2f5',
    head: '#fffdf7',
    beak: '#f39836',
    cheek: '#ffd6d6',
    crest: null,
    eyeRing: null,
    beakStyle: 'flat',
    round: true,
    pitch: 0.78,
  },
  {
    id: 'robin',
    name: 'コマドリ',
    body: '#b57b52',
    belly: '#f08642',
    wing: '#8f5d3a',
    head: '#e37736',
    beak: '#4d4138',
    cheek: '#f5a167',
    crest: null,
    eyeRing: null,
    beakStyle: 'short',
    round: false,
    pitch: 1.12,
  },
];

export const BIRD_NAMES = [
  'ぴよた', 'ちゅんすけ', 'もちまる', 'そら', 'レモン', 'きなこ', 'みどり',
  'コハク', 'ゆきみ', 'ピーちゃん', 'くるみ', 'あおい', 'ほーすけ', 'あんず',
  'すず', 'ぷりん', 'みるく', 'ふわり', 'もも', 'わかば', 'こなゆき',
  'ひなた', 'ちろる', 'まめ', 'ポポ', 'ゆず', 'こむぎ', 'るり', 'はねまる', 'ちい',
  'こけまる', 'あさひ', 'ちゃちゃ', 'こがね', 'くろまめ', 'ごまきち',
];

export const BIRD_PERSONALITIES = [
  { id: 'chill', label: 'のんびり屋', favorite: 'bench' },
  { id: 'foodie', label: 'パン大好き', favorite: 'bakery' },
  { id: 'bath', label: '水浴びマニア', favorite: 'bath' },
  { id: 'active', label: 'おしゃべり好き', favorite: 'park' },
  { id: 'cafe', label: 'カフェ通い', favorite: 'cafe' },
  { id: 'nature', label: 'お花好き', favorite: 'flowers' },
];

export const PET_QUOTES = [
  'ピヨッ♪ いいきもち〜！',
  'チュンチュン！もっとなでて♪',
  'この村、風がきもちいいね🌿',
  'はねがふわっふわになるピヨ！',
  'パンの焼けるいい匂いがする〜🥐',
  'きょうは絶好の飛び日和だピヨ☀️',
  '村長さん、だいすきピヨ♥',
  'たまごのお礼をどうぞ〜🥚',
  '枝の上でうたた寝しよっと💤',
  'みんなでおしゃべり楽しいな♪',
];

// ほのぼのお願い（ガイド兼クエスト）
export const QUESTS = [
  {
    id: 'q_first_home',
    title: '最初の巣箱を建てよう',
    desc: '「赤い屋根の巣箱」を1軒建てて、新しい鳥さんを迎えよう。',
    check: (s) => s.countBuilding('nestbox') >= 2,
    reward: { eggs: 35, wood: 14, food: 8 },
  },
  {
    id: 'q_pet_birds',
    title: '鳥さんをなでなでしよう',
    desc: '「みる・なでる」モードで村の鳥さんを3回クリックしてなでよう。',
    check: (s) => s.stats.totalPets >= 3,
    reward: { eggs: 30, wood: 8, food: 10 },
  },
  {
    id: 'q_bakery',
    title: 'きのみパン屋さんを開こう',
    desc: '「きのみパン屋さん」を建てて、食料とたまごを増やそう。',
    check: (s) => s.countBuilding('bakery') >= 1,
    reward: { eggs: 45, wood: 15, food: 10, stone: 10 },
  },
  {
    id: 'q_quarry',
    title: 'いしわり工房を建てよう',
    desc: '「いしわり工房」を建てて、石材を集めよう！こけ岩や川の隣だと効率UP。',
    check: (s) => s.countBuilding('quarry') >= 1,
    reward: { eggs: 45, wood: 14, food: 10, stone: 18 },
  },
  {
    id: 'q_bridge',
    title: '川に木の橋をかけよう',
    desc: '川の上に「木の橋」をかけて、川辺のお散歩コースを作ろう。',
    check: (s) => s.countBuilding('bridge') >= 1,
    reward: { eggs: 50, wood: 18, food: 10, stone: 12 },
  },
  {
    id: 'q_rank2',
    title: '村ランク★2を目指そう',
    desc: 'お花畑や施設を並べて、ほのぼの度90を達成しよう！',
    check: (s) => s.rank >= 2,
    reward: { eggs: 70, wood: 20, food: 15, stone: 16 },
  },
  {
    id: 'q_park_or_cafe',
    title: 'みんなの憩いの場をつくろう',
    desc: '「とまり木広場」か「さえずりカフェ」を建てよう。',
    check: (s) => s.countBuilding('perchpark') + s.countBuilding('cafe') >= 1,
    reward: { eggs: 85, wood: 24, food: 18, stone: 20 },
  },
  {
    id: 'q_synergy',
    title: 'ほのぼのコンボを3つ作ろう',
    desc: '相性のいい建物や自然を隣に並べてコンボを3つ以上発生させよう。',
    check: (s) => s.stats.synergyCount >= 3,
    reward: { eggs: 95, wood: 28, food: 20, stone: 24 },
  },
  {
    id: 'q_bath',
    title: '名所「わき水バードバス」を作ろう！',
    desc: '村ランク★3で解放される「わき水バードバス」を建てよう。',
    check: (s) => s.countBuilding('birdbath') >= 1,
    reward: { eggs: 150, wood: 40, food: 30, stone: 35 },
  },
  {
    id: 'q_twelve_birds',
    title: 'にぎやかな鳥の村にしよう',
    desc: '村に住む鳥さんを12羽以上に増やそう！',
    check: (s) => s.birds.length >= 12,
    reward: { eggs: 200, wood: 50, food: 40, stone: 45 },
  },
  {
    id: 'q_first_2x2',
    title: '2×2大型施設を建てよう',
    desc: '「ガラス温室の大農園」や「森のクラフト工房」など2×2大型施設を1軒建てよう！',
    check: (s) =>
      s.countBuilding('grandfarm') +
        s.countBuilding('craftguild') +
        s.countBuilding('treevilla') +
        s.countBuilding('marche') +
        s.countBuilding('grandbath') +
        s.countBuilding('grandfountain') +
        s.countBuilding('concerthall') >=
      1,
    reward: { eggs: 240, wood: 60, food: 45, stone: 55 },
  },
  {
    id: 'q_rank6',
    title: '村ランク★6を目指そう',
    desc: '大型施設やレベルアップを活用して、ほのぼの度700を達成しよう！',
    check: (s) => s.rank >= 6,
    reward: { eggs: 320, wood: 80, food: 60, stone: 75 },
  },
  {
    id: 'q_bell',
    title: 'しあわせの鐘を鳴らそう',
    desc: '村ランク★7で解放される「しあわせの鐘楼」を建てて、街のシンボルを完成させよう！',
    check: (s) => s.countBuilding('belltower') >= 1,
    reward: { eggs: 420, wood: 100, food: 75, stone: 95 },
  },
  {
    id: 'q_concerthall',
    title: '森の大合奏をひらこう',
    desc: '村ランク★8で解放される「さえずり音楽堂」を建てて、鳥たちの大合奏を楽しもう！',
    check: (s) => s.countBuilding('concerthall') >= 1,
    reward: { eggs: 600, wood: 140, food: 110, stone: 140 },
  },
  {
    id: 'q_rank10',
    title: '伝説の村ランク★10へ！',
    desc: 'ほのぼの度2800を達成して、最高ランク「伝説のことり楽園」を築き上げよう！',
    check: (s) => s.rank >= 10,
    reward: { eggs: 1200, wood: 300, food: 220, stone: 300 },
  },
];
