/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ProjectileParams, SpringParams, OrbitParams, WaveParams, DampedParams, PhysicsState } from '../types';

/**
 * Projectile physics step using Euler-Cromer integration.
 * Includes optional atmospheric drag (differential equation: d²r/dt² = g - c/m * v * dr/dt)
 */
export function stepProjectile(
  state: PhysicsState,
  params: ProjectileParams,
  dt: number
): PhysicsState {
  const { g, drag, mass } = params;

  // Speed magnitude
  const v = Math.sqrt(state.vx * state.vx + state.vy * state.vy);

  // Accelerations (Gravity acts downwards, drag acts opposite to velocity)
  const ax = - (drag / mass) * v * state.vx;
  const ay = - g - (drag / mass) * v * state.vy;

  // Integrate velocity: v = v0 + ∫ a dt
  const vxNext = state.vx + ax * dt;
  const vyNext = state.vy + ay * dt;

  // Integrate position: r = r0 + ∫ v dt
  const xNext = state.x + vxNext * dt;
  const yNext = state.y + vyNext * dt;

  // Stop if we hit the floor
  if (yNext <= 0) {
    return {
      t: state.t + dt,
      x: xNext,
      y: 0,
      vx: 0,
      vy: 0,
      ax: 0,
      ay: 0,
    };
  }

  return {
    t: state.t + dt,
    x: xNext,
    y: yNext,
    vx: vxNext,
    vy: vyNext,
    ax,
    ay,
  };
}

/**
 * Spring vibration (Hooke's Law + viscous damping: m d²x/dt² = -k x - c dx/dt)
 * Integrated using Euler-Cromer for energy conservation stability.
 */
export function stepSpring(
  state: PhysicsState,
  params: SpringParams,
  dt: number
): PhysicsState {
  const { k, m, damping } = params;

  // Hooke's Law + viscous drag: a = -k/m * x - c/m * v
  const ax = - (k / m) * state.x - (damping / m) * state.vx;

  // Integrate
  const vxNext = state.vx + ax * dt;
  const xNext = state.x + vxNext * dt;

  // Energies: Kinetic = 1/2 m v²; Potential = 1/2 k x²
  const kineticEnergy = 0.5 * m * vxNext * vxNext;
  const potentialEnergy = 0.5 * k * xNext * xNext;
  const energy = kineticEnergy + potentialEnergy;

  return {
    t: state.t + dt,
    x: xNext,
    y: 0,
    vx: vxNext,
    vy: 0,
    ax,
    ay: 0,
    kineticEnergy,
    potentialEnergy,
    energy,
  };
}

/**
 * Planetary mechanics under Newton's Gravitational Law (d²r/dt² = -GM * r / r³)
 * Implements Symplectic Euler / Störmer-Verlet to maintain elliptic trajectories beautifully.
 */
export function stepOrbit(
  state: PhysicsState,
  params: OrbitParams,
  dt: number
): PhysicsState {
  const { G, M } = params;

  // Distance calculations
  const r = Math.sqrt(state.x * state.x + state.y * state.y);
  if (r < 15) {
    // Collision with star
    return { ...state, ax: 0, ay: 0, vx: 0, vy: 0 };
  }

  const r3 = r * r * r;
  // Acceleration vector points directly toward focal mass at origin
  const ax = - (G * M * state.x) / r3;
  const ay = - (G * M * state.y) / r3;

  // Stable symplectic updates
  const vxNext = state.vx + ax * dt;
  const vyNext = state.vy + ay * dt;
  const xNext = state.x + vxNext * dt;
  const yNext = state.y + vyNext * dt;

  // Total energy: Kinetic + Gravitational Potential Energy
  const mPlanet = params.m;
  const kineticEnergy = 0.5 * mPlanet * (vxNext * vxNext + vyNext * vyNext);
  const potentialEnergy = - (G * M * mPlanet) / r;
  const energy = kineticEnergy + potentialEnergy;

  return {
    t: state.t + dt,
    x: xNext,
    y: yNext,
    vx: vxNext,
    vy: vyNext,
    ax,
    ay,
    kineticEnergy,
    potentialEnergy,
    energy,
  };
}

/**
 * Wave propagation along a finite string using a system of coupled differential equations.
 * Each node acts as a coupled oscillator: d²y/dt² = (T/dx²)*(y_prev + y_next - 2y) - c * dy/dt
 */
export function stepWave(
  state: PhysicsState,
  params: WaveParams,
  dt: number,
  nodeCount: number = 50
): PhysicsState {
  const { tension, damping, frequency, amplitude, driverType } = params;

  let yArr = [...(state.waveY || Array(nodeCount).fill(0))];
  let vyArr = [...(state.waveVY || Array(nodeCount).fill(0))];
  const ayArr = Array(nodeCount).fill(0);

  // Time-driven excitation on left boundary (node 0)
  const omega = 2 * Math.PI * frequency;
  let driverY = 0;
  if (driverType === 'sine') {
    driverY = amplitude * Math.sin(omega * state.t);
  } else if (driverType === 'square') {
    driverY = Math.sin(omega * state.t) >= 0 ? amplitude : -amplitude;
  } else if (driverType === 'pulse') {
    // Short pulse at start or periodic brief pulse
    const period = 1 / (frequency || 1);
    const localT = state.t % period;
    if (localT < 0.1) {
      driverY = amplitude * Math.sin(Math.PI * localT / 0.1);
    } else {
      driverY = 0;
    }
  } else {
    // Static node
    driverY = state.waveY ? state.waveY[0] : 0;
  }

  yArr[0] = driverY;
  vyArr[0] = 0; // Handled directly by wave driver

  // Intermediary nodes (coupled equations)
  const T_scaled = tension * 40; // Scaled tension for visual speed
  for (let i = 1; i < nodeCount - 1; i++) {
    // Second derivative (spatial derivative / curvature)
    const d2y_dx2 = (yArr[i - 1] + yArr[i + 1] - 2 * yArr[i]);
    
    // Wave acceleration: a = T * d²y/dx² - c * v
    ayArr[i] = T_scaled * d2y_dx2 - damping * vyArr[i];
  }

  // Right boundary - partially absorbent boundary to reduce sharp rebounds
  const lastIndex = nodeCount - 1;
  const reflectDamping = 0.8;
  const d2y_dx2_end = (yArr[lastIndex - 1] - yArr[lastIndex]);
  ayArr[lastIndex] = T_scaled * d2y_dx2_end - damping * 1.5 * vyArr[lastIndex];

  // Integrate and update state arrays
  for (let i = 1; i < nodeCount; i++) {
    vyArr[i] += ayArr[i] * dt;
    yArr[i] += vyArr[i] * dt;
  }

  // Energy is sum of elastic potential and kinetic energy across the chain
  let kin = 0;
  let pot = 0;
  for (let i = 0; i < nodeCount; i++) {
    kin += 0.5 * (vyArr[i] * vyArr[i]);
    if (i < nodeCount - 1) {
      const dy = yArr[i + 1] - yArr[i];
      pot += 0.5 * T_scaled * dy * dy;
    }
  }

  return {
    t: state.t + dt,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    ax: 0,
    ay: 0,
    waveY: yArr,
    waveVY: vyArr,
    kineticEnergy: kin,
    potentialEnergy: pot,
    energy: kin + pot,
  };
}

/**
 * Driven Damped Harmonic Oscillator (m d²x/dt² + c dx/dt + k x = F₀ cos(ω t))
 */
export function stepDamped(
  state: PhysicsState,
  params: DampedParams,
  dt: number
): PhysicsState {
  const { m, c, k, f0, omega } = params;

  // External driving force at frequency omega
  const externalForce = f0 * Math.sin(omega * state.t);
  
  // Damped hookean equation: a = (Force_ext - damping * velocity - spring_tension) / mass
  const ax = (externalForce - c * state.vx - k * state.x) / m;

  // Euler-Cromer update
  const vxNext = state.vx + ax * dt;
  const xNext = state.x + vxNext * dt;

  const kinetic = 0.5 * m * vxNext * vxNext;
  const potential = 0.5 * k * xNext * xNext;

  return {
    t: state.t + dt,
    x: xNext,
    y: 0,
    vx: vxNext,
    vy: 0,
    ax,
    ay: 0,
    kineticEnergy: kinetic,
    potentialEnergy: potential,
    energy: kinetic + potential,
  };
}
