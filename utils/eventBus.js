Object.defineProperty(exports, "__esModule", {
  value: !0
}), exports.default = function() {
  return {
    events: {},
    on: function(e, t) {
      this.events[e] || (this.events[e] = []), this.events[e].push(t)
    },
    off: function(e, t) {
      if (this.events[e])
        if (t) {
          var n = this.events[e].indexOf(t); - 1 !== n && this.events[e].splice(n, 1)
        } else this.events[e] = []
    },
    emit: function(e) {
      for (var t = arguments.length, n = new Array(t > 1 ? t - 1 : 0), s = 1; s < t; s++) n[s - 1] = arguments[s];
      this.events[e] && this.events[e].forEach((function(e) {
        return e.apply(void 0, n)
      }))
    }
  }
};