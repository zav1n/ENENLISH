#!/usr/bin/env bash
# ==============================================================================
# ENENLISH 手动发版脚本（不触发任何自动 CI/CD，由你或 AI 按需手动执行）
#
# 用法：
#   bash scripts/deploy.sh              # 完整校验 + 远程 D1 迁移 + Cloudflare 部署
#   bash scripts/deploy.sh --check-only # 仅做安全检查、R2 9.5 GB 体检与前后端构建（不发版）
# ==============================================================================
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

CHECK_ONLY=0
if [[ "${1:-}" == "--check-only" ]]; then
  CHECK_ONLY=1
fi

# 1. 自动确保 Node >= 22.12（Wrangler 4 必需）
node_major() {
  node -p "process.versions.node.split('.')[0]" 2>/dev/null || echo "0"
}

if [[ "$(node_major)" -lt 22 ]]; then
  for cand in "$HOME"/.nvm/versions/node/v22*/bin; do
    if [[ -d "$cand" ]]; then
      export PATH="$cand:$PATH"
      break
    fi
  done
fi

NODE_VER="$(node -v 2>/dev/null || echo 'none')"
if [[ "$(node_major)" -lt 22 ]]; then
  echo "❌ 当前 Node 版本为 $NODE_VER，Cloudflare Wrangler 4 要求 Node >= 22.12。"
  echo "   请先切换 Node 22 后再执行本脚本。"
  exit 1
fi
echo "✅ [1/6] Node 环境检查通过: $NODE_VER"

# 2. 代码仓库零密钥 / 零个人路径安全扫描
echo "🔍 [2/6] 执行源码密钥与敏感路径安全扫描..."
if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  KEY_LEAKS="$(git grep -lE 'gsk_[A-Za-z0-9]{12,}|AIza[A-Za-z0-9_-]{20,}|AQ\.[A-Za-z0-9._-]{20,}|sk-(proj|live|ant|or)-[A-Za-z0-9_-]{16,}|sk-[A-Za-z0-9]{32,}' -- ':!*.lock' ':!package-lock.json' ':!scripts/deploy.sh' ':!scripts/migrate-local-progress-to-remote.mjs' || true)"
  PATH_LEAKS="$(git grep -lE '/Users/[A-Za-z0-9._-]+/' -- 'src' 'worker' 'scripts' 'wrangler.jsonc' 'package.json' 'README.md' ':!scripts/deploy.sh' || true)"
  if [[ -n "$KEY_LEAKS" || -n "$PATH_LEAKS" ]]; then
    echo "❌ 检测到疑似明文 API Key 或本机绝对路径，已中止发版："
    [[ -n "$KEY_LEAKS" ]] && echo "  [疑似密钥] $KEY_LEAKS"
    [[ -n "$PATH_LEAKS" ]] && echo "  [本机路径] $PATH_LEAKS"
    exit 1
  fi
fi
echo "✅ [2/6] 零明文密钥 / 零本机绝对路径扫描通过"

# 3. Cloudflare R2 9.5 GB 硬红线体检
echo "🔍 [3/6] 执行 Cloudflare R2 9.5 GB 容量安全体检..."
node scripts/check-r2-quota.mjs

# 4. TypeScript 校验 + Vite 生产构建
echo "🔨 [4/6] 执行类型检查与前后端生产构建..."
npm run typecheck
npm run build
echo "✅ [4/6] typecheck & build 通过"

if [[ "$CHECK_ONLY" -eq 1 ]]; then
  echo ""
  echo "🎉 --check-only 模式全部检查通过（未执行远程 D1 迁移与 Cloudflare 部署）。"
  exit 0
fi

# 5. 检查 wrangler.jsonc 中的 D1 database_id 是否已替换为真实远程 ID
if grep -q '"00000000-0000-0000-0000-000000000000"' wrangler.jsonc; then
  echo ""
  echo "❌ wrangler.jsonc 中的 D1 database_id 仍是占位符 (00000000-0000-0000-0000-000000000000)！"
  echo "   请先一次性执行以下初始化命令："
  echo "     1. npx wrangler login"
  echo "     2. npx wrangler d1 create enenlish-db"
  echo "        → 将返回的 database_id 填入 wrangler.jsonc"
  echo "     3. npx wrangler r2 bucket create enenlish-tts"
  echo "   完成后重新运行: npm run deploy:release"
  exit 1
fi

# 6. 应用远程 D1 迁移并部署 Worker
echo "🗄️  [5/6] 应用远程 D1 迁移 (enenlish-db)..."
npx wrangler d1 migrations apply enenlish-db --remote -y

echo "🚀 [6/6] 部署 ENENLISH 到 Cloudflare Workers..."
npx wrangler deploy

echo ""
echo "=================================================================="
echo "🎉 ENENLISH 部署完成！首次上线请确认以下 Cloudflare Secrets 已配置："
echo "  1. 个人访问口令（防陌生人访问）："
echo "     npx wrangler secret put ACCESS_PASSCODE"
echo "  2. 数据库 API Key 静态加密密钥（AES-256-GCM，推荐 32+ 随机字符）："
echo "     npx wrangler secret put SETTINGS_ENCRYPTION_KEY"
echo "  3. （可选）一次性迁移本地学习进度（自动剥离全部 API Key）："
echo "     npm run db:migrate:progress            # 先演练预览"
echo "     npm run db:migrate:progress -- --apply # 正式导入线上 D1"
echo "=================================================================="
