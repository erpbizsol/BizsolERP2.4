import { DeliveryScheduleService } from '../../Bizsol.WebERP.UI.Shared/js/JSServices/DeliveryScheduleService.js';
import { BizSolHelperFunction } from '../../Bizsol.WebERP.UI.Shared/js/HelperFunction.js';
import { MenuService } from '../../Bizsol.WebERP.UI.Shared/js/JSServices/MenuServices.js';
import { BranchDetailsFunction } from '../../Bizsol.WebERP.UI.Shared/js/BranchdetailsFunction.js?v=branch-fn-v11';
import { initializeObjectlistControl } from '../../Bizsol.WebERP.UI.Shared/js/Pages/CustomControl/_ObjectListControlPage.js';

var DS_BUYER_PO_OBJECT_LIST_MODAL_ID = 'DeliveryScheduleBuyerPoObjectListModal';
var DS_PO_OBJECT_LIST_MODAL_ID = 'DeliverySchedulePoObjectListModal';
var G_DsBuyerPoLookupField = '';
var G_DsPoLookupField = '';
var G_DsBuyerPoObjectListRows = [];
var G_BuyerPendingLookupLoaded = false;
var G_BuyerPendingClients = [];
var G_BuyerPendingOrdersAll = [];
var G_PoPendingLookupLoaded = false;
var G_PoPendingLookupEntryType = '';
var G_PoPendingVendors = [];
var G_PoPendingOrdersAll = [];
var G_DsPoObjectListRows = [];
var G_DsPartyLookupHandlersWired = false;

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
/** UserModuleMaster.ModuleDesp for rights (from menu; POR vs Store differ). */
var G_DsRightsModuleName = '';
/** FinYear from list row or loaded entry (edit/view/delete/verify/save). */
var G_EntryFinYear = '';
var G_DeleteFinYear = '';
var G_VerifyFinYear = '';
var G_PendingEntryNo = '';
var G_BuyerOrderDateIso = '';
var G_PoDateIso = '';
var DS_ENTRY_NO_AUTO_LABEL = 'Auto-Generated';
/** User Options Details option name (Delivery Schedule modules). */
var DS_OPTION_EDIT_AFTER_VERIFY = 'Edit After Verify';
var DS_MSG_BUYER_DISPATCHED = 'This Delivery Schedule is already Dispatched.';
var DS_MSG_BUYER_DELETE_BLOCKED = 'Cannot delete this entry. Dispatched quantity exceeds remaining schedule quantity.';
var G_BuyerEntryDispatched = false;
var G_PoEntryDispatched = false;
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
    return 'Week' + String(weekNo) + ' (Qty)';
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

/**
 * Edit monthly PO grid: UDF month-weeks omit past weeks (@WeekEnd < today). Saved entry may still
 * have qty in those weeks — union them so columns match preview/print.
 */
function mergePoMonthWeeksFromSavedDetailRows(rows) {
    if (!poMonthlyWeekModeEligible()) return;
    var byNo = {};
    G_PoMonthWeeks.forEach(function (w) {
        byNo[w.weekNo] = w;
    });
    asList(rows).forEach(function (row) {
        var wk = parseInt(pickField(row, ['WeekNo', 'Week No'], 0), 10) || 0;
        if (wk <= 0) return;
        var from = toIsoDateOnly(pickField(row, ['DeliveryFromDate'], ''))
            || trim(pickField(row, ['DeliveryFromDate'], ''));
        var to = toIsoDateOnly(pickField(row, ['DeliveryToDate'], ''))
            || trim(pickField(row, ['DeliveryToDate'], ''));
        if (byNo[wk]) {
            if (!trim(byNo[wk].weekStart) && from) byNo[wk].weekStart = from;
            if (!trim(byNo[wk].weekEnd) && to) byNo[wk].weekEnd = to;
            return;
        }
        byNo[wk] = { weekNo: wk, weekStart: from, weekEnd: to };
        G_PoMonthWeeks.push(byNo[wk]);
    });
    G_PoMonthWeeks.sort(function (a, b) { return a.weekNo - b.weekNo; });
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

function refreshDsItemGridColumnExpand() {
    var table = document.getElementById('tblDsItems');
    if (!table || !table.tHead || !table.tHead.rows.length) return;
    if (typeof window.bizsolEnableManualColumnExpand === 'function') {
        window.bizsolEnableManualColumnExpand('tblDsItems');
    } else if (typeof window.bizsolScanManualColumnTables === 'function') {
        window.bizsolScanManualColumnTables();
    }
}

function applyItemGridHeader(lines) {
    var $tr = $('#theadDsItems tr').empty();
    $tr.append('<th class="text-center ds-col-sno" style="width:56px">S.No.</th>');
    $tr.append('<th style="width:140px">Item Code</th>');
    $tr.append('<th>Item Name</th>');
    if (isPoStoreMonthlyWeekGrid()) {
        $tr.append('<th class="text-center" style="width:90px">Unit</th>');
        G_PoMonthWeeks.forEach(function (w) {
            $tr.append('<th class="text-end" style="width:100px">' + poWeekStoreQtyColumnLabel(w.weekNo)
                + ' <span class="text-danger">*</span></th>');
        });
        $tr.append('<th class="text-center" style="width:90px">PO UOM</th>');
        G_PoMonthWeeks.forEach(function (w) {
            $tr.append('<th class="text-end" style="width:100px">' + poWeekPoQtyColumnLabel(w.weekNo)
                + ' <span class="text-danger">*</span></th>');
        });
        $tr.append('<th class="text-end" style="width:90px">Total POQty</th>');
        $tr.append('<th class="text-end" style="width:100px">Rate</th>');
        $tr.append('<th class="text-end" style="width:120px">Amount</th>');
        refreshDsItemGridColumnExpand();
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
        refreshDsItemGridColumnExpand();
        return;
    }
    if (isPoStoreSchedule()) {
        $tr.append('<th class="text-center" style="width:90px">Unit</th>');
        $tr.append('<th class="text-end" style="width:100px">Qty(Store) <span class="text-danger">*</span></th>');
        $tr.append('<th class="text-center" style="width:90px">PO UOM</th>');
        $tr.append('<th class="text-end" style="width:100px">POQty <span class="text-danger">*</span></th>');
        $tr.append('<th class="text-end" style="width:100px">Rate</th>');
        $tr.append('<th class="text-end" style="width:120px">Amount</th>');
        refreshDsItemGridColumnExpand();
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
    refreshDsItemGridColumnExpand();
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
        el.setCustomValidity('');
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
        this.setCustomValidity('');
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
        el.setCustomValidity('');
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

/** Row Amount on monthly week grids: Total Qty (sum of week qtys) × Rate. */
function rowAmountForGrid($tr, line) {
    var rate = parseNum(line && line.rate);
    if (!rate) return 0;
    if (isPoStoreMonthlyWeekGrid()) {
        var poSum = 0;
        $tr.find('.ds-week-poqty').each(function () {
            poSum += parseNum($(this).val());
        });
        if (poSum <= 0) return 0;
        return poSum * rate;
    }
    if (isPorMonthlyWeekGrid()) {
        var porSum = 0;
        $tr.find('.ds-week-qty').each(function () {
            porSum += parseNum($(this).val());
        });
        if (porSum <= 0) return 0;
        return porSum * rate;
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
    var md = getModuleDespFromUrl();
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

/** ModuleDesp from URL via BizSolHelperFunction.getUrlVars (+ treated as space, like form query strings). */
function decodeModuleDespFromUrl(raw) {
    if (raw == null || raw === '') return '';
    return trim(decodeURIComponent(String(raw).replace(/\+/g, ' ')));
}

function getModuleDespFromUrl() {
    return decodeModuleDespFromUrl(BizSolHelperFunction.getUrlVars().ModuleDesp);
}

/** Set #ERPHeading from menu ModuleDesp (used for titles + CheckModuleOptionRight). */
function syncDsHeadingFromUrl() {
    var md = getModuleDespFromUrl();
    if (md && md !== 'undefined') {
        $('#ERPHeading').text(BizSolHelperFunction.ToWithSpace(md));
    }
}

/**
 * Query string with %20 (encodeURIComponent) — not '+' from URLSearchParams.toString().
 * Matches other ERP screens (Buyer PO, Store menus).
 */
function buildCanonicalDeliveryScheduleQuery() {
    var parts = ['EntryType=' + encodeURIComponent(getEntryTypeParam())];
    var md = getModuleDespFromUrl();
    if (md) parts.push('ModuleDesp=' + encodeURIComponent(md));
    return parts.join('&');
}

/**
 * Keep ModuleDesp + EntryType (SO/POR/POS); drop legacy query keys; fix + encoding in address bar.
 */
function normalizeDeliveryScheduleUrl() {
    try {
        var url = new URL(window.location.href);
        var legacyKeys = ['ScheduleMode', 'EntryNo', 'view', 'FormMode'];
        var hadLegacy = false;
        legacyKeys.forEach(function (key) {
            if (url.searchParams.has(key)) hadLegacy = true;
        });
        var entry = trim(url.searchParams.get('EntryType')).toUpperCase();
        if (entry === 'PO') hadLegacy = true;

        var canonical = buildCanonicalDeliveryScheduleQuery();
        var current = (window.location.search || '').replace(/^\?/, '');
        if (!hadLegacy && current === canonical) return;

        window.history.replaceState({}, '', url.pathname + '?' + canonical);
    } catch (e) { /* ignore */ }
}

function applyModeToUi() {
    var isPo = G_ScheduleMode === 'PO';
    $('#hfScheduleMode').val(G_ScheduleMode);
    $('#dsPage').attr('data-schedule-mode', G_ScheduleMode);
    syncDsHeadingFromUrl();
    var heading = getDsModuleName();
    $('#dsFormTitle').text(heading);
    $('#dsListHeaderTitle').text(heading);
    $('#dsFormSub').text('Delivery schedule entry');
    $('#dsClientCol').toggle(!isPo);
    $('#dsVendorCol').toggle(isPo);
    $('#dsOrderDateCol').toggle(!isPo);
    $('#dsBuyerPoNoCol').toggle(!isPo);
    $('#dsBuyerPoDateCol').toggle(!isPo);
    $('#dsPoDateCol').toggle(isPo);
    $('#lblPartyOrder').html(isPo
        ? 'PO No. <span class="text-danger">*</span>'
        : 'Order No <span class="text-danger">*</span>');
    if (isPo) {
        $('#dsPartyHint').show();
    } else {
        $('#dsPartyHint').hide();
    }
    $('#dsPage').toggleClass('ds-buyer-field-layout', G_ScheduleMode === 'BUYER');
    $('#dsPage').toggleClass('ds-po-field-layout', isPo);
    applyScheduleFieldLayout();
    updateBuyerOrderLinesPanel();
    refreshPartyLookupUi();
}

/**
 * Buyer PO (SO): row1 = Entry No, Entry Date, Client, Order No;
 * row2 = Order Date, Buyer PO No, Buyer PO Date, Schedule Type.
 * PO (RM / Store): row1 = Entry No, Entry Date, Vendor, PO No.;
 * row2 = PO Date, Schedule Type (+ monthly/period extras).
 */
function applyScheduleFieldLayout() {
    var $primary = $('#dsScheduleRowPrimary');
    var $secondary = $('#dsScheduleRowSecondary');
    var $extras = $secondary.find('.ds-schedule-extra');
    if (G_ScheduleMode === 'BUYER') {
        ['#dsEntryNoCol', '#dsEntryDateCol', '#dsClientCol', '#dsOrderNoCol'].forEach(function (sel) {
            $(sel).appendTo($primary);
        });
        ['#dsOrderDateCol', '#dsBuyerPoNoCol', '#dsBuyerPoDateCol', '#dsScheduleTypeCol'].forEach(function (sel) {
            $(sel).appendTo($secondary);
        });
        $extras.appendTo($secondary);
        return;
    }
    if (G_ScheduleMode === 'PO') {
        ['#dsEntryNoCol', '#dsEntryDateCol', '#dsVendorCol', '#dsOrderNoCol'].forEach(function (sel) {
            $(sel).appendTo($primary);
        });
        ['#dsPoDateCol', '#dsScheduleTypeCol'].forEach(function (sel) {
            $(sel).appendTo($secondary);
        });
        $extras.appendTo($secondary);
    }
}

function buyerHasClientOrOrderSelected() {
    return getSelectedCustomerCode() > 0 || trim($('#ddlPendingOrderNo').val()) !== '';
}

/** Buyer PO: show order-line grid after Client or Order No is chosen. */
function updateBuyerOrderLinesPanel() {
    if (G_ScheduleMode !== 'BUYER') {
        $('#dsOrderLinesBlock').show();
        return;
    }
    var show = buyerHasClientOrOrderSelected() || G_OrderLines.length > 0;
    $('#dsOrderLinesBlock').toggle(show);
    if (!show) return;
    applyItemGridHeader(G_OrderLines.length ? G_OrderLines : []);
    if (!G_OrderLines.length) {
        var msg = trim($('#ddlPendingOrderNo').val())
            ? 'Loading item lines…'
            : 'Select order to load item lines.';
        $('#tbodyDsItems').html(itemGridPlaceholder(msg));
    }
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
    $('#txtDsBuyerPoLookup').val('');
    $('#txtBuyerPoDate').val('');
    if (G_ScheduleMode === 'BUYER') {
        $('#txtEntryDate').removeAttr('min');
    }
}

function setBuyerPoRefDisplay(buyerPoNo, buyerPoDateIso) {
    if (G_ScheduleMode !== 'BUYER') return;
    var no = trim(buyerPoNo);
    $('#txtBuyerPoNo').val(no);
    $('#txtDsBuyerPoLookup').val(no);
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
        if (G_ScheduleMode === 'BUYER' && G_OrderLines.length) {
            recalcItemGridAmounts();
        }
    } else {
        refreshPoMonthlyGridIfNeeded().then(function () {
            if (G_OrderLines.length && G_ScheduleMode === 'PO'
                && (isPoRegularSchedule() || isPoStoreSchedule())) {
                bindItemGrid(G_OrderLines);
            } else if (G_OrderLines.length) {
                bindItemGrid(G_OrderLines);
            } else {
                recalcItemGridAmounts();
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
    if (G_ScheduleMode === 'BUYER') {
        updateBuyerOrderLinesPanel();
        if (buyerHasClientOrOrderSelected()) {
            $('#tbodyDsItems').html(itemGridPlaceholder('Select order to load item lines.'));
        }
    } else {
        $('#tbodyDsItems').html(itemGridPlaceholder());
    }
}

function clearForm(keepEntryMeta) {
    if (!keepEntryMeta) {
        G_EntryVerified = false;
        G_BuyerEntryDispatched = false;
        G_PoEntryDispatched = false;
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
    $('#ddlPendingOrderNo').val('');
    triggerPartyDdlChange($('#ddlPendingOrderNo'));
    $('#txtDsClientLookup, #txtDsOrderLookup, #txtDsBuyerPoLookup, #txtDsVendorLookup').val('');
    updateBuyerOrderLinesPanel();
}

function bindOrderDropdown(list) {
    G_PendingOrders = asList(list);
    var $ddl = $('#ddlPendingOrderNo');
    destroyPartyDropdownSelect2($ddl);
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
    initPartyDropdownSelect2($ddl);
    if (G_LoadingEntryDetail && G_PendingOrderRestore) {
        applySavedOrderToDropdown(G_PendingOrderRestore.orderNo, G_PendingOrderRestore.masterCode);
    }
    syncPartyLookupFromDropdowns();
    refreshPartyLookupUi();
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

function mapBuyerPendingOrderRows(rows) {
    return asList(rows).map(function (row) {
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
}

function parseBuyerClientsAndOrdersResponse(res) {
    if (!res) return { clients: [], orders: [] };
    return {
        clients: asList(res.Clients || res.clients),
        orders: asList(res.Orders || res.orders)
    };
}

/** USP_WebAPI_DeliverySchedule @Mode = GET_PENDING_BUYER_CLIENTS_AND_ORDERS (clients + orders). */
function loadBuyerPendingLookup(forceRefresh) {
    if (G_BuyerPendingLookupLoaded && !forceRefresh) {
        return Promise.resolve({
            clients: G_BuyerPendingClients,
            orders: G_BuyerPendingOrdersAll
        });
    }
    return DeliveryScheduleService.GetPendingBuyerClientsAndOrders(0, SILENT_API).then(function (res) {
        var parsed = parseBuyerClientsAndOrdersResponse(res);
        G_BuyerPendingClients = parsed.clients;
        G_BuyerPendingOrdersAll = mapBuyerPendingOrderRows(parsed.orders);
        G_BuyerPendingLookupLoaded = true;
        G_DsBuyerPoObjectListRows = [];
        return { clients: G_BuyerPendingClients, orders: G_BuyerPendingOrdersAll };
    });
}

function fetchPendingBuyerOrders() {
    var clientCode = parseInt($('#ddlClient').val(), 10) || 0;
    return loadBuyerPendingLookup(false).then(function (data) {
        var list = data.orders;
        if (clientCode > 0) {
            list = list.filter(function (row) {
                return String(row.CustomerMaster_Code || '') === String(clientCode);
            });
        }
        if (list.length) return list;
        return Promise.reject(new Error('empty'));
    });
}

function isBuyerPoLookupUi() {
    return G_ScheduleMode === 'BUYER';
}

function isPoPartyLookupUi() {
    return G_ScheduleMode === 'PO';
}

/** Entry panel: hidden party dropdown replaced by object-list (order / PO no. only). */
function isPartyDdlHiddenByLookup($ddl) {
    if (!$('#dsEntryPanel').is(':visible')) return false;
    if (!$ddl || !$ddl.length) return false;
    var id = trim($ddl.attr('id') || '');
    if (id === 'ddlPendingOrderNo' && (G_ScheduleMode === 'BUYER' || G_ScheduleMode === 'PO')) return true;
    return false;
}

function destroyPartyDropdownSelect2($ddl) {
    if (!$ddl || !$ddl.length) return;
    if ($ddl.data('select2')) {
        try { $ddl.select2('destroy'); } catch (e) { /* ignore */ }
    }
    $ddl.next('.select2-container').remove();
}

function initPartyDropdownSelect2($ddl) {
    destroyPartyDropdownSelect2($ddl);
    if (isPartyDdlHiddenByLookup($ddl)) return;
    $ddl.select2({ width: '100%' });
}

function triggerPartyDdlChange($ddl) {
    if (!$ddl || !$ddl.length) return;
    if (isPartyDdlHiddenByLookup($ddl)) {
        $ddl.trigger('change');
        return;
    }
    if ($ddl.data('select2')) $ddl.trigger('change.select2');
    else $ddl.trigger('change');
}

function parseDsPartyObjectListOpen(value) {
    var typed = String(value == null ? '' : value);
    var raw = typed.trim();
    var cleaned = raw.replace(/\*/g, '').trim();
    var isBrowse = cleaned === '' || cleaned === '.' || cleaned === '..';
    return {
        typed: typed,
        matchType: 'contains',
        searchValue: isBrowse ? '.' : cleaned
    };
}

/** Pick object-list column like MSM field-aware lookup; widen to all columns for order fragments (e.g. 002). */
function dsPartySearchIsBrowse(searchValue) {
    var s = trim(searchValue);
    return !s || s === '.';
}

function looksLikeBuyerOrderNoText(s) {
    s = trim(s);
    if (!s) return false;
    if (/^AF-/i.test(s)) return true;
    return /\d+-\d{2}-\d{2}/.test(s);
}

var DS_BUYER_PO_OBJLIST_SEARCH_FIELDS = ['Client', 'Order No', 'Order Date', 'Buyer PO No', 'Buyer PO Date'];
var DS_PO_OBJLIST_SEARCH_FIELDS = ['Vendor', 'PO No.', 'PO Date'];

function dsObjListMatchValue(cellValue, term, matchType) {
    var val = String(cellValue == null ? '' : cellValue).toLowerCase();
    var t = String(term || '').toLowerCase();
    if (!t) return true;
    if (matchType === 'startswith') return val.indexOf(t) === 0;
    if (matchType === 'endswith') return val.length >= t.length && val.lastIndexOf(t) === val.length - t.length;
    return val.indexOf(t) >= 0;
}

/**
 * When Order / PO No. lookup runs, restrict to the client or vendor already chosen
 * (same rule as fetchPendingBuyerOrders / fetchPendingPoOrders).
 */
function filterDsPartyObjectListBySelectedParty(list, lookupField) {
    if (!list || !list.length) return list || [];
    if (G_ScheduleMode === 'BUYER' && (lookupField === 'order' || lookupField === 'buyerpono')) {
        var clientCode = parseInt($('#ddlClient').val(), 10) || 0;
        if (clientCode > 0) {
            return list.filter(function (row) {
                return String(row.CustomerMaster_Code || '') === String(clientCode);
            });
        }
    }
    if (G_ScheduleMode === 'PO' && lookupField === 'pono') {
        var vendorCode = getSelectedVendorCode();
        if (vendorCode > 0) {
            return list.filter(function (row) {
                return String(row.VendorMaster_Code || '') === String(vendorCode);
            });
        }
    }
    return list;
}

/** Pre-filter rows before object list (keeps shared control unchanged). */
function filterDsPartyObjectListRows(list, searchValue, filterColumn, matchType, allSearchFields) {
    if (!list || !list.length) return [];
    if (dsPartySearchIsBrowse(searchValue)) return list;
    var term = trim(searchValue);
    if (!term) return list;
    var field = trim(filterColumn);
    var fields = field ? [field] : (allSearchFields || []);
    return list.filter(function (row) {
        if (field) {
            return dsObjListMatchValue(row[field], term, matchType);
        }
        return fields.some(function (f) {
            return dsObjListMatchValue(row[f], term, matchType);
        });
    });
}

function resolveDsPartyObjectListFilterColumn(field, searchValue) {
    var s = trim(searchValue);
    var browse = dsPartySearchIsBrowse(s);
    if (G_ScheduleMode === 'BUYER') {
        if (browse) {
            if (field === 'order') return 'Order No';
            if (field === 'buyerpono') return 'Buyer PO No';
            return 'Client';
        }
        if (field === 'buyerpono') return 'Buyer PO No';
        if (looksLikeBuyerOrderNoText(s)) return 'Order No';
        if (/^\d+$/.test(s)) return '';
        if (field === 'order') return 'Order No';
        return 'Client';
    }
    if (G_ScheduleMode === 'PO') {
        if (browse) return field === 'pono' ? 'PO No.' : 'Vendor';
        if (field === 'pono' || (/^\d+$/.test(s) && field !== 'vendor')) return 'PO No.';
        if (/^\d+$/.test(s)) return '';
        return field === 'pono' ? 'PO No.' : 'Vendor';
    }
    return '';
}

/** Same rules as Maintenance Schedule Master item lookup. */
function shouldOpenDsPartyList(typedValue, selectedCode, selectedName) {
    var raw = trim(typedValue);
    if (!raw) return false;
    if (raw === '.' || raw === '..' || raw.indexOf('*') === 0) return true;
    if (!trim(selectedCode)) return true;
    return raw !== trim(selectedName);
}

function dsResolvePartyObjectListMatches(list, open, defaultCol) {
    if (!list || !list.length) return { matches: [], browse: false };
    if (dsPartySearchIsBrowse(open.searchValue)) return { matches: list, browse: true };
    var searchFields = G_ScheduleMode === 'BUYER'
        ? DS_BUYER_PO_OBJLIST_SEARCH_FIELDS
        : DS_PO_OBJLIST_SEARCH_FIELDS;
    var matches = filterDsPartyObjectListRows(
        list, open.searchValue, defaultCol, open.matchType, searchFields);
    return { matches: matches, browse: false };
}

function resolveDsPartyLookupFromInput($input) {
    var id = trim($input.attr('id'));
    if (G_ScheduleMode === 'BUYER') {
        if (id === 'txtDsOrderLookup') {
            var on = trim($('#ddlPendingOrderNo').val());
            return {
                field: 'order',
                selectedCode: on,
                selectedName: on ? (trim($('#ddlPendingOrderNo option:selected').text()) || on) : ''
            };
        }
        if (id === 'txtDsBuyerPoLookup') {
            // Committed value only (hidden) — same as Order No. uses ddl, not lookup text while typing.
            var bpCommitted = trim($('#txtBuyerPoNo').val());
            return {
                field: 'buyerpono',
                selectedCode: bpCommitted,
                selectedName: bpCommitted
            };
        }
        if (id === 'txtDsClientLookup') {
            var cc = trim($('#ddlClient').val());
            return {
                field: 'client',
                selectedCode: cc,
                selectedName: cc ? trim($('#ddlClient option:selected').text()) : ''
            };
        }
        return null;
    }
    if (G_ScheduleMode === 'PO') {
        if (id === 'txtDsOrderLookup') {
            var po = trim($('#ddlPendingOrderNo').val());
            return {
                field: 'pono',
                selectedCode: po,
                selectedName: po ? (trim($('#ddlPendingOrderNo option:selected').text()) || po) : ''
            };
        }
        return null;
    }
    return null;
}

function focusNextDsPartyLookupField($input) {
    var selectors = G_ScheduleMode === 'BUYER'
        ? ['#txtDsOrderLookup', '#txtDsBuyerPoLookup', '#ddlScheduleType', '#txtDeliveryMonth', '#txtDeliveryFrom']
        : ['#txtDsOrderLookup', '#ddlScheduleType', '#txtDeliveryMonth', '#txtDeliveryFrom'];
    var fields = [];
    selectors.forEach(function (sel) {
        var $el = $(sel);
        if ($el.length && $el.is(':visible') && !$el.prop('disabled')) fields.push($el[0]);
    });
    var idx = fields.indexOf($input[0]);
    if (idx >= 0 && idx < fields.length - 1) {
        fields[idx + 1].focus();
        return;
    }
    if (G_ScheduleMode === 'BUYER' && $('#txtDsOrderLookup').is(':visible') && $input.attr('id') !== 'txtDsOrderLookup') {
        $('#txtDsOrderLookup').focus();
    }
}

function buyerPoClientNameMapFromDropdown() {
    var map = {};
    $('#ddlClient option').each(function () {
        var code = trim($(this).val());
        if (!code || code === '0') return;
        map[code] = trim($(this).text());
    });
    return map;
}

function buildDsBuyerPoObjectListRows(orderRows, clientNameByCode) {
    clientNameByCode = clientNameByCode || buyerPoClientNameMapFromDropdown();
    return asList(orderRows).map(function (row) {
        var orderNo = trim(pickField(row, ['OrderNo', 'Desp', 'Order No'], ''));
        if (!orderNo) return null;
        var cust = String(pickField(row, ['CustomerMaster_Code', 'CustomerMaster Code'], ''));
        var odIso = toIsoDateOnly(pickField(row, ['OrderDate', 'Order Date'], ''));
        var bpIso = toIsoDateOnly(pickField(row, ['BuyerPODate', 'buyerpodate'], ''));
        var buyerPoNo = trim(pickField(row, ['BuyerPONo', 'BuyerPONo'], ''));
        var master = pickField(row, ['BuyerPOMaster_Code', 'BuyerpoMaster_Code'], '');
        var clientName = clientNameByCode[cust] || '';
        return {
            Client: clientName || '—',
            'Order No': orderNo,
            'Order Date': formatListDisplayDate(odIso) || '—',
            'Buyer PO No': buyerPoNo || '—',
            'Buyer PO Date': formatListDisplayDate(bpIso) || '—',
            Code: orderNo,
            OrderNo: orderNo,
            CustomerMaster_Code: cust,
            BuyerPOMaster_Code: master,
            OrderDateIso: odIso,
            BuyerPONo: buyerPoNo,
            BuyerPODateIso: bpIso
        };
    }).filter(Boolean);
}

function loadDsBuyerPoObjectListRows() {
    if (G_DsBuyerPoObjectListRows.length) return Promise.resolve(G_DsBuyerPoObjectListRows);
    return loadBuyerPendingLookup(false).then(function (data) {
        if (!data.orders.length) return [];
        var clientMap = buyerPoClientNameMapFromDropdown();
        data.clients.forEach(function (c) {
            var code = String(pickField(c, ['CustomerMaster_Code', 'Code'], ''));
            if (!code || code === '0') return;
            clientMap[code] = pickField(c, ['Desp', 'AccountDesp'], '') || code;
        });
        G_DsBuyerPoObjectListRows = buildDsBuyerPoObjectListRows(data.orders, clientMap);
        return G_DsBuyerPoObjectListRows;
    }).catch(function () {
        G_DsBuyerPoObjectListRows = [];
        return [];
    });
}

function syncBuyerPoLookupFromDropdowns() {
    if (G_ScheduleMode !== 'BUYER') return;
    var clientCode = trim($('#ddlClient').val());
    var clientText = '';
    if (clientCode) {
        clientText = trim($('#ddlClient option:selected').text());
        if (!clientText || clientText.indexOf('--') === 0) clientText = buyerPoClientNameMapFromDropdown()[clientCode] || '';
    }
    $('#txtDsClientLookup').val(clientText);
    var orderVal = trim($('#ddlPendingOrderNo').val());
    var orderText = orderVal ? (trim($('#ddlPendingOrderNo option:selected').text()) || orderVal) : '';
    $('#txtDsOrderLookup').val(orderText);
}

function syncPoLookupFromDropdowns() {
    if (G_ScheduleMode !== 'PO') return;
    var vendorCode = trim($('#ddlVendor').val());
    var vendorText = '';
    if (vendorCode) {
        vendorText = trim($('#ddlVendor option:selected').text());
        if (!vendorText || vendorText.indexOf('--') === 0) {
            vendorText = poVendorNameMapFromDropdown()[vendorCode] || '';
        }
    }
    $('#txtDsVendorLookup').val(vendorText);
    var orderVal = trim($('#ddlPendingOrderNo').val());
    var orderText = orderVal ? (trim($('#ddlPendingOrderNo option:selected').text()) || orderVal) : '';
    $('#txtDsOrderLookup').val(orderText);
    var buyerPoNo = '';
    if (orderVal) {
        buyerPoNo = trim($('#ddlPendingOrderNo option:selected').attr('data-buyer-po-no'));
    }
    if (!buyerPoNo) buyerPoNo = trim($('#txtBuyerPoNo').val());
    $('#txtDsBuyerPoLookup').val(buyerPoNo);
}

function syncPartyLookupFromDropdowns() {
    syncBuyerPoLookupFromDropdowns();
    syncPoLookupFromDropdowns();
}

function refreshPartyLookupUi() {
    var buyer = G_ScheduleMode === 'BUYER';
    var po = G_ScheduleMode === 'PO';
    var onEntry = $('#dsEntryPanel').is(':visible');
    var useLookup = (buyer || po) && onEntry;
    $('#txtDsClientLookup').hide();
    $('#txtDsVendorLookup').hide();
    $('#txtDsBuyerPoLookup').toggle(buyer && useLookup);
    $('#txtDsOrderLookup').toggle(useLookup);
    if (!useLookup) {
        $('#ddlClient, #ddlPendingOrderNo, #ddlVendor').removeClass('ds-select-value-only');
        if (buyer) initPartyDropdownSelect2($('#ddlClient'));
        if (po) initPartyDropdownSelect2($('#ddlVendor'));
        return;
    }
    if (buyer) {
        initPartyDropdownSelect2($('#ddlClient'));
        destroyPartyDropdownSelect2($('#ddlPendingOrderNo'));
    }
    if (po) {
        initPartyDropdownSelect2($('#ddlVendor'));
        destroyPartyDropdownSelect2($('#ddlPendingOrderNo'));
    }
    var lockParty = G_EntryMode === 'view' || G_EntryMode === 'edit';
    $('#txtDsOrderLookup, #txtDsBuyerPoLookup')
        .prop('readonly', lockParty)
        .prop('disabled', lockParty);
    syncPartyLookupFromDropdowns();
}

function ensureBuyerClientOption(customerCode, clientName) {
    var cc = trim(customerCode);
    if (!cc || cc === '0') return;
    var $ddl = $('#ddlClient');
    if ($ddl.find('option[value="' + cc + '"]').length) return;
    var label = trim(clientName) || cc;
    $ddl.append($('<option>', { value: cc, text: label }));
}

function ensureBuyerPendingOrderOption(picked) {
    if (!picked) return;
    var orderNo = trim(picked.OrderNo || picked['Order No']);
    var mc = String(picked.BuyerPOMaster_Code || '');
    var cc = String(picked.CustomerMaster_Code || '');
    if (!orderNo) return;
    var $ddl = $('#ddlPendingOrderNo');
    if (!$ddl.find('option[value="' + orderNo.replace(/"/g, '\\"') + '"]').length) {
        var $opt = $('<option>', { value: orderNo, text: orderNo });
        if (mc) $opt.attr('data-master-code', mc);
        if (cc) $opt.attr('data-customer-code', cc);
        if (picked.OrderDateIso) $opt.attr('data-order-date', picked.OrderDateIso);
        if (picked.BuyerPONo) $opt.attr('data-buyer-po-no', picked.BuyerPONo);
        if (picked.BuyerPODateIso) $opt.attr('data-buyer-po-date', picked.BuyerPODateIso);
        $ddl.append($opt);
    }
    G_PendingOrders.push({
        Code: mc,
        Desp: orderNo,
        OrderNo: orderNo,
        CustomerMaster_Code: cc,
        OrderDate: picked.OrderDateIso,
        BuyerPONo: picked.BuyerPONo,
        BuyerPODate: picked.BuyerPODateIso
    });
}

function applyDsBuyerPoFromObjectList(picked) {
    if (!picked || G_ScheduleMode !== 'BUYER') return;
    var cust = String(picked.CustomerMaster_Code || '');
    var orderNo = trim(picked.OrderNo || picked['Order No']);
    var master = String(picked.BuyerPOMaster_Code || '0');
    if (!orderNo) return;

    Showloader();
    G_SuppressOrderChange = true;
    ensureBuyerClientOption(cust, picked.Client);
    $('#ddlClient').data('ds-suppress-change', true);
    $('#ddlClient').val(cust);
    triggerPartyDdlChange($('#ddlClient'));

    loadPendingOrders({ quietLoader: true }).then(function () {
        ensureBuyerPendingOrderOption(picked);
        $('#hfMasterCode').val(master && master !== '0' ? master : '0');
        $('#ddlPendingOrderNo').val(orderNo);
        setBuyerOrderDateDisplay(picked.OrderDateIso);
        setBuyerPoRefDisplay(picked.BuyerPONo, picked.BuyerPODateIso);
        syncPartyLookupFromDropdowns();
        updateBuyerOrderLinesPanel();
        return loadBuyerOrderLines(orderNo);
    }).catch(function () {
        toastr.error('Unable to apply selected Buyer PO.');
    }).finally(function () {
        G_SuppressOrderChange = false;
        HideLoader();
    });
}

function showDsBuyerPoObjectList(field, typedValue) {
    if (G_ScheduleMode !== 'BUYER' || G_EntryMode === 'view' || G_EntryMode === 'edit') return;
    G_DsBuyerPoLookupField = field === 'order' ? 'order' : (field === 'buyerpono' ? 'buyerpono' : 'client');
    Showloader();
    loadDsBuyerPoObjectListRows().then(function (list) {
        list = filterDsPartyObjectListBySelectedParty(list, G_DsBuyerPoLookupField);
        if (!list.length) {
            var clientSel = (parseInt($('#ddlClient').val(), 10) || 0) > 0;
            if ((G_DsBuyerPoLookupField === 'order' || G_DsBuyerPoLookupField === 'buyerpono') && clientSel) {
                toastr.warning('No pending Buyer PO records found for the selected client.');
            } else {
                toastr.warning('No pending Buyer PO records found.');
            }
            return;
        }
        var open = parseDsPartyObjectListOpen(typedValue || '..');
        var defaultCol = resolveDsPartyObjectListFilterColumn(G_DsBuyerPoLookupField, open.searchValue);
        var matchPack = dsResolvePartyObjectListMatches(list, open, defaultCol);
        if (!matchPack.browse && matchPack.matches.length === 1) {
            applyDsBuyerPoFromObjectList(matchPack.matches[0]);
            return;
        }
        var displayList = (matchPack.browse || !matchPack.matches.length) ? list : matchPack.matches;
        initializeObjectlistControl({
            ModalId: DS_BUYER_PO_OBJECT_LIST_MODAL_ID,
            searchvalue: open.searchValue,
            MatchType: open.matchType,
            MultiSelect: false,
            ClientOrderProjectData: displayList,
            CallBackFunctionName_btnDone: 'onDeliveryScheduleBuyerPoSelected',
            DefaultColumnfilter: defaultCol,
            ModalTitle: 'Select BuyerPO',
            NumericColumns: [],
            Columns: [
                { field: 'Client', header: 'Client', visible: true },
                { field: 'Order No', header: 'Order No', visible: true },
                { field: 'Order Date', header: 'Order Date', visible: true },
                { field: 'Buyer PO No', header: 'Buyer PO No', visible: true },
                { field: 'Buyer PO Date', header: 'Buyer PO Date', visible: true },
                { field: 'Code', visible: false },
                { field: 'OrderNo', visible: false },
                { field: 'CustomerMaster_Code', visible: false },
                { field: 'BuyerPOMaster_Code', visible: false },
                { field: 'OrderDateIso', visible: false },
                { field: 'BuyerPONo', visible: false },
                { field: 'BuyerPODateIso', visible: false }
            ]
        });
        var $modal = $('#' + DS_BUYER_PO_OBJECT_LIST_MODAL_ID);
        $modal.off('hidden.bs.modal.dsBuyerPo').on('hidden.bs.modal.dsBuyerPo', function () {
            syncPartyLookupFromDropdowns();
            G_DsBuyerPoLookupField = '';
        });
    }).finally(HideLoader);
}

function poVendorNameMapFromDropdown() {
    var map = {};
    $('#ddlVendor option').each(function () {
        var code = trim($(this).val());
        if (!code || code === '0') return;
        map[code] = trim($(this).text());
    });
    return map;
}

function buildDsPoObjectListRows(orderRows, vendorNameByCode) {
    vendorNameByCode = vendorNameByCode || poVendorNameMapFromDropdown();
    return asList(orderRows).map(function (row) {
        var master = String(pickField(row, ['PurchaseOrderMaster_Code', 'Code'], ''));
        if (!master || master === '0') return null;
        var poNo = trim(pickField(row, ['PONo', 'OrderNo', 'Desp'], ''));
        var vendor = String(pickField(row, ['VendorMaster_Code'], ''));
        var poDateIso = toIsoDateOnly(pickField(row, ['PODate', 'PO Date'], ''));
        return {
            Vendor: vendorNameByCode[vendor] || '—',
            'PO No.': poNo || '—',
            'PO Date': formatListDisplayDate(poDateIso) || '—',
            Code: master,
            PurchaseOrderMaster_Code: master,
            VendorMaster_Code: vendor,
            PONo: poNo,
            PODateIso: poDateIso
        };
    }).filter(Boolean);
}

function mapPoPendingOrderRows(rows) {
    return asList(rows).map(function (row) {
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
}

function parsePoVendorsAndOrdersResponse(res) {
    if (!res) return { vendors: [], orders: [] };
    return {
        vendors: asList(res.Vendors || res.vendors),
        orders: asList(res.Orders || res.orders)
    };
}

/** USP_WebAPI_DeliverySchedule @Mode = GET_PENDING_PO_VENDORS_AND_ORDERS (vendors + orders). */
function loadPoPendingLookup(forceRefresh) {
    var op = deliveryScheduleApiOtherParameter();
    if (G_PoPendingLookupLoaded && !forceRefresh && G_PoPendingLookupEntryType === op) {
        return Promise.resolve({
            vendors: G_PoPendingVendors,
            orders: G_PoPendingOrdersAll
        });
    }
    return DeliveryScheduleService.GetPendingPoVendorsAndOrders(0, op, SILENT_API).then(function (res) {
        var parsed = parsePoVendorsAndOrdersResponse(res);
        G_PoPendingVendors = parsed.vendors;
        G_PoPendingOrdersAll = mapPoPendingOrderRows(parsed.orders);
        G_PoPendingLookupLoaded = true;
        G_PoPendingLookupEntryType = op;
        G_DsPoObjectListRows = [];
        return { vendors: G_PoPendingVendors, orders: G_PoPendingOrdersAll };
    });
}

function loadDsPoObjectListRows() {
    if (G_DsPoObjectListRows.length) return Promise.resolve(G_DsPoObjectListRows);
    return loadPoPendingLookup(false).then(function (data) {
        if (!data.orders.length) return [];
        var vendorMap = poVendorNameMapFromDropdown();
        data.vendors.forEach(function (v) {
            var code = String(pickField(v, ['VendorMaster_Code', 'Code'], ''));
            if (!code || code === '0') return;
            vendorMap[code] = pickField(v, ['Desp', 'AccountDesp'], '') || code;
        });
        G_DsPoObjectListRows = buildDsPoObjectListRows(data.orders, vendorMap);
        return G_DsPoObjectListRows;
    }).catch(function () {
        G_DsPoObjectListRows = [];
        return [];
    });
}

function ensurePoVendorOption(vendorCode, vendorName) {
    var vc = trim(vendorCode);
    if (!vc || vc === '0') return;
    var $ddl = $('#ddlVendor');
    if ($ddl.find('option[value="' + vc + '"]').length) return;
    $ddl.append($('<option>', { value: vc, text: trim(vendorName) || vc }));
}

function ensurePoPendingOrderOption(picked) {
    if (!picked) return;
    var poNo = trim(picked.PONo || picked['PO No.']);
    var master = String(picked.PurchaseOrderMaster_Code || picked.Code || '');
    var vendor = String(picked.VendorMaster_Code || '');
    if (!poNo && !master) return;
    var val = poNo || master;
    var $ddl = $('#ddlPendingOrderNo');
    if (!$ddl.find('option').filter(function () { return trim($(this).val()) === val; }).length) {
        var $opt = $('<option>', { value: val, text: poNo || val });
        if (master) $opt.attr('data-master-code', master);
        if (vendor) $opt.attr('data-vendor-code', vendor);
        if (picked.PODateIso) $opt.attr('data-order-date', picked.PODateIso);
        $ddl.append($opt);
    }
    G_PendingOrders.push({
        Code: master,
        Desp: poNo || val,
        OrderNo: poNo || val,
        VendorMaster_Code: vendor,
        PODate: picked.PODateIso,
        OrderDate: picked.PODateIso
    });
}

function applyDsPoFromObjectList(picked) {
    if (!picked || G_ScheduleMode !== 'PO') return;
    var vendor = String(picked.VendorMaster_Code || '');
    var master = parseInt(picked.PurchaseOrderMaster_Code || picked.Code, 10) || 0;
    var poNo = trim(picked.PONo || picked['PO No.']);
    if (master <= 0 && !poNo) return;

    Showloader();
    G_SuppressOrderChange = true;
    ensurePoVendorOption(vendor, picked.Vendor);
    $('#ddlVendor').data('ds-suppress-change', true);
    $('#ddlVendor').val(vendor);
    triggerPartyDdlChange($('#ddlVendor'));

    loadPendingOrders({ quietLoader: true }).then(function () {
        ensurePoPendingOrderOption(picked);
        var selectVal = poNo || String(master);
        $('#hfMasterCode').val(String(master));
        $('#ddlPendingOrderNo').val(selectVal);
        setPoDateDisplay(picked.PODateIso);
        syncPartyLookupFromDropdowns();
        return refreshPoMonthlyGridIfNeeded().then(function () {
            return loadPoOrderLines(master);
        });
    }).catch(function () {
        toastr.error('Unable to apply selected purchase order.');
    }).finally(function () {
        G_SuppressOrderChange = false;
        HideLoader();
    });
}

function showDsPoObjectList(field, typedValue) {
    if (G_ScheduleMode !== 'PO' || G_EntryMode === 'view' || G_EntryMode === 'edit') return;
    G_DsPoLookupField = field === 'pono' ? 'pono' : 'vendor';
    Showloader();
    loadDsPoObjectListRows().then(function (list) {
        list = filterDsPartyObjectListBySelectedParty(list, G_DsPoLookupField);
        if (!list.length) {
            if (G_DsPoLookupField === 'pono' && getSelectedVendorCode() > 0) {
                toastr.warning('No pending purchase orders found for the selected vendor.');
            } else {
                toastr.warning('No pending purchase orders found.');
            }
            return;
        }
        var open = parseDsPartyObjectListOpen(typedValue || '..');
        var defaultCol = resolveDsPartyObjectListFilterColumn(G_DsPoLookupField, open.searchValue);
        var matchPack = dsResolvePartyObjectListMatches(list, open, defaultCol);
        if (!matchPack.browse && matchPack.matches.length === 1) {
            applyDsPoFromObjectList(matchPack.matches[0]);
            return;
        }
        var displayList = (matchPack.browse || !matchPack.matches.length) ? list : matchPack.matches;
        initializeObjectlistControl({
            ModalId: DS_PO_OBJECT_LIST_MODAL_ID,
            searchvalue: open.searchValue,
            MatchType: open.matchType,
            MultiSelect: false,
            ClientOrderProjectData: displayList,
            CallBackFunctionName_btnDone: 'onDeliverySchedulePoSelected',
            DefaultColumnfilter: defaultCol,
            ModalTitle: 'Select PO',
            NumericColumns: [],
            Columns: [
                { field: 'Vendor', header: 'Vendor', visible: true },
                { field: 'PO No.', header: 'PO No.', visible: true },
                { field: 'PO Date', header: 'PO Date', visible: true },
                { field: 'Code', visible: false },
                { field: 'PurchaseOrderMaster_Code', visible: false },
                { field: 'VendorMaster_Code', visible: false },
                { field: 'PONo', visible: false },
                { field: 'PODateIso', visible: false }
            ]
        });
        var $modal = $('#' + DS_PO_OBJECT_LIST_MODAL_ID);
        $modal.off('hidden.bs.modal.dsPo').on('hidden.bs.modal.dsPo', function () {
            syncPartyLookupFromDropdowns();
        });
    }).finally(HideLoader);
}

function onDsPartyLookupKeydown(e) {
    if (G_EntryMode === 'view' || G_EntryMode === 'edit') return;
    if (G_ScheduleMode !== 'BUYER' && G_ScheduleMode !== 'PO') return;
    if (e.key !== 'Enter') return;
    var modalId = G_ScheduleMode === 'BUYER' ? DS_BUYER_PO_OBJECT_LIST_MODAL_ID : DS_PO_OBJECT_LIST_MODAL_ID;
    if ($('#' + modalId).hasClass('show')) return;
    var $input = $(e.currentTarget);
    var meta = resolveDsPartyLookupFromInput($input);
    if (!meta) return;
    var typed = String($input.val() || '');
    if (!trim(typed)) {
        var listLabel = G_ScheduleMode === 'BUYER' ? 'Buyer PO list' : 'PO list';
        toastr.warning('Type to search, or .. for full ' + listLabel + ', then press Enter.');
        e.preventDefault();
        return;
    }
    if (!shouldOpenDsPartyList(typed, meta.selectedCode, meta.selectedName)) {
        e.preventDefault();
        focusNextDsPartyLookupField($input);
        return;
    }
    e.preventDefault();
    if (G_ScheduleMode === 'BUYER') {
        showDsBuyerPoObjectList(meta.field, typed);
    } else {
        showDsPoObjectList(meta.field, typed);
    }
}

function wirePartyObjectListHandlers() {
    if (G_DsPartyLookupHandlersWired) return;
    G_DsPartyLookupHandlersWired = true;
    $('#txtDsClientLookup, #txtDsOrderLookup, #txtDsBuyerPoLookup, #txtDsVendorLookup').on('keydown', onDsPartyLookupKeydown);
    $('#txtDsBuyerPoLookup').on('input', function () {
        var typed = trim($(this).val());
        var committed = trim($('#txtBuyerPoNo').val());
        if (typed !== committed) $('#txtBuyerPoNo').val('');
    });
}

window.onDeliveryScheduleBuyerPoSelected = function (response) {
    if (!response || !response.length) return;
    applyDsBuyerPoFromObjectList(response[0]);
};

window.onDeliverySchedulePoSelected = function (response) {
    if (!response || !response.length) return;
    applyDsPoFromObjectList(response[0]);
};

function loadBuyerClients() {
    if (G_ScheduleMode !== 'BUYER') return Promise.resolve();
    return loadBuyerPendingLookup(true).then(function (data) {
        var $ddl = $('#ddlClient');
        destroyPartyDropdownSelect2($ddl);
        $ddl.empty().append('<option value="">-- Select client --</option>');
        asList(data.clients).forEach(function (row) {
            var code = pickField(row, ['CustomerMaster_Code', 'Code'], '');
            var desp = pickField(row, ['Desp', 'AccountDesp', 'Account Name'], '');
            if (!code || code === '0') return;
            $ddl.append($('<option>', { value: String(code), text: desp || String(code) }));
        });
        initPartyDropdownSelect2($ddl);
        refreshPartyLookupUi();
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

function isPeriodWiseSchedule() {
    return trim($('#ddlScheduleType').val()) === 'Period Wise';
}

function isMonthlySchedule() {
    return trim($('#ddlScheduleType').val()) === 'Monthly';
}

/** Period-wise PO grids + Buyer PO (Period or Monthly, non–week-column grid). */
function shouldShowFlatQtyGridTotalFooter() {
    if (isPoMonthlyWeekGrid()) return false;
    if (!$('#tbodyDsItems tr[data-idx]').length) return false;
    if (G_ScheduleMode === 'BUYER') {
        return isPeriodWiseSchedule() || isMonthlySchedule();
    }
    if (G_ScheduleMode === 'PO') {
        return isPeriodWiseSchedule();
    }
    return false;
}

function clearMonthlyGridFooter() {
    $('#tfootDsItems').empty().hide();
}

function renderPeriodWiseGridFooter() {
    var $foot = $('#tfootDsItems');
    $foot.empty();
    if (!shouldShowFlatQtyGridTotalFooter()) {
        $foot.hide();
        return;
    }
    var $tr = $('<tr class="ds-monthly-total-row">');
    if (isPoStoreSchedule()) {
        $tr.append('<td colspan="4" class="text-end">Total :</td>');
        $tr.append('<td class="text-end ds-foot-qty-store"></td>');
        $tr.append('<td></td>');
        $tr.append('<td class="text-end ds-foot-qty-po"></td>');
        $tr.append('<td></td>');
        $tr.append('<td class="text-end ds-foot-amt"></td>');
    } else if (isStockSingleUnit()) {
        $tr.append('<td colspan="3" class="text-end">Total :</td>');
        $tr.append('<td class="text-end ds-foot-qty-single"></td>');
        $tr.append('<td></td><td></td>');
        $tr.append('<td class="text-end ds-foot-amt"></td>');
    } else {
        var cfg = computeHeaderQtyFlags(G_OrderLines);
        var lead = isThreeQtyGrid() ? 4 : 3;
        $tr.append('<td colspan="' + lead + '" class="text-end">Total :</td>');
        if (cfg.showMt) $tr.append('<td class="text-end ds-foot-qty-mt"></td>');
        if (cfg.showPc) $tr.append('<td class="text-end ds-foot-qty-pc"></td>');
        if (cfg.showMtrs) $tr.append('<td class="text-end ds-foot-qty-mtrs"></td>');
        $tr.append('<td></td>');
        $tr.append('<td class="text-end ds-foot-amt"></td>');
    }
    $foot.append($tr).show();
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
        if (shouldShowFlatQtyGridTotalFooter()) {
            renderPeriodWiseGridFooter();
            var $footPw = $('#tfootDsItems');
            var grandAmtPw = 0;
            var sumMt = 0; var sumPc = 0; var sumMtrs = 0;
            var decMt = 0; var decPc = 0; var decMtrs = 0;
            var sumStore = 0; var sumPo = 0; var decStore = 0; var decPo = 0;
            var sumSingle = 0; var decSingle = 0;
            $('#tbodyDsItems tr[data-idx]').each(function () {
                var idx = parseInt($(this).attr('data-idx'), 10);
                var line = G_OrderLines[idx];
                var $row = $(this);
                var amt = rowAmountForGrid($row, line);
                grandAmtPw += amt;
                $row.find('.ds-amt').text(amt > 0 ? formatNum(amt, 2) : '');
                if (isPoStoreSchedule()) {
                    sumStore += parseNum($row.find('.ds-qty-store').val());
                    sumPo += parseNum($row.find('.ds-qty-poqty').val());
                    var sD = parseInt(line.itemUomDecimals, 10);
                    if (isNaN(sD)) sD = 0;
                    var pD = parseInt(line.poUomDecimals, 10);
                    if (isNaN(pD)) pD = 0;
                    decStore = Math.max(decStore, sD);
                    decPo = Math.max(decPo, pD);
                } else if (isStockSingleUnit()) {
                    sumSingle += parseNum($row.find('.ds-qty').val());
                    decSingle = Math.max(decSingle, qtyDecimalsForLine(line));
                } else {
                    if ($row.find('.ds-qty-mt').length) {
                        sumMt += parseNum($row.find('.ds-qty-mt').val());
                        decMt = Math.max(decMt, DS_QTY_MT_DECIMALS);
                    }
                    if ($row.find('.ds-qty-pc').length) {
                        sumPc += parseNum($row.find('.ds-qty-pc').val());
                        decPc = Math.max(decPc, DS_QTY_PC_DECIMALS);
                    }
                    if ($row.find('.ds-qty-mtrs').length) {
                        sumMtrs += parseNum($row.find('.ds-qty-mtrs').val());
                        decMtrs = Math.max(decMtrs, DS_QTY_MTRS_DECIMALS);
                    }
                }
            });
            if (isPoStoreSchedule()) {
                $footPw.find('.ds-foot-qty-store').text(sumStore > 0 ? formatNum(sumStore, decStore) : '');
                $footPw.find('.ds-foot-qty-po').text(sumPo > 0 ? formatNum(sumPo, decPo) : '');
            } else if (isStockSingleUnit()) {
                $footPw.find('.ds-foot-qty-single').text(sumSingle > 0 ? formatNum(sumSingle, decSingle) : '');
            } else {
                $footPw.find('.ds-foot-qty-mt').text(sumMt > 0 ? formatNum(sumMt, decMt) : '');
                $footPw.find('.ds-foot-qty-pc').text(sumPc > 0 ? formatNum(sumPc, decPc) : '');
                $footPw.find('.ds-foot-qty-mtrs').text(sumMtrs > 0 ? formatNum(sumMtrs, decMtrs) : '');
            }
            $footPw.find('.ds-foot-amt').text(grandAmtPw > 0 ? formatNum(grandAmtPw, 2) : '');
            return;
        }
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
    var weekQtyDecimals = {};
    var storeWeekTotals = {};
    var poWeekTotals = {};
    var storeWeekDecimals = {};
    var poWeekDecimals = {};
    G_PoMonthWeeks.forEach(function (w) {
        weekTotals[w.weekNo] = 0;
        weekQtyDecimals[w.weekNo] = 0;
        storeWeekTotals[w.weekNo] = 0;
        poWeekTotals[w.weekNo] = 0;
        storeWeekDecimals[w.weekNo] = 0;
        poWeekDecimals[w.weekNo] = 0;
    });
    var grandRowQty = 0;
    var grandRowQtyDecimals = 0;
    var porGrandQtyDecimals = 0;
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
                if (wk > 0) {
                    weekTotals[wk] = (weekTotals[wk] || 0) + q;
                    weekQtyDecimals[wk] = Math.max(weekQtyDecimals[wk] || 0, dec);
                }
                rowSum += q;
            });
            grandRowQty += rowSum;
            porGrandQtyDecimals = Math.max(porGrandQtyDecimals, dec);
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
                if (wk > 0) {
                    storeWeekTotals[wk] = (storeWeekTotals[wk] || 0) + q;
                    storeWeekDecimals[wk] = Math.max(storeWeekDecimals[wk] || 0, sDec);
                }
            });
            $row.find('.ds-week-poqty').each(function () {
                var q = parseNum($(this).val());
                var wk = parseInt($(this).attr('data-week-no'), 10) || 0;
                if (wk > 0) {
                    poWeekTotals[wk] = (poWeekTotals[wk] || 0) + q;
                    poWeekDecimals[wk] = Math.max(poWeekDecimals[wk] || 0, pDec);
                }
                rowPoSum += q;
            });
            grandRowQty += rowPoSum;
            grandRowQtyDecimals = Math.max(grandRowQtyDecimals, pDec);
            $row.find('.ds-row-total-qty').text(rowPoSum > 0 ? formatNum(rowPoSum, pDec) : '');
        }
    });

    if (isPoStoreMonthlyWeekGrid()) {
        G_PoMonthWeeks.forEach(function (w) {
            var sv = storeWeekTotals[w.weekNo] || 0;
            var pv = poWeekTotals[w.weekNo] || 0;
            var sFootDec = storeWeekDecimals[w.weekNo] || 0;
            var pFootDec = poWeekDecimals[w.weekNo] || 0;
            $foot.find('.ds-foot-store-week[data-week-no="' + w.weekNo + '"]')
                .text(sv > 0 ? formatNum(sv, sFootDec) : '');
            $foot.find('.ds-foot-po-week[data-week-no="' + w.weekNo + '"]')
                .text(pv > 0 ? formatNum(pv, pFootDec) : '');
        });
    } else {
        G_PoMonthWeeks.forEach(function (w) {
            var tv = weekTotals[w.weekNo] || 0;
            var wDec = weekQtyDecimals[w.weekNo] || 0;
            $foot.find('.ds-foot-week[data-week-no="' + w.weekNo + '"]')
                .text(tv > 0 ? formatNum(tv, wDec) : '');
        });
    }
    var grandQtyDec = isPoStoreMonthlyWeekGrid()
        ? grandRowQtyDecimals
        : (isPorMonthlyWeekGrid() ? porGrandQtyDecimals : 0);
    $foot.find('.ds-foot-row-total').text(grandRowQty > 0 ? formatNum(grandRowQty, grandQtyDec) : '');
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
    return loadPoPendingLookup(false).then(function (data) {
        var list = data.orders;
        if (vendorCode > 0) {
            list = list.filter(function (row) {
                return String(row.VendorMaster_Code || '') === String(vendorCode);
            });
        }
        return list;
    });
}

function loadPoVendors() {
    if (G_ScheduleMode !== 'PO') return Promise.resolve();
    return loadPoPendingLookup(true).then(function (data) {
        var $ddl = $('#ddlVendor');
        destroyPartyDropdownSelect2($ddl);
        $ddl.empty().append('<option value="">-- Select vendor --</option>');
        asList(data.vendors).forEach(function (row) {
            var code = pickField(row, ['VendorMaster_Code', 'Code'], '');
            var desp = pickField(row, ['Desp', 'AccountDesp', 'Account Name'], '');
            if (!code || code === '0') return;
            $ddl.append($('<option>', { value: String(code), text: desp || String(code) }));
        });
        initPartyDropdownSelect2($ddl);
        refreshPartyLookupUi();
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
    triggerPartyDdlChange($ddl);
}

function onVendorChange() {
    if (G_LoadingEntryDetail) return;
    if ($('#ddlVendor').data('ds-suppress-change')) {
        $('#ddlVendor').removeData('ds-suppress-change');
        return;
    }
    $('#ddlPendingOrderNo').val('');
    triggerPartyDdlChange($('#ddlPendingOrderNo'));
    clearItemFields();
    loadPendingOrders().then(function () {
        syncPartyLookupFromDropdowns();
    });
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
    triggerPartyDdlChange($ddl);
}

function onPendingOrderChange() {
    if (G_SuppressOrderChange) return;
    clearItemFields();
    var $sel = $('#ddlPendingOrderNo option:selected');
    var orderNo = trim($('#ddlPendingOrderNo').val());
    var masterCode = parseInt($sel.attr('data-master-code'), 10) || 0;
    $('#hfMasterCode').val(String(masterCode));
    updateBuyerOrderLinesPanel();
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
                ? 'Failed to load PO orders. Deploy GET_PENDING_PO_VENDORS_AND_ORDERS in USP_WebAPI_DeliverySchedule.'
                : 'Failed to load pending buyer PO orders. Deploy GET_PENDING_BUYER_CLIENTS_AND_ORDERS and restart Web API.';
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
                    toastr.warning('Row ' + (idx + 1) + ': select PO UOM.');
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
    triggerPartyDdlChange($('#ddlPendingOrderNo'));
    $('#txtBuyerPoNo').val('');
    $('#txtDsBuyerPoLookup').val('');
    $('#txtBuyerPoDate').val('');
    clearItemFields();
    loadPendingOrders().then(function () {
        syncPartyLookupFromDropdowns();
        updateBuyerOrderLinesPanel();
    });
}

function saveAllPayloads(payloads) {
    return G_ScheduleMode === 'PO'
        ? DeliveryScheduleService.SavePurchaseOrderDeliverySchedule(payloads)
        : DeliveryScheduleService.SaveBuyerPODeliverySchedule(payloads);
}

function onSave() {
    if (G_EntryMode === 'new') {
        checkDsModuleRight('New', 'Y').then(function (ok) {
            if (!ok) return;
            onSaveContinue();
        });
        return;
    }
    checkDsEditRight({ Verified: G_EntryVerified ? 'Y' : 'N' }, 'Y').then(function (ok) {
        if (!ok) return;
        onSaveContinue();
    });
}

function onSaveContinue() {
    if (G_EntryMode === 'edit' && isDsEntryDispatchedLockActive()) {
        toastr.warning(DS_MSG_BUYER_DISPATCHED);
        return;
    }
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

function normalizeDsModuleDespKey(value) {
    return String(value || '').toLowerCase().replace(/\s+/g, ' ').trim();
}

function dsMenuItemModuleDesp(item) {
    if (!item) return '';
    return trim(item.ModuleDesp || item.moduleDesp || '');
}

function isDeliveryScheduleMenuItem(item) {
    var ft = String(item && item.FormToOpen || '').toLowerCase();
    return ft.indexOf('deliveryschedule') !== -1;
}

function menuItemMatchesPageEntryType(item) {
    var pageEt = getEntryTypeParam();
    var ft = String(item.FormToOpen || '');
    var m = ft.match(/[?&]EntryType=([^&]+)/i);
    if (m) return normalizeDeliveryScheduleEntryType(m[1]) === pageEt;
    var md = normalizeDsModuleDespKey(dsMenuItemModuleDesp(item));
    if (pageEt === 'POS') return /\(store\)/.test(md);
    if (pageEt === 'POR') return /purchase\s*order/.test(md) && !/\(store\)/.test(md);
    if (pageEt === 'SO') return /buyer/.test(md);
    return true;
}

function findDsMenuItemForPage(items) {
    var list = asApiList(items);
    var urlKey = normalizeDsModuleDespKey(getModuleDespFromUrl());
    var hits = [];
    list.forEach(function (item) {
        if (!isDeliveryScheduleMenuItem(item) || !menuItemMatchesPageEntryType(item)) return;
        hits.push(item);
    });
    if (!hits.length) return null;
    for (var i = 0; i < hits.length; i++) {
        if (normalizeDsModuleDespKey(dsMenuItemModuleDesp(hits[i])) === urlKey) return hits[i];
    }
    return hits.length === 1 ? hits[0] : hits[0];
}

function loadDsRightsModuleName() {
    var fallback = getModuleDespFromUrl() || trim($('#ERPHeading').text());
    G_DsRightsModuleName = fallback;
    try {
        var authKey = JSON.parse(sessionStorage.getItem('authKey') || '{}');
        if (!authKey.UserID) return Promise.resolve(G_DsRightsModuleName);
        return MenuService.GetMenuList(authKey.UserID).then(function (items) {
            var item = findDsMenuItemForPage(items);
            if (item) {
                G_DsRightsModuleName = dsMenuItemModuleDesp(item) || fallback;
                $('#ERPHeading').text(BizSolHelperFunction.ToWithSpace(G_DsRightsModuleName));
                $('#dsListHeaderTitle').text($('#ERPHeading').text());
            }
            return G_DsRightsModuleName;
        }).catch(function () {
            return G_DsRightsModuleName;
        });
    } catch (e) {
        return Promise.resolve(G_DsRightsModuleName);
    }
}

/**
 * POR menu uses "Delivery schedule" (lower s); some User Option rows use "Delivery Schedule".
 * Try exact menu name first, then POR spelling variant — Store/Buyer unchanged.
 */
function getDsModuleNameCandidates() {
    var names = [];
    function add(n) {
        n = trim(n);
        if (n && names.indexOf(n) === -1) names.push(n);
    }
    add(G_DsRightsModuleName);
    add(getModuleDespFromUrl());
    add(trim($('#ERPHeading').text()));
    if (isPoRegularSchedule()) {
        var base = names.slice();
        base.forEach(function (n) {
            add(n.replace(/\bdelivery schedule$/i, 'Delivery Schedule'));
            add(n.replace(/\bschedule$/i, 'Schedule'));
        });
    }
    return names;
}

function getDsModuleName() {
    return trim(G_DsRightsModuleName) || trim($('#ERPHeading').text()) || getModuleDespFromUrl();
}

function getDsEditOptionName(listRow) {
    return isDsEntryVerified(listRow) ? DS_OPTION_EDIT_AFTER_VERIFY : 'Edit';
}

function isDsOptionMissingFromUserOptions(msg) {
    return /not available in user options details/i.test(String(msg || ''));
}

function checkDsModuleRightOnModule(moduleName, optionName, showMsg) {
    var show = showMsg == null ? 'Y' : showMsg;
    if (!trim(moduleName)) {
        return Promise.resolve({ allowed: false, msg: '' });
    }
    return MenuService.CheckModuleOptionRight(
        moduleName,
        optionName,
        show,
        BizSolHelperFunction.getFinancialYear()
    ).then(function (response) {
        var denied = response && response.CheckModuleOptionRight === 'N';
        var msg = (response && (response.Msg || response.msg)) || '';
        return { allowed: !denied, msg: msg };
    }).catch(function () {
        return { allowed: false, msg: '' };
    });
}

function checkDsModuleRightAnyModule(optionName, showMsg) {
    var show = showMsg == null ? 'Y' : showMsg;
    var candidates = getDsModuleNameCandidates();
    if (!candidates.length) {
        if (show === 'Y') toastr.error('Module name is missing. Open this screen from the ERP menu (ModuleDesp in URL).');
        return Promise.resolve(false);
    }
    var lastMsg = '';
    var idx = 0;
    function tryNext() {
        if (idx >= candidates.length) {
            if (show === 'Y') toastr.error(lastMsg || ('No rights for ' + optionName));
            return Promise.resolve(false);
        }
        var mod = candidates[idx++];
        return checkDsModuleRightOnModule(mod, optionName, 'N').then(function (r) {
            if (r.allowed) {
                G_DsRightsModuleName = mod;
                return true;
            }
            lastMsg = r.msg || lastMsg;
            if (isDsOptionMissingFromUserOptions(r.msg)) return tryNext();
            if (show === 'Y') toastr.error(r.msg || ('No rights for ' + optionName));
            return false;
        });
    }
    return tryNext();
}

function checkDsModuleRight(optionName, showMsg) {
    return checkDsModuleRightAnyModule(optionName, showMsg);
}

/** Verified: Edit After Verify across POR module name variants; else Edit. */
function checkDsEditRight(entryMeta, showMsg) {
    if (!isDsEntryVerified(entryMeta)) {
        return checkDsModuleRight('Edit', showMsg);
    }
    return checkDsModuleRightAnyModule(DS_OPTION_EDIT_AFTER_VERIFY, showMsg);
}

function checkDsVerifyRight() {
    return checkDsModuleRight('Verify', 'N').then(function (hasVerify) {
        if (hasVerify) return true;
        return checkDsModuleRight('Edit', 'N');
    });
}

function loadDsEditAfterVerifyRight() {
    return checkDsModuleRightAnyModule(DS_OPTION_EDIT_AFTER_VERIFY, 'N').then(function (ok) {
        G_DsHasEditAfterVerifyRight = !!ok;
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

function isDsEntryDispatchedLockActive() {
    return (G_ScheduleMode === 'BUYER' && G_BuyerEntryDispatched)
        || (G_ScheduleMode === 'PO' && G_PoEntryDispatched);
}

function isDsBuyerDispatchedApiResult(res) {
    var st = String(pickField(res, ['Status', 'status'], 'Y')).toUpperCase();
    var msg = trim(pickField(res, ['Msg', 'msg'], ''));
    if (st === 'Y') return false;
    if (/already dispatched/i.test(msg)) return true;
    return msg === DS_MSG_BUYER_DISPATCHED;
}

function isDsPoDispatchedApiResult(res) {
    return isDsBuyerDispatchedApiResult(res);
}

function ensureBuyerDispatchAllowed(entryNo, finYear) {
    if (G_ScheduleMode !== 'BUYER') return Promise.resolve(true);
    return DeliveryScheduleService.GetBuyerEntryDispatchStatus(entryNo, finYear, SILENT_API).then(function (res) {
        if (isDsBuyerDispatchedApiResult(res)) {
            toastr.warning(DS_MSG_BUYER_DISPATCHED);
            return false;
        }
        return true;
    }).catch(function () {
        return true;
    });
}

function ensureBuyerDeleteAllowed(entryNo, finYear) {
    if (G_ScheduleMode !== 'BUYER') return Promise.resolve(true);
    return DeliveryScheduleService.GetBuyerEntryDeleteStatus(entryNo, finYear, SILENT_API).then(function (res) {
        var st = String(pickField(res, ['Status', 'status'], 'Y')).toUpperCase();
        if (st !== 'Y') {
            toastr.warning(pickField(res, ['Msg', 'msg'], DS_MSG_BUYER_DELETE_BLOCKED));
            return false;
        }
        return true;
    }).catch(function () {
        return true;
    });
}

function ensurePoDispatchAllowed(entryNo, finYear) {
    if (G_ScheduleMode !== 'PO') return Promise.resolve(true);
    return DeliveryScheduleService.GetPoEntryDispatchStatus(entryNo, finYear, SILENT_API).then(function (res) {
        if (isDsPoDispatchedApiResult(res)) {
            toastr.warning(DS_MSG_BUYER_DISPATCHED);
            return false;
        }
        return true;
    }).catch(function () {
        return true;
    });
}

function ensurePoDeleteAllowed(entryNo, finYear) {
    if (G_ScheduleMode !== 'PO') return Promise.resolve(true);
    return DeliveryScheduleService.GetPoEntryDeleteStatus(entryNo, finYear, SILENT_API).then(function (res) {
        var st = String(pickField(res, ['Status', 'status'], 'Y')).toUpperCase();
        if (st !== 'Y') {
            toastr.warning(pickField(res, ['Msg', 'msg'], DS_MSG_BUYER_DELETE_BLOCKED));
            return false;
        }
        return true;
    }).catch(function () {
        return true;
    });
}

function ensureScheduleDeleteAllowed(entryNo, finYear) {
    return G_ScheduleMode === 'PO'
        ? ensurePoDeleteAllowed(entryNo, finYear)
        : ensureBuyerDeleteAllowed(entryNo, finYear);
}

function ensureScheduleDispatchAllowed(entryNo, finYear) {
    return G_ScheduleMode === 'PO'
        ? ensurePoDispatchAllowed(entryNo, finYear)
        : ensureBuyerDispatchAllowed(entryNo, finYear);
}

function refreshPoDispatchedStateForEntry(entryNo, finYear) {
    G_PoEntryDispatched = false;
    if (G_ScheduleMode !== 'PO' || G_EntryMode !== 'edit') return Promise.resolve();
    var en = parseInt(entryNo, 10) || 0;
    var fy = trim(finYear) || trim(G_EntryFinYear);
    if (en <= 0 || !fy) return Promise.resolve();
    return DeliveryScheduleService.GetPoEntryDispatchStatus(en, fy, SILENT_API).then(function (res) {
        G_PoEntryDispatched = isDsPoDispatchedApiResult(res);
        if (G_PoEntryDispatched) toastr.warning(DS_MSG_BUYER_DISPATCHED);
        applyDsEntryFormMode();
        applyDsItemGridEditLocks();
    }).catch(function () {
        G_PoEntryDispatched = false;
    });
}

function refreshEntryDispatchedStateForEntry(entryNo, finYear) {
    if (G_ScheduleMode === 'PO') return refreshPoDispatchedStateForEntry(entryNo, finYear);
    return refreshBuyerDispatchedStateForEntry(entryNo, finYear);
}

function refreshBuyerDispatchedStateForEntry(entryNo, finYear) {
    G_BuyerEntryDispatched = false;
    if (G_ScheduleMode !== 'BUYER' || G_EntryMode !== 'edit') return Promise.resolve();
    var en = parseInt(entryNo, 10) || 0;
    var fy = trim(finYear) || trim(G_EntryFinYear);
    if (en <= 0 || !fy) return Promise.resolve();
    return DeliveryScheduleService.GetBuyerEntryDispatchStatus(en, fy, SILENT_API).then(function (res) {
        G_BuyerEntryDispatched = isDsBuyerDispatchedApiResult(res);
        if (G_BuyerEntryDispatched) toastr.warning(DS_MSG_BUYER_DISPATCHED);
        applyDsEntryFormMode();
        applyDsItemGridEditLocks();
    }).catch(function () {
        G_BuyerEntryDispatched = false;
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
        var entryDateDisp = formatListDisplayDate(pickField(row, ['EntryDate', 'Entry Date'], ''));
        var orderNoDisp = trim(pickField(row, ['OrderNo', 'Order No'], '')) || '—';
        var scheduleTypeDisp = trim(pickField(row, ['ScheduleType', 'Schedule Type'], '')) || '—';
        var actionHtml = buildListActionButtons(entryNo, row);
        var gridRow;
        if (isPoList) {
            gridRow = {
                'S.No.': idx + 1,
                EntryNo: entryNo,
                'Entry No.': entryNo || '—',
                'Entry Date': entryDateDisp,
                Vendor: partyName,
                'PO No.': orderNoDisp,
                'PO Date': formatListDisplayDate(pickField(row, refDateFields, '')) || '—',
                'Fin Year': finYear || '—',
                'Schedule Type': scheduleTypeDisp,
                Action: actionHtml,
                Verified: verifiedFlag,
                FinYear: finYear
            };
        } else {
            gridRow = {
                'S.No.': idx + 1,
                EntryNo: entryNo,
                'Entry No.': entryNo || '—',
                'Entry Date': entryDateDisp,
                Client: partyName,
                'Order No': orderNoDisp,
                'Order Date': formatListDisplayDate(pickField(row, ['OrderDate', 'Order Date'], '')) || '—',
                'Buyer PO No': trim(pickField(row, ['BuyerPONo', 'Buyer PO No'], '')) || '—',
                'Buyer PO Date': formatListDisplayDate(pickField(row, ['BuyerPODate', 'buyerpodate', 'Buyer PO Date'], '')) || '—',
                'Fin Year': finYear || '—',
                'Schedule Type': scheduleTypeDisp,
                Action: actionHtml,
                Verified: verifiedFlag,
                FinYear: finYear
            };
        }
        return gridRow;
    });
    var listSearchCols;
    var listSearchHint;
    if (isPoList) {
        listSearchCols = ['Entry No.', 'Entry Date', partyCol, 'PO No.', 'PO Date', 'Fin Year', 'Schedule Type'];
        listSearchHint = 'Search by entry no., entry date, ' + partySearchHint + ', po no., po date, fin year, schedule type...';
    } else {
        listSearchCols = ['Entry No.', 'Entry Date', 'Client', 'Order No', 'Order Date', 'Buyer PO No', 'Buyer PO Date', 'Fin Year', 'Schedule Type'];
        listSearchHint = 'Search by entry no., entry date, client, order no, order date, buyer po no, fin year, schedule type...';
    }
    BizsolCustomFilterGrid.CreateDataTable(
        'DeliveryScheduleList-header',
        'DeliveryScheduleList-body',
        gridRows,
        false, [],
        listSearchCols,
        [], [],
        ['Entry Date'].concat(isPoList ? ['PO Date'] : ['Buyer PO Date']),
        ['EntryNo', 'FinYear', 'Verified'],
        {
            'S.No.': 'center;width:52px;max-width:56px;min-width:48px;white-space:nowrap;',
            'Entry No.': 'min-width:72px;white-space:nowrap;',
            'Entry Date': 'min-width:88px;white-space:nowrap;',
            Client: 'min-width:120px;',
            Vendor: 'min-width:120px;',
            'Order No': 'min-width:100px;white-space:nowrap;',
            'PO No.': 'min-width:100px;white-space:nowrap;',
            'Order Date': 'min-width:88px;white-space:nowrap;',
            'Buyer PO No': 'min-width:72px;white-space:nowrap;',
            'Buyer PO Date': 'min-width:88px;white-space:nowrap;',
            'PO Date': 'min-width:88px;white-space:nowrap;',
            'Fin Year': 'min-width:80px;white-space:nowrap;',
            'Schedule Type': 'min-width:88px;white-space:nowrap;',
            Action: 'center;min-width:148px;width:198px;'
        },
        true, null, null, null,
        listSearchHint
    );
    var $dsListTbl = $('#DeliveryScheduleListGrid');
    $dsListTbl.toggleClass('ds-list-grid-buyer', !isPoList).toggleClass('ds-list-grid-po', isPoList);
    if (typeof window.bizsolEnableManualColumnExpand === 'function') {
        window.bizsolEnableManualColumnExpand('DeliveryScheduleListGrid');
    }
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
    wirePartyObjectListHandlers();
    $('#dsOrderLinesBlock').hide();
    applyItemGridHeader();
    $('#tbodyDsItems').html(itemGridPlaceholder());
    updateBuyerOrderLinesPanel();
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

function applyDsItemGridEditLocks() {
    var isView = G_EntryMode === 'view';
    var isEditQtyOnly = G_EntryMode === 'edit' && !isDsEntryDispatchedLockActive();
    var gridReadOnly = isView || (G_EntryMode === 'edit' && isDsEntryDispatchedLockActive());
    $('#tbodyDsItems').find('input').each(function () {
        var $inp = $(this);
        var isQty = $inp.hasClass('ds-qty');
        if (gridReadOnly) {
            $inp.prop('readonly', true).prop('disabled', true);
        } else if (isEditQtyOnly) {
            $inp.prop('readonly', !isQty).prop('disabled', !isQty);
        } else {
            $inp.prop('readonly', false).prop('disabled', false);
        }
    });
    $('#tbodyDsItems').find('select').prop('disabled', isView || isEditQtyOnly || gridReadOnly);
}

function applyDsEntryFormMode() {
    var isView = G_EntryMode === 'view';
    var isEditQtyOnly = G_EntryMode === 'edit';
    $('#dsPage').toggleClass('ds-readonly', isView);
    $('#dsPage').toggleClass('ds-edit-qty-only', isEditQtyOnly);
    var lockHeader = isView || isEditQtyOnly;
    $('#txtEntryDate, #txtDeliveryMonth, #txtDeliveryFrom, #txtDeliveryTo')
        .prop('disabled', lockHeader);
    $('#btnDsSave').toggle(!isView && !isDsEntryDispatchedLockActive());
    $('#btnDsNew').toggle(G_EntryMode === 'new');
    $('#btnDsPrintPreview').hide();
    $('#btnDsPrint').hide();
    $('#btnDsBack').html(isView
        ? '<i class="fas fa-arrow-left"></i> Back'
        : '<i class="fas fa-arrow-left"></i> Back');
    var title = getDsModuleName();
    var subNew = 'New delivery schedule entry';
    var subView = 'View delivery schedule entry';
    var subEdit = 'Edit delivery schedule entry';
    if (isView) {
        $('#dsFormTitle').text(title ? ('View — ' + title) : 'View delivery schedule');
        $('#dsFormSub').text(subView);
    } else if (G_EntryMode === 'edit') {
        $('#dsFormTitle').text(title ? ('Edit — ' + title) : 'Edit delivery schedule');
        $('#dsFormSub').text(subEdit);
    } else {
        $('#dsFormTitle').text(title || 'Delivery schedule');
        $('#dsFormSub').text(subNew);
    }
    $('#ddlClient, #ddlVendor, #ddlPendingOrderNo, #ddlScheduleType').prop('disabled', lockHeader);
    if (isEditQtyOnly) {
        setEntryNoEditable(false);
    }
    refreshPartyLookupUi();
    applyDsItemGridEditLocks();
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
        if (isPartyDdlHiddenByLookup($ddl)) triggerPartyDdlChange($ddl);
        else if ($ddl.data('select2')) $ddl.trigger('change.select2');
        else $ddl.trigger('change');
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
    G_SuppressOrderChange = true;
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
                    triggerPartyDdlChange($('#ddlClient'));
                }
                return loadPendingOrders(pendingOpts);
            })
            : loadPoVendors().then(function () {
                if (vendor && vendor !== '0') {
                    $('#ddlVendor').data('ds-suppress-change', true);
                    $('#ddlVendor').val(vendor);
                    triggerPartyDdlChange($('#ddlVendor'));
                }
                return loadPendingOrders(pendingOpts);
            });

        return afterLookups.then(function () {
            return refreshPoMonthlyGridIfNeeded();
        }).then(function () {
            if (G_ScheduleMode === 'PO' && poMonthlyWeekModeEligible()) {
                mergePoMonthWeeksFromSavedDetailRows(rows);
            }
            var lines;
            if (G_ScheduleMode === 'PO' && poMonthlyWeekModeEligible()) {
                lines = collapsePoEntryDetailRows(rows);
            } else {
                lines = linesPreview.length ? linesPreview : normalizeDetailLinesFromApi(rows);
            }
            bindItemGridWithValues(lines);
            updateBuyerOrderLinesPanel();
            applyDsEntryFormMode();
            applySavedOrderToDropdown(orderNo, master);
            syncPartyLookupFromDropdowns();
            return refreshEntryDispatchedStateForEntry(entryNo, G_EntryFinYear);
        });
    }).catch(function () {
        toastr.error('Unable to load entry. Deploy GET_ENTRY_DETAIL and restart Web API.');
        showDsListPanel();
    }).finally(function () {
        G_LoadingEntryDetail = false;
        G_SuppressOrderChange = false;
        G_PendingOrderRestore = null;
        HideLoader();
    });
}

function showDsEntryPanel(entryNo, mode) {
    var en = parseInt(entryNo, 10) || 0;
    G_EntryMode = mode || (en > 0 ? 'edit' : 'new');
    if (G_EntryMode === 'new') {
        G_BuyerEntryDispatched = false;
        G_PoEntryDispatched = false;
    }
    $('#dsListPanel').hide();
    $('#dsEntryPanel').show();
    $('#dsPage').removeClass('ds-readonly ds-edit-qty-only');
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
    var meta = findDsListMeta(en);
    var fy = requireListFinYear(en);
    if (!fy) return;
    checkDsEditRight(meta, 'Y').then(function (ok) {
        if (!ok) return;
        G_EntryFinYear = fy;
        ensureScheduleDispatchAllowed(en, fy).then(function (allowed) {
            if (!allowed) return;
            showDsEntryPanel(en, 'edit');
        });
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
        var fy = requireListFinYear(en);
        if (!fy) return;
        ensureScheduleDeleteAllowed(en, fy).then(function (allowed) {
            if (!allowed) return;
            G_DeleteEntryNo = en;
            G_DeleteFinYear = fy;
            $('#dsReasonForDeleteInput').val('');
            $('#dsDeleteConfirmBackdrop').addClass('show');
            setTimeout(function () { $('#dsReasonForDeleteInput').focus(); }, 150);
        });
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
        ensureScheduleDispatchAllowed(en, fy).then(function (allowed) {
            if (!allowed) return;
            G_VerifyEntryNo = en;
            G_VerifyFinYear = fy;
            $('#dsVerifyConfirmBackdrop').addClass('show');
        });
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
    DeliveryScheduleService.DeleteEntry(deliveryScheduleApiOtherParameter(), G_DeleteEntryNo, G_DeleteFinYear, reason).then(function (res) {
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

function previewUnitLabelIsPiece(unitLabel) {
    var k = normRateUnitKey(unitLabel);
    return k === 'PC' || k === 'PCS' || k === 'NOS';
}

/** PO (Store) preview/print qty decimals from Unit and PO UOM labels. */
function previewStoreQtyDecimalsFromLabels(unitItem, pouom) {
    return {
        store: previewUnitLabelIsPiece(unitItem) ? DS_QTY_PC_DECIMALS : DS_QTY_MT_DECIMALS,
        po: previewUnitLabelIsPiece(pouom) ? DS_QTY_PC_DECIMALS : DS_QTY_MTRS_DECIMALS
    };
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

function previewMonthlyPorRowAmount(row) {
    var totalQty = previewWeekQtySum(row, false);
    return totalQty > 0 ? totalQty * row.rate : 0;
}

function previewMonthlyStoreRowAmount(row) {
    var totalPoQty = previewWeekQtySum(row, true);
    return totalPoQty > 0 ? totalPoQty * row.rate : 0;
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
            + '<th rowspan="2" class="r">Rate</th>'
            + '<th rowspan="2" class="r">Amount</th>'
            + '</tr>';
        var porHead2 = '<tr>';
        weekNos.forEach(function (w) {
            porHead2 += '<th class="c">Week' + w + '</th>';
        });
        porHead2 += '</tr>';
        var porColspan = 4 + weekNos.length + 3;
        var weekTotals = {};
        weekNos.forEach(function (w) { weekTotals[w] = 0; });
        var porBody = '';
        var grandAmt = 0;
        var grandRowTotal = 0;
        rows.forEach(function (row, idx) {
            var rowTotal = previewWeekQtySum(row, false);
            var amt = previewMonthlyPorRowAmount(row);
            grandAmt += amt;
            grandRowTotal += rowTotal;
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
            + '<td></td><td class="r"><strong>' + formatPreviewNumber(grandAmt, 2) + '</strong></td></tr>';
        return { thead: porHead1 + porHead2, tbody: porBody + porFoot, totalAmt: grandAmt };
    }

    var totalCols = 4 + weekNos.length + 1 + weekNos.length + 3;
    var head1 = '<tr>'
        + '<th rowspan="2" class="c">Sr. No.</th>'
        + '<th rowspan="2">Part Number</th>'
        + '<th rowspan="2">Item Name</th>'
        + '<th rowspan="2" class="c">Unit</th>';
    head1 += '<th colspan="' + weekNos.length + '">Qty(Store)</th>'
        + '<th rowspan="2" class="c">PO UOM</th>'
        + '<th colspan="' + weekNos.length + '">Schedule Qty.</th>';
    head1 += '<th rowspan="2" class="r">Total</th>'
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

    var weekStoreTotals = {};
    var weekPoTotals = {};
    weekNos.forEach(function (w) {
        weekStoreTotals[w] = 0;
        weekPoTotals[w] = 0;
    });
    var grandTotal = 0;
    var grandAmt = 0;
    var footStoreQtyDecimals = 0;
    var footPoQtyDecimals = 0;

    var body = '';
    rows.forEach(function (row, idx) {
        var rowTotal = previewWeekQtySum(row, isStore);
        var amt = isStore ? previewMonthlyStoreRowAmount(row) : previewMonthlyPorRowAmount(row);
        var storeDec = DS_QTY_MT_DECIMALS;
        var poDec = DS_QTY_MTRS_DECIMALS;
        if (isStore) {
            var storeQtyDec = previewStoreQtyDecimalsFromLabels(row.unitItem, row.pouom);
            storeDec = storeQtyDec.store;
            poDec = storeQtyDec.po;
            footStoreQtyDecimals = Math.max(footStoreQtyDecimals, storeDec);
            footPoQtyDecimals = Math.max(footPoQtyDecimals, poDec);
        }
        grandTotal += rowTotal;
        grandAmt += amt;
        body += '<tr><td class="c">' + (idx + 1) + '</td>'
            + '<td>' + escapePreviewHtml(row.itemCode) + '</td>'
            + '<td>' + escapePreviewHtml(row.itemName) + '</td>'
            + '<td class="c">' + escapePreviewHtml(isStore ? row.unitItem : row.rateUnit) + '</td>';
        weekNos.forEach(function (w) {
            var sv = parseNum(row.weekStoreQtys[w]);
            weekStoreTotals[w] += sv;
            body += '<td class="r">' + formatPreviewNumber(sv, storeDec) + '</td>';
        });
        body += '<td class="c">' + escapePreviewHtml(row.pouom) + '</td>';
        weekNos.forEach(function (w) {
            var pv = parseNum(row.weekPoQtys[w]);
            weekPoTotals[w] += pv;
            body += '<td class="r">' + formatPreviewNumber(pv, poDec) + '</td>';
        });
        body += '<td class="r">' + formatPreviewNumber(rowTotal, poDec) + '</td>'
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
    weekNos.forEach(function (w) {
        foot += '<td class="r"><strong>' + formatPreviewNumber(weekStoreTotals[w], footStoreQtyDecimals) + '</strong></td>';
    });
    foot += '<td></td>';
    weekNos.forEach(function (w) {
        foot += '<td class="r"><strong>' + formatPreviewNumber(weekPoTotals[w], footPoQtyDecimals) + '</strong></td>';
    });
    foot += '<td class="r"><strong>' + formatPreviewNumber(grandTotal, footPoQtyDecimals) + '</strong></td>'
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

/** CompanyParameter.PANNo that may show print/preview logo (NICKS / NI logo asset). */
var DS_VDS_LOGO_PAN_NO = 'AAJCN2574N';
var DS_VDS_LOGO_FILE = 'nickslog.png';

function dsNormalizePanNo(pan) {
    return String(pan == null ? '' : pan).replace(/\s+/g, '').toUpperCase();
}

function dsShouldShowVdsCompanyLogo(header) {
    var pan = dsNormalizePanNo(pickField(header, ['CompanyPANNo', 'PANNo'], ''));
    return pan === DS_VDS_LOGO_PAN_NO;
}

function dsResolveVdsCompanyLogoUrl(header) {
    if (!dsShouldShowVdsCompanyLogo(header)) return '';
    var base = (sessionStorage.getItem('AppBaseURL') || '/').replace(/\/?$/, '/');
    return base + 'assets/images/' + DS_VDS_LOGO_FILE;
}

function dsVdsLogoHtml(header) {
    var url = dsResolveVdsCompanyLogoUrl(header);
    if (!url) return '';
    return '<div class="ds-vds-logo-wrap"><img class="ds-vds-logo" src="' + escapePreviewHtml(url) + '" alt=""'
        + ' onerror="this.parentElement.style.display=\'none\'" /></div>';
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
            ? '<tr><th>Sr. No.</th><th>Part Number</th><th>Item Name</th><th>Unit</th><th>Qty(Store)</th><th>PO UOM</th><th>POQty</th><th>Rate</th><th>Amount</th></tr>'
            : '<tr><th>Sr. No.</th><th>Part Number</th><th>Item Name</th><th>Rate Unit</th><th>Qty MT</th><th>Qty Pc</th><th>Qty MTRS</th><th>Rate</th><th>Amount</th></tr>';
        var itemRows = '';
        asList(lines).forEach(function (line, idx) {
            var amt = previewLineAmount(line, isStore);
            var sr = pickField(line, ['RowNo'], idx + 1);
            if (isStore) {
                var storeQtyDec = previewStoreQtyDecimalsFromLabels(
                    pickField(line, ['UnitItem'], ''),
                    pickField(line, ['POUOM'], ''));
                itemRows += '<tr>'
                    + '<td class="c">' + escapePreviewHtml(sr) + '</td>'
                    + '<td>' + escapePreviewHtml(pickField(line, ['ItemCode'], '')) + '</td>'
                    + '<td>' + escapePreviewHtml(pickField(line, ['ItemName'], '')) + '</td>'
                    + '<td class="c">' + escapePreviewHtml(pickField(line, ['UnitItem'], '')) + '</td>'
                    + '<td class="r">' + formatPreviewNumber(pickField(line, ['QtyStore'], 0), storeQtyDec.store) + '</td>'
                    + '<td class="c">' + escapePreviewHtml(pickField(line, ['POUOM'], '')) + '</td>'
                    + '<td class="r">' + formatPreviewNumber(pickField(line, ['QtyMTRS'], 0), storeQtyDec.po) + '</td>'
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
        + dsVdsLogoHtml(header)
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
        + previewSpecialInstructionHtml(pickField(header, ['Remarks', 'RemarksDSP'], ''))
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
var G_DsPreviewPdfFileName = '';

function getDsVdsPrintStyles() {
    return ''
        + 'html,body{margin:0;padding:0;background:#fff;}'
        + 'body{font-family:Arial,Helvetica,sans-serif;font-size:12px;padding:12mm 10mm;color:#111;box-sizing:border-box;}'
        + '*,*:before,*:after{box-sizing:inherit;}'
        + '.ds-vds-print-sheet{max-width:100%;}'
        + '.ds-vds-header-top{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:8px;gap:16px;}'
        + '.ds-vds-header-left{text-align:left;flex:0 0 42%;}'
        + '.ds-vds-header-right{text-align:right;flex:1;}'
        + '.ds-vds-logo-wrap{margin:0 0 6px 0;}'
        + '.ds-vds-logo{display:block;max-width:92px;max-height:76px;width:auto;height:auto;object-fit:contain;}'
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

function dsVdsPdfFileName(header) {
    var sn = trim(previewScheduleNoDisplay(header || {}));
    var base = sn || ('DeliverySchedule_' + trim(pickField(header, ['EntryNo'], 'preview')));
    return base.replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, '_') + '.pdf';
}

function dsLoadScriptOnce(src) {
    return new Promise(function (resolve, reject) {
        var s = document.createElement('script');
        s.src = src;
        s.onload = resolve;
        s.onerror = reject;
        document.head.appendChild(s);
    });
}

function dsEnsurePdfLibs() {
    var p = Promise.resolve();
    if (typeof window.html2canvas !== 'function') {
        p = p.then(function () {
            return dsLoadScriptOnce('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js');
        });
    }
    if (!(window.jspdf && window.jspdf.jsPDF)) {
        p = p.then(function () {
            return dsLoadScriptOnce('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
        });
    }
    return p;
}

/** Render preview HTML off-screen and save as PDF (html2canvas + jsPDF). */
function dsDownloadHtmlAsPdf(html, fileName) {
    return dsEnsurePdfLibs().then(function () {
        return new Promise(function (resolve, reject) {
            var ifr = document.createElement('iframe');
            ifr.setAttribute('aria-hidden', 'true');
            ifr.style.cssText = 'position:fixed;left:-10000px;top:0;width:794px;height:1123px;border:0;';
            document.body.appendChild(ifr);
            var doc = ifr.contentDocument;
            doc.open();
            doc.write(html.indexOf('</head>') >= 0
                ? html.replace('</head>', '<style>body{padding:8mm 10mm!important;}</style></head>')
                : html);
            doc.close();
            var cleanup = function () {
                if (ifr.parentNode) ifr.parentNode.removeChild(ifr);
            };
            var started = Date.now();
            var waitImages = function () {
                var pending = [].some.call(doc.images, function (im) { return !im.complete; });
                if (pending && Date.now() - started < 4000) {
                    setTimeout(waitImages, 150);
                    return;
                }
                ifr.style.height = Math.max(doc.documentElement.scrollHeight, 1123) + 'px';
                setTimeout(function () {
                    window.html2canvas(doc.documentElement, {
                        scale: 2, useCORS: true, backgroundColor: '#ffffff', windowWidth: 794
                    }).then(function (canvas) {
                        var pdf = new window.jspdf.jsPDF('p', 'mm', 'a4');
                        var pw = 210;
                        var ph = 297;
                        var imgH = (canvas.height * pw) / canvas.width;
                        var img = canvas.toDataURL('image/jpeg', 0.95);
                        var y = 0;
                        pdf.addImage(img, 'JPEG', 0, y, pw, imgH);
                        for (var left = imgH - ph; left > 1; left -= ph) {
                            y -= ph;
                            pdf.addPage();
                            pdf.addImage(img, 'JPEG', 0, y, pw, imgH);
                        }
                        pdf.save(fileName || 'Vendor_Delivery_Schedule.pdf');
                        cleanup();
                        resolve();
                    }).catch(function (e) {
                        cleanup();
                        reject(e);
                    });
                }, 200);
            };
            setTimeout(waitImages, 100);
        });
    });
}

function closeDsPreviewModal() {
    $('#dsPreviewBackdrop').removeClass('show');
    document.body.classList.remove('ds-preview-open');
    var frame = document.getElementById('dsPreviewFrame');
    if (frame) frame.srcdoc = '';
    G_DsPreviewHtml = '';
    G_DsPreviewPdfFileName = '';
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
        } else {
            win.onload = function () {
                try { win.document.title = 'Vendor Delivery Schedule'; } catch (e) { /* ignore */ }
            };
        }
        setTimeout(function () { URL.revokeObjectURL(blobUrl); }, 120000);
        return true;
    } catch (err) {
        if (blobUrl) URL.revokeObjectURL(blobUrl);
        return false;
    }
}

function dsGetPrintFrame() {
    var frame = document.getElementById('dsPreviewPrintFrame');
    if (frame) return frame;
    frame = document.createElement('iframe');
    frame.id = 'dsPreviewPrintFrame';
    frame.setAttribute('aria-hidden', 'true');
    frame.title = 'Print';
    frame.style.cssText = 'position:fixed;width:0;height:0;border:0;opacity:0;pointer-events:none;left:-9999px;top:0;';
    document.body.appendChild(frame);
    return frame;
}

/** Print HTML without parent page URL in browser footer (use blank doc, not srcdoc). */
function dsPrintHtmlDocument(fullHtml) {
    if (!fullHtml) return false;
    var frame = dsGetPrintFrame();
    var win = frame.contentWindow;
    if (!win) return dsOpenPrintWindow(fullHtml, 'print');
    try {
        var doc = win.document;
        doc.open();
        doc.write(fullHtml);
        doc.close();
    } catch (e) {
        return dsOpenPrintWindow(fullHtml, 'print');
    }
    var started = Date.now();
    var waitThenPrint = function () {
        var pending = doc.images && [].some.call(doc.images, function (im) { return !im.complete; });
        if (pending && Date.now() - started < 4000) {
            setTimeout(waitThenPrint, 150);
            return;
        }
        setTimeout(function () {
            try {
                win.focus();
                win.print();
            } catch (e) {
                dsOpenPrintWindow(fullHtml, 'print');
            }
        }, 200);
    };
    waitThenPrint();
    return true;
}

function printDsPreviewModal() {
    if (!G_DsPreviewHtml) {
        toastr.warning('Open preview first.');
        return;
    }
    dsPrintHtmlDocument(G_DsPreviewHtml);
}

function downloadDsPreviewModal() {
    if (!G_DsPreviewHtml) {
        toastr.warning('Open preview first.');
        return;
    }
    var name = G_DsPreviewPdfFileName || 'Vendor_Delivery_Schedule.pdf';
    Showloader();
    dsDownloadHtmlAsPdf(G_DsPreviewHtml, name).catch(function () {
        toastr.error('PDF download failed. Check network access for PDF libraries.');
    }).finally(HideLoader);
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
        G_DsPreviewPdfFileName = dsVdsPdfFileName(header);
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
            if (!dsPrintHtmlDocument(docHtml)) {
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
    $('#dsBtnPreviewDownload').on('click', downloadDsPreviewModal);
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

    loadDsRightsModuleName().then(function () {
        return loadDsEditAfterVerifyRight();
    }).then(function () {
        showDsListPanel();
    });
});