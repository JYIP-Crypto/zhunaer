const { fetchAllProjects, fetchWithCache } = require('../../utils/database')

// 防抖函数
function debounce(fn, delay) {
  let timer = null
  return function(...args) {
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => fn.apply(this, args), delay)
  }
}

Page({
  data: {
    keyword: '',
    searchHistory: [],
    projectTags: [],
    searchResult: [],
    realtimeResult: [],
    searching: false,
    showRealtimeResult: false,
    selectedIndex: -1
  },

  async onLoad() {
    this.debouncedSearch = debounce(this.realtimeSearch, 300)
    const history = wx.getStorageSync('searchHistory') || []
    await this.loadAllTags()
    this.setData({ searchHistory: history.slice(0, 10) })
  },

  async loadAllTags() {
    const CACHE_DURATION = 24 * 60 * 60 * 1000 // 24小时

    try {
      const sortedTags = await fetchWithCache('projectTags', CACHE_DURATION, async () => {
        const allData = await fetchAllProjects()
        const allTags = new Set()

        allData.forEach(item => {
          const tagsFields = [item.tags, item.tag, item.labels]
          tagsFields.forEach(tags => {
            if (Array.isArray(tags)) {
              tags.forEach(tag => {
                if (tag && typeof tag === 'string' && tag.trim()) {
                  allTags.add(tag.trim())
                }
              })
            } else if (tags && typeof tags === 'string' && tags.trim()) {
              const tagsArray = tags.split(/[，,、；;]/).map(t => t.trim()).filter(t => t)
              tagsArray.forEach(tagName => allTags.add(tagName))
            }
          })
        })

        return Array.from(allTags).sort()
      })

      this.setData({ projectTags: sortedTags })
    } catch (err) {
      console.error('加载标签失败:', err)
      this.setData({
        projectTags: ['热门', '刚需', '改善', '学区', '地铁', '江景', '湖景', '低密']
      })
    }
  },

  onSearch(e) {
    const keyword = e.detail.value || this.data.keyword
    if (!keyword.trim()) {
      wx.showToast({ title: '请输入搜索内容', icon: 'none' })
      return
    }
    
    // 隐藏实时搜索结果
    this.setData({
      realtimeResult: [],
      showRealtimeResult: false
    })
    
    this.doSearch(keyword.trim())
  },

  onInputChange(e) {
    const keyword = e.detail.value
    this.setData({ keyword })

    // 实时搜索（防抖300ms）
    this.debouncedSearch(keyword)
  },

  // 实时搜索（防抖）
  realtimeSearch: async function(keyword) {
    // 清空输入或输入过短（少于2个字）时不搜索
    if (!keyword || keyword.trim().length < 2) {
      this.setData({
        realtimeResult: [],
        showRealtimeResult: false,
        selectedIndex: -1
      })
      return
    }

    try {
      const db = wx.cloud.database()
      const MAX_LIMIT = 10
      
      // 构建查询条件（简化版，只搜索名称）
      const queryConditions = []
      queryConditions.push({ name: db.RegExp({ regexp: keyword, options: 'i' }) })

      const result = await db.collection('projects')
        .where({
          $or: queryConditions
        })
        .limit(MAX_LIMIT)
        .get()

      this.setData({
        realtimeResult: result.data.map(item => ({
          id: item._id,
          name: item.name,
          region: item.region,
          subarea: item.subarea,
          price: item.avgPrice ? (item.avgPrice / 10000).toFixed(2) : '-',
          inventory: item.totalInventory || 0,
          image: item.masterplanFileId || '/static/images/projects/default.jpg'
        })),
        showRealtimeResult: result.data.length > 0,
        selectedIndex: -1
      })
    } catch (err) {
      console.error('实时搜索失败:', err)
    }
  },

async doSearch(keyword) {
  console.log('开始搜索:', keyword)
  this.setData({ searching: true, keyword })
  
  // 保存搜索历史
  let history = wx.getStorageSync('searchHistory') || []
  history = [keyword, ...history.filter(h => h !== keyword)].slice(0, 10)
  wx.setStorageSync('searchHistory', history)
  this.setData({ searchHistory: history })

  try {
    const db = wx.cloud.database()
    const MAX_LIMIT = 20
    
    // 构建查询条件
    const queryConditions = []
    
    // 楼盘名称：包含匹配
    queryConditions.push({ name: db.RegExp({ regexp: keyword, options: 'i' }) })
    
    // 行政区：包含匹配
    queryConditions.push({ region: db.RegExp({ regexp: keyword, options: 'i' }) })
    
    // 微板块：包含匹配
    queryConditions.push({ subarea: db.RegExp({ regexp: keyword, options: 'i' }) })
    
    // 项目标签（数组字段）：数组包含该元素
    queryConditions.push({ tags: keyword })

    console.log('搜索关键词:', keyword)

    // 搜索楼盘
    const result = await db.collection('projects')
      .where({
        $or: queryConditions
      })
      .limit(MAX_LIMIT)
      .get()

    console.log('搜索结果数量:', result.data.length)
    console.log('搜索结果:', result.data.map(item => ({
      name: item.name,
      region: item.region,
      subarea: item.subarea,
      tags: item.tags
    })))

      this.setData({ 
        searchResult: result.data.map(item => ({
          id: item._id,
          name: item.name,
          region: item.region,
          subarea: item.subarea,
          price: item.avgPrice ? (item.avgPrice / 10000).toFixed(2) : '-',
          inventory: item.totalInventory || 0,
          image: item.masterplanFileId || '/static/images/projects/default.jpg'
        }))
      })
    } catch (err) {
      console.error('搜索失败:', err)
      wx.showToast({ title: '搜索失败', icon: 'none' })
    } finally {
      this.setData({ searching: false })
    }
  },

  onHistoryTap(e) {
    const keyword = e.currentTarget.dataset.keyword
    this.setData({ keyword })
    this.doSearch(keyword)
  },

  onTagTap(e) {
    const tag = e.currentTarget.dataset.tag
    this.setData({ keyword: tag })
    this.doSearch(tag)
  },

  // 选择实时搜索结果
  selectRealtimeResult(e) {
    const item = e.currentTarget.dataset.item
    this.setData({
      keyword: item.name,
      realtimeResult: [],
      showRealtimeResult: false
    })
    
    // 跳转到楼盘详情页
    wx.navigateTo({
      url: `/pages/house/detail/index?region=${encodeURIComponent(item.region)}&subarea=${encodeURIComponent(item.subarea)}&id=${item.id}`
    })
  },

  // 点击其他区域关闭实时搜索结果
  hideRealtimeResult() {
    this.setData({
      realtimeResult: [],
      showRealtimeResult: false
    })
  },

  clearHistory() {
    wx.removeStorageSync('searchHistory')
    this.setData({ searchHistory: [] })
  },

  goProjectDetail(e) {
    const item = e.currentTarget.dataset.item
    wx.navigateTo({
      url: `/pages/house/detail/index?region=${encodeURIComponent(item.region)}&subarea=${encodeURIComponent(item.subarea)}&id=${item.id}`
    })
  },

  // 重置搜索状态，返回初始页面
  resetSearch() {
    this.setData({
      keyword: '',
      searchResult: [],
      realtimeResult: [],
      showRealtimeResult: false,
      searching: false,
      selectedIndex: -1
    })
  }
})
