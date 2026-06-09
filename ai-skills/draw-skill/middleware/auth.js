const { getToken, setTokens, request } = require('../apis/_http')

function wxLogin() {
  return new Promise((resolve, reject) => {
    wx.login({
      success: (res) => (res.code ? resolve(res.code) : reject(new Error('wx.login 未返回 code'))),
      fail: reject
    })
  })
}

// 微信 code 换 token —— TODO 改成你后端的登录接口
function mpLogin(loginCode) {
  return request({
    url: '/user-api/user/mp_login',
    method: 'POST',
    data: { login_code: loginCode }
  })
}

// 统一登录中间件：storage 有 token 直接放行，否则 wx.login -> 换 token。
module.exports = async function authMiddleware(ctx, next) {
  if (getToken()) {
    await next()
    return
  }
  const code = await wxLogin()
  const resp = await mpLogin(code)
  const result = resp && resp.result
  if (!resp || resp.status !== 0 || !result) {
    throw new Error(`LOGIN_FAILED: ${resp ? 'status=' + resp.status : 'no response'}`)
  }
  // 新用户未绑手机号：AI 模式无法静默完成，引导去小程序登录
  if (!result.has_login) throw new Error('NEED_PHONE_BIND')
  setTokens(result)
  await next()
}
