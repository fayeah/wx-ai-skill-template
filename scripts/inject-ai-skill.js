#!/usr/bin/env node
/**
 * 微信 AI 小程序 SKILL 注入脚本（uni-app 适配）
 *
 * uni-app 不会生成 agent 配置、也不会打包 ai-skills 目录，所以 build 之后用本脚本：
 *   1. 把 ai-skills 独立分包拷进小程序产物
 *   2. 向 app.json 注入 agent / subPackages
 *   3. 修正 project.config.json（开启转译、关闭域名校验、打包 include）
 *
 * 用法：
 *   node scripts/inject-ai-skill.js                 # 默认注入 dist/dev/mp-weixin
 *   node scripts/inject-ai-skill.js dist/build/mp-weixin
 *
 * ⚠️ 每次 `build:mp-weixin` 都会重建 dist 清空注入内容 —— 必须重跑本脚本。
 * ⚠️ 注入 project.config.json 前请先完全退出微信开发者工具，否则它会覆盖。
 */

const fs = require('fs')
const path = require('path')

// ====================== 配置区：按你的项目修改 ======================
const SUBPACKAGE_ROOT = 'ai-skills' // 独立分包根目录
const HOLDER_PAGE = '_holder/index' // 防摇树占位页（位于分包内）
const INSTRUCTION = 'ai-skills/AGENTS.md' // 全局提示词

// 声明你的所有 SKILL（新增 SKILL 时在此追加）
const SKILLS = [
  { name: 'draw-skill', description: '文字生成图片', path: '/ai-skills/draw-skill' }
]
// ===================================================================

const ROOT = path.resolve(__dirname, '..')
const SRC_SKILLS = path.join(ROOT, SUBPACKAGE_ROOT)
const DIST = path.resolve(ROOT, process.argv[2] || 'dist/dev/mp-weixin')
const APP_JSON = path.join(DIST, 'app.json')

if (!fs.existsSync(SRC_SKILLS)) {
  console.error(`[inject] 源目录不存在: ${SRC_SKILLS}`)
  process.exit(1)
}
if (!fs.existsSync(APP_JSON)) {
  console.error(`[inject] 未找到产物 app.json: ${APP_JSON}\n请先执行 build:mp-weixin / dev:mp-weixin`)
  process.exit(1)
}

// 1. 拷贝分包到产物
fs.cpSync(SRC_SKILLS, path.join(DIST, SUBPACKAGE_ROOT), { recursive: true })

// 2. 注入 app.json
const app = JSON.parse(fs.readFileSync(APP_JSON, 'utf8'))
app.lazyCodeLoading = 'requiredComponents'
app.subPackages = app.subPackages || []
const sub = app.subPackages.find((p) => p.root === SUBPACKAGE_ROOT)
if (sub) {
  sub.independent = true
  sub.pages = [HOLDER_PAGE]
} else {
  app.subPackages.push({ root: SUBPACKAGE_ROOT, independent: true, pages: [HOLDER_PAGE] })
}
app.agent = { instruction: INSTRUCTION, skills: SKILLS }
fs.writeFileSync(APP_JSON, JSON.stringify(app, null, 2))

// 3. 修正 project.config.json
const PROJ = path.join(DIST, 'project.config.json')
if (fs.existsSync(PROJ)) {
  const proj = JSON.parse(fs.readFileSync(PROJ, 'utf8'))
  proj.setting = proj.setting || {}
  proj.setting.es6 = true // Vant 等 ESM 组件需转译
  proj.setting.enhance = true
  proj.setting.postcss = true
  proj.setting.urlCheck = false // 调试期不校验合法域名
  proj.packOptions = proj.packOptions || {}
  proj.packOptions.ignore = proj.packOptions.ignore || []
  proj.packOptions.include = [{ type: 'folder', value: SUBPACKAGE_ROOT }]
  fs.writeFileSync(PROJ, JSON.stringify(proj, null, 2))
}

// urlCheck 真正生效在 private config
const PRIV = path.join(DIST, 'project.private.config.json')
if (fs.existsSync(PRIV)) {
  const priv = JSON.parse(fs.readFileSync(PRIV, 'utf8'))
  priv.setting = priv.setting || {}
  priv.setting.urlCheck = false
  fs.writeFileSync(PRIV, JSON.stringify(priv, null, 2))
}

console.log(`[inject] 已注入 ${SKILLS.length} 个 SKILL -> ${DIST}`)
