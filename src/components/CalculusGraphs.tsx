/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState, useMemo } from 'react';
import { GraphPoint } from '../types';

interface CalculusGraphsProps {
  history: GraphPoint[];
  maxPoints?: number;
}

export function CalculusGraphs({ history, maxPoints = 200 }: CalculusGraphsProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  // Filter history to fit under maximum display count
  const points = useMemo(() => {
    if (history.length <= maxPoints) return history;
    return history.slice(history.length - maxPoints);
  }, [history, maxPoints]);

  const stats = useMemo(() => {
    if (points.length === 0) {
      return {
        posMax: 1, posMin: -1,
        velMax: 1, velMin: -1,
        accMax: 1, accMin: -1,
        energyMax: 1, energyMin: -1,
      };
    }

    let posMax = -Infinity, posMin = Infinity;
    let velMax = -Infinity, velMin = Infinity;
    let accMax = -Infinity, accMin = Infinity;
    let energyMax = -Infinity, energyMin = Infinity;

    points.forEach((p) => {
      if (p.pos > posMax) posMax = p.pos;
      if (p.pos < posMin) posMin = p.pos;
      if (p.vel > velMax) velMax = p.vel;
      if (p.vel < velMin) velMin = p.vel;
      if (p.acc > accMax) accMax = p.acc;
      if (p.acc < accMin) accMin = p.acc;
      
      const e = p.energy ?? 0;
      if (e > energyMax) energyMax = e;
      if (e < energyMin) energyMin = e;
    });

    // Pad limits slightly to avoid slamming boundaries
    const pad = (max: number, min: number) => {
      const diff = max - min || 1;
      return {
        max: max + diff * 0.15,
        min: min - diff * 0.15,
      };
    };

    const energyPad = (max: number, min: number) => {
      const diff = max - min || Math.abs(max) * 0.2 || 1;
      return {
        max: max + diff * 0.15,
        min: min - diff * 0.15,
      };
    };

    const ePadded = energyPad(energyMax, energyMin);

    return {
      posMax: pad(posMax, posMin).max,
      posMin: pad(posMax, posMin).min,
      velMax: pad(velMax, velMin).max,
      velMin: pad(velMax, velMin).min,
      accMax: pad(accMax, accMin).max,
      accMin: pad(accMax, accMin).min,
      energyMax: ePadded.max,
      energyMin: ePadded.min,
    };
  }, [points]);

  const svgWidth = 400;
  const svgHeight = 110;
  const paddingX = 45;
  const paddingY = 15;

  const getCoordinates = (
    val: number,
    index: number,
    maxVal: number,
    minVal: number
  ) => {
    if (points.length <= 1) return { x: paddingX, y: svgHeight / 2 };
    
    // Scale X index across available width
    const x = paddingX + (index / (points.length - 1)) * (svgWidth - paddingX - 10);
    
    // Scale Y value inversion
    const scale = (svgHeight - 2 * paddingY) / (maxVal - minVal || 1);
    const y = svgHeight - paddingY - (val - minVal) * scale;
    return { x, y };
  };

  const getPathData = (
    values: number[],
    maxVal: number,
    minVal: number
  ) => {
    if (values.length === 0) return '';
    return values
       .map((val, idx) => {
        const { x, y } = getCoordinates(val, idx, maxVal, minVal);
        return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');
  };

  // Generate paths for four curves
  const posPath = useMemo(() => {
    return getPathData(points.map((p) => p.pos), stats.posMax, stats.posMin);
  }, [points, stats]);

  const velPath = useMemo(() => {
    return getPathData(points.map((p) => p.vel), stats.velMax, stats.velMin);
  }, [points, stats]);

  const accPath = useMemo(() => {
    return getPathData(points.map((p) => p.acc), stats.accMax, stats.accMin);
  }, [points, stats]);

  const energyPath = useMemo(() => {
    return getPathData(points.map((p) => p.energy ?? 0), stats.energyMax, stats.energyMin);
  }, [points, stats]);

  // Handle mouse movement for unified cursor tracking across all three charts
  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement, MouseEvent>) => {
    if (!containerRef.current || points.length === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clientX = e.clientX - rect.left;

    // Map clientX back to index
    const chartWidth = svgWidth - paddingX - 10;
    const normX = (clientX - paddingX) / chartWidth;
    let idx = Math.round(normX * (points.length - 1));
    if (idx < 0) idx = 0;
    if (idx >= points.length) idx = points.length - 1;
    setHoverIndex(idx);
  };

  const handleMouseLeave = () => {
    setHoverIndex(null);
  };

  // Calculating math properties at hover
  const hoverData = hoverIndex !== null && points[hoverIndex] ? points[hoverIndex] : null;

  // Tangent line on POSITION graph
  const tangentLineProps = useMemo(() => {
    if (hoverIndex === null || !hoverData || points.length < 3) return null;
    
    const idx = hoverIndex;
    const { x: curX, y: curY } = getCoordinates(hoverData.pos, idx, stats.posMax, stats.posMin);

    // Dynamic tangent line: Using local velocity as slope dy/dx = v(t)
    // Scale slope from physical units (dy/dt) to graph pixel elements
    const scaleY = (svgHeight - 2 * paddingY) / (stats.posMax - stats.posMin || 1);
    
    // The slope of position graph in pixels/index is proportional to physical velocity
    const timePerIndex = points.length > 1 ? (points[points.length - 1].t - points[0].t) / (points.length - 1) : 0.016;
    const dy_dt = hoverData.vel; 
    const dy_dindex = dy_dt * timePerIndex;
    const pixelSlope = - dy_dindex * scaleY; // Invert matching SVG coordinate systems

    const lineLength = 55; 
    const x1 = curX - lineLength;
    const y1 = curY - lineLength * pixelSlope;
    const x2 = curX + lineLength;
    const y2 = curY + lineLength * pixelSlope;

    return { x1, y1, x2, y2, curX, curY, slopeVal: dy_dt };
  }, [hoverIndex, hoverData, points, stats]);

  // Integral Shaded Area path data under VELOCITY curve (from start 0 to hoverIndex)
  const integralAreaPath = useMemo(() => {
    if (hoverIndex === null || points.length === 0) return '';
    const slicePoints = points.slice(0, hoverIndex + 1);
    if (slicePoints.length === 0) return '';

    // Zero-line coordinate
    const zeroYCoord = getCoordinates(0, 0, stats.velMax, stats.velMin).y;

    const topPath = slicePoints
      .map((p, idx) => {
        const { x, y } = getCoordinates(p.vel, idx, stats.velMax, stats.velMin);
        return `L ${x.toFixed(1)} ${y.toFixed(1)}`;
      });

    const startX = getCoordinates(slicePoints[0].vel, 0, stats.velMax, stats.velMin).x;
    const endX = getCoordinates(slicePoints[slicePoints.length - 1].vel, hoverIndex, stats.velMax, stats.velMin).x;

    return `M ${startX.toFixed(1)} ${zeroYCoord.toFixed(1)} ${topPath.join(' ')} L ${endX.toFixed(1)} ${zeroYCoord.toFixed(1)} Z`;
  }, [hoverIndex, points, stats]);

  // Integral total calculation: sum v * dt
  const integralSum = useMemo(() => {
    if (hoverIndex === null || points.length === 0) return 0;
    let sum = 0;
    // Calculate simple Euler integration up to hover index
    for (let i = 1; i <= hoverIndex; i++) {
      const dt = points[i].t - points[i - 1].t;
      const vAvg = (points[i].vel + points[i - 1].vel) / 2;
      sum += vAvg * dt;
    }
    return sum;
  }, [hoverIndex, points]);

  // Helper render lines for zero values
  const getZeroLine = (maxVal: number, minVal: number) => {
    if (0 >= minVal && 0 <= maxVal) {
      const { y } = getCoordinates(0, 0, maxVal, minVal);
      return (
        <line
          x1={paddingX}
          y1={y}
          x2={svgWidth - 10}
          y2={y}
          stroke="#cbd5e1"
          strokeDasharray="3,3"
          strokeWidth={1}
        />
      );
    }
    return null;
  };

  const getEnergyRefLine = () => {
    if (points.length === 0) return null;
    const initialEnergy = points[0]?.energy ?? 0;
    if (initialEnergy >= stats.energyMin && initialEnergy <= stats.energyMax) {
      const { y } = getCoordinates(initialEnergy, 0, stats.energyMax, stats.energyMin);
      return (
        <g>
          <line
            x1={paddingX}
            y1={y}
            x2={svgWidth - 10}
            y2={y}
            stroke="#b45309"
            strokeDasharray="4,4"
            strokeWidth={1.2}
            strokeOpacity={0.65}
          />
          <text x={svgWidth - 115} y={y > 20 ? y - 4 : y + 10} fill="#b45309" className="text-[7.5px] font-mono font-bold select-none" opacity={0.85}>
            能量守恒线 {initialEnergy.toFixed(1)} J
          </text>
        </g>
      );
    }
    return null;
  };

  return (
    <div
      ref={containerRef}
      className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4 relative overflow-hidden"
    >
      <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-cyan-500/20 to-transparent"></div>
      
      <div className="flex flex-col md:flex-row md:items-center justify-between pb-3 border-b border-slate-100 gap-2">
        <div className="space-y-0.5">
          <h4 className="font-display font-bold text-slate-800 flex items-center gap-1.5 text-xs uppercase tracking-widest leading-none">
            <span className="w-2 h-2 rounded-full bg-cyan-500 animate-pulse"></span>
            微积分与能量状态示波器 (Calculus & Energy Oscillation Graphs)
          </h4>
          <p className="text-xs text-slate-500">
            在图表上滑动鼠标：观察位移导数（切线斜率）和速度积分（几何累积阴影面积）的同步反馈，对比机械能量耗散
          </p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <span className="flex items-center gap-1 text-[11px] text-cyan-600 font-mono font-semibold">
            <span className="h-1.5 w-1.5 bg-cyan-500 rounded-full"></span> 位移 x(t)
          </span>
          <span className="flex items-center gap-1 text-[11px] text-emerald-600 font-mono font-semibold">
            <span className="h-1.5 w-1.5 bg-emerald-500 rounded-full"></span> 速度 v(t)
          </span>
          <span className="flex items-center gap-1 text-[11px] text-orange-600 font-mono font-semibold">
            <span className="h-1.5 w-1.5 bg-orange-500 rounded-full"></span> 加速度 a(t)
          </span>
          <span className="flex items-center gap-1 text-[11px] text-violet-600 font-mono font-semibold">
            <span className="h-1.5 w-1.5 bg-violet-500 rounded-full"></span> 机械能 E(t)
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* === CHART 1: POSITION x(t) === */}
        <div className="bg-slate-50/70 border border-slate-200 p-3 rounded-xl relative group shadow-inner">
          <div className="absolute top-2 left-3 flex justify-between w-[92%] pointer-events-none">
            <span className="text-xs font-mono font-bold text-cyan-600 tracking-wider">
              位移 Position x(t)
            </span>
            <span className="text-[10px] font-mono text-slate-550 font-semibold whitespace-nowrap">
              值: {hoverData ? hoverData.pos.toFixed(2) : points[points.length - 1]?.pos.toFixed(2) || '0'} m
            </span>
          </div>

          <svg
            className="w-full h-28 overflow-visible select-none cursor-crosshair"
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            id="plot-position"
          >
            {getZeroLine(stats.posMax, stats.posMin)}

            {/* Path */}
            {posPath && (
              <path
                d={posPath}
                fill="none"
                stroke="#06b6d4"
                strokeWidth={2}
                className="transition-all duration-75"
              />
            )}

            {/* Left Y Axis Labels */}
            <text x={3} y={paddingY + 4} fill="#94a3b8" className="text-[9px] font-mono font-bold">
              {stats.posMax.toFixed(1)}
            </text>
            <text x={3} y={svgHeight - paddingY + 2} fill="#94a3b8" className="text-[9px] font-mono font-bold">
              {stats.posMin.toFixed(1)}
            </text>

            {/* Hover guideline */}
            {hoverIndex !== null && hoverData && (
              <>
                {/* Vertical Guideline */}
                <line
                  x1={getCoordinates(hoverData.pos, hoverIndex, stats.posMax, stats.posMin).x}
                  y1={0}
                  x2={getCoordinates(hoverData.pos, hoverIndex, stats.posMax, stats.posMin).x}
                  y2={svgHeight}
                  stroke="#cbd5e1"
                  strokeWidth={1}
                  strokeDasharray="4,4"
                />

                {/* Point dot */}
                <circle
                  cx={getCoordinates(hoverData.pos, hoverIndex, stats.posMax, stats.posMin).x}
                  cy={getCoordinates(hoverData.pos, hoverIndex, stats.posMax, stats.posMin).y}
                  r={4}
                  fill="#06b6d4"
                />

                {/* Dynamic Tangent Line */}
                {tangentLineProps && (
                  <>
                    <line
                      x1={tangentLineProps.x1}
                      y1={tangentLineProps.y1}
                      x2={tangentLineProps.x2}
                      y2={tangentLineProps.y2}
                      stroke="#f43f5e"
                      strokeWidth={1.8}
                      strokeDasharray="2,2"
                    />
                    <g
                      transform={`translate(${Math.max(45, tangentLineProps.curX - 40)}, ${Math.min(svgHeight - 14, Math.max(12, tangentLineProps.curY - 14))})`}
                    >
                      <rect
                        width={74}
                        height={12}
                        rx={2}
                        fill="#fff1f2"
                        stroke="#f43f5e"
                        strokeWidth={0.5}
                        fillOpacity={0.95}
                      />
                      <text x={3} y={9} fill="#e11d48" className="text-[8px] font-mono font-bold">
                        切线斜率: {tangentLineProps.slopeVal.toFixed(1)}
                      </text>
                    </g>
                  </>
                )}
              </>
            )}
          </svg>
          <div className="text-[9px] text-slate-500 font-mono text-center -mt-1 select-none font-medium">
            一阶导数 dx/dt = 瞬时速度 (斜率切线)
          </div>
        </div>

        {/* === CHART 2: VELOCITY v(t) === */}
        <div className="bg-slate-50/70 border border-slate-200 p-3 rounded-xl relative group shadow-inner">
          <div className="absolute top-2 left-3 flex justify-between w-[92%] pointer-events-none">
            <span className="text-xs font-mono font-bold text-emerald-600 tracking-wider">
              速度 Velocity v(t)
            </span>
            <span className="text-[10px] font-mono text-slate-550 font-semibold whitespace-nowrap">
              值: {hoverData ? hoverData.vel.toFixed(2) : points[points.length - 1]?.vel.toFixed(2) || '0'} m/s
            </span>
          </div>

          <svg
            className="w-full h-28 overflow-visible select-none cursor-crosshair"
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            id="plot-velocity"
          >
            {getZeroLine(stats.velMax, stats.velMin)}

            {/* Shaded Integral Area */}
            {hoverIndex !== null && integralAreaPath && (
              <path
                d={integralAreaPath}
                fill="#10b981"
                fillOpacity={0.12}
                className="transition-all duration-75"
              />
            )}

            {/* Path */}
            {velPath && (
              <path
                d={velPath}
                fill="none"
                stroke="#10b981"
                strokeWidth={2}
                className="transition-all duration-75"
              />
            )}

            {/* Left Y Axis Labels */}
            <text x={3} y={paddingY + 4} fill="#94a3b8" className="text-[9px] font-mono font-bold">
              {stats.velMax.toFixed(1)}
            </text>
            <text x={3} y={svgHeight - paddingY + 2} fill="#94a3b8" className="text-[9px] font-mono font-bold">
              {stats.velMin.toFixed(1)}
            </text>

            {/* Hover guideline */}
            {hoverIndex !== null && hoverData && (
              <>
                {/* Vertical Guideline */}
                <line
                  x1={getCoordinates(hoverData.vel, hoverIndex, stats.velMax, stats.velMin).x}
                  y1={0}
                  x2={getCoordinates(hoverData.vel, hoverIndex, stats.velMax, stats.velMin).x}
                  y2={svgHeight}
                  stroke="#cbd5e1"
                  strokeWidth={1}
                  strokeDasharray="4,4"
                />

                {/* Point dot */}
                <circle
                  cx={getCoordinates(hoverData.vel, hoverIndex, stats.velMax, stats.velMin).x}
                  cy={getCoordinates(hoverData.vel, hoverIndex, stats.velMax, stats.velMin).y}
                  r={4}
                  fill="#10b981"
                />

                {/* Text showing integral total */}
                <g
                  transform={`translate(${Math.max(45, getCoordinates(hoverData.vel, hoverIndex, stats.velMax, stats.velMin).x - 45)}, ${Math.min(svgHeight - 14, Math.max(12, getCoordinates(hoverData.vel, hoverIndex, stats.velMax, stats.velMin).y - 15))})`}
                >
                  <rect
                    width={90}
                    height={12}
                    rx={2}
                    fill="#ecfdf5"
                    stroke="#10b981"
                    strokeWidth={0.5}
                    fillOpacity={0.95}
                  />
                  <text x={3} y={9} fill="#047857" className="text-[8px] font-mono font-bold">
                    位置累变 ∫v dt = {integralSum.toFixed(2)} m
                  </text>
                </g>
              </>
            )}
          </svg>
          <div className="text-[9px] text-slate-500 font-mono text-center -mt-1 select-none font-medium">
            定积分 ∫ v dt = 对时间的面积位移变动
          </div>
        </div>

        {/* === CHART 3: ACCELERATION a(t) === */}
        <div className="bg-slate-50/70 border border-slate-200 p-3 rounded-xl relative group shadow-inner">
          <div className="absolute top-2 left-3 flex justify-between w-[92%] pointer-events-none">
            <span className="text-xs font-mono font-bold text-orange-600 tracking-wider">
              加速度 Accel a(t)
            </span>
            <span className="text-[10px] font-mono text-slate-550 font-semibold whitespace-nowrap">
              值: {hoverData ? hoverData.acc.toFixed(2) : points[points.length - 1]?.acc.toFixed(2) || '0'} m/s²
            </span>
          </div>

          <svg
            className="w-full h-28 overflow-visible select-none cursor-crosshair"
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            id="plot-acceleration"
          >
            {getZeroLine(stats.accMax, stats.accMin)}

            {/* Path */}
            {accPath && (
              <path
                d={accPath}
                fill="none"
                stroke="#f97316"
                strokeWidth={2}
                className="transition-all duration-75"
              />
            )}

            {/* Left Y Axis Labels */}
            <text x={3} y={paddingY + 4} fill="#94a3b8" className="text-[9px] font-mono font-bold">
              {stats.accMax.toFixed(1)}
            </text>
            <text x={3} y={svgHeight - paddingY + 2} fill="#94a3b8" className="text-[9px] font-mono font-bold">
              {stats.accMin.toFixed(1)}
            </text>

            {/* Hover guideline */}
            {hoverIndex !== null && hoverData && (
              <>
                <line
                  x1={getCoordinates(hoverData.acc, hoverIndex, stats.accMax, stats.accMin).x}
                  y1={0}
                  x2={getCoordinates(hoverData.acc, hoverIndex, stats.accMax, stats.accMin).x}
                  y2={svgHeight}
                  stroke="#cbd5e1"
                  strokeWidth={1}
                  strokeDasharray="4,4"
                />

                <circle
                  cx={getCoordinates(hoverData.acc, hoverIndex, stats.accMax, stats.accMin).x}
                  cy={getCoordinates(hoverData.acc, hoverIndex, stats.accMax, stats.accMin).y}
                  r={4}
                  fill="#f97316"
                />
              </>
            )}
          </svg>
          <div className="text-[9px] text-slate-500 font-mono text-center -mt-1 select-none font-medium">
            二阶时间导数 d²x/dt² = 瞬时加速度 (力平衡项)
          </div>
        </div>

        {/* === CHART 4: MECHANICAL ENERGY E(t) === */}
        <div className="bg-slate-50/70 border border-slate-200 p-3 rounded-xl relative group shadow-inner">
          <div className="absolute top-2 left-3 flex justify-between w-[92%] pointer-events-none">
            <span className="text-xs font-mono font-bold text-violet-600 tracking-wider">
              机械能 Energy E(t)
            </span>
            <span className="text-[10px] font-mono text-slate-550 font-semibold whitespace-nowrap">
              值: {hoverData ? (hoverData.energy ?? 0).toFixed(2) : (points[points.length - 1]?.energy ?? 0).toFixed(2)} J
            </span>
          </div>

          <svg
            className="w-full h-28 overflow-visible select-none cursor-crosshair"
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            id="plot-energy"
          >
            {getZeroLine(stats.energyMax, stats.energyMin)}
            {getEnergyRefLine()}

            {/* Path */}
            {energyPath && (
              <path
                d={energyPath}
                fill="none"
                stroke="#8b5cf6"
                strokeWidth={2}
                className="transition-all duration-75"
              />
            )}

            {/* Left Y Axis Labels */}
            <text x={3} y={paddingY + 4} fill="#94a3b8" className="text-[9px] font-mono font-bold">
              {stats.energyMax.toFixed(1)}
            </text>
            <text x={3} y={svgHeight - paddingY + 2} fill="#94a3b8" className="text-[9px] font-mono font-bold">
              {stats.energyMin.toFixed(1)}
            </text>

            {/* Hover guideline */}
            {hoverIndex !== null && hoverData && (
              <>
                <line
                  x1={getCoordinates(hoverData.energy ?? 0, hoverIndex, stats.energyMax, stats.energyMin).x}
                  y1={0}
                  x2={getCoordinates(hoverData.energy ?? 0, hoverIndex, stats.energyMax, stats.energyMin).x}
                  y2={svgHeight}
                  stroke="#cbd5e1"
                  strokeWidth={1}
                  strokeDasharray="4,4"
                />

                <circle
                  cx={getCoordinates(hoverData.energy ?? 0, hoverIndex, stats.energyMax, stats.energyMin).x}
                  cy={getCoordinates(hoverData.energy ?? 0, hoverIndex, stats.energyMax, stats.energyMin).y}
                  r={4}
                  fill="#8b5cf6"
                />
              </>
            )}
          </svg>
          <div className="text-[9px] text-slate-500 font-mono text-center -mt-1 select-none font-medium">
            能量守恒及耗散: E_k + E_p (在有阻力或阻尼时徐徐递减)
          </div>
        </div>
      </div>
    </div>
  );
}
