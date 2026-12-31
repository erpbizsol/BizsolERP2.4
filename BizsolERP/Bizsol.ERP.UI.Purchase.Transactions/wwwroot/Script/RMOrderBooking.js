import { RMOrderBookingService } from '../../Bizsol.WebERP.UI.Shared/js/JSServices/RMOrderBookingService.js';
import { MenuService } from '../../Bizsol.WebERP.UI.Shared/js/JSServices/MenuServices.js';
import { BizSolHelperFunction } from '../../Bizsol.WebERP.UI.Shared/js/HelperFunction.js';

var G_Booking = _blankBooking();
var G_Lines = [];
var G_Allocations = [];
var G_Changes = [];
var G_Priorities = [];
var G_Items = [];
var G_Grades = [];
var G_Widths = [];
var G_Thicknesses = [];
var G_Plants = [];
var G_BookingList = [];
var G_Page = { booking: 1, allocation: 1, change: 1, status: 1 };
var G_PageSize = 10;
var G_Search = '';
var G_ViewMode = 'booking';
var G_FormMode = 'New';
var G_AllocationRendering = false;

function CheckRight(optionName) {
    var moduleName = ($('#ERPHeading').text() || 'RM Order Booking').trim();
    var finYear = BizSolHelperFunction.getFinancialYear();
    return MenuService.CheckModuleOptionRight(moduleName, optionName, 'Y', finYear);
}

function _withRight(optionName, action) {
    CheckRight(optionName).then(function (respCheck) {
        if (respCheck && String(respCheck.CheckModuleOptionRight || '').toUpperCase() === 'N') {
            toastr.error(respCheck.Msg || 'You do not have this right.');
            return;
        }
        action();
    }).catch(function () {
        toastr.error('Could not check the right.');
    });
}

function _blankBooking() {
    return {
        code: 0,
        number: '',
        date: _isoDate(new Date()),
        finYear: '',
        remarks: '',
        submitted: 'N'
    };
}

function _blankLine() {
    return {
        Code: 0,
        ItemMaster_Code: 0,
        ItemName: '',
        ItemParameterValueMaster_Code_Width: 0,
        ItemParameterValueMaster_Code_Thickness: 0,
        ItemParameterValueMaster_Code_Grade: 0,
        QtyMT: '',
        AccountMaster_Code: 0,
        Plant: '',
        Priority: '',
        MaterialRequiredFor: '',
        Status: 'Pending',
        AllocateQty: 0
    };
}

$(document).ready(function () {
    var urlParams = typeof getUrlVars === 'function' ? getUrlVars() : BizSolHelperFunction.getUrlVars();
    var menuValue = decodeURI(urlParams['menu'] || '');
    if (menuValue && menuValue !== 'undefined') $('#ERPHeading').text(menuValue);
    else $('#ERPHeading').text('RM Order Booking');

    var today = new Date();
    var firstOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    $('#lstTxtFromDate').val(_isoDate(firstOfMonth));
    $('#lstTxtToDate').val(_isoDate(today));

    $(document).on('change', '#txtSailBookingDate', function () {
        G_Booking.date = $(this).val() || G_Booking.date;
    });

    $(document).on('click', '.sail-tab', function () {
        _captureVisibleLines();
        _captureVisibleLinks();
        $('.sail-tab').removeClass('is-active');
        $(this).addClass('is-active');
        var tab = $(this).data('sail-tab');
        $('#sailTabBooking').toggle(tab === 'booking');
        $('#sailTabChange').toggle(tab === 'change');
        $('#sailTabStatus').toggle(tab === 'status');
        _renderAll();
    });

    $(document).on('click', '[data-sail-page]', function () {
        var key = $(this).data('sail-key');
        var page = parseInt($(this).data('sail-page'), 10) || 1;
        _captureVisibleLines();
        _captureVisibleLinks();
        G_Page[key] = page;
        _renderAll();
    });

    $(document).on('change', '.sail-page-size', function () {
        _captureVisibleLines();
        _captureVisibleLinks();
        G_PageSize = parseInt($(this).val(), 10) || 10;
        G_Page.booking = 1;
        G_Page.allocation = 1;
        G_Page.change = 1;
        G_Page.status = 1;
        _renderAll();
    });

    $(document).on('select2:select', '.sail-link', function () {
        _onAllocationLinkChosen($(this));
    });

    $(document).on('change', '.sail-link', function () {
        if (G_AllocationRendering) return;
        if ($(this).hasClass('select2-hidden-accessible')) return;
        _onAllocationLinkChosen($(this));
    });

    $(document).on('select2:select', '.sail-alloc-pick', function () {
        _applyAllocationPick($(this));
    });

    $(document).on('change', '.sail-alloc-pick', function () {
        if (G_AllocationRendering) return;
        if ($(this).hasClass('select2-hidden-accessible')) return;
        _applyAllocationPick($(this));
    });

    $(document).on('input', '.sail-alloc-input', function () {
        _applyAllocationRow($(this).closest('tr'), false, $(this).hasClass('sail-mp'));
    });

    $(document).on('change', '.sail-alloc-input', function () {
        _applyAllocationRow($(this).closest('tr'), false, $(this).hasClass('sail-mp'));
    });

    $(document).on('change', '#tblRMOrderBooking .sail-qty', function () {
        _captureVisibleLines();
        if (_capAllocationTotals(true) && G_Booking.code) _saveAllocations(false, false);
        _renderAllocation();
    });

    $('#divSailForm, #divSailList, .modal').find('input, textarea, select').attr('autocomplete', 'off');

    Promise.all([
        RMOrderBookingService.GetPriorityList(),
        RMOrderBookingService.GetItemList(),
        RMOrderBookingService.GetGradeList(),
        RMOrderBookingService.GetWidthList(),
        RMOrderBookingService.GetThicknessList(),
        RMOrderBookingService.GetPlantList()
    ]).then(function (result) {
        G_Priorities = _toList(result[0]);
        G_Items = _toList(result[1]);
        G_Grades = _toList(result[2]);
        G_Widths = _toList(result[3]);
        G_Thicknesses = _toList(result[4]);
        G_Plants = _toList(result[5]);
        _fillLookups();
        window.ShowSailListGrid();
    }).catch(function () {
        G_Priorities = [];
        window.ShowSailListGrid();
    });

    window.addEventListener('resize', _syncFloatBar);
});

function _syncFloatBar() {
    var bar = document.getElementById('sailFloatBar');
    if (!bar) return;
    if (window.innerWidth <= 768) {
        bar.style.marginLeft = '0';
        return;
    }
    var sidebar = document.getElementById('modern-sidebar');
    bar.style.marginLeft = (sidebar && sidebar.classList.contains('collapsed')) ? '70px' : '280px';
}

function _excelText(value) {
    var text = String(value == null ? '' : value).trim();
    if (!text) return '';
    var amount = parseFloat(text.replace(/,/g, ''));
    if (!isNaN(amount) && /^-?\d+(\.\d+)?$/.test(text)) return String(amount);
    return text;
}

window.DownloadRMOrderBookingExcel = function (code, bookingNumber) {
    if (!code) return;
    if (typeof XLSX === 'undefined') {
        toastr.error('Excel reader is not loaded.');
        return;
    }
    if (typeof Showloader === 'function') Showloader();
    RMOrderBookingService.GetExcelData(code).then(function (data) {
        if (typeof HideLoader === 'function') HideLoader();
        var rows = _toList(data).map(function (row) {
            return {
                Item: row.Item || row.item || '',
                Width: _excelText(row.Width || row.width),
                Thickness: _excelText(row.Thickness || row.thickness),
                Grade: row.Grade || row.grade || '',
                Plant: row.Plant || row.plant || '',
                Qty: _num(row.Qty != null ? row.Qty : row.qty),
                AllocatedQty: _num(row.AllocatedQty != null ? row.AllocatedQty : row.allocatedQty),
                Balance: _num(row.Balance != null ? row.Balance : row.balance)
            };
        });
        if (!rows.length) {
            toastr.warning('This booking has no lines to download.');
            return;
        }
        var sheet = XLSX.utils.json_to_sheet(rows);
        var book = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(book, sheet, 'Booking');
        var fileName = String(bookingNumber || ('RMOrderBooking-' + code)).replace(/[\\/:*?"<>|]/g, '-') + '.xlsx';
        XLSX.writeFile(book, fileName);
    }).catch(function () {
        if (typeof HideLoader === 'function') HideLoader();
        toastr.error('Excel download failed.');
    });
};

window.ShowSailListGrid = function () {
    var fromDate = $('#lstTxtFromDate').val();
    var toDate = $('#lstTxtToDate').val();
    if (!fromDate || !toDate) {
        toastr.warning('Please select From Date and To Date.');
        return;
    }
    if (new Date(fromDate) > new Date(toDate)) {
        toastr.warning('From Date cannot be greater than To Date.');
        return;
    }
    RMOrderBookingService.GetRMOrderBookingList(fromDate, toDate).then(function (data) {
        G_BookingList = _toList(data);
        _updateStatChips(G_BookingList);
        if (!G_BookingList.length) {
            $('#tblSailListHeader').html('');
            $('#tblSailListBody').html('<tr><td colspan="8" class="text-center text-muted py-4"><i class="fa fa-inbox fa-2x d-block mb-2 text-muted"></i>No records found for the selected period.</td></tr>');
            $('#paginator-tblSailList').html('');
            return;
        }
        var displayData = G_BookingList.map(function (item) {
            var code = item.Code || item.code || 0;
            var number = item['Booking No'] || item.BookingNumber || item.bookingNumber || '';
            return Object.assign({}, item, {
                Action: '<button class="btn btn-info icon-height mb-1" title="View" onclick="OpenSailForm(\'View\',' + code + ')"><i class="fa fa-eye"></i></button>'
                    + '<button class="btn btn-warning icon-height mb-1 ms-1" title="Edit" onclick="OpenSailForm(\'Edit\',' + code + ')"><i class="fa fa-edit"></i></button>'
                    + '<button class="btn icon-height mb-1 ms-1" title="Allocation" onclick="OpenSailAllocation(' + code + ')" style="background:#7c3aed;color:#fff;border:none;"><i class="fa fa-share-alt"></i></button>'
                    + '<button class="btn btn-danger icon-height mb-1 ms-1" title="Delete" onclick="InitDeleteRMOrderBooking(' + code + ',\'' + String(number).replace(/'/g, '') + '\')"><i class="fa fa-trash"></i></button>'
                    + '<button class="btn btn-success icon-height mb-1 ms-1" title="Excel" onclick="DownloadRMOrderBookingExcel(' + code + ',\'' + String(number).replace(/'/g, '') + '\')"><i class="fa fa-file-excel"></i></button>'
            });
        });
        if (typeof BizsolCustomFilterGrid !== 'undefined' && BizsolCustomFilterGrid.CreateDataTable) {
            BizsolCustomFilterGrid.CreateDataTable(
                'tblSailListHeader',
                'tblSailListBody',
                displayData,
                false,
                [],
                ['Booking No', 'FinYear'],
                ['Total Booking Qty', 'Allocate Qty MT', 'Balance'],
                ['Booking Date'],
                [],
                ['Code'],
                { 'Total Booking Qty': 'right', 'Allocate Qty MT': 'right', 'Balance': 'right' },
                true,
                ['Total Booking Qty', 'Allocate Qty MT', 'Balance'],
                { 'Total Booking Qty': 3, 'Allocate Qty MT': 3, 'Balance': 3 },
                null,
                'Search...'
            );
        }
    }).catch(function () {
        toastr.error('Error loading SAIL booking list.');
    });
};

function _updateStatChips(list) {
    var rows = list || [];
    $('#statTotalSail').text(rows.length > 0 ? String(rows.length) : '—');
}

function _applyView() {
    var allocation = G_ViewMode === 'allocation';
    var viewOnly = G_FormMode === 'View';
    $('#sailBookingFields').toggle(!allocation);
    $('#sailTabs').toggle(!allocation);
    $('#sailBookingCard').toggle(!allocation);
    $('#sailAllocationCard').toggle(allocation);
    if (allocation) {
        $('#sailTabBooking, #sailTabChange, #sailTabStatus').hide();
    }
    $('#btnSailSave').toggle(!viewOnly);
}

window.OpenSailForm = function (mode, code) {
    var optionName = mode === 'View' ? 'View' : (mode === 'Edit' ? 'Edit' : 'New');
    _withRight(optionName, function () {
        _openBookingForm(mode, code);
    });
};

function _openBookingForm(mode, code) {
    G_FormMode = mode === 'View' ? 'View' : (mode === 'Edit' ? 'Edit' : 'New');
    G_ViewMode = 'booking';
    G_Booking = _blankBooking();
    G_Lines = [_blankLine()];
    G_Allocations = [];
    G_Changes = [];
    $('#divSailList').hide();
    _openFormShell();
    $('.sail-tab').removeClass('is-active');
    $('.sail-tab[data-sail-tab="booking"]').addClass('is-active');
    $('#sailTabBooking').show();
    $('#sailTabChange, #sailTabStatus').hide();
    _applyView();
    _syncFloatBar();
    if ((mode === 'Edit' || mode === 'View') && code) {
        $('#floatSailNo').text('Loading…');
        if (mode === 'View') {
            $('#floatModeBadge').text('VIEW').removeClass('bg-success bg-warning text-dark').addClass('bg-info');
        } else {
            $('#floatModeBadge').text('EDIT').removeClass('bg-success bg-info').addClass('bg-warning text-dark');
        }
        _loadBooking(code);
    } else {
        $('#floatSailNo').text('New Booking');
        $('#floatModeBadge').text('NEW').removeClass('bg-warning text-dark').addClass('bg-success');
        G_Booking.number = '';
        G_Booking.date = _isoDate(new Date());
        _paintHeader();
        _renderAll();
    }
};

window.OpenSailAllocation = function (code) {
    _withRight('Allocation', function () {
        _openAllocation(code);
    });
};

function _openAllocation(code) {
    G_FormMode = 'Allocation';
    G_ViewMode = 'allocation';
    G_Booking = _blankBooking();
    G_Lines = [];
    G_Allocations = [];
    G_Changes = [];
    $('#divSailList').hide();
    _openFormShell();
    $('#floatSailNo').text('Loading…');
    $('#floatModeBadge').text('ALLOCATION').removeClass('bg-success bg-warning text-dark').addClass('bg-primary');
    _applyView();
    _syncFloatBar();
    _loadBooking(code);
};

function _openFormShell() {
    $('#divSailForm').addClass('sail-form-open').show();
    $('#modern-content').addClass('sail-no-page-scroll');
    $('#sailFloatBar').css('display', 'flex');
}

window.CloseSailForm = function () {
    $('#divSailForm').removeClass('sail-form-open').hide();
    $('#modern-content').removeClass('sail-no-page-scroll');
    $('#sailFloatBar').hide();
    $('#divSailList').show();
    window.ShowSailListGrid();
};

window.InitDeleteRMOrderBooking = function (code, number) {
    _withRight('Delete', function () {
        G_Booking.code = code;
        $('#txtSailDeleteReason').val('');
        $('#lblSailDeleteNo').text(number || '');
        _sailModal('dvSailDeleteModal', 'show');
        setTimeout(function () { $('#txtSailDeleteReason').trigger('focus'); }, 300);
    });
};

function _toList(res) {
    if (!res) return [];
    if (Array.isArray(res)) {
        if (res.length && Array.isArray(res[0]) && typeof res[0][0] === 'object') return res[0];
        return res;
    }
    if (Array.isArray(res.Table)) return res.Table;
    if (Array.isArray(res.table)) return res.table;
    return [];
}

function _isoDate(d) {
    if (!d) return '';
    if (typeof d === 'string') return d.length >= 10 ? d.substring(0, 10) : d;
    var mm = String(d.getMonth() + 1).padStart(2, '0');
    var dd = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + mm + '-' + dd;
}

function _num(value) {
    var parsed = parseFloat(String(value == null ? '' : value).replace(/,/g, '').trim());
    return isNaN(parsed) ? 0 : parsed;
}

function _fmt(value) {
    return _num(value).toLocaleString('en-IN', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
}

function _esc(value) {
    return String(value == null ? '' : value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function _pick(row, names) {
    for (var i = 0; i < names.length; i++) {
        if (row && row[names[i]] != null && row[names[i]] !== '') return row[names[i]];
    }
    return '';
}

function _output(res) {
    var row = res;
    if (Array.isArray(res)) row = res[0] || {};
    return {
        status: String((row && (row.Status != null ? row.Status : row.status)) || '').trim().toUpperCase(),
        msg: (row && (row.Msg || row.msg)) || '',
        code: parseInt((row && (row.Code != null ? row.Code : row.code)) || 0, 10) || 0
    };
}

function _sailModal(id, action) {
    var el = document.getElementById(id);
    if (!el) return;
    if (window.bootstrap && window.bootstrap.Modal) {
        var modal = action === 'show' ? bootstrap.Modal.getOrCreateInstance(el) : bootstrap.Modal.getInstance(el);
        if (modal) modal[action]();
    } else {
        $(el).modal(action);
    }
}

function _fillLookups() {
    var itemHtml = '';
    G_Items.forEach(function (item) {
        var name = item.ItemName || item.Desp || item.itemName || '';
        if (name) itemHtml += '<option value="' + _esc(name) + '"></option>';
    });
    $('#sailItemList').html(itemHtml);
    $('#ddlSailChangeThickness').html(_paramOptions(G_Thicknesses, 0));
    $('#ddlSailChangeWidth').html(_paramOptions(G_Widths, 0));
    $('#ddlSailChangeGrade').html(_paramOptions(G_Grades, 0));
}

function _paramLabel(item) {
    if (!item) return '';
    var numeric = item.NumericValue != null ? item.NumericValue : item.numericValue;
    if (numeric !== undefined && numeric !== null && String(numeric).trim() !== '') {
        var amount = parseFloat(String(numeric).replace(/,/g, ''));
        if (!isNaN(amount) && amount !== 0) return String(amount);
    }
    return item.Desp || item.desp || '';
}

function _paramOptions(list, selected) {
    var selectedCode = parseInt(selected || 0, 10) || 0;
    var html = '<option value="0">Select</option>';
    (list || []).forEach(function (item) {
        var code = parseInt(item.Code || item.code || 0, 10) || 0;
        var name = _paramLabel(item);
        if (!code) return;
        html += '<option value="' + code + '"' + (code === selectedCode ? ' selected' : '') + '>' + _esc(name) + '</option>';
    });
    return html;
}

function _paramName(list, code) {
    var selectedCode = parseInt(code || 0, 10) || 0;
    if (!selectedCode) return '';
    var found = (list || []).find(function (item) {
        return (parseInt(item.Code || item.code || 0, 10) || 0) === selectedCode;
    });
    return found ? _paramLabel(found) : '';
}

function _textKey(text) {
    return String(text || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function _itemKey(text) {
    var key = _textKey(text);
    if (key.length > 3 && key.charAt(key.length - 1) === 's') key = key.substring(0, key.length - 1);
    return key;
}

function _measureKey(text) {
    var raw = String(text || '').replace(/,/g, '').trim();
    if (!/^-?\d+(\.\d+)?(\s*[a-z]{1,8})?$/i.test(raw)) return '';
    var n = parseFloat(raw);
    if (isNaN(n)) return '';
    return String(Math.round(n * 1000) / 1000);
}

function _paramCode(list, text) {
    var key = String(text || '').trim().toLowerCase();
    if (!key) return 0;
    var loose = _textKey(text);
    var measure = _measureKey(text);
    var found = (list || []).find(function (item) {
        var desp = String(item.Desp || item.desp || '').trim();
        var label = _paramLabel(item);
        if (desp.toLowerCase() === key || String(label).toLowerCase() === key) return true;
        if (loose && (_textKey(desp) === loose || _textKey(label) === loose)) return true;
        if (measure && (_measureKey(desp) === measure || _measureKey(label) === measure)) return true;
        return false;
    });
    return found ? (parseInt(found.Code || found.code || 0, 10) || 0) : 0;
}

function _itemCode(name) {
    var key = _itemKey(name);
    if (!key) return 0;
    var found = G_Items.find(function (item) {
        return _itemKey(item.ItemName || item.Desp || item.itemName || '') === key;
    });
    return found ? (parseInt(found.Code || found.code || 0, 10) || 0) : 0;
}

function _itemOptions(selectedCode, selectedName) {
    var selected = parseInt(selectedCode || 0, 10) || 0;
    var nameKey = String(selectedName || '').trim().toLowerCase();
    var html = '<option value="0">Select</option>';
    var matched = false;
    (G_Items || []).forEach(function (item) {
        var code = parseInt(item.Code || item.code || 0, 10) || 0;
        var name = item.ItemName || item.Desp || item.itemName || '';
        if (!code || !name) return;
        var isSelected = (selected && code === selected) || (!selected && nameKey && name.trim().toLowerCase() === nameKey);
        if (isSelected) matched = true;
        html += '<option value="' + code + '"' + (isSelected ? ' selected' : '') + '>' + _esc(name) + '</option>';
    });
    if (!matched && nameKey) {
        html += '<option value="' + selected + '" selected>' + _esc(selectedName) + '</option>';
    }
    return html;
}

function _priorityOptions(selected) {
    var html = '<option value="">Select</option>';
    var selectedText = String(selected || '');
    G_Priorities.forEach(function (priority) {
        var value = String(priority.Value || priority.value || '');
        var description = String(priority.Description || priority.description || '');
        var optionValue = value || description;
        if (!optionValue) return;
        html += '<option value="' + _esc(optionValue) + '"' + (optionValue === selectedText ? ' selected' : '') + '>' + _esc(value || description) + '</option>';
    });
    return html;
}

function _plantName(code) {
    var selectedCode = parseInt(code || 0, 10) || 0;
    if (!selectedCode) return '';
    var found = (G_Plants || []).find(function (plant) {
        return (parseInt(plant.Code || plant.code || 0, 10) || 0) === selectedCode;
    });
    return found ? String(found.Desp || found.desp || found.AccountDesp || '').trim() : '';
}

function _plantOptions(selectedCode, selectedName) {
    var selected = parseInt(selectedCode || 0, 10) || 0;
    var nameKey = String(selectedName || '').trim().toLowerCase();
    var html = '<option value="0">Select</option>';
    var matched = false;
    (G_Plants || []).forEach(function (plant) {
        var code = parseInt(plant.Code || plant.code || 0, 10) || 0;
        var name = String(plant.Desp || plant.desp || plant.AccountDesp || '').trim();
        if (!code || !name) return;
        var isSelected = (selected && code === selected) || (!selected && nameKey && name.toLowerCase() === nameKey);
        if (isSelected) matched = true;
        html += '<option value="' + code + '"' + (isSelected ? ' selected' : '') + '>' + _esc(name) + '</option>';
    });
    if (!matched && (selected || nameKey)) html += '<option value="' + selected + '" selected>' + _esc(selectedName || _plantName(selected) || 'Plant') + '</option>';
    return html;
}

function _fillBookingDropdown() {
    var html = '<option value="">Select booking</option>';
    G_BookingList.forEach(function (row) {
        var code = parseInt(row.Code || row.code || 0, 10) || 0;
        var number = row['Booking No'] || row.BookingNumber || row.bookingNumber || ('Booking ' + code);
        html += '<option value="' + code + '">' + _esc(number) + '</option>';
    });
    $('#ddlRMOrderBooking').html(html);
    if (G_Booking.code) $('#ddlRMOrderBooking').val(String(G_Booking.code));
}

function _paintHeader() {
    var submitted = G_Booking.submitted === 'Y';
    var numberText = G_Booking.number ? (' · ' + G_Booking.number) : '';
    $('#lblSailSubtitle').text('Monthly booking against SAIL · allocation imported from the portal' + numberText);
    $('#lblSailChangeFor').text('New change for booking ' + (G_Booking.number || ''));
    $('#floatSailNo').text(G_Booking.number || (G_ViewMode === 'allocation' ? 'Allocation' : 'New Booking'));
    if ($('#txtSailBookingNo').val() !== (G_Booking.number || '')) $('#txtSailBookingNo').val(G_Booking.number || '');
    if (($('#txtSailBookingDate').val() || '') !== (G_Booking.date || '')) $('#txtSailBookingDate').val(G_Booking.date || '');
    var viewOnly = G_FormMode === 'View';
    $('#txtSailBookingDate').prop('readonly', submitted || viewOnly);
    $('#btnSailSave').html('<i class="fa-solid fa-floppy-disk"></i> Save');
    $('#btnSailAddLine').toggle(!viewOnly && G_ViewMode !== 'allocation');
    if (viewOnly) {
        $('#floatModeBadge').text('VIEW').removeClass('bg-success bg-warning text-dark').addClass('bg-info');
    } else if (G_ViewMode === 'allocation') {
        $('#floatModeBadge').text('ALLOCATION').removeClass('bg-success bg-warning text-dark bg-info').addClass('bg-primary');
    }
    _applyView();
}

function _matches(parts) {
    if (!G_Search) return true;
    return parts.join(' ').toLowerCase().indexOf(G_Search) >= 0;
}

function _captureVisibleLines() {
    $('#tblRMOrderBooking tbody tr.sail-line').each(function () {
        var index = parseInt($(this).attr('data-index'), 10);
        if (!G_Lines[index]) return;
        var $item = $(this).find('.sail-item');
        var itemCode = parseInt($item.val() || '0', 10) || 0;
        var itemName = ($item.find('option:selected').text() || '').trim();
        if (!itemCode || itemName === 'Select') itemName = '';
        G_Lines[index].ItemName = itemName;
        G_Lines[index].ItemMaster_Code = itemCode || _itemCode(itemName);
        G_Lines[index].ItemParameterValueMaster_Code_Thickness = parseInt($(this).find('.sail-thickness').val() || '0', 10) || 0;
        G_Lines[index].ItemParameterValueMaster_Code_Width = parseInt($(this).find('.sail-width').val() || '0', 10) || 0;
        G_Lines[index].ItemParameterValueMaster_Code_Grade = parseInt($(this).find('.sail-grade').val() || '0', 10) || 0;
        G_Lines[index].QtyMT = $(this).find('.sail-qty').val();
        var plantCode = parseInt($(this).find('.sail-line-plant').val() || '0', 10) || 0;
        var plantName = ($(this).find('.sail-line-plant option:selected').text() || '').trim();
        if (!plantCode || plantName === 'Select') plantName = '';
        G_Lines[index].AccountMaster_Code = plantCode;
        G_Lines[index].Plant = plantName || _plantName(plantCode);
        G_Lines[index].Priority = $(this).find('.sail-priority').val() || '';
        G_Lines[index].MaterialRequiredFor = $(this).find('.sail-for').val() || '';
    });
}

function _clearSearchable($root) {
    $root.find('select.sail-search').each(function () {
        if ($(this).hasClass('select2-hidden-accessible')) $(this).select2('destroy');
    });
}

function _bindSearchable($root) {
    if (!$.fn.select2) return;
    $root.find('select.sail-search').each(function () {
        var $ddl = $(this);
        if ($ddl.hasClass('select2-hidden-accessible')) $ddl.select2('destroy');
        var $modal = $ddl.closest('.modal');
        $ddl.select2({
            width: '100%',
            dropdownParent: $modal.length ? $modal : $(document.body),
            minimumResultsForSearch: 0
        });
    });
    $root.find('.select2-search__field').attr('autocomplete', 'off');
}

function _onAllocationLinkChosen($el) {
    _applyAllocationRow($el.closest('tr'), false);
    if (G_Booking.code) _saveAllocations(false, false);
}

function _captureVisibleLinks() {
    $('#tblSailAllocation tbody tr').each(function () {
        _applyAllocationRow($(this), false);
    });
}

function _paintAllocationTotals() {
    var finalQty = 0;
    var finalPc = 0;
    var allocated = 0;
    var allocatedPc = 0;
    var balance = 0;
    G_Allocations.forEach(function (row) {
        finalQty += _num(row.QtyMT);
        finalPc += parseInt(row.QtyPC || 0, 10) || 0;
        allocated += _num(row.AllocateQty);
        allocatedPc += parseInt(row.AllocateQtyPC || 0, 10) || 0;
        balance += _num(row.QtyMT) - _num(row.AllocateQty);
    });
    $('#lblSailFinalTotal').text(_fmt(finalQty));
    $('#lblSailQtyPcTotal').text(String(finalPc));
    $('#lblSailAllocatedTotal').text(_fmt(allocated));
    $('#lblSailAllocatedPcTotal').text(String(allocatedPc));
    $('#lblSailBalanceTotal').text(_fmt(balance));
}

function _allocationBelongs(row, line, lineIndex) {
    if (row.LineIndex != null && row.LineIndex >= 0) return row.LineIndex === lineIndex;
    if (line && line.Code && row.RMOrderBookingTransaction_Code && row.RMOrderBookingTransaction_Code === line.Code) return true;
    if ((parseInt(row.RMOrderBookingTransaction_Code || 0, 10) || 0) > 0) return false;
    var matches = [];
    G_Lines.forEach(function (candidate, index) {
        if (_rowMatchesLine(row, candidate)) matches.push(index);
    });
    return matches.length === 1 && matches[0] === lineIndex;
}

function _plantForAllocation(row) {
    var linked = _lineForAllocation(row);
    if (linked && linked.Plant) return linked.Plant;
    if (row && row.Plant) return row.Plant;
    var matches = [];
    G_Lines.forEach(function (line, index) {
        if (_allocationBelongs(row, line, index) || _rowMatchesLine(row, line)) matches.push(index);
    });
    if (matches.length === 1) return G_Lines[matches[0]].Plant || '';
    return '';
}

function _remainingQtyForLine(lineIndex, exceptRow) {
    var line = G_Lines[lineIndex];
    if (!line) return 0;
    var remaining = _num(line.QtyMT) - _allocationQtyForLine(lineIndex, exceptRow);
    return Math.max(0, Math.round(remaining * 1000) / 1000);
}

function _allocationQtyForLine(lineIndex, exceptRow) {
    var line = G_Lines[lineIndex];
    var sum = 0;
    G_Allocations.forEach(function (row) {
        if (row === exceptRow) return;
        if (line && _allocationBelongs(row, line, lineIndex)) sum += _num(row.AllocateQty);
    });
    return Math.round(sum * 1000) / 1000;
}

function _allocationPcForLine(lineIndex, exceptRow) {
    var line = G_Lines[lineIndex];
    var sum = 0;
    G_Allocations.forEach(function (row) {
        if (row === exceptRow) return;
        if (line && _allocationBelongs(row, line, lineIndex)) sum += parseInt(row.AllocateQtyPC || 0, 10) || 0;
    });
    return sum;
}

function _capAllocationTotals(showWarning) {
    var changed = false;
    G_Lines.forEach(function (line, index) {
        var masterMt = _num(line.QtyMT);
        var runningMt = 0;
        G_Allocations.forEach(function (row) {
            if (!_allocationBelongs(row, line, index)) return;
            var qty = _num(row.AllocateQty);
            var allowedMt = Math.max(0, Math.round((masterMt - runningMt) * 1000) / 1000);
            var rowMt = _num(row.QtyMT);
            if (rowMt > 0) allowedMt = Math.min(allowedMt, rowMt);
            if (qty > allowedMt + 0.0005) {
                row.AllocateQty = allowedMt;
                changed = true;
                qty = allowedMt;
            }
            runningMt += qty;
        });
    });
    if (changed && showWarning) toastr.warning('Allocate Qty MT cannot be more than Qty MT.');
    return changed;
}

function _applyAllocationRow($tr, persist, mpOnly) {
    if (!$tr || !$tr.length || !$tr.find('.sail-mp').length) return;
    var mpRaw = String($tr.find('.sail-mp').val() || '');
    var mp = mpRaw.replace(/\D/g, '');
    if (mpRaw !== mp) $tr.find('.sail-mp').val(mp);
    var qty = $tr.find('.sail-alloc-qty').val();
    var allocate = $tr.find('.sail-alloc-allocate').val();
    var index = parseInt($tr.attr('data-index'), 10);
    var row = (!isNaN(index) && index >= 0) ? G_Allocations[index] : null;
    var lineIndex = row && row.LineIndex != null && row.LineIndex >= 0
        ? row.LineIndex
        : parseInt($tr.attr('data-line-index'), 10);
    if (isNaN(lineIndex) && row) {
        G_Lines.forEach(function (line, lineNo) {
            if (!isNaN(lineIndex)) return;
            if (_allocationBelongs(row, line, lineNo)) lineIndex = lineNo;
        });
    }
    var capped = false;
    if (!row) {
        var line = G_Lines[lineIndex];
        if (!line) return;
        var typed = String(mp).trim() || _num(qty) || _num(allocate);
        if (!typed) {
            $tr.find('.sail-alloc-balance').text(_fmt(_num(qty) - _num(allocate)));
            if (capped && persist) toastr.warning('Allocate Qty MT cannot be more than Qty MT.');
            return;
        }
        row = {
            Code: 0,
            RMOrderBookingMaster_Code: G_Booking.code || 0,
            RMOrderBookingTransaction_Code: line.Code || 0,
            LineIndex: lineIndex,
            ItemName: line.ItemName || '',
            ItemParameterValueMaster_Code_Width: line.ItemParameterValueMaster_Code_Width || 0,
            ItemParameterValueMaster_Code_Thickness: line.ItemParameterValueMaster_Code_Thickness || 0,
            ItemParameterValueMaster_Code_Grade: line.ItemParameterValueMaster_Code_Grade || 0,
            Plant: line.Plant || '',
            MPNumber: mp,
            QtyMT: qty,
            AllocateQty: allocate
        };
        G_Allocations.push(row);
        $tr.attr('data-index', String(G_Allocations.length - 1));
        $tr.removeClass('sail-virtual').addClass('sail-allocation');
        if (mpOnly) return;
    } else if (mpOnly) {
        row.MPNumber = mp;
        return;
    } else {
        row.MPNumber = mp;
        row.QtyMT = qty;
        row.AllocateQty = allocate;
        if (!isNaN(lineIndex)) row.LineIndex = lineIndex;
        if ($tr.find('.sail-link').length) {
            var link = $tr.find('.sail-link').val() || '-1';
            if (String(link) === '-1') {
                row.RMOrderBookingTransaction_Code = 0;
                row.LineIndex = -1;
            } else {
                var linkedLine = G_Lines[parseInt(link, 10)];
                if (linkedLine) _copyLineIdentity(row, linkedLine);
            }
        }
        if (row.LineIndex != null && row.LineIndex >= 0 && G_Lines[row.LineIndex]) row.Plant = G_Lines[row.LineIndex].Plant || row.Plant || '';
    }
    var touched = row.LineIndex;
    if (touched == null || touched < 0) {
        G_Lines.forEach(function (line, lineNo) {
            if (touched != null && touched >= 0) return;
            if (_allocationBelongs(row, line, lineNo)) touched = lineNo;
        });
    }
    _paintLineAllocationQty(touched, parseInt($tr.attr('data-index'), 10));
    if (capped && persist) toastr.warning('Allocate Qty MT cannot be more than Qty MT.');
    if (persist) {
        _renderAllocation();
        if (G_Booking.code) _saveAllocations(false, false);
    }
}

function _pageSlice(list) {
    return { rows: list, start: 0, total: list.length, pages: 1 };
}

function _pager(key, total) {
    var pages = Math.max(1, Math.ceil(total / G_PageSize));
    var page = Math.min(G_Page[key], pages);
    var from = total === 0 ? 0 : ((page - 1) * G_PageSize) + 1;
    var to = Math.min(total, page * G_PageSize);
    var sizes = [10, 25, 50].map(function (size) {
        return '<option value="' + size + '"' + (size === G_PageSize ? ' selected' : '') + '>' + size + '</option>';
    }).join('');
    return ''
        + '<div>Lines Per Page: <select class="form-select form-select-sm d-inline-block sail-page-size" style="width:72px;">' + sizes + '</select>'
        + ' <span style="margin-left:10px;">' + from + ' – ' + to + ' of ' + total + '</span></div>'
        + '<div class="sail-pager-btns">'
        + '<button type="button" data-sail-key="' + key + '" data-sail-page="1"' + (page <= 1 ? ' disabled' : '') + '><i class="fa-solid fa-angles-left"></i></button>'
        + '<button type="button" data-sail-key="' + key + '" data-sail-page="' + (page - 1) + '"' + (page <= 1 ? ' disabled' : '') + '><i class="fa-solid fa-angle-left"></i></button>'
        + '<button type="button" data-sail-key="' + key + '" data-sail-page="' + (page + 1) + '"' + (page >= pages ? ' disabled' : '') + '><i class="fa-solid fa-angle-right"></i></button>'
        + '<button type="button" data-sail-key="' + key + '" data-sail-page="' + pages + '"' + (page >= pages ? ' disabled' : '') + '><i class="fa-solid fa-angles-right"></i></button>'
        + '</div>';
}

function _statusOf(line) {
    return line.Status || 'Pending';
}

function _statusClass(status) {
    if (status === 'Approved') return 'sail-pill-green';
    if (status === 'Rejected' || status === 'Cancelled') return 'sail-pill-red';
    return 'sail-pill-amber';
}

function _allocatedForLine(line) {
    var summed = 0;
    G_Allocations.forEach(function (row) {
        if (row.RMOrderBookingTransaction_Code && line.Code && row.RMOrderBookingTransaction_Code === line.Code) {
            summed += _num(row.AllocateQty);
        }
    });
    return G_Allocations.length ? summed : _num(line.AllocateQty);
}

function _lineLabel(line, index) {
    return 'Line ' + (index + 1) + (line.ItemName ? (' · ' + line.ItemName) : '');
}

function _renderAll() {
    _renderBooking();
    _renderAllocation();
    _renderChange();
    _renderStatus();
    _paintHeader();
}

function _lineLocked(line) {
    if (G_FormMode === 'View') return true;
    return G_Booking.submitted === 'Y' && (parseInt(line.Code || 0, 10) || 0) > 0;
}

function _renderBooking() {
    var locked = G_FormMode === 'View';
    var filtered = [];
    G_Lines.forEach(function (line, index) {
        if (_matches([line.ItemName, _paramName(G_Grades, line.ItemParameterValueMaster_Code_Grade), _paramName(G_Thicknesses, line.ItemParameterValueMaster_Code_Thickness), _paramName(G_Widths, line.ItemParameterValueMaster_Code_Width), line.MaterialRequiredFor, line.Priority])) {
            filtered.push({ line: line, index: index });
        }
    });
    var page = _pageSlice(filtered, 'booking');
    var html = '';
    page.rows.forEach(function (entry) {
        var line = entry.line;
        var rowLocked = locked || _lineLocked(line);
        var disabled = rowLocked ? ' disabled' : '';
        var noteDisabled = locked ? ' disabled' : '';
        html += '<tr class="sail-line" data-index="' + entry.index + '">'
            + '<td><select class="form-select sail-search sail-item" autocomplete="off"' + disabled + '>' + _itemOptions(line.ItemMaster_Code, line.ItemName) + '</select></td>'
            + '<td><select class="form-select sail-search sail-width" autocomplete="off"' + disabled + '>' + _paramOptions(G_Widths, line.ItemParameterValueMaster_Code_Width) + '</select></td>'
            + '<td><select class="form-select sail-search sail-thickness" autocomplete="off"' + disabled + '>' + _paramOptions(G_Thicknesses, line.ItemParameterValueMaster_Code_Thickness) + '</select></td>'
            + '<td><select class="form-select sail-search sail-grade" autocomplete="off"' + disabled + '>' + _paramOptions(G_Grades, line.ItemParameterValueMaster_Code_Grade) + '</select></td>'
            + '<td><select class="form-select sail-search sail-line-plant" autocomplete="off"' + disabled + '>' + _plantOptions(line.AccountMaster_Code, line.Plant) + '</select></td>'
            + '<td class="sail-qty-col"><input type="number" step="0.001" size="8" class="form-control sail-num sail-qty" autocomplete="off" value="' + _esc(line.QtyMT) + '"' + disabled + ' /></td>'
            + '<td><select class="form-select sail-search sail-priority" autocomplete="off"' + noteDisabled + '>' + _priorityOptions(line.Priority || '') + '</select></td>'
            + '<td><input class="form-control sail-for" autocomplete="off" value="' + _esc(line.MaterialRequiredFor) + '"' + noteDisabled + ' /></td>'
            + '<td>' + _esc(line.Status || 'Pending') + '</td>'
            + '<td class="sail-action">'
            + ((!locked && (parseInt(line.Code || 0, 10) || 0) > 0) ? '<button type="button" class="sail-icon-btn" title="Change" onclick="OpenSailChange(' + entry.index + ')"><i class="fa-solid fa-right-left"></i></button>' : '')
            + (rowLocked ? '' : '<button type="button" class="sail-icon-btn danger" title="Remove line" onclick="RemoveRMOrderBookingLine(' + entry.index + ')"><i class="fa-solid fa-trash"></i></button>')
            + '</td></tr>';
    });
    if (!html) html = '<tr><td colspan="9" class="text-center text-muted">No booking lines.</td></tr>';
    _clearSearchable($('#tblRMOrderBooking'));
    $('#tblRMOrderBooking tbody').html(html);
    _bindSearchable($('#tblRMOrderBooking'));
    var total = 0;
    G_Lines.forEach(function (line) {
        total += _num(line.QtyMT);
    });
    $('#lblRMOrderBookingTotal').text(_fmt(total));
}

function _lineForAllocation(row) {
    if (!row) return null;
    var transactionCode = parseInt(row.RMOrderBookingTransaction_Code || 0, 10) || 0;
    if (transactionCode) {
        var byCode = G_Lines.find(function (line) { return (parseInt(line.Code || 0, 10) || 0) === transactionCode; });
        if (byCode) return byCode;
    }
    if (row.LineIndex != null && row.LineIndex >= 0 && G_Lines[row.LineIndex]) return G_Lines[row.LineIndex];
    return null;
}

function _copyLineIdentity(row, line) {
    if (!row || !line) return;
    var index = G_Lines.indexOf(line);
    if (index >= 0) row.LineIndex = index;
    row.RMOrderBookingTransaction_Code = line.Code || row.RMOrderBookingTransaction_Code || 0;
    row.ItemName = line.ItemName || '';
    row.ItemMaster_Code = line.ItemMaster_Code || _itemCode(line.ItemName) || 0;
    row.ItemParameterValueMaster_Code_Width = parseInt(line.ItemParameterValueMaster_Code_Width || 0, 10) || 0;
    row.ItemParameterValueMaster_Code_Thickness = parseInt(line.ItemParameterValueMaster_Code_Thickness || 0, 10) || 0;
    row.ItemParameterValueMaster_Code_Grade = parseInt(line.ItemParameterValueMaster_Code_Grade || 0, 10) || 0;
    row.Plant = line.Plant || '';
    row.AccountMaster_Code = parseInt(line.AccountMaster_Code || 0, 10) || 0;
}

function _linkOptions(row) {
    var html = '<option value="-1">Pending</option>';
    G_Lines.forEach(function (line, index) {
        if (!line.ItemName && !line.Code) return;
        var byIndex = row.LineIndex != null && row.LineIndex >= 0 && row.LineIndex === index;
        var byCode = row.RMOrderBookingTransaction_Code && line.Code && row.RMOrderBookingTransaction_Code === line.Code;
        var selected = byIndex || byCode;
        html += '<option value="' + index + '"' + (selected ? ' selected' : '') + '>' + _esc(_lineLabel(line, index)) + '</option>';
    });
    return html;
}

function _renderAllocation() {
    var filtered = [];
    G_Allocations.forEach(function (row, index) {
        if (_matches([row.ItemName, _paramName(G_Grades, row.ItemParameterValueMaster_Code_Grade), _paramName(G_Thicknesses, row.ItemParameterValueMaster_Code_Thickness), _paramName(G_Widths, row.ItemParameterValueMaster_Code_Width), row.Plant, row.MPNumber])) {
            filtered.push({ row: row, index: index, virtual: false });
        }
    });
    var page = _pageSlice(filtered, 'allocation');
    var html = '';
    page.rows.forEach(function (entry) {
        var row = entry.row;
        var balance = _num(row.QtyMT) - _num(row.AllocateQty);
        var linkedCell = entry.virtual
            ? '<span class="sail-pill sail-pill-amber"><span class="sail-dot"></span> Pending</span>'
            : '<select class="form-select sail-search sail-link" autocomplete="off">' + _linkOptions(row) + '</select>';
        var linkedLine = _lineForAllocation(row);
        var lineIndexAttr = linkedLine ? String(G_Lines.indexOf(linkedLine)) : '';
        var itemName = linkedLine ? (linkedLine.ItemName || '') : (row.ItemName || '');
        var added = row.Added === true;
        var itemCode = row.ItemMaster_Code || (linkedLine ? (linkedLine.ItemMaster_Code || _itemCode(linkedLine.ItemName) || 0) : 0);
        var widthCode = parseInt((linkedLine ? linkedLine.ItemParameterValueMaster_Code_Width : row.ItemParameterValueMaster_Code_Width) || 0, 10) || 0;
        var thickCode = parseInt((linkedLine ? linkedLine.ItemParameterValueMaster_Code_Thickness : row.ItemParameterValueMaster_Code_Thickness) || 0, 10) || 0;
        var gradeCode = parseInt((linkedLine ? linkedLine.ItemParameterValueMaster_Code_Grade : row.ItemParameterValueMaster_Code_Grade) || 0, 10) || 0;
        if (!itemName) {
            G_Lines.forEach(function (line) {
                if (itemName) return;
                if ((parseInt(line.ItemParameterValueMaster_Code_Width || 0, 10) || 0) === widthCode
                    && (parseInt(line.ItemParameterValueMaster_Code_Thickness || 0, 10) || 0) === thickCode
                    && (parseInt(line.ItemParameterValueMaster_Code_Grade || 0, 10) || 0) === gradeCode) {
                    itemName = line.ItemName || '';
                }
            });
        }
        var itemCell = added
            ? '<select class="form-select sail-search sail-alloc-pick sail-alloc-item" autocomplete="off">' + _bookingChoiceOptions('item', itemCode, 0, 0, 0) + '</select>'
            : _esc(itemName || '—');
        var widthCell = added
            ? '<select class="form-select sail-search sail-alloc-pick sail-alloc-width" autocomplete="off">' + _bookingChoiceOptions('width', widthCode, itemCode, 0, 0) + '</select>'
            : _esc(_paramName(G_Widths, widthCode) || '—');
        var thickCell = added
            ? '<select class="form-select sail-search sail-alloc-pick sail-alloc-thickness" autocomplete="off">' + _bookingChoiceOptions('thickness', thickCode, itemCode, widthCode, 0) + '</select>'
            : _esc(_paramName(G_Thicknesses, thickCode) || '—');
        var gradeCell = added
            ? '<select class="form-select sail-search sail-alloc-pick sail-alloc-grade" autocomplete="off">' + _bookingChoiceOptions('grade', gradeCode, itemCode, widthCode, thickCode) + '</select>'
            : _esc(_paramName(G_Grades, gradeCode) || '—');
        var plantName = _plantForAllocation(row);
        if (plantName) row.Plant = plantName;
        html += '<tr class="' + (entry.virtual ? 'sail-virtual' : 'sail-allocation') + '" data-index="' + entry.index + '" data-line-index="' + lineIndexAttr + '">'
            + '<td>' + itemCell + '</td>'
            + '<td>' + widthCell + '</td>'
            + '<td>' + thickCell + '</td>'
            + '<td>' + gradeCell + '</td>'
            + '<td>' + _esc(plantName || '—') + '</td>'
            + '<td><input type="text" inputmode="numeric" pattern="[0-9]*" class="form-control sail-alloc-input sail-mp" autocomplete="off" value="' + _esc(String(row.MPNumber || '').replace(/\D/g, '')) + '" /></td>'
            + '<td class="sail-w100"><input type="number" step="0.001" class="form-control sail-num sail-alloc-readonly sail-alloc-qty" readonly tabindex="-1" autocomplete="off" value="' + _esc(row.QtyMT === '' || row.QtyMT == null ? '' : row.QtyMT) + '" /></td>'
            + '<td class="sail-w100"><input type="number" step="0.001" class="form-control sail-num sail-alloc-input sail-alloc-allocate" autocomplete="off" value="' + _esc(row.AllocateQty === '' || row.AllocateQty == null ? '' : row.AllocateQty) + '" /></td>'
            + '<td class="sail-num sail-alloc-balance sail-w100">' + _fmt(balance) + '</td>'
            + '<td>' + linkedCell + '</td>'
            + '<td class="sail-action">' + (added
                ? '<button type="button" class="sail-icon-btn danger" title="Remove row" onclick="RemoveRMOrderBookingAllocationRow(' + entry.index + ')"><i class="fa-solid fa-trash"></i></button>'
                : '') + '</td></tr>';
    });
    if (!html) html = '<tr><td colspan="11" class="text-center text-muted">No allocation yet. Use Add row, or import the customer order tracking report.</td></tr>';
    G_AllocationRendering = true;
    _clearSearchable($('#tblSailAllocation'));
    $('#tblSailAllocation tbody').html(html);
    _bindSearchable($('#tblSailAllocation'));
    G_AllocationRendering = false;
    _paintAllocationTotals();
    _releaseAllocationColumns();
}

function _releaseAllocationColumns() {
    var table = document.getElementById('tblSailAllocation');
    if (!table) return;
    window.columnWidthsReady_tblSailAllocation = false;
    window.columnWidths_tblSailAllocation = null;
    table.style.width = '100%';
    table.querySelectorAll('th, td').forEach(function (cell) {
        cell.style.width = '';
        cell.style.minWidth = '';
        cell.style.maxWidth = '';
        if (!cell.classList.contains('bizsol-action-cell')) {
            cell.style.overflow = '';
            cell.style.textOverflow = '';
        }
    });
}

function _renderChange() {
    var filtered = G_Changes.filter(function (row) {
        return _matches([row.ChangeNumber, row.ChangeSummary, row.Reason, row.SailResponse]);
    });
    var page = _pageSlice(filtered, 'change');
    var html = '';
    page.rows.forEach(function (row) {
        var response = row.SailResponse || 'Pending';
        if (response === 'Cancelled') response = 'Rejected';
        var actions = '<button type="button" class="sail-icon-btn" title="View" onclick="ViewSailChange(' + row.Code + ')"><i class="fa-solid fa-eye"></i></button>';
        if (response === 'Pending') {
            actions = '<button type="button" class="sail-icon-btn ok" title="SAIL accepted — update the line" onclick="VerifySailChange(' + row.Code + ', \'Accepted\')"><i class="fa-solid fa-check"></i></button>'
                + '<button type="button" class="sail-icon-btn danger" title="Reject — keep the line" onclick="VerifySailChange(' + row.Code + ', \'Rejected\')"><i class="fa-solid fa-xmark"></i></button>'
                + actions;
        }
        html += '<tr>'
            + '<td>' + _esc(row.ChangeNumber) + '</td>'
            + '<td>' + _esc(_displayDate(row.ChangeDateIso || row.ChangeDate)) + '</td>'
            + '<td>' + _esc(_changeLineLabel(row)) + '</td>'
            + '<td>' + _esc(row.ChangeSummary) + '</td>'
            + '<td>' + _esc(row.Reason) + '</td>'
            + '<td><span class="sail-pill ' + _statusClass(response === 'Accepted' ? 'Approved' : response) + '"><span class="sail-dot"></span> ' + _esc(response) + '</span></td>'
            + '<td class="sail-action">' + actions + '</td></tr>';
    });
    if (!html) html = '<tr><td colspan="7" class="text-center text-muted">No change requests.</td></tr>';
    $('#tblSailChange tbody').html(html);
    var openCount = G_Changes.filter(function (row) { return (row.SailResponse || 'Pending') === 'Pending'; }).length;
    var updatedCount = G_Changes.filter(function (row) { return row.SailResponse === 'Accepted'; }).length;
    var rejectedCount = G_Changes.filter(function (row) { return row.SailResponse === 'Rejected' || row.SailResponse === 'Cancelled'; }).length;
    $('#lblSailChangeChips').html(
        '<span class="sail-pill sail-pill-amber">' + openCount + ' open</span>'
        + '<span class="sail-pill sail-pill-green">' + updatedCount + ' updated</span>'
        + '<span class="sail-pill sail-pill-red">' + rejectedCount + ' rejected</span>'
    );
}

function _changeLineLabel(row) {
    var index = -1;
    G_Lines.forEach(function (line, lineIndex) {
        if (index < 0 && line.Code && line.Code === row.RMOrderBookingTransaction_Code) index = lineIndex;
    });
    if (index < 0) return row.RMOrderBookingTransaction_Code || '';
    return _lineLabel(G_Lines[index], index);
}

function _renderStatus() {
    var rows = [];
    G_Lines.forEach(function (line) {
        if (!line.ItemName && !_num(line.QtyMT)) return;
        var thickness = _paramName(G_Thicknesses, line.ItemParameterValueMaster_Code_Thickness);
        var width = _paramName(G_Widths, line.ItemParameterValueMaster_Code_Width);
        var grade = _paramName(G_Grades, line.ItemParameterValueMaster_Code_Grade);
        if (!_matches([line.ItemName, grade, thickness, width, _statusOf(line)])) return;
        var allocated = _allocatedForLine(line);
        var pending = _num(line.QtyMT) - allocated;
        rows.push({
            item: line.ItemName,
            thickness: thickness,
            width: width,
            grade: grade,
            booked: _num(line.QtyMT),
            qtyPc: parseInt(line.QtyPC || 0, 10) || 0,
            allocated: allocated,
            pending: pending,
            status: _statusOf(line)
        });
    });
    var page = _pageSlice(rows, 'status');
    var html = '';
    page.rows.forEach(function (row) {
        html += '<tr>'
            + '<td>' + _esc(row.item) + '</td>'
            + '<td>' + _esc(row.width) + '</td>'
            + '<td>' + _esc(row.thickness) + '</td>'
            + '<td>' + _esc(row.grade) + '</td>'
            + '<td class="sail-num">' + _fmt(row.booked) + '</td>'
            + '<td class="sail-num">' + _fmt(row.allocated) + '</td>'
            + '<td class="sail-num">' + _fmt(row.pending) + '</td>'
            + '<td><span class="sail-pill ' + _statusClass(row.status) + '"><span class="sail-dot"></span> ' + _esc(row.status) + '</span></td>'
            + '</tr>';
    });
    if (!html) html = '<tr><td colspan="8" class="text-center text-muted">No booking lines to summarise.</td></tr>';
    $('#tblSailStatus tbody').html(html);
    var sums = { booked: 0, qtyPc: 0, allocated: 0, pending: 0 };
    rows.forEach(function (row) {
        sums.booked += row.booked;
        sums.qtyPc += row.qtyPc;
        sums.allocated += row.allocated;
        sums.pending += row.pending;
    });
    $('#lblStatusBooked').text(_fmt(sums.booked));
    $('#lblStatusAllocated').text(_fmt(sums.allocated));
    $('#lblStatusPending').text(_fmt(sums.pending));
}

function _displayDate(value) {
    if (!value) return '';
    var date = new Date(value);
    if (isNaN(date.getTime())) return value;
    var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return String(date.getDate()).padStart(2, '0') + '-' + months[date.getMonth()] + '-' + date.getFullYear();
}

function _applyShowData(res) {
    var header = [];
    var lines = [];
    var allocations = [];
    var changes = [];
    if (Array.isArray(res) && res.length && Array.isArray(res[0])) {
        header = res[0] || [];
        lines = res[1] || [];
        allocations = res[2] || [];
        changes = res[3] || [];
    } else if (res && res.Table) {
        header = res.Table || [];
        lines = res.Table1 || [];
        allocations = res.Table2 || [];
        changes = res.Table3 || [];
    }
    var master = header[0] || null;
    if (!master) {
        toastr.error('SAIL booking was not found.');
        return;
    }
    G_Booking = {
        code: parseInt(master.Code || master.code || 0, 10) || 0,
        number: master.BookingNumber || master.bookingNumber || '',
        date: _isoDate(master.BookingDate || master.bookingDate || new Date()),
        finYear: master.FinYear || master.finYear || '',
        remarks: master.Remarks || master.remarks || '',
        submitted: (master.IsSubmittedToSail || master.isSubmittedToSail || 'N').toString().substring(0, 1).toUpperCase()
    };
    G_Lines = (lines || []).map(function (row) {
        var itemCode = parseInt(row.ItemMaster_Code || row.itemMaster_Code || 0, 10) || 0;
        var item = G_Items.find(function (entry) { return (parseInt(entry.Code || entry.code || 0, 10) || 0) === itemCode; });
        return {
            Code: parseInt(row.Code || row.code || 0, 10) || 0,
            ItemMaster_Code: itemCode,
            ItemName: row.ItemName || row.itemName || (item ? (item.ItemName || item.Desp || '') : ''),
            ItemParameterValueMaster_Code_Width: parseInt(row.ItemParameterValueMaster_Code_Width || row.itemParameterValueMaster_Code_Width || 0, 10) || 0,
            ItemParameterValueMaster_Code_Thickness: parseInt(row.ItemParameterValueMaster_Code_Thickness || row.itemParameterValueMaster_Code_Thickness || 0, 10) || 0,
            ItemParameterValueMaster_Code_Grade: parseInt(row.ItemParameterValueMaster_Code_Grade || row.itemParameterValueMaster_Code_Grade || 0, 10) || 0,
            QtyMT: row.QtyMT != null ? row.QtyMT : row.qtyMT,
            AccountMaster_Code: parseInt(row.AccountMaster_Code || row.accountMaster_Code || 0, 10) || 0,
            Plant: row.Plant || row.plant || _plantName(row.AccountMaster_Code || row.accountMaster_Code),
            Priority: row.Priority || row.priority || '',
            MaterialRequiredFor: row.MaterialRequiredFor || row.materialRequiredFor || '',
            Status: row.Status || row.status || 'Pending',
            AllocateQty: _num(row.AllocateQty != null ? row.AllocateQty : row.allocateQty)
        };
    });
    G_Allocations = (allocations || []).map(function (row) {
        var lineCode = parseInt(row.RMOrderBookingTransaction_Code || row.rmOrderBookingTransaction_Code || 0, 10) || 0;
        var lineIndex = G_Lines.findIndex(function (entry) { return entry.Code === lineCode; });
        var line = lineIndex >= 0 ? G_Lines[lineIndex] : null;
        return {
            Code: parseInt(row.Code || row.code || 0, 10) || 0,
            RMOrderBookingMaster_Code: G_Booking.code,
            RMOrderBookingTransaction_Code: lineCode,
            LineIndex: lineIndex,
            ItemName: line ? line.ItemName : '',
            ItemParameterValueMaster_Code_Width: parseInt(row.ItemParameterValueMaster_Code_Width || row.itemParameterValueMaster_Code_Width || 0, 10) || 0,
            ItemParameterValueMaster_Code_Thickness: parseInt(row.ItemParameterValueMaster_Code_Thickness || row.itemParameterValueMaster_Code_Thickness || 0, 10) || 0,
            ItemParameterValueMaster_Code_Grade: parseInt(row.ItemParameterValueMaster_Code_Grade || row.itemParameterValueMaster_Code_Grade || 0, 10) || 0,
            Plant: row.Plant || row.plant || '',
            MPNumber: row.MPNumber || row.mpNumber || '',
            QtyMT: _num(row.QtyMT != null ? row.QtyMT : row.qtyMT),
            QtyPC: parseInt(row.QtyPC != null ? row.QtyPC : row.qtyPC || 0, 10) || 0,
            AllocateQty: _num(row.AllocateQty != null ? row.AllocateQty : row.allocateQty),
            AllocateQtyPC: parseInt(row.AllocateQtyPC != null ? row.AllocateQtyPC : (row.allocateQtyPC || 0), 10) || 0
        };
    });
    G_Changes = (changes || []).map(function (row) {
        return {
            Code: parseInt(row.Code || row.code || 0, 10) || 0,
            RMOrderBookingTransaction_Code: parseInt(row.RMOrderBookingTransaction_Code || row.rmOrderBookingTransaction_Code || 0, 10) || 0,
            RMOrderBookingAllocation_Code: parseInt(row.RMOrderBookingAllocation_Code || row.rmOrderBookingAllocation_Code || 0, 10) || 0,
            ChangeNumber: row.ChangeNumber || row.changeNumber || '',
            ChangeDate: row.ChangeDate || row.changeDate || '',
            ChangeDateIso: row.ChangeDateIso || row.changeDateIso || '',
            ChangeSummary: row.ChangeSummary || row.changeSummary || '',
            Reason: row.Reason || row.reason || '',
            SailResponse: row.SailResponse || row.sailResponse || 'Pending',
            ItemParameterValueMaster_Code_Width: parseInt(row.ItemParameterValueMaster_Code_Width || 0, 10) || 0,
            ItemParameterValueMaster_Code_Thickness: parseInt(row.ItemParameterValueMaster_Code_Thickness || 0, 10) || 0,
            ItemParameterValueMaster_Code_Grade: parseInt(row.ItemParameterValueMaster_Code_Grade || 0, 10) || 0,
            QtyMT: _num(row.QtyMT),
            AccountMaster_Code: parseInt(row.AccountMaster_Code || row.accountMaster_Code || 0, 10) || 0,
            Plant: row.Plant || row.plant || _plantName(row.AccountMaster_Code || row.accountMaster_Code),
            QtyPC: parseInt(row.QtyPC || 0, 10) || 0
        };
    });
    if (!G_Lines.length && G_ViewMode !== 'allocation') G_Lines = [_blankLine()];
    var droppedDuplicate = false;
    if (G_ViewMode === 'allocation') {
        droppedDuplicate = _cleanupAllocationRows();
        _bindAllocationFromBooking();
        _bindDefaultAllocations();
    }
    _fillBookingDropdown();
    _renderAll();
    if (droppedDuplicate && G_Booking.code) _saveAllocations(false, false);
}

function _bindAllocationFromBooking() {
    G_Allocations.forEach(function (row) {
        var linked = row.LineIndex != null && row.LineIndex >= 0 ? G_Lines[row.LineIndex] : null;
        if (!(linked && row.RMOrderBookingTransaction_Code)) {
            var matches = [];
            G_Lines.forEach(function (line, index) {
                if (_rowMatchesLine(row, line)) matches.push(index);
            });
            if (matches.length === 1) {
                linked = G_Lines[matches[0]];
                row.LineIndex = matches[0];
                row.RMOrderBookingTransaction_Code = linked.Code || 0;
            }
        }
        if (!linked && row.RMOrderBookingTransaction_Code) linked = _lineForAllocation(row);
        if (!linked) return;
        _copyLineIdentity(row, linked);
    });
    G_Lines.forEach(function (line, lineIndex) {
        _syncLineAllocationQty(lineIndex);
    });
}

function _syncLineAllocationQty(lineIndex) {
    var line = G_Lines[lineIndex];
    if (!line || lineIndex < 0) return;
    var rows = [];
    G_Allocations.forEach(function (row) {
        if (_allocationBelongs(row, line, lineIndex)) rows.push(row);
    });
    var pool = _num(line.QtyMT);
    rows.forEach(function (row, index) {
        row.QtyMT = index === 0 ? _num(line.QtyMT) : pool;
        var allocate = _num(row.AllocateQty);
        if (String(row.AllocateQty) !== '' && allocate > _num(row.QtyMT) + 0.0005) {
            row.AllocateQty = _num(row.QtyMT);
            allocate = _num(row.QtyMT);
        }
        pool = Math.max(0, Math.round((pool - allocate) * 1000) / 1000);
    });
}

function _paintLineAllocationQty(lineIndex, activeIndex) {
    if (lineIndex == null || lineIndex < 0 || !G_Lines[lineIndex]) {
        _paintAllocationTotals();
        return;
    }
    _syncLineAllocationQty(lineIndex);
    $('#tblSailAllocation tbody tr').each(function () {
        var index = parseInt($(this).attr('data-index'), 10);
        var row = G_Allocations[index];
        if (!row || !_allocationBelongs(row, G_Lines[lineIndex], lineIndex)) return;
        var $tr = $(this);
        $tr.find('.sail-alloc-qty').val(row.QtyMT === '' || row.QtyMT == null ? '' : row.QtyMT);
        var alloc = row.AllocateQty;
        var $allocate = $tr.find('.sail-alloc-allocate');
        if (index !== activeIndex) {
            $allocate.val(alloc === '' || alloc == null ? '' : alloc);
        } else if (String(alloc) !== '' && Math.abs(_num($allocate.val()) - _num(alloc)) > 0.0005) {
            $allocate.val(alloc);
        }
        $tr.find('.sail-alloc-balance').text(_fmt(_num(row.QtyMT) - _num(row.AllocateQty)));
    });
    _paintAllocationTotals();
}

function _rowMatchesLine(row, line) {
    var sameWidth = (parseInt(row.ItemParameterValueMaster_Code_Width || 0, 10) || 0) === (parseInt(line.ItemParameterValueMaster_Code_Width || 0, 10) || 0);
    var sameThickness = (parseInt(row.ItemParameterValueMaster_Code_Thickness || 0, 10) || 0) === (parseInt(line.ItemParameterValueMaster_Code_Thickness || 0, 10) || 0);
    var sameGrade = (parseInt(row.ItemParameterValueMaster_Code_Grade || 0, 10) || 0) === (parseInt(line.ItemParameterValueMaster_Code_Grade || 0, 10) || 0);
    var sameItem = !row.ItemName || !line.ItemName || _sameText(row.ItemName, line.ItemName);
    return sameWidth && sameThickness && sameGrade && sameItem;
}

function _cleanupAllocationRows() {
    G_Allocations.forEach(function (row) {
        if (row.LineIndex != null && row.LineIndex >= 0 && row.RMOrderBookingTransaction_Code) return;
        var matches = [];
        G_Lines.forEach(function (line, index) {
            if (_rowMatchesLine(row, line)) matches.push(index);
        });
        if (matches.length !== 1) return;
        row.LineIndex = matches[0];
        row.RMOrderBookingTransaction_Code = G_Lines[matches[0]].Code || 0;
        if (!row.ItemName) row.ItemName = G_Lines[matches[0]].ItemName || '';
    });
    var groups = {};
    G_Allocations.forEach(function (row, index) {
        if (String(row.Plant || '').trim() || String(row.MPNumber || '').trim()) return;
        var key = [
            row.LineIndex,
            parseInt(row.ItemParameterValueMaster_Code_Width || 0, 10) || 0,
            parseInt(row.ItemParameterValueMaster_Code_Thickness || 0, 10) || 0,
            parseInt(row.ItemParameterValueMaster_Code_Grade || 0, 10) || 0
        ].join('|');
        if (!groups[key]) groups[key] = [];
        groups[key].push(index);
    });
    var drop = {};
    Object.keys(groups).forEach(function (key) {
        var indexes = groups[key];
        if (indexes.length < 2) return;
        var keep = indexes[0];
        indexes.forEach(function (index) {
            var row = G_Allocations[index];
            if (row.LineIndex != null && row.LineIndex >= 0 && row.RMOrderBookingTransaction_Code) keep = index;
        });
        indexes.forEach(function (index) {
            if (index !== keep) drop[index] = true;
        });
    });
    var before = G_Allocations.length;
    G_Allocations = G_Allocations.filter(function (row, index) { return !drop[index]; });
    return G_Allocations.length !== before;
}

function _bindDefaultAllocations() {
    G_Lines.forEach(function (line, index) {
        if (!line.ItemName && !line.Code) return;
        var exists = G_Allocations.some(function (row) {
            return _allocationBelongs(row, line, index) || _rowMatchesLine(row, line);
        });
        if (exists) return;
        var remaining = _num(line.QtyMT) - _allocationQtyForLine(index);
        if (remaining <= 0.0005 && _allocationQtyForLine(index) > 0) return;
        G_Allocations.push({
            Code: 0,
            RMOrderBookingMaster_Code: G_Booking.code || 0,
            RMOrderBookingTransaction_Code: line.Code || 0,
            LineIndex: index,
            ItemName: line.ItemName || '',
            ItemParameterValueMaster_Code_Width: line.ItemParameterValueMaster_Code_Width || 0,
            ItemParameterValueMaster_Code_Thickness: line.ItemParameterValueMaster_Code_Thickness || 0,
            ItemParameterValueMaster_Code_Grade: line.ItemParameterValueMaster_Code_Grade || 0,
            Plant: line.Plant || '',
            MPNumber: '',
            QtyMT: _num(line.QtyMT),
            QtyPC: parseInt(line.QtyPC || 0, 10) || 0,
            AllocateQty: '',
            AllocateQtyPC: ''
        });
    });
}

function _loadBooking(code) {
    if (!code) return;
    if (typeof Showloader === 'function') Showloader();
    RMOrderBookingService.GetRMOrderBookingById(code).then(function (res) {
        if (typeof HideLoader === 'function') HideLoader();
        _applyShowData(res);
    }).catch(function () {
        if (typeof HideLoader === 'function') HideLoader();
    });
}

function _refreshBookingList(selectCode) {
    if (selectCode) G_Booking.code = selectCode;
    return Promise.resolve();
}

function _linePayload() {
    return G_Lines.filter(function (line) {
        return (line.ItemMaster_Code || _itemCode(line.ItemName) || 0) > 0;
    }).map(function (line) {
        return {
            Code: line.Code || 0,
            RMOrderBookingMaster_Code: G_Booking.code || 0,
            ItemMaster_Code: line.ItemMaster_Code || _itemCode(line.ItemName),
            ItemParameterValueMaster_Code_Width: parseInt(line.ItemParameterValueMaster_Code_Width || 0, 10) || 0,
            ItemParameterValueMaster_Code_Thickness: parseInt(line.ItemParameterValueMaster_Code_Thickness || 0, 10) || 0,
            ItemParameterValueMaster_Code_Grade: parseInt(line.ItemParameterValueMaster_Code_Grade || 0, 10) || 0,
            AccountMaster_Code: parseInt(line.AccountMaster_Code || 0, 10) || 0,
            QtyMT: _num(line.QtyMT),
            Priority: line.Priority || '',
            MaterialRequiredFor: line.MaterialRequiredFor || '',
            Status: line.Status || 'Pending'
        };
    });
}

function _validateLines(lines) {
    if (!lines.length) {
        toastr.warning('Enter item and quantity on at least one booking line.');
        return false;
    }
    var seen = {};
    for (var i = 0; i < lines.length; i++) {
        var line = lines[i];
        if (!line.ItemMaster_Code || line.QtyMT <= 0 || !(parseInt(line.AccountMaster_Code || 0, 10) > 0)) {
            toastr.warning('Each booking line needs an item, plant and Qty MT.');
            return false;
        }
        var key = [
            line.ItemMaster_Code,
            line.ItemParameterValueMaster_Code_Width,
            line.ItemParameterValueMaster_Code_Thickness,
            line.ItemParameterValueMaster_Code_Grade,
            parseInt(line.AccountMaster_Code || 0, 10) || 0
        ].join('|');
        if (seen[key]) {
            toastr.warning('Same item, plant, width, thickness and grade cannot be saved more than once.');
            return false;
        }
        seen[key] = true;
    }
    return true;
}

function _emptySaveBody() {
    return { Master: [], Transactions: [], Allocations: [], ChangeRequests: [] };
}

window.SaveRMOrderBooking = function () {
    if (G_FormMode === 'View') return;
    var optionName = G_ViewMode === 'allocation' ? 'Allocation' : (G_Booking.code > 0 ? 'Edit' : 'New');
    _withRight(optionName, function () {
        _saveBooking();
    });
};

function _saveBooking() {
    if (G_ViewMode === 'allocation') {
        _captureVisibleLinks();
        _saveAllocations(true, true);
        return;
    }
    _captureVisibleLines();
    G_Booking.date = $('#txtSailBookingDate').val() || G_Booking.date;
    var lines = _linePayload();
    if (!_validateLines(lines)) return;
    var payload = Object.assign(_emptySaveBody(), {
        Code: G_Booking.code || 0,
        Mode: 'SAVE',
        Master: [{
            Code: G_Booking.code || 0,
            BookingNumber: G_Booking.number || '',
            BookingDate: G_Booking.date || _isoDate(new Date()),
            FinYear: G_Booking.finYear || '',
            Remarks: G_Booking.remarks || ''
        }],
        Transactions: lines
    });
    if (typeof Showloader === 'function') Showloader();
    RMOrderBookingService.SaveRMOrderBooking(JSON.stringify(payload)).then(function (res) {
        var output = _output(res);
        if (output.status !== 'Y') {
            if (typeof HideLoader === 'function') HideLoader();
            toastr.warning(output.msg || 'Save failed.');
            return null;
        }
        return RMOrderBookingService.SaveRMOrderBooking(JSON.stringify(Object.assign(_emptySaveBody(), {
            Code: output.code || G_Booking.code,
            Mode: 'SUBMITTOSAIL'
        })));
    }).then(function (res) {
        if (!res) return;
        if (typeof HideLoader === 'function') HideLoader();
        var output = _output(res);
        if (output.status === 'Y') {
            toastr.success(output.msg || 'Booking submitted to SAIL.');
            var code = output.code || G_Booking.code;
            _refreshBookingList(code).then(function () { _loadBooking(code); });
        } else {
            toastr.warning(output.msg || 'The booking was saved, but it was not submitted to SAIL.');
        }
    }).catch(function () {
        if (typeof HideLoader === 'function') HideLoader();
    });
};

window.SubmitRMOrderBooking = function () {
    if (G_Booking.submitted === 'Y' || G_ViewMode === 'allocation' || G_FormMode === 'View') return;
    _withRight('Verify', function () {
        _submitBooking();
    });
};

function _submitBooking() {
    if (G_Booking.submitted === 'Y' || G_ViewMode === 'allocation') return;
    _captureVisibleLines();
    G_Booking.date = $('#txtSailBookingDate').val() || G_Booking.date;
    var lines = _linePayload();
    if (!_validateLines(lines)) return;
    var payload = Object.assign(_emptySaveBody(), {
        Code: G_Booking.code || 0,
        Mode: 'SAVE',
        Master: [{
            Code: G_Booking.code || 0,
            BookingNumber: G_Booking.number || '',
            BookingDate: G_Booking.date || _isoDate(new Date()),
            FinYear: G_Booking.finYear || '',
            Remarks: G_Booking.remarks || ''
        }],
        Transactions: lines
    });
    if (typeof Showloader === 'function') Showloader();
    RMOrderBookingService.SaveRMOrderBooking(JSON.stringify(payload)).then(function (res) {
        var output = _output(res);
        if (output.status !== 'Y') {
            if (typeof HideLoader === 'function') HideLoader();
            toastr.warning(output.msg || 'Save the booking before submitting.');
            return null;
        }
        return RMOrderBookingService.SaveRMOrderBooking(JSON.stringify(Object.assign(_emptySaveBody(), {
            Code: output.code,
            Mode: 'SUBMITTOSAIL'
        })));
    }).then(function (res) {
        if (!res) return;
        if (typeof HideLoader === 'function') HideLoader();
        var output = _output(res);
        if (output.status === 'Y') {
            toastr.success(output.msg || 'Submitted to SAIL.');
            _refreshBookingList(output.code).then(function () { _loadBooking(output.code); });
        } else {
            toastr.warning(output.msg || 'Submit failed.');
        }
    }).catch(function () {
        if (typeof HideLoader === 'function') HideLoader();
    });
};

window.NewRMOrderBooking = function () {
    window.OpenSailForm('New');
};

window.AddRMOrderBookingLine = function () {
    if (G_FormMode === 'View') return;
    _withRight(G_Booking.code > 0 ? 'Edit' : 'New', function () {
        _captureVisibleLines();
        G_Lines.push(_blankLine());
        G_Page.booking = Math.ceil(G_Lines.length / G_PageSize);
        _renderBooking();
    });
};

window.AddRMOrderBookingAllocationRow = function () {
    _withRight('Allocation', function () {
        _addAllocationRow();
    });
};

function _addAllocationRow() {
    _captureVisibleLines();
    _captureVisibleLinks();
    var target = -1;
    G_Lines.forEach(function (line, index) {
        if (target >= 0) return;
        if (!line.ItemName && !(parseInt(line.ItemMaster_Code || 0, 10) > 0) && !line.Code) return;
        var remaining = _num(line.QtyMT) - _allocationQtyForLine(index);
        if (remaining > 0.0005) target = index;
    });
    if (target < 0) {
        toastr.warning('Allocate Qty MT already matches Qty MT.');
        return;
    }
    var line = G_Lines[target];
    var open = G_Allocations.some(function (row) {
        return _allocationBelongs(row, line, target) && row.Added === true && _num(row.AllocateQty) <= 0;
    });
    if (open) {
        toastr.warning('Fill the open allocation row before adding another.');
        return;
    }
    G_Allocations.push({
        Code: 0,
        RMOrderBookingMaster_Code: G_Booking.code || 0,
        RMOrderBookingTransaction_Code: line.Code || 0,
        LineIndex: target,
        ItemName: line.ItemName || '',
        ItemParameterValueMaster_Code_Width: line.ItemParameterValueMaster_Code_Width || 0,
        ItemParameterValueMaster_Code_Thickness: line.ItemParameterValueMaster_Code_Thickness || 0,
        ItemParameterValueMaster_Code_Grade: line.ItemParameterValueMaster_Code_Grade || 0,
        Plant: line.Plant || '',
        MPNumber: '',
        QtyMT: _remainingQtyForLine(target),
        QtyPC: parseInt(line.QtyPC || 0, 10) || 0,
        AllocateQty: '',
        AllocateQtyPC: '',
        Added: true,
        ItemMaster_Code: line.ItemMaster_Code || _itemCode(line.ItemName) || 0
    });
    G_Page.allocation = Math.max(1, Math.ceil(G_Allocations.length / G_PageSize));
    _renderAllocation();
};


function _bookingChoiceOptions(kind, selected, itemCode, widthCode, thickCode) {
    var html = '<option value="0">Select</option>';
    var seen = {};
    G_Lines.forEach(function (line) {
        var lineItem = line.ItemMaster_Code || _itemCode(line.ItemName) || 0;
        if (kind !== 'item' && itemCode && lineItem !== itemCode) return;
        if ((kind === 'thickness' || kind === 'grade') && widthCode && (parseInt(line.ItemParameterValueMaster_Code_Width || 0, 10) || 0) !== widthCode) return;
        if (kind === 'grade' && thickCode && (parseInt(line.ItemParameterValueMaster_Code_Thickness || 0, 10) || 0) !== thickCode) return;
        var value = 0;
        var text = '';
        if (kind === 'item') {
            value = lineItem;
            text = line.ItemName || '';
        } else if (kind === 'width') {
            value = parseInt(line.ItemParameterValueMaster_Code_Width || 0, 10) || 0;
            text = _paramName(G_Widths, value);
        } else if (kind === 'thickness') {
            value = parseInt(line.ItemParameterValueMaster_Code_Thickness || 0, 10) || 0;
            text = _paramName(G_Thicknesses, value);
        } else {
            value = parseInt(line.ItemParameterValueMaster_Code_Grade || 0, 10) || 0;
            text = _paramName(G_Grades, value);
        }
        if (!value || !text || seen[value]) return;
        seen[value] = true;
        html += '<option value="' + value + '"' + (value === selected ? ' selected' : '') + '>' + _esc(text) + '</option>';
    });
    return html;
}

function _copyAllocationIdentity(row, lineIndex) {
    var line = G_Lines[lineIndex];
    if (!line) return;
    row.LineIndex = lineIndex;
    row.RMOrderBookingTransaction_Code = line.Code || 0;
    row.ItemName = line.ItemName || '';
    row.ItemMaster_Code = line.ItemMaster_Code || _itemCode(line.ItemName) || 0;
    row.ItemParameterValueMaster_Code_Width = line.ItemParameterValueMaster_Code_Width || 0;
    row.ItemParameterValueMaster_Code_Thickness = line.ItemParameterValueMaster_Code_Thickness || 0;
    row.ItemParameterValueMaster_Code_Grade = line.ItemParameterValueMaster_Code_Grade || 0;
    row.Plant = line.Plant || '';
    row.QtyMT = _remainingQtyForLine(lineIndex, row);
    if (_num(row.AllocateQty) > _num(row.QtyMT)) row.AllocateQty = row.QtyMT;
    row.Added = true;
}

function _applyAllocationPick($el) {
    var $tr = $el.closest('tr');
    _applyAllocationRow($tr, false);
    var index = parseInt($tr.attr('data-index'), 10);
    var row = G_Allocations[index];
    if (!row) return;
    var itemCode = parseInt($tr.find('.sail-alloc-item').val() || '0', 10) || 0;
    var widthCode = parseInt($tr.find('.sail-alloc-width').val() || '0', 10) || 0;
    var thickCode = parseInt($tr.find('.sail-alloc-thickness').val() || '0', 10) || 0;
    var gradeCode = parseInt($tr.find('.sail-alloc-grade').val() || '0', 10) || 0;
    var kind = $el.hasClass('sail-alloc-item') ? 'item'
        : ($el.hasClass('sail-alloc-width') ? 'width'
            : ($el.hasClass('sail-alloc-thickness') ? 'thickness' : 'grade'));
    var match = -1;
    G_Lines.forEach(function (line, lineIndex) {
        if (match >= 0) return;
        var lineItem = line.ItemMaster_Code || _itemCode(line.ItemName) || 0;
        if (lineItem !== itemCode) return;
        if (kind === 'item') {
            match = lineIndex;
            return;
        }
        if ((parseInt(line.ItemParameterValueMaster_Code_Width || 0, 10) || 0) !== widthCode) return;
        if (kind === 'width') {
            match = lineIndex;
            return;
        }
        if ((parseInt(line.ItemParameterValueMaster_Code_Thickness || 0, 10) || 0) !== thickCode) return;
        if (kind === 'thickness') {
            match = lineIndex;
            return;
        }
        if ((parseInt(line.ItemParameterValueMaster_Code_Grade || 0, 10) || 0) === gradeCode) match = lineIndex;
    });
    if (match >= 0) _copyAllocationIdentity(row, match);
    else row.Added = true;
    _renderAllocation();
}

window.RemoveRMOrderBookingAllocationRow = function (index) {
    _withRight('Allocation', function () {
        _captureVisibleLinks();
        if (index < 0 || index >= G_Allocations.length) return;
        if (G_Allocations[index].Added !== true) return;
        G_Allocations.splice(index, 1);
        if (G_Page.allocation > Math.max(1, Math.ceil(G_Allocations.length / G_PageSize))) {
            G_Page.allocation = Math.max(1, Math.ceil(G_Allocations.length / G_PageSize));
        }
        _renderAllocation();
        if (G_Booking.code) _saveAllocations(false, false);
    });
};

window.RemoveRMOrderBookingLine = function (index) {
    if (G_FormMode === 'View') return;
    if (G_Lines[index] && _lineLocked(G_Lines[index])) return;
    _withRight(G_Booking.code > 0 ? 'Edit' : 'New', function () {
        _captureVisibleLines();
        G_Lines.splice(index, 1);
        if (!G_Lines.length) G_Lines.push(_blankLine());
        _renderAll();
    });
};

window.OpenSailQuantity = function (index) {
    _captureVisibleLines();
    var line = G_Lines[index];
    if (!line) return;
    $('#hfSailQuantityIndex').val(index);
    $('#lblSailQuantityLine').text((line.ItemName || 'Line') + ' · ' + (line.Grade || '') + ' · booked ' + _fmt(line.BookingQuantity) + ' MT');
    $('#txtSailApprovedQty').val(line.ApprovedQuantity || 0);
    $('#txtSailRejectedQty').val(line.RejectedQuantity || 0);
    $('#txtSailReceivedQty').val(line.ReceivedQuantity || 0);
    _sailModal('dvSailQuantityModal', 'show');
};

window.SaveSailQuantity = function () {
    var index = parseInt($('#hfSailQuantityIndex').val() || '-1', 10);
    if (!G_Lines[index]) return;
    G_Lines[index].ApprovedQuantity = _num($('#txtSailApprovedQty').val());
    G_Lines[index].RejectedQuantity = _num($('#txtSailRejectedQty').val());
    G_Lines[index].ReceivedQuantity = _num($('#txtSailReceivedQty').val());
    _sailModal('dvSailQuantityModal', 'hide');
    if (!G_Booking.code) {
        _renderStatus();
        toastr.info('Quantity is kept on the line. Save the booking to store it.');
        return;
    }
    window.SaveRMOrderBooking();
};

window.OpenSailImport = function () {
    _withRight('Allocation', function () {
        _openImport();
    });
};

function _openImport() {
    if (!G_Booking.code) {
        toastr.warning('Save the SAIL booking before importing allocation.');
        return;
    }
    $('#fileSailAllocation').val('');
    $('#txtSailAllocationPaste').val('');
    _sailModal('dvSailImportModal', 'show');
};

function _splitDelimited(line, delimiter) {
    var cells = [];
    var current = '';
    var inQuotes = false;
    for (var i = 0; i < line.length; i++) {
        var character = line[i];
        if (character === '"') {
            if (inQuotes && line[i + 1] === '"') { current += '"'; i++; }
            else inQuotes = !inQuotes;
        } else if (character === delimiter && !inQuotes) {
            cells.push(current);
            current = '';
        } else {
            current += character;
        }
    }
    cells.push(current);
    return cells;
}

function _normHeader(header) {
    return String(header || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function _columnKind(header) {
    var norm = _normHeader(header);
    if (!norm) return '';
    if (norm === 'd3' || norm === 'd4' || norm.indexOf('disatch') >= 0 || norm.indexOf('dispatch') >= 0 || norm.indexOf('balanceqty') >= 0) return '';
    if (norm.indexOf('finalqty') >= 0) return 'allocate';
    if (norm.indexOf('allocate') >= 0) return 'allocate';
    if (norm.indexOf('d1d2') >= 0) return 'size';
    if (norm.indexOf('product') >= 0 || norm === 'item' || norm.indexOf('itemname') >= 0) return 'item';
    if (norm.indexOf('mpno') >= 0 || norm.indexOf('mpnumber') >= 0 || norm === 'mp') return 'mp';
    if (norm.indexOf('plant') >= 0) return 'plant';
    if (norm.indexOf('grade') >= 0 || norm.indexOf('quality') >= 0) return 'grade';
    if (norm.indexOf('thick') >= 0 || norm === 'd1' || norm === 'thk') return 'thickness';
    if (norm.indexOf('width') >= 0 || norm === 'd2') return 'width';
    if (norm === 'qtymt' || norm === 'qty' || norm.indexOf('finalqty') >= 0 || norm.indexOf('bookingqty') >= 0) return 'qty';
    return '';
}

function _parseAllocationText(text) {
    var rawLines = String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/);
    var delimiter = text.indexOf('\t') >= 0 ? '\t' : ',';
    var matrix = [];
    rawLines.forEach(function (line) {
        if (String(line || '').trim() === '') return;
        matrix.push(_splitDelimited(line, delimiter).map(function (cell) { return String(cell || '').trim(); }));
    });
    if (!matrix.length) return [];

    var headerRow = -1;
    var bestScore = 0;
    var scanLimit = Math.min(matrix.length, 25);
    for (var scan = 0; scan < scanLimit; scan++) {
        var score = 0;
        var seen = {};
        matrix[scan].forEach(function (cell) {
            var kind = _columnKind(cell);
            if (kind && !seen[kind]) {
                seen[kind] = true;
                score++;
            }
        });
        if (score > bestScore) {
            bestScore = score;
            headerRow = scan;
        }
    }

    var columns = { item: -1, grade: -1, plant: -1, mp: -1, thickness: -1, width: -1, size: -1, qty: -1, allocate: -1, allocatepc: -1, pc: -1 };
    var dataStart = 0;
    if (bestScore >= 2 && headerRow >= 0) {
        matrix[headerRow].forEach(function (cell, index) {
            var kind = _columnKind(cell);
            if (kind && columns[kind] < 0) columns[kind] = index;
        });
        dataStart = headerRow + 1;
    } else {
        columns = { item: 0, thickness: 1, width: 2, grade: 3, plant: 4, mp: 5, qty: 6, pc: 7, allocate: 8, allocatepc: -1, size: -1 };
        dataStart = 0;
        if (matrix.length > 1 && _columnKind(matrix[0][0])) dataStart = 1;
    }

    var cellAt = function (cells, index) {
        if (index < 0 || index >= cells.length) return '';
        return String(cells[index] || '').trim();
    };
    var rows = [];
    for (var lineNo = dataStart; lineNo < matrix.length; lineNo++) {
        var cells = matrix[lineNo];
        var itemName = cellAt(cells, columns.item);
        var mpNumber = cellAt(cells, columns.mp);
        var plant = cellAt(cells, columns.plant);
        var thicknessText = cellAt(cells, columns.thickness);
        var widthText = cellAt(cells, columns.width);
        var gradeText = cellAt(cells, columns.grade);
        var sizeText = cellAt(cells, columns.size);
        if (sizeText && (!thicknessText || !widthText)) {
            var sizeParts = sizeText.split('/');
            if (sizeParts.length >= 2) {
                thicknessText = sizeParts[0].trim();
                widthText = sizeParts[1].trim();
            }
        }
        var qtyMt = columns.qty >= 0 ? _num(cellAt(cells, columns.qty)) : 0;
        var qtyPc = columns.pc >= 0 ? (parseInt(_num(cellAt(cells, columns.pc)), 10) || 0) : 0;
        var allocateQty = columns.allocate >= 0 ? _num(cellAt(cells, columns.allocate)) : 0;
        var allocatePc = columns.allocatepc >= 0 ? (parseInt(_num(cellAt(cells, columns.allocatepc)), 10) || 0) : 0;
        if (!itemName && !mpNumber && !plant && !qtyMt && !qtyPc && !allocateQty && !allocatePc) continue;
        rows.push({
            ItemName: itemName,
            WidthText: widthText,
            ThicknessText: thicknessText,
            GradeText: gradeText,
            ItemParameterValueMaster_Code_Thickness: _paramCode(G_Thicknesses, thicknessText),
            ItemParameterValueMaster_Code_Width: _paramCode(G_Widths, widthText),
            ItemParameterValueMaster_Code_Grade: _paramCode(G_Grades, gradeText),
            Plant: plant,
            MPNumber: String(mpNumber || '').replace(/\D/g, ''),
            QtyMT: qtyMt,
            QtyPC: qtyPc,
            AllocateQty: allocateQty,
            AllocateQtyPC: allocatePc
        });
    }
    return rows;
}

function _sameText(left, right) {
    return String(left || '').trim().toLowerCase() === String(right || '').trim().toLowerCase();
}

function _dimensionMatches(excelText, excelCode, lineCode, list) {
    var lineValue = parseInt(lineCode || 0, 10) || 0;
    var excelValue = parseInt(excelCode || 0, 10) || 0;
    if (excelValue && lineValue && excelValue === lineValue) return true;
    var lineText = _paramName(list, lineValue);
    var excelMeasure = _measureKey(excelText);
    var lineMeasure = _measureKey(lineText);
    if (excelMeasure && lineMeasure && excelMeasure === lineMeasure) return true;
    var excelKey = _textKey(excelText);
    var lineKey = _textKey(lineText);
    return !!(excelKey && lineKey && excelKey === lineKey);
}

function _lineMatchesImport(line, row) {
    if (!_itemKey(row.ItemName) || _itemKey(row.ItemName) !== _itemKey(line.ItemName)) return false;
    if (!_dimensionMatches(row.WidthText, row.ItemParameterValueMaster_Code_Width, line.ItemParameterValueMaster_Code_Width, G_Widths)) return false;
    if (!_dimensionMatches(row.ThicknessText, row.ItemParameterValueMaster_Code_Thickness, line.ItemParameterValueMaster_Code_Thickness, G_Thicknesses)) return false;
    if (!_dimensionMatches(row.GradeText, row.ItemParameterValueMaster_Code_Grade, line.ItemParameterValueMaster_Code_Grade, G_Grades)) return false;
    return true;
}

function _linkImportedRows(rows) {
    var linked = [];
    rows.forEach(function (row) {
        var matchIndex = -1;
        G_Lines.forEach(function (line, index) {
            if (matchIndex >= 0) return;
            if (_lineMatchesImport(line, row)) matchIndex = index;
        });
        if (matchIndex < 0) return;
        var line = G_Lines[matchIndex];
        linked.push({
            Code: 0,
            RMOrderBookingMaster_Code: G_Booking.code,
            RMOrderBookingTransaction_Code: line.Code || 0,
            LineIndex: matchIndex,
            ItemName: line.ItemName || row.ItemName || '',
            ItemMaster_Code: line.ItemMaster_Code || _itemCode(line.ItemName) || 0,
            ItemParameterValueMaster_Code_Width: line.ItemParameterValueMaster_Code_Width || 0,
            ItemParameterValueMaster_Code_Thickness: line.ItemParameterValueMaster_Code_Thickness || 0,
            ItemParameterValueMaster_Code_Grade: line.ItemParameterValueMaster_Code_Grade || 0,
            Plant: line.Plant || '',
            MPNumber: String(row.MPNumber || '').replace(/\D/g, ''),
            QtyMT: _num(line.QtyMT),
            AllocateQty: _num(row.AllocateQty)
        });
    });
    return linked;
}

function _allocationHasEntry(row) {
    var mpNo = String(row.MPNumber || '').replace(/\D/g, '');
    return mpNo.length > 0 || _num(row.AllocateQty) > 0;
}

function _allocationMissing(row) {
    var missing = [];
    var mpNo = String(row.MPNumber || '').trim();
    if (mpNo && !/^\d+$/.test(mpNo)) missing.push('MP No. as a whole number');
    return missing;
}

function _importRowsOverLineQty(linked) {
    var groups = {};
    linked.forEach(function (row, index) {
        var key = String(row.LineIndex);
        if (!groups[key]) groups[key] = [];
        groups[key].push(index);
    });
    var indexes = {};
    var messages = [];
    Object.keys(groups).forEach(function (key) {
        var rowIndexes = groups[key];
        if (rowIndexes.length < 2) return;
        var lineIndex = parseInt(key, 10);
        var line = G_Lines[lineIndex];
        if (!line) return;
        var limit = _num(line.QtyMT);
        var total = 0;
        rowIndexes.forEach(function (index) { total += _num(linked[index].AllocateQty); });
        total = Math.round(total * 1000) / 1000;
        if (total <= limit + 0.0005) return;
        var running = 0;
        rowIndexes.forEach(function (index) {
            var qty = _num(linked[index].AllocateQty);
            if (running + qty > limit + 0.0005) indexes[index] = true;
            else running = Math.round((running + qty) * 1000) / 1000;
        });
        messages.push(_lineLabel(line, lineIndex) + ': Final Qty ' + _fmt(total) + ', Qty MT ' + _fmt(limit));
    });
    return { indexes: indexes, messages: messages };
}

function _allocationOver(row) {
    var over = [];
    if (_num(row.AllocateQty) > _num(row.QtyMT) + 0.0005) over.push('Allocate Qty MT cannot be more than Qty MT');
    return over;
}

function _validateAllocations() {
    for (var i = 0; i < G_Allocations.length; i++) {
        if (!_allocationHasEntry(G_Allocations[i])) continue;
        var over = _allocationOver(G_Allocations[i]);
        if (over.length) {
            toastr.warning('Allocation row ' + (i + 1) + ': ' + over.join('. ') + '.');
            return false;
        }
        var missing = _allocationMissing(G_Allocations[i]);
        if (!missing.length) continue;
        toastr.warning('Allocation row ' + (i + 1) + ' needs ' + missing.join(', ') + '.');
        return false;
    }
    return true;
}

function _saveAllocations(showSuccess, reload) {
    if (reload === undefined) reload = true;
    _bindAllocationFromBooking();
    if (showSuccess && !_validateAllocations()) return;
    _capAllocationTotals(false);
    if (!G_Booking.code) {
        if (showSuccess) toastr.warning('Save the RM order booking before importing allocation.');
        return;
    }
    var payload = Object.assign(_emptySaveBody(), {
        Code: G_Booking.code,
        Mode: 'SAVEALLOCATION',
        Allocations: G_Allocations.filter(_allocationHasEntry).map(function (row) {
            return {
                Code: 0,
                RMOrderBookingMaster_Code: G_Booking.code,
                RMOrderBookingTransaction_Code: row.RMOrderBookingTransaction_Code || 0,
                ItemParameterValueMaster_Code_Width: parseInt(row.ItemParameterValueMaster_Code_Width || 0, 10) || 0,
                ItemParameterValueMaster_Code_Thickness: parseInt(row.ItemParameterValueMaster_Code_Thickness || 0, 10) || 0,
                ItemParameterValueMaster_Code_Grade: parseInt(row.ItemParameterValueMaster_Code_Grade || 0, 10) || 0,
                Plant: row.Plant || '',
                MPNumber: row.MPNumber || '',
                QtyMT: _num(row.QtyMT),
                AllocateQty: _num(row.AllocateQty)
            };
        })
    });
    if (typeof Showloader === 'function') Showloader();
    RMOrderBookingService.SaveRMOrderBooking(JSON.stringify(payload)).then(function (res) {
        if (typeof HideLoader === 'function') HideLoader();
        var output = _output(res);
        if (output.status === 'Y') {
            if (showSuccess) toastr.success(output.msg || 'Allocation saved.');
            if (reload) _loadBooking(G_Booking.code);
        } else {
            toastr.warning(output.msg || 'Allocation was not saved.');
        }
    }).catch(function () {
        if (typeof HideLoader === 'function') HideLoader();
    });
}

function _excelToCsv(buffer) {
    if (typeof XLSX === 'undefined') return '';
    var workbook = XLSX.read(buffer, { type: 'array' });
    var best = '';
    var bestLines = 0;
    workbook.SheetNames.forEach(function (name) {
        var csv = XLSX.utils.sheet_to_csv(workbook.Sheets[name], { blankrows: false });
        var count = String(csv || '').split(/\r?\n/).filter(function (line) { return line.trim() !== ''; }).length;
        if (count > bestLines) {
            best = csv;
            bestLines = count;
        }
    });
    return best;
}

window.ImportSailAllocation = function () {
    var file = document.getElementById('fileSailAllocation').files[0];
    var pasted = $('#txtSailAllocationPaste').val() || '';
    var readText = function (text) {
        _captureVisibleLines();
        var parsed = _parseAllocationText(text);
        if (!parsed.length) {
            toastr.warning('No allocation rows were found. Check the SAIL portal headers.');
            return;
        }
        var linked = _linkImportedRows(parsed);
        if (!linked.length) {
            toastr.warning('No Excel row matched item, width, thickness and grade.');
            return;
        }
        var over = _importRowsOverLineQty(linked);
        if (over.messages.length) {
            var importOver = window.confirm('Final Qty is more than Qty MT.\n\n' + over.messages.join('\n') + '\n\nImport these rows?\n\nOK = Yes, import the rows.\nCancel = No, do not import these rows.');
            if (!importOver) {
                linked = linked.filter(function (row, index) { return !over.indexes[index]; });
                if (!linked.length) {
                    toastr.warning('Import stopped. Those rows were not imported.');
                    return;
                }
            }
        }
        linked.forEach(function (row) { row.Imported = true; });
        G_Allocations = linked;
        var capped = _capAllocationTotals(false);
        if (capped && !over.messages.length) toastr.warning('Allocate Qty MT cannot be more than Qty MT.');
        _sailModal('dvSailImportModal', 'hide');
        _renderAllocation();
        toastr.info('Allocation is on the screen. Click Save to store it.');
    };
    if (file) {
        var name = String(file.name || '').toLowerCase();
        var reader = new FileReader();
        if (name.endsWith('.xlsx') || name.endsWith('.xls') || name.endsWith('.xltx')) {
            if (typeof XLSX === 'undefined') {
                toastr.warning('Excel reader is not loaded. Paste the sheet instead.');
                return;
            }
            reader.onload = function () { readText(_excelToCsv(reader.result)); };
            reader.readAsArrayBuffer(file);
            return;
        }
        reader.onload = function () { readText(reader.result || ''); };
        reader.readAsText(file);
        return;
    }
    readText(pasted);
};

window.OpenSailChange = function (lineIndex) {
    if (G_FormMode === 'View') return;
    _withRight('Change', function () {
        _openChange(lineIndex);
    });
};

function _openChange(lineIndex) {
    if (!G_Booking.code) {
        toastr.warning('Save the SAIL booking before raising a change.');
        return;
    }
    _captureVisibleLines();
    var line = G_Lines[lineIndex];
    if (!line || !(parseInt(line.Code || 0, 10) > 0)) {
        toastr.warning('Save the booking line before raising a change.');
        return;
    }
    $('#hfSailChangeLine').val(String(lineIndex));
    $('#txtSailChangeLine').val(_lineLabel(line, lineIndex));
    $('#txtSailChangeDate').val(_isoDate(new Date()));
    $('#ddlSailChangeThickness').html(_paramOptions(G_Thicknesses, line.ItemParameterValueMaster_Code_Thickness));
    $('#ddlSailChangeWidth').html(_paramOptions(G_Widths, line.ItemParameterValueMaster_Code_Width));
    $('#ddlSailChangeGrade').html(_paramOptions(G_Grades, line.ItemParameterValueMaster_Code_Grade));
    $('#ddlSailChangePlant').html(_plantOptions(line.AccountMaster_Code, line.Plant));
    $('#txtSailChangeQty').val(line.QtyMT === '' || line.QtyMT == null ? '' : line.QtyMT);
    $('#txtSailChangeReason').val('');
    _bindSearchable($('#dvSailChangeModal'));
    _sailModal('dvSailChangeModal', 'show');
};

function _changeSummary(line, thicknessCode, widthCode, gradeCode, quantity, plant) {
    var parts = [];
    if (thicknessCode > 0 && thicknessCode !== (parseInt(line.ItemParameterValueMaster_Code_Thickness || 0, 10) || 0)) {
        parts.push('Thickness ' + (_paramName(G_Thicknesses, line.ItemParameterValueMaster_Code_Thickness) || '—') + ' → ' + _paramName(G_Thicknesses, thicknessCode));
    }
    if (widthCode > 0 && widthCode !== (parseInt(line.ItemParameterValueMaster_Code_Width || 0, 10) || 0)) {
        parts.push('Width ' + (_paramName(G_Widths, line.ItemParameterValueMaster_Code_Width) || '—') + ' → ' + _paramName(G_Widths, widthCode));
    }
    if (gradeCode > 0 && gradeCode !== (parseInt(line.ItemParameterValueMaster_Code_Grade || 0, 10) || 0)) {
        parts.push('Grade ' + (_paramName(G_Grades, line.ItemParameterValueMaster_Code_Grade) || '—') + ' → ' + _paramName(G_Grades, gradeCode));
    }
    if ((parseInt(plant || 0, 10) || 0) > 0 && (parseInt(plant || 0, 10) || 0) !== (parseInt(line.AccountMaster_Code || 0, 10) || 0)) parts.push('Plant ' + (line.Plant || '—') + ' → ' + (_plantName(plant) || '—'));
    if (quantity > 0 && Math.abs(quantity - _num(line.QtyMT)) >= 0.0001) parts.push('Qty MT ' + _fmt(line.QtyMT) + ' → ' + _fmt(quantity));
    return parts.join('; ');
}

window.SaveSailChange = function () {
    _withRight('Change', function () {
        _saveChange();
    });
};

function _saveChange() {
    var index = parseInt($('#hfSailChangeLine').val() || '-1', 10);
    var line = G_Lines[index];
    if (!line) {
        toastr.warning('Select the booking line.');
        return;
    }
    var reason = ($('#txtSailChangeReason').val() || '').trim();
    if (!reason) {
        toastr.warning('Enter the reason for the change.');
        return;
    }
    var openChange = G_Changes.some(function (row) {
        return row.RMOrderBookingTransaction_Code === (line.Code || 0)
            && (row.SailResponse || 'Pending') === 'Pending';
    });
    if (openChange) {
        toastr.warning('This line already has an open change. Accept or reject it before raising another.');
        return;
    }
    var thicknessCode = parseInt($('#ddlSailChangeThickness').val() || '0', 10) || 0;
    var widthCode = parseInt($('#ddlSailChangeWidth').val() || '0', 10) || 0;
    var gradeCode = parseInt($('#ddlSailChangeGrade').val() || '0', 10) || 0;
    var quantity = _num($('#txtSailChangeQty').val());
    var plant = parseInt($('#ddlSailChangePlant').val() || '0', 10) || 0;
    var summary = _changeSummary(line, thicknessCode, widthCode, gradeCode, quantity, plant);
    if (!summary) {
        toastr.warning('Change the thickness, width, grade, plant or Qty MT.');
        return;
    }
    var payload = Object.assign(_emptySaveBody(), {
        Code: G_Booking.code,
        Mode: 'SAVECHANGE',
        ChangeRequests: [{
            Code: 0,
            RMOrderBookingTransaction_Code: line.Code || 0,
            RMOrderBookingAllocation_Code: 0,
            ChangeDate: $('#txtSailChangeDate').val() || _isoDate(new Date()),
            ChangeSummary: summary,
            Reason: reason,
            SailResponse: 'Pending',
            ItemParameterValueMaster_Code_Width: widthCode,
            ItemParameterValueMaster_Code_Thickness: thicknessCode,
            ItemParameterValueMaster_Code_Grade: gradeCode,
            QtyMT: quantity,
            AccountMaster_Code: plant
        }]
    });
    if (typeof Showloader === 'function') Showloader();
    RMOrderBookingService.SaveRMOrderBooking(JSON.stringify(payload)).then(function (res) {
        if (typeof HideLoader === 'function') HideLoader();
        var output = _output(res);
        if (output.status === 'Y') {
            toastr.success(output.msg || 'Change request saved.');
            _sailModal('dvSailChangeModal', 'hide');
            _loadBooking(G_Booking.code);
        } else {
            toastr.warning(output.msg || 'Change request was not saved.');
        }
    }).catch(function () {
        if (typeof HideLoader === 'function') HideLoader();
    });
};

window.VerifySailChange = function (code, response) {
    if (!code) return;
    var rightName = response === 'Rejected' || response === 'Cancelled' ? 'Reject' : 'Verify';
    _withRight(rightName, function () {
        _verifyChange(code, response);
    });
};

function _verifyChange(code, response) {
    var payload = Object.assign(_emptySaveBody(), {
        Code: code,
        Mode: 'VERIFYCHANGE',
        OtherParameter: response
    });
    if (typeof Showloader === 'function') Showloader();
    RMOrderBookingService.SaveRMOrderBooking(JSON.stringify(payload)).then(function (res) {
        if (typeof HideLoader === 'function') HideLoader();
        var output = _output(res);
        if (output.status === 'Y') {
            toastr.success(output.msg || 'Change updated.');
            _loadBooking(G_Booking.code);
        } else {
            toastr.warning(output.msg || 'Change was not updated.');
        }
    }).catch(function () {
        if (typeof HideLoader === 'function') HideLoader();
    });
};

function _parseChangeSummary(summary) {
    var labels = ['Qty MT', 'Thickness', 'Width', 'Grade', 'Plant'];
    return String(summary || '').split(';').map(function (part) {
        var text = part.trim();
        if (text.indexOf('Qty PC') === 0) return null;
        var arrow = text.indexOf('→');
        if (arrow < 0) return null;
        var left = text.substring(0, arrow).trim();
        var to = text.substring(arrow + 1).trim();
        var label = '';
        labels.forEach(function (name) {
            if (!label && left.indexOf(name) === 0) label = name;
        });
        return {
            label: label || 'Change',
            from: label ? (left.substring(label.length).trim() || '—') : left,
            to: to || '—'
        };
    }).filter(function (item) { return !!item; });
}

function _changeResponseClass(response) {
    if (response === 'Accepted') return 'sail-pill-green';
    if (response === 'Rejected') return 'sail-pill-red';
    return 'sail-pill-amber';
}

window.ViewSailChange = function (code) {
    var row = G_Changes.find(function (change) { return change.Code === code; });
    if (!row) return;
    var response = row.SailResponse || 'Pending';
    var changes = _parseChangeSummary(row.ChangeSummary);
    var changeHtml = changes.map(function (item) {
        return '<div class="chg-row">'
            + '<div class="lbl">' + _esc(item.label) + '</div>'
            + '<div class="chg-from">' + _esc(item.from) + '</div>'
            + '<div class="chg-arrow"><i class="fa fa-arrow-right"></i></div>'
            + '<div class="chg-to">' + _esc(item.to) + '</div>'
            + '</div>';
    }).join('');
    if (!changeHtml) changeHtml = '<div class="chg-reason"><p>' + _esc(row.ChangeSummary || 'No field changes.') + '</p></div>';
    $('#lblSailChangeViewTitle').html('<i class="fa fa-eye me-2"></i>' + _esc(row.ChangeNumber || 'Change'));
    $('#divSailChangeViewBody').html(
        '<div class="chg-meta">'
        + '<div class="chg-meta-card"><span>Date</span><strong>' + _esc(_displayDate(row.ChangeDateIso || row.ChangeDate) || '—') + '</strong></div>'
        + '<div class="chg-meta-card"><span>Line</span><strong>' + _esc(_changeLineLabel(row) || '—') + '</strong></div>'
        + '<div class="chg-meta-card"><span>SAIL response</span><strong><span class="sail-pill ' + _changeResponseClass(response) + '"><span class="sail-dot"></span> ' + _esc(response) + '</span></strong></div>'
        + '</div>'
        + '<div class="chg-reason"><span>Reason</span><p>' + _esc(row.Reason || '—') + '</p></div>'
        + '<div class="chg-section">What changed</div>'
        + changeHtml
    );
    _sailModal('dvSailChangeViewModal', 'show');
};

window.DeleteRMOrderBooking = function () {
    if (!G_Booking.code || G_FormMode === 'View') return;
    _withRight('Delete', function () {
        $('#txtSailDeleteReason').val('');
        $('#lblSailDeleteNo').text(G_Booking.number || '');
        _sailModal('dvSailDeleteModal', 'show');
        setTimeout(function () { $('#txtSailDeleteReason').trigger('focus'); }, 300);
    });
};

window.ConfirmDeleteRMOrderBooking = function () {
    _withRight('Delete', function () {
        _confirmDelete();
    });
};

function _confirmDelete() {
    var reason = ($('#txtSailDeleteReason').val() || '').trim();
    if (!reason) {
        toastr.warning('Enter the reason for delete.');
        return;
    }
    if (typeof Showloader === 'function') Showloader();
    RMOrderBookingService.DeleteRMOrderBooking(G_Booking.code, reason).then(function (res) {
        if (typeof HideLoader === 'function') HideLoader();
        var output = _output(res);
        if (output.status === 'Y') {
            toastr.success(output.msg || 'SAIL booking deleted.');
            _sailModal('dvSailDeleteModal', 'hide');
            window.CloseSailForm();
        } else {
            toastr.warning(output.msg || 'Delete failed.');
        }
    }).catch(function () {
        if (typeof HideLoader === 'function') HideLoader();
    });
};
