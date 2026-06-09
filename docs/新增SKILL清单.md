# 新增一个 SKILL 的标准步骤

以新增 `foo-skill` 为例。**漏掉任何一步，运行时会报 "module not defined" / "componentPath not found" / 上传 -80426。**

## 1. 建目录

```
ai-skills/foo-skill/
├── SKILL.md                 # 业务说明
├── mcp.json                 # apis + components 声明
├── index.js                 # createSkill + registerAPI（+ middleware）
├── apis/
│   ├── _http.js             # 可复用 draw-skill 的（或共享一份）
│   └── fooApi.js            # 原子接口实现
└── components/foo-card/     # 原子组件（如需出卡片）
    ├── index.js / .json / .wxml / .wxss
```

## 2. 写 mcp.json（务必含 components）

```json
{
  "apis": [
    {
      "name": "fooApi",
      "description": "...",
      "_meta": { "ui": { "componentPath": "components/foo-card/index" } },
      "inputSchema": { "type": "object", "properties": { ... }, "required": [...] },
      "outputSchema": { "type": "object", "properties": { ... } }
    }
  ],
  "components": [
    { "path": "components/foo-card/index", "name": "foo-card", "relatedPage": "pages/index/index" }
  ]
}
```

## 3. 原子组件用 modelContext 接数据（不要用 properties）

```js
created() {
  const ctx = wx.modelContext.getContext(this)
  const { NotificationType } = wx.modelContext
  ctx.on(NotificationType.Result, (data) => {
    const sc = (data.result || data).structuredContent || {}
    this.setData({ ...sc })
  })
}
```

## 4. 改 `_holder` 占位页（防摇树，关键！）

- `_holder/index.js`：加 `require('../foo-skill/index.js')`
- `_holder/index.json`：`usingComponents` 加 `"foo-card": "../foo-skill/components/foo-card/index"`
- `_holder/index.wxml`：加 `<foo-card />`

## 5. 注册到注入脚本

`scripts/inject-ai-skill.js` 的 `SKILLS` 数组追加：
```js
{ name: 'foo-skill', description: '...', path: '/ai-skills/foo-skill' }
```

## 6. 更新全局提示词

`ai-skills/AGENTS.md` 补一句 foo-skill 的用途与触发条件。

## 7. 多模态图片输入（如需用户传图，比如 P 图）

原子接口 `inputSchema` 字段加 `"format": "image"`：
```json
{ "imagePath": { "type": "string", "format": "image", "description": "本地图片路径" } }
```

## 8. 构建 + 注入 + 验证

```bash
npm run build:ai        # 或 dev:mp-weixin + inject:ai
```
退出 DevTools 再注入；重开后清缓存 → 重新编译 → 真机预览验证。
