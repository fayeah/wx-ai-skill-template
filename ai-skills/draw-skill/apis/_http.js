// ========================= 后端配置：改成你自己的 =========================
const CONFIG = {
  BASE_URL: 'https://your-api-host.com', // TODO 你的后端域名（同时要加入小程序合法域名）
  TOKEN_KEY: 'app_token', // storage 里 access token 的 key
  REFRESH_KEY: 'app_refresh_token',
  DEVICE_KEY: 'app_device_id',
  // 后端要求的公共请求头（按需增删；没有就留空对象）
  bizHeaders() {
    return {
      'App-Name': 'your_app', // TODO
      'X-App-Platform': 'miniapp',
      'X-App-Version': '1.0.0'
    }
  }
}
// =======================================================================

function getToken() {
  return wx.getStorageSync(CONFIG.TOKEN_KEY) || ''
}

function setTokens({ access_token, refresh_token }) {
  if (access_token) wx.setStorageSync(CONFIG.TOKEN_KEY, access_token)
  if (refresh_token) wx.setStorageSync(CONFIG.REFRESH_KEY, refresh_token)
}

function uuid() {
  return 'xxxxxxxxxxxx4xxxyxxxxxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16)
  })
}

function getDeviceId() {
  let id = wx.getStorageSync(CONFIG.DEVICE_KEY)
  if (!id) {
    id = uuid()
    wx.setStorageSync(CONFIG.DEVICE_KEY, id)
  }
  return id
}

function headers() {
  const h = Object.assign(
    { 'Content-Type': 'application/json', 'X-Device-Id': getDeviceId(), 'X-Request-Id': uuid() },
    CONFIG.bizHeaders()
  )
  const token = getToken()
  if (token) h.Authorization = `Bearer ${token}`
  return h
}

function request({ url, method = 'GET', data, timeout = 60000 }) {
  return new Promise((resolve, reject) => {
    wx.request({
      url: `${CONFIG.BASE_URL}${url}`,
      method,
      data,
      timeout,
      header: headers(),
      success: (res) =>
        res.statusCode >= 200 && res.statusCode < 300
          ? resolve(res.data)
          : reject(new Error(`HTTP ${res.statusCode}`)),
      fail: reject
    })
  })
}

module.exports = { CONFIG, getToken, setTokens, request }
