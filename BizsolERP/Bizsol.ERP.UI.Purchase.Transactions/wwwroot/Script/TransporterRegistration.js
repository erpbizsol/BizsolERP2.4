import { TransporterRegistrationService } from '../../Bizsol.WebERP.UI.Shared/js/JSServices/TransporterRegistrationService.js';
import { BizSolHelperFunction } from '../../Bizsol.WebERP.UI.Shared/js/HelperFunction.js';
import { MenuService } from '../../Bizsol.WebERP.UI.Shared/js/JSServices/MenuServices.js';
import { BranchDetailsFunction } from '../../Bizsol.WebERP.UI.Shared/js/BranchdetailsFunction.js?v=branch-fn-v11';

var G_EditCode = 0;
var G_FormMode = 'edit';
var G_List = [];
var G_DeleteCode = 0;
var G_DeleteCityCode = 0;
var G_AllowNew = true;
var G_AllowEdit = true;
var G_AllowDelete = true;
var G_SaveInProgress = false;
var G_CityRows = [];
var G_TransporterRows = [];
var G_NatureOptionsHtml = '<option value="">Select account nature</option>';
var G_SelectedCities = {};
var MODULE_NAME = 'Transporter Registration';
var TITLE_BRANCH_NEW = 'Adding a new Transporter Registration is not allowed for this branch.';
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

function toInt(value) {
    var n = parseInt(value, 10);
    return isNaN(n) ? 0 : n;
}

function getRecordCode(item) {
    if (!item) return 0;
    return toInt(item.AccountMaster_Code != null ? item.AccountMaster_Code
        : (item.accountMaster_Code != null ? item.accountMaster_Code
            : (item.Code != null ? item.Code : item.code)));
}

function getCityCode(item) {
    if (!item) return 0;
    return toInt(item.CityMaster_Code != null ? item.CityMaster_Code
        : (item.cityMaster_Code != null ? item.cityMaster_Code : item.Code));
}

function getCityName(item) {
    if (!item) return '';
    return item.CityName || item.cityName || item.City || item.city || '';
}

function getTransporterName(item) {
    if (!item) return '';
    return item.AccountDesp || item.accountDesp || item.BillName || item.billName || '';
}

function getAccountNature(item) {
    if (!item) return '';
    return item.AccountNature || item.accountNature || item.Description || item.description || item.Value || item.value || '';
}

function getPhoneNo(item) {
    if (!item) return '';
    return item.PhoneNo || item.phoneNo || item.Phone || item.phone || '';
}

function sanitizePhoneNo(value) {
    return String(value == null ? '' : value).replace(/\D/g, '').slice(0, 12);
}

function isValidPhoneNo(value) {
    var phoneNo = String(value == null ? '' : value).trim();
    return phoneNo === '' || /^\d{1,12}$/.test(phoneNo);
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

function selectedFilterCity() {
    return toInt($('#ddlFilterCity').val());
}

function selectedFilterTransporter() {
    return toInt($('#ddlFilterTransporter').val());
}

function buildActionButtons(code, cityCode) {
    var viewBtn = '<button type="button" class="im-btn-view" title="View" onclick="ViewRegistration(' + code + ')"><i class="fas fa-eye"></i></button>';
    var editBtn = G_AllowEdit
        ? '<button type="button" class="im-btn-edit" title="Edit" onclick="EditRegistration(' + code + ')"><i class="fas fa-pen"></i></button>'
        : '';
    return viewBtn + editBtn;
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
    var $btnNew = $('#btnNewRegistration');
    $btnNew.prop('disabled', false).removeAttr('title');
    if (G_AllowNew) $btnNew.show();
    else $btnNew.hide();
}

function fillCityDropdown() {
    var html = '<option value="">Select city</option>' + G_CityRows.map(function (item) {
        return '<option value="' + getCityCode(item) + '">' + escapeHtml(getCityName(item)) + '</option>';
    }).join('');
    var current = $('#ddlFilterCity').val();
    $('#ddlFilterCity').html(html).val(current || '');
}

function applyQueryCityFilter() {
    try {
        var params = new URLSearchParams(window.location.search);
        var cityCode = toInt(params.get('CityMaster_Code'));
        var cityName = String(params.get('CityName') || '').trim().toUpperCase();
        if (cityCode > 0) {
            $('#ddlFilterCity').val(String(cityCode));
        }
        if (toInt($('#ddlFilterCity').val()) <= 0 && cityName) {
            $('#ddlFilterCity option').each(function () {
                if (String($(this).text() || '').trim().toUpperCase() === cityName) {
                    $('#ddlFilterCity').val($(this).val());
                    return false;
                }
            });
        }
    } catch (e) { /* keep default city filter */ }
}

function fillTransporterFilter() {
    var html = '<option value="">All transporters</option>' + G_TransporterRows.map(function (item) {
        return '<option value="' + getRecordCode(item) + '">' + escapeHtml(getTransporterName(item)) + '</option>';
    }).join('');
    var current = $('#ddlFilterTransporter').val();
    $('#ddlFilterTransporter').html(html).val(current || '');
}

function fillTransporterDropdown(selectedCode, searchText) {
    var selected = toInt(selectedCode);
    var q = String(searchText || '').trim().toLowerCase();
    var html = '<option value="">Select transporter</option>';
    G_TransporterRows.forEach(function (item) {
        var name = getTransporterName(item);
        if (q && name.toLowerCase().indexOf(q) < 0) return;
        html += '<option value="' + getRecordCode(item) + '">' + escapeHtml(name) + '</option>';
    });
    $('#ddlTransporter').html(html);
    if (selected > 0) $('#ddlTransporter').val(String(selected));
}

function fillNatureDropdown(selectedNature) {
    $('#ddlAccountNature').html(G_NatureOptionsHtml);
    if (selectedNature) $('#ddlAccountNature').val(selectedNature);
}

function renderCityChecks(searchText) {
    var q = String(searchText || '').trim().toLowerCase();
    var html = G_CityRows.filter(function (item) {
        var name = getCityName(item);
        return !q || name.toLowerCase().indexOf(q) >= 0 || G_SelectedCities[getCityCode(item)];
    }).map(function (item) {
        var code = getCityCode(item);
        var checked = G_SelectedCities[code] ? ' checked' : '';
        var disabled = G_FormMode === 'view' ? ' disabled' : '';
        return '<label class="im-city-item"><input type="checkbox" class="chk-city" value="' + code + '"' + checked + disabled + ' /> ' + escapeHtml(getCityName(item)) + '</label>';
    }).join('');
    $('#cityCheckList').html(html || '<div class="im-city-item">No city found.</div>');
}

function selectedCityCodes() {
    return Object.keys(G_SelectedCities).map(function (k) { return toInt(k); }).filter(function (n) { return n > 0; });
}

function loadLookups() {
    return Promise.all([
        TransporterRegistrationService.GetCityList(),
        TransporterRegistrationService.GetTransporterList(),
        TransporterRegistrationService.GetAccountNatureList()
    ]).then(function (results) {
        G_CityRows = normalizeList(results[0]);
        G_TransporterRows = normalizeList(results[1]);
        var natures = normalizeList(results[2]);
        G_NatureOptionsHtml = '<option value="">Select account nature</option>' + natures.map(function (item) {
            var nature = getAccountNature(item);
            return '<option value="' + escapeHtml(nature) + '">' + escapeHtml(nature) + '</option>';
        }).join('');
        fillCityDropdown();
        fillTransporterFilter();
        fillNatureDropdown('');
    }).catch(function (err) {
        toastr.error(formatAjaxError(err, 'Failed to load city, transporter or account nature list.'));
    });
}

function renderGrid(rows, registeredMode) {
    G_List = rows || [];
    if (!G_List.length) {
        $('#tblTransporterRegistration').hide();
        toastr.info(registeredMode
            ? 'No registered transporter found for the selected filter.'
            : 'No transporters found.');
        return;
    }
    $('#tblTransporterRegistration').show();
    var gridRows = G_List.map(function (item, index) {
        var code = getRecordCode(item);
        var cityCode = getCityCode(item);
        return {
            'S.No.': item['S.No.'] || (index + 1),
            Code: code,
            Transporter: getTransporterName(item) || '—',
            'Account Nature': getAccountNature(item) || '—',
            City: registeredMode ? (getCityName(item) || '—') : (item.City || item.city || '—'),
            'Registered Cities': item.RegisteredCities || item.registeredCities || '—',
            Address: [item.Address1 || item.address1 || '', item.Address2 || item.address2 || ''].filter(Boolean).join(', ') || '—',
            'Phone No': getPhoneNo(item) || '—',
            GSTIN: item.GSTNNo || item.gstnNo || '—',
            Action: buildActionButtons(code, registeredMode ? cityCode : selectedFilterCity())
        };
    });
    BizsolCustomFilterGrid.CreateDataTable(
        'TransporterRegistration-header',
        'TransporterRegistration-body',
        gridRows,
        false, [],
        ['Transporter', 'Account Nature', 'City', 'Registered Cities', 'Phone No'],
        [],
        [],
        [],
        ['Code'],
        {
            'S.No.': 'center;width:52px;max-width:56px;min-width:48px;white-space:nowrap;',
            Action: 'center;width:120px;'
        },
        true, null, null, null,
        'Search by Transporter, Nature or City...'
    );
}

function loadRegistrationList() {
    var cityCode = selectedFilterCity();
    var transporterCode = selectedFilterTransporter();
    var registeredMode = cityCode > 0 || transporterCode > 0;
    $('#gridHint').text(registeredMode
        ? 'Showing registered transporter matches for the selected city / transporter.'
        : 'Showing all transporters. Select a city to load registered transporters for that city.');
    return TransporterRegistrationService.GetTransporterRegistrationList(cityCode, transporterCode).then(function (response) {
        renderGrid(normalizeList(response), registeredMode);
    }).catch(function (err) {
        toastr.error(formatAjaxError(err, 'Failed to load Transporter Registration list.'));
    });
}

function clearFormFields() {
    $('#txtTransporterSearch').val('');
    $('#txtCitySearch').val('');
    fillTransporterDropdown(0, '');
    fillNatureDropdown('');
    $('#txtPhoneNo').val('');
    G_SelectedCities = {};
    renderCityChecks('');
    $('#ddlTransporter, #ddlAccountNature, #txtPhoneNo').removeClass('im-input-error');
    $('#err_Transporter, #err_AccountNature, #err_City, #err_PhoneNo').hide();
}

function showRegistrationForm() {
    $('#registrationDialogBackdrop').addClass('show');
}

function setFormMode(mode) {
    G_FormMode = mode || 'edit';
    var isView = G_FormMode === 'view';
    $('#txtTransporterSearch, #txtCitySearch, #txtPhoneNo').prop('readonly', isView);
    $('#ddlTransporter, #ddlAccountNature').prop('disabled', isView);
    renderCityChecks($('#txtCitySearch').val());
    if (isView) {
        $('#btnSaveRegistration').hide();
        $('#btnCancelRegistration').html('<i class="fas fa-times"></i> Close');
    } else {
        $('#btnSaveRegistration').show().prop('disabled', false);
        $('#btnCancelRegistration').html('<i class="fas fa-times"></i> Cancel');
    }
}

function fillFormFromRows(rows) {
    var list = rows || [];
    var first = list[0] || {};
    var accountCode = getRecordCode(first);
    fillTransporterDropdown(accountCode, '');
    fillNatureDropdown(getAccountNature(first));
    $('#txtPhoneNo').val(sanitizePhoneNo(getPhoneNo(first)));
    G_SelectedCities = {};
    list.forEach(function (row) {
        var cityCode = getCityCode(row);
        if (cityCode > 0) G_SelectedCities[cityCode] = true;
    });
    var filterCity = selectedFilterCity();
    if (G_FormMode !== 'view' && filterCity > 0) G_SelectedCities[filterCity] = true;
    renderCityChecks($('#txtCitySearch').val());
}

function openNewRegistration() {
    checkRight('New').then(function (ok) {
        if (!ok) return;
        if (!G_AllowNew) {
            toastr.warning(TITLE_BRANCH_NEW);
            return;
        }
        if (selectedFilterCity() <= 0) {
            toastr.warning('Please select City first.');
            $('#ddlFilterCity').focus();
            return;
        }
        G_EditCode = 0;
        clearFormFields();
        G_SelectedCities[selectedFilterCity()] = true;
        renderCityChecks('');
        $('#formModalTitle').text('Add Transporter Registration');
        $('#btnSaveText').text('Save Registration');
        showRegistrationForm();
        setFormMode('new');
        setTimeout(function () { $('#txtTransporterSearch').focus(); }, 140);
    });
}

function loadRegistrationForModal(code, onRows) {
    clearFormFields();
    TransporterRegistrationService.GetTransporterRegistrationByCode(code).then(function (response) {
        var rows = normalizeList(response);
        if (!rows.length) {
            toastr.error('Failed to load Transporter Registration data.');
            return;
        }
        onRows(rows);
    }).catch(function () {
        toastr.error('Error loading Transporter Registration. Please try again.');
    });
}

function EditRegistration(code) {
    var editCode = toInt(code);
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
        G_FormMode = 'edit';
        loadRegistrationForModal(editCode, function (rows) {
            fillFormFromRows(rows);
            $('#formModalTitle').text('Edit Transporter Registration');
            $('#btnSaveText').text('Update Registration');
            showRegistrationForm();
            setFormMode('edit');
        });
    });
}

function ViewRegistration(code) {
    var viewCode = toInt(code);
    if (viewCode <= 0) {
        toastr.error('Invalid record. Refresh the list and try again.');
        return;
    }
    checkRight('View').then(function (ok) {
        if (!ok) return;
        loadRegistrationForModal(viewCode, function (rows) {
            G_EditCode = 0;
            G_FormMode = 'view';
            fillFormFromRows(rows);
            $('#formModalTitle').text('View Transporter Registration');
            showRegistrationForm();
            setFormMode('view');
        });
    });
}

function closeForm() {
    $('#registrationDialogBackdrop').removeClass('show');
    clearFormFields();
    setFormMode('edit');
    G_EditCode = 0;
}

function validateForm() {
    var transporterCode = toInt($('#ddlTransporter').val());
    var nature = ($('#ddlAccountNature').val() || '').trim();
    var cities = selectedCityCodes();
    var phoneNo = ($('#txtPhoneNo').val() || '').trim();
    $('#err_Transporter, #err_AccountNature, #err_City, #err_PhoneNo').hide();
    $('#ddlTransporter, #ddlAccountNature, #txtPhoneNo').removeClass('im-input-error');
    if (transporterCode <= 0) {
        $('#err_Transporter').show();
        $('#ddlTransporter').addClass('im-input-error');
        return false;
    }
    if (!nature) {
        $('#err_AccountNature').show();
        $('#ddlAccountNature').addClass('im-input-error');
        return false;
    }
    if (!cities.length) {
        $('#err_City').show();
        return false;
    }
    if (!isValidPhoneNo(phoneNo)) {
        $('#err_PhoneNo').show();
        $('#txtPhoneNo').addClass('im-input-error');
        $('#txtPhoneNo').focus();
        return false;
    }
    return true;
}

function saveRegistration() {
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
        var accountCode = toInt($('#ddlTransporter').val());
        var nature = ($('#ddlAccountNature').val() || '').trim();
        var phoneNo = sanitizePhoneNo($('#txtPhoneNo').val());
        $('#txtPhoneNo').val(phoneNo);
        var payload = selectedCityCodes().map(function (cityCode) {
            return {
                Code: accountCode,
                AccountMaster_Code: accountCode,
                AccountNature: nature,
                PhoneNo: phoneNo,
                CityMaster_Code: cityCode
            };
        });
        $('#btnSaveRegistration').prop('disabled', true);
        TransporterRegistrationService.SaveTransporterRegistration(payload).then(function (response) {
            if (isApiStatusYes(response)) {
                toastr.success(getApiMessage(response, 'Saved successfully.'));
                closeForm();
                loadRegistrationList();
            } else {
                toastr.warning(getApiMessage(response, 'Save failed.'));
            }
        }).catch(function (err) {
            toastr.error(formatAjaxError(err, 'Error while saving.'));
        }).finally(function () {
            G_SaveInProgress = false;
            $('#btnSaveRegistration').prop('disabled', false);
        });
    });
}

function ConfirmDeleteRegistration(code, cityCode) {
    checkRight('Delete').then(function (ok) {
        if (!ok) return;
        G_DeleteCode = toInt(code);
        G_DeleteCityCode = toInt(cityCode) || selectedFilterCity();
        if (G_DeleteCode <= 0) {
            toastr.error('Invalid record. Refresh the list and try again.');
            return;
        }
        $('#reasonForDeleteInput').val('');
        $('#deleteConfirmText').text(G_DeleteCityCode > 0
            ? 'This will remove the transporter registration for the selected city.'
            : 'This will remove all city registrations for the selected transporter.');
        $('#deleteConfirmBackdrop').addClass('show');
        setTimeout(function () { $('#reasonForDeleteInput').focus(); }, 150);
    });
}

function closeDeleteModal() {
    $('#deleteConfirmBackdrop').removeClass('show');
    G_DeleteCode = 0;
    G_DeleteCityCode = 0;
}

function DoDeleteRegistration() {
    checkRight('Delete').then(function (ok) {
        if (!ok) return;
        var reasonForDelete = ($('#reasonForDeleteInput').val() || '').trim();
        if (!reasonForDelete) {
            toastr.warning('Please Provide a Reason For Delete.');
            $('#reasonForDeleteInput').focus();
            return;
        }
        if (!G_DeleteCode || toInt(G_DeleteCode) <= 0) {
            toastr.error('Invalid Transporter code. Please close and try delete again.');
            return;
        }
        TransporterRegistrationService.DeleteTransporterRegistration(G_DeleteCode, reasonForDelete, G_DeleteCityCode).then(function (response) {
            $('#deleteConfirmBackdrop').removeClass('show');
            if (response && (response.Status === 'Y' || response.Status === 'SUCCESS' || response.status === 'Y')) {
                G_DeleteCode = 0;
                G_DeleteCityCode = 0;
                loadRegistrationList();
                toastr.success(response.Msg || response.msg || 'The registration has been removed.');
            } else {
                toastr.error((response && (response.Msg || response.msg)) || 'Failed to delete Transporter Registration.');
            }
        }).catch(function (err) {
            toastr.error(formatAjaxError(err, 'Failed to delete Transporter Registration.'));
            $('#deleteConfirmBackdrop').removeClass('show');
        });
    });
}

function onTransporterChange() {
    var code = toInt($('#ddlTransporter').val());
    $('#err_Transporter').hide();
    $('#ddlTransporter').removeClass('im-input-error');
    if (code <= 0 || G_FormMode === 'view') return;
    TransporterRegistrationService.GetTransporterRegistrationByCode(code).then(function (response) {
        var rows = normalizeList(response);
        if (!rows.length) return;
        fillNatureDropdown(getAccountNature(rows[0]) || $('#ddlAccountNature').val());
        $('#txtPhoneNo').val(sanitizePhoneNo(getPhoneNo(rows[0])));
        rows.forEach(function (row) {
            var cityCode = getCityCode(row);
            if (cityCode > 0) G_SelectedCities[cityCode] = true;
        });
        var filterCity = selectedFilterCity();
        if (filterCity > 0) G_SelectedCities[filterCity] = true;
        renderCityChecks($('#txtCitySearch').val());
    }).catch(function () { /* keep current selection */ });
}

$(document).ready(function () {
    BizSolHelperFunction.setHeadingFromQueryParam('#ERPHeading', 'ModuleDesp');
    $('#btnNewRegistration').on('click', openNewRegistration);
    $('#btnLoadRegistration').on('click', function () {
        if (selectedFilterCity() <= 0 && selectedFilterTransporter() <= 0) {
            toastr.warning('Please select City or Transporter.');
            return;
        }
        loadRegistrationList();
    });
    $('#btnResetFilter').on('click', function () {
        $('#ddlFilterCity').val('');
        $('#ddlFilterTransporter').val('');
        loadRegistrationList();
    });
    $('#ddlFilterCity').on('change', function () {
        if (selectedFilterCity() > 0) loadRegistrationList();
    });
    $('#ddlFilterTransporter').on('change', function () {
        if (selectedFilterCity() > 0 || selectedFilterTransporter() > 0) loadRegistrationList();
    });
    $('#txtTransporterSearch').on('input', function () {
        fillTransporterDropdown($('#ddlTransporter').val(), this.value);
    });
    $('#txtCitySearch').on('input', function () {
        renderCityChecks(this.value);
    });
    $('#cityCheckList').on('change', '.chk-city', function () {
        var code = toInt(this.value);
        if (this.checked) G_SelectedCities[code] = true;
        else delete G_SelectedCities[code];
        $('#err_City').hide();
    });
    $('#ddlTransporter').on('change', onTransporterChange);
    $('#ddlAccountNature').on('change', function () {
        $('#err_AccountNature').hide();
        $('#ddlAccountNature').removeClass('im-input-error');
    });
    $('#txtPhoneNo').on('input', function () {
        var cleaned = sanitizePhoneNo(this.value);
        if (this.value !== cleaned) this.value = cleaned;
        $('#err_PhoneNo').hide();
        $('#txtPhoneNo').removeClass('im-input-error');
    });
    $('#btnModalClose, #btnCancelRegistration').on('click', closeForm);
    $('#btnSaveRegistration').on('click', saveRegistration);
    $('#btnCancelDelete').on('click', closeDeleteModal);
    Promise.all([loadBranchPermissions(), loadLookups()]).then(function () {
        applyActionRightsToUI();
        applyQueryCityFilter();
        return loadRegistrationList();
    });
});

window.openNewRegistration = openNewRegistration;
window.ViewRegistration = ViewRegistration;
window.EditRegistration = EditRegistration;
window.ConfirmDeleteRegistration = ConfirmDeleteRegistration;
window.saveRegistration = saveRegistration;
window.DoDeleteRegistration = DoDeleteRegistration;
