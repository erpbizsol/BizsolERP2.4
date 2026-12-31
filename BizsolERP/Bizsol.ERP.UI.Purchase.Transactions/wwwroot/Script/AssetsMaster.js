import { AssetsMasterService } from '../../Bizsol.WebERP.UI.Shared/js/JSServices/AssetsMasterService.js';
import { AssetGroupMasterService } from '../../Bizsol.WebERP.UI.Shared/js/JSServices/AssetGroupMasterService.js';
import { VoucherDepriciationConfigurationService } from '../../Bizsol.WebERP.UI.Shared/js/JSServices/VoucherDepriciationConfigurationService.js?v=vdc-ledger-v4';
import { BizSolHelperFunction } from '../../Bizsol.WebERP.UI.Shared/js/HelperFunction.js';
import { MenuService } from '../../Bizsol.WebERP.UI.Shared/js/JSServices/MenuServices.js';
import { AttachmentControlService } from '../../Bizsol.WebERP.UI.Shared/js/JSServices/_AttachmentControlService.js';
import { BranchDetailsFunction } from '../../Bizsol.WebERP.UI.Shared/js/BranchdetailsFunction.js?v=branch-fn-v11';

let G_CurrencyList = [];
let G_CurrencyDecimals = 2;
/** From FixedParameterFinance via GetFinanceMaintainInDecimalDigit; null until loaded. */
let G_FinanceDecimals = null;
let G_CanPrintQr = false;
let G_AssetListRows = [];
let G_AssetDetailMode = 'list';

let G_IsMainCompany = false;
let G_AllowNew = true;
let G_AllowEdit = true;
let G_AllowDelete = true;
let G_AllowVerify = false;
let G_AssetVerify = 'N';
let G_VerifyInProgress = false;
let G_AssetSaveInProgress = false;
const PAGE_ACCOUNT_BASIS = 'ASSET WISE';
let G_ShowDebitAccount = false;
let G_ShowCreditAccount = false;
const LEDGER_NATURE_DR = 'Depreciation';
const LEDGER_NATURE_CR = 'Fixed Asset';
let G_DebitAccountOptionsHtml = '<option value="">-- Select --</option>';
let G_CreditAccountOptionsHtml = '<option value="">-- Select --</option>';
let G_DepSavedRows = [];
/** Rows from dbo.UDF_GetCurentFinYear for the purchase date through today. */
let G_DepYearRows = [];
let G_DepYearToken = 0;
let G_DepYearLoad = Promise.resolve();
const TITLE_BRANCH_NEW = 'Adding a new Asset is not allowed for this branch.';
const TITLE_BRANCH_EDIT = 'Editing is not allowed for this branch.';

function ensureAssetMasterMobileCss() {
    let style = document.getElementById('amm-mobile-css');
    if (!style) {
        style = document.createElement('style');
        style.id = 'amm-mobile-css';
        document.head.appendChild(style);
    }
    style.textContent = `
@media (max-width: 768px) {
    #AssetsMasterPage.amm-page { padding-left: 8px; padding-right: 8px; }
    #ammDetailPanel .amm-ci-po-list-header { padding: 12px 14px; }
    #ammDetailPanel .amm-ci-po-step-card { padding: 14px 12px 18px; overflow-x: hidden; }
    .amm-ci-po-header-top { align-items: flex-start; }
    .amm-ci-po-footer-actions { width: 100%; justify-content: flex-end; }
    #ammDetailPanel .amm-ci-po-back-btn,
    #ammDetailPanel .btn-amm-master-attach,
    #ammDetailPanel .btn-amm-save { padding: 8px 12px; font-size: 0.8rem; }
    #ammDepYearSection .amm-table-wrap { width: 100% !important; max-width: 100% !important; overflow-x: hidden !important; }
    #ammDepYearSection .amm-dep-table { width: 100% !important; table-layout: fixed !important; }
    #ammDepYearSection .amm-dep-table th,
    #ammDepYearSection .amm-dep-table td { white-space: normal !important; padding: 8px 6px !important; vertical-align: middle; }
    #ammDepYearSection .amm-dep-table th:first-child,
    #ammDepYearSection .amm-dep-table td:first-child { width: 48% !important; }
    #ammDepYearSection .amm-dep-table th:nth-child(2),
    #ammDepYearSection .amm-dep-table td:nth-child(2) { width: 52% !important; min-width: 0 !important; max-width: none !important; }
    #ammDepYearSection .amm-dep-table thead th { padding: 10px 8px !important; font-size: 11px !important; letter-spacing: 0.03em !important; white-space: nowrap !important; }
    #ammDepYearSection .amm-dep-table tfoot td,
    #ammDepYearSection .amm-dep-table tfoot td:first-child { padding: 8px 6px !important; line-height: 1.3; }
    #ammDepYearSection .js-dep-amt,
    #ammDepYearSection .amm-available-value { min-width: 0 !important; width: 100% !important; padding: 8px 8px !important; font-size: 13px !important; }
}
#ammListPanel .amm-table-wrap { overflow: auto; }
#AssetsMasterPage #tblAssetList.amm-table { width: max-content; min-width: 100%; }
#ammDetailPanel .amm-fg .select2-container .select2-selection--single {
    height: var(--amm-field-height, 30px) !important;
    min-height: var(--amm-field-height, 30px) !important;
    max-height: var(--amm-field-height, 30px) !important;
    border: 1.5px solid #e2e8f0 !important;
    border-radius: 10px !important;
    box-sizing: border-box !important;
}
#ammDetailPanel .amm-fg .select2-container .select2-selection--single .select2-selection__rendered {
    padding-left: 13px !important;
    padding-right: 28px !important;
    font-size: 13.5px !important;
    line-height: calc(var(--amm-field-height, 30px) - 2px) !important;
    color: #1e293b !important;
}
#ammDetailPanel .amm-fg .select2-container .select2-selection--single .select2-selection__arrow {
    height: calc(var(--amm-field-height, 30px) - 2px) !important;
}
#ammDetailPanel.amm-readonly .amm-fg .select2-container .select2-selection--single,
#ammDetailPanel #ddlAssetType:disabled + .select2-container .select2-selection--single {
    background-color: #f1f5f9 !important;
}`;
}

ensureAssetMasterMobileCss();

function ammShowLoader() {
    if (typeof Showloader === 'function') Showloader();
}
function ammHideLoader() {
    if (typeof HideLoader === 'function') HideLoader();
}

function firstPayloadArray(payload) {
    if (!payload) return [];
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload.data)) return payload.data;
    if (Array.isArray(payload.Data)) return payload.Data;
    if (payload.Table && Array.isArray(payload.Table)) return payload.Table;
    return [];
}

function firstPayloadRow(payload) {
    const arr = firstPayloadArray(payload);
    if (arr.length) return arr[0];
    if (payload && typeof payload === 'object' && !Array.isArray(payload)) return payload;
    return null;
}

function getCurrencyMeta(desc) {
    const raw = String(desc || '').trim();
    const key = raw.replace(/\s+/g, '').replace(/\./g, '').toUpperCase();
    if (!raw || key === 'RS' || key === 'INR' || key === '₹' || key === 'RUPEE' || key === 'RUPEES') {
        return { symbol: '\u20B9', label: raw || 'Rs' };
    }
    if (key === 'US$' || key === 'USD' || key === '$' || key === 'OMR' || key === 'DOLLAR' || key === 'DOLLARS') {
        if (key === 'OMR') return { symbol: 'OMR', label: 'OMR' };
        return { symbol: key === 'USD' || key === '$' ? '$' : 'US$', label: raw || 'US$' };
    }
    if (key === 'EURO' || key === 'EUR' || key === '€') {
        return { symbol: '\u20AC', label: raw || 'EUR' };
    }
    if (key === 'GBP' || key === '£') {
        return { symbol: '\u00A3', label: raw || 'GBP' };
    }
    return { symbol: raw, label: raw };
}

function pickCurrencyDecimals(row) {
    if (!row) return 2;
    const keys = ['DecimalPlaces', 'DecimalPlace', 'NoOfDecimal', 'NoOfDecimals', 'CurrencyDecimal', 'Decimals'];
    for (let i = 0; i < keys.length; i++) {
        const v = row[keys[i]];
        if (v !== undefined && v !== null && String(v).trim() !== '') {
            const n = parseInt(String(v), 10);
            if (!isNaN(n) && n >= 0 && n <= 6) return n;
        }
    }
    return 2;
}

function clampAmountDecimals(n) {
    const d = parseInt(String(n), 10);
    if (isNaN(d) || d < 0) return 2;
    if (d > 6) return 6;
    return d;
}

function pickFinanceDecimalDigits(payload) {
    const row = firstPayloadRow(payload);
    if (row) {
        const keys = ['FinanceMaintainInDecimalDigit', 'financeMaintainInDecimalDigit'];
        for (let i = 0; i < keys.length; i++) {
            const v = row[keys[i]];
            if (v !== undefined && v !== null && String(v).trim() !== '') {
                return clampAmountDecimals(v);
            }
        }
    }
    if (payload != null && (typeof payload === 'number' || typeof payload === 'string')) {
        const s = String(payload).trim();
        if (s !== '') return clampAmountDecimals(s);
    }
    return 2;
}

function getAmountDecimalPlaces() {
    if (G_FinanceDecimals != null && !isNaN(G_FinanceDecimals)) return G_FinanceDecimals;
    return G_CurrencyDecimals;
}

function loadFinanceDecimalDigits() {
    return AssetsMasterService.GetFinanceMaintainInDecimalDigit().then(function (res) {
        G_FinanceDecimals = pickFinanceDecimalDigits(res);
        formatAssetValueField();
        updateDepYearTotal();
        $('#tblAssetDepYearsBody .js-dep-amt').each(function () {
            formatDepreciationAmountInput(this);
        });
    }).catch(function () {
        G_FinanceDecimals = 2;
    });
}

function roundToAmountDecimals(num) {
    const places = getAmountDecimalPlaces();
    const n = parseFloat(num);
    if (isNaN(n)) return 0;
    const factor = Math.pow(10, places);
    return Math.round(n * factor) / factor;
}

function enforceMaxDecimalPlaces(el, maxDec) {
    if (!el) return;
    const dec = maxDec == null ? getAmountDecimalPlaces() : maxDec;
    let v = (el.value || '').toString().replace(/,/g, '');
    v = v.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1');
    const dot = v.indexOf('.');
    if (dot >= 0 && dec === 0) {
        v = v.slice(0, dot);
    } else if (dot >= 0 && dec > 0) {
        const parts = v.split('.');
        if (parts[1] && parts[1].length > dec) {
            parts[1] = parts[1].slice(0, dec);
            v = parts[0] + '.' + parts[1];
        }
    }
    el.value = v;
}

function decimalPlacesInRaw(raw) {
    const s = (raw || '').toString().replace(/,/g, '').trim();
    const dot = s.indexOf('.');
    if (dot < 0) return 0;
    return s.length - dot - 1;
}

function isWithinAmountDecimalLimit(raw) {
    return decimalPlacesInRaw(raw) <= getAmountDecimalPlaces();
}

function getSelectedCurrencyRow() {
    const code = $('#ddlAssetCurrency').val();
    if (!code) return null;
    return (G_CurrencyList || []).find(function (c) {
        return String(c.Code || c.code) === String(code);
    }) || null;
}

function applyCurrencyUi() {
    const row = getSelectedCurrencyRow();
    const desc = row ? (row.Desp || row.Description || row.Currency || '') : '';
    const meta = getCurrencyMeta(desc);
    G_CurrencyDecimals = pickCurrencyDecimals(row);
    $('#lblAssetCurrencySymbol').text(meta.symbol || '');
    formatAssetValueField();
    updateDepYearTotal();
}

function formatAssetValueField() {
    const $inp = $('#txtAssetValue');
    const raw = ($inp.val() || '').toString().replace(/,/g, '').trim();
    if (raw === '') return;
    const n = parseFloat(raw);
    if (isNaN(n)) return;
    const dec = getAmountDecimalPlaces();
    $inp.val(n.toLocaleString('en-IN', {
        minimumFractionDigits: dec,
        maximumFractionDigits: dec
    }));
}

function parseAssetValueNumber() {
    const raw = ($('#txtAssetValue').val() || '').toString().replace(/,/g, '').trim();
    if (raw === '') return 0;
    const n = parseFloat(raw);
    return isNaN(n) ? 0 : n;
}

/** Read asset value for save (normalize formatted display first). */
function readAssetValueForSave() {
    formatAssetValueField();
    return roundToAmountDecimals(parseAssetValueNumber());
}

function formatAssetValuePlain(num) {
    const n = parseFloat(num);
    if (isNaN(n)) return '';
    const dec = getAmountDecimalPlaces();
    return n.toLocaleString('en-IN', {
        minimumFractionDigits: dec,
        maximumFractionDigits: dec
    });
}

function formatDepreciationAmountInput(el) {
    if (!el) return;
    const raw = (el.value || '').toString().replace(/,/g, '').trim();
    if (raw === '') return;
    const n = parseFloat(raw);
    if (isNaN(n)) return;
    const dec = getAmountDecimalPlaces();
    el.value = roundToAmountDecimals(n).toLocaleString('en-IN', {
        minimumFractionDigits: dec,
        maximumFractionDigits: dec
    });
}

function parseOptionalFloat(val) {
    const raw = (val || '').toString().replace(/,/g, '').trim();
    if (raw === '') return 0;
    const n = parseFloat(raw);
    return isNaN(n) ? 0 : n;
}

function parseOptionalInt(val) {
    const raw = (val || '').toString().trim();
    if (raw === '') return 0;
    const n = parseInt(raw, 10);
    return isNaN(n) ? 0 : n;
}

function validateDecimalInput(el, allowDot) {
    if (!el) return;
    let v = el.value;
    if (allowDot) {
        v = v.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1');
    } else {
        v = v.replace(/[^\d]/g, '');
    }
    el.value = v;
}

/** Must match UserRights / ModuleMaster name in ERP (not URL ModuleDesp). */
const AMM_MODULE_NAME = 'Asset Master';

function getAssetsModuleName() {
    return AMM_MODULE_NAME;
}

function ensureAssetsMasterHeading() {
    BizSolHelperFunction.setHeadingFromQueryParam('#ERPHeading', 'ModuleDesp');
    if (!$('#ERPHeading').text().trim()) {
        $('#ERPHeading').text(AMM_MODULE_NAME);
    }
}

function checkAssetModuleRight(optionName, showMsg) {
    const finYear = (typeof BizSolHelperFunction.getFinancialYear === 'function')
        ? BizSolHelperFunction.getFinancialYear()
        : getAssetFinYear();
    return MenuService.CheckModuleOptionRight(AMM_MODULE_NAME, optionName, showMsg || 'Y', finYear);
}

function checkAmmRight(optionName, showMsg) {
    const show = showMsg == null ? 'Y' : showMsg;
    return checkAssetModuleRight(optionName, show)
        .then(function (response) {
            if (response && response.CheckModuleOptionRight === 'N') {
                if (show === 'Y') {
                    toastr.error(response.Msg || ('No rights for ' + optionName));
                }
                return false;
            }
            return true;
        })
        .catch(function () {
            if (show === 'Y') toastr.error('Unable to verify module rights.');
            return false;
        });
}

function checkAmmVerifyRight() {
    return checkAmmRight('Verify', 'N').then(function (hasVerify) {
        if (hasVerify) return true;
        return checkAmmRight('Edit', 'N');
    });
}

function getAssetFinYear() {
    try {
        const d = new Date();
        let sy = d.getFullYear();
        if (d.getMonth() < 3) sy -= 1;
        return sy + '-' + (sy + 1);
    } catch (e) {
        return '';
    }
}

function setAssetDetailFormMode(mode) {
    G_AssetDetailMode = mode || 'edit';
    const ro = G_AssetDetailMode === 'view';
    $('#ammDetailPanel').toggleClass('amm-readonly', ro);
    $('#ammDetailPanel').find('input:not([type="hidden"]), select, textarea').prop('disabled', ro);
    $('#txtAssetTagNo').prop('readonly', true);
    const assetCode = parseInt($('#hdnAssetCode').val(), 10) || 0;
    const lockAssetType = ro || assetCode > 0;
    const $assetType = $('#ddlAssetType');
    $assetType.prop('disabled', lockAssetType);
    if (lockAssetType) $assetType.attr('disabled', 'disabled');
    else $assetType.removeAttr('disabled');
    $('#amm-ci-po-back-btn, .amm-ci-po-back-btn').prop('disabled', false);
    const $save = $('#btnSaveAsset');
    if (ro) {
        $save.hide();
    } else {
        const pk = parseInt($('#hdnAssetCode').val(), 10) || 0;
        const isEdit = pk > 0;
        const canSave = isEdit ? G_AllowEdit : G_AllowNew;
        $save.show();
        $save.prop('disabled', false);
        if (canSave) {
            $save.removeAttr('title');
        } else {
            $save.attr('title', isEdit ? TITLE_BRANCH_EDIT : TITLE_BRANCH_NEW);
        }
    }
    applyDepYearLocks();
    $('#ddlAssetType, #ddlMachineNo').trigger('change.select2');
}

function ammClearBranchFormState() {
    G_AssetVerify = 'N';
}

function isAmmRecordVerified(item) {
    if (!item) return false;
    const v = item.Verify != null ? item.Verify : item.verify;
    return String(v || 'N').trim().toUpperCase() === 'Y';
}

function findAssetListRowByCode(code) {
    const pk = parseInt(code, 10) || 0;
    return (G_AssetListRows || []).find(function (x) {
        return parseInt(x.Code || x.code || x.AssetsMaster_Code || x.assetsMaster_Code, 10) === pk;
    });
}

function formatAmmAjaxError(err, fallback) {
    let detail = fallback || 'Request failed.';
    if (err && err.xhr) {
        const xhr = err.xhr;
        const rt = xhr.responseText ? String(xhr.responseText).trim() : '';
        if (rt) {
            if (rt.indexOf('{') === 0) {
                try {
                    const parsed = JSON.parse(rt);
                    detail = parsed.Msg || parsed.msg || parsed.title || parsed.message || rt;
                } catch (e) {
                    detail = rt;
                }
            } else {
                detail = rt;
            }
        } else if (xhr.status) {
            detail = 'HTTP ' + xhr.status + (xhr.statusText ? (' ' + xhr.statusText) : '');
        }
    } else if (err && err.message && err.message.indexOf('error:') !== 0) {
        detail = err.message;
    }
    return detail;
}

function isAmmApiStatusYes(response) {
    if (!response) return false;
    const row = firstPayloadRow(response) || response;
    const status = row.Status != null ? row.Status : row.status;
    return String(status || '').trim().toUpperCase() === 'Y';
}

function getAmmApiMessage(response, fallback) {
    if (!response) return fallback || '';
    const row = firstPayloadRow(response) || response;
    return (row.Msg != null ? row.Msg : row.msg) || fallback || '';
}

function loadAmmMainCompanyFlag() {
    if (!BranchDetailsFunction || typeof BranchDetailsFunction.MainCompany !== 'function') {
        G_IsMainCompany = false;
        return Promise.resolve();
    }
    return BranchDetailsFunction.MainCompany().then(function (value) {
        G_IsMainCompany = String(value || '').trim().toUpperCase() === 'Y';
    }).catch(function () {
        G_IsMainCompany = false;
    });
}

function loadBranchPermissions() {
    try {
        return Promise.all([
            BranchDetailsFunction.AllowNew(),
            BranchDetailsFunction.AllowEdit(),
            BranchDetailsFunction.AllowDelete(),
            BranchDetailsFunction.AllowVerify()
        ]).then(function (results) {
            G_AllowNew = results[0] === true;
            G_AllowEdit = results[1] === true;
            G_AllowDelete = results[2] === true;
            G_AllowVerify = results[3] === true;
        }).catch(function () {
            G_AllowNew = false;
            G_AllowEdit = false;
            G_AllowDelete = false;
            G_AllowVerify = false;
        });
    } catch (e) {
        G_AllowNew = false;
        G_AllowEdit = false;
        G_AllowDelete = false;
        G_AllowVerify = false;
        return Promise.resolve();
    }
}

function applyActionRightsToUI() {
    const $btnNew = $('#btnNewAsset');
    $btnNew.prop('disabled', false).removeAttr('title');
    if (G_AllowNew) $btnNew.show();
    else $btnNew.hide();
    if ($('#ammDetailPanel').is(':visible') && G_AssetDetailMode !== 'view') {
        setAssetDetailFormMode(G_AssetDetailMode);
    }
}

function VerifyAssetFromList(code) {
    const recordCode = parseInt(code, 10) || 0;
    if (recordCode <= 0) {
        toastr.error('Invalid record. Refresh the list and try again.');
        return;
    }
    if (!G_AllowVerify) {
        toastr.warning('Verify is not allowed for this branch.');
        return;
    }
    if (G_VerifyInProgress) return;
    const row = findAssetListRowByCode(recordCode);
    if (row && isAmmRecordVerified(row)) {
        toastr.info('This asset is already verified.');
        return;
    }
    checkAmmVerifyRight().then(function (ok) {
        if (!ok) return;
        G_VerifyInProgress = true;
        ammShowLoader();
        AssetsMasterService.VerifyAssetsMaster(recordCode).then(function (res) {
            if (isAmmApiStatusYes(res)) {
                toastr.success(getAmmApiMessage(res, 'Verified and transferred to all branch companies successfully.'));
                LoadAssetList(false);
            } else {
                toastr.warning(getAmmApiMessage(res, 'Verification failed.'));
            }
        }).catch(function (err) {
            toastr.error(formatAmmAjaxError(err, 'Error during verification.'));
        }).finally(function () {
            G_VerifyInProgress = false;
            ammHideLoader();
        });
    });
}
window.VerifyAssetFromList = VerifyAssetFromList;

function ShowAssetList() {
    G_AssetDetailMode = 'list';
    clearPendingAssetAttachments();
    ammClearBranchFormState();
    $('#ammListPanel').show();
    $('#ammDetailPanel').hide();
}
window.ShowAssetList = ShowAssetList;

function ShowAssetForm(isNew) {
    if (isNew) ResetAssetForm();
    $('#ammListPanel').hide();
    $('#ammDetailPanel').show();
    if (isNew) setAssetDetailFormMode('edit');
}
window.ShowAssetForm = ShowAssetForm;

function clearPendingAssetAttachments() {
    if (typeof window.ClearPendingAttachments_AttachmentControl === 'function') {
        window.ClearPendingAttachments_AttachmentControl();
    }
}

function ResetAssetForm() {
    clearPendingAssetAttachments();
    ammClearBranchFormState();
    $('#hdnAssetCode').val('0');
    $('#txtRefNo').val('');
    $('#ddlAssetType').val('').trigger('change');
    $('#txtAssetTagNo').val('');
    $('#txtAssetLife').val('');
    $('#txtLocation').val('');
    $('#ddlAssetCurrency').val('');
    G_CurrencyDecimals = 2;
    $('#lblAssetCurrencySymbol').text('');
    $('#txtAssetValue').val('');
    $('#txtPurchaseDate').val('');
    $('#txtApplicableDateOfDep').val(getTodayIsoLocal());
    $('#txtStartOfUsingDate').val('');
    $('#ddlMachineNo').val('').trigger('change');
    $('#ddlDepartment').val('');
    $('#tblAssetDepYearsBody').empty();
    G_DepSavedRows = [];
    rebuildDepYearGrid();
    if (G_ShowDebitAccount) bindAccountDropdown('#ddlDebitAccount', 0);
    if (G_ShowCreditAccount) bindAccountDropdown('#ddlCreditAccount', 0);
    $('#hdnMachineMasterCode').val('0');
    syncAssetsMasterAttachButton(false);
}

function assetEntryDateForAttachmentControl() {
    const raw = ($('#txtPurchaseDate').val() || '').toString().trim();
    return raw || '';
}

function getAssetsMasterAttachmentControlMode() {
    return G_AssetDetailMode === 'view' ? 'view' : 'all';
}

function syncAssetsMasterAttachButton(hasFiles) {
    const $btn = $('#btnAssetsMasterAttach');
    if (!$btn.length) return;
    $btn.toggleClass('amm-attach-has-files', !!hasFiles);
}

function refreshAssetsMasterAttachmentButton(code) {
    const c = parseInt(code, 10) || 0;
    if (c <= 0) {
        syncAssetsMasterAttachButton(false);
        return Promise.resolve();
    }
    return AttachmentControlService.GetAttachmentUploadFiles('AssetsMaster', c, '', 0, { suppressErrorToast: true })
        .then(function (resp) {
            const files = firstPayloadArray(resp);
            syncAssetsMasterAttachButton(files.length > 0);
        })
        .catch(function () {
            syncAssetsMasterAttachButton(false);
        });
}

function ammEscHtmlAttr(val) {
    return String(val ?? '')
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
        .replace(/</g, '&lt;');
}

const AMM_MONTH_TO_NUM = {
    jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
    jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12'
};

/** Normalizes API dates (ISO, dd-mm-yyyy, SQL style 106) to yyyy-mm-dd for inputs/API. */
function getTodayIsoLocal() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

function parsePurchaseDateToIso(val) {
    const s = String(val ?? '').trim();
    if (!s) return '';
    const isoMatch = s.match(/^(\d{4}-\d{2}-\d{2})/);
    if (isoMatch) return isoMatch[1];
    const dmyMatch = s.match(/^(\d{2})-(\d{2})-(\d{4})$/);
    if (dmyMatch) return `${dmyMatch[3]}-${dmyMatch[2]}-${dmyMatch[1]}`;
    const monMatch = s.match(/^(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})$/i);
    if (monMatch) {
        const mm = AMM_MONTH_TO_NUM[monMatch[2].toLowerCase().substring(0, 3)];
        if (mm) {
            const dd = String(monMatch[1]).padStart(2, '0');
            return `${monMatch[3]}-${mm}-${dd}`;
        }
    }
    return '';
}

function formatDisplayDatePlain(val) {
    if (val == null || val === '') return '';
    const s = String(val).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
        const iso = s.substring(0, 10);
        const p = iso.split('-');
        return p[2] + '-' + p[1] + '-' + p[0];
    }
    if (/^\d{1,2}\s+[A-Za-z]{3}\s+\d{4}$/i.test(s)) {
        return s;
    }
    if (/^\d{2}-\d{2}-\d{4}$/.test(s)) {
        return s;
    }
    return s;
}

function assetEntryDateIsoFromRow(item) {
    return parsePurchaseDateToIso(
        assetListFieldValue(item, 'DateOfPurchase') || assetListFieldValue(item, 'PurchaseDate') || ''
    );
}

function ammListHasAttachmentYes(item) {
    const flag = item.IsDocumentAttached ?? item.isDocumentAttached ??
        item.HasAttach ?? item.HasAttachment ?? item.hasAttachment;
    return String(flag || '').trim().toUpperCase() === 'Y';
}

function buildAssetListActionHtml(code, entryDateIso, hasAttach, item) {
    const attachBg = hasAttach
        ? 'linear-gradient(135deg,#16a34a,#15803d)'
        : 'linear-gradient(135deg,#0ea5e9,#0284c7)';
    const dateAttr = ammEscHtmlAttr(entryDateIso);
    let verifyBtn = '';
    if (G_AllowVerify && !isAmmRecordVerified(item)) {
        verifyBtn = `<button type="button" class="im-btn-view im-btn-verify ms-1" title="Unverified" onclick="VerifyAssetFromList(${code})"><i class="far fa-circle-check"></i></button>`;
    } else if (isAmmRecordVerified(item)) {
        verifyBtn = `<button type="button" class="im-btn-view im-btn-verified-mark ms-1" title="Verified" tabindex="-1"><i class="fas fa-circle-check"></i></button>`;
    }
    const editBtn = G_AllowEdit
        ? `<button type="button" class="amm-icon-btn edit ms-1" title="Edit" onclick="EditAsset(${code})"><i class="fas fa-pen"></i></button>`
        : '';
    const deleteBtn = G_AllowDelete
        ? `<button type="button" class="amm-icon-btn del ms-1" title="Delete" onclick="DeleteAsset(${code})"><i class="fas fa-trash"></i></button>`
        : '';
    return (
        '<div class="text-nowrap">' +
        `<button type="button" class="amm-icon-btn view" title="View" onclick="ViewAsset(${code})"><i class="fas fa-eye"></i></button>` +
        editBtn +
        deleteBtn +
        verifyBtn +
        `<button type="button" class="amm-icon-btn preview ms-1" title="Print Preview" onclick="PrintAssetQrCode(${code},'preview')"><i class="fa fa-search-plus"></i></button>` +
        `<button type="button" class="amm-icon-btn print ms-1" title="Print QR" onclick="PrintAssetQrCode(${code},'print')"><i class="fa fa-print"></i></button>` +
        `<button type="button" class="amm-list-attach-btn ms-1" title="Attachments" style="background:${attachBg};" onclick="openAMMListAttachmentControl(${code},'${dateAttr}')"><i class="fa fa-paperclip"></i></button>` +
        '</div>'
    );
}

const AMM_LIST_VISIBLE_KEYS = {
    refno: 1,
    assettagno: 1,
    assettype: 1,
    location: 1,
    dateofpurchase: 1,
    purchasedate: 1,
    assetvalue: 1,
    department: 1,
    machineno: 1
};

function isVisibleAssetListKey(norm) {
    return !!AMM_LIST_VISIBLE_KEYS[norm];
}

const AMM_LIST_LABELS = {
    refno: 'Ref No',
    assettagno: 'Tag No',
    assettype: 'Asset Type',
    assetgroupname: 'Asset Group',
    location: 'Location',
    currency: 'Currency',
    assetvalue: 'Asset Value',
    dateofpurchase: 'Date of Purchase',
    purchasedate: 'Date of Purchase',
    department: 'Department',
    machineno: 'Machine No',
    assetlife: 'Asset Life',
    accumulateddep: 'Accumulated Dep',
    assetsdays: 'Assets Days',
    deppercentage: 'Dep %',
    itdespvalue: 'IT Desp Value'
};

const AMM_LIST_ORDER = [
    'refno', 'assettagno', 'assettype', 'location',
    'dateofpurchase', 'purchasedate', 'assetvalue', 'department', 'machineno',
    'assetgroupname', 'currency', 'assetlife', 'accumulateddep',
    'assetsdays', 'deppercentage', 'itdespvalue'
];

const AMM_LIST_AMOUNT_KEYS = {
    assetvalue: 1,
    accumulateddep: 1,
    itdespvalue: 1
};

const AMM_LIST_NUMERIC_KEYS = {
    assetvalue: 1,
    accumulateddep: 1,
    itdespvalue: 1,
    assetlife: 1,
    assetsdays: 1,
    deppercentage: 1
};

function assetListKeyNorm(key) {
    return String(key || '').replace(/[\s_]/g, '').toLowerCase();
}

function assetListDisplayLabel(key) {
    const norm = assetListKeyNorm(key);
    if (AMM_LIST_LABELS[norm]) return AMM_LIST_LABELS[norm];
    return String(key || '')
        .replace(/_/g, ' ')
        .replace(/([a-z])([A-Z])/g, '$1 $2')
        .replace(/\s+/g, ' ')
        .trim();
}

function assetListFieldValue(item, key) {
    if (!item || key == null) return '';
    if (item[key] != null && item[key] !== '') return item[key];
    const want = assetListKeyNorm(key);
    const found = Object.keys(item).find(function (k) {
        return assetListKeyNorm(k) === want;
    });
    return found != null && item[found] != null ? item[found] : '';
}

function discoverAssetListColumns(rows) {
    const seen = {};
    const keys = [];
    let hasRefNo = false;
    (rows || []).forEach(function (row) {
        Object.keys(row || {}).forEach(function (key) {
            if (assetListKeyNorm(key) === 'refno') hasRefNo = true;
        });
    });
    (rows || []).forEach(function (row) {
        Object.keys(row || {}).forEach(function (key) {
            let sourceKey = key;
            let norm = assetListKeyNorm(key);
            if (norm === 'purchasedate') norm = 'dateofpurchase';
            if (norm === 'assetname') {
                if (hasRefNo) return;
                norm = 'refno';
                sourceKey = 'RefNo';
            }
            if (!norm || seen[norm]) return;
            seen[norm] = true;
            keys.push(sourceKey);
        });
    });
    if (!seen.machineno) keys.push('MachineNo');
    keys.sort(function (a, b) {
        const ia = AMM_LIST_ORDER.indexOf(assetListKeyNorm(a));
        const ib = AMM_LIST_ORDER.indexOf(assetListKeyNorm(b));
        const sa = ia < 0 ? 1000 : ia;
        const sb = ib < 0 ? 1000 : ib;
        if (sa !== sb) return sa - sb;
        return String(a).localeCompare(String(b));
    });
    return keys;
}

function formatAssetListCell(key, value) {
    if (value == null || value === '') return '';
    const norm = assetListKeyNorm(key);
    if (norm.indexOf('date') >= 0) return formatDisplayDatePlain(value);
    if (AMM_LIST_AMOUNT_KEYS[norm]) return formatAssetValuePlain(value);
    return value;
}

function classifyAssetListColumn(key, sample) {
    const norm = assetListKeyNorm(key);
    if (norm.indexOf('date') >= 0) return 'date';
    if (AMM_LIST_NUMERIC_KEYS[norm] || typeof sample === 'number') return 'numeric';
    return 'string';
}

function mapAssetRowForGrid(item, rowIndex, columns) {
    const code = parseInt(assetListFieldValue(item, 'Code') || assetListFieldValue(item, 'AssetsMaster_Code') || 0, 10) || 0;
    const entryDateIso = assetEntryDateIsoFromRow(item);
    const hasAttach = ammListHasAttachmentYes(item);
    const mapped = {
        Code: code,
        'S.No.': rowIndex + 1
    };
    (columns || []).forEach(function (key) {
        let value = assetListFieldValue(item, key);
        const norm = assetListKeyNorm(key);
        if (norm === 'refno' && (value == null || value === '')) {
            value = assetListFieldValue(item, 'AssetName');
        }
        if ((norm === 'dateofpurchase' || norm === 'purchasedate') && (value == null || value === '')) {
            value = assetListFieldValue(item, 'PurchaseDate') || assetListFieldValue(item, 'DateOfPurchase');
        }
        if (norm === 'machineno' && (value == null || value === '')) {
            value = assetListFieldValue(item, 'MachineNo') || assetListFieldValue(item, 'Machine Number');
        }
        mapped[assetListDisplayLabel(key)] = formatAssetListCell(key, value);
    });
    mapped.Verify = assetListFieldValue(item, 'Verify') || 'N';
    mapped.Action = buildAssetListActionHtml(code, entryDateIso, hasAttach, item);
    return mapped;
}

const AMM_LIST_DEFAULT_WIDTHS = {
    'S.No.': 52,
    'Ref No': 118,
    'Tag No': 128,
    'Asset Type': 132,
    Location: 120,
    'Date of Purchase': 168,
    'Asset Value': 128,
    Department: 132,
    'Machine No': 128,
    Action: 248,
    '__bizsol_action__': 248
};

function fitAssetListColumns() {
    const tableId = 'tblAssetList';
    const table = document.getElementById(tableId);
    if (!table || typeof window.bizsolApplyManualColumnWidths !== 'function') {
        return;
    }
    const widths = {};
    $(table).find('thead tr:first th').each(function () {
        if (this.style.display === 'none') return;
        const col = $(this).attr('data-bizsol-col');
        if (!col) return;
        widths[col] = AMM_LIST_DEFAULT_WIDTHS[col] || 100;
    });
    window['columnWidths_' + tableId] = widths;
    window['columnWidthsReady_' + tableId] = true;
    window.bizsolApplyManualColumnWidths(tableId);
}

function bindAssetsMasterGridData(filteredRows) {
    const rows = filteredRows || [];
    if (!rows.length) {
        $('#table-header-AssetsMaster').empty();
        $('#table-body-AssetsMaster').html('<tr><td colspan="20" class="text-center text-muted py-4">No records found.</td></tr>');
        $('#paginator-tblAssetList').empty();
        return;
    }

    const sourceColumns = discoverAssetListColumns(rows);
    const mapped = rows.map(function (item, idx) {
        return mapAssetRowForGrid(item, idx, sourceColumns);
    });
    const StringFilterColumn = [];
    const NumericFilterColumn = [];
    const DateFilterColumn = [];
    const ColumnAlignment = {
        'S.No.': 'center;white-space:nowrap;',
        Action: 'center;white-space:nowrap;'
    };

    const hiddenColumns = ['Code', 'Verify'];
    sourceColumns.forEach(function (key) {
        const label = assetListDisplayLabel(key);
        const norm = assetListKeyNorm(key);
        if (!isVisibleAssetListKey(norm)) {
            hiddenColumns.push(label);
            return;
        }
        const sample = assetListFieldValue(rows[0], key);
        const kind = classifyAssetListColumn(key, sample);
        if (kind === 'date') {
            DateFilterColumn.push(label);
            ColumnAlignment[label] = 'center;white-space:nowrap;';
        } else if (kind === 'numeric') {
            NumericFilterColumn.push(label);
            ColumnAlignment[label] = 'right;white-space:nowrap;';
        } else {
            StringFilterColumn.push(label);
            ColumnAlignment[label] = 'left;white-space:nowrap;';
        }
    });

    if (typeof window.columnFilters === 'object' && window.columnFilters !== null) {
        window.columnFilters = {};
    }
    delete window.columnWidths_tblAssetList;
    delete window.columnWidthsReady_tblAssetList;

    BizsolCustomFilterGrid.CreateDataTable(
        'table-header-AssetsMaster',
        'table-body-AssetsMaster',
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
    fitAssetListColumns();
}

function applyAssetListSearch(rows) {
    const q = ($('#ammSearch').val() || '').trim().toLowerCase();
    const src = rows || G_AssetListRows || [];
    if (!q) return src.slice();
    return src.filter(function (row) {
        const hay = Object.keys(row || {}).map(function (key) {
            return row[key];
        }).join(' ').toLowerCase();
        return hay.indexOf(q) >= 0;
    });
}

function filterAssetListClientSide() {
    bindAssetsMasterGridData(applyAssetListSearch(G_AssetListRows));
}

function LoadAssetList(manageLoader) {
    if (manageLoader !== false) ammShowLoader();
    return AssetsMasterService.GetAssetsMasterList('', '').then(function (res) {
        G_AssetListRows = firstPayloadArray(res);
        filterAssetListClientSide();
    }).catch(function (err) {
        console.error('LoadAssetList', err);
        toastr.error('Failed to load assets.');
    }).finally(function () {
        if (manageLoader !== false) ammHideLoader();
    });
}
window.LoadAssetList = LoadAssetList;

function esc(s) {
    return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
}

function formatDisplayDate(val) {
    return esc(formatDisplayDatePlain(val));
}

function matchAmmSelect2Height() {
    const ref = document.getElementById('txtRefNo');
    const height = ref ? Math.round(ref.getBoundingClientRect().height) : 30;
    document.documentElement.style.setProperty('--amm-field-height', height + 'px');
}

function initAmmSearchSelect($ddl, placeholder, allowClear) {
    if (!$ddl || !$ddl.length || !$.fn.select2) return;
    if ($ddl.hasClass('select2-hidden-accessible')) $ddl.select2('destroy');
    $ddl.select2({
        width: '100%',
        placeholder: placeholder,
        allowClear: !!allowClear,
        dropdownParent: $(document.body)
    });
    matchAmmSelect2Height();
}

function initAssetTypeSelect2() {
    initAmmSearchSelect($('#ddlAssetType'), '-- Select Asset Type --', false);
}

function LoadAssetTypeDropdown(selected) {
    return AssetsMasterService.GetAssetTypeList().then(function (res) {
        const data = firstPayloadArray(res);
        const $ddl = $('#ddlAssetType');
        if ($ddl.hasClass('select2-hidden-accessible')) $ddl.select2('destroy');
        $ddl.empty().append('<option value=""></option>');
        data.forEach(function (item) {
            const val = item.Code || 0;
            const text = item.Desp || item.AssetTypeDesp || item.TypeDesp || '';
            $ddl.append(`<option value="${val}">${esc(text)}</option>`);
        });
        if (selected) $ddl.val(String(selected));
        else $ddl.val('');
        initAssetTypeSelect2();
    });
}

function LoadCurrencyDropdown(selected) {
    return AssetsMasterService.GetCurrencyList().then(function (res) {
        G_CurrencyList = firstPayloadArray(res);
        const $ddl = $('#ddlAssetCurrency');
        $ddl.empty().append('<option value="">-- Select Currency --</option>');
        G_CurrencyList.forEach(function (item) {
            const val = item.Code || 0;
            const text = item.Desp || item.Description || '';
            $ddl.append(`<option value="${val}">${esc(text)}</option>`);
        });
        if (selected) $ddl.val(String(selected));
        applyCurrencyUi();
    });
}

function LoadDepartmentDropdown(selected) {
    return AssetsMasterService.GetDepartmentList().then(function (res) {
        const data = firstPayloadArray(res);
        const $ddl = $('#ddlDepartment');
        $ddl.empty().append('<option value="">-- Select Department --</option>');
        data.forEach(function (item) {
            const val = item.Code || 0;
            const text = item.Desp || item.DepartmentName || '';
            $ddl.append(`<option value="${val}">${esc(text)}</option>`);
        });
        if (selected) $ddl.val(String(selected));
    });
}

function initMachineNoSelect2() {
    initAmmSearchSelect($('#ddlMachineNo'), '-- Select Machine No --', false);
}

function LoadMachineNoDropdown(selected) {
    return AssetsMasterService.GetMachineNo().then(function (res) {
        const data = firstPayloadArray(res);
        const $ddl = $('#ddlMachineNo');
        if ($ddl.hasClass('select2-hidden-accessible')) $ddl.select2('destroy');
        $ddl.empty().append('<option value="">-- Select Machine No --</option>');
        data.forEach(function (item) {
            const val = item.Code || item.code || 0;
            const text = item.MachineNo || item.machineNo || item.Desp || '';
            if (val) $ddl.append(`<option value="${val}">${esc(text)}</option>`);
        });
        if (selected) $ddl.val(String(selected));
        else $ddl.val('');
        initMachineNoSelect2();
        $('#hdnMachineMasterCode').val(parseInt($ddl.val(), 10) || 0);
    }).catch(function (err) {
        console.error('LoadMachineNoDropdown', err);
        toastr.error('Could not load Machine No list.');
    });
}

function isNewAssetForm() {
    return (parseInt($('#hdnAssetCode').val(), 10) || 0) <= 0;
}

function clearAssetTagOnTypeChange() {
    if (G_AssetDetailMode === 'view') return;
    $('#txtAssetTagNo').val('');
}

function validateAssetValueInput(el) {
    enforceMaxDecimalPlaces(el, getAmountDecimalPlaces());
}

function isValidAssetValueField() {
    const raw = ($('#txtAssetValue').val() || '').toString().replace(/,/g, '').trim();
    if (raw === '') return true;
    if (!/^\d+(\.\d+)?$/.test(raw)) return false;
    return isWithinAmountDecimalLimit(raw);
}

function OpenNewAsset() {
    checkAmmRight('New').then(function (ok) {
        if (!ok) return;
        if (!G_AllowNew) {
            toastr.warning(TITLE_BRANCH_NEW);
            return;
        }
        $('#lblAssetFormTitle').text('New Asset Master');
        ShowAssetForm(true);
        setAssetDetailFormMode('edit');
        ammShowLoader();
        Promise.all([
            LoadAssetTypeDropdown(),
            LoadCurrencyDropdown(),
            LoadDepartmentDropdown(),
            LoadMachineNoDropdown(),
            loadAccountFieldConfig()
        ]).then(function () {
            $('#txtAssetTagNo').val('');
        }).finally(ammHideLoader);
    });
}
window.OpenNewAsset = OpenNewAsset;

function basisMatchesThisPage(value) {
    return String(value || '').trim().toUpperCase() === PAGE_ACCOUNT_BASIS;
}

function applyAccountFieldVisibility() {
    $('#grpDebitAccount').toggle(G_ShowDebitAccount);
    $('#grpCreditAccount').toggle(G_ShowCreditAccount);
}

function accountOptionsHtml(list) {
    return '<option value="">-- Select --</option>' + firstPayloadArray(list).map(function (row) {
        const code = row.Code || row.code || 0;
        const name = row.Desp || row.desp || row.AccountDesp || row.accountDesp || '';
        return '<option value="' + code + '">' + esc(name) + '</option>';
    }).join('');
}

function bindAccountDropdown(selector, selectedCode) {
    const $ddl = $(selector);
    const sel = parseInt(selectedCode, 10) || 0;
    $ddl.html(selector === '#ddlCreditAccount' ? G_CreditAccountOptionsHtml : G_DebitAccountOptionsHtml);
    if (sel > 0) $ddl.val(String(sel));
}

function loadAccountFieldConfig() {
    return Promise.all([
        AssetGroupMasterService.GetAccountMasterFieldConfig(),
        VoucherDepriciationConfigurationService.GetLedgerList(LEDGER_NATURE_DR),
        VoucherDepriciationConfigurationService.GetLedgerList(LEDGER_NATURE_CR)
    ]).then(function (results) {
        const configRows = firstPayloadArray(results[0]);
        const config = configRows.length ? configRows[0] : (results[0] || {});
        const drText = config.DrAccountDepriciation != null ? config.DrAccountDepriciation : config.drAccountDepriciation;
        const crText = config.CrAccountDepriciation != null ? config.CrAccountDepriciation : config.crAccountDepriciation;
        G_ShowDebitAccount = basisMatchesThisPage(drText);
        G_ShowCreditAccount = basisMatchesThisPage(crText);
        G_DebitAccountOptionsHtml = accountOptionsHtml(results[1]);
        G_CreditAccountOptionsHtml = accountOptionsHtml(results[2]);
        const debitNow = $('#ddlDebitAccount').val();
        const creditNow = $('#ddlCreditAccount').val();
        applyAccountFieldVisibility();
        if (G_ShowDebitAccount) bindAccountDropdown('#ddlDebitAccount', debitNow);
        if (G_ShowCreditAccount) bindAccountDropdown('#ddlCreditAccount', creditNow);
    }).catch(function () {
        G_ShowDebitAccount = false;
        G_ShowCreditAccount = false;
        applyAccountFieldVisibility();
    });
}

function isCurrentFinYear(finYear) {
    const key = normalizeFinYearLabel(finYear);
    const hit = (G_DepYearRows || []).find(function (row) {
        return normalizeFinYearLabel(row.FinYear) === key;
    });
    return !!(hit && hit.IsCurrent);
}

function normalizeFinYearLabel(text) {
    const s = String(text || '').trim();
    const match = s.match(/^(\d{4})\s*-\s*(\d{2,4})$/);
    if (!match) return s;
    const start = parseInt(match[1], 10);
    let end = parseInt(match[2], 10);
    if (end < 100) end = Math.floor(start / 100) * 100 + end;
    if (end < start) end += 100;
    return start + '-' + end;
}

function listFinYearsFromPurchase() {
    return (G_DepYearRows || []).map(function (row) {
        return row.FinYear;
    }).filter(function (fy) {
        return String(fy || '').trim() !== '';
    });
}

function mapDepYearPayload(payload) {
    return firstPayloadArray(payload).map(function (row) {
        const fy = String(row.FinYear || row.finYear || '').trim();
        const flag = row.IsCurrent != null ? row.IsCurrent : row.isCurrent;
        return {
            FinYear: fy,
            IsCurrent: String(flag || '').trim().toUpperCase() === 'Y' || flag === true || flag === 1
        };
    }).filter(function (row) {
        return row.FinYear !== '';
    });
}

function isManualYes(value) {
    return String(value || '').trim().toUpperCase() === 'Y';
}

function savedRowsForYear(finYear) {
    const key = normalizeFinYearLabel(finYear);
    return (G_DepSavedRows || []).filter(function (item) {
        return normalizeFinYearLabel(item.FinYear || item.finYear || '') === key;
    });
}

function depYearState(finYear) {
    const matches = savedRowsForYear(finYear);
    if (!matches.length) return { amount: '', isManual: 'Y', saved: false };
    const manual = matches.filter(function (item) {
        return isManualYes(item.IsManual || item.isManual);
    });
    const source = manual.length ? manual : matches;
    const row = source.find(function (item) {
        const month = parseInt(item.MonthNo != null ? item.MonthNo : item.monthNo, 10) || 0;
        return month === 0;
    }) || source[0];
    const amount = row.Amount != null ? row.Amount : row.amount;
    return {
        amount: amount == null || amount === '' ? '' : String(amount),
        isManual: manual.length ? 'Y' : 'N',
        saved: true
    };
}

function depGridLockedBySystem() {
    return (G_DepSavedRows || []).some(function (item) {
        return !isManualYes(item.IsManual || item.isManual);
    });
}

function readDepGridRows() {
    const rows = [];
    $('#tblAssetDepYearsBody .js-dep-amt').each(function () {
        if ($(this).attr('data-current') === 'Y') return;
        if (!isManualYes($(this).attr('data-manual'))) return;
        const raw = ($(this).val() || '').toString().replace(/,/g, '').trim();
        const saved = $(this).attr('data-saved') === 'Y';
        if (raw === '' && !saved) return;
        const amount = raw === '' ? 0 : parseFloat(raw);
        if (isNaN(amount) || !(amount > 0)) {
            if (!saved) return;
            rows.push({
                FinYear: $(this).attr('data-fy') || '',
                MonthNo: 0,
                Amount: 0,
                IsManual: 'Y'
            });
            return;
        }
        rows.push({
            FinYear: $(this).attr('data-fy') || '',
            MonthNo: 0,
            Amount: roundToAmountDecimals(amount),
            IsManual: 'Y'
        });
    });
    return rows;
}

function applyDepYearLocks() {
    const view = G_AssetDetailMode === 'view';
    const lockAll = depGridLockedBySystem();
    $('#tblAssetDepYearsBody .js-dep-amt').each(function () {
        const current = $(this).attr('data-current') === 'Y';
        const manual = isManualYes($(this).attr('data-manual'));
        const locked = view || lockAll || current || !manual;
        $(this).prop('readonly', locked);
        $(this).prop('disabled', locked);
    });
}

function captureDepYearSnapshot() {
    const snap = {};
    let gridExists = false;
    $('#tblAssetDepYearsBody .js-dep-amt').each(function () {
        gridExists = true;
        if ($(this).attr('data-current') === 'Y') return;
        const fy = $(this).attr('data-fy') || '';
        const key = normalizeFinYearLabel(fy);
        const raw = ($(this).val() || '').toString().replace(/,/g, '').trim();
        const manual = isManualYes($(this).attr('data-manual')) ? 'Y' : 'N';
        const saved = $(this).attr('data-saved') === 'Y';
        const amount = raw === '' || isNaN(parseFloat(raw)) ? null : parseFloat(raw);
        if (manual === 'N' || saved) {
            snap[key] = {
                FinYear: fy,
                MonthNo: 0,
                Amount: amount == null ? 0 : amount,
                IsManual: manual
            };
        } else if (amount == null) snap[key] = null;
        else snap[key] = { FinYear: fy, MonthNo: 0, Amount: amount, IsManual: 'Y' };
    });
    return { gridExists: gridExists, snap: snap };
}

function commitDepYearSnapshot(captured) {
    if (!captured || !captured.gridExists) return;
    const snap = captured.snap || {};
    const kept = (G_DepSavedRows || []).filter(function (saved) {
        const fy = saved.FinYear || saved.finYear || '';
        return !Object.prototype.hasOwnProperty.call(snap, normalizeFinYearLabel(fy));
    });
    Object.keys(snap).forEach(function (key) {
        if (snap[key]) kept.push(snap[key]);
    });
    G_DepSavedRows = kept;
}

function paintDepYearGrid() {
    const years = listFinYearsFromPurchase();
    const $body = $('#tblAssetDepYearsBody');
    $body.empty();
    if (!years.length) {
        $('#ammDepYearSection').hide();
        updateDepYearTotal();
        return;
    }
    years.forEach(function (fy) {
        const cell = depYearState(fy);
        const shown = cell.amount === '' ? '' : esc(cell.amount);
        const current = isCurrentFinYear(fy);
        const locked = current || depGridLockedBySystem() || cell.isManual !== 'Y';
        $body.append(
            '<tr>'
            + '<td>' + esc(fy) + '</td>'
            + '<td><input type="text" class="form-control js-dep-amt" inputmode="decimal" autocomplete="off"'
            + ' data-fy="' + esc(fy) + '" data-current="' + (current ? 'Y' : 'N') + '" data-manual="' + cell.isManual + '" data-saved="' + (cell.saved ? 'Y' : 'N') + '"'
            + (locked ? ' readonly disabled' : '')
            + ' value="' + shown + '" />'
            + '<input type="hidden" class="js-dep-manual" value="' + cell.isManual + '" /></td>'
            + '</tr>'
        );
    });
    $('#ammDepYearSection').show();
    applyDepYearLocks();
    updateDepYearTotal();
}

function rebuildDepYearGrid() {
    const captured = captureDepYearSnapshot();
    const token = ++G_DepYearToken;
    const iso = ($('#txtPurchaseDate').val() || '').toString().trim();
    if (!iso) {
        G_DepYearRows = [];
        commitDepYearSnapshot(captured);
        paintDepYearGrid();
        G_DepYearLoad = Promise.resolve();
        return;
    }
    G_DepYearLoad = AssetsMasterService.GetDepreciationFinYears(iso).then(function (res) {
        if (token !== G_DepYearToken) return;
        G_DepYearRows = mapDepYearPayload(res);
        commitDepYearSnapshot(captured);
        paintDepYearGrid();
    }).catch(function () {
        if (token !== G_DepYearToken) return;
        G_DepYearRows = [];
        commitDepYearSnapshot(captured);
        paintDepYearGrid();
        toastr.error('Could not load financial years.');
    });
}

function updateDepYearTotal() {
    let total = 0;
    $('#tblAssetDepYearsBody .js-dep-amt').each(function () {
        const raw = ($(this).val() || '').toString().replace(/,/g, '').trim();
        const amount = parseFloat(raw);
        if (!isNaN(amount)) total += amount;
    });
    const decimals = getAmountDecimalPlaces();
    const formatAmount = function (value) {
        return value.toLocaleString('en-IN', {
            minimumFractionDigits: 0,
            maximumFractionDigits: decimals
        });
    };
    $('#lblDepYearTotal').text(formatAmount(total));
    $('#txtAvailableValue').val(formatAmount(parseAssetValueNumber() - total));
}

function validateDepreciationYears() {
    const years = listFinYearsFromPurchase();
    $('#tblAssetDepYearsBody .js-dep-amt').removeClass('amm-input-error');
    if (!years.length) {
        if (!($('#txtPurchaseDate').val() || '').toString().trim()) {
            toastr.warning('Select Date of Purchase so each financial year depreciation can be entered.');
            $('#txtPurchaseDate').focus();
        } else {
            toastr.warning('Financial years could not be loaded for the purchase date.');
        }
        return false;
    }
    const missing = [];
    let firstEmpty = null;
    years.forEach(function (fy) {
        if (isCurrentFinYear(fy)) return;
        const $input = $('#tblAssetDepYearsBody .js-dep-amt').filter(function () {
            return normalizeFinYearLabel($(this).attr('data-fy')) === normalizeFinYearLabel(fy);
        }).first();
        if ($input.prop('disabled') || $input.prop('readonly')) return;
        const raw = ($input.val() || '').toString().replace(/,/g, '').trim();
        if (!$input.length || raw === '' || isNaN(parseFloat(raw))) {
            missing.push(fy);
            if ($input.length) {
                $input.addClass('amm-input-error');
                if (!firstEmpty) firstEmpty = $input;
            }
        }
    });
    if (missing.length) {
        toastr.warning('Depreciation is required for financial year ' + missing.join(', ') + '.');
        if (firstEmpty && !firstEmpty.prop('disabled')) firstEmpty.focus();
        return false;
    }
    return true;
}

function validateAssetForm() {
    if (!$('#ddlAssetType').val()) {
        toastr.warning('Please select Asset Type.');
        $('#ddlAssetType').focus();
        return false;
    }
    if (!$('#txtRefNo').val().trim()) {
        toastr.warning('Please enter Ref No.');
        $('#txtRefNo').focus();
        return false;
    }
    const life = ($('#txtAssetLife').val() || '').trim();
    if (life === '') {
        toastr.warning('Please enter Asset Life (years).');
        $('#txtAssetLife').focus();
        return false;
    }
    if (!/^\d+(\.\d+)?$/.test(life)) {
        toastr.warning('Asset Life must be a valid number (years).');
        $('#txtAssetLife').focus();
        return false;
    }
    if (!$('#txtLocation').val().trim()) {
        toastr.warning('Please enter Location.');
        $('#txtLocation').focus();
        return false;
    }
    if (!$('#ddlAssetCurrency').val()) {
        toastr.warning('Please select Currency / Unit.');
        $('#ddlAssetCurrency').focus();
        return false;
    }
    const assetValRaw = ($('#txtAssetValue').val() || '').toString().replace(/,/g, '').trim();
    if (assetValRaw === '') {
        toastr.warning('Please enter Asset Value.');
        $('#txtAssetValue').focus();
        return false;
    }
    if (!isValidAssetValueField()) {
        const dec = getAmountDecimalPlaces();
        toastr.warning('Asset Value must be a valid number with at most ' + dec + ' digit(s) after the decimal.');
        $('#txtAssetValue').focus();
        return false;
    }
    if (!$('#ddlDepartment').val()) {
        toastr.warning('Please select Department.');
        $('#ddlDepartment').focus();
        return false;
    }
    if (!$('#txtPurchaseDate').val()) {
        toastr.warning('Please enter Date of Purchase.');
        $('#txtPurchaseDate').focus();
        return false;
    }
    if (!validateDepreciationYears()) return false;
    if (G_ShowDebitAccount && !(parseInt($('#ddlDebitAccount').val(), 10) > 0)) {
        toastr.warning('Please select Debit Account for Depreciation.');
        $('#ddlDebitAccount').focus();
        return false;
    }
    if (G_ShowCreditAccount && !(parseInt($('#ddlCreditAccount').val(), 10) > 0)) {
        toastr.warning('Please select Credit Account for Depreciation.');
        $('#ddlCreditAccount').focus();
        return false;
    }
    return true;
}

function SaveAsset() {
    if (G_AssetSaveInProgress) return;
    if (G_AssetDetailMode === 'view') return;
    const code = parseInt($('#hdnAssetCode').val(), 10) || 0;
    const isEdit = code > 0;
    if (isEdit && !G_AllowEdit) {
        toastr.warning(TITLE_BRANCH_EDIT);
        return;
    }
    if (!isEdit && !G_AllowNew) {
        toastr.warning(TITLE_BRANCH_NEW);
        return;
    }
    const pendingYears = G_DepYearLoad || Promise.resolve();
    pendingYears.then(function () {
        continueSaveAsset(code);
    }, function () {
        continueSaveAsset(code);
    });
}

function continueSaveAsset(code) {
    if (G_AssetSaveInProgress) return;
    if (!validateAssetForm()) return;
    const refNo = $('#txtRefNo').val().trim();
    const purchaseDate = $('#txtPurchaseDate').val() || '';
    const applicableDateOfDep = $('#txtApplicableDateOfDep').val() || '';
    const startOfUsingDate = $('#txtStartOfUsingDate').val() || '';
    // TY_AssetsMaster — column names must match SQL user-defined table type
    const Details = [{
        Code: code,
        AssetsMaster_Code: code,
        RefNo: refNo,
        AssetName: refNo,
        AssetTypeMaster_Code: parseInt($('#ddlAssetType').val(), 10) || 0,
        View_UnitOfAssets_Code: 0,
        CurrencyMaster_Code: parseInt($('#ddlAssetCurrency').val(), 10) || 0,
        AssetsDays: 0,
        DepPercentage: 0,
        ITDespvalue: 0,
        DatabaseLocation_Code: 0,
        AssetTagNo: ($('#txtAssetTagNo').val() || '').trim(),
        AssetLife: parseOptionalFloat($('#txtAssetLife').val()) || 0,
        Location: $('#txtLocation').val().trim(),
        DepartmentMaster_Code: parseInt($('#ddlDepartment').val(), 10) || 0,
        AssetValue: readAssetValueForSave(),
        DateOfPurchase: purchaseDate,
        PurchaseDate: purchaseDate,
        ApplicableDateOfDep: applicableDateOfDep,
        DepApplicableDate: applicableDateOfDep,
        StartOfUsingDate: startOfUsingDate,
        DebitAccountMaster_Code: G_ShowDebitAccount ? (parseInt($('#ddlDebitAccount').val(), 10) || 0) : 0,
        CreditAccountMaster_Code: G_ShowCreditAccount ? (parseInt($('#ddlCreditAccount').val(), 10) || 0) : 0,
        CreateMachine: 'N',
        ProcessMaster_Code: 0,
        MachineShortName: '',
        MachineMaster_Code: parseInt($('#ddlMachineNo').val(), 10) || 0
    }];
    const payload = { Code: code, Details: Details, Depreciation: readDepGridRows() };

    G_AssetSaveInProgress = true;
    ammShowLoader();
    AssetsMasterService.SaveAssetsMaster(payload).then(function (res) {
        const r = firstPayloadRow(res) || res || {};
        const ok = r.Status === 1 || r.status === 1 || r.Status === 'Y' || r.status === 'Y' || r.IsSuccess === true || r.Success === true;
        const msg = r.Msg || r.Message || r.msg || '';
        if (!ok) {
            toastr.error(msg || 'Save failed.');
            return;
        }
        const newCode = r.Code || r.CodeOutput || r.codeOutput || r.Data || r.data || payload.AssetsMaster_Code;
        const savedCode = parseInt(newCode, 10) || payload.AssetsMaster_Code;
        const savedTag = r.AssetTagNo || r.assetTagNo || '';
        if (savedTag) $('#txtAssetTagNo').val(savedTag);
        const finishSave = function () {
            if (savedCode > 0) {
                $('#hdnAssetCode').val(savedCode);
                //refreshAssetsMasterAttachmentButton(savedCode);
            }
            toastr.success(msg || 'Asset saved successfully.');
            ShowAssetList();
            LoadAssetList();
        };
        if (savedCode > 0 && typeof window.FlushPendingAttachments === 'function') {
            return window.FlushPendingAttachments(savedCode, 'AssetsMaster', savedCode, purchaseDate || '').then(function (flush) {
                if (flush && flush.failed > 0) {
                    toastr.warning((flush.uploaded || 0) + ' attachment(s) uploaded, ' + flush.failed + ' failed.');
                }
                finishSave();
            }).catch(function () {
                toastr.warning('Asset saved, but pending attachments could not be uploaded.');
                finishSave();
            });
        }
        finishSave();
    }).catch(function (err) {
        console.error('SaveAsset', err);
        toastr.error('Error while saving asset.');
    }).finally(function () {
        G_AssetSaveInProgress = false;
        ammHideLoader();
    });
}
window.SaveAsset = SaveAsset;

function loadAssetRecord(code, mode) {
    clearPendingAssetAttachments();
    const detailMode = mode === 'view' ? 'view' : 'edit';
    ammShowLoader();
    AssetsMasterService.GetAssetsMasterByCode(code).then(function (res) {
        const data = firstPayloadRow(res);
        if (!data) {
            toastr.error('Record not found.');
            return;
        }
        $('#lblAssetFormTitle').text(detailMode === 'view' ? 'View Asset Master' : 'Edit Asset Master');
        const pk = parseInt(data.Code || data.AssetsMaster_Code || code, 10) || 0;
        G_AssetVerify = String(data.Verify || data.verify || 'N').trim().toUpperCase();
        $('#hdnAssetCode').val(pk);
        $('#txtRefNo').val(data.RefNo || data.AssetName || '');
        $('#txtAssetTagNo').val(data.AssetTagNo || data.assetTagNo || '');
        ShowAssetForm(false);
        $('#txtAssetLife').val(data.AssetLife != null && data.AssetLife !== '' ? data.AssetLife : '');
        $('#txtLocation').val(data.Location || '');
        const assetValRaw = data.AssetValue != null ? data.AssetValue : (data.assetValue != null ? data.assetValue : '');
        $('#txtAssetValue').val(assetValRaw !== '' && assetValRaw != null ? String(assetValRaw) : '');
        $('#txtPurchaseDate').val(parsePurchaseDateToIso(data.DateOfPurchase || data.PurchaseDate || ''));
        $('#txtApplicableDateOfDep').val(parsePurchaseDateToIso(
            data.ApplicableDateOfDep || data.DepApplicableDate || ''));
        $('#txtStartOfUsingDate').val(parsePurchaseDateToIso(
            data.StartOfUsingDate || data.startOfUsingDate || ''));
        const machineCode = parseInt(data.MachineMaster_Code || data.machineMaster_Code, 10) || 0;
        $('#hdnMachineMasterCode').val(machineCode);
        $('#tblAssetDepYearsBody').empty();
        $('#ammDepYearSection').hide();
        G_DepSavedRows = [];

        return Promise.all([
            LoadAssetTypeDropdown(data.AssetTypeMaster_Code),
            LoadCurrencyDropdown(data.CurrencyMaster_Code),
            LoadDepartmentDropdown(data.DepartmentMaster_Code),
            LoadMachineNoDropdown(machineCode),
            loadAccountFieldConfig(),
            AssetsMasterService.GetAssetsDepreciation(pk).catch(function () { return []; })
        ]).then(function (results) {
            G_DepSavedRows = firstPayloadArray(results[5]);
            $('#tblAssetDepYearsBody').empty();
            rebuildDepYearGrid();
            const debitCode = data.DebitAccountMaster_Code != null ? data.DebitAccountMaster_Code : data.debitAccountMaster_Code;
            const creditCode = data.CreditAccountMaster_Code != null ? data.CreditAccountMaster_Code : data.creditAccountMaster_Code;
            if (G_ShowDebitAccount) bindAccountDropdown('#ddlDebitAccount', debitCode);
            if (G_ShowCreditAccount) bindAccountDropdown('#ddlCreditAccount', creditCode);
            applyCurrencyUi();
            formatAssetValueField();
            //refreshAssetsMasterAttachmentButton(pk);
            setAssetDetailFormMode(detailMode);
        });
    }).catch(function (err) {
        console.error('loadAssetRecord', err);
        toastr.error('Failed to load asset.');
    }).finally(ammHideLoader);
}

function ViewAsset(code) {
    checkAssetModuleRight('View', 'Y').then(function (response) {
            if (!response || response.CheckModuleOptionRight === 'N') {
                toastr.error((response && response.Msg) || 'Permission denied.');
                return;
            }
            loadAssetRecord(code, 'view');
        });
}
window.ViewAsset = ViewAsset;

function EditAsset(code) {
    checkAmmRight('Edit').then(function (ok) {
        if (!ok) return;
        if (!G_AllowEdit) {
            toastr.warning(TITLE_BRANCH_EDIT);
            return;
        }
        loadAssetRecord(code, 'edit');
    });
}
window.EditAsset = EditAsset;

function ammShowModal(id) {
    try {
        const el = document.getElementById(id);
        if (window.bootstrap && window.bootstrap.Modal) {
            bootstrap.Modal.getOrCreateInstance(el).show();
        } else {
            $(`#${id}`).modal('show');
        }
    } catch (e) {
        $(`#${id}`).modal('show');
    }
}

function ammHideModal(id) {
    try {
        const el = document.getElementById(id);
        if (window.bootstrap && window.bootstrap.Modal) {
            const m = bootstrap.Modal.getInstance(el);
            if (m) m.hide();
        } else {
            $(`#${id}`).modal('hide');
        }
    } catch (e) {
        $(`#${id}`).modal('hide');
    }
}

function callDeleteAssetApi(code, reason) {
    ammShowLoader();
    AssetsMasterService.DeleteAssetsMaster(code, reason).then(function (res) {
        ammHideLoader();
        const r = firstPayloadRow(res) || res || {};
        const ok = r.Status === 1 || r.status === 1 || r.Status === 'Y' || r.status === 'Y' || r.IsSuccess === true;
        if (!ok && r.Status === 'N') {
            toastr.warning(r.Msg || r.Message || 'Delete failed.');
            return;
        }
        if (ok) {
            toastr.success(r.Msg || r.Message || 'Asset deleted successfully.');
            ammHideModal('dvAMMDeleteConfirmModal');
            LoadAssetList();
        } else {
            toastr.warning(r.Msg || r.Message || 'Delete failed.');
        }
    }).catch(function (err) {
        ammHideLoader();
        toastr.error((err && err.Msg) || 'Delete failed.');
    });
}

function DeleteAsset(code) {
    if (!code) return;
    if (!G_AllowDelete) {
        toastr.warning('Deleting is not allowed for this branch.');
        return;
    }
    const row = findAssetListRowByCode(code);
    //if (row && isAmmRecordVerified(row)) {
    //    toastr.warning('This asset is verified and cannot be deleted.');
    //    return;
    //}
    checkAssetModuleRight('Delete', 'Y').then(function (response) {
        if (!response || response.CheckModuleOptionRight === 'N') {
            toastr.error((response && response.Msg) || 'Permission denied.');
            return;
        }
        const rowAfter = findAssetListRowByCode(code) || row;
        const label = rowAfter
            ? (rowAfter.RefNo || rowAfter.AssetName || rowAfter.AssetTagNo || code)
            : code;
        $('#ammDelAssetName').text('"' + String(label).replace(/"/g, '') + '"');
        $('#hfAMMDeleteCode').val(code);
        $('#ammReasonForDeleteInput').val('');
        ammShowModal('dvAMMDeleteConfirmModal');
        setTimeout(function () {
            $('#ammReasonForDeleteInput').focus();
        }, 300);
    });
}
window.DeleteAsset = DeleteAsset;

function bindAssetsMasterAttachmentModalRefresh() {
    const $host = $('#AssetsMaster_AttachmentControlmodal');
    $host.find('.modal').off('hidden.bs.modal.ammAttach').on('hidden.bs.modal.ammAttach', function () {
        //refreshAssetsMasterAttachmentButton($('#hdnAssetCode').val());
    });
}

function InitAttachmentControl(masterTableName, masterTableCode, detailTableName, detailTableCode, entryNo, entryDate, mode) {
    const url = `${sessionStorage.getItem('AppBaseURL')}/CustomControl/AttachmentControl`;
    $('#AssetsMaster_AttachmentControlmodal').load(url, {
        MasterTableName: masterTableName,
        MasterTableCode: parseInt(masterTableCode, 10) || 0,
        DetailTableName: detailTableName || '',
        DetailTableCode: parseInt(detailTableCode, 10) || 0,
        EntryNo: parseInt(entryNo, 10) || 0,
        EntryDate: entryDate || '',
        Mode: mode || 'all',
        SourceDownloadFileName: ''
    }, function () {
        bindAssetsMasterAttachmentModalRefresh();
    });
}

/** Master-level attachments. Unsaved assets use the attachment control temp queue, same as Expense Entry. */
function openAssetsMasterAttachmentControl() {
    const masterCode = parseInt($('#hdnAssetCode').val(), 10) || 0;
    const entryNo = masterCode;
    const entryDate = assetEntryDateForAttachmentControl();
    InitAttachmentControl('AssetsMaster', masterCode, '', 0, entryNo, entryDate, getAssetsMasterAttachmentControlMode());
}
window.openAssetsMasterAttachmentControl = openAssetsMasterAttachmentControl;
window.OpenAssetsMasterAttachment = openAssetsMasterAttachmentControl;

function openAMMListAttachmentControl(code, entryDateIso) {
    const masterCode = parseInt(code, 10) || 0;
    if (masterCode <= 0) {
        toastr.warning('Invalid record. Cannot open attachments.');
        return;
    }
    InitAttachmentControl('AssetsMaster', masterCode, '', 0, masterCode, entryDateIso || '', 'all');
}
window.openAMMListAttachmentControl = openAMMListAttachmentControl;

function ammIsUserCode(value) {
    return /^\d+$/.test(String(value || '').trim());
}

function getAmmPrintUserName() {
    const names = [];
    try {
        const detailsRaw = JSON.parse(sessionStorage.getItem('UserDetails') || 'null');
        const row = Array.isArray(detailsRaw) ? (detailsRaw[0] || {}) : (detailsRaw || {});
        names.push(row.UserName, row.userName, row.UserDesp, row.userDesp, row.EmployeeName, row.Name);
    } catch (e) { /* session details are optional */ }
    try {
        const auth = JSON.parse(sessionStorage.getItem('authKey') || '{}');
        names.push(auth.UserDesp, auth.EmployeeName, auth.Name, auth.UserFullName, auth.LoginName, auth.UserName);
    } catch (e) { /* auth key is optional */ }
    try {
        const profile = ($('#ERPProfileUserName').text() || '').replace(/[()]/g, '').trim();
        if (profile) names.push(profile);
    } catch (e) { /* profile label is optional */ }
    for (let i = 0; i < names.length; i++) {
        const name = String(names[i] || '').trim();
        if (name && !ammIsUserCode(name)) return name;
    }
    return '';
}

function formatAmmPrintDate(d) {
    const dt = d || new Date();
    const dd = String(dt.getDate()).padStart(2, '0');
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    const yyyy = dt.getFullYear();
    return dd + '-' + mm + '-' + yyyy;
}

function pickAssetGroupOfAsset(row) {
    const r = row || {};
    return (
        r.AssetGroupName || r.assetGroupName ||
        r.GroupOfAsset || r.groupOfAsset ||
        r['Group Of Asset'] || r['Asset Group Name'] ||
        r.GroupName || r.groupName || ''
    ).toString().trim();
}

function resolveAssetGroupForQr(code, tag, rowHint) {
    const fromHint = pickAssetGroupOfAsset(rowHint);
    if (fromHint) return fromHint;
    const pk = parseInt(code, 10) || 0;
    const t = (tag || '').toString().trim();
    const hit = (G_AssetListRows || []).find(function (x) {
        const xc = parseInt(x.Code || x.AssetsMaster_Code, 10) || 0;
        if (pk > 0 && xc === pk) return true;
        return t && (x.AssetTagNo || '').toString().trim() === t;
    });
    return pickAssetGroupOfAsset(hit);
}

function buildAssetQrLabelModel(apiRow, formFallback) {
    const row = apiRow || {};
    const fb = formFallback || {};
    const tag = (row.AssetTagNo || row.assetTagNo || fb.tag || '').trim();
    const assetName = (row.RefNo || row.AssetName || row.assetName || fb.refNo || '').trim();
    const assetType = (row.AssetType || row.assetType || fb.assetType || '').trim();
    const location = (row.Location || row.location || fb.location || '').trim();
    const groupOfAsset = (
        pickAssetGroupOfAsset(row) ||
        (fb.groupOfAsset || '').trim() ||
        resolveAssetGroupForQr(row.Code || row.AssetsMaster_Code, tag, null)
    );
    const printByApi = (row.PrintBy || row.printBy || row.UserName || row.userName || '').toString().trim();
    const printDateApi = (row.PrintDate || row.printDate || '').toString().trim();
    const printByName = getAmmPrintUserName();
    return {
        tag: tag,
        assetName: assetName.toUpperCase(),
        assetType: assetType.toUpperCase(),
        groupOfAsset: groupOfAsset.toUpperCase(),
        location: location.toUpperCase(),
        printDate: printDateApi || formatAmmPrintDate(new Date()),
        printBy: (printByApi && !ammIsUserCode(printByApi)) ? printByApi : (printByName || printByApi)
    };
}

/** 7cm × 4cm asset tag — print preview layout (reference label mockup). */
function openAssetQrPrintWindow(labelModel, printUrl, mode) {
    const printMode = (mode || 'preview').toLowerCase() === 'print' ? 'print' : 'preview';
    if (printUrl) {
        window.open(printUrl, '_blank');
        return;
    }
    const m = labelModel || {};
    const tag = (m.tag || '').trim();
    if (!tag) {
        toastr.warning('Asset Tag No is required to print QR code.');
        return;
    }
    const qrImg = ammQrDataUrl(tag);
    const w = window.open('', '_blank', 'width=420,height=320');
    if (!w) {
        toastr.warning('Allow pop-ups to print or preview the QR label.');
        return;
    }
    const html = '<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
        '<title>Asset Tag ' + esc(tag) + '</title>' +
        '<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css" />' +
        '<style>' +
        '@page { size: 7cm 4cm; margin: 0; }' +
        '* { box-sizing: border-box; }' +
        'html, body { margin: 0; padding: 0; background: #e2e8f0; }' +
        'body { display: flex; flex-direction: column; min-height: 100vh; min-height: 100dvh; }' +
        '.amm-qr-toolbar { display: flex; gap: 8px; padding: 8px 10px; background: #fff; position: sticky; top: 0; z-index: 20; }' +
        '.amm-qr-toolbar button { border: none; border-radius: 999px; padding: 7px 16px; font-size: 13px; font-weight: 600; cursor: pointer; }' +
        '.amm-qr-btn-print { background: #1f2937; color: #fff; }' +
        '.amm-qr-btn-close { background: #e5e7eb; color: #111827; }' +
        '.amm-qr-stage { flex: 1; display: flex; align-items: center; justify-content: center; padding: 16px 8px; }' +
        '.amm-qr-label { width: 7cm; height: 4cm; background: #fff; border: 1px solid #334155; border-radius: 5px; ' +
        'display: flex; flex-direction: column; overflow: hidden; color: #0f172a; font-family: Segoe UI, Arial, sans-serif; }' +
        '.amm-qr-logo-bar { display: flex; align-items: stretch; min-height: 7.4mm; background: #0f2744; -webkit-print-color-adjust: exact; print-color-adjust: exact; }' +
        '.amm-qr-logo-wrap { display: flex; align-items: center; background: #fff; padding: 0.6mm 1.6mm; }' +
        '.amm-qr-logo-wrap img { height: 5.6mm; width: auto; max-width: 26mm; object-fit: contain; display: block; -webkit-print-color-adjust: exact; print-color-adjust: exact; }' +
        '.amm-qr-header-title { flex: 1; display: flex; align-items: center; justify-content: center; gap: 1.6mm; color: #fff; font-size: 8.5pt; font-weight: 800; letter-spacing: 0.08em; white-space: nowrap; }' +
        '.amm-qr-header-title i { font-size: 9pt; }' +
        '.amm-qr-body { flex: 1; display: flex; min-height: 0; border-bottom: 1px solid #94a3b8; }' +
        '.amm-qr-left { flex: 1; padding: 2.2mm 2mm; border-right: 1px solid #94a3b8; display: flex; flex-direction: column; justify-content: space-between; }' +
        '.amm-qr-row { display: flex; align-items: flex-start; gap: 1.2mm; line-height: 1.15; }' +
        '.amm-qr-row i { color: #475569; font-size: 7pt; width: 3.2mm; margin-top: 0.3mm; flex-shrink: 0; }' +
        '.amm-qr-lbl { font-size: 5pt; color: #64748b; margin: 0; }' +
        '.amm-qr-val { font-size: 6pt; font-weight: 700; margin: 0; word-break: break-word; }' +
        '.amm-qr-right { width: 23mm; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 1mm; }' +
        '.amm-qr-right img { width: 17mm; height: 17mm; display: block; }' +
        '.amm-qr-tag { font-size: 5.5pt; font-weight: 700; margin-top: 0.6mm; text-align: center; word-break: break-all; }' +
        '.amm-qr-foot { display: flex; align-items: center; justify-content: space-between; padding: 0.7mm 2mm; font-size: 5pt; color: #64748b; }' +
        '.amm-qr-foot span { display: inline-flex; align-items: center; gap: 1mm; }' +
        '.amm-qr-foot i { font-size: 6pt; }' +
        '.amm-qr-foot b { color: #0f172a; font-weight: 700; }' +
        '.amm-qr-sep { margin: 0 2mm; color: #94a3b8; }' +
        '@media print { html, body { background: #fff; min-height: 0; } .amm-qr-toolbar, .no-print { display: none !important; } .amm-qr-stage { padding: 0; } .amm-qr-label { margin: 0; border-radius: 0; } }' +
        '</style></head><body>' +
        '<div class="amm-qr-toolbar no-print">' +
        '<button type="button" class="amm-qr-btn-print" onclick="window.print()"><i class="fa-solid fa-print"></i> Print</button>' +
        '<button type="button" class="amm-qr-btn-close" onclick="ammCloseQrPreview()"><i class="fa-solid fa-xmark"></i> Close</button>' +
        '</div>' +
        '<div class="amm-qr-stage"><div class="amm-qr-label">' +
        '<div class="amm-qr-logo-bar">' +
        '<div class="amm-qr-logo-wrap"><img src="https://www.ite-oman.com/images/ite-new-logo.png" alt="ITE" /></div>' +
        '<div class="amm-qr-header-title"><i class="fa-solid fa-cube"></i> ASSET QR</div>' +
        '</div>' +
        '<div class="amm-qr-body">' +
        '<div class="amm-qr-left">' +
        '<div class="amm-qr-row"><i class="fa-solid fa-box"></i><div><p class="amm-qr-lbl">Asset Name</p><p class="amm-qr-val">' + esc(m.assetName || '—') + '</p></div></div>' +
        '<div class="amm-qr-row"><i class="fa-solid fa-layer-group"></i><div><p class="amm-qr-lbl">Asset Group</p><p class="amm-qr-val">' + esc(m.groupOfAsset || '—') + '</p></div></div>' +
        '<div class="amm-qr-row"><i class="fa-solid fa-sitemap"></i><div><p class="amm-qr-lbl">Asset Type</p><p class="amm-qr-val">' + esc(m.assetType || '—') + '</p></div></div>' +
        '<div class="amm-qr-row"><i class="fa-solid fa-location-dot"></i><div><p class="amm-qr-lbl">Location</p><p class="amm-qr-val">' + esc(m.location || '—') + '</p></div></div>' +
        '</div>' +
        '<div class="amm-qr-right"><img src="' + qrImg + '" alt="QR" /><div class="amm-qr-tag">' + esc(tag) + '</div></div>' +
        '</div>' +
        '<div class="amm-qr-foot">' +
        '<span><i class="fa-solid fa-print"></i> Print Date <b>' + esc(m.printDate) + '</b></span>' +
        '<span class="amm-qr-sep">|</span>' +
        '<span><i class="fa-solid fa-user"></i> Print By <b>' + esc(m.printBy || '—') + '</b></span>' +
        '</div></div></div>' +
        '<script>' +
        'function ammCloseQrPreview(){' +
        'if(window.opener){window.close();return;}' +
        'if(history.length>1){history.back();return;}' +
        'window.close();' +
        '}' +
        'window.onload=function(){window.focus();' +
        (printMode === 'print' ? 'setTimeout(function(){window.print();},400);' : '') +
        '};' +
        '<\/script></body></html>';
    w.document.open();
    w.document.write(html);
    w.document.close();
}

function getAssetQrFormFallback() {
    const typeText = ($('#ddlAssetType option:selected').text() || '').trim();
    const code = parseInt($('#hdnAssetCode').val(), 10) || 0;
    const tag = ($('#txtAssetTagNo').val() || '').trim();
    return {
        tag: tag,
        refNo: ($('#txtRefNo').val() || '').trim(),
        assetType: typeText === '-- Select Asset Type --' ? '' : typeText,
        location: ($('#txtLocation').val() || '').trim(),
        groupOfAsset: resolveAssetGroupForQr(code, tag, null)
    };
}

function getAssetQrListFallback(code) {
    const row = (G_AssetListRows || []).find(function (x) {
        return parseInt(x.Code || x.AssetsMaster_Code, 10) === parseInt(code, 10);
    }) || {};
    return {
        tag: (row.AssetTagNo || '').toString().trim(),
        refNo: (row.RefNo || row.AssetName || '').toString().trim(),
        assetType: (row.AssetType || '').toString().trim(),
        location: (row.Location || '').toString().trim(),
        groupOfAsset: pickAssetGroupOfAsset(row)
    };
}

/** List Action: PrintAssetQrCode(code, 'preview' | 'print') — rights like New/Edit. */
function PrintAssetQrCode(code, mode) {
    const recordCode = parseInt(code, 10) || parseInt($('#hdnAssetCode').val(), 10) || 0;
    const printMode = (mode || 'preview').toLowerCase() === 'print' ? 'print' : 'preview';
    const optionName = printMode === 'print' ? 'Print' : 'Preview';
    if (recordCode <= 0) {
        toastr.warning('Invalid record. Refresh the list and try again.');
        return;
    }

    const runPrint = function () {
        const listFb = getAssetQrListFallback(recordCode);
        const formFb = getAssetQrFormFallback();
        const fb = {
            tag: listFb.tag || formFb.tag,
            refNo: listFb.refNo || formFb.refNo,
            assetType: listFb.assetType || formFb.assetType,
            location: listFb.location || formFb.location,
            groupOfAsset: listFb.groupOfAsset || formFb.groupOfAsset || resolveAssetGroupForQr(recordCode, listFb.tag || formFb.tag, null)
        };
        AssetsMasterService.GetPrintQrUrl(recordCode).then(function (res) {
            const row = firstPayloadRow(res) || {};
            const url = (row.PrintUrl || row.QrPrintUrl || row.Url || '').trim();
            const label = buildAssetQrLabelModel(row, fb);
            if (!label.tag) label.tag = fb.tag;
            if (!label.assetName) label.assetName = (fb.refNo || '').toUpperCase();
            if (!label.tag) {
                toastr.warning('Asset Tag No is not generated yet.');
                return;
            }
            openAssetQrPrintWindow(label, url, printMode);
        }).catch(function () {
            if (!fb.tag) {
                toastr.warning('Asset Tag No is not generated yet.');
                return;
            }
            openAssetQrPrintWindow(buildAssetQrLabelModel({}, fb), '', printMode);
        });
    };

    checkAssetModuleRight(optionName, 'Y').then(function (response) {
        if (!response || response.CheckModuleOptionRight === 'N') {
            toastr.error((response && response.Msg) || ('Permission denied for ' + optionName + '.'));
            return;
        }
        runPrint();
    });
}
window.PrintAssetQrCode = PrintAssetQrCode;

function checkPrintQrRights() {
    const names = ['Print', 'Print QR', 'PrintQR'];
    let chain = Promise.resolve(false);
    names.forEach(function (name) {
        chain = chain.then(function (found) {
            if (found) return true;
            return checkAssetModuleRight(name, 'N').then(function (response) {
                if (response && response.CheckModuleOptionRight === 'Y') {
                    G_CanPrintQr = true;
                    return true;
                }
                return false;
            }).catch(function () { return false; });
        });
    });
}

$(document).ready(function () {
    $('#AssetsMasterPage').find('input, select, textarea').attr('autocomplete', 'off');
    ensureAssetsMasterHeading();
    loadAccountFieldConfig();
    checkPrintQrRights();
    ammShowLoader();
    Promise.all([loadAmmMainCompanyFlag(), loadBranchPermissions(), loadFinanceDecimalDigits()]).then(function () {
        applyActionRightsToUI();
        return LoadAssetList(false);
    }).catch(function (err) {
        console.error('AssetsMaster init', err);
        toastr.error('Failed to initialize Assets Master.');
    }).finally(ammHideLoader);

    document.addEventListener('bizsol:attachmentcontrol:changed', function (ev) {
        const d = ev && ev.detail;
        if (!d || d.tempMode) return;
        if (d.masterTableName !== 'AssetsMaster') return;
        if (!$('#ammListPanel').is(':visible')) return;
        LoadAssetList();
    });

    $('#btnNewAsset').on('click', OpenNewAsset);
    $('#btnAMMConfirmDelete').on('click', function () {
        const delCode = parseInt($('#hfAMMDeleteCode').val(), 10) || 0;
        const reason = ($('#ammReasonForDeleteInput').val() || '').trim();
        if (!reason) {
            toastr.warning('Please provide a reason for deletion.');
            $('#ammReasonForDeleteInput').focus();
            return;
        }
        if (delCode > 0) callDeleteAssetApi(delCode, reason);
    });
    $('#btnSaveAsset').on('click', SaveAsset);
    $('#btnAssetsMasterAttach').on('click', openAssetsMasterAttachmentControl);

    $('#ddlAssetCurrency').on('change', applyCurrencyUi);
    $('#txtAssetValue').on('input', function () {
        validateAssetValueInput(this);
        updateDepYearTotal();
    });
    $('#txtAssetValue').on('blur', function () {
        formatAssetValueField();
        updateDepYearTotal();
    });
    $('#txtAssetLife').on('input', function () {
        validateDecimalInput(this, true);
    });
    $('#ammSearch').on('input', filterAssetListClientSide);
    $('#ddlAssetType').on('change', clearAssetTagOnTypeChange);
    $('#txtPurchaseDate').on('change', rebuildDepYearGrid);
    $('#tblAssetDepYearsBody').on('input', '.js-dep-amt', function () {
        if (!isManualYes($(this).attr('data-manual'))) return;
        enforceMaxDecimalPlaces(this, getAmountDecimalPlaces());
        $(this).attr('data-manual', 'Y');
        $(this).closest('td').find('.js-dep-manual').val('Y');
        if (($(this).val() || '').toString().trim() !== '') $(this).removeClass('amm-input-error');
        updateDepYearTotal();
    });
    $('#tblAssetDepYearsBody').on('blur', '.js-dep-amt', function () {
        if (!isManualYes($(this).attr('data-manual'))) return;
        formatDepreciationAmountInput(this);
        updateDepYearTotal();
    });
    $('#ddlMachineNo').on('change', function () {
        $('#hdnMachineMasterCode').val(parseInt($(this).val(), 10) || 0);
    });
});

/* ============================================================
   Asset QR label print from the button above the grid.
   QR codes are drawn locally so every label is ready before print.
     1 Page          — one label on each page (7cm × 4cm)
     Multiple Pages  — 3 columns × 9 rows, 27 labels of 70 mm × 42.4 mm on each 11″ × 16.5″ sheet
   ============================================================ */
const AMM_QR_MULTI_PAGE_W = '11in';
const AMM_QR_MULTI_PAGE_H = '16.5in';
const AMM_QR_MULTI_PAGE_W_MM = 11 * 25.4;
const AMM_QR_MULTI_PAGE_H_MM = 16.5 * 25.4;
const AMM_QR_LABEL_W_MM = 70;
const AMM_QR_LABEL_H_MM = 42.4;
const AMM_QR_SHEET_COLS = 3;
const AMM_QR_SHEET_ROWS = 9;
const AMM_QR_SHEET_LABELS_PER_PAGE = AMM_QR_SHEET_COLS * AMM_QR_SHEET_ROWS;

/** Equal gap between columns, rows, and page edges (labels stay 70 × 42.4 mm). */
function ammQrMultiSheetGapMm() {
    const gridW = AMM_QR_SHEET_COLS * AMM_QR_LABEL_W_MM;
    const gridH = AMM_QR_SHEET_ROWS * AMM_QR_LABEL_H_MM;
    return {
        gapX: Math.max(0, (AMM_QR_MULTI_PAGE_W_MM - gridW) / (AMM_QR_SHEET_COLS + 1)),
        gapY: Math.max(0, (AMM_QR_MULTI_PAGE_H_MM - gridH) / (AMM_QR_SHEET_ROWS + 1))
    };
}

function ammQrMultiLabelOriginMm(col, row) {
    const g = ammQrMultiSheetGapMm();
    return {
        x: g.gapX + col * (AMM_QR_LABEL_W_MM + g.gapX),
        y: g.gapY + row * (AMM_QR_LABEL_H_MM + g.gapY)
    };
}

const AMM_QR_CACHE = Object.create(null);
const AMM_QR_MASKS = [
    function (r, c) { return ((r + c) & 1) === 0; },
    function (r, c) { return (r & 1) === 0; },
    function (r, c) { return c % 3 === 0; },
    function (r, c) { return (r + c) % 3 === 0; },
    function (r, c) { return ((r >> 1) + Math.floor(c / 3)) % 2 === 0; },
    function (r, c) { return ((r * c) % 2) + ((r * c) % 3) === 0; },
    function (r, c) { return ((((r * c) % 2) + ((r * c) % 3)) & 1) === 0; },
    function (r, c) { return ((((r + c) & 1) + ((r * c) % 3)) & 1) === 0; }
];
const AMM_QR_SPEC = {
    1: { ec: 10, groups: [[1, 16]], align: [], rem: 0 },
    2: { ec: 16, groups: [[1, 28]], align: [6, 18], rem: 7 },
    3: { ec: 26, groups: [[1, 44]], align: [6, 22], rem: 7 },
    4: { ec: 18, groups: [[2, 32]], align: [6, 26], rem: 7 },
    5: { ec: 24, groups: [[2, 43]], align: [6, 30], rem: 7 },
    6: { ec: 16, groups: [[4, 27]], align: [6, 34], rem: 7 },
    7: { ec: 18, groups: [[4, 31]], align: [6, 22, 38], rem: 0 },
    8: { ec: 22, groups: [[2, 38], [2, 39]], align: [6, 24, 42], rem: 0 },
    9: { ec: 22, groups: [[3, 36], [2, 37]], align: [6, 26, 46], rem: 0 },
    10: { ec: 26, groups: [[4, 43], [1, 44]], align: [6, 28, 50], rem: 0 }
};

function ammQrUtf8(text) {
    const str = String(text == null ? '' : text);
    if (typeof TextEncoder !== 'undefined') return Array.from(new TextEncoder().encode(str));
    const out = [];
    for (let i = 0; i < str.length; i++) {
        const c = str.charCodeAt(i);
        if (c < 0x80) out.push(c);
        else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
        else out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return out;
}

function ammQrGf() {
    if (ammQrGf.exp) return ammQrGf;
    const exp = new Uint8Array(512);
    const log = new Uint8Array(256);
    let x = 1;
    for (let i = 0; i < 255; i++) {
        exp[i] = x;
        log[x] = i;
        x <<= 1;
        if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) exp[i] = exp[i - 255];
    ammQrGf.exp = exp;
    ammQrGf.log = log;
    return ammQrGf;
}

function ammQrMul(a, b) {
    if (!a || !b) return 0;
    const gf = ammQrGf();
    return gf.exp[gf.log[a] + gf.log[b]];
}

function ammQrRs(data, degree) {
    const gf = ammQrGf();
    let gen = [1];
    for (let i = 0; i < degree; i++) {
        const next = new Array(gen.length + 1).fill(0);
        for (let j = 0; j < gen.length; j++) {
            next[j] ^= gen[j];
            next[j + 1] ^= ammQrMul(gen[j], gf.exp[i]);
        }
        gen = next;
    }
    const res = data.concat(new Array(degree).fill(0));
    for (let i = 0; i < data.length; i++) {
        const coef = res[i];
        if (!coef) continue;
        for (let j = 0; j < gen.length; j++) res[i + j] ^= ammQrMul(gen[j], coef);
    }
    return res.slice(data.length);
}

function ammQrDataCodewords(version) {
    let n = 0;
    AMM_QR_SPEC[version].groups.forEach(function (g) { n += g[0] * g[1]; });
    return n;
}

function ammQrPayload(bytes, version) {
    const countBits = version < 10 ? 8 : 16;
    const bits = [];
    function put(value, len) {
        for (let i = len - 1; i >= 0; i--) bits.push((value >>> i) & 1);
    }
    put(0x4, 4);
    put(bytes.length, countBits);
    bytes.forEach(function (b) { put(b, 8); });
    const capacity = ammQrDataCodewords(version) * 8;
    const term = Math.min(4, capacity - bits.length);
    for (let i = 0; i < term; i++) bits.push(0);
    while (bits.length % 8) bits.push(0);
    const pads = [0xec, 0x11];
    let p = 0;
    while (bits.length < capacity) {
        put(pads[p], 8);
        p ^= 1;
    }
    const words = [];
    for (let i = 0; i < bits.length; i += 8) {
        let v = 0;
        for (let b = 0; b < 8; b++) v = (v << 1) | bits[i + b];
        words.push(v);
    }
    return words;
}

function ammQrInterleave(data, version) {
    const spec = AMM_QR_SPEC[version];
    const blocks = [];
    let offset = 0;
    spec.groups.forEach(function (g) {
        for (let i = 0; i < g[0]; i++) {
            const chunk = data.slice(offset, offset + g[1]);
            offset += g[1];
            blocks.push({ data: chunk, ecc: ammQrRs(chunk, spec.ec) });
        }
    });
    const out = [];
    const maxData = Math.max.apply(null, blocks.map(function (b) { return b.data.length; }));
    for (let i = 0; i < maxData; i++) {
        blocks.forEach(function (b) { if (i < b.data.length) out.push(b.data[i]); });
    }
    for (let i = 0; i < spec.ec; i++) {
        blocks.forEach(function (b) { out.push(b.ecc[i]); });
    }
    return out;
}

function ammQrFormatBits(mask) {
    let rem = mask << 10;
    for (let i = 4; i >= 0; i--) {
        if (rem & (1 << (i + 10))) rem ^= 0x537 << i;
    }
    return ((mask << 10) | rem) ^ 0x5412;
}

function ammQrVersionBits(version) {
    let rem = version;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ (((rem >>> 11) & 1) * 0x1F25);
    return (version << 12) | (rem & 0xfff);
}

function ammBuildQrMatrix(text) {
    const bytes = ammQrUtf8(text);
    let version = 0;
    for (let v = 1; v <= 10; v++) {
        const countBits = v < 10 ? 8 : 16;
        if ((4 + countBits + bytes.length * 8) <= ammQrDataCodewords(v) * 8) {
            version = v;
            break;
        }
    }
    if (!version) return null;
    const codewords = ammQrInterleave(ammQrPayload(bytes, version), version);
    const n = 21 + (version - 1) * 4;
    const mod = [];
    const fn = [];
    for (let r = 0; r < n; r++) {
        mod.push(new Array(n).fill(false));
        fn.push(new Array(n).fill(false));
    }
    function setFn(r, c, dark) {
        if (r < 0 || c < 0 || r >= n || c >= n) return;
        mod[r][c] = !!dark;
        fn[r][c] = true;
    }
    function finder(row, col) {
        for (let r = -1; r <= 7; r++) {
            for (let c = -1; c <= 7; c++) {
                const rr = row + r;
                const cc = col + c;
                if (rr < 0 || cc < 0 || rr >= n || cc >= n) continue;
                const edge = r === 0 || r === 6 || c === 0 || c === 6;
                const core = r >= 2 && r <= 4 && c >= 2 && c <= 4;
                setFn(rr, cc, r >= 0 && r <= 6 && c >= 0 && c <= 6 && (edge || core));
            }
        }
    }
    finder(0, 0);
    finder(0, n - 7);
    finder(n - 7, 0);
    for (let i = 0; i < n; i++) {
        if (!fn[6][i]) setFn(6, i, (i & 1) === 0);
        if (!fn[i][6]) setFn(i, 6, (i & 1) === 0);
    }
    const align = AMM_QR_SPEC[version].align;
    function ammQrInFinder(r, c) {
        return (r <= 8 && c <= 8) || (r <= 8 && c >= n - 8) || (r >= n - 8 && c <= 8);
    }
    align.forEach(function (r) {
        align.forEach(function (c) {
            if (ammQrInFinder(r, c)) return;
            for (let dr = -2; dr <= 2; dr++) {
                for (let dc = -2; dc <= 2; dc++) {
                    const on = Math.max(Math.abs(dr), Math.abs(dc)) === 2 || (dr === 0 && dc === 0);
                    setFn(r + dr, c + dc, on);
                }
            }
        });
    });
    for (let i = 0; i <= 8; i++) {
        if (!fn[8][i]) setFn(8, i, false);
        if (!fn[i][8]) setFn(i, 8, false);
    }
    for (let i = 0; i < 8; i++) {
        setFn(8, n - 1 - i, false);
        setFn(n - 1 - i, 8, false);
    }
    setFn(n - 8, 8, true);
    if (version >= 7) {
        const vb = ammQrVersionBits(version);
        for (let i = 0; i < 18; i++) {
            const bit = ((vb >>> i) & 1) === 1;
            const a = n - 11 + (i % 3);
            const b = Math.floor(i / 3);
            setFn(a, b, bit);
            setFn(b, a, bit);
        }
    }
    const bits = [];
    codewords.forEach(function (word) {
        for (let i = 7; i >= 0; i--) bits.push((word >>> i) & 1);
    });
    let bi = 0;
    for (let right = n - 1; right >= 1; right -= 2) {
        if (right === 6) right = 5;
        const upward = ((right + 1) & 2) === 0;
        for (let vert = 0; vert < n; vert++) {
            const row = upward ? n - 1 - vert : vert;
            for (let j = 0; j < 2; j++) {
                const col = right - j;
                if (fn[row][col]) continue;
                mod[row][col] = bi < bits.length ? bits[bi] === 1 : false;
                bi++;
            }
        }
    }
    function writeFormat(grid, mask) {
        const bits15 = ammQrFormatBits(mask);
        for (let i = 0; i < 15; i++) {
            const mod = ((bits15 >>> i) & 1) === 1;
            if (i < 6) grid[i][8] = mod;
            else if (i < 8) grid[i + 1][8] = mod;
            else grid[n - 15 + i][8] = mod;
            if (i < 8) grid[8][n - i - 1] = mod;
            else if (i < 9) grid[8][15 - i] = mod;
            else grid[8][14 - i] = mod;
        }
        grid[n - 8][8] = true;
    }
    function penalty(grid) {
        let score = 0;
        function run(get) {
            for (let a = 0; a < n; a++) {
                let last = get(a, 0);
                let count = 1;
                for (let b = 1; b < n; b++) {
                    const v = get(a, b);
                    if (v === last) count++;
                    else {
                        if (count >= 5) score += 3 + (count - 5);
                        last = v;
                        count = 1;
                    }
                }
                if (count >= 5) score += 3 + (count - 5);
            }
        }
        run(function (r, c) { return grid[r][c]; });
        run(function (c, r) { return grid[r][c]; });
        for (let r = 0; r < n - 1; r++) {
            for (let c = 0; c < n - 1; c++) {
                const v = grid[r][c];
                if (v === grid[r][c + 1] && v === grid[r + 1][c] && v === grid[r + 1][c + 1]) score += 3;
            }
        }
        const pat = ['10111010000', '00001011101'];
        function bitsOf(vals) { return vals.map(function (v) { return v ? '1' : '0'; }).join(''); }
        for (let r = 0; r < n; r++) {
            const row = bitsOf(grid[r]);
            const colVals = [];
            for (let c = 0; c < n; c++) colVals.push(grid[c][r]);
            const col = bitsOf(colVals);
            pat.forEach(function (p) {
                let from = 0;
                while (row.indexOf(p, from) >= 0) { score += 40; from = row.indexOf(p, from) + 1; }
                from = 0;
                while (col.indexOf(p, from) >= 0) { score += 40; from = col.indexOf(p, from) + 1; }
            });
        }
        let dark = 0;
        for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (grid[r][c]) dark++;
        score += 10 * Math.floor(Math.abs(dark * 100 / (n * n) - 50) / 5);
        return score;
    }
    let best = null;
    let bestScore = Infinity;
    let bestMask = 0;
    for (let mask = 0; mask < 8; mask++) {
        const grid = mod.map(function (row) { return row.slice(); });
        for (let r = 0; r < n; r++) {
            for (let c = 0; c < n; c++) {
                if (!fn[r][c] && AMM_QR_MASKS[mask](r, c)) grid[r][c] = !grid[r][c];
            }
        }
        writeFormat(grid, mask);
        const score = penalty(grid);
        if (score < bestScore) {
            bestScore = score;
            best = grid;
            bestMask = mask;
        }
    }
    best.mask = bestMask;
    return best;
}

function ammQrDataUrl(text) {
    const value = String(text == null ? '' : text);
    if (AMM_QR_CACHE[value]) return AMM_QR_CACHE[value];
    const matrix = ammBuildQrMatrix(value);
    if (!matrix) return '';
    const n = matrix.length;
    const scale = 4;
    const quiet = 2;
    const canvas = document.createElement('canvas');
    canvas.width = (n + quiet * 2) * scale;
    canvas.height = canvas.width;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#000000';
    for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
            if (!matrix[r][c]) continue;
            ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
        }
    }
    const url = canvas.toDataURL('image/png');
    AMM_QR_CACHE[value] = url;
    return url;
}

function ammLabelsFromGrid() {
    const data = window.filteredData_tblAssetList;
    const rows = Array.isArray(data) ? data : [];
    const printDate = formatAmmPrintDate(new Date());
    const printBy = getAmmPrintUserName();
    const labels = [];
    let skipped = 0;
    rows.forEach(function (row) {
        const tag = (row['Tag No'] || row.AssetTagNo || row.assetTagNo || '').toString().trim();
        if (!tag) {
            skipped += 1;
            return;
        }
        const name = (row['Ref No'] || row.RefNo || row.AssetName || '').toString().trim();
        const code = parseInt(row.Code, 10) || 0;
        const groupOfAsset = resolveAssetGroupForQr(code, tag, null);
        labels.push({
            tag: tag,
            assetName: name.toUpperCase(),
            assetType: (row['Asset Type'] || '').toString().trim().toUpperCase(),
            groupOfAsset: groupOfAsset.toUpperCase(),
            location: (row.Location || '').toString().trim().toUpperCase(),
            printDate: printDate,
            printBy: printBy
        });
    });
    return { labels: labels, skipped: skipped };
}

let AMM_PRINT_LOGO = 'https://www.ite-oman.com/images/ite-new-logo.png';
const AMM_PRINT_LOGO_DATA = 'data:image/png;base64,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UmVhZHlxyWU8AAADI2lUWHRYTUw6Y29tLmFkb2JlLnhtcAAAAAAAPD94cGFja2V0IGJlZ2luPSLvu78iIGlkPSJXNU0wTXBDZWhpSHpyZVN6TlRjemtjOWQiPz4gPHg6eG1wbWV0YSB4bWxuczp4PSJhZG9iZTpuczptZXRhLyIgeDp4bXB0az0iQWRvYmUgWE1QIENvcmUgNi4wLWMwMDIgNzkuMTY0MzUyLCAyMDIwLzAxLzMwLTE1OjUwOjM4ICAgICAgICAiPiA8cmRmOlJERiB4bWxuczpyZGY9Imh0dHA6Ly93d3cudzMub3JnLzE5OTkvMDIvMjItcmRmLXN5bnRheC1ucyMiPiA8cmRmOkRlc2NyaXB0aW9uIHJkZjphYm91dD0iIiB4bWxuczp4bXBNTT0iaHR0cDovL25zLmFkb2JlLmNvbS94YXAvMS4wL21tLyIgeG1sbnM6c3RSZWY9Imh0dHA6Ly9ucy5hZG9iZS5jb20veGFwLzEuMC9zVHlwZS9SZXNvdXJjZVJlZiMiIHhtbG5zOnhtcD0iaHR0cDovL25zLmFkb2JlLmNvbS94YXAvMS4wLyIgeG1wTU06RG9jdW1lbnRJRD0ieG1wLmRpZDpENTI1MDAyN0MyRDYxMUYwQTAxMUIyMUQ0QzM5NDc0MSIgeG1wTU06SW5zdGFuY2VJRD0ieG1wLmlpZDpENTI1MDAyNkMyRDYxMUYwQTAxMUIyMUQ0QzM5NDc0MSIgeG1wOkNyZWF0b3JUb29sPSJBZG9iZSBQaG90b3Nob3AgMjEuMSAoV2luZG93cykiPiA8eG1wTU06RGVyaXZlZEZyb20gc3RSZWY6aW5zdGFuY2VJRD0ieG1wLmlpZDo4NDFEOTM0MzZCNzkxMUVGOUU0RkIwRTAxQTdENTgyMCIgc3RSZWY6ZG9jdW1lbnRJRD0ieG1wLmRpZDo4NDFEOTM0NDZCNzkxMUVGOUU0RkIwRTAxQTdENTgyMCIvPiA8L3JkZjpEZXNjcmlwdGlvbj4gPC9yZGY6UkRGPiA8L3g6eG1wbWV0YT4gPD94cGFja2V0IGVuZD0iciI/PmBcErQAAE7rSURBVHjatJK/axRBFMe/b2Zn9u6ynnJdQlCPKIgJGH8gWtgHsYgKtvaCWCha+hekFEHSBSubRIsIChZWnoXNETGQNHYSzsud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';
function ammWarmPrintLogo() {
    if (AMM_PRINT_LOGO.indexOf('data:') === 0 || ammWarmPrintLogo.started) return;
    ammWarmPrintLogo.started = true;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = function () {
        try {
            const canvas = document.createElement('canvas');
            canvas.width = img.naturalWidth || 160;
            canvas.height = img.naturalHeight || 48;
            canvas.getContext('2d').drawImage(img, 0, 0);
            const url = canvas.toDataURL('image/png');
            if (url && url.indexOf('data:') === 0) AMM_PRINT_LOGO = url;
        } catch (e) { /* remote logo stays if the image cannot be copied */ }
    };
    img.src = AMM_PRINT_LOGO;
}

function ammQrLabelCardHtml(m) {
    const tag = (m.tag || '').trim();
    const qrImg = ammQrDataUrl(tag);
    return (
        '<div class="amm-qr-label">' +
        '<div class="amm-qr-logo-bar">' +
        '<div class="amm-qr-logo-wrap"><img src="' + AMM_PRINT_LOGO + '" alt="ITE" /></div>' +
        '<div class="amm-qr-header-title">ASSET QR</div>' +
        '</div>' +
        '<div class="amm-qr-body">' +
        '<div class="amm-qr-left">' +
        '<div class="amm-qr-row"><div><p class="amm-qr-lbl">Asset Name</p><p class="amm-qr-val">' + esc(m.assetName || '—') + '</p></div></div>' +
        '<div class="amm-qr-row"><div><p class="amm-qr-lbl">Asset Group</p><p class="amm-qr-val">' + esc(m.groupOfAsset || '—') + '</p></div></div>' +
        '<div class="amm-qr-row"><div><p class="amm-qr-lbl">Asset Type</p><p class="amm-qr-val">' + esc(m.assetType || '—') + '</p></div></div>' +
        '<div class="amm-qr-row"><div><p class="amm-qr-lbl">Location</p><p class="amm-qr-val">' + esc(m.location || '—') + '</p></div></div>' +
        '</div>' +
        '<div class="amm-qr-right"><img src="' + qrImg + '" alt="QR" /><div class="amm-qr-tag">' + esc(tag) + '</div></div>' +
        '</div>' +
        '<div class="amm-qr-foot">' +
        '<span>Print Date <b>' + esc(m.printDate) + '</b></span>' +
        '<span class="amm-qr-sep">|</span>' +
        '<span>Print By <b>' + esc(m.printBy || '—') + '</b></span>' +
        '</div></div>'
    );
}

function openAssetListPrintWindow(mode, output) {
    const pack = ammLabelsFromGrid();
    if (!pack.labels.length) {
        toastr.warning('No asset tag is available to print.');
        return;
    }
    if (pack.skipped) {
        toastr.info(pack.skipped + ' row(s) skipped because Tag No is blank.');
    }
    const onePerPage = mode !== 'many';
    const labels = pack.labels;
    ammShowLoader();
    if (output === 'download') {
        ammDownloadLabelsFast(labels, onePerPage).then(function () {
            toastr.success('QR labels downloaded.');
        }).catch(function (err) {
            console.error('Download QR labels', err);
            toastr.error('Could not download the QR labels.');
        }).finally(ammHideLoader);
        return;
    }
    const cards = new Array(labels.length);
    let index = 0;
    function finish(body) {
        const sheetGap = onePerPage ? { gapX: 0, gapY: 0 } : ammQrMultiSheetGapMm();
        const sheetPad = sheetGap.gapY.toFixed(2) + 'mm ' + sheetGap.gapX.toFixed(2) + 'mm';
        const sheetGridGap = sheetGap.gapY.toFixed(2) + 'mm ' + sheetGap.gapX.toFixed(2) + 'mm';
        const pageCss = onePerPage
            ? '@page { size: 7cm 4cm; margin: 0; } .amm-qr-stage { page-break-after: always; break-after: page; } .amm-qr-stage:last-child { page-break-after: auto; break-after: auto; }'
            : '@page { size: ' + AMM_QR_MULTI_PAGE_W + ' ' + AMM_QR_MULTI_PAGE_H + '; margin: 0; } .amm-sheet { page-break-after: always; break-after: page; } .amm-sheet:last-child { page-break-after: auto; break-after: auto; }';
        const html = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Asset QR Labels</title>' +
        '<style>' +
        pageCss +
        '* { box-sizing: border-box; }' +
        'html, body { margin: 0; padding: 0; background: #e2e8f0; }' +
        '.amm-qr-toolbar { display: flex; gap: 8px; padding: 8px 10px; background: #fff; position: sticky; top: 0; z-index: 20; }' +
        '.amm-qr-toolbar button { border: none; border-radius: 999px; padding: 7px 16px; font-size: 13px; font-weight: 600; cursor: pointer; }' +
        '.amm-qr-btn-print { background: #1f2937; color: #fff; }' +
        '.amm-qr-btn-close { background: #e5e7eb; color: #111827; }' +
        '.amm-qr-stage { display: flex; align-items: center; justify-content: center; padding: 16px 8px; }' +
        '.amm-sheet { width: ' + AMM_QR_MULTI_PAGE_W + '; height: ' + AMM_QR_MULTI_PAGE_H + '; margin: 12px auto; padding: ' + sheetPad + '; box-sizing: border-box; background: #fff; display: grid; grid-template-columns: repeat(' + AMM_QR_SHEET_COLS + ', ' + AMM_QR_LABEL_W_MM + 'mm); grid-template-rows: repeat(' + AMM_QR_SHEET_ROWS + ', ' + AMM_QR_LABEL_H_MM + 'mm); gap: ' + sheetGridGap + '; align-content: start; justify-content: start; }' +
        '.amm-sheet .amm-qr-label { width: ' + AMM_QR_LABEL_W_MM + 'mm; height: ' + AMM_QR_LABEL_H_MM + 'mm; border: 0.25mm solid #111827; border-radius: 0; }' +
        '.amm-qr-label { width: 7cm; height: 4cm; background: #fff; border: 1px solid #334155; border-radius: 5px; display: flex; flex-direction: column; overflow: hidden; color: #0f172a; font-family: Segoe UI, Arial, sans-serif; }' +
        '.amm-qr-logo-bar { display: flex; align-items: stretch; min-height: 7.4mm; background: #0f2744; -webkit-print-color-adjust: exact; print-color-adjust: exact; }' +
        '.amm-qr-logo-wrap { display: flex; align-items: center; background: #fff; padding: 0.6mm 1.6mm; }' +
        '.amm-qr-logo-wrap img { height: 5.6mm; width: auto; max-width: 26mm; object-fit: contain; display: block; -webkit-print-color-adjust: exact; print-color-adjust: exact; }' +
        '.amm-qr-header-title { flex: 1; display: flex; align-items: center; justify-content: center; gap: 1.6mm; color: #fff; font-size: 8.5pt; font-weight: 800; letter-spacing: 0.08em; white-space: nowrap; }' +
        '.amm-qr-header-title i { font-size: 9pt; }' +
        '.amm-qr-body { flex: 1; display: flex; min-height: 0; border-bottom: 1px solid #94a3b8; }' +
        '.amm-qr-left { flex: 1; padding: 2.2mm 2mm; border-right: 1px solid #94a3b8; display: flex; flex-direction: column; justify-content: space-between; }' +
        '.amm-qr-row { display: flex; align-items: flex-start; gap: 1.2mm; line-height: 1.15; }' +
        '.amm-qr-row i { color: #475569; font-size: 7pt; width: 3.2mm; margin-top: 0.3mm; flex-shrink: 0; }' +
        '.amm-qr-lbl { font-size: 5pt; color: #64748b; margin: 0; }' +
        '.amm-qr-val { font-size: 6pt; font-weight: 700; margin: 0; word-break: break-word; }' +
        '.amm-qr-right { width: 23mm; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 1mm; }' +
        '.amm-qr-right img { width: 17mm; height: 17mm; display: block; }' +
        '.amm-qr-tag { font-size: 5.5pt; font-weight: 700; margin-top: 0.6mm; text-align: center; word-break: break-all; }' +
        '.amm-qr-foot { display: flex; align-items: center; justify-content: space-between; padding: 0.7mm 2mm; font-size: 5pt; color: #64748b; }' +
        '.amm-qr-foot span { display: inline-flex; align-items: center; gap: 1mm; }' +
        '.amm-qr-foot i { font-size: 6pt; }' +
        '.amm-qr-foot b { color: #0f172a; font-weight: 700; }' +
        '.amm-qr-sep { margin: 0 2mm; color: #94a3b8; }' +
        '@media print { html, body { background: #fff; } .amm-qr-toolbar, .no-print { display: none !important; } .amm-qr-stage { padding: 0; } .amm-sheet { margin: 0; padding: ' + sheetPad + '; gap: ' + sheetGridGap + '; width: ' + AMM_QR_MULTI_PAGE_W + '; height: ' + AMM_QR_MULTI_PAGE_H + '; background: #fff; box-sizing: border-box; } .amm-qr-label { margin: 0; border-radius: 0; break-inside: avoid; page-break-inside: avoid; } }' +
        '</style></head><body>' +
        '<div class="amm-qr-toolbar no-print">' +
        '<button type="button" class="amm-qr-btn-print" onclick="window.print()"><i class="fa-solid fa-print"></i> Print</button>' +
        '<button type="button" class="amm-qr-btn-close" onclick="window.close()"><i class="fa-solid fa-xmark"></i> Close</button>' +
        '</div>' +
        body +
        '<script>window.onload=function(){window.focus();var started=false;function go(){if(started)return;started=true;window.print();}var imgs=document.images,left=0;function done(){left--;if(left<=0)setTimeout(go,30);}for(var i=0;i<imgs.length;i++){if(!imgs[i].complete){left++;imgs[i].addEventListener("load",done);imgs[i].addEventListener("error",done);}}if(!left)setTimeout(go,30);};<\/script>' +
        '</body></html>';
        const w = window.open('', '_blank', onePerPage ? 'width=420,height=720' : 'width=900,height=760');
        if (!w) {
            ammHideLoader();
            toastr.warning('Allow pop-ups to print the QR labels.');
            return;
        }
        w.document.open();
        w.document.write(html);
        w.document.close();
        ammHideLoader();
    }
    function nextBatch() {
        const end = Math.min(index + 16, labels.length);
        try {
            for (; index < end; index++) cards[index] = ammQrLabelCardHtml(labels[index]);
        } catch (err) {
            ammHideLoader();
            console.error('QR label', err);
            toastr.error('Could not generate QR labels.');
            return;
        }
        if (index < labels.length) {
            setTimeout(nextBatch, 0);
            return;
        }
        let body = '';
        if (onePerPage) {
            cards.forEach(function (card) {
                body += '<div class="amm-qr-stage">' + card + '</div>';
            });
        } else {
            const perPage = AMM_QR_SHEET_LABELS_PER_PAGE;
            for (let i = 0; i < cards.length; i += perPage) {
                body += '<section class="amm-sheet">';
                cards.slice(i, i + perPage).forEach(function (card) { body += card; });
                body += '</section>';
            }
        }
        finish(body);
    }
    setTimeout(nextBatch, 40);
}

function ammPdfImage(src) {
    return new Promise(function (resolve) {
        if (!src || String(src).indexOf('data:') !== 0) { resolve(null); return; }
        const img = new Image();
        img.onload = function () { resolve(img); };
        img.onerror = function () { resolve(null); };
        img.src = src;
    });
}

function ammPdfRgb(img) {
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0);
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const rgb = new Uint8Array(canvas.width * canvas.height * 3);
    for (let i = 0, j = 0; i < data.length; i += 4, j += 3) {
        rgb[j] = data[i];
        rgb[j + 1] = data[i + 1];
        rgb[j + 2] = data[i + 2];
    }
    return { rgb: rgb, w: canvas.width, h: canvas.height };
}

function ammPdfMeasure() {
    if (!ammPdfMeasure.ctx) ammPdfMeasure.ctx = document.createElement('canvas').getContext('2d');
    return ammPdfMeasure.ctx;
}

function ammPdfWidth(text, size, bold) {
    const ctx = ammPdfMeasure();
    ctx.font = (bold ? '700 ' : '') + (size * 96 / 72) + 'px Helvetica, Arial, sans-serif';
    return ctx.measureText(String(text || '')).width * 72 / 96;
}

function ammPdfLines(text, size, bold, maxWidth, maxLines) {
    const raw = String(text || '').trim() || '-';
    const lines = [];
    let line = '';
    let i = 0;
    while (i < raw.length && lines.length < maxLines) {
        const ch = raw[i];
        if (ammPdfWidth(line + ch, size, bold) <= maxWidth) {
            line += ch;
            i++;
            continue;
        }
        if (line) {
            lines.push(line.replace(/\s+$/, ''));
            line = '';
            if (ch === ' ') i++;
            continue;
        }
        lines.push(ch);
        i++;
    }
    if (line && lines.length < maxLines) lines.push(line.replace(/\s+$/, ''));
    if (i < raw.length && lines.length) {
        let last = lines[lines.length - 1];
        while (last.length > 1 && ammPdfWidth(last + '...', size, bold) > maxWidth) last = last.slice(0, -1);
        lines[lines.length - 1] = last.replace(/\s+$/, '') + '...';
    }
    return lines.length ? lines : ['-'];
}

function ammPdfEsc(text) {
    const raw = String(text || '').replace(/\u2014/g, '-').replace(/\u2013/g, '-');
    let out = '';
    for (let i = 0; i < raw.length; i++) {
        const c = raw.charCodeAt(i);
        if (c === 92 || c === 40 || c === 41) out += '\\' + raw[i];
        else if (c >= 32 && c <= 126) out += raw[i];
        else out += '?';
    }
    return out;
}

function ammQrRuns(tag) {
    if (!ammQrRuns.cache) ammQrRuns.cache = Object.create(null);
    if (ammQrRuns.cache[tag]) return ammQrRuns.cache[tag];
    const matrix = ammBuildQrMatrix(tag);
    const runs = [];
    if (matrix) {
        const n = matrix.length;
        for (let r = 0; r < n; r++) {
            let c = 0;
            while (c < n) {
                if (!matrix[r][c]) { c++; continue; }
                let end = c + 1;
                while (end < n && matrix[r][end]) end++;
                runs.push([r, c, end - c]);
                c = end;
            }
        }
        runs.n = n;
    }
    ammQrRuns.cache[tag] = runs;
    return runs;
}

function ammLabelStream(label, ox, oy, lw, lh, pageH, hasLogo) {
    const k = 72 / 25.4;
    const ptMm = function (pt) { return pt * 25.4 / 72; };
    const n = function (mm) { return (mm * k).toFixed(2); };
    const yb = function (topMm, hMm) { return (pageH - (oy + topMm + hMm) * k).toFixed(2); };
    const parts = [];
    function box(xMm, yMm, wMm, hMm) {
        parts.push(n(ox + xMm) + ' ' + yb(yMm, hMm) + ' ' + n(wMm) + ' ' + n(hMm) + ' re f');
    }
    function textAt(str, size, bold, xMm, baselineMm, rgb) {
        const y = (pageH - (oy + baselineMm) * k).toFixed(2);
        parts.push('BT /F' + (bold ? '2' : '1') + ' ' + size.toFixed(2) + ' Tf ' + rgb + ' rg ' + n(ox + xMm) + ' ' + y + ' Td (' + ammPdfEsc(str) + ') Tj ET');
    }
    parts.push('1 1 1 rg');
    box(0, 0, lw, lh);
    parts.push('0.059 0.153 0.267 rg');
    box(0, 0, lw, 7.4);
    let logoW = 0;
    if (hasLogo) {
        logoW = 20;
        const imgH = 5.6;
        const imgW = 16.8;
        const imgY = (7.4 - imgH) / 2;
        parts.push('1 1 1 rg');
        box(0, 0, logoW, 7.4);
        parts.push('q ' + n(imgW) + ' 0 0 ' + n(imgH) + ' ' + n(ox + 1.6) + ' ' + yb(imgY, imgH) + ' cm /ImLogo Do Q');
    }
    const title = 'ASSET QR';
    const titleSize = 8.5;
    const tracking = titleSize * 0.08;
    const titleW = ammPdfWidth(title, titleSize, true) + (title.length - 1) * tracking;
    const titleX = logoW + ((lw - logoW) * k - titleW) / k / 2;
    const titleBase = 3.7 + ptMm(titleSize) * 0.35;
    parts.push('BT /F2 ' + titleSize.toFixed(2) + ' Tf 1 1 1 rg ' + tracking.toFixed(2) + ' Tc ' + n(ox + titleX) + ' ' + (pageH - (oy + titleBase) * k).toFixed(2) + ' Td (' + title + ') Tj ET');
    parts.push('0 Tc');
    const footH = 1.4 + ptMm(5);
    const bodyTop = 7.4;
    const bodyH = lh - 7.4 - footH;
    const rightW = 23;
    const leftW = lw - rightW;
    parts.push('0.580 0.639 0.722 RG 0.6 w');
    const splitX = n(ox + leftW);
    const bodyY = (pageH - (oy + bodyTop) * k).toFixed(2);
    const bodyBottom = (pageH - (oy + bodyTop + bodyH) * k).toFixed(2);
    parts.push(splitX + ' ' + bodyY + ' m ' + splitX + ' ' + bodyBottom + ' l S');
    parts.push(n(ox) + ' ' + bodyBottom + ' m ' + n(ox + lw) + ' ' + bodyBottom + ' l S');
    const rows = [
        ['Asset Name', label.assetName || '-'],
        ['Asset Group', label.groupOfAsset || '-'],
        ['Asset Type', label.assetType || '-'],
        ['Location', label.location || '-']
    ];
    const padX = 2;
    const padY = 2.2;
    const textW = (leftW - padX * 2) * k;
    const gray = '0.392 0.455 0.545';
    const ink = '0.059 0.090 0.165';
    const blocks = rows.map(function (row) {
        const valueLines = ammPdfLines(row[1], 6, true, textW, 2);
        return { label: row[0], valueLines: valueLines, h: ptMm(5) * 1.15 + valueLines.length * ptMm(6) * 1.15 };
    });
    let used = 0;
    blocks.forEach(function (block) { used += block.h; });
    const gap = Math.max(0, (bodyH - padY * 2 - used) / Math.max(1, blocks.length - 1));
    let ry = bodyTop + padY;
    blocks.forEach(function (block) {
        textAt(block.label, 5, false, padX, ry + ptMm(5) * 0.8, gray);
        block.valueLines.forEach(function (line, li) {
            textAt(line, 6, true, padX, ry + ptMm(5) * 1.15 + li * ptMm(6) * 1.15 + ptMm(6) * 0.8, ink);
        });
        ry += block.h + gap;
    });
    const runs = ammQrRuns(label.tag);
    if (runs && runs.n) {
        const quiet = 2;
        const qs = 17;
        const mod = qs / (runs.n + quiet * 2);
        const tagLines = ammPdfLines(label.tag, 5.5, true, (rightW - 2) * k, 2);
        const tagBlock = 0.6 + tagLines.length * ptMm(5.5) * 1.15;
        const qx = leftW + (rightW - qs) / 2;
        const qy = bodyTop + Math.max(0.4, (bodyH - qs - tagBlock) / 2);
        parts.push('0 0 0 rg');
        runs.forEach(function (run) {
            box(qx + (quiet + run[1]) * mod, qy + (quiet + run[0]) * mod, run[2] * mod, mod);
        });
        tagLines.forEach(function (line, li) {
            const tw = ammPdfWidth(line, 5.5, true);
            textAt(line, 5.5, true, leftW + (rightW - tw / k) / 2, qy + qs + 0.6 + li * ptMm(5.5) * 1.15 + ptMm(5.5) * 0.8, ink);
        });
    }
    const footBase = lh - footH / 2 + ptMm(5) * 0.3;
    const dateGap = 0.6;
    textAt('Print Date', 5, false, padX, footBase, gray);
    textAt(label.printDate || '', 5, true, padX + ammPdfWidth('Print Date', 5, false) / k + dateGap, footBase, ink);
    const pipeW = ammPdfWidth('|', 5, false);
    textAt('|', 5, false, (lw - pipeW / k) / 2, footBase, '0.580 0.639 0.722');
    const byName = label.printBy || '-';
    const byW = ammPdfWidth('Print By', 5, false);
    const nameW = ammPdfWidth(byName, 5, true);
    const byX = lw - padX - (byW + nameW) / k - dateGap;
    textAt('Print By', 5, false, byX, footBase, gray);
    textAt(byName, 5, true, byX + byW / k + dateGap, footBase, ink);
    parts.push('0.067 0.094 0.153 RG 0.7 w');
    const inset = 0.12;
    parts.push(n(ox + inset) + ' ' + yb(inset, lh - inset * 2) + ' ' + n(lw - inset * 2) + ' ' + n(lh - inset * 2) + ' re S');
    return parts.join('\n');
}

function ammBuildVectorPdf(streams, pageW, pageH, logo) {
    const chunks = [];
    let pos = 0;
    const offsets = [];
    function add(bytes) { chunks.push(bytes); pos += bytes.length; }
    function text(s) { add(new TextEncoder().encode(s)); }
    function begin(id) { offsets[id] = pos; text(id + ' 0 obj\n'); }
    const firstPage = logo ? 6 : 5;
    const size = firstPage + streams.length * 2;
    text('%PDF-1.4\n');
    begin(1);
    text('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
    let kids = '';
    for (let i = 0; i < streams.length; i++) kids += (firstPage + i * 2) + ' 0 R ';
    begin(2);
    text('<< /Type /Pages /Count ' + streams.length + ' /Kids [' + kids + '] >>\nendobj\n');
    begin(3);
    text('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n');
    begin(4);
    text('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n');
    let xobj = '';
    if (logo) {
        begin(5);
        text('<< /Type /XObject /Subtype /Image /Width ' + logo.w + ' /Height ' + logo.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Length ' + logo.rgb.length + ' >>\nstream\n');
        add(logo.rgb);
        text('\nendstream\nendobj\n');
        xobj = ' /XObject << /ImLogo 5 0 R >>';
    }
    const resources = '/Resources << /Font << /F1 3 0 R /F2 4 0 R >>' + xobj + ' >>';
    streams.forEach(function (stream, i) {
        const id = firstPage + i * 2;
        begin(id);
        text('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + pageW.toFixed(2) + ' ' + pageH.toFixed(2) + '] /Contents ' + (id + 1) + ' 0 R ' + resources + ' >>\nendobj\n');
        begin(id + 1);
        text('<< /Length ' + stream.length + ' >>\nstream\n' + stream + '\nendstream\nendobj\n');
    });
    const xrefPos = pos;
    text('xref\n0 ' + size + '\n0000000000 65535 f \n');
    for (let id = 1; id < size; id++) text(String(offsets[id]).padStart(10, '0') + ' 00000 n \n');
    text('trailer\n<< /Size ' + size + ' /Root 1 0 R >>\nstartxref\n' + xrefPos + '\n%%EOF');
    let total = 0;
    chunks.forEach(function (c) { total += c.length; });
    const out = new Uint8Array(total);
    let at = 0;
    chunks.forEach(function (c) { out.set(c, at); at += c.length; });
    return out;
}

function ammDownloadLabelsFast(labels, onePerPage) {
    const logoSrc = AMM_PRINT_LOGO_DATA || (String(AMM_PRINT_LOGO || '').indexOf('data:') === 0 ? AMM_PRINT_LOGO : '');
    return ammPdfImage(logoSrc).then(function (img) {
        const logo = img ? ammPdfRgb(img) : null;
        const pageMmW = onePerPage ? AMM_QR_LABEL_W_MM : AMM_QR_MULTI_PAGE_W_MM;
        const pageMmH = onePerPage ? 40 : AMM_QR_MULTI_PAGE_H_MM;
        const labelMmH = onePerPage ? 40 : AMM_QR_LABEL_H_MM;
        const perPage = onePerPage ? 1 : AMM_QR_SHEET_LABELS_PER_PAGE;
        const k = 72 / 25.4;
        const pageW = pageMmW * k;
        const pageH = pageMmH * k;
        const pageCount = Math.max(1, Math.ceil(labels.length / perPage));
        const streams = new Array(pageCount);
        let page = 0;
        return new Promise(function (resolve, reject) {
            function step() {
                try {
                    const end = Math.min(page + 20, pageCount);
                    for (; page < end; page++) {
                        const slice = labels.slice(page * perPage, page * perPage + perPage);
                        const parts = [];
                        slice.forEach(function (label, i) {
                            const col = onePerPage ? 0 : (i % AMM_QR_SHEET_COLS);
                            const row = onePerPage ? 0 : Math.floor(i / AMM_QR_SHEET_COLS);
                            const origin = onePerPage
                                ? { x: 0, y: 0 }
                                : ammQrMultiLabelOriginMm(col, row);
                            parts.push(ammLabelStream(
                                label,
                                origin.x,
                                origin.y,
                                AMM_QR_LABEL_W_MM,
                                labelMmH,
                                pageH,
                                !!logo
                            ));
                        });
                        streams[page] = parts.join('\n');
                    }
                    if (page < pageCount) {
                        setTimeout(step, 0);
                        return;
                    }
                    const bytes = ammBuildVectorPdf(streams, pageW, pageH, logo);
                    const blob = new Blob([bytes], { type: 'application/pdf' });
                    const link = document.createElement('a');
                    link.href = URL.createObjectURL(blob);
                    link.download = onePerPage ? 'Asset-QR-Single-Page.pdf' : 'Asset-QR-Multiple.pdf';
                    document.body.appendChild(link);
                    link.click();
                    link.remove();
                    setTimeout(function () { URL.revokeObjectURL(link.href); }, 4000);
                    resolve();
                } catch (err) {
                    reject(err);
                }
            }
            step();
        });
    });
}

function OpenAssetListPrintOptions() {
    ammWarmPrintLogo();
    if (!$('#ammListPanel').is(':visible')) return;
    if (!ammLabelsFromGrid().labels.length) {
        toastr.warning('No asset tag is available to print.');
        return;
    }
    checkAmmRight('Print', 'Y').then(function (ok) {
        if (!ok) return;
        $('input[name="ammListPrintMode"][value="one"]').prop('checked', true);
        $('#modalAssetListPrint').modal('show');
    });
}

function ammSelectedLabelMode() {
    return ($('input[name="ammListPrintMode"]:checked').val() || 'one') === 'many' ? 'many' : 'one';
}

function ConfirmAssetListPrint() {
    const mode = ammSelectedLabelMode();
    $('#modalAssetListPrint').modal('hide');
    openAssetListPrintWindow(mode);
}

function ConfirmAssetListDownload() {
    const mode = ammSelectedLabelMode();
    $('#modalAssetListPrint').modal('hide');
    openAssetListPrintWindow(mode, 'download');
}

$(document).ready(function () {
    ammWarmPrintLogo();
    $('#btnPrintAssetList').on('click', OpenAssetListPrintOptions);
    $('#btnConfirmAssetListPrint').on('click', ConfirmAssetListPrint);
    $('#btnConfirmAssetListDownload').on('click', ConfirmAssetListDownload);
});
