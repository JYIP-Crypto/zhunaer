// 云函数入口文件
const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()

// 云函数入口函数
exports.main = async (event, context) => {
  try {
    const { content, userInfo, createTime } = event
    const wxContext = cloud.getWXContext()

    // 存储到feedback集合
    await db.collection('feedback').add({
      data: {
        content: content,
        userInfo: userInfo,
        openid: wxContext.OPENID,
        createTime: createTime,
        status: 'pending', // pending: 待处理, processed: 已处理
        createdAt: db.serverDate()
      }
    })

    return {
      success: true,
      message: '反馈提交成功'
    }
  } catch (err) {
    console.error('提交反馈失败:', err)
    return {
      success: false,
      message: err.message || '提交失败'
    }
  }
}
