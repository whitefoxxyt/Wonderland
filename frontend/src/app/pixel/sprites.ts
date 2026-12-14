// Pixel art 16×16 façon RPG Maker. Chaque sprite = 16 lignes de 16 caractères,
// chaque caractère renvoie à une couleur de la palette ('.' = transparent).

export type Palette = Record<string, string>;
export interface SpriteDef {
  rows: string[];
  palette: Palette;
}

const OUTLINE = '#2b1d2e';

// ---------- Alice ----------

const ALICE: Palette = {
  k: OUTLINE,
  h: '#f4d35e', // cheveux
  H: '#c9a227',
  r: '#1b1b1b', // serre-tête
  s: '#f6d1b1', // peau
  e: OUTLINE,
  b: '#3d7bd9', // robe
  B: '#2a57a3',
  w: '#ffffff', // tablier
  l: '#f0f0f0', // chaussettes
  f: '#3b2a2a', // chaussures
};

export const ALICE_DOWN: SpriteDef = {
  palette: ALICE,
  rows: [
    '......kkkk......',
    '....kkhhhhkk....',
    '...khhhhhhhhk...',
    '..khrrrrrrrrhk..',
    '..khhssssssHhk..',
    '..khseesseeshk..',
    '..khsssssssshk..',
    '...khsssssshk...',
    '...kbbwwwwbbk...',
    '..kbbbwwwwbbbk..',
    '.kbsbbwwwwbbsbk.',
    '.kssbBwwwwBbssk.',
    '..kBBbwwwwbBBk..',
    '..kkBBBBBBBBkk..',
    '....kllkkllk....',
    '....kffk.kffk...',
  ],
};

export const ALICE_UP: SpriteDef = {
  palette: ALICE,
  rows: [
    '......kkkk......',
    '....kkhhhhkk....',
    '...khhhhhhhhk...',
    '..khrrrrrrrrhk..',
    '..khhhhhhhhhhk..',
    '..khhhhhhhhhhk..',
    '..kHhhhhhhhhHk..',
    '...kHhhhhhhHk...',
    '...kbbbbbbbbk...',
    '..kbbbwwwwbbbk..',
    '.kbsbbbwwbbbsbk.',
    '.kssbBbbbbBbssk.',
    '..kBBbbbbbbBBk..',
    '..kkBBBBBBBBkk..',
    '....kllkkllk....',
    '....kffk.kffk...',
  ],
};

export const ALICE_SIDE: SpriteDef = {
  palette: ALICE,
  rows: [
    '.....kkkkk......',
    '....khhhhhkk....',
    '...khhhhhhhhk...',
    '...krrrrrrrhk...',
    '...khhhhsssk....',
    '...khhhsssesk...',
    '...khhhsssssk...',
    '....khhsssk.....',
    '....kbbwwbk.....',
    '...kbbbwwwbk....',
    '...kbbsswwbk....',
    '...kbBsswwBk....',
    '..kBBbbwwbBBk...',
    '..kkBBBBBBBkk...',
    '.....kllllk.....',
    '....kfffkffk....',
  ],
};

// ---------- mobs ----------

export const DORMOUSE: SpriteDef = {
  palette: { k: OUTLINE, m: '#a1785a', M: '#7a563d', p: '#f2a7b5', e: OUTLINE, w: '#e9d6c0' },
  rows: [
    '................',
    '................',
    '...kk......kk...',
    '..kppk....kppk..',
    '..kpmkkkkkkmpk..',
    '...kmmmmmmmmk...',
    '..kmmmmmmmmmmk..',
    '..kmeemmmmeemk..',
    '..kmmmmppmmmmk..',
    '.kmmmwwwwwwmmmk.',
    '.kmmwwwwwwwwmmk.',
    '.kMmwwwwwwwwmMk.',
    '..kMmmwwwwmmMk..',
    '...kMMMMMMMMk...',
    '...kmk....kmk...',
    '....k......k....',
  ],
};

export const MARCH_HARE: SpriteDef = {
  palette: { k: OUTLINE, f: '#d9b382', F: '#a9824f', p: '#f2a7b5', e: '#c8102e', w: '#ffffff' },
  rows: [
    '....kk....kk....',
    '...kpfk..kfpk...',
    '...kpfk..kfpk...',
    '...kpfk..kfpk...',
    '...kffkkkkffk...',
    '...kffffffffk...',
    '...kfweffwefk...',
    '...kffffpfffk...',
    '....kffwwffk....',
    '...kffffffffk...',
    '..kffwwwwwwffk..',
    '..kfFwwwwwwFfk..',
    '...kFfwwwwfFk...',
    '...kFFFFFFFFk...',
    '...kfk....kfk...',
    '..kffk....kffk..',
  ],
};

const CARD_ROWS = [
  '............t...',
  '...kkkk....ktk..',
  '..kaaaak....p...',
  '..kssssk....p...',
  '..kseesk....p...',
  '..kssssk....p...',
  '.kkkkkkkkkk.p...',
  '.kcccccccckspp..',
  '.krcccccccck.p..',
  '.kccrrcrrcck.p..',
  '.kcrrrrrrrck.p..',
  '.kccrrrrrcck.p..',
  '.kcccrrrccck.p..',
  '.kccccrcccrk.p..',
  '.kkkkkkkkkkk.p..',
  '..ka....ak......',
];

export const CARD_GUARD: SpriteDef = {
  palette: {
    k: OUTLINE,
    a: '#5b3a29',
    s: '#f6d1b1',
    e: OUTLINE,
    c: '#f5f5f5',
    r: '#d62839',
    p: '#8b5a2b',
    t: '#c0c7d0',
  },
  rows: CARD_ROWS,
};

export const CARD_ARCHER: SpriteDef = {
  palette: { ...CARD_GUARD.palette, a: '#2e4a7d', r: '#1f2a44', t: '#e2c044' },
  rows: CARD_ROWS,
};

export const QUEEN: SpriteDef = {
  palette: {
    k: OUTLINE,
    g: '#f2c14e',
    G: '#b8860b',
    h: '#2b1d2e',
    s: '#f6d1b1',
    e: OUTLINE,
    r: '#c8102e',
    R: '#8a0b20',
    w: '#ffffff',
  },
  rows: [
    '...g..g..g..g...',
    '...ggGggGggGg...',
    '...kggggggggk...',
    '...khsssssshk...',
    '...khsessseshk..',
    '...khsssrsshk...',
    '....khsssshk....',
    '..kwwkrrrrkwwk..',
    '.krrrrrwwrrrrrk.',
    '.krRrrwwwwrrRrk.',
    'krrRrrrwwrrrRrrk',
    'krRRrrrrrrrrRRrk',
    'krRrrwrrrrwrrRrk',
    'kRRrrrrrrrrrrRRk',
    'kRRRRRRRRRRRRRRk',
    '.kkkkkkkkkkkkkk.',
  ],
};

// ---------- objets ----------

export const HAT: SpriteDef = {
  palette: { k: OUTLINE, g: '#3a7d44', G: '#24532c', b: '#e2c044', c: '#f5f5f5' },
  rows: [
    '................',
    '................',
    '................',
    '.....kkkkkk.....',
    '.....kggggk.....',
    '.....kggggk.....',
    '.....kggcgk.....',
    '.....kggggk.....',
    '.....kbbbbk.....',
    '...kkkGGGGkkk...',
    '..kGGGGGGGGGGk..',
    '...kkkkkkkkkk...',
    '................',
    '................',
    '................',
    '................',
  ],
};

export const POTION: SpriteDef = {
  palette: { k: OUTLINE, c: '#8b5a2b', g: '#cfe8ff', p: '#ec5f9a', P: '#b83b72', w: '#fff8e7' },
  rows: [
    '................',
    '................',
    '......kkkk......',
    '......kcck......',
    '......kggk......',
    '.....kggggk.....',
    '....kggggggk....',
    '...kgppppppgk...',
    '...kppppppppk...',
    '...kpwwwwwwpk...',
    '...kpwkwwkwpk...',
    '...kpwwwwwwpk...',
    '...kPppppppPk...',
    '....kkkkkkkk....',
    '................',
    '................',
  ],
};

export const LAUNCHER: SpriteDef = {
  palette: { k: OUTLINE, t: '#eef1f7', b: '#4a78c2', w: '#a9c4f0' },
  rows: [
    '................',
    '................',
    '................',
    '................',
    '................',
    '......kkkk......',
    '.....kttttk.....',
    '...kkttttttkk...',
    '..kttbbbbbbttk.k',
    '.kktbbbbbbbbtkkk',
    'k.ktbbwbbwbbtk..',
    'k.ktbbbbbbbbtk..',
    '.kktbbbbbbbbtk..',
    '...kttttttttk...',
    '....kkkkkkkk....',
    '................',
  ],
};

export const MOB_SPRITES: Record<string, SpriteDef> = {
  dormouse: DORMOUSE,
  march_hare: MARCH_HARE,
  card_guard: CARD_GUARD,
  card_archer: CARD_ARCHER,
  queen: QUEEN,
};

export const ITEM_SPRITES: Record<string, SpriteDef> = {
  HAT: HAT,
  POTION: POTION,
  LAUNCHER: LAUNCHER,
};

// ---------- thèmes des tuiles (une ambiance par niveau) ----------

export interface Theme {
  floor: [string, string, string]; // base, clair, sombre
  wallTop: [string, string, string];
  wallFront: string;
  accent?: string; // détails des murs (roses, pierres…)
  checker?: string; // pelouse rayée du croquet
  style: 'earth' | 'hedge' | 'tree' | 'stone';
}

export const THEMES: Record<number, Theme> = {
  1: {
    style: 'earth',
    floor: ['#b88a5a', '#c99d6c', '#a37748'],
    wallTop: ['#8a5a32', '#9c6b3e', '#6b4423'],
    wallFront: '#4a2f18',
    accent: '#c9b08a',
  },
  2: {
    style: 'hedge',
    floor: ['#8cc063', '#9fd073', '#76a852'],
    wallTop: ['#3f7d3a', '#529a4a', '#2c5e2a'],
    wallFront: '#1f4420',
    accent: '#f2f2f2',
  },
  3: {
    style: 'tree',
    floor: ['#4f7a3d', '#5e8c49', '#426832'],
    wallTop: ['#234d2b', '#2f6338', '#173a1f'],
    wallFront: '#5a3b22',
  },
  4: {
    style: 'hedge',
    floor: ['#d8cdb5', '#e6dcc6', '#c3b79c'],
    wallTop: ['#2f6b34', '#3d8443', '#1f4d24'],
    wallFront: '#163a1a',
    accent: '#d62839',
  },
  5: {
    style: 'stone',
    floor: ['#6fae4f', '#7cbc5b', '#63a045'],
    wallTop: ['#9aa0a8', '#b4b9c0', '#7b8189'],
    wallFront: '#555b63',
    checker: '#66a348',
  },
};
