Page({
  data: {
    loanAmount: '100',
    loanYears: 30,
    interestRate: '3.1',
    repaymentType: 'equal', // equal: 等额本息, principal: 等额本金
    showResult: false,
    monthlyPayment: '0.00',
    totalPayment: '0.00',
    totalInterest: '0.00',
    schedule: [],
  },

  onLoanAmountInput(e) {
    this.setData({ loanAmount: e.detail.value });
  },

  onYearsChange(e) {
    this.setData({ loanYears: e.detail.value });
  },

  onRateInput(e) {
    this.setData({ interestRate: e.detail.value });
  },

  onRepaymentTypeChange(e) {
    const type = e.currentTarget.dataset.type;
    this.setData({ repaymentType: type });
  },

  calculate() {
    const { loanAmount, loanYears, interestRate, repaymentType } = this.data;
    
    const P = parseFloat(loanAmount) * 10000; // 转换为元
    const n = loanYears * 12; // 总期数
    const r = parseFloat(interestRate) / 100 / 12; // 月利率

    if (!P || !n || !r) {
      wx.showToast({ title: '请填写完整信息', icon: 'none' });
      return;
    }

    let monthlyPayment, totalPayment, totalInterest, schedule;

    if (repaymentType === 'equal') {
      // 等额本息
      const temp = Math.pow(1 + r, n);
      monthlyPayment = (P * r * temp) / (temp - 1);
      totalPayment = monthlyPayment * n;
      totalInterest = totalPayment - P;
      schedule = this.calculateEqualSchedule(P, n, r, monthlyPayment);
    } else {
      // 等额本金
      const monthlyPrincipal = P / n;
      monthlyPayment = monthlyPrincipal + P * r; // 首月还款
      totalPayment = 0;
      totalInterest = 0;
      schedule = [];
      
      let remainingPrincipal = P;
      for (let i = 1; i <= n; i++) {
        const interest = remainingPrincipal * r;
        const payment = monthlyPrincipal + interest;
        totalPayment += payment;
        totalInterest += interest;
        
        schedule.push({
          period: i,
          monthlyPayment: payment.toFixed(2),
          principal: monthlyPrincipal.toFixed(2),
          interest: interest.toFixed(2),
        });
        
        remainingPrincipal -= monthlyPrincipal;
      }
    }

    this.setData({
      showResult: true,
      monthlyPayment: monthlyPayment.toFixed(2),
      totalPayment: (totalPayment / 10000).toFixed(2),
      totalInterest: (totalInterest / 10000).toFixed(2),
      schedule: schedule.slice(0, 12), // 只显示前12期
    });
  },

  // 计算等额本息还款明细
  calculateEqualSchedule(P, n, r, monthlyPayment) {
    const schedule = [];
    let remainingPrincipal = P;
    
    for (let i = 1; i <= n; i++) {
      const interest = remainingPrincipal * r;
      const principal = monthlyPayment - interest;
      
      schedule.push({
        period: i,
        monthlyPayment: monthlyPayment.toFixed(2),
        principal: principal.toFixed(2),
        interest: interest.toFixed(2),
      });
      
      remainingPrincipal -= principal;
    }
    
    return schedule;
  },
});