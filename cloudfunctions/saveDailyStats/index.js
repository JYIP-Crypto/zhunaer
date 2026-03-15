/**
* 云函数：saveDailyStats - 保存每日数据快照
* 定时任务：每天 23:30 自动执行
* 功能：保存当天所有楼盘数据快照，支持历史数据查询
*/

const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

exports.main = async (event, context) => {
  const startTime = Date.now()
  console.log('开始保存每日数据快照...')
  
  try {
    // 获取今天的日期字符串 YYYY-MM-DD
    const today = new Date()
    const dateStr = today.toISOString().split('T')[0]
    
    // 检查今天是否已有快照（处理集合不存在的情况）
    let existSnapshot = { data: [] }
    try {
      existSnapshot = await db.collection('dailyStats')
        .where({ date: dateStr })
        .get()
      
      if (existSnapshot.data.length > 0) {
        console.log(`今日快照已存在: ${dateStr}，将更新数据`)
      }
    } catch (e) {
      // 集合不存在，继续执行（add时会自动创建）
      if (e.errCode === -502005) {
        console.log('dailyStats集合不存在，将自动创建')
      } else {
        throw e
      }
    }
    
    // ========== 1. 获取所有楼盘数据 ==========
    console.log('获取所有楼盘数据...')
    const projects = await fetchAllProjects()
    console.log(`获取到 ${projects.length} 个楼盘`)
    
    if (projects.length === 0) {
      return {
        success: false,
        message: '没有楼盘数据'
      }
    }
    
    // ========== 2. 计算全市汇总数据 ==========
    const cityTotal = calculateCityTotal(projects)
    console.log('全市汇总:', cityTotal)
    
    // ========== 3. 计算各区域汇总数据 ==========
    const regionStats = calculateRegionStats(projects)
    console.log(`区域统计: ${Object.keys(regionStats).length} 个区域`)
    
    // ========== 4. 构建楼盘精简数据（用于快照）==========
    const projectSnapshots = projects.map(p => ({
      id: p.id || p._id,
      name: p.name,
      region: p.region,
      subarea: p.subarea,
      yesterdaySub: p.yesterdaySub || 0,
      totalMarchSub: p.totalMarchSub || 0,
      totalY2026Deal: p.totalY2026Deal || 0,
      totalInventory: p.totalInventory || 0,
      avgPrice: p.avgPrice || 0,
      tags: p.tags || []
    }))
    
    // ========== 5. 构建排行榜数据 ==========
    const rankings = {
      yesterdaySub: generateRanking(projects, 'yesterdaySub', 20),
      totalMarchSub: generateRanking(projects, 'totalMarchSub', 20),
      totalMarchDeal: generateRanking(projects, 'totalMarchDeal', 20),
      totalY2026Deal: generateRanking(projects, 'totalY2026Deal', 20),
      favorite: await generateFavoriteRanking()
    }
    
    // ========== 6. 保存快照 ==========
    const snapshotData = {
      date: dateStr,
      weekday: ['日', '一', '二', '三', '四', '五', '六'][today.getDay()],
      cityTotal,
      regionStats,
      projects: projectSnapshots,
      rankings,
      projectCount: projects.length,
      createdAt: existSnapshot.data.length > 0 
        ? existSnapshot.data[0].createdAt 
        : db.serverDate(),
      updatedAt: db.serverDate()
    }
    
    if (existSnapshot.data.length > 0) {
      // 更新现有快照
      await db.collection('dailyStats')
        .doc(existSnapshot.data[0]._id)
        .update({ data: snapshotData })
      console.log('快照已更新')
    } else {
      // 创建新快照
      await db.collection('dailyStats').add({ data: snapshotData })
      console.log('快照已创建')
    }
    
    const duration = Date.now() - startTime
    
    return {
      success: true,
      message: '每日数据快照保存成功',
      data: {
        date: dateStr,
        projectCount: projects.length,
        cityTotal,
        regionCount: Object.keys(regionStats).length,
        duration: `${duration}ms`
      }
    }
    
  } catch (error) {
    console.error('保存快照失败:', error)
    return {
      success: false,
      message: error.message,
      stack: error.stack
    }
  }
}

/**
* 获取所有楼盘数据
*/
async function fetchAllProjects() {
  const MAX_LIMIT = 100
  
  try {
    const countResult = await db.collection('projects').count()
    const total = countResult.total
    
    if (total === 0) return []
    
    const batchTimes = Math.ceil(total / MAX_LIMIT)
    const tasks = []
    
    for (let i = 0; i < batchTimes; i++) {
      tasks.push(
        db.collection('projects')
          .skip(i * MAX_LIMIT)
          .limit(MAX_LIMIT)
          .get()
      )
    }
    
    const results = await Promise.all(tasks)
    let projects = []
    results.forEach(result => {
      projects = projects.concat(result.data)
    })
    
    return projects
  } catch (error) {
    console.error('获取楼盘数据失败:', error)
    // 集合不存在时返回空数组
    if (error.errCode === -502005) {
      return []
    }
    throw error
  }
}

/**
* 计算全市汇总数据
*/
function calculateCityTotal(projects) {
  return {
    yesterdaySub: projects.reduce((sum, p) => sum + (p.yesterdaySub || 0), 0),
    totalMarchSub: projects.reduce((sum, p) => sum + (p.totalMarchSub || 0), 0),
    totalY2026Deal: projects.reduce((sum, p) => sum + (p.totalY2026Deal || 0), 0),
    totalJanFebDeal: projects.reduce((sum, p) => sum + (p.totalJanFebDeal || 0), 0),
    totalMarchDeal: projects.reduce((sum, p) => sum + (p.totalMarchDeal || 0), 0),
    totalInventory: projects.reduce((sum, p) => sum + (p.totalInventory || 0), 0),
    avgPrice: Math.round(
      projects.reduce((sum, p) => sum + (p.avgPrice || 0), 0) / projects.length
    )
  }
}

/**
* 计算各区域汇总数据
*/
function calculateRegionStats(projects) {
  const regions = {}
  
  projects.forEach(p => {
    const region = p.region || '未知区域'
    
    if (!regions[region]) {
      regions[region] = {
        projectCount: 0,
        yesterdaySub: 0,
        totalMarchSub: 0,
        totalY2026Deal: 0,
        totalInventory: 0
      }
    }
    
    regions[region].projectCount++
    regions[region].yesterdaySub += p.yesterdaySub || 0
    regions[region].totalMarchSub += p.totalMarchSub || 0
    regions[region].totalY2026Deal += p.totalY2026Deal || 0
    regions[region].totalInventory += p.totalInventory || 0
  })
  
  return regions
}

/**
* 生成排行榜
*/
function generateRanking(projects, field, limit = 20) {
  return projects
    .filter(p => p[field] && p[field] > 0)
    .map(p => ({
      id: p.id || p._id,
      name: p.name,
      region: p.region,
      subarea: p.subarea,
      value: p[field],
      avgPrice: p.avgPrice || 0
    }))
    .sort((a, b) => {
      if (b.value !== a.value) return b.value - a.value
      return b.avgPrice - a.avgPrice
    })
    .slice(0, limit)
    .map((item, index) => ({ ...item, rank: index + 1 }))
}

/**
* 生成关注排行榜（从favorites集合统计）
*/
async function generateFavoriteRanking(limit = 20) {
  try {
    const result = await db.collection('favorites')
      .aggregate()
      .group({
        _id: '$name',
        count: db.command.sum(1)
      })
      .sort({ count: -1 })
      .limit(limit)
      .end()
    
    return result.list.map((item, index) => ({
      id: item._id,
      name: item._id,
      region: '',
      subarea: '',
      value: item.count,
      rank: index + 1,
      avgPrice: 0
    }))
  } catch (error) {
    console.error('生成关注排行榜失败:', error)
    return []
  }
}