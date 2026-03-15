/**
 * 云函数：manageRegionMap - 管理区域地图图片
 * 功能：上传、查询、更新、删除区域地图图片
 */

const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const { action, region, imageFileId } = event
  
  switch (action) {
    case 'upload':
      return await uploadRegionMap(region, imageFileId)
    case 'list':
      return await listRegionMaps()
    case 'get':
      return await getRegionMap(region)
    case 'delete':
      return await deleteRegionMap(region)
    default:
      return { success: false, message: '未知操作' }
  }
}

/**
 * 上传区域地图
 */
async function uploadRegionMap(region, imageFileId) {
  if (!region || !imageFileId) {
    return { success: false, message: '缺少必要参数' }
  }
  
  try {
    // 检查是否已存在
    const existing = await db.collection('regionMaps')
      .where({ region })
      .get()
    
    if (existing.data.length > 0) {
      // 更新
      await db.collection('regionMaps')
        .doc(existing.data[0]._id)
        .update({
          data: {
            imageFileId,
            updatedAt: db.serverDate()
          }
        })
      
      return {
        success: true,
        message: '区域地图已更新',
        data: { region, imageFileId }
      }
    } else {
      // 新增
      await db.collection('regionMaps').add({
        data: {
          region,
          imageFileId,
          createdAt: db.serverDate(),
          updatedAt: db.serverDate()
        }
      })
      
      return {
        success: true,
        message: '区域地图已上传',
        data: { region, imageFileId }
      }
    }
  } catch (error) {
    return { success: false, message: error.message }
  }
}

/**
 * 获取所有区域地图
 */
async function listRegionMaps() {
  try {
    const result = await db.collection('regionMaps')
      .orderBy('createdAt', 'desc')
      .get()
    
    return {
      success: true,
      data: result.data
    }
  } catch (error) {
    return { success: false, message: error.message }
  }
}

/**
 * 获取指定区域地图
 */
async function getRegionMap(region) {
  try {
    const result = await db.collection('regionMaps')
      .where({ region })
      .limit(1)
      .get()
    
    return {
      success: true,
      data: result.data[0] || null
    }
  } catch (error) {
    return { success: false, message: error.message }
  }
}

/**
 * 删除区域地图
 */
async function deleteRegionMap(region) {
  try {
    const result = await db.collection('regionMaps')
      .where({ region })
      .get()
    
    if (result.data.length > 0) {
      await db.collection('regionMaps')
        .doc(result.data[0]._id)
        .remove()
      
      return { success: true, message: '区域地图已删除' }
    } else {
      return { success: false, message: '区域地图不存在' }
    }
  } catch (error) {
    return { success: false, message: error.message }
  }
}
