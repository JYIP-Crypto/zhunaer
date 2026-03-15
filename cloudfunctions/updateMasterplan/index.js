/**
* 云函数：updateMasterplan - 更新楼盘总平图
* 根据项目名称匹配并更新 masterplanFileId 字段
*/

const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const { action, projectName, masterplanFileId, projectData } = event
  
  try {
    // 批量更新
    if (action === 'batchUpdate' && projectData) {
      return await batchUpdate(projectData)
    }
    
    // 单个更新
    if (action === 'updateOne' && projectName && masterplanFileId) {
      return await updateOne(projectName, masterplanFileId)
    }
    
    return { success: false, message: '参数错误' }
    
  } catch (error) {
    console.error('更新失败:', error)
    return { success: false, message: error.message }
  }
}

/**
* 单个更新
*/
async function updateOne(projectName, masterplanFileId) {
  // 按名称查找项目
  const res = await db.collection('projects').where({ name: projectName }).get()
  
  if (res.data.length === 0) {
    return { success: false, message: `未找到项目: ${projectName}` }
  }
  
  const project = res.data[0]
  
  await db.collection('projects').doc(project._id).update({
    data: {
      masterplanFileId: masterplanFileId,
      updatedAt: db.serverDate()
    }
  })
  
  return {
    success: true,
    message: `更新成功: ${projectName}`,
    data: {
      _id: project._id,
      name: project.name,
      region: project.region,
      subarea: project.subarea
    }
  }
}

/**
* 批量更新
*/
async function batchUpdate(projectData) {
  const results = { success: 0, failed: 0, notFound: 0, details: [] }
  
  for (const [projectName, masterplanFileId] of Object.entries(projectData)) {
    try {
      const res = await db.collection('projects').where({ name: projectName }).get()
      
      if (res.data.length === 0) {
        results.notFound++
        results.details.push({ projectName, status: 'not_found' })
        continue
      }
      
      await db.collection('projects').doc(res.data[0]._id).update({
        data: {
          masterplanFileId: masterplanFileId,
          updatedAt: db.serverDate()
        }
      })
      
      results.success++
      results.details.push({ projectName, status: 'success' })
      
    } catch (err) {
      results.failed++
      results.details.push({ projectName, status: 'error', message: err.message })
    }
  }
  
  return {
    success: true,
    message: `更新完成：成功 ${results.success}，未找到 ${results.notFound}，失败 ${results.failed}`,
    data: results
  }
}