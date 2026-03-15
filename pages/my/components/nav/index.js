Component({
  properties: {
    title: {
      type: String,
      value: ''
    },
    bgTransparent: {
      type: Boolean,
      value: false
    }
  },
  data: {
    statusBarHeight: 0
  },
  lifetimes: {
    attached() {
      const systemInfo = wx.getSystemInfoSync()
      this.setData({
        statusBarHeight: systemInfo.statusBarHeight || 20
      })
    }
  }
})
