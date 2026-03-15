var e = require("../../@babel/runtime/helpers/regeneratorRuntime"),
  n = require("../../@babel/runtime/helpers/asyncToGenerator"),
  a = (t(require("~/api/request")), t(require("~/behaviors/useToast")));

function t(e) {
  return e && e.__esModule ? e : {
    default: e
  }
}
Page({
  behaviors: [a.default],
  data: {
    statusBarHeight: 0,
    isLoad: !1,
    personalInfo: {},
    serviceList: [{
      name: "房贷计算器",
      icon: "calculator",
      type: "mortgage",
      url: "/pages/mortgage-calculator/index"
    }]
  },
  onLoad: function() {
    const systemInfo = wx.getSystemInfoSync()
    this.setData({ statusBarHeight: systemInfo.statusBarHeight })
  },
  onShow: function() {
    var a = this;
    return n(e().mark((function n() {
      var t, r, o;
      return e().wrap((function(e) {
        for (;;) switch (e.prev = e.next) {
          case 0:
            if (t = wx.getStorageSync("access_token"), r = wx.getStorageSync("userInfo"), !t && !r) {
              e.next = 9;
              break
            }
            return e.next = 5, a.getPersonalInfo();
          case 5:
            o = e.sent, a.setData({
              isLoad: !0,
              personalInfo: o
            }), e.next = 10;
            break;
          case 9:
            a.setData({
              isLoad: !1,
              personalInfo: {}
            });
          case 10:
          case "end":
            return e.stop()
        }
      }), n)
    })))()
  },
  getPersonalInfo: function() {
    return n(e().mark((function n() {
      var a, t;
      return e().wrap((function(e) {
        for (;;) switch (e.prev = e.next) {
          case 0:
            return a = wx.getStorageSync("personalInfo") || {}, t = wx.getStorageSync("userInfo") || {}, e.abrupt("return", {
              name: a.name || t.nickname || "用户",
              image: t.avatar || "",
              star: "普通会员",
              city: (a.address && a.address.length, "南京")
            });
          case 3:
          case "end":
            return e.stop()
        }
      }), n)
    })))()
  },
  onLogin: function() {
    var guestId = 'guest_' + Date.now();
    var guestInfo = {
      openid: guestId,
      nickname: '游客用户',
      avatar: '',
      isGuest: true
    };
    wx.setStorageSync('access_token', guestId);
    wx.setStorageSync('userInfo', guestInfo);
    this.setData({
      isLoad: true,
      personalInfo: {
        name: '游客用户',
        image: '',
        star: '游客',
        city: '南京'
      }
    });
    wx.showToast({ title: '游客登录成功', icon: 'success' });
  },
  onServiceClick: function(e) {
    var n = e.currentTarget.dataset.data,
      a = (n.type, n.url);
    n.name;
    a ? wx.navigateTo({
      url: a
    }) : this.onShowToast("#t-toast", "功能开发中")
  },
  onContactService: function() {
    wx.showModal({
      title: "联系客服",
      content: "叶经理 13347700644",
      confirmText: "呼叫",
      cancelText: "取消",
      success: function(e) {
        e.confirm && wx.makePhoneCall({
          phoneNumber: "13347700644",
          fail: function(e) {
            console.error("拨打电话失败", e)
          }
        })
      }
    })
  },
  onFeedback: function() {
    wx.navigateTo({
      url: "/pages/feedback/index"
    })
  },
  onAgreement: function() {
    wx.navigateTo({
      url: "/pages/agreement/user-agreement/index"
    })
  },
  onPrivacy: function() {
    wx.navigateTo({
      url: "/pages/agreement/privacy/index"
    })
  }
});