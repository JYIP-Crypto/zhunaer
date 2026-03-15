// 云函数：batchUpdateMainLayouts - 批量更新户型图
const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const { batchIndex, batchSize } = event
  
  const MAX_LIMIT = 100
  const countResult = await db.collection('projects').count()
  const total = countResult.total
  
  if (total === 0) {
    return { success: true, successCount: 0, failCount: 0, skipCount: 0 }
  }
  
  const batchTimes = Math.ceil(total / MAX_LIMIT)
  const tasks = []
  
  for (let i = 0; i < batchTimes; i++) {
    tasks.push(db.collection('projects').skip(i * MAX_LIMIT).limit(MAX_LIMIT).get())
  }
  
  const results = await Promise.all(tasks)
  let allProjects = []
  results.forEach(result => allProjects = allProjects.concat(result.data))
  
  const start = batchIndex * batchSize
  const end = Math.min(start + batchSize, total)
  const batch = allProjects.slice(start, end)
  
  let successCount = 0, failCount = 0, skipCount = 0
  
  for (const item of batch) {
    try {
      if (!item.mainLayouts || !Array.isArray(item.mainLayouts) || item.mainLayouts.length === 0) {
        skipCount++
        continue
      }

      await db.collection('projects').doc(item._id).update({
        data: {
          mainLayouts: item.mainLayouts,
          updatedAt: db.serverDate()
        }
      })
      successCount++
    } catch (err) {
      failCount++
      console.error(`更新失败: ${item.name}`, err.message)
    }
  }
  
  return { success: true, successCount, failCount, skipCount }
}