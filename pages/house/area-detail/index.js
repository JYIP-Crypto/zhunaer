Page({
  data: {
    projectId: '',
    region: '',
    subarea: '',
    projectName: '',
    project: null,
    areaRanges: [],
    loading: true,
    showPriceTip: false,
    priceTipTimer: null
  },

  onLoad(options) {
    const projectId = options.id;
    const region = decodeURIComponent(options.region || '');
    const subarea = decodeURIComponent(options.subarea || '');
    const name = decodeURIComponent(options.name || '');
    
    this.setData({ 
      projectId, 
      region, 
      subarea,
      projectName: name
    });
    
    this.loadData(region, subarea, name, projectId);
  },

  // 将英文面积段转为中文
  convertRangeToChinese(range) {
    const rangeMap = {
      'under90': '90㎡以下',
      '90to120': '90-120㎡',
      '120to150': '120-150㎡',
      '150to180': '150-180㎡',
      '180to200': '180-200㎡',
      'over200': '200㎡以上'
    };
    return rangeMap[range] || range;
  },

  async loadData(region, subarea, projectName, projectId) {
    try {
      const db = wx.cloud.database();
      let project = null;

      if (projectId) {
        const res = await db.collection('projects').doc(projectId).get();
        project = res.data;
      } else if (projectName) {
        const res = await db.collection('projects').where({
          region,
          subarea,
          name: projectName
        }).limit(1).get();
        project = res.data[0];
      } else {
        const res = await db.collection('projects').where({ region, subarea }).limit(1).get();
        project = res.data[0];
      }

      if (project) {
        // 只显示库存大于0的面积段
        const areaRanges = (project.areaRanges || [])
          .filter(item => item.inventory > 0)
          .map(item => ({
            ...item,
            range: this.convertRangeToChinese(item.range)
          }));
        
        this.setData({
          project,
          areaRanges,
          loading: false
        });

        // 设置页面标题
        wx.setNavigationBarTitle({
          title: `${this.data.projectName} - 面积段详情`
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

  // 显示价格提示
  showPriceTip() {
    if (this.data.priceTipTimer) {
      clearTimeout(this.data.priceTipTimer);
    }

    this.setData({ showPriceTip: true });

    const timer = setTimeout(() => {
      this.setData({ showPriceTip: false });
    }, 6000);

    this.setData({ priceTipTimer: timer });
  },

  // 隐藏价格提示
  hidePriceTip() {
    if (this.data.priceTipTimer) {
      clearTimeout(this.data.priceTipTimer);
    }
    this.setData({ showPriceTip: false });
  },

  // 返回
  goBack() {
    wx.navigateBack();
  },

  // 阻止事件冒泡
  stopPropagation() {
    // 空函数，仅用于阻止事件冒泡
  }
});
