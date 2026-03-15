# calculateRankChange 云函数

## 功能说明
计算排行榜排名变化，对比昨日和今日的排名，生成排名变化标记。

## 使用方法

### 1. 部署云函数
```bash
# 在微信开发者工具中
右键 cloudfunctions/calculateRankChange 文件夹
→ 上传并部署：云端安装依赖
```

### 2. 调用云函数
```javascript
wx.cloud.callFunction({
  name: 'calculateRankChange',
  data: {
    type: 'y2026',    // 排行榜类型：y2026Deal | totalMarchSub | yesterdaySub
    limit: 20          // 返回前N名
  }
}).then(res => {
  console.log('排名变化:', res.result.data.rankings)
})
```

## 输入参数

| 参数名 | 类型 | 必填 | 说明 |
|--------|------|------|------|
| type | String | 否 | 排行榜类型，默认 'y2026Deal' |
| limit | Number | 否 | 返回条数，默认 20 |

### type 可选值
- `y2026Deal`：2026年成交排行
- `totalMarchSub`：2026年3月认购排行
- `yesterdaySub`：昨日认购排行

## 输出结果

```javascript
{
  success: true,
  message: '排名变化计算成功',
  data: {
    type: 'y2026Deal',
    todayDate: '2026-03-14',
    yesterdayDate: '2026-03-13',
    rankings: [
      {
        id: 'project_id',
        name: '荣锦瑞府',
        region: '江宁区',
        subarea: '麒麟科创园',
        value: 150,
        avgPrice: 25000,
        rank: 1,
        change: 'up',           // up | down | same | new
        changeText: '↑2',       // 显示文本
        changeClass: 'rank-up', // CSS类名
        previousRank: 3          // 昨日排名
      }
    ],
    duration: '123ms'
  }
}
```

## 排名变化说明

| 状态 | 说明 | 显示文本 | CSS类名 |
|------|------|----------|---------|
| up | 排名上升 | ↑N | rank-up |
| down | 排名下降 | ↓N | rank-down |
| same | 排名持平 | - | rank-same |
| new | 新上榜 | 新 | rank-new |

## 依赖条件

1. **dailyStats 集合**：需要已保存昨日和今日的排行榜快照
2. **saveDailyStats 云函数**：每天 23:30 自动执行，保存快照

## 前端集成示例

```javascript
Page({
  async loadRankingWithChange() {
    try {
      const res = await wx.cloud.callFunction({
        name: 'calculateRankChange',
        data: { type: 'y2026Deal', limit: 20 }
      })
      
      if (res.result.success) {
        const rankings = res.result.data.rankings.map(item => ({
          rank: item.rank,
          name: item.name,
          region: item.region,
          subarea: item.subarea,
          value: item.value,
          unit: '套',
          change: item.change,
          changeText: item.changeText,
          changeClass: item.changeClass
        }))
        
        this.setData({ rankingList: rankings })
      }
    } catch (err) {
      console.error('获取排名变化失败:', err)
    }
  }
})
```

## WXML 显示示例

```xml
<view class="ranking-item">
  <view class="rank-num {{item.rank <= 3 ? 'top-' + item.rank : ''}}">
    {{item.rank}}
  </view>
  <view class="project-info">
    <view class="project-name">
      {{item.name}}
      <view wx:if="{{item.changeText}}" class="rank-change {{item.changeClass}}">
        {{item.changeText}}
      </view>
    </view>
    <view class="project-location">{{item.region}} · {{item.subarea}}</view>
  </view>
  <view class="project-value">{{item.value}}<text class="unit">{{item.unit}}</text></view>
</view>
```

## WXSS 样式示例

```css
.rank-change {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 32rpx;
  height: 32rpx;
  padding: 0 8rpx;
  border-radius: 4rpx;
  font-size: 20rpx;
  font-weight: 600;
  flex-shrink: 0;
}

.rank-up {
  background: linear-gradient(135deg, #e6fffa, #b2f5ea);
  color: #2c7a7b;
}

.rank-down {
  background: linear-gradient(135deg, #fff5f5, #fed7d7);
  color: #c53030;
}

.rank-same {
  background: linear-gradient(135deg, #edf2f7, #e2e8f0);
  color: #718096;
}

.rank-new {
  background: linear-gradient(135deg, #faf5ff, #e9d8fd);
  color: #805ad5;
}
```

## 注意事项

1. **首次使用**：如果昨日快照不存在，所有项目都会标记为"新"
2. **数据完整性**：确保 `saveDailyStats` 每天正常执行，否则无法计算排名变化
3. **项目标识**：使用 `id || name` 作为项目唯一标识，确保准确匹配
4. **性能优化**：建议前端缓存当日排行榜数据，减少重复云函数调用
