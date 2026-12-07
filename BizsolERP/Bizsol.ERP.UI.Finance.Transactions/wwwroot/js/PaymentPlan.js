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
var G_PP_ReviewRows = [];
var G_PP_ReviewContext = { iso: '', payTypeCode: 0, payTypeDesp: '', allowActions: true };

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

function formatStructureCell(col, row, rowIdx) {
    var key = col.ColumnName;
    var val = getRowField(row, key);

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
    if (col.ColumnName === 'BankName' || col.ColumnName === 'PartyBankName'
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

function ppFmtStatCount(n) {
    var num = parseInt(n, 10);
    return num > 0 ? String(num) : '—';
}

function ppApplyLandingTabDates(tab) {
    var t = String(tab || G_PP_LandingTab || 'ALL').toUpperCase();
    if (t === 'ALL') {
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
    var iso = paymentDateToIso(getRowField(r, 'PaymentDate'));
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
    return PaymentPlanService.GetPaymentPlanLocate(ppLandingFromIso(), ppLandingToIso())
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
    return PaymentPlanService.GetPaymentPlanLandingCounts(ppLandingFromIso(), ppLandingToIso())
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

function ppBuildLineLevelStepsHtml(row) {
    var total = parseInt(getRowField(row, 'PayTypeLevelCount'), 10) || 0;
    var verified = parseInt(getRowField(row, 'LevelsVerified'), 10) || 0;
    if (total <= 0) {
        return '';
    }
    var current = parseInt(getRowField(row, 'CurrentLevel'), 10) || 0;
    var html = '<div class="pp-level-steps">';
    for (var i = 1; i <= total; i++) {
        if (i > 1) {
            html += '<span class="pp-level-connector' + (i <= verified + 1 ? ' done' : '') + '"></span>';
        }
        var cls = 'pp-level-node';
        if (i <= verified) {
            cls += ' done';
            html += '<span class="' + cls + '" title="Level ' + i + ' verified"><i class="fas fa-check" aria-hidden="true"></i></span>';
        } else if (i === current || (current === 0 && i === verified + 1)) {
            cls += ' current';
            html += '<span class="' + cls + '" title="Level ' + i + '">L' + i + '</span>';
        } else {
            html += '<span class="' + cls + '" title="Level ' + i + '">L' + i + '</span>';
        }
    }
    html += '</div>';
    return html;
}

function ppReviewLineCanVerify(row) {
    if (!G_PP_ReviewContext.allowActions) {
        return false;
    }
    if (ppIsRowCancelled(row) || ppIsFlag(row, 'Approved')) {
        return false;
    }
    if (ppIntField(row, 'Code') <= 0) {
        return false;
    }
    if (ppIntField(row, 'PayTypeLevelCount') > 0) {
        return ppIntField(row, 'CanVerifyCurrentLevel') > 0;
    }
    return !ppIsFlag(row, 'Verify');
}

function ppReviewLineCanApprove(row) {
    if (!G_PP_ReviewContext.allowActions) {
        return false;
    }
    if (ppIsRowCancelled(row) || ppIsFlag(row, 'Approved')) {
        return false;
    }
    if (ppIntField(row, 'PayTypeLevelCount') > 0) {
        return false;
    }
    return ppIsFlag(row, 'Verify') && !ppIsFlag(row, 'Approved');
}

function ppReviewLineStatusText(row) {
    if (ppIsRowCancelled(row)) {
        return 'Cancelled';
    }
    if (ppIsFlag(row, 'Approved')) {
        return 'Approved';
    }
    if (ppIntField(row, 'PayTypeLevelCount') > 0) {
        if (ppIntField(row, 'CanVerifyCurrentLevel') > 0) {
            return 'Pending on you (L' + (ppIntField(row, 'CurrentLevel') || '?') + ')';
        }
        var pendingOn = String(getRowField(row, 'PendingOn') || '').trim();
        return pendingOn ? ('Pending on ' + pendingOn) : 'Pending approval';
    }
    if (!ppIsFlag(row, 'Verify')) {
        return 'Pending verification';
    }
    return 'Pending final approval';
}

function ppReviewRowsForDisplay() {
    var rows = G_PP_ReviewRows || [];
    if (!$('#chkPpReviewMyPendingOnly').prop('checked')) {
        return rows;
    }
    return rows.filter(function (row) {
        return ppReviewLineCanVerify(row) || ppReviewLineCanApprove(row)
            || ppIntField(row, 'CanVerifyCurrentLevel') > 0;
    });
}

function ppSyncReviewSelectAll() {
    var $all = $('#chkPpReviewSelectAll');
    if (!$all.length) {
        return;
    }
    var actionable = (G_PP_ReviewRows || []).filter(function (r) {
        return ppReviewLineCanVerify(r) || ppReviewLineCanApprove(r);
    });
    if (!actionable.length) {
        $all.prop('checked', false).prop('indeterminate', false).prop('disabled', true);
        return;
    }
    $all.prop('disabled', false);
    var checked = actionable.filter(function (r) { return r._ppReviewChecked === true; }).length;
    $all.prop('checked', checked === actionable.length);
    $all.prop('indeterminate', checked > 0 && checked < actionable.length);
}

function ppRenderReviewLines() {
    var $list = $('#ppReviewLineList');
    if (!$list.length) {
        return;
    }
    var rows = ppReviewRowsForDisplay();
    if (!rows.length) {
        $list.html('<div class="pp-landing-empty">No plan lines to show for this filter.</div>');
        ppSyncReviewToolbar();
        return;
    }
    var html = rows.map(function (row) {
        var idx = G_PP_ReviewRows.indexOf(row);
        var canAct = ppReviewLineCanVerify(row) || ppReviewLineCanApprove(row);
        var checked = row._ppReviewChecked === true;
        var party = escapeHtmlAttr(String(getRowField(row, 'PartyName') || '').trim() || '—');
        var bill = escapeHtmlAttr(String(getRowField(row, 'BillPoNo') || '').trim());
        var due = formatIndianMoney(getRowField(row, 'DueAmount'));
        var status = escapeHtmlAttr(ppReviewLineStatusText(row));
        var statusCls = ppIsFlag(row, 'Approved') ? 'pp-review-pending done' : 'pp-review-pending';
        var chkAttrs = ' type="checkbox" class="pp-review-chk" data-rowidx="' + idx + '"';
        if (checked) {
            chkAttrs += ' checked';
        }
        if (!canAct) {
            chkAttrs += ' disabled';
        }
        return '<div class="pp-review-line' + (canAct ? ' pp-review-actionable' : '') + '">'
            + '<input' + chkAttrs + ' aria-label="Select line" />'
            + '<div class="pp-review-line-body">'
            + '<div class="pp-review-line-top"><span class="pp-review-party">' + party + '</span>'
            + '<span class="pp-review-amount">' + due + '</span></div>'
            + (bill ? '<div class="pp-review-sub">Bill / PO: ' + bill + '</div>' : '')
            + '<div class="pp-review-line-levels">' + ppBuildLineLevelStepsHtml(row) + '</div>'
            + '<div class="' + statusCls + '">' + status + '</div>'
            + '</div></div>';
    }).join('');
    $list.html(html);
    ppSyncReviewSelectAll();
    ppSyncReviewToolbar();
}

function ppSyncReviewToolbar() {
    var showVerify = false;
    var showApprove = false;
    (G_PP_ReviewRows || []).forEach(function (row) {
        if (ppReviewLineCanVerify(row)) {
            showVerify = true;
        }
        if (ppReviewLineCanApprove(row)) {
            showApprove = true;
        }
    });
    var allow = G_PP_ReviewContext.allowActions;
    $('#ppReviewToolbar').toggle(!!allow);
    $('#btnPpReviewVerify').toggle(!!(allow && showVerify));
    $('#btnPpReviewApprove').toggle(!!(allow && showApprove));
}

function ppSyncReviewMasterHeader() {
    var ctx = G_PP_ReviewContext;
    $('#ppReviewMasterTitle').text(
        (ctx.payTypeDesp || 'Pay type') + ' — ' + formatDisplayDate(ctx.iso)
    );
    var lines = G_PP_ReviewRows.length;
    var actionable = (G_PP_ReviewRows || []).filter(function (r) {
        return ppReviewLineCanVerify(r) || ppReviewLineCanApprove(r);
    }).length;
    $('#ppReviewMasterMeta').text(lines + ' line' + (lines === 1 ? '' : 's')
        + (actionable > 0 ? (' · ' + actionable + ' awaiting your action') : ''));
}

function loadPpReviewLines() {
    var ctx = G_PP_ReviewContext;
    if (!ctx.iso || ctx.payTypeCode <= 0) {
        G_PP_ReviewRows = [];
        ppRenderReviewLines();
        return Promise.resolve();
    }
    if (typeof window.Showloader === 'function') {
        window.Showloader();
    }
    return PaymentPlanService.GetPaymentPlanGrid(ctx.iso, 'Go', 0, '', '', ctx.payTypeCode)
        .then(function (res) {
            G_PP_ReviewRows = firstArray(res).filter(function (r) {
                return ppIntField(r, 'PayTypeMaster_Code') === ctx.payTypeCode && !ppIsRowCancelled(r);
            }).map(function (r) {
                r._ppReviewChecked = false;
                return r;
            });
            ppSyncReviewMasterHeader();
            ppRenderReviewLines();
        })
        .catch(function () {
            G_PP_ReviewRows = [];
            ppRenderReviewLines();
            if (typeof toastr !== 'undefined') {
                toastr.error('Error loading plan lines.');
            }
        })
        .finally(function () {
            if (typeof window.HideLoader === 'function') {
                window.HideLoader();
            }
        });
}

function openPpReviewScreen(iso, payTypeCode, payTypeDesp, allowActions) {
    G_PP_ReviewContext = {
        iso: paymentDateToIso(iso) || todayInputDate(),
        payTypeCode: parseInt(payTypeCode, 10) || 0,
        payTypeDesp: String(payTypeDesp || '').trim(),
        allowActions: allowActions !== false
    };
    G_PP_PlanMode = 'view';
    syncPlanModeClasses();
    $('#dvPpLanding').addClass('pp-landing-hidden');
    $('#dvPpLocate').addClass('pp-locate-hidden');
    $('#dvPpPlan').removeClass('pp-plan-visible');
    $('#dvPpReview').addClass('pp-review-visible').attr('aria-hidden', 'false');
    $('#chkPpReviewMyPendingOnly').prop('checked', false);
    $('#chkPpReviewSelectAll').prop('checked', false);
    return loadPpReviewLines();
}

function closePpReviewScreen() {
    $('#dvPpReview').removeClass('pp-review-visible').attr('aria-hidden', 'true');
    G_PP_ReviewRows = [];
    return showLandingPanel();
}

function buildPpReviewWorkflowPayload(filterFn) {
    var lines = [];
    (G_PP_ReviewRows || []).forEach(function (row) {
        if (!row._ppReviewChecked || !filterFn(row)) {
            return;
        }
        lines.push({
            Code: ppIntField(row, 'Code'),
            DueAmount: parseFloat(getRowField(row, 'DueAmount')) || 0,
            PartyName: getRowField(row, 'PartyName') || '',
            PartyBankName: getRowField(row, 'PartyBankName') || '',
            ReferenceNo: getRowField(row, 'ReferenceNo') || '',
            BankName: getRowField(row, 'BankName') || ''
        });
    });
    return { Lines: lines };
}

function runPpReviewWorkflowApi(serviceFn, modalId, successDefault) {
    if (typeof window.Showloader === 'function') {
        window.Showloader();
    }
    serviceFn()
        .then(function (res) {
            var status = res && (res.Status || res.status);
            var outMsg = (res && (res.Msg || res.msg)) || '';
            if (String(status || '').toUpperCase() === 'Y') {
                if (modalId) {
                    closePpWorkflowConfirmModal(modalId);
                }
                if (typeof toastr !== 'undefined') {
                    toastr.success(outMsg || successDefault);
                }
                return loadPpReviewLines();
            }
            if (typeof toastr !== 'undefined') {
                toastr.error(outMsg || 'Action failed.');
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

function executePpReviewVerify() {
    var payload = buildPpReviewWorkflowPayload(function (row) {
        return ppReviewLineCanVerify(row);
    });
    if (!payload.Lines.length) {
        if (typeof toastr !== 'undefined') {
            toastr.error('Select at least one line to verify.');
        }
        return;
    }
    runPpReviewWorkflowApi(function () {
        return PaymentPlanService.VerifyPaymentPlan(payload);
    }, 'dvPpVerifyConfirmModal', 'Data verified successful.');
}

function executePpReviewApprove() {
    var payload = buildPpReviewWorkflowPayload(function (row) {
        return ppReviewLineCanApprove(row);
    });
    if (!payload.Lines.length) {
        if (typeof toastr !== 'undefined') {
            toastr.error('Select at least one line to approve.');
        }
        return;
    }
    runPpReviewWorkflowApi(function () {
        return PaymentPlanService.ApprovePaymentPlan(payload);
    }, 'dvPpApproveConfirmModal', 'Data approved successful.');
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

function loadTableStructures() {
    return Promise.all([
        PaymentPlanService.GetTableStructure('LOCATE'),
        PaymentPlanService.GetTableStructure('GRID')
    ]).then(function (results) {
        G_PP_LocateStructure = normalizeStructureRows(firstArray(results[0]));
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
        var iso = paymentDateToIso(getRowField(r, 'PaymentDate'));
        if (!iso) {
            return;
        }
        var payTypeCode = ppIntField(r, 'PayTypeMaster_Code');
        var payTypeDesp = getRowField(r, 'PayTypeDesp') || '';
        if (payTypeCode > 0) {
            openPpReviewScreen(iso, payTypeCode, payTypeDesp, false);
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
        var isReview = $(this).attr('data-review') === '1';
        if (payTypeCode > 0) {
            openPpReviewScreen(iso, payTypeCode, payTypeDesp, isReview);
            return;
        }
        openInlinePlanForDate(iso, 'edit');
    });

    $('#btnPpBackFromReview').on('click', function () {
        closePpReviewScreen();
    });

    $('#chkPpReviewMyPendingOnly').on('change', function () {
        ppRenderReviewLines();
    });

    $('#chkPpReviewSelectAll').on('change', function () {
        var checked = $(this).prop('checked');
        (G_PP_ReviewRows || []).forEach(function (row) {
            if (ppReviewLineCanVerify(row) || ppReviewLineCanApprove(row)) {
                row._ppReviewChecked = checked;
            }
        });
        ppRenderReviewLines();
    });

    $('#ppReviewLineList').on('change', '.pp-review-chk', function () {
        var idx = parseInt($(this).attr('data-rowidx') || '-1', 10);
        if (idx >= 0 && G_PP_ReviewRows[idx]) {
            G_PP_ReviewRows[idx]._ppReviewChecked = $(this).prop('checked');
            ppSyncReviewSelectAll();
        }
    });

    $('#btnPpReviewVerify').on('click', function () {
        MenuService.CheckModuleOptionRight(getPpModuleName(), 'Approve', 'Y', getFinancialYear()).then(function (response) {
            if (!response || response.CheckModuleOptionRight === 'N') {
                if (typeof toastr !== 'undefined') {
                    toastr.error((response && response.Msg) || 'Permission denied.');
                }
                return;
            }
            openPpWorkflowConfirmModal('dvPpVerifyConfirmModal');
        });
    });

    $('#btnPpReviewApprove').on('click', function () {
        MenuService.CheckModuleOptionRight(getPpModuleName(), 'Approve', 'Y', getFinancialYear()).then(function (response) {
            if (!response || response.CheckModuleOptionRight === 'N') {
                if (typeof toastr !== 'undefined') {
                    toastr.error((response && response.Msg) || 'Permission denied.');
                }
                return;
            }
            openPpWorkflowConfirmModal('dvPpApproveConfirmModal');
        });
    });

    $('#btnPpVerifyConfirmYes').on('click', executePpReviewVerify);
    $('#btnPpVerifyConfirmCancel').on('click', function () {
        closePpWorkflowConfirmModal('dvPpVerifyConfirmModal');
    });
    $('#btnPpApproveConfirmYes').on('click', executePpReviewApprove);
    $('#btnPpApproveConfirmCancel').on('click', function () {
        closePpWorkflowConfirmModal('dvPpApproveConfirmModal');
    });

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
