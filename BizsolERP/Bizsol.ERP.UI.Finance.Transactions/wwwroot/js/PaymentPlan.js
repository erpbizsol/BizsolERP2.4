import { BizSolHelperFunction } from '../../Bizsol.WebERP.UI.Shared/js/HelperFunction.js';
import { MenuService } from '../../Bizsol.WebERP.UI.Shared/js/JSServices/MenuServices.js';
import { PaymentPlanService } from '../../Bizsol.WebERP.UI.Shared/js/JSServices/PaymentPlanService.js';

var G_PP_PlanMode = 'view';
var G_PP_IsNewPlan = false;
var G_PP_GridRows = [];
var G_PP_MasterAccounts = [];
var G_PP_PayTypes = [];
var G_PP_GridStructure = [];
var G_PP_BankAccounts = [];
var G_PP_Employees = [];
var G_PP_PartyBankCache = {};
var ppDetailSearchTimer = null;
var ppLocateDateTimer = null;
var G_PP_SkipSelectConfirm = false;
var G_PP_PendingUncheckConfirm = null;
var G_PP_LandingTab = 'PENDINGONME';
var G_PP_LandingCards = [];
var G_PP_HasVoucherRights = false;
var G_PP_LandingInitDone = false;
var G_PP_LocateStructure = [];
var G_PP_SourceRows = [];
var ppSearchTimer = null;
// approval screen state (one plan = payment date + pay type)
var G_PP_Rv = ppRvNewState('', 0, '');

function ppRvNewState(iso, payTypeCode, payTypeDesp) {
    return {
        iso: iso || '',
        payTypeCode: payTypeCode || 0,
        payTypeDesp: payTypeDesp || '',
        lines: [],
        levels: [],
        sel: {},          // line code -> true (checked)
        open: {},         // party key -> true (expanded)
        allOpen: false,
        myOnly: false
    };
}

function getPpModuleName() {
    return ($('#ERPHeading').text() || '').trim();
}

function getFinancialYear() {
    return BizSolHelperFunction.getFinancialYear();
}

function firstArray(payload) {
    if (!payload) return [];
    if (Array.isArray(payload)) return payload;
    if (payload.$values && Array.isArray(payload.$values)) return payload.$values;
    if (payload.data && Array.isArray(payload.data)) return payload.data;
    if (payload.Data && Array.isArray(payload.Data)) return payload.Data;
    return [];
}

function colDisplayLabel(col) {
    var label = col.DisplayLabel != null ? String(col.DisplayLabel).trim() : '';
    return label || col.ColumnName;
}

function normalizeStructureRows(rows) {
    return (rows || []).map(function (row) {
        var name = row.ColumnName != null ? row.ColumnName : row.columnName;
        var filter = row.FilterType != null ? row.FilterType : row.filterType;
        var hidden = row.IsHidden != null ? row.IsHidden : row.isHidden;
        var sort = row.SortOrder != null ? row.SortOrder : row.sortOrder;
        var display = row.DisplayLabel != null ? row.DisplayLabel : row.displayLabel;
        return {
            ColumnName: String(name || '').trim(),
            DisplayLabel: String(display != null ? display : '').trim(),
            FilterType: String(filter || 'string').toLowerCase(),
            IsHidden: hidden === true || hidden === 1 || String(hidden || '').toUpperCase() === 'Y',
            SortOrder: parseInt(sort, 10) || 0
        };
    }).filter(function (c) { return c.ColumnName; })
        .sort(function (a, b) { return a.SortOrder - b.SortOrder; });
}

function getRowField(row, columnName) {
    if (!row || !columnName) return undefined;
    if (row[columnName] !== undefined) return row[columnName];
    var lower = columnName.toLowerCase();
    var key = Object.keys(row).find(function (k) { return k.toLowerCase() === lower; });
    return key != null ? row[key] : undefined;
}

function buildFilterArrays(structure) {
    var stringCols = [];
    var numericCols = [];
    var dateCols = [];
    (structure || []).forEach(function (col) {
        if (col.IsHidden || col.FilterType === 'none' || col.ColumnName === 'Select') return;
        var label = colDisplayLabel(col);
        if (col.FilterType === 'numeric') numericCols.push(label);
        else if (col.FilterType === 'date') dateCols.push(label);
        else stringCols.push(label);
    });
    return { stringCols: stringCols, numericCols: numericCols, dateCols: dateCols };
}

function buildColumnAlignment(structure) {
    var align = { 'S.No.': 'center;width:50px;min-width:40px;max-width:50px;white-space:nowrap;' };
    (structure || []).forEach(function (col) {
        if (col.IsHidden) return;
        var label = colDisplayLabel(col);
        if (col.ColumnName === 'Select') {
            align[label] = 'center;width:36px;min-width:36px;max-width:36px;white-space:nowrap;';
            return;
        }
        if (col.ColumnName === 'RequestedBy' || col.ColumnName === 'PartyBankName' || col.ColumnName === 'BankName') {
            align[label] = 'left;min-width:160px;white-space:nowrap;';
            return;
        }
        if (col.FilterType === 'numeric') {
            align[label] = 'right;min-width:80px;white-space:nowrap;';
        } else if (col.FilterType === 'date') {
            align[label] = 'center;min-width:90px;white-space:nowrap;';
        } else {
            align[label] = 'left;min-width:90px;white-space:nowrap;';
        }
    });
    return align;
}

function buildFixedDecimals(structure) {
    var fixed = {};
    (structure || []).forEach(function (col) {
        if (col.FilterType !== 'numeric') return;
        var n = col.ColumnName.toLowerCase();
        if (n.indexOf('amount') >= 0 || n.indexOf('tds') >= 0) {
            fixed[colDisplayLabel(col)] = 2;
        }
    });
    return fixed;
}

function ppIsEditCapable() {
    return G_PP_PlanMode === 'new' || G_PP_PlanMode === 'edit';
}

function ppIntField(row, name) {
    var v = getRowField(row, name);
    return parseInt(v, 10) || 0;
}

function ppIsFlag(row, name) {
    return ynSelect(getRowField(row, name));
}

function ppIsRowCancelled(row) {
    return String(getRowField(row, 'Cancelled') || '').toUpperCase() === 'Y';
}

function ppRowCanEditSelect(row) {
    if (!ppIsEditCapable()) {
        return false;
    }
    if (ppIsRowCancelled(row)) {
        return false;
    }
    if (ppIsFlag(row, 'Verify') || ppIsFlag(row, 'Approved')) {
        return false;
    }
    return true;
}

function ppRowDeleteOnSaveWhenUnchecked(row) {
    return ppRowCanEditSelect(row)
        && ppIntField(row, 'Code') > 0
        && ppIntField(row, 'VoucherMaster_Code') === 0;
}

function applyPpRowSelectState(idx, checked, updateDom) {
    var row = G_PP_GridRows[idx];
    if (!row) {
        return;
    }
    row._ppSelected = checked;
    row.Select = checked ? 1 : 0;
    if (checked && G_PP_PlanMode === 'new') {
        ppApplyPayTypeToSelectedRows();
    }
    if (updateDom !== false) {
        var $cb = $('#table-body-PaymentPlanDetail .pp-select[data-rowidx="' + idx + '"]');
        if ($cb.length) {
            G_PP_SkipSelectConfirm = true;
            $cb.prop('checked', checked);
            G_PP_SkipSelectConfirm = false;
        }
    }
    syncPpSelectAllCheckbox();
}

function ppUncheckConfirmMessageForRow(row) {
    var party = String(getRowField(row, 'PartyName') || '').trim();
    var bill = String(getRowField(row, 'BillPoNo') || '').trim();
    var detail = [party, bill].filter(Boolean).join(' — ');
    var msg = 'Do you want to delete this entry on save?';
    if (detail) {
        msg += ' (' + detail + ')';
    }
    return msg;
}

function openPpUncheckConfirmModal(message, pending) {
    G_PP_PendingUncheckConfirm = pending;
    $('#ppUncheckConfirmText').text(message);
    openPpWorkflowConfirmModal('dvPpUncheckConfirmModal');
}

function closePpUncheckConfirmModal() {
    G_PP_PendingUncheckConfirm = null;
    closePpWorkflowConfirmModal('dvPpUncheckConfirmModal');
}

function confirmPpUncheckPending() {
    var pending = G_PP_PendingUncheckConfirm;
    G_PP_PendingUncheckConfirm = null;
    closePpWorkflowConfirmModal('dvPpUncheckConfirmModal');
    if (!pending) {
        return;
    }
    G_PP_SkipSelectConfirm = true;
    if (pending.mode === 'all') {
        setPpAllRowsSelected(false);
    } else if (pending.mode === 'row' && pending.idx >= 0) {
        applyPpRowSelectState(pending.idx, false);
    }
    G_PP_SkipSelectConfirm = false;
}

function ppRowCanEditAmountFields(row) {
    if (!ppIsEditCapable()) {
        return false;
    }
    if (ppIsRowCancelled(row)) {
        return false;
    }
    if (ppIsFlag(row, 'Approved') || ppIntField(row, 'VoucherMaster_Code') > 0) {
        return false;
    }
    if (ppIsFlag(row, 'Verify')) {
        return false;
    }
    return true;
}

function ppRowCanEditReferenceNo(row) {
    if (G_PP_PlanMode === 'view') {
        return false;
    }
    if (ppIsRowCancelled(row)) {
        return false;
    }
    if (!ppIsFlag(row, 'Approved')) {
        return false;
    }
    if (ppIntField(row, 'VoucherMaster_Code') > 0) {
        return false;
    }
    return true;
}

function ppRowCanEditRequestedBy(row) {
    if (!ppRowCanEditAmountFields(row)) {
        return false;
    }
    var rb = getRowField(row, 'RequestedBy');
    return rb == null || String(rb).trim() === '';
}

function escapeHtmlAttr(val) {
    return String(val == null ? '' : val)
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;');
}

function ppBankOptionName(item) {
    if (!item) return '';
    return item.BankName != null ? String(item.BankName) : (item.bankName != null ? String(item.bankName) : String(item.AccountDesp || item.accountDesp || ''));
}

function ppPartyBankOptionName(item) {
    if (!item) return '';
    return item.PartyBankName != null ? String(item.PartyBankName) : String(item.partyBankName || '');
}

function ppEmployeeOptionName(item) {
    if (!item) return '';
    return item.RequestedBy != null ? String(item.RequestedBy) : String(item.requestedBy || '');
}

var G_PP_ComboListsLoaded = false;

function loadPpComboLists() {
    if (G_PP_ComboListsLoaded) {
        return Promise.resolve();
    }
    return Promise.all([
        PaymentPlanService.GetBankAccountList().then(function (res) {
            G_PP_BankAccounts = firstArray(res);
        }).catch(function () {
            G_PP_BankAccounts = [];
        }),
        PaymentPlanService.GetEmployeeList().then(function (res) {
            G_PP_Employees = firstArray(res);
        }).catch(function () {
            G_PP_Employees = [];
        })
    ]).then(function () {
        G_PP_ComboListsLoaded = true;
    });
}

function loadPpPartyBanksForRows(rows) {
    var parties = [];
    (rows || []).forEach(function (row) {
        var party = String(getRowField(row, 'PartyName') || '').trim();
        if (party && parties.indexOf(party) < 0) {
            parties.push(party);
        }
    });
    var loads = parties.filter(function (p) { return !G_PP_PartyBankCache[p]; }).map(function (party) {
        return PaymentPlanService.GetPartyBankList(party).then(function (res) {
            G_PP_PartyBankCache[party] = firstArray(res);
        }).catch(function () {
            G_PP_PartyBankCache[party] = [];
        });
    });
    return loads.length ? Promise.all(loads) : Promise.resolve();
}

function formatPpComboSelect(row, rowIdx, fieldName, readOnly, options, getOptionValue) {
    var selected = String(getRowField(row, fieldName) || '').trim();
    if (readOnly) {
        return escapeHtmlAttr(selected);
    }
    var html = '<select class="pp-cell-select pp-field-' + fieldName + '" data-rowidx="' + rowIdx + '" data-field="' + fieldName + '">';
    html += '<option value=""></option>';
    var found = false;
    (options || []).forEach(function (opt) {
        var val = getOptionValue(opt);
        if (!val) {
            return;
        }
        if (val === selected) {
            found = true;
        }
        html += '<option value="' + escapeHtmlAttr(val) + '"' + (val === selected ? ' selected' : '') + '>' + escapeHtmlAttr(val) + '</option>';
    });
    if (selected && !found) {
        html += '<option value="' + escapeHtmlAttr(selected) + '" selected>' + escapeHtmlAttr(selected) + '</option>';
    }
    html += '</select>';
    return html;
}

function formatPpEditableInput(row, rowIdx, fieldName, readOnly, numeric) {
    var val = getRowField(row, fieldName);
    var display = val == null ? '' : String(val);
    if (numeric && display !== '' && !isNaN(parseFloat(display))) {
        display = formatMoney(display);
    }
    if (readOnly) {
        return escapeHtmlAttr(display);
    }
    var cls = 'pp-cell-input' + (numeric ? ' pp-num' : '');
    return '<input type="text" class="' + cls + '" data-rowidx="' + rowIdx + '" data-field="' + fieldName + '" value="' + escapeHtmlAttr(display) + '" />';
}

// ---- "All payment plans" grid cells -----------------------------------------------------------------
function ppStatusPillClass(statusCode) {
    var s = String(statusCode || '').toUpperCase();
    if (s === 'APPROVED') return 'approved';
    if (s === 'POSTED') return 'posted';
    if (s === 'REJECTED') return 'rejected';
    if (s === 'HOLD') return 'hold';
    return 'pending';
}

// L1 L2 L3 chips : A = approved (green), C = current (blue outline), N = not started (grey)
function ppBuildApprovalLevelsCell(row) {
    var states = String(getRowField(row, 'ApprovalLevels') || '').split(',').filter(function (s) { return !!s; });
    if (!states.length) {
        return '<span class="pp-lvl-note">&mdash;</span>';
    }
    var chips = states.map(function (s, i) {
        var st = (s === 'A' || s === 'C') ? s : 'N';
        return '<span class="pp-lvl-chip ' + st + '">L' + (i + 1) + '</span>';
    }).join('');
    var note = String(getRowField(row, 'ApprovalNote') || '').trim();
    return '<div class="pp-lvl-chips">' + chips + '</div>'
        + (note ? '<div class="pp-lvl-note">' + escapeHtmlAttr(note) + '</div>' : '');
}

function formatStructureCell(col, row, rowIdx) {
    var key = col.ColumnName;
    var val = getRowField(row, key);

    if (key === 'ApprovalLevels') {
        return ppBuildApprovalLevelsCell(row);
    }
    if (key === 'StatusText') {
        return '<span class="pp-status-pill ' + ppStatusPillClass(getRowField(row, 'StatusCode')) + '">'
            + escapeHtmlAttr(val == null ? '' : val) + '</span>';
    }
    if (key === 'PlanNo') {
        return '<strong>' + escapeHtmlAttr(val == null ? '' : val) + '</strong>';
    }
    if (key === 'Select') {
        return formatPpSelectCheckbox(row, rowIdx, !ppRowCanEditSelect(row));
    }
    if (key === 'DueAmount') {
        return formatPpEditableInput(row, rowIdx, 'DueAmount', !ppRowCanEditAmountFields(row), true);
    }
    if (key === 'BankName') {
        return formatPpComboSelect(row, rowIdx, 'BankName', !ppRowCanEditAmountFields(row), G_PP_BankAccounts, ppBankOptionName);
    }
    if (key === 'PartyBankName') {
        var partyKey = String(getRowField(row, 'PartyName') || '').trim();
        var partyBanks = G_PP_PartyBankCache[partyKey] || [];
        return formatPpComboSelect(row, rowIdx, 'PartyBankName', !ppRowCanEditAmountFields(row), partyBanks, ppPartyBankOptionName);
    }
    if (key === 'RequestedBy') {
        return formatPpComboSelect(row, rowIdx, 'RequestedBy', !ppRowCanEditRequestedBy(row), G_PP_Employees, ppEmployeeOptionName);
    }
    if (key === 'ReferenceNo') {
        return formatPpEditableInput(row, rowIdx, 'ReferenceNo', !ppRowCanEditReferenceNo(row), false);
    }
    if (col.FilterType === 'date') {
        return formatDisplayDate(val);
    }
    if (col.FilterType === 'numeric') {
        var n = col.ColumnName.toLowerCase();
        if (n.indexOf('amount') >= 0 || n.indexOf('tds') >= 0 || n === 'dueamount') {
            return formatMoney(val);
        }
        return val == null ? '' : String(val);
    }
    return val == null ? '' : String(val);
}

function mapRowByStructure(row, idx, structure, extraHidden) {
    var out = {};
    (extraHidden || []).forEach(function (pair) {
        out[pair.key] = pair.value;
    });
    var selectCol = (structure || []).find(function (col) {
        return !col.IsHidden && col.ColumnName === 'Select';
    });
    if (selectCol) {
        out[colDisplayLabel(selectCol)] = formatStructureCell(selectCol, row, idx);
    }
    out['S.No.'] = idx + 1;
    (structure || []).forEach(function (col) {
        if (col.IsHidden || col.ColumnName === 'Select') {
            return;
        }
        out[colDisplayLabel(col)] = formatStructureCell(col, row, idx);
    });
    return out;
}

function structureCellSearchText(col, row) {
    if (col.ColumnName === 'Select') {
        return '';
    }
    if (col.ColumnName === 'ApprovalLevels') {
        var note = getRowField(row, 'ApprovalNote');
        return note == null ? '' : String(note);
    }
    if (col.ColumnName === 'PlanNo' || col.ColumnName === 'StatusText'
        || col.ColumnName === 'BankName' || col.ColumnName === 'PartyBankName'
        || col.ColumnName === 'DueAmount' || col.ColumnName === 'RequestedBy') {
        var raw = getRowField(row, col.ColumnName);
        return raw == null ? '' : String(raw);
    }
    return String(formatStructureCell(col, row, 0));
}

function applySearchByStructure(rows, searchSelector, structure) {
    var q = ($(searchSelector).val() || '').toLowerCase().trim();
    if (!q) return (rows || []).slice();
    return (rows || []).filter(function (row) {
        return (structure || []).some(function (col) {
            if (col.IsHidden || col.FilterType === 'none' || col.ColumnName === 'Select') return false;
            return structureCellSearchText(col, row).toLowerCase().indexOf(q) >= 0;
        });
    });
}

function hiddenColumnsForGrid(structure, extra) {
    var hidden = (structure || []).filter(function (c) { return c.IsHidden; }).map(function (c) { return c.ColumnName; });
    (extra || []).forEach(function (k) {
        if (hidden.indexOf(k) < 0) hidden.push(k);
    });
    return hidden;
}

function emptyColspan(structure) {
    var visible = (structure || []).filter(function (c) { return !c.IsHidden; }).length;
    return visible + 1 + hiddenColumnsForGrid(structure, []).length;
}

function todayInputDate() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
}

function monthStartInputDate() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-01';
}

function ppLandingFromIso() {
    return $('#txtPpLandingFrom').val() || monthStartInputDate();
}

function ppLandingToIso() {
    return $('#txtPpLandingTo').val() || todayInputDate();
}

// "All plans" tab : single as-on date instead of from / to
function ppAsOnIso() {
    return $('#txtPpAsOnDate').val() || todayInputDate();
}

function ppFmtStatCount(n) {
    var num = parseInt(n, 10);
    return num > 0 ? String(num) : '—';
}

function ppApplyLandingTabDates(tab) {
    var t = String(tab || G_PP_LandingTab || 'ALL').toUpperCase();
    if (t === 'ALL') {
        $('#txtPpAsOnDate').val(todayInputDate());
        $('#txtPpLandingFrom').val(monthStartInputDate());
        $('#txtPpLandingTo').val(todayInputDate());
        return;
    }
    if (t === 'PENDINGONME') {
        return PaymentPlanService.GetPaymentPlanOldestPendingDate().then(function (res) {
            var raw = res && (res.OldestPendingDate != null ? res.OldestPendingDate : res.oldestPendingDate);
            var iso = paymentDateToIso(raw);
            $('#txtPpLandingFrom').val(iso || monthStartInputDate());
            $('#txtPpLandingTo').val(todayInputDate());
        }).catch(function () {
            $('#txtPpLandingFrom').val(monthStartInputDate());
            $('#txtPpLandingTo').val(todayInputDate());
        });
    }
    $('#txtPpLandingFrom').val(monthStartInputDate());
    $('#txtPpLandingTo').val(todayInputDate());
    return Promise.resolve();
}

function ppLandingTabTitle(tab) {
    var t = String(tab || 'ALL').toUpperCase();
    if (t === 'PENDINGONME') return 'Pending on me';
    if (t === 'PENDINGVOUCHER') return 'Pending for voucher';
    if (t === 'PENDING') return 'Pending approval';
    if (t === 'APPROVED') return 'Approved';
    return 'All plans';
}

function ppSyncLandingTabHint() {
    var $hint = $('#ppLandingTabHint');
    if (!$hint.length) return;
    $hint.text('Showing: ' + ppLandingTabTitle(G_PP_LandingTab));
}

function ppIsLandingAllPlansTab() {
    return G_PP_LandingTab === 'ALL';
}

function ppSyncLandingListMode() {
    var all = ppIsLandingAllPlansTab();
    $('#ppLandingCardList').toggleClass('d-none', all);
    $('#ppLandingAllPlansSection').toggleClass('d-none', !all);
    $('#ppLandingSearchCol').toggleClass('d-none', !all);
    // All plans -> "As on date" ; other tabs -> From / To
    $('#ppFromCol').toggleClass('d-none', all);
    $('#ppToCol').toggleClass('d-none', all);
    $('#ppAsOnCol').toggleClass('d-none', !all);
}

function ppSetActiveLandingTab(tab) {
    G_PP_LandingTab = String(tab || 'ALL').toUpperCase();
    $('#dvPpLanding .pp-stat-chip').removeClass('active')
        .filter('[data-tab="' + G_PP_LandingTab + '"]').addClass('active');
    ppSyncLandingTabHint();
    ppSyncLandingListMode();
}

function buildLocateColumnAlignment(structure) {
    return buildColumnAlignment(structure);
}

function mapLocateRowForGrid(r, idx, structure) {
    var iso = getRowField(r, 'PaymentDateIso') || paymentDateToIso(getRowField(r, 'PaymentDate'));
    return mapRowByStructure(r, idx, structure, [{ key: 'PaymentDateIso', value: iso }]);
}

function getPpFilteredLocateRows() {
    return applySearchByStructure(G_PP_SourceRows, '#ppSearch', G_PP_LocateStructure);
}

function bindLocateGridData(filteredRows) {
    var structure = G_PP_LocateStructure;
    var rows = filteredRows || [];
    if (!structure.length) {
        return;
    }
    if (!rows.length) {
        setPpGridEmptyMode('#ppLandingAllPlansSection', true);
        $('#table-header-PaymentPlanLocate').empty();
        $('#table-body-PaymentPlanLocate').html(
            '<tr><td class="pp-empty-cell" colspan="' + (emptyColspan(structure) + 1) + '">No payment plans found for the selected dates.</td></tr>'
        );
        $('#paginator-PaymentPlanLocate').empty();
        return;
    }
    setPpGridEmptyMode('#ppLandingAllPlansSection', false);
    var filters = buildFilterArrays(structure);
    BizsolCustomFilterGrid.CreateDataTable(
        'table-header-PaymentPlanLocate',
        'table-body-PaymentPlanLocate',
        rows.map(function (r, idx) {
            return mapLocateRowForGrid(r, idx, structure);
        }),
        false,
        [],
        filters.stringCols,
        filters.numericCols,
        filters.dateCols,
        [],
        hiddenColumnsForGrid(structure, ['PaymentDateIso', 'PayTypeMaster_Code']),
        buildLocateColumnAlignment(structure),
        true,
        null,
        buildFixedDecimals(structure)
    );
    syncPaymentPlanGridLayout();
}

function loadLocateList() {
    if (!G_PP_LocateStructure.length) {
        return Promise.resolve();
    }
    // list is AS ON DATE : the proc takes the as-on date from toDate
    return PaymentPlanService.GetPaymentPlanLocate('', ppAsOnIso())
        .then(function (res) {
            G_PP_SourceRows = firstArray(res);
            bindLocateGridData(applySearchByStructure(G_PP_SourceRows, '#ppSearch', G_PP_LocateStructure));
        })
        .catch(function () {
            G_PP_SourceRows = [];
            bindLocateGridData([]);
            if (typeof toastr !== 'undefined') toastr.error('Error loading payment plan list.');
        });
}

function ppUpdateLandingStatChips(countRow) {
    var row = countRow || {};
    $('#statPpAll').text(ppFmtStatCount(row.CntAll != null ? row.CntAll : row.cntAll));
    $('#statPpPending').text(ppFmtStatCount(row.CntPending != null ? row.CntPending : row.cntPending));
    $('#statPpPendingOnMe').text(ppFmtStatCount(row.CntPendingOnMe != null ? row.CntPendingOnMe : row.cntPendingOnMe));
    $('#statPpApproved').text(ppFmtStatCount(row.CntApproved != null ? row.CntApproved : row.cntApproved));
    $('#statPpPendingVoucher').text(ppFmtStatCount(row.CntPendingVoucher != null ? row.CntPendingVoucher : row.cntPendingVoucher));
}

function ppLoadLandingCounts() {
    var countTo = ppIsLandingAllPlansTab() ? ppAsOnIso() : ppLandingToIso();
    return PaymentPlanService.GetPaymentPlanLandingCounts(ppLandingFromIso(), countTo)
        .then(function (res) {
            var rows = firstArray(res);
            ppUpdateLandingStatChips(rows[0] || {});
        })
        .catch(function () {
            ppUpdateLandingStatChips({});
        });
}

function ppStatusLabel(status) {
    var s = String(status || '').toUpperCase();
    if (s === 'PENDINGVOUCHER') return 'PENDING VOUCHER';
    if (s === 'APPROVED') return 'APPROVED';
    if (s === 'PENDING') return 'PENDING';
    return 'ACTIVE';
}

function ppStatusClass(status) {
    var s = String(status || '').toUpperCase();
    if (s === 'PENDINGVOUCHER') return 'pendingvoucher';
    if (s === 'APPROVED') return 'approved';
    if (s === 'PENDING') return 'pending';
    return 'active';
}

function formatIndianMoney(val) {
    var n = parseFloat(val);
    if (isNaN(n)) return '₹0.00';
    try {
        return '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    } catch (e) {
        return '₹' + formatMoney(n);
    }
}

function ppBuildLevelStepsHtml(card) {
    var total = parseInt(getRowField(card, 'PayTypeLevelCount'), 10) || 0;
    var verified = parseInt(getRowField(card, 'LevelsVerified'), 10) || 0;
    if (total <= 0) {
        return '';
    }
    var current = parseInt(getRowField(card, 'CurrentLevel'), 10) || 0;
    var html = '<div class="pp-level-track"><div class="pp-level-track-label"><i class="fas fa-code-branch" aria-hidden="true"></i> Approval progress</div><div class="pp-level-steps">';
    for (var i = 1; i <= total; i++) {
        if (i > 1) {
            html += '<span class="pp-level-connector' + (i <= verified + 1 ? ' done' : '') + '"></span>';
        }
        var cls = 'pp-level-node';
        if (i <= verified) {
            cls += ' done';
            html += '<span class="' + cls + '" title="Level ' + i + ' verified"><i class="fas fa-check" aria-hidden="true"></i></span>';
        } else if (i === verified + 1 && (current === i || getRowField(card, 'CanReviewApprove'))) {
            cls += ' current';
            html += '<span class="' + cls + '" title="Level ' + i + '">L' + i + '</span>';
        } else {
            html += '<span class="' + cls + '" title="Level ' + i + '">L' + i + '</span>';
        }
    }
    html += '</div></div>';
    return html;
}

function ppRenderLandingCards(cards) {
    G_PP_LandingCards = cards || [];
    var $list = $('#ppLandingCardList');
    if (!$list.length) {
        return;
    }
    if (!G_PP_LandingCards.length) {
        $list.html('<div class="pp-landing-empty">No payment plans found for the selected filters.</div>');
        return;
    }
    var html = G_PP_LandingCards.map(function (card, idx) {
        var payType = escapeHtmlAttr(String(getRowField(card, 'PayTypeDesp') || '').trim() || 'Pay type');
        var dateDisp = formatDisplayDate(getRowField(card, 'PaymentDate'));
        var amount = formatIndianMoney(getRowField(card, 'TotalDueAmount'));
        var status = getRowField(card, 'CardStatus');
        var lines = parseInt(getRowField(card, 'LineCount'), 10) || 0;
        var iso = paymentDateToIso(getRowField(card, 'PaymentDate')) || '';
        var canReview = parseInt(getRowField(card, 'CanReviewApprove'), 10) > 0;
        var btnLabel = canReview ? 'Review &amp; Approve' : 'View plan';
        var btnIcon = canReview ? 'fa-check-circle' : 'fa-search';
        return '<article class="pp-plan-card" data-card-idx="' + idx + '">'
            + '<div class="pp-plan-card-body">'
            + '<div class="pp-plan-card-top">'
            + '<div><span class="pp-plan-date-badge"><i class="far fa-calendar-alt" aria-hidden="true"></i> ' + escapeHtmlAttr(dateDisp) + '</span>'
            + '<div class="pp-plan-paytype">' + payType + '</div>'
            + '<div class="pp-plan-meta">' + lines + ' line' + (lines === 1 ? '' : 's') + '</div></div>'
            + '<div><div class="pp-plan-amount">' + escapeHtmlAttr(amount) + '</div>'
            + '<span class="pp-status-pill ' + ppStatusClass(status) + '">' + escapeHtmlAttr(ppStatusLabel(status)) + '</span></div>'
            + '</div>'
            + ppBuildLevelStepsHtml(card)
            + '</div>'
            + '<div class="pp-plan-card-foot">'
            + '<button type="button" class="pp-btn-review pp-open-plan-card" data-card-idx="' + idx + '" data-plan-date="' + escapeHtmlAttr(iso) + '"'
            + ' data-pay-type-code="' + (parseInt(getRowField(card, 'PayTypeMaster_Code'), 10) || 0) + '" data-review="' + (canReview ? '1' : '0') + '">'
            + '<i class="fas ' + btnIcon + '" aria-hidden="true"></i> ' + btnLabel + '</button>'
            + '</div></article>';
    }).join('');
    $list.html(html);
}

function ppLoadLandingCards() {
    if (!$('#dvPpLanding').length || $('#dvPpLanding').hasClass('pp-landing-hidden')) {
        return Promise.resolve();
    }
    ppSyncLandingListMode();
    if (typeof window.Showloader === 'function') window.Showloader();
    if (ppIsLandingAllPlansTab()) {
        return loadLocateList()
            .then(function () {
                return ppLoadLandingCounts();
            })
            .finally(function () {
                if (typeof window.HideLoader === 'function') window.HideLoader();
            });
    }
    return PaymentPlanService.GetPaymentPlanLandingList(G_PP_LandingTab, ppLandingFromIso(), ppLandingToIso(), '')
        .then(function (res) {
            ppRenderLandingCards(firstArray(res));
            return ppLoadLandingCounts();
        })
        .catch(function () {
            ppRenderLandingCards([]);
            if (typeof toastr !== 'undefined') toastr.error('Error loading payment plan list.');
        })
        .finally(function () {
            if (typeof window.HideLoader === 'function') window.HideLoader();
        });
}

function ppSelectLandingTab(tab, skipDateApply) {
    ppSetActiveLandingTab(tab);
    var chain = skipDateApply ? Promise.resolve() : ppApplyLandingTabDates(G_PP_LandingTab);
    return chain.then(function () {
        return ppLoadLandingCards();
    });
}

function showLandingPanel() {
    $('#dvPpPlan').removeClass('pp-plan-visible');
    $('#dvPpLocate').addClass('pp-locate-hidden');
    $('#dvPpReview').removeClass('pp-review-visible').attr('aria-hidden', 'true');
    $('#dvPpLanding').removeClass('pp-landing-hidden');
    G_PP_PlanMode = 'view';
    syncPlanModeClasses();
    return ppLoadLandingCards();
}

function ppInitDefaultLandingTab() {
    G_PP_HasVoucherRights = false;
    return MenuService.CheckModuleOptionRight(getPpModuleName(), 'Approve', 'Y', getFinancialYear())
        .then(function (response) {
            G_PP_HasVoucherRights = !!(response && response.CheckModuleOptionRight === 'Y');
        })
        .catch(function () {
            G_PP_HasVoucherRights = false;
        })
        .then(function () {
            ppSetActiveLandingTab('PENDINGONME');
            return ppApplyLandingTabDates('PENDINGONME');
        })
        .then(function () {
            return PaymentPlanService.GetPaymentPlanLandingList('PENDINGONME', ppLandingFromIso(), ppLandingToIso(), '');
        })
        .then(function (res) {
            var rows = firstArray(res);
            if (rows.length > 0) {
                return ppSelectLandingTab('PENDINGONME', true);
            }
            if (G_PP_HasVoucherRights) {
                return PaymentPlanService.GetPaymentPlanLandingList('PENDINGVOUCHER', ppLandingFromIso(), ppLandingToIso(), '')
                    .then(function (vRes) {
                        if (firstArray(vRes).length > 0) {
                            return ppSelectLandingTab('PENDINGVOUCHER', false);
                        }
                        return ppSelectLandingTab('ALL', false);
                    });
            }
            return ppSelectLandingTab('ALL', false);
        })
        .catch(function () {
            return ppSelectLandingTab('ALL', false);
        })
        .finally(function () {
            G_PP_LandingInitDone = true;
        });
}

function paymentDateToIso(val) {
    if (val == null || val === '') return '';
    var s = String(val);
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
        return s.substring(0, 10);
    }
    var d = new Date(val);
    if (!isNaN(d.getTime())) {
        var m = String(d.getMonth() + 1).padStart(2, '0');
        var day = String(d.getDate()).padStart(2, '0');
        return d.getFullYear() + '-' + m + '-' + day;
    }
    return '';
}

function formatDisplayDate(val) {
    if (val == null || val === '') return '';
    var s = String(val);
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
        var p = s.substring(0, 10).split('-');
        return p[2] + '/' + p[1] + '/' + p[0];
    }
    return s;
}

function formatMoney(val) {
    var n = parseFloat(val);
    if (isNaN(n)) return val == null ? '' : String(val);
    return n.toFixed(2);
}

function ynSelect(val) {
    return parseInt(val, 10) > 0 || String(val || '').toUpperCase() === 'Y';
}

function setPpGridEmptyMode(wrapSelector, isEmpty) {
    $(wrapSelector).toggleClass('pp-grid-empty', !!isEmpty);
}

function syncPlanModeClasses() {
    $('#PaymentPlanPage')
        .toggleClass('pp-new-mode', G_PP_PlanMode === 'new')
        .toggleClass('pp-view-mode', G_PP_PlanMode === 'view')
        .toggleClass('pp-edit-save', ppIsEditCapable());
}

function mountPpSharedGrid(mountSelector) {
    var $mount = $(mountSelector);
    if (!$mount.length) {
        return;
    }
    $('#ppSharedActionableHost').appendTo($mount);
}

function syncPpPaymentDateFields(iso) {
    var d = iso || todayInputDate();
    $('#txtPpLocateDate').val(d);
    $('#txtPpPaymentDate').val(d);
    return d;
}

function getPpActivePaymentDate() {
    if ($('#dvPpPlan').hasClass('pp-plan-visible')) {
        return $('#txtPpPaymentDate').val() || todayInputDate();
    }
    return $('#txtPpLocateDate').val() || todayInputDate();
}

function clearPlanGridOnly() {
    G_PP_GridRows = [];
    bindDetailGridData([]);
}

function ppIsNewPlanMode() {
    return G_PP_PlanMode === 'new' && $('#dvPpPlan').hasClass('pp-plan-visible');
}

function openPpWorkflowConfirmModal(modalId) {
    var modalEl = document.getElementById(modalId);
    if (modalEl && window.bootstrap && window.bootstrap.Modal) {
        window.bootstrap.Modal.getOrCreateInstance(modalEl).show();
    } else if (modalEl && typeof $ !== 'undefined' && $.fn.modal) {
        $('#' + modalId).modal('show');
    }
}

function closePpWorkflowConfirmModal(modalId) {
    var modalEl = document.getElementById(modalId);
    if (modalEl && window.bootstrap && window.bootstrap.Modal) {
        window.bootstrap.Modal.getOrCreateInstance(modalEl).hide();
    } else if (modalEl && typeof $ !== 'undefined' && $.fn.modal) {
        $('#' + modalId).modal('hide');
    }
}

function openInlinePlanForDate(iso, mode) {
    var planDate = syncPpPaymentDateFields(paymentDateToIso(iso) || todayInputDate());
    G_PP_PlanMode = mode || 'edit';
    G_PP_IsNewPlan = false;
    syncPlanModeClasses();
    mountPpSharedGrid('#ppLocateGridMount');
    $('#dvPpPlan').removeClass('pp-plan-visible');
    $('#dvPpReview').removeClass('pp-review-visible').attr('aria-hidden', 'true');
    $('#dvPpLanding').addClass('pp-landing-hidden');
    $('#dvPpLocate').removeClass('pp-locate-hidden');
    return loadPlanGrid('Go');
}

function showListPanel() {
    return showLandingPanel();
}

function showPlanPanel(mode, paymentDate) {
    G_PP_PlanMode = mode || 'edit';
    G_PP_IsNewPlan = G_PP_PlanMode === 'new';
    syncPlanModeClasses();
    $('#dvPpLanding').addClass('pp-landing-hidden');
    $('#dvPpLocate').addClass('pp-locate-hidden');
    $('#dvPpPlan').addClass('pp-plan-visible');
    syncPpPaymentDateFields(paymentDate || todayInputDate());
    $('#ddlPpPayType').val('');
    ppResetMasterAccountSelect();
    syncPpMasterAccountToolbar();
    $('#ppDetailSearch').val('');
    mountPpSharedGrid('#ppPlanGridMount');
    clearPlanGridOnly();
    if (G_PP_PlanMode === 'new') {
        return;
    }
    return loadPlanGrid('Go');
}

function ppPayTypeDescription(row) {
    if (!row) {
        return '';
    }
    var d = row.Description != null ? row.Description : row.description;
    if (d != null && String(d).trim() !== '') {
        return String(d).trim();
    }
    return String(row.Desp != null ? row.Desp : row.desp || '').trim();
}

function getPpPayTypeMasterCode() {
    return parseInt($('#ddlPpPayType').val() || '0', 10) || 0;
}

function getPpMasterAccountCode() {
    if (!ppIsNewPlanMode()) {
        return 0;
    }
    return parseInt($('#ddlPpMasterAccount').val() || '0', 10) || 0;
}

function ppFillPayTypeSelect($sel, rows, prev) {
    $sel.empty().append(new Option('-- Select --', ''));
    (rows || []).forEach(function (row) {
        var code = row.Code != null ? row.Code : row.code;
        var desp = row.Desp != null ? row.Desp : (row.desp != null ? row.desp : ppPayTypeDescription(row));
        if (code == null || code === '' || !String(desp || '').trim()) {
            return;
        }
        $sel.append(new Option(String(desp).trim(), String(code)));
    });
    if (prev && $sel.find('option[value="' + prev + '"]').length) {
        $sel.val(prev);
    }
}

function loadPayTypeList() {
    return PaymentPlanService.GetPaymentPlanPayTypeList().then(function (res) {
        G_PP_PayTypes = firstArray(res);
        var prevPlan = $('#ddlPpPayType').val() || '';
        ppFillPayTypeSelect($('#ddlPpPayType'), G_PP_PayTypes, prevPlan);
    }).catch(function () {
        G_PP_PayTypes = [];
        $('#ddlPpPayType').html('<option value="">-- Select --</option>');
    });
}

function ppRequirePayTypeSelected() {
    if (!ppIsNewPlanMode()) {
        return true;
    }
    if (getPpPayTypeMasterCode() <= 0) {
        if (typeof toastr !== 'undefined') {
            toastr.error('Please select pay type.');
        }
        return false;
    }
    return true;
}

/** Toolbar pay type → selected rows for save. */
function ppApplyPayTypeToSelectedRows() {
    var payTypeCode = getPpPayTypeMasterCode();
    if (payTypeCode <= 0) {
        return;
    }
    (G_PP_GridRows || []).forEach(function (row) {
        if (!ppRowIsSelectedForSave(row) || ppIsFlag(row, 'Verify') || ppIsFlag(row, 'Approved')) {
            return;
        }
        row.PayTypeMaster_Code = payTypeCode;
    });
}

function ppFillMasterAccountSelect($sel, rows) {
    $sel.empty();
    (rows || []).forEach(function (row) {
        var code = row.Code != null ? row.Code : 0;
        var desp = row.AccountDesp != null ? row.AccountDesp : '';
        $sel.append(new Option(desp, String(code)));
    });
}

function ppResetMasterAccountSelect() {
    G_PP_MasterAccounts = [{ Code: 0, AccountDesp: '<All>' }];
    ppFillMasterAccountSelect($('#ddlPpMasterAccount'), G_PP_MasterAccounts);
    $('#ddlPpMasterAccount').val('0');
}

function syncPpMasterAccountToolbar() {
    if (!ppIsNewPlanMode()) {
        return;
    }
    var payTypeCode = getPpPayTypeMasterCode();
    if (payTypeCode <= 0) {
        ppResetMasterAccountSelect();
        $('#ddlPpMasterAccount').prop('disabled', true);
        return;
    }
    $('#ddlPpMasterAccount').prop('disabled', false);
}

function loadMasterAccounts(payTypeMasterCode) {
    var payTypeCode = parseInt(payTypeMasterCode, 10) || 0;
    if (payTypeCode <= 0) {
        syncPpMasterAccountToolbar();
        return Promise.resolve();
    }
    return PaymentPlanService.GetMasterAccountList(payTypeCode).then(function (res) {
        G_PP_MasterAccounts = firstArray(res);
        if (!G_PP_MasterAccounts.length) {
            G_PP_MasterAccounts = [{ Code: 0, AccountDesp: '<All>' }];
        }
        ppFillMasterAccountSelect($('#ddlPpMasterAccount'), G_PP_MasterAccounts);
        $('#ddlPpMasterAccount').val('0').prop('disabled', false);
    }).catch(function () {
        G_PP_MasterAccounts = [{ Code: 0, AccountDesp: '<All>' }];
        ppFillMasterAccountSelect($('#ddlPpMasterAccount'), G_PP_MasterAccounts);
        $('#ddlPpMasterAccount').val('0');
        if (typeof toastr !== 'undefined') {
            toastr.error('Error loading master account list.');
        }
    });
}

function isRowSelected(r) {
    if (r._ppSelected === true) {
        return true;
    }
    if (r._ppSelected === false) {
        return false;
    }
    return ynSelect(getRowField(r, 'Select'));
}

function formatPpSelectCheckbox(row, rowIdx, readOnly) {
    var selected = isRowSelected(row);
    var attrs = ' type="checkbox" class="pp-select" data-rowidx="' + rowIdx + '"';
    if (selected) {
        attrs += ' checked';
    }
    if (readOnly) {
        attrs += ' disabled';
    }
    return '<input' + attrs + ' />';
}

function $ppSelectAllHeaderCheckbox() {
    return $('#PaymentPlanDetail thead th.pp-col-select .pp-select-all');
}

function syncPpSelectAllCheckbox() {
    var $all = $ppSelectAllHeaderCheckbox();
    if (!$all.length) {
        return;
    }
    var rows = G_PP_GridRows || [];
    if (!rows.length) {
        $all.prop('checked', false).prop('indeterminate', false);
        return;
    }
    var checkedCount = rows.filter(function (r) { return isRowSelected(r); }).length;
    $all.prop('checked', checkedCount === rows.length);
    $all.prop('indeterminate', checkedCount > 0 && checkedCount < rows.length);
}

function patchPpDetailSelectColumn() {
    $('#table-body-PaymentPlanDetail tr').each(function () {
        $(this).find('td').removeClass('pp-col-select-cell');
        $(this).find('td .pp-select').closest('td').addClass('pp-col-select-cell');
    });
}

function patchPpDetailSelectHeader() {
    var $selectTh = $('#table-header-PaymentPlanDetail tr:first th').eq(1);
    if (!$selectTh.length) {
        return;
    }
    var readOnly = !ppIsEditCapable();
    var attrs = ' type="checkbox" class="pp-select pp-select-all" title="' + (readOnly ? 'Selected lines' : 'Select all') + '"';
    if (!readOnly) {
        attrs += ' id="chkPpSelectAll"';
    } else {
        attrs += ' disabled';
    }
    attrs += ' aria-label="' + (readOnly ? 'Selected lines' : 'Select all rows') + '"';
    $selectTh.addClass('pp-col-select').empty().html('<input' + attrs + ' />');
    syncPpSelectAllCheckbox();
}

function setPpAllRowsSelected(selected) {
    if (!ppIsEditCapable()) {
        return;
    }
    (G_PP_GridRows || []).forEach(function (r) {
        if (ppRowCanEditSelect(r)) {
            r._ppSelected = !!selected;
            r.Select = selected ? 1 : 0;
        }
    });
    if (selected && G_PP_PlanMode === 'new') {
        ppApplyPayTypeToSelectedRows();
    }
    bindDetailGridData(G_PP_GridRows);
}

function bindDetailGridData(sourceRows) {
    var structure = G_PP_GridStructure;
    var fullRows = sourceRows || [];
    if (!structure.length) {
        return;
    }
    var rows = applySearchByStructure(fullRows, '#ppDetailSearch', structure);
    if (!rows.length) {
        setPpGridEmptyMode('.pp-detail-grid-wrap', true);
        $('#table-header-PaymentPlanDetail').empty();
        var emptyMsg = ppIsNewPlanMode()
            ? (getPpPayTypeMasterCode() <= 0
                ? 'Select <strong>pay type</strong>, then click <strong>Show pending</strong>.'
                : 'No lines yet. Click <strong>Show pending</strong> to load records for the selected pay type.')
            : (G_PP_IsNewPlan
                ? 'No rows. Use <strong>Show pending</strong> on a new plan.'
                : 'No plan lines for this date. Change the date or use <strong>New plan</strong>.');
        $('#table-body-PaymentPlanDetail').html(
            '<tr><td class="pp-empty-cell" colspan="' + emptyColspan(structure) + '">' + emptyMsg + '</td></tr>'
        );
        $('#paginator-PaymentPlanDetail').empty();
        syncPpWorkflowToolbar();
        return;
    }
    setPpGridEmptyMode('.pp-detail-grid-wrap', false);
    var filters = buildFilterArrays(structure);
    BizsolCustomFilterGrid.CreateDataTable(
        'table-header-PaymentPlanDetail',
        'table-body-PaymentPlanDetail',
        rows.map(function (r) {
            var idx = fullRows.indexOf(r);
            return mapRowByStructure(r, idx >= 0 ? idx : 0, structure, [{ key: 'RowIdx', value: idx >= 0 ? idx : 0 }]);
        }),
        false,
        [],
        filters.stringCols,
        filters.numericCols,
        filters.dateCols,
        [],
        hiddenColumnsForGrid(structure, ['RowIdx']),
        buildColumnAlignment(structure),
        true,
        null,
        buildFixedDecimals(structure)
    );
    patchPpDetailSelectHeader();
    ppAfterDetailGridBodyRender();
    ppBindDetailGridScrollSync();
    syncPpWorkflowToolbar();
}

function syncPpWorkflowToolbar() {
    var showVoucher = false;
    (G_PP_GridRows || []).forEach(function (row) {
        if (ppIsFlag(row, 'Approved') && ppIntField(row, 'VoucherMaster_Code') === 0
            && String(getRowField(row, 'ReferenceNo') || '').trim()) {
            showVoucher = true;
        }
    });
    $('#btnPpCreateVoucher').toggle(!!showVoucher);
}

function syncPaymentPlanGridLayout() {
    if (typeof window.repositionAllFloatingFilters === 'function') {
        window.repositionAllFloatingFilters();
    }
}

function ppAfterDetailGridBodyRender() {
    patchPpDetailSelectColumn();
    syncPaymentPlanGridLayout();
}

function ppInstallDetailGridRenderHook() {
    if (window._ppDetailGridRenderHook) {
        return;
    }
    window._ppDetailGridRenderHook = true;
    var detailBodyId = 'table-body-PaymentPlanDetail';
    var origRenderTable = window.renderTable;
    if (typeof origRenderTable !== 'function') {
        return;
    }
    window.renderTable = function (items, bodyId, skipTotalRow) {
        var result = origRenderTable.apply(this, arguments);
        if (bodyId === detailBodyId) {
            ppAfterDetailGridBodyRender();
            if (typeof window.closeAllFilters === 'function') {
                window.closeAllFilters();
            }
            if (typeof window.closeAllFiltersDouble === 'function') {
                window.closeAllFiltersDouble();
            }
        }
        return result;
    };
}

function ppDetailGridTableId() {
    return 'PaymentPlanDetail';
}

function ppDetailGridBodyId() {
    return 'table-body-PaymentPlanDetail';
}

function ppDetailEditableField(rowIdx, fieldName) {
    return $('#' + ppDetailGridBodyId()).find(
        '[data-rowidx="' + rowIdx + '"][data-field="' + fieldName + '"]'
    );
}

function ppShowDetailRowPage(rowIdx) {
    var tableId = ppDetailGridTableId();
    var bodyId = ppDetailGridBodyId();
    var filtered = window['filteredData_' + tableId];
    if (!filtered || !filtered.length) {
        return;
    }
    var dataIndex = -1;
    for (var i = 0; i < filtered.length; i++) {
        var idxVal = filtered[i].RowIdx;
        if (parseInt(idxVal, 10) === rowIdx) {
            dataIndex = i;
            break;
        }
    }
    if (dataIndex < 0) {
        return;
    }
    var itemsPerPage = parseInt($('#pageSize-' + tableId).val(), 10) || 10;
    var page = Math.floor(dataIndex / itemsPerPage) + 1;
    if (window['currentPage_' + tableId] !== page && typeof window.renderTableWithPagination === 'function') {
        window['currentPage_' + tableId] = page;
        window.renderTableWithPagination(tableId, bodyId);
    }
}

function focusPpGridCell(rowIdx, fieldName) {
    ppShowDetailRowPage(rowIdx);
    window.setTimeout(function () {
        var $field = ppDetailEditableField(rowIdx, fieldName);
        if (!$field.length) {
            return;
        }
        var $tr = $field.closest('tr');
        if ($tr.length && $tr[0].scrollIntoView) {
            $tr[0].scrollIntoView({ block: 'center', behavior: 'smooth' });
        }
        $field.focus();
        if ($field.is('input, textarea')) {
            try {
                $field[0].select();
            } catch (e) { }
        }
    }, 100);
}

function ppFindFirstSaveValidationRow(fieldName) {
    var rows = G_PP_GridRows || [];
    for (var i = 0; i < rows.length; i++) {
        var row = rows[i];
        if (!ppRowIsSelectedForSave(row)) {
            continue;
        }
        if (ppIsFlag(row, 'Verify') || ppIsFlag(row, 'Approved')) {
            continue;
        }
        if (fieldName === 'BankName' && !String(getRowField(row, 'BankName') || '').trim()) {
            return i;
        }
        if (fieldName === 'PartyBankName' && !String(getRowField(row, 'PartyBankName') || '').trim()) {
            return i;
        }
        if (fieldName === 'DueAmount') {
            var pending = parseFloat(getRowField(row, 'PendingAmount')) || 0;
            var due = parseFloat(getRowField(row, 'DueAmount')) || 0;
            if (pending < due) {
                return i;
            }
        }
    }
    return -1;
}

function focusFieldForPpSaveMessage(msg, rowIdx, field) {
    if (rowIdx != null && rowIdx >= 0 && field) {
        focusPpGridCell(rowIdx, field);
        return;
    }
    var text = String(msg || '').toLowerCase();
    if (!text) {
        return;
    }
    if (text.indexOf('plan date') >= 0) {
        $('#txtPpPaymentDate').focus();
        return;
    }
    if (text.indexOf('bank name') >= 0) {
        var bankRow = ppFindFirstSaveValidationRow('BankName');
        if (bankRow >= 0) {
            focusPpGridCell(bankRow, 'BankName');
        }
        return;
    }
    if (text.indexOf('party bank') >= 0) {
        var partyBankRow = ppFindFirstSaveValidationRow('PartyBankName');
        if (partyBankRow >= 0) {
            focusPpGridCell(partyBankRow, 'PartyBankName');
        }
        return;
    }
    if (text.indexOf('due amount') >= 0 || text.indexOf('pending amount') >= 0) {
        var dueRow = ppFindFirstSaveValidationRow('DueAmount');
        if (dueRow >= 0) {
            focusPpGridCell(dueRow, 'DueAmount');
        }
    }
}

function ppBindDetailGridScrollSync() {
    var wrap = document.querySelector('#ppSharedActionableHost .pp-detail-grid-wrap .table-wrapper');
    if (!wrap || wrap._ppScrollSyncBound) {
        return;
    }
    wrap._ppScrollSyncBound = true;
    wrap.addEventListener('scroll', function () {
        if (typeof window.repositionAllFloatingFilters === 'function') {
            window.repositionAllFloatingFilters();
        }
    }, { passive: true });
}

function ppMapGridRows(res) {
    return firstArray(res).map(function (r) {
        r._ppSelected = ynSelect(getRowField(r, 'Select'));
        return r;
    });
}

function ppBindGridFromRows(rows) {
    G_PP_GridRows = rows || [];
    return loadPpPartyBanksForRows(G_PP_GridRows).then(function () {
        bindDetailGridData(G_PP_GridRows);
    });
}

function loadPlanGrid(entryType) {
    if (ppIsNewPlanMode()) {
        clearPlanGridOnly();
        return Promise.resolve();
    }
    var paymentDate = syncPpPaymentDateFields(getPpActivePaymentDate());
    var masterCode = getPpMasterAccountCode();
    var payTypeCode = 0;
    if (typeof window.Showloader === 'function') window.Showloader();
    return loadPpComboLists()
        .then(function () {
            return PaymentPlanService.GetPaymentPlanGrid(paymentDate, entryType, masterCode, '', '', payTypeCode);
        })
        .then(function (res) {
            return ppBindGridFromRows(ppMapGridRows(res));
        })
        .catch(function () {
            clearPlanGridOnly();
            if (typeof toastr !== 'undefined') toastr.error('Error loading payment plan details.');
        })
        .finally(function () {
            if (typeof window.HideLoader === 'function') window.HideLoader();
        });
}

function showPendingForPlan() {
    if (!ppIsNewPlanMode()) {
        return loadPlanGrid('Go');
    }
    if (!ppRequirePayTypeSelected()) {
        return Promise.resolve();
    }
    var paymentDate = syncPpPaymentDateFields(getPpActivePaymentDate());
    var masterCode = getPpMasterAccountCode();
    var payTypeCode = getPpPayTypeMasterCode();
    if (typeof window.Showloader === 'function') window.Showloader();
    return loadPpComboLists()
        .then(function () {
            return PaymentPlanService.GetPaymentPlanGrid(paymentDate, 'Refresh', masterCode, '', '', payTypeCode);
        })
        .then(function (res) {
            return ppBindGridFromRows(ppMapGridRows(res));
        })
        .catch(function () {
            clearPlanGridOnly();
            if (typeof toastr !== 'undefined') toastr.error('Error loading pending records.');
        })
        .finally(function () {
            if (typeof window.HideLoader === 'function') window.HideLoader();
        });
}

function ppSyncRowFieldFromDom(rowIdx, fieldName, value) {
    if (rowIdx < 0 || !G_PP_GridRows[rowIdx]) {
        return;
    }
    G_PP_GridRows[rowIdx][fieldName] = value;
}

function ppSyncAllEditableFieldsFromDom() {
    $('#table-body-PaymentPlanDetail').find('.pp-cell-input, .pp-cell-select').each(function () {
        var idx = parseInt($(this).attr('data-rowidx') || '-1', 10);
        var field = $(this).attr('data-field') || '';
        if (idx >= 0 && field) {
            ppSyncRowFieldFromDom(idx, field, $(this).val());
        }
    });
    $('#table-body-PaymentPlanDetail').find('.pp-select').each(function () {
        if ($(this).hasClass('pp-select-all')) {
            return;
        }
        var idx = parseInt($(this).attr('data-rowidx') || '-1', 10);
        if (idx >= 0 && G_PP_GridRows[idx]) {
            var checked = $(this).prop('checked');
            G_PP_GridRows[idx]._ppSelected = checked;
            G_PP_GridRows[idx].Select = checked ? 1 : 0;
        }
    });
}

function ppHasVoucherCreateCandidates() {
    return (G_PP_GridRows || []).some(function (row) {
        return ppIsFlag(row, 'Approved')
            && ppIntField(row, 'VoucherMaster_Code') === 0
            && !ppIsRowCancelled(row)
            && String(getRowField(row, 'ReferenceNo') || '').trim() !== ''
            && (parseFloat(getRowField(row, 'DueAmount')) || 0) > 0;
    });
}

function openPpVoucherConfirmModal() {
    var iso = paymentDateToIso(getPpActivePaymentDate()) || todayInputDate();
    $('#txtPpVoucherDate').val(iso);
    openPpWorkflowConfirmModal('dvPpVoucherConfirmModal');
}

function closePpVoucherConfirmModal() {
    closePpWorkflowConfirmModal('dvPpVoucherConfirmModal');
}

function executePpCreateVoucher() {
    var planIso = paymentDateToIso(getPpActivePaymentDate());
    var voucherIso = $('#txtPpVoucherDate').val() || planIso;
    if (!planIso || !voucherIso) {
        if (typeof toastr !== 'undefined') {
            toastr.error('Voucher date is invalid or blank.');
        }
        $('#txtPpVoucherDate').focus();
        return;
    }
    var payload = {
        PaymentDate: planIso,
        VoucherDate: voucherIso
    };
    if (typeof window.Showloader === 'function') {
        window.Showloader();
    }
    PaymentPlanService.CreatePaymentPlanVoucher(payload)
        .then(function (res) {
            var status = res && (res.Status || res.status);
            var outMsg = (res && (res.Msg || res.msg)) || '';
            if (String(status || '').toUpperCase() === 'Y') {
                closePpVoucherConfirmModal();
                if (typeof toastr !== 'undefined') {
                    toastr.success(outMsg || 'Voucher create successful.');
                }
                return loadPlanGrid('Go');
            }
            if (typeof toastr !== 'undefined') {
                toastr.error(outMsg || 'Voucher creation failed.');
            }
        })
        .catch(function () {
            if (typeof toastr !== 'undefined') {
                toastr.error('Request failed.');
            }
        })
        .finally(function () {
            if (typeof window.HideLoader === 'function') {
                window.HideLoader();
            }
        });
}

function ppSaveReferenceNo(rowIdx) {
    var row = G_PP_GridRows[rowIdx];
    if (!row || !ppRowCanEditReferenceNo(row)) {
        return;
    }
    var payload = {
        Lines: [{
            Code: ppIntField(row, 'Code'),
            ReferenceNo: String(getRowField(row, 'ReferenceNo') || '').trim()
        }]
    };
    PaymentPlanService.UpdatePaymentPlanReferenceNo(payload)
        .then(function (res) {
            var status = res && (res.Status || res.status);
            if (String(status || '').toUpperCase() !== 'Y') {
                var outMsg = (res && (res.Msg || res.msg)) || 'Reference no. could not be updated.';
                if (typeof toastr !== 'undefined') {
                    toastr.error(outMsg);
                }
                return;
            }
            syncPpWorkflowToolbar();
        })
        .catch(function () {
            if (typeof toastr !== 'undefined') {
                toastr.error('Error updating reference no.');
            }
        });
}

function ppRowIsSelectedForSave(row) {
    return isRowSelected(row);
}

function buildPaymentPlanSavePayload() {
    if (ppIsNewPlanMode()) {
        ppApplyPayTypeToSelectedRows();
    }
    var paymentDate = getPpActivePaymentDate();
    var lines = (G_PP_GridRows || []).map(function (row) {
        var selected = ppRowIsSelectedForSave(row);
        return {
            Code: ppIntField(row, 'Code'),
            Select: selected ? 1 : 0,
            Verify: ppIntField(row, 'Verify'),
            Approved: ppIntField(row, 'Approved'),
            VoucherMaster_Code: ppIntField(row, 'VoucherMaster_Code'),
            PaymentType: getRowField(row, 'PaymentType') || '',
            PayTypeMaster_Code: ppIntField(row, 'PayTypeMaster_Code'),
            PartyName: getRowField(row, 'PartyName') || '',
            BillPoNo: getRowField(row, 'BillPoNo') || '',
            BillPoDate: getRowField(row, 'BillPoDate') || '',
            DueDate: getRowField(row, 'DueDate') || '',
            BillPoAmount: parseFloat(getRowField(row, 'BillPoAmount')) || 0,
            DueAmount: parseFloat(getRowField(row, 'DueAmount')) || 0,
            TDSAmount: parseFloat(getRowField(row, 'TDSAmount')) || 0,
            PendingAmount: parseFloat(getRowField(row, 'PendingAmount')) || 0,
            BankName: getRowField(row, 'BankName') || '',
            PartyBankName: getRowField(row, 'PartyBankName') || '',
            RequestedBy: getRowField(row, 'RequestedBy') || '',
            ReferenceNo: getRowField(row, 'ReferenceNo') || '',
            TableName: getRowField(row, 'TableName') || '',
            MasterTable_Code: ppIntField(row, 'MasterTable_Code'),
            BillMaster_Code: ppIntField(row, 'BillMaster_Code'),
            Cancelled: getRowField(row, 'Cancelled') || 'N'
        };
    });
    return { PaymentDate: paymentDate, Details: lines };
}

function validatePaymentPlanBeforeSave() {
    ppSyncAllEditableFieldsFromDom();
    if (ppIsNewPlanMode()) {
        ppApplyPayTypeToSelectedRows();
        if (getPpPayTypeMasterCode() <= 0) {
            return { message: 'Please select pay type.' };
        }
    }
    var paymentDate = getPpActivePaymentDate();
    if (!paymentDate) {
        return { message: 'Plan date is invalid or blank.' };
    }
    var rows = G_PP_GridRows || [];
    var hasCandidate = false;
    for (var i = 0; i < rows.length; i++) {
        var row = rows[i];
        var selected = ppRowIsSelectedForSave(row);
        var code = ppIntField(row, 'Code');
        if (!selected && code <= 0) {
            continue;
        }
        if (ppIsFlag(row, 'Verify') || ppIsFlag(row, 'Approved')) {
            continue;
        }
        hasCandidate = true;
        if (selected) {
            if (!String(getRowField(row, 'BankName') || '').trim()) {
                return { message: 'Bank name can\'t be left blank.', rowIdx: i, field: 'BankName' };
            }
            if (!String(getRowField(row, 'PartyBankName') || '').trim()) {
                return { message: 'Party bank name can\'t be left blank.', rowIdx: i, field: 'PartyBankName' };
            }
            var pending = parseFloat(getRowField(row, 'PendingAmount')) || 0;
            var due = parseFloat(getRowField(row, 'DueAmount')) || 0;
            if (pending < due) {
                return { message: 'Due amount can\'t be greater than pending amount.', rowIdx: i, field: 'DueAmount' };
            }
        }
    }
    if (!hasCandidate) {
        return { message: 'No entry found for save.' };
    }
    return null;
}

function openPpSaveConfirmModal() {
    var modalEl = document.getElementById('dvPpSaveConfirmModal');
    if (modalEl && window.bootstrap && window.bootstrap.Modal) {
        window.bootstrap.Modal.getOrCreateInstance(modalEl).show();
    } else if (modalEl && typeof $ !== 'undefined' && $.fn.modal) {
        $('#dvPpSaveConfirmModal').modal('show');
    }
}

function closePpSaveConfirmModal() {
    var modalEl = document.getElementById('dvPpSaveConfirmModal');
    if (modalEl && window.bootstrap && window.bootstrap.Modal) {
        window.bootstrap.Modal.getOrCreateInstance(modalEl).hide();
    } else if (modalEl && typeof $ !== 'undefined' && $.fn.modal) {
        $('#dvPpSaveConfirmModal').modal('hide');
    }
}

function executePaymentPlanSave() {
    ppSyncAllEditableFieldsFromDom();
    var payload = buildPaymentPlanSavePayload();
    if (typeof window.Showloader === 'function') {
        window.Showloader();
    }
    PaymentPlanService.SavePaymentPlan(payload)
        .then(function (res) {
            var status = res && (res.Status || res.status);
            var outMsg = (res && (res.Msg || res.msg)) || '';
            if (String(status || '').toUpperCase() === 'Y') {
                closePpSaveConfirmModal();
                if (typeof toastr !== 'undefined') {
                    toastr.success(outMsg || 'Data save successful.');
                }
                var savedDate = paymentDateToIso(payload.PaymentDate || getPpActivePaymentDate());
                G_PP_PlanMode = 'edit';
                G_PP_IsNewPlan = false;
                syncPlanModeClasses();
                syncPpPaymentDateFields(savedDate);
                if ($('#dvPpPlan').hasClass('pp-plan-visible')) {
                    return showLandingPanel();
                }
                if (!$('#dvPpLanding').hasClass('pp-landing-hidden')) {
                    return showLandingPanel();
                }
                return loadPlanGrid('Go');
            }
            if (typeof toastr !== 'undefined') {
                toastr.error(outMsg || 'Save failed.');
            }
            focusFieldForPpSaveMessage(outMsg || '');
        })
        .catch(function () {
            if (typeof toastr !== 'undefined') {
                toastr.error('Error saving payment plan.');
            }
        })
        .finally(function () {
            if (typeof window.HideLoader === 'function') {
                window.HideLoader();
            }
        });
}

function savePaymentPlan() {
    if (!ppIsEditCapable()) {
        return;
    }
    var validationFail = validatePaymentPlanBeforeSave();
    if (validationFail) {
        var failMsg = validationFail.message || 'Validation failed.';
        if (typeof toastr !== 'undefined') {
            toastr.error(failMsg);
        }
        focusFieldForPpSaveMessage(failMsg, validationFail.rowIdx, validationFail.field);
        return;
    }
    openPpSaveConfirmModal();
}

// =====================================================================================================
//  Plan approval screen  -  party-wise / line-wise / full-plan approval
//  data   : USP_PaymentPlanApprovalWorkFlow  PLANLEVELS + PLANLINES   (decision -> ACTION)
//  action : A approve | N hold next plan | V hold vendor remark | R reject | P undo my decision
// =====================================================================================================
function ppRvMoney(v) {
    var n = parseFloat(v);
    if (isNaN(n)) return '0';
    try {
        return n.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
    } catch (e) {
        return n.toFixed(2);
    }
}

function ppRvDate(v) {
    return String(v == null ? '' : v).trim().replace(/ /g, '-');
}

function ppRvAcct(line) {
    return ppIntField(line, 'AccountMaster_Code');
}

function ppRvCan(line, act) {
    return act === 'P' ? ppIntField(line, 'CanUndo') > 0 : ppIntField(line, 'CanAct') > 0;
}

function ppRvActionable(line) {
    return ppIntField(line, 'CanAct') > 0 || ppIntField(line, 'CanUndo') > 0;
}

function ppRvLineCode(line) {
    return ppIntField(line, 'Code');
}

function ppRvGroups(lines) {
    var map = {};
    var order = [];
    (lines || []).forEach(function (l) {
        var acct = ppRvAcct(l);
        var name = String(getRowField(l, 'PartyName') || '');
        var key = acct > 0 ? 'A' + acct : 'N' + name;
        if (!map[key]) {
            map[key] = { key: key, acct: acct, name: name, lines: [] };
            order.push(key);
        }
        map[key].lines.push(l);
    });
    return order.map(function (k) { return map[k]; });
}

function ppRvVisibleGroups() {
    var groups = ppRvGroups(G_PP_Rv.lines);
    if (!G_PP_Rv.myOnly) {
        return groups;
    }
    return groups.map(function (g) {
        return { key: g.key, acct: g.acct, name: g.name, lines: g.lines.filter(ppRvActionable) };
    }).filter(function (g) { return g.lines.length > 0; });
}

function ppRvFindLine(code) {
    return (G_PP_Rv.lines || []).filter(function (l) { return ppRvLineCode(l) === code; })[0] || null;
}

function ppRvDirtyLines() {
    return (G_PP_Rv.lines || []).filter(function (l) { return !!l._act; });
}

function ppRvLineTag(line) {
    var s = String(getRowField(line, 'LineStatus') || '').toUpperCase();
    if (s === 'APPROVED') return 'A';
    if (s === 'REJECTED') return 'R';
    if (s === 'HOLDNEXT' || s === 'HOLDVENDOR') return 'N';
    return 'P';
}

function ppRvStatusSummary(lines) {
    var cnt = { A: 0, R: 0, N: 0, P: 0 };
    lines.forEach(function (l) { cnt[ppRvLineTag(l)]++; });
    if (cnt.A === lines.length) return 'All approved';
    if (cnt.P === lines.length) return 'Pending';
    var parts = [];
    if (cnt.A) parts.push(cnt.A + ' approved');
    if (cnt.R) parts.push(cnt.R + ' rejected');
    if (cnt.N) parts.push(cnt.N + ' on hold');
    if (cnt.P) parts.push(cnt.P + ' pending');
    return parts.join(', ');
}

function ppRvActionOptions(selected, canAct, canUndo, mixed) {
    var opts = [{ v: '', t: 'Pending' }];
    if (canAct) {
        opts.push({ v: 'A', t: 'Approve' }, { v: 'N', t: 'Hold \u2013 next plan' }, { v: 'R', t: 'Reject' });
    }
    if (canUndo) {
        opts.push({ v: 'P', t: 'Undo my decision' });
    }
    if (mixed) {
        opts.push({ v: 'M', t: 'Mixed' });
    }
    return opts.map(function (o) {
        return '<option value="' + o.v + '"' + (o.v === selected ? ' selected' : '') + (o.v === 'M' ? ' disabled' : '') + '>' + escapeHtmlAttr(o.t) + '</option>';
    }).join('');
}

function ppRvRenderHeader() {
    var lines = G_PP_Rv.lines || [];
    var first = lines[0];
    var payDesp = first ? String(getRowField(first, 'PayTypeDesp') || '') : G_PP_Rv.payTypeDesp;
    var planDate = first ? String(getRowField(first, 'PaymentDate') || '').trim() : String(G_PP_Rv.iso || '');
    $('#ppRvTitle').text((planDate ? planDate + ' \u00b7 ' : '') + (payDesp || 'Payment plan'));
    if (first) {
        var parties = ppRvGroups(lines).length;
        $('#ppRvSub').text('Created by ' + (getRowField(first, 'CreatedByName') || '-') + ' on ' + ppRvDate(getRowField(first, 'PaymentDate'))
            + ' \u00b7 ' + parties + ' part' + (parties === 1 ? 'y' : 'ies') + ' \u00b7 ' + lines.length + ' line' + (lines.length === 1 ? '' : 's'));
    } else {
        $('#ppRvSub').text('');
    }
    var sum = { total: 0, A: 0, N: 0, R: 0, P: 0 };
    lines.forEach(function (l) {
        var net = parseFloat(getRowField(l, 'NetAmount')) || 0;
        sum.total += net;
        sum[ppRvLineTag(l)] += net;
    });
    function card(lbl, val, cls) {
        return '<div class="pp-rv-card ' + cls + '"><span class="lbl">' + lbl + '</span><span class="val">\u20b9 ' + ppRvMoney(val) + '</span></div>';
    }
    $('#ppRvSummary').html(card('Plan net total', sum.total, '') + card('Approved', sum.A, 'ok') + card('On hold', sum.N, 'hold')
        + card('Rejected', sum.R, 'rej') + card('Pending', sum.P, ''));
}

function ppRvRenderLevels() {
    var lv = G_PP_Rv.levels || [];
    var done = lv.filter(function (x) { return String(getRowField(x, 'LevelState')) === 'DONE'; }).length;
    $('#ppRvProgressTitle').text('Approval progress \u00b7 Level ' + done + ' of ' + lv.length + ' completed');
    if (!lv.length) {
        $('#ppRvLevels').html('<div class="pp-lvl-note">No approval levels are configured for this pay type.</div>');
        return;
    }
    $('#ppRvLevels').html(lv.map(function (x) {
        var st = String(getRowField(x, 'LevelState') || '');
        var seq = ppIntField(x, 'LevelSeq');
        var cls = st === 'DONE' ? ' done' : ((st === 'CURRENT' || st === 'PARTIAL') ? ' current' : '');
        var hier = String(getRowField(x, 'ApprovalHierarchy') || '').trim();
        var approvers = String(getRowField(x, 'ApproverNames') || '').trim();
        var by = String(getRowField(x, 'ApprovedByName') || '').trim();
        var on = String(getRowField(x, 'ApprovedOn') || '').trim();
        var sub;
        if (st === 'DONE') {
            sub = 'Approved' + (by ? ' by ' + by : '') + (on ? ' \u00b7 ' + ppRvDate(on) : '');
        } else if (st === 'CURRENT' || st === 'PARTIAL') {
            sub = ppIntField(x, 'MyPendingLines') > 0 ? 'Pending with you' : 'Pending (' + ppIntField(x, 'PendingLines') + ' line' + (ppIntField(x, 'PendingLines') === 1 ? '' : 's') + ')';
        } else if (st === 'STOPPED') {
            sub = 'No active lines';
        } else {
            sub = 'Not started';
        }
        var counts = [];
        if (ppIntField(x, 'ApprovedLines') > 0) counts.push(ppIntField(x, 'ApprovedLines') + ' approved');
        if (ppIntField(x, 'RejectLines') > 0) counts.push(ppIntField(x, 'RejectLines') + ' rejected');
        if (ppIntField(x, 'HoldLines') > 0) counts.push(ppIntField(x, 'HoldLines') + ' on hold');
        return '<div class="pp-rv-level' + cls + '"><span class="dot">' + (st === 'DONE' ? '&#10003;' : seq) + '</span><div>'
            + '<div class="t">Level ' + seq + (hier ? ' \u00b7 ' + escapeHtmlAttr(hier) : '') + '</div>'
            + '<div class="s">' + escapeHtmlAttr(sub) + '</div>'
            + (counts.length ? '<div class="s">' + escapeHtmlAttr(counts.join(' \u00b7 ')) + '</div>' : '')
            + (approvers ? '<div class="s">Any one of: ' + escapeHtmlAttr(approvers) + '</div>' : '')
            + '</div></div>';
    }).join(''));
}

function ppRvRenderTable() {
    var lines = G_PP_Rv.lines || [];
    var groups = ppRvVisibleGroups();
    var myLevel = lines.length ? ppIntField(lines[0], 'MyLevelSeq') : 0;
    if (!lines.length) {
        $('#ppRvTableWrap').html('<div class="pp-landing-empty">No lines found for this plan.</div>');
        ppRvSyncToolbar();
        return;
    }
    if (!groups.length) {
        $('#ppRvTableWrap').html('<div class="pp-landing-empty">Nothing is pending on you in this plan.</div>');
        ppRvSyncToolbar();
        return;
    }
    var html = '<table class="pp-rv-table"><thead><tr>'
        + '<th style="width:28px"></th><th>Party / Bill</th><th>Type</th><th>Due date</th>'
        + '<th class="num">Pay amount (\u20b9)</th><th class="num">TDS (\u20b9)</th><th class="num">Net (\u20b9)</th>'
        + '<th>Status</th><th>Your action' + (myLevel > 0 ? ' (Level ' + myLevel + ')' : '') + '</th></tr></thead><tbody>';

    groups.forEach(function (g) {
        var open = !!G_PP_Rv.open[g.key];
        var act = g.lines.filter(ppRvActionable);
        var pay = 0, tds = 0, net = 0;
        g.lines.forEach(function (l) {
            pay += parseFloat(getRowField(l, 'DueAmount')) || 0;
            tds += parseFloat(getRowField(l, 'TDSAmount')) || 0;
            net += parseFloat(getRowField(l, 'NetAmount')) || 0;
        });
        var selCnt = act.filter(function (l) { return G_PP_Rv.sel[ppRvLineCode(l)]; }).length;
        var acts = act.filter(function (l) { return !!l._act; });
        var uniform = acts.length === act.length && act.length > 0 && acts.every(function (l) { return l._act === acts[0]._act; });
        var partySel = uniform ? acts[0]._act : '';
        var mixed = !uniform && acts.length > 0;
        html += '<tr class="party' + (uniform && partySel ? ' act-' + partySel : '') + '"><td>'
            + (act.length ? '<input type="checkbox" class="pp-rv-chk-party" data-pkey="' + escapeHtmlAttr(g.key) + '"' + (selCnt === act.length ? ' checked' : '')
                + (selCnt > 0 && selCnt < act.length ? ' data-ind="1"' : '') + ' />' : '')
            + '</td><td><button type="button" class="toggle pp-rv-toggle" data-pkey="' + escapeHtmlAttr(g.key) + '">' + (open ? '&minus;' : '+') + '</button>'
            + escapeHtmlAttr(g.name || '(no party)') + '<span class="sub">(' + g.lines.length + ' line' + (g.lines.length === 1 ? '' : 's') + ')</span></td>'
            + '<td>Party total</td><td></td>'
            + '<td class="num">' + ppRvMoney(pay) + '</td><td class="num">' + (tds ? ppRvMoney(tds) : '&mdash;') + '</td><td class="num">' + ppRvMoney(net) + '</td>'
            + '<td>' + escapeHtmlAttr(ppRvStatusSummary(g.lines)) + '</td><td>'
            + (act.length
                ? '<select class="pp-rv-sel-party" data-pkey="' + escapeHtmlAttr(g.key) + '">'
                    + ppRvActionOptions(mixed ? 'M' : partySel, act.some(function (l) { return ppIntField(l, 'CanAct') > 0; }),
                        act.some(function (l) { return ppIntField(l, 'CanUndo') > 0; }), mixed) + '</select>'
                : '<span class="pp-rv-tag P">&mdash;</span>')
            + '</td></tr>';

        if (!open) {
            return;
        }
        g.lines.forEach(function (l) {
            var code = ppRvLineCode(l);
            var can = ppRvActionable(l);
            var tag = ppRvLineTag(l);
            var stopBy = String(getRowField(l, 'StopByName') || '').trim();
            var bill = String(getRowField(l, 'BillPoNo') || '').trim();
            var billDate = ppRvDate(getRowField(l, 'BillPoDate'));
            html += '<tr class="line' + (l._act ? ' act-' + l._act : '') + '"><td>'
                + (can ? '<input type="checkbox" class="pp-rv-chk-line" data-code="' + code + '"' + (G_PP_Rv.sel[code] ? ' checked' : '') + ' />' : '')
                + '</td><td style="padding-left:34px">' + escapeHtmlAttr(bill + (billDate ? ' \u00b7 ' + billDate : '')) + '</td>'
                + '<td>' + escapeHtmlAttr(getRowField(l, 'PaymentType') || '') + '</td>'
                + '<td>' + escapeHtmlAttr(ppRvDate(getRowField(l, 'DueDate'))) + '</td>'
                + '<td class="num">' + ppRvMoney(getRowField(l, 'DueAmount')) + '</td>'
                + '<td class="num">' + ((parseFloat(getRowField(l, 'TDSAmount')) || 0) ? ppRvMoney(getRowField(l, 'TDSAmount')) : '&mdash;') + '</td>'
                + '<td class="num">' + ppRvMoney(getRowField(l, 'NetAmount')) + '</td>'
                + '<td><span class="pp-rv-tag ' + tag + '">' + escapeHtmlAttr(getRowField(l, 'StatusText') || '') + '</span>'
                + (stopBy ? '<span class="sub">by ' + escapeHtmlAttr(stopBy) + '</span>' : '') + '</td><td>'
                + (can
                    ? '<select class="pp-rv-sel-line" data-code="' + code + '">'
                        + ppRvActionOptions(l._act || '', ppIntField(l, 'CanAct') > 0, ppIntField(l, 'CanUndo') > 0, false) + '</select>'
                    : '<span class="pp-rv-tag P">&mdash;</span>')
                + '</td></tr>';
        });
    });
    html += '</tbody></table>';
    $('#ppRvTableWrap').html(html);
    $('#ppRvTableWrap .pp-rv-chk-party[data-ind="1"]').prop('indeterminate', true);
    ppRvSyncToolbar();
}

function ppRvSyncToolbar() {
    var visibleAct = [];
    ppRvVisibleGroups().forEach(function (g) {
        g.lines.forEach(function (l) { if (ppRvActionable(l)) visibleAct.push(l); });
    });
    var selCnt = visibleAct.filter(function (l) { return G_PP_Rv.sel[ppRvLineCode(l)]; }).length;
    $('#ppRvSelCount').text(selCnt + ' selected \u2192');
    $('#chkPpRvAll').prop('checked', visibleAct.length > 0 && selCnt === visibleAct.length)
        .prop('indeterminate', selCnt > 0 && selCnt < visibleAct.length)
        .prop('disabled', visibleAct.length === 0);
    $('#ppRvToolbar .pp-rv-btn[data-act]').prop('disabled', selCnt === 0);
    var dirty = ppRvDirtyLines().length;
    $('#btnPpRvSubmit').prop('disabled', dirty === 0).text(dirty > 0 ? 'Submit (' + dirty + ')' : 'Submit');
    $('#btnPpRvReset').prop('disabled', dirty === 0 && selCnt === 0);
}

function ppRvRender() {
    ppRvRenderHeader();
    ppRvRenderLevels();
    ppRvRenderTable();
}

function ppRvLoad() {
    var iso = G_PP_Rv.iso;
    var code = G_PP_Rv.payTypeCode;
    if (typeof window.Showloader === 'function') window.Showloader();
    return Promise.all([
        PaymentPlanService.GetPaymentPlanApprovalLevels(iso, code),
        PaymentPlanService.GetPaymentPlanApprovalLines(iso, code)
    ]).then(function (res) {
        G_PP_Rv.levels = firstArray(res[0]);
        G_PP_Rv.lines = firstArray(res[1]).map(function (l) {
            l._act = '';
            return l;
        });
        G_PP_Rv.sel = {};
        ppRvRender();
    }).catch(function () {
        G_PP_Rv.levels = [];
        G_PP_Rv.lines = [];
        ppRvRender();
        if (typeof toastr !== 'undefined') toastr.error('Error loading plan approval details.');
    }).finally(function () {
        if (typeof window.HideLoader === 'function') window.HideLoader();
    });
}

function openPpReviewScreen(iso, payTypeCode, payTypeDesp) {
    G_PP_Rv = ppRvNewState(iso, payTypeCode, payTypeDesp);
    $('#dvPpLanding').addClass('pp-landing-hidden');
    $('#dvPpLocate').addClass('pp-locate-hidden');
    $('#dvPpPlan').removeClass('pp-plan-visible');
    $('#dvPpReview').addClass('pp-review-visible').attr('aria-hidden', 'false');
    $('#chkPpRvMyOnly').prop('checked', false);
    $('#btnPpRvExpand').text('Expand all');
    $('#ppRvTitle').text('Loading...');
    $('#ppRvSub').text('');
    $('#ppRvSummary').empty();
    $('#ppRvLevels').empty();
    $('#ppRvTableWrap').empty();
    return ppRvLoad();
}

function closePpReviewScreen() {
    return showLandingPanel();
}

function ppRvApplyToolbarAction(act) {
    var codes = Object.keys(G_PP_Rv.sel).filter(function (k) { return G_PP_Rv.sel[k]; });
    if (!codes.length) {
        if (typeof toastr !== 'undefined') toastr.warning('Select lines or parties first.');
        return;
    }
    var applied = 0;
    var skipped = 0;
    codes.forEach(function (c) {
        var l = ppRvFindLine(parseInt(c, 10));
        if (!l) return;
        if (ppRvCan(l, act)) {
            l._act = act;
            applied++;
        } else {
            skipped++;
        }
    });
    if (typeof toastr !== 'undefined') {
        if (!applied) toastr.warning('None of the selected lines can take this action.');
        else if (skipped) toastr.info(skipped + ' selected line(s) skipped (not allowed for this action).');
    }
    ppRvRenderTable();
}

function ppRvResetDecisions() {
    (G_PP_Rv.lines || []).forEach(function (l) {
        l._act = '';
    });
    G_PP_Rv.sel = {};
    ppRvRenderTable();
}

// Turn the per-line decisions into the fewest ACTION calls : PLAN if one decision covers every line the user can act on,
// PARTY if it covers every such line of a party, otherwise LINE. Undo is always LINE and always last.
function ppRvBuildItems() {
    var lines = G_PP_Rv.lines || [];
    var groups = {};
    var order = [];
    lines.forEach(function (l) {
        if (!l._act) return;
        var k = l._act;
        if (!groups[k]) {
            groups[k] = { act: l._act, lines: [] };
            order.push(k);
        }
        groups[k].lines.push(l);
    });
    var items = [];
    order.forEach(function (k) {
        var g = groups[k];
        var eligAll = lines.filter(function (l) { return ppRvCan(l, g.act); });
        if (g.act !== 'P' && g.lines.length === eligAll.length) {
            items.push({ Scope: 'PLAN', Action: g.act, lines: g.lines.slice(), Count: g.lines.length, Desc: 'Full plan' });
            return;
        }
        var byParty = {};
        g.lines.forEach(function (l) {
            var a = ppRvAcct(l);
            (byParty[a] = byParty[a] || []).push(l);
        });
        var rest = [];
        Object.keys(byParty).forEach(function (a) {
            var acct = parseInt(a, 10);
            var partyElig = eligAll.filter(function (l) { return ppRvAcct(l) === acct; });
            if (g.act !== 'P' && acct > 0 && byParty[a].length === partyElig.length) {
                items.push({ Scope: 'PARTY', Action: g.act, lines: byParty[a].slice(), Count: byParty[a].length,
                    Desc: 'Party: ' + String(getRowField(byParty[a][0], 'PartyName') || '') });
            } else {
                rest = rest.concat(byParty[a]);
            }
        });
        if (rest.length) {
            items.push({ Scope: 'LINE', Action: g.act, lines: rest.slice(), Count: rest.length,
                Desc: rest.length + ' individual line' + (rest.length === 1 ? '' : 's') });
        }
    });
    return items.filter(function (i) { return i.Action !== 'P'; }).concat(items.filter(function (i) { return i.Action === 'P'; }));
}

var PP_RV_ACTION_TEXT = { A: 'Approve', N: 'Hold \u2013 next plan', V: 'Hold \u2013 vendor remark', R: 'Reject', P: 'Undo my decision' };
var PP_RV_API_ACTION = { A: 'A', N: 'N', V: 'V', R: 'R', P: 'P' };

function ppRvApiLine(l) {
    return {
        code: ppRvLineCode(l),
        accountMasterCode: ppRvAcct(l),
        partyName: String(getRowField(l, 'PartyName') || ''),
        dueAmount: parseFloat(getRowField(l, 'DueAmount')) || 0,
        remarks: ''
    };
}

function ppRvToRequest(item) {
    return {
        paymentDate: G_PP_Rv.iso,
        payTypeMasterCode: G_PP_Rv.payTypeCode,
        action: PP_RV_API_ACTION[item.Action] || '',
        scope: item.Scope,
        remarks: '',
        lines: (item.lines || []).map(ppRvApiLine)
    };
}

function ppRvOnSubmitClick() {
    var dirty = ppRvDirtyLines();
    if (!dirty.length) {
        if (typeof toastr !== 'undefined') toastr.warning('Nothing to submit. Choose an action for at least one line.');
        return;
    }
    MenuService.CheckModuleOptionRight(getPpModuleName(), 'Approve', 'Y', getFinancialYear()).then(function (response) {
        if (!response || response.CheckModuleOptionRight === 'N') {
            if (typeof toastr !== 'undefined') toastr.error((response && response.Msg) || 'Permission denied.');
            return;
        }
        G_PP_Rv.pendingItems = ppRvBuildItems();
        $('#ppApproveConfirmList').html(G_PP_Rv.pendingItems.map(function (it) {
            return '<li><strong>' + escapeHtmlAttr(PP_RV_ACTION_TEXT[it.Action] || it.Action) + '</strong> &ndash; ' + escapeHtmlAttr(it.Desc)
                + ' (' + it.Count + ' line' + (it.Count === 1 ? '' : 's') + ')'
                + '</li>';
        }).join(''));
        openPpWorkflowConfirmModal('dvPpApproveConfirmModal');
    });
}

function ppRvExecuteSubmit() {
    var items = (G_PP_Rv.pendingItems || []).filter(function (i) { return PP_RV_API_ACTION[i.Action] && (i.lines || []).length; });
    if (!items.length) {
        if (typeof toastr !== 'undefined') toastr.warning('Nothing to submit. Approve, hold or reject at least one line.');
        return;
    }
    closePpWorkflowConfirmModal('dvPpApproveConfirmModal');
    G_PP_Rv.pendingItems = [];
    if (typeof window.Showloader === 'function') window.Showloader();
    var idx = 0;
    var lastMsg = '';
    function next() {
        if (idx >= items.length) {
            if (typeof window.HideLoader === 'function') window.HideLoader();
            if (typeof toastr !== 'undefined') toastr.success(lastMsg || 'Approval saved.');
            ppRvLoad();
            return;
        }
        PaymentPlanService.SubmitPaymentPlanApproval(ppRvToRequest(items[idx]))
            .then(function (res) {
                var status = String((res && (res.Status || res.status)) || '').toUpperCase();
                lastMsg = (res && (res.Msg || res.msg)) || '';
                if (status !== 'Y') {
                    if (typeof window.HideLoader === 'function') window.HideLoader();
                    if (typeof toastr !== 'undefined') toastr.error(lastMsg || 'Approval could not be saved.');
                    ppRvLoad();
                    return;
                }
                idx++;
                next();
            })
            .catch(function () {
                if (typeof window.HideLoader === 'function') window.HideLoader();
                if (typeof toastr !== 'undefined') toastr.error('Error saving approval.');
                ppRvLoad();
            });
    }
    next();
}

function ppRvBindEvents() {
    $('#btnPpBackFromReview, #btnPpRvBackLink').on('click', function () {
        closePpReviewScreen();
    });

    $('#chkPpRvMyOnly').on('change', function () {
        G_PP_Rv.myOnly = $(this).prop('checked');
        ppRvRenderTable();
    });

    $('#chkPpRvAll').on('change', function () {
        var checked = $(this).prop('checked');
        ppRvVisibleGroups().forEach(function (g) {
            g.lines.forEach(function (l) {
                if (ppRvActionable(l)) G_PP_Rv.sel[ppRvLineCode(l)] = checked;
            });
        });
        ppRvRenderTable();
    });

    $('#btnPpRvExpand').on('click', function () {
        G_PP_Rv.allOpen = !G_PP_Rv.allOpen;
        ppRvGroups(G_PP_Rv.lines).forEach(function (g) { G_PP_Rv.open[g.key] = G_PP_Rv.allOpen; });
        $(this).text(G_PP_Rv.allOpen ? 'Collapse all' : 'Expand all');
        ppRvRenderTable();
    });

    $('#btnPpRvReset').on('click', ppRvResetDecisions);
    $('#btnPpRvSubmit').on('click', ppRvOnSubmitClick);
    $('#ppRvToolbar').on('click', '.pp-rv-btn[data-act]', function () {
        ppRvApplyToolbarAction($(this).attr('data-act'));
    });

    $('#btnPpApproveConfirmYes').on('click', ppRvExecuteSubmit);
    $('#btnPpApproveConfirmCancel').on('click', function () {
        closePpWorkflowConfirmModal('dvPpApproveConfirmModal');
    });

    var $wrap = $('#ppRvTableWrap');

    $wrap.on('click', '.pp-rv-toggle', function () {
        var key = $(this).attr('data-pkey');
        G_PP_Rv.open[key] = !G_PP_Rv.open[key];
        ppRvRenderTable();
    });

    $wrap.on('change', '.pp-rv-chk-party', function () {
        var key = $(this).attr('data-pkey');
        var checked = $(this).prop('checked');
        ppRvVisibleGroups().forEach(function (g) {
            if (g.key !== key) return;
            g.lines.forEach(function (l) {
                if (ppRvActionable(l)) G_PP_Rv.sel[ppRvLineCode(l)] = checked;
            });
        });
        ppRvRenderTable();
    });

    $wrap.on('change', '.pp-rv-chk-line', function () {
        G_PP_Rv.sel[parseInt($(this).attr('data-code'), 10)] = $(this).prop('checked');
        ppRvRenderTable();
    });

    // one line : own decision
    $wrap.on('change', '.pp-rv-sel-line', function () {
        var l = ppRvFindLine(parseInt($(this).attr('data-code'), 10));
        if (!l) return;
        var act = $(this).val();
        l._act = act;
        ppRvRenderTable();
    });

    // whole party : same decision for every line the user can act on
    $wrap.on('change', '.pp-rv-sel-party', function () {
        var key = $(this).attr('data-pkey');
        var act = $(this).val();
        if (act === 'M') return;
        ppRvGroups(G_PP_Rv.lines).forEach(function (g) {
            if (g.key !== key) return;
            g.lines.forEach(function (l) {
                if (!ppRvActionable(l)) return;
                l._act = act && ppRvCan(l, act) ? act : '';
            });
            G_PP_Rv.open[key] = true;
        });
        ppRvRenderTable();
    });

}

function loadTableStructures() {
    return Promise.all([
        PaymentPlanService.GetTableStructure('LOCATE'),
        PaymentPlanService.GetTableStructure('GRID')
    ]).then(function (results) {
        G_PP_LocateStructure = normalizeStructureRows(firstArray(results[0])).filter(function (col) {
            return col.ColumnName !== 'PlanNo';
        });
        G_PP_GridStructure = normalizeStructureRows(firstArray(results[1])).filter(function (col) {
            var name = col.ColumnName;
            return name !== 'Verify' && name !== 'Approved'
                && name !== 'WorkflowStatus' && name !== 'PaymentStatus' && name !== 'PendingOn'
                && name !== 'PayTypeDesp';
        });
    }).catch(function () {
        G_PP_LocateStructure = [];
        G_PP_GridStructure = [];
        if (typeof toastr !== 'undefined') toastr.error('Could not load payment plan grid structure.');
    });
}

function initPaymentPlanPage() {
    ppInstallDetailGridRenderHook();
    mountPpSharedGrid('#ppLocateGridMount');
    $('#txtPpLocateDate').val(todayInputDate());
    $('#txtPpLandingFrom').val(monthStartInputDate());
    $('#txtPpLandingTo').val(todayInputDate());
    $('#txtPpAsOnDate').val(todayInputDate());
    syncPpPaymentDateFields(todayInputDate());
    ppResetMasterAccountSelect();
    syncPpMasterAccountToolbar();
    loadPayTypeList();
    loadPpComboLists();
    loadTableStructures().finally(function () {
        G_PP_PlanMode = 'view';
        syncPlanModeClasses();
        $('#dvPpLocate').addClass('pp-locate-hidden');
        $('#dvPpLanding').removeClass('pp-landing-hidden');
        ppInitDefaultLandingTab();
    });

    $('#dvPpLanding').on('click', '.pp-stat-chip', function () {
        var tab = $(this).attr('data-tab');
        if (!tab) return;
        ppSelectLandingTab(tab, false);
    });

    $('#btnPpLandingRefresh').on('click', function () {
        ppLoadLandingCards();
    });

    $('#ppSearch').on('input', function () {
        clearTimeout(ppSearchTimer);
        ppSearchTimer = setTimeout(function () {
            bindLocateGridData(applySearchByStructure(G_PP_SourceRows, '#ppSearch', G_PP_LocateStructure));
        }, 200);
    }).on('keydown', function (e) {
        if (e.key === 'Escape') {
            $(this).val('');
            bindLocateGridData(applySearchByStructure(G_PP_SourceRows, '#ppSearch', G_PP_LocateStructure));
        }
    });

    $('#ppLandingAllPlansSection').on('click', '#table-body-PaymentPlanLocate tr', function () {
        if ($(this).find('.pp-empty-cell').length) {
            return;
        }
        var rowIdx = $(this).index();
        var filtered = getPpFilteredLocateRows();
        var r = filtered[rowIdx];
        if (!r) {
            return;
        }
        var iso = getRowField(r, 'PaymentDateIso') || paymentDateToIso(getRowField(r, 'PaymentDate'));
        if (!iso) {
            return;
        }
        var payTypeCode = ppIntField(r, 'PayTypeMaster_Code');
        var payTypeDesp = getRowField(r, 'PayTypeDesp') || '';
        if (payTypeCode > 0) {
            openPpReviewScreen(iso, payTypeCode, payTypeDesp);
            return;
        }
        openInlinePlanForDate(iso, 'edit');
    });

    $('#ppLandingCardList').on('click', '.pp-open-plan-card', function () {
        var iso = $(this).attr('data-plan-date') || todayInputDate();
        var payTypeCode = parseInt($(this).attr('data-pay-type-code') || '0', 10);
        var cardIdx = parseInt($(this).attr('data-card-idx') || '-1', 10);
        var card = cardIdx >= 0 ? G_PP_LandingCards[cardIdx] : null;
        var payTypeDesp = card ? getRowField(card, 'PayTypeDesp') : '';
        if (payTypeCode > 0) {
            openPpReviewScreen(iso, payTypeCode, payTypeDesp);
            return;
        }
        openInlinePlanForDate(iso, 'edit');
    });

    ppRvBindEvents();

    $('#btnPpBackToLanding').on('click', function () {
        showLandingPanel();
    });

    function ppBindNewPlanClick(selector) {
        $(selector).on('click', function () {
            MenuService.CheckModuleOptionRight(getPpModuleName(), 'Save', 'Y', getFinancialYear()).then(function (response) {
                if (!response || response.CheckModuleOptionRight === 'N') {
                    if (typeof toastr !== 'undefined') toastr.error((response && response.Msg) || 'Permission denied.');
                    return;
                }
                showPlanPanel('new', todayInputDate());
            });
        });
    }
    ppBindNewPlanClick('#btnPpNewPlanLanding');

    $('#txtPpLocateDate').on('change', function () {
        clearTimeout(ppLocateDateTimer);
        ppLocateDateTimer = setTimeout(function () {
            openInlinePlanForDate($('#txtPpLocateDate').val(), 'edit');
        }, 150);
    });

    ppBindNewPlanClick('#btnPpNewPlan');

    $('#btnPpShowPending').on('click', function () {
        showPendingForPlan();
    });

    $('#ddlPpPayType').on('change', function () {
        if (!ppIsNewPlanMode()) {
            return;
        }
        clearPlanGridOnly();
        var payTypeCode = getPpPayTypeMasterCode();
        loadMasterAccounts(payTypeCode).then(function () {
            $('#ddlPpMasterAccount').val('0');
        });
        ppApplyPayTypeToSelectedRows();
    });

    function ppBindSaveClick(selector) {
        $(selector).on('click', function () {
            MenuService.CheckModuleOptionRight(getPpModuleName(), 'Save', 'Y', getFinancialYear()).then(function (response) {
                if (!response || response.CheckModuleOptionRight === 'N') {
                    if (typeof toastr !== 'undefined') {
                        toastr.error((response && response.Msg) || 'Permission denied.');
                    }
                    return;
                }
                savePaymentPlan();
            });
        });
    }
    ppBindSaveClick('#btnPpSave');
    ppBindSaveClick('#btnPpSavePlan');

    $('#btnPpSaveConfirmYes').on('click', function () {
        executePaymentPlanSave();
    });

    $('#btnPpSaveConfirmCancel').on('click', closePpSaveConfirmModal);

    $('#btnPpBackToolbar').on('click', showListPanel);

    $('#btnPpCreateVoucher').on('click', function () {
        MenuService.CheckModuleOptionRight(getPpModuleName(), 'Approve', 'Y', getFinancialYear()).then(function (response) {
            if (!response || response.CheckModuleOptionRight === 'N') {
                if (typeof toastr !== 'undefined') {
                    toastr.error((response && response.Msg) || 'Permission denied.');
                }
                return;
            }
            ppSyncAllEditableFieldsFromDom();
            if (!ppHasVoucherCreateCandidates()) {
                if (typeof toastr !== 'undefined') {
                    toastr.error('No approved lines with reference no. found for voucher creation.');
                }
                return;
            }
            openPpVoucherConfirmModal();
        });
    });

    $('#btnPpVoucherConfirmYes').on('click', executePpCreateVoucher);

    $('#ppDetailSearch').on('input', function () {
        clearTimeout(ppDetailSearchTimer);
        ppDetailSearchTimer = setTimeout(function () {
            bindDetailGridData(G_PP_GridRows);
        }, 200);
    }).on('keydown', function (e) {
        if (e.key === 'Escape') {
            $(this).val('');
            bindDetailGridData(G_PP_GridRows);
        }
    });

    $('#PaymentPlanPage').on('change', '#chkPpSelectAll', function () {
        if (!ppIsEditCapable() || G_PP_SkipSelectConfirm) {
            return;
        }
        var checked = $(this).prop('checked');
        if (!checked) {
            var removeCount = (G_PP_GridRows || []).filter(function (r) {
                return ppRowDeleteOnSaveWhenUnchecked(r) && isRowSelected(r);
            }).length;
            if (removeCount > 0) {
                G_PP_SkipSelectConfirm = true;
                $(this).prop('checked', true).prop('indeterminate', false);
                G_PP_SkipSelectConfirm = false;
                var msg = removeCount === 1
                    ? 'Do you want to delete this entry on save?'
                    : 'Do you want to delete these entries on save?';
                openPpUncheckConfirmModal(msg, { mode: 'all' });
                return;
            }
        }
        setPpAllRowsSelected(checked);
    });

    $('#btnPpUncheckConfirmYes').on('click', confirmPpUncheckPending);
    $('#btnPpUncheckConfirmNo').on('click', closePpUncheckConfirmModal);
    $('#dvPpUncheckConfirmModal').on('hidden.bs.modal', function () {
        G_PP_PendingUncheckConfirm = null;
    });

    $('#table-body-PaymentPlanDetail').on('change', '.pp-select', function () {
        if ($(this).hasClass('pp-select-all')) {
            return;
        }
        if (G_PP_SkipSelectConfirm) {
            return;
        }
        var idx = parseInt($(this).attr('data-rowidx') || '-1', 10);
        var row = idx >= 0 ? G_PP_GridRows[idx] : null;
        if (!row) {
            return;
        }
        var checked = $(this).prop('checked');
        if (!checked && ppRowDeleteOnSaveWhenUnchecked(row) && isRowSelected(row)) {
            G_PP_SkipSelectConfirm = true;
            $(this).prop('checked', true);
            G_PP_SkipSelectConfirm = false;
            openPpUncheckConfirmModal(ppUncheckConfirmMessageForRow(row), { mode: 'row', idx: idx });
            return;
        }
        applyPpRowSelectState(idx, checked);
    });

    $('#table-body-PaymentPlanDetail').on('input change', '.pp-cell-input, .pp-cell-select', function () {
        var idx = parseInt($(this).attr('data-rowidx') || '-1', 10);
        var field = $(this).attr('data-field') || '';
        if (idx >= 0 && field && G_PP_GridRows[idx]) {
            ppSyncRowFieldFromDom(idx, field, $(this).val());
            if (field === 'ReferenceNo') {
                syncPpWorkflowToolbar();
            }
        }
    });

    $('#table-body-PaymentPlanDetail').on('blur', '.pp-cell-input[data-field="ReferenceNo"]', function () {
        var idx = parseInt($(this).attr('data-rowidx') || '-1', 10);
        if (idx >= 0) {
            ppSyncRowFieldFromDom(idx, 'ReferenceNo', $(this).val());
            ppSaveReferenceNo(idx);
        }
    });

}

$(document).ready(function () {
    BizSolHelperFunction.setHeadingFromQueryParam('#ERPHeading', 'ModuleDesp');
    if (!$('#ERPHeading').text().trim()) {
        $('#ERPHeading').text('Payment Plan');
    }
    G_PP_PlanMode = 'view';
    syncPlanModeClasses();
    initPaymentPlanPage();
});
