# ENENLISH · 全栈沉浸式英语听说读写训练平台

基于 **React 19 + TypeScript + Tailwind CSS v4 + Hono + Cloudflare Workers + Cloudflare D1 (SQLite) + Cloudflare R2** 构建的个人全栈英语学习平台，支持**本地一键开发运行**与**手动安全发版至 Cloudflare**。

---

## 核心功能亮点

### 1. 六大沉浸式学习 Room（全站深海蓝黑 / 浅色双主题无缝同步）
- **练句房（句子课 · 5 合 1 学习模式）**：支持 `听写` / `盲听` / `跟打` / `拼图` / `口语` 一键切换；逐词下划线输入、空格切词、Web Audio 零延迟 7 种机械轴键盘音效、回车统一校验、连续 3 次出错自动收入错题本、全句拼对切换「语法结构视图 ↔ 单词词性视图」并自动朗读、内联跟读打分与词典点查浮窗。
- **精听精读房（文章课）**：支持 `听力` / `阅读` 双模式与 5 题英文理解测验；`0.75x–1.30x` 0.01 步进连续倍速滑块、1:1 自然同步的「逐词滚动高亮」开关、首句后台预合成与 Loading 状态提示、自动区分统计阅读与听力时长。
- **口语对话房（AI 实景对话）**：微信/WhatsApp 风格左右气泡，支持语音转写与中英混输自动提词解释；助教最小化红框圈错（无删除线）、零问题自动隐藏加错题按钮、1:1 匹配话题的 Tip 与参考答案、一键「结束并保存对话」生成总结并整场归档至错题本。
- **语法辨析与图文攻略房**：易混词与形近词双模式（`填空` / `阅读`）+ 富文本图文攻略精读。
- **背单词房**：内置 **15 本权威词书**（含 `NGSL-Spoken-721 个核心口语词`、`NGSL 核心总表（2,809 词）`、`牛津 3000 核心词`、COCA 日常高频 3000 分级与四六级/专四全套，100% 覆盖英美音标）+ 个人收藏生词本，支持自定义每日计划、SM-2 复习调度与连击统计。
- **专注挂机提醒**：在练习 Room 中超过设定无操作时长自动弹出提醒并暂停计时，防止学习时长失真。

### 2. 学习数据看板与多维管理
- **主页学习概览**：今日/累计指标、按月 6 折线「练习趋势」图（句子 / 单词 / 语法 / 阅读 / 听力 / 口语，支持独立开关图例）、按月学习日历打卡。
- **统一课程中心（我的课程 & 课程市场）**：内置 16 门全类型课程（含 996 句场景口语、`地道口语与聊天短语 500 组`、精听文选、AI 口语对话与易混词专题），支持 4 维度多选筛选与 AI 一键扩充章节 / 拆句建课。
- **错题本**：整合句子错题、收藏句子、语法错题与完整口语对话回放存档。

### 3. 发音声源（可拖动排序链路 + 严格无兜底开关）与安全隔离的 AI 引擎
- **ENEN 双口音克隆男声（`ENEN · 美式男声` / `ENEN · 英式男声`）可拖动排序链路**：
  - 播放前先查浏览器本地 **SHA-256 IndexedDB 缓存（0ms）**；
  - 未命中时，严格按用户在「设置 → 发音声源」中**拖动排序**并开启的顺序依次执行：
    1. **☁️ Cloudflare R2 缓存（`enenlish-tts`）**：手机/电脑共享已读句子，~50ms 秒播，写入严格封顶 **9.5 GB 安全红线**（预留 0.5 GB 防超额）；
    2. **🌐 远端 ENEN TTS（Colab / 云端隧道）**：支持 OpenAI 兼容 `/v1/audio/speech` 或 `/api/synthesize`，手机/外网未命中 R2 时自动调用并懒回写 R2；
    3. **💻 本地 Mac ENEN TTS（`127.0.0.1:8765`）**：直连本机 Apple Silicon MLX 服务实时合成，开启 R2 时自动同步备份到云端。
- **严格声源开关（`允许兜底音源切换`，默认关闭）**：
  - **关闭（默认）**：无论加载慢或请求失败，都绝不偷偷切换成浏览器/其他声源，失败时会在底部弹出明确错误原因与快捷设置入口；
  - **开启**：遇到不可用时平滑切换兜底声源，并在底部弹窗明确告知本次实际播放的音源。
- **按服务商独立隔离 + 静态加密 + 只写不回显的 AI 配置**：
  - 支持内置免 Key、智谱、硅基流动、Google Gemini、Groq Cloud 及任意 OpenAI 兼容接口；
  - 各服务商的 `API Key` / `Base URL` / `Model` 独立分槽存储，保存配置与测试连接严格分离；
  - 后端使用 Web Crypto **AES-256-GCM**（由 `SETTINGS_ENCRYPTION_KEY` 派生）加密落库，向前端仅返回掩码（如 `gsk_••••abcd`），绝不回传明文 Key。

---

## 本地一键启动

> 要求：**Node.js >= 22.12**（Wrangler 4 依赖）

```bash
npm install
npm run dev
```

打开终端输出的本地地址（默认 `http://localhost:5173`）即可使用。首次启动会自动在 `.wrangler/state`（已加入 `.gitignore`）初始化本地 D1 SQLite 数据库与全部内置课程。

### 接入本地 Mac ENEN 双口音 TTS
在项目根目录另开一个终端运行：
```bash
# 可通过 VOICE_TTS_DIR 指定 voiceTTS 目录，默认为 ../voiceTTS
npm run tts:local
```
服务默认监听 `http://127.0.0.1:8765`。打开网页「设置 → 发音声源」，在本地地址栏点击「检测连接」变绿后即可实时合成，并自动缓存至浏览器 IndexedDB 与（开启时）Cloudflare R2。

### 接入手机 / 外网免费远端 ENEN TTS（Google Colab / 云端隧道）
1. 在 Colab GPU 或云主机启动兼容 `GET /health` + `POST /v1/audio/speech`（或 `/api/synthesize`）的 ENEN TTS 服务并开启 HTTPS 公网隧道；
2. 打开网页「设置 → 发音声源」，填入「远端 ENEN TTS 地址」与可选 Bearer Token，先点「保存远端配置」，再点「测试远端连接」；
3. 拖动链路卡片自定义 `R2 / 远端 / 本地` 执行顺序即可（后续已读句子直接命中 R2，关闭 Colab 也能免费秒播）。

---

## 手动部署到 Cloudflare（Workers + D1 + R2）

项目**不开启**自动 CI/CD 推送，全部发版与迁移均由可复用的手动脚本安全控制：

### 1. 首次初始化云端资源
```bash
npx wrangler login
npx wrangler d1 create enenlish-db          # 将返回的 database_id 填入 wrangler.jsonc
npx wrangler r2 bucket create enenlish-tts  # 需先在 Cloudflare 控制台免费开通 R2
```

### 2. 一键安全校验并手动发版
```bash
# 仅做安全体检（零密钥扫描 + R2 9.5 GB 红线检查 + typecheck + build，不上云）：
bash scripts/deploy.sh --check-only

# 正式发版（自动通过全部安全检查 -> 远程 D1 迁移 -> 部署 Worker）：
npm run deploy:release
```

### 3. 配置线上安全 Secrets（强烈推荐）
```bash
# 1) 个人访问口令（打开公网链接需先解锁）
npx wrangler secret put ACCESS_PASSCODE

# 2) 数据库 API Key 静态加密主密钥（建议 32+ 位随机字符串，用于 AES-256-GCM 加密 D1 中的全部 Key）
npx wrangler secret put SETTINGS_ENCRYPTION_KEY
```

### 4. 可选：一次性迁移本地学习进度到线上 D1（自动剥离全部 API Key）
```bash
# 先预览导出明细（自动脱敏 + 正则复扫确认 0 条密钥残留）
npm run db:migrate:progress

# 确认无误后导入线上 enenlish-db
npm run db:migrate:progress -- --apply
```

### 5. 独立 R2 9.5 GB 容量体检（可随时复用）
```bash
# 本地状态检查，或传入 CLOUDFLARE_ACCOUNT_ID + CLOUDFLARE_API_TOKEN 查询线上实时用量：
npm run r2:check

# 批量上传前预检（若累计超过 9.5 GB 会自动熔断退出码 2）：
node scripts/check-r2-quota.mjs --pending-dir ./audio-batch
```

---

## 隐私与密钥安全说明

- **本地数据与 API Key 不会随代码上传**：`.gitignore` 已严格排除 `.wrangler/`、`.env*`、`.dev.vars*` 与 `dist/`；发版脚本内置源码密钥与绝对路径扫描门禁。
- **只写不回显 + AES-256-GCM 静态加密**：配置 `SETTINGS_ENCRYPTION_KEY` 后，所有 AI Key 与远端 TTS Token 均加密存入私有 D1，前端只看到脱敏掩码。
- **公网隔离**：配置 `ACCESS_PASSCODE` 后，所有 `/api/*` 请求均通过常量时间比对校验，拦截未授权访问。
