// 占位页：强制 DevTools 编译 ai-skills 独立分包，防止 lazyCodeLoading 摇树。
//
// ⚠️ 关键：lazyCodeLoading 会裁掉"无人静态引用"的 skill 入口和原子组件。
//    - 每新增一个 SKILL，在下面 require 它的 index.js
//    - 每新增一个原子组件，在 index.json 的 usingComponents 里引用、并在 index.wxml 用一次
//    否则运行时报 "module not defined" / "componentPath not found"。
try {
  require('../draw-skill/index.js')
  // require('../xxx-skill/index.js')   // ← 新增 SKILL 时追加
} catch (e) {}

Page({})
