/**
 * NetEase 咖啡点单 - 后台管理端逻辑
 * 依赖：store.js（数据层）、art.js（矢量插图/图标）
 */
(function () {
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  // 商品杯型（决定缩略图矢量图形）
  const CUPS = [
    { id: 'hot', name: '热饮杯' },
    { id: 'iced', name: '冰饮杯' },
  ];
  // 商品主题色（用于缩略图光晕，暖金调）
  const COLORS = ['#d4af7a', '#f2e0b8', '#c99a5b', '#d9b98a', '#c7a86e', '#a9744a', '#d3a17a', '#9d8a6a', '#8f7a63', '#b8864f'];

  let editCup = CUPS[0].id;
  let editColor = COLORS[0];

  /* ============ 视图切换 ============ */
  function switchView(view) {
    $$('.sidebar nav a').forEach((a) => a.classList.toggle('active', a.dataset.view === view));
    ['dashboard', 'products', 'orders'].forEach((v) => {
      $('#view-' + v).style.display = v === view ? '' : 'none';
    });
    if (view === 'dashboard') renderDashboard();
    if (view === 'products') renderProducts();
    if (view === 'orders') renderOrders();
  }
  $$('.sidebar nav a').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); switchView(a.dataset.view); }));

  function toast(msg) {
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 1600);
  }

  /* ============ 数据概览 ============ */
  function renderDashboard() {
    const products = Store.getProducts();
    const orders = Store.getOrders();
    const revenue = orders
      .filter((o) => o.payStatus === 'paid' || o.status === 'done')
      .reduce((s, o) => s + o.totalPrice, 0);
    const refunded = orders.filter((o) => o.status === 'refunded').reduce((s, o) => s + o.totalPrice, 0);

    const stats = [
      { ico: 'product', lbl: '商品总数', val: products.length },
      { ico: 'order', lbl: '订单总数', val: orders.length },
      { ico: 'revenue', lbl: '实收营收', val: '¥' + revenue.toFixed(2) },
      { ico: 'refund', lbl: '已退款', val: '¥' + refunded.toFixed(2) },
    ];
    $('#statGrid').innerHTML = stats.map((s) => `
      <div class="stat-card">
        <div class="ico">${statIcon(s.ico)}</div>
        <div><div class="val">${s.val}</div><div class="lbl">${s.lbl}</div></div>
      </div>`).join('');

    const recent = orders.slice(0, 6);
    $('#recentOrders').innerHTML = recent.length ? `
      <table><thead><tr><th>订单号</th><th>金额</th><th>支付</th><th>状态</th></tr></thead>
      <tbody>${recent.map((o) => {
        const st = ENUM.ORDER_STATUS[o.status];
        const pm = ENUM.PAY_METHOD.find((m) => m.id === o.payMethod);
        return `<tr>
          <td style="font-size:12px">${o.id}</td>
          <td>${money(o.totalPrice)}</td>
          <td style="font-size:12.5px">${pm ? `<span class="v-icon">${payIcon(pm.id)}</span>${pm.name}` : '—'}</td>
          <td><span class="badge st-${o.status}">${st.name}</span></td>
        </tr>`;
      }).join('')}</tbody></table>`
      : `<div class="empty"><div class="ico">${icon('receipt')}</div><p>暂无订单</p></div>`;

    // 支付方式分布
    const dist = {};
    ENUM.PAY_METHOD.forEach((m) => { dist[m.id] = { count: 0, amount: 0 }; });
    orders.forEach((o) => {
      if (o.payMethod && (o.payStatus === 'paid' || o.status === 'done')) {
        dist[o.payMethod].count++;
        dist[o.payMethod].amount += o.totalPrice;
      }
    });
    const maxAmt = Math.max(1, ...Object.values(dist).map((d) => d.amount));
    const totalPaid = Object.values(dist).reduce((s, d) => s + d.count, 0);
    $('#payStats').innerHTML = totalPaid ? ENUM.PAY_METHOD.map((m) => `
      <div class="paystat">
        <div class="paystat-top">
          <span class="pm-label"><span class="v-icon" style="color:${m.color}">${payIcon(m.id)}</span>${m.name}
            <small>(${dist[m.id].count}单)</small>
          </span>
          <strong>${money(dist[m.id].amount)}</strong>
        </div>
        <div class="paystat-bar">
          <div class="fill" style="width:${(dist[m.id].amount / maxAmt * 100).toFixed(1)}%;background:linear-gradient(90deg,${m.color}cc,${m.color})"></div>
        </div>
      </div>`).join('')
      : `<div class="empty"><div class="ico">${icon('wallet')}</div><p>暂无支付数据</p></div>`;
  }

  /* ============ 商品管理 ============ */
  function renderProducts() {
    const products = Store.getProducts();
    $('#productTbody').innerHTML = products.map((p) => {
      const cat = ENUM.CATEGORY.find((c) => c.id === p.category);
      return `
      <tr>
        <td><div style="display:flex;align-items:center;gap:11px">
          <div class="p-thumb">${cupArt(p)}</div>
          <div><div style="font-weight:600">${p.name}</div><div style="font-size:12px;color:var(--text-sub)">${p.desc}</div></div>
        </div></td>
        <td>${cat ? cat.name : p.category}</td>
        <td style="color:var(--price);font-weight:600">¥${p.price}</td>
        <td>${p.sales}</td>
        <td>${p.featured ? `<span class="v-icon is-hot">${icon('flame')}</span>是` : '—'}</td>
        <td><span class="badge ${p.onShelf ? 'st-done' : 'st-canceled'}">${p.onShelf ? '在售' : '已下架'}</span></td>
        <td>
          <button class="op-btn primary" data-edit="${p.id}">编辑</button>
          <button class="op-btn" data-toggle="${p.id}">${p.onShelf ? '下架' : '上架'}</button>
          <button class="op-btn danger" data-del="${p.id}">删除</button>
        </td>
      </tr>`;
    }).join('');
  }

  // 新增/编辑
  function openProductModal(product) {
    $('#productModalTitle').textContent = product ? '编辑商品' : '新增商品';
    $('#pf_id').value = product ? product.id : '';
    $('#pf_name').value = product ? product.name : '';
    $('#pf_category').innerHTML = ENUM.CATEGORY.filter((c) => c.id !== 'all').map((c) =>
      `<option value="${c.id}" ${product && product.category === c.id ? 'selected' : ''}>${c.name}</option>`
    ).join('');
    $('#pf_price').value = product ? product.price : '';
    $('#pf_desc').value = product ? product.desc : '';
    $('#pf_featured').value = product ? (product.featured ? '1' : '0') : '0';
    $('#pf_onShelf').value = product ? (product.onShelf ? '1' : '0') : '1';
    editCup = product ? productCup(product) : CUPS[0].id;
    editColor = product ? product.color : COLORS[0];
    renderCupGrid();
    renderColorGrid();
    $('#productModal').classList.add('show');
  }

  function renderCupGrid() {
    $('#pf_cup_grid').innerHTML = CUPS.map((c) =>
      `<div class="cup-opt ${c.id === editCup ? 'active' : ''}" data-cup="${c.id}">
         <div class="cup-prev">${cupArt({ cupType: c.id })}</div>
         <div class="cup-name">${c.name}</div>
       </div>`
    ).join('');
  }
  function renderColorGrid() {
    $('#pf_color_grid').innerHTML = COLORS.map((c) =>
      `<div class="c ${c === editColor ? 'active' : ''}" data-color="${c}" style="background:${c}"></div>`
    ).join('');
  }

  $('#pf_cup_grid').addEventListener('click', (e) => {
    const c = e.target.closest('[data-cup]');
    if (c) { editCup = c.dataset.cup; renderCupGrid(); }
  });
  $('#pf_color_grid').addEventListener('click', (e) => {
    const c = e.target.closest('[data-color]');
    if (c) { editColor = c.dataset.color; renderColorGrid(); }
  });

  $('#addProductBtn').addEventListener('click', () => openProductModal(null));
  $('#pfCancel').addEventListener('click', () => $('#productModal').classList.remove('show'));
  $('#productModal').addEventListener('click', (e) => { if (e.target === e.currentTarget) $('#productModal').classList.remove('show'); });

  $('#pfSave').addEventListener('click', () => {
    const name = $('#pf_name').value.trim();
    const price = Number($('#pf_price').value);
    if (!name) { toast('请输入商品名称'); return; }
    if (isNaN(price) || price < 0) { toast('请输入有效价格'); return; }

    const products = Store.getProducts();
    const id = $('#pf_id').value;
    const data = {
      name,
      category: $('#pf_category').value,
      price,
      desc: $('#pf_desc').value.trim() || name,
      cupType: editCup,
      color: editColor,
      featured: $('#pf_featured').value === '1',
      onShelf: $('#pf_onShelf').value === '1',
    };

    if (id) {
      const idx = products.findIndex((p) => p.id === id);
      products[idx] = { ...products[idx], ...data };
      toast('商品已更新');
    } else {
      products.unshift({ id: genId('p'), sales: 0, ...data });
      toast('商品已新增');
    }
    Store.saveProducts(products);
    $('#productModal').classList.remove('show');
    renderProducts();
  });

  // 表格操作
  $('#productTbody').addEventListener('click', (e) => {
    const edit = e.target.closest('[data-edit]');
    const toggle = e.target.closest('[data-toggle]');
    const del = e.target.closest('[data-del]');
    const products = Store.getProducts();
    if (edit) {
      const p = products.find((x) => x.id === edit.dataset.edit);
      openProductModal(p);
    } else if (toggle) {
      const p = products.find((x) => x.id === toggle.dataset.toggle);
      p.onShelf = !p.onShelf;
      Store.saveProducts(products);
      renderProducts();
      toast(p.onShelf ? '已上架' : '已下架');
    } else if (del) {
      if (!confirm('确定删除该商品吗？')) return;
      const newList = products.filter((x) => x.id !== del.dataset.del);
      Store.saveProducts(newList);
      renderProducts();
      toast('已删除');
    }
  });

  /* ============ 订单管理 ============ */
  function renderOrders() {
    const orders = Store.getOrders();
    $('#orderTbody').innerHTML = orders.length ? orders.map((o) => {
      const st = ENUM.ORDER_STATUS[o.status];
      const pk = ENUM.PICKUP.find((p) => p.id === o.pickup);
      const pm = ENUM.PAY_METHOD.find((m) => m.id === o.payMethod);
      const ps = ENUM.PAY_STATUS[o.payStatus] || ENUM.PAY_STATUS.unpaid;
      const next = st.next;
      const items = o.items.map((it) => `${it.name}×${it.qty}`).join('、');
      const canRefund = o.payStatus === 'paid' && (o.status === 'making' || o.status === 'done');
      return `
      <tr>
        <td style="font-size:12px">${o.id}${o.note ? `<div style="font-size:11px;color:var(--text-sub)">备注:${o.note}</div>` : ''}</td>
        <td style="font-size:12.5px;max-width:150px">${items}</td>
        <td>${pk ? pk.name : o.pickup}</td>
        <td style="font-size:12.5px">${pm ? `<span class="v-icon">${payIcon(pm.id)}</span>${pm.name}` : '—'}</td>
        <td><span class="badge" style="color:${ps.color};background:${ps.color}1a">${ps.name}</span></td>
        <td style="color:var(--price);font-weight:600">${money(o.totalPrice)}</td>
        <td style="font-size:12px">${formatTime(o.createTime)}</td>
        <td>
          <span class="badge st-${o.status}">${st.name}</span>
          <div style="margin-top:6px;display:flex;gap:5px;flex-wrap:wrap">
            ${next && o.status !== 'pending' ? `<button class="op-btn primary" data-advance="${o.id}">→ ${ENUM.ORDER_STATUS[next].name}</button>` : ''}
            ${o.status === 'pending' ? `<button class="op-btn primary" data-advance="${o.id}">确认收款</button>` : ''}
            ${o.status === 'pending' ? `<button class="op-btn danger" data-cancel="${o.id}">取消</button>` : ''}
            ${canRefund ? `<button class="op-btn danger" data-refund="${o.id}">退款</button>` : ''}
          </div>
        </td>
      </tr>`;
    }).join('') : `<tr><td colspan="8"><div class="empty"><div class="ico">${icon('receipt')}</div><p>暂无订单</p></div></td></tr>`;
  }

  $('#orderTbody').addEventListener('click', async (e) => {
    const adv = e.target.closest('[data-advance]');
    const cancel = e.target.closest('[data-cancel]');
    const refund = e.target.closest('[data-refund]');
    const orders = Store.getOrders();
    if (adv) {
      const idx = orders.findIndex((x) => x.id === adv.dataset.advance);
      const o = orders[idx];
      const st = ENUM.ORDER_STATUS[o.status];
      if (o.status === 'pending') {
        // 后台确认收款：视为已支付，进入制作
        o.payStatus = 'paid';
        o.payMethod = o.payMethod || 'wechat';
        o.payTime = o.payTime || Date.now();
        o.tradeNo = o.tradeNo || '4200' + Date.now().toString().slice(-12);
        o.status = 'making';
      } else if (st.next) {
        o.status = st.next;
      }
      Store.saveOrders(orders); renderOrders(); toast('状态已更新');
    } else if (cancel) {
      const o = orders.find((x) => x.id === cancel.dataset.cancel);
      o.status = 'canceled'; Store.saveOrders(orders); renderOrders(); toast('订单已取消');
    } else if (refund) {
      if (!confirm('确认对该订单发起退款？退款将原路返回。')) return;
      const idx = orders.findIndex((x) => x.id === refund.dataset.refund);
      const o = orders[idx];
      const res = await refundOrder(o, o.payMethod || 'wechat');
      if (!res.success) { toast('退款失败'); return; }
      o.status = 'refunded';
      o.payStatus = 'refunded';
      o.refundTime = Date.now();
      Store.saveOrders(orders);
      Store.addTxn({ id: genId('TX'), type: 'refund', amount: o.totalPrice, method: o.payMethod || 'wechat', orderId: o.id, time: Date.now(), tradeNo: res.tradeNo });
      renderOrders(); renderDashboard(); toast('退款成功');
    }
  });

  /* ============ 初始化 ============ */
  switchView('dashboard');
})();
