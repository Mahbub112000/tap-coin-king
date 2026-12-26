import React, { useEffect, useRef } from 'react';
import {
  SpriteActionConfig,
  SpriteAnimationState,
  SpriteRenderer,
} from './SpriteRenderer';

interface SpriteIconProps {
  id: string;
  actionConfigs: Record<string, SpriteActionConfig>;
  action?: string;
  assets: Record<string, HTMLImageElement | null>;
  width: number;
  height: number;
  className?: string;
  paused?: boolean;
  /** Restrict playback to full-loop (default) or a single frame index (e.g. 0). */
  lockFrame?: number;
}

/**
 * Lightweight DPR-aware mini canvas component that renders any animated
 * Omni-GIF spritesheet via SpriteRenderer inside DOM UI (Shop cards, HUD pills,
 * Daily Reward modal) with zero stretching or strip squishing.
 */
export const SpriteIcon: React.FC<SpriteIconProps> = ({
  id,
  actionConfigs,
  action = 'idle',
  assets,
  width,
  height,
  className = '',
  paused = false,
  lockFrame,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<SpriteRenderer | null>(null);
  const animRef = useRef<SpriteAnimationState>({
    currentAction: action,
    currentFrame: lockFrame ?? 0,
    timer: 0,
  });
  const assetsRef = useRef(assets);
  assetsRef.current = assets;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const lockFrameRef = useRef(lockFrame);
  lockFrameRef.current = lockFrame;

  useEffect(() => {
    rendererRef.current = new SpriteRenderer(actionConfigs);
  }, [id]);

  useEffect(() => {
    if (animRef.current.currentAction !== action) {
      animRef.current = {
        currentAction: action,
        currentFrame: lockFrame ?? 0,
        timer: 0,
      };
    }
  }, [action, lockFrame]);

  useEffect(() => {
    let raf = 0;
    let lastTime = 0;

    const renderFrame = (time: number) => {
      const canvas = canvasRef.current;
      const renderer = rendererRef.current;
      if (canvas && renderer) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetW = Math.max(1, Math.round(width * dpr));
        const targetH = Math.max(1, Math.round(height * dpr));
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, width, height);
          ctx.imageSmoothingEnabled = true;

          if (lastTime > 0 && !pausedRef.current && lockFrameRef.current === undefined) {
            const dt = Math.min(0.08, Math.max(0, (time - lastTime) / 1000));
            animRef.current = renderer.getNextState(animRef.current, dt);
          } else if (lockFrameRef.current !== undefined) {
            animRef.current.currentFrame = lockFrameRef.current;
          }

          renderer.draw(
            ctx,
            animRef.current,
            0,
            0,
            width,
            height,
            assetsRef.current,
            false
          );
        }
      }
      lastTime = time;
      raf = requestAnimationFrame(renderFrame);
    };

    raf = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(raf);
  }, [width, height]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width, height }}
      className={`block shrink-0 pointer-events-none ${className}`}
      aria-hidden="true"
    />
  );
};
