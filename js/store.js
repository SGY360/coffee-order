/**
 * NetEase 咖啡点单 - 数据层
 * 商品实体 / 订单实体 / 枚举定义 / localStorage 持久化
 * 模拟前后端数据交互（可无缝替换为真实 API）
 */

/* ============ 枚举定义 ============ */
const ENUM = {
  // 杯型
  CUP: [
    { id: 'small', name: '小杯', ml: '240ml', priceDelta: 0 },
    { id: 'medium', name: '中杯', ml: '360ml', priceDelta: 3 },
    { id: 'large', name: '大杯', ml: '480ml', priceDelta: 6 },
  ],
  // 冷热
  TEMP: [
    { id: 'hot', name: '热' },
    { id: 'ice', name: '冰' },
    { id: 'less_ice', name: '少冰' },
  ],
  // 糖度
  SUGAR: [
    { id: 'full', name: '全糖' },
    { id: 'half', name: '半糖' },
    { id: 'less', name: '少糖' },
    { id: 'none', name: '无糖' },
  ],
  // 咖啡分类
  CATEGORY: [
    { id: 'all', name: '全部' },
    { id: 'latte', name: '拿铁' },
    { id: 'americano', name: '美式' },
    { id: 'cappuccino', name: '卡布奇诺' },
    { id: 'mocha', name: '摩卡' },
    { id: 'special', name: '特调' },
  ],
  // 取餐方式
  PICKUP: [
    { id: 'self', name: '自取', desc: '到店自取，免排队' },
    { id: 'takeout', name: '外带', desc: '打包带走，随时享用' },
  ],
  // 订单状态
  ORDER_STATUS: {
    pending: { name: '待支付', color: '#f59e0b', next: 'making' },
    making: { name: '制作中', color: '#6366f1', next: 'done' },
    done: { name: '已完成', color: '#10b981', next: null },
    canceled: { name: '已取消', color: '#9ca3af', next: null },
    refunded: { name: '已退款', color: '#a855f7', next: null },
  },
  // 支付方式（图标由 art.js 的 payIcon(id) 渲染）
  PAY_METHOD: [
    { id: 'wechat', name: '微信支付', desc: '推荐使用微信支付', color: '#07c160' },
    { id: 'balance', name: '余额支付', desc: '使用账户余额', color: '#d4af7a' },
    { id: 'card', name: '银行卡', desc: '储蓄卡 / 信用卡', color: '#6f8ff0' },
  ],
  // 支付状态
  PAY_STATUS: {
    unpaid: { name: '未支付', color: '#f59e0b' },
    paid: { name: '已支付', color: '#10b981' },
    refunded: { name: '已退款', color: '#a855f7' },
  },
  // 支付流水类型（图标由 art.js 的 txnIcon(type) 渲染）
  TXN_TYPE: {
    pay: { name: '订单支付' },
    recharge: { name: '余额充值' },
    refund: { name: '订单退款' },
  },
};

/* ============ 商品实体 ============ */
// { id, name, category, desc, price, cupType('hot'|'iced'), color, onShelf, sales, featured }
const DEFAULT_PRODUCTS = [
  {
    id: 'p1', name: '经典拿铁', category: 'latte',
    desc: '浓缩咖啡与丝滑牛奶的完美融合',
    price: 22, cupType: 'hot', color: '#d4af7a',
    onShelf: true, sales: 1280, featured: true,
  },
  {
    id: 'p2', name: '冰美式', category: 'americano',
    desc: '清爽醇苦，唤醒每一个清晨',
    price: 16, cupType: 'iced', color: '#c99a5b',
    onShelf: true, sales: 980, featured: true,
  },
  {
    id: 'p3', name: '卡布奇诺', category: 'cappuccino',
    desc: '绵密奶泡搭配醇香咖啡',
    price: 24, cupType: 'hot', color: '#d9b98a',
    onShelf: true, sales: 760, featured: true,
  },
  {
    id: 'p4', name: '焦糖摩卡', category: 'mocha',
    desc: '香浓巧克力与焦糖的甜蜜碰撞',
    price: 28, cupType: 'hot', color: '#a9744a',
    onShelf: true, sales: 640, featured: false,
  },
  {
    id: 'p5', name: '燕麦拿铁', category: 'latte',
    desc: '植物燕麦奶，轻盈无负担',
    price: 26, cupType: 'hot', color: '#c7a86e',
    onShelf: true, sales: 520, featured: false,
  },
  {
    id: 'p6', name: '香草拿铁', category: 'latte',
    desc: '香草风味的甜蜜治愈',
    price: 25, cupType: 'hot', color: '#f2e0b8',
    onShelf: true, sales: 430, featured: false,
  },
  {
    id: 'p7', name: '榛果美式', category: 'americano',
    desc: '榛果香气与美式的清爽',
    price: 20, cupType: 'hot', color: '#9d8a6a',
    onShelf: true, sales: 380, featured: false,
  },
  {
    id: 'p8', name: '桂花特调', category: 'special',
    desc: '桂花芬芳，秋日限定',
    price: 30, cupType: 'hot', color: '#d3a17a',
    onShelf: true, sales: 290, featured: false,
  },
  {
    id: 'p9', name: '冷萃黑咖', category: 'special',
    desc: '低温慢萃，纯粹回甘',
    price: 27, cupType: 'iced', color: '#8f7a63',
    onShelf: false, sales: 210, featured: false,
  },
];

/* ============ 订单实体 ============ */
// 单个订单项 { productId, name, cupType, color, cup, temp, sugar, unitPrice, qty, subtotal, key }
// 订单 { id, items, totalCount, totalPrice, note, pickup, status, createTime,
//        payMethod, payStatus, payTime, refundTime }

// 支付流水 { id, type(pay|recharge|refund), amount, method, orderId, time, balance }
// 用户账户 { balance, nickname, phone }

/* ============ 存储层 ============ */
const Store = {
  KEY_PRODUCTS: 'coffee_products',
  KEY_ORDERS: 'coffee_orders',
  KEY_CART: 'coffee_cart',
  KEY_ACCOUNT: 'coffee_account',
  KEY_TXNS: 'coffee_transactions',
  KEY_VERSION: 'coffee_schema_version',
  SCHEMA_VERSION: 2,

  _get(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  },
  _set(key, val) {
    localStorage.setItem(key, JSON.stringify(val));
  },

  // 商品
  getProducts() {
    const saved = this._get(this.KEY_PRODUCTS, null);
    if (!saved) return DEFAULT_PRODUCTS;
    // 旧版本数据迁移：补齐 cupType、刷新旧主题色（商品/订单/账户不受影响）
    if (this._get(this.KEY_VERSION, 1) >= this.SCHEMA_VERSION) return saved;
    const OLD_COLORS = ['#c69c6d', '#8b5a2b', '#a0784c', '#7b4a2d', '#b8965f', '#c4a574', '#9c6b3f', '#d4a86a', '#6f4a2f', '#b0764a'];
    const migrated = saved.map((p) => {
      const def = DEFAULT_PRODUCTS.find((d) => d.name === p.name);
      const { emoji, ...rest } = p;
      return {
        ...rest,
        cupType: p.cupType || (def ? def.cupType : (/冰|冷/.test(p.name + (p.desc || '')) ? 'iced' : 'hot')),
        color: (!p.color || OLD_COLORS.includes(p.color)) && def ? def.color : p.color,
      };
    });
    this.saveProducts(migrated);
    this._set(this.KEY_VERSION, this.SCHEMA_VERSION);
    return migrated;
  },
  saveProducts(list) {
    this._set(this.KEY_PRODUCTS, list);
    this._set(this.KEY_VERSION, this.SCHEMA_VERSION);
  },

  // 订单
  getOrders() {
    return this._get(this.KEY_ORDERS, []);
  },
  saveOrders(list) {
    this._set(this.KEY_ORDERS, list);
  },

  // 购物车
  getCart() {
    return this._get(this.KEY_CART, []);
  },
  saveCart(list) {
    this._set(this.KEY_CART, list);
  },
  clearCart() {
    this._set(this.KEY_CART, []);
  },

  // 用户账户
  getAccount() {
    return this._get(this.KEY_ACCOUNT, null) || { nickname: '咖啡爱好者', phone: '138****8888', balance: 88.00 };
  },
  saveAccount(acc) {
    this._set(this.KEY_ACCOUNT, acc);
  },

  // 支付流水
  getTxns() {
    return this._get(this.KEY_TXNS, []);
  },
  saveTxns(list) {
    this._set(this.KEY_TXNS, list);
  },
  addTxn(txn) {
    const list = this.getTxns();
    list.unshift(txn);
    this._set(this.KEY_TXNS, list);
  },
};

/* ============ 工具函数 ============ */
function genId(prefix) {
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function formatTime(ts) {
  const d = new Date(ts);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

function money(n) {
  return '¥' + Number(n).toFixed(2);
}

/* ============ 模拟支付网关（可替换为真实支付 API） ============ */
/**
 * 发起支付。返回 Promise，模拟后端支付回调。
 * @param {object} order 订单对象
 * @param {string} method 支付方式 id
 * @returns {Promise<{success:boolean, message?:string, tradeNo?:string}>}
 */
function payOrder(order, method) {
  return new Promise((resolve) => {
    setTimeout(() => {
      // 余额支付：校验余额
      if (method === 'balance') {
        const acc = Store.getAccount();
        if (acc.balance < order.totalPrice) {
          resolve({ success: false, message: '账户余额不足，请充值或更换支付方式' });
          return;
        }
        acc.balance = Number((acc.balance - order.totalPrice).toFixed(2));
        Store.saveAccount(acc);
      }
      resolve({ success: true, tradeNo: '42000' + Date.now().toString().slice(-12) });
    }, 1400);
  });
}

/**
 * 模拟退款。返回 Promise。
 */
function refundOrder(order, method) {
  return new Promise((resolve) => {
    setTimeout(() => {
      if (method === 'balance') {
        const acc = Store.getAccount();
        acc.balance = Number((acc.balance + order.totalPrice).toFixed(2));
        Store.saveAccount(acc);
      }
      resolve({ success: true, tradeNo: 'REF' + Date.now().toString().slice(-10) });
    }, 1200);
  });
}
