const { request } = require('./_http')

// ========================= 业务配置：改成你自己的 =========================
// 文生图走"给绘图智能体发对话消息"的 SSE 流式接口
const DRAW_ASSISTANT_ID = 'YOUR_DRAW_ASSISTANT_ID' // TODO 绘图智能体 ID
const STREAM_URL = '/backend-api/assistant/stream' // TODO 你的对话流式接口
const MESSAGES_URL = '/mainchat-api/conversation/messages' // TODO 轮询消息接口
// =======================================================================

const POLL_INTERVAL = 2000
const POLL_TIMEOUT = 60000
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// 发起文生图（缓冲式获取整段 SSE 文本）
function startDrawStream({ prompt, aspect_ratio }) {
  return request({
    url: STREAM_URL,
    method: 'POST',
    timeout: POLL_TIMEOUT,
    data: {
      assistant_id: DRAW_ASSISTANT_ID,
      conversation_id: '',
      meta_data: { platform: 'miniapp', cogview: { aspect_ratio } },
      messages: [{ role: 'user', content: [{ type: 'text', text: prompt }] }],
      is_cache: true
    }
  })
}

function parseSSE(text) {
  const events = []
  for (const block of String(text).split(/\n\n/)) {
    const payload = block
      .split(/\n/)
      .filter((l) => l.indexOf('data:') === 0)
      .map((l) => l.slice(5).trim())
      .join('')
    if (!payload || payload === '[DONE]') continue
    try {
      events.push(JSON.parse(payload))
    } catch (e) {}
  }
  return events
}

// 从 parts 中提取图片：parts[].content[](type==='image').image[].image_url
function imagesFromParts(parts) {
  const out = []
  for (const part of parts || []) {
    for (const content of part.content || []) {
      if (content.type !== 'image') continue
      for (const img of content.image || []) {
        if (img && img.image_url) out.push({ image_url: img.image_url })
      }
    }
  }
  return out
}

function parseStreamResult(resp) {
  if (resp && typeof resp === 'object') {
    return { conversation_id: resp.result && resp.result.conversation_id, images: [] }
  }
  let conversation_id = ''
  let images = []
  for (const ev of parseSSE(resp)) {
    if (ev.conversation_id) conversation_id = ev.conversation_id
    const got = imagesFromParts(ev.parts)
    if (got.length) images = got
  }
  return { conversation_id, images }
}

// 兜底：用 conversation_id 轮询消息，直到出图或结束（output.status: init/finish/error/intervene）
async function pollImages(conversationId) {
  const deadline = Date.now() + POLL_TIMEOUT
  while (Date.now() < deadline) {
    const resp = await request({
      url: MESSAGES_URL,
      method: 'GET',
      data: { assistant_id: DRAW_ASSISTANT_ID, conversation_id: conversationId }
    })
    const messages = (resp && resp.result && resp.result.messages) || []
    const output = messages.length ? messages[messages.length - 1].output : null
    if (output) {
      if (output.status === 'finish') return imagesFromParts(output.parts)
      if (output.status === 'error' || output.status === 'intervene') throw new Error('DRAW_REJECTED')
    }
    await sleep(POLL_INTERVAL)
  }
  throw new Error('DRAW_TIMEOUT')
}

// 原子接口入口
module.exports = async function generateImage({ prompt, aspect_ratio = '1:1' }) {
  try {
    const resp = await startDrawStream({ prompt, aspect_ratio })
    let { conversation_id, images } = parseStreamResult(resp)
    if (!images.length && conversation_id) images = await pollImages(conversation_id)
    if (!images.length) throw new Error('DRAW_EMPTY')

    return {
      isError: false,
      content: [{ type: 'text', text: `已为你生成 ${images.length} 张图片。` }],
      structuredContent: { prompt, aspect_ratio, images }
    }
  } catch (e) {
    const tips = {
      NEED_PHONE_BIND: '需要先在小程序内登录并绑定手机号才能使用。',
      DRAW_TIMEOUT: '图片生成超时，请稍后重试或简化描述。',
      DRAW_REJECTED: '该描述未通过内容审核，请调整后重试。',
      DRAW_EMPTY: '未能生成图片，请调整描述后重试。'
    }
    return { isError: true, content: [{ type: 'text', text: tips[e.message] || `生成失败：${e.message}` }] }
  }
}
