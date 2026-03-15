Object.defineProperty(exports, "__esModule", {
  value: !0
}), exports.default = void 0;
var e = function(e) {
  var t = arguments.length > 1 && void 0 !== arguments[1] ? arguments[1] : "GET",
    o = arguments.length > 2 && void 0 !== arguments[2] ? arguments[2] : {},
    n = {
      "content-type": "application/json"
    },
    i = wx.getStorageSync("access_token");
  return i && (n.Authorization = "Bearer ".concat(i)), new Promise((function(i, a) {
    wx.request({
      url: "" + e,
      method: t,
      data: o,
      dataType: "json",
      header: n,
      success: function(e) {
        setTimeout((function() {
          200 === e.code ? i(e) : a(e)
        }), 0)
      },
      fail: function(e) {
        setTimeout((function() {
          a(e)
        }), 0)
      }
    })
  }))
};
exports.default = e;