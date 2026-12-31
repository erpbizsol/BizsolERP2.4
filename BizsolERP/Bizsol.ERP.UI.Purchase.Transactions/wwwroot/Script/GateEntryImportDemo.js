import { VehicleMasterService } from '../../Bizsol.WebERP.UI.Shared/js/JSServices/VehicleMasterService.js';

function GateEntry_IsImportDemoEnabled() {
    return window.importDemo === true || String(window.importDemo).toLowerCase() === 'y' || String(window.importDemo).toLowerCase() === 'true';
}

function GateEntry_ApplyImportDemoVisibility() {
    const btn = document.getElementById('btnGateEntryImportDemo');
    if (btn) {
        btn.style.display = GateEntry_IsImportDemoEnabled() ? 'inline-block' : 'none';
    }
    const ddl = document.getElementById('ddlVehiclesStatusInFectory');
    const selectedValue = ddl ? ddl.value : '';
    if (typeof window.BindddlVehiclesStatusInFectory === 'function') {
        window.BindddlVehiclesStatusInFectory();
    }
    if (!GateEntry_IsImportDemoEnabled() && selectedValue === 'ImportDemoReport') {
        if (ddl) ddl.value = 'all';
        if (typeof window.GateEntryGirdByDates === 'function') {
            window.GateEntryGirdByDates();
        }
    }
}

function GateEntry_SetImportDemo(enabled) {
    window.importDemo = !!enabled;
    GateEntry_ApplyImportDemoVisibility();
}

function GateEntry_AppendImportDemoConfigCheckbox() {
    const wrap = document.getElementById('DivChkSetGateEntryConfiguration');
    if (!wrap || document.getElementById('chkGateEntryImportDemo')) return;

    const col = document.createElement('div');
    col.className = 'col-6';
    col.id = 'DivConfig_ImportDemo';

    const chk = document.createElement('input');
    chk.type = 'checkbox';
    chk.className = 'box_border';
    chk.id = 'chkGateEntryImportDemo';
    chk.checked = GateEntry_IsImportDemoEnabled();
    chk.addEventListener('click', function () {
        GateEntry_SetImportDemo(chk.checked);
        if (window.toastr) {
            toastr.success(chk.checked ? 'Import Demo is on.' : 'Import Demo is off.');
        }
    });

    const label = document.createElement('label');
    label.setAttribute('for', 'chkGateEntryImportDemo');
    label.textContent = 'Import Demo';

    col.appendChild(chk);
    col.appendChild(document.createTextNode('\u00a0'));
    col.appendChild(label);
    wrap.appendChild(col);
}

function GateEntry_HookImportDemoConfigModal() {
    if (typeof window.ShowGateEntryConfigurationModal !== 'function') {
        setTimeout(GateEntry_HookImportDemoConfigModal, 50);
        return;
    }
    if (window.ShowGateEntryConfigurationModal._importDemoHooked) return;

    const original = window.ShowGateEntryConfigurationModal;
    window.ShowGateEntryConfigurationModal = function () {
        original.apply(this, arguments);
        let tries = 0;
        const timer = setInterval(function () {
            tries += 1;
            const wrap = document.getElementById('DivChkSetGateEntryConfiguration');
            if (wrap && wrap.children.length > 0) {
                GateEntry_AppendImportDemoConfigCheckbox();
                clearInterval(timer);
            } else if (tries > 40) {
                clearInterval(timer);
            }
        }, 50);
    };
    window.ShowGateEntryConfigurationModal._importDemoHooked = true;
}

function GateEntry_OpenImportDemoModal() {
    if (!GateEntry_IsImportDemoEnabled()) return;
    const fileInput = document.getElementById('fileGateEntryImportDemo');
    if (fileInput) fileInput.value = '';
    $('#GateEntryImportDemoModal').modal({ backdrop: 'static' });
    $('#GateEntryImportDemoModal').modal('show');
}

function GateEntry_DownloadImportDemoTemplate() {
    if (typeof XLSX === 'undefined') {
        if (window.toastr) toastr.error('Excel library is not loaded.');
        return;
    }
    const rows = [
        { 'Vehicle No': 'UP16HD6372', 'Entry Date': '21/07/2026', 'In Time': '10:46', 'Out Time': '' },
        { 'Vehicle No': 'UP14HT1532', 'Entry Date': '24/08/2026', 'In Time': '14:32', 'Out Time': '18:10' },
        { 'Vehicle No': 'RJ05GB6373', 'Entry Date': '22/10/2026', 'In Time': '09:15', 'Out Time': '16:40' },
        { 'Vehicle No': 'MH12AC12345', 'Entry Date': '23/08/2026', 'In Time': '15:45', 'Out Time': '' },
        { 'Vehicle No': 'DL12AC12345', 'Entry Date': '24/08/2026', 'In Time': '14:56', 'Out Time': '' },
        { 'Vehicle No': 'DL12345', 'Entry Date': '26/08/2026', 'In Time': '12:57', 'Out Time': '' }
    ];
    const sheet = XLSX.utils.json_to_sheet(rows, { header: ['Vehicle No', 'Entry Date', 'In Time', 'Out Time'] });
    sheet['!cols'] = [{ wch: 18 }, { wch: 14 }, { wch: 12 }, { wch: 12 }];
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, 'VehicleDetails');
    XLSX.writeFile(book, 'GateEntry_Vehicle_Import_Template.xlsx');
}

function GateEntry_Pad2(value) {
    return String(value).padStart(2, '0');
}

function GateEntry_NormalizeVehicleNo(value) {
    return String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function GateEntry_ExcelSerialToDate(serial) {
    const utcDays = Math.floor(serial - 25569);
    const utcValue = utcDays * 86400;
    const date = new Date(utcValue * 1000);
    if (isNaN(date.getTime())) return '';
    return date.getUTCFullYear() + '-' + GateEntry_Pad2(date.getUTCMonth() + 1) + '-' + GateEntry_Pad2(date.getUTCDate());
}

function GateEntry_NormalizeDate(value) {
    if (value === null || value === undefined || value === '') return '';
    if (typeof value === 'number' && isFinite(value)) {
        if (value > 20000 && value < 80000) return GateEntry_ExcelSerialToDate(value);
        return '';
    }
    if (Object.prototype.toString.call(value) === '[object Date]' && !isNaN(value.getTime())) {
        return value.getFullYear() + '-' + GateEntry_Pad2(value.getMonth() + 1) + '-' + GateEntry_Pad2(value.getDate());
    }

    const text = String(value).trim();
    if (!text) return '';

    let match = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (match) {
        return match[1] + '-' + GateEntry_Pad2(match[2]) + '-' + GateEntry_Pad2(match[3]);
    }

    match = text.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/);
    if (match) {
        return match[3] + '-' + GateEntry_Pad2(match[2]) + '-' + GateEntry_Pad2(match[1]);
    }

    const parsed = new Date(text);
    if (!isNaN(parsed.getTime())) {
        return parsed.getFullYear() + '-' + GateEntry_Pad2(parsed.getMonth() + 1) + '-' + GateEntry_Pad2(parsed.getDate());
    }
    return '';
}

function GateEntry_NormalizeTime(value) {
    if (value === null || value === undefined || value === '') return '';
    if (typeof value === 'number' && isFinite(value)) {
        const fraction = value % 1;
        if (value >= 0 && value < 1) {
            const totalMinutes = Math.round(fraction * 24 * 60);
            const hours = Math.floor(totalMinutes / 60) % 24;
            const minutes = totalMinutes % 60;
            return GateEntry_Pad2(hours) + ':' + GateEntry_Pad2(minutes);
        }
        if (value > 20000) {
            const serialTime = value % 1;
            return GateEntry_NormalizeTime(serialTime);
        }
    }
    if (Object.prototype.toString.call(value) === '[object Date]' && !isNaN(value.getTime())) {
        return GateEntry_Pad2(value.getHours()) + ':' + GateEntry_Pad2(value.getMinutes());
    }

    const text = String(value).trim();
    const match = text.match(/(\d{1,2}):(\d{2})/);
    if (match) return GateEntry_Pad2(match[1]) + ':' + match[2];

    const datePartSplit = text.split(/\s+/);
    if (datePartSplit.length > 1) return GateEntry_NormalizeTime(datePartSplit[datePartSplit.length - 1]);
    return text;
}

function GateEntry_PickImportValue(row, names) {
    const keys = Object.keys(row || {});
    for (let i = 0; i < names.length; i++) {
        const wanted = names[i].toLowerCase().replace(/[^a-z0-9]/g, '');
        for (let k = 0; k < keys.length; k++) {
            const current = String(keys[k] || '').toLowerCase().replace(/[^a-z0-9]/g, '');
            if (current === wanted) return row[keys[k]];
        }
    }
    return '';
}

function GateEntry_FormatDisplayDate(isoDate) {
    if (!isoDate) return '';
    const parts = isoDate.split('-');
    if (parts.length !== 3) return isoDate;
    return parts[2] + '/' + parts[1] + '/' + parts[0];
}

function GateEntry_GetImportDemoGridRows() {
    if (Array.isArray(window.GateEntryImportDemoSourceRows) && window.GateEntryImportDemoSourceRows.length) {
        return window.GateEntryImportDemoSourceRows;
    }
    if (Array.isArray(window.GateEntryImportDemoGridRows)) {
        return window.GateEntryImportDemoGridRows;
    }
    return [];
}

function GateEntry_NormalizeVehicleMasterList(response) {
    if (!response) return [];
    if (Array.isArray(response)) return response;
    if (Array.isArray(response.$values)) return response.$values;
    if (Array.isArray(response.data)) return response.data;
    if (Array.isArray(response.Data)) return response.Data;
    return [];
}

function GateEntry_IsShowInEscalationYes(value) {
    const flag = String(value == null ? '' : value).trim().toUpperCase();
    return flag === 'Y' || flag === 'YES' || flag === '1' || flag === 'TRUE';
}

function GateEntry_LoadImportDemoEscalationVehicles() {
    return VehicleMasterService.GetVehicleMasterList().then(function (response) {
        const excluded = {};
        GateEntry_NormalizeVehicleMasterList(response).forEach(function (item) {
            const vehicleNo = GateEntry_NormalizeVehicleNo(item.VehicleNo || item.vehicleNo);
            const showFlag = item.ShowInEscalationReport != null ? item.ShowInEscalationReport : item.showInEscalationReport;
            if (vehicleNo && !GateEntry_IsShowInEscalationYes(showFlag)) {
                excluded[vehicleNo] = true;
            }
        });
        window.GateEntryImportDemoEscalationVehicles = excluded;
        return excluded;
    }).catch(function () {
        if (!window.GateEntryImportDemoEscalationVehicles) {
            window.GateEntryImportDemoEscalationVehicles = {};
        }
        return window.GateEntryImportDemoEscalationVehicles;
    });
}

function GateEntry_IsVehicleAllowedInImportReport(vehicleNo) {
    const excluded = window.GateEntryImportDemoEscalationVehicles || {};
    return !excluded[GateEntry_NormalizeVehicleNo(vehicleNo)];
}

function GateEntry_FilterImportDemoReportRows(rows) {
    return (rows || []).filter(function (item) {
        return GateEntry_IsVehicleAllowedInImportReport(item.vehicleNo);
    });
}

function GateEntry_FindMatchingGateEntry(vehicleNo, entryDate) {
    const vehicleKey = GateEntry_NormalizeVehicleNo(vehicleNo);
    const dateKey = GateEntry_NormalizeDate(entryDate);
    if (!vehicleKey || !dateKey) return null;

    const rows = GateEntry_GetImportDemoGridRows();
    for (let i = 0; i < rows.length; i++) {
        const row = rows[i] || {};
        const rowVehicle = GateEntry_NormalizeVehicleNo(row['Vehicle No'] || row.VehicleNo || row['VehicleNo']);
        if (rowVehicle !== vehicleKey) continue;

        const inDate = GateEntry_NormalizeDate(row['Date In Time'] || row.GateEntryDate || row['GateEntryDate']);
        const outDate = GateEntry_NormalizeDate(row['Date Out Time'] || row.GateEntryOutDate || row['GateEntryOutDate']);
        if (inDate === dateKey || outDate === dateKey) {
            return row;
        }
    }
    return null;
}

function GateEntry_EscapeHtml(value) {
    return String(value == null ? '' : value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function GateEntry_RenderImportDemoResult(excelRows) {
    const body = document.getElementById('tbGateEntryImportDemoResultBody');
    if (!body) return;

    let matchCount = 0;
    let missCount = 0;
    let html = '';

    GateEntry_FilterImportDemoReportRows(excelRows).forEach(function (item) {
        const matched = GateEntry_FindMatchingGateEntry(item.vehicleNo, item.entryDate);
        const isMatch = !!matched;
        if (isMatch) matchCount += 1;
        else missCount += 1;

        const gateEntryText = matched
            ? ((matched['Type In'] || '') + ' ' + (matched['Entry No IN'] || matched['Entry No'] || matched.GateEntryNo || '')).trim()
            : '';

        html += '<tr class="' + (isMatch ? 'ge-import-match' : 'ge-import-miss') + '">' +
            '<td>' + GateEntry_EscapeHtml(item.vehicleNo) + '</td>' +
            '<td>' + GateEntry_EscapeHtml(GateEntry_FormatDisplayDate(GateEntry_NormalizeDate(item.entryDate)) || item.entryDate) + '</td>' +
            '<td>' + GateEntry_EscapeHtml(item.inTime) + '</td>' +
            '<td>' + GateEntry_EscapeHtml(item.outTime) + '</td>' +
            '<td>' + GateEntry_EscapeHtml(gateEntryText) + '</td>' +
            '<td>' + (isMatch ? 'Match' : 'Not Match') + '</td>' +
            '</tr>';
    });

    body.innerHTML = html || '<tr><td colspan="6">No vehicle rows found in the uploaded file.</td></tr>';
    const matchEl = document.getElementById('spGateEntryImportDemoMatch');
    const missEl = document.getElementById('spGateEntryImportDemoMiss');
    if (matchEl) matchEl.textContent = 'Match: ' + matchCount;
    if (missEl) missEl.textContent = 'Not Match: ' + missCount;

    $('#GateEntryImportDemoModal').modal('hide');
    $('#GateEntryImportDemoResultModal').modal({ backdrop: 'static' });
    $('#GateEntryImportDemoResultModal').modal('show');
}

function GateEntry_ParseImportDemoWorkbook(workbook) {
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const jsonRows = XLSX.utils.sheet_to_json(sheet, { defval: '', raw: true });
    const parsed = [];

    jsonRows.forEach(function (row) {
        const vehicleNo = String(GateEntry_PickImportValue(row, ['Vehicle No', 'VehicleNo', 'Vehicle Number']) || '').trim();
        const entryDateRaw = GateEntry_PickImportValue(row, ['Entry Date', 'EntryDate', 'Date', 'Gate Entry Date']);
        const inTimeRaw = GateEntry_PickImportValue(row, ['In Time', 'InTime', 'Vehicle In Time', 'Time In']);
        const outTimeRaw = GateEntry_PickImportValue(row, ['Out Time', 'OutTime', 'Vehicle Out Time', 'Time Out']);
        if (!vehicleNo && !entryDateRaw && !inTimeRaw && !outTimeRaw) return;

        parsed.push({
            vehicleNo: vehicleNo,
            entryDate: entryDateRaw,
            inTime: GateEntry_NormalizeTime(inTimeRaw),
            outTime: GateEntry_NormalizeTime(outTimeRaw)
        });
    });

    return parsed;
}

function GateEntry_HandleImportDemoFile(file) {
    if (!file) return;
    if (typeof XLSX === 'undefined') {
        if (window.toastr) toastr.error('Excel library is not loaded.');
        return;
    }

    const name = String(file.name || '').toLowerCase();
    const reader = new FileReader();
    reader.onload = function () {
        try {
            let workbook;
            if (name.endsWith('.csv')) {
                workbook = XLSX.read(reader.result, { type: 'string' });
            } else {
                workbook = XLSX.read(reader.result, { type: 'array' });
            }
            const rows = GateEntry_ParseImportDemoWorkbook(workbook);
            if (!rows.length) {
                if (window.toastr) toastr.warning('No vehicle rows found. Use the template columns: Vehicle No, Entry Date, In Time, Out Time.');
                return;
            }
            if (!GateEntry_GetImportDemoGridRows().length && window.toastr) {
                toastr.warning('Gate Entry list is empty for the current filter. Uploaded rows will show as Not Match.');
            }
            window.GateEntryImportDemoUploadedRows = rows;
            GateEntry_LoadImportDemoEscalationVehicles().then(function () {
                GateEntry_RenderImportDemoResult(rows);
                if ($('#ddlVehiclesStatusInFectory').val() === 'ImportDemoReport') {
                    GateEntry_ShowImportDemoReport();
                }
            });
        } catch (ex) {
            if (window.toastr) toastr.error('Unable to read the uploaded file.');
        }
    };

    if (name.endsWith('.csv')) reader.readAsText(file);
    else reader.readAsArrayBuffer(file);
}

function GateEntry_BindImportDemoFileInput() {
    const fileInput = document.getElementById('fileGateEntryImportDemo');
    if (!fileInput || fileInput._importDemoBound) return;
    fileInput.addEventListener('change', function () {
        const file = fileInput.files && fileInput.files[0];
        GateEntry_HandleImportDemoFile(file);
    });
    fileInput._importDemoBound = true;
}

function GateEntry_GetImportDemoReportRows() {
    if (Array.isArray(window.GateEntryImportDemoUploadedRows) && window.GateEntryImportDemoUploadedRows.length) {
        return window.GateEntryImportDemoUploadedRows;
    }
    return [
        { vehicleNo: 'UP16HD6372', entryDate: '21/07/2026', inTime: '10:46', outTime: '' },
        { vehicleNo: 'UP14HT1532', entryDate: '24/08/2026', inTime: '14:32', outTime: '18:10' },
        { vehicleNo: 'RJ05GB6373', entryDate: '22/10/2026', inTime: '09:15', outTime: '16:40' },
        { vehicleNo: 'MH12AC12345', entryDate: '23/08/2026', inTime: '15:45', outTime: '' },
        { vehicleNo: 'DL12AC12345', entryDate: '24/08/2026', inTime: '14:56', outTime: '' },
        { vehicleNo: 'DL12345', entryDate: '26/08/2026', inTime: '12:57', outTime: '' }
    ];
}

function GateEntry_EnsureImportDemoReportStyle() {
    if (document.getElementById('styleGateEntryImportDemoReport')) return;
    const style = document.createElement('style');
    style.id = 'styleGateEntryImportDemoReport';
    style.textContent = '#tbGateEntyView tbody tr.ge-import-match td{background:#dcfce7 !important;color:#166534 !important;font-weight:600;}' +
        '#tbGateEntyView tbody tr.ge-import-miss td{background:#fee2e2 !important;color:#991b1b !important;font-weight:600;}';
    document.head.appendChild(style);
}

function GateEntry_RenderImportDemoReportGrid(excelRows) {
    GateEntry_EnsureImportDemoReportStyle();
    const header = document.getElementById('tbGateEntyViewHeader');
    const body = document.getElementById('tbGateEntyViewBody');
    const paginator = document.getElementById('paginator-tbGateEntyView');
    if (!header || !body) return;

    header.innerHTML = '<tr>' +
        '<th>Vehicle No</th>' +
        '<th>Entry Date</th>' +
        '<th>In Time</th>' +
        '<th>Out Time</th>' +
        '<th>Gate Entry</th>' +
        '<th>Status</th>' +
        '</tr>';

    let html = '';
    let matchCount = 0;
    GateEntry_FilterImportDemoReportRows(excelRows).forEach(function (item) {
        const matched = GateEntry_FindMatchingGateEntry(item.vehicleNo, item.entryDate);
        const isMatch = !!matched;
        if (isMatch) matchCount += 1;
        const gateEntryText = matched
            ? ((matched['Type In'] || '') + ' ' + (matched['Entry No IN'] || matched['Entry No'] || matched.GateEntryNo || '')).trim()
            : '';
        html += '<tr class="' + (isMatch ? 'ge-import-match' : 'ge-import-miss') + '">' +
            '<td>' + GateEntry_EscapeHtml(item.vehicleNo) + '</td>' +
            '<td>' + GateEntry_EscapeHtml(GateEntry_FormatDisplayDate(GateEntry_NormalizeDate(item.entryDate)) || item.entryDate) + '</td>' +
            '<td>' + GateEntry_EscapeHtml(item.inTime) + '</td>' +
            '<td>' + GateEntry_EscapeHtml(item.outTime) + '</td>' +
            '<td>' + GateEntry_EscapeHtml(gateEntryText) + '</td>' +
            '<td>' + (isMatch ? 'Match' : 'Not Match') + '</td>' +
            '</tr>';
    });

    body.innerHTML = html || '<tr><td colspan="6">No import demo rows to show.</td></tr>';
    if (paginator) paginator.innerHTML = '';
    if ($('#spNoOfVehicles').length) {
        $('#spNoOfVehicles')[0].innerHTML = '<b>' + matchCount + '</b>';
    }
}

function GateEntry_ShowImportDemoReport() {
    if (!GateEntry_IsImportDemoEnabled()) return;
    const reportRows = GateEntry_GetImportDemoReportRows();
    const render = function (sourceRows) {
        window.GateEntryImportDemoGridRows = sourceRows || [];
        window.GateEntryImportDemoSourceRows = sourceRows || [];
        GateEntry_RenderImportDemoReportGrid(reportRows);
        if (typeof HideLoader === 'function') HideLoader();
    };

    if (typeof Showloader === 'function') Showloader();
    const loadSource = (typeof window.GateEntry_LoadImportDemoSourceRows === 'function')
        ? window.GateEntry_LoadImportDemoSourceRows().then(function (response) {
            if (Array.isArray(response) && response.length) return response;
            return window.GateEntryImportDemoSourceRows || window.GateEntryImportDemoGridRows || [];
        }).catch(function () {
            return window.GateEntryImportDemoSourceRows || window.GateEntryImportDemoGridRows || [];
        })
        : Promise.resolve(window.GateEntryImportDemoSourceRows || window.GateEntryImportDemoGridRows || []);

    Promise.all([loadSource, GateEntry_LoadImportDemoEscalationVehicles()]).then(function (result) {
        render(result[0] || []);
    });
}

function GateEntry_HookImportDemoGrid() {
    if (typeof window.GateEntryGirdByDates !== 'function') {
        setTimeout(GateEntry_HookImportDemoGrid, 50);
        return;
    }
    if (window.GateEntryGirdByDates._importDemoHooked) return;
    const original = window.GateEntryGirdByDates;
    window.GateEntryGirdByDates = function () {
        if (GateEntry_IsImportDemoEnabled() && $('#ddlVehiclesStatusInFectory').val() === 'ImportDemoReport') {
            GateEntry_ShowImportDemoReport();
            return;
        }
        return original.apply(this, arguments);
    };
    window.GateEntryGirdByDates._importDemoHooked = true;
}

function GateEntry_InitImportDemo() {
    GateEntry_ApplyImportDemoVisibility();
    GateEntry_BindImportDemoFileInput();
    GateEntry_HookImportDemoConfigModal();
    GateEntry_HookImportDemoGrid();
}

window.GateEntry_OpenImportDemoModal = GateEntry_OpenImportDemoModal;
window.GateEntry_DownloadImportDemoTemplate = GateEntry_DownloadImportDemoTemplate;
window.GateEntry_SetImportDemo = GateEntry_SetImportDemo;
window.GateEntry_ApplyImportDemoVisibility = GateEntry_ApplyImportDemoVisibility;
window.GateEntry_ShowImportDemoReport = GateEntry_ShowImportDemoReport;

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', GateEntry_InitImportDemo);
} else {
    GateEntry_InitImportDemo();
}
