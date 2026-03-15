Page({
  data: {
    display: '0',
    expression: '',
    currentValue: '0',
    previousValue: null,
    operator: null,
    waitingForOperand: false,
  },

  onNumber(e) {
    const num = e.currentTarget.dataset.num;
    let { display, currentValue, waitingForOperand } = this.data;

    if (waitingForOperand) {
      currentValue = num;
      waitingForOperand = false;
    } else {
      currentValue = currentValue === '0' ? num : currentValue + num;
    }

    this.setData({
      display: currentValue,
      currentValue,
      waitingForOperand,
    });
  },

  onDot() {
    let { currentValue, waitingForOperand } = this.data;

    if (waitingForOperand) {
      currentValue = '0.';
      waitingForOperand = false;
    } else if (!currentValue.includes('.')) {
      currentValue += '.';
    }

    this.setData({
      display: currentValue,
      currentValue,
      waitingForOperand,
    });
  },

  onOperator(e) {
    const op = e.currentTarget.dataset.op;
    const { currentValue, previousValue, operator, expression } = this.data;
    const current = parseFloat(currentValue);

    if (previousValue === null) {
      this.setData({
        previousValue: current,
        operator: op,
        expression: currentValue + ' ' + op,
        waitingForOperand: true,
      });
    } else {
      const prev = previousValue;
      let result;

      switch (operator) {
        case '+':
          result = prev + current;
          break;
        case '-':
        case '−':
          result = prev - current;
          break;
        case '×':
          result = prev * current;
          break;
        case '÷':
          result = current !== 0 ? prev / current : 'Error';
          break;
        default:
          result = current;
      }

      const resultStr = typeof result === 'number' ? String(result) : result;
      
      this.setData({
        display: resultStr,
        currentValue: resultStr,
        previousValue: result,
        operator: op,
        expression: resultStr + ' ' + op,
        waitingForOperand: true,
      });
    }
  },

  onEqual() {
    const { currentValue, previousValue, operator, expression } = this.data;
    
    if (previousValue === null || operator === null) return;

    const current = parseFloat(currentValue);
    const prev = previousValue;
    let result;

    switch (operator) {
      case '+':
        result = prev + current;
        break;
      case '-':
      case '−':
        result = prev - current;
        break;
      case '×':
        result = prev * current;
        break;
      case '÷':
        result = current !== 0 ? prev / current : 'Error';
        break;
      default:
        result = current;
    }

    const resultStr = typeof result === 'number' ? String(result) : result;

    this.setData({
      display: resultStr,
      expression: expression + ' ' + currentValue + ' =',
      currentValue: resultStr,
      previousValue: null,
      operator: null,
      waitingForOperand: true,
    });
  },

  onClear() {
    this.setData({
      display: '0',
      expression: '',
      currentValue: '0',
      previousValue: null,
      operator: null,
      waitingForOperand: false,
    });
  },

  onDelete() {
    const { currentValue } = this.data;
    
    if (currentValue.length > 1) {
      const newValue = currentValue.slice(0, -1);
      this.setData({
        display: newValue,
        currentValue: newValue,
      });
    } else {
      this.setData({
        display: '0',
        currentValue: '0',
      });
    }
  },

  onPercent() {
    const { currentValue } = this.data;
    const value = parseFloat(currentValue) / 100;
    const resultStr = String(value);

    this.setData({
      display: resultStr,
      currentValue: resultStr,
    });
  },
});