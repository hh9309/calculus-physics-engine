/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import { SimulationMode, PhysicsState } from '../types';
import { Brain, Sparkles, Loader2, BookOpen, AlertCircle, Send, Settings } from 'lucide-react';
import { AutoMathContainer } from './MathRenderer';

// Safe localStorage access helpers to handle iframe/sandbox environment restrictions gracefully
const safeGetItem = (key: string, defaultValue: string = ''): string => {
  try {
    return localStorage.getItem(key) || defaultValue;
  } catch (e) {
    console.warn('localStorage is blocked or unavailable:', e);
    return defaultValue;
  }
};

const safeSetItem = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch (e) {
    console.warn('localStorage setItem blocked or unavailable:', e);
  }
};

const safeRemoveItem = (key: string) => {
  try {
    localStorage.removeItem(key);
  } catch (e) {
    console.warn('localStorage removeItem blocked or unavailable:', e);
  }
};

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  timestamp: string;
  text: string;
}

interface AIAssistantProps {
  mode: SimulationMode;
  params: any;
  state: PhysicsState;
  className?: string;
}

export function AIAssistant({ mode, params, state, className = '' }: AIAssistantProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const chatEndRef = useRef<HTMLDivElement>(null);

  // State for AI Settings using safe storage helpers
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [apiKey, setApiKey] = useState<string>(() => safeGetItem('calc_ai_api_key'));
  const [provider, setProvider] = useState<'gemini' | 'deepseek'>(() => {
    const val = safeGetItem('calc_ai_provider');
    return (val === 'deepseek' || val === 'gemini') ? val : 'gemini';
  });
  const [selectedModel, setSelectedModel] = useState<string>(() => {
    const saved = safeGetItem('calc_ai_model', 'gemini-1.5-flash');
    if (saved === 'deepseek-reasoner') return 'deepseek-v4-pro';
    return saved;
  });
  const [customEndpoint, setCustomEndpoint] = useState<string>(() => {
    return safeGetItem('calc_ai_custom_endpoint');
  });
  const [showKey, setShowKey] = useState<boolean>(false);

  // Settings Handlers using safe storage helpers
  const handleSaveSettings = () => {
    safeSetItem('calc_ai_api_key', apiKey.trim());
    safeSetItem('calc_ai_provider', provider);
    safeSetItem('calc_ai_model', selectedModel);
    safeSetItem('calc_ai_custom_endpoint', customEndpoint.trim());
    setShowSettings(false);
  };

  const handleClearSettings = () => {
    setApiKey('');
    setProvider('gemini');
    setSelectedModel('gemini-1.5-flash');
    setCustomEndpoint('');
    safeRemoveItem('calc_ai_key');
    safeRemoveItem('calc_ai_api_key');
    safeRemoveItem('calc_ai_provider');
    safeRemoveItem('calc_ai_model');
    safeRemoveItem('calc_ai_custom_endpoint');
  };

  const activeParams = params[mode] || {};

  const getModeName = (m: SimulationMode) => {
    switch (m) {
      case 'projectile':
        return '含有二次非线性空气阻力的抛体运动';
      case 'spring':
        return '阻尼简谐振动经典动力学系统';
      case 'orbit':
        return '万有引力与开普勒椭圆轨道积分';
      case 'wave':
        return '弹性一维介质偏微分波动模型';
      case 'damped':
        return '受迫衰减简谐共振系统';
      default:
        return '';
    }
  };

  // Welcome message when the simulation mode changes (simplified and friendly)
  useEffect(() => {
    const welcomeMsg = `**您好！** 我是您的 **AI 微积分导师**。
    
当前正在解析：**${getModeName(mode)}**。

您可以随意调节运动参数，我将捕捉瞬态的物理数值指标，并实时分析其微积分规律与能量状态。请在下方输入框中向我提问有关本物理过程的微积分推导或学术疑问！`;

    setMessages([
      {
        id: 'welcome',
        role: 'assistant',
        timestamp: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
        text: welcomeMsg
      }
    ]);
    setError('');
  }, [mode]);

  // Scroll to bottom helper
  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, loading]);

  // Formulate momentary telemetry data based on current system state
  const getTelemetryData = () => {
    const vel = Math.sqrt(state.vx ** 2 + state.vy ** 2);
    const acc = Math.sqrt(state.ax ** 2 + state.ay ** 2);
    
    switch (mode) {
      case 'projectile':
        return {
          "时间 t (秒)": state.t.toFixed(2),
          "高度 h (米, 对应 y)": state.y.toFixed(2),
          "水平位移 d (米, 对应 x-40)": (state.x - 40).toFixed(2),
          "速度大小 v (米/秒)": vel.toFixed(2),
          "加速度大小 a (米/秒²)": acc.toFixed(2),
          "动能 (焦耳, 估计)": (0.5 * (activeParams.mass || 1.0) * vel ** 2).toFixed(1),
          "重力势能 (焦耳, 估计)": ((activeParams.mass || 1.0) * (activeParams.g || 9.8) * state.y).toFixed(1)
        };
      case 'spring': {
        const potential = 0.5 * (activeParams.k || 18) * state.x ** 2;
        const kinetic = 0.5 * (activeParams.m || 1.2) * state.vx ** 2;
        return {
          "时间 t (秒)": state.t.toFixed(2),
          "位移 x (米)": state.x.toFixed(2),
          "速度 dx/dt (米/秒)": state.vx.toFixed(2),
          "加速度 d²x/dt² (米/秒²)": state.ax.toFixed(2),
          "弹性势能 (焦耳)": potential.toFixed(1),
          "动能 (焦耳)": kinetic.toFixed(1),
          "总机械能 E (焦耳)": (potential + kinetic).toFixed(1)
        };
      }
      case 'orbit': {
        const r = Math.sqrt(state.x ** 2 + state.y ** 2);
        const pe = -(activeParams.G || 1) * (activeParams.M || 20000) * (activeParams.m || 5) / r;
        const ke = 0.5 * (activeParams.m || 5) * vel ** 2;
        return {
          "时间 t (秒)": state.t.toFixed(2),
          "矢径尺度 r (米)": r.toFixed(2),
          "极角 θ (弧度估值)": Math.atan2(state.y, state.x).toFixed(2),
          "轨道速度 v (米/秒)": vel.toFixed(2),
          "向心加速度 a (米/秒²)": acc.toFixed(2),
          "引力势能 (J)": pe.toFixed(1),
          "动能 (J)": ke.toFixed(1),
          "总束缚轨道能量 E (J)": (pe + ke).toFixed(1)
        };
      }
      case 'wave':
        return {
          "时间 t (秒)": state.t.toFixed(2),
          "驱动类型": activeParams.driverType,
          "核心驱动频率": (activeParams.frequency || 1.0).toFixed(1),
          "时间振动幅度": (activeParams.amplitude || 5).toFixed(1),
          "弦长空间离散点 (dx)": (state.waveY ? state.waveY.length : 60).toString(),
          "弦中点位移 y_mid (分米)": (state.waveY ? state.waveY[30] * 10 : 0).toFixed(1),
          "弦中点速度 vy_mid (分米/秒)": (state.waveVY ? state.waveVY[30] * 10 : 0).toFixed(1)
        };
      case 'damped': {
        const springsE = 0.5 * (activeParams.k || 20) * state.x ** 2;
        const kineticE = 0.5 * (activeParams.m || 1.2) * state.vx ** 2;
        return {
          "时间 t (秒)": state.t.toFixed(2),
          "位移 x (米)": state.x.toFixed(2),
          "瞬时速度 v (米/秒)": state.vx.toFixed(2),
          "驱动外力 F_drive (牛顿)": (activeParams.f0 * Math.sin(activeParams.omega * state.t)).toFixed(2),
          "粘性阻尼阻力 f_damping (N)": (-activeParams.c * state.vx).toFixed(2),
          "瞬时动能 (焦耳)": kineticE.toFixed(1),
          "瞬时势能 (焦耳)": springsE.toFixed(1)
        };
      }
      default:
        return {};
    }
  };

  const handleAskAI = async (customQuestion?: string) => {
    const questionText = customQuestion || inputText;
    if (!questionText.trim()) return;

    setLoading(true);
    setError('');

    // Append user's question to the logs
    const userMsgId = Date.now().toString();
    const userMsg: ChatMessage = {
      id: userMsgId,
      role: 'user',
      timestamp: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
      text: questionText.trim()
    };

    setMessages(prev => [...prev, userMsg]);
    setInputText('');

    try {
      const telemetry = getTelemetryData();
      
      // Optimized concise prompt design with word constraint < 1000 chars
      const promptText = `
作为专业的微积分物理学术导师，请根据仿真运动参数和瞬态遥测数据，为学生提供学术级精炼释疑：

【系统模式/主题】：${getModeName(mode)}
【核心常数参数】：${JSON.stringify(activeParams, null, 2)}
【瞬时遥测状态】：${JSON.stringify(telemetry, null, 2)}
【学生提问阻碍】："${questionText.trim()}"

请用逻辑严密、直奔核心的高清板书格式回答，且【字数必须严格克制在 1000 字以内】。内容划分：
1. **控制微分方程** (约 200 字)：给出 LaTeX 形式最底层的常/偏微分方程 (ODE/PDE) 及其项的物理内涵。
2. **瞬态动力微积分剖析** (约 400 字)：结合具体遥测数值，精读瞬间某物理量对时间/空间的微分/导数，或能量时微商 $dE/dt$（透视能量变化与经典动力学守恒/非保守力耗散）。
3. **启发性微积分小思考** (仅需1-2句话)：留下一道结合现有数值的精巧微积分求导或积分推演思考题。

要求公式行内用 $...$，独行用 $$...$$。切忌废话，直接展现深邃的数理逻辑，篇幅高度精炼，严格控制在 1000 字以内。
`;

      const systemInstruction = "你是一位应用数学与理论物理教授。请用最优雅、简明且逻辑严密的中文进行学术释疑。你的首要原则是言简意赅、拒绝客套与多余寒暄，直接进入干货公式推演和核心原理解析，并强制将回答的中文总字数限制在 1000 字以内。";

      let responseText = '';

      if (apiKey.trim()) {
        const key = apiKey.trim();
        // Client-side execution mode (Perfect for GitHub Pages static site)
        if (provider === 'gemini') {
          const baseUrl = customEndpoint.trim() || 'https://generativelanguage.googleapis.com';
          const url = `${baseUrl}/v1beta/models/${selectedModel}:generateContent?key=${key}`;
          
          const payload = {
            contents: [
              {
                parts: [
                  {
                    text: promptText
                  }
                ]
              }
            ],
            systemInstruction: {
              parts: [
                {
                  text: systemInstruction
                }
              ]
            }
          };

          const res = await fetch(url, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(payload)
          });

          if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            throw new Error(errData.error?.message || `Google Gemini API 响应异常 (HTTP 状态码 ${res.status})。请检查 API Key 是否有效或模型名称。`);
          }

          const data = await res.json();
          responseText = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
          if (!responseText) {
            throw new Error('未能在 Gemini 响应包中提取到文本内容，请确认密钥无误且支持该模型。');
          }
        } else {
          // Client-side DeepSeek API logic (compatible with OpenAI format)
          const baseUrl = customEndpoint.trim() || 'https://api.deepseek.com';
          const url = baseUrl.endsWith('/chat/completions') ? baseUrl : `${baseUrl}/chat/completions`;
          
          const payload = {
            model: selectedModel,
            messages: [
              {
                role: 'system',
                content: systemInstruction
              },
              {
                role: 'user',
                content: promptText
              }
            ],
            temperature: 0.2
          };

          const res = await fetch(url, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${key}`
            },
            body: JSON.stringify(payload)
          });

          if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            throw new Error(errData.error?.message || `DeepSeek API 响应异常 (HTTP 状态码 ${res.status})。请验证 API Key 或其余额及网络。`);
          }

          const data = await res.json();
          responseText = data.choices?.[0]?.message?.content || '';
          const reasoning = data.choices?.[0]?.message?.reasoning_content;
          
          if (reasoning) {
            responseText = `> **思考过程 (DeepSeek):**\n> ${reasoning.split('\n').join('\n> ')}\n\n${responseText}`;
          }

          if (!responseText) {
            throw new Error('未能在 DeepSeek 响应包中提取到内容。');
          }
        }
      } else {
        // Fallback to local server API endpoint in workspace preview
        const bodyPayload = {
          mode,
          params: activeParams,
          telemetry: {
            ...telemetry,
            "学生追问 (Student Follow-up Custom Question)": questionText.trim()
          }
        };

        const res = await fetch("/api/gemini", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(bodyPayload)
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || `本地服务器请求失效 (HTTP ${res.status})。本应用要部署至 GitHub Pages，请务必点击右上角 ⚙️ 齿轮配置您自己的 API Key！`);
        }

        const data = await res.json();
        responseText = data.result || '';
      }
      
      const assistantMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        timestamp: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
        text: responseText || 'AI 导师未返回有效微积分计算，请重试。'
      };

      setMessages(prev => [...prev, assistantMsg]);
    } catch (err: any) {
      console.error(err);
      setError(err.message || '网络连接异常，无法连通 AI 学术服务器。请在设置中配置有效密钥。');
    } finally {
      setLoading(false);
    }
  };

  const presetQuestions = [
    {
      label: '📖 控制微积分方程解析',
      q: '我想看该物理系统最根本的常微分/偏微分控制方程推导过程及各项的物理实质'
    },
    {
      label: '📉 能量随时间微商 dE/dt',
      q: '分析本系统的状态自变量导数如何耦合，以及机械能随时间的微商 dE/dt 解析表达，验证能量守恒或耗散规律'
    },
    {
      label: '💡 设计极限思考实验',
      q: '结合当前的滑动控制参数，为我设计一个通过微积分极限或极值模型求解的拓展前沿思考实验'
    }
  ];

  return (
    <div className={`bg-white border border-slate-200 rounded-xl p-5 shadow-sm flex flex-col justify-between ${className}`}>
      {/* Banner */}
      <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4 shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-cyan-50 flex items-center justify-center text-cyan-600 border border-cyan-100">
            <Brain size={18} className="animate-pulse" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-1.5 leading-none">
              AI 微积分导师
              <Sparkles size={13} className="text-cyan-500 fill-cyan-400" />
            </h3>
            <p className="text-[9px] text-slate-500 font-mono uppercase tracking-wider mt-1">
              Real-time AI Calculus Tutor
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] bg-cyan-50 border border-cyan-100 text-cyan-700 px-2 py-0.5 rounded font-bold font-mono shrink-0 uppercase">
            {apiKey.trim() ? (provider === 'gemini' ? `GEMINI` : `DEEPSEEK`) : `LOCAL`}
          </span>
          <button
            type="button"
            onClick={() => setShowSettings(!showSettings)}
            title="设置大模型接口"
            className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-500 hover:text-cyan-600 transition cursor-pointer active:scale-95"
          >
            <Settings size={15} className={`${showSettings ? 'rotate-45 text-cyan-500' : ''} transition-transform duration-300`} />
          </button>
        </div>
      </div>

      {/* Model Settings Card */}
      {showSettings && (
        <div className="bg-slate-50 border border-slate-250 rounded-xl p-4 mb-4 text-xs animate-fadeIn space-y-3 shadow-md">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <span className="font-bold text-slate-800 flex items-center gap-1.5">
              <Settings size={14} className="text-cyan-600" />
              大模型接口设置 (Settings)
            </span>
            <button 
              type="button" 
              onClick={() => setShowSettings(false)}
              className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              关闭
            </button>
          </div>
          
          <div className="space-y-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                1. 手工输入 API Key <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type={showKey ? "text" : "password"}
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder={provider === 'gemini' ? "请输入 AI Studio 或是 Gemini 密钥..." : "请输入 DeepSeek 密钥 (sk-...)"}
                  className="w-full bg-white border border-slate-200 focus:border-cyan-500 rounded-md px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none font-mono shadow-xs"
                />
                <button
                  type="button"
                  onClick={() => setShowKey(!showKey)}
                  className="absolute right-2.5 top-2.5 text-[10px] font-bold text-slate-400 hover:text-slate-600 uppercase"
                >
                  {showKey ? "隐藏" : "显示"}
                </button>
              </div>
              <p className="text-[10px] text-slate-450 mt-1">
                ※ 部署在 GitHub Pages 后，请求由您的浏览器安全发出，不经过任何中转后端
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  2. 选择大模型供应商
                </label>
                <select
                  value={provider}
                  onChange={(e) => {
                    const val = e.target.value as 'gemini' | 'deepseek';
                    setProvider(val);
                    if (val === 'gemini') {
                      setSelectedModel('gemini-1.5-flash');
                    } else {
                      setSelectedModel('deepseek-v4-pro');
                    }
                  }}
                  className="w-full bg-white border border-slate-200 rounded-md px-2 py-1.5 text-xs text-slate-700"
                >
                  <option value="gemini">Google Gemini</option>
                  <option value="deepseek">DeepSeek Official</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  3. 选择大模型版本
                </label>
                <select
                  value={selectedModel}
                  onChange={(e) => setSelectedModel(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-md px-2 py-1.5 text-xs text-slate-700 font-mono"
                >
                  {provider === 'gemini' ? (
                    <>
                      <option value="gemini-1.5-flash">gemini-1.5-flash (极速)</option>
                      <option value="gemini-2.5-flash">gemini-2.5-flash (推荐)</option>
                      <option value="gemini-1.5-pro">gemini-1.5-pro (卓越)</option>
                    </>
                  ) : (
                    <>
                      <option value="deepseek-v4-pro">deepseek-v4-pro (DeepSeek V4 Pro)</option>
                      <option value="deepseek-chat">deepseek-chat (V3 聊天)</option>
                    </>
                  )}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                自定义 API 代理路径 (可选)
              </label>
              <input
                type="text"
                value={customEndpoint}
                onChange={(e) => setCustomEndpoint(e.target.value)}
                placeholder={provider === 'gemini' ? "https://generativelanguage.googleapis.com" : "https://api.deepseek.com"}
                className="w-full bg-white border border-slate-200 rounded-md px-2.5 py-1 text-[10px] text-slate-600 focus:outline-none focus:border-cyan-500 font-mono shadow-xs"
              />
              <p className="text-[9px] text-slate-400 mt-1">
                留空则默认直连官方 API。若使用中转代理请填入其 base 地址。
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-1 border-t border-slate-150-100">
              <button
                type="button"
                onClick={handleClearSettings}
                className="px-3 py-1.5 text-[11px] text-rose-600 hover:bg-rose-50 border border-transparent rounded-md cursor-pointer transition font-medium"
              >
                清空设置
              </button>
              <button
                type="button"
                onClick={handleSaveSettings}
                className="px-4 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded-md text-[11px] font-bold cursor-pointer transition shadow-xs"
              >
                确认大模型设置
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GitHub Pages API Key configuration requirement warning */}
      {!apiKey.trim() && (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-3 mb-4 text-xs flex items-start gap-2 animate-fadeIn">
          <AlertCircle size={15} className="text-amber-600 mt-0.5 shrink-0" />
          <div className="space-y-1">
            <p className="font-bold text-[11px]">本应用将部署至 GitHub Pages (纯浏览器静态使用)</p>
            <p className="text-[10px] leading-relaxed text-slate-600">
              为使 AI 微积分导师能够正常运行，请手工输入您的 API 密钥。点击右上角 <strong>⚙️ 图标</strong> 立即进行设置！
            </p>
          </div>
        </div>
      )}

      {/* Scrollable Chat Area */}
      <div className="flex-1 min-h-[320px] xl:min-h-[220px] max-h-[460px] overflow-y-auto border border-slate-100 rounded-xl bg-slate-50/50 p-4 space-y-4 shadow-inner mb-4 scrollbar-thin">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'} gap-1`}
          >
            {/* Sender identity */}
            <div className="flex items-center gap-1.5 text-[9px] text-slate-400 font-mono">
              <span className="font-semibold">
                {msg.role === 'user' ? '学生 (Student)' : '学术导师 (Professor)'}
              </span>
              <span>•</span>
              <span>{msg.timestamp}</span>
            </div>

            {/* Bubble */}
            <div
              key={msg.text}
              className={`max-w-[90%] rounded-2xl px-4 py-3 text-xs leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-slate-850 text-white bg-slate-800 shadow-sm rounded-tr-none'
                  : 'bg-white border border-slate-200/85 text-slate-700 shadow-xs rounded-tl-none md:max-w-[85%]'
              }`}
            >
              <AutoMathContainer>
                <ReactMarkdown>{msg.text}</ReactMarkdown>
              </AutoMathContainer>
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex flex-col items-start gap-1">
            <div className="flex items-center gap-1.5 text-[9px] text-slate-400 font-mono">
              <span className="font-semibold">学术导师 (Professor)</span>
              <span>正在推导模型...</span>
            </div>
            <div className="bg-slate-50 border border-slate-200/50 text-slate-500 rounded-2xl rounded-tl-none px-4 py-3 flex items-center gap-2 text-xs shadow-xs">
              <Loader2 size={13} className="animate-spin text-cyan-600" />
              <span>正在针对当前遥测参数解算并验证微积分模型，请稍候...</span>
            </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      {/* Bottom control buttons & Preset suggestions */}
      <div className="space-y-4 shrink-0">
        {/* Error display */}
        {error && (
          <div className="p-3 bg-rose-50 border border-rose-100 text-rose-700 rounded-lg flex items-start gap-2 text-xs animate-fadeIn">
            <AlertCircle size={14} className="mt-0.5 shrink-0" />
            <div className="space-y-1">
              <span className="font-bold">推演异常：</span>
              <p className="leading-relaxed text-[11px]">{error}</p>
            </div>
          </div>
        )}

        {/* Quick Question Buttons */}
        <div className="space-y-1.5">
          <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400 font-mono">
            💡 快捷学术追问 suggestions
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            {presetQuestions.map((item, idx) => (
              <button
                key={idx}
                disabled={loading}
                onClick={() => handleAskAI(item.q)}
                className="text-left py-2 px-3 bg-slate-50/80 hover:bg-slate-100 border border-slate-150 hover:border-slate-300 transition text-[11px] text-slate-700 rounded-lg font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-50 truncate"
                title={item.q}
              >
                <BookOpen size={11} className="text-cyan-600 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Dynamic dialogue input box */}
        <div className="space-y-2 border-t border-slate-100 pt-3">
          <div className="flex gap-2">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !loading) {
                  handleAskAI();
                }
              }}
              placeholder="向学术导师请教任何微积分与物理动力学疑问..."
              className="flex-1 bg-slate-50 border border-slate-200 focus:bg-white focus:border-cyan-500 rounded-lg px-3.5 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none transition-all shadow-inner"
              disabled={loading}
            />
            <button
              onClick={() => handleAskAI()}
              disabled={loading || !inputText.trim()}
              className="bg-cyan-600 hover:bg-cyan-500 disabled:bg-slate-200 text-white disabled:text-slate-400 px-4 py-2 rounded-lg font-semibold text-xs transition duration-150 flex items-center gap-1.5 cursor-pointer shadow-sm"
            >
              <Send size={13} />
              <span>发送</span>
            </button>
          </div>

          {/* Assistant Footnote Toolbar */}
          <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
            <div className="flex items-center gap-2">
              <button
                onClick={() => handleAskAI("请深度汇总推演本系统当前的微积分全景力学形态")}
                disabled={loading}
                className="hover:text-cyan-600 underline font-medium cursor-pointer disabled:opacity-50 text-[10px]"
              >
                🌌 一键深度报告
              </button>
              <span className="text-slate-300">|</span>
              <button
                onClick={() => {
                  setMessages([
                    {
                      id: 'welcome',
                      role: 'assistant',
                      timestamp: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
                      text: `我已经为您清空了当前的黑板笔记。我们当前正在解析：**${getModeName(mode)}**。请提出您的数学或物理学术疑问并点击发送。`
                    }
                  ]);
                  setError('');
                }}
                className="hover:text-rose-500 underline font-medium cursor-pointer text-[10px]"
              >
                🧹 清处黑板
              </button>
            </div>
            <span className="font-mono text-[9px] text-slate-400">
              *支持 LaTeX 公式渲染与高精度瞬时微商计算*
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
