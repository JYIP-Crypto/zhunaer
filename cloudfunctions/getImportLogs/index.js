/**
* 云函数：getImportLogs - 获取导入历史
*/

const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const { limit = 20, skip = 0 } = event
  
  try {
    // 获取总数
    const countResult = await db.collection('importLogs').count()
    
    // 获取列表（按时间倒序）
    const listResult = await db.collection('importLogs')
      .orderBy('createdAt', 'desc')
      .skip(skip)
      .limit(limit)
      .get()
    
    return {
      success: true,
      total: countResult.total,
      list: listResult.data
    }
    
  } catch (error) {
    // 表不存在时返回空列表
    if (error.errCode === -502005 || error.message?.includes('not exists')) {
      return {
        success: true,
        total: 0,
        list: []
      }
    }
    
    console.error('获取导入历史失败:', error)
    return {
      success: false,
      message: error.message
    }
  }
}