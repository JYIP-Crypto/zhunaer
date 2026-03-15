Page({
  data: {
    log: ''
  },

  async testSaveDailyStats() {
    this.setData({ log: '开始调用 saveDailyStats 云函数...\n' })
    
    try {
      const result = await wx.cloud.callFunction({
        name: 'saveDailyStats'
      })
      
      console.log('云函数返回结果:', result.result)
      this.setData({ 
        log: this.data.log + JSON.stringify(result.result, null, 2) + '\n' })
    } catch (err) {
      console.error('调用失败:', err)
      this.setData({ 
        log: this.data.log + '错误: ' + JSON.stringify(err, null, 2) + '\n' })
    }
  },

  async testQueryDailyStats() {
    this.setData({ log: this.data.log + '查询 dailyStats 集合...\n' })
    
    try {
      const db = wx.cloud.database()
      const result = await db.collection('dailyStats')
        .orderBy('date', 'desc')
        .limit(5)
        .get()
      
      console.log('查询结果:', result)
      this.setData({ 
        log: this.data.log + JSON.stringify(result, null, 2) + '\n' })
    } catch (err) {
      console.error('查询失败:', err)
      this.setData({ 
        log: this.data.log + '错误: ' + JSON.stringify(err, null, 2) + '\n' })
    }
  },

  async testQueryProjects() {
    this.setData({ log: this.data.log + '查询 projects 集合总数...\n' })
    
    try {
      const db = wx.cloud.database()
      const countResult = await db.collection('projects').count()
      this.setData({ 
        log: this.data.log + `projects 集合总数: ${countResult.total}\n` })
      
      if (countResult.total > 0) {
        this.setData({ log: this.data.log + '查询前5条数据...\n' })
        const dataResult = await db.collection('projects').limit(5).get()
        this.setData({ 
          log: this.data.log + JSON.stringify(dataResult.data, null, 2) + '\n' })
      }
    } catch (err) {
      console.error('查询失败:', err)
      this.setData({ 
        log: this.data.log + '错误: ' + JSON.stringify(err, null, 2) + '\n' })
    }
  },

  async testCalculateRankChange() {
    this.setData({ log: this.data.log + '调用 calculateRankChange 云函数...\n' })
    
    try {
      const result = await wx.cloud.callFunction({
        name: 'calculateRankChange',
        data: { type: 'y2026Deal', limit: 20 }
      })
      
      console.log('云函数返回结果:', result.result)
      this.setData({ 
        log: this.data.log + JSON.stringify(result.result, null, 2) + '\n' })
    } catch (err) {
      console.error('调用失败:', err)
      this.setData({ 
        log: this.data.log + '错误: ' + JSON.stringify(err, null, 2) + '\n' })
    }
  },

  clearLog() {
    this.setData({ log: '' })
  }
})
