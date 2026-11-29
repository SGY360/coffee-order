/**
 * NetEase 咖啡点单 - 用户端交互逻辑（含支付）
 */
(function () {
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  // 当前购物车（含规格的完整条目）
  let cart = Store.getCart();
  // 规格弹层临时状态
  let specState = null;
  let currentCat = 'all';

  // 支付相关状态
  let payingOrderId = null;   // 正在支付的订单 id
  let payMethod = 'wechat';   // 选中的支付方式
  let payTimer = null;        // 倒计时定时器
  let payDeadline = 0;        // 支付截止时间戳
  let wxPwd = '';             // 微信支付密码输入

  /* ================= 页面路由 ================= */
  function goto(page) {
    if (page !== 'pay') stopCountdown();
    $$('.page').forEach((p) => p.classList.remove('active'));
    const el = $('#page-' + page);
    if (el) el.classList.add('active');
    $$('.tabbar .tab').forEach((t) => {
      t.classList.toggle('active', t.dataset.goto === page);
    });
    closeAllSheets();
    if (page === 'menu') renderMenu();
    if (page === 'myorder') renderOrders();
    if (page === 'order') renderOrderConfirm();
    if (page === 'pay') renderPay();
    if (page === 'mine') renderMine();
    window.scrollTo(0, 0);
  }

  function closeAllSheets() {
    ['specMask', 'cartMask', 'wxPayMask', 'payResultMask', 'rechargeMask'].forEach((id) => {
      const el = $('#' + id);
      if (el) el.classList.remove('show');
    });
  }

  document.addEventListener('click', (e) => {
    const g = e.target.closest('[data-goto]');
    if (g) goto(g.dataset.goto);
  });

  /* ================= Toast ================= */
  function toast(msg) {
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 1800);
  }

  /* ================= 首页渲染 ================= */
  function renderHome() {
    const products = Store.getProducts();
    const onShelf = products.filter((p) => p.onShelf);
    const featured = onShelf.filter((p) => p.featured);
    const hot = featured.length ? featured : onShelf.slice(0, 3);

    $('#recoScroll').innerHTML = hot.map((p, i) => `
      <div class="reco-card" data-add="${p.id}" style="animation-delay:${i * 60}ms">
        ${artTile(p)}
        <div class="info"><div class="pname">${p.name}</div><div class="price">¥${p.price}</div></div>
      </div>`).join('');

    $('#homeProducts').innerHTML = onShelf.slice(0, 8).map((p, i) => `
      <div class="product-card" data-add="${p.id}" style="animation-delay:${i * 50}ms">
        <div class="thumb" style="background:radial-gradient(circle at 50% 44%, ${p.color}26, rgba(255,255,255,0.028) 68%)">
          ${p.featured ? '<span class="tag">热卖</span>' : ''}
          <span class="thumb-art">${cupArt(p)}</span>
        </div>
        <div class="info">
          <div class="pname">${p.name}</div>
          <div class="pdesc">${p.desc}</div>
          <div class="pbottom">
            <span class="price"><small>¥</small>${p.price}</span>
            <span class="sales">月售${p.sales}</span>
          </div>
        </div>
      </div>`).join('');
  }

  /* ================= 轮播 ================= */
  function initBanner() {
    const slides = $$('#banner .slide');
    const dotsWrap = $('#banner .dots');
    dotsWrap.innerHTML = slides.length ? Array.from({ length: slides.length })
      .map((_, i) => `<i class="${i === 0 ? 'active' : ''}"></i>`).join('') : '';
    let idx = 0;
    setInterval(() => {
      idx = (idx + 1) % slides.length;
      slides.forEach((s, i) => s.classList.toggle('active', i === idx));
      $$('#banner .dots i').forEach((d, i) => d.classList.toggle('active', i === idx));
    }, 3500);
  }

  /* ================= 点单页 ================= */
  function renderMenu() {
    $('#menuCat').innerHTML = ENUM.CATEGORY.map((c) =>
      `<div class="cat ${c.id === currentCat ? 'active' : ''}" data-cat="${c.id}">${c.name}</div>`
    ).join('');
    renderMenuList();
    renderCartBar();
  }

  function renderMenuList() {
    const products = Store.getProducts();
    const list = products.filter((p) => currentCat === 'all' || p.category === currentCat);
    $('#menuList').innerHTML = list.length ? list.map((p, i) => `
      <div class="menu-item" style="animation-delay:${i * 40}ms">
        ${artTile(p)}
        <div class="body">
          <div class="pname">${p.name}${!p.onShelf ? ' <span style="font-size:11px;color:var(--text-light)">已下架</span>' : ''}</div>
          <div class="pdesc">${p.desc}</div>
          <div class="sales">月售 ${p.sales}</div>
          <div class="pbottom">
            <span class="price"><small>¥</small>${p.price}</span>
            ${p.onShelf ? `<button class="add-btn" data-add="${p.id}">+</button>` : '<span style="font-size:12px;color:var(--text-light)">暂不可售</span>'}
          </div>
        </div>
      </div>`).join('') : `<div class="empty"><div class="ico">◌</div><p>该分类暂无商品</p></div>`;
  }

  $('#menuCat').addEventListener('click', (e) => {
    const c = e.target.closest('.cat');
    if (!c) return;
    currentCat = c.dataset.cat;
    renderMenu();
  });

  /* ================= 规格弹层 ================= */
  function openSpec(productId) {
    const p = Store.getProducts().find((x) => x.id === productId);
    if (!p) return;
    specState = { product: p, cup: 'medium', temp: 'hot', sugar: 'half', qty: 1 };
    $('#specThumb').innerHTML = `<span class="thumb-art">${cupArt(p)}</span>`;
    $('#specThumb').style.background = `radial-gradient(circle at 50% 44%, ${p.color}26, rgba(255,255,255,0.028) 68%)`;
    $('#specName').textContent = p.name;
    renderSpec();
    $('#specMask').classList.add('show');
  }

  function currentPrice() {
    if (!specState) return 0;
    const cup = ENUM.CUP.find((c) => c.id === specState.cup);
    return (specState.product.price + (cup ? cup.priceDelta : 0)) * specState.qty;
  }

  function renderSpec() {
    const cup = ENUM.CUP.find((c) => c.id === specState.cup);
    $('#specCup').innerHTML = ENUM.CUP.map((c) =>
      `<div class="spec-opt ${c.id === specState.cup ? 'active' : ''}" data-cup="${c.id}">${c.name}<br><small>${c.ml}</small></div>`
    ).join('');
    $('#cupHint').textContent = cup ? `(${cup.ml})` : '';
    $('#specTemp').innerHTML = ENUM.TEMP.map((t) =>
      `<div class="spec-opt ${t.id === specState.temp ? 'active' : ''}" data-temp="${t.id}">${tempIcon(t.id)}<span>${t.name}</span></div>`
    ).join('');
    $('#specSugar').innerHTML = ENUM.SUGAR.map((s) =>
      `<div class="spec-opt ${s.id === specState.sugar ? 'active' : ''}" data-sugar="${s.id}">${s.name}</div>`
    ).join('');
    $('#qtyNum').textContent = specState.qty;
    $('#specPrice').textContent = money(specState.product.price + (cup ? cup.priceDelta : 0));
    $('#specConfirm').textContent = `加入购物车 · ${money(currentPrice())}`;
  }

  $('#specCup').addEventListener('click', (e) => {
    const o = e.target.closest('[data-cup]');
    if (o) { specState.cup = o.dataset.cup; renderSpec(); }
  });
  $('#specTemp').addEventListener('click', (e) => {
    const o = e.target.closest('[data-temp]');
    if (o) { specState.temp = o.dataset.temp; renderSpec(); }
  });
  $('#specSugar').addEventListener('click', (e) => {
    const o = e.target.closest('[data-sugar]');
    if (o) { specState.sugar = o.dataset.sugar; renderSpec(); }
  });
  $('#qtyMinus').addEventListener('click', () => { if (specState.qty > 1) { specState.qty--; renderSpec(); } });
  $('#qtyPlus').addEventListener('click', () => { specState.qty++; renderSpec(); });
  $('#specClose').addEventListener('click', () => $('#specMask').classList.remove('show'));
  $('#specMask').addEventListener('click', (e) => { if (e.target === e.currentTarget) $('#specMask').classList.remove('show'); });

  $('#specConfirm').addEventListener('click', () => {
    const p = specState.product;
    const cup = ENUM.CUP.find((c) => c.id === specState.cup);
    const temp = ENUM.TEMP.find((t) => t.id === specState.temp);
    const sugar = ENUM.SUGAR.find((s) => s.id === specState.sugar);
    const unitPrice = p.price + cup.priceDelta;
    const key = `${p.id}|${specState.cup}|${specState.temp}|${specState.sugar}`;
    const exist = cart.find((c) => c.key === key);
    if (exist) {
      exist.qty += specState.qty;
      exist.subtotal = exist.unitPrice * exist.qty;
    } else {
      cart.push({
        key, productId: p.id, name: p.name, cupType: p.cupType, color: p.color,
        cup: cup.name, temp: temp.name, sugar: sugar.name,
        unitPrice, qty: specState.qty, subtotal: unitPrice * specState.qty,
      });
    }
    Store.saveCart(cart);
    $('#specMask').classList.remove('show');
    renderCartBar();
    toast('已加入购物车');
  });

  document.addEventListener('click', (e) => {
    const add = e.target.closest('[data-add]');
    if (add) openSpec(add.dataset.add);
  });

  /* ================= 购物车 ================= */
  function cartSummary() {
    const total = cart.reduce((s, c) => s + c.subtotal, 0);
    const count = cart.reduce((s, c) => s + c.qty, 0);
    return { total, count };
  }

  function renderCartBar() {
    const { total, count } = cartSummary();
    $('#cartTotal').textContent = money(total);
    const badge = $('#cartCount');
    badge.textContent = count;
    badge.style.display = count > 0 ? 'flex' : 'none';
    $('#checkoutBtn').disabled = count === 0;
    $('#checkoutBtn').textContent = count > 0 ? '去结算' : '未选购';
  }

  function renderCartSheet() {
    const wrap = $('#cartItems');
    if (!cart.length) {
      wrap.innerHTML = `<div class="empty"><div class="ico">◌</div><p>购物车还是空的</p></div>`;
      return;
    }
    wrap.innerHTML = cart.map((c) => `
      <div class="cart-line">
        ${artTile(c)}
        <div class="info">
          <div class="pname">${c.name}</div>
          <div class="spec">${c.cup} · ${c.temp} · ${c.sugar}</div>
          <div class="price">${money(c.unitPrice)}</div>
        </div>
        <div class="stepper">
          <button data-cart-minus="${c.key}">−</button>
          <span class="num">${c.qty}</span>
          <button data-cart-plus="${c.key}">+</button>
        </div>
      </div>`).join('');
  }

  $('#cartIconBtn').addEventListener('click', () => { renderCartSheet(); $('#cartMask').classList.add('show'); });
  $('#cartMask').addEventListener('click', (e) => { if (e.target === e.currentTarget) $('#cartMask').classList.remove('show'); });
  $('#clearCart').addEventListener('click', () => {
    cart = []; Store.saveCart(cart); renderCartSheet(); renderCartBar();
    if (!cart.length) $('#cartMask').classList.remove('show');
  });
  $('#cartItems').addEventListener('click', (e) => {
    const m = e.target.closest('[data-cart-minus]');
    const p = e.target.closest('[data-cart-plus]');
    if (m) {
      const item = cart.find((c) => c.key === m.dataset.cartMinus);
      if (item) {
        item.qty--;
        if (item.qty <= 0) cart = cart.filter((c) => c.key !== item.key);
        else item.subtotal = item.unitPrice * item.qty;
        Store.saveCart(cart); renderCartSheet(); renderCartBar();
        if (!cart.length) $('#cartMask').classList.remove('show');
      }
    }
    if (p) {
      const item = cart.find((c) => c.key === p.dataset.cartPlus);
      if (item) { item.qty++; item.subtotal = item.unitPrice * item.qty; Store.saveCart(cart); renderCartSheet(); renderCartBar(); }
    }
  });

  $('#checkoutBtn').addEventListener('click', () => { if (cart.length) goto('order'); });

  /* ================= 确认订单 ================= */
  let pickup = 'self';
  function renderOrderConfirm() {
    if (!cart.length) { goto('menu'); return; }
    $('#orderItems').innerHTML = cart.map((c) => `
      <div class="order-item">
        ${artTile(c)}
        <div class="oi-info">
          <div class="pname">${c.name}</div>
          <div class="spec">${c.cup} · ${c.temp} · ${c.sugar}</div>
        </div>
        <div class="oi-right">
          <div class="price">${money(c.subtotal)}</div>
          <div class="cnt">x${c.qty}</div>
        </div>
      </div>`).join('');

    $('#pickupOptions').innerHTML = ENUM.PICKUP.map((p) => `
      <div class="pickup-opt ${p.id === pickup ? 'active' : ''}" data-pickup="${p.id}">
        <div class="ico">${pickupIcon(p.id)}</div>
        <div class="name">${p.name}</div>
        <div class="desc">${p.desc}</div>
      </div>`).join('');

    const { total } = cartSummary();
    const pack = total > 0 ? 1 : 0;
    $('#sumGoods').textContent = money(total);
    $('#sumPack').textContent = money(pack);
    $('#sumTotal').textContent = money(total + pack);
    $('#submitTotal').textContent = money(total + pack);
  }

  $('#pickupOptions').addEventListener('click', (e) => {
    const o = e.target.closest('[data-pickup]');
    if (o) { pickup = o.dataset.pickup; renderOrderConfirm(); }
  });

  $('#submitOrderBtn').addEventListener('click', () => {
    if (!cart.length) return;
    const { total, count } = cartSummary();
    const pack = 1;
    const orders = Store.getOrders();
    const order = {
      id: genId('CO'),
      items: cart.map((c) => ({ ...c })),
      totalCount: count,
      totalPrice: total + pack,
      note: $('#noteInput').value.trim(),
      pickup,
      status: 'pending',
      payStatus: 'unpaid',
      payMethod: null,
      payTime: null,
      refundTime: null,
      createTime: Date.now(),
    };
    orders.unshift(order);
    Store.saveOrders(orders);
    Store.clearCart();
    cart = [];
    $('#noteInput').value = '';
    renderCartBar();
    payingOrderId = order.id;
    goto('pay');
  });

  /* ================= 支付页 ================= */
  const PAY_TIMEOUT = 15 * 60 * 1000; // 15 分钟

  function getPayingOrder() {
    return Store.getOrders().find((o) => o.id === payingOrderId);
  }

  function renderPay() {
    const order = getPayingOrder();
    if (!order || order.status !== 'pending') { goto('myorder'); return; }

    $('#payAmount').textContent = money(order.totalPrice);
    $('#paySubmitAmount').textContent = money(order.totalPrice);

    const acc = Store.getAccount();
    $('#payMethods').innerHTML = ENUM.PAY_METHOD.map((m) => {
      const isBal = m.id === 'balance';
      const desc = isBal ? `可用余额 ${money(acc.balance)}` : m.desc;
      const disabled = isBal && acc.balance < order.totalPrice;
      return `
        <div class="pay-method ${m.id === payMethod ? 'active' : ''}" data-paymethod="${m.id}" style="${disabled ? 'opacity:.55' : ''}">
          <div class="pm-ico" style="background:${m.color}1f;color:${m.color}">${payIcon(m.id)}</div>
          <div class="pm-info">
            <div class="pm-name">${m.name}</div>
            <div class="pm-desc">${desc}${disabled ? ' · <span style="color:#f0796f">余额不足</span>' : ''}</div>
          </div>
          <div class="pm-check">✓</div>
        </div>`;
    }).join('');

    startCountdown();
  }

  $('#payMethods').addEventListener('click', (e) => {
    const o = e.target.closest('[data-paymethod]');
    if (!o) return;
    payMethod = o.dataset.paymethod;
    renderPay();
  });

  function startCountdown() {
    // 若订单已有支付截止时间则沿用，否则新建
    const order = getPayingOrder();
    if (!order) return;
    if (!order.payDeadline) {
      order.payDeadline = Date.now() + PAY_TIMEOUT;
      const orders = Store.getOrders();
      const idx = orders.findIndex((o) => o.id === order.id);
      orders[idx] = order;
      Store.saveOrders(orders);
    }
    payDeadline = order.payDeadline;
    stopCountdown();
    tickCountdown();
    payTimer = setInterval(tickCountdown, 1000);
  }

  function tickCountdown() {
    const left = payDeadline - Date.now();
    const el = $('#payCountdown');
    if (!el) return;
    if (left <= 0) {
      stopCountdown();
      cancelOrder(payingOrderId, true);
      el.textContent = '支付超时，订单已取消';
      el.classList.add('warn');
      return;
    }
    const mm = String(Math.floor(left / 60000)).padStart(2, '0');
    const ss = String(Math.floor((left % 60000) / 1000)).padStart(2, '0');
    el.textContent = `请在 ${mm}:${ss} 内完成支付`;
    el.classList.toggle('warn', left < 60000);
  }

  function stopCountdown() {
    if (payTimer) { clearInterval(payTimer); payTimer = null; }
  }

  $('#payNowBtn').addEventListener('click', () => {
    const order = getPayingOrder();
    if (!order) return;
    if (payMethod === 'balance') {
      const acc = Store.getAccount();
      if (acc.balance < order.totalPrice) { toast('余额不足，请充值或更换支付方式'); return; }
      doPay(order, 'balance');
    } else if (payMethod === 'wechat') {
      openWxPay(order);
    } else {
      doPay(order, 'card');
    }
  });

  /* ---- 微信支付密码弹层 ---- */
  function openWxPay(order) {
    wxPwd = '';
    $('#wxPayAmt').textContent = money(order.totalPrice);
    renderWxDots();
    renderWxKeypad();
    $('#wxPayMask').classList.add('show');
  }

  function renderWxDots() {
    const dots = $$('#wxPayDots i');
    dots.forEach((d, i) => d.classList.toggle('filled', i < wxPwd.length));
  }

  function renderWxKeypad() {
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];
    $('#wxPayKeypad').innerHTML = keys.map((k) => {
      if (k === '') return `<div class="key empty"></div>`;
      if (k === 'del') return `<div class="key del" data-wxkey="del">⌫</div>`;
      return `<div class="key" data-wxkey="${k}">${k}</div>`;
    }).join('');
  }

  $('#wxPayKeypad').addEventListener('click', (e) => {
    const k = e.target.closest('[data-wxkey]');
    if (!k) return;
    const v = k.dataset.wxkey;
    if (v === 'del') { wxPwd = wxPwd.slice(0, -1); renderWxDots(); return; }
    if (wxPwd.length >= 6) return;
    wxPwd += v;
    renderWxDots();
    if (wxPwd.length === 6) {
      setTimeout(() => {
        $('#wxPayMask').classList.remove('show');
        const order = getPayingOrder();
        if (order) doPay(order, 'wechat');
      }, 220);
    }
  });
  $('#wxPayClose').addEventListener('click', () => $('#wxPayMask').classList.remove('show'));
  $('#wxPayMask').addEventListener('click', (e) => { if (e.target === e.currentTarget) $('#wxPayMask').classList.remove('show'); });

  /* ---- 执行支付 ---- */
  async function doPay(order, method) {
    const m = ENUM.PAY_METHOD.find((x) => x.id === method);
    $('#payLoadingText').textContent = method === 'wechat' ? '微信支付处理中…' : '支付处理中…';
    $('#payLoading').classList.add('show');

    const res = await payOrder(order, method);
    $('#payLoading').classList.remove('show');

    if (!res.success) {
      showResult(false, '支付失败', res.message || '请稍后重试');
      return;
    }

    // 更新订单
    const orders = Store.getOrders();
    const idx = orders.findIndex((o) => o.id === order.id);
    orders[idx].status = 'making';
    orders[idx].payStatus = 'paid';
    orders[idx].payMethod = method;
    orders[idx].payTime = Date.now();
    orders[idx].tradeNo = res.tradeNo;
    Store.saveOrders(orders);

    // 支付流水
    Store.addTxn({
      id: genId('TX'), type: 'pay', amount: -order.totalPrice, method,
      orderId: order.id, time: Date.now(), tradeNo: res.tradeNo,
    });

    stopCountdown();
    showResult(true, '支付成功', `${m.name} · 订单已进入制作队列`);
  }

  /* ---- 支付结果 ---- */
  function showResult(success, title, desc) {
    $('#resultIco').innerHTML = success ? icon('check', { sw: 1.3 }) : icon('close', { sw: 1.3 });
    $('#resultIco').classList.toggle('is-fail', !success);
    $('#resultTitle').textContent = title;
    $('#resultDesc').textContent = desc;
    $('#payResultMask').classList.add('show');
  }
  $('#resultBack').addEventListener('click', () => { $('#payResultMask').classList.remove('show'); goto('myorder'); });
  $('#resultDetail').addEventListener('click', () => {
    $('#payResultMask').classList.remove('show');
    renderDetail(payingOrderId);
    goto('detail');
  });

  /* ================= 订单取消 / 退款 ================= */
  function cancelOrder(orderId, silent) {
    const orders = Store.getOrders();
    const idx = orders.findIndex((o) => o.id === orderId);
    if (idx < 0) return;
    orders[idx].status = 'canceled';
    Store.saveOrders(orders);
    if (!silent) toast('订单已取消');
    stopCountdown();
  }

  async function refundOrderById(orderId) {
    const orders = Store.getOrders();
    const idx = orders.findIndex((o) => o.id === orderId);
    if (idx < 0) return;
    const order = orders[idx];
    $('#payLoadingText').textContent = '退款处理中…';
    $('#payLoading').classList.add('show');
    const res = await refundOrder(order, order.payMethod || 'wechat');
    $('#payLoading').classList.remove('show');
    if (!res.success) { toast('退款失败'); return; }

    orders[idx].status = 'refunded';
    orders[idx].payStatus = 'refunded';
    orders[idx].refundTime = Date.now();
    Store.saveOrders(orders);
    Store.addTxn({
      id: genId('TX'), type: 'refund', amount: order.totalPrice,
      method: order.payMethod || 'wechat', orderId, time: Date.now(), tradeNo: res.tradeNo,
    });
    toast('退款已到账');
    if ($('#page-detail').classList.contains('active')) renderDetail(orderId);
    renderOrders();
    renderMine();
  }

  /* ================= 订单详情 ================= */
  function statusMeta(status) {
    const map = {
      pending: { name: '待支付', desc: '请尽快完成支付', cls: '' },
      making: { name: '制作中', desc: '咖啡师正在为您制作', cls: '' },
      done: { name: '已完成', desc: '感谢光临，欢迎再次品尝', cls: 'is-done' },
      canceled: { name: '已取消', desc: '订单已取消', cls: 'is-cancel' },
      refunded: { name: '已退款', desc: '退款已原路返回', cls: 'is-refunded' },
    };
    return map[status] || map.pending;
  }

  function renderDetail(orderId) {
    const order = Store.getOrders().find((o) => o.id === orderId);
    if (!order) { goto('myorder'); return; }
    const st = statusMeta(order.status);
    const pk = ENUM.PICKUP.find((p) => p.id === order.pickup);
    const pm = ENUM.PAY_METHOD.find((m) => m.id === order.payMethod);
    const goodsTotal = order.items.reduce((s, it) => s + it.subtotal, 0);
    const pack = Number((order.totalPrice - goodsTotal).toFixed(2));

    let actions = '';
    if (order.status === 'pending') {
      actions = `
        <button class="btn btn-outline" data-act="cancel" data-oid="${order.id}">取消订单</button>
        <button class="btn btn-primary" data-act="pay" data-oid="${order.id}">去支付</button>`;
    } else if (order.status === 'done') {
      actions = `
        <button class="btn btn-outline" data-act="refund" data-oid="${order.id}">申请退款</button>
        <button class="btn btn-primary" data-act="again" data-oid="${order.id}">再来一单</button>`;
    } else if (order.status === 'canceled' || order.status === 'refunded') {
      actions = `<button class="btn btn-primary btn-block" data-act="again" data-oid="${order.id}">再来一单</button>`;
    } else {
      actions = `<button class="btn btn-primary btn-block" data-act="again" data-oid="${order.id}">再来一单</button>`;
    }

    $('#detailWrap').innerHTML = `
      <div class="detail-status ${st.cls}">
        <div class="st-icon">${statusIcon(order.status)}</div>
        <div class="st-name">${st.name}</div>
        <div class="st-desc">${st.desc}</div>
      </div>

      <div class="detail-card">
        <div class="dc-title">${icon('receipt')}<span>商品明细</span></div>
        ${order.items.map((it) => `
          <div class="order-item">
            ${artTile(it)}
            <div class="oi-info">
              <div class="pname">${it.name}</div>
              <div class="spec">${it.cup} · ${it.temp} · ${it.sugar}</div>
            </div>
            <div class="oi-right">
              <div class="price">${money(it.subtotal)}</div>
              <div class="cnt">x${it.qty}</div>
            </div>
          </div>`).join('')}
      </div>

      <div class="detail-card">
        <div class="dc-title">${icon('info')}<span>订单信息</span></div>
        <div class="detail-row"><span class="k">订单号</span><span class="v">${order.id}</span></div>
        <div class="detail-row"><span class="k">下单时间</span><span class="v">${formatTime(order.createTime)}</span></div>
        <div class="detail-row"><span class="k">取餐方式</span><span class="v">${pk ? pk.name : '-'}</span></div>
        <div class="detail-row"><span class="k">备注</span><span class="v">${order.note || '无'}</span></div>
        <div class="detail-row"><span class="k">支付方式</span><span class="v">${pm ? `<span class="v-icon">${payIcon(pm.id)}</span>${pm.name}` : '未支付'}</span></div>
        ${order.payTime ? `<div class="detail-row"><span class="k">支付时间</span><span class="v">${formatTime(order.payTime)}</span></div>` : ''}
        ${order.tradeNo ? `<div class="detail-row"><span class="k">交易单号</span><span class="v" style="font-size:12px">${order.tradeNo}</span></div>` : ''}
        ${order.refundTime ? `<div class="detail-row"><span class="k">退款时间</span><span class="v">${formatTime(order.refundTime)}</span></div>` : ''}
      </div>

      <div class="detail-card">
        <div class="dc-title">${icon('wallet')}<span>费用明细</span></div>
        <div class="detail-row"><span class="k">商品合计</span><span class="v">${money(goodsTotal)}</span></div>
        <div class="detail-row"><span class="k">配送/包装</span><span class="v">${money(pack)}</span></div>
        <div class="detail-row hl"><span class="k">实付金额</span><span class="v">${money(order.totalPrice)}</span></div>
      </div>

      <div class="detail-actions">${actions}</div>
    `;
  }

  $('#detailWrap').addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const oid = b.dataset.oid;
    const act = b.dataset.act;
    if (act === 'pay') { payingOrderId = oid; goto('pay'); }
    if (act === 'cancel') { if (confirm('确定取消该订单吗？')) { cancelOrder(oid); renderDetail(oid); } }
    if (act === 'refund') { if (confirm('确认申请退款？')) refundOrderById(oid); }
    if (act === 'again') { reorder(oid); }
  });

  // 再来一单：把订单商品加入购物车
  function reorder(orderId) {
    const order = Store.getOrders().find((o) => o.id === orderId);
    if (!order) return;
    order.items.forEach((it) => {
      const exist = cart.find((c) => c.key === it.key);
      if (exist) { exist.qty += it.qty; exist.subtotal = exist.unitPrice * exist.qty; }
      else cart.push({ ...it });
    });
    Store.saveCart(cart);
    renderCartBar();
    toast('已加入购物车');
    goto('menu');
  }

  /* ================= 我的订单 ================= */
  let orderFilter = 'all';
  function renderOrders() {
    const tabs = [
      { id: 'all', name: '全部' },
      { id: 'pending', name: '待支付' },
      { id: 'making', name: '制作中' },
      { id: 'done', name: '已完成' },
      { id: 'refunded', name: '退款' },
    ];
    $('#orderTabs').innerHTML = tabs.map((t) =>
      `<div class="otab ${t.id === orderFilter ? 'active' : ''}" data-otab="${t.id}">${t.name}</div>`
    ).join('');

    let orders = Store.getOrders();
    if (orderFilter !== 'all') orders = orders.filter((o) => o.status === orderFilter);

    $('#orderList').innerHTML = orders.length ? orders.map((o, i) => {
      const st = ENUM.ORDER_STATUS[o.status] || ENUM.ORDER_STATUS.pending;
      const pk = ENUM.PICKUP.find((p) => p.id === o.pickup);
      const pm = ENUM.PAY_METHOD.find((m) => m.id === o.payMethod);
      let btn = '';
      if (o.status === 'pending') btn = `<button class="op-btn-pay" data-olpay="${o.id}">去支付</button>`;
      else if (o.status === 'done') btn = `<button class="op-btn-refund" data-olrefund="${o.id}">申请退款</button>`;
      return `
        <div class="order-card" data-detail="${o.id}" style="animation-delay:${i * 40}ms">
          <div class="ohead">
            <span class="ono">订单号 ${o.id}</span>
            <span class="badge st-${o.status}">${st.name}</span>
          </div>
          <div>
            ${o.items.map((it) => `
              <div class="oitem">
                ${artTile(it)}
                <div>
                  <div class="pname">${it.name}</div>
                  <div class="spec">${it.cup} · ${it.temp} · ${it.sugar}</div>
                </div>
                <div class="cnt">x${it.qty}</div>
              </div>`).join('')}
          </div>
          <div class="ofoot">
            <span class="total">${formatTime(o.createTime)} · ${pk ? pk.name : ''}${pm ? ' · ' + pm.name : ''}</span>
            <span class="amt">${money(o.totalPrice)}</span>
          </div>
          ${btn ? `<div class="oactions">${btn}</div>` : ''}
        </div>`;
    }).join('') : `<div class="empty"><div class="ico">◌</div><p>暂无相关订单</p></div>`;
  }

  $('#orderTabs').addEventListener('click', (e) => {
    const t = e.target.closest('[data-otab]');
    if (t) { orderFilter = t.dataset.otab; renderOrders(); }
  });

  $('#orderList').addEventListener('click', (e) => {
    const payBtn = e.target.closest('[data-olpay]');
    if (payBtn) { e.stopPropagation(); payingOrderId = payBtn.dataset.olpay; goto('pay'); return; }
    const refBtn = e.target.closest('[data-olrefund]');
    if (refBtn) { e.stopPropagation(); if (confirm('确认申请退款？')) refundOrderById(refBtn.dataset.olrefund); return; }
    const card = e.target.closest('[data-detail]');
    if (card) { renderDetail(card.dataset.detail); goto('detail'); }
  });

  /* ================= 我的（钱包） ================= */
  function renderMine() {
    const acc = Store.getAccount();
    $('#accName').textContent = acc.nickname;
    $('#accPhone').textContent = acc.phone;
    $('#walletBalance').textContent = money(acc.balance);

    const txns = Store.getTxns();
    $('#txnList').innerHTML = txns.length ? txns.map((t) => {
      const meta = ENUM.TXN_TYPE[t.type] || ENUM.TXN_TYPE.pay;
      const plus = t.amount > 0;
      const methodName = t.method ? (ENUM.PAY_METHOD.find((m) => m.id === t.method) || {}).name || '' : '';
      return `
        <div class="txn-item">
          <div class="t-ico ${plus ? 'is-plus' : 'is-minus'}">${txnIcon(t.type)}</div>
          <div class="t-info">
            <div class="t-name">${meta.name}</div>
            <div class="t-time">${formatTime(t.time)}${methodName ? ' · ' + methodName : ''}</div>
          </div>
          <div class="t-amt ${plus ? 'plus' : 'minus'}">${plus ? '+' : '-'}${money(Math.abs(t.amount))}</div>
        </div>`;
    }).join('') : `<div class="empty"><div class="ico">${icon('receipt')}</div><p>暂无交易记录</p></div>`;
  }

  /* ================= 充值 ================= */
  const RECHARGE_OPTS = [
    { amt: 50, gift: 0 }, { amt: 100, gift: 5 }, { amt: 200, gift: 15 },
    { amt: 300, gift: 30 }, { amt: 500, gift: 60 }, { amt: 1000, gift: 150 },
  ];
  let rechargeAmt = 50;

  function openRecharge() {
    rechargeAmt = 50;
    renderRecharge();
    $('#rechargeMask').classList.add('show');
  }
  function renderRecharge() {
    const acc = Store.getAccount();
    $('#rechargeCur').textContent = money(acc.balance);
    $('#rechargeGrid').innerHTML = RECHARGE_OPTS.map((o) => `
      <div class="rc-opt ${o.amt === rechargeAmt ? 'active' : ''}" data-rcamt="${o.amt}">
        <div class="rc-amt">¥${o.amt}</div>
        <div class="rc-gift">${o.gift ? '送¥' + o.gift : ''}</div>
      </div>`).join('');
    const opt = RECHARGE_OPTS.find((o) => o.amt === rechargeAmt);
    $('#rechargeConfirm').textContent = `确认充值 · ¥${rechargeAmt}${opt && opt.gift ? '（到账¥' + (rechargeAmt + opt.gift) + '）' : ''}`;
  }
  $('#rechargeBtn').addEventListener('click', openRecharge);
  $('#rechargeClose').addEventListener('click', () => $('#rechargeMask').classList.remove('show'));
  $('#rechargeMask').addEventListener('click', (e) => { if (e.target === e.currentTarget) $('#rechargeMask').classList.remove('show'); });
  $('#rechargeGrid').addEventListener('click', (e) => {
    const o = e.target.closest('[data-rcamt]');
    if (o) { rechargeAmt = Number(o.dataset.rcamt); renderRecharge(); }
  });
  $('#rechargeConfirm').addEventListener('click', async () => {
    const opt = RECHARGE_OPTS.find((o) => o.amt === rechargeAmt);
    const total = rechargeAmt + (opt ? opt.gift : 0);
    $('#rechargeMask').classList.remove('show');
    $('#payLoadingText').textContent = '充值处理中…';
    $('#payLoading').classList.add('show');
    await new Promise((r) => setTimeout(r, 1200));
    $('#payLoading').classList.remove('show');

    const acc = Store.getAccount();
    acc.balance = Number((acc.balance + total).toFixed(2));
    Store.saveAccount(acc);
    Store.addTxn({ id: genId('TX'), type: 'recharge', amount: total, method: 'wechat', orderId: null, time: Date.now() });
    renderMine();
    toast(`充值成功，到账 ${money(total)}`);
  });

  /* ================= 初始化 ================= */
  renderHome();
  initBanner();
  renderCartBar();

  // 若存在待支付订单且有截止时间已过，自动取消（页面重开时清理）
  (function gcExpiredOrders() {
    const orders = Store.getOrders();
    let changed = false;
    orders.forEach((o) => {
      if (o.status === 'pending' && o.payDeadline && Date.now() > o.payDeadline) {
        o.status = 'canceled';
        changed = true;
      }
    });
    if (changed) Store.saveOrders(orders);
  })();
})();
