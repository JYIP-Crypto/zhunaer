/**
 * 云函数：calculateRankChange - 计算排行榜变化
 * 功能：对比昨日和今日的排名，生成排名变化标记
 */

const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

exports.main = async (event, context) => {
  const startTime = Date.now()
  console.log('开始计算排名变化...')
  
  try {
    // 获取今天的日期和昨天的日期
    const today = new Date()
    const todayStr = today.toISOString().split('T')[0]
    
    const yesterday = new Date(today)
    yesterday.setDate(yesterday.getDate() - 1)
    const yesterdayStr = yesterday.toISOString().split('T')[0]
    
    // 获取类型：y2026Deal, totalMarchSub, yesterdaySub
    const type = event.type || 'y2026Deal'
    const limit = event.limit || 20
    
    // ========== 1. 获取今日排行榜 ==========
    let todayRankings = event.currentRankings || []  // 优先使用传入的数据
    
    if (todayRankings.length === 0) {
      // 如果没有传入数据，从dailyStats获取
      try {
        const todaySnapshot = await db.collection('dailyStats')
          .where({ date: todayStr })
          .field({ date: 1, rankings: 1 })
          .get()
        
        if (todaySnapshot.data.length > 0) {
          todayRankings = todaySnapshot.data[0].rankings?.[type] || []
          console.log(`今日${type}排行榜: ${todayRankings.length}条`)
        }
      } catch (e) {
        if (e.errCode !== -502005) {
          console.warn('获取今日排行榜失败:', e.message)
        }
      }
    } else {
      console.log(`使用传入的今日排行榜: ${todayRankings.length}条`)
    }
    
    // ========== 2. 获取昨日排行榜 ==========
    let yesterdayRankings = []
    try {
      const yesterdaySnapshot = await db.collection('dailyStats')
        .where({ date: yesterdayStr })
        .field({ date: 1, rankings: 1 })
        .get()
      
      if (yesterdaySnapshot.data.length > 0) {
        yesterdayRankings = yesterdaySnapshot.data[0].rankings?.[type] || []
        console.log(`昨日${type}排行榜: ${yesterdayRankings.length}条`)
      }
    } catch (e) {
      if (e.errCode !== -502005) {
        console.warn('获取昨日排行榜失败:', e.message)
      }
    }
    
    // ========== 3. 构建昨日排名映射表（项目ID -> 排名） ==========
    const yesterdayRankMap = new Map()
    yesterdayRankings.forEach(item => {
      yesterdayRankMap.set(item.id || item.name, item.rank)
    })
    
    // ========== 4. 对比并生成排名变化 ==========
    const rankingsWithChange = todayRankings.slice(0, limit).map(item => {
      const projectId = item.id || item.name
      const yesterdayRank = yesterdayRankMap.get(projectId)
      
      let change = null
      let changeText = ''
      let changeClass = ''
      
      if (yesterdayRank) {
        // 昨天有排名，对比变化
        const diff = yesterdayRank - item.rank
        
        if (diff > 0) {
          // 排名上升
          change = 'up'
          changeText = `↑${diff}`
          changeClass = 'rank-up'
        } else if (diff < 0) {
          // 排名下降
          change = 'down'
          changeText = `↓${Math.abs(diff)}`
          changeClass = 'rank-down'
        } else {
          // 排名持平
          change = 'same'
          changeText = '-'
          changeClass = 'rank-same'
        }
      } else {
        // 新上榜（昨天不在排行榜中）
        change = 'new'
        changeText = '新'
        changeClass = 'rank-new'
      }
      
      return {
        ...item,
        change,
        changeText,
        changeClass,
        previousRank: yesterdayRank || null
      }
    })
    
    console.log(`计算完成: ${rankingsWithChange.length}条记录`)
    
    const duration = Date.now() - startTime
    
    return {
      success: true,
      message: '排名变化计算成功',
      data: {
        type,
        todayDate: todayStr,
        yesterdayDate: yesterdayStr,
        rankings: rankingsWithChange,
        duration: `${duration}ms`
      }
    }
    
  } catch (error) {
    console.error('计算排名变化失败:', error)
    return {
      success: false,
      message: error.message,
      stack: error.stack
    }
  }
}
