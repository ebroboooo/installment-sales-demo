/* core.js — منطق الحسابات المالية لنظام التقسيط (بدون أي اعتماد على الواجهة) */
(function (global) {
  'use strict';

  var MS_DAY = 86400000;

  function pad2(n) { return String(n).padStart(2, '0'); }

  /* إضافة شهور مع تثبيت يوم الشهر (31 يناير + شهر = 28/29 فبراير، ثم 31 مارس) */
  function addMonthsClamped(iso, months) {
    var p = String(iso).split('-').map(Number);
    var y = p[0], m = p[1], d = p[2];
    var idx = (m - 1) + months;
    var year = y + Math.floor(idx / 12);
    var month = ((idx % 12) + 12) % 12;
    var dim = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    return year + '-' + pad2(month + 1) + '-' + pad2(Math.min(d, dim));
  }

  function isoToUTC(iso) {
    var p = String(iso).split('-').map(Number);
    return Date.UTC(p[0], p[1] - 1, p[2]);
  }

  /* عدد الأيام من تاريخ إلى تاريخ (موجب = to بعد from) */
  function daysBetween(fromIso, toIso) {
    return Math.round((isoToUTC(toIso) - isoToUTC(fromIso)) / MS_DAY);
  }

  /* توليد جدول الأقساط: القسط الأول بعد شهر من تاريخ البداية، والقسط الأخير يستوعب فرق التقريب */
  function buildSchedule(opts) {
    var total = Math.round(opts.totalCents);
    var down = Math.round(opts.downCents || 0);
    var count = Math.max(1, Math.round(opts.count));
    var financed = total - down;
    if (financed < 0) throw new Error('الدفعة المقدمة أكبر من إجمالي قيمة العقد');
    var base = Math.floor(financed / count);
    var list = [];
    var allocated = 0;
    for (var i = 0; i < count; i++) {
      var amount = (i === count - 1) ? financed - allocated : base;
      allocated += amount;
      list.push({
        no: i + 1,
        dueDate: addMonthsClamped(opts.startDate, i + 1),
        amountCents: amount,
        paidCents: 0
      });
    }
    return list;
  }

  function installmentRemaining(inst) { return inst.amountCents - inst.paidCents; }

  /* حالة القسط: paid | overdue | partial | due (مستحق اليوم) | upcoming */
  function installmentStatus(inst, todayIso) {
    var remaining = installmentRemaining(inst);
    if (remaining <= 0) return 'paid';
    var late = daysBetween(inst.dueDate, todayIso);
    if (late > 0) return 'overdue';
    if (inst.paidCents > 0) return 'partial';
    if (late === 0) return 'due';
    return 'upcoming';
  }

  function contractSummary(contract, todayIso) {
    var insts = contract.installments || [];
    var paidInstallments = 0, overdueCents = 0, overdueCount = 0, paidCount = 0;
    var nextDueDate = null, maxDaysLate = 0, remainingCents = 0, scheduledCents = 0;
    for (var i = 0; i < insts.length; i++) {
      var inst = insts[i];
      var remaining = installmentRemaining(inst);
      paidInstallments += inst.paidCents;
      scheduledCents += inst.amountCents;
      remainingCents += remaining;
      if (remaining <= 0) { paidCount++; continue; }
      if (!nextDueDate) nextDueDate = inst.dueDate;
      var late = daysBetween(inst.dueDate, todayIso);
      if (late > 0) { overdueCents += remaining; overdueCount++; if (late > maxDaysLate) maxDaysLate = late; }
    }
    var totalCents = contract.totalPriceCents;
    var downCents = contract.downPaymentCents || 0;
    var collectedCents = downCents + paidInstallments;
    var status = remainingCents <= 0 ? 'completed' : (overdueCount > 0 ? 'late' : 'active');
    return {
      totalCents: totalCents,
      downCents: downCents,
      scheduledCents: scheduledCents,
      paidInstallmentsCents: paidInstallments,
      collectedCents: collectedCents,
      remainingCents: remainingCents,
      overdueCents: overdueCents,
      overdueCount: overdueCount,
      paidCount: paidCount,
      installmentsCount: insts.length,
      maxDaysLate: maxDaysLate,
      nextDueDate: nextDueDate,
      status: status
    };
  }

  /* الأقساط المتأخرة، محسوبة من التواريخ لا مخزنة يدويًا */
  function arrears(contracts, todayIso) {
    var rows = [];
    contracts.forEach(function (contract) {
      (contract.installments || []).forEach(function (inst) {
        var remaining = installmentRemaining(inst);
        var late = daysBetween(inst.dueDate, todayIso);
        if (remaining > 0 && late > 0) {
          rows.push({
            contractId: contract.id,
            contractCode: contract.code,
            customerId: contract.customerId,
            product: contract.product,
            installmentNo: inst.no,
            dueDate: inst.dueDate,
            daysLate: late,
            amountCents: inst.amountCents,
            paidCents: inst.paidCents,
            remainingCents: remaining
          });
        }
      });
    });
    rows.sort(function (a, b) { return b.daysLate - a.daysLate || b.remainingCents - a.remainingCents; });
    return rows;
  }

  function dashboard(contracts, todayIso) {
    var totalContractedCents = 0, collectedCents = 0, outstandingCents = 0, overdueCents = 0;
    var activeContracts = 0, completedContracts = 0;
    var lateIds = {};
    contracts.forEach(function (contract) {
      var s = contractSummary(contract, todayIso);
      totalContractedCents += s.totalCents;
      collectedCents += s.collectedCents;
      outstandingCents += s.remainingCents;
      overdueCents += s.overdueCents;
      if (s.status === 'completed') completedContracts++; else activeContracts++;
      if (s.overdueCount > 0) lateIds[contract.customerId] = true;
    });
    var lateCustomerIds = Object.keys(lateIds);
    return {
      totalContractedCents: totalContractedCents,
      collectedCents: collectedCents,
      outstandingCents: outstandingCents,
      overdueCents: overdueCents,
      activeContracts: activeContracts,
      completedContracts: completedContracts,
      lateCustomers: lateCustomerIds.length,
      lateCustomerIds: lateCustomerIds
    };
  }

  function customerSummary(contracts, customerId, todayIso) {
    var mine = contracts.filter(function (c) { return c.customerId === customerId; });
    var out = { contracts: mine.length, totalCents: 0, collectedCents: 0, remainingCents: 0, overdueCents: 0 };
    mine.forEach(function (c) {
      var s = contractSummary(c, todayIso);
      out.totalCents += s.totalCents;
      out.collectedCents += s.collectedCents;
      out.remainingCents += s.remainingCents;
      out.overdueCents += s.overdueCents;
    });
    return out;
  }

  var AR_DIGITS = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9' };

  /* تحويل نص مبلغ إلى قروش (أعداد صحيحة) لتجنب أخطاء الفاصلة العائمة */
  function parseAmountToCents(value) {
    if (value === null || value === undefined) return NaN;
    var s = String(value).trim();
    if (!s) return NaN;
    s = s.replace(/[٠-٩]/g, function (ch) { return AR_DIGITS[ch]; });
    s = s.replace(/[,\s٬]/g, '').replace(/٫/g, '.').replace(/[٠-٩]/g, function (ch) { return AR_DIGITS[ch]; });
    if (!/^\d+(\.\d{1,2})?$/.test(s)) return NaN;
    var parts = s.split('.');
    var whole = Number(parts[0]);
    var frac = parts[1] ? Number((parts[1] + '00').slice(0, 2)) : 0;
    if (!isFinite(whole)) return NaN;
    return whole * 100 + frac;
  }

  function fmtMoney(cents) {
    var n = Math.round(cents || 0);
    var neg = n < 0;
    var abs = Math.abs(n);
    var whole = Math.floor(abs / 100);
    var frac = abs % 100;
    var w = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '-' : '') + w + '.' + pad2(frac);
  }

  function fmtInt(n) {
    return String(Math.round(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  var Core = {
    addMonthsClamped: addMonthsClamped,
    daysBetween: daysBetween,
    buildSchedule: buildSchedule,
    installmentRemaining: installmentRemaining,
    installmentStatus: installmentStatus,
    contractSummary: contractSummary,
    arrears: arrears,
    dashboard: dashboard,
    customerSummary: customerSummary,
    parseAmountToCents: parseAmountToCents,
    fmtMoney: fmtMoney,
    fmtInt: fmtInt
  };

  global.Core = Core;
  if (typeof module !== 'undefined' && module.exports) module.exports = Core;
})(typeof window !== 'undefined' ? window : globalThis);
