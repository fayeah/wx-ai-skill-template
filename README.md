# 微信 AI 小程序 SKILL 模板（uni-app 适配）

基于「小程序 AI 开发模式」实战沉淀的可复用模板。包含：一个跑通的**文生图 SKILL** 示例、
**注入脚本**（解决 uni-app 不生成 agent 配置 / 不打包 skill 目录的问题）、以及踩坑要点。

## 这是什么

uni-app 编译产物不认识 `agent` 字段、也不会打包 `ai-skills` 目录。本模板用一个 **build 后注入脚本**
把 `agent`/独立分包/编译配置/`ai-skills` 文件补进 `dist`，并用 **`_holder` 占位页**对抗
`lazyCodeLoading` 的摇树。

## 目录结构

```
.
├── scripts/inject-ai-skill.js          # 注入脚本（配置区在文件顶部）
├── ai-skills/                           # 独立分包（SKILL 源，唯一真相）
│   ├── AGENTS.md                        # 全局提示词
│   ├── _holder/                         # 防摇树占位页（勿删）
│   └── draw-skill/                      # 示例 SKILL：文生图
│       ├── SKILL.md
│       ├── mcp.json                     # apis + components 声明
│       ├── index.js                     # 注册原子接口 + 中间件
│       ├── apis/_http.js                # 后端配置 + 带公共头的请求封装
│       ├── apis/generateImage.js        # 文生图（SSE 出图 + 轮询兜底）
│       ├── middleware/auth.js           # wx.login 换 token
│       └── components/draw-card/        # 原子组件（modelContext 接数据）
└── docs/新增SKILL清单.md
```

## 接入到你的 uni-app 项目

1. 把 `ai-skills/` 和 `scripts/` 拷进你的项目根目录。
2. `package.json` 增加脚本：
   ```json
   {
     "scripts": {
       "inject:ai": "node scripts/inject-ai-skill.js",
       "build:ai": "npm run build:mp-weixin && node scripts/inject-ai-skill.js dist/build/mp-weixin"
     }
   }
   ```
3. 填配置：
   - `ai-skills/draw-skill/apis/_http.js` → `CONFIG`（后端域名、公共头、token key）
   - `ai-skills/draw-skill/apis/generateImage.js` → 绘图智能体 ID、流式/消息接口
   - `ai-skills/draw-skill/middleware/auth.js` → 微信登录换 token 接口
4. 构建并注入：
   ```bash
   npm run dev:mp-weixin   # 或 build:mp-weixin
   npm run inject:ai       # dev 产物；build 产物用 build:ai
   ```
5. 微信开发者工具（**Nightly Electron Build**）打开 **`dist/dev/mp-weixin`**，
   基础库 **3.16.1+**，编译模式选 **「小程序 AI 编译」**。
6. 后台把图片/接口域名加入 **合法域名**（`<image>` 走 **downloadFile**，请求走 **request**，两栏分开）。

## 前置条件

- 微信开发者工具 **Nightly Electron Build**（普通版无 AI 编译）
- appid 已申请「微信公众平台 → 基础功能 → AI 能力 → 开发模式」
- 调试基础库 **3.16.1+**
- 真机预览：微信 **8.0.74+**（目前仅 iOS）

## 工作流铁律

- **每次 `build:mp-weixin` 都会清空 dist** → 必须重跑注入（用 `build:ai` 一步到位）。
- 注入 `project.config.json` 前**先完全退出开发者工具**，否则它会覆盖/删非标准字段。
- DevTools 打开的是 **dist 产物目录**，不是源码。
- **每加一个 SKILL/组件，必须同步改 `_holder`**（见 docs/新增SKILL清单.md），否则被摇树裁掉。

## 踩过的坑（含解法）

| 现象 | 根因 | 解法 |
|---|---|---|
| `module ... is not defined` | lazyCodeLoading 裁掉 skill 入口 | `_holder` 里 `require` skill 的 index.js |
| `Cannot use import statement` | uni 产物 es6/enhance 关，Vant 是 ESM | 注入脚本开 es6/enhance |
| `LOGIN_FAILED` | 缺后端公共头 | `_http.js` 补 App-Name 等头 |
| 文生图 `400` | `/image/reference` 是参考图专用 | 走 `assistant/stream` SSE |
| `componentPath not found` | 组件被摇树 | `_holder` usingComponents 引用 + 用一次 |
| 卡片空白(无数据) | 误用 properties | `modelContext.on(Result)`，数据在 `data.result.structuredContent` |
| 图片空白(模拟器) | agent-render 预览帧只认 base64 | 模拟器限制，真机为准 + 加 downloadFile 域名 |
| 真机上传 `-80426` | mcp.json 无组件声明 | mcp.json 加 `components` 数组 |

## 关键契约速查

- **原子接口返回**：`{ isError, content:[{type:'text',text}], structuredContent }`
- **原子组件接数据**：`wx.modelContext.getContext(this).on(NotificationType.Result, cb)`，
  数据在 `data.result.structuredContent`
- **mcp.json**：`apis`（含 `_meta.ui.componentPath`）+ `components`（`path`/`name`/`relatedPage`）
