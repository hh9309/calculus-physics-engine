/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { SimulationMode, SimulationParams, PhysicsState } from '../types';
import { MathRenderer, LatexText } from './MathRenderer';

interface MathViewProps {
  mode: SimulationMode;
  params: SimulationParams;
  state: PhysicsState;
}

export function MathView({ mode, params, state }: MathViewProps) {
  const getCalculusExplanation = () => {
    switch (mode) {
      case 'projectile': {
        const { g, drag, mass } = params.projectile;
        const speed = Math.sqrt(state.vx * state.vx + state.vy * state.vy).toFixed(1);
        return (
          <div className="space-y-4 animate-fadeIn">
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 font-mono text-slate-700 shadow-inner">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-2 font-mono">// 抛体动力学常微分方程组 (System of ODEs)</div>
              
              <div className="flex flex-col gap-3 justify-center">
                <div className="flex items-center flex-wrap gap-2">
                  <span className="text-cyan-700 font-bold font-display text-[11px] uppercase tracking-wider w-16">水平方向:</span>
                  <div className="bg-white border border-slate-200 px-3 py-1 rounded shadow-xs">
                    <MathRenderer tex="m \frac{d^2x}{dt^2} = - c \cdot v \cdot \frac{dx}{dt}" block={false} />
                  </div>
                </div>
                <div className="flex items-center flex-wrap gap-2">
                  <span className="text-cyan-700 font-bold font-display text-[11px] uppercase tracking-wider w-16">竖直方向:</span>
                  <div className="bg-white border border-slate-200 px-3 py-1 rounded shadow-xs">
                    <MathRenderer tex="m \frac{d^2y}{dt^2} = - m \cdot g - c \cdot v \cdot \frac{dy}{dt}" block={false} />
                  </div>
                </div>
              </div>

              {/* Dynamic coefficients in situ */}
              <div className="mt-4 pt-3 border-t border-slate-200 text-[11px] text-slate-500 grid grid-cols-1 md:grid-cols-2 gap-2">
                <div>
                  系统质量 <MathRenderer tex="m" />: {mass.toFixed(1)} kg | 重力 <MathRenderer tex="g" />: {g.toFixed(1)} m/s²
                </div>
                <div>
                  阻力系数 <MathRenderer tex="c" />: {drag.toFixed(3)} | 速度 <MathRenderer tex="v" />: {speed} m/s
                </div>
              </div>
            </div>

            <div className="space-y-3 text-xs text-slate-600 leading-relaxed">
              <h4 className="font-bold text-slate-800 flex items-center gap-2 text-sm">
                <span className="h-2 w-2 rounded-full bg-cyan-500"></span> 微积分与力学耦合解析
              </h4>
              <LatexText text="在抛射瞬间，物体的初速度被正交分解为水平速度分量 $v_x = \frac{dx}{dt}$ 和竖直方向分量 $v_y = \frac{dy}{dt}$。重力加速度则是将速度的变化通过时间微分，对应于竖直二阶时间导数 $\frac{d^2y}{dt^2}$。" />
              <LatexText text="空气阻力项 $f_d = -c \cdot v^2$ 的分量与瞬时速率成正比变化。当 $c = 0$ 时，运动方程特解退化为标准的初等抛物线；当阻尼开启后，微分项的引入打破了对称性，使其积分出的真实运行坐标形成非线性的弹道曲线（提前坠落）。" />
            </div>
          </div>
        );
      }
      case 'spring': {
        const { k, m, damping } = params.spring;
        const w0 = Math.sqrt(k / m).toFixed(2);
        return (
          <div className="space-y-4 animate-fadeIn">
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 font-mono text-slate-700 shadow-inner">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-2 font-mono">// 阻尼简谐振动经典方程 (Damped Harmonic Oscillator ODE)</div>
              
              <div className="bg-white border border-slate-200 py-3 rounded-lg px-2 overflow-x-auto shadow-xs flex justify-center">
                <MathRenderer tex={`${m.toFixed(1)} \\frac{d^2x}{dt^2} + ${damping.toFixed(2)} \\frac{dx}{dt} + ${k} x = 0`} block={true} />
              </div>
              
              <div className="mt-3 text-[10px] text-slate-500 flex flex-wrap justify-center gap-x-4 gap-y-1">
                <span>惯性项 (<MathRenderer tex="ma" />): <span className="text-amber-600 font-bold">{'\\frac{d^2x}{dt^2}'}</span></span>
                <span>粘滞阻尼 (<MathRenderer tex="cv" />): <span className="text-emerald-700 font-bold">{'\\frac{dx}{dt}'}</span></span>
                <span>恢复力 (<MathRenderer tex="kx" />): <span className="text-blue-600 font-bold">x</span></span>
              </div>
              
              <div className="mt-3 pt-3 border-t border-slate-200 text-xs flex justify-between items-center text-slate-500">
                <span>固有圆频率 <MathRenderer tex="\omega_0 = \sqrt{k/m} = " /> <span className="text-cyan-600 font-bold">{w0}</span> rad/s</span>
                <span>总能 E: <span className="text-rose-500 font-bold">{(state.energy || 0).toFixed(1)} J</span></span>
              </div>
            </div>

            <div className="space-y-3 text-xs text-slate-600 leading-relaxed">
              <h4 className="font-bold text-slate-800 flex items-center gap-2 text-sm">
                <span className="h-2 w-2 rounded-full bg-cyan-500"></span> 微积分能量耗散机理
              </h4>
              <LatexText text="这是一个充满对称美感的二阶常微分方程。物体的位移 $x(t)$、瞬时速度 $v(t) = \frac{dx}{dt}$ 和加速度 $a(t) = \frac{d^2x}{dt^2}$ 三者在力平衡下保持严格的积分绑定。" />
              <ul className="list-disc pl-5 space-y-1 text-slate-600">
                <li>
                  <LatexText text="由于阻尼项 $c \cdot \frac{dx}{dt}$ 随着速度方向反向做机械功，系统的总能 $E = \frac{1}{2}mv^2 + \frac{1}{2}kx^2$ 产生耗散。" />
                </li>
                <li>
                  <span>由微积分求导链式法则，可验证能量对时间的全导数为：</span>
                  <span className="text-rose-600 block p-1.5 bg-white border border-slate-200 rounded font-mono my-1.5 text-center text-xs shadow-sm">
                    <MathRenderer tex="\frac{dE}{dt} = -c \cdot v^2" block={true} />
                  </span>
                  <LatexText text="因为速度平方 $v^2$ 恒正，只要存在阻尼阻力，能量对时间的微商就恒小于 0，机械能转化为热能，振幅呈现指数收敛衰减。" />
                </li>
              </ul>
            </div>
          </div>
        );
      }
      case 'orbit': {
        const { G, M, m } = params.orbit;
        const r = Math.sqrt(state.x * state.x + state.y * state.y);
        const L = (m * (state.x * state.vy - state.y * state.vx)).toFixed(0);
        return (
          <div className="space-y-4 animate-fadeIn">
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 font-mono text-slate-700 shadow-inner">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-2 font-mono">// 牛顿万有引力常微分方程组 (Kepler Problem ODE)</div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="bg-white border border-slate-200 p-2.5 rounded shadow-sm flex items-center justify-center">
                  <MathRenderer tex="\frac{d^2x}{dt^2} = - \frac{G \cdot M \cdot x}{r^3}" block={false} />
                </div>
                <div className="bg-white border border-slate-200 p-2.5 rounded shadow-sm flex items-center justify-center">
                  <MathRenderer tex="\frac{d^2y}{dt^2} = - \frac{G \cdot M \cdot y}{r^3}" block={false} />
                </div>
              </div>
              
              <div className="mt-3 pt-3 border-t border-slate-200 text-xs text-slate-500 justify-between flex flex-wrap gap-x-4">
                <span>中心距 <MathRenderer tex="r" />: <span className="text-cyan-600 font-bold">{r.toFixed(1)} px</span></span>
                <span>角动量 <MathRenderer tex="L" />: <span className="text-amber-600 font-bold">{L}</span></span>
                <span>总能 <MathRenderer tex="E" />: <span className="text-rose-500 font-bold">{((state.energy || 0)/100).toFixed(0)}</span></span>
              </div>
            </div>

            <div className="space-y-3 text-xs text-slate-600 leading-relaxed">
              <h4 className="font-bold text-slate-800 flex items-center gap-2 text-sm">
                <span className="h-2 w-2 rounded-full bg-cyan-500"></span> 开普勒面积积分之美
              </h4>
              <p>
                万有引力遵循经典的距离平方反比律，在此中心力场中开普勒第二定律赫然成真：“在相等的时间内，行星与太阳的扫掠面积完全相同”。
              </p>
              <LatexText text="在极坐标微积分中，面积微元表达为 $dA = \frac{1}{2} r^2 d\theta$。面积的时间导数为 $\frac{dA}{dt} = \frac{1}{2} r^2 \frac{d\theta}{dt} = \frac{L}{2m}$。" />
              <LatexText text="因为角动量 $L$ 在中心作用力下完全保守（不受外力矩），其对时间的导数恒为 0。因此扫掠面积的微分率 $\frac{dA}{dt}$ 恒为常数。在近日点时行星受重力大，由于积分累积，速度快且扫过的弧长极大；远日点时速度缓慢，从而维持整个周期的面积流率完美守恒。" />
            </div>
          </div>
        );
      }
      case 'wave': {
        const { tension, damping, frequency } = params.wave;
        return (
          <div className="space-y-4 animate-fadeIn">
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 font-mono text-slate-700 shadow-inner">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-2 font-mono">// 一维弦弹性波动偏微分方程 (Wave PDE)</div>
              
              <div className="bg-white border border-slate-200 py-3 rounded-lg px-2 overflow-x-auto shadow-xs flex justify-center">
                <MathRenderer tex="\frac{\partial^2y}{\partial t^2} = v^2 \frac{\partial^2y}{\partial x^2} - c \frac{\partial y}{\partial t}" block={true} />
              </div>

              <div className="mt-3 text-[10px] text-slate-500 flex flex-wrap justify-center gap-x-4 gap-y-1">
                <span>时间加速度: <span className="text-amber-600 font-bold">{'\\frac{\\partial^2y}{\\partial t^2}'}</span></span>
                <span>空间弯曲曲率: <span className="text-purple-600 font-bold">{'\\frac{\\partial^2y}{\\partial x^2}'}</span></span>
                <span>粘滞衰减阻尼: <span className="text-emerald-700 font-bold">{'\\frac{\\partial y}{\\partial t}'}</span></span>
              </div>
              <div className="mt-3 pt-3 border-t border-slate-200 text-xs flex justify-between items-center text-slate-500">
                <span>介质波速 <MathRenderer tex="v = \sqrt{T} =" /> <span className="text-cyan-600 font-bold">{(Math.sqrt(tension * 40)).toFixed(1)}</span> px/s</span>
                <span>激励频率 <MathRenderer tex="f" />: <span className="text-amber-600 font-bold">{frequency.toFixed(2)} Hz</span></span>
              </div>
            </div>

            <div className="space-y-3 text-xs text-slate-600 leading-relaxed">
              <h4 className="font-bold text-slate-800 flex items-center gap-2 text-sm">
                <span className="h-2 w-2 rounded-full bg-cyan-500"></span> 偏微分方程的时空统一
              </h4>
              <p>
                波动偏微分方程 (Wave PDE) 以空间 and 时间的“和弦”极其优雅地表达着机械波 of 弦的阻尼漫布：
              </p>
              <ul className="list-disc pl-5 space-y-1 text-slate-600">
                <li>
                  <LatexText text="$\frac{\partial^2y}{\partial x^2}$ 表达的是波在某一瞬时的“空间二维曲率”。当某个质点偏离临近水平高度，相邻张拉力即提供弹力恢复作用。" />
                </li>
                <li>
                  <LatexText text="方程巧妙地证明了，正是这种空间二阶偏导（弦的局部突越凹曲）所带来的张力，会精确地以 $v^2$ 作为比例常数反馈为随时间推移的时间二阶导数 $\frac{\partial^2y}{\partial t^2}$。" />
                </li>
                <li>
                  本系统对一维弹性介质实施微观离散化，运用 Hamiltonian 量方程每秒迭代进行高频步进积分，精妙重现了波在端处的全反射、多波干涉叠加等高级物理几何现象。
                </li>
              </ul>
            </div>
          </div>
        );
      }
      case 'damped': {
        const { m, c, k, f0, omega } = params.damped;
        const resonanceW = Math.sqrt(k / m);
        const ratio = (c / (2 * Math.sqrt(m * k)));
        let stateType = "受迫振动";
        if (f0 === 0) {
          if (ratio < 1) stateType = "欠阻尼指数收敛";
          else if (Math.abs(ratio - 1) < 0.05) stateType = "临界阻尼极速平息";
          else stateType = "过阻尼摩擦平缓平息";
        } else {
          stateType = "受迫简谐共振 (Forced Resonance)";
        }
        return (
          <div className="space-y-4 animate-fadeIn">
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 font-mono text-slate-700 shadow-inner">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-2 font-mono">// 受迫非齐次简谐振动常微分方程 (Non-Homogeneous ODE)</div>
              
              <div className="bg-white border border-slate-200 py-3 rounded-lg px-2 overflow-x-auto shadow-xs flex justify-center">
                <MathRenderer tex={`${m.toFixed(1)} \\frac{d^2x}{dt^2} + ${c.toFixed(1)} \\frac{dx}{dt} + ${k.toFixed(0)} x = ${f0.toFixed(0)} \\sin(${omega.toFixed(1)} t)`} block={true} />
              </div>
              
              <div className="mt-3 text-[10px] text-slate-500 flex flex-wrap justify-between gap-y-1">
                <span>固有角频率 <MathRenderer tex="\omega_0" />: <span className="text-cyan-600 font-bold">{resonanceW.toFixed(2)} rad/s</span></span>
                <span>驱动角频率 <MathRenderer tex="\omega" />: <span className="text-purple-600 font-bold">{omega.toFixed(1)} rad/s</span></span>
                <span>阻尼比 <MathRenderer tex="\zeta" />: <span className="text-amber-600 font-bold">{ratio.toFixed(2)}</span></span>
              </div>
              <div className="mt-2 pt-2 border-t border-slate-200 text-xs flex justify-between items-center text-slate-500">
                <span>动力状态: <span className="text-rose-500 font-bold">{stateType}</span></span>
                <span>频率比 <MathRenderer tex="\omega/\omega_0" />: <span className="text-teal-600 font-bold">{(omega / resonanceW).toFixed(2)}</span></span>
              </div>
            </div>

            <div className="space-y-3 text-xs text-slate-600 leading-relaxed">
              <h4 className="font-bold text-slate-800 flex items-center gap-2 text-sm">
                <span className="h-2 w-2 rounded-full bg-cyan-500"></span> 谐振微分响应与最大做功
              </h4>
              <p>
                非齐次常微分方程由系统的固有响应特解和驱动源力矩共同控制。当周期驱动角频率 $\omega$ 极其接近固有频率 $\omega_0$ 时，振子的极限振幅会呈对数级数极度攀升，发生激烈的物理共振。
              </p>
              <ul className="list-disc pl-5 space-y-1 text-slate-600">
                <li>
                  <LatexText text="由于阻耗阻尼对位移的延宕效应，系统最终的空间振幅曲线在相位上对驱动力存在 $\phi$ 角位移。" />
                </li>
                <li>
                  <LatexText text="理论求导论证可得：当正好切中 $\omega = \omega_0$ 临界谐振点时，该相位差正好趋近于 $90^\circ$ ($\pi/2$)！这极其关键地说明此时外加的驱动力方向与速度 $v(t)$ 始终同相，使得外界做功功率 $\int F(t) \cdot v(t) dt$ 效率达到最大，揭示了物理共振产生的微观几何成因。" />
                </li>
              </ul>
            </div>
          </div>
        );
      }
      default:
        return null;
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-5 relative overflow-hidden">
      <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-cyan-500/20 to-transparent"></div>
      
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <h3 className="font-display font-bold text-slate-800 flex items-center gap-2 text-xs uppercase tracking-widest leading-none">
          <span className="bg-cyan-50 border border-cyan-100 text-cyan-600 px-2 py-1 rounded font-mono text-xs font-bold leading-none">
            f(x)
          </span>
          微积分数学黑板 (Math Calculus Board)
        </h3>
        <span className="font-mono text-[10px] text-slate-400 tracking-wider">
          系统推进 T = {state.t.toFixed(2)} 秒
        </span>
      </div>

      {getCalculusExplanation()}
    </div>
  );
}
