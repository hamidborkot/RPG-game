import React, { useState, useEffect, useRef, useId } from 'react';
import { GameState, LogEntry, TimeOfDay, FloatingText, TileType, Position, MapEntity, EnemyType, Direction, ItemType, InventoryItem, Quest, QuestType } from './types';
import { Hero, Enemy, EnemyFactory, GameEntity } from './classes/Entities';
import { getEncounterDescription, getVictoryDescription } from './services/geminiService';
import { Button } from './components/Button';
import { Sword, Shield, Zap, Sparkles, Skull, Map as MapIcon, Footprints, Flame, Trophy, Menu, Play, ChevronUp, ChevronDown, ChevronLeft, ChevronRight, Home, Backpack, X, User, Music, VolumeX, Coins, Moon, Sun, Scroll, Heart, Gauge, Hourglass } from 'lucide-react';
import { StatBar } from './components/StatBar';

// Animation States
type AnimState = 'idle' | 'hit' | 'dead' | 'defend' | 'lunge-n' | 'lunge-s' | 'lunge-e' | 'lunge-w';

// VFX Types
type VFXType = 'poison-cloud' | 'stun-stars' | 'fireball' | 'ultimate-slash' | 'heal-sparkle' | 'buff-atk' | 'splash' | 'leaves' | 'dragon-breath' | 'lightning' | 'buff-def';

interface ActiveVFX {
    id: string;
    type: VFXType;
    x: number;
    y: number;
    startX?: number;
    startY?: number;
}

// Audio Constants
const AUDIO_SRC = {
  MUSIC_MENU: 'https://assets.mixkit.co/music/preview/mixkit-cinematic-mystery-trailer-2767.mp3',
  MUSIC_EXPLORE: 'https://assets.mixkit.co/music/preview/mixkit-wandering-in-the-wild-2868.mp3',
  MUSIC_COMBAT: 'https://assets.mixkit.co/music/preview/mixkit-medieval-battle-2744.mp3',
  AMBIENT_DAY: 'https://assets.mixkit.co/sfx/preview/mixkit-forest-birds-ambience-1210.mp3',
  AMBIENT_NIGHT: 'https://assets.mixkit.co/sfx/preview/mixkit-night-crickets-ambience-2207.mp3',
  SFX_SWORD: 'https://assets.mixkit.co/sfx/preview/mixkit-dagger-woosh-1487.mp3',
  SFX_HIT: 'https://assets.mixkit.co/sfx/preview/mixkit-sword-strikes-armor-2765.mp3',
  SFX_BLOCK: 'https://assets.mixkit.co/sfx/preview/mixkit-heavy-sword-hit-shield-2780.mp3',
  SFX_STEP: 'https://assets.mixkit.co/sfx/preview/mixkit-grass-walking-step-1-1807.mp3',
  SFX_CLICK: 'https://assets.mixkit.co/sfx/preview/mixkit-modern-technology-select-3124.mp3',
  SFX_LEVELUP: 'https://assets.mixkit.co/sfx/preview/mixkit-winning-chimes-2015.mp3',
  SFX_POTION: 'https://assets.mixkit.co/sfx/preview/mixkit-magic-potion-drink-2634.mp3',
  SFX_MAGIC: 'https://assets.mixkit.co/sfx/preview/mixkit-magic-sweep-game-trophy-257.mp3',
  SFX_GAME_OVER: 'https://assets.mixkit.co/sfx/preview/mixkit-arcade-retro-game-over-213.mp3'
};

// Map Constants
const TILE_SIZE = 48; // px
const MAP_WIDTH = 40; // tiles
const MAP_HEIGHT = 25; // tiles

// Hook for Intervals
function useInterval(callback: () => void, delay: number | null) {
  const savedCallback = useRef(callback);
  useEffect(() => { savedCallback.current = callback; }, [callback]);
  useEffect(() => {
    if (delay !== null) {
      const id = setInterval(() => savedCallback.current(), delay);
      return () => clearInterval(id);
    }
  }, [delay]);
}

// --- FLOATING HEALTH BAR COMPONENT ---
const FloatingHealthBar = ({ entity, color = 'bg-red-600' }: { entity: GameEntity, color?: string }) => {
  const pct = Math.max(0, Math.min(100, (entity.currentHp / entity.maxHp) * 100));
  return (
    <div className="absolute -top-4 left-0 w-full h-2 bg-slate-900 border border-black rounded-sm overflow-hidden z-[60] shadow-sm">
      <div className={`h-full ${color} transition-all duration-300`} style={{ width: `${pct}%` }}></div>
    </div>
  );
};

// --- TURN ORDER INDICATOR ---
const TurnOrderIndicator = ({ isPlayerTurn, heroSpeed, enemySpeed, enemyName }: { isPlayerTurn: boolean, heroSpeed: number, enemySpeed: number, enemyName: string }) => {
    return (
        <div className="absolute top-24 left-1/2 transform -translate-x-1/2 flex items-center gap-2 z-[60] bg-black/60 p-2 rounded-full border border-slate-700 backdrop-blur-sm">
            <div className={`flex items-center gap-2 px-3 py-1 rounded-full transition-all duration-300 ${isPlayerTurn ? 'bg-amber-600 text-white scale-110 shadow-lg border border-amber-400' : 'bg-slate-800 text-slate-500 opacity-60'}`}>
                <User size={14} />
                <span className="text-xs font-bold font-mono">HERO ({heroSpeed})</span>
            </div>
            <div className="text-slate-500 animate-pulse"><ChevronRight size={16} /></div>
            <div className={`flex items-center gap-2 px-3 py-1 rounded-full transition-all duration-300 ${!isPlayerTurn ? 'bg-red-600 text-white scale-110 shadow-lg border border-red-400' : 'bg-slate-800 text-slate-500 opacity-60'}`}>
                <Skull size={14} />
                <span className="text-xs font-bold font-mono uppercase">{enemyName.split(' ')[0]} ({enemySpeed})</span>
            </div>
        </div>
    );
};

// --- HERO WEAPON COMPONENT ---
const HeroWeapon = ({ type }: { type: ItemType }) => {
    let color = 'text-slate-400'; // Rusty
    let filter = 'none';
    
    if (type === ItemType.WEAPON_IRON) color = 'text-slate-100'; // Iron
    if (type === ItemType.WEAPON_CRYSTAL) { 
        color = 'text-cyan-300'; // Crystal
        filter = 'drop-shadow(0 0 4px #22d3ee)';
    }

    return (
        <div className={`absolute -right-3 top-0 z-50 ${color}`} style={{ filter }}>
            <Sword size={28} className="fill-current transform rotate-[10deg]" />
        </div>
    );
};

// --- ENEMY SPRITE COMPONENT ---
const EnemySprite = ({ type, animState = 'idle' }: { type: EnemyType, animState?: AnimState }) => {
  const uniqueId = useId();
  
  switch (type) {
    case EnemyType.SLIME:
      return (
        <svg viewBox="0 0 100 100" className="w-12 h-12 drop-shadow-md overflow-visible">
           <defs>
             <radialGradient id={`slimeGrad-${uniqueId}`} cx="30%" cy="30%" r="70%">
               <stop offset="0%" stopColor="#86efac" />
               <stop offset="100%" stopColor="#22c55e" />
             </radialGradient>
           </defs>
           <path d="M20,85 Q5,85 10,65 Q15,35 50,30 Q85,35 90,65 Q95,85 80,85 Z" fill={`url(#slimeGrad-${uniqueId})`} stroke="#15803d" strokeWidth="2" />
           <circle cx="35" cy="55" r="5" fill="black" />
           <circle cx="65" cy="55" r="5" fill="black" />
           <path d="M45,65 Q50,70 55,65" fill="none" stroke="black" strokeWidth="2" />
           <circle cx="25" cy="45" r="3" fill="white" opacity="0.6" />
           <circle cx="85" cy="80" r="4" fill="#86efac" opacity="0.8" />
        </svg>
      );
    case EnemyType.GOBLIN:
      const isGoblinAttacking = animState && animState.startsWith('lunge');
      return (
        <svg viewBox="0 0 100 100" className={`w-14 h-14 drop-shadow-md overflow-visible ${animState === 'idle' ? 'goblin-idle' : ''}`}>
            <path d="M35,65 L65,65 L70,85 L30,85 Z" fill="#78350f" />
            <path d="M35,35 Q50,25 65,35 L65,70 Q50,80 35,70 Z" fill="#65a30d" stroke="#365314" strokeWidth="2"/>
            <g className={`transition-transform duration-200 origin-center ${isGoblinAttacking ? '-translate-y-4 -translate-x-4 rotate-[-15deg]' : ''}`}>
                <path d="M65,50 L80,45" stroke="#65a30d" strokeWidth="4" strokeLinecap="round" />
                <path d="M35,50 L20,55" stroke="#65a30d" strokeWidth="4" strokeLinecap="round" />
                <path d="M75,30 L90,80" stroke="#713f12" strokeWidth="3" />
                <path d="M75,30 L72,20 L78,20 Z" fill="#94a3b8" />
            </g>
            <g transform="translate(0, -5)">
                <path d="M25,35 L10,30 L25,25 Z" fill="#4d7c0f" />
                <path d="M75,35 L90,30 L75,25 Z" fill="#4d7c0f" />
                <circle cx="50" cy="35" r="16" fill="#65a30d" stroke="#365314" strokeWidth="2" />
                <circle cx="44" cy="32" r="3" fill="#fef08a" />
                <circle cx="56" cy="32" r="3" fill="#fef08a" />
                <circle cx="44" cy="32" r="1" fill="black" />
                <circle cx="56" cy="32" r="1" fill="black" />
                <path d="M50,35 L48,42 L52,42 Z" fill="#365314" />
                <path d="M45,45 Q50,48 55,45" fill="none" stroke="#1a2e05" strokeWidth="2" />
                <path d="M46,45 L47,48 L48,45" fill="white" />
                <path d="M52,45 L53,48 L54,45" fill="white" />
            </g>
        </svg>
      );
    case EnemyType.SPIDER:
      return (
         <svg viewBox="0 0 100 100" className="w-12 h-12 drop-shadow-md overflow-visible">
            <path d="M40,50 L20,30" stroke="#1f2937" strokeWidth="3" strokeLinecap="round" />
            <path d="M40,55 L15,55" stroke="#1f2937" strokeWidth="3" strokeLinecap="round" />
            <path d="M40,60 L20,80" stroke="#1f2937" strokeWidth="3" strokeLinecap="round" />
            <path d="M60,50 L80,30" stroke="#1f2937" strokeWidth="3" strokeLinecap="round" />
            <path d="M60,55 L85,55" stroke="#1f2937" strokeWidth="3" strokeLinecap="round" />
            <path d="M60,60 L80,80" stroke="#1f2937" strokeWidth="3" strokeLinecap="round" />
            <ellipse cx="50" cy="55" rx="15" ry="12" fill="#111827" />
            <circle cx="50" cy="40" r="8" fill="#111827" />
            <circle cx="47" cy="38" r="2" fill="red" />
            <circle cx="53" cy="38" r="2" fill="red" />
            <circle cx="44" cy="36" r="1" fill="red" />
            <circle cx="56" cy="36" r="1" fill="red" />
         </svg>
      );
    case EnemyType.DRAGON:
      const isAttacking = animState && animState.startsWith('lunge');
      const isHit = animState === 'hit';
      const isDead = animState === 'dead';

      return (
        <div className={`relative w-24 h-24 -mt-8 -ml-4 pointer-events-none transition-all duration-300 ${isHit ? 'brightness-150 grayscale' : ''} ${isDead ? 'opacity-0 scale-50' : ''}`}>
             <div className="absolute bottom-2 left-1/2 -translate-x-1/2 w-16 h-4 bg-black/40 rounded-[100%] blur-sm dragon-shadow-anim"></div>
             <svg viewBox="0 0 120 120" className={`w-full h-full drop-shadow-2xl overflow-visible ${animState === 'idle' ? 'dragon-idle-float' : ''}`}>
                <defs>
                  <linearGradient id={`dragonScale-${uniqueId}`} x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#b91c1c" />
                    <stop offset="50%" stopColor="#ef4444" />
                    <stop offset="100%" stopColor="#7f1d1d" />
                  </linearGradient>
                  <linearGradient id={`dragonWing-${uniqueId}`} x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#991b1b" />
                    <stop offset="100%" stopColor="#450a0a" />
                  </linearGradient>
                  <linearGradient id={`breathGrad-${uniqueId}`} x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#fbbf24" />
                    <stop offset="50%" stopColor="#ef4444" />
                    <stop offset="100%" stopColor="transparent" />
                  </linearGradient>
                  <filter id={`glow-${uniqueId}`} x="-20%" y="-20%" width="140%" height="140%">
                     <feGaussianBlur stdDeviation="2" result="coloredBlur"/>
                     <feMerge>
                         <feMergeNode in="coloredBlur"/>
                         <feMergeNode in="SourceGraphic"/>
                     </feMerge>
                   </filter>
                </defs>
                <g className={animState === 'idle' ? 'dragon-wings' : ''}>
                    <path d="M60,45 Q90,10 115,35 Q100,55 70,55 Z" fill={`url(#dragonWing-${uniqueId})`} stroke="#450a0a" strokeWidth="1" />
                    <path d="M60,45 Q30,10 5,35 Q20,55 50,55 Z" fill={`url(#dragonWing-${uniqueId})`} stroke="#450a0a" strokeWidth="1" />
                </g>
                <path d="M60,80 Q65,100 80,110 L75,115 Q55,105 50,80 Z" fill="#7f1d1d" />
                <path d="M45,50 Q60,40 75,50 L70,90 Q60,100 50,90 Z" fill={`url(#dragonScale-${uniqueId})`} stroke="#450a0a" strokeWidth="1" />
                <path d="M50,55 L70,55 L68,85 L52,85 Z" fill="#fca5a5" opacity="0.3" />
                <g transform={isAttacking ? "translate(0, 10)" : "translate(0,0)"}>
                     <path d="M50,50 Q55,35 60,25 L68,50 Z" fill={`url(#dragonScale-${uniqueId})`} />
                     <path d="M50,25 Q60,10 80,25 L85,35 L60,40 Z" fill={`url(#dragonScale-${uniqueId})`} stroke="#450a0a" strokeWidth="1" />
                     <path d="M55,20 L40,5" stroke="#fcd34d" strokeWidth="3" strokeLinecap="round" />
                     <path d="M65,15 L70,0" stroke="#fcd34d" strokeWidth="3" strokeLinecap="round" />
                     <circle cx="65" cy="28" r="3" fill="#fbbf24" filter={`url(#glow-${uniqueId})`} />
                     <ellipse cx="65" cy="28" rx="0.5" ry="2" fill="black" />
                     {isAttacking && (
                         <path d="M80,35 L120,45 L110,60 Z" fill={`url(#breathGrad-${uniqueId})`} className="animate-pulse" filter={`url(#glow-${uniqueId})`} opacity="0.8"/>
                     )}
                </g>
             </svg>
        </div>
      );
    case EnemyType.SKELETON:
       return (
         <svg viewBox="0 0 100 100" className="w-12 h-12 drop-shadow-md overflow-visible">
            <path d="M30,30 Q50,10 70,30 L70,50 Q70,70 50,70 Q30,70 30,50 Z" fill="#e5e7eb" stroke="#9ca3af" strokeWidth="2" />
            <circle cx="42" cy="45" r="6" fill="#1f2937" />
            <circle cx="58" cy="45" r="6" fill="#1f2937" />
            <path d="M48,55 L52,55 L50,52 Z" fill="#1f2937" />
            <path d="M38,65 L42,65 M48,65 L52,65 M58,65 L62,65" stroke="#9ca3af" strokeWidth="2" />
            <path d="M20,80 L80,90" stroke="#e5e7eb" strokeWidth="5" strokeLinecap="round" />
            <path d="M20,90 L80,80" stroke="#e5e7eb" strokeWidth="5" strokeLinecap="round" />
         </svg>
       );
    case EnemyType.ORC:
       return (
         <svg viewBox="0 0 100 100" className="w-14 h-14 drop-shadow-md overflow-visible">
            <path d="M25,30 Q50,20 75,30 L80,80 Q50,95 20,80 Z" fill="#15803d" stroke="#052e16" strokeWidth="2" />
            <path d="M20,35 L80,35 L75,20 L25,20 Z" fill="#525252" />
            <circle cx="40" cy="50" r="3" fill="#ef4444" />
            <circle cx="60" cy="50" r="3" fill="#ef4444" />
            <path d="M35,75 L35,60 L40,70 Z" fill="#fef08a" stroke="#854d0e" />
            <path d="M65,75 L65,60 L60,70 Z" fill="#fef08a" stroke="#854d0e" />
            <path d="M40,70 L60,70" stroke="black" strokeWidth="2" />
         </svg>
       );
    case EnemyType.BANDIT:
       return (
         <svg viewBox="0 0 100 100" className="w-12 h-12 drop-shadow-md overflow-visible">
            <path d="M30,30 Q50,10 70,30 L80,90 L20,90 Z" fill="#4b5563" />
            <circle cx="50" cy="40" r="18" fill="#1f2937" />
            <path d="M38,45 L62,45 L60,55 Q50,60 40,55 Z" fill="#000" />
            <circle cx="43" cy="42" r="2" fill="white" />
            <circle cx="57" cy="42" r="2" fill="white" />
            <path d="M15,60 L30,50 L25,70 Z" fill="#94a3b8" stroke="black" />
         </svg>
       );
    case EnemyType.GOLEM:
       return (
         <svg viewBox="0 0 100 100" className="w-14 h-14 drop-shadow-md overflow-visible">
            <rect x="35" y="30" width="30" height="40" fill="#78716c" stroke="#44403c" strokeWidth="2" rx="2" />
            <rect x="40" y="15" width="20" height="15" fill="#78716c" stroke="#44403c" strokeWidth="2" rx="2" />
            <rect x="15" y="30" width="15" height="40" fill="#78716c" stroke="#44403c" strokeWidth="2" rx="2" />
            <rect x="70" y="30" width="15" height="40" fill="#78716c" stroke="#44403c" strokeWidth="2" rx="2" />
            <path d="M45,45 L50,35 L55,45 Z" fill="#facc15" />
            <path d="M22,50 L25,45 L28,50 Z" fill="#facc15" />
            <path d="M72,50 L75,45 L78,50 Z" fill="#facc15" />
            <rect x="45" y="20" width="10" height="4" fill="#ef4444" />
         </svg>
       );
    case EnemyType.WRAITH:
       return (
         <svg viewBox="0 0 100 100" className="w-12 h-12 drop-shadow-md overflow-visible opacity-90">
            <defs>
                <linearGradient id={`wraithGrad-${uniqueId}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#67e8f9" />
                    <stop offset="100%" stopColor="transparent" />
                </linearGradient>
            </defs>
            <path d="M30,30 Q50,10 70,30 L75,60 Q80,90 50,90 Q20,90 25,60 Z" fill="#0e7490" />
            <path d="M35,35 Q50,20 65,35 L60,80 Q50,95 40,80 Z" fill={`url(#wraithGrad-${uniqueId})`} />
            <circle cx="40" cy="45" r="3" fill="#22d3ee" className="animate-pulse" />
            <circle cx="60" cy="45" r="3" fill="#22d3ee" className="animate-pulse" />
         </svg>
       );
    default:
       return <div className="w-8 h-8 bg-red-500 rounded-full border-2 border-white"></div>;
  }
};

export default function App() {
  // --- STATE ---
  const [gameState, setGameState] = useState<GameState>(GameState.MENU);
  
  const [hero, setHero] = useState<Hero | null>(null);
  const [enemy, setEnemy] = useState<Enemy | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [inputName, setInputName] = useState('');
  const [isPlayerTurn, setIsPlayerTurn] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  
  // Immersive Elements
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>(TimeOfDay.DAY);
  const [floatingTexts, setFloatingTexts] = useState<FloatingText[]>([]);
  const [activeVFX, setActiveVFX] = useState<ActiveVFX[]>([]);
  
  // Animation System
  const [heroAnim, setHeroAnim] = useState<AnimState>('idle');
  const [enemyAnim, setEnemyAnim] = useState<AnimState>('idle');
  const [screenShake, setScreenShake] = useState(false);
  const [showWeapon, setShowWeapon] = useState(false);
  
  // Audio System
  const [isMuted, setIsMuted] = useState(false);
  const audioRefs = useRef<{ [key: string]: HTMLAudioElement }>({});
  const lastStepTime = useRef<number>(0);
  
  // Bump Animation for Map
  const [bumpClass, setBumpClass] = useState('');
  const bumpTimeoutRef = useRef<number | null>(null);

  // --- MAP STATE ---
  const [playerPos, setPlayerPos] = useState<Position>({ x: 20, y: 12 });
  const [mapLayout, setMapLayout] = useState<TileType[][]>([]);
  const [mapEnemies, setMapEnemies] = useState<MapEntity[]>([]);
  const [mapNPCs, setMapNPCs] = useState<MapEntity[]>([]);
  const [activeEnemyId, setActiveEnemyId] = useState<string | null>(null);

  // --- UI STATE ---
  const [showInventory, setShowInventory] = useState(false);
  const [showQuestModal, setShowQuestModal] = useState(false);
  const [showCharacterSheet, setShowCharacterSheet] = useState(false);
  const [questDialog, setQuestDialog] = useState<{title: string, msg: string, action?: 'ACCEPT' | 'COMPLETE' | 'NONE'}>({title:'', msg:''});
  
  // Minimap Ref
  const minimapRef = useRef<HTMLCanvasElement>(null);

  // --- AUDIO SETUP ---
  const playSfx = (key: keyof typeof AUDIO_SRC) => {
    if (isMuted) return;
    
    // Lazy load audio
    if (!audioRefs.current[key]) {
        audioRefs.current[key] = new Audio(AUDIO_SRC[key]);
    }

    const audio = audioRefs.current[key];
    audio.currentTime = 0;
    audio.volume = 0.6; // Standard SFX volume
    
    // Specific Volume adjustments
    if (key === 'SFX_STEP') audio.volume = 0.2;
    if (key === 'SFX_CLICK') audio.volume = 0.3;
    if (key === 'SFX_SWORD' || key === 'SFX_HIT') audio.volume = 0.5;

    const promise = audio.play();
    if (promise !== undefined) {
        promise.catch(e => console.warn("Audio play blocked", e));
    }
  };

  useEffect(() => {
    // Initialize Music & Ambience
    const loadAudio = (key: keyof typeof AUDIO_SRC, vol: number, loop: boolean) => {
        const a = new Audio(AUDIO_SRC[key]);
        a.loop = loop;
        a.volume = vol;
        audioRefs.current[key] = a;
    };

    loadAudio('MUSIC_MENU', 0.5, true);
    loadAudio('MUSIC_EXPLORE', 0.3, true);
    loadAudio('MUSIC_COMBAT', 0.4, true);
    loadAudio('AMBIENT_DAY', 0.2, true);
    loadAudio('AMBIENT_NIGHT', 0.2, true);

    return () => {
        Object.values(audioRefs.current).forEach(a => a.pause());
    };
  }, []);

  // Audio State Management (Mute/Unmute & GameState switching)
  useEffect(() => {
    if (isMuted) {
        Object.values(audioRefs.current).forEach(a => {
            if (!a.paused) a.pause();
        });
        return;
    }

    let targetMusic: HTMLAudioElement | null = null;
    let targetAmbience: HTMLAudioElement | null = null;

    if (gameState === GameState.MENU) {
        targetMusic = audioRefs.current['MUSIC_MENU'];
    } else if (gameState === GameState.COMBAT) {
        targetMusic = audioRefs.current['MUSIC_COMBAT'];
    } else if (gameState === GameState.EXPLORING) {
        targetMusic = audioRefs.current['MUSIC_EXPLORE'];
        targetAmbience = timeOfDay === TimeOfDay.NIGHT 
            ? audioRefs.current['AMBIENT_NIGHT'] 
            : audioRefs.current['AMBIENT_DAY'];
    }

    // Apply state
    Object.entries(audioRefs.current).forEach(([key, audio]) => {
        const isBgTrack = key.startsWith('MUSIC') || key.startsWith('AMBIENT');
        if (!isBgTrack) return;

        const shouldPlay = audio === targetMusic || audio === targetAmbience;

        if (shouldPlay) {
            if (audio.paused) {
                audio.play().catch(e => console.warn("Audio play blocked", e));
            }
        } else {
            if (!audio.paused) {
                audio.pause();
                audio.currentTime = 0;
            }
        }
    });

  }, [gameState, isMuted, timeOfDay]);


  // --- DAY/NIGHT CYCLE LOGIC ---
  useEffect(() => {
      if (!hero) return;
      const progress = hero.steps % 100;
      let newTime = TimeOfDay.DAY;
      
      // 0-40: Day, 40-70: Day (Late), 70-85: Dusk, 85-100: Night
      if (progress >= 70 && progress < 85) newTime = TimeOfDay.DUSK;
      else if (progress >= 85) newTime = TimeOfDay.NIGHT;
      else newTime = TimeOfDay.DAY;

      setTimeOfDay(newTime);
  }, [hero?.steps]);

  // --- MINIMAP RENDERER ---
  useEffect(() => {
      if (!minimapRef.current || mapLayout.length === 0) return;
      const ctx = minimapRef.current.getContext('2d');
      if (!ctx) return;
      
      ctx.clearRect(0, 0, 40, 25);
      
      // Draw Tiles (Simplified colors)
      mapLayout.forEach((row, y) => {
          row.forEach((tile, x) => {
              let color = '#22c55e'; // Grass
              if (tile === TileType.WATER) color = '#3b82f6';
              if (tile === TileType.WALL) color = '#57534e';
              if (tile === TileType.PATH) color = '#d6d3d1';
              if (tile === TileType.TREE) color = '#14532d';
              if (tile === TileType.BRIDGE) color = '#78350f';
              
              ctx.fillStyle = color;
              ctx.fillRect(x, y, 1, 1);
          });
      });

      // Draw Player
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(playerPos.x, playerPos.y, 1, 1);

  }, [mapLayout, playerPos]);


  // --- MAP GENERATION ---
  useEffect(() => {
    const newMap: TileType[][] = [];
    const validSpawns: Position[] = [];

    // Town Center Bounds
    const townXStart = 14, townXEnd = 26;
    const townYStart = 8, townYEnd = 16;

    for (let y = 0; y < MAP_HEIGHT; y++) {
      const row: TileType[] = [];
      for (let x = 0; x < MAP_WIDTH; x++) {
        let tile = TileType.GRASS;
        
        // 1. River Generation (Sine Wave)
        const riverCurve = Math.sin(y * 0.5) * 3;
        if (x > 32 + riverCurve && x < 35 + riverCurve) {
            tile = TileType.WATER;
        }

        // 2. Town Area
        if (x >= townXStart && x <= townXEnd && y >= townYStart && y <= townYEnd) {
             tile = TileType.PATH;
             // Town Walls
             if (x === townXStart || x === townXEnd || y === townYStart || y === townYEnd) {
                 // Leave gates open
                 if (x !== 20 && y !== 12) tile = TileType.WALL;
             }
        }
        
        // 3. Landmarks
        if (x === 20 && y === 10) tile = TileType.PALACE;
        if (x === 36 && y === 12) tile = TileType.MOSQUE; 
        if (x >= 15 && x <= 18 && y >= 13 && y <= 15) tile = TileType.PARK; 
        
        // 4. Bridges
        if (tile === TileType.WATER) {
             if (y === 6 || y === 18 || y === 12) tile = TileType.BRIDGE;
        }

        // 5. Random Trees (Obstacles in Wild)
        if (tile === TileType.GRASS) {
             if (Math.random() < 0.15) tile = TileType.TREE;
        }
        
        // 6. Chests
        if (x === 5 && y === 5) tile = TileType.CHEST;
        if (x === 35 && y === 20) tile = TileType.CHEST;

        row.push(tile);
        
        // Valid Enemy Spawns: Grass only (Keep town safe)
        if (tile === TileType.GRASS) {
             validSpawns.push({ x, y });
        }
      }
      newMap.push(row);
    }
    setMapLayout(newMap);

    const npcs: MapEntity[] = [{
        id: 'npc-quest-giver',
        type: 'NPC',
        x: 18,
        y: 11,
        data: { name: "Elder Druid" }
    }];
    setMapNPCs(npcs);

    const spawnedEnemies: MapEntity[] = [];
    const enemyCount = 10;
    for (let i = 0; i < enemyCount; i++) {
        if (validSpawns.length === 0) break;
        const idx = Math.floor(Math.random() * validSpawns.length);
        const pos = validSpawns.splice(idx, 1)[0];
        
        const lvl = 1; 
        const enemyInstance = EnemyFactory.createRandomEnemy(lvl);
        spawnedEnemies.push({
            id: `enemy-${i}-${Date.now()}`,
            type: 'ENEMY',
            x: pos.x,
            y: pos.y,
            data: enemyInstance
        });
    }
    setMapEnemies(spawnedEnemies);

  }, []);

  // --- HELPERS ---
  const addLog = (message: string, type: LogEntry['type'] = 'info') => {
    const id = Date.now().toString() + Math.random().toString(36).substr(2, 5);
    setLogs(prev => {
        const newLogs = [...prev, { id, message, type }];
        return newLogs.slice(-4);
    });
  };

  const spawnFloatingText = (text: string, x: number, y: number, color: string = 'text-white') => {
    const id = Date.now().toString() + Math.random();
    setFloatingTexts(prev => [...prev, { id, text, x, y, color }]);
    setTimeout(() => {
        setFloatingTexts(prev => prev.filter(ft => ft.id !== id));
    }, 1000);
  };

  const triggerVFX = (type: VFXType, x: number, y: number, startX?: number, startY?: number) => {
      const id = Date.now().toString() + Math.random();
      setActiveVFX(prev => [...prev, { id, type, x, y, startX, startY }]);
      setTimeout(() => {
          setActiveVFX(prev => prev.filter(v => v.id !== id));
      }, 1000);
  };

  const triggerEnvironmentVFX = (x: number, y: number) => {
      const neighbors = [
          {dx: 0, dy: -1}, {dx: 0, dy: 1}, {dx: -1, dy: 0}, {dx: 1, dy: 0}, {dx: 0, dy: 0}
      ];
      
      let hasWater = false;
      let hasTree = false;

      neighbors.forEach(n => {
          const nx = x + n.dx;
          const ny = y + n.dy;
          if (nx >= 0 && nx < MAP_WIDTH && ny >= 0 && ny < MAP_HEIGHT) {
              const tile = mapLayout[ny][nx];
              if (tile === TileType.WATER) hasWater = true;
              if (tile === TileType.TREE) hasTree = true;
          }
      });

      if (hasWater && Math.random() < 0.5) {
          triggerVFX('splash', x, y);
      }
      if (hasTree && Math.random() < 0.5) {
          triggerVFX('leaves', x, y);
      }
  };

  const forceUpdate = () => {
    if (hero) setHero(Object.assign(Object.create(Object.getPrototypeOf(hero)), hero));
    if (enemy) setEnemy(Object.assign(Object.create(Object.getPrototypeOf(enemy)), enemy));
  };

  const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

  const triggerShake = () => {
      setScreenShake(true);
      setTimeout(() => setScreenShake(false), 200);
  };

  const getDirection = (from: Position, to: Position): string => {
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      if (Math.abs(dx) > Math.abs(dy)) {
          return dx > 0 ? 'lunge-e' : 'lunge-w';
      } else {
          return dy > 0 ? 'lunge-s' : 'lunge-n';
      }
  };

  // --- ACTIONS ---

  const handleStartGame = () => {
    if (!inputName.trim()) return;
    playSfx('SFX_CLICK');
    const newHero = new Hero(inputName);
    setHero(newHero);
    setLogs([]);
    setGameState(GameState.EXPLORING);
    addLog("Welcome to Aetheria.", 'info');
  };

  // --- ITEM LOGIC ---
  const handleUseItem = (itemType: ItemType) => {
      if (!hero) return;
      playSfx('SFX_CLICK');
      const result = hero.useItem(itemType);
      
      if (result.success) {
          if (itemType === ItemType.POTION || itemType === ItemType.ELIXIR_STR || itemType === ItemType.ELIXIR_DEF) {
             playSfx('SFX_POTION');
          } else {
             playSfx('SFX_MAGIC');
          }

          if (result.vfx) triggerVFX(result.vfx as VFXType, playerPos.x, playerPos.y);
          if (result.healAmount) spawnFloatingText(`+${result.healAmount}`, playerPos.x, playerPos.y, 'text-green-500 font-bold');
          if (result.buffType) spawnFloatingText("BUFF!", playerPos.x, playerPos.y, 'text-yellow-400 font-bold');
          
          addLog(result.message, 'magic');

          if (result.action === 'EQUIP') {
              playSfx('SFX_BLOCK'); // Metallic sound for equip
              forceUpdate();
              return; 
          }

          if (gameState === GameState.COMBAT && isPlayerTurn && result.action === 'CONSUME') {
               if (result.damageAmount && enemy && activeEnemyId) {
                    const dmg = result.damageAmount;
                    const enemyEntity = mapEnemies.find(e => e.id === activeEnemyId);
                    if (enemyEntity && result.vfx) {
                        triggerVFX(result.vfx as VFXType, enemyEntity.x, enemyEntity.y);
                    }
                    enemy.takeDamage(dmg);
                    setEnemyAnim('hit');
                    if (enemyEntity) spawnFloatingText(`${dmg}`, enemyEntity.x, enemyEntity.y, 'text-orange-500 text-4xl font-black');
                    
                    if (!enemy.isAlive()) {
                        setTimeout(() => handleVictory(), 500);
                    } else {
                        setIsPlayerTurn(false); // Reactive Turn Switch
                    }
               } else if (!result.damageAmount) { 
                   setIsPlayerTurn(false); // Reactive Turn Switch
               }
          }
      } else {
          addLog(result.message, 'info');
      }
      
      forceUpdate();
      setShowInventory(false);
  };

  // --- QUEST LOGIC ---
  const handleQuestAction = () => {
      if (!hero) return;
      playSfx('SFX_CLICK');
      const quest = hero.activeQuest;

      if (quest && quest.isCompleted) {
          playSfx('SFX_LEVELUP');
          hero.completeQuest();
          hero.gainXp(quest.rewardXP);
          if (quest.rewardItem) hero.addItem(quest.rewardItem, 1);
          
          setQuestDialog({
              title: "Quest Completed!",
              msg: `Excellent work! You've slain the beasts. Take this reward (${quest.rewardXP} XP).`,
              action: 'NONE'
          });
      } 
      else if (quest) {
          setQuestDialog({
              title: "Current Quest",
              msg: `${quest.description} \n\n Progress: ${quest.current} / ${quest.required}`,
              action: 'NONE'
          });
      }
      else {
          const types = [EnemyType.SLIME, EnemyType.GOBLIN, EnemyType.SKELETON, EnemyType.ORC];
          const target = types[Math.floor(Math.random() * types.length)];
          const count = Math.floor(Math.random() * 3) + 2; 
          
          const newQuest: Quest = {
              id: Date.now().toString(),
              type: QuestType.HUNT,
              target: target,
              required: count,
              current: 0,
              description: `The ${target}s are overrunning the forest. Slay ${count} of them!`,
              rewardXP: 50 + (count * 10),
              rewardItem: Math.random() > 0.5 ? ItemType.POTION : undefined,
              isCompleted: false
          };

          hero.acceptQuest(newQuest);
          setQuestDialog({
              title: "New Quest Available",
              msg: newQuest.description,
              action: 'ACCEPT'
          });
      }
      setShowQuestModal(true);
  };

  // --- AUTONOMOUS ENEMY MOVEMENT ---
  useInterval(() => {
      if (gameState !== GameState.EXPLORING || isProcessing || showInventory || showQuestModal) return;

      setMapEnemies(prevEnemies => {
          return prevEnemies.map(en => {
              if (Math.random() > 0.25) return en;

              const moves = [{ x: 0, y: -1 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 1, y: 0 }];
              const move = moves[Math.floor(Math.random() * moves.length)];
              const newX = en.x + move.x;
              const newY = en.y + move.y;

              if (newX < 0 || newX >= MAP_WIDTH || newY < 0 || newY >= MAP_HEIGHT) return en;
              const tile = mapLayout[newY][newX];
              if (tile === TileType.WALL || tile === TileType.WATER || tile === TileType.CHEST) return en;

              if (newX === playerPos.x && newY === playerPos.y) return en;
              if (prevEnemies.some(other => other.id !== en.id && other.x === newX && other.y === newY)) return en;
              if (mapNPCs.some(npc => npc.x === newX && npc.y === newY)) return en;

              return { ...en, x: newX, y: newY };
          });
      });
  }, 800);

  // --- MOVEMENT LOGIC ---
  const handleMove = (dx: number, dy: number) => {
    if (gameState !== GameState.EXPLORING || isProcessing || showInventory || showQuestModal || showCharacterSheet || !hero) return;

    const newX = playerPos.x + dx;
    const newY = playerPos.y + dy;

    if (newX < 0 || newX >= MAP_WIDTH || newY < 0 || newY >= MAP_HEIGHT) return;

    const tile = mapLayout[newY][newX];
    
    // Updated Obstacle Check for Forest
    const isObstacle = tile === TileType.WALL || tile === TileType.WATER || tile === TileType.TREE || tile === TileType.PALACE || tile === TileType.MOSQUE;

    if (isObstacle) {
      playSfx('SFX_BLOCK'); // Thud sound
      let bump = '';
      if (dy < 0) bump = 'bump-n';
      if (dy > 0) bump = 'bump-s';
      if (dx < 0) bump = 'bump-w';
      if (dx > 0) bump = 'bump-e';
      
      if (bumpTimeoutRef.current) clearTimeout(bumpTimeoutRef.current);
      setBumpClass(''); 
      requestAnimationFrame(() => {
          requestAnimationFrame(() => {
              setBumpClass(bump);
              bumpTimeoutRef.current = window.setTimeout(() => setBumpClass(''), 200);
          });
      });
      return; 
    }
    
    // Play Step SFX (Throttled)
    const now = Date.now();
    if (now - lastStepTime.current > 300) {
        playSfx('SFX_STEP');
        lastStepTime.current = now;
    }

    // CHEST COLLISION
    if (tile === TileType.CHEST) {
        playSfx('SFX_LEVELUP'); // Treasure sound
        hero.addItem(ItemType.POTION, 1);
        addLog("Found a Potion in the chest!", 'gain');
        const newLayout = [...mapLayout];
        newLayout[newY][newX] = TileType.GRASS; 
        setMapLayout(newLayout);
        spawnFloatingText("+1 Potion", newX, newY, 'text-yellow-400 font-bold');
    }

    // NPC COLLISION
    const npc = mapNPCs.find(n => n.x === newX && n.y === newY);
    if (npc) {
        handleQuestAction();
        return; 
    }

    // ENEMY COLLISION
    const collidedEnemy = mapEnemies.find(e => e.x === newX && e.y === newY);
    if (collidedEnemy) {
        startCombat(collidedEnemy);
        return; 
    }

    // Passive Regen Step Check
    const regen = hero.takeStep();
    if (regen.healed) {
        spawnFloatingText(`+${regen.hpAmt} HP`, playerPos.x, playerPos.y, 'text-green-300 text-xs');
    }

    setPlayerPos({ x: newX, y: newY });
  };

  // Keyboard Controls
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (gameState !== GameState.EXPLORING || showInventory || showQuestModal || showCharacterSheet) return;
      switch(e.key) {
        case 'ArrowUp': case 'w': handleMove(0, -1); break;
        case 'ArrowDown': case 's': handleMove(0, 1); break;
        case 'ArrowLeft': case 'a': handleMove(-1, 0); break;
        case 'ArrowRight': case 'd': handleMove(1, 0); break;
        case 'i': setShowInventory(true); playSfx('SFX_CLICK'); break;
        case 'c': setShowCharacterSheet(true); playSfx('SFX_CLICK'); break;
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameState, playerPos, mapLayout, mapEnemies, showInventory, showQuestModal, showCharacterSheet, hero]);

  const startCombat = async (mapEntity: MapEntity) => {
    if (!hero) return;
    setIsProcessing(true);
    playSfx('SFX_BLOCK'); // Encounter sound
    
    const combatEnemy = mapEntity.data as Enemy;
    const initiativeMsg = hero.speed >= combatEnemy.speed ? "You are faster! Player goes first." : `${combatEnemy.name} is faster! Enemy goes first.`;
    
    addLog("ENCOUNTER!", 'danger');
    addLog(initiativeMsg, 'info');

    setActiveEnemyId(mapEntity.id);
    setEnemy(combatEnemy);
    triggerShake();
    setGameState(GameState.COMBAT);
    
    // Initiative Calculation
    const playerFirst = hero.speed >= combatEnemy.speed;
    setIsPlayerTurn(playerFirst);
    
    if (hero) hero.isDefending = false;
    getEncounterDescription(combatEnemy.name, timeOfDay).then(desc => addLog(desc, 'flavor'));
    setIsProcessing(false);
  };

  // --- COMBAT TURN LOOP (Reactive) ---
  useEffect(() => {
    if (gameState === GameState.COMBAT && !isPlayerTurn && !isProcessing && enemy && hero) {
        // Trigger Enemy Turn if it's not player's turn and no action is processing
        startEnemyTurn();
    }
  }, [gameState, isPlayerTurn, isProcessing, enemy, hero]);


  // --- COMBAT LOGIC ---

  const startEnemyTurn = async () => {
    setIsProcessing(true); // Lock input
    await wait(800); 

    if (!enemy || !hero) { setIsProcessing(false); return; }
    enemy.isDefending = false;
    
    // Check for Hero Dodge
    if (Math.random() < hero.dodgeChance) {
        playSfx('SFX_SWORD'); // Whiff sound
        spawnFloatingText("DODGE!", playerPos.x, playerPos.y, 'text-blue-300 font-black italic');
        addLog("You dodged the attack!", 'info');
        await wait(600);
        
        setIsPlayerTurn(true); // Return turn to player
        hero.isDefending = false;
        forceUpdate();
        setIsProcessing(false);
        return;
    }

    const result = enemy.takeTurn(hero);

    if (result.actionType === 'DEFEND') {
        playSfx('SFX_BLOCK');
        setEnemyAnim('defend');
        addLog(`${enemy.name} guards!`, 'info');
        await wait(600);
        setEnemyAnim('idle');
    } else {
        const enemyEntity = mapEnemies.find(e => e.id === activeEnemyId);
        if (enemyEntity) {
            const dir = getDirection({x: enemyEntity.x, y: enemyEntity.y}, playerPos);
            setEnemyAnim(dir as AnimState);
            if (result.actionType === 'SPECIAL' && enemy.type === EnemyType.DRAGON) {
                 triggerVFX('dragon-breath', playerPos.x, playerPos.y, enemyEntity.x, enemyEntity.y);
                 playSfx('SFX_MAGIC');
            } else {
                 playSfx('SFX_SWORD'); // Enemy swings
            }
        } else {
            setEnemyAnim('lunge-w');
        }
        
        await wait(200); // REFINED: Wait 200ms to match the 40% strike keyframe
        triggerShake();
        setHeroAnim('hit'); 
        triggerEnvironmentVFX(playerPos.x, playerPos.y);

        if (result.effect === 'POISON') {
            triggerVFX('poison-cloud', playerPos.x, playerPos.y);
            spawnFloatingText("POISON!", playerPos.x, playerPos.y, 'text-green-400 font-extrabold');
        }
        if (result.effect === 'STUN') {
            triggerVFX('stun-stars', playerPos.x, playerPos.y);
            spawnFloatingText("STUNNED!", playerPos.x, playerPos.y, 'text-yellow-400 font-extrabold');
        }

        let finalDmg = Math.max(0, result.damage - hero.def);
        if (hero.isDefending) {
             finalDmg = Math.floor(finalDmg / 2);
             playSfx('SFX_BLOCK'); // Block sound on hit
        } else {
             playSfx('SFX_HIT'); // Hit sound
        }
        
        hero.takeDamage(finalDmg);
        spawnFloatingText(`-${finalDmg}`, playerPos.x, playerPos.y, 'text-red-600 text-3xl font-black');

        addLog(result.message, 'danger');
        await wait(400); 
        setHeroAnim('idle');
        setEnemyAnim('idle');
    }

    if (!hero.isAlive()) {
        playSfx('SFX_GAME_OVER');
        setGameState(GameState.GAME_OVER);
    } else {
        await wait(300);
        const expired = hero.tickBuffs();
        expired.forEach(b => addLog(`${b} faded.`, 'info'));
        
        setIsPlayerTurn(true); // Return turn to player
        hero.isDefending = false; 
    }
    forceUpdate();
    setIsProcessing(false);
  };

  const handleCombatAction = async (action: 'ATTACK' | 'DEFEND' | 'SPECIAL' | 'ITEM') => {
    if (!hero || !enemy || !isPlayerTurn || isProcessing) return;
    
    if (action === 'ITEM') {
        playSfx('SFX_CLICK');
        setShowInventory(true);
        return;
    }

    setIsProcessing(true);

    if (action === 'ATTACK' || action === 'SPECIAL') {
        if (action === 'SPECIAL') {
             if (hero.currentMp < 10) { addLog("Need 10 MP!", 'info'); setIsProcessing(false); return; }
             hero.useMp(10);
        }

        const enemyEntity = mapEnemies.find(e => e.id === activeEnemyId);
        let lungeDir = 'lunge-e';
        let targetX = 0;
        let targetY = 0;

        if (enemyEntity) {
            lungeDir = getDirection(playerPos, {x: enemyEntity.x, y: enemyEntity.y});
            targetX = enemyEntity.x;
            targetY = enemyEntity.y;
        }
        
        setHeroAnim(lungeDir as AnimState);
        setShowWeapon(true);
        
        if (action === 'SPECIAL') playSfx('SFX_MAGIC');
        else playSfx('SFX_SWORD');

        await wait(200); // REFINED: Wait 200ms to match the 40% strike keyframe
        triggerShake();
        
        // Use calculateAttack to check for Critical Hits
        let dmg = 0;
        let isCrit = false;

        if (action === 'SPECIAL') {
            const baseDmg = Math.floor(hero.attack() * 2.5); // Simplified Special for now
            dmg = Math.max(1, baseDmg - enemy.def);
        } else {
            const attackResult = hero.calculateAttack();
            isCrit = attackResult.isCrit;
            dmg = Math.max(1, attackResult.damage - enemy.def);
        }

        const finalDmg = enemy.isDefending ? Math.floor(dmg / 2) : dmg;
        enemy.takeDamage(finalDmg);

        if (enemy.isDefending) playSfx('SFX_BLOCK');
        else playSfx('SFX_HIT');
        
        if (action === 'SPECIAL') {
            triggerVFX('ultimate-slash', targetX, targetY);
        }

        triggerEnvironmentVFX(targetX, targetY);

        setEnemyAnim('hit'); 
        
        const dmgColor = isCrit ? 'text-yellow-400 text-5xl font-black' : 'text-white text-4xl font-black';
        const dmgText = isCrit ? `CRIT! ${finalDmg}` : `${finalDmg}`;
        
        spawnFloatingText(dmgText, targetX, targetY, `${dmgColor} drop-shadow-[0_2px_0_#000]`);

        await wait(400); 
        setHeroAnim('idle');
        setEnemyAnim('idle');
        setShowWeapon(false);
    } 
    else if (action === 'DEFEND') {
        playSfx('SFX_BLOCK');
        hero.isDefending = true;
        hero.recoverMp(5);
        setHeroAnim('defend');
        spawnFloatingText("GUARD", playerPos.x, playerPos.y, 'text-blue-400 font-black');
        await wait(600);
        setHeroAnim('idle');
    }

    if (!enemy.isAlive()) {
        await handleVictory();
    } else {
        setIsPlayerTurn(false); // Pass turn to enemy (Effect will pick this up)
    }
    setIsProcessing(false);
  };

  const handleVictory = async () => {
      if (!hero || !enemy) return;
      playSfx('SFX_LEVELUP'); // Victory sound
      setEnemyAnim('dead');
      const xp = enemy.xpReward;
      const leveledUp = hero.gainXp(xp);
      hero.recordKill();
      
      const goldDrop = Math.floor((Math.random() * 10 + 10) * enemy.level);
      hero.addGold(goldDrop);
      spawnFloatingText(`+${goldDrop} Gold`, playerPos.x, playerPos.y, 'text-yellow-400 font-bold');

      const questResult = hero.updateQuestProgress(enemy.type);
      if (questResult === 'COMPLETED') {
          spawnFloatingText("QUEST COMPLETE!", playerPos.x, playerPos.y, 'text-yellow-400 text-2xl font-black');
          addLog("Quest Completed! Return to the Elder.", 'gain');
      } else if (questResult === 'PROGRESS' && hero.activeQuest) {
           spawnFloatingText(`${hero.activeQuest.current}/${hero.activeQuest.required}`, playerPos.x, playerPos.y, 'text-blue-400 font-bold');
      }

      if (Math.random() < 0.4) {
          const lootRoll = Math.random();
          let item = ItemType.POTION;
          if (lootRoll > 0.4) item = ItemType.SCROLL_FIRE;
          if (lootRoll > 0.6) item = ItemType.ELIXIR_STR;
          if (lootRoll > 0.75) item = ItemType.ELIXIR_DEF;
          if (lootRoll > 0.85) item = ItemType.SCROLL_LIGHTNING;
          if (lootRoll > 0.92) item = ItemType.WEAPON_IRON; 
          if (lootRoll > 0.98) item = ItemType.WEAPON_CRYSTAL;
          
          hero.addItem(item, 1);
          addLog("Found item!", 'gain');
      }

      if (activeEnemyId) {
          setMapEnemies(prev => prev.filter(e => e.id !== activeEnemyId));
          setActiveEnemyId(null);
      }
      
      addLog(`Victory! +${xp} XP`, 'gain');
      await wait(1000);
      
      setEnemy(null);
      if (leveledUp) {
          setGameState(GameState.LEVEL_UP);
      } else {
          setGameState(GameState.EXPLORING);
      }
      forceUpdate();
  };

  const handleLevelUpChoice = (stat: 'HP' | 'ATK' | 'DEF' | 'SPD') => {
      if (!hero) return;
      playSfx('SFX_CLICK');
      const more = hero.upgradeStat(stat);
      const newHero = Object.assign(Object.create(Object.getPrototypeOf(hero)), hero);
      setHero(newHero); 

      if (!more) {
          setGameState(GameState.EXPLORING);
      }
  };

  // --- RENDER ---
  const mapTransformStyle = {
      transform: `translate(calc(50vw - ${playerPos.x * TILE_SIZE + TILE_SIZE/2}px), calc(50vh - ${playerPos.y * TILE_SIZE + TILE_SIZE/2}px))`
  };

  // --- MENU RENDER ---
  if (gameState === GameState.MENU) {
      return (
          <div className="h-screen w-full bg-black flex flex-col items-center justify-center relative overflow-hidden">
              <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1542256812-b5668171f5a1?q=80&w=2560')] bg-cover opacity-30 animate-pulse"></div>
              <div className="scanlines"></div>
              <div className="z-10 text-center space-y-6 animate-fade-in-up">
                  <h1 className="text-6xl md:text-8xl font-black text-amber-500 tracking-tighter cinzel drop-shadow-[0_0_20px_rgba(245,158,11,0.5)]">AETHERIA</h1>
                  <h2 className="text-2xl md:text-4xl text-slate-400 cinzel tracking-[0.5em] uppercase border-t border-b border-slate-700 py-2">The Shattered Realm</h2>
                  <div className="mt-12 bg-black/80 p-8 rounded-xl border border-amber-900/50 backdrop-blur-md shadow-2xl">
                      <input 
                        value={inputName}
                        onChange={e => setInputName(e.target.value)}
                        placeholder="Enter Hero Name"
                        className="bg-transparent border-b border-amber-500/50 text-center text-3xl text-white outline-none mb-8 w-64 pb-2 font-cinzel placeholder:text-slate-700"
                      />
                      <button onClick={handleStartGame} className="block w-full bg-gradient-to-r from-amber-900 to-amber-700 hover:from-amber-800 hover:to-amber-600 text-amber-100 font-bold py-4 px-6 rounded border border-amber-500/30 uppercase tracking-widest transition-all text-xl shadow-[0_0_15px_rgba(245,158,11,0.2)]">
                          Begin Journey
                      </button>
                  </div>
              </div>
          </div>
      );
  }

  // --- MAIN GAME RENDER ---
  return (
    <div className={`h-screen w-screen overflow-hidden relative bg-[#050505] ${screenShake ? 'animate-shake' : ''}`}>
        
        {/* === LAYER 0: VIGNETTE & SCANLINES === */}
        <div className="vignette"></div>
        <div className="scanlines"></div>

        {/* === LAYER 1: MAP (ALWAYS VISIBLE) === */}
        <div className="absolute inset-0 z-0 overflow-hidden pixelated">
            <div className="map-container" style={mapTransformStyle}>
                {mapLayout.map((row, y) => (
                    row.map((tile, x) => {
                        let tileClass = "tile-grass"; 
                        if (tile === TileType.PATH) tileClass = "tile-path";
                        if (tile === TileType.WALL) tileClass = "tile-wall";
                        if (tile === TileType.WATER) tileClass = "tile-water";
                        if (tile === TileType.BRIDGE) tileClass = "tile-bridge";
                        if (tile === TileType.PARK) tileClass = "tile-park";
                        if (tile === TileType.CHEST) tileClass = "tile-grass"; 

                        return (
                            <div key={`${x}-${y}`} 
                                className={`tile ${tileClass}`} 
                                style={{ left: x * TILE_SIZE, top: y * TILE_SIZE }}>
                                {tile === TileType.CHEST && <div className="pixel-chest"></div>}
                                {tile === TileType.PALACE && <div className="pixel-palace"></div>}
                                {tile === TileType.MOSQUE && <div className="pixel-mosque"></div>}
                                {tile === TileType.PARK && (Math.random() > 0.5 ? <div className="pixel-flower" style={{top: Math.random()*40, left: Math.random()*40}}></div> : null)}
                                {tile === TileType.PARK && x === 16 && y === 14 && <div className="pixel-fountain"></div>}
                                {tile === TileType.TREE && <div className="pixel-tree"></div>}
                            </div>
                        );
                    })
                ))}
                
                {/* NPCS */}
                {mapNPCs.map(npc => (
                    <div key={npc.id} className="npc-sprite" style={{ left: npc.x * TILE_SIZE, top: npc.y * TILE_SIZE }}>
                         {(!hero?.activeQuest || hero?.activeQuest.isCompleted) && <div className="vfx-quest-mark">!</div>}
                         <div className="pixel-wizard"></div>
                    </div>
                ))}

                {/* ACTIVE VFX OVERLAY */}
                {activeVFX.map(vfx => {
                    const style = { 
                        left: vfx.x * TILE_SIZE, 
                        top: vfx.y * TILE_SIZE 
                    } as React.CSSProperties;

                    if (vfx.type === 'dragon-breath' && vfx.startX !== undefined && vfx.startY !== undefined) {
                         (style as any)['--sx'] = `${(vfx.startX - vfx.x) * TILE_SIZE}px`;
                         (style as any)['--sy'] = `${(vfx.startY - vfx.y) * TILE_SIZE}px`;
                    }

                    return (
                        <div key={vfx.id} 
                             className={`tile z-50 pointer-events-none`} 
                             style={style}
                        >
                            {vfx.type === 'stun-stars' && <div className="vfx-stun-stars"></div>}
                            {vfx.type === 'splash' && <div className="vfx-splash"></div>}
                            {vfx.type === 'leaves' && <div className="vfx-leaves"></div>}
                            {vfx.type === 'poison-cloud' && <div className="vfx-poison-cloud"></div>}
                            {vfx.type === 'fireball' && <div className="vfx-fireball"></div>}
                            {vfx.type === 'ultimate-slash' && <div className="vfx-ultimate-slash"></div>}
                            {vfx.type === 'heal-sparkle' && <div className="vfx-heal-sparkle"></div>}
                            {vfx.type === 'buff-atk' && <div className="vfx-buff-atk"></div>}
                            {vfx.type === 'dragon-breath' && <div className="vfx-dragon-breath"></div>}
                            {vfx.type === 'lightning' && <div className="vfx-lightning"></div>}
                            {vfx.type === 'buff-def' && <div className="vfx-buff-def"></div>}
                        </div>
                    );
                })}

                {/* VISIBLE MAP ENEMIES */}
                {mapEnemies.map(en => {
                    const isCombatant = activeEnemyId === en.id;
                    const showIdle = !isCombatant || (isCombatant && enemyAnim === 'idle');
                    const currentAnim = isCombatant ? enemyAnim : 'idle';
                    
                    return (
                    <div key={en.id} 
                         className={`mob-sprite 
                            ${showIdle ? 'mob-idle' : `anim-${enemyAnim}`} 
                            ${isCombatant && enemyAnim === 'hit' ? 'animate-hit-reaction' : ''}
                         `} 
                         style={{ left: en.x * TILE_SIZE, top: en.y * TILE_SIZE }}
                    >
                        {gameState === GameState.COMBAT && isCombatant && enemy && (
                             <FloatingHealthBar entity={enemy} color="bg-red-500" />
                        )}
                        {isCombatant && enemyAnim === 'defend' && <div className="vfx-shield scale-50"></div>}
                        <EnemySprite type={(en.data as Enemy).type} animState={currentAnim} />
                    </div>
                )})}
                
                {/* PLAYER SPRITE */}
                <div 
                    className={`tile z-20 transition-all duration-150 ease-linear ${bumpClass}
                        ${heroAnim.startsWith('lunge') ? `anim-${heroAnim}` : ''}
                        ${heroAnim === 'hit' ? 'animate-hit-reaction' : ''}
                        ${heroAnim === 'defend' ? 'animate-pulse' : ''} 
                    `}
                    style={{ left: playerPos.x * TILE_SIZE, top: playerPos.y * TILE_SIZE }}
                >
                     {gameState === GameState.COMBAT && hero && (
                         <FloatingHealthBar entity={hero} color="bg-green-500" />
                     )}
                     {heroAnim === 'defend' && <div className="vfx-shield scale-50"></div>}
                     {hero?.activeBuffs.includes('STR_BOOST') && <div className="vfx-buff-atk"></div>}
                     {hero?.activeBuffs.includes('DEF_BOOST') && <div className="vfx-buff-def"></div>}

                     <div className={`w-full h-full flex items-center justify-center ${heroAnim === 'idle' ? 'hero-idle' : ''}`}>
                         {hero && <HeroWeapon type={hero.equippedWeapon} />}
                         <div className="w-8 h-8 bg-amber-500 rounded-sm shadow-lg relative">
                            <div className="absolute top-0 w-full h-2 bg-slate-400"></div> 
                            <div className="absolute top-2 left-1 w-1 h-1 bg-black"></div>
                            <div className="absolute top-2 right-1 w-1 h-1 bg-black"></div>
                            <div className="absolute bottom-0 w-full h-4 bg-blue-700"></div> 
                         </div>
                     </div>
                </div>

                {/* FLOATING TEXT */}
                {floatingTexts.map(ft => (
                    <div key={ft.id} className={`absolute z-[100] font-black animate-damage-text ${ft.color} w-[100px] text-center pointer-events-none`} 
                         style={{ left: ft.x * TILE_SIZE - 25, top: ft.y * TILE_SIZE }}>
                        {ft.text}
                    </div>
                ))}

            </div>
        </div>

        {/* === LAYER 2: LIGHTING OVERLAY === */}
        {timeOfDay === TimeOfDay.NIGHT && <div className="absolute inset-0 pointer-events-none z-30 overlay-night transition-colors duration-1000"></div>}
        {timeOfDay === TimeOfDay.DUSK && <div className="absolute inset-0 pointer-events-none z-30 overlay-dusk transition-colors duration-1000"></div>}

        {/* === LAYER 3: UI OVERLAY === */}
        <div className="absolute inset-0 z-50 pointer-events-none flex flex-col justify-between p-4">
            
            {/* TOP BAR */}
            <div className="flex justify-between items-start pointer-events-auto">
                <div className="flex gap-4">
                    <button onClick={() => setIsMuted(!isMuted)} className="bg-black/80 p-3 rounded-full text-amber-500 border border-amber-900/50 hover:bg-amber-900/30 transition-all">
                        {isMuted ? <VolumeX size={20} /> : <Music size={20} />}
                    </button>
                    
                    {/* Time of Day Indicator */}
                    <div className="bg-black/80 px-4 py-2 rounded-full border border-slate-700 flex items-center gap-2 text-slate-300">
                        {timeOfDay === TimeOfDay.DAY && <><Sun size={18} className="text-yellow-400"/> <span>Day</span></>}
                        {timeOfDay === TimeOfDay.DUSK && <><Sun size={18} className="text-orange-400"/> <span>Dusk</span></>}
                        {timeOfDay === TimeOfDay.NIGHT && <><Moon size={18} className="text-blue-400"/> <span>Night</span></>}
                    </div>

                    <div className="bg-black/80 px-4 py-2 rounded-full border border-yellow-700 flex items-center gap-2 text-yellow-500 font-mono font-bold">
                         <Coins size={18} />
                         <span>{hero?.gold || 0}</span>
                    </div>
                </div>

                {/* TURN INDICATOR (Only in Combat) */}
                {gameState === GameState.COMBAT && hero && enemy && (
                    <TurnOrderIndicator 
                        isPlayerTurn={isPlayerTurn} 
                        heroSpeed={hero.speed} 
                        enemySpeed={enemy.speed} 
                        enemyName={enemy.name} 
                    />
                )}

                {/* MINIMAP */}
                <div className="bg-black/80 p-1 border border-slate-600 rounded shadow-xl">
                    <canvas ref={minimapRef} width={40} height={25} className="w-40 h-auto image-pixelated opacity-80" />
                </div>
            </div>

            {/* QUEST TRACKER (Top Right below map) */}
            {hero?.activeQuest && !hero.activeQuest.isCompleted && (
                 <div className="absolute top-32 right-4 bg-black/80 p-3 rounded border-l-2 border-yellow-500 pointer-events-auto backdrop-blur-sm w-48 shadow-lg">
                     <h3 className="text-yellow-400 font-bold text-xs uppercase mb-1 flex items-center gap-2"><Scroll size={12}/> Quest</h3>
                     <p className="text-slate-200 text-xs mb-2 leading-tight">{hero.activeQuest.description}</p>
                     <div className="w-full bg-slate-800 h-1 rounded-full overflow-hidden">
                         <div className="bg-yellow-500 h-full transition-all" style={{ width: `${(hero.activeQuest.current / hero.activeQuest.required) * 100}%` }}></div>
                     </div>
                 </div>
            )}
            
            {/* BOTTOM BAR */}
            <div className="flex justify-between items-end gap-4 pointer-events-auto">
                
                {/* LOGS & HERO STATUS */}
                <div className="w-1/3 md:w-1/4 flex flex-col gap-2">
                     <div className="flex flex-col gap-1 max-h-40 overflow-hidden mb-2 mask-linear">
                        {logs.slice(-5).map(l => (
                            <div key={l.id} className="text-xs font-mono text-slate-300 bg-black/60 px-2 py-1 rounded border-l-2 border-slate-700 shadow-sm animate-fade-in">
                                {l.message}
                            </div>
                        ))}
                     </div>
                </div>

                {/* COMBAT / ACTION BAR */}
                <div className="flex-1 flex justify-center pb-4">
                    {gameState === GameState.COMBAT ? (
                        <div className="flex gap-2 items-end bg-black/80 p-2 rounded-xl border border-slate-700 backdrop-blur-md animate-slide-up">
                            {/* HP/MP Indicators */}
                            <div className="flex flex-col gap-1 w-32 mr-2 justify-center">
                                <StatBar label="HP" value={hero?.currentHp || 0} max={hero?.maxHp || 100} color="bg-red-600" />
                                <StatBar label="MP" value={hero?.currentMp || 0} max={hero?.maxMp || 100} color="bg-blue-600" />
                            </div>

                            <Button onClick={() => handleCombatAction('ATTACK')} disabled={!isPlayerTurn || isProcessing} className="w-16 h-16 flex flex-col items-center justify-center p-0 bg-red-900/80 border-red-700 hover:bg-red-800 text-xs">
                                <Sword size={24} className="mb-1"/> Attack
                            </Button>
                            <Button onClick={() => handleCombatAction('SPECIAL')} disabled={!isPlayerTurn || isProcessing} className="w-16 h-16 flex flex-col items-center justify-center p-0 bg-purple-900/80 border-purple-700 hover:bg-purple-800 text-xs">
                                <Zap size={24} className="mb-1"/> Skill
                            </Button>
                            <Button onClick={() => handleCombatAction('DEFEND')} disabled={!isPlayerTurn || isProcessing} className="w-16 h-16 flex flex-col items-center justify-center p-0 bg-blue-900/80 border-blue-700 hover:bg-blue-800 text-xs">
                                <Shield size={24} className="mb-1"/> Guard
                            </Button>
                            <Button onClick={() => handleCombatAction('ITEM')} disabled={!isPlayerTurn || isProcessing} className="w-16 h-16 flex flex-col items-center justify-center p-0 bg-amber-900/80 border-amber-700 hover:bg-amber-800 text-xs">
                                <Backpack size={24} className="mb-1"/> Item
                            </Button>
                        </div>
                    ) : (
                        gameState === GameState.EXPLORING && (
                            <div className="flex gap-4">
                                <Button onClick={() => { setShowCharacterSheet(true); playSfx('SFX_CLICK'); }} className="rounded-full w-14 h-14 p-0 flex items-center justify-center bg-slate-800 border-slate-600 hover:bg-slate-700 shadow-lg">
                                    <User size={24} />
                                </Button>
                                <Button onClick={() => { setShowInventory(true); playSfx('SFX_CLICK'); }} className="rounded-full w-16 h-16 p-0 flex items-center justify-center bg-amber-700 border-amber-500 hover:bg-amber-600 shadow-xl ring-2 ring-black/50">
                                    <Backpack size={28} />
                                </Button>
                            </div>
                        )
                    )}
                </div>
                
                {/* SPACER FOR SYMMETRY */}
                <div className="w-1/3 md:w-1/4"></div>

            </div>
        </div>

        {/* === CHARACTER SHEET MODAL === */}
        {showCharacterSheet && hero && (
            <div className="absolute inset-0 z-[100] bg-black/90 backdrop-blur-sm flex items-center justify-center pointer-events-auto p-4 animate-fade-in">
                <div className="bg-slate-900 border border-slate-600 w-full max-w-lg rounded-lg shadow-2xl relative overflow-hidden">
                    {/* Header */}
                    <div className="bg-slate-950 p-6 border-b border-slate-800 flex justify-between items-center">
                        <div>
                            <h2 className="text-3xl font-cinzel text-amber-500">{hero.name}</h2>
                            <p className="text-slate-400 text-sm uppercase tracking-widest">Level {hero.level} Adventurer</p>
                        </div>
                        <button onClick={() => { setShowCharacterSheet(false); playSfx('SFX_CLICK'); }} className="text-slate-500 hover:text-white"><X size={24}/></button>
                    </div>
                    
                    {/* Body */}
                    <div className="p-6 grid grid-cols-2 gap-8">
                        {/* Avatar Column */}
                        <div className="flex flex-col items-center">
                            <div className="w-32 h-32 bg-slate-800 rounded-full border-4 border-slate-700 mb-4 flex items-center justify-center shadow-inner">
                                <div className="text-6xl">🧙‍♂️</div>
                            </div>
                            <div className="w-full space-y-2">
                                <StatBar label="Health" value={hero.currentHp} max={hero.maxHp} color="bg-red-600" bgColor="bg-red-950" icon={<Heart size={12}/>}/>
                                <StatBar label="Mana" value={hero.currentMp} max={hero.maxMp} color="bg-blue-600" bgColor="bg-blue-950" icon={<Zap size={12}/>}/>
                                <div className="mt-4">
                                     <div className="flex justify-between text-xs text-slate-400 mb-1"><span>XP Progress</span><span>{hero.xp} / {hero.maxXp}</span></div>
                                     <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden"><div className="h-full bg-amber-500" style={{width: `${(hero.xp/hero.maxXp)*100}%`}}></div></div>
                                </div>
                            </div>
                        </div>

                        {/* Stats Column */}
                        <div className="space-y-4 text-sm">
                            <h3 className="text-slate-500 uppercase font-bold text-xs border-b border-slate-800 pb-1">Combat Stats</h3>
                            <div className="grid grid-cols-2 gap-y-2">
                                <div className="text-slate-400">Strength</div><div className="text-white font-mono">{hero.atk}</div>
                                <div className="text-slate-400">Defense</div><div className="text-white font-mono">{hero.def}</div>
                                <div className="text-slate-400">Speed</div><div className="text-amber-400 font-mono">{hero.speed}</div>
                                <div className="text-slate-400">Crit Chance</div><div className="text-yellow-400 font-mono">{(hero.critChance * 100).toFixed(0)}%</div>
                                <div className="text-slate-400">Dodge</div><div className="text-blue-400 font-mono">{(hero.dodgeChance * 100).toFixed(0)}%</div>
                            </div>

                            <h3 className="text-slate-500 uppercase font-bold text-xs border-b border-slate-800 pb-1 mt-4">Records</h3>
                            <div className="grid grid-cols-2 gap-y-2">
                                <div className="text-slate-400">Steps Taken</div><div className="text-white font-mono">{hero.steps}</div>
                                <div className="text-slate-400">Kills</div><div className="text-red-400 font-mono">{hero.enemiesDefeated}</div>
                                <div className="text-slate-400">Total XP</div><div className="text-purple-400 font-mono">{hero.totalXp}</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        )}

        {/* === QUEST MODAL === */}
        {showQuestModal && (
            <div className="absolute inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center pointer-events-auto p-4">
                 <div className="bg-slate-900 border-2 border-yellow-600 rounded-xl p-6 w-full max-w-md shadow-2xl relative text-center">
                     <div className="mx-auto w-16 h-16 bg-blue-900 rounded-full flex items-center justify-center mb-4 border-2 border-white">
                         <div className="text-3xl">📜</div>
                     </div>
                     <h2 className="text-2xl font-cinzel text-yellow-500 mb-2">{questDialog.title}</h2>
                     <p className="text-slate-300 mb-6 italic">"{questDialog.msg}"</p>
                     
                     <div className="flex justify-center gap-4">
                         {questDialog.action === 'ACCEPT' && (
                             <Button onClick={() => { setShowQuestModal(false); playSfx('SFX_CLICK'); }} className="bg-yellow-700 hover:bg-yellow-600 border-yellow-500">Accept Quest</Button>
                         )}
                         {questDialog.action === 'COMPLETE' && (
                             <Button onClick={() => { setShowQuestModal(false); playSfx('SFX_CLICK'); }} className="bg-green-700 hover:bg-green-600 border-green-500">Collect Reward</Button>
                         )}
                         {questDialog.action === 'NONE' && (
                             <Button onClick={() => { setShowQuestModal(false); playSfx('SFX_CLICK'); }} variant="secondary">Close</Button>
                         )}
                     </div>
                 </div>
            </div>
        )}

        {/* === INVENTORY MODAL === */}
        {showInventory && hero && (
             <div className="absolute inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center pointer-events-auto p-4">
                 <div className="bg-slate-900 border-2 border-amber-600 rounded-xl p-6 w-full max-w-lg shadow-2xl relative">
                     <button onClick={() => { setShowInventory(false); playSfx('SFX_CLICK'); }} className="absolute top-4 right-4 text-slate-400 hover:text-white"><X size={24}/></button>
                     <h2 className="text-2xl font-cinzel text-amber-500 mb-6 border-b border-slate-700 pb-2 flex items-center gap-2">
                         <Backpack /> Inventory
                     </h2>
                     <div className="mb-4 bg-black/40 p-2 rounded text-yellow-400 font-mono flex items-center gap-2">
                         <Coins size={16} /> Gold: {hero.gold}
                     </div>
                     <div className="grid gap-3 max-h-[60vh] overflow-y-auto pr-2 custom-scrollbar">
                         {hero.getInventory().length === 0 && <div className="text-slate-500 italic text-center py-8">Your bag is empty.</div>}
                         {hero.getInventory().map((item, idx) => {
                             const isWeapon = item.type.startsWith('WEAPON');
                             const btnText = isWeapon ? 'Equip' : 'Use';
                             const btnVariant = isWeapon ? 'primary' : 'secondary';

                             return (
                             <div key={idx} className="bg-slate-800 p-3 rounded border border-slate-700 flex justify-between items-center group hover:border-amber-500/50 transition-colors">
                                 <div className="flex items-center gap-4">
                                     <span className="text-2xl">{item.icon}</span>
                                     <div>
                                         <div className="font-bold text-slate-200">{item.name} <span className="text-amber-500 text-sm">x{item.count}</span></div>
                                         <div className="text-xs text-slate-400">{item.description}</div>
                                     </div>
                                 </div>
                                 <Button onClick={() => handleUseItem(item.type)} className="py-1 px-3 text-sm" variant={btnVariant}>{btnText}</Button>
                             </div>
                         )})}
                     </div>
                 </div>
             </div>
        )}

        {/* LEVEL UP SCREEN */}
        {gameState === GameState.LEVEL_UP && (
            <div className="absolute inset-0 z-[100] bg-black/90 flex items-center justify-center pointer-events-auto">
                 <div className="text-center">
                    <h2 className="text-6xl text-amber-500 font-black mb-8 animate-bounce cinzel">LEVEL UP!</h2>
                    <div className="grid grid-cols-2 gap-4 max-w-lg">
                        <Button onClick={() => handleLevelUpChoice('HP')} className="h-32 flex flex-col items-center justify-center gap-2 border-2 border-green-500 bg-green-900/40 hover:bg-green-800"><Heart size={32}/>HP++</Button>
                        <Button onClick={() => handleLevelUpChoice('ATK')} className="h-32 flex flex-col items-center justify-center gap-2 border-2 border-red-500 bg-red-900/40 hover:bg-red-800"><Sword size={32}/>ATK++</Button>
                        <Button onClick={() => handleLevelUpChoice('DEF')} className="h-32 flex flex-col items-center justify-center gap-2 border-2 border-blue-500 bg-blue-900/40 hover:bg-blue-800"><Shield size={32}/>DEF++</Button>
                        <Button onClick={() => handleLevelUpChoice('SPD')} className="h-32 flex flex-col items-center justify-center gap-2 border-2 border-amber-500 bg-amber-900/40 hover:bg-amber-800"><Gauge size={32}/>SPD++</Button>
                    </div>
                 </div>
            </div>
        )}

        {/* GAME OVER SCREEN */}
        {gameState === GameState.GAME_OVER && (
                 <div className="absolute inset-0 z-[100] bg-red-950/90 flex flex-col items-center justify-center pointer-events-auto">
                     <Skull size={120} className="text-red-500 mb-8 animate-pulse" />
                     <h1 className="text-8xl font-black text-white cinzel mb-4">DEFEAT</h1>
                     <div className="text-amber-500 text-xl font-mono mb-12">
                         FOES SLAIN: {hero?.enemiesDefeated}
                     </div>
                     <button onClick={() => { setGameState(GameState.MENU); playSfx('SFX_CLICK'); }} className="px-8 py-4 border-2 border-white text-white font-bold text-xl uppercase hover:bg-white hover:text-black transition-all">
                         Try Again
                     </button>
                 </div>
        )}
    </div>
  );
}