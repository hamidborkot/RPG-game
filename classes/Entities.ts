import { EnemyType, EnemyActionResult, StatusEffects, Biome, ItemType, InventoryItem, ItemEffectResult, Quest, QuestType } from '../types';

const WEAPON_STATS: Record<string, { dmg: number, name: string }> = {
    [ItemType.WEAPON_RUSTY]: { dmg: 5, name: "Rusty Sword" },
    [ItemType.WEAPON_IRON]: { dmg: 12, name: "Iron Sword" },
    [ItemType.WEAPON_CRYSTAL]: { dmg: 25, name: "Crystal Blade" }
};

// Abstract Base Class for all Entities
export abstract class GameEntity {
  protected _name: string;
  protected _maxHp: number;
  protected _currentHp: number;
  protected _maxMp: number;
  protected _currentMp: number;
  protected _atk: number;
  protected _def: number;
  protected _speed: number; // New Speed Stat
  protected _level: number;
  
  // New Combat Stats
  protected _critChance: number = 0.05;
  protected _dodgeChance: number = 0.05;
  
  // New Combat State
  public isDefending: boolean = false;
  public status: StatusEffects = { poison: 0, stun: 0 };

  constructor(name: string, maxHp: number, maxMp: number, atk: number, def: number, speed: number, level: number = 1) {
    this._name = name;
    this._maxHp = maxHp;
    this._currentHp = maxHp;
    this._maxMp = maxMp;
    this._currentMp = maxMp;
    this._atk = atk;
    this._def = def;
    this._speed = speed;
    this._level = level;
  }

  // Getters for Encapsulation
  public get name(): string { return this._name; }
  public get maxHp(): number { return this._maxHp; }
  public get currentHp(): number { return this._currentHp; }
  public get maxMp(): number { return this._maxMp; }
  public get currentMp(): number { return this._currentMp; }
  public get atk(): number { return this._atk; }
  public get def(): number { return this._def; }
  public get speed(): number { return this._speed; }
  public get level(): number { return this._level; }
  public get critChance(): number { return this._critChance; }
  public get dodgeChance(): number { return this._dodgeChance; }

  // Logic: Take Damage
  public takeDamage(amount: number): number {
    const actualDamage = Math.max(0, amount);
    this._currentHp = Math.max(0, this._currentHp - actualDamage);
    return actualDamage;
  }

  public heal(amount: number): number {
    const oldHp = this._currentHp;
    this._currentHp = Math.min(this._maxHp, this._currentHp + amount);
    return this._currentHp - oldHp;
  }

  public useMp(amount: number): boolean {
      if (this._currentMp >= amount) {
          this._currentMp -= amount;
          return true;
      }
      return false;
  }

  public recoverMp(amount: number): number {
      const oldMp = this._currentMp;
      this._currentMp = Math.min(this._maxMp, this._currentMp + amount);
      return this._currentMp - oldMp;
  }

  public isAlive(): boolean {
    return this._currentHp > 0;
  }

  // Polymorphic Attack Method - Split for detail access
  public calculateAttack(): { damage: number, isCrit: boolean } {
    // Base variation: +/- 10%
    const variation = Math.floor(this._atk * 0.1);
    const randomVar = Math.floor(Math.random() * (variation * 2 + 1)) - variation;
    
    // Critical Hit Check
    const isCrit = Math.random() < this._critChance;
    let damage = this._atk + randomVar;
    
    if (isCrit) {
        damage = Math.floor(damage * 1.5);
    }
    return { damage, isCrit };
  }

  // Backward compatibility for simple calls
  public attack(): number {
    return this.calculateAttack().damage;
  }
  
  public abstract getDescription(): string;
}

// Hero Class
export class Hero extends GameEntity {
  private _xp: number;
  private _maxXp: number;
  private _specialCooldown: number;
  private _totalXp: number;
  private _enemiesDefeated: number;
  
  // New Features
  private _gold: number = 0;
  private _steps: number = 0;
  
  // Inventory System
  private _inventory: Map<ItemType, number>;
  private _equippedWeapon: ItemType;
  private _buffs: Map<string, number>; // Buff Name -> Turns Remaining

  // Quest System
  private _activeQuest: Quest | null = null;

  constructor(name: string) {
    // Initial stats: HP: 100, MP: 30, ATK: 10, DEF: 5, SPD: 10, Level: 1
    super(name, 100, 30, 10, 5, 10, 1); 
    this._xp = 0;
    this._maxXp = 50; // XP needed for level 2
    this._specialCooldown = 0;
    this._totalXp = 0;
    this._enemiesDefeated = 0;
    
    this._inventory = new Map();
    this._inventory.set(ItemType.POTION, 2); // Start with 2 potions
    this._equippedWeapon = ItemType.WEAPON_RUSTY; // Default Weapon
    
    this._buffs = new Map();
  }

  public get xp(): number { return this._xp; }
  public get maxXp(): number { return this._maxXp; }
  public get specialCooldown(): number { return this._specialCooldown; }
  public get totalXp(): number { return this._totalXp; }
  public get enemiesDefeated(): number { return this._enemiesDefeated; }
  public get activeQuest(): Quest | null { return this._activeQuest; }
  public get equippedWeapon(): ItemType { return this._equippedWeapon; }
  public get gold(): number { return this._gold; }
  public get steps(): number { return this._steps; }

  // New Feature Methods
  public addGold(amount: number): void {
      this._gold += amount;
  }

  public takeStep(): { healed: boolean, hpAmt: number, mpAmt: number } {
      this._steps++;
      // Passive Regen every 10 steps
      if (this._steps % 10 === 0) {
          const hpAmt = Math.floor(this.maxHp * 0.05) + 1;
          const mpAmt = Math.floor(this.maxMp * 0.05) + 1;
          this.heal(hpAmt);
          this.recoverMp(mpAmt);
          return { healed: true, hpAmt, mpAmt };
      }
      return { healed: false, hpAmt: 0, mpAmt: 0 };
  }

  // Override ATK to handle buffs AND weapons
  public get atk(): number {
      let val = this._atk;
      
      // Weapon Bonus
      const weaponBonus = WEAPON_STATS[this._equippedWeapon]?.dmg || 0;
      val += weaponBonus;

      // Buff Multiplier
      if (this._buffs.has('STR_BOOST')) {
          val = Math.floor(val * 1.5); // 50% boost
      }
      return val;
  }

  // Override DEF to handle buffs
  public get def(): number {
      let val = this._def;
      if (this._buffs.has('DEF_BOOST')) {
          val = Math.floor(val * 1.5); // 50% boost
      }
      return val;
  }

  public get activeBuffs(): string[] {
      return Array.from(this._buffs.keys());
  }

  public tickBuffs(): string[] {
      const expired: string[] = [];
      for (const [buff, turns] of this._buffs.entries()) {
          if (turns <= 1) {
              this._buffs.delete(buff);
              expired.push(buff);
          } else {
              this._buffs.set(buff, turns - 1);
          }
      }
      return expired;
  }

  public gainXp(amount: number): boolean {
    this._totalXp += amount;
    this._xp += amount;
    if (this._xp >= this._maxXp) {
      return true; // Level up available
    }
    return false;
  }

  public recordKill(): void {
    this._enemiesDefeated++;
  }

  // Returns true if still has XP to level up again
  public upgradeStat(stat: 'HP' | 'MP' | 'ATK' | 'DEF' | 'SPD'): boolean {
    this._level++;
    this._xp = Math.max(0, this._xp - this._maxXp);
    this._maxXp = Math.floor(this._maxXp * 1.5); // Increase XP requirement curve

    // Improve secondary stats slightly on level up
    this._critChance = Math.min(0.50, this._critChance + 0.01);
    this._dodgeChance = Math.min(0.40, this._dodgeChance + 0.005);

    switch (stat) {
      case 'HP':
        this._maxHp += 25;
        this._currentHp = this._maxHp; 
        break;
      case 'MP':
        this._maxMp += 15;
        this._currentMp = this._maxMp;
        break;
      case 'ATK':
        this._atk += 4;
        break;
      case 'DEF':
        this._def += 2;
        break;
      case 'SPD':
        this._speed += 3;
        break;
    }

    return this._xp >= this._maxXp;
  }

  // --- QUEST METHODS ---
  public acceptQuest(quest: Quest): void {
      this._activeQuest = quest;
  }

  public completeQuest(): Quest | null {
      if (this._activeQuest && this._activeQuest.isCompleted) {
          const completed = this._activeQuest;
          this._activeQuest = null;
          return completed;
      }
      return null;
  }

  public updateQuestProgress(enemyType: EnemyType): 'COMPLETED' | 'PROGRESS' | 'NONE' {
      if (!this._activeQuest || this._activeQuest.isCompleted) return 'NONE';

      if (this._activeQuest.type === QuestType.HUNT && this._activeQuest.target === enemyType) {
          this._activeQuest.current++;
          if (this._activeQuest.current >= this._activeQuest.required) {
              this._activeQuest.isCompleted = true;
              return 'COMPLETED';
          }
          return 'PROGRESS';
      }
      return 'NONE';
  }

  // --- INVENTORY METHODS ---
  
  public getInventory(): InventoryItem[] {
      const items: InventoryItem[] = [];
      
      this._inventory.forEach((count, type) => {
          if (count > 0) {
              let name = '';
              let desc = '';
              let icon = '';
              
              switch(type) {
                  case ItemType.POTION: 
                    name = "Health Potion"; 
                    desc = "Restores 50% HP."; 
                    icon = "🧪";
                    break;
                  case ItemType.SCROLL_FIRE: 
                    name = "Scroll of Fire"; 
                    desc = "Deals 50 Fire DMG."; 
                    icon = "📜";
                    break;
                  case ItemType.SCROLL_LIGHTNING: 
                    name = "Scroll of Lightning"; 
                    desc = "Deals 80 Lightning DMG."; 
                    icon = "⚡";
                    break;
                  case ItemType.ELIXIR_STR: 
                    name = "Elixir of Strength"; 
                    desc = "+50% ATK for 3 turns."; 
                    icon = "🏺";
                    break;
                  case ItemType.ELIXIR_DEF: 
                    name = "Iron Skin Elixir"; 
                    desc = "+50% DEF for 3 turns."; 
                    icon = "🛡️";
                    break;
                  case ItemType.WEAPON_RUSTY:
                    name = "Rusty Sword";
                    desc = "A dull blade. (+5 DMG)";
                    icon = "🗡️";
                    break;
                  case ItemType.WEAPON_IRON:
                    name = "Iron Sword";
                    desc = "A solid steel blade. (+12 DMG)";
                    icon = "⚔️";
                    break;
                  case ItemType.WEAPON_CRYSTAL:
                    name = "Crystal Blade";
                    desc = "Hums with power. (+25 DMG)";
                    icon = "💎";
                    break;
              }
              
              items.push({ type, name, description: desc, count, icon });
          }
      });
      return items;
  }

  public addItem(type: ItemType, amount: number = 1): void {
      const current = this._inventory.get(type) || 0;
      this._inventory.set(type, current + amount);
  }

  public useItem(type: ItemType): ItemEffectResult {
      // 1. Handle Weapons (Equip Logic)
      if (type === ItemType.WEAPON_RUSTY || type === ItemType.WEAPON_IRON || type === ItemType.WEAPON_CRYSTAL) {
          const currentInvCount = this._inventory.get(type) || 0;
          if (currentInvCount <= 0) return { success: false, message: "Don't have that weapon." };

          // Remove new weapon from inventory
          this._inventory.set(type, currentInvCount - 1);

          // Add old weapon to inventory
          const oldWeapon = this._equippedWeapon;
          this.addItem(oldWeapon, 1);

          // Equip new weapon
          this._equippedWeapon = type;

          return { 
              success: true, 
              message: `Equipped ${WEAPON_STATS[type].name}!`, 
              action: 'EQUIP',
              vfx: 'buff-atk'
          };
      }

      // 2. Handle Consumables
      const current = this._inventory.get(type) || 0;
      if (current <= 0) return { success: false, message: "Out of items!" };
      
      this._inventory.set(type, current - 1);
      
      switch(type) {
          case ItemType.POTION:
              const healAmt = Math.floor(this._maxHp * 0.5);
              const healed = this.heal(healAmt);
              return { success: true, message: `Recovered ${healed} HP.`, healAmount: healed, vfx: 'heal-sparkle', action: 'CONSUME' };
              
          case ItemType.SCROLL_FIRE:
              return { success: true, message: "Cast Fireball!", damageAmount: 50, vfx: 'fireball', action: 'CONSUME' };

          case ItemType.SCROLL_LIGHTNING:
              return { success: true, message: "Cast Lightning Bolt!", damageAmount: 80, vfx: 'lightning', action: 'CONSUME' };
              
          case ItemType.ELIXIR_STR:
              this._buffs.set('STR_BOOST', 3);
              return { success: true, message: "Strength increased!", buffType: 'STR_BOOST', vfx: 'buff-atk', action: 'CONSUME' };

          case ItemType.ELIXIR_DEF:
              this._buffs.set('DEF_BOOST', 3);
              return { success: true, message: "Skin hardened!", buffType: 'DEF_BOOST', vfx: 'buff-def', action: 'CONSUME' };
              
          default:
              return { success: false, message: "Nothing happened." };
      }
  }

  public reduceCooldown(): void {
    if (this._specialCooldown > 0) this._specialCooldown--;
  }

  // Special Attack: "Heroic Strike" - 2.2x Damage
  public specialAttack(): number {
    if (this._specialCooldown > 0) return 0;
    this._specialCooldown = 3; // 3 turn cooldown
    return Math.floor(this.atk * 2.2); // Critical multiplier
  }

  // Magic: Fireball (Cost 10 MP)
  public castFireball(): number {
    return Math.floor(this.atk * 2.5);
  }

  // Magic: Heal (Cost 8 MP)
  public castHeal(): number {
    return Math.floor(this._maxHp * 0.35);
  }

  public getDescription(): string {
    return "A brave adventurer seeking glory.";
  }
}

// Abstract Enemy Class
export abstract class Enemy extends GameEntity {
  protected _type: EnemyType;
  protected _xpReward: number;

  constructor(name: string, type: EnemyType, hp: number, mp: number, atk: number, def: number, speed: number, xpReward: number, level: number) {
    super(name, hp, mp, atk, def, speed, level);
    this._type = type;
    this._xpReward = xpReward;
  }

  public get type(): EnemyType { return this._type; }
  public get xpReward(): number { return this._xpReward; }
  public abstract get biome(): Biome;

  // AI Logic: Returns the result of the turn
  public abstract takeTurn(target: GameEntity): EnemyActionResult;
}

// Concrete Enemy: Slime (Slow)
export class Slime extends Enemy {
    constructor(levelScale: number = 1) {
      const adjectives = ["Gelatinous", "Sticky", "Toxic", "Radioactive", "Gooey", "Emerald"];
      const name = `${adjectives[Math.floor(Math.random() * adjectives.length)]} Slime`;
      super(
        name, 
        EnemyType.SLIME, 
        25 + (levelScale * 3), 
        0,
        8 + (levelScale * 1), 
        1 + Math.floor(levelScale * 0.2), 
        5 + (levelScale * 1), // Speed: 5 (Very Slow)
        10 + (levelScale * 3),
        levelScale
      );
    }
    public getDescription(): string { return "A wobbling blob of acidic ooze."; }
    public get biome(): Biome { return Biome.FOREST; }

    public takeTurn(target: GameEntity): EnemyActionResult {
      // AI: If target is not poisoned, 40% chance to try poisoning. Otherwise attack.
      const isTargetPoisoned = target.status.poison > 0;
      const rawDamage = this.attack();

      if (!isTargetPoisoned && Math.random() < 0.4) {
        target.status.poison = 3; // Apply 3 turns of poison
        return {
          damage: Math.floor(rawDamage * 0.7),
          actionType: 'ATTACK',
          message: `${this.name} spits toxic sludge at you!`,
          effect: 'POISON'
        };
      }

      return {
        damage: rawDamage,
        actionType: 'ATTACK',
        message: `${this.name} lunges with its gelatinous body!`
      };
    }
}

// Concrete Enemy: Giant Spider (Fast)
export class GiantSpider extends Enemy {
  constructor(levelScale: number = 1) {
    const adjectives = ["Venomous", "Hairy", "Giant", "Weaving", "Cave", "Widow"];
    const name = `${adjectives[Math.floor(Math.random() * adjectives.length)]} Spider`;
    super(
      name, 
      EnemyType.SPIDER, 
      35 + (levelScale * 4), 
      20,
      12 + (levelScale * 1.5), 
      2 + Math.floor(levelScale * 0.3), 
      12 + (levelScale * 1.5), // Speed: 12 (Fast)
      18 + (levelScale * 4),
      levelScale
    );
  }
  public getDescription(): string { return "A multi-legged horror waiting in the dark."; }
  public get biome(): Biome { return Biome.FOREST; }

  public takeTurn(target: GameEntity): EnemyActionResult {
    // AI: If target is Stunned, perform critical feast. Else chance to Web.
    if (target.status.stun > 0) {
        return {
            damage: Math.floor(this.attack() * 1.6),
            actionType: 'ATTACK',
            message: `${this.name} sinks its fangs into your paralyzed body!`
        };
    }

    if (Math.random() < 0.25) {
      target.status.stun = 1; // Apply 1 turn stun
      return {
        damage: Math.floor(this.attack() * 0.5),
        actionType: 'SPECIAL',
        message: `${this.name} shoots a sticky web!`,
        effect: 'STUN'
      };
    }
    return {
      damage: this.attack(),
      actionType: 'ATTACK',
      message: `${this.name} bites with venomous fangs!`
    };
  }
}

// Concrete Enemy: Goblin (Fast)
export class Goblin extends Enemy {
  constructor(levelScale: number = 1) {
    const adjectives = ["Snickering", "Sneaky", "Greedy", "Crazed", "Hob", "Feral"];
    const name = `${adjectives[Math.floor(Math.random() * adjectives.length)]} Goblin`;
    super(
      name, 
      EnemyType.GOBLIN, 
      40 + (levelScale * 5), 
      10,
      10 + (levelScale * 1), 
      2 + Math.floor(levelScale * 0.5), 
      13 + (levelScale * 2), // Speed: 13 (Very Fast)
      20 + (levelScale * 5),
      levelScale
    );
  }
  public getDescription(): string { return "A small, nasty creature with a jagged dagger."; }
  public get biome(): Biome { return Biome.CAVE; }

  public takeTurn(target: GameEntity): EnemyActionResult {
    // AI: Cowardly. High chance to defend if low HP.
    if (this.currentHp < this.maxHp * 0.4 && Math.random() < 0.6) {
      return {
        damage: 0,
        actionType: 'DEFEND',
        message: `${this.name} cowers behind a small shield!`
      };
    }

    // Dirty Trick (Stun)
    if (Math.random() < 0.1) {
        target.status.stun = 1;
        return {
            damage: Math.floor(this.attack() * 0.5),
            actionType: 'SPECIAL',
            message: `${this.name} throws sand in your eyes!`,
            effect: 'STUN'
        };
    }

    return {
      damage: this.attack(),
      actionType: 'ATTACK',
      message: `${this.name} stabs with a rusty dagger!`
    };
  }
}

// Concrete Enemy: Bandit (Moderate Speed)
export class Bandit extends Enemy {
  constructor(levelScale: number = 1) {
    const adjectives = ["Ruthless", "Desperate", "Masked", "Highway", "Sneaky"];
    const name = `${adjectives[Math.floor(Math.random() * adjectives.length)]} Bandit`;
    super(
      name, 
      EnemyType.BANDIT, 
      55 + (levelScale * 5), 
      15,
      13 + (levelScale * 1.5), 
      3 + Math.floor(levelScale * 0.5), 
      11 + (levelScale * 1), // Speed: 11
      25 + (levelScale * 5),
      levelScale
    );
  }
  public getDescription(): string { return "A rogue looking for easy gold."; }
  public get biome(): Biome { return Biome.RUINS; }

  public takeTurn(target: GameEntity): EnemyActionResult {
    // AI: Desperate Flurry when low HP. Backstab when healthy.
    if (this.currentHp < this.maxHp * 0.3) {
        return {
            damage: Math.floor(this.attack() * 1.5),
            actionType: 'ATTACK',
            message: `${this.name} lashes out desperately!`
        };
    }

    if (Math.random() < 0.2) {
      return {
        damage: Math.floor(this.attack() * 1.5),
        actionType: 'ATTACK',
        message: `${this.name} circles around for a dirty backstab!`
      };
    }
    return {
      damage: this.attack(),
      actionType: 'ATTACK',
      message: `${this.name} slashes with a serrated blade!`
    };
  }
}

// Concrete Enemy: Skeleton (Moderate Speed)
export class Skeleton extends Enemy {
    constructor(levelScale: number = 1) {
      const adjectives = ["Rattling", "Ancient", "Decayed", "Cursed", "Hollow", "Restless"];
      const name = `${adjectives[Math.floor(Math.random() * adjectives.length)]} Skeleton`;
      super(
        name, 
        EnemyType.SKELETON, 
        50 + (levelScale * 6), 
        0,
        14 + (levelScale * 1.5), 
        1 + Math.floor(levelScale * 0.5), 
        9 + (levelScale * 1), // Speed: 9
        30 + (levelScale * 6),
        levelScale
      );
    }
    public getDescription(): string { return "Animated bones holding a rusty sword."; }
    public get biome(): Biome { return Biome.RUINS; }

    public takeTurn(target: GameEntity): EnemyActionResult {
       // AI: Self-Repair if low HP.
       if (this.currentHp < this.maxHp * 0.3 && Math.random() < 0.35) {
           const healAmt = Math.floor(this.maxHp * 0.25);
           this.heal(healAmt);
           return {
               damage: 0,
               actionType: 'SPECIAL',
               message: `${this.name} reassembles its broken bones! (+${healAmt} HP)`
           };
       }

       return {
        damage: this.attack(),
        actionType: 'ATTACK',
        message: `${this.name} swings its blade with a rattling hiss!`
      };
    }
}

// Concrete Enemy: Orc (Slow but Strong)
export class Orc extends Enemy {
  constructor(levelScale: number = 1) {
    const adjectives = ["Brutal", "Savage", "Ironclad", "Furious", "War", "Blood"];
    const name = `${adjectives[Math.floor(Math.random() * adjectives.length)]} Orc`;
    super(
      name, 
      EnemyType.ORC, 
      80 + (levelScale * 10), 
      20,
      18 + (levelScale * 2), 
      5 + Math.floor(levelScale * 1), 
      8 + (levelScale * 0.5), // Speed: 8
      50 + (levelScale * 10),
      levelScale
    );
  }
  public getDescription(): string { return "A towering brute with thick skin and a heavy axe."; }
  public get biome(): Biome { return Biome.SWAMP; }

  public takeTurn(target: GameEntity): EnemyActionResult {
     // AI: Berserker. If HP < 50%, deal more damage.
     if (this.currentHp < this.maxHp * 0.5) {
         return {
          damage: Math.floor(this.attack() * 1.3),
          actionType: 'ATTACK',
          message: `${this.name} roars in a blood rage and strikes hard!`
        };
     }
     
     return {
      damage: this.attack(),
      actionType: 'ATTACK',
      message: `${this.name} smashes down with a heavy axe!`
    };
  }
}

// Concrete Enemy: Stone Golem (Very Slow)
export class StoneGolem extends Enemy {
  constructor(levelScale: number = 1) {
    const adjectives = ["Granite", "Mossy", "Cracked", "Ancient", "Rumbling"];
    const name = `${adjectives[Math.floor(Math.random() * adjectives.length)]} Golem`;
    super(
      name, 
      EnemyType.GOLEM, 
      120 + (levelScale * 12), 
      0,
      12 + (levelScale * 1.2), 
      12 + (levelScale * 2), // Very High Def
      4 + (levelScale * 0.2), // Speed: 4
      60 + (levelScale * 10),
      levelScale
    );
  }
  public getDescription(): string { return "A massive construct of living rock."; }
  public get biome(): Biome { return Biome.MOUNTAIN; }

  public takeTurn(target: GameEntity): EnemyActionResult {
    // AI: Defensive Wall. 30% Chance to Harden (Defend).
    if (Math.random() < 0.3) {
        return {
            damage: 0,
            actionType: 'DEFEND',
            message: `${this.name} hardens its rocky skin!`
        };
    }

    return {
      damage: this.attack(),
      actionType: 'ATTACK',
      message: `${this.name} pummels you with a rock fist!`
    };
  }
}

// Concrete Enemy: Wraith (Fast)
export class Wraith extends Enemy {
    constructor(levelScale: number = 1) {
      const adjectives = ["Shadow", "Screaming", "Void", "Whispering", "Spectral", "Night"];
      const name = `${adjectives[Math.floor(Math.random() * adjectives.length)]} Wraith`;
      super(
        name, 
        EnemyType.WRAITH, 
        70 + (levelScale * 8), 
        100,
        25 + (levelScale * 3), 
        8 + (levelScale * 1), 
        14 + (levelScale * 1.5), // Speed: 14
        80 + (levelScale * 12),
        levelScale + 2
      );
    }
    public getDescription(): string { return "A floating spirit that chills the air."; }
    public get biome(): Biome { return Biome.RUINS; }

    public takeTurn(target: GameEntity): EnemyActionResult {
      // AI: Life Drain if low HP. Stun if target active.
      if (this.currentHp < this.maxHp * 0.6 && Math.random() < 0.4) {
          const drain = Math.floor(this.attack() * 0.8);
          this.heal(drain);
          return {
              damage: drain,
              actionType: 'SPECIAL',
              message: `${this.name} drains your life essence! (+${drain} HP)`
          };
      }

      if (target.status.stun === 0 && Math.random() < 0.25) {
        target.status.stun = 1;
        return {
          damage: Math.floor(this.attack() * 0.5),
          actionType: 'SPECIAL',
          message: `${this.name} lets out a horrific shriek!`,
          effect: 'STUN'
        };
      }
      return {
        damage: this.attack(),
        actionType: 'ATTACK',
        message: `${this.name} touches you with a freezing hand!`
      };
    }
}

// Concrete Enemy: Dragon (Very Fast)
export class Dragon extends Enemy {
  constructor(levelScale: number = 1) {
    const adjectives = ["Ancient", "Red", "Inferno", "Chaos", "Doombringer", "Eternal"];
    const name = `${adjectives[Math.floor(Math.random() * adjectives.length)]} Dragon`;
    super(
      name, 
      EnemyType.DRAGON, 
      200 + (levelScale * 20), 
      200,
      30 + (levelScale * 4), 
      12 + (levelScale * 2), 
      16 + (levelScale * 2), // Speed: 16
      200 + (levelScale * 50),
      levelScale + 5 // Dragons are always higher level
    );
  }
  public getDescription(): string { return "A legendary beast breathing fire and doom."; }
  public get biome(): Biome { return Biome.MOUNTAIN; }

  public takeTurn(target: GameEntity): EnemyActionResult {
    // AI: Desperation Mode. If HP < 40%, breathes fire more often.
    const isLowHp = this.currentHp < this.maxHp * 0.4;
    const breathChance = isLowHp ? 0.5 : 0.25;

    if (Math.random() < breathChance) {
      return {
        damage: Math.floor(this.atk * 1.8), // Massive damage
        actionType: 'SPECIAL',
        message: `${this.name} unleashes a torrent of Dragon Fire!`
      };
    }
    
    // Tail Whip (Stun chance)
    if (Math.random() < 0.2) {
         target.status.stun = 1;
         return {
            damage: Math.floor(this.attack() * 0.8),
            actionType: 'SPECIAL',
            message: `${this.name} sweeps its massive tail!`,
            effect: 'STUN'
        };
    }

    return {
      damage: this.attack(),
      actionType: 'ATTACK',
      message: `${this.name} swipes with massive claws!`
    };
  }
}

// Factory Pattern for Enemy Generation
export class EnemyFactory {
  public static createRandomEnemy(playerLevel: number): Enemy {
    const rand = Math.random();
    
    // Dynamic Probability Weights based on Player Level
    if (playerLevel <= 3) {
        // Beginner Tier (Levels 1-3)
        if (rand < 0.20) return new Slime(playerLevel);
        if (rand < 0.35) return new Goblin(playerLevel); 
        if (rand < 0.50) return new GiantSpider(playerLevel);
        if (rand < 0.70) return new Bandit(playerLevel);
        if (rand < 0.85) return new Skeleton(playerLevel);
        if (rand < 0.90) return new Orc(playerLevel);
        return new Dragon(playerLevel);     
    } else if (playerLevel <= 7) {
        // Mid Tier (Levels 4-7)
        if (rand < 0.10) return new Slime(playerLevel);
        if (rand < 0.25) return new Goblin(playerLevel); 
        if (rand < 0.40) return new GiantSpider(playerLevel);
        if (rand < 0.55) return new Bandit(playerLevel);
        if (rand < 0.70) return new Skeleton(playerLevel);
        if (rand < 0.80) return new StoneGolem(playerLevel);
        if (rand < 0.90) return new Orc(playerLevel);
        if (rand < 0.95) return new Wraith(playerLevel);
        return new Dragon(playerLevel);
    } else {
        // High Tier (Level 8+)
        if (rand < 0.05) return new Slime(playerLevel);
        if (rand < 0.15) return new Goblin(playerLevel); 
        if (rand < 0.25) return new Bandit(playerLevel);
        if (rand < 0.40) return new Skeleton(playerLevel);
        if (rand < 0.55) return new StoneGolem(playerLevel);
        if (rand < 0.70) return new Orc(playerLevel);
        if (rand < 0.85) return new Wraith(playerLevel);
        return new Dragon(playerLevel);
    }           
  }
}