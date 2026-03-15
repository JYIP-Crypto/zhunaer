require("../@babel/runtime/helpers/Arrayincludes");
var e = require("../@babel/runtime/helpers/createForOfIteratorHelper"),
  r = require("../@babel/runtime/helpers/regeneratorRuntime"),
  t = require("../@babel/runtime/helpers/asyncToGenerator"),
  a = wx.cloud.database(),
  n = (a.command, {
    getFollowedList: function() {
      var e = this;
      return t(r().mark((function t() {
        var n, c;
        return r().wrap((function(r) {
          for (;;) switch (r.prev = r.next) {
            case 0:
              return r.prev = 0, r.next = 3, a.collection("favorites").orderBy("followTime", "desc").get();
            case 3:
              return n = r.sent, c = n.data.map((function(e) {
                return {
                  id: e.projectId,
                  _id: e._id,
                  name: e.projectName,
                  region: e.region,
                  subarea: e.subarea,
                  price: e.price,
                  image: e.image,
                  followTime: e.followTime
                }
              })), e._updateLocalCache(c), r.abrupt("return", c);
            case 9:
              return r.prev = 9, r.t0 = r.catch(0), console.error("从云端获取关注列表失败:", r.t0), r.abrupt("return", e._getLocalCache());
            case 13:
            case "end":
              return r.stop()
          }
        }), t, null, [
          [0, 9]
        ])
      })))()
    },
    getFollowedListSync: function() {
      return this._getLocalCache()
    },
    isFollowed: function(e) {
      return this._getLocalCache().some((function(r) {
        return r.id === e
      }))
    },
    addFollow: function(e) {
      var n = this;
      return t(r().mark((function t() {
        var c, o, s, u;
        return r().wrap((function(r) {
          for (;;) switch (r.prev = r.next) {
            case 0:
              return r.prev = 0, r.next = 3, a.collection("favorites").where({
                projectId: e.id
              }).count();
            case 3:
              if (u = r.sent, !(u.total > 0)) {
                r.next = 6;
                break
              }
              return r.abrupt("return", {
                success: !1,
                message: "已关注"
              });
            case 6:
              if (!n.isFollowed(e.id)) {
                r.next = 8;
                break
              }
              return r.abrupt("return", {
                success: !1,
                message: "已关注"
              });
            case 8:
              c = {
                id: e.id,
                name: e.name,
                region: e.region,
                subarea: e.subarea,
                price: e.price,
                image: e.image,
                followTime: Date.now()
              }, (o = n._getLocalCache()).unshift(c), n._updateLocalCache(o), r.prev = 12, r.next = 15, a.collection("favorites").add({
                data: {
                  projectId: e.id,
                  projectName: e.name,
                  region: e.region,
                  subarea: e.subarea,
                  price: e.price,
                  image: e.image,
                  tags: e.tags || [],
                  followTime: a.serverDate(),
                  createdAt: a.serverDate()
                }
              });
            case 15:
              return s = r.sent, c._id = s._id, n._updateLocalCache(o), r.abrupt("return", {
                success: !0,
                message: "关注成功",
                _id: s._id
              });
            case 21:
              return r.prev = 21, r.t0 = r.catch(12), console.error("添加关注到云端失败:", r.t0), r.abrupt("return", {
                success: !0,
                message: "关注成功（本地）"
              });
            case 25:
              return r.prev = 25, r.t1 = r.catch(0), console.error("查询云端关注状态失败:", r.t1), r.next = 30, n.addFollow(e);
            case 30:
              return r.abrupt("return", r.sent);
            case 31:
            case "end":
              return r.stop()
          }
        }), t, null, [
          [0, 25],
          [12, 21]
        ])
      })))()
    },
    removeFollow: function(e) {
      var n = this;
      return t(r().mark((function t() {
        var c;
        return r().wrap((function(r) {
          for (;;) switch (r.prev = r.next) {
            case 0:
              return c = (c = n._getLocalCache()).filter((function(r) {
                return r.id !== e
              })), n._updateLocalCache(c), r.prev = 3, r.next = 6, a.collection("favorites").where({
                projectId: e
              }).remove();
            case 6:
              return r.abrupt("return", {
                success: !0,
                message: "已取消关注"
              });
            case 9:
              return r.prev = 9, r.t0 = r.catch(3), console.error("取消关注失败:", r.t0), r.abrupt("return", {
                success: !0,
                message: "已取消关注（本地）"
              });
            case 13:
            case "end":
              return r.stop()
          }
        }), t, null, [
          [3, 9]
        ])
      })))()
    },
    toggleFollow: function(e) {
      var a = this;
      return t(r().mark((function t() {
        return r().wrap((function(r) {
          for (;;) switch (r.prev = r.next) {
            case 0:
              if (!a.isFollowed(e.id)) {
                r.next = 6;
                break
              }
              return r.next = 3, a.removeFollow(e.id);
            case 3:
              return r.abrupt("return", r.sent);
            case 6:
              return r.next = 8, a.addFollow(e);
            case 8:
              return r.abrupt("return", r.sent);
            case 9:
            case "end":
              return r.stop()
          }
        }), t)
      })))()
    },
    getFollowCount: function() {
      var e = this;
      return t(r().mark((function t() {
        var n;
        return r().wrap((function(r) {
          for (;;) switch (r.prev = r.next) {
            case 0:
              return r.prev = 0, r.next = 3, a.collection("favorites").count();
            case 3:
              return n = r.sent, r.abrupt("return", n.total);
            case 7:
              return r.prev = 7, r.t0 = r.catch(0), console.error("获取关注数量失败:", r.t0), r.abrupt("return", e._getLocalCache().length);
            case 11:
            case "end":
              return r.stop()
          }
        }), t, null, [
          [0, 7]
        ])
      })))()
    },
    _getLocalCache: function() {
      try {
        var e = wx.getStorageSync("followed_projects_cache");
        if (e) return JSON.parse(e)
      } catch (e) {
        console.error("读取本地缓存失败:", e)
      }
      return []
    },
    _updateLocalCache: function(e) {
      try {
        wx.setStorageSync("followed_projects_cache", JSON.stringify(e))
      } catch (e) {
        console.error("更新本地缓存失败:", e)
      }
    }
  });
module.exports = n;