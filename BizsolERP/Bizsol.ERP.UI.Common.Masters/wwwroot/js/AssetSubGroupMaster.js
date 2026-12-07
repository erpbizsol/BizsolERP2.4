import { AssetGroupMasterService } from '../../Bizsol.WebERP.UI.Shared/js/JSServices/AssetGroupMasterService.js';
import { AssetSubGroupMasterService } from '../../Bizsol.WebERP.UI.Shared/js/JSServices/AssetSubGroupMasterService.js';
import { VoucherDepriciationConfigurationService } from '../../Bizsol.WebERP.UI.Shared/js/JSServices/VoucherDepriciationConfigurationService.js?v=vdc-ledger-v4';
import { BizSolHelperFunction } from '../../Bizsol.WebERP.UI.Shared/js/HelperFunction.js';
import { MenuService } from '../../Bizsol.WebERP.UI.Shared/js/JSServices/MenuServices.js';
import { BranchDetailsFunction } from '../../Bizsol.WebERP.UI.Shared/js/BranchdetailsFunction.js?v=branch-fn-v11';

var G_EditCode = 0;
var G_FormMode = 'edit';
var G_List = [];
var G_Groups = [];
var G_DeleteCode = 0;
var G_IsMainCompany = false;
var G_AllowNew = true;
var G_AllowEdit = true;
var G_AllowDelete = true;
var G_AllowVerify = false;
var G_VerifyInProgress = false;
var TITLE_BRANCH_NEW = 'Adding a new Asset Sub Group is not allowed for this branch.';
var TITLE_BRANCH_EDIT = 'Editing is not allowed for this branch.';
var G_SaveInProgress = false;
var MODULE_NAME = 'Asset Sub Group Master';
var MAX_NAME_LEN = 300;
var PAGE_ACCOUNT_BASIS = 'ASSET SUB GROUP WISE';
var G_ShowDebitAccount = false;
var G_ShowCreditAccount = false;
var LEDGER_NATURE_DR = 'Depreciation';
var LEDGER_NATURE_CR = 'Fixed Asset';
var G_DebitAccountOptionsHtml = '<option value="">Select account</option>';
var G_CreditAccountOptionsHtml = '<option value="">Select account</option>';
var G_GroupOptionsHtml = '<option value="">Select asset group</option>';

function getModuleName() {
    try {
        var fromUrl = new URLSearchParams(window.location.search).get('ModuleDesp');
        if (fromUrl && fromUrl.trim()) return decodeURIComponent(fromUrl.trim());
    } catch (e) { /* fallback */ }
    return MODULE_NAME;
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

function groupCodeOf(row) {
    if (!row) return 0;
    var v = row.AssetGroupMaster_Code != null ? row.AssetGroupMaster_Code : row.assetGroupMaster_Code;
    var n = parseInt(v, 10);
    return isNaN(n) ? 0 : n;
}

function subGroupNameOf(row) {
    if (!row) return '';
    return String(row.AssetSubGroupName || row.assetSubGroupName || row['Sub Group Name'] || '').trim();
}

function groupNameOf(row) {
    if (!row) return '';
    return String(row.AssetGroupName || row.assetGroupName || row['Asset Group'] || '').trim();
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
        if (getRecordCode(response) > 0 || response.AssetSubGroupName != null || response.assetSubGroupName != null) {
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

function setSelectValue(selector, code) {
    var $el = $(selector);
    $el.val(code > 0 ? String(code) : '');
    if ($el.data('select2')) $el.trigger('change.select2');
}

function ensureSelect(selector, placeholder) {
    var $el = $(selector);
    if (!$el.length || !$el.closest('.im-form-group').is(':visible')) return;
    if (typeof $.fn.select2 !== 'function' || $el.data('select2')) return;
    $el.select2({
        width: '100%',
        dropdownParent: $('#assetSubGroupDialogBackdrop'),
        placeholder: placeholder,
        allowClear: false
    });
}

function applyAccountFieldVisibility() {
    $('#grpDebitAccount').toggle(G_ShowDebitAccount);
    $('#grpCreditAccount').toggle(G_ShowCreditAccount);
    $('#lblDebitAccount').text('Debit Account for Depreciation');
    $('#lblCreditAccount').text('Credit Account for Depreciation');
}

function bindGroupOptions(selectedCode) {
    var html = G_GroupOptionsHtml;
    var selected = parseInt(selectedCode, 10) || 0;
    if (selected > 0 && html.indexOf('value="' + selected + '"') < 0) {
        var name = '';
        var row = findListRowByCode(G_EditCode);
        if (row && groupCodeOf(row) === selected) name = groupNameOf(row);
        html += '<option value="' + selected + '">' + escapeHtml(name || ('Group ' + selected)) + '</option>';
    }
    var $el = $('#ddlAssetGroup');
    if ($el.data('select2')) $el.select2('destroy');
    $el.html(html);
    setSelectValue('#ddlAssetGroup', selected);
}

function loadAssetGroups() {
    return AssetGroupMasterService.GetAssetGroupMasterList().then(function (response) {
        G_Groups = normalizeList(response);
        G_GroupOptionsHtml = '<option value="">Select asset group</option>' + G_Groups.map(function (row) {
            var code = getRecordCode(row);
            var name = row.AssetGroupName || row.assetGroupName || row['Asset Group'] || '';
            return '<option value="' + code + '">' + escapeHtml(name) + '</option>';
        }).join('');
        if ($('#assetSubGroupDialogBackdrop').hasClass('show')) {
            bindGroupOptions($('#ddlAssetGroup').val());
            ensureSelect('#ddlAssetGroup', 'Select asset group');
        }
    }).catch(function () {
        G_Groups = [];
        toastr.warning('Could not load Asset Group list.');
    });
}

function loadAccountFieldConfig() {
    return Promise.all([
        AssetSubGroupMasterService.GetAccountMasterFieldConfig(),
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
        if ($('#assetSubGroupDialogBackdrop').hasClass('show')) {
            ensureSelect('#ddlDebitAccount', 'Select account');
            ensureSelect('#ddlCreditAccount', 'Select account');
        }
    }).catch(function () {
        G_ShowDebitAccount = false;
        G_ShowCreditAccount = false;
        applyAccountFieldVisibility();
    });
}

function formatEpicForGrid(item) {
    var epic = String((item && (item.EPIC != null ? item.EPIC : item.epic)) || '').trim().toUpperCase();
    if (epic === 'EPIC' || epic === 'Y' || epic === '1') return 'EPIC';
    if (epic === 'NON-EPIC' || epic === 'N' || epic === '0') return 'Non-EPIC';
    return epic || '—';
}

function getSelectedEpicFlag() {
    return $('#rdoEpicYes').is(':checked') ? 'Y' : 'N';
}

function fillForm(row) {
    bindGroupOptions(groupCodeOf(row));
    $('#txtAssetSubGroupName').val(subGroupNameOf(row));
    var epic = String(row.EPIC || row.epic || 'Y').trim().toUpperCase();
    if (epic === 'EPIC' || epic === 'Y' || epic === '1') {
        $('#rdoEpicYes').prop('checked', true);
    } else {
        $('#rdoEpicNo').prop('checked', true);
    }
    if (G_ShowDebitAccount) {
        setSelectValue('#ddlDebitAccount', accountCodeOf(row, 'DebitAccountMaster_Code', 'debitAccountMaster_Code'));
    }
    if (G_ShowCreditAccount) {
        setSelectValue('#ddlCreditAccount', accountCodeOf(row, 'CreditAccountMaster_Code', 'creditAccountMaster_Code'));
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

function nameWithoutSpecialChars(value) {
    return String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function isDuplicateName(name, editCode) {
    var key = nameWithoutSpecialChars(name);
    if (!key) return false;
    var current = parseInt(editCode, 10) || 0;
    for (var i = 0; i < G_List.length; i++) {
        var row = G_List[i];
        if (getRecordCode(row) === current) continue;
        if (nameWithoutSpecialChars(subGroupNameOf(row)) === key) return true;
    }
    return false;
}

function buildActionButtons(code, item) {
    var verifyBtn = '';
    if (G_AllowVerify && !isRecordVerified(item)) {
        verifyBtn = '<button type="button" class="im-btn-view im-btn-verify" title="Unverified" onclick="VerifyAssetSubGroup(' + code + ')"><i class="far fa-circle-check"></i></button>';
    } else if (isRecordVerified(item)) {
        verifyBtn = '<button type="button" class="im-btn-view im-btn-verified-mark" title="Verified" tabindex="-1"><i class="fas fa-circle-check"></i></button>';
    }
    var viewBtn = '<button type="button" class="im-btn-view" title="View" onclick="ViewAssetSubGroup(' + code + ')"><i class="fas fa-eye"></i></button>';
    var editBtn = G_AllowEdit
        ? '<button type="button" class="im-btn-edit" title="Edit" onclick="EditAssetSubGroup(' + code + ')"><i class="fas fa-pen"></i></button>'
        : '';
    var deleteBtn = G_AllowDelete
        ? '<button type="button" class="im-btn-delete" title="Delete" onclick="ConfirmDeleteAssetSubGroup(' + code + ')"><i class="fas fa-trash-can"></i></button>'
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
    var $btnNew = $('#btnNewAssetSubGroup');
    $btnNew.prop('disabled', false).removeAttr('title');
    if (G_AllowNew) $btnNew.show();
    else $btnNew.hide();
}

function loadAssetSubGroupList() {
    return AssetSubGroupMasterService.GetAssetSubGroupMasterList().then(function (response) {
        var rows = normalizeList(response);
        G_List = rows;
        if (!rows.length) {
            $('#tblAssetSubGroupMaster').hide();
            toastr.info('No asset sub groups found. Click New to add one.');
            return;
        }
        $('#tblAssetSubGroupMaster').show();
        var gridRows = rows.map(function (item) {
            var code = getRecordCode(item);
            return {
                'S.No.': item['S.No.'],
                Code: code,
                'Asset Group': groupNameOf(item) || '—',
                'Sub Group Name': subGroupNameOf(item) || '—',
                Epic: formatEpicForGrid(item),
                Action: buildActionButtons(code, item)
            };
        });
        BizsolCustomFilterGrid.CreateDataTable(
            'AssetSubGroupMaster-header',
            'AssetSubGroupMaster-body',
            gridRows,
            false, [],
            ['Asset Group', 'Sub Group Name', 'Epic'],
            [],
            [],
            [],
            ['Code', 'Verify', 'AssetGroupMaster_Code'],
            {
                'S.No.': 'center;width:52px;max-width:56px;min-width:48px;white-space:nowrap;',
                Action: 'center;width:168px;'
            },
            true, null, null, null,
            'Search by Asset Group, Sub Group, EPIC...'
        );
    }).catch(function (err) {
        toastr.error(formatAjaxError(err, 'Failed to load Asset Sub Group list.'));
    });
}

function clearFormFields() {
    $('#txtAssetSubGroupName').val('').removeClass('im-input-error');
    $('#ddlAssetGroup').removeClass('im-input-error');
    $('#err_AssetGroup, #err_AssetSubGroupName, #err_AssetSubGroupNameLength, #err_AssetSubGroupDuplicate, #err_DebitAccount, #err_CreditAccount').hide();
    $('input[name="rdoEpic"]').prop('checked', false);
    $('#rdoEpicYes').prop('checked', true);
    bindGroupOptions(0);
    setSelectValue('#ddlDebitAccount', 0);
    setSelectValue('#ddlCreditAccount', 0);
}

function showForm() {
    $('#assetSubGroupDialogBackdrop').addClass('show');
    ensureSelect('#ddlAssetGroup', 'Select asset group');
    ensureSelect('#ddlDebitAccount', 'Select account');
    ensureSelect('#ddlCreditAccount', 'Select account');
}

function setFormMode(mode) {
    G_FormMode = mode || 'edit';
    var isView = G_FormMode === 'view';
    $('#txtAssetSubGroupName').prop('readonly', isView);
    $('input[name="rdoEpic"]').prop('disabled', isView);
    ['#ddlAssetGroup', '#ddlDebitAccount', '#ddlCreditAccount'].forEach(function (selector) {
        var $el = $(selector);
        $el.prop('disabled', isView);
        if ($el.data('select2')) {
            $el.trigger('change.select2');
            $el.next('.select2-container').css('pointer-events', isView ? 'none' : '');
        }
    });
    if (isView) {
        $('#btnSaveAssetSubGroup').hide();
        $('#btnCancelAssetSubGroup').html('<i class="fas fa-times"></i> Close');
    } else {
        $('#btnSaveAssetSubGroup').show().prop('disabled', false);
        $('#btnCancelAssetSubGroup').html('<i class="fas fa-times"></i> Cancel');
    }
}

function withFreshAccountConfig(done) {
    loadAccountFieldConfig().then(function () {
        if (typeof done === 'function') done();
    });
}

function openNewAssetSubGroup() {
    checkRight('New').then(function (ok) {
        if (!ok) return;
        if (!G_AllowNew) {
            toastr.warning(TITLE_BRANCH_NEW);
            return;
        }
        G_EditCode = 0;
        clearFormFields();
        $('#formModalTitle').text('Add New Asset Sub Group');
        $('#btnSaveText').text('Save Asset Sub Group');
        withFreshAccountConfig(function () {
            setSelectValue('#ddlDebitAccount', 0);
            setSelectValue('#ddlCreditAccount', 0);
            showForm();
            setFormMode('new');
            setTimeout(function () { $('#txtAssetSubGroupName').focus(); }, 140);
        });
    });
}

function openEditModal(row, editCode) {
    withFreshAccountConfig(function () {
        G_EditCode = editCode;
        fillForm(row);
        $('#formModalTitle').text('Edit Asset Sub Group');
        $('#btnSaveText').text('Update Asset Sub Group');
        showForm();
        setFormMode('edit');
        setTimeout(function () { $('#txtAssetSubGroupName').focus(); }, 140);
    });
}

function openViewModal(row) {
    withFreshAccountConfig(function () {
        fillForm(row);
        G_EditCode = 0;
        $('#formModalTitle').text('View Asset Sub Group');
        showForm();
        setFormMode('view');
    });
}

function loadForModal(code, onRow) {
    clearFormFields();
    AssetSubGroupMasterService.GetAssetSubGroupMasterByCode(code).then(function (response) {
        var row = pickRecord(response) || findListRowByCode(code);
        if (!row) {
            toastr.error('Failed to load Asset Sub Group data.');
            return;
        }
        onRow(row);
    }).catch(function () {
        var row = findListRowByCode(code);
        if (!row) {
            toastr.error('Error loading Asset Sub Group. Please try again.');
            return;
        }
        onRow(row);
    });
}

function EditAssetSubGroup(code) {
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
        loadForModal(editCode, function (row) {
            openEditModal(row, editCode);
        });
    });
}

function ViewAssetSubGroup(code) {
    var viewCode = parseInt(code, 10) || 0;
    if (viewCode <= 0) {
        toastr.error('Invalid record. Refresh the list and try again.');
        return;
    }
    checkRight('View').then(function (ok) {
        if (!ok) return;
        loadForModal(viewCode, function (row) {
            openViewModal(row);
        });
    });
}

function closeForm() {
    $('#assetSubGroupDialogBackdrop').removeClass('show');
    clearFormFields();
    setFormMode('edit');
    G_EditCode = 0;
}

function validateForm() {
    var groupCode = parseInt($('#ddlAssetGroup').val(), 10) || 0;
    var name = $('#txtAssetSubGroupName').val().trim();
    $('#err_AssetGroup, #err_AssetSubGroupName, #err_AssetSubGroupNameLength, #err_AssetSubGroupDuplicate, #err_DebitAccount, #err_CreditAccount').hide();
    $('#txtAssetSubGroupName, #ddlAssetGroup').removeClass('im-input-error');
    var valid = true;
    if (groupCode <= 0) {
        $('#err_AssetGroup').show();
        $('#ddlAssetGroup').addClass('im-input-error');
        valid = false;
    }
    if (!name) {
        $('#err_AssetSubGroupName').show();
        $('#txtAssetSubGroupName').addClass('im-input-error');
        valid = false;
    } else if (name.length > MAX_NAME_LEN) {
        $('#err_AssetSubGroupNameLength').show();
        $('#txtAssetSubGroupName').addClass('im-input-error');
        valid = false;
    } else if (isDuplicateName(name, G_EditCode)) {
        $('#err_AssetSubGroupDuplicate').show();
        $('#txtAssetSubGroupName').addClass('im-input-error');
        valid = false;
    }
    if (G_ShowDebitAccount && !(parseInt($('#ddlDebitAccount').val(), 10) > 0)) {
        $('#err_DebitAccount').show();
        valid = false;
    }
    if (G_ShowCreditAccount && !(parseInt($('#ddlCreditAccount').val(), 10) > 0)) {
        $('#err_CreditAccount').show();
        valid = false;
    }
    return valid;
}

function saveAssetSubGroup() {
    if (G_FormMode === 'view') return;
    if (!validateForm()) return;
    if (G_SaveInProgress) return;
    var isEdit = G_EditCode > 0;
    var editCode = G_EditCode;
    var name = $('#txtAssetSubGroupName').val().trim();
    var groupCode = parseInt($('#ddlAssetGroup').val(), 10) || 0;
    if (!name || groupCode <= 0) return;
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
            AssetGroupMaster_Code: groupCode,
            AssetSubGroupName: name,
            EPIC: getSelectedEpicFlag(),
            DebitAccountMaster_Code: G_ShowDebitAccount ? (parseInt($('#ddlDebitAccount').val(), 10) || 0) : 0,
            CreditAccountMaster_Code: G_ShowCreditAccount ? (parseInt($('#ddlCreditAccount').val(), 10) || 0) : 0
        }];
        $('#btnSaveAssetSubGroup').prop('disabled', true);
        AssetSubGroupMasterService.SaveAssetSubGroupMaster(payload).then(function (response) {
            if (isApiStatusYes(response)) {
                toastr.success(getApiMessage(response, 'Saved successfully.'));
                closeForm();
                loadAssetSubGroupList();
            } else {
                toastr.warning(getApiMessage(response, 'Save failed.'));
            }
        }).catch(function (err) {
            toastr.error(formatAjaxError(err, 'Error while saving.'));
        }).finally(function () {
            G_SaveInProgress = false;
            $('#btnSaveAssetSubGroup').prop('disabled', false);
        });
    });
}

function ConfirmDeleteAssetSubGroup(code) {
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

function VerifyAssetSubGroup(code) {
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
        toastr.info('This Asset Sub Group is already verified.');
        return;
    }
    checkVerifyRight().then(function (ok) {
        if (!ok) return;
        G_VerifyInProgress = true;
        AssetSubGroupMasterService.VerifyAssetSubGroupMaster(recordCode).then(function (response) {
            if (isApiStatusYes(response)) {
                toastr.success(getApiMessage(response, 'Verified and transferred to all branch companies successfully.'));
                loadAssetSubGroupList();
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

function DoDeleteAssetSubGroup() {
    checkRight('Delete').then(function (ok) {
        if (!ok) return;
        var reasonForDelete = ($('#reasonForDeleteInput').val() || '').trim();
        if (!reasonForDelete) {
            toastr.warning('Please Provide a Reason For Delete.');
            $('#reasonForDeleteInput').focus();
            return;
        }
        if (!G_DeleteCode || parseInt(G_DeleteCode, 10) <= 0) {
            toastr.error('Invalid Asset Sub Group code. Please close and try delete again.');
            return;
        }
        AssetSubGroupMasterService.DeleteAssetSubGroupMaster(G_DeleteCode, reasonForDelete).then(function (response) {
            $('#deleteConfirmBackdrop').removeClass('show');
            if (response && (response.Status === 'Y' || response.Status === 'SUCCESS')) {
                G_DeleteCode = 0;
                loadAssetSubGroupList();
                toastr.success(response.Msg || 'The asset sub group has been removed.');
            } else {
                var deleteMsg = (response && response.Msg) || 'Failed to delete Asset Sub Group.';
                deleteMsg = String(deleteMsg).trim().replace(/\.$/, '');
                if (/for this record$/i.test(deleteMsg)) {
                    deleteMsg = deleteMsg.replace(/\s*for this record\s*$/i, '').trim();
                }
                toastr.error(deleteMsg);
            }
        }).catch(function (err) {
            var detail = (err && err.xhr && err.xhr.responseText) ? String(err.xhr.responseText).substring(0, 300) : '';
            toastr.error('Failed to delete Asset Sub Group.' + (detail ? (' ' + detail) : ' Please try again.'));
            $('#deleteConfirmBackdrop').removeClass('show');
        });
    });
}

$(document).ready(function () {
    BizSolHelperFunction.setHeadingFromQueryParam('#ERPHeading', 'ModuleDesp');
    $('#btnNewAssetSubGroup').on('click', openNewAssetSubGroup);
    $('#ddlAssetGroup').on('change', function () { $('#err_AssetGroup').hide(); });
    $('#txtAssetSubGroupName').on('input', function () {
        $('#err_AssetSubGroupName, #err_AssetSubGroupNameLength, #err_AssetSubGroupDuplicate').hide();
        $(this).removeClass('im-input-error');
    });
    $('#ddlDebitAccount').on('change', function () { $('#err_DebitAccount').hide(); });
    $('#ddlCreditAccount').on('change', function () { $('#err_CreditAccount').hide(); });
    $('#btnModalClose, #btnCancelAssetSubGroup').on('click', closeForm);
    $('#btnSaveAssetSubGroup').on('click', saveAssetSubGroup);
    $('#btnCancelDelete').on('click', closeDeleteModal);
    Promise.all([
        loadMainCompanyFlag(),
        loadBranchPermissions(),
        loadAssetGroups(),
        loadAccountFieldConfig()
    ]).then(function () {
        applyActionRightsToUI();
        return loadAssetSubGroupList();
    });
});

window.openNewAssetSubGroup = openNewAssetSubGroup;
window.ViewAssetSubGroup = ViewAssetSubGroup;
window.EditAssetSubGroup = EditAssetSubGroup;
window.ConfirmDeleteAssetSubGroup = ConfirmDeleteAssetSubGroup;
window.saveAssetSubGroup = saveAssetSubGroup;
window.DoDeleteAssetSubGroup = DoDeleteAssetSubGroup;
window.VerifyAssetSubGroup = VerifyAssetSubGroup;
