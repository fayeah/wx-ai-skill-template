const generateImage = require('./apis/generateImage')
const authMiddleware = require('./middleware/auth')

// 路径必须与 app.json -> agent.skills[].path 一致
const skill = wx.modelContext.createSkill('/ai-skills/draw-skill')

// 中间件：所有原子接口执行前统一登录、注入鉴权头
skill.use(authMiddleware)

// 注册原子接口，name 需与 mcp.json 声明一致
skill.registerAPI('generateImage', generateImage)
