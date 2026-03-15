const { fetchAll } = require('../../../utils/database')

Page({
  data: {
    loading: true,
    region: '',
    subareas: [],
    regionStats: null
  },

  onLoad(options) {
    const region = decodeURIComponent(options.region || '')
    this.setData({ region })
    wx.setNavigationBarTitle({ title: region || '微板块' })
    this.loadData(region)
  },

  async loadData(region) {
    try {
      const allData = await fetchAll('projects', { where: { region } })

      const subareaMap = {}
      let totalInventory = 0
      let totalProjects = 0
      let totalMarchSubs = 0

      allData.forEach(item => {
        if (item.subarea) {
          if (!subareaMap[item.subarea]) {
            subareaMap[item.subarea] = { count: 0, prices: [], inventory: 0, marchSubs: 0 }
          }
          subareaMap[item.subarea].count++
          if (item.avgPrice) subareaMap[item.subarea].prices.push(item.avgPrice)
          if (item.totalInventory) {
            subareaMap[item.subarea].inventory += item.totalInventory
            totalInventory += item.totalInventory
          }
          if (item.totalMarchSub) {
            subareaMap[item.subarea].marchSubs += item.totalMarchSub
            totalMarchSubs += item.totalMarchSub
          }
          totalProjects++
        }
      })

      const subareas = Object.keys(subareaMap).map(name => {
        const data = subareaMap[name]
        const prices = data.prices.filter(p => p > 0)
        const avgPrice = prices.length > 0 ? prices.reduce((a, b) => a + b, 0) / prices.length : 0
        return {
          name,
          count: data.count,
          avgPrice,
          totalInventory: data.inventory,
          marchSubs: data.marchSubs
        }
      }).sort((a, b) => (b.avgPrice || 0) - (a.avgPrice || 0))

      const regionStats = {
        totalProjects,
        totalInventory,
        marchSubs: totalMarchSubs
      }

      this.setData({ subareas, regionStats, loading: false })
    } catch (err) {
      console.error('加载微板块失败:', err)
      this.setData({ loading: false })
      wx.showToast({ title: '加载失败', icon: 'none' })
    }
  },

  goList(e) {
    const subarea = e.currentTarget.dataset.subarea
    wx.navigateTo({
      url: `/pages/house/list/index?region=${encodeURIComponent(this.data.region)}&subarea=${encodeURIComponent(subarea)}`
    })
  },

  goBack() {
    wx.navigateBack()
  }
})
