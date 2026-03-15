/**
* 数据管理页面
* 功能：上传CSV文件、查看导入进度、导入历史
*/

Page({
  data: {
    uploading: false,
    importing: false,
    importProgress: 0,
    lastImport: null,
    importLogs: [],
    currentFile: null,
    masterplanUploading: false,
    masterplanProgress: 0,
    masterplanResult: null,
    geocodeLoading: false,
    geocodeGenerating: false,
    geocodeStatus: null,
    geocodeResult: null,
    layoutUploading: false,
    layoutProgress: 0,
    layoutResult: null,
    mainLayoutsUpdating: false,
    mainLayoutsProgress: 0,
    mainLayoutsResult: null,
    snapshotLoading: false,
    snapshotResult: null
  },

  onLoad() {
    this.loadImportLogs()
  },

  onShow() {
    this.loadImportLogs()
  },

  /**
   * 加载导入历史
   */
  async loadImportLogs() {
    try {
      const res = await wx.cloud.callFunction({
        name: 'getImportLogs',
        data: { limit: 10 }
      })

      if (res.result.success) {
        const list = res.result.list.map(item => ({
          ...item,
          durationText: item.duration ? (item.duration / 1000).toFixed(1) + 's' : '0s'
        }))
        this.setData({
          importLogs: list,
          lastImport: list[0] || null
        })
      }
    } catch (error) {
      console.error('加载导入历史失败:', error)
    }
  },

  /**
   * 选择CSV文件
   */
  async chooseFile() {
    try {
      const res = await wx.chooseMessageFile({
        type: 'file',
        extension: ['csv']
      })

      if (res.tempFiles.length > 0) {
        const file = res.tempFiles[0]
        this.setData({ currentFile: file })
        
        wx.showModal({
          title: '确认导入',
          content: `即将导入文件：${file.name}\n大小：${this.formatFileSize(file.size)}`,
          success: (modalRes) => {
            if (modalRes.confirm) {
              this.uploadAndImport(file)
            }
          }
        })
      }
    } catch (error) {
      console.error('选择文件失败:', error)
      wx.showToast({ title: '选择文件失败', icon: 'error' })
    }
  },

  /**
   * 上传并导入
   */
  async uploadAndImport(file) {
    this.setData({ uploading: true, importProgress: 10 })
    
    try {
      // 1. 上传到云存储
      wx.showLoading({ title: '上传中...', mask: true })
      this.setData({ importProgress: 30 })
      
      const cloudPath = `imports/${Date.now()}_${file.name}`
      const uploadRes = await wx.cloud.uploadFile({
        cloudPath,
        filePath: file.path
      })

      this.setData({ importProgress: 60 })
      wx.hideLoading()

      // 2. 调用云函数导入（使用merge模式，保留非CSV字段）
      wx.showLoading({ title: '导入中...', mask: true })
      this.setData({ uploading: false, importing: true, importProgress: 70 })
      
      const importRes = await wx.cloud.callFunction({
        name: 'importProjects',
        data: { 
          fileID: uploadRes.fileID,
          mode: 'merge'  // 使用merge模式，保留地图坐标、总平图、户型图等非CSV字段
        }
      })

      wx.hideLoading()
      this.setData({ importProgress: 100 })

      if (importRes.result.success) {
        const stats = importRes.result.stats
        wx.showModal({
          title: '导入成功',
          content: `成功导入 ${stats.successCount} 条数据\n耗时 ${(stats.duration / 1000).toFixed(1)} 秒`,
          showCancel: false
        })
        
        // 刷新历史记录
        this.loadImportLogs()
      } else {
        throw new Error(importRes.result.message)
      }

    } catch (error) {
      wx.hideLoading()
      console.error('导入失败:', error)
      wx.showModal({
        title: '导入失败',
        content: error.message || '未知错误',
        showCancel: false
      })
    } finally {
      this.setData({ 
        uploading: false, 
        importing: false, 
        importProgress: 0,
        currentFile: null
      })
    }
  },

  /**
   * 格式化文件大小
   */
  formatFileSize(bytes) {
    if (bytes < 1024) return bytes + ' B'
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
  },

  /**
   * 格式化日期
   */
  formatDate(dateStr) {
    if (!dateStr) return '-'
    const date = new Date(dateStr)
    const month = (date.getMonth() + 1).toString().padStart(2, '0')
    const day = date.getDate().toString().padStart(2, '0')
    const hour = date.getHours().toString().padStart(2, '0')
    const minute = date.getMinutes().toString().padStart(2, '0')
    return `${month}-${day} ${hour}:${minute}`
  },

  /**
   * 查看日志详情
   */
  viewLogDetail(e) {
    const log = e.currentTarget.dataset.log
    
    if (!log) return
    
    let content = `文件：${log.fileName}\n`
    content += `大小：${this.formatFileSize(log.fileSize)}\n`
    content += `耗时：${(log.duration / 1000).toFixed(1)} 秒\n`
    content += `成功：${log.successCount || 0} 条\n`
    content += `失败：${log.errorCount || 0} 条`
    
    if (log.errorDetails && log.errorDetails.length > 0) {
      content += '\n\n错误详情：\n' + log.errorDetails.slice(0, 3).join('\n')
    }
    
    wx.showModal({
      title: '导入详情',
      content,
      showCancel: false
    })
  },

  /**
   * 下拉刷新
   */
  async onPullDownRefresh() {
    await this.loadImportLogs()
    wx.stopPullDownRefresh()
  },

  /**
   * 选择总平图
   */
  async chooseMasterplan() {
    try {
      const res = await wx.chooseMedia({
        count: 1,
        mediaType: ['image']
      })
      
      if (res.tempFiles.length > 0) {
        const file = res.tempFiles[0]
        
        // 从文件名解析楼盘名称
        const fileName = file.tempFilePath.split('/').pop()
        const projectName = this.parseProjectName(fileName)
        
        if (!projectName) {
          wx.showModal({
            title: '解析失败',
            content: '无法从文件名识别楼盘名称，请确保文件名包含楼盘中文名称',
            showCancel: false
          })
          return
        }
        
        wx.showModal({
          title: '确认上传',
          content: `识别楼盘：${projectName}\n是否上传此总平图？`,
          success: (modalRes) => {
            if (modalRes.confirm) {
              this.uploadMasterplan(file.tempFilePath, projectName)
            }
          }
        })
      }
    } catch (error) {
      console.error('选择图片失败:', error)
      wx.showToast({ title: '选择失败', icon: 'error' })
    }
  },

  /**
   * 从文件名解析楼盘名称
   * 支持格式：xxx楼盘名称.xxx、楼盘名称_xxx.xxx、楼盘名称.xxx
   */
  parseProjectName(fileName) {
    // 移除扩展名
    let name = fileName.replace(/\.(png|jpg|jpeg|webp)$/i, '')
    
    // 尝试匹配中文字符（楼盘名称通常是中文）
    const chineseMatch = name.match(/[\u4e00-\u9fa5]+/g)
    if (chineseMatch && chineseMatch.length > 0) {
      // 取最长的中文部分作为楼盘名称
      return chineseMatch.reduce((a, b) => a.length >= b.length ? a : b)
    }
    
    return null
  },

  /**
   * 上传总平图
   */
  async uploadMasterplan(tempFilePath, projectName) {
    this.setData({ masterplanUploading: true, masterplanProgress: 0, masterplanResult: null })
    
    try {
      // 1. 上传到云存储
      this.setData({ masterplanProgress: 30 })
      const cloudPath = `masterplans/${projectName}_${Date.now()}.png`
      
      const uploadRes = await wx.cloud.uploadFile({
        cloudPath,
        filePath: tempFilePath
      })
      
      this.setData({ masterplanProgress: 60 })
      
      // 2. 更新数据库
      const updateRes = await wx.cloud.callFunction({
        name: 'updateMasterplan',
        data: {
          action: 'updateOne',
          projectName: projectName,
          masterplanFileId: uploadRes.fileID
        }
      })
      
      this.setData({ masterplanProgress: 100 })
      
      if (updateRes.result.success) {
        this.setData({
          masterplanResult: {
            success: true,
            projectName: projectName,
            project: updateRes.result.data
          }
        })
        wx.showToast({ title: '上传成功', icon: 'success' })
      } else {
        this.setData({
          masterplanResult: {
            success: false,
            projectName: projectName,
            message: updateRes.result.message
          }
        })
        wx.showToast({ title: '匹配失败', icon: 'error' })
      }
      
    } catch (error) {
      console.error('上传失败:', error)
      this.setData({
        masterplanResult: {
          success: false,
          projectName: projectName,
          message: error.message
        }
      })
      wx.showToast({ title: '上传失败', icon: 'error' })
    } finally {
      this.setData({ masterplanUploading: false, masterplanProgress: 0 })
    }
  },

  /**
   * 跳转到项目详情页
   */
  goToProject(e) {
    const project = e.currentTarget.dataset.project
    if (project) {
      wx.navigateTo({
        url: `/pages/house/detail/index?region=${project.region}&subarea=${project.subarea}&projectName=${encodeURIComponent(project.name)}`
      })
    }
  },

  /**
   * 选择户型图
   */
  async chooseLayout() {
    try {
      const res = await wx.chooseMedia({
        count: 1,
        mediaType: ['image']
      })
      
      if (res.tempFiles.length > 0) {
        const file = res.tempFiles[0]
        
        // 从文件名解析楼盘名称和面积
        const fileName = file.tempFilePath.split('/').pop()
        const parsed = this.parseLayoutInfo(fileName)
        
        if (!parsed.projectName) {
          wx.showModal({
            title: '解析失败',
            content: '无法从文件名识别楼盘名称，请确保文件名包含楼盘中文名称',
            showCancel: false
          })
          return
        }
        
        if (!parsed.area) {
          wx.showModal({
            title: '解析失败',
            content: '无法从文件名识别面积，请确保文件名包含数字面积（如：165）',
            showCancel: false
          })
          return
        }
        
        wx.showModal({
          title: '确认上传',
          content: `识别楼盘：${parsed.projectName}\n面积：${parsed.area}㎡\n是否上传此户型图？`,
          success: (modalRes) => {
            if (modalRes.confirm) {
              this.uploadLayout(file.tempFilePath, parsed.projectName, parsed.area)
            }
          }
        })
      }
    } catch (error) {
      console.error('选择图片失败:', error)
      wx.showToast({ title: '选择失败', icon: 'error' })
    }
  },

  /**
   * 从文件名解析楼盘名称和面积
   * 支持格式：xxx楼盘名_xxx_165.png、楼盘名_165.png、165_楼盘名.png
   */
  parseLayoutInfo(fileName) {
    // 移除扩展名
    let name = fileName.replace(/\.(png|jpg|jpeg|webp)$/i, '')
    
    // 提取面积（数字）
    const areaMatch = name.match(/(\d{2,4})/g)
    const area = areaMatch ? parseInt(areaMatch[0]) : null
    
    // 尝试匹配中文字符（楼盘名称通常是中文）
    const chineseMatch = name.match(/[\u4e00-\u9fa5]+/g)
    const projectName = chineseMatch && chineseMatch.length > 0 
      ? chineseMatch.reduce((a, b) => a.length >= b.length ? a : b)
      : null
    
    return { projectName, area }
  },

  /**
   * 上传户型图
   */
  async uploadLayout(tempFilePath, projectName, area) {
    this.setData({ layoutUploading: true, layoutProgress: 0, layoutResult: null })
    
    try {
      // 1. 上传到云存储
      this.setData({ layoutProgress: 30 })
      const cloudPath = `layouts/${projectName}_${area}_${Date.now()}.png`
      
      const uploadRes = await wx.cloud.uploadFile({
        cloudPath,
        filePath: tempFilePath
      })
      
      this.setData({ layoutProgress: 60 })
      
      // 2. 更新数据库
      const updateRes = await wx.cloud.callFunction({
        name: 'uploadLayouts',
        data: {
          action: 'updateLayout',
          projectName: projectName,
          area: area,
          imageFileId: uploadRes.fileID
        }
      })
      
      this.setData({ layoutProgress: 100 })
      
      if (updateRes.result.success) {
        this.setData({
          layoutResult: {
            success: true,
            projectName: projectName,
            area: area,
            project: updateRes.result.data
          }
        })
        wx.showToast({ title: '上传成功', icon: 'success' })
      } else {
        this.setData({
          layoutResult: {
            success: false,
            projectName: projectName,
            area: area,
            message: updateRes.result.message
          }
        })
        wx.showToast({ title: updateRes.result.message || '更新失败', icon: 'error' })
      }
      
    } catch (error) {
      console.error('上传失败:', error)
      this.setData({
        layoutResult: {
          success: false,
          projectName: projectName,
          area: area,
          message: error.message
        }
      })
      wx.showToast({ title: '上传失败', icon: 'error' })
    } finally {
      this.setData({ layoutUploading: false, layoutProgress: 0 })
    }
  },

  /**
   * 获取地图坐标状态
   */
  async getGeocodeStatus() {
    this.setData({ geocodeLoading: true })
    
    try {
      const res = await wx.cloud.callFunction({
        name: 'geocodeProjects',
        data: { action: 'status' }
      })
      
      if (res.result.success) {
        this.setData({ geocodeStatus: res.result })
        wx.showToast({ title: '查询成功', icon: 'success' })
      }
    } catch (error) {
      console.error('查询状态失败:', error)
      wx.showToast({ title: '查询失败', icon: 'error' })
    } finally {
      this.setData({ geocodeLoading: false })
    }
  },

  /**
   * 生成地图坐标（仅缺失的）
   */
  async generateGeocode() {
    this.setData({ geocodeGenerating: true, geocodeResult: null })
    
    try {
      wx.showLoading({ title: '生成中...', mask: true })
      
      const res = await wx.cloud.callFunction({
        name: 'geocodeProjects',
        data: { action: 'geocode', force: false }
      })
      
      wx.hideLoading()
      
      if (res.result.success) {
        this.setData({ 
          geocodeResult: res.result.stats,
          geocodeStatus: {
            total: res.result.stats.total,
            withLocation: res.result.stats.success + (this.data.geocodeStatus?.withLocation || 0),
            withoutLocation: res.result.stats.failed
          }
        })
        
        wx.showModal({
          title: '生成完成',
          content: `成功: ${res.result.stats.success}\n失败: ${res.result.stats.failed}\n跳过: ${res.result.stats.skipped}`,
          showCancel: false
        })
      } else {
        throw new Error(res.result.message)
      }
    } catch (error) {
      wx.hideLoading()
      console.error('生成坐标失败:', error)
      wx.showModal({
        title: '生成失败',
        content: error.message || '未知错误',
        showCancel: false
      })
    } finally {
      this.setData({ geocodeGenerating: false })
    }
  },

  /**
   * 强制重新生成所有地图坐标
   */
  async forceGenerateGeocode() {
    wx.showModal({
      title: '确认强制重新生成',
      content: '这将重新获取所有楼盘的坐标（包括已有坐标的），可能需要较长时间，是否继续？',
      success: async (res) => {
        if (res.confirm) {
          this.setData({ geocodeGenerating: true, geocodeResult: null })
          
          try {
            wx.showLoading({ title: '生成中...', mask: true })
            
            const result = await wx.cloud.callFunction({
              name: 'geocodeProjects',
              data: { action: 'geocode', force: true }
            })
            
            wx.hideLoading()
            
            if (result.result.success) {
              this.setData({ 
                geocodeResult: result.result.stats,
                geocodeStatus: {
                  total: result.result.stats.total,
                  withLocation: result.result.stats.success,
                  withoutLocation: result.result.stats.failed
                }
              })
              
              wx.showModal({
                title: '生成完成',
                content: `成功: ${result.result.stats.success}\n失败: ${result.result.stats.failed}\n跳过: ${result.result.stats.skipped}`,
                showCancel: false
              })
            } else {
              throw new Error(result.result.message)
            }
          } catch (error) {
            wx.hideLoading()
            console.error('生成坐标失败:', error)
            wx.showModal({
              title: '生成失败',
              content: error.message || '未知错误',
              showCancel: false
            })
          } finally {
            this.setData({ geocodeGenerating: false })
          }
        }
      }
    })
  },

  /**
   * 批量更新 mainLayouts
   */
  async batchUpdateMainLayouts() {
    this.setData({ mainLayoutsUpdating: true, mainLayoutsProgress: 10, mainLayoutsResult: null })

    try {
      wx.showLoading({ title: '更新中...', mask: true })

      this.setData({ mainLayoutsProgress: 30 })

      const batchSize = 20
      const total = 250
      const batches = Math.ceil(total / batchSize)

      let totalSuccess = 0
      let totalFail = 0
      let totalSkip = 0

      for (let i = 0; i < batches; i++) {
        this.setData({ mainLayoutsProgress: 30 + (i + 1) / batches * 60 })

        const res = await wx.cloud.callFunction({
          name: 'batchUpdateMainLayouts',
          data: { 
            batchIndex: i,
            batchSize: batchSize 
          }
        })

        if (res.result.success) {
          totalSuccess += res.result.successCount
          totalFail += res.result.failCount
          totalSkip += res.result.skipCount
        } else {
          throw new Error(res.result.message)
        }
      }

      wx.hideLoading()
      this.setData({ mainLayoutsProgress: 100 })

      this.setData({
        mainLayoutsResult: {
          success: true,
          total: total,
          successCount: totalSuccess,
          failCount: totalFail,
          skipCount: totalSkip
        }
      })

      wx.showModal({
        title: '更新完成',
        content: `总数: ${total}\n成功: ${totalSuccess}\n失败: ${totalFail}\n跳过: ${totalSkip}`,
        showCancel: false
      })

    } catch (error) {
      wx.hideLoading()
      console.error('批量更新失败:', error)
      this.setData({
        mainLayoutsResult: {
          success: false,
          message: error.message
        }
      })
      wx.showModal({
        title: '更新失败',
        content: error.message || '未知错误',
        showCancel: false
      })
    } finally {
      this.setData({ mainLayoutsUpdating: false, mainLayoutsProgress: 0 })
    }
  },

  /**
   * 手动触发数据快照
   */
  async saveDailySnapshot() {
    this.setData({ snapshotLoading: true, snapshotResult: null })
    
    try {
      wx.showLoading({ title: '生成快照中...', mask: true })
      
      const res = await wx.cloud.callFunction({
        name: 'saveDailyStats'
      })
      
      wx.hideLoading()
      
      if (res.result.success) {
        const stats = res.result.stats || {}
        this.setData({
          snapshotResult: {
            success: true,
            date: res.result.date,
            count: stats.saved || 0
          }
        })
        
        wx.showModal({
          title: '快照生成成功',
          content: `日期: ${res.result.date}\n保存楼盘: ${stats.saved || 0} 个`,
          showCancel: false
        })
      } else {
        throw new Error(res.result.message || '未知错误')
      }
    } catch (error) {
      wx.hideLoading()
      console.error('快照生成失败:', error)
      this.setData({
        snapshotResult: {
          success: false,
          message: error.message
        }
      })
      wx.showModal({
        title: '快照生成失败',
        content: error.message || '未知错误',
        showCancel: false
      })
    } finally {
      this.setData({ snapshotLoading: false })
    }
  },

  /**
   * 选择区域地图
   */
  async chooseRegionMap() {
    try {
      const res = await wx.chooseMedia({
        count: 1,
        mediaType: ['image']
      })
      
      if (res.tempFiles.length > 0) {
        const file = res.tempFiles[0]
        
        wx.showModal({
          title: '选择区域',
          editable: true,
          placeholderText: '请输入区域名称（如：浦口区）',
          success: (modalRes) => {
            if (modalRes.confirm && modalRes.content) {
              this.uploadRegionMap(file.tempFilePath, modalRes.content)
            }
          }
        })
      }
    } catch (error) {
      console.error('选择图片失败:', error)
      wx.showToast({ title: '选择失败', icon: 'error' })
    }
  },

  /**
   * 上传区域地图
   */
  async uploadRegionMap(tempFilePath, region) {
    this.setData({ regionMapUploading: true, regionMapProgress: 0, regionMapResult: null })
    
    try {
      // 1. 上传到云存储
      this.setData({ regionMapProgress: 30 })
      const cloudPath = `regionMaps/${region}_${Date.now()}.png`
      
      const uploadRes = await wx.cloud.uploadFile({
        cloudPath,
        filePath: tempFilePath
      })
      
      this.setData({ regionMapProgress: 60 })
      
      // 2. 更新数据库
      const updateRes = await wx.cloud.callFunction({
        name: 'manageRegionMap',
        data: {
          action: 'upload',
          region: region,
          imageFileId: uploadRes.fileID
        }
      })
      
      this.setData({ regionMapProgress: 100 })
      
      if (updateRes.result.success) {
        this.setData({
          regionMapResult: {
            success: true,
            region: region,
            message: '上传成功'
          }
        })
        wx.showToast({ title: '上传成功', icon: 'success' })
      } else {
        this.setData({
          regionMapResult: {
            success: false,
            region: region,
            message: updateRes.result.message
          }
        })
        wx.showToast({ title: '上传失败', icon: 'error' })
      }
      
    } catch (error) {
      console.error('上传失败:', error)
      this.setData({
        regionMapResult: {
          success: false,
          region: region,
          message: error.message
        }
      })
      wx.showToast({ title: '上传失败', icon: 'error' })
    } finally {
      this.setData({ regionMapUploading: false, regionMapProgress: 0 })
    }
  },

})