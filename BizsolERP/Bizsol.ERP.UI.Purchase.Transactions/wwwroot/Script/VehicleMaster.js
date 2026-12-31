import { VehicleMasterService } from '../../Bizsol.WebERP.UI.Shared/js/JSServices/VehicleMasterService.js';
import { BizSolHelperFunction } from '../../Bizsol.WebERP.UI.Shared/js/HelperFunction.js';
import { MenuService } from '../../Bizsol.WebERP.UI.Shared/js/JSServices/MenuServices.js';
import { BranchDetailsFunction } from '../../Bizsol.WebERP.UI.Shared/js/BranchdetailsFunction.js?v=branch-fn-v11';

var G_EditCode = 0;
var G_FormMode = 'edit';
var G_List = [];
var G_DeleteCode = 0;
var G_AllowNew = true;
var G_AllowEdit = true;
var G_AllowDelete = true;
var G_SaveInProgress = false;
var G_CategoryOptionsHtml = '<option value="">Select vehicle category</option>';
var MODULE_NAME = 'Vehicle Master';
var MAX_VEHICLE_NO_LEN = 20;
var TITLE_BRANCH_NEW = 'Adding a new Vehicle is not allowed for this branch.';
var TITLE_BRANCH_EDIT = 'Editing is not allowed for this branch.';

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
    if (Array.isArray(response.Data)) return response.Data;
    return [];
}

function getRecordCode(item) {
    if (!item) return 0;
    var c = item.Code != null ? item.Code : item.code;
    var n = parseInt(c, 10);
    return isNaN(n) ? 0 : n;
}

function getCategoryCode(item) {
    if (!item) return 0;
    var c = item.VehicleCategoryMaster_Code != null ? item.VehicleCategoryMaster_Code
        : (item.vehicleCategoryMaster_Code != null ? item.vehicleCategoryMaster_Code : item.Code);
    var n = parseInt(c, 10);
    return isNaN(n) ? 0 : n;
}

function getCategoryName(item) {
    if (!item) return '';
    return item.VehicleCategoryName || item.vehicleCategoryName || item.Desp || item.desp || '';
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
    if (response && typeof response === 'object' && (getRecordCode(response) > 0 || response.VehicleNo || response.vehicleNo)) {
        return response;
    }
    return null;
}

function ynFlag(value) {
    var v = String(value == null ? '' : value).trim().toUpperCase();
    return (v === 'Y' || v === '1' || v === 'TRUE' || v === 'YES') ? 'Y' : 'N';
}

function formatDate(value) {
    if (!value) return '—';
    var d = new Date(value);
    if (isNaN(d.getTime())) return String(value);
    var dd = String(d.getDate()).padStart(2, '0');
    var mm = String(d.getMonth() + 1).padStart(2, '0');
    return dd + '/' + mm + '/' + d.getFullYear();
}

function escapeHtml(value) {
    return String(value == null ? '' : value)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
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

function isApiStatusYes(response) {
    if (!response) return false;
    var status = response.Status != null ? response.Status : response.status;
    return String(status || '').trim().toUpperCase() === 'Y';
}

function getApiMessage(response, fallback) {
    if (!response) return fallback || '';
    return (response.Msg != null ? response.Msg : response.msg) || fallback || '';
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
        }
    } else if (err && err.message && err.message.indexOf('error:') !== 0) {
        detail = err.message;
    }
    return detail;
}

function buildActionButtons(code) {
    var viewBtn = '<button type="button" class="im-btn-view" title="View" onclick="ViewVehicle(' + code + ')"><i class="fas fa-eye"></i></button>';
    var editBtn = G_AllowEdit
        ? '<button type="button" class="im-btn-edit" title="Edit" onclick="EditVehicle(' + code + ')"><i class="fas fa-pen"></i></button>'
        : '';
    var deleteBtn = G_AllowDelete
        ? '<button type="button" class="im-btn-delete" title="Delete" onclick="ConfirmDeleteVehicle(' + code + ')"><i class="fas fa-trash-can"></i></button>'
        : '';
    return viewBtn + editBtn + deleteBtn;
}

function loadBranchPermissions() {
    try {
        return Promise.all([
            BranchDetailsFunction.AllowNew(),
            BranchDetailsFunction.AllowEdit(),
            BranchDetailsFunction.AllowDelete()
        ]).then(function (results) {
            G_AllowNew = results[0] === true;
            G_AllowEdit = results[1] === true;
            G_AllowDelete = results[2] === true;
        }).catch(function () {
            G_AllowNew = false;
            G_AllowEdit = false;
            G_AllowDelete = false;
        });
    } catch (e) {
        G_AllowNew = false;
        G_AllowEdit = false;
        G_AllowDelete = false;
        return Promise.resolve();
    }
}

function applyActionRightsToUI() {
    var $btnNew = $('#btnNewVehicle');
    $btnNew.prop('disabled', false).removeAttr('title');
    if (G_AllowNew) $btnNew.show();
    else $btnNew.hide();
}

function loadVehicleList() {
    return VehicleMasterService.GetVehicleMasterList().then(function (response) {
        var rows = normalizeList(response);
        G_List = rows;
        if (!rows.length) {
            $('#tblVehicleMaster').hide();
            toastr.info('No vehicles found. Click New to add one.');
            return;
        }
        $('#tblVehicleMaster').show();
        var gridRows = rows.map(function (item, index) {
            var code = getRecordCode(item);
            return {
                'S.No.': item['S.No.'] || (index + 1),
                Code: code,
                'Vehicle No': item.VehicleNo || item.vehicleNo || '—',
                'Vehicle Category': getCategoryName(item) || '—',
                'Show In Escalation Report': ynFlag(item.ShowInEscalationReport != null ? item.ShowInEscalationReport : item.showInEscalationReport) === 'Y' ? 'Yes' : 'No',
                'Create Date': formatDate(item.CreateDate || item.createDate),
                'Update Date': formatDate(item.UpdateDate || item.updateDate),
                Action: buildActionButtons(code)
            };
        });
        BizsolCustomFilterGrid.CreateDataTable(
            'VehicleMaster-header',
            'VehicleMaster-body',
            gridRows,
            false, [],
            ['Vehicle No', 'Vehicle Category', 'Show In Escalation Report'],
            [],
            ['Create Date', 'Update Date'],
            [],
            ['Code'],
            {
                'S.No.': 'center;width:52px;max-width:56px;min-width:48px;white-space:nowrap;',
                Action: 'center;width:120px;'
            },
            true, null, null, null,
            'Search by Vehicle No or Category...'
        );
    }).catch(function (err) {
        toastr.error(formatAjaxError(err, 'Failed to load Vehicle list.'));
    });
}

function fillCategoryDropdown(selectedCode) {
    var $ddl = $('#ddlVehicleCategory');
    $ddl.html(G_CategoryOptionsHtml);
    var code = parseInt(selectedCode, 10) || 0;
    $ddl.val(code > 0 ? String(code) : '');
}

function loadVehicleCategoryList() {
    return VehicleMasterService.GetVehicleCategoryList().then(function (response) {
        var rows = normalizeList(response);
        G_CategoryOptionsHtml = '<option value="">Select vehicle category</option>' + rows.map(function (item) {
            var code = getCategoryCode(item);
            return '<option value="' + code + '">' + escapeHtml(getCategoryName(item)) + '</option>';
        }).join('');
        fillCategoryDropdown($('#ddlVehicleCategory').val());
    }).catch(function (err) {
        G_CategoryOptionsHtml = '<option value="">Select vehicle category</option>';
        fillCategoryDropdown(0);
        toastr.error(formatAjaxError(err, 'Failed to load Vehicle Category list.'));
    });
}

function clearFormFields() {
    $('#txtVehicleNo').val('').removeClass('im-input-error');
    fillCategoryDropdown(0);
    $('#ddlVehicleCategory').removeClass('im-input-error');
    $('#chkShowInEscalationReport').prop('checked', false);
    $('#err_VehicleNo, #err_VehicleCategory').hide();
}

function showVehicleForm() {
    $('#vehicleDialogBackdrop').addClass('show');
}

function setFormMode(mode) {
    G_FormMode = mode || 'edit';
    var isView = G_FormMode === 'view';
    $('#txtVehicleNo').prop('readonly', isView);
    $('#ddlVehicleCategory').prop('disabled', isView);
    $('#chkShowInEscalationReport').prop('disabled', isView);
    if (isView) {
        $('#btnSaveVehicle').hide();
        $('#btnCancelVehicle').html('<i class="fas fa-times"></i> Close');
    } else {
        $('#btnSaveVehicle').show().prop('disabled', false);
        $('#btnCancelVehicle').html('<i class="fas fa-times"></i> Cancel');
    }
}

function fillForm(row) {
    $('#txtVehicleNo').val(row.VehicleNo || row.vehicleNo || '');
    fillCategoryDropdown(row.VehicleCategoryMaster_Code != null ? row.VehicleCategoryMaster_Code : row.vehicleCategoryMaster_Code);
    $('#chkShowInEscalationReport').prop('checked', ynFlag(row.ShowInEscalationReport != null ? row.ShowInEscalationReport : row.showInEscalationReport) === 'Y');
}

function openNewVehicle() {
    checkRight('New').then(function (ok) {
        if (!ok) return;
        if (!G_AllowNew) {
            toastr.warning(TITLE_BRANCH_NEW);
            return;
        }
        G_EditCode = 0;
        clearFormFields();
        $('#formModalTitle').text('Add New Vehicle');
        $('#btnSaveText').text('Save Vehicle');
        showVehicleForm();
        setFormMode('new');
        setTimeout(function () { $('#txtVehicleNo').focus(); }, 140);
    });
}

function loadVehicleForModal(code, onRow) {
    clearFormFields();
    VehicleMasterService.GetVehicleMasterByCode(code).then(function (response) {
        var row = pickRecord(response) || findListRowByCode(code);
        if (!row) {
            toastr.error('Failed to load Vehicle data.');
            return;
        }
        onRow(row);
    }).catch(function () {
        var row = findListRowByCode(code);
        if (!row) {
            toastr.error('Error loading Vehicle. Please try again.');
            return;
        }
        onRow(row);
    });
}

function EditVehicle(code) {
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
        loadVehicleForModal(editCode, function (row) {
            fillForm(row);
            $('#formModalTitle').text('Edit Vehicle');
            $('#btnSaveText').text('Update Vehicle');
            showVehicleForm();
            setFormMode('edit');
            setTimeout(function () { $('#txtVehicleNo').focus(); }, 140);
        });
    });
}

function ViewVehicle(code) {
    var viewCode = parseInt(code, 10) || 0;
    if (viewCode <= 0) {
        toastr.error('Invalid record. Refresh the list and try again.');
        return;
    }
    checkRight('View').then(function (ok) {
        if (!ok) return;
        loadVehicleForModal(viewCode, function (row) {
            G_EditCode = 0;
            fillForm(row);
            $('#formModalTitle').text('View Vehicle');
            showVehicleForm();
            setFormMode('view');
        });
    });
}

function closeForm() {
    $('#vehicleDialogBackdrop').removeClass('show');
    clearFormFields();
    setFormMode('edit');
    G_EditCode = 0;
}

function validateForm() {
    var vehicleNo = ($('#txtVehicleNo').val() || '').trim();
    var categoryCode = parseInt($('#ddlVehicleCategory').val(), 10) || 0;
    $('#err_VehicleNo, #err_VehicleCategory').hide();
    $('#txtVehicleNo, #ddlVehicleCategory').removeClass('im-input-error');
    if (!vehicleNo) {
        $('#err_VehicleNo').show();
        $('#txtVehicleNo').addClass('im-input-error');
        return false;
    }
    if (categoryCode <= 0) {
        $('#err_VehicleCategory').show();
        $('#ddlVehicleCategory').addClass('im-input-error');
        return false;
    }
    return true;
}

function saveVehicle() {
    if (G_FormMode === 'view') return;
    if (!validateForm()) return;
    if (G_SaveInProgress) return;
    var isEdit = G_EditCode > 0;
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
            Code: isEdit ? G_EditCode : 0,
            VehicleNo: ($('#txtVehicleNo').val() || '').trim().toUpperCase(),
            VehicleCategoryMaster_Code: parseInt($('#ddlVehicleCategory').val(), 10) || 0,
            ShowInEscalationReport: $('#chkShowInEscalationReport').is(':checked') ? 'Y' : 'N'
        }];
        $('#btnSaveVehicle').prop('disabled', true);
        VehicleMasterService.SaveVehicleMaster(payload).then(function (response) {
            if (isApiStatusYes(response)) {
                toastr.success(getApiMessage(response, 'Saved successfully.'));
                closeForm();
                loadVehicleList();
            } else {
                toastr.warning(getApiMessage(response, 'Save failed.'));
            }
        }).catch(function (err) {
            toastr.error(formatAjaxError(err, 'Error while saving.'));
        }).finally(function () {
            G_SaveInProgress = false;
            $('#btnSaveVehicle').prop('disabled', false);
        });
    });
}

function ConfirmDeleteVehicle(code) {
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

function DoDeleteVehicle() {
    checkRight('Delete').then(function (ok) {
        if (!ok) return;
        var reasonForDelete = ($('#reasonForDeleteInput').val() || '').trim();
        if (!reasonForDelete) {
            toastr.warning('Please Provide a Reason For Delete.');
            $('#reasonForDeleteInput').focus();
            return;
        }
        if (!G_DeleteCode || parseInt(G_DeleteCode, 10) <= 0) {
            toastr.error('Invalid Vehicle code. Please close and try delete again.');
            return;
        }
        VehicleMasterService.DeleteVehicleMaster(G_DeleteCode, reasonForDelete).then(function (response) {
            $('#deleteConfirmBackdrop').removeClass('show');
            if (response && (response.Status === 'Y' || response.Status === 'SUCCESS' || response.status === 'Y')) {
                G_DeleteCode = 0;
                loadVehicleList();
                toastr.success(response.Msg || response.msg || 'The vehicle has been removed.');
            } else {
                toastr.error((response && (response.Msg || response.msg)) || 'Failed to delete Vehicle.');
            }
        }).catch(function (err) {
            toastr.error(formatAjaxError(err, 'Failed to delete Vehicle.'));
            $('#deleteConfirmBackdrop').removeClass('show');
        });
    });
}

$(document).ready(function () {
    BizSolHelperFunction.setHeadingFromQueryParam('#ERPHeading', 'ModuleDesp');
    $('#btnNewVehicle').on('click', openNewVehicle);
    $('#txtVehicleNo').on('input', function () {
        this.value = String(this.value || '').toUpperCase().replace(/[^A-Z0-9]/g, '').substring(0, MAX_VEHICLE_NO_LEN);
        $('#err_VehicleNo').hide();
        $('#txtVehicleNo').removeClass('im-input-error');
    });
    $('#ddlVehicleCategory').on('change', function () {
        $('#err_VehicleCategory').hide();
        $('#ddlVehicleCategory').removeClass('im-input-error');
    });
    $('#btnModalClose, #btnCancelVehicle').on('click', closeForm);
    $('#btnSaveVehicle').on('click', saveVehicle);
    $('#btnCancelDelete').on('click', closeDeleteModal);
    Promise.all([loadBranchPermissions(), loadVehicleCategoryList()]).then(function () {
        applyActionRightsToUI();
        return loadVehicleList();
    });
});

window.openNewVehicle = openNewVehicle;
window.ViewVehicle = ViewVehicle;
window.EditVehicle = EditVehicle;
window.ConfirmDeleteVehicle = ConfirmDeleteVehicle;
window.saveVehicle = saveVehicle;
window.DoDeleteVehicle = DoDeleteVehicle;
