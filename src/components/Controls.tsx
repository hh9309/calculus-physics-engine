/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { SimulationMode, SimulationParams } from '../types';
import { Play, Pause, RotateCcw, Activity } from 'lucide-react';

interface ControlsProps {
  mode: SimulationMode;
  params: SimulationParams;
  setParams: React.Dispatch<React.SetStateAction<SimulationParams>>;
  isPlaying: boolean;
  setIsPlaying: (playing: boolean) => void;
  speedMultiplier: number;
  setSpeedMultiplier: (speed: number) => void;
  onReset: () => void;
}

export function Controls({
  mode,
  params,
  setParams,
  isPlaying,
  setIsPlaying,
  speedMultiplier,
  setSpeedMultiplier,
  onReset
}: ControlsProps) {

  // Presets trigger helpers
  const applyPreset = (presetName: string) => {
    setParams((prev) => {
      const copy = { ...prev };
      
      if (mode === 'projectile') {
        if (presetName === 'earth') {
          copy.projectile = { g: 9.8, angle: 45, v0: 45, drag: 0.1, mass: 1.0 };
        } else if (presetName === 'moon') {
          copy.projectile = { g: 1.6, angle: 45, v0: 45, drag: 0.0, mass: 1.0 };
        } else if (presetName === 'jupiter') {
          copy.projectile = { g: 24.8, angle: 45, v0: 45, drag: 0.7, mass: 2.5 };
        }
      } else if (mode === 'spring') {
        if (presetName === 'underdamped') {
          copy.spring = { k: 15, m: 1.5, damping: 0.15, initialX: 8 };
        } else if (presetName === 'critically') {
          copy.spring = { k: 15, m: 1.5, damping: 9.5, initialX: 8 };
        } else if (presetName === 'overdamped') {
          copy.spring = { k: 15, m: 1.5, damping: 20.0, initialX: 8 };
        }
      } else if (mode === 'orbit') {
        if (presetName === 'circular') {
          copy.orbit = { G: 1, M: 20000, m: 5, initialSpeed: 1.0, e: 0 };
        } else if (presetName === 'comet') {
          copy.orbit = { G: 1, M: 20000, m: 5, initialSpeed: 1.35, e: 0.7 };
        } else if (presetName === 'collapse') {
          copy.orbit = { G: 1, M: 20000, m: 5, initialSpeed: 0.55, e: 0.1 };
        }
      } else if (mode === 'wave') {
        if (presetName === 'harmonic_wave') {
          copy.wave = { tension: 1.5, damping: 0.2, frequency: 1.2, amplitude: 5, driverType: 'sine' };
        } else if (presetName === 'square_wave') {
          copy.wave = { tension: 1.5, damping: 0.4, frequency: 0.6, amplitude: 6, driverType: 'square' };
        } else if (presetName === 'pulse_wave') {
          copy.wave = { tension: 1.5, damping: 0.05, frequency: 0.4, amplitude: 8, driverType: 'pulse' };
        }
      } else if (mode === 'damped') {
        if (presetName === 'low_freq') {
          copy.damped = { m: 1.5, c: 0.4, k: 20, f0: 15, omega: 1.5 };
        } else if (presetName === 'resonance') {
          copy.damped = { m: 1.5, c: 0.25, k: 20, f0: 15, omega: 3.65 };
        } else if (presetName === 'high_freq') {
          copy.damped = { m: 1.5, c: 1.0, k: 20, f0: 15, omega: 8.0 };
        }
      }

      return copy;
    });
    onReset();
  };

  const updateParam = (subMode: SimulationMode, key: string, value: number) => {
    setParams((prev) => ({
      ...prev,
      [subMode]: {
        ...prev[subMode],
        [key]: value,
      },
    }));
  };

  const renderSliders = () => {
    switch (mode) {
      case 'projectile': {
        const { g, angle, v0, drag, mass } = params.projectile;
        return (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/50 pb-2">
              <span className="text-xs font-bold text-slate-700">实验预设环境 Preset Env:</span>
              <div className="flex gap-1.5 flex-wrap">
                <button onClick={() => applyPreset('earth')} className="px-2 py-0.5 text-[10px] rounded bg-white border border-slate-200 text-slate-650 hover:bg-slate-50 hover:text-slate-800 transition shadow-sm font-semibold cursor-pointer">地球自适应 (Earth)</button>
                <button onClick={() => applyPreset('moon')} className="px-2 py-0.5 text-[10px] rounded bg-white border border-slate-200 text-slate-650 hover:bg-slate-50 hover:text-slate-800 transition shadow-sm font-semibold cursor-pointer">无摩擦月面 (Moon)</button>
                <button onClick={() => applyPreset('jupiter')} className="px-2 py-0.5 text-[10px] rounded bg-white border border-slate-200 text-slate-650 hover:bg-slate-50 hover:text-slate-800 transition shadow-sm font-semibold cursor-pointer">强斥力木星 (Jupiter)</button>
              </div>
            </div>

            <div className="space-y-3.5 pt-1">
              <div>
                <div className="flex justify-between text-xs text-slate-500 mb-1 font-mono font-medium">
                  <span>初速度大小 (v₀):</span>
                  <span className="text-cyan-700 font-bold">{v0} m/s</span>
                </div>
                <input
                  type="range" min="10" max="120" step="1" value={v0}
                  onChange={(e) => updateParam('projectile', 'v0', parseFloat(e.target.value))}
                  className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-cyan-600"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs text-slate-500 mb-1 font-mono font-medium">
                  <span>发射倾弯仰角 (θ):</span>
                  <span className="text-cyan-700 font-bold">{angle}°</span>
                </div>
                <input
                  type="range" min="10" max="85" step="1" value={angle}
                  onChange={(e) => updateParam('projectile', 'angle', parseFloat(e.target.value))}
                  className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-cyan-600"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs text-slate-500 mb-1 font-mono font-medium">
                  <span>重力常数系数 (g):</span>
                  <span className="text-cyan-700 font-bold">{g.toFixed(1)} m/s²</span>
                </div>
                <input
                  type="range" min="1.0" max="25.0" step="0.1" value={g}
                  onChange={(e) => updateParam('projectile', 'g', parseFloat(e.target.value))}
                  className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-cyan-600"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs text-slate-500 mb-1 font-mono font-medium">
                  <span>流体拖拽阻抗 (c):</span>
                  <span className="text-cyan-700 font-bold">{drag.toFixed(2)} N/(m/s)</span>
                </div>
                <input
                  type="range" min="0.00" max="1.00" step="0.01" value={drag}
                  onChange={(e) => updateParam('projectile', 'drag', parseFloat(e.target.value))}
                  className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-cyan-600"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs text-slate-500 mb-1 font-mono font-medium">
                  <span>物体质量因子 (Mass):</span>
                  <span className="text-cyan-700 font-semibold">{mass.toFixed(1)} kg</span>
                </div>
                <input
                  type="range" min="0.1" max="5.0" step="0.1" value={mass}
                  onChange={(e) => updateParam('projectile', 'mass', parseFloat(e.target.value))}
                  className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-cyan-600"
                />
              </div>
            </div>
          </div>
        );
      }
      case 'spring': {
        const { k, m, damping, initialX } = params.spring;
        return (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/50 pb-2">
              <span className="text-xs font-bold text-slate-700">运动阻尼预设 Decay Preset:</span>
              <div className="flex gap-1.5 flex-wrap">
                <button onClick={() => applyPreset('underdamped')} className="px-2 py-0.5 text-[10px] rounded bg-white border border-slate-200 text-slate-650 hover:bg-slate-50 hover:text-slate-800 transition shadow-sm font-semibold cursor-pointer">欠阻尼衰减系数</button>
                <button onClick={() => applyPreset('critically')} className="px-2 py-0.5 text-[10px] rounded bg-white border border-slate-200 text-slate-650 hover:bg-slate-50 hover:text-slate-800 transition shadow-sm font-semibold cursor-pointer">临界阻尼突降</button>
                <button onClick={() => applyPreset('overdamped')} className="px-2 py-0.5 text-[10px] rounded bg-white border border-slate-200 text-slate-650 hover:bg-slate-50 hover:text-slate-800 transition shadow-sm font-semibold cursor-pointer">过饱阻沉降</button>
              </div>
            </div>

            <div className="space-y-3.5 pt-1">
              <div>
                <div className="flex justify-between text-xs text-slate-500 mb-1 font-mono font-medium">
                  <span>弹簧倔强刚度 (k):</span>
                  <span className="text-cyan-700 font-bold">{k} N/m</span>
                </div>
                <input
                  type="range" min="5" max="40" step="1" value={k}
                  onChange={(e) => updateParam('spring', 'k', parseInt(e.target.value))}
                  className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-cyan-600"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs text-slate-500 mb-1 font-mono font-medium">
                  <span>阻尼惯性负载质量 (m):</span>
                  <span className="text-cyan-700 font-semibold">{m.toFixed(1)} kg</span>
                </div>
                <input
                  type="range" min="0.3" max="4.0" step="0.1" value={m}
                  onChange={(e) => updateParam('spring', 'm', parseFloat(e.target.value))}
                  className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-cyan-600"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs text-slate-500 mb-1 font-mono font-medium">
                  <span>粘滞摩擦常数 (c):</span>
                  <span className="text-cyan-700 font-bold">{damping.toFixed(2)} N/(m/s)</span>
                </div>
                <input
                  type="range" min="0.00" max="25.00" step="0.05" value={damping}
                  onChange={(e) => updateParam('spring', 'damping', parseFloat(e.target.value))}
                  className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-cyan-600"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs text-slate-500 mb-1 font-mono font-medium">
                  <span>初始形变拉伸位移 (x₀):</span>
                  <span className="text-cyan-700 font-semibold">{initialX} m</span>
                </div>
                <input
                  type="range" min="2" max="10" step="1" value={initialX}
                  onChange={(e) => updateParam('spring', 'initialX', parseInt(e.target.value))}
                  className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-cyan-600"
                />
              </div>
            </div>
          </div>
        );
      }
      case 'orbit': {
        const { M, G, initialSpeed } = params.orbit;
        return (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/50 pb-2">
              <span className="text-xs font-bold text-slate-700">引力惯性轨道 Preset:</span>
              <div className="flex gap-1.5 flex-wrap">
                <button onClick={() => applyPreset('circular')} className="px-2 py-0.5 text-[10px] rounded bg-white border border-slate-200 text-slate-650 hover:bg-slate-50 hover:text-slate-800 transition shadow-sm font-semibold cursor-pointer">正圆轨迹 (Circle)</button>
                <button onClick={() => applyPreset('comet')} className="px-2 py-0.5 text-[10px] rounded bg-white border border-slate-200 text-slate-650 hover:bg-slate-50 hover:text-slate-800 transition shadow-sm font-semibold cursor-pointer">椭圆极轴 (Comet)</button>
                <button onClick={() => applyPreset('collapse')} className="px-2 py-0.5 text-[10px] rounded bg-white border border-slate-200 text-slate-650 hover:bg-slate-50 hover:text-slate-800 transition shadow-sm font-semibold cursor-pointer">向心引坍缩 (Crash)</button>
              </div>
            </div>

            <div className="space-y-3.5 pt-1">
              <div>
                <div className="flex justify-between text-xs text-slate-500 mb-1 font-mono font-medium">
                  <span>中心恒星大质量 (M):</span>
                  <span className="text-cyan-700 font-bold">{M}</span>
                </div>
                <input
                  type="range" min="5000" max="40000" step="1000" value={M}
                  onChange={(e) => updateParam('orbit', 'M', parseInt(e.target.value))}
                  className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-cyan-600"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs text-slate-500 mb-1 font-mono font-medium">
                  <span>万有引力常数 (G):</span>
                  <span className="text-cyan-700 font-semibold">{G}</span>
                </div>
                <input
                  type="range" min="0.5" max="3.0" step="0.1" value={G}
                  onChange={(e) => updateParam('orbit', 'G', parseFloat(e.target.value))}
                  className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-cyan-600"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs text-slate-500 mb-1 font-mono font-medium">
                  <span>初始切向速率比例因子:</span>
                  <span className="text-cyan-700 font-bold">{initialSpeed.toFixed(2)}x</span>
                </div>
                <input
                  type="range" min="0.30" max="1.80" step="0.05" value={initialSpeed}
                  onChange={(e) => updateParam('orbit', 'initialSpeed', parseFloat(e.target.value))}
                  className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-cyan-600"
                />
              </div>
            </div>
          </div>
        );
      }
      case 'wave': {
        const { tension, damping, frequency, amplitude, driverType } = params.wave;
        return (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/50 pb-2">
              <span className="text-xs font-bold text-slate-700">介质波动干涉预设:</span>
              <div className="flex gap-1.5 flex-wrap">
                <button onClick={() => applyPreset('harmonic_wave')} className="px-1.5 py-0.5 text-[10px] rounded bg-white border border-slate-200 text-slate-650 hover:bg-slate-50 hover:text-slate-800 transition shadow-sm font-semibold cursor-pointer">正弦波动</button>
                <button onClick={() => applyPreset('square_wave')} className="px-1.5 py-0.5 text-[10px] rounded bg-white border border-slate-200 text-slate-650 hover:bg-slate-50 hover:text-slate-800 transition shadow-sm font-semibold cursor-pointer">方波折反射</button>
                <button onClick={() => applyPreset('pulse_wave')} className="px-1.5 py-0.5 text-[10px] rounded bg-white border border-slate-200 text-slate-650 hover:bg-slate-50 hover:text-slate-800 transition shadow-sm font-semibold cursor-pointer">单脉冲冲击波</button>
              </div>
            </div>

            <div className="space-y-3 pt-1">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="text-xs text-slate-500 block mb-1 font-mono font-semibold">波动驱动端波形:</span>
                  <select
                    value={driverType}
                    onChange={(e) => updateParam('wave', 'driverType', e.target.value as any)}
                    className="w-full text-xs bg-white border border-slate-200 text-slate-700 rounded px-2 py-1.5 outline-none hover:border-slate-300 focus:border-cyan-500 font-mono shadow-sm cursor-pointer"
                  >
                    <option value="sine">正弦正弦周期波动</option>
                    <option value="square">高阶方波折返跃动</option>
                    <option value="pulse">激发离散单脉冲行为</option>
                  </select>
                </div>
                <div>
                  <div className="flex justify-between text-xs text-slate-500 mb-1 font-mono font-medium">
                    <span>驱动偏激振幅:</span>
                    <span className="text-cyan-700 font-bold">{amplitude} 刻度值</span>
                  </div>
                  <input
                    type="range" min="1" max="15" step="0.5" value={amplitude}
                    onChange={(e) => updateParam('wave', 'amplitude', parseFloat(e.target.value))}
                    className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-cyan-600 mt-2.5"
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs text-slate-500 mb-1 font-mono font-medium">
                  <span>媒介介质张力比 (T = 波速平方):</span>
                  <span className="text-cyan-700 font-bold">{tension.toFixed(2)} N</span>
                </div>
                <input
                  type="range" min="0.5" max="3.5" step="0.1" value={tension}
                  onChange={(e) => updateParam('wave', 'tension', parseFloat(e.target.value))}
                  className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-cyan-600"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs text-slate-500 mb-1 font-mono font-medium">
                  <span>粒子空间抗性局部耗阻:</span>
                  <span className="text-cyan-700 font-bold">{damping.toFixed(2)}</span>
                </div>
                <input
                  type="range" min="0.00" max="1.50" step="0.02" value={damping}
                  onChange={(e) => updateParam('wave', 'damping', parseFloat(e.target.value))}
                  className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-cyan-600"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs text-slate-500 mb-1 font-mono font-medium">
                  <span>外部偏置驱动角频率 (f):</span>
                  <span className="text-cyan-700 font-bold">{frequency.toFixed(2)} Hz</span>
                </div>
                <input
                  type="range" min="0.2" max="2.6" step="0.1" value={frequency}
                  onChange={(e) => updateParam('wave', 'frequency', parseFloat(e.target.value))}
                  className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-cyan-600"
                />
              </div>
            </div>
          </div>
        );
      }
      case 'damped': {
        const { m, c, k, f0, omega } = params.damped;
        return (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/50 pb-2">
              <span className="text-xs font-bold text-slate-700">受迫振动阻耗预设:</span>
              <div className="flex gap-1.5 flex-wrap">
                <button onClick={() => applyPreset('low_freq')} className="px-2 py-0.5 text-[10px] rounded bg-white border border-slate-200 text-slate-650 hover:bg-slate-50 hover:text-slate-800 transition shadow-sm font-semibold cursor-pointer">偏低频准静力态</button>
                <button onClick={() => applyPreset('resonance')} className="px-2 py-0.5 text-[10px] rounded bg-white border border-slate-200 text-slate-650 hover:bg-slate-50 hover:text-slate-800 transition shadow-sm font-semibold cursor-pointer">简谐共振泵能极值</button>
                <button onClick={() => applyPreset('high_freq')} className="px-2 py-0.5 text-[10px] rounded bg-white border border-slate-200 text-slate-650 hover:bg-slate-50 hover:text-slate-800 transition shadow-sm font-semibold cursor-pointer">高频极限抗御抑波</button>
              </div>
            </div>

            <div className="space-y-3 pt-1">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex justify-between text-xs text-slate-500 mb-1 font-mono font-medium">
                    <span>驱动阻抗力 (F₀):</span>
                    <span className="text-cyan-700 font-semibold">{f0} N</span>
                  </div>
                  <input
                    type="range" min="0" max="40" step="1" value={f0}
                    onChange={(e) => updateParam('damped', 'f0', parseFloat(e.target.value))}
                    className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-cyan-600"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs text-slate-500 mb-1 font-mono font-medium">
                    <span>驱动激励角频率 (ω):</span>
                    <span className="text-cyan-700 font-bold">{omega.toFixed(1)}</span>
                  </div>
                  <input
                    type="range" min="0.5" max="10.0" step="0.1" value={omega}
                    onChange={(e) => updateParam('damped', 'omega', parseFloat(e.target.value))}
                    className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-cyan-600"
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs text-slate-500 mb-1 font-mono font-medium">
                  <span>弹簧倔强刚度 (k):</span>
                  <span className="text-cyan-700 font-bold">{k} N/m</span>
                </div>
                <input
                  type="range" min="5" max="45" step="1" value={k}
                  onChange={(e) => updateParam('damped', 'k', parseInt(e.target.value))}
                  className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-cyan-600"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs text-slate-500 mb-1 font-mono font-medium">
                  <span>粘滞阻损刚度 (c):</span>
                  <span className="text-cyan-700 font-semibold">{c.toFixed(2)}</span>
                </div>
                <input
                  type="range" min="0.05" max="8.0" step="0.05" value={c}
                  onChange={(e) => updateParam('damped', 'c', parseFloat(e.target.value))}
                  className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-cyan-600"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs text-slate-500 mb-1 font-mono font-medium">
                  <span>系统负载刚体质量 (m):</span>
                  <span className="text-cyan-700 font-semibold">{m.toFixed(1)} kg</span>
                </div>
                <input
                  type="range" min="0.3" max="3.5" step="0.1" value={m}
                  onChange={(e) => updateParam('damped', 'm', parseFloat(e.target.value))}
                  className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-cyan-600"
                />
              </div>
            </div>
          </div>
        );
      }
      default:
        return null;
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-5 relative overflow-hidden">
      <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-cyan-500/20 to-transparent"></div>
      
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <h3 className="font-display font-medium text-slate-800 flex items-center gap-2 text-xs uppercase tracking-widest font-bold">
          <Activity className="text-cyan-650 w-4 h-4 animate-pulse shrink-0" />
          系统控制与微积分实验变量区
        </h3>
        <span className="bg-cyan-50 text-cyan-700 text-[10px] font-mono px-2 py-0.5 rounded border border-cyan-100 uppercase tracking-widest font-bold leading-normal">
          正常推进
        </span>
      </div>

      {/* Physics Solvers variables adjustments */}
      <div className="bg-slate-50/70 p-5 border border-slate-200/60 rounded-lg shadow-inner">
        {renderSliders()}
      </div>

      {/* Playback simulation execution controllers */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 pt-1">
        <div className="flex items-center gap-2 flex-1">
          {isPlaying ? (
            <button
              onClick={() => setIsPlaying(false)}
              className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 bg-amber-50 border border-amber-200 text-amber-700 font-bold hover:bg-amber-100 active:scale-95 transition-all text-xs font-mono px-4 py-2 rounded-lg cursor-pointer shadow-sm"
            >
              <Pause className="w-3.5 h-3.5" fill="currentColor" />
              暂停观测 (Pause)
            </button>
          ) : (
            <button
              onClick={() => setIsPlaying(true)}
              className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 bg-cyan-600 hover:bg-cyan-500 text-white font-extrabold shadow-[0_4px_12px_rgba(8,145,178,0.2)] active:scale-95 transition-all text-xs px-5 py-2 rounded-lg cursor-pointer font-display font-bold"
            >
              <Play className="w-3.5 h-3.5" fill="currentColor" />
              开启模拟推进 (Run)
            </button>
          )}

          <button
            onClick={onReset}
            className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 bg-white border border-slate-200 text-slate-650 hover:bg-slate-50 hover:text-slate-800 active:scale-95 transition-all text-xs px-4 py-2 rounded-lg cursor-pointer shadow-sm"
          >
            <RotateCcw className="w-3.5 h-3.5 animate-spin-slow" />
            重置自变量
          </button>
        </div>

        {/* Speed selectors */}
        <div className="flex items-center justify-between sm:justify-start gap-2 bg-slate-50 p-1.5 rounded-lg border border-slate-200 shrink-0">
          <span className="text-[10px] text-slate-500 font-mono px-1 uppercase tracking-wider font-semibold">物理步进变标:</span>
          <div className="flex gap-1">
            {[0.5, 1.0, 1.5].map((multiplier) => (
              <button
                key={multiplier}
                onClick={() => setSpeedMultiplier(multiplier)}
                className={`px-2 py-0.5 text-[10px] rounded font-mono font-bold transition-all cursor-pointer ${
                  speedMultiplier === multiplier
                    ? 'bg-cyan-600 text-white font-extrabold shadow-xs'
                    : 'text-slate-500 hover:bg-white hover:text-slate-800'
                }`}
              >
                {multiplier.toFixed(1)}x
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
