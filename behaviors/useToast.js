Object.defineProperty(exports, "__esModule", {
  value: !0
}), exports.default = void 0;
var e = function(e, r) {
  if (!r && e && e.__esModule) return e;
  if (null === e || "object" != typeof e && "function" != typeof e) return {
    default: e
  };
  var o = t(r);
  if (o && o.has(e)) return o.get(e);
  var n = {},
    a = Object.defineProperty && Object.getOwnPropertyDescriptor;
  for (var i in e)
    if ("default" !== i && Object.prototype.hasOwnProperty.call(e, i)) {
      var u = a ? Object.getOwnPropertyDescriptor(e, i) : null;
      u && (u.get || u.set) ? Object.defineProperty(n, i, u) : n[i] = e[i]
    } n.default = e, o && o.set(e, n);
  return n
}(require("tdesign-miniprogram/toast/index"));

function t(e) {
  if ("function" != typeof WeakMap) return null;
  var r = new WeakMap,
    o = new WeakMap;
  return (t = function(e) {
    return e ? o : r
  })(e)
}
var r = Behavior({
  methods: {
    onShowToast: function(t, r) {
      (0, e.default)({
        context: this,
        selector: t,
        message: r
      })
    },
    onHideToast: function(t) {
      (0, e.hideToast)({
        context: this,
        selector: t
      })
    }
  }
});
exports.default = r;