const followService = require('../../services/followService');

Page({
  data: {
    statusBarHeight: 0,
    currentTab: 'recommend',
    recommendProjects: [],
    followedProjects: [],
    refreshTimer: null
  },

  onLoad(options) {
    const systemInfo = wx.getSystemInfoSync()
    this.setData({ statusBarHeight: systemInfo.statusBarHeight })
    console.log('首页加载开始');
    this.loadRecommendProjects();
    this.loadFollowedProjects();
  },

  onShow() {
    console.log('首页显示');
    // 每次显示首页时刷新关注列表
    this.loadFollowedProjects();
  },

  onUnload() {
    // 清除定时器，防止页面卸载后定时器仍然执行
    if (this.data.refreshTimer) {
      clearTimeout(this.data.refreshTimer);
      this.setData({
        refreshTimer: null
      });
    }
  },

  switchTab(e) {
    const tab = e.currentTarget.dataset.tab;
    console.log('切换标签:', tab);
    this.setData({
      currentTab: tab
    });
  },

  loadRecommendProjects() {
    console.log('加载推荐楼盘');
    const db = wx.cloud.database();
    const _ = db.command;

    // 只获取指定的两个楼盘：映象星潮和荣锦瑞府
    db.collection('projects')
      .where({
        name: _.in(['映象星潮', '荣锦瑞府'])
      })
      .get()
      .then(res => {
        console.log('推荐楼盘数据:', res.data);
        
        // 固定顺序：映象星潮、荣锦瑞府
        const projectOrder = ['映象星潮', '荣锦瑞府'];
        const projects = projectOrder.map(projectName => {
          const item = res.data.find(p => p.name === projectName);
          if (item) {
            return {
              id: item._id,
              name: item.name,
              region: item.region,
              subarea: item.subarea,
              price: item.avgPrice || 0,
              inventory: item.totalInventory || 0,
              image: item.masterplanFileId || '/static/images/projects/default.jpg',
              isHot: (item.totalMarchSub || 0) > 5
            };
          }
          return null;
        }).filter(Boolean);
        
        this.setData({
          recommendProjects: projects
        });
      })
      .catch(err => {
        console.error('加载推荐楼盘失败:', err);
        this.setData({
          recommendProjects: []
        });
      });
  },

  loadFollowedProjects() {
    console.log('加载关注楼盘');
    // 先从数据库获取最新数据
    followService.getFollowedList()
      .then(projects => {
        console.log('关注楼盘数据:', projects);
        this.setData({
          followedProjects: projects
        });
      })
      .catch(err => {
        console.error('加载关注楼盘失败:', err);
        this.setData({
          followedProjects: []
        });
      });
  },

  onRefresh() {
    console.log('下拉刷新');
    this.loadRecommendProjects();
    this.loadFollowedProjects();
    // 清除之前的定时器
    if (this.data.refreshTimer) {
      clearTimeout(this.data.refreshTimer);
    }
    // 保存定时器引用
    const timer = setTimeout(() => {
      this.setData({
        refreshTimer: null
      });
      wx.stopPullDownRefresh();
    }, 1000);
    this.setData({
      refreshTimer: timer
    });
  },

  goSearch() {
    wx.navigateTo({
      url: '/pages/search/index'
    });
  },

  goHouseMap() {
    wx.navigateTo({
      url: '/pages/house/map/index'
    });
  },

  goProjectDetail(e) {
    const project = e.currentTarget.dataset.project;
    wx.navigateTo({
      url: `/pages/house/detail/index?region=${encodeURIComponent(project.region)}&subarea=${encodeURIComponent(project.subarea)}&id=${project.id}`
    });
  },

  unfollowProject(e) {
    const project = e.currentTarget.dataset.project;
    wx.showModal({
      title: '提示',
      content: `确定取消关注"${project.name}"吗？`,
      success: (res) => {
        if (res.confirm) {
          followService.removeFollow(project.id);
          this.loadFollowedProjects();
          wx.showToast({
            title: '已取消关注',
            icon: 'success'
          });
        }
      }
    });
  }
});
