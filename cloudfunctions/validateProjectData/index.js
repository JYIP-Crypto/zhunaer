// 云函数：validateProjectData - 数据完整性校验
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

const VALIDATION_RULES = {
  basic: { required: ['name', 'region', 'subarea'] },
  price: { required: ['avgPrice'] },
  location: { required: ['location'] }
}

function validateFieldCompleteness(project) {
  const result = { isValid: true, missingFields: [], emptyFields: [] }
  
  VALIDATION_RULES.basic.required.forEach(field => {
    if (!project[field] || project[field] === '') {
      result.missingFields.push({ field, description: `缺少必填字段：${field}` })
      result.isValid = false
    }
  })
  
  if (!project.avgPrice || project.avgPrice === 0) {
    result.emptyFields.push({ field: 'avgPrice', description: '均价为空或为0' })
    result.isValid = false
  }
  
  if (!project.location || !project.location.latitude) {
    result.missingFields.push({ field: 'location', description: '缺少位置坐标' })
    result.isValid = false
  }
  
  if (!project.areaRanges || project.areaRanges.length === 0) {
    result.missingFields.push({ field: 'areaRanges', description: '缺少户型数据' })
    result.isValid = false
  }
  
  return result
}

function validateAndTagProject(project) {
  const completenessResult = validateFieldCompleteness(project)
  let score = 100
  score -= completenessResult.missingFields.length * 20
  score -= completenessResult.emptyFields.length * 5
  score = Math.max(0, score)
  
  return {
    ...project,
    _validation: {
      isValid: completenessResult.isValid,
      score,
      completeness: completenessResult,
      validatedAt: new Date().toISOString()
    }
  }
}

exports.main = async (event, context) => {
  const { returnValidOnly = false, minScore = 0 } = event
  
  try {
    const MAX_LIMIT = 100
    const countResult = await db.collection('projects').count()
    const total = countResult.total
    const batchTimes = Math.ceil(total / MAX_LIMIT)
    
    let allProjects = []
    for (let i = 0; i < batchTimes; i++) {
      const result = await db.collection('projects').skip(i * MAX_LIMIT).limit(MAX_LIMIT).get()
      allProjects = allProjects.concat(result.data)
    }
    
    const validatedProjects = allProjects.map(project => validateAndTagProject(project))
    
    let filteredProjects = validatedProjects
    if (returnValidOnly) filteredProjects = validatedProjects.filter(p => p._validation.isValid)
    if (minScore > 0) filteredProjects = filteredProjects.filter(p => p._validation.score >= minScore)
    
    return { success: true, data: { projects: filteredProjects, count: filteredProjects.length } }
  } catch (error) {
    return { success: false, error: error.message }
  }
}