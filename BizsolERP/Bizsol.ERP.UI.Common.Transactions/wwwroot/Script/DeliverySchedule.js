import { DeliveryScheduleService } from '../../Bizsol.WebERP.UI.Shared/js/JSServices/DeliveryScheduleService.js';
import { BizSolHelperFunction } from '../../Bizsol.WebERP.UI.Shared/js/HelperFunction.js';
import { MenuService } from '../../Bizsol.WebERP.UI.Shared/js/JSServices/MenuServices.js';
import { BranchDetailsFunction } from '../../Bizsol.WebERP.UI.Shared/js/BranchdetailsFunction.js?v=branch-fn-v11';
var G_ScheduleMode = 'BUYER';
var G_EntryPanelBootstrapped = false;
var G_EntryMode = 'new';
var G_DeleteEntryNo = 0;
var G_SuppressOrderChange = false;
var G_LoadingEntryDetail = false;
/** EntryNo -> OrderNo from last list load (fallback when GET_ENTRY_DETAIL returns blank). */
var G_DsListOrderByEntry = {};
/** EntryNo -> list row meta (Verify, etc.). */
var G_DsListByEntry = {};
var G_VerifyInProgress = false;
var G_VerifyEntryNo = 0;
var G_EntryVerified = false;
var G_DsHasEditAfterVerifyRight = false;
/** FinYear from list row or loaded entry (edit/view/delete/verify/save). */
var G_EntryFinYear = '';
var G_DeleteFinYear = '';
var G_VerifyFinYear = '';
var G_PendingEntryNo = '';
var G_BuyerOrderDateIso = '';
var G_PoDateIso = '';
var DS_ENTRY_NO_AUTO_LABEL = 'Auto-Generated';
/** Applied after bindOrderDropdown while loading view/edit. */
var G_PendingOrderRestore = null;
var G_PendingOrders = [];
var G_OrderLines = [];
var G_MaintainStockInSingleUnit = 'N';
var SILENT_API = { suppressErrorToast: true };
/** Three-qty grid (MaintainStockInSingleUnit = N) — buyer + PO. */
var DS_QTY_PC_DECIMALS = 0;
var DS_QTY_MT_DECIMALS = 3;
var DS_QTY_MTRS_DECIMALS = 2;
/** Max digits before decimal — Qty MT / Qty Pc / Qty MTRS (three-qty mode only). */
var DS_QTY_MAX_INTEGER_DIGITS = 8;
/** Qty MTRS + KG/MM labels (Buyer PO + POR three-qty grid only). */
var G_DsQtyGridGlobals = { loaded: false, showMtrs: true, showKgMm: false };
var G_UomMasterList = [];

/** URL entry types SO|POR|POS; SQL @OtherParameter BUYER|POR|POS. */
function normalizeDeliveryScheduleEntryType(entryType) {
    var et = trim(entryType || 'SO').toUpperCase();
    if (et === 'PO') return 'POS';
    if (et === 'SO' || et === 'POR' || et === 'POS') return et;
    return 'SO';
}

function deliveryScheduleOtherParameter(entryType) {
    var et = normalizeDeliveryScheduleEntryType(entryType);
    return et === 'SO' ? 'BUYER' : et;
}

function isPurchaseDeliveryScheduleEntryType(entryType) {
    var et = normalizeDeliveryScheduleEntryType(entryType);
    return et === 'POR' || et === 'POS';
}

function deliveryScheduleApiOtherParameter() {
    return deliveryScheduleOtherParameter(getEntryTypeParam());
}

function isStockSingleUnit() {
    return String(G_MaintainStockInSingleUnit || 'N').toUpperCase() === 'Y';
}

function getUrlEntryType() {
    var et = trim(BizSolHelperFunction.getUrlVars().EntryType).toUpperCase();
    if (et === 'PO') {
        return /purchase\s*order.*\(store\)/i.test(getModuleDespFromUrl()) ? 'POS' : 'POR';
    }
    if (et === 'POR' || et === 'POS' || et === 'SO') return et;
    return '';
}

function getEntryTypeParam() {
    var et = getUrlEntryType();
    if (!et && G_ScheduleMode === 'PO') {
        var md = getModuleDespFromUrl();
        if (/purchase\s*order.*\(store\)/i.test(md)) et = 'POS';
        else if (/purchase\s*order/i.test(md)) et = 'POR';
        else et = 'POR';
    }
    return normalizeDeliveryScheduleEntryType(et || 'SO');
}

function isPoStoreSchedule() {
    return getEntryTypeParam() === 'POS';
}

function isPoRegularSchedule() {
    return getEntryTypeParam() === 'POR';
}

/** Month weeks from UDF (POR + POS — Schedule Type Monthly only). */
var G_PoMonthWeeks = [];

function poMonthlyWeekModeEligible() {
    return G_ScheduleMode === 'PO'
        && (isPoRegularSchedule() || isPoStoreSchedule())
        && trim($('#ddlScheduleType').val()) === 'Monthly';
}

function isPorMonthlyWeekGrid() {
    return poMonthlyWeekModeEligible() && isPoRegularSchedule() && G_PoMonthWeeks.length > 0;
}

function isPoStoreMonthlyWeekGrid() {
    return poMonthlyWeekModeEligible() && isPoStoreSchedule() && G_PoMonthWeeks.length > 0;
}

function isPoMonthlyWeekGrid() {
    return isPorMonthlyWeekGrid() || isPoStoreMonthlyWeekGrid();
}

function monthValueFromIsoDate(iso) {
    var s = toIsoDateOnly(iso);
    if (!s || s.length < 7) return '';
    return s.substring(0, 7);
}

/** yyyy-MM for Month & Year when blank (PO date month, then entry date, then current month). */
function defaultPoDeliveryMonthValue() {
    var existing = trim($('#txtDeliveryMonth').val());
    if (existing) return existing;
    var fromPo = monthValueFromIsoDate(G_PoDateIso || $('#txtPoDate').val());
    if (fromPo) return fromPo;
    var fromEntry = monthValueFromIsoDate($('#txtEntryDate').val());
    if (fromEntry) return fromEntry;
    return currentMonthValue();
}

/** When Schedule Type = Monthly (POR/POS): set Month & Year and return yyyy-MM. */
function ensurePoDeliveryMonthDefault() {
    if (!poMonthlyWeekModeEligible()) return trim($('#txtDeliveryMonth').val());
    var monthVal = defaultPoDeliveryMonthValue();
    $('#txtDeliveryMonth').val(monthVal);
    return monthVal;
}

/** First day of month (yyyy-MM-dd) passed to GetMonthWiseWeeks → UDF_WEBAPI_GetMonthWiseWeekDate. */
function resolvePoMonthStartForApi() {
    var monthVal = ensurePoDeliveryMonthDefault();
    if (!monthVal) monthVal = currentMonthValue();
    var range = monthRangeFromMonthInput(monthVal);
    if (range.from) return range.from;
    var d = new Date();
    var mm = String(d.getMonth() + 1).padStart(2, '0');
    return d.getFullYear() + '-' + mm + '-01';
}

function loadPoMonthWeeks() {
    if (!poMonthlyWeekModeEligible()) {
        G_PoMonthWeeks = [];
        return Promise.resolve();
    }
    var monthStart = resolvePoMonthStartForApi();
    return DeliveryScheduleService.GetMonthWiseWeeks(monthStart, SILENT_API).then(function (res) {
        var list = asApiList(res);
        if (!list.length) list = asList(res);
        G_PoMonthWeeks = list.map(function (row) {
            return {
                weekNo: parseInt(pickField(row, ['WeekNo', 'weekNo'], 0), 10) || 0,
                weekStart: pickField(row, ['WeekStartDate', 'weekStartDate'], ''),
                weekEnd: pickField(row, ['WeekEndDate', 'weekEndDate'], '')
            };
        }).filter(function (w) { return w.weekNo > 0; });
        return G_PoMonthWeeks;
    }).catch(function (err) {
        G_PoMonthWeeks = [];
        var hint = formatSaveApiError(err, 'Unable to load month weeks.');
        toastr.error(hint + ' Deploy UDF_WEBAPI_GetMonthWiseWeekDate, USP GET_MONTH_WISE_WEEKS, and restart Web API.');
        return G_PoMonthWeeks;
    });
}

function refreshPoMonthlyGridIfNeeded() {
    if (!poMonthlyWeekModeEligible()) {
        G_PoMonthWeeks = [];
        return Promise.resolve();
    }
    return loadPoMonthWeeks();
}

/** After Monthly + month selected: load weeks and switch grid to WeekNQ ty columns (POR only). */
function reapplyPoMonthlyScheduleGrid() {
    if (!poMonthlyWeekModeEligible()) return Promise.resolve();
    return refreshPoMonthlyGridIfNeeded().then(function (weeks) {
        if (!weeks || !weeks.length) {
            if (poMonthlyWeekModeEligible()) {
                toastr.warning('No delivery weeks for this month (or week API returned empty).');
            }
            return;
        }
        if (G_OrderLines.length) {
            bindItemGrid(G_OrderLines);
        } else {
            applyItemGridHeader(G_OrderLines);
            $('#tbodyDsItems').html(itemGridPlaceholder(
                'Select order to load item lines (enter ' + weeks.length + ' weekly qty column(s)).'));
        }
    });
}

function findPoWeekMeta(weekNo) {
    var wn = parseInt(weekNo, 10) || 0;
    for (var i = 0; i < G_PoMonthWeeks.length; i++) {
        if (G_PoMonthWeeks[i].weekNo === wn) return G_PoMonthWeeks[i];
    }
    return null;
}

/** Monthly POR: map UDF week range → DeliveryFromDate / DeliveryToDate on save. */
function poMonthWeekDeliveryDates(weekNo) {
    var meta = findPoWeekMeta(weekNo);
    if (!meta) return { from: null, to: null };
    return {
        from: toIsoDateOnly(meta.weekStart) || trim(meta.weekStart),
        to: toIsoDateOnly(meta.weekEnd) || trim(meta.weekEnd)
    };
}

function poWeekQtyColumnLabel(weekNo) {
    return 'Week' + String(weekNo) + 'Qty';
}

function poWeekStoreQtyColumnLabel(weekNo) {
    return 'Week' + String(weekNo) + ' Qty(Store)';
}

function poWeekPoQtyColumnLabel(weekNo) {
    return 'Week' + String(weekNo) + ' POQty';
}

function qtyObjFromStoreWeekPair(storeVal, poVal) {
    return { QtyPc: 0, QtyMT: storeVal, QtyMTRS: poVal };
}

function qtyObjFromSingleWeekQty(line, val) {
    var cfg = getLineQtyColConfig(line);
    var o = { QtyPc: 0, QtyMT: 0, QtyMTRS: 0 };
    if (cfg.showPc && !cfg.showMt) o.QtyPc = val;
    else o.QtyMT = val;
    return o;
}

function collapsePoEntryDetailRows(rows) {
    var map = {};
    asList(rows).forEach(function (row) {
        var dc = String(pickField(row, ['PurchaseOrderTransaction_Code'], ''));
        if (!dc || dc === '0') return;
        if (!map[dc]) {
            var lines = normalizeDetailLinesFromApi([row]);
            map[dc] = lines.length ? lines[0] : null;
            if (map[dc]) map[dc].weekQtys = {};
        }
        if (!map[dc]) return;
        var wk = parseInt(pickField(row, ['WeekNo', 'Week No'], 0), 10) || 0;
        if (wk <= 0) return;
        if (isPoStoreSchedule()) {
            if (!map[dc].weekStoreQtys) map[dc].weekStoreQtys = {};
            if (!map[dc].weekPoQtys) map[dc].weekPoQtys = {};
            map[dc].weekStoreQtys[String(wk)] = parseNum(pickField(row, ['QtyMT'], 0));
            map[dc].weekPoQtys[String(wk)] = parseNum(pickField(row, ['QtyMTRS'], 0));
        } else {
            var cfg = getLineQtyColConfig(map[dc]);
            var q = cfg.showPc && !cfg.showMt
                ? parseNum(pickField(row, ['QtyPc'], 0))
                : parseNum(pickField(row, ['QtyMT'], 0));
            map[dc].weekQtys[String(wk)] = q;
        }
    });
    var out = [];
    Object.keys(map).forEach(function (k) {
        if (map[k]) out.push(map[k]);
    });
    return out;
}

/** Buyer + POR when three qty columns are shown (not POS store grid). */
function isThreeQtyGrid() {
    return !isStockSingleUnit() && !isPoStoreSchedule();
}

function normRateUnitKey(val) {
    return trim(val).toUpperCase().replace(/\s+/g, '');
}

function rateUnitTokenPresent(rateUnit, tokens) {
    var t = trim(rateUnit).toUpperCase();
    if (!t) return false;
    var key = normRateUnitKey(rateUnit);
    for (var i = 0; i < tokens.length; i++) {
        var tok = tokens[i];
        if (key === tok || new RegExp('(^|[\\s,/\\-&+])' + tok + '([\\s,/\\-&+]|$)').test(t)) {
            return true;
        }
    }
    return false;
}

function getLineMtPcFlags(rateUnit) {
    var pc = rateUnitTokenPresent(rateUnit, ['PC', 'PCS', 'NOS', 'NO']);
    var kg = rateUnitTokenPresent(rateUnit, ['KG', 'KGS', 'MT', 'TON']);
    if (pc && !kg) return { showPc: true, showMt: false };
    if (kg && !pc) return { showPc: false, showMt: true };
    if (pc && kg) return { showPc: true, showMt: true };
    return { showPc: true, showMt: true };
}

function getGlobalQtyGridLabels() {
    var showKgMm = !!(G_DsQtyGridGlobals && G_DsQtyGridGlobals.showKgMm);
    return {
        labelMt: showKgMm ? 'Qty KG' : 'Qty MT',
        labelPc: 'Qty PC',
        labelMr: showKgMm ? 'Qty MM' : 'Qty MTRS'
    };
}

function globalQtyMtrsVisible() {
    if (!isThreeQtyGrid()) return true;
    if (!G_DsQtyGridGlobals || !G_DsQtyGridGlobals.loaded) return true;
    return !!G_DsQtyGridGlobals.showMtrs;
}

function getLineQtyColConfig(line) {
    var labels = getGlobalQtyGridLabels();
    var mp = getLineMtPcFlags(line && line.rateUnit);
    return {
        showMt: mp.showMt,
        showPc: mp.showPc,
        showMtrs: globalQtyMtrsVisible(),
        labelMt: labels.labelMt,
        labelPc: labels.labelPc,
        labelMr: labels.labelMr
    };
}

function computeHeaderQtyFlags(lines) {
    var labels = getGlobalQtyGridLabels();
    var flags = {
        showMt: false,
        showPc: false,
        showMtrs: globalQtyMtrsVisible(),
        labelMt: labels.labelMt,
        labelPc: labels.labelPc,
        labelMr: labels.labelMr
    };
    if (!isThreeQtyGrid()) {
        flags.showMt = true;
        flags.showPc = true;
        return flags;
    }
    var list = lines || [];
    if (!list.length) {
        flags.showMt = true;
        flags.showPc = true;
        return flags;
    }
    list.forEach(function (line) {
        var mp = getLineMtPcFlags(line.rateUnit);
        flags.showMt = flags.showMt || mp.showMt;
        flags.showPc = flags.showPc || mp.showPc;
    });
    return flags;
}

/** @deprecated use computeHeaderQtyFlags(lines) */
function getBuyerQtyColConfig() {
    return computeHeaderQtyFlags(G_OrderLines);
}

function buildThreeQtyValidationRules(line) {
    var cfg = line ? getLineQtyColConfig(line) : computeHeaderQtyFlags(G_OrderLines);
    var rules = [];
    if (cfg.showMt) {
        rules.push({ sel: '.ds-qty-mt', max: DS_QTY_MT_DECIMALS, label: cfg.labelMt });
    }
    if (cfg.showPc) {
        rules.push({ sel: '.ds-qty-pc', max: DS_QTY_PC_DECIMALS, label: cfg.labelPc });
    }
    if (cfg.showMtrs) {
        rules.push({ sel: '.ds-qty-mtrs', max: DS_QTY_MTRS_DECIMALS, label: cfg.labelMr });
    }
    return rules;
}

function qtyForRateUnit(rateUnit, qtyObj) {
    var ru = normRateUnitKey(rateUnit);
    var labels = getGlobalQtyGridLabels();
    if (ru === 'NOS' || ru === 'MR' || ru === 'MTRS' || ru === 'MTR' || ru === 'MM') return qtyObj.QtyMTRS;
    if (ru === 'PC' || ru === 'PCS' || ru === normRateUnitKey(labels.labelPc)) return qtyObj.QtyPc;
    if (ru === 'KG' || ru === 'KGS' || ru === 'MT' || ru === normRateUnitKey(labels.labelMt)) return qtyObj.QtyMT;
    var mp = getLineMtPcFlags(rateUnit);
    if (mp.showPc && !mp.showMt) return qtyObj.QtyPc;
    if (mp.showMt && !mp.showPc) return qtyObj.QtyMT;
    return qtyObj.QtyMT;
}

function itemGridColCount() {
    if (isPoStoreMonthlyWeekGrid()) return 8 + (G_PoMonthWeeks.length * 2);
    if (isPorMonthlyWeekGrid()) return 7 + G_PoMonthWeeks.length;
    if (isPoStoreSchedule()) return 10;
    if (isStockSingleUnit()) return 7;
    var cfg = computeHeaderQtyFlags(G_OrderLines);
    var cols = 3;
    if (isThreeQtyGrid()) cols += 1;
    if (cfg.showMt) cols += 1;
    if (cfg.showPc) cols += 1;
    if (cfg.showMtrs) cols += 1;
    cols += 2;
    return cols;
}

function applyItemGridHeader(lines) {
    var $tr = $('#theadDsItems tr').empty();
    $tr.append('<th class="text-center" style="width:48px">#</th>');
    $tr.append('<th style="width:140px">Item Code</th>');
    $tr.append('<th>Item Name</th>');
    if (isPoStoreMonthlyWeekGrid()) {
        $tr.append('<th class="text-center" style="width:90px">Unit</th>');
        G_PoMonthWeeks.forEach(function (w) {
            $tr.append('<th class="text-end" style="width:100px">' + poWeekStoreQtyColumnLabel(w.weekNo)
                + ' <span class="text-danger">*</span></th>');
        });
        $tr.append('<th class="text-center" style="width:90px">POUOM</th>');
        G_PoMonthWeeks.forEach(function (w) {
            $tr.append('<th class="text-end" style="width:100px">' + poWeekPoQtyColumnLabel(w.weekNo)
                + ' <span class="text-danger">*</span></th>');
        });
        $tr.append('<th class="text-end" style="width:90px">Total POQty</th>');
        $tr.append('<th class="text-end" style="width:100px">Rate</th>');
        $tr.append('<th class="text-end" style="width:120px">Amount</th>');
        return;
    }
    if (isPorMonthlyWeekGrid()) {
        $tr.append('<th class="text-center" style="width:72px">Rate Unit</th>');
        G_PoMonthWeeks.forEach(function (w) {
            $tr.append('<th class="text-end" style="width:86px">' + poWeekQtyColumnLabel(w.weekNo) + '</th>');
        });
        $tr.append('<th class="text-end" style="width:90px">Total Qty</th>');
        $tr.append('<th class="text-end" style="width:100px">Rate</th>');
        $tr.append('<th class="text-end" style="width:120px">Amount</th>');
        return;
    }
    if (isPoStoreSchedule()) {
        $tr.append('<th class="text-center" style="width:90px">Unit</th>');
        $tr.append('<th class="text-end" style="width:100px">Qty(Store) <span class="text-danger">*</span></th>');
        $tr.append('<th class="text-center" style="width:90px">POUOM</th>');
        $tr.append('<th class="text-end" style="width:100px">POQty <span class="text-danger">*</span></th>');
        $tr.append('<th class="text-end" style="width:100px">Rate</th>');
        $tr.append('<th class="text-end" style="width:120px">Amount</th>');
        return;
    }
    if (!isStockSingleUnit()) {
        var cfg = computeHeaderQtyFlags(lines);
        if (isThreeQtyGrid()) {
            $tr.append('<th class="text-center" style="width:72px">Rate Unit</th>');
        }
        if (cfg.showMt) {
            $tr.append('<th class="text-end ds-col-mt" style="width:90px">' + cfg.labelMt + ' <span class="text-danger">*</span></th>');
        }
        if (cfg.showPc) {
            $tr.append('<th class="text-end ds-col-pc" style="width:90px">' + cfg.labelPc + ' <span class="text-danger">*</span></th>');
        }
        if (cfg.showMtrs) {
            $tr.append('<th class="text-end ds-col-mtrs" style="width:90px">' + cfg.labelMr + ' <span class="text-danger">*</span></th>');
        }
    } else {
        $tr.append('<th class="text-end" style="width:110px">Qty <span class="text-danger">*</span></th>');
        $tr.append('<th class="text-end" style="width:72px">UOM</th>');
    }
    $tr.append('<th class="text-end" style="width:100px">Rate</th>');
    $tr.append('<th class="text-end" style="width:120px">Amount</th>');
}

function qtyDecimalsForLine(line) {
    var d = parseInt(line && line.qtyDecimals, 10);
    if (isStockSingleUnit()) {
        if (isNaN(d) || d < 0) return 0;
        return d;
    }
    if (isNaN(d) || d < 0) return 3;
    return d;
}

function countFractionDigits(val) {
    var s = trim(val).replace(/,/g, '');
    if (!s || s.indexOf('.') < 0) return 0;
    return (s.split('.')[1] || '').length;
}

function countIntegerDigits(val) {
    var s = trim(val).replace(/,/g, '');
    if (!s) return 0;
    var intPart = s.split('.')[0];
    if (intPart == null || intPart === '') return 0;
    return intPart.length;
}

/** Strip invalid chars; cap integer (optional) and fractional length while typing/paste (does not round). */
function clampQtyInputRaw(raw, maxDec, maxIntDigits) {
    var s = String(raw == null ? '' : raw).replace(/,/g, '');
    if (!s) return '';
    var max = parseInt(maxDec, 10);
    if (isNaN(max) || max < 0) max = 0;
    var maxInt = parseInt(maxIntDigits, 10);
    if (isNaN(maxInt) || maxInt <= 0) maxInt = 0;
    var out = '';
    var dotUsed = false;
    for (var i = 0; i < s.length; i++) {
        var c = s.charAt(i);
        if (c >= '0' && c <= '9') {
            if (dotUsed) {
                var fracLen = out.length - out.indexOf('.') - 1;
                if (fracLen >= max) continue;
            } else if (maxInt > 0) {
                var intLen = out.length;
                if (intLen >= maxInt) continue;
            }
            out += c;
        } else if (c === '.' && max > 0 && !dotUsed) {
            out += '.';
            dotUsed = true;
        }
    }
    if (max === 0) out = out.replace(/\./g, '');
    return out;
}

function projectedQtyValueAfterKey(input, char) {
    var val = input.value || '';
    var start = typeof input.selectionStart === 'number' ? input.selectionStart : val.length;
    var end = typeof input.selectionEnd === 'number' ? input.selectionEnd : val.length;
    return val.slice(0, start) + char + val.slice(end);
}

function qtyCharAllowedForKeypress(e, input, maxDec, maxIntDigits) {
    var code = e.which || e.charCode;
    if (!code) return true;
    if (code === 13 || code === 8) return true;
    var char = String.fromCharCode(code);
    var max = parseInt(maxDec, 10);
    if (isNaN(max) || max < 0) max = 0;
    var maxInt = parseInt(maxIntDigits, 10);
    if (isNaN(maxInt) || maxInt <= 0) maxInt = 0;
    if (char === '.') {
        if (max === 0) return false;
        var v = input.value || '';
        var start = typeof input.selectionStart === 'number' ? input.selectionStart : v.length;
        var end = typeof input.selectionEnd === 'number' ? input.selectionEnd : v.length;
        var sel = v.slice(start, end);
        if (v.indexOf('.') >= 0 && sel.indexOf('.') < 0) return false;
        return true;
    }
    if (char >= '0' && char <= '9') {
        var next = clampQtyInputRaw(projectedQtyValueAfterKey(input, char), max, maxInt);
        if (maxInt > 0 && countIntegerDigits(next) > maxInt) return false;
        return countFractionDigits(next) <= max;
    }
    return false;
}

function enforceQtyDecimals($input, maxDec, fieldLabel, maxIntDigits) {
    if (!$input || !$input.length) return true;
    var max = parseInt(maxDec, 10);
    if (isNaN(max) || max < 0) max = 0;
    var maxInt = parseInt(maxIntDigits, 10);
    if (isNaN(maxInt) || maxInt <= 0) maxInt = 0;
    var raw = trim($input.val());
    if (!raw) return true;
    var label = fieldLabel || 'Qty';
    raw = clampQtyInputRaw(raw, max, maxInt);
    var intDigits = countIntegerDigits(raw);
    if (maxInt > 0 && intDigits > maxInt) {
        toastr.warning(label + ' allows at most ' + maxInt + ' digit(s) before decimal.');
        raw = clampQtyInputRaw(raw, max, maxInt);
        $input.val(raw);
        return false;
    }
    var frac = countFractionDigits(raw);
    if (frac <= max) {
        if (frac > 0 || raw.indexOf('.') >= 0) {
            $input.val(formatNum(parseNum(raw), max));
        } else if (raw !== trim($input.val())) {
            $input.val(raw);
        }
        return true;
    }
    var msg = max === 0
        ? label + ' must be a whole number (no decimals).'
        : label + ' allows at most ' + max + ' decimal place(s).';
    toastr.warning(msg);
    $input.val(formatNum(parseNum(raw), max));
    return false;
}

function enforceSingleUnitQtyDecimals($input, maxDec) {
    if (!isStockSingleUnit()) return true;
    return enforceQtyDecimals($input, maxDec, 'Qty');
}

function validateThreeQtyDecimalsOnRow($tr, line, rowNum) {
    if (isStockSingleUnit()) return true;
    var rules = buildThreeQtyValidationRules(line);
    for (var i = 0; i < rules.length; i++) {
        var rule = rules[i];
        var $inp = $tr.find(rule.sel);
        var raw = trim($inp.val());
        if (!raw) continue;
        if (countIntegerDigits(raw) > DS_QTY_MAX_INTEGER_DIGITS) {
            toastr.warning('Row ' + rowNum + ': ' + rule.label + ' allows at most ' + DS_QTY_MAX_INTEGER_DIGITS + ' digit(s).');
            $inp.focus();
            enforceQtyDecimals($inp, rule.max, rule.label, DS_QTY_MAX_INTEGER_DIGITS);
            return false;
        }
        if (countFractionDigits(raw) > rule.max) {
            var msg = rule.max === 0
                ? 'Row ' + rowNum + ': ' + rule.label + ' must be a whole number.'
                : 'Row ' + rowNum + ': ' + rule.label + ' allows at most ' + rule.max + ' decimal place(s).';
            toastr.warning(msg);
            $inp.focus();
            enforceQtyDecimals($inp, rule.max, rule.label, DS_QTY_MAX_INTEGER_DIGITS);
            return false;
        }
    }
    return true;
}

function validateQtyDecimalsOnRow($tr, line, rowNum) {
    if (isStockSingleUnit()) {
        var maxDec = qtyDecimalsForLine(line);
        var $qty = $tr.find('.ds-qty');
        var raw = trim($qty.val());
        if (!raw) return true;
        if (countFractionDigits(raw) > maxDec) {
            var msg = maxDec === 0
                ? 'Row ' + rowNum + ': Qty must be a whole number (OrderUOMDecimalPoints = 0).'
                : 'Row ' + rowNum + ': Qty allows at most ' + maxDec + ' decimal place(s).';
            toastr.warning(msg);
            $qty.focus();
            enforceSingleUnitQtyDecimals($qty, maxDec);
            return false;
        }
        return true;
    }
    return validateThreeQtyDecimalsOnRow($tr, line, rowNum);
}

function attachQtyInputHandlers($input, $tr, decimals, fieldLabel) {
    var maxDec = parseInt(decimals, 10);
    if (isNaN(maxDec) || maxDec < 0) maxDec = isStockSingleUnit() ? 0 : 3;
    var label = fieldLabel || '';
    var maxInt = (!isStockSingleUnit() && label) ? DS_QTY_MAX_INTEGER_DIGITS : 0;

    $input.on('change', function () {
        var el = this;
        el.value = clampQtyInputRaw(el.value, maxDec, maxInt);
        if (typeof BizSolInputControl !== 'undefined' && BizSolInputControl.OnChangeFloatTextBox) {
            BizSolInputControl.OnChangeFloatTextBox(el, maxDec);
        }
        if (isStockSingleUnit()) {
            enforceSingleUnitQtyDecimals($(el), maxDec);
        } else if (label) {
            enforceQtyDecimals($(el), maxDec, label, maxInt);
        }
        recalcItemGridAmounts();
    });
    $input.on('keypress', function (e) {
        if (!qtyCharAllowedForKeypress(e, this, maxDec, maxInt)) {
            e.preventDefault();
            if (maxDec === 0 && (e.charCode === 46 || e.which === 46)) {
                toastr.warning((label || 'Qty') + ' must be a whole number.');
            }
            return false;
        }
        return true;
    });
    $input.on('blur', function () {
        this.value = clampQtyInputRaw(this.value, maxDec, maxInt);
        if (isStockSingleUnit()) {
            enforceSingleUnitQtyDecimals($(this), maxDec);
        } else if (label) {
            enforceQtyDecimals($(this), maxDec, label, maxInt);
        }
    });
    $input.on('input', function () {
        var el = this;
        var clamped = clampQtyInputRaw(el.value, maxDec, maxInt);
        if (clamped !== el.value) {
            el.value = clamped;
        }
        recalcItemGridAmounts();
    });
}

function makeQtyInput(className, decimals, maxlength) {
    var $inp = $('<input type="text" class="form-control ds-qty ' + className + ' text-end" />')
        .attr('data-decimals', String(decimals));
    if (maxlength != null && maxlength > 0) {
        $inp.attr('maxlength', String(maxlength));
    }
    return $inp;
}

function getSelectedCustomerCode() {
    return parseInt($('#ddlClient').val(), 10) || 0;
}

function getSelectedVendorCode() {
    return parseInt($('#ddlVendor').val(), 10) || 0;
}

function readLineQuantitiesFromRow($tr) {
    if (isPoStoreSchedule()) {
        return {
            QtyPc: 0,
            QtyMT: parseNum($tr.find('.ds-qty-store').val()),
            QtyMTRS: parseNum($tr.find('.ds-qty-poqty').val())
        };
    }
    if (isStockSingleUnit()) {
        return { QtyPc: 0, QtyMT: 0, QtyMTRS: parseNum($tr.find('.ds-qty').val()) };
    }
    return {
        QtyPc: parseNum($tr.find('.ds-qty-pc').val()),
        QtyMT: parseNum($tr.find('.ds-qty-mt').val()),
        QtyMTRS: parseNum($tr.find('.ds-qty-mtrs').val())
    };
}

function lineHasQuantity(qtyObj) {
    return qtyObj.QtyPc > 0 || qtyObj.QtyMT > 0 || qtyObj.QtyMTRS > 0;
}

/** Save requires every visible qty column for the current grid mode. */
function lineQtyCompleteForSave(qtyObj, line) {
    if (isPoStoreSchedule()) return qtyObj.QtyMT > 0 && qtyObj.QtyMTRS > 0;
    if (isStockSingleUnit()) return qtyObj.QtyMTRS > 0;
    var cfg = line ? getLineQtyColConfig(line) : computeHeaderQtyFlags(G_OrderLines);
    if (cfg.showMt && qtyObj.QtyMT <= 0) return false;
    if (cfg.showPc && qtyObj.QtyPc <= 0) return false;
    if (cfg.showMtrs && qtyObj.QtyMTRS <= 0) return false;
    return cfg.showMt || cfg.showPc || cfg.showMtrs;
}

function qtyValidationMessage(line) {
    if (isPoStoreSchedule()) return 'Qty(Store) and POQty are required on each item line you save.';
    if (isStockSingleUnit()) return 'Enter Qty on each item line you save.';
    var cfg = line ? getLineQtyColConfig(line) : computeHeaderQtyFlags(G_OrderLines);
    var parts = [];
    if (cfg.showMt) parts.push(cfg.labelMt);
    if (cfg.showPc) parts.push(cfg.labelPc);
    if (cfg.showMtrs) parts.push(cfg.labelMr);
    return parts.join(', ') + ' are required on each item line you save.';
}

/** POR / Buyer: billing qty for Rate × Amount (rate-unit qty, not store/PO split). */
function primaryQtyForAmount(qtyObj, line) {
    if (isPoStoreSchedule()) return qtyObj.QtyMTRS;
    if (isStockSingleUnit()) return qtyObj.QtyMTRS;
    if (line) {
        return qtyForRateUnit(line.rateUnit, qtyObj);
    }
    return qtyObj.QtyMT;
}

/** Grid row billing qty (non-monthly or single-column modes). */
function billingQtyForAmountRow($tr, line) {
    return primaryQtyForAmount(readLineQuantitiesFromRow($tr), line);
}

/**
 * Row Amount on grid (monthly week grids).
 * Product of each week's billing qty × Rate (weeks with qty ≤ 0 are skipped).
 * e.g. Week3=2, Week4=2, Week5=2, Rate=100 → 2×2×2×100 = 800.
 * Total Qty column is still the sum of week qtys, not this product.
 */
function rowAmountForGrid($tr, line) {
    var rate = parseNum(line && line.rate);
    if (!rate) return 0;
    if (isPoStoreMonthlyWeekGrid()) {
        var product = 1;
        var hasPoQty = false;
        $tr.find('.ds-week-poqty').each(function () {
            var q = parseNum($(this).val());
            if (q <= 0) return;
            product *= q;
            hasPoQty = true;
        });
        if (!hasPoQty) return 0;
        return product * rate;
    }
    if (isPorMonthlyWeekGrid()) {
        var porProduct = 1;
        var hasPorQty = false;
        $tr.find('.ds-week-qty').each(function () {
            var q = parseNum($(this).val());
            if (q <= 0) return;
            porProduct *= q;
            hasPorQty = true;
        });
        if (!hasPorQty) return 0;
        return porProduct * rate;
    }
    return billingQtyForAmountRow($tr, line) * rate;
}

function trim(v) {
    return String(v == null ? '' : v).trim();
}

function asList(response) {
    if (!response) return [];
    if (Array.isArray(response)) return response;
    if (response.$values && Array.isArray(response.$values)) return response.$values;
    if (Array.isArray(response.data)) return response.data;
    if (Array.isArray(response.Data)) return response.Data;
    return [];
}

function pickField(row, keys, fallback) {
    if (!row) return fallback == null ? '' : fallback;
    for (var i = 0; i < keys.length; i++) {
        var k = keys[i];
        if (row[k] != null && trim(row[k]) !== '') return row[k];
    }
    var rowKeys = Object.keys(row);
    for (var j = 0; j < keys.length; j++) {
        var want = String(keys[j]).toLowerCase();
        for (var r = 0; r < rowKeys.length; r++) {
            var rk = rowKeys[r];
            if (rk.toLowerCase() !== want) continue;
            if (row[rk] != null && trim(row[rk]) !== '') return row[rk];
        }
    }
    return fallback == null ? '' : fallback;
}

function resolveOrderNoFromDetailRows(rows, first) {
    var on = trim(pickField(first, ['OrderNo', 'Order No', 'Desp', 'PONo'], ''));
    if (on) return on;
    var list = asList(rows);
    for (var i = 0; i < list.length; i++) {
        on = trim(pickField(list[i], ['OrderNo', 'Order No', 'Desp', 'PONo'], ''));
        if (on) return on;
    }
    return '';
}

function extractCodeFromItemName(name) {
    var text = trim(name);
    if (!text) return '';
    var m = text.match(/\(([^()]+)\)\s*$/);
    return m ? trim(m[1]) : '';
}

function resolveItemCodeFromRow(row, itemName) {
    var code = pickField(row, [
        'Item Code', 'ItemCode', 'ITEM CODE', 'Item Master Code',
        'ItemMasterCode', 'ItemMaster_Code', 'itemMaster_Code',
        'Item Master', 'Item_No', 'ItemNo', 'F_ItemMaster_Code'
    ], '');
    if (code !== '') return String(code);

    if (row && typeof row === 'object') {
        Object.keys(row).forEach(function (k) {
            if (code !== '') return;
            var norm = k.replace(/[\s_]/g, '').toLowerCase();
            if (norm === 'itemcode' || norm === 'itemmastercode' || norm === 'itemmaster') {
                var v = row[k];
                if (v != null && trim(v) !== '') code = String(v);
            }
        });
    }
    if (code !== '') return code;
    return extractCodeFromItemName(itemName);
}

function normalizeEntryNoFromResponse(res) {
    var row = asList(res)[0] || (res && typeof res === 'object' ? res : {});
    return trim(pickField(row, ['EntryNo', 'entryNo', 'NextEntryNo', 'NextNo'], ''));
}

function setEntryNoEditable(editable) {
    $('#txtEntryNo').prop('disabled', !editable);
    $('#txtEntryNo').prop('readonly', false);
    $('#txtEntryNo').removeAttr('readonly');
    if (editable) {
        $('#txtEntryNo').attr('placeholder', 'Enter entry no');
    } else {
        $('#txtEntryNo').removeAttr('placeholder');
    }
}

function isAutoGeneratedEntryNoDisplay() {
    return trim($('#txtEntryNo').val()).toLowerCase() === DS_ENTRY_NO_AUTO_LABEL.toLowerCase();
}

function setEntryNoAutoGeneratedDisplay() {
    $('#txtEntryNo').val(DS_ENTRY_NO_AUTO_LABEL);
    $('#txtEntryNo').prop('disabled', true);
    $('#txtEntryNo').prop('readonly', false);
    $('#txtEntryNo').removeAttr('readonly');
    $('#txtEntryNo').addClass('ds-entry-no-auto');
}

function setEntryNoDisplayValue(entryNo) {
    $('#txtEntryNo').val(trim(entryNo));
    $('#txtEntryNo').removeClass('ds-entry-no-auto');
    setEntryNoEditable(false);
}

function getEntryNoForSave() {
    if (G_EntryMode === 'new') {
        if (G_PendingEntryNo) return String(G_PendingEntryNo);
        if (isAutoGeneratedEntryNoDisplay()) return '';
    }
    var v = trim($('#txtEntryNo').val());
    if (isAutoGeneratedEntryNoDisplay()) return G_PendingEntryNo || '';
    return String(parseInt(v, 10) || v || '');
}

function parseNum(v) {
    var n = parseFloat(String(v == null ? '' : v).replace(/,/g, ''));
    return isNaN(n) ? 0 : n;
}

function formatNum(v, decimals) {
    var n = parseNum(v);
    return n.toFixed(decimals == null ? 2 : decimals);
}

function resolveScheduleMode() {
    var et = getUrlEntryType();
    if (et === 'POS' || et === 'POR') return 'PO';
    if (et === 'SO') return 'BUYER';
    var vars = BizSolHelperFunction.getUrlVars();
    var md = decodeURIComponent(vars.ModuleDesp || '');
    if (/purchase\s*order/i.test(md)) return 'PO';
    if (/buyer\s*po/i.test(md)) return 'BUYER';
    var mode = trim(vars.ScheduleMode).toUpperCase();
    if (mode === 'BUYER' || mode === 'PO') return mode;
    return 'BUYER';
}

/** Standard ERP path + ModuleDesp (menu) + EntryType (SO / POR / POS). */
function buildDeliverySchedulePageUrl(moduleDesp, entryType) {
    var path = '/CommonTransactions/DeliverySchedule/DeliverySchedule';
    var base = typeof BizSolHelperFunction !== 'undefined' && BizSolHelperFunction.buildAppUrl
        ? BizSolHelperFunction.buildAppUrl(path)
        : path;
    var params = [];
    var desp = trim(moduleDesp);
    if (desp) params.push('ModuleDesp=' + encodeURIComponent(desp));
    params.push('EntryType=' + encodeURIComponent(entryType || getEntryTypeParam()));
    return base + '?' + params.join('&');
}

function getModuleDespFromUrl() {
    try {
        var fromUrl = new URLSearchParams(window.location.search).get('ModuleDesp');
        if (fromUrl && trim(fromUrl)) return decodeURIComponent(trim(fromUrl));
    } catch (e) { /* ignore */ }
    return '';
}

/**
 * Keep ModuleDesp + EntryType (SO/PO); drop legacy ScheduleMode and deep-link query noise.
 */
function normalizeDeliveryScheduleUrl() {
    var expectedEntry = getEntryTypeParam();
    try {
        var url = new URL(window.location.href);
        var legacyKeys = ['ScheduleMode', 'EntryNo', 'view', 'FormMode'];
        var changed = false;
        legacyKeys.forEach(function (key) {
            if (url.searchParams.has(key)) {
                url.searchParams.delete(key);
                changed = true;
            }
        });
        var entry = trim(url.searchParams.get('EntryType')).toUpperCase();
        if (entry === 'PO') {
            var legacyPo = /purchase\s*order.*\(store\)/i.test(getModuleDespFromUrl()) ? 'POS' : 'POR';
            url.searchParams.set('EntryType', legacyPo);
            changed = true;
            entry = legacyPo;
        }
        if (entry !== expectedEntry) {
            url.searchParams.set('EntryType', expectedEntry);
            changed = true;
        }
        if (!url.searchParams.has('EntryType')) {
            url.searchParams.set('EntryType', expectedEntry);
            changed = true;
        }
        if (!changed) return;
        var qs = url.searchParams.toString();
        window.history.replaceState({}, '', url.pathname + (qs ? '?' + qs : ''));
    } catch (e) { /* ignore */ }
}

function applyModeToUi() {
    var isPo = G_ScheduleMode === 'PO';
    $('#hfScheduleMode').val(G_ScheduleMode);
    $('#dsPage').attr('data-schedule-mode', G_ScheduleMode);
    var moduleDesp = getModuleDespFromUrl();
    var heading = moduleDesp
        ? BizSolHelperFunction.ToWithSpace(moduleDesp)
        : (isPo ? 'Purchase Order Delivery Schedule' : 'Buyer PO Delivery Schedule');
    $('#ERPHeading').text(heading);
    $('#dsFormTitle').text(heading);
    $('#dsListHeaderTitle').text(heading);
    $('#dsFormSub').text(isPo
        ? 'Purchase order delivery schedule entry'
        : 'Buyer PO delivery schedule entry');
    $('#dsClientCol').toggle(!isPo);
    $('#dsVendorCol').toggle(isPo);
    $('#dsOrderDateCol').toggle(!isPo);
    $('#dsBuyerPoNoCol').toggle(!isPo);
    $('#dsBuyerPoDateCol').toggle(!isPo);
    $('#dsPoDateCol').toggle(isPo);
    $('#lblPartyOrder').html('Order No <span class="text-danger">*</span>');
    if (isPo) {
        $('#dsPartyHint').show();
        
    } else {
        $('#dsPartyHint').hide();
    }
    applyBuyerScheduleFieldLayout();
}

/** Buyer: Order No + Schedule Type immediately after Client; PO/POS: second row. */
function applyBuyerScheduleFieldLayout() {
    var $orderCol = $('#dsOrderNoCol');
    var $schedCol = $('#dsScheduleTypeCol');
    var $secondary = $('#dsScheduleRowSecondary');
    if (!$orderCol.length || !$schedCol.length || !$secondary.length) return;
    if (G_ScheduleMode === 'BUYER') {
        $('#dsClientCol').after($orderCol);
        $orderCol.after($schedCol);
        return;
    }
    $secondary.prepend($schedCol);
    $secondary.prepend($orderCol);
}

function todayIsoDate() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
}

function toIsoDateOnly(val) {
    var s = trim(val);
    if (!s) return '';
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.substring(0, 10);
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) {
        var p = s.split('/');
        return p[2] + '-' + p[1] + '-' + p[0];
    }
    return '';
}

function findPendingOrderMeta(orderNo) {
    var on = trim(orderNo);
    if (!on) return null;
    for (var i = 0; i < G_PendingOrders.length; i++) {
        var item = G_PendingOrders[i];
        var desp = trim(pickField(item, ['Desp', 'OrderNo', 'PONo'], ''));
        if (desp === on) return item;
    }
    return null;
}

function clearBuyerOrderDate() {
    G_BuyerOrderDateIso = '';
    $('#txtOrderDate').val('');
    $('#txtBuyerPoNo').val('');
    $('#txtBuyerPoDate').val('');
    if (G_ScheduleMode === 'BUYER') {
        $('#txtEntryDate').removeAttr('min');
    }
}

function setBuyerPoRefDisplay(buyerPoNo, buyerPoDateIso) {
    if (G_ScheduleMode !== 'BUYER') return;
    $('#txtBuyerPoNo').val(trim(buyerPoNo));
    $('#txtBuyerPoDate').val(toIsoDateOnly(buyerPoDateIso));
}

function applyBuyerPoRefFromSources(sources) {
    if (G_ScheduleMode !== 'BUYER' || !sources) return;
    var no = '';
    var dt = '';
    for (var i = 0; i < sources.length; i++) {
        var s = sources[i];
        if (!s) continue;
        if (!no) no = trim(pickField(s, ['BuyerPONo', 'Buyer PO No'], ''));
        if (!dt) dt = toIsoDateOnly(pickField(s, ['BuyerPODate', 'buyerpodate', 'Buyer PO Date'], ''));
        if (no && dt) break;
    }
    setBuyerPoRefDisplay(no, dt);
}

function applyBuyerEntryDateMin(showToast) {
    if (G_ScheduleMode !== 'BUYER') {
        $('#txtEntryDate').removeAttr('min');
        return true;
    }
    if (!G_BuyerOrderDateIso) {
        $('#txtEntryDate').removeAttr('min');
        return true;
    }
    $('#txtEntryDate').attr('min', G_BuyerOrderDateIso);
    var entry = trim($('#txtEntryDate').val());
    if (entry && entry < G_BuyerOrderDateIso) {
        $('#txtEntryDate').val(G_BuyerOrderDateIso);
        if (showToast === 'Y') {
            toastr.warning('Entry Date cannot be earlier than Order Date.');
        }
        return false;
    }
    return true;
}

function setBuyerOrderDateDisplay(iso) {
    if (G_ScheduleMode !== 'BUYER') return;
    G_BuyerOrderDateIso = toIsoDateOnly(iso);
    $('#txtOrderDate').val(G_BuyerOrderDateIso);
    applyBuyerEntryDateMin('N');
}

function clearPoDate() {
    G_PoDateIso = '';
    $('#txtPoDate').val('');
    if (G_ScheduleMode === 'PO') {
        $('#txtEntryDate').removeAttr('min');
    }
}

function applyPoEntryDateMin(showToast) {
    if (G_ScheduleMode !== 'PO') {
        return true;
    }
    if (!G_PoDateIso) {
        $('#txtEntryDate').removeAttr('min');
        return true;
    }
    $('#txtEntryDate').attr('min', G_PoDateIso);
    var entry = trim($('#txtEntryDate').val());
    if (entry && entry < G_PoDateIso) {
        $('#txtEntryDate').val(G_PoDateIso);
        if (showToast === 'Y') {
            toastr.warning('Entry Date cannot be earlier than PO Date.');
        }
        return false;
    }
    return true;
}

function setPoDateDisplay(iso) {
    if (G_ScheduleMode !== 'PO') return;
    G_PoDateIso = toIsoDateOnly(iso);
    $('#txtPoDate').val(G_PoDateIso);
    applyPoEntryDateMin('N');
}

function monthStartIsoDate(d) {
    var ref = d || new Date();
    var m = String(ref.getMonth() + 1).padStart(2, '0');
    return ref.getFullYear() + '-' + m + '-01';
}

function setDefaultPeriodDeliveryDates() {
    if (!trim($('#txtDeliveryFrom').val())) {
        $('#txtDeliveryFrom').val(monthStartIsoDate());
    }
    if (!trim($('#txtDeliveryTo').val())) {
        $('#txtDeliveryTo').val(todayIsoDate());
    }
}

function currentMonthValue() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
}

function monthRangeFromMonthInput(monthVal) {
    if (!trim(monthVal)) return { from: null, to: null };
    var parts = monthVal.split('-');
    var y = parseInt(parts[0], 10);
    var m = parseInt(parts[1], 10);
    if (!y || !m) return { from: null, to: null };
    var mm = String(m).padStart(2, '0');
    var lastDay = new Date(y, m, 0).getDate();
    return {
        from: y + '-' + mm + '-01',
        to: y + '-' + mm + '-' + String(lastDay).padStart(2, '0')
    };
}

function getDeliveryDatesForSave() {
    var scheduleType = $('#ddlScheduleType').val();
    if (scheduleType === 'Monthly') {
        if (G_ScheduleMode === 'PO' && (isPoRegularSchedule() || isPoStoreSchedule())) {
            var from = resolvePoMonthStartForApi();
            var range = monthRangeFromMonthInput($('#txtDeliveryMonth').val());
            return { from: from, to: range.to || from };
        }
        var m = trim($('#txtDeliveryMonth').val()) || currentMonthValue();
        return monthRangeFromMonthInput(m);
    }
    return {
        from: $('#txtDeliveryFrom').val() || null,
        to: $('#txtDeliveryTo').val() || null
    };
}

function updateScheduleTypeExtraRows() {
    var type = $('#ddlScheduleType').val();
    var isMonthly = type === 'Monthly';
    var isPeriod = type === 'Period Wise';
    $('#dsScheduleMonthlyCol').toggle(isMonthly);
    $('#dsSchedulePeriodFromCol').toggle(isPeriod);
    $('#dsSchedulePeriodToCol').toggle(isPeriod);
    if (isMonthly) {
        if (G_ScheduleMode === 'PO' && (isPoRegularSchedule() || isPoStoreSchedule())) {
            ensurePoDeliveryMonthDefault();
        } else if (!trim($('#txtDeliveryMonth').val())) {
            $('#txtDeliveryMonth').val(currentMonthValue());
        }
    }
    if (isPeriod) {
        setDefaultPeriodDeliveryDates();
    }
    if (isMonthly) {
        reapplyPoMonthlyScheduleGrid();
    } else {
        refreshPoMonthlyGridIfNeeded().then(function () {
            if (G_OrderLines.length && G_ScheduleMode === 'PO'
                && (isPoRegularSchedule() || isPoStoreSchedule())) {
                bindItemGrid(G_OrderLines);
            }
        });
    }
}

function itemGridPlaceholder(message) {
    var text = message || (G_ScheduleMode === 'BUYER'
        ? 'Select order to load item lines.'
        : 'Select order to load item lines.');
    return '<tr class="ds-item-placeholder"><td colspan="' + itemGridColCount()
        + '" class="text-center text-muted py-4">' + text + '</td></tr>';
}

function clearItemFields() {
    G_OrderLines = [];
    $('#hfMasterCode').val('0');
    clearMonthlyGridFooter();
    $('#tbodyDsItems').html(itemGridPlaceholder());
}

function clearForm(keepEntryMeta) {
    if (!keepEntryMeta) {
        G_EntryVerified = false;
        G_EntryFinYear = '';
        G_PendingEntryNo = '';
        $('#txtEntryNo').val('').removeClass('ds-entry-no-auto');
        $('#txtEntryDate').val(todayIsoDate());
    }
    $('#ddlPendingOrderNo').val('');
    $('#ddlClient').val('');
    $('#ddlVendor').val('');
    $('#ddlScheduleType').val('');
    clearBuyerOrderDate();
    clearPoDate();
    $('#txtDeliveryMonth').val('');
    $('#txtDeliveryFrom').val('');
    $('#txtDeliveryTo').val('');
    $('#dsScheduleMonthlyCol').hide();
    $('#dsSchedulePeriodFromCol').hide();
    $('#dsSchedulePeriodToCol').hide();
    clearItemFields();
    if ($('#ddlPendingOrderNo').data('select2')) {
        $('#ddlPendingOrderNo').val('').trigger('change.select2');
    }
}

function bindOrderDropdown(list) {
    G_PendingOrders = asList(list);
    var $ddl = $('#ddlPendingOrderNo');
    if ($ddl.data('select2')) $ddl.select2('destroy');
    $ddl.empty().append('<option value="">-- Select pending order --</option>');
    var seen = {};
    G_PendingOrders.forEach(function (item) {
        var code = String(pickField(item, [
            'Code', 'BuyerPOMaster_Code', 'BuyerpoMaster_Code', 'BuyerPoMaster_Code',
            'PurchaseOrderMaster_Code'
        ], ''));
        var orderNo = trim(pickField(item, ['Desp', 'OrderNo', 'PONo', 'Order No'], ''));
        var rowKey = orderNo || code;
        if (!rowKey || seen[rowKey]) return;
        seen[rowKey] = true;
        var customerCode = String(pickField(item, ['CustomerMaster_Code', 'CustomerMaster Code'], ''));
        var vendorCode = String(pickField(item, ['VendorMaster_Code'], ''));
        var $opt = $('<option>', { value: orderNo || code, text: orderNo || code });
        $opt.attr('data-master-code', code);
        if (customerCode && customerCode !== '0') {
            $opt.attr('data-customer-code', customerCode);
        }
        if (vendorCode && vendorCode !== '0') {
            $opt.attr('data-vendor-code', vendorCode);
        }
        var dateFields = G_ScheduleMode === 'PO'
            ? ['PODate', 'PODate', 'OrderDate']
            : ['OrderDate', 'buyerpodate', 'Order Date'];
        var orderDate = toIsoDateOnly(pickField(item, dateFields, ''));
        if (orderDate) {
            $opt.attr('data-order-date', orderDate);
        }
        if (G_ScheduleMode === 'BUYER') {
            var buyerPoNo = trim(pickField(item, ['BuyerPONo', 'BuyerPONo'], ''));
            var buyerPoDate = toIsoDateOnly(pickField(item, ['BuyerPODate', 'buyerpodate'], ''));
            if (buyerPoNo) $opt.attr('data-buyer-po-no', buyerPoNo);
            if (buyerPoDate) $opt.attr('data-buyer-po-date', buyerPoDate);
        }
        $ddl.append($opt);
    });
    $ddl.select2({ width: '100%' });
    if (G_LoadingEntryDetail && G_PendingOrderRestore) {
        applySavedOrderToDropdown(G_PendingOrderRestore.orderNo, G_PendingOrderRestore.masterCode);
    }
}

function normalizeBuyerLines(response) {
    return asList(response).map(function (row) {
        var itemName = pickField(row, [
            'ItemName', 'Item Name', 'Product', 'Item Desp', 'ITEM NAME', 'Item', 'Order Item Name'
        ], '');
        var itemCode = pickField(row, ['ItemCode', 'Item Code', 'SizeDesp', 'SIZE DESP'], '');
        if (!trim(itemCode)) itemCode = resolveItemCodeFromRow(row, itemName);
        return {
            detailCode: pickField(row, ['BuyerPODetail_Code', 'BuyerPoDetail_Code', 'BuyerpoDetail_Code', 'Code'], '0'),
            masterCode: pickField(row, ['BuyerPOMaster_Code', 'BuyerPoMaster_Code', 'BuyerpoMaster_Code'], $('#hfMasterCode').val()),
            itemCode: itemCode,
            itemName: itemName,
            uom: pickField(row, ['UOM', 'Uom'], ''),
            qtyDecimals: parseInt(pickField(row, ['OrderUOMDecimalPoints'], '0'), 10) || 0,
            rate: pickField(row, ['Rate', 'Gross Rate', 'Basic Rate', 'Price', 'Order Rate'], '0'),
            rateUnit: trim(pickField(row, ['RateUnit', 'Rate Unit'], '')),
            raw: row
        };
    });
}

function nonEmptyList(response) {
    var list = asList(response);
    return list.length ? list : null;
}

function tryBuyerOrderLinesApi(callFn) {
    return callFn().then(function (res) {
        var list = nonEmptyList(res);
        if (!list) return Promise.reject(new Error('empty'));
        return list;
    });
}

/**
 * Pending buyer PO orders from USP_WebAPI_DeliverySchedule @Mode = GET_PENDING_BUYER_ORDERS
 * (VW_TMPT_BuyerPO where Status <> 'C').
 */
function fetchPendingBuyerOrders() {
    var clientCode = parseInt($('#ddlClient').val(), 10) || 0;
  return DeliveryScheduleService.GetPendingBuyerOrders(clientCode, SILENT_API).then(function (response) {
        var list = asList(response).map(function (row) {
            return {
                Code: pickField(row, ['BuyerPOMaster_Code', 'BuyerpoMaster_Code', 'Code'], ''),
                Desp: pickField(row, ['Desp', 'OrderNo', 'Order No'], ''),
                OrderNo: pickField(row, ['OrderNo', 'Desp'], ''),
                CustomerMaster_Code: pickField(row, ['CustomerMaster_Code', 'CustomerMaster Code'], ''),
                OrderDate: toIsoDateOnly(pickField(row, ['OrderDate', 'Order Date'], '')),
                BuyerPONo: trim(pickField(row, ['BuyerPONo', 'BuyerPONo'], '')),
                BuyerPODate: toIsoDateOnly(pickField(row, ['BuyerPODate', 'buyerpodate'], ''))
            };
        }).filter(function (row) {
            return trim(row.Desp) !== '';
        });
        if (list.length) return list;
        return Promise.reject(new Error('empty'));
    });
}

function loadBuyerClients() {
    if (G_ScheduleMode !== 'BUYER') return Promise.resolve();
    return DeliveryScheduleService.GetPendingBuyerClients(SILENT_API).then(function (response) {
        var $ddl = $('#ddlClient');
        if ($ddl.data('select2')) $ddl.select2('destroy');
        $ddl.empty().append('<option value="">-- Select client --</option>');
        asList(response).forEach(function (row) {
            var code = pickField(row, ['CustomerMaster_Code', 'Code'], '');
            var desp = pickField(row, ['Desp', 'AccountDesp', 'Account Name'], '');
            if (!code || code === '0') return;
            $ddl.append($('<option>', { value: String(code), text: desp || String(code) }));
        });
        $ddl.select2({ width: '100%' });
    }).catch(function () {
        toastr.error('Failed to load clients with pending orders.');
    });
}

function loadQtyColumnConfig() {
    if (isPoStoreSchedule()) return Promise.resolve();
    return DeliveryScheduleService.GetQtyGridDisplayParams(SILENT_API).then(function (res) {
        var row = asList(res)[0] || {};
        var mtrs = String(pickField(row, ['QtyMTRSApplicable'], 'N')).toUpperCase() === 'Y';
        var kgMm = String(pickField(row, ['ShowMTAsKGAndMTRSasMMinInvoice'], 'N')).toUpperCase() === 'Y';
        G_DsQtyGridGlobals = { loaded: true, showMtrs: mtrs, showKgMm: kgMm };
    }).catch(function () {
        G_DsQtyGridGlobals = { loaded: true, showMtrs: true, showKgMm: false };
    });
}

function loadUomMasterDropdownData() {
    if (!isPoStoreSchedule()) return Promise.resolve();
    if (G_UomMasterList.length) return Promise.resolve();
    return DeliveryScheduleService.GetUOMMasterList(SILENT_API).then(function (res) {
        G_UomMasterList = asList(res);
    }).catch(function () {
        G_UomMasterList = [];
        toastr.warning('Unable to load UOM list.');
    });
}

function uomCodeFromLine(line, field) {
    if (line && line[field] != null && String(line[field]).trim() !== '') {
        return String(line[field]).trim();
    }
    var raw = line && line.raw;
    if (!raw) return '';
    return trim(pickField(raw, ['UOMMaster_Code', 'UomMaster_Code'], ''));
}

function uomDecimalsForCode(code) {
    var c = String(code == null ? '' : code).trim();
    if (!c || c === '0') return 0;
    for (var i = 0; i < G_UomMasterList.length; i++) {
        var u = G_UomMasterList[i];
        if (String(pickField(u, ['Code', 'UOMMaster_Code'], '')) === c) {
            return parseInt(pickField(u, ['DecimalPoints'], '0'), 10) || 0;
        }
    }
    return 0;
}

function poStoreQtyMaxLen(decimals) {
    var d = parseInt(decimals, 10);
    if (isNaN(d) || d < 0) d = 0;
    return d > 0 ? DS_QTY_MAX_INTEGER_DIGITS + 1 + d : DS_QTY_MAX_INTEGER_DIGITS;
}

function makeUomSelect(cssClass, selectedCode) {
    var $s = $('<select class="form-select form-select-sm ' + cssClass + '"><option value="">--</option></select>');
    G_UomMasterList.forEach(function (u) {
        var code = pickField(u, ['Code', 'UOMMaster_Code'], '');
        var text = pickField(u, ['UOM', 'Uom'], '');
        if (!code || code === '0') return;
        $s.append($('<option>', { value: String(code), text: text || String(code) }));
    });
    if (selectedCode) $s.val(String(selectedCode));
    return $s;
}

function replacePoStoreQtyInput($tr, inputClass, decimals, label) {
    var $cell = $tr.find('.' + inputClass).closest('td');
    if (!$cell.length) return null;
    var prev = $tr.find('.' + inputClass).val();
    var $q = makeQtyInput(inputClass, decimals, poStoreQtyMaxLen(decimals));
    attachQtyInputHandlers($q, $tr, decimals, label);
    $cell.empty().append($q);
    if (prev != null && trim(prev) !== '') $q.val(prev);
    return $q;
}

function syncPoStoreLineFromRow($tr, idx) {
    var line = G_OrderLines[idx];
    if (!line) return;
    var poCode = trim($tr.find('.ds-uom-pouom').val());
    if (poCode) line.poUomCode = poCode;
}

function onPoStorePoUomChange($tr, idx) {
    syncPoStoreLineFromRow($tr, idx);
    var line = G_OrderLines[idx];
    if (!line) return;
    var dec = uomDecimalsForCode(line.poUomCode);
    line.poUomDecimals = dec;
    replacePoStoreQtyInput($tr, 'ds-qty-poqty', dec, 'POQty');
    recalcItemGridAmounts();
    if (G_EntryMode === 'view') return;
    var txCode = parseInt(line.detailCode, 10) || 0;
    var uomCode = parseInt(line.poUomCode, 10) || 0;
    if (txCode <= 0 || uomCode <= 0) return;
    DeliveryScheduleService.UpdatePoTransactionUom(txCode, uomCode, SILENT_API).then(function (res) {
        if (String(pickField(res, ['Status', 'status'], 'N')).toUpperCase() !== 'Y') {
            toastr.warning(pickField(res, ['Msg', 'msg'], 'Unable to update PO UOM.'));
        }
    }).catch(function () {
        toastr.warning('Unable to update PO line UOM. Deploy UPDATE_PO_TRANSACTION_UOM in USP_WebAPI_DeliverySchedule.');
    });
}

function mapPoStoreLineFromApiRow(row) {
    var poUomCode = pickField(row, ['UOMMaster_Code', 'UomMaster_Code'], '');
    var itemUomCode = pickField(row, ['ItemUOMMaster_Code', 'ItemMaster_UOMMaster_Code'], '');
    var itemUomText = trim(pickField(row, ['UOMItem', 'UOM Item'], ''));
    if (!itemUomText) itemUomText = trim(pickField(row, ['UOM', 'Uom'], ''));
    var itemDec = parseInt(pickField(row, ['ItemUOMDecimalPoints'], ''), 10);
    if (isNaN(itemDec)) itemDec = uomDecimalsForCode(itemUomCode);
    var poDec = parseInt(pickField(row, ['OrderUOMDecimalPoints'], ''), 10);
    if (isNaN(poDec)) poDec = uomDecimalsForCode(poUomCode);
    return {
        itemUomText: itemUomText,
        itemUomCode: itemUomCode,
        itemUomDecimals: itemDec,
        poUomCode: poUomCode,
        poUomDecimals: poDec
    };
}

function bindPoStoreItemGrid(lines) {
    G_OrderLines = lines || [];
    applyItemGridHeader();
    var $tb = $('#tbodyDsItems');
    $tb.empty();
    if (!G_OrderLines.length) {
        $tb.html(itemGridPlaceholder('No items found for this order.'));
        return;
    }
    var firstMaster = parseInt(G_OrderLines[0].masterCode, 10) || 0;
    if (firstMaster > 0) $('#hfMasterCode').val(String(firstMaster));

    G_OrderLines.forEach(function (line, idx) {
        var $tr = $('<tr>').attr('data-idx', String(idx));
        var poUomCode = uomCodeFromLine(line, 'poUomCode') || line.itemUomCode || '';
        if (!line.poUomCode) line.poUomCode = poUomCode;
        var storeDec = parseInt(line.itemUomDecimals, 10);
        if (isNaN(storeDec)) storeDec = uomDecimalsForCode(line.itemUomCode);
        line.itemUomDecimals = storeDec;
        var poDec = parseInt(line.poUomDecimals, 10);
        if (isNaN(poDec)) poDec = uomDecimalsForCode(poUomCode);
        line.poUomDecimals = poDec;
        var unitLabel = trim(line.itemUomText) || '—';
        $tr.append($('<td class="text-center">').text(idx + 1));
        $tr.append($('<td>').text(trim(line.itemCode) || '—'));
        $tr.append($('<td>').text(line.itemName || ''));
        $tr.append($('<td class="text-center ds-unit-item">').text(unitLabel));
        var $qStore = makeQtyInput('ds-qty-store', storeDec, poStoreQtyMaxLen(storeDec));
        attachQtyInputHandlers($qStore, $tr, storeDec, 'Qty(Store)');
        $tr.append($('<td class="text-end">').append($qStore));
        var $poUom = makeUomSelect('ds-uom-pouom', poUomCode);
        $poUom.on('change', function () { onPoStorePoUomChange($tr, idx); });
        $tr.append($('<td class="text-center">').append($poUom));
        var $qPo = makeQtyInput('ds-qty-poqty', poDec, poStoreQtyMaxLen(poDec));
        attachQtyInputHandlers($qPo, $tr, poDec, 'POQty');
        $tr.append($('<td class="text-end">').append($qPo));
        $tr.append($('<td class="text-end">').text(formatNum(line.rate, 2)));
        $tr.append($('<td class="text-end ds-amt">').text(''));
        $tb.append($tr);
    });
    recalcItemGridAmounts();
}

function loadStockUnitFlag() {
    if (isPoStoreSchedule()) {
        return loadUomMasterDropdownData().then(function () {
            applyItemGridHeader();
        });
    }
    return DeliveryScheduleService.GetMaintainStockInSingleUnit(SILENT_API).then(function (res) {
        G_MaintainStockInSingleUnit = pickField(res, ['MaintainStockInSingleUnit'], 'N');
    }).catch(function () {
        G_MaintainStockInSingleUnit = 'N';
    }).then(function () {
        return loadQtyColumnConfig();
    }).then(function () {
        applyItemGridHeader(G_OrderLines);
    });
}

function fetchBuyerOrderLines(orderNo) {
    var on = trim(orderNo);
    if (!on) return Promise.reject(new Error('empty'));
    return tryBuyerOrderLinesApi(function () {
        return DeliveryScheduleService.GetBuyerPOOrderLines(on, SILENT_API);
    });
}

function normalizePoLines(response) {
    return asList(response).map(function (row) {
        var itemName = pickField(row, [
            'ItemName', 'Item Name', 'Product', 'GoodDescription', 'Good Desp',
            'ITEM NAME', 'Item', 'Description'
        ], '');
        var itemCode = pickField(row, ['ItemCode', 'Item Code', 'SizeDesp'], '');
        if (!trim(itemCode)) itemCode = resolveItemCodeFromRow(row, itemName);
        var storeFields = mapPoStoreLineFromApiRow(row);
        return {
            detailCode: pickField(row, ['PurchaseOrderTransaction_Code', 'Code'], '0'),
            masterCode: pickField(row, ['PurchaseOrderMaster_Code'], $('#hfMasterCode').val()),
            itemCode: itemCode,
            itemName: itemName,
            uom: pickField(row, ['UOM', 'Uom'], ''),
            qtyDecimals: parseInt(pickField(row, ['OrderUOMDecimalPoints'], '0'), 10) || 0,
            rate: pickField(row, ['Rate', 'Gross Rate', 'Basic Rate', 'Price'], '0'),
            rateUnit: trim(pickField(row, ['RateUnit', 'Rate Unit'], '')),
            itemUomText: storeFields.itemUomText,
            itemUomCode: storeFields.itemUomCode,
            itemUomDecimals: storeFields.itemUomDecimals,
            poUomCode: storeFields.poUomCode,
            poUomDecimals: storeFields.poUomDecimals,
            raw: row
        };
    });
}

function clearMonthlyGridFooter() {
    $('#tfootDsItems').empty().hide();
}

function renderMonthlyGridFooter() {
    var $foot = $('#tfootDsItems');
    $foot.empty();
    if (!isPorMonthlyWeekGrid() && !isPoStoreMonthlyWeekGrid()) {
        $foot.hide();
        return;
    }
    var $tr = $('<tr class="ds-monthly-total-row">');
    $tr.append('<td colspan="4" class="text-end">Total :</td>');
    if (isPoStoreMonthlyWeekGrid()) {
        G_PoMonthWeeks.forEach(function (w) {
            $tr.append('<td class="text-end ds-foot-store-week" data-week-no="' + w.weekNo + '"></td>');
        });
        $tr.append('<td></td>');
        G_PoMonthWeeks.forEach(function (w) {
            $tr.append('<td class="text-end ds-foot-po-week" data-week-no="' + w.weekNo + '"></td>');
        });
        $tr.append('<td class="text-end ds-foot-row-total"></td><td></td><td class="text-end ds-foot-amt"></td>');
    } else {
        G_PoMonthWeeks.forEach(function (w) {
            $tr.append('<td class="text-end ds-foot-week" data-week-no="' + w.weekNo + '"></td>');
        });
        $tr.append('<td class="text-end ds-foot-row-total"></td><td></td><td class="text-end ds-foot-amt"></td>');
    }
    $foot.append($tr).show();
}

function porMonthlyQtyDecimals(line) {
    var rowCfg = getLineQtyColConfig(line);
    return rowCfg.showPc && !rowCfg.showMt ? DS_QTY_PC_DECIMALS : DS_QTY_MT_DECIMALS;
}

function recalcItemGridAmounts() {
    if (!isPorMonthlyWeekGrid() && !isPoStoreMonthlyWeekGrid()) {
        clearMonthlyGridFooter();
        $('#tbodyDsItems tr[data-idx]').each(function () {
            var idx = parseInt($(this).attr('data-idx'), 10);
            var line = G_OrderLines[idx];
            var amt = rowAmountForGrid($(this), line);
            $(this).find('.ds-amt').text(amt > 0 ? formatNum(amt, 2) : '');
        });
        return;
    }

    renderMonthlyGridFooter();
    var $foot = $('#tfootDsItems');
    var weekTotals = {};
    var storeWeekTotals = {};
    var poWeekTotals = {};
    G_PoMonthWeeks.forEach(function (w) {
        weekTotals[w.weekNo] = 0;
        storeWeekTotals[w.weekNo] = 0;
        poWeekTotals[w.weekNo] = 0;
    });
    var grandRowQty = 0;
    var grandAmt = 0;

    $('#tbodyDsItems tr[data-idx]').each(function () {
        var idx = parseInt($(this).attr('data-idx'), 10);
        var line = G_OrderLines[idx];
        var $row = $(this);
        var amt = rowAmountForGrid($row, line);
        grandAmt += amt;
        $row.find('.ds-amt').text(amt > 0 ? formatNum(amt, 2) : '');

        if (isPorMonthlyWeekGrid()) {
            var dec = porMonthlyQtyDecimals(line);
            var rowSum = 0;
            $row.find('.ds-week-qty').each(function () {
                var q = parseNum($(this).val());
                var wk = parseInt($(this).attr('data-week-no'), 10) || 0;
                if (wk > 0) weekTotals[wk] = (weekTotals[wk] || 0) + q;
                rowSum += q;
            });
            grandRowQty += rowSum;
            $row.find('.ds-row-total-qty').text(rowSum > 0 ? formatNum(rowSum, dec) : '');
        } else if (isPoStoreMonthlyWeekGrid()) {
            var sDec = parseInt(line.itemUomDecimals, 10);
            if (isNaN(sDec)) sDec = 0;
            var pDec = parseInt(line.poUomDecimals, 10);
            if (isNaN(pDec)) pDec = 0;
            var rowPoSum = 0;
            $row.find('.ds-week-qty-store').each(function () {
                var q = parseNum($(this).val());
                var wk = parseInt($(this).attr('data-week-no'), 10) || 0;
                if (wk > 0) storeWeekTotals[wk] = (storeWeekTotals[wk] || 0) + q;
            });
            $row.find('.ds-week-poqty').each(function () {
                var q = parseNum($(this).val());
                var wk = parseInt($(this).attr('data-week-no'), 10) || 0;
                if (wk > 0) poWeekTotals[wk] = (poWeekTotals[wk] || 0) + q;
                rowPoSum += q;
            });
            grandRowQty += rowPoSum;
            $row.find('.ds-row-total-qty').text(rowPoSum > 0 ? formatNum(rowPoSum, pDec) : '');
        }
    });

    if (isPoStoreMonthlyWeekGrid()) {
        G_PoMonthWeeks.forEach(function (w) {
            var sv = storeWeekTotals[w.weekNo] || 0;
            var pv = poWeekTotals[w.weekNo] || 0;
            $foot.find('.ds-foot-store-week[data-week-no="' + w.weekNo + '"]')
                .text(sv > 0 ? formatNum(sv, 3) : '');
            $foot.find('.ds-foot-po-week[data-week-no="' + w.weekNo + '"]')
                .text(pv > 0 ? formatNum(pv, 0) : '');
        });
    } else {
        G_PoMonthWeeks.forEach(function (w) {
            var tv = weekTotals[w.weekNo] || 0;
            $foot.find('.ds-foot-week[data-week-no="' + w.weekNo + '"]')
                .text(tv > 0 ? formatNum(tv, 0) : '');
        });
    }
    $foot.find('.ds-foot-row-total').text(grandRowQty > 0 ? formatNum(grandRowQty, 0) : '');
    $foot.find('.ds-foot-amt').text(grandAmt > 0 ? formatNum(grandAmt, 2) : '');
}

function bindPoMonthlyWeekItemGrid(lines) {
    G_OrderLines = lines || [];
    applyItemGridHeader(G_OrderLines);
    var $tb = $('#tbodyDsItems');
    $tb.empty();
    if (!G_OrderLines.length) {
        $tb.html(itemGridPlaceholder('No items found for this order.'));
        return;
    }
    var firstMaster = parseInt(G_OrderLines[0].masterCode, 10) || 0;
    if (firstMaster > 0) $('#hfMasterCode').val(String(firstMaster));

    G_OrderLines.forEach(function (line, idx) {
        var $tr = $('<tr>').attr('data-idx', String(idx));
        $tr.append($('<td class="text-center">').text(idx + 1));
        $tr.append($('<td>').text(trim(line.itemCode) || '—'));
        $tr.append($('<td>').text(line.itemName || ''));
        $tr.append($('<td class="text-center ds-rate-unit">').text(trim(line.rateUnit) || '—'));
        var rowCfg = getLineQtyColConfig(line);
        var dec = rowCfg.showPc && !rowCfg.showMt ? DS_QTY_PC_DECIMALS : DS_QTY_MT_DECIMALS;
        G_PoMonthWeeks.forEach(function (w) {
            var $cell = $('<td class="text-end">');
            if (rowCfg.showMt || rowCfg.showPc) {
                var $q = makeQtyInput('ds-week-qty', dec, DS_QTY_MAX_INTEGER_DIGITS + 1 + dec)
                    .attr('data-week-no', String(w.weekNo));
                attachQtyInputHandlers($q, $tr, dec, poWeekQtyColumnLabel(w.weekNo));
                $cell.append($q);
            } else {
                $cell.html('<span class="text-muted">—</span>');
            }
            $tr.append($cell);
        });
        $tr.append($('<td class="text-end ds-row-total-qty">').text(''));
        $tr.append($('<td class="text-end">').text(formatNum(line.rate, 2)));
        $tr.append($('<td class="text-end ds-amt">').text(''));
        $tb.append($tr);
    });
    recalcItemGridAmounts();
}

function bindPoStoreMonthlyWeekItemGrid(lines) {
    G_OrderLines = lines || [];
    applyItemGridHeader(G_OrderLines);
    var $tb = $('#tbodyDsItems');
    $tb.empty();
    if (!G_OrderLines.length) {
        $tb.html(itemGridPlaceholder('No items found for this order.'));
        return;
    }
    var firstMaster = parseInt(G_OrderLines[0].masterCode, 10) || 0;
    if (firstMaster > 0) $('#hfMasterCode').val(String(firstMaster));

    G_OrderLines.forEach(function (line, idx) {
        var $tr = $('<tr>').attr('data-idx', String(idx));
        var poUomCode = uomCodeFromLine(line, 'poUomCode') || line.itemUomCode || '';
        if (!line.poUomCode) line.poUomCode = poUomCode;
        var storeDec = parseInt(line.itemUomDecimals, 10);
        if (isNaN(storeDec)) storeDec = uomDecimalsForCode(line.itemUomCode);
        line.itemUomDecimals = storeDec;
        var poDec = parseInt(line.poUomDecimals, 10);
        if (isNaN(poDec)) poDec = uomDecimalsForCode(poUomCode);
        line.poUomDecimals = poDec;
        var unitLabel = trim(line.itemUomText) || '—';

        $tr.append($('<td class="text-center">').text(idx + 1));
        $tr.append($('<td>').text(trim(line.itemCode) || '—'));
        $tr.append($('<td>').text(line.itemName || ''));
        $tr.append($('<td class="text-center ds-unit-item">').text(unitLabel));

        G_PoMonthWeeks.forEach(function (w) {
            var $cell = $('<td class="text-end">');
            var $q = makeQtyInput('ds-week-qty-store', storeDec, poStoreQtyMaxLen(storeDec))
                .attr('data-week-no', String(w.weekNo));
            attachQtyInputHandlers($q, $tr, storeDec, poWeekStoreQtyColumnLabel(w.weekNo));
            $cell.append($q);
            $tr.append($cell);
        });

        var $poUom = makeUomSelect('ds-uom-pouom', poUomCode);
        $poUom.on('change', function () { onPoStorePoUomChange($tr, idx); });
        $tr.append($('<td class="text-center">').append($poUom));

        G_PoMonthWeeks.forEach(function (w) {
            var $cell = $('<td class="text-end">');
            var $q = makeQtyInput('ds-week-poqty', poDec, poStoreQtyMaxLen(poDec))
                .attr('data-week-no', String(w.weekNo));
            attachQtyInputHandlers($q, $tr, poDec, poWeekPoQtyColumnLabel(w.weekNo));
            $cell.append($q);
            $tr.append($cell);
        });

        $tr.append($('<td class="text-end ds-row-total-qty">').text(''));
        $tr.append($('<td class="text-end">').text(formatNum(line.rate, 2)));
        $tr.append($('<td class="text-end ds-amt">').text(''));
        $tb.append($tr);
    });
    recalcItemGridAmounts();
}

function bindItemGrid(lines) {
    if (isPoStoreMonthlyWeekGrid()) {
        bindPoStoreMonthlyWeekItemGrid(lines);
        return;
    }
    if (isPoStoreSchedule()) {
        bindPoStoreItemGrid(lines);
        return;
    }
    if (isPorMonthlyWeekGrid()) {
        bindPoMonthlyWeekItemGrid(lines);
        return;
    }
    G_OrderLines = lines || [];
    applyItemGridHeader(G_OrderLines);
    var $tb = $('#tbodyDsItems');
    $tb.empty();
    if (!G_OrderLines.length) {
        $tb.html(itemGridPlaceholder('No items found for this order.'));
        return;
    }
    var firstMaster = parseInt(G_OrderLines[0].masterCode, 10) || 0;
    if (firstMaster > 0) $('#hfMasterCode').val(String(firstMaster));

    G_OrderLines.forEach(function (line, idx) {
        var $tr = $('<tr>').attr('data-idx', String(idx));
        var dec = qtyDecimalsForLine(line);
        $tr.append($('<td class="text-center">').text(idx + 1));
        $tr.append($('<td>').text(trim(line.itemCode) || '—'));
        $tr.append($('<td>').text(line.itemName || ''));
        if (!isStockSingleUnit()) {
            var rowCfg = getLineQtyColConfig(line);
            var hdrCfg = computeHeaderQtyFlags(G_OrderLines);
            if (isThreeQtyGrid()) {
                $tr.append($('<td class="text-center ds-rate-unit">').text(trim(line.rateUnit) || '—'));
            }
            if (hdrCfg.showMt) {
                var $cellMt = $('<td class="text-end ds-col-mt">');
                if (rowCfg.showMt) {
                    var $qMt = makeQtyInput('ds-qty-mt', DS_QTY_MT_DECIMALS, DS_QTY_MAX_INTEGER_DIGITS + 1 + DS_QTY_MT_DECIMALS);
                    attachQtyInputHandlers($qMt, $tr, DS_QTY_MT_DECIMALS, rowCfg.labelMt);
                    $cellMt.append($qMt);
                } else {
                    $cellMt.html('<span class="text-muted">—</span>');
                }
                $tr.append($cellMt);
            }
            if (hdrCfg.showPc) {
                var $cellPc = $('<td class="text-end ds-col-pc">');
                if (rowCfg.showPc) {
                    var $qPc = makeQtyInput('ds-qty-pc', DS_QTY_PC_DECIMALS, DS_QTY_MAX_INTEGER_DIGITS);
                    attachQtyInputHandlers($qPc, $tr, DS_QTY_PC_DECIMALS, rowCfg.labelPc);
                    $cellPc.append($qPc);
                } else {
                    $cellPc.html('<span class="text-muted">—</span>');
                }
                $tr.append($cellPc);
            }
            if (hdrCfg.showMtrs) {
                var $cellMrs = $('<td class="text-end ds-col-mtrs">');
                if (rowCfg.showMtrs) {
                    var $qMrs = makeQtyInput('ds-qty-mtrs', DS_QTY_MTRS_DECIMALS, DS_QTY_MAX_INTEGER_DIGITS + 1 + DS_QTY_MTRS_DECIMALS);
                    attachQtyInputHandlers($qMrs, $tr, DS_QTY_MTRS_DECIMALS, rowCfg.labelMr);
                    $cellMrs.append($qMrs);
                } else {
                    $cellMrs.html('<span class="text-muted">—</span>');
                }
                $tr.append($cellMrs);
            }
        } else {
            var $qty = makeQtyInput('ds-qty', dec);
            attachQtyInputHandlers($qty, $tr, dec);
            $tr.append($('<td class="text-end">').append($qty));
            $tr.append($('<td class="text-end">').text(trim(line.uom) || '—'));
        }
        $tr.append($('<td class="text-end">').text(formatNum(line.rate, 2)));
        $tr.append($('<td class="text-end ds-amt">').text(''));
        $tb.append($tr);
    });
    recalcItemGridAmounts();
}

function bindItemGridWithValues(lines) {
    bindItemGrid(lines);
    G_OrderLines.forEach(function (line, idx) {
        var $tr = $('#tbodyDsItems tr[data-idx="' + idx + '"]');
        if (!$tr.length) return;
        if (isPoStoreMonthlyWeekGrid()) {
            var sDecW = parseInt(line.itemUomDecimals, 10);
            if (isNaN(sDecW)) sDecW = 0;
            var pDecW = parseInt(line.poUomDecimals, 10);
            if (isNaN(pDecW)) pDecW = uomDecimalsForCode(line.poUomCode);
            if (line.weekStoreQtys) {
                $tr.find('.ds-week-qty-store').each(function () {
                    var wk = String($(this).attr('data-week-no') || '');
                    if (line.weekStoreQtys[wk] != null) {
                        $(this).val(formatNum(line.weekStoreQtys[wk], sDecW));
                    }
                });
            }
            if (line.weekPoQtys) {
                $tr.find('.ds-week-poqty').each(function () {
                    var wk = String($(this).attr('data-week-no') || '');
                    if (line.weekPoQtys[wk] != null) {
                        $(this).val(formatNum(line.weekPoQtys[wk], pDecW));
                    }
                });
            }
            if (line.poUomCode) $tr.find('.ds-uom-pouom').val(String(line.poUomCode));
        } else if (isPoStoreSchedule()) {
            var sDec = parseInt(line.itemUomDecimals, 10);
            if (isNaN(sDec)) sDec = 0;
            var pDec = parseInt(line.poUomDecimals, 10);
            if (isNaN(pDec)) pDec = uomDecimalsForCode(line.poUomCode);
            if (line.qtyMT != null) $tr.find('.ds-qty-store').val(formatNum(line.qtyMT, sDec));
            if (line.qtyMTRS != null) $tr.find('.ds-qty-poqty').val(formatNum(line.qtyMTRS, pDec));
            if (line.poUomCode) $tr.find('.ds-uom-pouom').val(String(line.poUomCode));
        } else if (isPorMonthlyWeekGrid() && line.weekQtys) {
            $tr.find('.ds-week-qty').each(function () {
                var wk = String($(this).attr('data-week-no') || '');
                if (line.weekQtys[wk] != null) {
                    var rowCfg = getLineQtyColConfig(line);
                    var dec = rowCfg.showPc && !rowCfg.showMt ? DS_QTY_PC_DECIMALS : DS_QTY_MT_DECIMALS;
                    $(this).val(formatNum(line.weekQtys[wk], dec));
                }
            });
        } else if (!isStockSingleUnit()) {
            if (line.qtyMT != null) $tr.find('.ds-qty-mt').val(formatNum(line.qtyMT, DS_QTY_MT_DECIMALS));
            if (line.qtyPc != null) $tr.find('.ds-qty-pc').val(formatNum(line.qtyPc, DS_QTY_PC_DECIMALS));
            if (line.qtyMTRS != null) $tr.find('.ds-qty-mtrs').val(formatNum(line.qtyMTRS, DS_QTY_MTRS_DECIMALS));
        } else if (line.qtyMTRS != null) {
            $tr.find('.ds-qty').val(formatNum(line.qtyMTRS, qtyDecimalsForLine(line)));
        }
    });
    recalcItemGridAmounts();
}

function normalizeDetailLinesFromApi(rows) {
    return asList(rows).map(function (row) {
        var itemName = pickField(row, ['ItemName', 'Item Name'], '');
        var storeFields = isPoStoreSchedule() ? mapPoStoreLineFromApiRow(row) : null;
        var line = {
            detailCode: pickField(row, ['BuyerPODetail_Code', 'PurchaseOrderTransaction_Code', 'Code'], '0'),
            masterCode: pickField(row, ['BuyerPOMaster_Code', 'PurchaseOrderMaster_Code'], '0'),
            itemCode: pickField(row, ['ItemCode', 'SizeDesp'], ''),
            itemName: itemName,
            uom: pickField(row, ['UOM'], ''),
            qtyDecimals: parseInt(pickField(row, ['OrderUOMDecimalPoints'], '0'), 10) || 0,
            rate: pickField(row, ['Rate'], '0'),
            rateUnit: trim(pickField(row, ['RateUnit', 'Rate Unit'], '')),
            qtyPc: parseNum(pickField(row, ['QtyPc'], '0')),
            qtyMT: parseNum(pickField(row, ['QtyMT'], '0')),
            qtyMTRS: parseNum(pickField(row, ['QtyMTRS'], '0'))
        };
        if (storeFields) {
            line.itemUomText = storeFields.itemUomText;
            line.itemUomCode = storeFields.itemUomCode;
            line.itemUomDecimals = storeFields.itemUomDecimals;
            line.poUomCode = storeFields.poUomCode;
            line.poUomDecimals = storeFields.poUomDecimals;
        }
        return line;
    });
}

function loadBuyerOrderLines(orderNo) {
    Showloader();
    return fetchBuyerOrderLines(orderNo).then(function (response) {
        var lines = normalizeBuyerLines(response);
        if (!lines.length) {
            toastr.warning('No item lines found for this order.');
            clearItemFields();
            return;
        }
        if (G_ScheduleMode === 'BUYER' && lines.length && lines[0].raw) {
            var raw0 = lines[0].raw;
            var od = toIsoDateOnly(pickField(raw0, ['OrderDate', 'buyerpodate'], ''));
            if (od) setBuyerOrderDateDisplay(od);
            applyBuyerPoRefFromSources([raw0]);
        }
        bindItemGrid(lines);
    }).catch(function () {
        toastr.error('Unable to load buyer PO items. Deploy USP_WebAPI_DeliverySchedule (GET_BUYER_PO_ORDER_LINES) and restart Web API.');
        clearItemFields();
    }).finally(HideLoader);
}

function fetchPendingPoOrders() {
    var vendorCode = getSelectedVendorCode();
        return DeliveryScheduleService.GetPendingPoOrders(vendorCode, deliveryScheduleApiOtherParameter(), SILENT_API).then(function (response) {
        return asList(response).map(function (row) {
            var poDate = toIsoDateOnly(pickField(row, ['PODate', 'PODate', 'OrderDate'], ''));
            return {
                Code: pickField(row, ['PurchaseOrderMaster_Code', 'Code'], ''),
                Desp: pickField(row, ['PONo', 'OrderNo', 'Desp'], ''),
                OrderNo: pickField(row, ['PONo', 'OrderNo'], ''),
                VendorMaster_Code: pickField(row, ['VendorMaster_Code'], ''),
                PODate: poDate,
                OrderDate: poDate
            };
        }).filter(function (row) {
            return trim(row.Desp) !== '';
        });
    });
}

function loadPoVendors() {
    if (G_ScheduleMode !== 'PO') return Promise.resolve();
    return DeliveryScheduleService.GetPendingPoVendors(deliveryScheduleApiOtherParameter(), SILENT_API).then(function (response) {
        var $ddl = $('#ddlVendor');
        if ($ddl.data('select2')) $ddl.select2('destroy');
        $ddl.empty().append('<option value="">-- Select vendor --</option>');
        asList(response).forEach(function (row) {
            var code = pickField(row, ['VendorMaster_Code', 'Code'], '');
            var desp = pickField(row, ['Desp', 'AccountDesp', 'Account Name'], '');
            if (!code || code === '0') return;
            $ddl.append($('<option>', { value: String(code), text: desp || String(code) }));
        });
        $ddl.select2({ width: '100%' });
    }).catch(function () {
        toastr.error('Failed to load vendors. Deploy GET_PENDING_PO_VENDORS in USP_WebAPI_DeliverySchedule.');
    });
}

function loadPoOrderLines(masterCode) {
    Showloader();
    return DeliveryScheduleService.GetPoOrderLines(masterCode, deliveryScheduleApiOtherParameter(), SILENT_API).then(function (response) {
        var lines = normalizePoLines(response);
        if (!lines.length) {
            toastr.warning('No item lines found for this PO.');
            clearItemFields();
            return;
        }
        if (G_ScheduleMode === 'PO' && lines.length && lines[0].raw) {
            var pd = toIsoDateOnly(pickField(lines[0].raw, ['PODate', 'PODate', 'OrderDate'], ''));
            if (pd) setPoDateDisplay(pd);
        }
        return refreshPoMonthlyGridIfNeeded().then(function (weeks) {
            bindItemGrid(lines);
            if (poMonthlyWeekModeEligible() && (!weeks || !weeks.length)) {
                toastr.warning('Monthly schedule: week columns not loaded. Check GET_MONTH_WISE_WEEKS API.');
            }
        });
    }).catch(function () {
        toastr.error('Unable to load PO items. Deploy GET_PO_ORDER_LINES in USP_WebAPI_DeliverySchedule.');
        clearItemFields();
    }).finally(HideLoader);
}

function selectVendorForOrder($orderOption, silent) {
    if (G_ScheduleMode !== 'PO' || !$orderOption || !$orderOption.length) return;
    var vendorCode = trim($orderOption.attr('data-vendor-code'));
    if (!vendorCode || vendorCode === '0') return;
    var $ddl = $('#ddlVendor');
    if (!$ddl.find('option[value="' + vendorCode + '"]').length) return;
    if (String($ddl.val()) === vendorCode) return;
    if (silent) $ddl.data('ds-suppress-change', true);
    $ddl.val(vendorCode);
    if ($ddl.data('select2')) {
        $ddl.trigger('change.select2');
    } else {
        $ddl.trigger('change');
    }
}

function onVendorChange() {
    if (G_LoadingEntryDetail) return;
    if ($('#ddlVendor').data('ds-suppress-change')) {
        $('#ddlVendor').removeData('ds-suppress-change');
        return;
    }
    $('#ddlPendingOrderNo').val('');
    if ($('#ddlPendingOrderNo').data('select2')) {
        $('#ddlPendingOrderNo').val('').trigger('change.select2');
    }
    clearItemFields();
    loadPendingOrders();
}

function selectClientForOrder($orderOption, silent) {
    if (G_ScheduleMode !== 'BUYER' || !$orderOption || !$orderOption.length) return;
    var customerCode = trim($orderOption.attr('data-customer-code'));
    if (!customerCode || customerCode === '0') return;
    var $ddl = $('#ddlClient');
    if (!$ddl.find('option[value="' + customerCode + '"]').length) return;
    if (String($ddl.val()) === customerCode) return;
    if (silent) $ddl.data('ds-suppress-change', true);
    $ddl.val(customerCode);
    if ($ddl.data('select2')) {
        $ddl.trigger('change.select2');
    } else {
        $ddl.trigger('change');
    }
}

function onPendingOrderChange() {
    if (G_SuppressOrderChange) return;
    clearItemFields();
    var $sel = $('#ddlPendingOrderNo option:selected');
    var orderNo = trim($('#ddlPendingOrderNo').val());
    var masterCode = parseInt($sel.attr('data-master-code'), 10) || 0;
    $('#hfMasterCode').val(String(masterCode));
    if (G_ScheduleMode === 'BUYER') {
        if (!orderNo) {
            clearBuyerOrderDate();
        } else {
            selectClientForOrder($sel, true);
            var od = toIsoDateOnly($sel.attr('data-order-date'));
            var meta = findPendingOrderMeta(orderNo);
            if (!od && meta) od = toIsoDateOnly(meta.OrderDate);
            setBuyerOrderDateDisplay(od);
            applyBuyerPoRefFromSources([
                { BuyerPONo: $sel.attr('data-buyer-po-no'), BuyerPODate: $sel.attr('data-buyer-po-date') },
                meta
            ]);
        }
    }
    if (G_ScheduleMode === 'PO') {
        if (!orderNo) {
            clearPoDate();
        } else {
            selectVendorForOrder($sel, true);
            var pd = toIsoDateOnly($sel.attr('data-order-date'));
            if (!pd) {
                var poMeta = findPendingOrderMeta(orderNo);
                if (poMeta) pd = toIsoDateOnly(poMeta.PODate || poMeta.OrderDate);
            }
            setPoDateDisplay(pd);
        }
    }
    if (G_ScheduleMode === 'PO') {
        if (masterCode <= 0) return;
        loadPoOrderLines(masterCode);
        return;
    }
    if (!orderNo) return;
    loadBuyerOrderLines(orderNo);
}

function loadPendingOrders(options) {
    options = options || {};
    if (!options.quietLoader) Showloader();
    var promise;
    var promise = G_ScheduleMode === 'PO' ? fetchPendingPoOrders() : fetchPendingBuyerOrders();

    return promise.then(function (list) {
        list = asList(list);
        if (!list.length) {
            bindOrderDropdown([]);
            if (!G_LoadingEntryDetail) {
                var poEmpty = getSelectedVendorCode() > 0;
                toastr.warning(G_ScheduleMode === 'PO'
                    ? (poEmpty ? 'No purchase orders found for this vendor.' : 'No pending purchase orders found.')
                    : 'No pending orders found.');
            }
            return;
        }
        bindOrderDropdown(list);
    }).catch(function () {
        bindOrderDropdown([]);
        if (!G_LoadingEntryDetail) {
            var errMsg = G_ScheduleMode === 'PO'
                ? 'Failed to load PO orders. Deploy GET_PENDING_PO_ORDERS in USP_WebAPI_DeliverySchedule.'
                : 'Failed to load pending buyer PO orders. Deploy GET_PENDING_BUYER_ORDERS and restart Web API.';
            toastr.error(errMsg);
        }
    }).finally(function () {
        if (!options.quietLoader) HideLoader();
    });
}

function loadNextEntryNo() {
    if (G_EntryMode !== 'new') return Promise.resolve();
    return DeliveryScheduleService.GetNextEntryNo(deliveryScheduleApiOtherParameter(), SILENT_API).then(function (res) {
        G_PendingEntryNo = normalizeEntryNoFromResponse(res);
        setEntryNoAutoGeneratedDisplay();
    }).catch(function () {
        G_PendingEntryNo = '';
        setEntryNoAutoGeneratedDisplay();
    });
}

function getFinYear() {
    var fromEntry = trim(G_EntryFinYear);
    if (fromEntry) return fromEntry;
    try {
        if (typeof BizSolHelperFunction !== 'undefined' && typeof BizSolHelperFunction.getFinancialYear === 'function') {
            return BizSolHelperFunction.getFinancialYear() || '';
        }
    } catch (e) { /* ignore */ }
    return '';
}

function getListFinYear(entryNo) {
    var meta = findDsListMeta(entryNo);
    if (!meta) return '';
    if (meta.FinYear != null && trim(meta.FinYear) !== '') return trim(meta.FinYear);
    if (meta.raw) return trim(pickField(meta.raw, ['FinYear'], ''));
    return '';
}

function requireListFinYear(entryNo) {
    var fy = getListFinYear(entryNo);
    if (!fy) {
        toastr.error('FinYear is missing for this entry. Refresh the list and try again.');
        return '';
    }
    return fy;
}

function formatSaveApiError(err, fallback) {
    if (!err) return fallback;
    var xhr = err.xhr;
    if (xhr) {
        if (xhr.status === 404) {
            return 'Delivery Schedule API is not deployed (HTTP 404). Implement /api/DeliverySchedule/SavePurchaseOrderDeliverySchedule on the API server.';
        }
        if (xhr.status === 401 || xhr.status === 403) {
            return 'Save not authorized (HTTP ' + xhr.status + ').';
        }
        var body = xhr.responseText || '';
        if (body) {
            try {
                var json = JSON.parse(body);
                var msg = pickField(json, ['Msg', 'msg', 'Message', 'title'], '');
                if (msg) return msg;
            } catch (parseErr) { /* not JSON */ }
            if (body.length <= 300) return body;
        }
        return 'HTTP ' + xhr.status + ': ' + (err.message || fallback);
    }
    return err.message || fallback;
}

function buildSavePayloadForLine(line, qtyObj, weekOpts) {
    weekOpts = weekOpts || null;
    var userCode = 0;
    try {
        userCode = JSON.parse(sessionStorage.getItem('authKey') || '{}').UserMaster_Code || 0;
    } catch (e) { /* ignore */ }

    var masterCode = parseInt(line.masterCode, 10) || parseInt($('#hfMasterCode').val(), 10) || 0;
    var detailCode = parseInt(line.detailCode, 10) || 0;
    var rate = parseNum(line.rate);
    var billQty = primaryQtyForAmount(qtyObj, line);

    var weekNoVal = weekOpts ? (parseInt(weekOpts.weekNo, 10) || 0) : 0;
    var deliveryDates = getDeliveryDatesForSave();
    if (weekOpts && weekNoVal > 0) {
        var fromWk = toIsoDateOnly(weekOpts.from) || trim(weekOpts.from);
        var toWk = toIsoDateOnly(weekOpts.to) || trim(weekOpts.to);
        if (!fromWk || !toWk) {
            var resolved = poMonthWeekDeliveryDates(weekNoVal);
            fromWk = resolved.from;
            toWk = resolved.to;
        }
        deliveryDates = { from: fromWk, to: toWk };
    } else if (poMonthlyWeekModeEligible()) {
        deliveryDates = { from: null, to: null };
    }
    var payload = {
        EntryNo: getEntryNoForSave(),
        EntryDate: $('#txtEntryDate').val(),
        ScheduleType: $('#ddlScheduleType').val() || '',
        DeliveryFromDate: deliveryDates.from,
        DeliveryToDate: deliveryDates.to,
        WeekNo: weekNoVal,
        QtyPc: qtyObj.QtyPc,
        QtyMT: qtyObj.QtyMT,
        QtyMTRS: qtyObj.QtyMTRS,
        Rate: rate,
        Amount: billQty * rate,
        FinYear: getFinYear(),
        CreatedBy: userCode,
        UserMaster_Code: userCode
    };

    if (G_ScheduleMode === 'PO') {
        payload.PurchaseOrderMaster_Code = masterCode;
        payload.PurchaseOrderTransaction_Code = detailCode;
        if (isPoStoreSchedule()) {
            payload.UOMMaster_Code = parseInt(line.poUomCode, 10) || 0;
        }
    } else {
        payload.BuyerPOMaster_Code = masterCode;
        payload.BuyerPODetail_Code = detailCode;
        payload.BuyerPoMaster_Code = masterCode;
        payload.BuyerPoDetail_Code = detailCode;
    }
    return payload;
}

function collectSavePayloadsFromGrid() {
    var payloads = [];
    $('#tbodyDsItems tr[data-idx]').each(function () {
        var idx = parseInt($(this).attr('data-idx'), 10);
        var line = G_OrderLines[idx];
        if (!line) return;
        if (isPoStoreMonthlyWeekGrid()) {
            var $row = $(this);
            syncPoStoreLineFromRow($row, idx);
            G_PoMonthWeeks.forEach(function (meta) {
                var wk = meta.weekNo;
                var storeVal = parseNum($row.find('.ds-week-qty-store[data-week-no="' + wk + '"]').val());
                var poVal = parseNum($row.find('.ds-week-poqty[data-week-no="' + wk + '"]').val());
                if (storeVal <= 0 && poVal <= 0) return;
                var qtyObj = qtyObjFromStoreWeekPair(storeVal, poVal);
                payloads.push(buildSavePayloadForLine(line, qtyObj, {
                    weekNo: meta.weekNo,
                    from: meta.weekStart,
                    to: meta.weekEnd
                }));
            });
            return;
        }
        if (isPorMonthlyWeekGrid()) {
            $(this).find('.ds-week-qty').each(function () {
                var wk = parseInt($(this).attr('data-week-no'), 10) || 0;
                var meta = findPoWeekMeta(wk);
                if (!meta) return;
                var qtyObj = qtyObjFromSingleWeekQty(line, parseNum($(this).val()));
                if (!lineHasQuantity(qtyObj)) return;
                payloads.push(buildSavePayloadForLine(line, qtyObj, {
                    weekNo: meta.weekNo,
                    from: meta.weekStart,
                    to: meta.weekEnd
                }));
            });
            return;
        }
        var qtyObj = readLineQuantitiesFromRow($(this));
        if (!lineHasQuantity(qtyObj)) return;
        if (!lineQtyCompleteForSave(qtyObj, line)) return;
        if (isPoStoreSchedule()) syncPoStoreLineFromRow($(this), idx);
        payloads.push(buildSavePayloadForLine(line, qtyObj));
    });
    return payloads;
}

function validateBeforeSave() {
    if (G_EntryMode === 'new') {
        if (!getEntryNoForSave() && !isAutoGeneratedEntryNoDisplay()) {
            toastr.warning('Entry No is required.');
            return false;
        }
    } else if (!trim($('#txtEntryNo').val()) || isAutoGeneratedEntryNoDisplay()) {
        toastr.warning('Entry No is required.');
        return false;
    }
    if (!trim($('#txtEntryDate').val())) {
        toastr.warning('Entry Date is required.');
        return false;
    }
    if (G_ScheduleMode === 'BUYER') {
        if (!applyBuyerEntryDateMin('Y')) return false;
    }
    if (G_ScheduleMode === 'PO') {
        if (!applyPoEntryDateMin('Y')) return false;
    }
    if (G_ScheduleMode === 'BUYER' && getSelectedCustomerCode() <= 0) {
        toastr.warning('Please select a client.');
        return false;
    }
    if (G_ScheduleMode === 'PO' && getSelectedVendorCode() <= 0) {
        toastr.warning('Please select a vendor.');
        return false;
    }
    if (!trim($('#ddlPendingOrderNo').val())) {
        toastr.warning('Please select an order number.');
        return false;
    }
    if (!trim($('#ddlScheduleType').val())) {
        toastr.warning('Please select Schedule Type.');
        $('#ddlScheduleType').focus();
        return false;
    }
    if (!G_OrderLines.length) {
        toastr.warning('Load items by selecting an order.');
        return false;
    }
    if (poMonthlyWeekModeEligible() && !trim($('#txtDeliveryMonth').val())) {
        toastr.warning('Select Month & Year for Monthly schedule.');
        return false;
    }
    if (poMonthlyWeekModeEligible() && !G_PoMonthWeeks.length) {
        toastr.warning('Week columns could not be loaded. Deploy UDF_WEBAPI_GetMonthWiseWeekDate and refresh.');
        return false;
    }
    var savedRowCount = 0;
    var rowInvalid = false;
    $('#tbodyDsItems tr[data-idx]').each(function () {
        var idx = parseInt($(this).attr('data-idx'), 10);
        var line = G_OrderLines[idx];
        if (isPoStoreMonthlyWeekGrid()) {
            var $row = $(this);
            var weekLine = false;
            G_PoMonthWeeks.forEach(function (meta) {
                var wk = meta.weekNo;
                var storeVal = parseNum($row.find('.ds-week-qty-store[data-week-no="' + wk + '"]').val());
                var poVal = parseNum($row.find('.ds-week-poqty[data-week-no="' + wk + '"]').val());
                if (storeVal <= 0 && poVal <= 0) return;
                if (storeVal <= 0 || poVal <= 0) {
                    toastr.warning('Row ' + (idx + 1) + ': enter both Qty(Store) and POQty for '
                        + poWeekStoreQtyColumnLabel(wk) + '.');
                    rowInvalid = true;
                    return;
                }
                if (!parseInt(line.poUomCode, 10)) {
                    toastr.warning('Row ' + (idx + 1) + ': select POUOM.');
                    rowInvalid = true;
                    return;
                }
                weekLine = true;
            });
            if (rowInvalid) return false;
            if (weekLine) savedRowCount++;
            return;
        }
        if (isPorMonthlyWeekGrid()) {
            var weekQty = false;
            $(this).find('.ds-week-qty').each(function () {
                if (parseNum($(this).val()) > 0) weekQty = true;
            });
            if (!weekQty) return;
            savedRowCount++;
            return;
        }
        var qtyObj = readLineQuantitiesFromRow($(this));
        if (!lineHasQuantity(qtyObj)) return;
        if (!lineQtyCompleteForSave(qtyObj, line)) {
            toastr.warning('Row ' + (idx + 1) + ': ' + qtyValidationMessage(line));
            rowInvalid = true;
            return false;
        }
        if (!validateQtyDecimalsOnRow($(this), G_OrderLines[idx], idx + 1)) {
            rowInvalid = true;
            return false;
        }
        savedRowCount++;
    });
    if (rowInvalid) return false;
    if (savedRowCount === 0) {
        toastr.warning(qtyValidationMessage());
        return false;
    }
    if (!collectSavePayloadsFromGrid().length) {
        toastr.warning(qtyValidationMessage());
        return false;
    }
    return true;
}

function onClientChange() {
    if (G_LoadingEntryDetail) return;
    if ($('#ddlClient').data('ds-suppress-change')) {
        $('#ddlClient').removeData('ds-suppress-change');
        return;
    }
    $('#ddlPendingOrderNo').val('');
    if ($('#ddlPendingOrderNo').data('select2')) {
        $('#ddlPendingOrderNo').val('').trigger('change.select2');
    }
    clearItemFields();
    loadPendingOrders();
}

function saveAllPayloads(payloads) {
    return G_ScheduleMode === 'PO'
        ? DeliveryScheduleService.SavePurchaseOrderDeliverySchedule(payloads)
        : DeliveryScheduleService.SaveBuyerPODeliverySchedule(payloads);
}

function onSave() {
    if (G_EntryVerified && !G_DsHasEditAfterVerifyRight) {
        ensureDsCanEditVerifiedEntry('Y').then(function (ok) {
            if (!ok) return;
            onSaveContinue();
        });
        return;
    }
    onSaveContinue();
}

function onSaveContinue() {
    if (!validateBeforeSave()) return;
    var payloads = collectSavePayloadsFromGrid();
    Showloader();

    saveAllPayloads(payloads).then(function (res) {
        var ok = String(pickField(res, ['Status', 'status'], 'N')).toUpperCase() === 'Y';
        if (!ok) {
            var failMsg = pickField(res, ['Msg', 'msg', 'Message'], 'Save failed.');
            toastr.error(failMsg);
            return;
        }
        var msg = pickField(res, ['Msg', 'msg', 'Message'], 'Saved successfully.');
        toastr.success(msg);
        G_EntryMode = 'new';
        showDsListPanel();
    }).catch(function (err) {
        toastr.error(formatSaveApiError(err, err && err.message ? err.message : 'Save failed.'));
    }).finally(HideLoader);
}

function formatListDisplayDate(iso) {
    var s = trim(iso);
    if (!s) return '—';
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
        var p = s.substring(0, 10).split('-');
        return p[2] + '/' + p[1] + '/' + p[0];
    }
    return s;
}

function asApiList(response) {
    if (!response) return [];
    if (Array.isArray(response)) return response;
    if (Array.isArray(response.$values)) return response.$values;
    if (Array.isArray(response.data)) return response.data;
    return [];
}

function getDsModuleName() {
    var md = trim(getModuleDespFromUrl());
    if (md) return md;
    return G_ScheduleMode === 'PO' ? 'Purchase Order Delivery Schedule' : 'Buyer PO Delivery Schedule';
}

function checkDsModuleRight(optionName, showMsg) {
    var show = showMsg == null ? 'Y' : showMsg;
    return MenuService.CheckModuleOptionRight(
        getDsModuleName(),
        optionName,
        show,
        BizSolHelperFunction.getFinancialYear()
    ).then(function (response) {
        if (response && response.CheckModuleOptionRight === 'N') {
            if (show === 'Y') toastr.error(response.Msg || ('No rights for ' + optionName));
            return false;
        }
        return true;
    }).catch(function () {
        if (show === 'Y') toastr.error('Unable to verify module rights.');
        return false;
    });
}

function checkDsVerifyRight() {
    return checkDsModuleRight('Verify', 'N').then(function (hasVerify) {
        if (hasVerify) return true;
        return checkDsModuleRight('Edit', 'N');
    });
}

function loadDsEditAfterVerifyRight() {
    return MenuService.CheckModuleOptionRight(
        getDsModuleName(),
        'Edit After Verification',
        'N',
        BizSolHelperFunction.getFinancialYear()
    ).then(function (response) {
        G_DsHasEditAfterVerifyRight = !!(response && response.CheckModuleOptionRight === 'Y');
    }).catch(function () {
        G_DsHasEditAfterVerifyRight = false;
    });
}

function isDsEntryVerified(item) {
    if (!item) return false;
    var v = item.Verified != null ? item.Verified : (item.Verify != null ? item.Verify : item.verified);
    return String(v || 'N').trim().toUpperCase() === 'Y';
}

function findDsListMeta(entryNo) {
    var key = String(parseInt(entryNo, 10) || '');
    return key ? (G_DsListByEntry[key] || null) : null;
}

function ensureDsCanEditVerifiedEntry(showMsg) {
    return checkDsModuleRight('Edit After Verification', showMsg || 'Y').then(function (ok) {
        if (!ok && (showMsg || 'Y') === 'Y') {
            toastr.warning('This entry is verified and cannot be edited.');
        }
        return ok;
    });
}

function buildListActionButtons(entryNo, listRow) {
    var en = parseInt(entryNo, 10) || 0;
    var verified = isDsEntryVerified(listRow);
    var verifyBtn = '';
    if (verified) {
        verifyBtn = '<button type="button" class="ds-list-btn-verify ds-list-btn-verified-mark" title="Verified" tabindex="-1"><i class="fas fa-circle-check"></i></button>';
    } else {
        verifyBtn = '<button type="button" class="ds-list-btn-verify" title="Verify" onclick="ConfirmVerifyDeliverySchedule(' + en + ')"><i class="far fa-circle-check"></i></button>';
    }
    var previewBtn = G_ScheduleMode === 'PO'
        ? '<button type="button" class="ds-list-btn-preview" title="Print Preview" onclick="PrintPoDeliveryScheduleEntry(' + en + ',\'preview\')"><i class="fas fa-magnifying-glass-plus"></i></button>'
        + '<button type="button" class="ds-list-btn-print" title="Print" onclick="PrintPoDeliveryScheduleEntry(' + en + ',\'print\')"><i class="fas fa-print"></i></button>'
        : '';
    return ''
        + '<button type="button" class="ds-list-btn-view" title="View" onclick="ViewDeliveryScheduleEntry(' + en + ')"><i class="fas fa-eye"></i></button>'
        + '<button type="button" class="ds-list-btn-edit" title="Edit" onclick="EditDeliveryScheduleEntry(' + en + ')"><i class="fas fa-pen"></i></button>'
        + previewBtn
        + '<button type="button" class="ds-list-btn-delete" title="Delete" onclick="ConfirmDeleteDeliverySchedule(' + en + ')"><i class="fas fa-trash-can"></i></button>'
        + verifyBtn;
}

function bindDeliveryScheduleListGrid(rows) {
    if (!rows.length) {
        $('#tblDeliveryScheduleList').hide();
        toastr.info('No entries found for current financial year. Click New to create one.');
        return;
    }
    $('#tblDeliveryScheduleList').show();
    G_DsListOrderByEntry = {};
    G_DsListByEntry = {};
    var partyCol = G_ScheduleMode === 'PO' ? 'Vendor' : 'Client';
    var partySearchHint = G_ScheduleMode === 'PO' ? 'vendor' : 'client';
    var isPoList = G_ScheduleMode === 'PO';
    var refDateCol = isPoList ? 'PO Date' : 'Order Date';
    var refDateFields = isPoList ? ['PODate', 'PO Date', 'OrderDate'] : ['OrderDate', 'Order Date'];
    var gridRows = rows.map(function (row, idx) {
        var entryNo = pickField(row, ['EntryNo', 'Entry No'], '');
        var listOrderNo = trim(pickField(row, ['OrderNo', 'Order No'], ''));
        if (entryNo && listOrderNo) G_DsListOrderByEntry[String(entryNo)] = listOrderNo;
        var verifiedFlag = pickField(row, ['Verified', 'Verify'], 'N');
        if (entryNo) {
            G_DsListByEntry[String(entryNo)] = {
                Verified: verifiedFlag,
                FinYear: trim(pickField(row, ['FinYear'], '')),
                raw: row
            };
        }
        var partyName = trim(pickField(row, ['Client', 'ClientDesp', 'Vendor', 'VendorDesp'], '')) || '—';
        var finYear = trim(pickField(row, ['FinYear'], ''));
        var gridRow = {
            'S.No.': idx + 1,
            EntryNo: entryNo,
            'Entry No.': entryNo || '—'
        };
        gridRow[refDateCol] = formatListDisplayDate(pickField(row, refDateFields, '')) || '—';
        gridRow['Entry Date'] = formatListDisplayDate(pickField(row, ['EntryDate', 'Entry Date'], ''));
        if (!isPoList) {
            gridRow['Buyer PO No'] = trim(pickField(row, ['BuyerPONo', 'Buyer PO No'], '')) || '—';
            gridRow['Buyer PO Date'] = formatListDisplayDate(pickField(row, ['BuyerPODate', 'buyerpodate', 'Buyer PO Date'], '')) || '—';
        }
        gridRow[partyCol] = partyName;
        gridRow['Order No'] = trim(pickField(row, ['OrderNo', 'Order No'], '')) || '—';
        gridRow['Fin Year'] = finYear || '—';
        gridRow['Schedule Type'] = trim(pickField(row, ['ScheduleType', 'Schedule Type'], '')) || '—';
        gridRow.Action = buildListActionButtons(entryNo, row);
        gridRow.Verified = verifiedFlag;
        gridRow.FinYear = finYear;
        return gridRow;
    });
    var listSearchCols = ['Entry No.', refDateCol];
    if (!isPoList) listSearchCols.push('Buyer PO No');
    listSearchCols.push(partyCol, 'Order No', 'Fin Year', 'Schedule Type');
    var listSearchHint = 'Search by entry no., ' + (isPoList ? 'po date' : 'order date')
        + (isPoList ? '' : ', buyer po no')
        + ', ' + partySearchHint + ', order no., fin year, schedule type...';
    BizsolCustomFilterGrid.CreateDataTable(
        'DeliveryScheduleList-header',
        'DeliveryScheduleList-body',
        gridRows,
        false, [],
        listSearchCols,
        [], [],
        ['Entry Date'].concat(isPoList ? [] : ['Buyer PO Date']),
        ['EntryNo', 'FinYear', 'Verified'],
        {
            'S.No.': 'center;width:52px;max-width:56px;min-width:48px;white-space:nowrap;',
            Action: 'center;width:198px;'
        },
        true, null, null, null,
        listSearchHint
    );
}

function loadDeliveryScheduleList() {
    Showloader();
    return DeliveryScheduleService.GetEntryList(deliveryScheduleApiOtherParameter(), SILENT_API).then(function (res) {
        bindDeliveryScheduleListGrid(asApiList(res));
    }).catch(function () {
        $('#tblDeliveryScheduleList').hide();
        toastr.error('Failed to load list. Deploy USP_WebAPI_DeliverySchedule (GET_ENTRY_LIST) and restart Web API.');
    }).finally(HideLoader);
}

function showDsListPanel() {
    $('#dsEntryPanel').hide();
    $('#dsListPanel').show();
    loadDeliveryScheduleList();
}

function bootstrapEntryPanel() {
    if (G_EntryPanelBootstrapped) return Promise.resolve();
    G_EntryPanelBootstrapped = true;
    $('#txtEntryDate').val(todayIsoDate());
    $('#ddlScheduleType').on('change', updateScheduleTypeExtraRows);
    $('#txtDeliveryMonth').on('change', function () {
        reapplyPoMonthlyScheduleGrid();
    });
    $('#txtEntryDate').on('change', function () {
        if (G_ScheduleMode === 'BUYER') applyBuyerEntryDateMin('Y');
        else if (G_ScheduleMode === 'PO') applyPoEntryDateMin('Y');
    });
    $('#ddlClient').on('change', onClientChange);
    $('#ddlVendor').on('change', onVendorChange);
    $('#ddlPendingOrderNo').on('change', onPendingOrderChange);
    applyItemGridHeader();
    $('#tbodyDsItems').html(itemGridPlaceholder());
    $('#btnDsSave').on('click', onSave);
    $('#btnDsNew').on('click', function () {
        clearForm(false);
        loadNextEntryNo();
    });
    $('#btnDsBack').on('click', function () {
        showDsListPanel();
    });
    return loadStockUnitFlag();
}

function applyDsEntryFormMode() {
    var isView = G_EntryMode === 'view';
    var isPo = G_ScheduleMode === 'PO';
    $('#dsPage').toggleClass('ds-readonly', isView);
    $('#btnDsSave').toggle(!isView);
    $('#btnDsNew').toggle(G_EntryMode === 'new');
    var enForPrint = parseInt(getEntryNoForSave(), 10) || 0;
    var showPoPrint = isPo && G_EntryMode !== 'new' && enForPrint > 0;
    $('#btnDsPrintPreview').toggle(showPoPrint);
    $('#btnDsPrint').toggle(showPoPrint);
    $('#btnDsBack').html(isView
        ? '<i class="fas fa-arrow-left"></i> Close'
        : '<i class="fas fa-arrow-left"></i> Back');
    var title = isPo ? 'Purchase Order Delivery Schedule' : 'Buyer PO Delivery Schedule';
    if (isView) {
        $('#dsFormTitle').text('View ' + title);
        $('#dsFormSub').text(isPo ? 'View purchase order delivery schedule' : 'View buyer PO delivery schedule');
    } else if (G_EntryMode === 'edit') {
        $('#dsFormTitle').text('Edit ' + title);
        $('#dsFormSub').text(isPo ? 'Edit purchase order delivery schedule entry' : 'Edit buyer PO delivery schedule entry');
    } else {
        $('#dsFormTitle').text(title);
        $('#dsFormSub').text(isPo ? 'Purchase order delivery schedule entry' : 'Buyer PO delivery schedule entry');
    }
    $('#ddlClient, #ddlVendor, #ddlPendingOrderNo, #ddlScheduleType').prop('disabled', isView);
    // Do not trigger .change here — onClientChange clears Order No and reloads pending orders (breaks edit/view).
}

/** After pending orders load, show saved order on edit/view (order may no longer be “pending”). */
function applySavedOrderToDropdown(orderNo, masterCode) {
    var $ddl = $('#ddlPendingOrderNo');
    var on = trim(orderNo);
    var mc = String(masterCode || '0');
    if (!on && (!mc || mc === '0')) return;

    function optionExists(val) {
        var v = trim(val);
        if (!v) return false;
        var found = false;
        $ddl.find('option').each(function () {
            if (trim($(this).val()) === v) found = true;
        });
        return found;
    }

    var selectVal = '';

    if (on) {
        selectVal = on;
        if (!optionExists(on)) {
            var optOn = new Option(on, on, true, true);
            if (mc && mc !== '0') optOn.setAttribute('data-master-code', mc);
            $ddl.append(optOn);
        }
    }

    if (!selectVal && mc && mc !== '0') {
        var $byMaster = $ddl.find('option[data-master-code="' + mc + '"]').first();
        if ($byMaster.length) {
            selectVal = trim($byMaster.val());
        } else if (!optionExists(mc)) {
            var label = on || ('Saved order (PO master ' + mc + ')');
            var optMc = new Option(label, mc, true, true);
            optMc.setAttribute('data-master-code', mc);
            $ddl.append(optMc);
            selectVal = String(mc);
        } else {
            selectVal = String(mc);
        }
    }

    if (selectVal) {
        $ddl.val(selectVal);
        if ($ddl.data('select2')) {
            $ddl.trigger('change.select2');
        }
    }
}

function setSavedOrderOnDropdown(orderNo, masterCode) {
    applySavedOrderToDropdown(orderNo, masterCode);
}

function populateHeaderFromDetailRow(first) {
    G_EntryVerified = isDsEntryVerified(first);
    G_PendingEntryNo = '';
    setEntryNoDisplayValue(pickField(first, ['EntryNo'], ''));
    if (G_ScheduleMode === 'BUYER') {
        setBuyerOrderDateDisplay(pickField(first, ['OrderDate'], ''));
        applyBuyerPoRefFromSources([first]);
    } else if (G_ScheduleMode === 'PO') {
        setPoDateDisplay(pickField(first, ['PODate', 'PODate', 'OrderDate'], ''));
    }
    $('#txtEntryDate').val(pickField(first, ['EntryDate'], ''));
    if (G_ScheduleMode === 'BUYER') applyBuyerEntryDateMin('N');
    else if (G_ScheduleMode === 'PO') applyPoEntryDateMin('N');
    var sched = pickField(first, ['ScheduleType'], '');
    var from = pickField(first, ['DeliveryFromDate'], '');
    var to = pickField(first, ['DeliveryToDate'], '');
    $('#ddlScheduleType').val(sched);
    if (sched === 'Monthly' && from) {
        $('#txtDeliveryMonth').val(from.length >= 7 ? from.substring(0, 7) : from);
    } else if (sched === 'Period Wise') {
        $('#txtDeliveryFrom').val(from);
        $('#txtDeliveryTo').val(to);
    }
    updateScheduleTypeExtraRows();
}

function loadExistingEntry(entryNo, finYear) {
    G_LoadingEntryDetail = true;
    Showloader();
    var fy = trim(finYear) || trim(G_EntryFinYear);
    return DeliveryScheduleService.GetEntryDetail(deliveryScheduleApiOtherParameter(), entryNo, fy, SILENT_API).then(function (res) {
        var rows = asApiList(res);
        if (!rows.length) {
            toastr.warning('Entry not found.');
            showDsListPanel();
            return;
        }
        var first = rows[0];
        G_EntryFinYear = trim(pickField(first, ['FinYear'], '')) || fy;
        populateHeaderFromDetailRow(first);
        var orderNo = resolveOrderNoFromDetailRows(rows, first);
        var entryKey = String(parseInt(entryNo, 10) || '');
        if (!orderNo && entryKey) {
            orderNo = trim(G_DsListOrderByEntry[entryKey] || '');
        }
        var cust = String(pickField(first, ['CustomerMaster_Code'], '0'));
        var vendor = String(pickField(first, ['VendorMaster_Code'], '0'));
        var master = pickField(first, [
            'BuyerPOMaster_Code', 'BuyerpoMaster_Code', 'BuyerPoMaster_Code',
            'PurchaseOrderMaster_Code'
        ], '0');
        var linesPreview = normalizeDetailLinesFromApi(rows);
        if ((!master || master === '0') && linesPreview.length) {
            master = String(linesPreview[0].masterCode || '0');
        }
        $('#hfMasterCode').val(String(master));

        G_PendingOrderRestore = { orderNo: orderNo, masterCode: master };

        var pendingOpts = { quietLoader: true };
        var afterLookups = G_ScheduleMode === 'BUYER'
            ? loadBuyerClients().then(function () {
                if (cust && cust !== '0') {
                    $('#ddlClient').data('ds-suppress-change', true);
                    $('#ddlClient').val(cust);
                    if ($('#ddlClient').data('select2')) $('#ddlClient').trigger('change.select2');
                }
                return loadPendingOrders(pendingOpts);
            })
            : loadPoVendors().then(function () {
                if (vendor && vendor !== '0') {
                    $('#ddlVendor').data('ds-suppress-change', true);
                    $('#ddlVendor').val(vendor);
                    if ($('#ddlVendor').data('select2')) $('#ddlVendor').trigger('change.select2');
                }
                return loadPendingOrders(pendingOpts);
            });

        return afterLookups.then(function () {
            return refreshPoMonthlyGridIfNeeded();
        }).then(function () {
            G_SuppressOrderChange = true;
            try {
                var lines;
                if (G_ScheduleMode === 'PO' && poMonthlyWeekModeEligible()) {
                    lines = collapsePoEntryDetailRows(rows);
                } else {
                    lines = linesPreview.length ? linesPreview : normalizeDetailLinesFromApi(rows);
                }
                bindItemGridWithValues(lines);
                applyDsEntryFormMode();
                applySavedOrderToDropdown(orderNo, master);
            } finally {
                G_SuppressOrderChange = false;
            }
        });
    }).catch(function () {
        toastr.error('Unable to load entry. Deploy GET_ENTRY_DETAIL and restart Web API.');
        showDsListPanel();
    }).finally(function () {
        G_LoadingEntryDetail = false;
        G_PendingOrderRestore = null;
        HideLoader();
    });
}

function showDsEntryPanel(entryNo, mode) {
    var en = parseInt(entryNo, 10) || 0;
    G_EntryMode = mode || (en > 0 ? 'edit' : 'new');
    $('#dsListPanel').hide();
    $('#dsEntryPanel').show();
    $('#dsPage').removeClass('ds-readonly');
    bootstrapEntryPanel().finally(function () {
        applyDsEntryFormMode();
        if (G_EntryMode === 'new') {
            clearForm(false);
            loadNextEntryNo();
            if (G_ScheduleMode === 'BUYER') {
                loadBuyerClients().finally(function () { loadPendingOrders(); });
            } else {
                loadPoVendors().finally(function () { loadPendingOrders(); });
            }
            return;
        }
        loadExistingEntry(en, G_EntryFinYear);
    });
}

function closeDsDeleteModal() {
    $('#dsDeleteConfirmBackdrop').removeClass('show');
    G_DeleteEntryNo = 0;
}

window.ViewDeliveryScheduleEntry = function (entryNo) {
    var en = parseInt(entryNo, 10) || 0;
    var fy = requireListFinYear(en);
    if (!fy) return;
    checkDsModuleRight('View').then(function (ok) {
        if (!ok) return;
        G_EntryFinYear = fy;
        showDsEntryPanel(en, 'view');
    });
};

window.EditDeliveryScheduleEntry = function (entryNo) {
    var en = parseInt(entryNo, 10) || 0;
    if (en <= 0) return;
    checkDsModuleRight('Edit').then(function (ok) {
        if (!ok) return;
        var meta = findDsListMeta(en);
        var fy = requireListFinYear(en);
        if (!fy) return;
        G_EntryFinYear = fy;
        if (isDsEntryVerified(meta)) {
            return ensureDsCanEditVerifiedEntry('Y').then(function (canEdit) {
                if (!canEdit) return;
                showDsEntryPanel(en, 'edit');
            });
        }
        showDsEntryPanel(en, 'edit');
    });
};

window.OpenNewDeliveryScheduleEntry = function () {
    showDsEntryPanel(0, 'new');
};

window.ConfirmDeleteDeliverySchedule = function (entryNo) {
    var en = parseInt(entryNo, 10) || 0;
    if (en <= 0) {
        toastr.error('Invalid entry.');
        return;
    }
    checkDsModuleRight('Delete').then(function (ok) {
        if (!ok) return;
        var meta = findDsListMeta(en);
        if (isDsEntryVerified(meta)) {
            toastr.warning('Verified entry cannot be deleted.');
            return;
        }
        var fy = requireListFinYear(en);
        if (!fy) return;
        G_DeleteEntryNo = en;
        G_DeleteFinYear = fy;
        $('#dsReasonForDeleteInput').val('');
        $('#dsDeleteConfirmBackdrop').addClass('show');
        setTimeout(function () { $('#dsReasonForDeleteInput').focus(); }, 150);
    });
};

function closeDsVerifyModal() {
    $('#dsVerifyConfirmBackdrop').removeClass('show');
    G_VerifyEntryNo = 0;
}

window.ConfirmVerifyDeliverySchedule = function (entryNo) {
    var en = parseInt(entryNo, 10) || 0;
    if (en <= 0) {
        toastr.error('Invalid entry.');
        return;
    }
    var meta = findDsListMeta(en);
    if (isDsEntryVerified(meta)) {
        toastr.info('This entry is already verified.');
        return;
    }
    checkDsVerifyRight().then(function (ok) {
        if (!ok) {
            toastr.error('You do not have Verify permission.');
            return;
        }
        var fy = requireListFinYear(en);
        if (!fy) return;
        G_VerifyEntryNo = en;
        G_VerifyFinYear = fy;
        $('#dsVerifyConfirmBackdrop').addClass('show');
    });
};

window.DoVerifyDeliverySchedule = function () {
    if (G_VerifyInProgress) return;
    var en = parseInt(G_VerifyEntryNo, 10) || 0;
    if (en <= 0) {
        closeDsVerifyModal();
        return;
    }
    G_VerifyInProgress = true;
    Showloader();
    DeliveryScheduleService.VerifyEntry(deliveryScheduleApiOtherParameter(), en, G_VerifyFinYear, SILENT_API).then(function (res) {
        closeDsVerifyModal();
        if (String(pickField(res, ['Status', 'status'], 'N')).toUpperCase() === 'Y') {
            toastr.success(pickField(res, ['Msg', 'msg'], 'Verified successfully.'));
            showDsListPanel();
        } else {
            var msg = pickField(res, ['Msg', 'msg'], 'Verify failed.');
            if (/already verified/i.test(msg)) toastr.info(msg);
            else toastr.warning(msg);
            if (/already verified/i.test(msg)) showDsListPanel();
        }
    }).catch(function () {
        toastr.error('Verify failed. Deploy VERIFY_ENTRY in USP_WebAPI_DeliverySchedule.');
        closeDsVerifyModal();
    }).finally(function () {
        G_VerifyInProgress = false;
        HideLoader();
    });
};

window.DoDeleteDeliverySchedule = function () {
    var reason = trim($('#dsReasonForDeleteInput').val());
    if (!reason) {
        toastr.warning('Please Provide a Reason For Delete.');
        $('#dsReasonForDeleteInput').focus();
        return;
    }
    if (G_DeleteEntryNo <= 0) return;
    Showloader();
    DeliveryScheduleService.DeleteEntry(deliveryScheduleApiOtherParameter(), G_DeleteEntryNo, G_DeleteFinYear).then(function (res) {
        closeDsDeleteModal();
        if (String(pickField(res, ['Status', 'status'], 'N')).toUpperCase() === 'Y') {
            toastr.success(pickField(res, ['Msg', 'msg'], 'Deleted successfully.'));
            showDsListPanel();
        } else {
            toastr.error(pickField(res, ['Msg', 'msg'], 'Delete failed.'));
        }
    }).catch(function () {
        toastr.error('Delete failed. Deploy DELETE_ENTRY in USP_WebAPI_DeliverySchedule.');
        closeDsDeleteModal();
    }).finally(HideLoader);
};

function escapePreviewHtml(v) {
    return String(v == null ? '' : v)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function formatPreviewNumber(n, decimals) {
    var x = parseFloat(n);
    if (isNaN(x)) x = 0;
    var d = parseInt(decimals, 10);
    if (isNaN(d) || d < 0) d = 2;
    return x.toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d });
}

function previewScheduleMonthLabel(header) {
    var st = trim(pickField(header, ['ScheduleType'], ''));
    var from = trim(pickField(header, ['DeliveryFromDate'], ''));
    var to = trim(pickField(header, ['DeliveryToDate'], ''));
    if (st === 'Monthly' && from && /^\d{4}-\d{2}/.test(from)) {
        var parts = from.substring(0, 10).split('-');
        var dt = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, 1);
        var mon = dt.toLocaleString('en-IN', { month: 'short' }).toUpperCase();
        return mon + '-' + parts[0];
    }
    if (st === 'Period Wise' && from && to) {
        return formatListDisplayDate(from) + ' to ' + formatListDisplayDate(to);
    }
    return formatListDisplayDate(from) || '—';
}

/** FinYear "2026-2027" → "26-27" for print Schedule No. */
function previewFinYearShortLabel(finYear) {
    var fy = trim(finYear);
    var m = fy.match(/(\d{2,4})\s*[-/]\s*(\d{2,4})/);
    if (!m) return fy;
    var y1 = m[1].length === 2 ? m[1] : m[1].slice(-2);
    var y2 = m[2].length === 2 ? m[2] : m[2].slice(-2);
    return y1 + '-' + y2;
}

/** Schedule No. like 26-27/12/7 (FY short / month / EntryNo). */
function previewScheduleNoDisplay(header) {
    var fyShort = previewFinYearShortLabel(pickField(header, ['FinYear'], ''));
    var entryNo = trim(pickField(header, ['EntryNo'], ''));
    var from = trim(pickField(header, ['DeliveryFromDate'], ''));
    var monthPart = '';
    if (/^\d{4}-\d{2}/.test(from)) {
        monthPart = from.substring(5, 7);
    }
    if (!fyShort && !monthPart && !entryNo) {
        return trim(pickField(header, ['ScheduleNo'], ''));
    }
    return fyShort + '/' + monthPart + '/' + entryNo;
}

function previewCompanyTitleWithCity(header) {
    var name = trim(pickField(header, ['CompanyName'], ''));
    var city = trim(pickField(header, ['CompanyCityName', 'CompanyCity'], ''));
    if (name && city) return name + ', ' + city;
    return name || city;
}

function previewVendorAddress(header) {
    var parts = [
        pickField(header, ['VendorAddress1'], ''),
        pickField(header, ['VendorAddress2'], ''),
        pickField(header, ['VendorCity'], ''),
        pickField(header, ['VendorState'], ''),
        pickField(header, ['VendorPinCode'], '')
    ].map(function (p) { return trim(p); }).filter(Boolean);
    return parts.join(', ');
}

function previewLineAmount(line, isStore) {
    var rate = parseNum(pickField(line, ['Rate'], 0));
    var qtyObj = {
        QtyPc: parseNum(pickField(line, ['QtyPc'], 0)),
        QtyMT: parseNum(pickField(line, ['QtyMT'], 0)),
        QtyMTRS: parseNum(pickField(line, ['QtyMTRS'], 0))
    };
    if (isStore) return qtyObj.QtyMTRS * rate;
    var bill = qtyForRateUnit(pickField(line, ['RateUnit'], ''), qtyObj);
    return bill * rate;
}

function previewIsMonthlySchedule(header) {
    return trim(pickField(header, ['ScheduleType'], '')) === 'Monthly';
}

function previewWeekNumbersFromLines(lines) {
    var set = {};
    asList(lines).forEach(function (line) {
        var w = parseInt(pickField(line, ['WeekNo', 'Week No'], 0), 10) || 0;
        if (w > 0) set[w] = true;
    });
    return Object.keys(set).map(function (k) { return parseInt(k, 10); }).sort(function (a, b) { return a - b; });
}

function collapsePreviewLinesMonthly(lines, isStore) {
    var map = {};
    asList(lines).forEach(function (line) {
        var dc = String(pickField(line, ['PurchaseOrderTransaction_Code', 'Detail_Code'], ''));
        if (!dc || dc === '0') {
            dc = 'r_' + String(pickField(line, ['RowNo'], ''));
        }
        if (!map[dc]) {
            map[dc] = {
                itemCode: pickField(line, ['ItemCode'], ''),
                itemName: pickField(line, ['ItemName'], ''),
                rateUnit: pickField(line, ['RateUnit'], ''),
                unitItem: pickField(line, ['UnitItem'], ''),
                pouom: pickField(line, ['POUOM'], ''),
                rate: parseNum(pickField(line, ['Rate'], 0)),
                weekQtys: {},
                weekStoreQtys: {},
                weekPoQtys: {}
            };
        }
        var wk = parseInt(pickField(line, ['WeekNo', 'Week No'], 0), 10) || 0;
        if (wk <= 0) return;
        if (isStore) {
            map[dc].weekStoreQtys[wk] = parseNum(pickField(line, ['QtyStore', 'QtyMT'], 0));
            map[dc].weekPoQtys[wk] = parseNum(pickField(line, ['QtyMTRS'], 0));
            if (!map[dc].pouom) map[dc].pouom = pickField(line, ['POUOM'], '');
        } else {
            var qtyObj = {
                QtyPc: parseNum(pickField(line, ['QtyPc'], 0)),
                QtyMT: parseNum(pickField(line, ['QtyMT'], 0)),
                QtyMTRS: parseNum(pickField(line, ['QtyMTRS'], 0))
            };
            map[dc].weekQtys[wk] = qtyForRateUnit(map[dc].rateUnit, qtyObj);
        }
    });
    var out = [];
    Object.keys(map).forEach(function (k) { out.push(map[k]); });
    return out;
}

function previewMonthlyPorRowTtySchd(row) {
    var product = 1;
    var has = false;
    Object.keys(row.weekQtys || {}).forEach(function (wk) {
        var q = parseNum(row.weekQtys[wk]);
        if (q <= 0) return;
        product *= q;
        has = true;
    });
    return has ? product : 0;
}

function previewMonthlyPorRowAmount(row) {
    var tty = previewMonthlyPorRowTtySchd(row);
    return tty > 0 ? tty * row.rate : 0;
}

function previewMonthlyStoreRowAmount(row) {
    var product = 1;
    var has = false;
    Object.keys(row.weekPoQtys || {}).forEach(function (wk) {
        var q = parseNum(row.weekPoQtys[wk]);
        if (q <= 0) return;
        product *= q;
        has = true;
    });
    return has ? product * row.rate : 0;
}

function previewWeekQtySum(row, isStore) {
    var src = isStore ? (row.weekPoQtys || {}) : (row.weekQtys || {});
    var sum = 0;
    Object.keys(src).forEach(function (wk) { sum += parseNum(src[wk]); });
    return sum;
}

function buildMonthlyPreviewItemGrid(header, lines, isStore) {
    var weekNos = previewWeekNumbersFromLines(lines);
    var rows = collapsePreviewLinesMonthly(lines, isStore);

    if (!isStore) {
        var porHead1 = '<tr>'
            + '<th rowspan="2" class="c">Sr. No.</th>'
            + '<th rowspan="2">Part Number</th>'
            + '<th rowspan="2">Item Name</th>'
            + '<th rowspan="2" class="c">Rate Unit</th>'
            + '<th colspan="' + weekNos.length + '">Schedule Qty.</th>'
            + '<th rowspan="2" class="r">Total</th>'
            + '<th rowspan="2" class="r">Tty. Schd</th>'
            + '<th rowspan="2" class="r">Rate</th>'
            + '<th rowspan="2" class="r">Amount</th>'
            + '</tr>';
        var porHead2 = '<tr>';
        weekNos.forEach(function (w) {
            porHead2 += '<th class="c">Week' + w + '</th>';
        });
        porHead2 += '</tr>';
        var porColspan = 4 + weekNos.length + 4;
        var weekTotals = {};
        weekNos.forEach(function (w) { weekTotals[w] = 0; });
        var porBody = '';
        var grandAmt = 0;
        var grandRowTotal = 0;
        var grandTty = 0;
        rows.forEach(function (row, idx) {
            var rowTotal = previewWeekQtySum(row, false);
            var tty = previewMonthlyPorRowTtySchd(row);
            var amt = previewMonthlyPorRowAmount(row);
            grandAmt += amt;
            grandRowTotal += rowTotal;
            grandTty += tty;
            porBody += '<tr><td class="c">' + (idx + 1) + '</td>'
                + '<td>' + escapePreviewHtml(row.itemCode) + '</td>'
                + '<td>' + escapePreviewHtml(row.itemName) + '</td>'
                + '<td class="c">' + escapePreviewHtml(row.rateUnit) + '</td>';
            weekNos.forEach(function (w) {
                var qv = parseNum(row.weekQtys[w]);
                weekTotals[w] += qv;
                var dec = normRateUnitKey(row.rateUnit) === 'PC' || normRateUnitKey(row.rateUnit) === 'PCS' ? 0 : 3;
                porBody += '<td class="r">' + formatPreviewNumber(qv, dec) + '</td>';
            });
            porBody += '<td class="r">' + formatPreviewNumber(rowTotal, 0) + '</td>'
                + '<td class="r">' + formatPreviewNumber(tty, 0) + '</td>'
                + '<td class="r">' + formatPreviewNumber(row.rate, 2) + '</td>'
                + '<td class="r">' + formatPreviewNumber(amt, 2) + '</td></tr>';
        });
        if (!porBody) {
            return {
                thead: porHead1 + porHead2,
                tbody: '<tr><td colspan="' + porColspan + '" class="c ds-vds-muted">No item lines</td></tr>',
                totalAmt: 0
            };
        }
        var porFoot = '<tr class="ds-vds-total-row"><td colspan="4" class="r"><strong>Total :</strong></td>';
        weekNos.forEach(function (w) {
            porFoot += '<td class="r"><strong>' + formatPreviewNumber(weekTotals[w], 0) + '</strong></td>';
        });
        porFoot += '<td class="r"><strong>' + formatPreviewNumber(grandRowTotal, 0) + '</strong></td>'
            + '<td class="r"><strong>' + formatPreviewNumber(grandTty, 0) + '</strong></td>'
            + '<td></td><td class="r"><strong>' + formatPreviewNumber(grandAmt, 2) + '</strong></td></tr>';
        return { thead: porHead1 + porHead2, tbody: porBody + porFoot, totalAmt: grandAmt };
    }

    var totalCols = 4 + weekNos.length + 1 + weekNos.length + 4;
    var head1 = '<tr>'
        + '<th rowspan="2" class="c">Sr. No.</th>'
        + '<th rowspan="2">Part Number</th>'
        + '<th rowspan="2">Item Name</th>'
        + '<th rowspan="2" class="c">Unit</th>';
    head1 += '<th colspan="' + weekNos.length + '">Qty(Store)</th>'
        + '<th rowspan="2" class="c">POUOM</th>'
        + '<th colspan="' + weekNos.length + '">Schedule Qty.</th>';
    head1 += '<th rowspan="2" class="r">Total</th>'
        + '<th rowspan="2" class="r">Ttv. Schd</th>'
        + '<th rowspan="2" class="r">Rate</th><th rowspan="2" class="r">Amount</th>';
    head1 += '</tr>';

    var head2 = '<tr>';
    weekNos.forEach(function (w) {
        head2 += '<th class="c">Week' + w + '</th>';
    });
    weekNos.forEach(function (w) {
        head2 += '<th class="c">Week' + w + '</th>';
    });
    head2 += '</tr>';

    var weekTotals = {};
    weekNos.forEach(function (w) { weekTotals[w] = 0; });
    var weekPoTotals = {};
    if (isStore) weekNos.forEach(function (w) { weekPoTotals[w] = 0; });
    var grandTotal = 0;
    var grandAmt = 0;

    var body = '';
    rows.forEach(function (row, idx) {
        var rowTotal = previewWeekQtySum(row, isStore);
        var amt = isStore ? previewMonthlyStoreRowAmount(row) : previewMonthlyPorRowAmount(row);
        grandTotal += rowTotal;
        grandAmt += amt;
        body += '<tr><td class="c">' + (idx + 1) + '</td>'
            + '<td>' + escapePreviewHtml(row.itemCode) + '</td>'
            + '<td>' + escapePreviewHtml(row.itemName) + '</td>'
            + '<td class="c">' + escapePreviewHtml(isStore ? row.unitItem : row.rateUnit) + '</td>';
        weekNos.forEach(function (w) {
            var sv = parseNum(row.weekStoreQtys[w]);
            body += '<td class="r">' + formatPreviewNumber(sv, 3) + '</td>';
        });
        body += '<td class="c">' + escapePreviewHtml(row.pouom) + '</td>';
        weekNos.forEach(function (w) {
            var pv = parseNum(row.weekPoQtys[w]);
            weekPoTotals[w] += pv;
            body += '<td class="r">' + formatPreviewNumber(pv, 3) + '</td>';
        });
        body += '<td class="r">' + formatPreviewNumber(rowTotal, 3) + '</td>'
            + '<td class="r">' + formatPreviewNumber(rowTotal, 3) + '</td>'
            + '<td class="r">' + formatPreviewNumber(row.rate, 2) + '</td>'
            + '<td class="r">' + formatPreviewNumber(amt, 2) + '</td></tr>';
    });

    if (!body) {
        return {
            thead: head1 + head2,
            tbody: '<tr><td colspan="' + totalCols + '" class="c ds-vds-muted">No item lines</td></tr>',
            totalAmt: 0
        };
    }

    var foot = '<tr class="ds-vds-total-row"><td colspan="4" class="r"><strong>Total :</strong></td>';
    weekNos.forEach(function () { foot += '<td></td>'; });
    foot += '<td></td>';
    weekNos.forEach(function (w) {
        foot += '<td class="r"><strong>' + formatPreviewNumber(weekPoTotals[w], 0) + '</strong></td>';
    });
    foot += '<td class="r"><strong>' + formatPreviewNumber(grandTotal, 0) + '</strong></td>'
        + '<td class="r"><strong>' + formatPreviewNumber(grandTotal, 0) + '</strong></td>'
        + '<td></td><td class="r"><strong>' + formatPreviewNumber(grandAmt, 2) + '</strong></td></tr>';

    return { thead: head1 + head2, tbody: body + foot, totalAmt: grandAmt };
}

function previewSpecialInstructionHtml(remarks) {
    var text = trim(remarks);
    if (!text) return '<p class="ds-vds-muted">—</p>';
    var lines = text.split(/\r?\n/).map(function (l) { return trim(l); }).filter(Boolean);
    if (!lines.length) return '<p>' + escapePreviewHtml(text) + '</p>';
    var html = '<ol class="ds-vds-instructions">';
  lines.forEach(function (l) {
        html += '<li>' + escapePreviewHtml(l) + '</li>';
    });
    html += '</ol>';
    return html;
}

function buildPoDeliveryPreviewHtml(header, lines) {
    var isStore = isPoStoreSchedule();
    var companyLines = [
        pickField(header, ['OfficeAddress1'], ''),
        pickField(header, ['OfficeAddress2'], ''),
        pickField(header, ['FactoryAddress'], '')
    ].map(function (x) { return trim(x); }).filter(Boolean);
    var gst = trim(pickField(header, ['CompanyGSTNo'], ''));
    var phone = trim(pickField(header, ['OfficePhones1'], ''));
    var email = trim(pickField(header, ['CompanyEMail'], ''));
    var companyName = trim(pickField(header, ['CompanyName'], ''));
    var companyTitle = previewCompanyTitleWithCity(header) || companyName;
    var scheduleNo = previewScheduleNoDisplay(header);
    var vendorName = trim(pickField(header, ['VendorName'], ''));
    var vendorAddr = previewVendorAddress(header);
    var createdByUser = trim(pickField(header, ['CreatedByUserName', 'CreatedByName'], ''));

    var isMonthlyPreview = previewIsMonthlySchedule(header) && previewWeekNumbersFromLines(lines).length > 0;
    var itemsTableHtml = '';
    if (isMonthlyPreview) {
        var grid = buildMonthlyPreviewItemGrid(header, lines, isStore);
        itemsTableHtml = '<table class="ds-vds-grid ds-vds-grid-monthly" cellspacing="0" cellpadding="0"><thead>'
            + grid.thead + '</thead><tbody>' + grid.tbody + '</tbody></table>';
    } else {
        var itemHead = isStore
            ? '<tr><th>Sr. No.</th><th>Part Number</th><th>Item Name</th><th>Unit</th><th>Qty(Store)</th><th>POUOM</th><th>POQty</th><th>Rate</th><th>Amount</th></tr>'
            : '<tr><th>Sr. No.</th><th>Part Number</th><th>Item Name</th><th>Rate Unit</th><th>Qty MT</th><th>Qty Pc</th><th>Qty MTRS</th><th>Rate</th><th>Amount</th></tr>';
        var itemRows = '';
        asList(lines).forEach(function (line, idx) {
            var amt = previewLineAmount(line, isStore);
            var sr = pickField(line, ['RowNo'], idx + 1);
            if (isStore) {
                itemRows += '<tr>'
                    + '<td class="c">' + escapePreviewHtml(sr) + '</td>'
                    + '<td>' + escapePreviewHtml(pickField(line, ['ItemCode'], '')) + '</td>'
                    + '<td>' + escapePreviewHtml(pickField(line, ['ItemName'], '')) + '</td>'
                    + '<td class="c">' + escapePreviewHtml(pickField(line, ['UnitItem'], '')) + '</td>'
                    + '<td class="r">' + formatPreviewNumber(pickField(line, ['QtyStore'], 0), 3) + '</td>'
                    + '<td class="c">' + escapePreviewHtml(pickField(line, ['POUOM'], '')) + '</td>'
                    + '<td class="r">' + formatPreviewNumber(pickField(line, ['QtyMTRS'], 0), 3) + '</td>'
                    + '<td class="r">' + formatPreviewNumber(pickField(line, ['Rate'], 0), 2) + '</td>'
                    + '<td class="r">' + formatPreviewNumber(amt, 2) + '</td>'
                    + '</tr>';
            } else {
                itemRows += '<tr>'
                    + '<td class="c">' + escapePreviewHtml(sr) + '</td>'
                    + '<td>' + escapePreviewHtml(pickField(line, ['ItemCode'], '')) + '</td>'
                    + '<td>' + escapePreviewHtml(pickField(line, ['ItemName'], '')) + '</td>'
                    + '<td class="c">' + escapePreviewHtml(pickField(line, ['RateUnit'], '')) + '</td>'
                    + '<td class="r">' + formatPreviewNumber(pickField(line, ['QtyMT'], 0), 3) + '</td>'
                    + '<td class="r">' + formatPreviewNumber(pickField(line, ['QtyPc'], 0), 0) + '</td>'
                    + '<td class="r">' + formatPreviewNumber(pickField(line, ['QtyMTRS'], 0), 2) + '</td>'
                    + '<td class="r">' + formatPreviewNumber(pickField(line, ['Rate'], 0), 2) + '</td>'
                    + '<td class="r">' + formatPreviewNumber(amt, 2) + '</td>'
                    + '</tr>';
            }
        });
        if (!itemRows) {
            itemRows = '<tr><td colspan="9" class="c ds-vds-muted">No item lines</td></tr>';
        }
        itemsTableHtml = '<table class="ds-vds-grid" cellspacing="0" cellpadding="0"><thead>' + itemHead
            + '</thead><tbody>' + itemRows + '</tbody></table>';
    }

    var headerLeft = '<div class="ds-vds-header-left">'
        + (gst ? '<div class="ds-vds-gstin">GSTIN : ' + escapePreviewHtml(gst) + '</div>' : '')
        + (email ? '<div>E-Mail : ' + escapePreviewHtml(email) + '</div>' : '')
        + '</div>';
    var headerRight = '<div class="ds-vds-header-right">'
        + '<div class="ds-vds-company-title">' + escapePreviewHtml(companyTitle) + '</div>';
    companyLines.forEach(function (line) {
        headerRight += '<div>' + escapePreviewHtml(line) + '</div>';
    });
    if (phone) headerRight += '<div>Phone No. : ' + escapePreviewHtml(phone) + '</div>';
    headerRight += '</div>';

    return ''
        + '<div class="ds-vds-print-sheet">'
        + '<div class="ds-vds-header-top">' + headerLeft + headerRight + '</div>'
        + '<h2 class="ds-vds-title">VENDOR DELIVERY SCHEDULE</h2>'
        + '<table class="ds-vds-meta" cellspacing="0" cellpadding="0">'
        + '<tr><td class="lbl">Delivery Schedule For The Month :</td><td>' + escapePreviewHtml(previewScheduleMonthLabel(header)) + '</td>'
        + '<td class="lbl">Schedule No. :</td><td>' + escapePreviewHtml(scheduleNo) + '</td></tr>'
        + '<tr><td class="lbl">Vendor Code</td><td>' + escapePreviewHtml(pickField(header, ['VendorCode'], '')) + '</td>'
        + '<td class="lbl">Amd No. :</td><td>&nbsp;</td></tr>'
        + '<tr><td class="lbl">Ref. Purchase Order No</td><td>' + escapePreviewHtml(pickField(header, ['RefPONo'], '')) + '</td>'
        + '<td class="lbl">Date :</td><td>' + escapePreviewHtml(formatListDisplayDate(pickField(header, ['EntryDate'], ''))) + '</td></tr>'
        + '<tr><td class="lbl">Vendor Name &amp; Address</td><td colspan="3"><strong>' + escapePreviewHtml(vendorName) + '</strong>'
        + (vendorAddr ? '<br/>' + escapePreviewHtml(vendorAddr) : '') + '</td></tr>'
        + '</table>'
        + '<p class="ds-vds-static-line"><strong>Following Schedule Indicate Effective Receipt</strong></p>'
        + itemsTableHtml
        + '<div class="ds-vds-footer">'
        + '<div class="ds-vds-special"><strong>Special Instruction :-</strong>'
        + previewSpecialInstructionHtml(pickField(header, ['RemarksDSP'], ''))
        + '</div>'
        + '<div class="ds-vds-for-co">For ' + escapePreviewHtml(companyName) + '</div>'
        + '<div class="ds-vds-sigs">'
        + '<div class="ds-vds-sig-col">'
        + '<h2 class="ds-vds-sig-name">' + (createdByUser ? escapePreviewHtml(createdByUser) : '&nbsp;') + '</h2>'
        + '<span>Asst. Manager (Purchase)</span></div>'
        + '<span>Dy. Manager (Materials)</span>'
        + '<span>AGM (Materials)</span>'
        + '</div>'
        + '</div>'
        + '</div>';
}

var G_DsPreviewHtml = '';

function getDsVdsPrintStyles() {
    return ''
        + 'html,body{margin:0;padding:0;background:#fff;}'
        + 'body{font-family:Arial,Helvetica,sans-serif;font-size:12px;padding:12mm 10mm;color:#111;box-sizing:border-box;}'
        + '*,*:before,*:after{box-sizing:inherit;}'
        + '.ds-vds-print-sheet{max-width:100%;}'
        + '.ds-vds-header-top{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:8px;gap:16px;}'
        + '.ds-vds-header-left{text-align:left;flex:0 0 42%;}'
        + '.ds-vds-header-right{text-align:right;flex:1;}'
        + '.ds-vds-gstin{font-weight:700;}'
        + '.ds-vds-company-title{font-weight:700;font-size:14px;text-transform:uppercase;margin-bottom:4px;}'
        + '.ds-vds-title{text-align:center;text-decoration:underline;margin:12px 0;font-size:15px;}'
        + '.ds-vds-meta,.ds-vds-grid{width:100%;border-collapse:collapse;margin-bottom:8px;table-layout:fixed;}'
        + '.ds-vds-meta td,.ds-vds-grid th,.ds-vds-grid td{border:1px solid #333;padding:4px 6px;vertical-align:top;word-wrap:break-word;}'
        + '.ds-vds-meta .lbl{font-weight:700;width:24%;}'
        + '.ds-vds-grid th{font-weight:700;text-align:center;background:#f3f3f3;font-size:11px;}'
        + '.ds-vds-grid-monthly th{font-size:10px;white-space:nowrap;}'
        + '.ds-vds-grid .r{text-align:right;}.ds-vds-grid .c{text-align:center;}'
        + '.ds-vds-static-line{text-align:center;margin:10px 0;}'
        + '.ds-vds-for-co{text-align:right;font-weight:700;margin-top:24px;}'
        + '.ds-vds-sigs{display:flex;justify-content:space-between;align-items:flex-end;margin-top:48px;font-size:11px;gap:12px;}'
        + '.ds-vds-sig-col{display:flex;flex-direction:column;align-items:flex-start;}'
        + '.ds-vds-sig-name{font-size:12px;font-weight:700;margin:0 0 32px 0;min-height:1em;}'
        + '.ds-vds-instructions{margin:6px 0 0 18px;padding:0;}'
        + '.ds-vds-muted{color:#6b7280;}'
        + '.ds-vds-total-row td{border-top:2px solid #333;}'
        + '@media print{body{padding:8mm 6mm;}@page{margin:10mm;}}';
}

function wrapDsVdsPreviewDocument(bodyHtml, title) {
    var docTitle = trim(title) || 'Vendor Delivery Schedule';
    return '<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
        + '<title>' + escapePreviewHtml(docTitle) + '</title><style>' + getDsVdsPrintStyles() + '</style></head><body>'
        + (bodyHtml || '') + '</body></html>';
}

function buildPoDeliveryPreviewDocument(header, lines) {
    return wrapDsVdsPreviewDocument(buildPoDeliveryPreviewHtml(header, lines));
}

function ensureDsPreviewModalInBody() {
    var backdrop = document.getElementById('dsPreviewBackdrop');
    if (backdrop && backdrop.parentElement !== document.body) {
        document.body.appendChild(backdrop);
    }
}

function closeDsPreviewModal() {
    $('#dsPreviewBackdrop').removeClass('show');
    document.body.classList.remove('ds-preview-open');
    var frame = document.getElementById('dsPreviewFrame');
    if (frame) frame.srcdoc = '';
    G_DsPreviewHtml = '';
}

function openDsPreviewModal(fullHtml) {
    ensureDsPreviewModalInBody();
    var frame = document.getElementById('dsPreviewFrame');
    G_DsPreviewHtml = fullHtml || '';
    if (frame) frame.srcdoc = G_DsPreviewHtml;
    $('#dsPreviewBackdrop').addClass('show');
    document.body.classList.add('ds-preview-open');
}

function dsOpenPrintWindow(fullHtml, mode) {
    if (!fullHtml) return false;
    var blobUrl = '';
    try {
        var blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8' });
        blobUrl = URL.createObjectURL(blob);
        var win = window.open(blobUrl, '_blank', 'width=920,height=760,scrollbars=yes,resizable=yes');
        if (!win) {
            toastr.warning('Allow pop-ups for print preview.');
            URL.revokeObjectURL(blobUrl);
            return false;
        }
        if (mode === 'print') {
            win.onload = function () {
                setTimeout(function () {
                    try {
                        win.focus();
                        win.print();
                    } catch (e) { /* ignore */ }
                }, 500);
            };
        }
        setTimeout(function () { URL.revokeObjectURL(blobUrl); }, 120000);
        return true;
    } catch (err) {
        if (blobUrl) URL.revokeObjectURL(blobUrl);
        return false;
    }
}

function printDsPreviewModal() {
    var frame = document.getElementById('dsPreviewFrame');
    if (frame && frame.contentWindow && G_DsPreviewHtml) {
        try {
            frame.contentWindow.focus();
            frame.contentWindow.print();
            return;
        } catch (e) { /* fallback below */ }
    }
    if (G_DsPreviewHtml) dsOpenPrintWindow(G_DsPreviewHtml, 'print');
}

function loadPoDeliveryPreviewDocument(entryNo, finYear) {
    return DeliveryScheduleService.GetPoDeliveryPreview(
        deliveryScheduleApiOtherParameter(),
        entryNo,
        finYear,
        SILENT_API
    ).then(function (res) {
        if (String(pickField(res, ['Status', 'status'], 'N')).toUpperCase() !== 'Y') {
            toastr.warning(pickField(res, ['Msg', 'msg'], 'Preview not available.'));
            return null;
        }
        var header = res.Header || res.header || null;
        var lines = res.Lines || res.lines || [];
        if (!header) {
            toastr.warning('Preview data not found.');
            return null;
        }
        return buildPoDeliveryPreviewDocument(header, lines);
    });
}

window.PrintPoDeliveryScheduleEntry = function (entryNo, mode, finYearOpt) {
    if (G_ScheduleMode !== 'PO') return;
    var en = parseInt(entryNo, 10) || 0;
    if (!en) return;
    var fy = trim(finYearOpt) || requireListFinYear(en);
    if (!fy) return;
    var printMode = (mode || 'preview').toLowerCase();
    Showloader();
    loadPoDeliveryPreviewDocument(en, fy).then(function (docHtml) {
        if (!docHtml) return;
        if (printMode === 'print') {
            if (!dsOpenPrintWindow(docHtml, 'print')) {
                openDsPreviewModal(docHtml);
                toastr.info('Use Print in the preview toolbar if the print dialog did not open.');
            }
            return;
        }
        openDsPreviewModal(docHtml);
    }).catch(function () {
        toastr.error('Preview failed. Deploy GET_PO_DELIVERY_PREVIEW in USP_WebAPI_DeliverySchedule.');
    }).finally(HideLoader);
};

window.PreviewPoDeliveryScheduleEntry = function (entryNo) {
    PrintPoDeliveryScheduleEntry(entryNo, 'preview');
};

window.PrintPoDeliveryScheduleFromDetail = function (mode) {
    if (G_ScheduleMode !== 'PO') return;
    var en = parseInt(getEntryNoForSave(), 10) || 0;
    if (!en) {
        toastr.warning('Entry No is required for print.');
        return;
    }
    var fy = trim(G_EntryFinYear) || getFinYear();
    if (!fy) {
        toastr.warning('FinYear is missing for this entry.');
        return;
    }
    PrintPoDeliveryScheduleEntry(en, mode || 'preview', fy);
};

$(document).ready(function () {
    G_ScheduleMode = resolveScheduleMode();
    normalizeDeliveryScheduleUrl();
    applyModeToUi();

    $('#btnDsListNew').on('click', function () {
        window.OpenNewDeliveryScheduleEntry();
    });
    $('#dsBtnCancelDelete').on('click', closeDsDeleteModal);
    $('#dsBtnConfirmDelete').on('click', function () {
        window.DoDeleteDeliverySchedule();
    });
    $('#dsBtnCancelVerify').on('click', closeDsVerifyModal);
    $('#dsBtnConfirmVerify').on('click', function () {
        window.DoVerifyDeliverySchedule();
    });
    $('#dsBtnPreviewClose').on('click', closeDsPreviewModal);
    $('#dsBtnPreviewPrint').on('click', printDsPreviewModal);
    $('#btnDsPrintPreview').on('click', function () {
        PrintPoDeliveryScheduleFromDetail('preview');
    });
    $('#btnDsPrint').on('click', function () {
        PrintPoDeliveryScheduleFromDetail('print');
    });
    $('#dsPreviewBackdrop').on('click', function (e) {
        if (e.target === this || $(e.target).is('.ds-preview-dialog__backdrop')) closeDsPreviewModal();
    });
    if (!document._dsPreviewEscBound) {
        document._dsPreviewEscBound = true;
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && $('#dsPreviewBackdrop').hasClass('show')) closeDsPreviewModal();
        });
    }

    loadDsEditAfterVerifyRight().then(function () {
        showDsListPanel();
    });
});