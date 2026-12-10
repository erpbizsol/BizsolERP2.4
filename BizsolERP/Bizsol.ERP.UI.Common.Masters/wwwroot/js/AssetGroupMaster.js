import { AssetGroupMasterService } from '../../Bizsol.WebERP.UI.Shared/js/JSServices/AssetGroupMasterService.js';
import { VoucherDepriciationConfigurationService } from '../../Bizsol.WebERP.UI.Shared/js/JSServices/VoucherDepriciationConfigurationService.js?v=vdc-ledger-v4';
import { BizSolHelperFunction } from '../../Bizsol.WebERP.UI.Shared/js/HelperFunction.js';
import { MenuService } from '../../Bizsol.WebERP.UI.Shared/js/JSServices/MenuServices.js';
import { BranchDetailsFunction } from '../../Bizsol.WebERP.UI.Shared/js/BranchdetailsFunction.js?v=branch-fn-v11';
var G_EditCode = 0;
var G_FormMode = 'edit';
var G_List = [];
var G_DeleteCode = 0;
var G_IsMainCompany = false;
var G_AllowNew = true;
var G_AllowEdit = true;
var G_AllowDelete = true;
var G_AllowVerify = false;
var G_VerifyInProgress = false;
var TITLE_BRANCH_NEW = 'Adding a new Asset Group is not allowed for this branch.';
var TITLE_BRANCH_EDIT = 'Editing is not allowed for this branch.';
var G_SaveInProgress = false;
var MODULE_NAME = 'Asset Group Master';
var MAX_ASSET_GROUP_NAME_LEN = 80;
var PAGE_ACCOUNT_BASIS = 'ASSET GROUP WISE';
var G_ShowDebitAccount = false;
var G_ShowCreditAccount = false;
var LEDGER_NATURE_DR = 'Depreciation';
var LEDGER_NATURE_CR = 'Fixed Asset';
var G_DebitAccountOptionsHtml = '<option value="">Select account</option>';
var G_CreditAccountOptionsHtml = '<option value="">Select account</option>';

function getModuleName() {
    try {
        var fromUrl = new URLSearchParams(window.location.search).get('ModuleDesp');
        if (fromUrl && fromUrl.trim()) return decodeURIComponent(fromUrl.trim());
    } catch (e) { /* fallback */ }
    return MODULE_NAME;
}

function getUserMasterCodeFromSession() {
    try {
        var auth = JSON.parse(sessionStorage.getItem('authKey') || '{}');
        var c = parseInt(auth.UserMaster_Code, 10);
        return isNaN(c) ? 0 : c;
    } catch (e) {
        return 0;
    }
}

function normalizeList(response) {
    if (!response) return [];
    if (Array.isArray(response)) return response;
    if (Array.isArray(response.$values)) return response.$values;
    if (Array.isArray(response.data)) return response.data;
    return [];
}

function getRecordCode(item) {
    if (!item) return 0;
    var c = item.Code != null ? item.Code : item.code;
    if (c == null || c === '') return 0;
    var n = parseInt(c, 10);
    return isNaN(n) ? 0 : n;
}

function findListRowByCode(code) {
    var id = parseInt(code, 10) || 0;
    if (!id || !G_List.length) return null;
    for (var i = 0; i < G_List.length; i++) {
        if (getRecordCode(G_List[i]) === id) return G_List[i];
    }
    return null;
}

function pickRecord(response) {
    var list = normalizeList(response);
    if (list.length) return list[0];
    if (response && typeof response === 'object') {
        if (getRecordCode(response) > 0
            || response.AssetGroupName != null
            || response.assetGroupName != null
            || response['Asset Group'] != null) {
            return response;
        }
    }
    return null;
}

function accountCodeOf(row, pascal, camel) {
    if (!row) return 0;
    var v = row[pascal] != null ? row[pascal] : row[camel];
    var n = parseInt(v, 10);
    return isNaN(n) ? 0 : n;
}

function basisMatchesThisPage(value) {
    return String(value || '').trim().toUpperCase() === PAGE_ACCOUNT_BASIS;
}

function escapeHtml(value) {
    return String(value == null ? '' : value)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function setAccountSelect(selector, code) {
    var $el = $(selector);
    $el.val(code > 0 ? String(code) : '');
    if ($el.data('select2')) $el.trigger('change.select2');
}

function ensureAccountSelect(selector) {
    var $el = $(selector);
    if (!$el.length || !$el.closest('.im-form-group').is(':visible')) return;
    if (typeof $.fn.select2 !== 'function' || $el.data('select2')) return;
    $el.select2({
        width: '100%',
        dropdownParent: $('#assetGroupDialogBackdrop'),
        placeholder: 'Select account',
        allowClear: false
    });
}

function applyAccountFieldVisibility() {
    $('#grpDebitAccount').toggle(G_ShowDebitAccount);
    $('#grpCreditAccount').toggle(G_ShowCreditAccount);
    $('#lblDebitAccount').text('Debit Account for Depreciation');
    $('#lblCreditAccount').text('Credit Account for Depreciation');
}

function loadAccountFieldConfig() {
    return Promise.all([
        AssetGroupMasterService.GetAccountMasterFieldConfig(),
        VoucherDepriciationConfigurationService.GetLedgerList(LEDGER_NATURE_DR),
        VoucherDepriciationConfigurationService.GetLedgerList(LEDGER_NATURE_CR)
    ]).then(function (results) {
        var config = pickRecord(results[0]) || {};
        var drText = config.DrAccountDepriciation != null ? config.DrAccountDepriciation : config.drAccountDepriciation;
        var crText = config.CrAccountDepriciation != null ? config.CrAccountDepriciation : config.crAccountDepriciation;
        G_ShowDebitAccount = basisMatchesThisPage(drText);
        G_ShowCreditAccount = basisMatchesThisPage(crText);

        function optionsHtml(list) {
            return '<option value="">Select account</option>' + normalizeList(list).map(function (row) {
                var code = getRecordCode(row);
                var name = row.Desp || row.desp || row.AccountDesp || row.accountDesp || '';
                return '<option value="' + code + '">' + escapeHtml(name) + '</option>';
            }).join('');
        }
        G_DebitAccountOptionsHtml = optionsHtml(results[1]);
        G_CreditAccountOptionsHtml = optionsHtml(results[2]);
        [{ selector: '#ddlDebitAccount', html: G_DebitAccountOptionsHtml }, { selector: '#ddlCreditAccount', html: G_CreditAccountOptionsHtml }].forEach(function (item) {
            var $el = $(item.selector);
            var selected = $el.val();
            if ($el.data('select2')) $el.select2('destroy');
            $el.html(item.html);
            if (selected) $el.val(selected);
        });
        applyAccountFieldVisibility();
        if ($('#assetGroupDialogBackdrop').hasClass('show')) {
            ensureAccountSelect('#ddlDebitAccount');
            ensureAccountSelect('#ddlCreditAccount');
        }
    }).catch(function () {
        G_ShowDebitAccount = false;
        G_ShowCreditAccount = false;
        applyAccountFieldVisibility();
    });
}

function fillForm(row, editCode) {
    $('#txtAssetGroupName').val(row.AssetGroupName || row.assetGroupName || row['Asset Group'] || '');
    if (G_ShowDebitAccount) {
        setAccountSelect('#ddlDebitAccount', accountCodeOf(row, 'DebitAccountMaster_Code', 'debitAccountMaster_Code'));
    }
    if (G_ShowCreditAccount) {
        setAccountSelect('#ddlCreditAccount', accountCodeOf(row, 'CreditAccountMaster_Code', 'creditAccountMaster_Code'));
    }
}

function checkRight(optionName, showMsg) {
    var show = showMsg == null ? 'Y' : showMsg;
    return MenuService.CheckModuleOptionRight(getModuleName(), optionName, show, BizSolHelperFunction.getFinancialYear())
        .then(function (response) {
            if (response && response.CheckModuleOptionRight === 'N') {
                if (show === 'Y') toastr.error(response.Msg || ('No rights for ' + optionName));
                return false;
            }
            return true;
        })
        .catch(function () {
            if (show === 'Y') toastr.error('Unable to verify module rights.');
            return false;
        });
}

function checkVerifyRight() {
    return checkRight('Verify', 'N').then(function (hasVerify) {
        if (hasVerify) return true;
        return checkRight('Edit');
    });
}

function formatAjaxError(err, fallback) {
    var detail = fallback || 'Request failed.';
    if (err && err.xhr) {
        var xhr = err.xhr;
        var rt = xhr.responseText ? String(xhr.responseText).trim() : '';
        if (rt) {
            if (rt.indexOf('{') === 0) {
                try {
                    var parsed = JSON.parse(rt);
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

function isApiStatusYes(response) {
    if (!response) return false;
    var status = response.Status != null ? response.Status : response.status;
    return String(status || '').trim().toUpperCase() === 'Y';
}

function getApiMessage(response, fallback) {
    if (!response) return fallback || '';
    return (response.Msg != null ? response.Msg : response.msg) || fallback || '';
}

function isRecordVerified(item) {
    if (!item) return false;
    var v = item.Verify != null ? item.Verify : item.verify;
    return String(v || 'N').trim().toUpperCase() === 'Y';
}

function buildActionButtons(code, item) {
    var verifyBtn = '';
    if (G_AllowVerify && !isRecordVerified(item)) {
        verifyBtn = '<button type="button" class="im-btn-view im-btn-verify" title="Unverified" onclick="VerifyAssetGroup(' + code + ')"><i class="far fa-circle-check"></i></button>';
    } else if (isRecordVerified(item)) {
        verifyBtn = '<button type="button" class="im-btn-view im-btn-verified-mark" title="Verified" tabindex="-1"><i class="fas fa-circle-check"></i></button>';
    }
    var viewBtn = '<button type="button" class="im-btn-view" title="View" onclick="ViewAssetGroup(' + code + ')"><i class="fas fa-eye"></i></button>';
    var editBtn = G_AllowEdit
        ? '<button type="button" class="im-btn-edit" title="Edit" onclick="EditAssetGroup(' + code + ')"><i class="fas fa-pen"></i></button>'
        : '';
    var deleteBtn = G_AllowDelete
        ? '<button type="button" class="im-btn-delete" title="Delete" onclick="ConfirmDeleteAssetGroup(' + code + ')"><i class="fas fa-trash-can"></i></button>'
        : '';
    return '' + viewBtn + editBtn + deleteBtn + verifyBtn;
}

function loadMainCompanyFlag() {
    if (!BranchDetailsFunction || typeof BranchDetailsFunction.MainCompany !== 'function') {
        G_IsMainCompany = false;
        return Promise.resolve();
    }
    return BranchDetailsFunction.MainCompany().then(function (value) {
        G_IsMainCompany = (value || '').toString().trim().toUpperCase() === 'Y';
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
    var $btnNew = $('#btnNewAssetGroup');
    $btnNew.prop('disabled', false).removeAttr('title');
    if (G_AllowNew) $btnNew.show();
    else $btnNew.hide();
}

function loadAssetGroupList() {
    return AssetGroupMasterService.GetAssetGroupMasterList().then(function (response) {
        var rows = normalizeList(response);
        G_List = rows;
        if (!rows.length) {
            $('#tblAssetGroupMaster').hide();
            toastr.info('No asset groups found. Click New to add one.');
            return;
        }
        $('#tblAssetGroupMaster').show();
        var gridRows = rows.map(function (item) {
            var code = getRecordCode(item);
            return {
                'S.No.': item['S.No.'],
                Code: code,
                'Asset group': item.AssetGroupName || item.assetGroupName || item['Asset Group'] || '—',
                Action: buildActionButtons(code, item)
            };
        });
        BizsolCustomFilterGrid.CreateDataTable(
            'AssetGroupMaster-header',
            'AssetGroupMaster-body',
            gridRows,
            false, [],
            ['Asset group'],
            [],
            [],
            [],
            ['Code', 'Verify'],
            {
                'S.No.': 'center;width:52px;max-width:56px;min-width:48px;white-space:nowrap;',
                Action: 'center;width:168px;'
            },
            true, null, null, null,
            'Search by Asset Group...'
        );
    }).catch(function (err) {
        var detail = 'Failed to load Asset Group list.';
        if (err && err.xhr && err.xhr.responseText) {
            var rt = err.xhr.responseText.trim();
            if (rt) detail = rt.indexOf('{') === 0 ? (function () { try { var p = JSON.parse(rt); return p.title || p.message || rt; } catch (e) { return rt; } })() : rt;
        } else if (err && err.message) {
            detail = err.message;
        }
        toastr.error(detail);
    });
}

function clearFormFields() {
    $('#txtAssetGroupName').val('').removeClass('im-input-error');
    $('#err_AssetGroupName, #err_AssetGroupNameLength, #err_DebitAccount, #err_CreditAccount').hide();
    setAccountSelect('#ddlDebitAccount', 0);
    setAccountSelect('#ddlCreditAccount', 0);
}

function showAssetGroupForm() {
    $('#assetGroupDialogBackdrop').addClass('show');
    ensureAccountSelect('#ddlDebitAccount');
    ensureAccountSelect('#ddlCreditAccount');
}

function setFormMode(mode) {
    G_FormMode = mode || 'edit';
    var isView = G_FormMode === 'view';
    $('#txtAssetGroupName').prop('readonly', isView);
    ['#ddlDebitAccount', '#ddlCreditAccount'].forEach(function (selector) {
        var $acct = $(selector);
        $acct.prop('disabled', isView);
        if ($acct.data('select2')) {
            $acct.trigger('change.select2');
            $acct.next('.select2-container').css('pointer-events', isView ? 'none' : '');
        }
    });
    if (isView) {
        $('#btnSaveAssetGroup').hide();
        $('#btnCancelAssetGroup').html('<i class="fas fa-times"></i> Close');
    } else {
        $('#btnSaveAssetGroup').show().prop('disabled', false);
        $('#btnCancelAssetGroup').html('<i class="fas fa-times"></i> Cancel');
    }
}

function withFreshAccountConfig(done) {
    loadAccountFieldConfig().then(function () {
        if (typeof done === 'function') done();
    });
}

function openNewAssetGroup() {
    checkRight('New').then(function (ok) {
        if (!ok) return;
        if (!G_AllowNew) {
            toastr.warning(TITLE_BRANCH_NEW);
            return;
        }
        G_EditCode = 0;
        clearFormFields();
        $('#formModalTitle').text('Add New Asset Group');
        $('#btnSaveText').text('Save Asset Group');
        withFreshAccountConfig(function () {
            setAccountSelect('#ddlDebitAccount', 0);
            setAccountSelect('#ddlCreditAccount', 0);
            showAssetGroupForm();
            setFormMode('new');
            setTimeout(function () { $('#txtAssetGroupName').focus(); }, 140);
        });
    });
}

function openEditAssetGroupModal(row, editCode) {
    withFreshAccountConfig(function () {
        fillForm(row, editCode);
        $('#formModalTitle').text('Edit Asset Group');
        $('#btnSaveText').text('Update Asset Group');
        showAssetGroupForm();
        setFormMode('edit');
        setTimeout(function () { $('#txtAssetGroupName').focus(); }, 140);
    });
}

function openViewAssetGroupModal(row) {
    withFreshAccountConfig(function () {
        fillForm(row, 0);
        G_EditCode = 0;
        $('#formModalTitle').text('View Asset Group');
        showAssetGroupForm();
        setFormMode('view');
    });
}

function loadAssetGroupForModal(code, onRow) {
    clearFormFields();
    AssetGroupMasterService.GetAssetGroupMasterByCode(code).then(function (response) {
        var row = pickRecord(response) || findListRowByCode(code);
        if (!row) {
            toastr.error('Failed to load Asset Group data.');
            return;
        }
        onRow(row);
    }).catch(function () {
        var row = findListRowByCode(code);
        if (!row) {
            toastr.error('Error loading Asset Group. Please try again.');
            return;
        }
        onRow(row);
    });
}

function EditAssetGroup(code) {
    var editCode = parseInt(code, 10) || 0;
    if (editCode <= 0) {
        toastr.error('Invalid record. Refresh the list and try again.');
        return;
    }
    checkRight('Edit').then(function (ok) {
        if (!ok) return;
        if (!G_AllowEdit) {
            toastr.warning(TITLE_BRANCH_EDIT);
            return;
        }
        G_EditCode = editCode;
        loadAssetGroupForModal(editCode, function (row) {
            openEditAssetGroupModal(row, editCode);
        });
    });
}

function ViewAssetGroup(code) {
    var viewCode = parseInt(code, 10) || 0;
    if (viewCode <= 0) {
        toastr.error('Invalid record. Refresh the list and try again.');
        return;
    }
    checkRight('View').then(function (ok) {
        if (!ok) return;
        loadAssetGroupForModal(viewCode, function (row) {
            openViewAssetGroupModal(row);
        });
    });
}

function closeForm() {
    $('#assetGroupDialogBackdrop').removeClass('show');
    clearFormFields();
    setFormMode('edit');
    G_EditCode = 0;
}

function validateForm() {
    var name = $('#txtAssetGroupName').val().trim();
    $('#err_AssetGroupName, #err_AssetGroupNameLength, #err_DebitAccount, #err_CreditAccount').hide();
    $('#txtAssetGroupName').removeClass('im-input-error');
    if (!name) {
        $('#err_AssetGroupName').show();
        $('#txtAssetGroupName').addClass('im-input-error');
        return false;
    }
    if (name.length > MAX_ASSET_GROUP_NAME_LEN) {
        $('#err_AssetGroupNameLength').show();
        $('#txtAssetGroupName').addClass('im-input-error');
        return false;
    }
    if (G_ShowDebitAccount && !(parseInt($('#ddlDebitAccount').val(), 10) > 0)) {
        $('#err_DebitAccount').show();
        return false;
    }
    if (G_ShowCreditAccount && !(parseInt($('#ddlCreditAccount').val(), 10) > 0)) {
        $('#err_CreditAccount').show();
        return false;
    }
    return true;
}

function saveAssetGroup() {
    if (G_FormMode === 'view') return;
    if (!validateForm()) return;
    if (G_SaveInProgress) return;
    var isEdit = G_EditCode > 0;
    var editCode = G_EditCode;
    var assetGroupName = $('#txtAssetGroupName').val().trim();
    if (!assetGroupName) return;
    G_SaveInProgress = true;
    checkRight(isEdit ? 'Edit' : 'New').then(function (ok) {
        if (!ok) {
            G_SaveInProgress = false;
            return;
        }
        if (isEdit && !G_AllowEdit) {
            toastr.warning(TITLE_BRANCH_EDIT);
            G_SaveInProgress = false;
            return;
        }
        if (!isEdit && !G_AllowNew) {
            toastr.warning(TITLE_BRANCH_NEW);
            G_SaveInProgress = false;
            return;
        }
        var payload = [{
            Code: editCode,
            AssetGroupName: assetGroupName,
            EPIC: '',
            DebitAccountMaster_Code: G_ShowDebitAccount ? (parseInt($('#ddlDebitAccount').val(), 10) || 0) : 0,
            CreditAccountMaster_Code: G_ShowCreditAccount ? (parseInt($('#ddlCreditAccount').val(), 10) || 0) : 0
        }];
        $('#btnSaveAssetGroup').prop('disabled', true);
        AssetGroupMasterService.SaveAssetGroupMaster(payload).then(function (response) {
            if (isApiStatusYes(response)) {
                toastr.success(getApiMessage(response, 'Saved successfully.'));
                closeForm();
                loadAssetGroupList();
            } else {
                toastr.warning(getApiMessage(response, 'Save failed.'));
            }
        }).catch(function (err) {
            var detail = (err && err.message) ? err.message : 'Error while saving.';
            if (err && err.xhr && err.xhr.responseText) {
                var rt = err.xhr.responseText.trim();
                if (rt.indexOf('{') === 0) {
                    try {
                        var parsed = JSON.parse(rt);
                        detail = parsed.title || parsed.Msg || parsed.message || parsed || detail;
                    } catch (e) {
                        detail = rt;
                    }
                } else if (rt) {
                    detail = rt;
                }
            }
            toastr.error(detail);
        }).finally(function () {
            G_SaveInProgress = false;
            $('#btnSaveAssetGroup').prop('disabled', false);
        });
    });
}

function ConfirmDeleteAssetGroup(code) {
    checkRight('Delete').then(function (ok) {
        if (!ok) return;
        G_DeleteCode = parseInt(code, 10) || 0;
        if (G_DeleteCode <= 0) {
            toastr.error('Invalid record. Refresh the list and try again.');
            return;
        }
        $('#reasonForDeleteInput').val('');
        $('#deleteConfirmBackdrop').addClass('show');
        setTimeout(function () { $('#reasonForDeleteInput').focus(); }, 150);
    });
}

function closeDeleteModal() {
    $('#deleteConfirmBackdrop').removeClass('show');
    G_DeleteCode = 0;
}

function VerifyAssetGroup(code) {
    var recordCode = parseInt(code, 10) || 0;
    if (recordCode <= 0) {
        toastr.error('Invalid record. Refresh the list and try again.');
        return;
    }
    if (!G_AllowVerify) {
        toastr.warning('Verify is not allowed for this branch.');
        return;
    }
    if (G_VerifyInProgress) return;
    var row = findListRowByCode(recordCode);
    if (row && isRecordVerified(row)) {
        toastr.info('This Asset Group is already verified.');
        return;
    }
    checkVerifyRight().then(function (ok) {
        if (!ok) return;
        G_VerifyInProgress = true;
        AssetGroupMasterService.VerifyAssetGroupMaster(recordCode).then(function (response) {
            if (isApiStatusYes(response)) {
                toastr.success(getApiMessage(response, 'Verified and transferred to all branch companies successfully.'));
                loadAssetGroupList();
            } else {
                toastr.warning(getApiMessage(response, 'Verification failed.'));
            }
        }).catch(function (err) {
            toastr.error(formatAjaxError(err, 'Error during verification.'));
        }).finally(function () {
            G_VerifyInProgress = false;
        });
    });
}

function DoDeleteAssetGroup() {
    checkRight('Delete').then(function (ok) {
        if (!ok) return;
        var reasonForDelete = ($('#reasonForDeleteInput').val() || '').trim();
        if (!reasonForDelete) {
            toastr.warning('Please Provide a Reason For Delete.');
            $('#reasonForDeleteInput').focus();
            return;
        }
        if (!G_DeleteCode || parseInt(G_DeleteCode, 10) <= 0) {
            toastr.error('Invalid Asset Group code. Please close and try delete again.');
            return;
        }
        AssetGroupMasterService.DeleteAssetGroupMaster(G_DeleteCode, reasonForDelete).then(function (response) {
            $('#deleteConfirmBackdrop').removeClass('show');
            if (response && (response.Status === 'Y' || response.Status === 'SUCCESS')) {
                G_DeleteCode = 0;
                loadAssetGroupList();
                toastr.success(response.Msg || 'The asset group has been removed.');
            } else {
                var deleteMsg = (response && response.Msg) || 'Failed to delete Asset Group.';
                deleteMsg = String(deleteMsg).trim().replace(/\.$/, '');
                if (/for this record$/i.test(deleteMsg)) {
                    deleteMsg = deleteMsg.replace(/\s*for this record\s*$/i, '').trim();
                }
                toastr.error(deleteMsg);
            }
        }).catch(function (err) {
            var detail = (err && err.xhr && err.xhr.responseText) ? String(err.xhr.responseText).substring(0, 300) : '';
            toastr.error('Failed to delete Asset Group.' + (detail ? (' ' + detail) : ' Please try again.'));
            $('#deleteConfirmBackdrop').removeClass('show');
        });
    });
}

$(document).ready(function () {
    BizSolHelperFunction.setHeadingFromQueryParam('#ERPHeading', 'ModuleDesp');
    $('#btnNewAssetGroup').on('click', openNewAssetGroup);
    $('#ddlDebitAccount').on('change', function () { $('#err_DebitAccount').hide(); });
    $('#ddlCreditAccount').on('change', function () { $('#err_CreditAccount').hide(); });
    $('#btnModalClose, #btnCancelAssetGroup').on('click', closeForm);
    $('#btnSaveAssetGroup').on('click', saveAssetGroup);
    $('#btnCancelDelete').on('click', closeDeleteModal);
    Promise.all([loadMainCompanyFlag(), loadBranchPermissions(), loadAccountFieldConfig()]).then(function () {
        applyActionRightsToUI();
        return loadAssetGroupList();
    });
});

window.openNewAssetGroup = openNewAssetGroup;
window.ViewAssetGroup = ViewAssetGroup;
window.EditAssetGroup = EditAssetGroup;
window.ConfirmDeleteAssetGroup = ConfirmDeleteAssetGroup;
window.saveAssetGroup = saveAssetGroup;
window.DoDeleteAssetGroup = DoDeleteAssetGroup;
window.VerifyAssetGroup = VerifyAssetGroup;
