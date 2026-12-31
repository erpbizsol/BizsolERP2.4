import { DepreciationChartService } from '../../Bizsol.WebERP.UI.Shared/js/JSServices/DepreciationChartService.js?v=dep-chart-v23';
import { AssetsMasterService } from '../../Bizsol.WebERP.UI.Shared/js/JSServices/AssetsMasterService.js';
import { ExportToExcelControl } from '../../Bizsol.WebERP.UI.Shared/js/ExportToExcel.js';

var columns = [];          // visible columns, API order: [{ key, kind }]
var tree = [];             // group → sub group → type → assets
var expandedGroups = {};
var expandedSubs = {};
var expandedTypes = {};
var searchText = '';
var searchDebounceTimer = null;
var SEARCH_DEBOUNCE_MS = 300;
var depreciationPeriod = 'Year';
/** FixedParameterFinance.FinanceMaintainInDecimalDigit (default until API loads). */
var G_FinanceDecimals = 2;
$(document).ready(function () {
    $('#btnDcShow').on('click', function () { loadChart(); });
    $('#txtDcFromDate, #txtDcToDate').on('keydown', function (e) {
        if (e.key === 'Enter') {
            e.preventDefault();
            loadChart();
        }
    });
    $('#txtDcToDate').on('change', function () { checkFreeze(); });
    $('#txtDcMonth').on('change', function () {
        syncMonthRange();
        checkFreeze();
        loadChart();
    });
    $('#txtDcMonth').on('keydown', function (e) {
        if (e.key === 'Enter') {
            e.preventDefault();
            syncMonthRange();
            checkFreeze();
            loadChart();
        }
    });

    $('#btnDcExpandAll').on('click', function () { setAllExpanded(true); });
    $('#btnDcCollapseAll').on('click', function () { setAllExpanded(false); });

    $('#txtDcSearch').on('input', function () {
        applyDcSearch(false);
    });
    $('#btnDcSearchClear').on('click', function () {
        $('#txtDcSearch').val('');
        applyDcSearch(true);
        $('#txtDcSearch').trigger('focus');
    });

    var $body = $('#tblDepreciationChartBody');
    $body.on('click', 'a.dc-dep-link', function (e) {
        e.preventDefault();
        e.stopPropagation();
        openDepDetails($(this).attr('data-asset-code'));
    });
    $('#btnDcFreeze').on('click', function () { freezeAction(); });
    $('#btnDcUnfreeze').on('click', function () { unfreezeAction(); });
    $('#btnDcVerify').on('click', function () { verifyAction(); });
    $('#btnDcExcel').on('click', function () { downloadExcel(); });
    $body.on('click', 'tr.dc-row-group, tr.dc-row-sub, tr.dc-row-type', function () {
        toggleRow($(this));
    });
    $body.on('keydown', 'tr.dc-row-group, tr.dc-row-sub, tr.dc-row-type', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            toggleRow($(this));
        }
    });

    initFilters();
    $(window).on('resize.dcPins', alignPinnedColumns);
});

/* ---------- helpers ---------- */

function dcShowLoader() {
    if (typeof Showloader === 'function') Showloader();
}

function dcHideLoader() {
    if (typeof HideLoader === 'function') HideLoader();
}

function applyDcSearch(immediate) {
    var trimmed = String($('#txtDcSearch').val() || '').trim().toLowerCase();
    $('#btnDcSearchClear').prop('hidden', !trimmed);
    var run = function () {
        searchText = trimmed;
        renderGrid();
    };
    clearTimeout(searchDebounceTimer);
    if (immediate) {
        run();
        return;
    }
    searchDebounceTimer = setTimeout(run, SEARCH_DEBOUNCE_MS);
}

function pick(obj, names) {
    if (!obj) return undefined;
    for (var i = 0; i < names.length; i++) {
        if (obj[names[i]] !== undefined && obj[names[i]] !== null) return obj[names[i]];
    }
    var lower = {};
    Object.keys(obj).forEach(function (k) { lower[k.toLowerCase()] = obj[k]; });
    for (var j = 0; j < names.length; j++) {
        var v = lower[names[j].toLowerCase()];
        if (v !== undefined && v !== null) return v;
    }
    return undefined;
}

function num(v) {
    var n = parseFloat(v);
    return isNaN(n) ? 0 : n;
}

function clampAmountDecimals(n) {
    var d = parseInt(String(n), 10);
    if (isNaN(d) || d < 0) return 2;
    if (d > 6) return 6;
    return d;
}

function getAmountDecimalPlaces() {
    return G_FinanceDecimals;
}

function roundToAmountDecimals(v) {
    var places = getAmountDecimalPlaces();
    var n = num(v);
    var factor = Math.pow(10, places);
    return Math.round(n * factor) / factor;
}

function financeDigitsFromResponse(res) {
    if (res == null) return 2;
    if (typeof res === 'number' || typeof res === 'string') {
        var scalar = String(res).trim();
        if (scalar !== '') return clampAmountDecimals(scalar);
    }
    var rows = [];
    if (Array.isArray(res)) rows = res;
    else if (Array.isArray(res.data)) rows = res.data;
    else if (Array.isArray(res.Data)) rows = res.Data;
    else if (res.Table && Array.isArray(res.Table)) rows = res.Table;
    else if (typeof res === 'object') rows = [res];
    if (rows.length) {
        var digit = pick(rows[0], ['FinanceMaintainInDecimalDigit', 'financeMaintainInDecimalDigit']);
        if (digit != null && digit !== '') return clampAmountDecimals(digit);
    }
    return 2;
}

function loadFinanceDecimalDigits() {
    return AssetsMasterService.GetFinanceMaintainInDecimalDigit().then(function (res) {
        G_FinanceDecimals = financeDigitsFromResponse(res);
        if (columns.length && tree.length) renderGrid();
    }).catch(function () {
        G_FinanceDecimals = 2;
    });
}

function colCount() {
    return columns.length || 1;
}

function isoDate(d) {
    var mm = String(d.getMonth() + 1).padStart(2, '0');
    var dd = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + mm + '-' + dd;
}

function toInputDate(val) {
    if (val == null || val === '') return '';
    var s = String(val).trim();
    var iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (iso) return iso[1] + '-' + iso[2] + '-' + iso[3];
    var dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
    if (dmy) {
        return dmy[3] + '-' + dmy[2].padStart(2, '0') + '-' + dmy[1].padStart(2, '0');
    }
    var parsed = new Date(s);
    if (!isNaN(parsed.getTime())) return isoDate(parsed);
    return '';
}

function dateFromFinYearResponse(res) {
    var rows = unwrap(res);
    var row = rows[0];
    if (row == null) return toInputDate(res);
    if (typeof row !== 'object') return toInputDate(row);
    var named = pick(row, [
        'FinYearStartDate', 'FromDate', 'StartDate', 'FinancialYearStartDate',
        'FinStartDate', 'YearStartDate', 'Date'
    ]);
    if (named != null && named !== '') return toInputDate(named);
    var keys = Object.keys(row);
    for (var i = 0; i < keys.length; i++) {
        var parsed = toInputDate(row[keys[i]]);
        if (parsed) return parsed;
    }
    return '';
}

function currentMonthValue(date) {
    return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0');
}

function periodFromResponse(res) {
    if (typeof res === 'string') {
        var text = res.trim();
        if (text.charAt(0) === '{' || text.charAt(0) === '[') {
            try { res = JSON.parse(text); } catch (e) { return /month/i.test(text) ? 'Month' : 'Year'; }
        } else {
            return /month/i.test(text) ? 'Month' : 'Year';
        }
    }
    if (res == null) return 'Year';
    var source = res;
    var rows = unwrap(res);
    if (rows.length) source = rows[0];
    if (source == null || typeof source !== 'object') {
        return /month/i.test(String(source)) ? 'Month' : 'Year';
    }
    var named = pick(source, ['DepreciationPeriod', 'Period', 'Depreciation_Period']);
    if (named == null || named === '') {
        var keys = Object.keys(source);
        for (var i = 0; i < keys.length; i++) {
            var key = normKey(keys[i]);
            if (key === 'depreciationperiod' || key === 'period') {
                named = source[keys[i]];
                break;
            }
        }
    }
    return String(named || '').trim().toLowerCase() === 'month' ? 'Month' : 'Year';
}

function syncMonthRange() {
    var monthVal = String($('#txtDcMonth').val() || '').trim();
    var match = monthVal.match(/^(\d{4})-(\d{2})$/);
    if (!match) return false;
    var year = parseInt(match[1], 10);
    var month = parseInt(match[2], 10);
    var start = new Date(year, month - 1, 1);
    var end = new Date(year, month, 0);
    $('#txtDcFromDate').val(isoDate(start));
    $('#txtDcToDate').val(isoDate(end));
    return true;
}

function applyPeriodMode(res) {
    depreciationPeriod = periodFromResponse(res);
    var isMonth = depreciationPeriod === 'Month';
    $('#dcFieldFrom, #dcFieldTo').prop('hidden', false);
    $('#txtDcFromDate').prop('disabled', true);
    $('#txtDcToDate').prop('disabled', false);
    $('#dcFieldMonth').prop('hidden', !isMonth);
    if (isMonth) syncMonthRange();
}

function initFilters() {
    var today = new Date();
    $('#txtDcToDate').val(isoDate(today));
    $('#txtDcMonth').val(currentMonthValue(today));
    $('#txtDcFromDate').val(isoDate(new Date(today.getFullYear(), today.getMonth(), 1)));
    dcShowLoader();
    return Promise.all([
        DepreciationChartService.GetFinYearStartDate().catch(function () { return null; }),
        DepreciationChartService.GetDepreciationPeriod().catch(function () { return null; }),
        loadFinanceDecimalDigits()
    ]).then(function (results) {
        var fromDate = results[0] ? dateFromFinYearResponse(results[0]) : '';
        if (fromDate) $('#txtDcFromDate').val(fromDate);
        applyPeriodMode(results[1]);
        loadChart();
        checkFreeze();
    }).catch(function () {
        dcHideLoader();
    });
}

function readDateFilters() {
    if (depreciationPeriod === 'Month' && !syncMonthRange()) {
        if (window.toastr) toastr.warning('Please select a month.');
        return null;
    }
    var fromDate = String($('#txtDcFromDate').val() || '').trim();
    var toDate = String($('#txtDcToDate').val() || '').trim();
    if (!fromDate || !toDate) {
        if (window.toastr) toastr.warning('Please select From date and To date.');
        return null;
    }
    if (fromDate > toDate) {
        if (window.toastr) toastr.warning('From date must be on or before To date.');
        return null;
    }
    return { fromDate: fromDate, toDate: toDate };
}

function formatAmt(v) {
    var dec = getAmountDecimalPlaces();
    return num(v).toLocaleString('en-IN', { minimumFractionDigits: dec, maximumFractionDigits: dec });
}

function formatNumber(v) {
    if (v === undefined || v === null || v === '') return '';
    var n = parseFloat(v);
    if (isNaN(n)) return escHtml(v);
    return String(Math.round(n * 100) / 100);
}

function formatDisplayDatePlain(val) {
    if (val == null || val === '') return '';
    var s = String(val).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
        var iso = s.substring(0, 10);
        var p = iso.split('-');
        return p[2] + '-' + p[1] + '-' + p[0];
    }
    if (/^\d{1,2}\s+[A-Za-z]{3}\s+\d{4}$/i.test(s)) return s;
    if (/^\d{2}-\d{2}-\d{4}$/.test(s)) return s;
    return s;
}

function escHtml(s) {
    return String(s === undefined || s === null ? '' : s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function normKey(key) {
    return String(key || '').toLowerCase().replace(/[^a-z0-9%]/g, '');
}

/** Id columns stay out of the grid. Every other field keeps the API column order. */
function isHiddenColumn(key) {
    var n = normKey(key);
    return n === 'code' || /code$/.test(n);
}

function isDepBeforeColumn(col) {
    return normKey(col && col.key) === 'depbeforecurrentfinyear';
}

function assetMasterCode(raw) {
    var named = pick(raw, ['AssetsMaster_Code', 'AssetMaster_Code', 'AssetsMasterCode', 'AssetMasterCode']);
    if (named == null || named === '') {
        var keys = Object.keys(raw || {});
        for (var i = 0; i < keys.length; i++) {
            var n = normKey(keys[i]);
            if (n === 'assetsmastercode' || n === 'assetmastercode') {
                named = raw[keys[i]];
                break;
            }
        }
    }
    var code = parseInt(named, 10);
    return isNaN(code) ? 0 : code;
}

function depBeforeLink(raw, value) {
    var text = formatAmt(value);
    if (num(value) <= 0) return text;
    var code = assetMasterCode(raw);
    if (!code) return text;
    return '<a href="#" class="dc-dep-link" data-asset-code="' + code + '">' + text + '</a>';
}

function columnKind(key) {
    var n = normKey(key);
    if (n.indexOf('date') >= 0 || n === 'asondate') return 'date';
    if (n === 'amount' || n === 'grossblock' || n === 'residualvalue' || n === 'depbeforecurrentfinyear' ||
        n === 'disposeoffvalue' || n === 'depcurrentyear' || n === 'netvalue' ||
        n === 'currentyeardepvalue' || n.indexOf('depvalue') >= 0) return 'amount';
    if (n === 'life' || n === 'noofdays' || n === 'noofyears' || n === 'remaininglife' ||
        n === '%ofdep' || n === 'deppercentage' || n === 'itdep' || n === 'itdespvalue') return 'number';
    return 'text';
}

var pinOrder = ['assetgroup', 'assetsubgroup', 'assettype', 'assettagno'];

function pinId(col) {
    var n = normKey(col && col.key);
    if (n === 'assetgroup' || n === 'assetgroupname') return 'assetgroup';
    if (n === 'assetsubgroup' || n === 'assetsubgroupname' || n === 'subgroup') return 'assetsubgroup';
    if (n === 'assettype' || n === 'assettypename') return 'assettype';
    if (n === 'assettagno' || n === 'tagno') return 'assettagno';
    return '';
}

function pinClassName(col) {
    var id = pinId(col);
    if (!id) return '';
    return 'dc-col-pin dc-pin-' + (pinOrder.indexOf(id) + 1);
}

function withPinClass(attr, col) {
    var pin = pinClassName(col);
    if (!pin) return attr || '';
    if (!attr) return ' class="' + pin + '"';
    return attr.replace('class="', 'class="' + pin + ' ');
}

function headerClass(kind) {
    if (kind === 'amount' || kind === 'number') return ' class="dc-num"';
    if (kind === 'date') return ' class="dc-center"';
    return '';
}

function cellClass(kind) {
    if (kind === 'amount') return ' class="dc-num dc-amt"';
    if (kind === 'number') return ' class="dc-num"';
    if (kind === 'date') return ' class="dc-center"';
    return '';
}

function formatCell(kind, value) {
    if (value === undefined || value === null || value === '') return '';
    if (kind === 'date') return escHtml(formatDisplayDatePlain(value));
    if (kind === 'amount') return formatAmt(value);
    if (kind === 'number') return formatNumber(value);
    return escHtml(value);
}

function unwrap(res) {
    if (typeof res === 'string') {
        try { res = JSON.parse(res); } catch (e) { return []; }
    }
    if (Array.isArray(res)) return res;
    if (res && Array.isArray(res.data)) return res.data;
    if (res && Array.isArray(res.Data)) return res.Data;
    return [];
}

function detectColumns(rows) {
    var keys = [];
    rows.forEach(function (row) {
        Object.keys(row).forEach(function (key) {
            if (keys.indexOf(key) < 0) keys.push(key);
        });
    });
    columns = keys.filter(function (key) { return !isHiddenColumn(key); }).map(function (key) {
        return { key: key, kind: columnKind(key) };
    });
    var pinned = [];
    pinOrder.forEach(function (id) {
        columns.forEach(function (col) {
            if (pinId(col) === id) pinned.push(col);
        });
    });
    columns = pinned.concat(columns.filter(function (col) { return !pinId(col); }));
}

function columnIndex(match) {
    for (var i = 0; i < columns.length; i++) {
        if (match(normKey(columns[i].key))) return i;
    }
    return -1;
}

function emptySums() {
    var sums = {};
    columns.forEach(function (col) {
        if (col.kind === 'amount') sums[col.key] = 0;
    });
    return sums;
}

function addSums(target, raw) {
    columns.forEach(function (col) {
        if (col.kind === 'amount') target[col.key] += num(raw[col.key]);
    });
}

function groupName(raw) {
    var value = pick(raw, ['Asset Group', 'AssetGroup', 'AssetGroupName']);
    return String(value == null || value === '' ? '(Blank)' : value);
}

function subGroupName(raw) {
    var value = pick(raw, ['Asset Sub Group', 'AssetSubGroup', 'AssetSubGroupName', 'Sub Group', 'SubGroup']);
    return String(value == null || value === '' ? '(Blank)' : value);
}

function typeName(raw) {
    var value = pick(raw, ['Asset Type', 'AssetType', 'AssetTypeName']);
    return String(value == null || value === '' ? '(Blank)' : value);
}

/* ---------- data ---------- */

function loadChart() {
    var dates = readDateFilters();
    if (!dates) {
        dcHideLoader();
        return;
    }

    expandedGroups = {};
    expandedSubs = {};
    expandedTypes = {};
    $('#tblDepreciationChartFoot').html('');
    $('#tblDepreciationChartBody').html(
        '<tr class="dc-state-row"><td colspan="' + colCount() + '"><i class="fas fa-spinner fa-spin"></i> Loading...</td></tr>');
    dcShowLoader();
    DepreciationChartService.GetDepreciationChart(dates.fromDate, dates.toDate).then(function (res) {
        var rows = unwrap(res);
        if (rows.length) detectColumns(rows);
        renderHeader();
        buildTree(rows);
        renderGrid();
    }).catch(function (err) {
        var raw = (err && err.xhr && err.xhr.responseText) || (err && err.message) || 'Unable to load Depreciation Chart.';
        var msg = String(raw).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 300);
        $('#tblDepreciationChartFoot').html('');
        $('#tblDepreciationChartBody').html(
            '<tr class="dc-state-row dc-state-row--error"><td colspan="' + colCount() + '"><i class="fas fa-triangle-exclamation"></i> ' + escHtml(msg) + '</td></tr>');
        if (window.toastr) { toastr.error(msg); }
    }).finally(function () {
        dcHideLoader();
    });
}

function buildTree(rows) {
    var groupMap = {};
    tree = [];
    rows.forEach(function (raw) {
        var group = groupName(raw);
        var sub = subGroupName(raw);
        var type = typeName(raw);
        var groupCode = pick(raw, ['AssetGroupMaster_Code']) || 0;
        var subCode = pick(raw, ['AssetSubGroupMaster_Code', 'AssetSubGroup_Code', 'SubGroupMaster_Code']) || 0;
        var typeCode = pick(raw, ['AssetTypeMaster_Code']) || 0;
        var gKey = 'g' + groupCode + '~' + group;
        var g = groupMap[gKey];
        if (!g) {
            g = { key: gKey, name: group, sums: emptySums(), subs: [], subMap: {} };
            groupMap[gKey] = g;
            tree.push(g);
        }
        var sKey = gKey + '|s' + subCode + '~' + sub;
        var s = g.subMap[sKey];
        if (!s) {
            s = { key: sKey, name: sub, sums: emptySums(), types: [], typeMap: {} };
            g.subMap[sKey] = s;
            g.subs.push(s);
        }
        var tKey = sKey + '|t' + typeCode + '~' + type;
        var t = s.typeMap[tKey];
        if (!t) {
            t = { key: tKey, name: type, sums: emptySums(), assets: [] };
            s.typeMap[tKey] = t;
            s.types.push(t);
        }
        t.assets.push({ raw: raw });
        addSums(t.sums, raw);
        addSums(s.sums, raw);
        addSums(g.sums, raw);
    });
}

/* ---------- filtering ---------- */

function assetText(asset) {
    return columns.map(function (col) { return asset.raw[col.key] == null ? '' : asset.raw[col.key]; }).join(' ');
}

function assetMatches(asset, q) {
    return assetText(asset).toLowerCase().indexOf(q) >= 0;
}

function copySums(assets) {
    var sums = emptySums();
    assets.forEach(function (asset) { addSums(sums, asset.raw); });
    return sums;
}

function addSumMaps(target, source) {
    columns.forEach(function (col) {
        if (col.kind === 'amount') target[col.key] += num(source[col.key]);
    });
}

function getVisibleTree() {
    if (!searchText) return tree;
    var q = searchText;
    var out = [];
    tree.forEach(function (g) {
        var groupHit = g.name.toLowerCase().indexOf(q) >= 0;
        var subs = [];
        g.subs.forEach(function (s) {
            var subHit = groupHit || s.name.toLowerCase().indexOf(q) >= 0;
            var types = [];
            s.types.forEach(function (t) {
                var typeHit = subHit || t.name.toLowerCase().indexOf(q) >= 0;
                var assets = typeHit ? t.assets : t.assets.filter(function (asset) { return assetMatches(asset, q); });
                if (assets.length) types.push({ key: t.key, name: t.name, assets: assets, sums: copySums(assets) });
            });
            if (types.length) {
                var subSums = emptySums();
                types.forEach(function (t) { addSumMaps(subSums, t.sums); });
                subs.push({ key: s.key, name: s.name, types: types, sums: subSums });
            }
        });
        if (subs.length) {
            var sums = emptySums();
            subs.forEach(function (s) { addSumMaps(sums, s.sums); });
            out.push({ key: g.key, name: g.name, subs: subs, sums: sums });
        }
    });
    return out;
}

/* ---------- render ---------- */

function renderHeader() {
    if (!columns.length) return;
    var html = columns.map(function (col) {
        return '<th' + withPinClass(headerClass(col.kind), col) + '>' + escHtml(col.key) + '</th>';
    }).join('');
    $('#tblDepreciationChart thead').html('<tr>' + html + '</tr>');
}

function freezeResult(res) {
    if (typeof res === 'string') {
        var text = res.trim();
        if (text.charAt(0) === '{' || text.charAt(0) === '[') {
            try { res = JSON.parse(text); } catch (e) { res = { Msg: text }; }
        } else {
            res = { Msg: text };
        }
    }
    var status = String(pick(res, ['Status']) || '').trim().toUpperCase();
    var msg = pick(res, ['Msg', 'Message']);
    msg = msg == null ? '' : String(msg).trim();
    var ok = status === 'Y' || status === 'SUCCESS' || status === '1' || status === 'TRUE';
    return { ok: ok, status: status, msg: msg };
}

var dcConfirmModal = null;

function getDcConfirmModal() {
    var el = document.getElementById('dcConfirmModal');
    if (!el || !window.bootstrap || !window.bootstrap.Modal) return null;
    if (!dcConfirmModal) {
        dcConfirmModal = new window.bootstrap.Modal(el, { backdrop: 'static', keyboard: true });
    }
    return dcConfirmModal;
}

function formatConfirmDateRange(dates) {
    return formatDisplayDatePlain(dates.fromDate) + ' to ' + formatDisplayDatePlain(dates.toDate);
}

function showDcConfirm(opts) {
    opts = opts || {};
    var message = opts.message || 'Are you sure?';
    return new Promise(function (resolve) {
        var el = document.getElementById('dcConfirmModal');
        var modal = getDcConfirmModal();
        if (!el || !modal) {
            resolve(!!window.confirm(String(message).replace(/<[^>]+>/g, '')));
            return;
        }

        var confirmed = false;

        function onDcConfirmHidden() {
            $(el).off('hidden.bs.modal.dcConfirm', onDcConfirmHidden);
            $('#btnDcConfirmOk').off('click.dcConfirm');
            var ok = confirmed;
            confirmed = false;
            resolve(ok);
        }

        $('#dcConfirmTitle').text(opts.title || 'Confirm');
        $('#dcConfirmMessage').html(message);
        $('#dcConfirmModalHeader')
            .removeClass('dc-confirm-header--freeze dc-confirm-header--unfreeze')
            .addClass(opts.variant === 'unfreeze' ? 'dc-confirm-header--unfreeze' : 'dc-confirm-header--freeze');

        var $ok = $('#btnDcConfirmOk');
        $ok.removeClass('dc-btn--freeze dc-btn--unfreeze dc-btn--verify dc-btn--primary');
        $ok.addClass(opts.okClass || (opts.variant === 'unfreeze' ? 'dc-btn dc-btn--unfreeze' : 'dc-btn dc-btn--freeze'));
        $ok.html((opts.okHtml || '<i class="fas fa-check" aria-hidden="true"></i> OK'));

        $ok.off('click.dcConfirm').on('click.dcConfirm', function () {
            confirmed = true;
            modal.hide();
        });
        $(el).off('hidden.bs.modal.dcConfirm').on('hidden.bs.modal.dcConfirm', onDcConfirmHidden);

        if (typeof window.erpMoveModalToBody === 'function') {
            window.erpMoveModalToBody(el);
        }

        modal.show();
    });
}

/* Top "Freeze" button: freezes asset depreciation and shows the API Status and Msg. */
function freezeAction() {
    var dates = readDateFilters();
    if (!dates) return;
    showDcConfirm({
        title: 'Freeze depreciation',
        message: 'Freeze depreciation for period <strong>' + escHtml(formatConfirmDateRange(dates)) + '</strong>?',
        variant: 'freeze',
        okHtml: '<i class="fas fa-lock" aria-hidden="true"></i> Yes, freeze'
    }).then(function (ok) {
        if (!ok) return;
        executeFreeze(dates);
    });
}

function executeFreeze(dates) {
    var $btn = $('#btnDcFreeze');
    $btn.prop('disabled', true);
    dcShowLoader();
    DepreciationChartService.FreezeAssetsDepreciation(dates.fromDate, dates.toDate, 0).then(function (res) {
        var result = freezeResult(res);
        if (!window.toastr) return;
        if (result.ok) toastr.success(result.msg || 'Depreciation frozen for the selected period.');
        else toastr.error(result.msg || 'Could not freeze depreciation.');
    }).catch(function (err) {
        var body = err && err.xhr && err.xhr.responseJSON;
        if (!body && err && err.xhr && err.xhr.responseText) {
            try { body = JSON.parse(err.xhr.responseText); } catch (e) { body = null; }
        }
        var result = body ? freezeResult(body) : null;
        if (window.toastr) {
            toastr.error((result && result.msg) || 'Could not freeze depreciation. Please try again.');
        }
    }).finally(function () {
        $btn.prop('disabled', false);
        dcHideLoader();
        checkFreeze();
    });
}

function unfreezeAction() {
    var dates = readDateFilters();
    if (!dates) return;
    showDcConfirm({
        title: 'Un-freeze depreciation',
        message: 'Un-freeze depreciation for period <strong>' + escHtml(formatConfirmDateRange(dates)) + '</strong>?',
        variant: 'unfreeze',
        okHtml: '<i class="fas fa-lock-open" aria-hidden="true"></i> Yes, un-freeze'
    }).then(function (ok) {
        if (!ok) return;
        executeUnfreeze(dates);
    });
}

function verifyAction() {
    var dates = readDateFilters();
    if (!dates) return;
    showDcConfirm({
        title: 'Verify depreciation',
        message: 'Verify depreciation for period <strong>' + escHtml(formatConfirmDateRange(dates)) + '</strong>?',
        variant: 'freeze',
        okClass: 'dc-btn dc-btn--verify',
        okHtml: '<i class="fas fa-circle-check" aria-hidden="true"></i> Yes, verify'
    }).then(function (ok) {
        if (!ok) return;
        executeVerify(dates);
    });
}

function executeVerify(dates) {
    var $btn = $('#btnDcVerify');
    $btn.prop('disabled', true);
    dcShowLoader();
    DepreciationChartService.VerifyAssetsDepreciation(dates.fromDate, dates.toDate, 0).then(function (res) {
        var result = freezeResult(res);
        if (!window.toastr) return;
        if (result.ok) toastr.success(result.msg || 'Depreciation verified for the selected period.');
        else toastr.error(result.msg || 'Could not verify depreciation.');
    }).catch(function (err) {
        var body = err && err.xhr && err.xhr.responseJSON;
        if (!body && err && err.xhr && err.xhr.responseText) {
            try { body = JSON.parse(err.xhr.responseText); } catch (e) { body = null; }
        }
        var result = body ? freezeResult(body) : null;
        if (window.toastr) {
            toastr.error((result && result.msg) || 'Could not verify depreciation. Please try again.');
        }
    }).finally(function () {
        dcHideLoader();
        checkFreeze();
    });
}

function executeUnfreeze(dates) {
    var $btn = $('#btnDcUnfreeze');
    $btn.prop('disabled', true);
    dcShowLoader();
    DepreciationChartService.UnFreezeAssetsDepreciation(dates.fromDate, dates.toDate).then(function (res) {
        var result = freezeResult(res);
        if (!window.toastr) return;
        if (result.ok) toastr.success(result.msg || 'Depreciation un-frozen for the selected period.');
        else toastr.error(result.msg || 'Could not un-freeze depreciation.');
    }).catch(function (err) {
        var body = err && err.xhr && err.xhr.responseJSON;
        if (!body && err && err.xhr && err.xhr.responseText) {
            try { body = JSON.parse(err.xhr.responseText); } catch (e) { body = null; }
        }
        var result = body ? freezeResult(body) : null;
        if (window.toastr) {
            toastr.error((result && result.msg) || 'Could not un-freeze depreciation. Please try again.');
        }
    }).finally(function () {
        $btn.prop('disabled', false);
        dcHideLoader();
        checkFreeze();
    });
}

/* Status N: period is frozen, so show Un-Freeze. Any other status shows Freeze. The API message is not shown. */
function applyFreezeButtons(res) {
    var frozen = freezeResult(res).status === 'N';
    $('#btnDcFreeze').prop('hidden', frozen);
    $('#btnDcUnfreeze').prop('hidden', !frozen);
    $('#btnDcVerify').prop('disabled', !frozen);
}

function checkFreeze() {
    var toDate = String($('#txtDcToDate').val() || '').trim();
    if (!toDate) return;
    DepreciationChartService.CheckFreeze(toDate).then(function (res) {
        applyFreezeButtons(res);
    }).catch(function () { });
}

function summaryCells(fills, sums) {
    return columns.map(function (col, index) {
        var fill = fills[index];
        if (fill != null) {
            var html = typeof fill === 'string' ? fill : fill.html;
            var cls = fill && fill.meta ? ' class="dc-cell-meta"' : '';
            return '<td' + withPinClass(cls, col) + '>' + html + '</td>';
        }
        if (col.kind === 'amount') return '<td' + withPinClass(' class="dc-num dc-amt"', col) + '>' + formatAmt(sums[col.key] || 0) + '</td>';
        return '<td' + withPinClass(' class="dc-cell-empty"', col) + '></td>';
    }).join('');
}

function rowLabel(name) {
    return '<span class="dc-toggle" aria-hidden="true"></span><span class="dc-name">' + escHtml(name) + '</span>';
}

function countPill(count, singular, soft) {
    return '<span class="dc-pill' + (soft ? ' dc-pill--soft' : '') + '">' +
        count + ' ' + singular + (count === 1 ? '' : 's') + '</span>';
}

function renderGrid() {
    var data = getVisibleTree();
    var forceOpen = !!searchText;
    var html = [];
    var groupIndex = columnIndex(function (n) { return n === 'assetgroup' || n === 'assetgroupname'; });
    var subIndex = columnIndex(function (n) { return n === 'assetsubgroup' || n === 'assetsubgroupname' || n === 'subgroup'; });
    var typeIndex = columnIndex(function (n) { return n === 'assettype' || n === 'assettypename'; });
    if (groupIndex < 0) groupIndex = 0;
    if (subIndex === groupIndex) subIndex = -1;
    if (typeIndex === groupIndex || typeIndex === subIndex) typeIndex = -1;

    data.forEach(function (g) {
        var gOpen = forceOpen || !!expandedGroups[g.key];
        var groupFills = {};
        groupFills[groupIndex] = rowLabel(g.name);
        if (subIndex >= 0) groupFills[subIndex] = { html: countPill(g.subs.length, 'sub group', false), meta: true };

        html.push(
            '<tr class="dc-row dc-row-group' + (gOpen ? ' is-open' : '') + '" tabindex="0" data-kind="group" data-key="' + escHtml(g.key) + '" aria-expanded="' + gOpen + '">' +
            summaryCells(groupFills, g.sums) + '</tr>');

        if (!gOpen) return;

        g.subs.forEach(function (s) {
            var sOpen = forceOpen || !!expandedSubs[s.key];
            var subFills = {};
            subFills[subIndex >= 0 ? subIndex : groupIndex] = rowLabel(s.name);
            if (typeIndex >= 0) subFills[typeIndex] = { html: countPill(s.types.length, 'type', true), meta: true };

            html.push(
                '<tr class="dc-row dc-row-sub' + (sOpen ? ' is-open' : '') + '" tabindex="0" data-kind="sub" data-key="' + escHtml(s.key) + '" aria-expanded="' + sOpen + '">' +
                summaryCells(subFills, s.sums) + '</tr>');

            if (!sOpen) return;

            s.types.forEach(function (t) {
                var tOpen = forceOpen || !!expandedTypes[t.key];
                var typeFills = {};
                typeFills[typeIndex >= 0 ? typeIndex : (subIndex >= 0 ? subIndex : groupIndex)] = rowLabel(t.name);

                html.push(
                    '<tr class="dc-row dc-row-type' + (tOpen ? ' is-open' : '') + '" tabindex="0" data-kind="type" data-key="' + escHtml(t.key) + '" aria-expanded="' + tOpen + '">' +
                    summaryCells(typeFills, t.sums) + '</tr>');

                if (!tOpen) return;

                t.assets.forEach(function (asset) {
                    html.push('<tr class="dc-row dc-row-asset">' + columns.map(function (col, index) {
                        if (index === groupIndex || index === subIndex || index === typeIndex) {
                            return '<td' + withPinClass(' class="dc-cell-empty"', col) + '></td>';
                        }
                        var cell = isDepBeforeColumn(col)
                            ? depBeforeLink(asset.raw, asset.raw[col.key])
                            : formatCell(col.kind, asset.raw[col.key]);
                        return '<td' + withPinClass(cellClass(col.kind), col) + '>' + cell + '</td>';
                    }).join('') + '</tr>');
                });
            });
        });
    });

    if (!data.length) {
        html.push('<tr class="dc-state-row"><td colspan="' + colCount() + '"><i class="fas fa-box-open"></i> ' +
            (searchText ? 'No assets match your search.' : 'No assets found for the selected dates.') + '</td></tr>');
    }

    $('#tblDepreciationChartBody').html(html.join(''));
    renderGrandTotal(data);
    applyColumnExpand();
    alignPinnedColumns();
}

function levelIndexes() {
    var groupIndex = columnIndex(function (n) { return n === 'assetgroup' || n === 'assetgroupname'; });
    var subIndex = columnIndex(function (n) { return n === 'assetsubgroup' || n === 'assetsubgroupname' || n === 'subgroup'; });
    var typeIndex = columnIndex(function (n) { return n === 'assettype' || n === 'assettypename'; });
    if (groupIndex < 0) groupIndex = 0;
    if (subIndex === groupIndex) subIndex = -1;
    if (typeIndex === groupIndex || typeIndex === subIndex) typeIndex = -1;
    return { groupIndex: groupIndex, subIndex: subIndex, typeIndex: typeIndex };
}

function blankExportRow() {
    var row = {};
    columns.forEach(function (col) { row[col.key] = ''; });
    return row;
}

function putExportAmounts(row, sums) {
    columns.forEach(function (col) {
        if (col.kind === 'amount') row[col.key] = roundToAmountDecimals(sums[col.key]);
    });
}

function exportCellValue(col, raw) {
    var value = raw[col.key];
    if (value === undefined || value === null || value === '') return '';
    if (col.kind === 'amount') {
        var amt = parseFloat(value);
        return isNaN(amt) ? '' : roundToAmountDecimals(amt);
    }
    if (col.kind === 'number') {
        var n = parseFloat(value);
        return isNaN(n) ? '' : Math.round(n * 100) / 100;
    }
    if (col.kind === 'date') return formatDisplayDatePlain(value);
    return value;
}

function downloadExcel() {
    var data = getVisibleTree();
    if (!columns.length || !data.length) {
        if (window.toastr) toastr.warning('No data to download.');
        return;
    }
    var idx = levelIndexes();
    var rows = [];
    var grand = emptySums();

    data.forEach(function (g) {
        var groupRow = blankExportRow();
        groupRow[columns[idx.groupIndex].key] = g.name;
        if (idx.subIndex >= 0) {
            groupRow[columns[idx.subIndex].key] = g.subs.length + ' sub group' + (g.subs.length === 1 ? '' : 's');
        }
        putExportAmounts(groupRow, g.sums);
        addSumMaps(grand, g.sums);
        rows.push(groupRow);

        g.subs.forEach(function (s) {
            var subRow = blankExportRow();
            subRow[columns[idx.subIndex >= 0 ? idx.subIndex : idx.groupIndex].key] = s.name;
            if (idx.typeIndex >= 0) {
                subRow[columns[idx.typeIndex].key] = s.types.length + ' type' + (s.types.length === 1 ? '' : 's');
            }
            putExportAmounts(subRow, s.sums);
            rows.push(subRow);

            s.types.forEach(function (t) {
                var typeRow = blankExportRow();
                var typeAt = idx.typeIndex >= 0 ? idx.typeIndex : (idx.subIndex >= 0 ? idx.subIndex : idx.groupIndex);
                typeRow[columns[typeAt].key] = t.name;
                putExportAmounts(typeRow, t.sums);
                rows.push(typeRow);

                t.assets.forEach(function (asset) {
                    var assetRow = blankExportRow();
                    columns.forEach(function (col, index) {
                        if (index === idx.groupIndex || index === idx.subIndex || index === idx.typeIndex) return;
                        assetRow[col.key] = exportCellValue(col, asset.raw);
                    });
                    rows.push(assetRow);
                });
            });
        });
    });

    var totalRow = blankExportRow();
    totalRow[columns[idx.groupIndex].key] = 'Grand Total';
    putExportAmounts(totalRow, grand);
    rows.push(totalRow);

    var fromDate = String($('#txtDcFromDate').val() || '').replace(/-/g, '');
    var toDate = String($('#txtDcToDate').val() || '').replace(/-/g, '');
    var fileName = 'DepreciationChart' + (fromDate || toDate ? '_' + fromDate + '_' + toDate : '');
    ExportToExcelControl.ExportToExcel(rows, [], fileName);
}

function renderGrandTotal(data) {
    var $foot = $('#tblDepreciationChartFoot');
    if (!data.length || !columns.length) {
        $foot.html('');
        return;
    }
    var sums = emptySums();
    data.forEach(function (g) {
        columns.forEach(function (col) {
            if (col.kind === 'amount') sums[col.key] += num(g.sums[col.key]);
        });
    });
    var labelIndex = columnIndex(function (n) { return n === 'assetgroup'; });
    if (labelIndex < 0) labelIndex = 0;
    $foot.html('<tr class="dc-row-total">' + columns.map(function (col, index) {
        if (index === labelIndex) {
            return '<td' + withPinClass(' class="dc-foot-label"', col) + '>Grand Total</td>';
        }
        if (col.kind === 'amount') {
            return '<td' + withPinClass(' class="dc-num dc-amt"', col) + '>' + formatAmt(sums[col.key] || 0) + '</td>';
        }
        return '<td' + withPinClass('', col) + '></td>';
    }).join('') + '</tr>');
}

function alignPinnedColumns() {
    var table = document.getElementById('tblDepreciationChart');
    if (!table) return;
    var headers = table.querySelectorAll('thead th.dc-col-pin');
    // Mobile: only the first column (Asset Group) is frozen so the data stays visible.
    var mobile = window.innerWidth <= 768;
    var mins = mobile ? [104, 108, 104, 116] : [118, 112, 112, 124];
    var left = 0;
    var grow = 0;
    for (var i = 0; i < headers.length; i++) {
        var th = headers[i];
        var match = String(th.className).match(/dc-pin-\d+/);
        if (!match) continue;
        var current = th.getBoundingClientRect().width;
        var width = mins[i] || 112;
        grow += width - current;
        var cells = table.querySelectorAll('.' + match[0]);
        var isLast = mobile ? i === 0 : i === headers.length - 1;
        for (var j = 0; j < cells.length; j++) {
            cells[j].style.boxSizing = 'border-box';
            cells[j].style.width = width + 'px';
            cells[j].style.minWidth = width + 'px';
            cells[j].style.maxWidth = width + 'px';
            cells[j].style.left = (mobile && i > 0) ? 'auto' : left + 'px';
            cells[j].classList.toggle('dc-pin-last', isLast);
        }
        left += width;
    }
    if (!mobile && grow > 1) {
        var tableWidth = table.getBoundingClientRect().width;
        table.style.width = Math.ceil(tableWidth + grow) + 'px';
    }
}

function applyColumnExpand() {
    var $table = $('#tblDepreciationChart');
    if (window.innerWidth > 768 && window.bizsolEnableManualColumnExpand) {
        $table.addClass('bizsol-col-expand');
        window.bizsolEnableManualColumnExpand('tblDepreciationChart');
        requestAnimationFrame(function () { requestAnimationFrame(alignPinnedColumns); });
        return;
    }
    $table.removeClass('bizsol-col-expand bizsol-manual-cols');
    $table.find('.bizsol-col-resize').remove();
    $table.css('width', '');
    $table.find('th, td').css({ width: '', minWidth: '', maxWidth: '', overflow: '', textOverflow: '' });
}

function toggleRow($tr) {
    var key = String($tr.attr('data-key'));
    var kind = $tr.attr('data-kind');
    var store = kind === 'group' ? expandedGroups : (kind === 'sub' ? expandedSubs : expandedTypes);
    if (searchText) return;
    if (store[key]) { delete store[key]; } else { store[key] = true; }
    renderGrid();
    $('#tblDepreciationChartBody tr[data-key="' + key.replace(/"/g, '\\"') + '"]').trigger('focus');
}

/* ---------- depreciation details modal ---------- */

var depDetailsModal = null;

function getDepDetailsModal() {
    var el = document.getElementById('dcDepDetailsModal');
    if (!el || !window.bootstrap || !window.bootstrap.Modal) return null;
    if (!depDetailsModal) depDetailsModal = new window.bootstrap.Modal(el);
    return depDetailsModal;
}

function unwrapDetails(res) {
    if (typeof res === 'string') {
        try { res = JSON.parse(res); } catch (e) { return []; }
    }
    var rows = unwrap(res);
    if (rows.length) return rows;
    if (!res || typeof res !== 'object' || Array.isArray(res)) return [];
    var nested = ['Table', 'table', 'Table1', 'Result', 'result', 'Details', 'details', 'Rows', 'rows'];
    for (var i = 0; i < nested.length; i++) {
        if (Array.isArray(res[nested[i]])) return res[nested[i]];
    }
    var keys = Object.keys(res);
    for (var j = 0; j < keys.length; j++) {
        var value = res[keys[j]];
        if (Array.isArray(value) && value.length && typeof value[0] === 'object') return value;
    }
    if (keys.length) return [res];
    return [];
}

function detailColumns(rows) {
    var keys = [];
    rows.forEach(function (row) {
        if (!row || typeof row !== 'object') return;
        Object.keys(row).forEach(function (key) {
            if (keys.indexOf(key) < 0) keys.push(key);
        });
    });
    var visible = keys.filter(function (key) { return !isHiddenColumn(key); });
    if (!visible.length) visible = keys;
    return visible.map(function (key) { return { key: key, kind: columnKind(key) }; });
}

function renderDepDetails(rows) {
    var $head = $('#tblDcDepDetailsHead');
    var $body = $('#tblDcDepDetailsBody');
    var $foot = $('#tblDcDepDetailsFoot');
    if (!rows.length) {
        $head.html('');
        $foot.html('');
        $body.html('<tr class="dc-state-row"><td><i class="fas fa-box-open"></i> No depreciation details found.</td></tr>');
        return;
    }
    var cols = detailColumns(rows);
    var sums = {};
    cols.forEach(function (col) {
        if (col.kind === 'amount') sums[col.key] = 0;
    });
    rows.forEach(function (row) {
        cols.forEach(function (col) {
            if (col.kind === 'amount') sums[col.key] += num(row[col.key]);
        });
    });
    $head.html('<tr>' + cols.map(function (col) {
        return '<th' + headerClass(col.kind) + '>' + escHtml(col.key) + '</th>';
    }).join('') + '</tr>');
    $body.html(rows.map(function (row) {
        return '<tr>' + cols.map(function (col) {
            return '<td' + cellClass(col.kind) + '>' + formatCell(col.kind, row[col.key]) + '</td>';
        }).join('') + '</tr>';
    }).join(''));

    var labelIndex = -1;
    for (var i = cols.length - 1; i >= 0; i--) {
        if (cols[i].kind !== 'amount') { labelIndex = i; break; }
    }
    if (!Object.keys(sums).length) {
        $foot.html('');
        return;
    }
    $foot.html('<tr>' + cols.map(function (col, index) {
        if (col.kind === 'amount') return '<td class="dc-num dc-amt">' + formatAmt(sums[col.key]) + '</td>';
        if (index === labelIndex) return '<td class="dc-modal-total-label">Total</td>';
        return '<td></td>';
    }).join('') + '</tr>');
}

function openDepDetails(code) {
    var assetCode = parseInt(code, 10) || 0;
    if (!assetCode) {
        if (window.toastr) toastr.warning('Asset code is not available for this row.');
        return;
    }
    $('#tblDcDepDetailsHead').html('');
    $('#tblDcDepDetailsFoot').html('');
    $('#tblDcDepDetailsBody').html(
        '<tr class="dc-state-row"><td><i class="fas fa-spinner fa-spin"></i> Loading...</td></tr>');
    var modal = getDepDetailsModal();
    if (modal) modal.show();

    DepreciationChartService.GetDepreciationDetails(assetCode).then(function (res) {
        renderDepDetails(unwrapDetails(res));
    }).catch(function (err) {
        var raw = (err && err.xhr && err.xhr.responseText) || (err && err.message) || 'Unable to load depreciation details.';
        var msg = String(raw).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 300);
        $('#tblDcDepDetailsHead').html('');
        $('#tblDcDepDetailsFoot').html('');
        $('#tblDcDepDetailsBody').html(
            '<tr class="dc-state-row dc-state-row--error"><td><i class="fas fa-triangle-exclamation"></i> ' + escHtml(msg) + '</td></tr>');
        if (window.toastr) toastr.error(msg);
    });
}

function setAllExpanded(open) {
    expandedGroups = {};
    expandedSubs = {};
    expandedTypes = {};
    if (open) {
        tree.forEach(function (g) {
            expandedGroups[g.key] = true;
            g.subs.forEach(function (s) {
                expandedSubs[s.key] = true;
                s.types.forEach(function (t) { expandedTypes[t.key] = true; });
            });
        });
    }
    renderGrid();
}
