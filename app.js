var e, a = (e = require("./utils/eventBus")) && e.__esModule ? e : {
    default: e
  };
wx.cloud.init({
  env: "cloud1-7giavkbt97f1acc7",
  traceUser: !0
}), App({
  onLaunch: function() {
    var e = wx.getUpdateManager();
    e.onCheckForUpdate((function(e) {})), e.onUpdateReady((function() {
      wx.showModal({
        title: "更新提示",
        content: "新版本已经准备好，是否重启应用？",
        success: function(a) {
          a.confirm && e.applyUpdate()
        }
      })
    }))
  },
  globalData: {
    userInfo: null
  },
  eventBus: (0, a.default)()
});