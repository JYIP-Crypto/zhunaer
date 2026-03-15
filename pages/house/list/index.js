const { fetchAll } = require('../../../utils/database')

Page({
  data: {
    region: '',
    subarea: '',
    projects: [],
    loading: true
  },

  onLoad(options) {
    const region = decodeURIComponent(options.region || '')
    const subarea = decodeURIComponent(options.subarea || '')
    this.setData({ region, subarea })
    this.loadData(region, subarea)
  },

  async loadData(region, subarea) {
    try {
      const allData = await fetchAll('projects', { where: { region, subarea } })
      
      const projects = allData.map(item => ({
        id: item._id,
        name: item.name,
        totalInventory: item.totalInventory || 0,
        yesterdaySub: item.yesterdaySub || 0,
        tags: item.tags || []
      }))
      
      this.setData({ projects, loading: false })
      wx.setNavigationBarTitle({ title: subarea })
    } catch (err) {
      console.error('加载数据失败:', err)
      this.setData({ loading: false })
      wx.showToast({ title: '加载失败', icon: 'none' })
    }
  },

  viewProject(e) {
    const project = e.currentTarget.dataset.project;
    wx.navigateTo({
      url: `/pages/house/detail/index?region=${encodeURIComponent(this.data.region)}&subarea=${encodeURIComponent(this.data.subarea)}&name=${encodeURIComponent(project.name)}&id=${project.id}`
    });
  },

  goBack() {
    wx.navigateBack();
  }
})
