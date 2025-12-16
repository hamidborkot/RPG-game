
export enum GameState {
  MENU = 'MENU',
  EXPLORING = 'EXPLORING',
  COMBAT = 'COMBAT',
  EVENT_REST = 'EVENT_REST',
  EVENT_NOTHING = 'EVENT_NOTHING',
  EVENT_FIND = 'EVENT_FIND',
  LEVEL_UP = 'LEVEL_UP',
  GAME_OVER = 'GAME_OVER'
}

export enum StatType {
  HP = 'HP',
  MP = 'MP',
  ATK = 'ATK',
  DEF = 'DEF',
  SPD = 'SPD'
}

export enum EnemyType {
  SLIME = 'Slime',
  GOBLIN = 'Goblin',
  SKELETON = 'Skeleton',
  ORC = 'Orc',
  WRAITH = 'Wraith',
  DRAGON = 'Dragon',
  SPIDER = 'Giant Spider',
  BANDIT = 'Bandit',
  GOLEM = 'Stone Golem'
}

export enum Biome {
  FOREST = 'FOREST',
  CAVE = 'CAVE',
  MOUNTAIN = 'MOUNTAIN',
  RUINS = 'RUINS',
  SWAMP = 'SWAMP'
}

export enum TimeOfDay {
  DAWN = 'DAWN',
  DAY = 'DAY',
  DUSK = 'DUSK',
  NIGHT = 'NIGHT'
}

// --- ITEM TYPES ---
export enum ItemType {
  POTION = 'POTION',
  SCROLL_FIRE = 'SCROLL_FIRE',
  SCROLL_LIGHTNING = 'SCROLL_LIGHTNING',
  ELIXIR_STR = 'ELIXIR_STR',
  ELIXIR_DEF = 'ELIXIR_DEF',
  // Weapons
  WEAPON_RUSTY = 'WEAPON_RUSTY',
  WEAPON_IRON = 'WEAPON_IRON',
  WEAPON_CRYSTAL = 'WEAPON_CRYSTAL'
}

export interface InventoryItem {
  type: ItemType;
  name: string;
  description: string;
  count: number;
  icon: string; // Emoji or Lucide icon name
  isEquipped?: boolean;
}

export interface ItemEffectResult {
  success: boolean;
  message: string;
  healAmount?: number;
  damageAmount?: number;
  buffType?: string;
  vfx?: string;
  action?: 'CONSUME' | 'EQUIP';
}

// --- QUEST TYPES ---
export enum QuestType {
  HUNT = 'HUNT'
}

export interface Quest {
  id: string;
  type: QuestType;
  target: EnemyType;
  required: number;
  current: number;
  rewardXP: number;
  rewardItem?: ItemType;
  description: string;
  isCompleted: boolean;
}

// --- MAP TYPES ---
export enum TileType {
  GRASS = 0,
  PATH = 1,
  TREE = 2,
  WATER = 3,
  WALL = 4,
  TOWN = 5,
  HOUSE = 6,
  BRIDGE = 7,
  PALACE = 8,
  MOSQUE = 9,
  PARK = 10,
  CHEST = 11
}

export type Direction = 'N' | 'S' | 'E' | 'W';

export interface Position {
  x: number;
  y: number;
}

export interface MapEntity {
  id: string;
  type: 'ENEMY' | 'NPC';
  x: number;
  y: number;
  data: any; // Enemy Instance or NPC Data
}
// ----------------

export interface IEntity {
  name: string;
  maxHp: number;
  currentHp: number;
  maxMp: number;
  currentMp: number;
  atk: number;
  def: number;
  level: number;
}

export interface LogEntry {
  id: string;
  message: string;
  type: 'info' | 'combat' | 'gain' | 'danger' | 'flavor' | 'magic' | 'effect';
}

export interface EnemyActionResult {
  damage: number;
  actionType: 'ATTACK' | 'DEFEND' | 'SPECIAL';
  message: string;
  effect?: 'POISON' | 'STUN';
}

export interface StatusEffects {
  poison: number; // Number of turns remaining
  stun: number;   // Number of turns remaining
}

export interface FloatingText {
  id: string;
  text: string;
  x: number; // Percentage relative to container
  y: number; // Percentage relative to container
  color: string;
}
