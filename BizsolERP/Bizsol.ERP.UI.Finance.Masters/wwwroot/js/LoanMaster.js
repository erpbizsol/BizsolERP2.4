import { BizSolHelperFunction } from '../../Bizsol.WebERP.UI.Shared/js/HelperFunction.js';
import { MenuService } from '../../Bizsol.WebERP.UI.Shared/js/JSServices/MenuServices.js';
import { LoanMasterService } from '../../Bizsol.WebERP.UI.Shared/js/JSServices/LoanMasterService.js';
import { AttachmentControlService } from '../../Bizsol.WebERP.UI.Shared/js/JSServices/_AttachmentControlService.js';

var G_LM_ModuleName = 'Loan Master';
var G_LM_SourceRows = [];
var G_LM_DetailMode = 'list';
var G_LM_LedgerRows = [];
var G_LM_EMIRows = [];
var G_LM_SavedROI = null;
var G_LM_OriginalLoanDate = '';
var G_LM_OriginalSanctionDate = '';
var G_LM_EmiCalculated = false;
var LM_ATTACH_MASTER = 'LoanMaster';
var LM_MAX_LOAN_AMOUNT = 100000000;
var LM_MAX_LOAN_MONTHS = 600;

function getFinancialYear() {
    return BizSolHelperFunction.getFinancialYear();
}
function firstArray(payload) {
    if (!payload) return [];
    if (Array.isArray(payload)) {
        if (payload.length && Array.isArray(payload[0]) && payload[0].length && typeof payload[0][0] === 'object') {
            return payload[0];
        }
        return payload;
    }
    if (payload.$values && Array.isArray(payload.$values)) return payload.$values;
    if (payload.data && Array.isArray(payload.data)) return payload.data;
    if (payload.Data && Array.isArray(payload.Data)) return payload.Data;
    if (payload.value && Array.isArray(payload.value)) return payload.value;
    if (payload.Value && Array.isArray(payload.Value)) return payload.Value;
    if (payload.result && Array.isArray(payload.result)) return payload.result;
    return [];
}
function firstRecord(payload) {
    var arr = firstArray(payload);
    if (arr.length) return arr[0];
    if (payload && typeof payload === 'object' && !Array.isArray(payload)) return payload;
    return null;
}
function pick(obj, keys, fallback) {
    if (!obj) return fallback;
    for (var i = 0; i < keys.length; i++) {
        var v = obj[keys[i]];
        if (v !== undefined && v !== null && String(v).trim() !== '') return v;
    }
    return fallback;
}
function pickNum(obj, keys, fallback) {
    var v = pick(obj, keys, null);
    if (v === null || v === undefined || v === '') return fallback;
    var n = parseFloat(String(v).replace(/,/g, ''));
    return isNaN(n) ? fallback : n;
}
function round2(n) {
    var x = Math.round((Number(n) || 0) * 100) / 100;
    return isFinite(x) ? x : 0;
}
function fmtAmt(n) {
    return round2(n).toFixed(2);
}
function toIsoDate(val) {
    if (val == null || val === '') return '';
    if (typeof val === 'string') {
        var s = val.trim();
        if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
        var d1 = new Date(s);
        if (!isNaN(d1.getTime())) return d1.toISOString().slice(0, 10);
        return '';
    }
    try {
        var d = val instanceof Date ? val : new Date(val);
        return isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
    } catch (e) {
        return '';
    }
}
function displayDate(val) {
    var iso = toIsoDate(val);
    if (!iso) return '';
    var p = iso.split('-');
    return p[2] + '/' + p[1] + '/' + p[0];
}
function todayIso() {
    try {
        var server = BizSolHelperFunction.getCurrentDate();
        var iso = toIsoDate(server);
        if (iso) return iso;
    } catch (e) {}
    var d = new Date();
    return d.toISOString().slice(0, 10);
}
function parseAmtText(val) {
    var s = String(val == null ? '' : val).replace(/,/g, '').trim();
    if (!s || s === '.') return 0;
    var n = parseFloat(s);
    return isNaN(n) || !isFinite(n) ? 0 : round2(n);
}
function round4(n) {
    var x = Math.round((Number(n) || 0) * 10000) / 10000;
    return isFinite(x) ? x : 0;
}
function parseRoiText(val) {
    var s = String(val == null ? '' : val).replace(/,/g, '').trim();
    if (!s || s === '.') return 0;
    var n = parseFloat(s);
    return isNaN(n) || !isFinite(n) ? 0 : round4(n);
}
function fmtRoi(n) {
    return round4(n).toFixed(4);
}
function esc(s) {
    return String(s == null ? '' : s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function addMonths(iso, months) {
    var p = String(iso || '').split('-');
    if (p.length < 3) return iso;
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    var day = d.getDate();
    d.setMonth(d.getMonth() + months);
    if (d.getDate() < day) d.setDate(0);
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var dd = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + dd;
}
function frequencyMonths(freq) {
    switch (String(freq || '')) {
        case 'Quarterly': return 3;
        case 'Half-yearly': return 6;
        case 'Yearly': return 12;
        default: return 1;
    }
}
function periodUnitLabel(freq) {
    switch (String(freq || '')) {
        case 'Quarterly': return 'Quarters';
        case 'Half-yearly': return 'Half-years';
        case 'Yearly': return 'Years';
        default: return 'Months';
    }
}
function periodFraction(freq) {
    return frequencyMonths(freq) / 12;
}
function loanPeriodUnits() {
    return parseInt($('#txtLoanPeriod').val() || '0', 10) || 0;
}
function loanPeriodMonths() {
    return loanPeriodUnits() * frequencyMonths($('#ddlRepaymentFrequency').val());
}
function repaymentCount() {
    var units = loanPeriodUnits();
    return units > 0 ? units : 0;
}
function refreshPeriodLabels() {
    var freq = ($('#ddlRepaymentFrequency').val() || '').toString();
    var unit = periodUnitLabel(freq);
    $('#lblLoanPeriod').html('Loan Period (' + unit + ') <span class="text-danger">*</span>');
    var n = repaymentCount();
    $('#txtRepaymentPeriod').val(n > 0 ? (n + ' ' + (freq || 'instalments')) : '');
}
function isDateOnOrBeforeToday(iso) {
    return !!iso && iso <= todayIso();
}
function applyDateCaps() {
    var today = todayIso();
    $('#txtLoanDate, #txtSanctionDate').attr('max', today);
}
function lockPastDate($input, originalIso) {
    var today = todayIso();
    $input.attr('max', today);
    if (G_LM_DetailMode === 'edit' && originalIso && originalIso < today) {
        $input.val(originalIso).prop('readonly', true);
    } else if (G_LM_DetailMode !== 'view') {
        $input.prop('readonly', false);
    }
}
function showModal(id) {
    try {
        var el = document.getElementById(id);
        if (window.bootstrap && window.bootstrap.Modal) {
            window.bootstrap.Modal.getOrCreateInstance(el).show();
        } else {
            $('#' + id).modal('show');
        }
    } catch (e) {
        $('#' + id).modal('show');
    }
}
function hideModal(id) {
    try {
        var el = document.getElementById(id);
        if (window.bootstrap && window.bootstrap.Modal) {
            var m = window.bootstrap.Modal.getInstance(el);
            if (m) m.hide();
        } else {
            $('#' + id).modal('hide');
        }
    } catch (e) {
        $('#' + id).modal('hide');
    }
}
function destroySelect2($sel) {
    if (!$sel || !$sel.length) return;
    try {
        if ($sel.data('select2')) $sel.select2('destroy');
    } catch (e) {}
    $sel.removeClass('select2-hidden-accessible');
    $sel.removeAttr('data-select2-id tabindex aria-hidden');
    $sel.siblings('.select2-container').remove();
}
function bindSelect2($sel, placeholder) {
    if (!$sel.length || typeof $.fn.select2 !== 'function') return;
    var current = $sel.val();
    destroySelect2($sel);
    $sel.select2({
        width: '100%',
        placeholder: placeholder || 'Search…',
        allowClear: true,
        minimumResultsForSearch: 0,
        dropdownParent: $('#loanDetailPanel').length ? $('#loanDetailPanel') : $(document.body)
    });
    $sel.off('select2:open.lmAlign').on('select2:open.lmAlign', function () {
        var $container = $sel.next('.select2-container');
        var $dd = $('.select2-container--open .select2-dropdown');
        var w = $container.outerWidth();
        if (w) $dd.css('min-width', w + 'px');
        $('.select2-container--open, .select2-dropdown').css('z-index', 20050);
    });
    if (current != null && current !== '') $sel.val(current);
    if ($sel.data('select2')) $sel.trigger('change.select2');
}
function setSelectValue($sel, value) {
    if (!$sel || !$sel.length) return;
    $sel.val(value == null ? '' : String(value));
    if ($sel.data('select2')) $sel.trigger('change.select2');
}
function matchSelectOption($sel, val) {
    if (!$sel || !$sel.length) return '';
    var wantRaw = String(val == null ? '' : val).trim();
    if (!wantRaw) return '';
    var wantCode = loanTypeCode(wantRaw);
    var wantFull = normalizeLoanType(wantRaw);
    var found = '';
    $sel.find('option').each(function () {
        var ov = String(this.value || '').trim();
        var ot = String($(this).text() || '').trim();
        if (!ov && !ot) return;
        if (ov === wantRaw || ot === wantRaw) {
            found = ov;
            return false;
        }
        if (wantCode && (loanTypeCode(ov) === wantCode || loanTypeCode(ot) === wantCode)) {
            found = ov;
            return false;
        }
        if (wantFull && (normalizeLoanType(ov) === wantFull || normalizeLoanType(ot) === wantFull)) {
            found = ov;
            return false;
        }
    });
    return found;
}
function showValidationToasts(messages) {
    if (!messages || !messages.length) return;
    if (typeof toastr === 'undefined') return;
    messages.slice().reverse().forEach(function (msg) {
        if (msg) toastr.warning(msg);
    });
}
function isY(val) {
    if (val === true || val === 1) return true;
    var s = val == null ? '' : String(val).trim().toUpperCase();
    return s === 'Y' || s === 'YES' || s === '1' || s === 'TRUE';
}
function currentLenderNature() {
    return ($('#ddlLenderNature').val() || '').toString().trim();
}
function currentLoanTenure() {
    return ($('#ddlLoanTenure').val() || '').toString().trim();
}
function normalizeLoanType(val) {
    var s = String(val || '').trim();
    if (!s) return '';
    var u = s.toUpperCase().replace(/[-_]/g, ' ').replace(/\s+/g, ' ');
    if (u === 'TL' || u === 'TER' || u === 'TERM' || u === 'TERM LOAN') return 'Term Loan';
    if (u === 'CC' || u === 'CAS' || u === 'CASH' || u === 'CASH CREDIT') return 'Cash Credit';
    return s;
}
function loanTypeCode(val) {
    var full = normalizeLoanType(val);
    if (full === 'Term Loan') return 'TL';
    if (full === 'Cash Credit') return 'CC';
    return '';
}
function currentLoanType() {
    var $sel = $('#ddlLoanType');
    var v = ($sel.val() || '').toString().trim();
    if (!v) v = ($sel.find('option:selected').text() || '').trim();
    return normalizeLoanType(v);
}
function selectedLoanTypeCode() {
    var $sel = $('#ddlLoanType');
    var v = ($sel.val() || '').toString().trim();
    var code = loanTypeCode(v);
    if (code === 'TL' || code === 'CC') return code;
    var text = ($sel.find('option:selected').text() || '').trim();
    code = loanTypeCode(text);
    return (code === 'TL' || code === 'CC') ? code : '';
}

function applyHeaderVisibility() {
    var nature = currentLenderNature();
    var type = currentLoanType();
    $('#fgLoanType').show();
    $('#lblLoanDate').html(
        (nature === 'Unsecured' ? 'Effective Date' : 'Loan Date') +
        ' <span class="text-danger">*</span>'
    );
    $('#secTermLoan').toggle(type === 'Term Loan');
    $('#secCashCredit').toggle(type === 'Cash Credit');
}

function renderEmiGrid() {
    var $tb = $('#tblEMISchedule tbody');
    if (!$tb.length) return;
    var rows = G_LM_EMIRows || [];
    var show = rows.length > 0 && (G_LM_DetailMode === 'view' || G_LM_EmiCalculated);
    var $wrap = $('#emiScheduleWrap');
    if (!$wrap.length) $wrap = $('#tblEMISchedule').closest('.lm-grid-wrap');
    $wrap.toggle(show);
    $tb.empty();
    if (!show) return;
    rows.forEach(function (r) {
        $tb.append(
            '<tr>' +
            '<td>' + esc(r.InstalmentNo) + '</td>' +
            '<td>' + esc(displayDate(r.DueDate)) + '</td>' +
            '<td class="lm-num">' + esc(fmtAmt(r.OpeningPrincipal)) + '</td>' +
            '<td class="lm-num">' + esc(fmtAmt(r.EMIAmount)) + '</td>' +
            '<td class="lm-num">' + esc(fmtAmt(r.InterestAmount)) + '</td>' +
            '<td class="lm-num">' + esc(fmtAmt(r.PrincipalAmount)) + '</td>' +
            '<td class="lm-num">' + esc(fmtAmt(r.ClosingPrincipal)) + '</td>' +
            '</tr>'
        );
    });
}

function clearInvalidMarks() {
    $('#loanDetailPanel .is-invalid').removeClass('is-invalid');
    $('#loanDetailPanel .select2-selection.is-invalid').removeClass('is-invalid');
}

function focusInvalidField(fieldId) {
    if (!fieldId) return;
    var $first = $('#' + fieldId);
    if (!$first.length) return;
    $first.addClass('is-invalid');
    if ($first.data('select2')) {
        $first.next('.select2-container').find('.select2-selection').addClass('is-invalid');
        try { $first.select2('open'); } catch (e) { $first.focus(); }
    } else {
        $first.trigger('focus');
    }
}

function buildEmiSchedule() {
    var amount = parseAmtText($('#txtLoanAmount').val());
    var n = repaymentCount();
    var emi = parseAmtText($('#txtEMIAmount').val());
    var freq = ($('#ddlRepaymentFrequency').val() || '').toString();
    var sanction = $('#txtSanctionDate').val() || '';
    var roi = parseRoiText($('#txtROI').val());
    if (!(amount > 0) || !(n > 0) || !(emi > 0) || !freq || !sanction || !(roi > 0)) {
        return { ok: false, error: '', rows: [] };
    }
    var step = frequencyMonths(freq);
    var rate = roi / 100 * periodFraction(freq);
    var opening = amount;
    var rows = [];
    var previous = G_LM_EMIRows || [];
    for (var i = 1; i <= n; i++) {
        var interest = round2(opening * rate);
        var isLast = i === n;
        var principal;
        var pay;
        if (!isLast) {
            if (emi <= interest) {
                return { ok: false, error: 'EMI Amount must be greater than the instalment interest.', rows: [] };
            }
            principal = round2(emi - interest);
            if (principal >= opening) {
                principal = opening;
                pay = round2(principal + interest);
            } else {
                pay = emi;
            }
        } else {
            principal = opening;
            pay = round2(principal + interest);
            if (pay > emi + 1) {
                return { ok: false, error: 'EMI Amount is insufficient to repay the loan within the selected period.', rows: [] };
            }
        }
        var closing = round2(opening - principal);
        if (closing < 0) closing = 0;
        var old = previous[i - 1] || null;
        rows.push({
            Code: old ? (parseInt(old.Code, 10) || 0) : 0,
            InstalmentNo: i,
            DueDate: addMonths(sanction, i * step),
            OpeningPrincipal: opening,
            EMIAmount: pay,
            InterestAmount: interest,
            PrincipalAmount: principal,
            ClosingPrincipal: closing,
            AmountReceived: old ? (old.AmountReceived || 0) : 0
        });
        opening = closing;
        if (opening <= 0) break;
    }
    if (opening > 0) {
        return { ok: false, error: 'EMI Amount is insufficient to repay the loan within the selected period.', rows: [] };
    }
    return { ok: true, error: '', rows: rows };
}

function calculateEmiSchedule() {
    var errors = validateBeforeSave(false);
    if (errors.length) {
        G_LM_EmiCalculated = false;
        renderEmiGrid();
        showValidationToasts(errors);
        return;
    }
    var result = buildEmiSchedule();
    if (!result.ok) {
        G_LM_EmiCalculated = false;
        renderEmiGrid();
        if (result.error) {
            showValidationToasts([result.error]);
            focusInvalidField('txtEMIAmount');
        }
        return;
    }
    G_LM_EMIRows = result.rows;
    G_LM_EmiCalculated = true;
    refreshPeriodLabels();
    renderEmiGrid();
    if (typeof toastr !== 'undefined') toastr.success('Instalment schedule calculated.');
}

function setDetailFormMode(mode) {
    G_LM_DetailMode = mode;
    var ro = mode === 'view';
    $('#loanDetailPanel').toggleClass('lm-readonly', ro);
    $('#loanDetailPanel input, #loanDetailPanel select, #loanDetailPanel textarea').prop('disabled', ro);
    $('#chkRenewed').prop('disabled', ro);
    try {
        $('#loanDetailPanel select').each(function () {
            if ($(this).data('select2')) $(this).prop('disabled', ro);
        });
    } catch (e) {}
    $('#btnSaveLoan, #btnClearLoan, #btnCalculateEMI').toggle(!ro);
    $('#btnPickRepaymentSchedule, #btnPickSanctionLetter').toggle(!ro);
    var lockType = mode === 'edit' || mode === 'view';
    $('#ddlLoanType').prop('disabled', lockType);
    try {
        if ($('#ddlLoanType').data('select2')) $('#ddlLoanType').prop('disabled', lockType);
    } catch (e) {}
    applyDateCaps();
    lockPastDate($('#txtLoanDate'), G_LM_OriginalLoanDate);
    lockPastDate($('#txtSanctionDate'), G_LM_OriginalSanctionDate);
}

function showListPanel() {
    $('#loanListPanel').show();
    $('#loanDetailPanel').hide();
    G_LM_DetailMode = 'list';
    refreshLoanGrid();
}
function showDetailPanel(mode) {
    $('#loanListPanel').hide();
    $('#loanDetailPanel').show();
    bindHeaderDropdowns();
    setDetailFormMode(mode);
}

function buildActionHtml(code) {
    return (
        '<div class="pm-actions">' +
        '<button type="button" class="pm-icon-btn view" title="View" onclick="Loan_OpenView(' + code + ')"><i class="fas fa-eye"></i></button>' +
        '<button type="button" class="pm-icon-btn edit" title="Edit" onclick="Loan_OpenEdit(' + code + ')"><i class="fas fa-pencil-alt"></i></button>' +
        '<button type="button" class="pm-icon-btn attach" title="Attachment" onclick="ViewAttachment_LoanMaster(' + code + ')"><i class="fa fa-paperclip"></i></button>' +
        '<button type="button" class="pm-icon-btn del" title="Delete" onclick="Loan_OpenDelete(' + code + ')"><i class="fas fa-trash-alt"></i></button>' +
        '</div>'
    );
}
function mapRowForGrid(item, idx) {
    var code = item.Code != null ? Number(item.Code) : Number(item.code) || 0;
    return {
        Code: code,
        'S.No.': idx + 1,
        'Ledger Name': pick(item, ['LedgerName', 'ledgerName', 'AccountDesp'], ''),
        'Lender Nature': pick(item, ['LenderNature', 'lenderNature'], ''),
        'Loan Tenure': pick(item, ['LoanTenure', 'loanTenure'], ''),
        'Loan Type': normalizeLoanType(pick(item, ['LoanType', 'loanType'], '')) || '—',
        'Loan Date': displayDate(pick(item, ['LoanDate', 'loanDate', 'EffectiveDate', 'effectiveDate'], '')),
        Action: buildActionHtml(code)
    };
}
function applyLoanSearch(rows) {
    var q = ($('#loanSearch').val() || '').toLowerCase().trim();
    if (!q) return (rows || []).slice();
    return (rows || []).filter(function (r) {
        return (
            String(pick(r, ['LedgerName', 'ledgerName', 'AccountDesp'], '')).toLowerCase().indexOf(q) >= 0 ||
            String(pick(r, ['LenderNature', 'lenderNature'], '')).toLowerCase().indexOf(q) >= 0 ||
            String(normalizeLoanType(pick(r, ['LoanType', 'loanType'], ''))).toLowerCase().indexOf(q) >= 0 ||
            String(loanTypeCode(pick(r, ['LoanType', 'loanType'], ''))).toLowerCase().indexOf(q) >= 0 ||
            String(pick(r, ['LoanTenure', 'loanTenure'], '')).toLowerCase().indexOf(q) >= 0
        );
    });
}
function bindLoanGridData(filteredRows) {
    var rows = filteredRows || [];
    if (!rows.length) {
        $('#table-header-LoanMaster').empty();
        $('#table-body-LoanMaster').html(
            '<tr><td colspan="8" style="text-align:center;padding:40px;color:var(--text-muted);">No records found. Click <strong>Create New</strong> to add.</td></tr>'
        );
        $('#paginator-LoanMaster').empty();
        return;
    }
    var mapped = rows.map(function (item, idx) { return mapRowForGrid(item, idx); });
    var StringFilterColumn = ['Ledger Name', 'Lender Nature', 'Loan Tenure', 'Loan Type'];
    var NumericFilterColumn = [];
    var DateFilterColumn = ['Loan Date'];
    var hiddenColumns = ['Code'];
    var ColumnAlignment = {
        'S.No.': 'center;min-width:52px;white-space:nowrap;',
        Action: 'center;min-width:168px;white-space:nowrap;'
    };
    if (typeof window.columnFilters === 'object' && window.columnFilters !== null) {
        window.columnFilters = {};
    }
    BizsolCustomFilterGrid.CreateDataTable(
        'table-header-LoanMaster',
        'table-body-LoanMaster',
        mapped,
        false,
        [],
        StringFilterColumn,
        NumericFilterColumn,
        DateFilterColumn,
        [],
        hiddenColumns,
        ColumnAlignment,
        true,
        null,
        null
    );
}
function refreshLoanGrid() {
    LoanMasterService.GetLoanMasterList('')
        .then(function (res) {
            G_LM_SourceRows = firstArray(res);
            bindLoanGridData(applyLoanSearch(G_LM_SourceRows));
        })
        .catch(function () {
            G_LM_SourceRows = [];
            bindLoanGridData([]);
            if (typeof toastr !== 'undefined') toastr.error('Could not load Loan Master list.');
        });
}

function bindLedgerDropdown(selectedCode) {
    var $sel = $('#ddlLedger');
    var current = selectedCode != null ? String(selectedCode) : String($sel.val() || '');
    $sel.empty();
    $sel.append(new Option('-- Select Ledger --', ''));
    (G_LM_LedgerRows || []).forEach(function (item) {
        var code = pick(item, ['Code', 'code', 'AccountMaster_Code', 'accountMaster_Code', 'LedgerMaster_Code', 'ledgerMaster_Code', 'Value', 'value'], '');
        var name = pick(item, ['LedgerName', 'ledgerName', 'AccountDesp', 'accountDesp', 'Text', 'text'], '');
        if (!name) return;
        if (!code) code = name;
        $sel.append(new Option(name, String(code)));
    });
    bindSelect2($sel, '-- Select Ledger --');
    if (current && current !== '0') setSelectValue($sel, current);
}
function bindHeaderDropdowns() {
    if (!$('#loanDetailPanel').is(':visible')) return;
    bindSelect2($('#ddlLenderNature'), '-- Select --');
    bindSelect2($('#ddlLoanTenure'), '-- Select --');
    bindSelect2($('#ddlLoanType'), '-- Select --');
}
function loadLedgerDropdown() {
    return LoanMasterService.GetLedgerList()
        .then(function (res) {
            G_LM_LedgerRows = firstArray(res);
            bindLedgerDropdown($('#ddlLedger').val());
        })
        .catch(function () {
            G_LM_LedgerRows = [];
            bindLedgerDropdown('');
            if (typeof toastr !== 'undefined') toastr.warning('Could not load Account Master ledgers.');
        });
}

function asRecords(val) {
    var arr = firstArray(val);
    if (arr.length) return arr;
    if (val && typeof val === 'object' && !Array.isArray(val) &&
        (val.Code != null || val.code != null || val.AccountMaster_Code != null || val.accountMaster_Code != null ||
            val.LoanMaster_Code != null || val.loanMaster_Code != null)) {
        return [val];
    }
    return [];
}
function namedArray(root, keys) {
    for (var i = 0; i < keys.length; i++) {
        if (root && root[keys[i]] != null) {
            var rows = asRecords(root[keys[i]]);
            if (rows.length) return rows;
        }
    }
    return [];
}

function unwrapShowData(res) {
    var root = res;
    if (root && root.data && typeof root.data === 'object') root = root.data;
    else if (root && root.Data && typeof root.Data === 'object') root = root.Data;

    var header = [];
    var term = [];
    var cc = [];
    var txn = [];

    if (Array.isArray(root) && root.length && (Array.isArray(root[0]) || (root[0] && root[0].$values))) {
        header = firstArray(root[0]);
        term = root.length > 1 ? firstArray(root[1]) : [];
        cc = root.length > 2 ? firstArray(root[2]) : [];
        txn = root.length > 3 ? firstArray(root[3]) : [];
    } else if (root && typeof root === 'object') {
        header = namedArray(root, ['loanMaster', 'LoanMaster', 'header', 'Header']);
        if (!header.length) {
            var rec = firstRecord(root);
            if (rec && (rec.LedgerMaster_Code != null || rec.ledgerMaster_Code != null || rec.AccountMaster_Code != null || rec.Code != null)) {
                header = [rec];
            }
        }
        term = namedArray(root, ['loanTermSetup', 'LoanTermSetup', 'termLoanDetails', 'TermLoanDetails']);
        cc = namedArray(root, ['loanCashCreditDetails', 'LoanCashCreditDetails', 'cashCreditDetails', 'CashCreditDetails']);
        txn = namedArray(root, ['loanTransaction', 'LoanTransaction', 'emiSchedule', 'EMISchedule']);
    }
    return {
        header: header[0] || null,
        term: term[0] || null,
        cc: cc[0] || null,
        txn: txn
    };
}

function inferLoanType(pack) {
    var fromHeader = normalizeLoanType(pick(pack.header || {}, ['LoanType', 'loanType'], ''));
    if (fromHeader === 'Term Loan' || fromHeader === 'Cash Credit') return fromHeader;
    var t = pack.term || {};
    var cc = pack.cc || {};
    if (pickNum(t, ['LoanAmount', 'loanAmount'], 0) > 0 || pickNum(t, ['LoanPeriod', 'loanPeriod'], 0) > 0) {
        return 'Term Loan';
    }
    if (pickNum(cc, ['SanctionedLimit', 'sanctionedLimit'], 0) > 0 || pick(cc, ['LimitValidFrom', 'limitValidFrom'], '')) {
        return 'Cash Credit';
    }
    return '';
}

function populateForm(pack) {
    var h = pack.header || {};
    $('#hfLoanMaster_Code').val(pick(h, ['Code', 'code'], 0));
    $('#hfLoanNo').val(pick(h, ['LoanNo', 'loanNo'], ''));
    bindLedgerDropdown(pick(h, ['AccountMaster_Code', 'accountMaster_Code', 'LedgerMaster_Code', 'ledgerMaster_Code'], ''));
    setSelectValue($('#ddlLenderNature'), pick(h, ['LenderNature', 'lenderNature'], ''));
    setSelectValue($('#ddlLoanTenure'), pick(h, ['LoanTenure', 'loanTenure'], ''));
    setSelectValue($('#ddlLoanType'), matchSelectOption($('#ddlLoanType'), inferLoanType(pack)));
    G_LM_OriginalLoanDate = toIsoDate(pick(h, ['LoanDate', 'loanDate', 'EffectiveDate', 'effectiveDate'], ''));
    $('#txtLoanDate').val(G_LM_OriginalLoanDate);

    var t = pack.term || {};
    $('#txtLoanAmount').val(t.LoanAmount != null || t.loanAmount != null ? fmtAmt(pickNum(t, ['LoanAmount', 'loanAmount'], 0)) : '');
    $('#ddlRepaymentFrequency').val(pick(t, ['RepaymentFrequency', 'repaymentFrequency'], pick(h, ['RepaymentFrequency', 'repaymentFrequency'], '')));
    var storedMonths = parseInt(pick(t, ['LoanPeriod', 'loanPeriod', 'LoanPeriodMonths', 'loanPeriodMonths'], 0), 10) || 0;
    var unitMonths = frequencyMonths($('#ddlRepaymentFrequency').val());
    $('#txtLoanPeriod').val(storedMonths > 0 && unitMonths > 0 ? Math.max(1, Math.round(storedMonths / unitMonths)) : '');
    G_LM_OriginalSanctionDate = toIsoDate(pick(t, ['SanctionDate', 'sanctionDate'], ''));
    $('#txtSanctionDate').val(G_LM_OriginalSanctionDate);
    $('#txtExpiryDate').val(toIsoDate(pick(t, ['ExpiryDate', 'expiryDate'], '')));
    $('#txtEMIAmount').val(t.EMIAmount != null || t.emiAmount != null ? fmtAmt(pickNum(t, ['EMIAmount', 'emiAmount'], 0)) : '');
    var roiVal = pickNum(h, ['InterestRate', 'interestRate'], pickNum(t, ['InterestRate', 'interestRate'], null));
    $('#txtROI').val(roiVal != null && roiVal !== '' ? fmtRoi(roiVal) : '');
    G_LM_SavedROI = roiVal;
    $('#txtROIEffectiveDate').val(toIsoDate(pick(t, ['SanctionDate', 'sanctionDate'], pick(h, ['LoanDate', 'loanDate'], ''))));

    G_LM_EMIRows = (pack.txn || []).map(function (r, idx) {
        return {
            Code: pickNum(r, ['Code', 'code'], 0),
            InstalmentNo: idx + 1,
            DueDate: toIsoDate(pick(r, ['EMIDate', 'emiDate', 'DueDate', 'dueDate'], '')),
            OpeningPrincipal: 0,
            EMIAmount: pickNum(r, ['EMIAmount', 'emiAmount'], 0),
            InterestAmount: pickNum(r, ['InterestAmount', 'interestAmount'], 0),
            PrincipalAmount: pickNum(r, ['PrincipalAmount', 'principalAmount'], 0),
            ClosingPrincipal: 0,
            AmountReceived: pickNum(r, ['AmountReceived', 'amountReceived'], 0)
        };
    });
    var runningOpen = pickNum(t, ['LoanAmount', 'loanAmount'], pickNum(h, ['LoanAmount', 'loanAmount'], 0));
    G_LM_EMIRows.forEach(function (row) {
        row.OpeningPrincipal = runningOpen;
        row.ClosingPrincipal = round2(runningOpen - (Number(row.PrincipalAmount) || 0));
        runningOpen = row.ClosingPrincipal;
    });

    var cc = pack.cc || {};
    $('#txtSanctionedLimit').val(cc.SanctionedLimit != null || cc.sanctionedLimit != null ? fmtAmt(pickNum(cc, ['SanctionedLimit', 'sanctionedLimit'], 0)) : '');
    $('#txtLimitValidFrom').val(toIsoDate(pick(cc, ['LimitValidFrom', 'limitValidFrom'], '')));
    $('#txtLimitValidTo').val(toIsoDate(pick(cc, ['LimitValidTo', 'limitValidTo'], '')));
    $('#chkRenewed').prop('checked', isY(pick(cc, ['IsRenewed', 'isRenewed'], 'N')));

    applyHeaderVisibility();
    refreshPeriodLabels();
    G_LM_EmiCalculated = (G_LM_DetailMode === 'view' || G_LM_DetailMode === 'edit') && G_LM_EMIRows.length > 0;
    renderEmiGrid();
}

function loadEditRecord(code, mode) {
    return LoanMasterService.GetLoanMasterByCode(code)
        .then(function (res) {
            var pack = unwrapShowData(res);
            if (!pack.header) {
                if (typeof toastr !== 'undefined') toastr.warning('Record not found.');
                return;
            }
            return loadLedgerDropdown().then(function () {
                populateForm(pack);
                setDetailFormMode(mode || 'edit');
            });
        })
        .catch(function () {
            if (typeof toastr !== 'undefined') toastr.warning('Could not load record from server.');
        });
}

function clearForm() {
    $('#hfLoanMaster_Code').val('0');
    $('#hfLoanNo').val('');
    bindLedgerDropdown('');
    setSelectValue($('#ddlLedger'), '');
    setSelectValue($('#ddlLenderNature'), '');
    setSelectValue($('#ddlLoanTenure'), '');
    setSelectValue($('#ddlLoanType'), '');
    $('#ddlLoanType').trigger('change');
    $('#txtLoanDate, #txtLoanAmount, #txtLoanPeriod, #txtSanctionDate, #txtExpiryDate, #txtEMIAmount, #txtROI, #txtROIEffectiveDate, #txtRepaymentPeriod').val('');
    $('#ddlRepaymentFrequency').val('');
    $('#txtSanctionedLimit, #txtLimitValidFrom, #txtLimitValidTo').val('');
    $('#chkRenewed').prop('checked', false);
    G_LM_EMIRows = [];
    G_LM_SavedROI = null;
    G_LM_OriginalLoanDate = '';
    G_LM_OriginalSanctionDate = '';
    G_LM_EmiCalculated = false;
    $('#txtLoanDate, #txtSanctionDate').prop('readonly', false);
    applyDateCaps();
    applyHeaderVisibility();
    refreshPeriodLabels();
    clearInvalidMarks();
    renderEmiGrid();
}

function validateBeforeSave(requireSchedule) {
    var errors = [];
    var firstFieldId = '';
    function addError(fieldId, message) {
        if (!message) return;
        errors.push(message);
        if (!firstFieldId) firstFieldId = fieldId;
    }
    clearInvalidMarks();

    var ledger = selectedLedgerCode();
    if (!ledger) {
        addError('ddlLedger', 'Please select a valid Ledger Name from Account Master.');
    }
    var nature = currentLenderNature();
    if (nature !== 'Secured' && nature !== 'Unsecured') {
        addError('ddlLenderNature', 'Lender Nature is required.');
    }
    var tenure = currentLoanTenure();
    if (tenure !== 'Long-term' && tenure !== 'Short-term') {
        addError('ddlLoanTenure', 'Loan Tenure is required.');
    }
    var type = currentLoanType();
    if (type !== 'Term Loan' && type !== 'Cash Credit') {
        addError('ddlLoanType', 'Please select Term Loan or Cash Credit.');
    }
    var loanDate = $('#txtLoanDate').val();
    if (!loanDate) {
        addError('txtLoanDate', nature === 'Unsecured' ? 'Effective Date is mandatory.' : 'Loan Date is mandatory.');
    } else if (!isDateOnOrBeforeToday(loanDate)) {
        addError('txtLoanDate', (nature === 'Unsecured' ? 'Effective Date' : 'Loan Date') + ' must be today or earlier.');
    } else if (G_LM_DetailMode === 'edit' && G_LM_OriginalLoanDate && G_LM_OriginalLoanDate < todayIso() && loanDate !== G_LM_OriginalLoanDate) {
        addError('txtLoanDate', 'A past ' + (nature === 'Unsecured' ? 'Effective Date' : 'Loan Date') + ' cannot be changed.');
    }
    if (type === 'Term Loan') {
        var loanAmt = parseAmtText($('#txtLoanAmount').val());
        if (!(loanAmt > 0)) {
            addError('txtLoanAmount', 'Loan Amount must be greater than 0.');
        } else if (loanAmt > LM_MAX_LOAN_AMOUNT) {
            addError('txtLoanAmount', 'Loan Amount cannot exceed ₹10 crore.');
        }
        var san = $('#txtSanctionDate').val();
        var exp = $('#txtExpiryDate').val();
        if (!san) {
            addError('txtSanctionDate', 'Sanction Date is mandatory.');
        } else if (!isDateOnOrBeforeToday(san)) {
            addError('txtSanctionDate', 'Sanction Date must be today or earlier.');
        } else if (G_LM_DetailMode === 'edit' && G_LM_OriginalSanctionDate && G_LM_OriginalSanctionDate < todayIso() && san !== G_LM_OriginalSanctionDate) {
            addError('txtSanctionDate', 'A past Sanction Date cannot be changed.');
        }
        if (!exp) {
            addError('txtExpiryDate', 'Expiry Date is mandatory.');
        } else if (san && exp <= san) {
            addError('txtExpiryDate', 'Expiry Date must be after Sanction Date.');
        }
        var freq = ($('#ddlRepaymentFrequency').val() || '').toString();
        if (['Monthly', 'Quarterly', 'Half-yearly', 'Yearly'].indexOf(freq) < 0) {
            addError('ddlRepaymentFrequency', 'Select a repayment frequency.');
        }
        if (!(loanPeriodUnits() > 0)) {
            addError('txtLoanPeriod', 'Loan Period must be greater than 0.');
        } else if (loanPeriodMonths() > LM_MAX_LOAN_MONTHS) {
            addError('txtLoanPeriod', 'Loan Period cannot exceed 50 years.');
        }
        if (!(parseAmtText($('#txtEMIAmount').val()) > 0)) {
            addError('txtEMIAmount', 'EMI Amount must be greater than 0.');
        }
        var roi = parseRoiText($('#txtROI').val());
        if (!(roi > 0)) {
            addError('txtROI', 'ROI % is required.');
        } else if (roi > 100) {
            addError('txtROI', 'ROI % cannot exceed 100%.');
        }
        if (requireSchedule !== false) {
            if (!G_LM_EmiCalculated || !(G_LM_EMIRows || []).length) {
                addError('btnCalculateEMI', 'Click Calculate to generate the instalment schedule.');
            } else {
                var lastRow = G_LM_EMIRows[G_LM_EMIRows.length - 1];
                if (lastRow && Number(lastRow.ClosingPrincipal) > 0) {
                    addError('txtEMIAmount', 'EMI Amount is insufficient to repay the loan within the selected period.');
                }
            }
        }
    }
    if (type === 'Cash Credit') {
        var ccAmt = parseAmtText($('#txtSanctionedLimit').val());
        if (!(ccAmt > 0)) {
            addError('txtSanctionedLimit', 'Sanctioned Limit must be greater than 0.');
        } else if (ccAmt > LM_MAX_LOAN_AMOUNT) {
            addError('txtSanctionedLimit', 'Sanctioned Limit cannot exceed ₹10 crore.');
        }
        var from = $('#txtLimitValidFrom').val();
        var to = $('#txtLimitValidTo').val();
        if (!from) {
            addError('txtLimitValidFrom', 'Limit Valid From is mandatory.');
        }
        if (!to) {
            addError('txtLimitValidTo', 'Limit Valid To is mandatory.');
        } else if (from && to <= from) {
            addError('txtLimitValidTo', 'Limit Valid To must be after Limit Valid From.');
        }
    }

    if (firstFieldId) focusInvalidField(firstFieldId);
    return errors;
}

function selectedLedgerCode() {
    var $sel = $('#ddlLedger');
    var v = $sel.val();
    if (Array.isArray(v)) v = v.length ? v[0] : '';
    if (v == null || v === '') {
        v = $sel.find('option:selected').val();
    }
    var n = parseInt(v || '0', 10);
    return isFinite(n) && n > 0 ? n : 0;
}

function buildSavePayload() {
    var code = parseInt($('#hfLoanMaster_Code').val() || '0', 10) || 0;
    var ledger = selectedLedgerCode();
    var type = currentLoanType();
    var typeCode = selectedLoanTypeCode();
    var freq = type === 'Term Loan' ? ($('#ddlRepaymentFrequency').val() || '') : '';
    var loanAmount = type === 'Term Loan' ? parseAmtText($('#txtLoanAmount').val()) : 0;
    var firstInstallmentDate = (type === 'Term Loan' && (G_LM_EMIRows || []).length) ? (G_LM_EMIRows[0].DueDate || null) : null;
    var noOfInstallments = type === 'Term Loan' ? ((G_LM_EMIRows || []).length || repaymentCount()) : 0;
    var interestRate = type === 'Term Loan' ? parseRoiText($('#txtROI').val()) : 0;
    var loanNo = ($('#hfLoanNo').val() || '').trim();
    if (!loanNo) {
        var now = new Date();
        var pad = function (n, w) { return String(n).padStart(w || 2, '0'); };
        loanNo = 'LN' + now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate()) + pad(now.getHours()) + pad(now.getMinutes()) + pad(now.getSeconds()) + pad(now.getMilliseconds(), 3);
        $('#hfLoanNo').val(loanNo);
    }
    var header = [{
        Code: code,
        AccountMaster_Code: ledger,
        LedgerMaster_Code: ledger,
        code: code,
        accountMaster_Code: ledger,
        ledgerMaster_Code: ledger,
        LenderNature: currentLenderNature(),
        LoanTenure: currentLoanTenure(),
        LoanDate: $('#txtLoanDate').val() || null,
        LoanType: typeCode,
        loanType: typeCode,
        RepaymentFrequency: freq,
        LoanNo: loanNo,
        LoanAmount: loanAmount,
        FirstInstallmentDate: firstInstallmentDate,
        NoOfInstallments: noOfInstallments,
        InterestRate: interestRate,
        lenderNature: currentLenderNature(),
        loanTenure: currentLoanTenure(),
        loanDate: $('#txtLoanDate').val() || null,
        repaymentFrequency: freq,
        loanNo: loanNo,
        loanAmount: loanAmount,
        firstInstallmentDate: firstInstallmentDate,
        noOfInstallments: noOfInstallments,
        interestRate: interestRate
    }];
    var term = [];
    if (type === 'Term Loan') {
        term = [{
            code: 0,
            loanMaster_Code: code,
            loanAmount: parseAmtText($('#txtLoanAmount').val()),
            loanPeriod: loanPeriodMonths(),
            loanPeriodMonths: loanPeriodMonths(),
            sanctionDate: $('#txtSanctionDate').val() || null,
            expiryDate: $('#txtExpiryDate').val() || null,
            repaymentFrequency: $('#ddlRepaymentFrequency').val() || '',
            emiAmount: parseAmtText($('#txtEMIAmount').val()),
            repaymentScheduleFile: ''
        }];
    }
    var txn = [];
    if (type === 'Term Loan') {
        txn = (G_LM_EMIRows || []).map(function (r) {
            return {
                Code: parseInt(r.Code, 10) || 0,
                LoanMaster_Code: code,
                EMIDate: r.DueDate || null,
                EMIAmount: r.EMIAmount,
                PrincipalAmount: r.PrincipalAmount,
                InterestAmount: r.InterestAmount,
                code: parseInt(r.Code, 10) || 0,
                loanMaster_Code: code,
                emiDate: r.DueDate || null,
                emiAmount: r.EMIAmount,
                principalAmount: r.PrincipalAmount,
                interestAmount: r.InterestAmount
            };
        });
    }
    var cc = [];
    if (type === 'Cash Credit') {
        cc = [{
            Code: 0,
            LoanMaster_Code: code,
            SanctionedLimit: parseAmtText($('#txtSanctionedLimit').val()),
            LimitValidFrom: $('#txtLimitValidFrom').val() || null,
            LimitValidTo: $('#txtLimitValidTo').val() || null,
            IsRenewed: $('#chkRenewed').prop('checked') ? 'Y' : 'N',
            code: 0,
            loanMaster_Code: code,
            sanctionedLimit: parseAmtText($('#txtSanctionedLimit').val()),
            limitValidFrom: $('#txtLimitValidFrom').val() || null,
            limitValidTo: $('#txtLimitValidTo').val() || null,
            isRenewed: $('#chkRenewed').prop('checked') ? 'Y' : 'N'
        }];
    }
    return {
        Code: code,
        LoanMaster: header,
        LoanTermSetup: term,
        LoanCashCreditDetails: cc,
        LoanTransaction: txn,
        code: code,
        loanMaster: header,
        loanTermSetup: term,
        termLoanDetails: term,
        loanCashCreditDetails: cc,
        cashCreditDetails: cc,
        loanTransaction: txn
    };
}

function savedCodeFromResponse(res, fallback) {
    var n = pickNum(res || {}, ['Code', 'code'], fallback || 0);
    return parseInt(n, 10) || 0;
}

function saveLoan(options) {
    options = options || {};
    var currentCode = parseInt($('#hfLoanMaster_Code').val() || '0', 10) || 0;
    var optionName = currentCode > 0 ? 'Edit' : 'New';
    return MenuService.CheckModuleOptionRight(G_LM_ModuleName, optionName, 'Y', getFinancialYear()).then(function (response) {
        if (!response || response.CheckModuleOptionRight === 'N') {
            if (typeof toastr !== 'undefined') toastr.error((response && response.Msg) || 'Permission denied.');
            return null;
        }
        var errors = validateBeforeSave();
        if (errors && errors.length) {
            showValidationToasts(errors);
            return null;
        }
        if (typeof window.Showloader === 'function') window.Showloader();
        return LoanMasterService.SaveLoanMaster(buildSavePayload())
            .then(function (res) {
                var ok = res && (res.Status === 'Y' || res.status === 'Y');
                if (ok) {
                    var savedCode = savedCodeFromResponse(res, currentCode);
                    if (savedCode > 0) {
                        $('#hfLoanMaster_Code').val(String(savedCode));
                        G_LM_SavedROI = parseRoiText($('#txtROI').val());
                        var $masterCode = $('#hfMasterTableCode');
                        if ($masterCode.length) $masterCode.val(String(savedCode));
                        var $entryNo = $('#hfEntryNo');
                        if ($entryNo.length && (parseInt($entryNo.val() || '0', 10) || 0) <= 0) {
                            $entryNo.val(String(savedCode));
                        }
                    }
                    function finishSave() {
                        if (typeof toastr !== 'undefined') toastr.success((res && (res.Msg || res.Message)) || 'Saved successfully.');
                        if (!options.stayOnForm) {
                            setTimeout(function () { showListPanel(); }, 900);
                        }
                        return res;
                    }
                    if (savedCode > 0 && typeof window.FlushPendingAttachments === 'function') {
                        return window.FlushPendingAttachments(
                            savedCode,
                            LM_ATTACH_MASTER,
                            savedCode,
                            $('#txtLoanDate').val() || todayIso()
                        ).then(function (flush) {
                            if (flush && flush.failed > 0 && typeof toastr !== 'undefined') {
                                toastr.warning((flush.uploaded || 0) + ' attachment(s) uploaded, ' + flush.failed + ' failed.');
                            }
                            return finishSave();
                        }).catch(function () {
                            if (typeof toastr !== 'undefined') toastr.warning('Loan Master saved, but the document attachment could not be uploaded.');
                            return finishSave();
                        });
                    }
                    return finishSave();
                }
                if (typeof toastr !== 'undefined') toastr.error((res && (res.Msg || res.Message || res.message)) || 'Save failed.');
                return null;
            })
            .catch(function () {
                if (typeof toastr !== 'undefined') toastr.error('Save request failed. Please verify Loan Master API endpoints.');
                return null;
            })
            .finally(function () {
                if (typeof window.HideLoader === 'function') window.HideLoader();
            });
    });
}

function Loan_OpenView(code) {
    MenuService.CheckModuleOptionRight(G_LM_ModuleName, 'View', 'Y', getFinancialYear()).then(function (response) {
        if (!response || response.CheckModuleOptionRight === 'N') {
            if (typeof toastr !== 'undefined') toastr.error((response && response.Msg) || 'Permission denied.');
            return;
        }
        showDetailPanel('view');
        clearForm();
        loadEditRecord(code, 'view');
    });
}
function Loan_OpenEdit(code) {
    MenuService.CheckModuleOptionRight(G_LM_ModuleName, 'Edit', 'Y', getFinancialYear()).then(function (response) {
        if (!response || response.CheckModuleOptionRight === 'N') {
            if (typeof toastr !== 'undefined') toastr.error((response && response.Msg) || 'Permission denied.');
            return;
        }
        showDetailPanel('edit');
        clearForm();
        loadEditRecord(code, 'edit');
    });
}
function Loan_OpenDelete(code) {
    MenuService.CheckModuleOptionRight(G_LM_ModuleName, 'Delete', 'Y', getFinancialYear()).then(function (response) {
        if (!response || response.CheckModuleOptionRight === 'N') {
            if (typeof toastr !== 'undefined') toastr.error((response && response.Msg) || 'Permission denied.');
            return;
        }
        $('#hfLoanDeleteCode').val(code);
        $('#loanReasonForDelete').val('');
        showModal('dvLoanDeleteModal');
        setTimeout(function () { $('#loanReasonForDelete').focus(); }, 300);
    });
}
function confirmLoanDelete() {
    var code = parseInt($('#hfLoanDeleteCode').val() || '0', 10) || 0;
    var reason = ($('#loanReasonForDelete').val() || '').trim();
    if (!code) {
        hideModal('dvLoanDeleteModal');
        return;
    }
    if (!reason) {
        if (typeof toastr !== 'undefined') toastr.warning('Please enter a reason for deletion.');
        $('#loanReasonForDelete').focus();
        return;
    }
    LoanMasterService.DeleteLoanMaster(code, reason)
        .then(function (res) {
            var ok = res && (res.Status === 'Y' || res.status === 'Y');
            if (ok) {
                hideModal('dvLoanDeleteModal');
                if (typeof toastr !== 'undefined') toastr.success((res && res.Msg) || 'Deleted successfully.');
                AttachmentControlService.DeleteAllAttachment(LM_ATTACH_MASTER, code, '', 0).catch(function () {});
                refreshLoanGrid();
            } else {
                if (typeof toastr !== 'undefined') toastr.error((res && (res.Msg || res.message)) || 'Delete failed.');
            }
        })
        .catch(function () {
            if (typeof toastr !== 'undefined') toastr.error('Delete request failed.');
        });
}

function ViewAttachment_LoanMaster(code, sourceDownloadFileName) {
    var name = sourceDownloadFileName || '';
    if (!name) {
        var row = (G_LM_SourceRows || []).filter(function (r) {
            return Number(r.Code || r.code) === Number(code);
        })[0];
        if (row) {
            name = (pick(row, ['LedgerName', 'ledgerName'], 'Loan') + ' ' +
                normalizeLoanType(pick(row, ['LoanType', 'loanType'], ''))).trim();
        }
    }
    InitAttachmentControl(LM_ATTACH_MASTER, code, '', 0, 0, '', 'View', name);
}
function InitAttachmentControl(masterTableName, masterTableCode, detailTableName, detailTableCode, entryNo, entryDate, mode, sourceDownloadFileName) {
    var url = (sessionStorage.getItem('AppBaseURL') || '') + '/CustomControl/AttachmentControl';
    $('#LoanMaster_AttachmentControlmodal').load(url, {
        MasterTableName: masterTableName,
        MasterTableCode: parseInt(masterTableCode, 10) || 0,
        DetailTableName: detailTableName || '',
        DetailTableCode: parseInt(detailTableCode, 10) || 0,
        EntryNo: parseInt(entryNo, 10) || 0,
        EntryDate: entryDate || '',
        Mode: mode || 'all',
        SourceDownloadFileName: sourceDownloadFileName || ''
    });
}
function InitLoanAttachmentControl(masterTableName, masterTableCode, detailTableName, detailTableCode, entryNo, entryDate, mode) {
    InitAttachmentControl(masterTableName, masterTableCode, detailTableName, detailTableCode, entryNo, entryDate, mode, '');
}
function getLoanAttachmentMode() {
    return G_LM_DetailMode === 'view' ? 'View' : 'all';
}
function openLoanAttachment() {
    var code = parseInt($('#hfLoanMaster_Code').val() || '0', 10) || 0;
    var entryDate = $('#txtLoanDate').val() || todayIso();
    InitAttachmentControl(LM_ATTACH_MASTER, code, '', 0, code, entryDate, getLoanAttachmentMode(), '');
}

$(document).ready(function () {
    BizSolHelperFunction.setHeadingFromQueryParam('#ERPHeading', 'ModuleDesp');
    if (!$('#ERPHeading').text().trim()) {
        $('#ERPHeading').text('Loan Master');
    }
    applyDateCaps();
    $('#btnCreateLoan').on('click', function () {
        MenuService.CheckModuleOptionRight(G_LM_ModuleName, 'New', 'Y', getFinancialYear()).then(function (response) {
            if (!response || response.CheckModuleOptionRight === 'N') {
                if (typeof toastr !== 'undefined') toastr.error((response && response.Msg) || 'Permission denied.');
                return;
            }
            showDetailPanel('new');
            clearForm();
            loadLedgerDropdown();
        });
    });
    $('#btnBackToLoanList').on('click', function () { showListPanel(); });
    $('#btnClearLoan').on('click', function () { clearForm(); });
    $('#btnSaveLoan').on('click', function () { saveLoan(); });
    $('#btnLoanConfirmDelete').on('click', function () { confirmLoanDelete(); });

    $('#ddlLenderNature, #ddlLoanTenure, #ddlLoanType').on('change', function () {
        applyHeaderVisibility();
    });
    $('#ddlRepaymentFrequency, #txtLoanPeriod').on('change', function () {
        refreshPeriodLabels();
    });
    $('#txtLoanAmount, #txtSanctionDate, #txtExpiryDate, #ddlRepaymentFrequency, #txtLoanPeriod, #txtEMIAmount, #txtROI').on('change input', function () {
        if (G_LM_DetailMode === 'view' || !G_LM_EmiCalculated) return;
        G_LM_EmiCalculated = false;
        renderEmiGrid();
    });
    $('#btnCalculateEMI').on('click', function () {
        if (G_LM_DetailMode !== 'view') calculateEmiSchedule();
    });
    $('#txtLoanDate, #txtSanctionDate').on('change', function () {
        var $el = $(this);
        var val = $el.val();
        if (val && !isDateOnOrBeforeToday(val)) {
            if (typeof toastr !== 'undefined') {
                toastr.warning(($el.attr('id') === 'txtSanctionDate' ? 'Sanction Date' : (currentLenderNature() === 'Unsecured' ? 'Effective Date' : 'Loan Date')) + ' must be today or earlier.');
            }
            $el.val('');
        }
    });

    $('#btnPickRepaymentSchedule, #btnPickSanctionLetter').on('click', function () { openLoanAttachment(); });

    var searchTimer;
    $('#loanSearch').on('input', function () {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(function () {
            bindLoanGridData(applyLoanSearch(G_LM_SourceRows));
        }, 200);
    });

    var params = BizSolHelperFunction.getUrlVars();
    var codeFromUrl = parseInt(params.Code || params.code || '0', 10);
    loadLedgerDropdown().then(function () {
        if (isFinite(codeFromUrl) && codeFromUrl > 0) {
            showDetailPanel('edit');
            clearForm();
            $('#hfLoanMaster_Code').val(String(codeFromUrl));
            return loadEditRecord(codeFromUrl, 'edit');
        }
        refreshLoanGrid();
    });
});

window.Loan_OpenView = Loan_OpenView;
window.Loan_OpenEdit = Loan_OpenEdit;
window.Loan_OpenDelete = Loan_OpenDelete;
window.ViewAttachment_LoanMaster = ViewAttachment_LoanMaster;
window.InitAttachmentControl = InitAttachmentControl;
window.InitLoanAttachmentControl = InitLoanAttachmentControl;
