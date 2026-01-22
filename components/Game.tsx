import React, { useEffect, useRef, useState, useCallback } from 'react';
import { 
  GameState, 
  LevelData, 
  Ball, 
  Vector2, 
  Brick, 
  Particle 
} from '../types';
import { 
  COLORS, 
  PADDLE_WIDTH_RATIO, 
  PADDLE_HEIGHT_RATIO, 
  BALL_RADIUS_RATIO,
  BALL_SPEED_BASE,
  BRICK_COLS,
  BRICK_ROWS
} from '../constants';
import { audioService } from '../services/audio';

interface GameProps {
  levelData: LevelData;
  gameState: GameState;
  isPaused: boolean;
  onLevelComplete: () => void;
  onGameOver: () => void;
  onCollectLetter: (letter: string) => void;
}

const Game: React.FC<GameProps> = ({ levelData, gameState, isPaused, onLevelComplete, onGameOver, onCollectLetter }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const requestRef = useRef<number>();
  
  // Game State Refs (for loop performance)
  const paddlePos = useRef<number>(0.5); // 0 to 1 horizontal
  const balls = useRef<Ball[]>([]);
  const bricks = useRef<Brick[]>([]);
  const particles = useRef<Particle[]>([]);
  
  // Initialize Level
  const initLevel = useCallback(() => {
    balls.current = [{
      pos: { x: 0.5, y: 0.8 },
      vel: { x: (Math.random() - 0.5) * 0.01, y: -BALL_SPEED_BASE },
      radius: BALL_RADIUS_RATIO,
      active: true,
      color: COLORS.ball
    }];

    // Generate Bricks
    const newBricks: Brick[] = [];
    const targetWord = levelData.missingWord;
    const targetLetters = targetWord.split('');
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    
    // Create grid positions
    const brickW = 1 / BRICK_COLS;
    const brickH = 0.05; // 5% height

    // Start bricks lower to avoid HUD overlap (changed from 0.15 to 0.25)
    const startY = 0.25;

    // Distribute target letters
    let targetIndex = 0;
    
    for (let r = 0; r < BRICK_ROWS; r++) {
      for (let c = 0; c < BRICK_COLS; c++) {
        // 40% chance of a brick
        if (Math.random() > 0.4) {
          let char = '';
          let isTarget = false;
          let color = COLORS.brickDefault;

          // Ensure target letters exist
          if (targetIndex < targetLetters.length && Math.random() > 0.7) {
             char = letters[Math.floor(Math.random() * letters.length)];
          } else {
             char = letters[Math.floor(Math.random() * letters.length)];
          }

          newBricks.push({
            id: `${r}-${c}`,
            pos: { x: c * brickW, y: startY + r * (brickH + 0.01) },
            width: brickW - 0.01,
            height: brickH,
            value: char,
            active: true,
            isTarget: false, // Set later
            color: color
          });
        }
      }
    }

    // Force place target letters
    const availableIndices = newBricks.map((_, i) => i);
    // Shuffle
    for (let i = availableIndices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [availableIndices[i], availableIndices[j]] = [availableIndices[j], availableIndices[i]];
    }

    for (let i = 0; i < targetLetters.length; i++) {
        if (i < availableIndices.length) {
            const brickIdx = availableIndices[i];
            newBricks[brickIdx].value = targetLetters[i];
            newBricks[brickIdx].isTarget = true; 
            newBricks[brickIdx].color = COLORS.brickTarget; 
        } else {
            // Not enough bricks generated, force add one in safe area
            newBricks.push({
                id: `force-${i}`,
                pos: { x: Math.random() * 0.8, y: startY + Math.random() * 0.3 },
                width: brickW - 0.01,
                height: brickH,
                value: targetLetters[i],
                active: true,
                isTarget: true,
                color: COLORS.brickTarget
            });
        }
    }

    bricks.current = newBricks;
  }, [levelData]);

  useEffect(() => {
    if (gameState === GameState.PLAYING) {
      initLevel();
    }
  }, [gameState, initLevel]);

  // Input Handling
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const handleMove = (clientX: number) => {
      if (isPaused) return; // Disable paddle when paused
      const rect = canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      let normX = x / rect.width;
      normX = Math.max(PADDLE_WIDTH_RATIO/2, Math.min(1 - PADDLE_WIDTH_RATIO/2, normX));
      paddlePos.current = normX;
    };

    const onTouchMove = (e: TouchEvent) => {
        e.preventDefault(); // Stop scroll
        handleMove(e.touches[0].clientX);
    };

    const onMouseMove = (e: MouseEvent) => {
        handleMove(e.clientX);
    };

    canvas.addEventListener('touchmove', onTouchMove, { passive: false });
    canvas.addEventListener('mousemove', onMouseMove);

    return () => {
      canvas.removeEventListener('touchmove', onTouchMove);
      canvas.removeEventListener('mousemove', onMouseMove);
    };
  }, [isPaused]);

  // Physics Loop
  const update = useCallback(() => {
    if (gameState !== GameState.PLAYING || isPaused) return;

    // 1. Move Balls
    balls.current.forEach(ball => {
      if (!ball.active) return;
      ball.pos.x += ball.vel.x;
      ball.pos.y += ball.vel.y;

      // Walls
      if (ball.pos.x - ball.radius < 0) { ball.pos.x = ball.radius; ball.vel.x *= -1; audioService.playBounce(); }
      if (ball.pos.x + ball.radius > 1) { ball.pos.x = 1 - ball.radius; ball.vel.x *= -1; audioService.playBounce(); }
      if (ball.pos.y - ball.radius < 0) { ball.pos.y = ball.radius; ball.vel.y *= -1; audioService.playBounce(); }
      
      // Floor (Loss)
      if (ball.pos.y > 1) {
         // Respawn for kids - infinite lives, just reset position
         ball.pos = { x: 0.5, y: 0.8 };
         ball.vel = { x: (Math.random() - 0.5) * 0.015, y: -BALL_SPEED_BASE };
      }

      // Paddle Collision
      const pY = 0.9; // Paddle Y position fixed
      const pW = PADDLE_WIDTH_RATIO;
      const pH = PADDLE_HEIGHT_RATIO;
      
      if (
        ball.pos.y + ball.radius >= pY && 
        ball.pos.y - ball.radius <= pY + pH &&
        ball.pos.x >= paddlePos.current - pW/2 &&
        ball.pos.x <= paddlePos.current + pW/2
      ) {
         ball.vel.y = -Math.abs(ball.vel.y); // Bounce up
         const hitPoint = (ball.pos.x - paddlePos.current) / (pW/2);
         ball.vel.x += hitPoint * 0.005; 
         audioService.playBounce();
      }

      // Brick Collision
      bricks.current.forEach(brick => {
        if (!brick.active) return;

        if (
            ball.pos.x + ball.radius > brick.pos.x &&
            ball.pos.x - ball.radius < brick.pos.x + brick.width &&
            ball.pos.y + ball.radius > brick.pos.y &&
            ball.pos.y - ball.radius < brick.pos.y + brick.height
        ) {
            // Collision!
            ball.vel.y *= -1;
            brick.active = false;
            
            // Collect Letter
            // Play a pleasant sound for target letters, maybe standard for others
            if (brick.isTarget) {
                audioService.playSuccess(); // Satisfying sound
                // More fancy particles for target
                for(let i=0; i<10; i++) {
                    particles.current.push({
                        pos: { ...brick.pos },
                        vel: { x: (Math.random() - 0.5) * 0.02, y: (Math.random() - 0.5) * 0.02 },
                        life: 1.0,
                        maxLife: 1.0,
                        color: COLORS.brickTarget,
                        size: 0.012
                    });
                }
            } else {
                audioService.playPop(300); // Standard pop
                for(let i=0; i<6; i++) {
                    particles.current.push({
                        pos: { ...brick.pos },
                        vel: { x: (Math.random() - 0.5) * 0.01, y: (Math.random() - 0.5) * 0.01 },
                        life: 0.6,
                        maxLife: 0.6,
                        color: COLORS.brickDefault,
                        size: 0.006
                    });
                }
            }

            // Always collect the letter
            onCollectLetter(brick.value);
        }
      });
    });

    // 2. Particles (Always animate particles even if paused? Maybe not, pause usually freezes everything)
    // Let's keep particles moving for juice unless hard pause
    if (!isPaused) {
        particles.current.forEach(p => {
            p.pos.x += p.vel.x;
            p.pos.y += p.vel.y;
            p.life -= 0.02;
        });
        particles.current = particles.current.filter(p => p.life > 0);
    }

  }, [gameState, isPaused, levelData, onCollectLetter]);

  // Render Loop
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const w = canvas.width;
    const h = canvas.height;

    // Draw Bricks
    bricks.current.forEach(b => {
      if (!b.active) return;
      
      ctx.fillStyle = b.color;
      // Glow if target
      if (b.isTarget) {
          ctx.shadowBlur = 10;
          ctx.shadowColor = COLORS.brickTarget;
      } else {
          ctx.shadowBlur = 0;
      }

      ctx.beginPath();
      ctx.roundRect(b.pos.x * w, b.pos.y * h, b.width * w, b.height * h, 5);
      ctx.fill();
      
      // Text
      ctx.fillStyle = '#fff';
      ctx.shadowBlur = 0;
      ctx.font = `bold ${h * 0.03}px Fredoka`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.value, (b.pos.x + b.width/2) * w, (b.pos.y + b.height/2) * h);
    });

    // Draw Paddle
    ctx.fillStyle = COLORS.paddle;
    ctx.shadowBlur = 10;
    ctx.shadowColor = COLORS.paddle;
    const pW = PADDLE_WIDTH_RATIO * w;
    const pH = PADDLE_HEIGHT_RATIO * h;
    const pX = paddlePos.current * w - pW/2;
    const pY = 0.9 * h;
    ctx.beginPath();
    ctx.roundRect(pX, pY, pW, pH, 10);
    ctx.fill();

    // Draw Balls
    balls.current.forEach(b => {
       ctx.fillStyle = b.color;
       ctx.shadowBlur = 10;
       ctx.shadowColor = b.color;
       ctx.beginPath();
       ctx.arc(b.pos.x * w, b.pos.y * h, b.radius * w, 0, Math.PI * 2);
       ctx.fill();
    });

    // Draw Particles
    particles.current.forEach(p => {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.life / p.maxLife;
        ctx.beginPath();
        ctx.arc(p.pos.x * w, p.pos.y * h, p.size * w, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
    });

  }, [levelData]);

  const loop = useCallback(() => {
    update();
    draw();
    requestRef.current = requestAnimationFrame(loop);
  }, [update, draw]);

  useEffect(() => {
    requestRef.current = requestAnimationFrame(loop);
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [loop]);

  // Handle Resize
  useEffect(() => {
      const handleResize = () => {
          if (canvasRef.current && canvasRef.current.parentElement) {
              const parent = canvasRef.current.parentElement;
              canvasRef.current.width = parent.clientWidth;
              canvasRef.current.height = parent.clientHeight;
          }
      }
      window.addEventListener('resize', handleResize);
      handleResize();
      return () => window.removeEventListener('resize', handleResize);
  }, []);

  return (
    <div className="w-full h-full relative overflow-hidden rounded-xl border border-slate-700 bg-slate-900 shadow-2xl">
      <canvas ref={canvasRef} className="block w-full h-full" />
    </div>
  );
};

export default Game;