/**
 * 数据库工具函数
 * 统一处理小程序端的分页查询（limit最大20）
 */

const db = wx.cloud.database()

/**
 * 分页查询所有项目数据
 * @param {string} collection - 集合名称，默认 'projects'
 * @param {object} options - 查询选项
 * @param {object} options.where - 查询条件
 * @param {string} options.orderBy - 排序字段
 * @param {boolean} options.desc - 是否降序，默认 true
 * @returns {Promise<Array>} 所有数据
 */
function fetchAll(collection = 'projects', options = {}) {
  const MAX_LIMIT = 20 // 小程序端硬性限制
  
  return new Promise((resolve, reject) => {
    // 先获取总数
    let query = db.collection(collection)
    if (options.where) {
      query = query.where(options.where)
    }
    
    query.count().then(countResult => {
      const total = countResult.total
      
      if (total === 0) {
        resolve([])
        return
      }
      
      // 计算查询次数
      const batchTimes = Math.ceil(total / MAX_LIMIT)
      const tasks = []
      
      for (let i = 0; i < batchTimes; i++) {
        let taskQuery = db.collection(collection)
        if (options.where) {
          taskQuery = taskQuery.where(options.where)
        }
        if (options.orderBy) {
          taskQuery = taskQuery.orderBy(options.orderBy, options.desc === false ? 'asc' : 'desc')
        }
        tasks.push(taskQuery.skip(i * MAX_LIMIT).limit(MAX_LIMIT).get())
      }
      
      // 并行执行并合并结果
      Promise.all(tasks).then(results => {
        let allData = []
        results.forEach(result => {
          allData = allData.concat(result.data)
        })
        resolve(allData)
      }).catch(err => {
        console.error('分页查询失败:', err)
        reject(err)
      })
    }).catch(err => {
      console.error('获取总数失败:', err)
      reject(err)
    })
  })
}

/**
 * 简化版：获取所有项目
 * @returns {Promise<Array>}
 */
function fetchAllProjects() {
  return fetchAll('projects')
}

/**
 * 获取排行榜数据
 * @param {Array} allData - 所有数据
 * @param {string} field - 排序字段
 * @param {number} limit - 限制数量
 * @returns {Array} 排行榜数据
 */
function getRankingFromData(allData, field, limit = 10) {
  const sortedData = allData
    .sort((a, b) => (b[field] || 0) - (a[field] || 0))
    .slice(0, limit)
  
  return sortedData.map((item, index) => ({
    rank: index + 1,
    rankClass: index + 1 <= 3 ? `rank-${index + 1}` : 'rank-other',
    name: item.name,
    region: item.region,
    subarea: item.subarea,
    value: item[field] || 0,
    avgPrice: item.avgPrice || 0
  }))
}

/**
 * 带缓存的分页查询
 * @param {string} cacheKey - 缓存键名
 * @param {number} duration - 缓存时长（毫秒），默认1小时
 * @param {Function> fetchFn - 获取数据的函数
 * @returns {Promise<any>}
 */
async function fetchWithCache(cacheKey, duration, fetchFn) {
  const CACHE_PREFIX = 'db_cache_'
  
  // 检查缓存
  const cached = wx.getStorageSync(CACHE_PREFIX + cacheKey)
  const cacheTime = wx.getStorageSync(CACHE_PREFIX + cacheKey + '_time')
  
  if (cached && cacheTime && (Date.now() - cacheTime < duration)) {
    console.log('使用缓存数据:', cacheKey)
    return cached
  }
  
  // 获取新数据
  const data = await fetchFn()
  
  // 存储缓存
  wx.setStorageSync(CACHE_PREFIX + cacheKey, data)
  wx.setStorageSync(CACHE_PREFIX + cacheKey + '_time', Date.now())
  
  return data
}

module.exports = {
  fetchAll,
  fetchAllProjects,
  getRankingFromData,
  fetchWithCache
}
