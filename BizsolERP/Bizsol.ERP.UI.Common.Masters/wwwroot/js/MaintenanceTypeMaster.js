import { MaintenanceTypeMasterService } from '../../Bizsol.WebERP.UI.Shared/js/JSServices/MaintenanceTypeMasterService.js';
import { BizSolHelperFunction } from '../../Bizsol.WebERP.UI.Shared/js/HelperFunction.js';
import { MenuService } from '../../Bizsol.WebERP.UI.Shared/js/JSServices/MenuServices.js';
import { BranchDetailsFunction } from '../../Bizsol.WebERP.UI.Shared/js/BranchdetailsFunction.js?v=branch-fn-v11';

var G_EditCode = 0;
var G_List = [];
var G_DeleteCode = 0;
var G_IsMainCompany = false;
var G_AllowNew = true;
var G_AllowEdit = true;
var G_AllowDelete = true;
var G_AllowVerify = false;
var G_FormMode = 'edit';
var G_VerifyInProgress = false;
var TITLE_BRANCH_NEW = 'Adding a new Maintenance Type is not allowed for this branch.';
var TITLE_BRANCH_EDIT = 'Editing is not allowed for this branch.';
var TITLE_BRANCH_DELETE = 'Deleting is not allowed for this branch.';
var G_SaveInProgress = false;
var MODULE_NAME = 'Maintenance Type Master';
var PAGE_TITLE = 'Maintenance Check List Master';
var FIELD_CHECKLIST_NAME = 'Maintenance Check List Name';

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
            || response.MaintenanceCheckListName != null
            || response.maintenanceCheckListName != null
            || response['Maintenance Type Name'] != null) {
            return response;
        }
    }
    return null;
}

function fillForm(row, editCode) {
    $('#txtMaintenanceTypeName').val(row.MaintenanceCheckListName || row.maintenanceCheckListName || row['Maintenance Type Name'] || '');
    $('#txtDesp').val(row.DESP || row.desp || '');
}

function setFormMode(mode) {
    G_FormMode = mode || 'edit';
    var isView = G_FormMode === 'view';
    $('#txtMaintenanceTypeName, #txtDesp').prop('readonly', isView);
    if (isView) {
        $('#btnSaveMaintenanceType').hide();
        $('#btnCancelMaintenanceType').html('<i class="fas fa-times"></i> Close');
    } else {
        $('#btnSaveMaintenanceType').show();
        $('#btnCancelMaintenanceType').html('<i class="fas fa-times"></i> Cancel');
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
        verifyBtn = '<button type="button" class="im-btn-view im-btn-verify" title="Unverified" onclick="VerifyMaintenanceType(' + code + ')"><i class="far fa-circle-check"></i></button>';
    } else if (isRecordVerified(item)) {
        verifyBtn = '<button type="button" class="im-btn-view im-btn-verified-mark" title="Verified" tabindex="-1"><i class="fas fa-circle-check"></i></button>';
    }
    var editBtn = G_AllowEdit
        ? '<button type="button" class="im-btn-edit" title="Edit" onclick="EditMaintenanceType(' + code + ')"><i class="fas fa-pen"></i></button>'
        : '';
    var deleteBtn = G_AllowDelete
        ? '<button type="button" class="im-btn-delete" title="Delete" onclick="ConfirmDeleteMaintenanceType(' + code + ')"><i class="fas fa-trash-can"></i></button>'
        : '';
    return ''
        + '<button type="button" class="im-btn-view" title="View" onclick="ViewMaintenanceType(' + code + ')"><i class="fas fa-eye"></i></button>'
        + editBtn
        + deleteBtn
        + verifyBtn;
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
    var $btnNew = $('#btnNewMaintenanceType');
    $btnNew.prop('disabled', false).removeAttr('title');
    if (G_AllowNew) $btnNew.show();
    else $btnNew.hide();
}

function loadMaintenanceTypeList() {
    return MaintenanceTypeMasterService.GetMaintenanceTypeMasterList().then(function (response) {
        var rows = normalizeList(response);
        G_List = rows;
        if (!rows.length) {
            $('#tblMaintenanceTypeMaster').hide();
            toastr.info('No maintenance types found. Click New to add one.');
            return;
        }
        $('#tblMaintenanceTypeMaster').show();
        var gridRows = rows.map(function (item) {
            var code = getRecordCode(item);
            return {
                'S.No.': item['S.No.'],
                Code: code,
                [FIELD_CHECKLIST_NAME]: item.MaintenanceCheckListName || item.maintenanceCheckListName || item['Maintenance Type Name'] || '—',
                Description: item.DESP || item.desp || '—',
                Action: buildActionButtons(code, item)
            };
        });
        BizsolCustomFilterGrid.CreateDataTable(
            'MaintenanceTypeMaster-header',
            'MaintenanceTypeMaster-body',
            gridRows,
            false, [],
            [FIELD_CHECKLIST_NAME, 'Description'],
            [],
            [],
            [],
            ['Code', 'Verify'],
            {
                'S.No.': 'center;width:52px;max-width:56px;min-width:48px;white-space:nowrap;',
                Action: 'center;width:168px;'
            },
            true, null, null, null,
            'Search by ' + FIELD_CHECKLIST_NAME + ', Description...'
        );
    }).catch(function (err) {
        toastr.error(formatAjaxError(err, 'Failed to load Maintenance Type list.'));
    });
}

function clearFormFields() {
    $('#txtMaintenanceTypeName, #txtDesp').val('').removeClass('im-input-error');
    $('#err_MaintenanceTypeName, #err_Desp').hide();
}

function openNewMaintenanceType() {
    checkRight('New').then(function (ok) {
        if (!ok) return;
        if (!G_AllowNew) {
            toastr.warning(TITLE_BRANCH_NEW);
            return;
        }
        G_EditCode = 0;
        clearFormFields();
        setFormMode('new');
        $('#formModalTitle').text('Add New ' + FIELD_CHECKLIST_NAME);
        $('#btnSaveText').text('Save');
        $('#maintenanceTypeDialogBackdrop').addClass('show');
        setTimeout(function () { $('#txtMaintenanceTypeName').focus(); }, 140);
    });
}

function openEditMaintenanceTypeModal(row, editCode) {
    fillForm(row, editCode);
    setFormMode('edit');
    $('#formModalTitle').text('Edit ' + FIELD_CHECKLIST_NAME);
    $('#btnSaveText').text('Update');
    $('#maintenanceTypeDialogBackdrop').addClass('show');
    setTimeout(function () { $('#txtMaintenanceTypeName').focus(); }, 140);
}

function openViewMaintenanceTypeModal(row) {
    fillForm(row, 0);
    setFormMode('view');
    G_EditCode = 0;
    $('#formModalTitle').text('View ' + FIELD_CHECKLIST_NAME);
    $('#maintenanceTypeDialogBackdrop').addClass('show');
}

function EditMaintenanceType(code) {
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
        loadMaintenanceTypeForModal(editCode, function (row) {
            openEditMaintenanceTypeModal(row, editCode);
        });
    });
}

function ViewMaintenanceType(code) {
    var viewCode = parseInt(code, 10) || 0;
    if (viewCode <= 0) {
        toastr.error('Invalid record. Refresh the list and try again.');
        return;
    }
    checkRight('View').then(function (ok) {
        if (!ok) return;
        loadMaintenanceTypeForModal(viewCode, function (row) {
            openViewMaintenanceTypeModal(row);
        });
    });
}

function closeForm() {
    $('#maintenanceTypeDialogBackdrop').removeClass('show');
    clearFormFields();
    setFormMode('edit');
    G_EditCode = 0;
}

function loadMaintenanceTypeForModal(code, onRow) {
    var listRow = findListRowByCode(code);
    clearFormFields();
    MaintenanceTypeMasterService.GetMaintenanceTypeMasterByCode(code).then(function (response) {
        var row = pickRecord(response) || listRow;
        if (!row) {
            toastr.error('Failed to load maintenance checklist data.');
            return;
        }
        onRow(row);
    }).catch(function () {
        if (!listRow) {
            toastr.error('Error loading maintenance checklist. Please try again.');
            return;
        }
        onRow(listRow);
    });
}

function validateForm() {
    var name = $('#txtMaintenanceTypeName').val().trim();
    var desp = ($('#txtDesp').val() || '').trim();
    $('#err_MaintenanceTypeName, #err_Desp').hide();
    $('#txtMaintenanceTypeName, #txtDesp').removeClass('im-input-error');
    var ok = true;
    if (!name) {
        $('#err_MaintenanceTypeName').show();
        $('#txtMaintenanceTypeName').addClass('im-input-error');
        ok = false;
    }
    if (!desp) {
        $('#err_Desp').show();
        $('#txtDesp').addClass('im-input-error');
        ok = false;
    }
    return ok;
}

function saveMaintenanceType() {
    if (G_FormMode === 'view') return;
    if (!validateForm()) return;
    if (G_SaveInProgress) return;
    var isEdit = G_EditCode > 0;
    var editCode = G_EditCode;
    var maintenanceTypeName = $('#txtMaintenanceTypeName').val().trim();
    var desp = ($('#txtDesp').val() || '').trim();
    if (!maintenanceTypeName) return;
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
            MaintenanceCheckListName: maintenanceTypeName,
            DESP: desp
        }];
        $('#btnSaveMaintenanceType').prop('disabled', true);
        MaintenanceTypeMasterService.SaveMaintenanceTypeMaster(payload).then(function (response) {
            if (isApiStatusYes(response)) {
                toastr.success(getApiMessage(response, 'Saved successfully.'));
                closeForm();
                loadMaintenanceTypeList();
            } else {
                toastr.warning(getApiMessage(response, 'Save failed.'));
            }
        }).catch(function (err) {
            toastr.error(formatAjaxError(err, 'Error while saving.'));
        }).finally(function () {
            G_SaveInProgress = false;
            $('#btnSaveMaintenanceType').prop('disabled', false);
        });
    });
}

function ConfirmDeleteMaintenanceType(code) {
    var deleteCode = parseInt(code, 10) || 0;
    if (deleteCode <= 0) {
        toastr.error('Invalid record. Refresh the list and try again.');
        return;
    }
    if (!G_AllowDelete) {
        toastr.warning(TITLE_BRANCH_DELETE);
        return;
    }
    var row = findListRowByCode(deleteCode);
    if (row && isRecordVerified(row)) {
        toastr.warning('This Maintenance Type is verified and cannot be deleted.');
        return;
    }
    checkRight('Delete').then(function (ok) {
        if (!ok) return;
        G_DeleteCode = deleteCode;
        $('#reasonForDeleteInput').val('');
        $('#deleteConfirmBackdrop').addClass('show');
        setTimeout(function () { $('#reasonForDeleteInput').focus(); }, 150);
    });
}

function closeDeleteModal() {
    $('#deleteConfirmBackdrop').removeClass('show');
    G_DeleteCode = 0;
}

function VerifyMaintenanceType(code) {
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
        toastr.info('This Maintenance Type is already verified.');
        return;
    }
    checkVerifyRight().then(function (ok) {
        if (!ok) return;
        G_VerifyInProgress = true;
        MaintenanceTypeMasterService.VerifyMaintenanceTypeMaster(recordCode).then(function (response) {
            if (isApiStatusYes(response)) {
                toastr.success(getApiMessage(response, 'Verified and transferred to all branch companies successfully.'));
                loadMaintenanceTypeList();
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

function DoDeleteMaintenanceType() {
    var reasonForDelete = ($('#reasonForDeleteInput').val() || '').trim();
    if (!reasonForDelete) {
        toastr.warning('Please Provide a Reason For Delete.');
        $('#reasonForDeleteInput').focus();
        return;
    }
    if (!G_DeleteCode || parseInt(G_DeleteCode, 10) <= 0) {
        toastr.error('Invalid code. Please close and try delete again.');
        return;
    }
    MaintenanceTypeMasterService.DeleteMaintenanceTypeMaster(G_DeleteCode, reasonForDelete).then(function (response) {
        $('#deleteConfirmBackdrop').removeClass('show');
        if (response && (response.Status === 'Y' || response.Status === 'SUCCESS')) {
            G_DeleteCode = 0;
            loadMaintenanceTypeList();
            toastr.success(response.Msg || 'The maintenance type has been removed.');
        } else {
            var deleteMsg = (response && response.Msg) || 'Failed to delete Maintenance Type.';
            deleteMsg = String(deleteMsg).trim().replace(/\.$/, '');
            if (/for this record$/i.test(deleteMsg)) {
                deleteMsg = deleteMsg.replace(/\s*for this record\s*$/i, '').trim();
            }
            toastr.error(deleteMsg);
        }
    }).catch(function (err) {
        toastr.error(formatAjaxError(err, 'Failed to delete Maintenance Type.'));
        $('#deleteConfirmBackdrop').removeClass('show');
    });
}

$(document).ready(function () {
    BizSolHelperFunction.setHeadingFromQueryParam('#ERPHeading', 'ModuleDesp');
    $('.im-header-title').text(PAGE_TITLE);
    $('#btnNewMaintenanceType').on('click', openNewMaintenanceType);
    $('#btnModalClose, #btnCancelMaintenanceType').on('click', closeForm);
    $('#btnSaveMaintenanceType').on('click', saveMaintenanceType);
    $('#btnCancelDelete').on('click', closeDeleteModal);
    Promise.all([loadMainCompanyFlag(), loadBranchPermissions()]).then(function () {
        applyActionRightsToUI();
        return loadMaintenanceTypeList();
    });
});

window.openNewMaintenanceType = openNewMaintenanceType;
window.EditMaintenanceType = EditMaintenanceType;
window.ViewMaintenanceType = ViewMaintenanceType;
window.ConfirmDeleteMaintenanceType = ConfirmDeleteMaintenanceType;
window.saveMaintenanceType = saveMaintenanceType;
window.DoDeleteMaintenanceType = DoDeleteMaintenanceType;
window.VerifyMaintenanceType = VerifyMaintenanceType;
