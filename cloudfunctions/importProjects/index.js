/**
* 云函数：importProjects - 从云存储导入CSV数据
* 功能：读取云存储CSV文件，解析并更新数据库
* 支持：全量覆盖(replace)、增量合并(merge)模式
*/

const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

exports.main = async (event, context) => {
  const { fileID, mode = 'merge' } = event
  const startTime = Date.now()
  
  if (!fileID) {
    return { success: false, message: '缺少文件ID(fileID)参数' }
  }
  
  try {
    console.log(`开始导入，模式: ${mode}, 文件: ${fileID}`)
    
    // 1. 下载云存储文件
    console.log('下载文件...')
    const downloadResult = await cloud.downloadFile({ fileID })
    const fileBuffer = downloadResult.fileContent
    
    // 2. 解析CSV
    console.log('解析CSV...')
    const parseResult = parseCSV(fileBuffer.toString('utf8'))
    
    if (parseResult.errors.length > 0) {
      console.log(`CSV解析有 ${parseResult.errors.length} 个错误`)
    }
    
    // 3. 更新数据库
    console.log(`准备导入 ${parseResult.projects.length} 个项目...`)
    const importResult = await importToDatabase(parseResult.projects, mode)
    
    // 4. 生成排行榜
    console.log('生成排行榜...')
    let rankingStats = null
    try {
      rankingStats = await generateRankings()
    } catch (e) {
      console.error('排行榜生成失败:', e)
    }
    
    // 5. 更新区域统计
    console.log('更新区域统计...')
    await updateRegionStats()
    
    // 6. 记录导入日志
    const duration = Date.now() - startTime
    const logData = {
      fileID,
      fileName: extractFileName(fileID),
      fileSize: fileBuffer.length,
      totalRows: parseResult.totalRows,
      successCount: importResult.successCount,
      errorCount: importResult.errorCount + parseResult.errors.length,
      errorDetails: [...parseResult.errors, ...importResult.errors].slice(0, 10),
      duration,
      mode,
      rankingStats,
      createdAt: db.serverDate()
    }
    
    await db.collection('importLogs').add({ data: logData })
    
    console.log(`导入完成，耗时 ${duration}ms`)
    
    return {
      success: true,
      message: '导入成功',
      stats: {
        totalRows: parseResult.totalRows,
        successCount: importResult.successCount,
        errorCount: importResult.errorCount,
        duration
      },
      rankings: rankingStats
    }
    
  } catch (error) {
    console.error('导入失败:', error)
    
    // 记录失败日志
    try {
      await db.collection('importLogs').add({
        data: {
          fileID,
          fileName: extractFileName(fileID),
          success: false,
          error: error.message,
          createdAt: db.serverDate()
        }
      })
    } catch (e) {
      console.error('记录日志失败:', e)
    }
    
    return {
      success: false,
      message: error.message,
      stack: error.stack
    }
  }
}

/**
* 从文件ID提取文件名
*/
function extractFileName(fileID) {
  const parts = fileID.split('/')
  return parts[parts.length - 1] || fileID
}

/**
* 解析CSV文件
*/
function parseCSV(content) {
  const result = {
    projects: [],
    errors: [],
    totalRows: 0
  }
  
  // 去除BOM标记
  if (content.charCodeAt(0) === 0xFEFF) {
    content = content.slice(1)
  }
  
  const lines = content.split(/\r?\n/)
  
  // 跳过前两行（标题行）
  const dataLines = lines.slice(2).filter(line => line.trim())
  result.totalRows = dataLines.length
  
  let projectCounter = 1
  
  for (let i = 0; i < dataLines.length; i++) {
    const line = dataLines[i]
    
    try {
      const columns = parseCSVLine(line)
      
      // 基础字段
      const projectName = columns[0]
      const tag1 = columns[1]
      const tag2 = columns[2]
      const tag3 = columns[3]
      const region = columns[4]
      const subarea = columns[5]
      
      // 跳过无效数据
      if (!projectName || !region || !subarea) {
        result.errors.push(`行${i + 3}: 缺少必要字段`)
        continue
      }
      
      // 解析各面积段数据
      const areaRanges = [
        { range: 'under90', ...parseAreaData(columns, 6) },
        { range: '90to120', ...parseAreaData(columns, 14) },
        { range: '120to150', ...parseAreaData(columns, 22) },
        { range: '150to180', ...parseAreaData(columns, 30) },
        { range: '180to200', ...parseAreaData(columns, 38) },
        { range: 'over200', ...parseAreaData(columns, 46) }
      ]
      
      // 解析合计数据
      const totalInventory = parseNumber(columns[54])
      const totalMarchSub = parseNumber(columns[55])
      const totalY2026Deal = parseNumber(columns[56])
      const totalJanFebDeal = parseNumber(columns[57])
      const totalMarchDeal = parseNumber(columns[58])
      const yesterdaySub = parseNumber(columns[59])
      
      // 解析主力户型
      const mainLayouts = []
      for (let j = 60; j <= 67; j++) {
        const layoutArea = parseNumber(columns[j])
        if (layoutArea > 0) {
          mainLayouts.push({ area: layoutArea, imageFileId: '' })
        }
      }
      
      // 项目动态
      const projectNews = columns[68] || ''
      
      // 计算总库存
      const calculatedInventory = areaRanges.reduce((sum, area) => sum + area.inventory, 0)
      const finalInventory = totalInventory > 0 ? totalInventory : calculatedInventory
      
      // 计算总成交套数
      const totalDealCount = areaRanges.reduce((sum, area) => sum + area.dealCount, 0)
      
      // 计算平均单价（加权平均）
      let totalAmount = 0
      let totalDealArea = 0
      areaRanges.forEach(area => {
        if (area.price > 0 && area.dealCount > 0) {
          totalAmount += area.price * area.dealCount
          totalDealArea += area.dealCount
        }
      })
      const avgPrice = totalDealArea > 0 ? Math.round(totalAmount / totalDealArea) : 0
      
      // 收集标签
      const tags = [tag1, tag2, tag3].filter(t => t && t !== '')
      
      result.projects.push({
        id: `project_${projectCounter++}`,
        name: projectName,
        tags,
        areaRanges,
        totalInventory: finalInventory,
        totalMarchSub,
        totalY2026Deal,
        totalJanFebDeal,
        totalMarchDeal,
        totalDealCount,
        yesterdaySub,
        avgPrice,
        region,
        subarea,
        mainLayouts,
        projectNews,
        address: '',
        location: null,
        masterplanFileId: '',
        createdAt: db.serverDate(),
        updatedAt: db.serverDate()
      })
      
    } catch (e) {
      result.errors.push(`行${i + 3}: ${e.message}`)
    }
  }
  
  return result
}

/**
* 解析CSV行
*/
function parseCSVLine(line) {
  const result = []
  let current = ''
  let inQuotes = false
  
  for (let i = 0; i < line.length; i++) {
    const char = line[i]
    
    if (char === '"') {
      inQuotes = !inQuotes
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim())
      current = ''
    } else {
      current += char
    }
  }
  
  result.push(current.trim())
  return result
}

/**
* 解析数字
*/
function parseNumber(value) {
  if (!value || value === '') return 0
  const num = parseFloat(value)
  return isNaN(num) ? 0 : num
}

/**
* 解析面积段数据
*/
function parseAreaData(columns, startIndex) {
  return {
    supply: parseNumber(columns[startIndex]),
    dealCount: parseNumber(columns[startIndex + 1]),
    price: parseNumber(columns[startIndex + 2]),
    inventory: parseNumber(columns[startIndex + 3]),
    marchSub: parseNumber(columns[startIndex + 4]),
    marchDeal: parseNumber(columns[startIndex + 5]),
    y2026Deal: parseNumber(columns[startIndex + 6]),
    janFebDeal: parseNumber(columns[startIndex + 7])
  }
}

/**
* 导入数据到数据库 - 使用增量更新保留非结构化数据
*/
async function importToDatabase(projects, mode) {
  const result = { successCount: 0, errorCount: 0, errors: [] }
  
  // 仅清空不存在的项目（可选项）
  if (mode === 'replace') {
    console.log('保留现有项目，仅更新数据...')
  }
  
  // 批量更新或插入
  const BATCH_SIZE = 20
  
  for (let i = 0; i < projects.length; i += BATCH_SIZE) {
    const batch = projects.slice(i, i + BATCH_SIZE)
    
    try {
      const updatePromises = batch.map(async (project) => {
        // 查找现有项目
        const existing = await db.collection('projects')
          .where({ name: project.name })
          .get()
        
        if (existing.data.length > 0) {
          // 项目存在：使用 $set 更新，保留非结构化数据
          const docId = existing.data[0]._id
          const existingData = existing.data[0]
          
          // 构建更新数据（仅更新结构化字段）
          const updateData = {
            tags: project.tags,
            areaRanges: project.areaRanges,
            totalInventory: project.totalInventory,
            totalMarchSub: project.totalMarchSub,
            totalY2026Deal: project.totalY2026Deal,
            totalJanFebDeal: project.totalJanFebDeal,
            totalMarchDeal: project.totalMarchDeal,
            totalDealCount: project.totalDealCount,
            yesterdaySub: project.yesterdaySub,
            avgPrice: project.avgPrice,
            region: project.region,
            subarea: project.subarea,
            projectNews: project.projectNews,
            // 更新主力户型面积，但保留现有的图片URL
            mainLayouts: mergeMainLayouts(
              project.mainLayouts, 
              existingData.mainLayouts || []
            ),
            updatedAt: db.serverDate()
          }
          
          // 仅更新存在的字段，不覆盖 masterplanFileId、location、address
          return db.collection('projects')
            .doc(docId)
            .update({ data: updateData })
        } else {
          // 项目不存在：创建新项目
          return db.collection('projects').add({ data: project })
        }
      })
      
      await Promise.all(updatePromises)
      result.successCount += batch.length
      console.log(`已处理 ${result.successCount}/${projects.length}`)
    } catch (e) {
      result.errorCount += batch.length
      result.errors.push(`批次${Math.floor(i / BATCH_SIZE)}: ${e.message}`)
    }
  }
  
  return result
}

/**
* 合并主力户型数据：更新面积，保留图片URL
*/
function mergeMainLayouts(newLayouts, existingLayouts) {
  return newLayouts.map(newLayout => {
    // 查找相同面积的现有户型
    const existing = existingLayouts.find(e => e.area === newLayout.area)
    
    return {
      area: newLayout.area,
      // 如果已有图片URL则保留，否则为空
      imageFileId: existing?.imageFileId || ''
    }
  })
}

/**
* 清空集合
*/
async function clearCollection(collectionName) {
  const MAX_LIMIT = 100
  const MAX_DURATION = 30000 // 30秒超时
  const startTime = Date.now()
  let totalDeleted = 0
  
  while (Date.now() - startTime < MAX_DURATION) {
    try {
      const result = await db.collection(collectionName).limit(MAX_LIMIT).get()
      
      if (result.data.length === 0) break
      
      const deletePromises = result.data.map(doc =>
        db.collection(collectionName).doc(doc._id).remove()
      )
      await Promise.all(deletePromises)
      
      totalDeleted += result.data.length
      
      if (result.data.length < MAX_LIMIT) break
    } catch (e) {
      console.error('清空集合失败:', e)
      break
    }
  }
  
  if (Date.now() - startTime >= MAX_DURATION) {
    console.warn('清空集合超时，已删除', totalDeleted, '条记录')
  }
}

/**
* 更新区域统计
*/
async function updateRegionStats() {
  // 获取所有项目
  const MAX_LIMIT = 100
  const countResult = await db.collection('projects').count()
  const total = countResult.total
  
  if (total === 0) return
  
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
  
  // 统计区域数据
  const regionsMap = {}
  
  projects.forEach(project => {
    const region = project.region
    if (!regionsMap[region]) {
      regionsMap[region] = {
        totalProjects: 0,
        totalInventory: 0,
        totalMarchSub: 0,
        totalY2026Deal: 0,
        totalJanFebDeal: 0,
        yesterdaySub: 0
      }
    }
    
    regionsMap[region].totalProjects++
    regionsMap[region].totalInventory += project.totalInventory || 0
    regionsMap[region].totalMarchSub += project.totalMarchSub || 0
    regionsMap[region].totalY2026Deal += project.totalY2026Deal || 0
    regionsMap[region].totalJanFebDeal += project.totalJanFebDeal || 0
    regionsMap[region].yesterdaySub += project.yesterdaySub || 0
  })
  
  // 清空并重建
  await clearCollection('regionStats')
  
  for (const region in regionsMap) {
    await db.collection('regionStats').add({
      data: {
        name: region,
        ...regionsMap[region],
        createdAt: db.serverDate()
      }
    })
  }
}

/**
* 生成排行榜
*/
async function generateRankings() {
  const today = new Date().toISOString().split('T')[0]
  
  // 获取所有项目
  const MAX_LIMIT = 100
  const countResult = await db.collection('projects').count()
  const total = countResult.total
  
  if (total === 0) return { message: '无项目数据' }
  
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
  
  // 计算排行榜
  const y2026DealRankings = calculateY2026DealRanking(projects)
  const marchSubRankings = calculateMarchSubRanking(projects)
  const yesterdaySubRankings = calculateYesterdaySubRanking(projects)
  
  // 获取昨日排行榜
  const yesterday = new Date(Date.now() - 86400000)
  const yesterdayStr = yesterday.toISOString().split('T')[0]
  
  const yesterdayRanking = await db.collection('rankings')
    .where({ date: yesterdayStr })
    .get()
  
  const yesterdayY2026DealRanking = yesterdayRanking.data[0]?.y2026Deal?.rankings || []
  const yesterdayMarchSubRanking = yesterdayRanking.data[0]?.marchSub?.rankings || []
  const yesterdayYesterdaySubRanking = yesterdayRanking.data[0]?.yesterdaySub?.rankings || []
  
  // 添加趋势
  const y2026DealWithTrend = y2026DealRankings.map((item, index) => ({
    ...item,
    trend: calculateTrend(item.projectId, index + 1, yesterdayY2026DealRanking)
  }))
  
  const marchSubWithTrend = marchSubRankings.map((item, index) => ({
    ...item,
    trend: calculateTrend(item.projectId, index + 1, yesterdayMarchSubRanking)
  }))
  
  const yesterdaySubWithTrend = yesterdaySubRankings.map((item, index) => ({
    ...item,
    trend: calculateTrend(item.projectId, index + 1, yesterdayYesterdaySubRanking)
  }))
  
  // 保存排行榜
  const rankingData = {
    date: today,
    y2026Deal: { count: y2026DealWithTrend.length, rankings: y2026DealWithTrend },
    marchSub: { count: marchSubWithTrend.length, rankings: marchSubWithTrend },
    yesterdaySub: { count: yesterdaySubWithTrend.length, rankings: yesterdaySubWithTrend },
    createdAt: db.serverDate(),
    updatedAt: db.serverDate()
  }
  
  const existRanking = await db.collection('rankings').where({ date: today }).get()
  
  if (existRanking.data.length > 0) {
    await db.collection('rankings').doc(existRanking.data[0]._id).update({ data: rankingData })
  } else {
    await db.collection('rankings').add({ data: rankingData })
  }
  
  return {
    y2026Deal: y2026DealWithTrend.length,
    marchSub: marchSubWithTrend.length,
    yesterdaySub: yesterdaySubWithTrend.length
  }
}

function calculateTrend(projectId, currentRank, yesterdayRanking) {
  if (!yesterdayRanking || yesterdayRanking.length === 0) return 'new'
  const yesterdayItem = yesterdayRanking.find(item => item.projectId === projectId)
  if (!yesterdayItem) return 'new'
  const diff = yesterdayItem.rank - currentRank
  if (diff > 0) return 'up'
  if (diff < 0) return 'down'
  return 'same'
}

function calculateY2026DealRanking(projects) {
  return projects
    .filter(p => p.totalY2026Deal && p.totalY2026Deal > 0)
    .map(p => ({
      rank: 0,
      projectId: p.id || p._id,
      projectName: p.name,
      region: p.region,
      subarea: p.subarea,
      totalY2026Deal: p.totalY2026Deal,
      value: p.totalY2026Deal,
      avgPrice: p.avgPrice || 0,
      areaDetails: (p.areaRanges || []).map(a => ({ range: a.range, y2026Deal: a.y2026Deal }))
    }))
    .sort((a, b) => b.totalY2026Deal - a.totalY2026Deal || b.avgPrice - a.avgPrice)
    .slice(0, 20)
    .map((item, index) => ({ ...item, rank: index + 1 }))
}

function calculateMarchSubRanking(projects) {
  return projects
    .filter(p => p.totalMarchSub && p.totalMarchSub > 0)
    .map(p => ({
      rank: 0,
      projectId: p.id || p._id,
      projectName: p.name,
      region: p.region,
      subarea: p.subarea,
      totalMarchSub: p.totalMarchSub,
      value: p.totalMarchSub,
      avgPrice: p.avgPrice || 0,
      areaDetails: (p.areaRanges || []).map(a => ({ range: a.range, marchSub: a.marchSub }))
    }))
    .sort((a, b) => b.totalMarchSub - a.totalMarchSub || b.avgPrice - a.avgPrice)
    .slice(0, 20)
    .map((item, index) => ({ ...item, rank: index + 1 }))
}

function calculateYesterdaySubRanking(projects) {
  return projects
    .filter(p => p.yesterdaySub && p.yesterdaySub > 0)
    .map(p => ({
      rank: 0,
      projectId: p.id || p._id,
      projectName: p.name,
      region: p.region,
      subarea: p.subarea,
      yesterdaySub: p.yesterdaySub,
      value: p.yesterdaySub,
      avgPrice: p.avgPrice || 0,
      areaDetails: (p.areaRanges || []).map(a => ({ range: a.range, inventory: a.inventory }))
    }))
    .sort((a, b) => b.yesterdaySub - a.yesterdaySub || b.avgPrice - a.avgPrice)
    .slice(0, 10)
    .map((item, index) => ({ ...item, rank: index + 1 }))
}