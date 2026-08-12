import express from "express";
import path from "path";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Body parser
  app.use(express.json());

  // Initialize Gemini client (safe check if GEMINI_API_KEY is defined)
  const apiKey = process.env.GEMINI_API_KEY;
  let ai: GoogleGenAI | null = null;
  if (apiKey) {
    ai = new GoogleGenAI({
      apiKey: apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }

  // Health check endpoint
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", aiConfigured: !!apiKey });
  });

  // AI calculus physics tutor endpoint
  app.post("/api/gemini", async (req, res) => {
    try {
      if (!ai) {
        return res.status(400).json({ 
          error: "Gemini API key is not configured. Please check the Secrets panel in AI Studio Settings." 
        });
      }

      const { mode, params, telemetry } = req.body;

      const modeCNMap: Record<string, string> = {
        projectile: '抛体运动 (含二次非线性空气阻力)',
        spring: '弹簧简谐衰减振动 (经典胡克定律模型)',
        orbit: '行星运行轨道模拟 (万有引力与开普勒第二定律)',
        wave: '一维耦合弹性波动传播模型',
        damped: '受迫衰减简谐共振系统'
      };

      const prompt = `
作为专业的微积分物理学术导师，请根据仿真运动参数和瞬态遥测数据，为学生提供学术级精炼释疑：

【系统模式/主题】：${modeCNMap[mode] || mode}
【核心常数参数】：${JSON.stringify(params, null, 2)}
【瞬时遥测状态】：${JSON.stringify(telemetry, null, 2)}

请用逻辑严密、直奔核心的高清学博板书格式解答，且【字数必须严格克制在 1000 字以内】。结构如下：
1. **控制微分方程** (约 200 字)：给出 LaTeX 最根本的常微分方程 (ODE/PDE) 项的物理意义模型。
2. **瞬态动力微积分剖析** (约 400 字)：说明此时此刻物理量对时间的微分导数状态，或能量随时间的微商律 $dE/dt$。
3. **启发性微积分小思考** (1-2句话)：留下一道脑力运动推算思考题。

要求：行内公式用 $...$，独行公式用 $$...$$。直切主题，切勿啰嗦漫游，总字数必须严格控制在 1000 字以下。
`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          systemInstruction: "你是一位应用数学与理论物理教授。请用最优雅、简明且逻辑严密的中文进行学术释疑。你的首要原则是言简意赅、拒绝客套与多余寒暄，直接进入物理公式推演，并强制将回答的中文总字数控制在 1000 字以下。"
        }
      });

      res.json({ result: response.text });
    } catch (err: any) {
      console.error("Gemini API server side error:", err);
      res.status(500).json({ error: err.message || "Gemini execution failed" });
    }
  });

  // Serve static UI assets
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Express full-stack physics server running on host 0.0.0.0, port ${PORT}`);
  });
}

startServer();
