/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { SimulationMode, SimulationParams, PhysicsState, GraphPoint } from './types';
import { MathView } from './components/MathView';
import { CalculusGraphs } from './components/CalculusGraphs';
import { Controls } from './components/Controls';
import { AIAssistant } from './components/AIAssistant';
import {
  stepProjectile,
  stepSpring,
  stepOrbit,
  stepWave,
  stepDamped,
} from './utils/physics';
import { HelpCircle, Info, RefreshCw, Zap, Play, Pause, SkipBack, SkipForward } from 'lucide-react';

const INITIAL_PARAMS: SimulationParams = {
  projectile: { g: 9.8, angle: 50, v0: 50, drag: 0.08, mass: 1.2 },
  spring: { k: 18, m: 1.2, damping: 0.6, initialX: 7.5 },
  orbit: { G: 1, M: 20000, m: 5, initialSpeed: 1.0, e: 0.4 },
  wave: { tension: 1.5, damping: 0.15, frequency: 1.0, amplitude: 5, driverType: 'sine' },
  damped: { m: 1.2, c: 0.4, k: 20, f0: 15, omega: 3.5 },
};

export default function App() {
  const [mode, setMode] = useState<SimulationMode>('projectile');
  const [params, setParams] = useState<SimulationParams>(INITIAL_PARAMS);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [speedMultiplier, setSpeedMultiplier] = useState<number>(1.0);

  // Unified Physics State
  const [state, setState] = useState<PhysicsState>({
    t: 0,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    ax: 0,
    ay: 0,
  });

  // Track sweep sector for orbit Kepler simulation (list of dynamic points)
  const [orbitSweepPoints, setOrbitSweepPoints] = useState<{ x: number; y: number; t: number }[]>([]);

  // Simulation History for graphs
  const [history, setHistory] = useState<GraphPoint[]>([]);

  // Trails for visual drawing path
  const [projectileTrail, setProjectileTrail] = useState<{ x: number; y: number }[]>([]);
  const [orbitTrail, setOrbitTrail] = useState<{ x: number; y: number }[]>([]);

  // Canvas context sizing refs
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const requestRef = useRef<number | null>(null);
  const previousTimeRef = useRef<number | null>(null);

  // Canvas size state
  const [dimensions, setDimensions] = useState({ width: 600, height: 350 });

  // Timeline Scrubber state & snapshots ref
  const snapshotsRef = useRef<{
    state: PhysicsState;
    projectileTrail: { x: number; y: number }[];
    orbitTrail: { x: number; y: number }[];
    orbitSweepPoints: { x: number; y: number; t: number }[];
  }[]>([]);
  const [scrubIndex, setScrubIndex] = useState<number | null>(null);

  // Capture frame snapshots for scrubbing when isPlaying is true
  useEffect(() => {
    if (isPlaying) {
      setScrubIndex(null); // Clear scrubbing index when playing
      const newSnapshot = {
        state,
        projectileTrail,
        orbitTrail,
        orbitSweepPoints,
      };
      // Keep it synchronized with graph history length (max 180 as defined in history slicing)
      snapshotsRef.current = [...snapshotsRef.current.slice(-179), newSnapshot];
    }
  }, [state, isPlaying, projectileTrail, orbitTrail, orbitSweepPoints]);

  // Initial trigger reset of state when mode or key parameters change
  const initializeState = () => {
    previousTimeRef.current = null;
    const t = 0;
    let initState: PhysicsState;
    let initProjectileTrail: { x: number; y: number }[] = [];
    let initOrbitTrail: { x: number; y: number }[] = [];
    let initOrbitSweepPoints: { x: number; y: number; t: number }[] = [];
    let initHistory: GraphPoint[] = [];

    if (mode === 'projectile') {
      const { angle, v0, mass, g } = params.projectile;
      const angleRad = (angle * Math.PI) / 180;
      // Launch position offset: starts at physics x = 0, y = 5
      const startX = 0;
      const startY = 5;
      const vx = v0 * Math.cos(angleRad);
      const vy = v0 * Math.sin(angleRad);
      const speed = Math.sqrt(vx * vx + vy * vy);
      const initEnergy = 0.5 * mass * speed * speed + mass * g * startY;
      initState = { t, x: startX, y: startY, vx, vy, ax: 0, ay: -params.projectile.g, energy: initEnergy };
      initProjectileTrail = [{ x: startX, y: startY }];
      initHistory = [{ t: 0, pos: startY, vel: vy, acc: -params.projectile.g, energy: initEnergy }];
    } else if (mode === 'spring') {
      const { initialX, k, m } = params.spring;
      const initEnergy = 0.5 * k * initialX * initialX;
      initState = { t, x: initialX, y: 0, vx: 0, vy: 0, ax: 0, ay: 0, energy: initEnergy };
      initHistory = [{ t: 0, pos: initialX, vel: 0, acc: 0, energy: initEnergy }];
    } else if (mode === 'orbit') {
      // Position planet at perihelion on right side
      const orbitalRadius = 140;
      const x = orbitalRadius;
      const y = 0;

      // Circular orbital speed: v = sqrt(GM/r)
      const { G, M, initialSpeed, m } = params.orbit;
      const v_circ = Math.sqrt((G * M) / orbitalRadius);
      const vy = v_circ * initialSpeed; // scale speed to alter eccentricity
      const speed = vy;
      const initEnergy = 0.5 * m * speed * speed - (G * M * m) / orbitalRadius;
      initState = { t, x, y, vx: 0, vy, ax: 0, ay: 0, energy: initEnergy };
      initOrbitTrail = [{ x, y }];
      initHistory = [{ t: 0, pos: orbitalRadius, vel: vy, acc: 0, energy: initEnergy }];
    } else if (mode === 'wave') {
      const nodeCount = 60;
      const waveY = Array(nodeCount).fill(0);
      const waveVY = Array(nodeCount).fill(0);
      initState = { t, x: 0, y: 0, vx: 0, vy: 0, ax: 0, ay: 0, waveY, waveVY, energy: 0 };
      initHistory = [{ t: 0, pos: 0, vel: 0, acc: 0, energy: 0 }];
    } else { // damped
      const { k } = params.damped;
      const initEnergy = 0.5 * k * 5 * 5;
      initState = { t, x: 5, y: 0, vx: 0, vy: 0, ax: 0, ay: 0, energy: initEnergy };
      initHistory = [{ t: 0, pos: 5, vel: 0, acc: 0, energy: initEnergy }];
    }

    setState(initState);
    setProjectileTrail(initProjectileTrail);
    setOrbitTrail(initOrbitTrail);
    setOrbitSweepPoints(initOrbitSweepPoints);
    setHistory(initHistory);

    snapshotsRef.current = [{
      state: initState,
      projectileTrail: initProjectileTrail,
      orbitTrail: initOrbitTrail,
      orbitSweepPoints: initOrbitSweepPoints,
    }];
    setScrubIndex(null);
  };

  // Re-run initialization when modes or parameters are altered
  useEffect(() => {
    initializeState();
  }, [mode, params.projectile.v0, params.projectile.angle, params.spring.initialX, params.orbit.initialSpeed, params.wave.driverType, params.damped.omega]);

  // Handle ResizeObserver responsive checking for Canvas
  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        setDimensions({
          width: Math.max(300, width),
          height: Math.max(220, height),
        });
      }
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  const totalFrames = snapshotsRef.current.length;
  const isCurrentlyScrubbing = scrubIndex !== null && !isPlaying;
  const currentScrubValue = isCurrentlyScrubbing ? scrubIndex : Math.max(0, totalFrames - 1);

  const activeState = isCurrentlyScrubbing && snapshotsRef.current[currentScrubValue]
    ? snapshotsRef.current[currentScrubValue].state
    : state;

  const activeProjectileTrail = isCurrentlyScrubbing && snapshotsRef.current[currentScrubValue]
    ? snapshotsRef.current[currentScrubValue].projectileTrail
    : projectileTrail;

  const activeOrbitTrail = isCurrentlyScrubbing && snapshotsRef.current[currentScrubValue]
    ? snapshotsRef.current[currentScrubValue].orbitTrail
    : orbitTrail;

  const activeOrbitSweepPoints = isCurrentlyScrubbing && snapshotsRef.current[currentScrubValue]
    ? snapshotsRef.current[currentScrubValue].orbitSweepPoints
    : orbitSweepPoints;

  // Primary animation loop running physics steps and logging graphs
  useEffect(() => {
    const runStep = (timestamp: number) => {
      if (!isPlaying) {
        previousTimeRef.current = null;
        requestRef.current = requestAnimationFrame(runStep);
        return;
      }

      if (previousTimeRef.current === null) {
        previousTimeRef.current = timestamp;
        requestRef.current = requestAnimationFrame(runStep);
        return;
      }

      // Delta time in seconds with safe throttling limits
      const realDt = (timestamp - previousTimeRef.current) / 1000;
      previousTimeRef.current = timestamp;

      // Scale simulation time step using speedMultiplier
      const dt = Math.min(0.04, realDt) * speedMultiplier;

      setState((current) => {
        let next: PhysicsState;

        switch (mode) {
          case 'projectile': {
            next = stepProjectile(current, params.projectile, dt);
            // Append trails if moving
            if (next.y > 0 || next.vx > 0) {
              setProjectileTrail((trail) => {
                const len = trail.length;
                if (len === 0 || Math.hypot(trail[len - 1].x - next.x, trail[len - 1].y - next.y) > 2) {
                  return [...trail.slice(-150), { x: next.x, y: next.y }];
                }
                return trail;
              });
            }
            // Log history
            setHistory((prev) => {
              const speed = Math.sqrt(next.vx * next.vx + next.vy * next.vy);
              const accel = Math.sqrt(next.ax * next.ax + next.ay * next.ay);
              const m = params.projectile.mass;
              const g = params.projectile.g;
              const kinetic = 0.5 * m * speed * speed;
              const potential = m * g * next.y;
              return [...prev.slice(-180), {
                t: next.t,
                pos: next.y, // tracking height as main displacement
                vel: speed,
                acc: accel,
                energy: kinetic + potential,
              }];
            });
            break;
          }
          case 'spring': {
            next = stepSpring(current, params.spring, dt);
            setHistory((prev) => [...prev.slice(-180), {
              t: next.t,
              pos: next.x,
              vel: next.vx,
              acc: next.ax,
              energy: next.energy,
            }]);
            break;
          }
          case 'orbit': {
            next = stepOrbit(current, params.orbit, dt);
            
            // Append planetary orbit trail
            setOrbitTrail((trail) => {
              const len = trail.length;
              if (len === 0 || Math.hypot(trail[len - 1].x - next.x, trail[len - 1].y - next.y) > 1.5) {
                return [...trail.slice(-300), { x: next.x, y: next.y }];
              }
              return trail;
            });

            // Track sweeping sectors for Kepler area depiction
            const sweepInterval = 0.55;
            setOrbitSweepPoints((points) => {
              if (points.length === 0 || next.t - points[points.length - 1].t >= sweepInterval) {
                return [...points.slice(-16), { x: next.x, y: next.y, t: next.t }];
              }
              return points;
            });

            setHistory((prev) => {
              const r = Math.sqrt(next.x * next.x + next.y * next.y);
              const speed = Math.sqrt(next.vx * next.vx + next.vy * next.vy);
              const accel = Math.sqrt(next.ax * next.ax + next.ay * next.ay);
              return [...prev.slice(-180), {
                t: next.t,
                pos: r, // Focus distance is crucial for ellipses
                vel: speed,
                acc: accel,
                energy: next.energy,
              }];
            });
            break;
          }
          case 'wave': {
            next = stepWave(current, params.wave, dt);
            setHistory((prev) => {
              const midDisplacement = next.waveY ? next.waveY[30] : 0;
              const midVelocity = next.waveVY ? next.waveVY[30] : 0;
              
              // Local spatial curvature proxy as acceleration
              let waveAccel = 0;
              if (next.waveY) {
                waveAccel = (next.waveY[29] + next.waveY[31] - 2 * next.waveY[30]) * params.wave.tension * 40;
              }

              return [...prev.slice(-180), {
                t: next.t,
                pos: midDisplacement,
                vel: midVelocity,
                acc: waveAccel,
                energy: next.energy,
              }];
            });
            break;
          }
          case 'damped': {
            next = stepDamped(current, params.damped, dt);
            setHistory((prev) => [...prev.slice(-180), {
              t: next.t,
              pos: next.x,
              vel: next.vx,
              acc: next.ax,
              energy: next.energy,
            }]);
            break;
          }
          default:
            next = current;
        }

        return next;
      });

      requestRef.current = requestAnimationFrame(runStep);
    };

    requestRef.current = requestAnimationFrame(runStep);
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [isPlaying, speedMultiplier, mode, params]);

  // Handle detailed physical canvas drawings with light themes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Support high DPI screens
    const dpr = window.devicePixelRatio || 1;
    canvas.width = dimensions.width * dpr;
    canvas.height = dimensions.height * dpr;
    ctx.scale(dpr, dpr);

    // Clear background - Crisp bright slate chalkboard
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, dimensions.width, dimensions.height);

    // Draw Gridlines to give sense of real workspace
    const drawGrid = () => {
      ctx.strokeStyle = '#f1f5f9';
      ctx.lineWidth = 1;
      const gridSize = 40;
      
      for (let x = 0; x < dimensions.width; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, dimensions.height);
        ctx.stroke();
      }
      for (let y = 0; y < dimensions.height; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(dimensions.width, y);
        ctx.stroke();
      }
    };
    drawGrid();

    // Helper functions for vector arrows (Integrations of Velocity & Acceleration)
    const drawArrow = (
      fromX: number,
      fromY: number,
      toX: number,
      toY: number,
      color: string,
      label?: string
    ) => {
      const headLength = 7;
      const angle = Math.atan2(toY - fromY, toX - fromX);

      // Don't draw tiny vector noise
      if (Math.hypot(toX - fromX, toY - fromY) < 3) return;

      ctx.beginPath();
      ctx.moveTo(fromX, fromY);
      ctx.lineTo(toX, toY);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.2;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(toX, toY);
      ctx.lineTo(toX - headLength * Math.cos(angle - Math.PI / 6), toY - headLength * Math.sin(angle - Math.PI / 6));
      ctx.lineTo(toX - headLength * Math.cos(angle + Math.PI / 6), toY - headLength * Math.sin(angle + Math.PI / 6));
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();

      if (label) {
        ctx.fillStyle = color;
        ctx.font = 'bold 10px JetBrains Mono';
        ctx.fillText(label, toX + 6 * Math.cos(angle), toY + 6 * Math.sin(angle) + 3);
      }
    };

    // Draw simulation overlays
    switch (mode) {
      case 'projectile': {
        // Dynamic automatic zoom calculation so that the path is perfectly visible on screen and beautifully centered
        const { g, angle, v0 } = params.projectile;
        const angleRad = (angle * Math.PI) / 180;
        
        // Approximate horizontal range and peak height (with no drag as draft limit)
        const theorRange = Math.max(20, (v0 * v0 * Math.sin(2 * angleRad)) / g);
        const theorHeight = Math.max(10, ((v0 * Math.sin(angleRad)) ** 2) / (2 * g) + 10);
        
        // Leave 60px width padding & 50px height padding for a wide, immersive display filling > 50% of the screen
        const scaleX = (dimensions.width - 60) / theorRange;
        const scaleY = (dimensions.height - 50) / theorHeight;
        
        // Safe zoom bounds to keep experience flawless
        const pScale = Math.max(0.7, Math.min(10.0, Math.min(scaleX, scaleY)));

        // Center the flight path horizontally
        const startCanvasX = (dimensions.width - theorRange * pScale) / 2;

        // Center the flight path vertically by adjusting baselineY relative to maximum physical height
        const maxPhysY = Math.max(10, theorHeight);
        const baselineY = dimensions.height / 2 + (maxPhysY * pScale) / 2;

        // Horizontal Floor line (Limit boundary of y = 0)
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(0, baselineY);
        ctx.lineTo(dimensions.width, baselineY);
        ctx.stroke();

        // Target Basket/Landing zone dynamically rendered at the predicted math landing point!
        const basketX = startCanvasX + theorRange * pScale;
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(basketX - 15, baselineY, 30, 6);
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 2.0;
        ctx.strokeRect(basketX - 15, baselineY, 30, 6);

        // Ground shading extending to the bottom of the canvas
        ctx.fillStyle = 'rgba(241, 245, 249, 0.45)';
        ctx.fillRect(0, baselineY + 2.5, dimensions.width, Math.max(50, dimensions.height - baselineY));

        // Draw launching platform tower whose height matches startY (5 meters initially, or actual trail origin) scaled
        const initY = activeProjectileTrail[0]?.y ?? 5;
        ctx.fillStyle = '#64748b';
        ctx.fillRect(startCanvasX - 3, baselineY - initY * pScale, 6, initY * pScale);

        // Calculate and draw theoretical ideal vacuum trajectory (no drag)
        const vx0 = v0 * Math.cos(angleRad);
        const vy0 = v0 * Math.sin(angleRad);
        
        // Quad formula: 0.5 * g * t^2 - vy0 * t - initY = 0
        const tLand_ideal = (vy0 + Math.sqrt(vy0 * vy0 + 2 * g * initY)) / g;
        
        // Generate points for drawing the ideal curve
        const idealPoints: { x: number; y: number }[] = [];
        const numSteps = 100;
        for (let i = 0; i <= numSteps; i++) {
          const t = (tLand_ideal * i) / numSteps;
          const xVal = vx0 * t;
          const yVal = initY + vy0 * t - 0.5 * g * t * t;
          idealPoints.push({ x: xVal, y: Math.max(0, yVal) });
        }

        // Draw theoretical path as a clean amber/orange dashed line (double thickness as requested)
        ctx.beginPath();
        ctx.moveTo(startCanvasX + idealPoints[0].x * pScale, baselineY - idealPoints[0].y * pScale);
        for (let i = 1; i < idealPoints.length; i++) {
          ctx.lineTo(startCanvasX + idealPoints[i].x * pScale, baselineY - idealPoints[i].y * pScale);
        }
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.6)'; // Amber/Orange tint
        ctx.setLineDash([8, 6]);
        ctx.lineWidth = 3.0;
        ctx.stroke();
        ctx.setLineDash([]); // Reset line dash
        
        // Label the theoretical path at middle of the curve
        const midIdx = Math.floor(idealPoints.length * 0.45);
        const midPt = idealPoints[midIdx];
        if (midPt) {
          ctx.fillStyle = '#d97706'; // darker amber text
          ctx.font = 'italic 10px Inter, sans-serif';
          ctx.fillText('无阻力理论理想轨道 (Ideal Vacuum Path)', startCanvasX + midPt.x * pScale + 10, baselineY - midPt.y * pScale);
        }

        // Projectile Trail Integration lines
        if (activeProjectileTrail.length > 1) {
          ctx.beginPath();
          ctx.moveTo(startCanvasX + activeProjectileTrail[0].x * pScale, baselineY - activeProjectileTrail[0].y * pScale);
          for (let i = 1; i < activeProjectileTrail.length; i++) {
            ctx.lineTo(startCanvasX + activeProjectileTrail[i].x * pScale, baselineY - activeProjectileTrail[i].y * pScale);
          }
          ctx.strokeStyle = 'rgba(6, 182, 212, 0.6)'; // cyan trail
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 2.0;
          ctx.stroke();
          ctx.setLineDash([]); // clear dash
        }

        // Projectile Ball itself
        const pixX = startCanvasX + activeState.x * pScale;
        const pixY = baselineY - activeState.y * pScale;

        // Pulse wave outline glow if flying
        if (activeState.y > 0) {
          ctx.beginPath();
          ctx.arc(pixX, pixY, 12, 0, 2 * Math.PI);
          ctx.fillStyle = 'rgba(6, 182, 212, 0.15)';
          ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(pixX, pixY, 7.5, 0, 2 * Math.PI);
        ctx.fillStyle = '#06b6d4'; // bright cyan
        ctx.shadowColor = '#06b6d4';
        ctx.fill();

        // Dynamically adjust arrow scale for excellent readability under variable zooms
        const arrowScaleV = 0.5 * pScale; 
        const arrowScaleA = 1.0 * pScale;

        // Draw Tangent Velocity Vector Arrow (v = dr/dt, in Green)
        drawArrow(
          pixX,
          pixY,
          pixX + activeState.vx * arrowScaleV,
          pixY - activeState.vy * arrowScaleV,
          '#059669', // deep emerald
          'v'
        );

        // Draw Acceleration Vector (a = dv/dt, gravity + drag, in Amber)
        drawArrow(
          pixX,
          pixY,
          pixX + activeState.ax * arrowScaleA,
          pixY - activeState.ay * arrowScaleA,
          '#ea580c', // orange-amber
          'a'
        );

        // Height scale markers
        ctx.fillStyle = '#475569';
        ctx.font = '10px JetBrains Mono';
        ctx.fillText(`竖直高度 h = ${activeState.y.toFixed(1)} m`, pixX - 35, Math.min(baselineY - 15, pixY - 20));
        ctx.fillText(`实际射程 d = ${activeState.x.toFixed(1)} m`, pixX - 35, baselineY + 18);
        break;
      }
      case 'spring': {
        const centerY = dimensions.height / 2;
        const scaleX = 20; // coordinate scale factor
        const xOffset = dimensions.width / 2;

        // Dotted Equilibrium Center reference
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(xOffset, 20);
        ctx.lineTo(xOffset, dimensions.height - 20);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#475569';
        ctx.font = '11px font-sans';
        ctx.fillText('x = 0 (振动平衡位置)', xOffset + 10, 32);

        // Ceiling Anchor bracket
        const leftAnchor = 50;
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(leftAnchor - 5, centerY - 25, 10, 50);

        // Draw spring coils
        const blockX = xOffset + activeState.x * scaleX;
        const springStart = leftAnchor + 5;
        const springEnd = blockX - 20;
        const turns = 14;

        ctx.beginPath();
        ctx.moveTo(springStart, centerY);
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 2.5;

        for (let i = 0; i <= turns; i++) {
          const ratio = i / turns;
          const currX = springStart + (springEnd - springStart) * ratio;
          let currY = centerY;
          if (i > 0 && i < turns) {
            currY += (i % 2 === 0 ? 1 : -1) * 22;
          }
          ctx.lineTo(currX, currY);
        }
        ctx.stroke();

        // Displacement Spring Mass load as a beautiful light rounded box
        const boxSize = 40;
        ctx.fillStyle = '#f8fafc';
        ctx.strokeStyle = '#0284c7'; // deep sky border
        ctx.lineWidth = 2;
        
        ctx.beginPath();
        ctx.roundRect(blockX - boxSize/2, centerY - boxSize/2, boxSize, boxSize, 8);
        ctx.fill();
        ctx.stroke();

        // Little center mass hub
        ctx.beginPath();
        ctx.arc(blockX, centerY, 4, 0, 2 * Math.PI);
        ctx.fillStyle = '#0ea5e9';
        ctx.fill();

        // Draw dynamic displacement dimension rule
        ctx.strokeStyle = 'rgba(2, 132, 199, 0.3)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(xOffset, centerY + boxSize/2 + 10);
        ctx.lineTo(blockX, centerY + boxSize/2 + 10);
        ctx.stroke();

        ctx.fillStyle = '#0ea5e9';
        ctx.font = 'bold 10px JetBrains Mono';
        ctx.fillText(`x = ${activeState.x.toFixed(2)} m`, Math.min(xOffset, blockX) + 5, centerY + boxSize/2 + 24);

        // Velocity Arrow (v = dx/dt, Green)
        drawArrow(
          blockX,
          centerY,
          blockX + activeState.vx * 15,
          centerY,
          '#059669',
          'v'
        );

        // Acceleration/Force Arrow (a = d²x/dt², Amber)
        drawArrow(
          blockX,
          centerY - 10,
          blockX + activeState.ax * 1.5,
          centerY - 10,
          '#ea580c',
          'a'
        );

        // Show Hookean Energy breakdown details
        ctx.fillStyle = '#64748b';
        ctx.font = '11px JetBrains Mono';
        ctx.fillText(`恢复力 Fₖ = -kx = ${(-params.spring.k * activeState.x).toFixed(1)} N`, 55, dimensions.height - 25);
        break;
      }
      case 'orbit': {
        const starX = dimensions.width / 2;
        const starY = dimensions.height / 2;

        // Draw Star at Focal point (Center)
        const radStar = 32;
        // Warm halo glow
        const glowRad = radStar + 14 * Math.sin(activeState.t * 3.5);
        const gradGlow = ctx.createRadialGradient(starX, starY, radStar - 5, starX, starY, glowRad);
        gradGlow.addColorStop(0, 'rgba(249, 115, 22, 0.25)'); // sun orange
        gradGlow.addColorStop(0.5, 'rgba(234, 88, 12, 0.08)');
        gradGlow.addColorStop(1, 'rgba(251, 146, 60, 0)');
        
        ctx.beginPath();
        ctx.arc(starX, starY, glowRad, 0, 2 * Math.PI);
        ctx.fillStyle = gradGlow;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(starX, starY, radStar - 6, 0, 2 * Math.PI);
        ctx.fillStyle = '#ff781f';
        ctx.fill();

        // Sweep Area segments (Kepler Second Law Area Integration visualizer!)
        if (activeOrbitSweepPoints.length >= 2) {
          ctx.fillStyle = 'rgba(16, 185, 129, 0.04)'; // delicate green sector
          ctx.strokeStyle = 'rgba(16, 185, 129, 0.15)';
          ctx.lineWidth = 1;

          for (let i = 0; i < activeOrbitSweepPoints.length - 1; i++) {
            const p1 = activeOrbitSweepPoints[i];
            const p2 = activeOrbitSweepPoints[i + 1];

            ctx.beginPath();
            ctx.moveTo(starX, starY);
            ctx.lineTo(starX + p1.x, starY - p1.y);
            ctx.lineTo(starX + p2.x, starY - p2.y);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }

          // Sweep swept sector tag
          ctx.fillStyle = '#047857';
          ctx.font = '10px Space Grotesk';
          ctx.fillText('开普勒常数 积分析定元 Area ∆A = 1/2 ∫ r² dθ', starX - 110, dimensions.height - 24);
        }

        // Planet Orbit Trail (Euler integrations over elliptic system)
        if (activeOrbitTrail.length > 2) {
          ctx.beginPath();
          ctx.moveTo(starX + activeOrbitTrail[0].x, starY - activeOrbitTrail[0].y);
          for (let i = 1; i < activeOrbitTrail.length; i++) {
            ctx.lineTo(starX + activeOrbitTrail[i].x, starY - activeOrbitTrail[i].y);
          }
          ctx.strokeStyle = 'rgba(14, 165, 233, 0.35)'; // cyan trail
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }

        // Draw Planet
        const planetX = starX + activeState.x;
        const planetY = starY - activeState.y;

        ctx.beginPath();
        ctx.arc(planetX, planetY, 7.5, 0, 2 * Math.PI);
        ctx.fillStyle = '#0ea5e9'; // Blue celestial planet
        ctx.fill();

        // Velocity Tangent Arrow (V = dr/dt, Emerald green)
        const vScale = 0.55;
        drawArrow(
          planetX,
          planetY,
          planetX + activeState.vx * vScale,
          planetY - activeState.vy * vScale,
          '#059669',
          'v'
        );

        // Gravity Attraction Acceleration vector (pointing directly back to star focus origin, Amber/Yellow)
        const aScale = 280;
        drawArrow(
          planetX,
          planetY,
          planetX + activeState.ax * aScale,
          planetY - activeState.ay * aScale,
          '#ea580c',
          'a'
        );

        // Radiant vector label
        ctx.strokeStyle = '#94a3b8';
        ctx.setLineDash([3, 3]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(starX, starY);
        ctx.lineTo(planetX, planetY);
        ctx.stroke();
        ctx.setLineDash([]);
        break;
      }
      case 'wave': {
        if (!activeState.waveY) return;
        const spacerY = dimensions.height / 2;
        const nodes = activeState.waveY.length;

        // Equilibrium line of wave
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, spacerY);
        ctx.lineTo(dimensions.width, spacerY);
        ctx.stroke();

        // Render string elements
        ctx.beginPath();
        const startX = 20;
        const totalXLength = dimensions.width - 40;
        const dx = totalXLength / (nodes - 1);

        ctx.moveTo(startX, spacerY + activeState.waveY[0] * 5);
        for (let i = 1; i < nodes; i++) {
          ctx.lineTo(startX + i * dx, spacerY + activeState.waveY[i] * 5);
        }
        ctx.strokeStyle = '#0ea5e9';
        ctx.lineWidth = 3.5;
        ctx.stroke();

        // Draw circular nodes
        for (let i = 0; i < nodes; i += 2) {
          const cy = spacerY + activeState.waveY[i] * 5;
          const cx = startX + i * dx;
          
          ctx.beginPath();
          ctx.arc(cx, cy, i === 0 ? 5.5 : 3, 0, 2 * Math.PI);
          // Highlight boundary node differently
          ctx.fillStyle = i === 0 ? '#ea580c' : '#10b981';
          ctx.fill();

          // Spatial local derivative (dy/dx) vector on a selection node
          if (i === 16) {
            const dy_dx = (activeState.waveY[i+1] - activeState.waveY[i-1]) / 2;
            const fromX = cx;
            const fromY = cy;
            // Draw visual tangent segment
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(fromX - 20, fromY - 20 * dy_dx * 5);
            ctx.lineTo(fromX + 20, fromY + 20 * dy_dx * 5);
            ctx.stroke();

            // Label partial spatial derivative
            ctx.fillStyle = '#dc2626';
            ctx.font = 'bold 9px JetBrains Mono';
            ctx.fillText('偏一阶微分 ∂y/∂x (局部斜率)', fromX - 45, fromY - 30);
          }
        }

        // Labels
        ctx.fillStyle = '#ea580c';
        ctx.font = 'bold 10px JetBrains Mono';
        ctx.fillText('激励振动源 (PDE Driver)', 15, delimiterHeightPadding(spacerY - params.wave.amplitude * 5 - 18));

        ctx.fillStyle = '#64748b';
        ctx.font = '11px font-sans';
        ctx.fillText('空间二阶导数弯曲偏导对应时间加速度变化: ∂²y/∂t² = v² ∂²y/∂x²', startX + 50, dimensions.height - 18);
        break;
      }
      case 'damped': {
        const centerY = dimensions.height / 2;
        const scaleX = 22;
        const xOffset = dimensions.width / 2;

        // Dotted baseline
        ctx.strokeStyle = '#e2e8f0';
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(xOffset, 20);
        ctx.lineTo(xOffset, dimensions.height - 20);
        ctx.stroke();
        ctx.setLineDash([]);

        // Support ceiling anchor
        const anchorX = 40;
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(anchorX - 10, centerY - 45, 10, 90);

        // Mass load
        const loadX = xOffset + activeState.x * scaleX;
        const boxW = 46;
        const boxH = 46;

        // Coiled Spring at top half
        const springStart = anchorX;
        const springEnd = loadX - boxW/2;
        const sprY = centerY - 15;
        const turns = 10;
        ctx.beginPath();
        ctx.moveTo(springStart, sprY);
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 25 / 10;
        for (let i = 0; i <= turns; i++) {
          const ratio = i / turns;
          const currX = springStart + (springEnd - springStart) * ratio;
          let currY = sprY;
          if (i > 0 && i < turns) currY += (i % 2 === 0 ? 1 : -1) * 12;
          ctx.lineTo(currX, currY);
        }
        ctx.stroke();

        // Viscous Damper (Fluid Dashpot shock absorber) on bottom half
        const dmpY = centerY + 15;
        const damperEnd = loadX - boxW/2;
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2.5;
        
        // Damper rod
        ctx.beginPath();
        ctx.moveTo(anchorX, dmpY);
        ctx.lineTo(anchorX + (damperEnd - anchorX) * 0.55, dmpY);
        ctx.stroke();

        // Damper cylinder chamber
        const cyH = 14; 
        const cyW = 34;
        const cyX = anchorX + (damperEnd - anchorX) * 0.4;
        ctx.fillStyle = '#f1f5f9';
        ctx.strokeStyle = '#64748b';
        ctx.fillRect(cyX, dmpY - cyH/2, cyW, cyH);
        ctx.strokeRect(cyX, dmpY - cyH/2, cyW, cyH);

        // Inside fluid plunger piston
        ctx.beginPath();
        ctx.moveTo(damperEnd, dmpY);
        ctx.lineTo(cyX + cyW * 0.45, dmpY);
        ctx.strokeStyle = '#0284c7';
        ctx.stroke();

        // Plunger head plate
        ctx.beginPath();
        ctx.moveTo(cyX + cyW * 0.45, dmpY - cyH/2 + 2);
        ctx.lineTo(cyX + cyW * 0.45, dmpY + cyH/2 - 2);
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.lineWidth = 2.5; // restore

        // Draw mass block
        ctx.fillStyle = '#f8fafc';
        ctx.strokeStyle = '#ef4444'; // red-pink border for driven vibration
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(loadX - boxW/2, centerY - boxH/2, boxW, boxH, 8);
        ctx.fill();
        ctx.stroke();

        // Mass ID details
        ctx.fillStyle = '#334155';
        ctx.font = 'bold 10px JetBrains Mono';
        ctx.textAlign = 'center';
        ctx.fillText(`${params.damped.m.toFixed(1)}kg`, loadX, centerY + 3);
        ctx.textAlign = 'left'; // restore

        // Draw driving force vector arrow (Force_ext = F0 * sin(omega * t))
        const forceVal = params.damped.f0 * Math.sin(params.damped.omega * activeState.t);
        const fScale = 1.5;
        if (Math.abs(forceVal) > 1) {
          drawArrow(
            loadX,
            centerY - boxH/2 - 12,
            loadX + forceVal * fScale,
            centerY - boxH/2 - 12,
            '#ab5cf7', // purple driving force
            'F_ext'
          );
        }

        // Draw Velocity Arrow v(t) in green
        drawArrow(
          loadX,
          centerY,
          loadX + activeState.vx * 15,
          centerY,
          '#059669',
          'v'
        );

        // Amplitude limits rule
        ctx.fillStyle = '#64748b';
        ctx.font = '10px JetBrains Mono';
        ctx.fillText(`粘滞流体抗阻 f_c = -c·v = ${(-params.damped.c * activeState.vx).toFixed(1)} N`, 50, dimensions.height - 25);
        break;
      }
    }
  }, [dimensions, mode, state, projectileTrail, orbitTrail, orbitSweepPoints, params, scrubIndex, isPlaying]);

  const handleScrubberChange = (val: number) => {
    setIsPlaying(false);
    setScrubIndex(Math.max(0, Math.min(snapshotsRef.current.length - 1, val)));
  };

  const stepBack = () => {
    setIsPlaying(false);
    const total = snapshotsRef.current.length;
    if (total === 0) return;
    if (scrubIndex === null) {
      setScrubIndex(Math.max(0, total - 2));
    } else {
      setScrubIndex(Math.max(0, scrubIndex - 1));
    }
  };

  const stepForward = () => {
    const total = snapshotsRef.current.length;
    if (total === 0) return;
    if (scrubIndex === null) {
      // already at latest
    } else if (scrubIndex === total - 1) {
      setIsPlaying(true);
      setScrubIndex(null);
    } else {
      setScrubIndex(Math.min(total - 1, scrubIndex + 1));
    }
  };

  const togglePlayPause = () => {
    if (isPlaying) {
      setIsPlaying(false);
      const total = snapshotsRef.current.length;
      if (total > 0) {
        setScrubIndex(total - 1);
      }
    } else {
      setIsPlaying(true);
      setScrubIndex(null);
    }
  };

  const delimiterHeightPadding = (val: number) => {
    return Math.min(dimensions.height - 10, Math.max(15, val));
  };

  const getSystemTitle = () => {
    switch (mode) {
      case 'projectile': return '1. 抛体动力学运动微分模拟区 (Linear Air Drag Ballistic System)';
      case 'spring': return '2. 弹簧动力阻尼物理常微分振动区 (Harmonic Spring Systems)';
      case 'orbit': return '3. 万有引力极坐标星体行星扫空运动区 (Celestial Orbits & Planetary Sweeps)';
      case 'wave': return '4. 一维弦弹性离散耦合偏微分波动区 (Coupled Mesh Spatial PDE Wave)';
      case 'damped': return '5. 阻尼受迫非齐次简谐共振动力系统区 (Driven Harmonic ODE Engine)';
      default: return '微积分物理引擎实验室';
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans antialiased selection:bg-cyan-100 selection:text-cyan-900 flex flex-col justify-between">
      
      {/* Immersive UI Header Navigation */}
      <header className="h-16 border-b border-slate-200 flex items-center justify-between px-4 sm:px-8 bg-white/80 backdrop-blur-md sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-cyan-600 rounded flex items-center justify-center shadow-sm transition-transform hover:scale-105">
            <span className="text-white font-extrabold text-xl font-display leading-none">∫</span>
          </div>
          <div>
            <h1 className="text-sm sm:text-base font-bold tracking-tight uppercase text-slate-800 font-display">
              微积分物理引擎 <span className="text-cyan-600">Calculus Physics</span>
            </h1>
            <p className="hidden sm:block text-[9px] text-slate-500 font-mono tracking-wider">
              物理系统微分偏微分实时方程解算引擎
            </p>
          </div>
        </div>

        {/* Navigation Tabs - Styled with the Immersive Theme's sleek indicators */}
        <nav className="flex gap-2 sm:gap-4 md:gap-6 text-[11px] font-mono uppercase tracking-widest h-full items-center">
          {(['projectile', 'spring', 'orbit', 'wave', 'damped'] as SimulationMode[]).map((m) => {
            const labelMap: Record<string, string> = {
              projectile: '抛体运动',
              spring: '弹簧振子',
              orbit: '星体行星',
              wave: '波动传递',
              damped: '受迫共振',
            };
            const active = mode === m;
            return (
              <button
                key={m}
                onClick={() => {
                  setMode(m);
                  setHistory([]);
                  setProjectileTrail([]);
                  setOrbitTrail([]);
                  setOrbitSweepPoints([]);
                }}
                className={`h-full px-1.5 sm:px-3 pt-1 border-b-2 font-bold tracking-wider transition-all duration-300 cursor-pointer flex items-center ${
                  active
                    ? 'text-cyan-600 border-cyan-600 font-extrabold'
                    : 'text-slate-500 border-transparent hover:text-slate-800 hover:border-slate-300'
                }`}
              >
                {labelMap[m]}
              </button>
            );
          })}
        </nav>

        {/* Telemetry Status Active badge */}
        <div className="flex items-center gap-3">
          <span className="hidden md:inline-block px-2.5 py-1 bg-teal-50 text-teal-700 border border-teal-200 rounded text-[10px] font-mono tracking-widest font-bold animate-pulse">
            引擎实时解算中
          </span>
          <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-sm relative shrink-0"></div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6 w-full flex-1">
        
        {/* Core Showcase Grid Layout with high contrast board containers */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 xl:items-stretch items-start">
          
          {/* Left Block - Primary physics sandbox workspace */}
          <section className="lg:col-span-12 xl:col-span-7 flex flex-col gap-6 xl:h-full">
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm flex-1 flex flex-col relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-cyan-500/20 to-transparent"></div>
              
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4 gap-2">
                <span className="font-mono text-xs uppercase tracking-widest text-slate-800 font-bold flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-cyan-500 animate-pulse"></span>
                  {getSystemTitle()}
                </span>
                <button
                  onClick={initializeState}
                  className="px-2.5 py-1 text-[10px] font-mono uppercase tracking-widest bg-white hover:bg-slate-50 text-slate-600 hover:text-cyan-600 border border-slate-200 hover:border-cyan-300 rounded-md transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <RefreshCw size={11} className="transition-transform hover:rotate-180 duration-500" />
                  重置自变量
                </button>
              </div>

              {/* Dynamic canvas viewport wrapper */}
              <div
                ref={containerRef}
                className="w-full flex-1 aspect-[16/10] min-h-[300px] border border-slate-200 bg-white rounded-lg overflow-hidden relative shadow-inner"
              >
                <canvas
                  ref={canvasRef}
                  style={{ width: '100%', height: '100%', display: 'block' }}
                  className="bg-white cursor-crosshair"
                />

                {/* Dashboard-style coordinate vectors */}
                <div className="absolute top-3 right-3 flex gap-2 bg-white/95 py-1.5 px-3 rounded-lg border border-slate-200 text-[10px] font-mono text-slate-600 pointer-events-none whitespace-nowrap shadow-md">
                  <span className="flex items-center gap-1">
                    速率 v(t): <span className="text-emerald-700 font-bold">{Math.sqrt(activeState.vx**2 + activeState.vy**2).toFixed(1)}</span> m/s
                  </span>
                  <span className="border-l border-slate-200 pl-2 flex items-center gap-1">
                    加速度 a(t): <span className="text-cyan-700 font-bold">{Math.sqrt(activeState.ax**2 + activeState.ay**2).toFixed(1)}</span> m/s²
                  </span>
                  <span className="hidden sm:inline border-l border-slate-200 pl-2">
                    系统积时 T = <span className="text-orange-650 font-semibold">{activeState.t.toFixed(2)}s</span>
                  </span>
                </div>

                <div className="absolute bottom-3 left-3 flex gap-3 bg-white/80 p-2 rounded-md border border-slate-200 shadow-sm pointer-events-none">
                  <div className="flex items-center gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-xs bg-cyan-500"></div>
                    <span className="text-[10px] tracking-wide font-semibold text-slate-600">位移 vector (r)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-xs bg-emerald-500"></div>
                    <span className="text-[10px] tracking-wide font-semibold text-slate-600">速度 vector (dr/dt)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-xs bg-orange-500"></div>
                    <span className="text-[10px] tracking-wide font-semibold text-slate-600">加速度 vector (d²r/dt²)</span>
                  </div>
                </div>
              </div>

              {/* Timeline Scrubber Block - Professional design matching the Slate theme */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 shadow-xs mt-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span className="relative flex h-2 w-2">
                      {isPlaying ? (
                        <>
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                        </>
                      ) : (
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
                      )}
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-widest text-slate-650 font-bold">
                      {isPlaying ? '实时解算中 (Simulation Active)' : `历史帧回溯模式 - 帧 [${currentScrubValue + 1}/${totalFrames}]`}
                    </span>
                  </div>
                  {totalFrames > 0 && (
                    <span className="font-mono text-[10px] text-cyan-600 font-bold">
                      微积分轨迹记忆：{(totalFrames * 0.016).toFixed(2)}s / 3.0s
                    </span>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row items-center gap-4">
                  {/* Play & Frame-step controls */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={stepBack}
                      disabled={totalFrames === 0 || currentScrubValue === 0}
                      title="逐帧回退 (Step Back)"
                      className="p-1.5 rounded bg-white border border-slate-200 text-slate-600 hover:text-cyan-600 hover:border-cyan-300 disabled:opacity-40 disabled:hover:text-slate-600 disabled:hover:border-slate-200 transition-all active:scale-95 cursor-pointer shadow-xs"
                    >
                      <SkipBack size={13} />
                    </button>

                    <button
                      onClick={togglePlayPause}
                      title={isPlaying ? '暂停模拟 (Pause)' : '播放模拟 (Play)'}
                      className={`p-2 rounded-full text-white transition-all shadow-md active:scale-95 cursor-pointer ${
                        isPlaying 
                          ? 'bg-amber-500 hover:bg-amber-600 shadow-amber-500/10' 
                          : 'bg-cyan-600 hover:bg-cyan-700 shadow-cyan-600/10'
                      }`}
                    >
                      {isPlaying ? <Pause size={14} /> : <Play size={14} className="ml-0.5" />}
                    </button>

                    <button
                      onClick={stepForward}
                      disabled={totalFrames === 0 || (!isPlaying && scrubIndex === null)}
                      title="逐帧进前 (Step Forward)"
                      className="p-1.5 rounded bg-white border border-slate-200 text-slate-600 hover:text-cyan-600 hover:border-cyan-300 disabled:opacity-40 disabled:hover:text-slate-600 disabled:hover:border-slate-200 transition-all active:scale-95 cursor-pointer shadow-xs"
                    >
                      <SkipForward size={13} />
                    </button>
                  </div>

                  {/* Range input slider */}
                  <div className="flex-1 w-full flex items-center gap-3">
                    <span className="text-[10px] font-mono font-bold text-slate-400">T=0s</span>
                    <input
                      type="range"
                      min={0}
                      max={Math.max(0, totalFrames - 1)}
                      value={currentScrubValue}
                      onChange={(e) => handleScrubberChange(parseInt(e.target.value))}
                      disabled={totalFrames === 0}
                      className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-cyan-650 focus:outline-none transition-all disabled:opacity-50"
                    />
                    <span className="text-[10px] font-mono font-bold text-slate-500 min-w-[40px] text-right">
                      {totalFrames > 0 
                        ? `${(currentScrubValue * 0.016).toFixed(2)}s` 
                        : '0.00s'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Dynamic visual calculus graphs */}
            <CalculusGraphs history={history} />

            {/* Gemini AI Interactive Tutor Assistant */}
            <AIAssistant mode={mode} params={params} state={activeState} className="xl:flex-1" />
          </section>

          {/* Right Block - Controls and math blackboard */}
          <section className="lg:col-span-12 xl:col-span-5 flex flex-col gap-6 xl:h-full">
            
            {/* Simulation config panel */}
            <Controls
              mode={mode}
              params={params}
              setParams={setParams}
              isPlaying={isPlaying}
              setIsPlaying={setIsPlaying}
              speedMultiplier={speedMultiplier}
              setSpeedMultiplier={setSpeedMultiplier}
              onReset={initializeState}
            />

            {/* Structured calculation/calculus equations sheet */}
            <MathView mode={mode} params={params} state={activeState} />

            {/* Educational Guide Card */}
            <div className="bg-white border border-slate-200 p-5 rounded-xl shadow-xs relative overflow-hidden xl:flex-grow xl:flex-1 xl:flex xl:flex-col xl:justify-center">
              <div className="absolute top-0 right-0 h-20 w-20 bg-cyan-500/5 blur-xl rounded-full pointer-events-none transition-all"></div>
              <h4 className="font-display font-bold text-slate-800 text-sm flex items-center gap-2 mb-2 uppercase tracking-wide">
                <Info size={14} className="text-cyan-600" />
                微积分几何机理简明引导 (Integration Concept)
              </h4>
              <p className="text-xs text-slate-600 leading-relaxed space-y-1.5">
                物体的宏观变动，在极短微分时间间隔 $dt$ 内均可化归为线性的均匀运动。
                将每一个微小时间步长内的瞬时加速度物理量对时间轴进行叠乘并不断累积（<b>积分 $\int a \, dt$</b>），即实时涌现出当前的速度向量 $v(t)$。
                再进行一次类似的步进叠加积累（<b>积分 $\int v \, dt$</b>），即完全确立了物体未来的空间坐标轨迹。
                本解算器每秒在大约 $60$ 帧的周期内，不停地通过积分在微观上求解这一系列常微分 (ODE) 与偏微分方程 (PDE) 组，
                让干瘪的书本定理转化为富有动态生命的自然规律。
              </p>
            </div>

          </section>

        </div>
      </main>

      {/* Immersive UI Footer Bar */}
      <footer className="h-8 bg-white border-t border-slate-200 flex items-center px-4 sm:px-8 justify-between text-slate-500 text-[10px] font-mono tracking-wider">
        <div className="flex items-center gap-2 font-medium">
          <span className="w-1.5 h-1.5 rounded-full bg-cyan-500 animate-pulse"></span>
          <span>解算核心：64位微积分微细步长(dt=0.016s) 经典动力学求解器基座 运行良好</span>
        </div>
        <div className="text-slate-400 hidden sm:block">
          模式: 实时观测室
        </div>
      </footer>
    </div>
  );
}
