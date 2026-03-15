/**
 * 云函数：getFavoriteRanking - 获取关注排行榜
 * 功能：统计所有用户关注的楼盘，按关注次数排序
 */

const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command
const $ = db.command.aggregate

exports.main = async (event, context) => {
  const startTime = Date.now()
  console.log('开始获取关注排行榜...')
  
  try {
    const limit = event.limit || 10
    
    // 使用聚合查询统计每个项目的关注次数
    const result = await db.collection('favorites')
      .aggregate()
      .group({
        _id: '$projectName',
        count: $.sum(1),
        region: $.first('$region'),
        subarea: $.first('$subarea')
      })
      .sort({
        count: -1
      })
      .limit(limit)
      .end()
    
    console.log(`获取到 ${result.list.length} 个项目`)
    
    const rankings = result.list.map((item, index) => ({
      rank: index + 1,
      name: item._id,
      region: item.region,
      subarea: item.subarea,
      value: item.count
    }))
    
    const duration = Date.now() - startTime
    
    return {
      success: true,
      message: '关注排行榜获取成功',
      data: {
        rankings,
        count: rankings.length,
        duration: `${duration}ms`
      }
    }
    
  } catch (error) {
    console.error('获取关注排行榜失败:', error)
    return {
      success: false,
      message: error.message,
      stack: error.stack
    }
  }
}
