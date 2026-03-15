var e = getApp();
Component({
  data: {
    value: "",
    unreadNum: 0,
    list: [{
      icon: "home",
      value: "home",
      label: "首页"
    }, {
      icon: "chart-bubble",
      value: "ranking",
      label: "排行榜"
    }, {
      icon: "user",
      value: "my",
      label: "我的"
    }]
  },
  lifetimes: {
    ready: function() {
      var a = this,
        n = getCurrentPages(),
        t = n[n.length - 1];
      if (t) {
        var u = /pages\/(\w+)\/index/.exec(t.route);
        if (null === u) return;
        u[1] && u && this.setData({
          value: u[1]
        })
      }
      this.setUnreadNum(e.globalData.unreadNum), e.eventBus.on("unread-num-change", (function(e) {
        a.setUnreadNum(e)
      }))
    }
  },
  methods: {
    handleChange: function(e) {
      var a = e.detail.value;
      wx.switchTab({
        url: "/pages/".concat(a, "/index")
      })
    },
    setUnreadNum: function(e) {
      this.setData({
        unreadNum: e
      })
    }
  }
});