/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Play, Pause, SkipForward, SkipBack, Volume2, VolumeX, Terminal, Skull, RefreshCw, Trophy } from 'lucide-react';

const GRID_SIZE = 20;
const TILE_SIZE = 20;
const CANVAS_SIZE = GRID_SIZE * TILE_SIZE;
const INITIAL_SPEED = 80;

type Point = { x: number, y: number };
type Particle = { x: number, y: number, vx: number, vy: number, life: number, color: string };

const PLAYLIST = [
  { id: 1, title: "SYS.ERR_01", artist: "UNKNOWN_ENTITY", url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3" },
  { id: 2, title: "DATA_CORRUPTION", artist: "VOID_PROTOCOL", url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3" },
  { id: 3, title: "MEMORY_LEAK", artist: "GHOST_IN_THE_SHELL", url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3" }
];

export default function App() {
  // --- Audio State ---
  const [currentTrackIndex, setCurrentTrackIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(0.5);
  const [isMuted, setIsMuted] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);

  // --- Game State (React) ---
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [gameState, setGameState] = useState<'IDLE' | 'RUNNING' | 'GAME_OVER'>('IDLE');
  
  // --- Game State (Refs for loop) ---
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const requestRef = useRef<number>();
  const lastTimeRef = useRef<number>(0);
  const moveTimerRef = useRef<number>(0);
  
  const snakeRef = useRef<Point[]>([{ x: 10, y: 10 }]);
  const dirRef = useRef<Point>({ x: 0, y: -1 });
  const nextDirRef = useRef<Point>({ x: 0, y: -1 });
  const foodRef = useRef<Point>({ x: 15, y: 5 });
  const particlesRef = useRef<Particle[]>([]);
  const shakeRef = useRef<number>(0);

  const generateFood = useCallback(() => {
    let newFood: Point;
    while (true) {
      newFood = {
        x: Math.floor(Math.random() * GRID_SIZE),
        y: Math.floor(Math.random() * GRID_SIZE)
      };
      // eslint-disable-next-line no-loop-func
      if (!snakeRef.current.some(s => s.x === newFood.x && s.y === newFood.y)) {
        break;
      }
    }
    foodRef.current = newFood;
  }, []);

  const resetGame = useCallback(() => {
    snakeRef.current = [{ x: 10, y: 10 }];
    dirRef.current = { x: 0, y: -1 };
    nextDirRef.current = { x: 0, y: -1 };
    setScore(0);
    generateFood();
    particlesRef.current = [];
    shakeRef.current = 0;
    setGameState('RUNNING');
  }, [generateFood]);

  const createParticles = (x: number, y: number, color: string, count: number) => {
    for (let i = 0; i < count; i++) {
      particlesRef.current.push({
        x: x * TILE_SIZE + TILE_SIZE / 2,
        y: y * TILE_SIZE + TILE_SIZE / 2,
        vx: (Math.random() - 0.5) * 10,
        vy: (Math.random() - 0.5) * 10,
        life: 1.0,
        color
      });
    }
  };

  // --- Game Loop ---
  const update = useCallback((deltaTime: number) => {
    if (gameState !== 'RUNNING') return;

    moveTimerRef.current += deltaTime;

    if (moveTimerRef.current >= INITIAL_SPEED) {
      moveTimerRef.current = 0;
      dirRef.current = nextDirRef.current;
      
      const head = snakeRef.current[0];
      const newHead = { x: head.x + dirRef.current.x, y: head.y + dirRef.current.y };

      // Wall Collision
      if (newHead.x < 0 || newHead.x >= GRID_SIZE || newHead.y < 0 || newHead.y >= GRID_SIZE) {
        setGameState('GAME_OVER');
        shakeRef.current = 20;
        createParticles(head.x, head.y, '#ff00ff', 30);
        return;
      }

      // Self Collision
      if (snakeRef.current.some(s => s.x === newHead.x && s.y === newHead.y)) {
        setGameState('GAME_OVER');
        shakeRef.current = 20;
        createParticles(head.x, head.y, '#ff00ff', 30);
        return;
      }

      snakeRef.current.unshift(newHead);

      // Food Collision
      if (newHead.x === foodRef.current.x && newHead.y === foodRef.current.y) {
        setScore(s => {
          const newScore = s + 10;
          if (newScore > highScore) setHighScore(newScore);
          return newScore;
        });
        shakeRef.current = 5;
        createParticles(foodRef.current.x, foodRef.current.y, '#00ffff', 15);
        generateFood();
      } else {
        snakeRef.current.pop();
      }
    }

    // Update Particles
    particlesRef.current.forEach(p => {
      p.x += p.vx;
      p.y += p.vy;
      p.life -= deltaTime * 0.002;
    });
    particlesRef.current = particlesRef.current.filter(p => p.life > 0);

    // Update Shake
    if (shakeRef.current > 0) {
      shakeRef.current -= deltaTime * 0.05;
      if (shakeRef.current < 0) shakeRef.current = 0;
    }
  }, [gameState, generateFood, highScore]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear
    ctx.fillStyle = '#050505';
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    ctx.save();

    // Apply Shake
    if (shakeRef.current > 0) {
      const dx = (Math.random() - 0.5) * shakeRef.current;
      const dy = (Math.random() - 0.5) * shakeRef.current;
      ctx.translate(dx, dy);
    }

    // Draw Grid
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 1;
    for (let i = 0; i <= CANVAS_SIZE; i += TILE_SIZE) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, CANVAS_SIZE); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(CANVAS_SIZE, i); ctx.stroke();
    }

    // Draw Food (Magenta)
    ctx.fillStyle = '#ff00ff';
    ctx.shadowColor = '#ff00ff';
    ctx.shadowBlur = 15;
    ctx.fillRect(foodRef.current.x * TILE_SIZE + 2, foodRef.current.y * TILE_SIZE + 2, TILE_SIZE - 4, TILE_SIZE - 4);
    ctx.shadowBlur = 0;

    // Draw Snake (Cyan)
    snakeRef.current.forEach((segment, index) => {
      const isHead = index === 0;
      ctx.fillStyle = isHead ? '#ffffff' : '#00ffff';
      ctx.shadowColor = '#00ffff';
      ctx.shadowBlur = isHead ? 20 : Math.max(0, 15 - index);
      
      const sizeOffset = isHead ? 0 : 2;
      ctx.fillRect(
        segment.x * TILE_SIZE + sizeOffset, 
        segment.y * TILE_SIZE + sizeOffset, 
        TILE_SIZE - sizeOffset * 2, 
        TILE_SIZE - sizeOffset * 2
      );
    });
    ctx.shadowBlur = 0;

    // Draw Particles
    particlesRef.current.forEach(p => {
      ctx.fillStyle = p.color;
      ctx.globalAlpha = p.life;
      ctx.fillRect(p.x, p.y, 4, 4);
    });
    ctx.globalAlpha = 1.0;

    ctx.restore();
  }, []);

  const loop = useCallback((time: number) => {
    if (lastTimeRef.current !== undefined) {
      const deltaTime = time - lastTimeRef.current;
      update(deltaTime);
      draw();
    }
    lastTimeRef.current = time;
    requestRef.current = requestAnimationFrame(loop);
  }, [update, draw]);

  useEffect(() => {
    requestRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(requestRef.current!);
  }, [loop]);

  // --- Input Handling ---
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd', ' '].includes(e.key)) {
        e.preventDefault();
      }

      if (gameState !== 'RUNNING') {
        if (e.code === 'Space') resetGame();
        return;
      }

      const dir = dirRef.current;
      switch (e.key) {
        case 'ArrowUp': case 'w': case 'W':
          if (dir.y !== 1) nextDirRef.current = { x: 0, y: -1 }; break;
        case 'ArrowDown': case 's': case 'S':
          if (dir.y !== -1) nextDirRef.current = { x: 0, y: 1 }; break;
        case 'ArrowLeft': case 'a': case 'A':
          if (dir.x !== 1) nextDirRef.current = { x: -1, y: 0 }; break;
        case 'ArrowRight': case 'd': case 'D':
          if (dir.x !== -1) nextDirRef.current = { x: 1, y: 0 }; break;
      }
    };

    window.addEventListener('keydown', handleKeyDown, { passive: false });
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameState, resetGame]);

  // --- Audio Effects ---
  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = isMuted ? 0 : volume;
  }, [volume, isMuted]);

  const togglePlay = () => {
    if (audioRef.current) {
      isPlaying ? audioRef.current.pause() : audioRef.current.play();
      setIsPlaying(!isPlaying);
    }
  };

  const playNext = () => {
    setCurrentTrackIndex(prev => (prev + 1) % PLAYLIST.length);
    setIsPlaying(true);
  };

  const playPrev = () => {
    setCurrentTrackIndex(prev => (prev - 1 + PLAYLIST.length) % PLAYLIST.length);
    setIsPlaying(true);
  };

  useEffect(() => {
    if (isPlaying && audioRef.current) {
      audioRef.current.play().catch(e => console.error("Audio play failed", e));
    }
  }, [currentTrackIndex, isPlaying]);

  return (
    <>
      <div className="static-noise" />
      <div className="min-h-screen bg-[#050505] text-[#00ffff] flex flex-col items-center justify-center p-4 font-mono selection:bg-[#ff00ff]/30 screen-tear">
        
        <header className="mb-8 text-center w-full max-w-5xl border-b-2 border-[#ff00ff] pb-4 relative">
          <div className="absolute top-0 left-0 w-full h-full bg-[linear-gradient(90deg,transparent_0%,#ff00ff_50%,transparent_100%)] opacity-20 blur-xl" />
          <h1 className="text-5xl md:text-7xl font-black tracking-tighter text-[#00ffff] uppercase glitch-text" data-text="SYSTEM.SNAKE">
            SYSTEM.SNAKE
          </h1>
          <p className="mt-4 text-xl md:text-2xl font-bold uppercase tracking-[0.2em] text-[#ff00ff] drop-shadow-[0_0_8px_rgba(255,0,255,0.8)] glitch-text" data-text="AUDIO UPLINK: ACTIVE">
            AUDIO UPLINK: ACTIVE
          </p>
        </header>

        <div className="flex flex-col lg:flex-row gap-8 w-full max-w-5xl items-center lg:items-start justify-center z-10">
          
          {/* Audio Terminal */}
          <div className="w-full max-w-sm lg:w-80 bg-[#050505] border-2 border-[#00ffff] p-6 relative overflow-hidden group shrink-0 scanlines shadow-[0_0_15px_rgba(0,255,255,0.3)]">
            <div className="absolute top-0 left-0 w-full h-1 bg-[#00ffff] animate-pulse" />
            
            <div className="relative z-10">
              <h2 className="text-sm font-bold text-[#ff00ff] uppercase tracking-widest mb-6 flex items-center gap-2 border-b border-[#ff00ff]/30 pb-2">
                <Terminal size={16} />
                MEDIA_CONTROL.EXE
              </h2>
              
              <div className="text-left mb-6 bg-[#0a0a0a] p-4 border border-[#00ffff]/30">
                <p className="text-xs text-[#00ffff]/70 mb-1">CURRENT_TRACK:</p>
                <h3 className="text-xl font-bold text-[#00ffff] truncate glitch-text" data-text={PLAYLIST[currentTrackIndex].title}>
                  {PLAYLIST[currentTrackIndex].title}
                </h3>
                <p className="text-sm text-[#ff00ff] truncate mt-1">{PLAYLIST[currentTrackIndex].artist}</p>
                <div className="mt-4 h-2 w-full bg-[#111] overflow-hidden">
                  <div className={`h-full bg-[#00ffff] ${isPlaying ? 'w-full animate-[pulse_2s_ease-in-out_infinite]' : 'w-0'} transition-all duration-1000`} />
                </div>
              </div>

              <div className="flex items-center justify-center gap-8 mb-6">
                <button onClick={playPrev} className="text-[#ff00ff] hover:text-white drop-shadow-[0_0_10px_rgba(255,0,255,0.8)] transition-all transform hover:scale-110">
                  <SkipBack size={32} />
                </button>
                <button onClick={togglePlay} className="text-[#00ffff] hover:text-white drop-shadow-[0_0_15px_rgba(0,255,255,0.8)] transition-all transform hover:scale-110">
                  {isPlaying ? <Pause size={48} /> : <Play size={48} className="ml-2" />}
                </button>
                <button onClick={playNext} className="text-[#ff00ff] hover:text-white drop-shadow-[0_0_10px_rgba(255,0,255,0.8)] transition-all transform hover:scale-110">
                  <SkipForward size={32} />
                </button>
              </div>

              <div className="flex items-center gap-3 border-t border-[#00ffff]/30 pt-4">
                <button onClick={() => setIsMuted(!isMuted)} className="text-[#00ffff] hover:text-white transition-colors">
                  {isMuted || volume === 0 ? <VolumeX size={18} /> : <Volume2 size={18} />}
                </button>
                <input 
                  type="range" min="0" max="1" step="0.01" 
                  value={isMuted ? 0 : volume}
                  onChange={(e) => { setVolume(parseFloat(e.target.value)); if (isMuted) setIsMuted(false); }}
                  className="w-full h-2 bg-[#111] appearance-none cursor-pointer accent-[#ff00ff]"
                />
              </div>
            </div>
            
            <audio ref={audioRef} src={PLAYLIST[currentTrackIndex].url} onEnded={playNext} />
          </div>

          {/* Game Canvas Container */}
          <div className="flex flex-col items-center w-full max-w-md shrink-0">
            <div className="flex w-full justify-between items-end mb-2 px-2 border-b border-[#ff00ff]/50 pb-2">
              <div className="flex flex-col">
                <span className="text-xs text-[#00ffff] uppercase tracking-widest mb-1">ENTROPY</span>
                <span className="text-3xl font-black text-[#ff00ff] drop-shadow-[0_0_10px_rgba(255,0,255,0.5)]">{score}</span>
              </div>
              <div className="flex flex-col items-end">
                <span className="text-xs text-[#00ffff] uppercase tracking-widest mb-1 flex items-center gap-1">
                  <Trophy size={12} className="text-[#00ffff]" /> MAX_ENTROPY
                </span>
                <span className="text-xl font-bold text-[#00ffff] drop-shadow-[0_0_10px_rgba(0,255,255,0.5)]">{highScore}</span>
              </div>
            </div>

            <div className="relative border-4 border-[#00ffff] p-1 shadow-[0_0_30px_rgba(0,255,255,0.2)] bg-[#050505] scanlines">
              <canvas
                ref={canvasRef}
                width={CANVAS_SIZE}
                height={CANVAS_SIZE}
                className="block bg-[#050505]"
                style={{ 
                  width: 'min(90vw, 400px)',
                  height: 'min(90vw, 400px)',
                  imageRendering: 'pixelated'
                }}
              />

              {/* Overlays */}
              {gameState === 'IDLE' && (
                <div className="absolute inset-0 bg-[#050505]/90 flex flex-col items-center justify-center z-30 border border-[#00ffff]">
                  <p className="text-[#ff00ff] mb-4 animate-pulse uppercase tracking-widest">Awaiting Input...</p>
                  <button 
                    onClick={resetGame}
                    className="px-8 py-4 bg-transparent border-2 border-[#00ffff] text-[#00ffff] font-black text-xl uppercase tracking-widest hover:bg-[#00ffff] hover:text-[#050505] hover:shadow-[0_0_30px_rgba(0,255,255,0.6)] transition-all"
                  >
                    INIT_SEQUENCE
                  </button>
                </div>
              )}

              {gameState === 'GAME_OVER' && (
                <div className="absolute inset-0 bg-[#ff0000]/20 flex flex-col items-center justify-center z-30 border-2 border-[#ff00ff] backdrop-blur-sm">
                  <Skull size={64} className="text-[#ff00ff] mb-4 animate-bounce drop-shadow-[0_0_15px_rgba(255,0,255,1)]" />
                  <h3 className="text-4xl font-black text-[#00ffff] mb-2 drop-shadow-[0_0_15px_rgba(0,255,255,0.8)] uppercase glitch-text" data-text="FATAL ERROR">FATAL ERROR</h3>
                  <button 
                    onClick={resetGame}
                    className="mt-6 flex items-center gap-2 px-6 py-3 bg-transparent border-2 border-[#ff00ff] text-[#ff00ff] font-bold uppercase tracking-wider hover:bg-[#ff00ff] hover:text-[#050505] transition-all"
                  >
                    <RefreshCw size={18} /> REBOOT
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
