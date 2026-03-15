const { fetchMessageList } = require('../../services/localData')

Page({
  data: {
    messageList: [],
    loading: true
  },

  onLoad() {
    this.getMessageList()
  },

  onShow() {
    this.getMessageList()
  },

  onPullDownRefresh() {
    this.getMessageList().then(() => wx.stopPullDownRefresh())
  },

  getMessageList() {
    fetchMessageList()
      .then(res => this.setData({ messageList: res.data, loading: false }))
      .catch(() => {
        wx.showToast({ title: '消息功能暂未开放', icon: 'none' })
        this.setData({ loading: false })
      })
  },

  toChat() {
    wx.showToast({ title: '聊天功能暂未开放', icon: 'none' })
  }
})