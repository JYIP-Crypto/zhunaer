// 模拟数据服务（仅用于开发阶段测试）
// 生产环境需要替换为真实的后端API

const mockData = [{
  userId: "user1",
  name: "房产顾问小李",
  avatar: "/static/avatar1.png",
  messages: [{
    content: "您好，有什么可以帮助您的吗？",
    read: true,
    time: Date.now() - 3600000
  }, {
    content: "我想了解浦口区的楼盘",
    read: false,
    time: Date.now() - 1800000
  }, {
    content: "好的，浦口区目前有很多优质楼盘推荐",
    read: false,
    time: Date.now() - 60000
  }]
}, {
  userId: "user2",
  name: "置业顾问小王",
  avatar: "/static/avatar.png",
  messages: [{
    content: "欢迎咨询！",
    read: true,
    time: Date.now() - 7200000
  }]
}]

module.exports = {
  fetchMessageList() {
    return new Promise(resolve => {
      setTimeout(() => {
        resolve({ code: 200, success: true, data: mockData })
      }, 300)
    })
  },

  markMessagesRead(userId) {
    const user = mockData.find(u => u.userId === userId)
    if (user) {
      user.messages.forEach(m => m.read = true)
    }
    return Promise.resolve({ code: 200, success: true })
  },

  fetchUnreadNum() {
    let count = 0
    mockData.forEach(user => {
      count += user.messages.filter(m => !m.read).length
    })
    return Promise.resolve({ code: 200, success: true, data: count })
  }
}