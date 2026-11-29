/**
 * NetEase Coffee — 矢量线稿咖啡杯插图
 * 替代 emoji 占位图，使用 currentColor 描边，随主题渲染
 */

// 热饮外带杯
const CUP_HOT = `
  <path d="M20.5 13.5 L43.5 13.5 L43.5 9.8 A1.8 1.8 0 0 0 41.7 8 L22.3 8 A1.8 1.8 0 0 0 20.5 9.8 Z"/>
  <path d="M17.5 13.5 L46.5 13.5"/>
  <path d="M19 20 L45 20 L42.2 53.4 A2.6 2.6 0 0 1 39.6 55.8 L24.4 55.8 A2.6 2.6 0 0 1 21.8 53.4 Z"/>
  <path d="M20.4 30.5 L43.6 30.5"/>
  <path d="M21.2 39 L42.8 39"/>
`;

// 冰饮杯
const CUP_ICED = `
  <path d="M22 16 L42 16 L39.2 54.6 A2.4 2.4 0 0 1 36.8 56.8 L27.2 56.8 A2.4 2.4 0 0 1 24.8 54.6 Z"/>
  <path d="M20 16 L44 16"/>
  <path d="M38.6 5.6 L31.6 17"/>
  <path d="M36.2 5.6 L40.4 5.6"/>
  <path d="M23.4 29.6 L40.6 29.6"/>
  <rect x="26.4" y="20.4" width="6.6" height="6.6" rx="1.5" transform="rotate(-14 29.7 23.7)"/>
  <rect x="32.2" y="33.4" width="5.6" height="5.6" rx="1.3" transform="rotate(12 35 36.2)"/>
`;

/**
 * 生成咖啡杯 SVG
 * @param {object} p 商品对象
 * @param {object} [opts] { type:'hot'|'iced', sw:number }
 * @returns {string} SVG 字符串
 */
function cupArt(p, opts) {
  opts = opts || {};
  const type = opts.type || productCup(p);
  const sw = opts.sw || 1.5;
  const body = type === 'iced' ? CUP_ICED : CUP_HOT;
  return `<svg class="cup-art" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

/** 推断杯型：名称含冰/冷 → 冰饮杯 */
function productCup(p) {
  if (!p) return 'hot';
  if (p.cupType) return p.cupType;
  const n = (p.name || '') + (p.desc || '');
  if (/冰|冷萃|冷/.test(n)) return 'iced';
  return 'hot';
}

/** 商品缩略图容器（含柔和色晕） */
function artTile(p) {
  const glow = (p && p.color) ? p.color : '#d4af7a';
  return `<div class="thumb" style="background:radial-gradient(circle at 50% 44%, ${glow}26, rgba(255,255,255,0.028) 68%)"><span class="thumb-art">${cupArt(p)}</span></div>`;
}

/* ============ 支付方式矢量图标 ============ */
const PAY_ICONS = {
  wechat: `<path d="M9.1 3.9C5.4 3.9 2.4 6.4 2.4 9.5c0 1.7.9 3.2 2.4 4.2l-.6 2.1 2.3-1.2c.7.2 1.5.3 2.3.3h.5"/>
           <path d="M6.6 7.9h.01M11.2 7.9h.01"/>
           <path d="M21.6 15.1c0-2.6-2.5-4.7-5.6-4.7s-5.6 2.1-5.6 4.7 2.5 4.7 5.6 4.7c.7 0 1.3-.1 1.9-.3l2 1.1-.5-1.9c1.3-.9 2.2-2.1 2.2-3.6z"/>
           <path d="M14.9 13.9h.01M18.1 13.9h.01"/>`,
  balance: `<ellipse cx="12" cy="6.6" rx="7.4" ry="3.1"/>
            <path d="M4.6 6.6v10.8c0 1.7 3.3 3.1 7.4 3.1s7.4-1.4 7.4-3.1V6.6"/>
            <path d="M4.6 12c0 1.7 3.3 3.1 7.4 3.1s7.4-1.4 7.4-3.1"/>`,
  card: `<rect x="2.4" y="5" width="19.2" height="14" rx="2.6"/>
         <path d="M2.4 9.6h19.2"/>
         <path d="M6.2 14.6h4"/>`,
};

/** 支付方式图标（内联 SVG） */
function payIcon(id) {
  const body = PAY_ICONS[id] || PAY_ICONS.card;
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
}

/* ============ 取餐方式图标 ============ */
const PICKUP_ICONS = {
  self: `<path d="M4.2 9.6 6.2 4h11.6l2 5.6"/>
         <path d="M4.2 9.6h15.6V19a1 1 0 0 1-1 1H5.2a1 1 0 0 1-1-1z"/>
         <path d="M4.2 9.6a2.4 2.4 0 0 0 3.9 0 2.4 2.4 0 0 0 3.9 0 2.4 2.4 0 0 0 3.9 0 2.4 2.4 0 0 0 3.9 0"/>
         <path d="M9.6 20v-4.3h4.8V20"/>`,
  takeout: `<path d="M5.6 8h12.8l-1.2 11.3a2 2 0 0 1-2 1.8H8.8a2 2 0 0 1-2-1.8z"/>
            <path d="M9 8V6.2a3 3 0 0 1 6 0V8"/>`,
};

/** 取餐方式图标 */
function pickupIcon(id) {
  const body = PICKUP_ICONS[id] || PICKUP_ICONS.self;
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
}

/* ============ 后台统计图标 ============ */
const STAT_ICONS = {
  product: `<path d="M4 8h13v6.5a5 5 0 0 1-5 5h-3a5 5 0 0 1-5-5z"/><path d="M17 9.5h1.4a2.8 2.8 0 0 1 0 5.6H17"/><path d="M7.5 4.6v1.6M10.5 4v2M13.5 4.6v1.6"/>`,
  order: `<path d="M6 3h12v18l-2.6-1.8L12.8 21l-2.6-1.8L7.6 21 6 19.8z"/><path d="M9.2 8.4h5.6M9.2 12.4h5.6"/>`,
  revenue: `<ellipse cx="12" cy="6.6" rx="7.4" ry="3.1"/><path d="M4.6 6.6v10.8c0 1.7 3.3 3.1 7.4 3.1s7.4-1.4 7.4-3.1V6.6"/><path d="M4.6 12c0 1.7 3.3 3.1 7.4 3.1s7.4-1.4 7.4-3.1"/>`,
  refund: `<path d="M9.5 5.5H5v-4.5"/><path d="M5 5.5a8.5 8.5 0 1 1-1.6 7.3"/>`,
  wallet: `<rect x="2.6" y="5.6" width="18.8" height="13" rx="2.6"/><path d="M2.6 10.2h18.8"/><path d="M16.4 14.4h2"/>`,
};

/** 后台统计图标 */
function statIcon(name) {
  const body = STAT_ICONS[name] || STAT_ICONS.product;
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
}

/* ============ 通用线性图标池 ============ */
const LINE_ICONS = {
  // 订单状态
  clock: `<circle cx="12" cy="12" r="8.4"/><path d="M12 7.4V12l3 1.9"/>`,
  cupHot: `<path d="M4 8.4h12.4v6.2a4.6 4.6 0 0 1-4.6 4.6H8.6A4.6 4.6 0 0 1 4 14.6z"/><path d="M16.4 9.8h1.3a2.7 2.7 0 0 1 0 5.4h-1.3"/><path d="M7.3 5.2V3.4M10.2 4.4V2.6M13.1 5.2V3.4"/>`,
  check: `<circle cx="12" cy="12" r="8.4"/><path d="M8.2 12.3l2.6 2.6 5-5.4"/>`,
  ban: `<circle cx="12" cy="12" r="8.4"/><path d="M6.4 17.6 17.6 6.4"/>`,
  refund: `<path d="M3.2 12a8.8 8.8 0 1 0 2.9-6.5"/><path d="M3 4.4v4.4h4.4"/>`,
  // 温度
  steam: `<path d="M6.6 9.4h10.8v6.2a4.4 4.4 0 0 1-4.4 4.4h-2a4.4 4.4 0 0 1-4.4-4.4z"/><path d="M9.4 6.4V4.6M12 5.6V3.8M14.6 6.4V4.6"/>`,
  cube: `<path d="M12 2.8 20 7v10l-8 4.2L4 17V7z"/><path d="M4 7l8 4.2L20 7M12 11.2v10"/>`,
  snow: `<path d="M12 2.8v18.4M4.6 7.6l14.8 8.8M19.4 7.6 4.6 16.4"/>`,
  // 通用
  receipt: `<path d="M6 3h12v18l-2.6-1.8L12.8 21l-2.6-1.8L7.6 21 6 19.8z"/><path d="M9.2 8.4h5.6M9.2 12.4h5.6"/>`,
  bag: `<path d="M5.6 8h12.8l-1.2 11.3a2 2 0 0 1-2 1.8H8.8a2 2 0 0 1-2-1.8z"/><path d="M9 8V6.2a3 3 0 0 1 6 0V8"/>`,
  note: `<path d="M5.4 3.6h9.2l4 4v12.8H5.4z"/><path d="M14.6 3.6v4h4"/><path d="M8.6 12.4h6.8M8.6 16h4.6"/>`,
  wallet: `<rect x="2.6" y="5.6" width="18.8" height="13" rx="2.6"/><path d="M2.6 10.2h18.8"/><path d="M16.4 14.4h2"/>`,
  shield: `<path d="M12 2.8 19.4 6v5.6c0 4.4-3 8-7.4 9.6-4.4-1.6-7.4-5.2-7.4-9.6V6z"/><path d="M9 12.2l2.2 2.2 4-4.4"/>`,
  plus: `<circle cx="12" cy="12" r="8.4"/><path d="M12 8.2v7.6M8.2 12h7.6"/>`,
  info: `<circle cx="12" cy="12" r="8.4"/><path d="M12 11v5.2M12 7.9h.01"/>`,
  close: `<circle cx="12" cy="12" r="8.4"/><path d="M9.2 9.2l5.6 5.6M14.8 9.2l-5.6 5.6"/>`,
  flame: `<path d="M12 3.2c3.4 2.6 5.4 5.2 5.4 8.2a5.4 5.4 0 0 1-10.8 0c0-1.6.6-3 1.8-4.4.4 1 1 1.6 1.8 2 0-2 .6-3.9 1.8-5.8z"/>`,
  chart: `<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>`,
  minus: `<circle cx="12" cy="12" r="8.4"/><path d="M8.2 12h7.6"/>`,
  user: `<circle cx="12" cy="8.2" r="3.6"/><path d="M4.8 20.2a7.2 7.2 0 0 1 14.4 0"/>`,
  home: `<path d="M4 10.6 12 4l8 6.6V20a1 1 0 0 1-1 1h-4.2v-6H9.2v6H5a1 1 0 0 1-1-1z"/>`,
};

/** 生成线性图标 SVG */
function icon(name, opts) {
  opts = opts || {};
  const body = LINE_ICONS[name] || LINE_ICONS.info;
  const sw = opts.sw || 1.5;
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

/** 订单状态图标 */
const STATUS_ICON = { pending: 'clock', making: 'cupHot', done: 'check', canceled: 'ban', refunded: 'refund' };
function statusIcon(status, opts) { return icon(STATUS_ICON[status] || 'info', opts); }

/** 流水类型图标 */
const TXN_ICON = { pay: 'cupHot', recharge: 'plus', refund: 'refund' };
function txnIcon(type, opts) { return icon(TXN_ICON[type] || 'receipt', opts); }

/** 冷热规格图标 */
const TEMP_ICON = { hot: 'steam', ice: 'cube', less_ice: 'snow' };
function tempIcon(id, opts) { return icon(TEMP_ICON[id] || 'steam', opts); }
