# 沉浸式英语听写与口语训练平台

基于 **React 19 + TypeScript + Tailwind CSS v4 + Hono + Cloudflare Workers + Cloudflare D1 (SQLite)** 构建的个人全栈英语学习工具，支持**本地一键启动测试**与**无缝部署到 Cloudflare**。

## 核心特性
- **暗黑沉浸式练句房**：
  - 5 大模式自由切换：`听写` / `盲听` / `跟打` / `拼图` / `口语`
  - 定制打字手感：逐词下划线输入、空格切词、Web Audio API 零延迟机械键盘哒哒声、不实时报错打断、回车统一校验（绿对红错）、连续 3 次出错展开完整句子并收录至错题本、全句拼对自动切换双视图并朗读、再按回车下一句
  - 语法结构视图 ↔ 单词视图一键切换（支持多角色语法标签、词性配色、单词点查浮窗收藏）
  - 内联口语评估（空格触发录音与逐词绿红打分、我的录音对比原音）
  - 快捷键拦截：`⌘+P` 播放语音、`⌘+A` 答案提示、`⌘+U` 收藏句子、`⌘+←/→` 切句
- **6 大浅色学习管理页面**：主页（热力图/趋势/打卡）、我的课程（含课程详情）、课程市场（含 AI 拆句建课）、错题本、背单词（闪卡 + 听写）、查单词
- **免费 AI 模型 + 自定义接入**：内置免 Key 智能解析、Cloudflare Workers AI、智谱 GLM-4-Flash、硅基流动、Google Gemini、Groq 及任意 OpenAI 兼容接口

## 本地一键启动
```bash
npm install
npm run dev
```
打开终端输出的本地地址（默认 `http://localhost:5173`）即可使用。本地首次启动会自动在 `.wrangler/state` 创建并初始化 D1 SQLite 数据库与 5 套精选内置课程。

## 部署到 Cloudflare
1. 登录 Cloudflare：`npx wrangler login`
2. 创建远程 D1 数据库：`npx wrangler d1 create juyou-db`
3. 将返回的 `database_id` 填入 `wrangler.jsonc`；如需免费开启 **Cloudflare Workers AI**（每天 10,000 Neurons 免外部 Key），取消 `wrangler.jsonc` 中 `"ai": { "binding": "AI" }` 注释。
4. 同步表结构并部署：
```bash
npm run db:migrate:remote
npm run deploy
```
（可选）如需给公网访问加个人口令保护，执行：`npx wrangler secret put ACCESS_PASSCODE`。
