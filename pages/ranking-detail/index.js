const { fetchAllProjects, getRankingFromData } = require('../../utils/database')

Page({
  data: {
    loading: true,
    rankingType: '',
    rankingTitle: '',
    rankingLimit: 10,
    rankingData: [],
    watermarkText: []
  },

  onLoad(options) {
    const { type, title, limit } = options
    this.setData({
      rankingType: type,
      rankingTitle: decodeURIComponent(title || ''),
      rankingLimit: parseInt(limit) || 10
    })
    this.loadRankingData()
    this.generateWatermark()
  },

  async loadRankingData() {
    this.setData({ loading: true })

    try {
      const { rankingType } = this.data
      let data = []

      const fieldMap = {
        'yesterdaySub': 'yesterdaySub',
        'marchSub': 'totalMarchSub',
        'marchDeal': 'totalMarchDeal',
        'y2026Deal': 'totalY2026Deal'
      }

      if (fieldMap[rankingType]) {
        const allProjects = await fetchAllProjects()
        data = getRankingFromData(allProjects, fieldMap[rankingType], this.data.rankingLimit)
      } else if (rankingType === 'favorite') {
        data = await this.getFavoriteRanking(this.data.rankingLimit)
      }

      const rankingsForChange = data.map(item => ({ id: item.name, name: item.name, rank: item.rank, value: item.value }))
      const changeMap = await this.calculateRankChange(rankingType, rankingsForChange)

      data = data.map(item => {
        const changeInfo = changeMap.get(item.name) || { changeText: '—', changeClass: '' }
        return { ...item, ...changeInfo }
      })

      this.setData({ rankingData: data, loading: false })
    } catch (err) {
      console.error('加载排行榜数据失败:', err)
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

      return result.result.success
        ? result.result.data.rankings.map(item => ({
            ...item,
            rankClass: item.rank <= 3 ? `rank-${item.rank}` : 'rank-other'
          }))
        : []
    } catch (err) {
      console.error('获取关注排行榜失败:', err)
      return []
    }
  },

  async calculateRankChange(type, currentRankings) {
    try {
      const typeMap = {
        'yesterdaySub': 'yesterdaySub',
        'marchSub': 'totalMarchSub',
        'marchDeal': 'totalMarchDeal',
        'y2026Deal': 'totalY2026Deal',
        'favorite': 'favorite'
      }

      const result = await wx.cloud.callFunction({
        name: 'calculateRankChange',
        data: {
          type: typeMap[type] || type,
          limit: currentRankings.length,
          currentRankings: currentRankings
        }
      })

      if (result.result.success && result.result.data.rankings) {
        const changeMap = new Map()
        result.result.data.rankings.forEach(item => {
          changeMap.set(item.name, {
            changeText: item.changeText,
            changeClass: item.changeClass
          })
        })
        return changeMap
      } else {
        console.warn('计算排名变化失败:', result.result.message)
        return new Map()
      }
    } catch (err) {
      console.error('调用calculateRankChange云函数失败:', err)
      return new Map()
    }
  },

  generateWatermark() {
    const text = '住哪儿'
    const watermarks = []
    for (let i = 0; i < 20; i++) {
      watermarks.push({ id: i, text: text })
    }
    this.setData({ watermarkText: watermarks })
  },

  goProjectDetail(e) {
    const { name, region, subarea } = e.currentTarget.dataset
    wx.navigateTo({
      url: `/pages/house/detail/index?region=${encodeURIComponent(region)}&subarea=${encodeURIComponent(subarea)}&id=${name}`
    })
  }
})
