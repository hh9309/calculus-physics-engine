/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type SimulationMode = 'projectile' | 'spring' | 'orbit' | 'wave' | 'damped';

export interface ProjectileParams {
  g: number;          // Gravity acceleration (m/s^2)
  angle: number;      // Launch angle in degrees
  v0: number;         // Initial velocity magnitude (m/s)
  drag: number;       // Air resistance coefficient (c)
  mass: number;       // Mass (kg)
}

export interface SpringParams {
  k: number;          // Spring constant (N/m)
  m: number;          // Mass (kg)
  damping: number;    // Damping coefficient (c)
  initialX: number;   // Initial displacement (m)
}

export interface OrbitParams {
  G: number;          // Gravitational constant / Scaling factor
  M: number;          // Mass of central object (Star)
  m: number;          // Mass of orbiting object (Planet)
  initialSpeed: number; // Factor scaling circular orbital velocity
  e: number;          // Orbital eccentricity
}

export interface WaveParams {
  tension: number;    // Wave speed parameter
  damping: number;    // Damping / Friction of the string
  frequency: number;  // Driven oscillator frequency
  amplitude: number;  // Driven amplitude
  driverType: 'sine' | 'square' | 'pulse' | 'manual';
}

export interface DampedParams {
  m: number;          // Mass
  c: number;          // Damping ratio
  k: number;          // Spring stiffness
  f0: number;         // Driving amplitude
  omega: number;      // Driving angular frequency
}

export interface SimulationParams {
  projectile: ProjectileParams;
  spring: SpringParams;
  orbit: OrbitParams;
  wave: WaveParams;
  damped: DampedParams;
}

export interface PhysicsState {
  t: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  ax: number;
  ay: number;
  // Specific to springs / damped:
  theta?: number;
  omega?: number;
  energy?: number;
  kineticEnergy?: number;
  potentialEnergy?: number;
  // Dynamic arrays for continuous systems like water/string wave
  waveY?: number[];
  waveVY?: number[];
}

export interface GraphPoint {
  t: number;
  pos: number;
  vel: number;
  acc: number;
  energy?: number;
}
