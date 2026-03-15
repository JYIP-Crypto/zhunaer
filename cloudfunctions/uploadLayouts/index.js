/**
* 云函数：上传户型图
*/

const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()

exports.main = async (event, context) => {
  const { action, data, projectName, area, imageFileId } = event
  
  switch (action) {
    case 'upload':
      // 上传户型图信息
      if (!data || !data.projectId) {
        return { success: false, message: '缺少项目ID' }
      }
      
      try {
        const res = await db.collection('projects')
          .where({ id: data.projectId })
          .update({
            data: {
              mainLayouts: data.layouts || [],
              updatedAt: db.serverDate()
            }
          })
        
        return { success: true, updated: res.stats.updated }
      } catch (err) {
        return { success: false, message: err.message }
      }
    
    case 'updateLayout':
      // 更新单个项目的单个户型图
      if (!projectName || !area || !imageFileId) {
        return { success: false, message: '缺少必要参数' }
      }
      
      try {
        // 查找项目
        const res = await db.collection('projects')
          .where({ name: projectName })
          .get()
        
        if (res.data.length === 0) {
          return { success: false, message: `未找到项目: ${projectName}` }
        }
        
        const project = res.data[0]
        const mainLayouts = project.mainLayouts || []
        
        // 查找是否已存在该面积的户型图
        const existingIndex = mainLayouts.findIndex(layout => layout.area === area)
        
        if (existingIndex >= 0) {
          // 更新已存在的户型图
          mainLayouts[existingIndex].imageFileId = imageFileId
        } else {
          // 添加新的户型图
          mainLayouts.push({ area, imageFileId })
        }
        
        // 更新数据库
        await db.collection('projects').doc(project._id).update({
          data: {
            mainLayouts,
            updatedAt: db.serverDate()
          }
        })
        
        return {
          success: true,
          message: '更新成功',
          data: project
        }
      } catch (err) {
        return { success: false, message: err.message }
      }
    
    default:
      return { success: false, message: '未知操作' }
  }
}