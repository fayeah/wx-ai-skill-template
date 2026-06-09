Component({
  options: {
    addGlobalClass: true
  },
  data: {
    prompt: '',
    aspect_ratio: '1:1',
    images: []
  },
  lifetimes: {
    created() {
      // 原子组件不用 properties 接数据，而是通过 modelContext 监听出参（文档 3.4.1）
      const modelCtx = wx.modelContext.getContext(this)
      const { NotificationType } = wx.modelContext
      // Result 出参结构：{ result: { content, isError, structuredContent: {...} } }
      modelCtx.on(NotificationType.Result, (data) => {
        const r = data && data.result ? data.result : data || {}
        const sc = r.structuredContent || {}
        this.setData({
          prompt: sc.prompt || '',
          aspect_ratio: sc.aspect_ratio || '1:1',
          images: sc.images || []
        })
      })
    }
  },
  methods: {
    onPreview(e) {
      const { url } = e.currentTarget.dataset
      wx.previewImage({ current: url, urls: this.data.images.map((i) => i.image_url) })
    },
    onImgError(e) {
      // 真机若仍空白：检查图片域名是否加入 downloadFile 合法域名
      console.error('[draw-card] image load failed:', e.detail)
    }
  }
})
