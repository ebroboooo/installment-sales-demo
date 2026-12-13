/* app.js — واجهة نظام إدارة البيع بالتقسيط (نسخة تجريبية) */
(function () {
  'use strict';

  var Core = window.Core;
  var STORAGE_KEY = 'takseet_demo_state_v1';

  var state = null;
  var ui = {
    view: 'dashboard',
    customerQuery: '',
    contractQuery: '',
    contractFilter: 'all',
    collId: null,
    detailContractId: null
  };
  var confirmAction = null;

  /* ---------------- helpers ---------------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function todayIso() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function fmtDate(iso) {
    if (!iso) return '—';
    var p = String(iso).split('-');
    return p[2] + '/' + p[1] + '/' + p[0];
  }
  function money(cents) { return Core.fmtMoney(cents) + ' ج.م'; }
  function uid(prefix) { return prefix + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function customerById(id) { return state.customers.filter(function (c) { return c.id === id; })[0]; }
  function contractById(id) { return state.contracts.filter(function (c) { return c.id === id; })[0]; }
  function isAdmin() { return state.role === 'admin'; }
  function roleLabel() { return isAdmin() ? 'مدير النظام' : 'كاشير'; }
  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { toast('تعذر حفظ البيانات في المتصفح', 'error'); }
  }

  function toast(msg, kind) {
    var root = document.getElementById('toast-root');
    var el = document.createElement('div');
    el.className = 'toast' + (kind === 'error' ? ' is-error' : (kind === 'ok' ? ' is-ok' : ''));
    el.textContent = msg;
    root.appendChild(el);
    setTimeout(function () { el.remove(); }, 3200);
  }

  /* ---------------- seed data ---------------- */
  function buildSeed() {
    var t = todayIso();
    var customers = [
      { id: 'cu-1', name: 'أحمد محمود عبد الرحمن', nationalId: '29805231201456', phone: '01001234567',
        address: '12 شارع الجيش — العباسية، القاهرة',
        guarantor: { name: 'محمود عبد الرحمن سيد', nationalId: '26501151200345', phone: '01109876543', address: '5 شارع الترعة — شبرا الخيمة، القليوبية', relationship: 'والد العميل' } },
      { id: 'cu-2', name: 'فاطمة سيد إبراهيم حسن', nationalId: '30009182200467', phone: '01223456789',
        address: '8 شارع سعد زغلول — المنصورة، الدقهلية',
        guarantor: { name: 'سيد إبراهيم حسن علي', nationalId: '27003152200789', phone: '01098765432', address: '8 شارع سعد زغلول — المنصورة، الدقهلية', relationship: 'والد العميلة' } },
      { id: 'cu-3', name: 'محمد كمال الدين فؤاد', nationalId: '29511241201123', phone: '01555678901',
        address: '23 شارع الهرم — الجيزة',
        guarantor: { name: 'كمال الدين فؤاد محمد', nationalId: '26304171200456', phone: '01234567890', address: '23 شارع الهرم — الجيزة', relationship: 'شقيق العميل' } },
      { id: 'cu-4', name: 'نهى عادل شعبان', nationalId: '30102202200534', phone: '01112345678',
        address: '17 شارع النصر — مدينة نصر، القاهرة',
        guarantor: { name: 'عادل شعبان محمود', nationalId: '27206201200987', phone: '01023456789', address: '17 شارع النصر — مدينة نصر، القاهرة', relationship: 'زوج العميلة' } },
      { id: 'cu-5', name: 'يوسف صابر عبد الله', nationalId: '29307151201345', phone: '01287654321',
        address: '31 شارع الجمهورية — طنطا، الغربية',
        guarantor: { name: 'صابر عبد الله حسن', nationalId: '26702101200567', phone: '01034567890', address: '31 شارع الجمهورية — طنطا، الغربية', relationship: 'عم العميل' } },
      { id: 'cu-6', name: 'هدى مصطفى كامل السيد', nationalId: '29712152200878', phone: '01556789012',
        address: '9 شارع بورسعيد — الإسماعيلية',
        guarantor: { name: 'مصطفى كامل السيد', nationalId: '26909151200234', phone: '01145678901', address: '9 شارع بورسعيد — الإسماعيلية', relationship: 'زميل عمل' } }
    ];

    var specs = [
      { customerId: 'cu-1', product: 'ثلاجة توشيبا 16 قدم نوفروست', total: 32500, down: 5000, count: 12, startOffset: -13, paidCount: 9, partial: { no: 10, fraction: 0.5 } },
      { customerId: 'cu-2', product: 'غسالة أوتوماتيك 10 كيلو', total: 18900, down: 3000, count: 6, startOffset: -4, paidCount: 3, partial: { no: 4, fraction: 0.3 } },
      { customerId: 'cu-3', product: 'شاشة سامسونج 55 بوصة سمارت', total: 21000, down: 4000, count: 24, startOffset: -8, paidCount: 5, partial: { no: 6, fraction: 0.6 } },
      { customerId: 'cu-5', product: 'لابتوب Lenovo IdeaPad 3', total: 27500, down: 5500, count: 18, startOffset: -2, paidCount: 1, partial: null },
      { customerId: 'cu-4', product: 'مكيف كاريير 2.25 حصان', total: 38000, down: 6000, count: 10, startOffset: -6, paidCount: 3, partial: { no: 4, fraction: 0.45 } },
      { customerId: 'cu-6', product: 'مطبخ خشب 3 متر — تفصيل', total: 45000, down: 9000, count: 10, startOffset: -11, paidCount: 10, partial: null }
    ];

    var methods = ['نقدي', 'فودافون كاش', 'تحويل بنكي'];
    var contracts = specs.map(function (spec, idx) {
      var start = Core.addMonthsClamped(t, spec.startOffset);
      var totalCents = Math.round(spec.total * 100);
      var downCents = Math.round(spec.down * 100);
      var installments = Core.buildSchedule({ totalCents: totalCents, downCents: downCents, count: spec.count, startDate: start });
      var payments = [];
      installments.forEach(function (inst) {
        var amount = 0;
        if (inst.no <= spec.paidCount) amount = inst.amountCents;
        if (spec.partial && spec.partial.no === inst.no) amount = Math.round(inst.amountCents * spec.partial.fraction);
        if (amount > 0) {
          inst.paidCents = amount;
          payments.push({ id: 'pay-' + (idx + 1) + '-' + inst.no, no: inst.no, amountCents: amount, date: inst.dueDate, method: methods[(idx + inst.no) % methods.length], note: '' });
        }
      });
      return {
        id: 'ct-' + (idx + 1),
        code: 'TK-' + (1001 + idx),
        customerId: spec.customerId,
        product: spec.product,
        totalPriceCents: totalCents,
        downPaymentCents: downCents,
        installmentsCount: spec.count,
        startDate: start,
        createdAt: start,
        installments: installments,
        payments: payments
      };
    });

    return { version: 1, role: 'admin', seededAt: new Date().toISOString(), customers: customers, contracts: contracts };
  }

  /* ---------------- init ---------------- */
  function init() {
    var stored = null;
    try { stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'); } catch (e) { stored = null; }
    state = (stored && stored.customers && stored.contracts && stored.customers.length) ? stored : buildSeed();
    if (!state.role) state.role = 'admin';
    save();
    render();
  }

  /* ---------------- chrome ---------------- */
  function renderChrome() {
    document.querySelectorAll('.nav-item').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.dataset.view === ui.view);
    });
    document.querySelectorAll('.role-switch button').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.dataset.role === state.role);
    });
    var rl = document.getElementById('role-label');
    if (rl) rl.textContent = roleLabel();
  }

  function render() {
    renderChrome();
    var view = document.getElementById('view');
    var html = '';
    if (ui.view === 'dashboard') html = viewDashboard();
    else if (ui.view === 'customers') html = viewCustomers();
    else if (ui.view === 'contracts') html = viewContracts();
    else if (ui.view === 'collections') html = viewCollections();
    else if (ui.view === 'arrears') html = viewArrears();
    view.innerHTML = html;
  }

  function kpi(label, value, sub, tone) {
    return '<div class="kpi' + (tone ? ' tone-' + tone : '') + '">' +
      '<span class="kpi-label">' + esc(label) + '</span>' +
      '<strong class="kpi-value">' + value + '</strong>' +
      (sub ? '<span class="kpi-sub">' + esc(sub) + '</span>' : '') +
      '</div>';
  }

  function contractBadge(s) {
    if (s.status === 'completed') return '<span class="badge badge-done">مكتمل</span>';
    if (s.status === 'late') return '<span class="badge badge-late">متأخر</span>';
    return '<span class="badge badge-active">نشط</span>';
  }

  function installmentBadge(inst, today) {
    var st = Core.installmentStatus(inst, today);
    var partial = inst.paidCents > 0;
    if (st === 'paid') return '<span class="badge badge-done">مسدد</span>';
    if (st === 'overdue') return '<span class="badge badge-late">' + (partial ? 'متأخر — سداد جزئي' : 'متأخر') + '</span>';
    if (st === 'partial') return '<span class="badge badge-partial">سداد جزئي</span>';
    if (st === 'due') return '<span class="badge badge-due">مستحق اليوم</span>';
    return '<span class="badge badge-upcoming">لم يحل بعد</span>';
  }

  function cashierNote() {
    if (isAdmin()) return '';
    return '<div class="note note-warn"><span><strong>وضع الكاشير:</strong> لا يمكنك إنشاء عقود أو تعديل الأسعار أو حذف السجلات. يمكنك تسجيل التحصيل وإضافة العملاء.</span></div>';
  }

  /* ---------------- dashboard ---------------- */
  function viewDashboard() {
    var t = todayIso();
    var d = Core.dashboard(state.contracts, t);
    var rows = state.contracts.map(function (c) { return { c: c, s: Core.contractSummary(c, t) }; });
    var late = rows.filter(function (x) { return x.s.overdueCents > 0; })
      .sort(function (a, b) { return b.s.overdueCents - a.s.overdueCents; }).slice(0, 5);
    var recent = rows.slice().sort(function (a, b) { return a.c.code < b.c.code ? 1 : -1; }).slice(0, 5);

    var html = '<div class="page-head"><div><h2>لوحة التحكم</h2>' +
      '<p>ملخص محفظة التقسيط كما هي في ' + fmtDate(t) + '</p></div>' +
      '<div class="t-muted">البيانات محسوبة لحظيًا من العقود والأقساط المسجلة</div></div>';

    html += cashierNote();

    html += '<div class="kpi-grid">' +
      kpi('إجمالي قيمة العقود', money(d.totalContractedCents), 'قبل خصم أي تحصيل', 'blue') +
      kpi('إجمالي المحصل', money(d.collectedCents), 'يشمل الدفعات المقدمة', '') +
      kpi('إجمالي المتبقي', money(d.outstandingCents), 'أرصدة الأقساط غير المسددة', '') +
      kpi('إجمالي المتأخرات', money(d.overdueCents), 'أقساط تجاوزت تاريخ استحقاقها', 'danger') +
      kpi('العقود النشطة', Core.fmtInt(d.activeContracts), 'من إجمالي ' + Core.fmtInt(state.contracts.length) + ' عقد') +
      kpi('العملاء المتأخرون', Core.fmtInt(d.lateCustomers), 'لديهم قسط متأخر واحد على الأقل', 'danger') +
      '</div>';

    var lateBody = late.length ? '<div class="table-wrap"><table><thead><tr>' +
      '<th>العميل</th><th>العقد</th><th class="num">المتأخر</th><th class="num">أقصى تأخير</th>' +
      '</tr></thead><tbody>' + late.map(function (x) {
        var cu = customerById(x.c.customerId);
        return '<tr><td>' + esc(cu ? cu.name : '—') + '</td><td class="t-small t-muted">' + esc(x.c.code) + '</td>' +
          '<td class="num" style="color:#b42318;font-weight:700">' + money(x.s.overdueCents) + '</td>' +
          '<td class="num">' + Core.fmtInt(x.s.maxDaysLate) + ' يوم</td></tr>';
      }).join('') + '</tbody></table></div>'
      : '<div class="empty">لا توجد أقساط متأخرة حاليًا</div>';

    var recentBody = '<div class="table-wrap"><table><thead><tr>' +
      '<th>العقد</th><th>العميل</th><th>المنتج</th><th class="num">المتبقي</th><th>الحالة</th>' +
      '</tr></thead><tbody>' + recent.map(function (x) {
        var cu = customerById(x.c.customerId);
        return '<tr><td class="t-small t-muted nowrap">' + esc(x.c.code) + '</td>' +
          '<td>' + esc(cu ? cu.name : '—') + '</td>' +
          '<td class="t-small">' + esc(x.c.product) + '</td>' +
          '<td class="num">' + money(x.s.remainingCents) + '</td>' +
          '<td>' + contractBadge(x.s) + '</td></tr>';
      }).join('') + '</tbody></table></div>';

    html += '<div class="panel-grid">' +
      '<section class="panel"><div class="panel-head"><h3>أكبر المبالغ المتأخرة</h3>' +
      '<button type="button" class="btn-link" data-action="nav" data-view="arrears">تقرير المتأخرات</button></div>' +
      '<div class="panel-body">' + lateBody + '</div></section>' +
      '<section class="panel"><div class="panel-head"><h3>أحدث العقود</h3>' +
      '<button type="button" class="btn-link" data-action="nav" data-view="contracts">كل العقود</button></div>' +
      '<div class="panel-body">' + recentBody + '</div></section>' +
      '</div>';

    return html;
  }

  /* ---------------- customers ---------------- */
  function viewCustomers() {
    var t = todayIso();
    var q = ui.customerQuery.trim();
    var list = state.customers.filter(function (c) {
      if (!q) return true;
      var hay = [c.name, c.nationalId, c.phone, c.guarantor.name, c.guarantor.phone].join(' ');
      return hay.indexOf(q) !== -1;
    });

    var html = '<div class="page-head"><div><h2>العملاء والكفلاء</h2>' +
      '<p>' + Core.fmtInt(state.customers.length) + ' عميل مسجل، ولكل عميل كفيل مرتبط بالعقد</p></div>' +
      '<button type="button" class="btn" data-action="new-customer">+ إضافة عميل</button></div>';
    html += cashierNote();

    html += '<div class="toolbar"><div class="grow">' +
      '<input type="search" id="customer-search" placeholder="ابحث بالاسم أو الرقم القومي أو الهاتف أو اسم الكفيل" value="' + esc(ui.customerQuery) + '">' +
      '</div></div>';

    if (!list.length) {
      html += '<section class="panel"><div class="empty">لا يوجد عملاء مطابقون لبحثك</div></section>';
      return html;
    }

    html += '<section class="panel"><div class="table-wrap"><table><thead><tr>' +
      '<th>اسم العميل</th><th>الرقم القومي</th><th>الهاتف</th><th>الكفيل</th><th>صلة القرابة</th>' +
      '<th class="num">المتبقي</th><th>إجراءات</th></tr></thead><tbody>';

    list.forEach(function (c) {
      var s = Core.customerSummary(state.contracts, c.id, t);
      html += '<tr>' +
        '<td class="strong">' + esc(c.name) + '</td>' +
        '<td class="num t-small">' + esc(c.nationalId) + '</td>' +
        '<td class="num t-small">' + esc(c.phone) + '</td>' +
        '<td>' + esc(c.guarantor.name) + '</td>' +
        '<td class="t-small t-muted">' + esc(c.guarantor.relationship) + '</td>' +
        '<td class="num">' + money(s.remainingCents) + '</td>' +
        '<td><div class="row-actions">' +
        '<button type="button" class="btn-link" data-action="view-customer" data-id="' + c.id + '">تفاصيل</button>' +
        (isAdmin() ? '<button type="button" class="btn-link" style="color:#b42318" data-action="delete-customer" data-id="' + c.id + '">حذف</button>' : '') +
        '</div></td></tr>';
    });

    html += '</tbody></table></div></section>';
    return html;
  }

  /* ---------------- contracts ---------------- */
  function viewContracts() {
    var t = todayIso();
    var q = ui.contractQuery.trim();
    var rows = state.contracts.map(function (c) { return { c: c, s: Core.contractSummary(c, t) }; });

    var counts = { all: rows.length, active: 0, late: 0, completed: 0 };
    rows.forEach(function (x) { counts[x.s.status === 'completed' ? 'completed' : (x.s.status === 'late' ? 'late' : 'active')]++; });

    var list = rows.filter(function (x) {
      if (ui.contractFilter !== 'all' && x.s.status !== ui.contractFilter) return false;
      if (!q) return true;
      var cu = customerById(x.c.customerId);
      var hay = [x.c.code, x.c.product, cu ? cu.name : '', cu ? cu.phone : ''].join(' ');
      return hay.indexOf(q) !== -1;
    });

    var html = '<div class="page-head"><div><h2>العقود</h2>' +
      '<p>كل عقد يولّد جدول أقساط شهري تلقائيًا، والقسط الأخير يستوعب فرق التقريب</p></div>' +
      (isAdmin() ? '<button type="button" class="btn" data-action="new-contract">+ عقد جديد</button>' : '') +
      '</div>';
    html += cashierNote();

    html += '<div class="toolbar">' +
      '<div class="chips">' +
      ['all:الكل', 'active:نشط', 'late:متأخر', 'completed:مكتمل'].map(function (p) {
        var k = p.split(':')[0], label = p.split(':')[1];
        return '<button type="button" class="chip' + (ui.contractFilter === k ? ' is-active' : '') + '" data-action="filter-contracts" data-filter="' + k + '">' + label + ' (' + counts[k] + ')</button>';
      }).join('') +
      '</div><div class="grow"></div>' +
      '<div style="flex:0 1 260px"><input type="search" id="contract-search" placeholder="ابحث بكود العقد أو العميل" value="' + esc(ui.contractQuery) + '"></div>' +
      '</div>';

    if (!list.length) {
      html += '<section class="panel"><div class="empty">لا توجد عقود مطابقة</div></section>';
      return html;
    }

    html += '<section class="panel"><div class="table-wrap"><table><thead><tr>' +
      '<th>العقد</th><th>العميل</th><th>المنتج / الخدمة</th><th class="num">الإجمالي</th><th class="num">المقدم</th>' +
      '<th class="num">الأقساط</th><th class="num">المسدد</th><th class="num">المتبقي</th><th>الحالة</th><th>إجراءات</th>' +
      '</tr></thead><tbody>';

    list.forEach(function (x) {
      var cu = customerById(x.c.customerId);
      html += '<tr>' +
        '<td class="nowrap"><span class="strong">' + esc(x.c.code) + '</span><div class="t-muted t-small">' + fmtDate(x.c.startDate) + '</div></td>' +
        '<td>' + esc(cu ? cu.name : '—') + '</td>' +
        '<td class="t-small">' + esc(x.c.product) + '</td>' +
        '<td class="num">' + money(x.s.totalCents) + '</td>' +
        '<td class="num t-small">' + money(x.s.downCents) + '</td>' +
        '<td class="num t-small">' + Core.fmtInt(x.s.paidCount) + ' / ' + Core.fmtInt(x.s.installmentsCount) + '</td>' +
        '<td class="num">' + money(x.s.collectedCents) + '</td>' +
        '<td class="num">' + money(x.s.remainingCents) + '</td>' +
        '<td>' + contractBadge(x.s) + '</td>' +
        '<td><div class="row-actions">' +
        '<button type="button" class="btn-link" data-action="view-contract" data-id="' + x.c.id + '">تفاصيل</button>' +
        (isAdmin() ? '<button type="button" class="btn-link" data-action="edit-contract" data-id="' + x.c.id + '">تعديل</button>' +
          '<button type="button" class="btn-link" style="color:#b42318" data-action="delete-contract" data-id="' + x.c.id + '">حذف</button>' : '') +
        '</div></td></tr>';
    });

    html += '</tbody></table></div></section>';
    return html;
  }

  /* ---------------- collections ---------------- */
  function viewCollections() {
    var t = todayIso();
    var open = state.contracts.filter(function (c) { return Core.contractSummary(c, t).remainingCents > 0; });
    if (!ui.collId || !contractById(ui.collId)) ui.collId = open.length ? open[0].id : null;

    var html = '<div class="page-head"><div><h2>التحصيل</h2>' +
      '<p>سجّل دفعة كاملة أو جزئية على أي قسط، ويتحدث الرصيد والمتأخرات تلقائيًا</p></div></div>';
    html += cashierNote();

    if (!open.length) {
      html += '<section class="panel"><div class="empty">لا توجد عقود بأرصدة قائمة</div></section>';
      return html;
    }

    html += '<div class="coll-layout">';

    /* contract picker */
    html += '<section class="panel"><div class="panel-head"><h3>عقود بأرصدة قائمة</h3>' +
      '<span class="hint">' + Core.fmtInt(open.length) + ' عقد</span></div><div class="coll-list">';
    open.forEach(function (c) {
      var s = Core.contractSummary(c, t);
      var cu = customerById(c.customerId);
      html += '<button type="button" class="coll-item' + (ui.collId === c.id ? ' is-active' : '') + '" data-action="pick-contract" data-id="' + c.id + '">' +
        '<span class="ci-top"><span>' + esc(cu ? cu.name : '—') + '</span><span class="ci-amount">' + money(s.remainingCents) + '</span></span>' +
        '<span class="ci-sub">' + esc(c.code) + ' — ' + esc(c.product) + '</span>' +
        '<span class="ci-sub">القسط التالي: ' + fmtDate(s.nextDueDate) + (s.overdueCents > 0 ? ' — متأخر ' + money(s.overdueCents) : '') + '</span>' +
        '</button>';
    });
    html += '</div></section>';

    /* selected contract */
    var c = contractById(ui.collId);
    if (c) {
      var s = Core.contractSummary(c, t);
      var cu = customerById(c.customerId);
      html += '<section class="panel">' +
        '<div class="panel-head"><h3>' + esc(c.code) + ' — ' + esc(cu ? cu.name : '') + '</h3>' +
        '<span class="hint">' + esc(c.product) + '</span></div>' +
        '<div class="summary-row">' +
        '<span>إجمالي العقد: <b>' + money(s.totalCents) + '</b></span>' +
        '<span>المقدم: <b>' + money(s.downCents) + '</b></span>' +
        '<span>المحصل: <b>' + money(s.collectedCents) + '</b></span>' +
        '<span>المتبقي: <b>' + money(s.remainingCents) + '</b></span>' +
        '<span>متأخر: <b style="color:#b42318">' + money(s.overdueCents) + '</b></span>' +
        '</div>' +
        '<div class="table-wrap"><table><thead><tr>' +
        '<th class="num">القسط</th><th>تاريخ الاستحقاق</th><th class="num">المبلغ</th><th class="num">المسدد</th>' +
        '<th class="num">المتبقي</th><th>الحالة</th><th>إجراء</th></tr></thead><tbody>';

      c.installments.forEach(function (inst) {
        var remaining = Core.installmentRemaining(inst);
        var st = Core.installmentStatus(inst, t);
        var late = Core.daysBetween(inst.dueDate, t);
        html += '<tr>' +
          '<td class="num strong">' + Core.fmtInt(inst.no) + '</td>' +
          '<td class="nowrap">' + fmtDate(inst.dueDate) +
          (st === 'overdue' ? '<div class="t-small" style="color:#b42318">متأخر ' + Core.fmtInt(late) + ' يوم</div>' : '') + '</td>' +
          '<td class="num">' + money(inst.amountCents) + '</td>' +
          '<td class="num">' + money(inst.paidCents) + '</td>' +
          '<td class="num">' + money(remaining) + '</td>' +
          '<td>' + installmentBadge(inst, t) + '</td>' +
          '<td>' + (remaining > 0
            ? '<button type="button" class="btn btn-sm" data-action="collect" data-id="' + c.id + '" data-no="' + inst.no + '">تسجيل دفعة</button>'
            : '<span class="t-muted t-small">مسدد بالكامل</span>') + '</td></tr>';
      });

      html += '</tbody></table></div></section>';
    }

    html += '</div>';
    return html;
  }

  /* ---------------- arrears ---------------- */
  function viewArrears() {
    var t = todayIso();
    var rows = Core.arrears(state.contracts, t);
    var total = rows.reduce(function (a, r) { return a + r.remainingCents; }, 0);
    var lateIds = {};
    rows.forEach(function (r) { lateIds[r.customerId] = true; });
    var oldest = rows.length ? rows[0].daysLate : 0;

    var html = '<div class="page-head"><div><h2>تقرير المتأخرات</h2>' +
      '<p>محسوب من تواريخ استحقاق الأقساط حتى ' + fmtDate(t) + ' — لا تُدخل أي أرقام يدويًا</p></div></div>';

    html += '<div class="kpi-grid">' +
      kpi('إجمالي المتأخرات', money(total), 'متبقي الأقساط التي تجاوزت استحقاقها', 'danger') +
      kpi('عدد الأقساط المتأخرة', Core.fmtInt(rows.length), 'قسطًا واحدًا أو أكثر لكل عميل', 'danger') +
      kpi('عملاء متأخرون', Core.fmtInt(Object.keys(lateIds).length), 'من إجمالي ' + Core.fmtInt(state.customers.length) + ' عميل') +
      kpi('أقدم تأخير', rows.length ? Core.fmtInt(oldest) + ' يوم' : 'لا يوجد', 'أطول فترة تأخير بين الأقساط') +
      '</div>';

    if (!rows.length) {
      html += '<section class="panel"><div class="empty">لا توجد أقساط متأخرة — كل الأقساط المستحقة مسددة</div></section>';
      return html;
    }

    html += '<section class="panel"><div class="table-wrap"><table><thead><tr>' +
      '<th>العميل</th><th>الهاتف</th><th>العقد</th><th class="num">القسط</th><th>تاريخ الاستحقاق</th>' +
      '<th class="num">أيام التأخير</th><th class="num">قيمة القسط</th><th class="num">المسدد</th><th class="num">المستحق</th>' +
      '</tr></thead><tbody>';

    rows.forEach(function (r) {
      var cu = customerById(r.customerId);
      html += '<tr>' +
        '<td class="strong">' + esc(cu ? cu.name : '—') + '</td>' +
        '<td class="num t-small">' + esc(cu ? cu.phone : '—') + '</td>' +
        '<td class="t-small t-muted nowrap">' + esc(r.contractCode) + '</td>' +
        '<td class="num">' + Core.fmtInt(r.installmentNo) + '</td>' +
        '<td class="nowrap">' + fmtDate(r.dueDate) + '</td>' +
        '<td class="num" style="color:#b42318;font-weight:700">' + Core.fmtInt(r.daysLate) + '</td>' +
        '<td class="num">' + money(r.amountCents) + '</td>' +
        '<td class="num">' + money(r.paidCents) + '</td>' +
        '<td class="num strong">' + money(r.remainingCents) + '</td>' +
        '</tr>';
    });

    html += '</tbody><tfoot><tr style="background:#f8fafc;font-weight:700">' +
      '<td colspan="8">الإجمالي المتأخر على مستوى الشركة</td>' +
      '<td class="num" style="color:#b42318">' + money(total) + '</td></tr></tfoot></table></div></section>';

    return html;
  }

  /* ---------------- modal plumbing ---------------- */
  function openModal(title, bodyHtml, opts) {
    opts = opts || {};
    var root = document.getElementById('modal-root');
    root.innerHTML = '<div class="modal-backdrop" data-action="backdrop">' +
      '<div class="modal-card' + (opts.wide ? ' modal-wide' : '') + (opts.narrow ? ' modal-narrow' : '') + '" role="dialog" aria-modal="true">' +
      '<div class="modal-head"><h3>' + esc(title) + '</h3>' +
      '<button type="button" class="modal-close" data-action="close-modal" aria-label="إغلاق">×</button></div>' +
      '<div class="modal-body">' + bodyHtml + '</div></div></div>';
  }
  function closeModal() {
    document.getElementById('modal-root').innerHTML = '';
    confirmAction = null;
  }
  function field(name, label, value, opts) {
    opts = opts || {};
    return '<div class="field" data-field="' + name + '">' +
      '<label for="f-' + name + '">' + esc(label) + (opts.required ? ' <span class="req">*</span>' : '') + '</label>' +
      '<input id="f-' + name + '" name="' + name + '" type="' + (opts.type || 'text') + '"' +
      (opts.inputmode ? ' inputmode="' + opts.inputmode + '"' : '') +
      ' value="' + esc(value == null ? '' : value) + '"' +
      (opts.placeholder ? ' placeholder="' + esc(opts.placeholder) + '"' : '') +
      (opts.disabled ? ' disabled' : '') +
      (opts.maxlength ? ' maxlength="' + opts.maxlength + '"' : '') + '>' +
      (opts.hint ? '<div class="form-hint">' + esc(opts.hint) + '</div>' : '') +
      '<div class="err"></div></div>';
  }
  function setFieldError(form, name, msg) {
    var wrap = form.querySelector('[data-field="' + name + '"]');
    if (!wrap) return;
    wrap.classList.add('has-error');
    wrap.querySelector('.err').textContent = msg;
  }
  function clearErrors(form) {
    form.querySelectorAll('.has-error').forEach(function (w) { w.classList.remove('has-error'); });
    var box = form.querySelector('.form-error');
    if (box) { box.hidden = true; box.textContent = ''; }
  }
  function formError(form, msg) {
    var box = form.querySelector('.form-error');
    if (!box) return;
    box.hidden = false;
    box.textContent = msg;
  }

  /* ---------------- customer form ---------------- */
  function openCustomerForm(id) {
    var c = id ? customerById(id) : null;
    var g = c ? c.guarantor : { name: '', nationalId: '', phone: '', address: '', relationship: '' };
    var body = '<form id="customer-form" data-id="' + (c ? c.id : '') + '" novalidate>' +
      '<div class="form-section"><h4>بيانات العميل</h4><div class="form-grid">' +
      field('name', 'اسم العميل', c ? c.name : '', { required: true, placeholder: 'الاسم الرباعي كما في البطاقة' }) +
      field('nationalId', 'الرقم القومي', c ? c.nationalId : '', { required: true, inputmode: 'numeric', maxlength: 14, hint: '14 رقمًا' }) +
      field('phone', 'رقم الهاتف', c ? c.phone : '', { required: true, inputmode: 'tel', hint: 'مثال: 01001234567' }) +
      field('address', 'العنوان', c ? c.address : '', { required: true, placeholder: 'الشارع — الحي، المحافظة' }) +
      '</div></div>' +
      '<div class="form-section"><h4>بيانات الكفيل</h4><div class="form-grid">' +
      field('gName', 'اسم الكفيل', g.name, { required: true }) +
      field('gNationalId', 'الرقم القومي للكفيل', g.nationalId, { required: true, inputmode: 'numeric', maxlength: 14 }) +
      field('gPhone', 'هاتف الكفيل', g.phone, { required: true, inputmode: 'tel' }) +
      field('gRelationship', 'صلة القرابة بالعميل', g.relationship, { required: true, placeholder: 'مثال: والد العميل' }) +
      '<div class="full">' + field('gAddress', 'عنوان الكفيل', g.address, { required: true }) + '</div>' +
      '</div></div>' +
      '<div class="form-error" hidden></div>' +
      '<div class="modal-foot" style="margin:16px -20px -18px;border-radius:0 0 18px 18px">' +
      '<button type="submit" class="btn">' + (c ? 'حفظ التعديلات' : 'إضافة العميل') + '</button>' +
      '<button type="button" class="btn btn-ghost" data-action="close-modal">إلغاء</button></div>' +
      '</form>';
    openModal(c ? 'تعديل بيانات العميل' : 'إضافة عميل جديد', body);
  }

  function submitCustomer(form) {
    clearErrors(form);
    var v = {};
    ['name', 'nationalId', 'phone', 'address', 'gName', 'gNationalId', 'gPhone', 'gRelationship', 'gAddress'].forEach(function (k) {
      v[k] = form.elements[k] ? String(form.elements[k].value || '').trim() : '';
    });
    var ok = true;
    if (v.name.length < 5) { setFieldError(form, 'name', 'اكتب اسم العميل كاملًا (5 أحرف على الأقل)'); ok = false; }
    if (!/^\d{14}$/.test(v.nationalId)) { setFieldError(form, 'nationalId', 'الرقم القومي يجب أن يكون 14 رقمًا'); ok = false; }
    if (!/^01[0-9]{9}$/.test(v.phone.replace(/[\s-]/g, ''))) { setFieldError(form, 'phone', 'رقم هاتف غير صحيح (11 رقمًا يبدأ بـ 01)'); ok = false; }
    if (v.address.length < 5) { setFieldError(form, 'address', 'اكتب عنوان العميل'); ok = false; }
    if (v.gName.length < 5) { setFieldError(form, 'gName', 'اكتب اسم الكفيل كاملًا'); ok = false; }
    if (!/^\d{14}$/.test(v.gNationalId)) { setFieldError(form, 'gNationalId', 'الرقم القومي للكفيل يجب أن يكون 14 رقمًا'); ok = false; }
    if (!/^01[0-9]{9}$/.test(v.gPhone.replace(/[\s-]/g, ''))) { setFieldError(form, 'gPhone', 'رقم هاتف الكفيل غير صحيح'); ok = false; }
    if (!v.gRelationship) { setFieldError(form, 'gRelationship', 'اكتب صلة القرابة'); ok = false; }
    if (v.gAddress.length < 5) { setFieldError(form, 'gAddress', 'اكتب عنوان الكفيل'); ok = false; }
    if (!ok) { formError(form, 'راجع الحقول المطلوبة بالأعلى.'); return; }

    var id = form.dataset.id;
    var payload = {
      name: v.name,
      nationalId: v.nationalId,
      phone: v.phone.replace(/[\s-]/g, ''),
      address: v.address,
      guarantor: { name: v.gName, nationalId: v.gNationalId, phone: v.gPhone.replace(/[\s-]/g, ''), address: v.gAddress, relationship: v.gRelationship }
    };

    if (id) {
      var c = customerById(id);
      Object.assign(c, payload);
      toast('تم تحديث بيانات العميل', 'ok');
    } else {
      payload.id = uid('cu');
      state.customers.push(payload);
      toast('تمت إضافة العميل والكفيل', 'ok');
    }
    save();
    closeModal();
    render();
  }

  /* ---------------- contract form ---------------- */
  function nextContractCode() {
    var max = 1000;
    state.contracts.forEach(function (c) {
      var n = parseInt(String(c.code).replace(/\D/g, ''), 10);
      if (!isNaN(n) && n > max) max = n;
    });
    return 'TK-' + (max + 1);
  }

  function openContractForm(id) {
    var c = id ? contractById(id) : null;
    var locked = !!(c && c.payments && c.payments.length);
    var opts = state.customers.slice().sort(function (a, b) { return a.name.localeCompare(b.name, 'ar'); })
      .map(function (cu) {
        var sel = (c ? c.customerId === cu.id : false) ? ' selected' : '';
        return '<option value="' + cu.id + '"' + sel + '>' + esc(cu.name) + ' — ' + esc(cu.phone) + '</option>';
      }).join('');

    var body = '<form id="contract-form" data-id="' + (c ? c.id : '') + '" data-locked="' + (locked ? '1' : '0') + '" novalidate>' +
      '<div class="form-section"><h4>بيانات العقد</h4><div class="form-grid">' +
      '<div class="field" data-field="customerId"><label for="f-customerId">العميل <span class="req">*</span></label>' +
      '<select id="f-customerId" name="customerId"' + (locked ? ' disabled' : '') + '>' + opts + '</select>' +
      '<div class="form-hint">الكفيل المسجل مع العميل يرتبط بالعقد تلقائيًا</div><div class="err"></div></div>' +
      field('product', 'المنتج أو الخدمة', c ? c.product : '', { required: true, placeholder: 'مثال: ثلاجة توشيبا 16 قدم' }) +
      field('totalPrice', 'إجمالي سعر العقد (ج.م)', c ? Core.fmtMoney(c.totalPriceCents) : '', { required: true, inputmode: 'decimal', disabled: locked }) +
      field('downPayment', 'الدفعة المقدمة (ج.م)', c ? Core.fmtMoney(c.downPaymentCents) : '0', { inputmode: 'decimal', disabled: locked }) +
      field('count', 'عدد الأقساط', c ? String(c.installmentsCount) : '12', { required: true, type: 'number', disabled: locked }) +
      field('startDate', 'تاريخ بداية العقد', c ? c.startDate : todayIso(), { required: true, type: 'date', disabled: locked }) +
      '</div>' +
      (locked ? '<div class="form-hint">العقد مسجل عليه دفعات، لذلك لا يمكن تعديل السعر أو المقدم أو عدد الأقساط أو تاريخ البداية. يمكن تعديل اسم المنتج فقط.</div>' : '') +
      '</div>' +
      '<div id="schedule-preview" class="preview-box"></div>' +
      '<div class="form-error" hidden></div>' +
      '<div class="modal-foot" style="margin:16px -20px -18px;border-radius:0 0 18px 18px">' +
      '<button type="submit" class="btn">' + (c ? 'حفظ التعديلات' : 'إنشاء العقد وجدول الأقساط') + '</button>' +
      '<button type="button" class="btn btn-ghost" data-action="close-modal">إلغاء</button></div>' +
      '</form>';

    openModal(c ? 'تعديل العقد ' + c.code : 'عقد تقسيط جديد', body, { wide: true });
    var form = document.getElementById('contract-form');
    updatePreview(form);
  }

  function updatePreview(form) {
    var box = form.querySelector('#schedule-preview');
    if (!box) return;
    var total = Core.parseAmountToCents(form.elements.totalPrice.value);
    var downRaw = String(form.elements.downPayment.value || '').trim();
    var down = downRaw ? Core.parseAmountToCents(downRaw) : 0;
    var count = parseInt(form.elements.count.value, 10);
    var start = form.elements.startDate.value;

    if (isNaN(total) || total <= 0 || isNaN(down) || isNaN(count) || count < 1 || count > 60 || !start) {
      box.innerHTML = '<span class="t-muted">أدخل السعر والدفعة المقدمة وعدد الأقساط لعرض جدول الأقساط المقترح قبل الحفظ.</span>';
      return;
    }
    if (down >= total) {
      box.innerHTML = '<span class="pv-warn">الدفعة المقدمة يجب أن تكون أقل من إجمالي السعر.</span>';
      return;
    }
    var sched = Core.buildSchedule({ totalCents: total, downCents: down, count: count, startDate: start });
    var sum = sched.reduce(function (a, b) { return a + b.amountCents; }, 0);
    var base = sched[0].amountCents;
    var last = sched[sched.length - 1].amountCents;
    box.innerHTML = '<div class="pv-grid">' +
      '<div>المبلغ الممول (بعد المقدم): <b>' + money(total - down) + '</b></div>' +
      '<div>قيمة القسط الشهري: <b>' + money(base) + '</b></div>' +
      '<div>القسط الأول: <b>' + fmtDate(sched[0].dueDate) + '</b></div>' +
      '<div>القسط الأخير: <b>' + fmtDate(sched[sched.length - 1].dueDate) + ' — ' + money(last) + '</b></div>' +
      '<div>مجموع الأقساط: <b>' + money(sum) + '</b></div>' +
      '<div>مجموع الأقساط + المقدم: <b>' + money(sum + down) + '</b> = إجمالي العقد ✔</div>' +
      '</div>' +
      (last !== base ? '<div class="form-hint">القسط الأخير يستوعب فرق التقريب حتى يطابق المجموع إجمالي العقد بالضبط.</div>' : '');
  }

  function submitContract(form) {
    clearErrors(form);
    var id = form.dataset.id;
    var c = id ? contractById(id) : null;
    var locked = form.dataset.locked === '1';
    var customerId = form.elements.customerId.value;
    var product = String(form.elements.product.value || '').trim();
    var ok = true;

    if (!customerById(customerId)) { setFieldError(form, 'customerId', 'اختر عميلًا'); ok = false; }
    if (product.length < 3) { setFieldError(form, 'product', 'اكتب اسم المنتج أو الخدمة'); ok = false; }

    var total = c ? c.totalPriceCents : Core.parseAmountToCents(form.elements.totalPrice.value);
    var down = c ? c.downPaymentCents : (String(form.elements.downPayment.value || '').trim() ? Core.parseAmountToCents(form.elements.downPayment.value) : 0);
    var count = c ? c.installmentsCount : parseInt(form.elements.count.value, 10);
    var start = c ? c.startDate : form.elements.startDate.value;

    if (!locked) {
      if (isNaN(total) || total <= 0) { setFieldError(form, 'totalPrice', 'أدخل إجمالي سعر العقد بالأرقام'); ok = false; }
      if (isNaN(down) || down < 0) { setFieldError(form, 'downPayment', 'أدخل الدفعة المقدمة بالأرقام (أو صفر)'); ok = false; }
      else if (!isNaN(total) && down >= total) { setFieldError(form, 'downPayment', 'الدفعة المقدمة يجب أن تكون أقل من إجمالي السعر'); ok = false; }
      if (isNaN(count) || count < 1 || count > 60) { setFieldError(form, 'count', 'عدد الأقساط من 1 إلى 60'); ok = false; }
      if (!start) { setFieldError(form, 'startDate', 'اختر تاريخ بداية العقد'); ok = false; }
    }
    if (!ok) { formError(form, 'راجع الحقول المطلوبة بالأعلى.'); return; }

    if (c) {
      c.product = product;
      c.customerId = customerId;
      if (!locked) {
        c.totalPriceCents = total;
        c.downPaymentCents = down;
        c.installmentsCount = count;
        c.startDate = start;
        c.installments = Core.buildSchedule({ totalCents: total, downCents: down, count: count, startDate: start });
        c.payments = [];
      }
      toast('تم تحديث العقد ' + c.code, 'ok');
    } else {
      var contract = {
        id: uid('ct'),
        code: nextContractCode(),
        customerId: customerId,
        product: product,
        totalPriceCents: total,
        downPaymentCents: down,
        installmentsCount: count,
        startDate: start,
        createdAt: todayIso(),
        installments: Core.buildSchedule({ totalCents: total, downCents: down, count: count, startDate: start }),
        payments: []
      };
      state.contracts.push(contract);
      toast('تم إنشاء العقد ' + contract.code + ' وجدول أقساطه', 'ok');
    }
    save();
    closeModal();
    render();
  }

  /* ---------------- detail modals ---------------- */
  function openCustomerDetail(id) {
    var c = customerById(id);
    if (!c) return;
    var t = todayIso();
    var mine = state.contracts.filter(function (x) { return x.customerId === c.id; });
    var s = Core.customerSummary(state.contracts, c.id, t);
    var body = '<div class="detail-grid">' +
      '<div class="detail-item"><span>اسم العميل</span><strong>' + esc(c.name) + '</strong></div>' +
      '<div class="detail-item"><span>الرقم القومي</span><strong>' + esc(c.nationalId) + '</strong></div>' +
      '<div class="detail-item"><span>الهاتف</span><strong>' + esc(c.phone) + '</strong></div>' +
      '<div class="detail-item"><span>العنوان</span><strong>' + esc(c.address) + '</strong></div>' +
      '<div class="detail-sep"></div>' +
      '<div class="detail-title">بيانات الكفيل</div>' +
      '<div class="detail-item"><span>الاسم</span><strong>' + esc(c.guarantor.name) + '</strong></div>' +
      '<div class="detail-item"><span>صلة القرابة</span><strong>' + esc(c.guarantor.relationship) + '</strong></div>' +
      '<div class="detail-item"><span>الرقم القومي</span><strong>' + esc(c.guarantor.nationalId) + '</strong></div>' +
      '<div class="detail-item"><span>الهاتف</span><strong>' + esc(c.guarantor.phone) + '</strong></div>' +
      '<div class="detail-item" style="grid-column:1/-1"><span>عنوان الكفيل</span><strong>' + esc(c.guarantor.address) + '</strong></div>' +
      '<div class="detail-sep"></div>' +
      '<div class="detail-item"><span>عدد العقود</span><strong>' + Core.fmtInt(s.contracts) + '</strong></div>' +
      '<div class="detail-item"><span>إجمالي المتبقي</span><strong>' + money(s.remainingCents) + '</strong></div>' +
      '<div class="detail-item"><span>إجمالي المسدد</span><strong>' + money(s.collectedCents) + '</strong></div>' +
      '<div class="detail-item"><span>المتأخرات</span><strong style="color:#b42318">' + money(s.overdueCents) + '</strong></div>' +
      '</div>';

    if (mine.length) {
      body += '<div class="panel" style="margin-top:14px"><div class="panel-head"><h3>عقود العميل</h3></div>' +
        '<div class="table-wrap"><table><thead><tr><th>العقد</th><th>المنتج</th><th class="num">المتبقي</th><th>الحالة</th></tr></thead><tbody>' +
        mine.map(function (ct) {
          var cs = Core.contractSummary(ct, t);
          return '<tr><td class="t-small t-muted">' + esc(ct.code) + '</td><td class="t-small">' + esc(ct.product) + '</td>' +
            '<td class="num">' + money(cs.remainingCents) + '</td><td>' + contractBadge(cs) + '</td></tr>';
        }).join('') + '</tbody></table></div></div>';
    } else {
      body += '<div class="note note-info" style="margin-top:14px">لا توجد عقود مسجلة على هذا العميل بعد.</div>';
    }

    body += '<div class="modal-foot" style="margin:16px -20px -18px;border-radius:0 0 18px 18px">' +
      '<button type="button" class="btn btn-ghost" data-action="close-modal">إغلاق</button>' +
      '<button type="button" class="btn btn-ghost" data-action="edit-customer" data-id="' + c.id + '">تعديل البيانات</button>' +
      '</div>';
    openModal('ملف العميل — ' + c.name, body, { wide: true });
  }

  function openContractDetail(id) {
    var c = contractById(id);
    if (!c) return;
    ui.detailContractId = id;
    var t = todayIso();
    var s = Core.contractSummary(c, t);
    var cu = customerById(c.customerId);

    var body = '<div class="detail-grid">' +
      '<div class="detail-item"><span>العميل</span><strong>' + esc(cu ? cu.name : '—') + '</strong></div>' +
      '<div class="detail-item"><span>هاتف العميل</span><strong>' + esc(cu ? cu.phone : '—') + '</strong></div>' +
      '<div class="detail-item"><span>المنتج</span><strong>' + esc(c.product) + '</strong></div>' +
      '<div class="detail-item"><span>الكفيل</span><strong>' + esc(cu ? cu.guarantor.name + ' — ' + cu.guarantor.relationship : '—') + '</strong></div>' +
      '<div class="detail-item"><span>إجمالي العقد</span><strong>' + money(s.totalCents) + '</strong></div>' +
      '<div class="detail-item"><span>الدفعة المقدمة</span><strong>' + money(s.downCents) + '</strong></div>' +
      '<div class="detail-item"><span>عدد الأقساط</span><strong>' + Core.fmtInt(s.installmentsCount) + '</strong></div>' +
      '<div class="detail-item"><span>تاريخ البداية</span><strong>' + fmtDate(c.startDate) + '</strong></div>' +
      '<div class="detail-item"><span>المحصل</span><strong>' + money(s.collectedCents) + '</strong></div>' +
      '<div class="detail-item"><span>المتبقي</span><strong>' + money(s.remainingCents) + '</strong></div>' +
      '<div class="detail-item"><span>المتأخر</span><strong style="color:#b42318">' + money(s.overdueCents) + '</strong></div>' +
      '<div class="detail-item"><span>الحالة</span><strong>' + contractBadge(s) + '</strong></div>' +
      '</div>';

    body += '<div class="panel" style="margin-top:14px"><div class="panel-head"><h3>جدول الأقساط</h3>' +
      '<span class="hint">' + Core.fmtInt(s.paidCount) + ' من ' + Core.fmtInt(s.installmentsCount) + ' مسدد</span></div>' +
      '<div class="table-wrap"><table><thead><tr><th class="num">القسط</th><th>الاستحقاق</th><th class="num">المبلغ</th>' +
      '<th class="num">المسدد</th><th class="num">المتبقي</th><th>الحالة</th><th>إجراء</th></tr></thead><tbody>';

    c.installments.forEach(function (inst) {
      var remaining = Core.installmentRemaining(inst);
      var late = Core.daysBetween(inst.dueDate, t);
      var st = Core.installmentStatus(inst, t);
      body += '<tr><td class="num">' + Core.fmtInt(inst.no) + '</td>' +
        '<td class="nowrap">' + fmtDate(inst.dueDate) + (st === 'overdue' ? '<div class="t-small" style="color:#b42318">متأخر ' + Core.fmtInt(late) + ' يوم</div>' : '') + '</td>' +
        '<td class="num">' + money(inst.amountCents) + '</td>' +
        '<td class="num">' + money(inst.paidCents) + '</td>' +
        '<td class="num">' + money(remaining) + '</td>' +
        '<td>' + installmentBadge(inst, t) + '</td>' +
        '<td>' + (remaining > 0 ? '<button type="button" class="btn-link" data-action="collect" data-id="' + c.id + '" data-no="' + inst.no + '">تحصيل</button>' : '<span class="t-muted t-small">—</span>') + '</td></tr>';
    });
    body += '</tbody></table></div></div>';

    body += '<div class="panel" style="margin-top:14px"><div class="panel-head"><h3>سجل الدفعات</h3>' +
      '<span class="hint">' + Core.fmtInt(c.payments.length) + ' دفعة</span></div>';
    if (c.payments.length) {
      body += '<div class="table-wrap"><table><thead><tr><th>التاريخ</th><th class="num">القسط</th><th class="num">المبلغ</th>' +
        '<th>الطريقة</th><th>ملاحظات</th>' + (isAdmin() ? '<th></th>' : '') + '</tr></thead><tbody>' +
        c.payments.slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; }).map(function (p) {
          return '<tr><td class="nowrap">' + fmtDate(p.date) + '</td><td class="num">' + Core.fmtInt(p.no) + '</td>' +
            '<td class="num">' + money(p.amountCents) + '</td><td class="t-small">' + esc(p.method || 'نقدي') + '</td>' +
            '<td class="t-small t-muted">' + esc(p.note || '—') + '</td>' +
            (isAdmin() ? '<td><button type="button" class="btn-link" style="color:#b42318" data-action="delete-payment" data-id="' + c.id + '" data-pay="' + p.id + '">حذف</button></td>' : '') + '</tr>';
        }).join('') + '</tbody></table></div>';
    } else {
      body += '<div class="empty">لم تُسجل أي دفعات على هذا العقد بعد</div>';
    }
    body += '</div>';

    body += '<div class="modal-foot" style="margin:16px -20px -18px;border-radius:0 0 18px 18px">' +
      '<button type="button" class="btn btn-ghost" data-action="close-modal">إغلاق</button>' +
      (isAdmin() ? '<button type="button" class="btn btn-ghost" data-action="edit-contract" data-id="' + c.id + '">تعديل العقد</button>' : '') +
      '</div>';

    openModal('العقد ' + c.code + ' — ' + (cu ? cu.name : ''), body, { wide: true });
  }

  /* ---------------- payment ---------------- */
  function openPaymentModal(contractId, no) {
    var c = contractById(contractId);
    if (!c) return;
    var inst = c.installments.filter(function (i) { return i.no === Number(no); })[0];
    if (!inst) return;
    var remaining = Core.installmentRemaining(inst);
    var cu = customerById(c.customerId);
    var late = Core.daysBetween(inst.dueDate, todayIso());

    var body = '<form id="payment-form" data-contract="' + c.id + '" data-no="' + inst.no + '" novalidate>' +
      '<div class="summary-row" style="border:1px solid var(--line);border-radius:12px;margin-bottom:14px">' +
      '<span>العميل: <b>' + esc(cu ? cu.name : '—') + '</b></span>' +
      '<span>العقد: <b>' + esc(c.code) + '</b></span>' +
      '<span>القسط: <b>' + Core.fmtInt(inst.no) + '</b></span>' +
      '<span>الاستحقاق: <b>' + fmtDate(inst.dueDate) + '</b></span>' +
      (late > 0 ? '<span style="color:#b42318">متأخر: <b>' + Core.fmtInt(late) + ' يوم</b></span>' : '') +
      '<span>قيمة القسط: <b>' + money(inst.amountCents) + '</b></span>' +
      '<span>المسدد: <b>' + money(inst.paidCents) + '</b></span>' +
      '<span>المتبقي: <b>' + money(remaining) + '</b></span>' +
      '</div>' +
      '<div class="form-grid">' +
      field('amount', 'المبلغ المسدد الآن (ج.م)', Core.fmtMoney(remaining), { required: true, inputmode: 'decimal', hint: 'يمكن سداد جزء من القسط، ويُسجل الباقي على نفس القسط' }) +
      field('date', 'تاريخ السداد', todayIso(), { required: true, type: 'date' }) +
      '<div class="field" data-field="method"><label for="f-method">طريقة السداد</label>' +
      '<select id="f-method" name="method"><option>نقدي</option><option>فودافون كاش</option><option>تحويل بنكي</option><option>شيك</option></select>' +
      '<div class="err"></div></div>' +
      field('note', 'ملاحظات', '', { placeholder: 'اختياري' }) +
      '</div>' +
      '<div class="form-error" hidden></div>' +
      '<div class="modal-foot" style="margin:16px -20px -18px;border-radius:0 0 18px 18px">' +
      '<button type="submit" class="btn">حفظ الدفعة</button>' +
      '<button type="button" class="btn btn-ghost" data-action="close-modal">إلغاء</button></div>' +
      '</form>';

    openModal('تسجيل دفعة — ' + (cu ? cu.name : ''), body);
  }

  function submitPayment(form) {
    clearErrors(form);
    var c = contractById(form.dataset.contract);
    var inst = c && c.installments.filter(function (i) { return i.no === Number(form.dataset.no); })[0];
    if (!c || !inst) { closeModal(); return; }
    var remaining = Core.installmentRemaining(inst);
    var amount = Core.parseAmountToCents(form.elements.amount.value);
    var date = form.elements.date.value;
    var method = form.elements.method.value;
    var note = String(form.elements.note.value || '').trim();
    var ok = true;

    if (isNaN(amount) || amount <= 0) { setFieldError(form, 'amount', 'أدخل مبلغًا صحيحًا أكبر من صفر'); ok = false; }
    else if (amount > remaining) { setFieldError(form, 'amount', 'المبلغ أكبر من المتبقي على القسط (' + money(remaining) + ')'); ok = false; }
    if (!date) { setFieldError(form, 'date', 'اختر تاريخ السداد'); ok = false; }
    else if (date > todayIso()) { setFieldError(form, 'date', 'لا يمكن تسجيل دفعة بتاريخ مستقبلي'); ok = false; }
    if (!ok) { formError(form, 'راجع بيانات الدفعة.'); return; }

    inst.paidCents += amount;
    c.payments.push({ id: uid('pay'), no: inst.no, amountCents: amount, date: date, method: method, note: note, by: roleLabel() });
    save();
    closeModal();
    toast('تم تسجيل دفعة ' + money(amount) + ' على القسط ' + Core.fmtInt(inst.no), 'ok');
    render();
    if (ui.detailContractId && contractById(ui.detailContractId)) openContractDetail(ui.detailContractId);
  }

  /* ---------------- confirm + deletes ---------------- */
  function confirmDialog(title, message, label, onYes) {
    confirmAction = onYes;
    var body = '<form id="confirm-form"><p style="font-size:13.5px;color:#334155">' + esc(message) + '</p>' +
      '<div class="modal-foot" style="margin:16px -20px -18px;border-radius:0 0 18px 18px">' +
      '<button type="submit" class="btn btn-danger">' + esc(label) + '</button>' +
      '<button type="button" class="btn btn-ghost" data-action="close-modal">إلغاء</button></div></form>';
    openModal(title, body, { narrow: true });
  }

  function deleteContract(id) {
    var c = contractById(id);
    if (!c) return;
    confirmDialog('حذف العقد ' + c.code, 'سيتم حذف العقد وجدول أقساطه وكل الدفعات المسجلة عليه. لا يمكن التراجع عن هذه الخطوة.', 'حذف العقد نهائيًا', function () {
      state.contracts = state.contracts.filter(function (x) { return x.id !== id; });
      if (ui.collId === id) ui.collId = null;
      if (ui.detailContractId === id) ui.detailContractId = null;
      save(); render(); toast('تم حذف العقد ' + c.code, 'ok');
    });
  }

  function deleteCustomer(id) {
    var c = customerById(id);
    if (!c) return;
    var has = state.contracts.some(function (x) { return x.customerId === id; });
    if (has) { toast('لا يمكن حذف عميل له عقود مسجلة. احذف عقوده أولًا.', 'error'); return; }
    confirmDialog('حذف العميل', 'سيتم حذف بيانات العميل ' + c.name + ' وكفيله. لا يمكن التراجع.', 'حذف العميل', function () {
      state.customers = state.customers.filter(function (x) { return x.id !== id; });
      save(); render(); toast('تم حذف العميل', 'ok');
    });
  }

  function deletePayment(contractId, payId) {
    var c = contractById(contractId);
    if (!c) return;
    var p = c.payments.filter(function (x) { return x.id === payId; })[0];
    if (!p) return;
    confirmDialog('حذف دفعة', 'سيتم حذف دفعة بقيمة ' + money(p.amountCents) + ' بتاريخ ' + fmtDate(p.date) + ' وإرجاع المبلغ إلى رصيد القسط.', 'حذف الدفعة', function () {
      var inst = c.installments.filter(function (i) { return i.no === p.no; })[0];
      if (inst) inst.paidCents = Math.max(0, inst.paidCents - p.amountCents);
      c.payments = c.payments.filter(function (x) { return x.id !== payId; });
      save(); render(); toast('تم حذف الدفعة', 'ok');
      if (ui.detailContractId) openContractDetail(ui.detailContractId);
    });
  }

  /* ---------------- event wiring ---------------- */
  function keepFocus(inputId) {
    var el = document.getElementById(inputId);
    if (!el) return;
    el.focus();
    try { el.setSelectionRange(el.value.length, el.value.length); } catch (e) { /* search inputs only */ }
  }

  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-action]');
    if (!el) return;
    var a = el.dataset.action;

    if (a === 'backdrop') { if (e.target === el) closeModal(); return; }
    if (a === 'close-modal') { closeModal(); return; }
    if (a === 'nav') { ui.view = el.dataset.view; ui.detailContractId = null; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    if (a === 'set-role') {
      state.role = el.dataset.role; save(); render();
      toast('أنت الآن تعمل بدور: ' + roleLabel());
      return;
    }
    if (a === 'reset-demo') {
      confirmDialog('إعادة تعيين البيانات التجريبية', 'سيتم استبدال كل ما عدلته بالبيانات التجريبية الأصلية (6 عملاء و6 عقود).', 'إعادة التعيين', function () {
        state = buildSeed(); save(); ui.collId = null; ui.detailContractId = null; render();
        toast('تمت إعادة تعيين البيانات التجريبية', 'ok');
      });
      return;
    }
    if (a === 'new-customer') { openCustomerForm(null); return; }
    if (a === 'edit-customer') { closeModal(); openCustomerForm(el.dataset.id); return; }
    if (a === 'view-customer') { openCustomerDetail(el.dataset.id); return; }
    if (a === 'delete-customer') { deleteCustomer(el.dataset.id); return; }
    if (a === 'new-contract') { openContractForm(null); return; }
    if (a === 'edit-contract') { closeModal(); openContractForm(el.dataset.id); return; }
    if (a === 'view-contract') { openContractDetail(el.dataset.id); return; }
    if (a === 'delete-contract') { deleteContract(el.dataset.id); return; }
    if (a === 'collect') { openPaymentModal(el.dataset.id, el.dataset.no); return; }
    if (a === 'delete-payment') { deletePayment(el.dataset.id, el.dataset.pay); return; }
    if (a === 'pick-contract') { ui.collId = el.dataset.id; render(); return; }
    if (a === 'filter-contracts') { ui.contractFilter = el.dataset.filter; render(); return; }
  });

  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t.id === 'customer-search') { ui.customerQuery = t.value; render(); keepFocus('customer-search'); return; }
    if (t.id === 'contract-search') { ui.contractQuery = t.value; render(); keepFocus('contract-search'); return; }
    if (t.closest('#contract-form')) updatePreview(t.closest('#contract-form'));
  });

  document.addEventListener('change', function (e) {
    var form = e.target.closest ? e.target.closest('#contract-form') : null;
    if (form) updatePreview(form);
  });

  document.addEventListener('submit', function (e) {
    var f = e.target;
    e.preventDefault();
    if (f.id === 'customer-form') submitCustomer(f);
    else if (f.id === 'contract-form') submitContract(f);
    else if (f.id === 'payment-form') submitPayment(f);
    else if (f.id === 'confirm-form') {
      var fn = confirmAction;
      closeModal();
      if (fn) fn();
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeModal();
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
