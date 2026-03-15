Component({
  options: {
    styleIsolation: "shared"
  },
  properties: {
    navType: {
      type: String,
      value: "title"
    },
    titleText: String
  },
  data: {
    visible: !1,
    sidebar: [{
      title: "首页",
      url: "pages/home/index",
      isSidebar: !0
    }, {
      title: "用户协议",
      url: "pages/agreement/user-agreement/index",
      isSidebar: !1
    }, {
      title: "隐私政策",
      url: "pages/agreement/privacy/index",
      isSidebar: !1
    }],
    statusHeight: 0
  },
  lifetimes: {
    ready: function() {
      var e = wx.getWindowInfo().statusBarHeight;
      this.setData({
        statusHeight: e
      })
    }
  },
  methods: {
    openDrawer: function() {
      this.setData({
        visible: !0
      })
    },
    itemClick: function(e) {
      var t = this,
        i = e.detail.item,
        a = i.isSidebar,
        s = i.url;
      a ? wx.switchTab({
        url: "/".concat(s)
      }).then((function() {
        t.setData({
          visible: !1
        })
      })) : wx.navigateTo({
        url: "/".concat(s)
      }).then((function() {
        t.setData({
          visible: !1
        })
      }))
    },
    searchTurn: function() {
      wx.navigateTo({
        url: "/pages/search/index"
      })
    }
  }
});