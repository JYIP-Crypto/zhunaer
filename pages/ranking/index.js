const { fetchAllProjects, getRankingFromData } = require('../../utils/database')

Page({
  data: {
    statusBarHeight: 0,
    loading: true,
    yesterdaySubRanking: [],
    marchSubRanking: [],
    marchDealRanking: [],
    y2026DealRanking: [],
    favoriteRanking: []
  },

  onLoad(options) {
    const systemInfo = wx.getSystemInfoSync()
    this.setData({ statusBarHeight: systemInfo.statusBarHeight })
    this.loadAllRankingData()
  },

  async loadAllRankingData() {
    this.setData({ loading: true })

    try {
      const allProjects = await fetchAllProjects()

      const [
        yesterdaySub,
        marchSub,
        marchDeal,
        y2026Deal,
        favorites
      ] = await Promise.all([
        Promise.resolve(getRankingFromData(allProjects, 'yesterdaySub', 10)),
        Promise.resolve(getRankingFromData(allProjects, 'totalMarchSub', 20)),
        Promise.resolve(getRankingFromData(allProjects, 'totalMarchDeal', 20)),
        Promise.resolve(getRankingFromData(allProjects, 'totalY2026Deal', 20)),
        this.getFavoriteRanking(20)
      ])

      this.setData({
        yesterdaySubRanking: yesterdaySub,
        marchSubRanking: marchSub,
        marchDealRanking: marchDeal,
        y2026DealRanking: y2026Deal,
        favoriteRanking: favorites,
        loading: false
      })
    } catch (err) {
      console.error('加载排行榜失败:', err)
      this.setData({ loading: false })
      wx.showToast({ title: '加载失败', icon: 'none' })
    }
  },

  async getFavoriteRanking(limit) {
    try {
      const result = await wx.cloud.callFunction({
        name: 'getFavoriteRanking',
        data: { limit }
      })

      return result.result.success ? result.result.data.rankings : []
    } catch (err) {
      console.error('获取关注排行榜失败:', err)
      return []
    }
  },

  openRanking(e) {
    const type = e.currentTarget.dataset.type
    let title = ''
    let limit = 10

    switch (type) {
      case 'yesterdaySub':
        title = '昨日认购'
        limit = 10
        break
      case 'marchSub':
        title = '本月认购'
        limit = 20
        break
      case 'marchDeal':
        title = '本月成交'
        limit = 20
        break
      case 'y2026Deal':
        title = '本年成交'
        limit = 20
        break
      case 'favorite':
        title = '关注排行榜'
        limit = 20
        break
    }

    wx.navigateTo({
      url: `/pages/ranking-detail/index?type=${type}&title=${encodeURIComponent(title)}&limit=${limit}`
    })
  },

  onPullDownRefresh() {
    this.loadAllRankingData().then(() => {
      wx.stopPullDownRefresh()
    })
  }
})
