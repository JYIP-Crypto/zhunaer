const { fetchAllProjects } = require('../../../utils/database')

Page({
  data: {
    loading: true,
    regions: [],
    leftRegions: [],
    rightRegions: [],
    currentRegionMap: null,
    stats: {
      totalProjects: 0,
      marchSubs: 0,
      totalInventory: 0
    }
  },

  onLoad() {
    this.loadRegions()
  },

  async loadRegions() {
    try {
      const allData = await fetchAllProjects()
      
      const regionMap = {}
      let totalMarchSubs = 0
      let totalInventory = 0
      
      allData.forEach(item => {
        if (item.region) {
          if (!regionMap[item.region]) {
            regionMap[item.region] = { count: 0, subareas: new Set() }
          }
          regionMap[item.region].count++
          if (item.subarea) regionMap[item.region].subareas.add(item.subarea)
          
          if (item.totalMarchSub) totalMarchSubs += item.totalMarchSub || 0
          if (item.totalInventory) totalInventory += item.totalInventory || 0
        }
      })
      
      const regionOrder = [
        '六合区', '浦口区', '江宁区', '溧水区', '高淳区',
        '栖霞区', '鼓楼区', '玄武区', '建邺区', '秦淮区', '雨花台区'
      ]
      
      const regions = regionOrder
        .filter(name => regionMap[name])
        .map(name => ({
          name,
          count: regionMap[name].count,
          subareaCount: regionMap[name].subareas.size
        }))
      
      const leftRegionNames = ['六合区', '浦口区', '江宁区', '溧水区', '高淳区']
      const rightRegionNames = ['栖霞区', '鼓楼区', '玄武区', '建邺区', '秦淮区', '雨花台区']
      
      const leftRegions = regions.filter(r => leftRegionNames.includes(r.name))
      const rightRegions = regions.filter(r => rightRegionNames.includes(r.name))
      
      await this.loadNanjingMap()
      
      this.setData({ 
        regions, 
        leftRegions, 
        rightRegions,
        stats: {
          totalProjects: allData.length,
          marchSubs: totalMarchSubs,
          totalInventory: totalInventory
        },
        loading: false 
      })
    } catch (err) {
      console.error('加载区域失败:', err)
      this.setData({ loading: false })
    }
  },

  async loadNanjingMap() {
    try {
      const db = wx.cloud.database()
      const res = await db.collection('regionMaps').limit(1).get()
      
      if (res.data.length > 0) {
        const fileID = res.data[0].imageFileId
        const tempRes = await wx.cloud.downloadFile({ fileID })
        this.setData({ currentRegionMap: tempRes.tempFilePath })
      }
    } catch (error) {
      console.error('加载地图失败:', error)
    }
  },

  goSubareas(e) {
    const region = e.currentTarget.dataset.region
    wx.navigateTo({
      url: `/pages/house/subareas/index?region=${encodeURIComponent(region)}`
    })
  }
})
