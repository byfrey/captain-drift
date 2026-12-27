export type Random = () => number;
export interface Point {
  x: number;
  y: number;
}
export interface Moving extends Point {
  vx: number;
  vy: number;
}
export interface Body extends Moving {
  a: number;
}

export type CaptainType = 'rookie' | 'daredevil' | 'careful';
export type UpgradeKey =
  | 'power'
  | 'rapid'
  | 'twin'
  | 'pierce'
  | 'big'
  | 'homing'
  | 'rail'
  | 'speed'
  | 'turn'
  | 'armor'
  | 'drone'
  | 'bubble'
  | 'magnet'
  | 'life';
export type Tiers = Partial<Record<UpgradeKey, number>>;
export interface Upgrade {
  name: string;
  max: number;
  cost: number;
  text: (tier: number) => string;
}
export interface ShipType {
  name: string;
  lives?: number;
  rerolls?: number;
  slow?: number;
  up?: Tiers;
}

export type BossKind = 'core' | 'twin' | 'warden' | 'carrier' | 'eater';
export type FoeKind = 'hunter' | 'rammer' | 'bomber' | 'sniper' | BossKind;
export interface Level {
  name: string;
  hint: string;
  rocks: [number, number, number];
  speed: number;
  gap: number;
  hunters?: number;
  rammers?: number;
  bombers?: number;
  snipers?: number;
  hole?: boolean;
  boss?: BossKind[];
}

export type DifficultyFactor = 'rocks' | 'speed' | 'hp' | 'dmg' | 'fire' | 'shot' | 'drops';
export type Difficulty = { name: string; hint: string; pay: number } & Record<DifficultyFactor, number>;

/** What a player or a captain can do: steer -1 to 1, gas -1 (brake) to 1, fire. */
export interface Input {
  steer?: number;
  gas?: number;
  fire?: boolean;
}

export interface Ship extends Body {
  r: number;
  cool: number;
  /** seconds without damage */ safe: number;
  /** seconds until he is back */ dead: number;
  hull: number;
  gas: number;
  flash: number;
  load?: number;
  tg?: Rock | Foe;
}
export type Size = 1 | 2 | 3;
export interface Rock extends Moving {
  size: Size;
  kind?: undefined;
  boss?: undefined;
  r: number;
  hp: number;
  max: number;
  rot: number;
  spin: number;
  shape: number[];
  flash: number;
  inside: boolean;
  out?: boolean;
}
export interface Foe extends Body {
  kind: FoeKind;
  size?: undefined;
  boss: boolean;
  i: number;
  hp: number;
  max: number;
  r: number;
  t: number;
  cool: number;
  flash: number;
  dash?: number;
  n?: number;
  out?: boolean;
}
interface AnyShot extends Moving {
  r: number;
  dmg: number;
  left: number;
  seen: (Rock | Foe)[];
  counted?: boolean;
  out?: boolean;
}
export interface Bullet extends AnyShot {
  rocket?: undefined;
}
export interface Rocket extends AnyShot {
  rocket: true;
  a: number;
  t: number;
}
export interface EnemyShot extends Moving {
  r: number;
  t?: number;
  mine?: boolean;
  out?: boolean;
}
export interface Item extends Moving {
  kind: 'repair' | 'reroll';
  r: number;
  t?: number;
  out?: boolean;
}
export type EventKind = 'boom' | 'hurt' | 'bubble' | 'hit' | 'block' | 'repair' | 'reroll';
/** Something to show or hear. The page reads and empties the list after every step. */
export interface GameEvent extends Point {
  n: number;
  kind: EventKind;
  d?: number;
}

export interface Stats {
  dmg: number;
  cool: number;
  shots: number;
  pierce: number;
  shot: number;
  turn: number;
  still: number;
  grip: number;
  gas: number;
  max: number;
  size: number;
  rocket: number;
  armor: number;
  drone: number;
  magnet: number;
}
export interface Options {
  /** level number for a story mission */ mission?: number;
  up?: Tiers;
  type?: CaptainType;
  /** index in MODES */ hard?: number;
}

export interface Game {
  rnd: Random;
  story: boolean;
  hard: number;
  level: number;
  score: number;
  rank: number;
  lives: number;
  lost: number;
  hurt: { rock: number; shot: number; enemy: number; hole: number };
  dropped: number;
  got: number;
  time: number;
  over: boolean;
  win: boolean;
  choice: UpgradeKey[] | null;
  up: Tiers;
  slow: number;
  rerolls: number;
  events: GameEvent[];
  shotsFired: number;
  shotsHit: number;
  route: number[];
  rerollLevel: number;
  n: number;
  L: Level;
  depth: number;
  ship: Ship;
  shots: (Bullet | Rocket)[];
  enemyShots: EnemyShot[];
  rocks: Rock[];
  foes: Foe[];
  items: Item[];
  hole: (Moving & { r: number; pull: number }) | null;
  queue: Size[];
  next: number;
  intro: number;
  shield: number;
  stats: Stats;
  levelTime: number;
}

export type Skill = 'dodge' | 'hunt' | 'space' | 'calm' | 'collect' | 'aim' | 'trigger';
export type Brain = Record<Skill, number>;
export interface Plan {
  steer: number;
  gas: number;
  hold: number;
  track?: boolean;
}
export interface Route extends Plan {
  path: [number, number][];
  slow: number;
  f: number[];
}
export interface Target {
  o: Rock | Foe;
  d: number;
  t: number;
  a: number;
}
export interface Order extends Input {
  path?: [number, number][];
  target?: Rock | Foe;
}
/** One moment of a flight the captain watched: all routes, the one the player took, and whether he fired. */
export interface Note {
  f: number[][];
  i: number;
  fire: boolean;
  near: boolean;
}
