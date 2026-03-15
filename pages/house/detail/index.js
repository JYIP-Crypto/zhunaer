Page({
  data: {
    region: '',
    subarea: '',
    project: null,
    areaRanges: [],
    loading: true,
    isFollowed: false,
    // 户型图悬浮窗
    showLayoutModal: false,
    currentLayout: null,
    // 楼盘概览数据
    overviewStats: []
  },

  onLoad(options) {
    const region = decodeURIComponent(options.region || '');
    const subarea = decodeURIComponent(options.subarea || '');
    // 优先使用 name 查找，兼容 id（保留以备用）
    const projectName = options.name ? decodeURIComponent(options.name) : '';
    const projectId = options.id || '';

    console.log('解析后的参数:', { region, subarea, projectName, projectId });

    this.setData({ region, subarea });
    this.loadData(region, subarea, projectName, projectId);
  },

  onShow() {
    // 每次显示页面时更新关注状态
    if (this.data.project) {
      this.updateFollowStatus();
    }
  },

  async loadData(region, subarea, projectName, projectId) {
    try {
      const db = wx.cloud.database()
      let project = null

      // 优先使用 projectId 查询（最准确）
      if (projectId) {
        const res = await db.collection('projects').doc(projectId).get()
        project = res.data
      } else if (projectName && region && subarea) {
        // 使用完整信息查询
        const res = await db.collection('projects').where({
          name: projectName,
          region,
          subarea
        }).limit(1).get()
        project = res.data[0]
      }

      if (project) {
        console.log('楼盘名称:', project.name);
        console.log('project.areaRanges 是否存在:', !!project.areaRanges);

        // 只显示库存大于0的面积段
        const areaRanges = (project.areaRanges || []).filter(item => item.inventory > 0);

        // 构建完整的楼盘信息用于关注
        const projectInfo = {
          id: project._id || project.id,
          name: project.name,
          region: project.region || region,
          subarea: project.subarea || subarea,
          location: project.location || null
        };

        const followService = require('../../../services/followService');
        // 先刷新关注列表，确保本地缓存是最新的
        await followService.getFollowedList();
        const isFollowed = followService.isFollowed(projectInfo.id);

        // 构建概览数据
        const overviewStats = [
          { label: '3月认购', value: project.totalMarchSub || 0 },
          { label: '3月成交', value: project.totalMarchDeal || 0 },
          { label: '2026年成交', value: project.totalY2026Deal || 0 },
          { label: '存量套数', value: project.totalInventory || 0 }
        ];

        this.setData({
          project: { ...project, ...projectInfo },
          areaRanges,
          loading: false,
          isFollowed,
          overviewStats
        });

        // 设置页面标题
        wx.setNavigationBarTitle({
          title: project.name
        });
      } else {
        this.setData({ loading: false });
        wx.showToast({
          title: '楼盘信息不存在',
          icon: 'none'
        });
      }
    } catch (err) {
      console.error('加载数据失败:', err);
      this.setData({ loading: false });
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      });
    }
  },

  // 更新关注状态
  updateFollowStatus() {
    const { project } = this.data;
    if (project) {
      const followService = require('../../../services/followService');
      const isFollowed = followService.isFollowed(project.id);
      this.setData({ isFollowed });
    }
  },

  // 切换关注状态
  async toggleFollow() {
    const { project, isFollowed } = this.data;

    if (!project) return;

    const followService = require('../../../services/followService');
    
    // 构建关注所需的数据对象
    const projectData = {
      id: project.id,
      name: project.name,
      region: project.region,
      subarea: project.subarea,
      price: project.avgPrice || 0,
      image: project.masterplanFileId || '',
      tags: project.tags || []
    };

    const result = await followService.toggleFollow(projectData);

    if (result.success) {
      this.setData({ isFollowed: !isFollowed });
      wx.showToast({
        title: isFollowed ? '已取消关注' : '关注成功',
        icon: 'success',
        duration: 1500
      });
    } else {
      wx.showToast({
        title: result.message || '操作失败',
        icon: 'none',
        duration: 1500
      });
    }
  },

  // 打开地图定位
  openLocation() {
    const { project } = this.data;

    if (!project) return;

    if (project.location && project.location.latitude) {
      wx.openLocation({
        latitude: project.location.latitude,
        longitude: project.location.longitude,
        name: project.name,
        address: project.address || `${project.region}${project.subarea}`,
        scale: 16
      });
    } else {
      wx.showToast({
        title: '暂无位置信息',
        icon: 'none',
        duration: 2000
      });
    }
  },

  // 预览总平图
  previewMasterplan() {
    const { project } = this.data;
    if (project && project.masterplanFileId) {
      wx.previewImage({
        current: project.masterplanFileId,
        urls: [project.masterplanFileId]
      });
    }
  },

  // 显示户型图悬浮窗
  showLayoutImage(e) {
    const { layout } = e.currentTarget.dataset;

    if (!layout) return;

    this.setData({
      showLayoutModal: true,
      currentLayout: layout
    });
  },

  // 关闭户型图悬浮窗
  hideLayoutModal() {
    this.setData({
      showLayoutModal: false,
      currentLayout: null
    });
  },

  // 跳转到面积段详情页
  goToAreaDetail() {
    const { project, region, subarea } = this.data;

    if (!project) return;

    wx.navigateTo({
      url: `/pages/house/area-detail/index?id=${project.id}&region=${encodeURIComponent(region)}&subarea=${encodeURIComponent(subarea)}&name=${encodeURIComponent(project.name)}`
    });
  },

  // 返回
  goBack() {
    wx.navigateBack();
  },

  // 阻止事件冒泡
  stopPropagation() {
    // 空函数，仅用于阻止事件冒泡
  }
})
