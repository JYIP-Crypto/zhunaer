const app = getApp()

Page({
  data: {
    content: '',
    placeholder: '请输入您的意见或建议，我们会认真对待每一条反馈...',
    maxlength: 500,
    submitting: false
  },

  onContentChange(e) {
    this.setData({
      content: e.detail.value
    })
  },

  async onSubmit() {
    if (!this.data.content.trim()) {
      wx.showToast({ title: '请输入反馈内容', icon: 'none' })
      return
    }

    this.setData({ submitting: true })

    try {
      const res = await wx.cloud.callFunction({
        name: 'submitFeedback',
        data: {
          content: this.data.content.trim(),
          userInfo: wx.getStorageSync('userInfo') || {},
          createTime: new Date().toISOString()
        }
      })

      if (res.result.success) {
        wx.showToast({ title: '提交成功', icon: 'success' })
        this.setData({ content: '' })
        setTimeout(() => {
          wx.navigateBack()
        }, 1500)
      } else {
        throw new Error(res.result.message)
      }
    } catch (err) {
      console.error('提交反馈失败:', err)
      wx.showToast({ title: '提交失败，请稍后重试', icon: 'none' })
    } finally {
      this.setData({ submitting: false })
    }
  }
})
