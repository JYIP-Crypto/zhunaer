/**
* 云函数：geocodeProjects - 批量获取楼盘经纬度
* 优化版：支持多地图源（腾讯/高德）+ 多搜索策略
*/

const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const axios = require('axios')

// 腾讯地图 API Key
const TENCENT_MAP_KEY = 'D77BZ-GUREW-4KJRR-YA2PP-6SXFV-KTBLQ'
// 高德地图 API Key
const AMAP_KEY = '2a652d151144d4b96afe23904abc6207'

exports.main = async (event, context) => {
  const { action = 'geocode', force = false, batch = 0, batchSize = 50 } = event
  
  try {
    if (action === 'status') {
      return await getStatus()
    }
    
    // batch: 批次号（从0开始）
    // batchSize: 每批处理数量，默认50个
    // force=true 强制重新获取所有楼盘坐标
    return await geocodeProjects(force, batch, batchSize)
    
  } catch (error) {
    console.error('操作失败:', error)
    return {
      success: false,
      message: error.message,
      stack: error.stack
    }
  }
}

/**
* 获取状态
*/
async function getStatus() {
  const countResult = await db.collection('projects').count()
  const total = countResult.total
  
  // 修正：检查 location.latitude 是否存在，而不是 location 是否存在
  // 空对象 {} 不应该被计为"有坐标"
  const withLocation = await db.collection('projects')
    .where({
      'location.latitude': db.command.exists(true)
    })
    .count()
  
  return {
    success: true,
    total: total,
    withLocation: withLocation.total,
    withoutLocation: total - withLocation.total
  }
}

/**
* 腾讯地图地理编码
*/
async function geocodeTencent(address) {
  const url = 'https://apis.map.qq.com/ws/geocoder/v1/'
  
  try {
    console.log(`[腾讯地图] 请求地址: ${url}`)
    console.log(`[腾讯地图] 参数: address=${address}, key=${TENCENT_MAP_KEY.substring(0, 8)}...`)
    
    const response = await axios.get(url, {
      params: { address, key: TENCENT_MAP_KEY },
      timeout: 10000
    })
    
    console.log(`[腾讯地图] 响应状态码: ${response.status}`)
    console.log(`[腾讯地图] 响应数据: ${JSON.stringify(response.data).substring(0, 200)}`)
    
    if (response.data.status === 0) {
      return {
        latitude: response.data.result.location.lat,
        longitude: response.data.result.location.lng,
        formatted_address: response.data.result.formatted_addresses?.recommend || response.data.result.address,
        source: 'tencent'
      }
    }
    console.log(`[腾讯地图] status 不为 0: ${response.data.status}, message: ${response.data.message}`)
    return null
  } catch (error) {
    console.error(`[腾讯地图] 请求异常: ${address}`)
    console.error(`[腾讯地图] 错误类型: ${error.constructor.name}`)
    console.error(`[腾讯地图] 错误消息: ${error.message}`)
    if (error.code) console.error(`[腾讯地图] 错误代码: ${error.code}`)
    if (error.response) {
      console.error(`[腾讯地图] 响应状态: ${error.response.status}`)
      console.error(`[腾讯地图] 响应数据: ${JSON.stringify(error.response.data)}`)
    }
    return null
  }
}

/**
* 高德地图地理编码
*/
async function geocodeAmap(address) {
  const url = 'https://restapi.amap.com/v3/geocode/geo'
  
  try {
    console.log(`[高德地图] 请求地址: ${url}`)
    console.log(`[高德地图] 参数: address=${address}, key=${AMAP_KEY.substring(0, 8)}...`)
    
    const response = await axios.get(url, {
      params: { address, key: AMAP_KEY, city: '南京' },
      timeout: 10000
    })
    
    console.log(`[高德地图] 响应状态码: ${response.status}`)
    console.log(`[高德地图] 响应数据: ${JSON.stringify(response.data).substring(0, 200)}`)
    
    if (response.data.status === '1' && response.data.geocodes && response.data.geocodes.length > 0) {
      const [lng, lat] = response.data.geocodes[0].location.split(',')
      return {
        latitude: parseFloat(lat),
        longitude: parseFloat(lng),
        formatted_address: response.data.geocodes[0].formatted_address,
        source: 'amap'
      }
    }
    console.log(`[高德地图] status 不为 1 或无结果: status=${response.data.status}, count=${response.data.count}`)
    return null
  } catch (error) {
    console.error(`[高德地图] 请求异常: ${address}`)
    console.error(`[高德地图] 错误类型: ${error.constructor.name}`)
    console.error(`[高德地图] 错误消息: ${error.message}`)
    if (error.code) console.error(`[高德地图] 错误代码: ${error.code}`)
    if (error.response) {
      console.error(`[高德地图] 响应状态: ${error.response.status}`)
      console.error(`[高德地图] 响应数据: ${JSON.stringify(error.response.data)}`)
    }
    return null
  }
}

/**
* 多策略获取坐标
* 依次尝试多种搜索方式
*/
async function getLocationWithStrategies(project) {
  const { name, region, subarea } = project
  
  // 定义搜索策略（按优先级排序）
  const searchStrategies = [
    // 策略1: 完整地址
    { address: `南京市${region}${subarea}${name}`, desc: '完整地址' },
    // 策略2: 楼盘名+建设中
    { address: `南京市${region}${subarea}${name}（建设中）`, desc: '建设中' },
    // 策略3: 简化地址（只保留楼盘名）
    { address: `南京市${name}`, desc: '简化地址' },
    // 策略4: 简化+建设中
    { address: `南京市${name}（建设中）`, desc: '简化+建设中' }
  ]
  
  // 定义地图源（按优先级排序）
  const mapSources = [
    { name: '腾讯地图', geocode: geocodeTencent },
    { name: '高德地图', geocode: geocodeAmap }
  ]
  
  // 遍历所有组合
  for (const source of mapSources) {
    for (const strategy of searchStrategies) {
      console.log(`尝试 ${source.name} - ${strategy.desc}: ${strategy.address}`)
      
      const location = await source.geocode(strategy.address)
      
      if (location) {
        console.log(`✓ 成功: ${source.name} - ${strategy.desc}`)
        return { ...location, strategy: strategy.desc }
      }
      
      // 避免请求过快
      await new Promise(resolve => setTimeout(resolve, 100))
    }
  }
  
  return null
}

/**
* 批量获取楼盘经纬度
* @param {boolean} force - 是否强制重新获取
* @param {number} batch - 批次号（从0开始）
* @param {number} batchSize - 每批处理数量
*/
async function geocodeProjects(force = false, batch = 0, batchSize = 50) {
  console.log(`开始获取楼盘经纬度... 批次: ${batch}, 每批: ${batchSize}个`)
  
  const stats = {
    total: 0,
    success: 0,
    failed: 0,
    skipped: 0,
    errors: [],
    batch: batch,
    batchSize: batchSize
  }
  
  // 获取所有项目
  const MAX_LIMIT = 100
  const countResult = await db.collection('projects').count()
  const total = countResult.total
  
  if (total === 0) {
    return { success: true, message: '没有楼盘数据' }
  }
  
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
  let allProjects = []
  results.forEach(result => {
    allProjects = allProjects.concat(result.data)
  })
  
  // 分批处理：只处理当前批次的项目
  const startIndex = batch * batchSize
  const endIndex = Math.min(startIndex + batchSize, allProjects.length)
  const projects = allProjects.slice(startIndex, endIndex)
  
  stats.total = allProjects.length
  console.log(`总数: ${allProjects.length}个, 当前批次: ${startIndex + 1}-${endIndex} (${projects.length}个)`)
  
  // 逐个处理楼盘
  for (let i = 0; i < projects.length; i++) {
    const project = projects[i]
    
    try {
      // 如果已有经纬度且非强制模式，跳过
      if (!force && project.location && project.location.latitude) {
        stats.skipped++
        console.log(`[${i + 1}/${projects.length}] 跳过 ${project.name}（已有经纬度）`)
        continue
      }
      
      console.log(`[${i + 1}/${projects.length}] 正在获取 ${project.name} 的经纬度...`)
      
      // 使用多策略获取坐标
      const location = await getLocationWithStrategies(project)
      
      if (location) {
        // 更新数据库
        await db.collection('projects').doc(project._id).update({
          data: {
            location: db.command.set({
              latitude: location.latitude,
              longitude: location.longitude
            }),
            address: location.formatted_address,
            locationSource: location.source,
            locationStrategy: location.strategy,
            updatedAt: db.serverDate()
          }
        })
        
        stats.success++
        console.log(`[${i + 1}/${projects.length}] ✓ ${project.name} 成功 (${location.source}-${location.strategy}): (${location.latitude}, ${location.longitude})`)
      } else {
        stats.failed++
        stats.errors.push({
          id: project.id,
          name: project.name,
          region: project.region,
          subarea: project.subarea,
          reason: '所有策略均失败'
        })
        console.log(`[${i + 1}/${projects.length}] ✗ ${project.name} 经纬度获取失败`)
      }
      
      // 避免请求过快
      await new Promise(resolve => setTimeout(resolve, 200))
      
    } catch (error) {
      stats.failed++
      stats.errors.push({
        id: project.id,
        name: project.name,
        reason: error.message
      })
      console.error(`[${i + 1}/${projects.length}] ${project.name} 处理失败:`, error.message)
    }
  }
  
  console.log('经纬度获取完成:', stats)
  
  const totalBatches = Math.ceil(stats.total / batchSize)
  const isLastBatch = (batch + 1) >= totalBatches
  
  return {
    success: true,
    message: isLastBatch ? '经纬度获取完成' : `批次 ${batch + 1}/${totalBatches} 完成`,
    stats: {
      total: stats.total,
      success: stats.success,
      failed: stats.failed,
      skipped: stats.skipped,
      processed: projects.length
    },
    batch: {
      current: batch,
      total: totalBatches,
      isLast: isLastBatch
    },
    errors: stats.errors.slice(0, 20)
  }
}