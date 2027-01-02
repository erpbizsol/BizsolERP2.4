import { MaintenanceRequestService } from '../../Bizsol.WebERP.UI.Shared/js/JSServices/MaintenanceRequestService.js';
import { BizSolHelperFunction } from '../../Bizsol.WebERP.UI.Shared/js/HelperFunction.js';
import { MenuService } from '../../Bizsol.WebERP.UI.Shared/js/JSServices/MenuServices.js';

/* ================= Data kept on the page ================= */

const page = {
    reportRows: [],
    reportColumns: []
};

/* ================= Small helpers ================= */

function el(id) { return document.getElementById(id); }
function val(id) { return el(id).value.trim(); }
function setVal(id, value) { el(id).value = value == null ? '' : value; }
function setText(id, value) { el(id).textContent = value; }
function int(value) { return parseInt(value, 10) || 0; }
function num(value) { return parseFloat(value) || 0; }
function money(value) { return num(value).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function on(id, eventName, handler) { el(id).addEventListener(eventName, handler); }

function esc(value) {
    return String(value == null ? '' : value)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// Runs an API call behind the page loader and shows an error if it fails.
async function withLoader(work) {
    Showloader();
    try {
        await work();
    } catch (error) {
        console.error(error);
        toastr.error('Something went wrong. Please try again.');
    } finally {
        HideLoader();
    }
}

/* ================= Dates ================= */

function pad(n) { return String(n).padStart(2, '0'); }

function isoDate(date) {
    return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
}

// '2026-12-30T14:05' -> '30-12-2026 14:05'
function showDate(value) {
    if (!value) return '';
    const date = value.slice(0, 10).split('-').reverse().join('-');
    return value.length > 10 ? date + ' ' + value.slice(11, 16) : date;
}

function setDate(id, value) {
    setVal(id + 'Native', value ? value.slice(0, 16) : '');
    setVal(id, showDate(val(id + 'Native')));
}

function openPicker(input) {
    try { input.showPicker(); } catch (error) { input.focus(); }
}

/* ================= Dropdowns ================= */

function optionsHtml(options, placeholder, selected) {
    const current = selected == null ? '' : String(selected).trim();
    return '<option value="">' + esc(placeholder) + '</option>' + options.map(function (option) {
        return '<option value="' + esc(option.value) + '"' + (option.value === current ? ' selected' : '') + '>' + esc(option.text) + '</option>';
    }).join('');
}

// Greys out dropdowns that have nothing selected.
function markPlaceholders() {
    document.querySelectorAll('#mrModule select.mr-control').forEach(function (select) {
        select.classList.toggle('is-placeholder', !select.value);
    });
}

// Keeps the placeholder already written in the view.
function fillSelect(id, options) {
    const select = el(id);
    select.innerHTML = optionsHtml(options, select.options[0].text, select.value);
    select.classList.toggle('is-placeholder', !select.value);
}

function asList(response) {
    if (Array.isArray(response)) return response;
    if (response && Array.isArray(response.data)) return response.data;
    if (response && Array.isArray(response.$values)) return response.$values;
    return [];
}

function machineOptions(rows) {
    return asList(rows).map(function (row) {
        return { value: String(row.Code ?? row.code ?? ''), text: row.Desp || row.desp || row.MachineNo || row.machineNo || '' };
    });
}

function payloadObject(value) {
    if (!value) return {};
    if (Array.isArray(value)) return value[0] || {};
    return typeof value === 'object' ? value : {};
}

function normalizeReport(report) {
    const root = report && typeof report === 'object' ? report : {};
    if (root.Summary || root.summary || root.Rows || root.rows || root.Totals || root.totals) {
        return {
            Summary: payloadObject(root.Summary || root.summary),
            Rows: asList(root.Rows || root.rows),
            Totals: payloadObject(root.Totals || root.totals)
        };
    }

    const list = asList(report);
    const rows = [];
    let summary = {};
    let totals = {};
    list.forEach(function (item) {
        if (!item || typeof item !== 'object') return;
        if (item.RequestsInRange != null || item.requestsInRange != null) {
            summary = item;
            return;
        }
        const requestNo = String(item.RequestNo || item.requestNo || '').trim();
        if (/^total/i.test(requestNo)) {
            totals = item;
            return;
        }
        rows.push(item);
    });
    return { Summary: summary, Rows: rows, Totals: totals };
}

function collectColumns(rows) {
    const columns = [];
    const seen = {};
    rows.forEach(function (row) {
        Object.keys(row || {}).forEach(function (key) {
            if (!seen[key] && !/^(code|costedrows)$/i.test(String(key || '').trim())) {
                seen[key] = true;
                columns.push(key);
            }
        });
    });
    return columns;
}

function hiddenReportColumns(columns) {
    return columns.filter(function (column) {
        return /^(code|costedrows)$/i.test(String(column || '').trim());
    });
}

function visibleReportColumns(columns) {
    const hidden = hiddenReportColumns(columns);
    return columns.filter(function (column) {
        return hidden.indexOf(column) < 0;
    });
}

function cellText(value) {
    return value == null ? '' : String(value).trim();
}

function isDateColumn(name, rows) {
    if (!/date|time/i.test(name)) return false;
    return rows.some(function (row) {
        const text = cellText(row[name]);
        return text !== '' && !isNaN(Date.parse(text));
    });
}

function isNumericColumn(name, rows) {
    let sawValue = false;
    for (let i = 0; i < rows.length; i++) {
        const text = cellText(rows[i][name]).replace(/,/g, '');
        if (!text) continue;
        sawValue = true;
        if (/[a-zA-Z]/.test(text) || isNaN(parseFloat(text)) || !isFinite(text)) return false;
    }
    return sawValue;
}

function isMoneyColumn(name) {
    return /cost|amount|rate|charge|total|price|value/i.test(name);
}

function showGridDate(value) {
    const text = cellText(value);
    if (!text) return '';
    if (/^\d{4}-\d{2}-\d{2}/.test(text)) return showDate(text);
    return text;
}

function toGridRows(rows, columns, dateColumns) {
    return rows.map(function (row) {
        const gridRow = {};
        columns.forEach(function (column) {
            const value = row[column];
            gridRow[column] = dateColumns.indexOf(column) >= 0 ? showGridDate(value) : (value == null ? '' : value);
        });
        return gridRow;
    });
}

function buildGridConfig(rows, columns) {
    const stringFilterColumn = [];
    const numericFilterColumn = [];
    const dateFilterColumn = [];
    const columnAlignment = {};
    const totalColumns = [];
    const fixedDecimalvalue = {};
    const commaColumns = [];

    columns.forEach(function (column) {
        if (isDateColumn(column, rows)) {
            dateFilterColumn.push(column);
            columnAlignment[column] = 'center';
            return;
        }
        if (isNumericColumn(column, rows)) {
            numericFilterColumn.push(column);
            columnAlignment[column] = 'right';
            if (isMoneyColumn(column)) {
                totalColumns.push(column);
                fixedDecimalvalue[column] = 2;
                commaColumns.push(column);
            }
            return;
        }
        stringFilterColumn.push(column);
        columnAlignment[column] = 'left';
    });

    return {
        stringFilterColumn: stringFilterColumn,
        numericFilterColumn: numericFilterColumn,
        dateFilterColumn: dateFilterColumn,
        columnAlignment: columnAlignment,
        totalColumns: totalColumns,
        fixedDecimalvalue: fixedDecimalvalue,
        commaColumns: commaColumns
    };
}

function clearReportGrid() {
    el('tblReportHeader').innerHTML = '';
    el('tblReportBody').innerHTML = '';
    const paginator = el('paginator-tblReport');
    if (paginator) paginator.innerHTML = '';
    el('mrReportEmpty').hidden = false;
    page.reportRows = [];
    page.reportColumns = [];
}

function renderReportGrid(rows) {
    if (!rows.length) {
        clearReportGrid();
        return;
    }

    const columns = collectColumns(rows);
    const hiddenColumns = hiddenReportColumns(columns);
    const config = buildGridConfig(rows, columns);
    const gridRows = toGridRows(rows, columns, config.dateFilterColumn);
    el('mrReportEmpty').hidden = true;
    BizsolCustomFilterGrid.CreateDataTable(
        'tblReportHeader',
        'tblReportBody',
        gridRows,
        false,
        [],
        config.stringFilterColumn,
        config.numericFilterColumn,
        config.dateFilterColumn,
        [],
        hiddenColumns,
        config.columnAlignment,
        true,
        config.totalColumns,
        config.fixedDecimalvalue,
        config.commaColumns,
        'Search report...'
    );
    page.reportRows = gridRows;
    page.reportColumns = visibleReportColumns(columns);
}

/* ================= Rights ================= */

async function hasRight(option) {
    const moduleName = new URLSearchParams(location.search).get('ModuleDesp') || 'Maintenance Request Report';
    const response = await MenuService.CheckModuleOptionRight(moduleName, option, 'N', BizSolHelperFunction.getFinancialYear());
    return !response || response.CheckModuleOptionRight !== 'N';
}

async function loadRights() {
    const canBrowse = await hasRight('View');
    if (!canBrowse) {
        showReportPanel(false);
        toastr.error('You do not have rights for this module.');
    }
    return canBrowse;
}

function showReportPanel(visible) {
    document.querySelectorAll('.mr-panel').forEach(function (panel) {
        panel.classList.toggle('is-hidden', !visible || panel.dataset.panel !== 'report');
    });
    markPlaceholders();
}

/* ================= Report page ================= */

function startReport() {
    showReportPanel(true);
    const today = new Date();
    setDate('txtReportFrom', isoDate(new Date(today.getFullYear(), today.getMonth(), 1)));
    setDate('txtReportTo', isoDate(new Date(today.getFullYear(), today.getMonth() + 1, 0)));

    ['txtReportFrom', 'txtReportTo'].forEach(function (id) {
        const native = el(id + 'Native');
        const label = document.querySelector('label[for="' + id + '"]');
        function openReportPicker() {
            openPicker(native);
        }
        on(id, 'click', openReportPicker);
        if (label) label.addEventListener('click', function (event) {
            event.preventDefault();
            el(id).focus();
            openReportPicker();
        });
        on(id + 'Native', 'change', function () { setDate(id, val(id + 'Native')); loadReport(); });
        on(id, 'change', function () {
            setVal(id + 'Native', val(id).split('-').reverse().join('-'));
            if (val(id + 'Native')) loadReport();
            else toastr.warning('Enter report dates as dd-mm-yyyy.');
        });
    });
    on('ddlReportMachine', 'change', loadReport);
    on('btnShowReport', 'click', loadReport);
    on('btnReportExportCsv', 'click', exportReport);

    MaintenanceRequestService.GetMaintenanceNameList().then(function (rows) { fillSelect('ddlReportMachine', machineOptions(rows)); });
}

function loadReport() {
    withLoader(fetchReport);
}

async function fetchReport() {
    const from = val('txtReportFromNative');
    const to = val('txtReportToNative');
    const machine = int(val('ddlReportMachine'));
    renderReport(normalizeReport(await MaintenanceRequestService.GetCostStockReport(from, to, machine, 'Machine')));
}

function rowNumber(row, keys) {
    for (let i = 0; i < keys.length; i++) {
        if (row[keys[i]] != null && row[keys[i]] !== '') return num(row[keys[i]]);
    }
    return 0;
}

function renderReport(report) {
    const summary = report.Summary || {};
    const rows = report.Rows || [];
    const closedCount = summary.ClosedCount != null ? int(summary.ClosedCount) : rows.filter(function (row) {
        return /close|costed/i.test(String(row.ReportStatus || row.Status || row.status || ''));
    }).length;
    const openCount = summary.OpenCount != null ? int(summary.OpenCount) : Math.max(rows.length - closedCount, 0);
    const totalCost = summary.TotalMaintCost != null ? num(summary.TotalMaintCost) : rows.reduce(function (sum, row) {
        return sum + rowNumber(row, ['TotalCost', 'totalCost', 'Total']);
    }, 0);
    const closedPercent = summary.ClosedPercent != null ? num(summary.ClosedPercent) : (rows.length ? (closedCount * 100 / rows.length) : 0);

    setText('mrKpiReportRequests', summary.RequestsInRange != null ? int(summary.RequestsInRange) : rows.length);
    setText('mrKpiReportOpenSub', '· ' + openCount + ' open');
    setText('mrKpiReportClosed', closedCount);
    setText('mrKpiReportClosedPct', '· ' + Math.round(closedPercent) + '%');
    setText('mrKpiReportTotalCost', '₹ ' + money(totalCost));
    setText('mrKpiReportAvgDown', num(summary.AvgDowntimeHours).toFixed(1) + ' hrs');
    setText('mrReportPeriodLabel', summary.PeriodLabel || val('txtReportFrom') + ' to ' + val('txtReportTo'));
    setText('mrReportCount', rows.length + ' rows');
    renderReportGrid(rows);
}

function exportReport() {
    const columns = page.reportColumns.length ? page.reportColumns : collectColumns(page.reportRows);
    const lines = [columns.join(',')].concat(page.reportRows.map(function (row) {
        return columns.map(function (col) { return '"' + String(row[col] == null ? '' : row[col]).replace(/"/g, '""') + '"'; }).join(',');
    }));
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/csv' }));
    link.download = 'maintenance-cost-stock-report.csv';
    link.click();
}

/* ================= Page start ================= */

on('mrModule', 'change', markPlaceholders);

withLoader(async function () {
    startReport();
    if (!await loadRights()) return;
    await fetchReport();
});
