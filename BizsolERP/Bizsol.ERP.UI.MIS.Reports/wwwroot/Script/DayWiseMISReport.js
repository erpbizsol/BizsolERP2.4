import { MISReportsServices } from '../../Bizsol.WebERP.UI.Shared/js/JSServices/MISReportsService.js';
import {
    loadYieldConfiguration,
    getYieldConfigReady,
    applyYieldCellColour,
    getYieldColour
} from '../../Bizsol.WebERP.UI.Shared/js/YieldConfigurationHelper.js';

let lastReportData = null;
let lastReportMode = 'detail';
let _pdfExportCompact = false;

const PDF_LAYOUT = {
    marginMm: 4,
    fontSizePx: '7.5px',
    cellPadding: '1px 3px',
    lineHeight: '1.08',
    minRowPx: 7
};

$(document).ready(function () {
    loadYieldConfiguration();
    $("#ERPHeading").text("MIS Report");
    var today = new Date();
    $('#txtDate').val(today.toISOString().split('T')[0]);

    $('#txtDate').on('keydown', function (e) {
        if (e.key === "Enter") {
            $('#btnShow').trigger('click');
        }
    });

    // Auto-load data whenever the date changes
    $('#txtDate').on('change', function () {
        $('#btnShow').trigger('click');
    });

    $('#selReportType').on('change', function () {
        updateReportHeading();
        $('#btnShow').trigger('click');
    });

    updateReportHeading();

    $('#btnShow').click(function () {
        $(this).prop('hidden', true);
        $('#btnLoading').prop('hidden', false);
        GetReportData();
    });

    $('#btnDownload').click(function (e) {
        e.stopPropagation();
        $('#downloadMenu').toggle();
    });

    $('#downloadMenu').click(function (e) {
        e.stopPropagation();
    });

    $('#btnDownloadExcel').click(function () {
        $('#downloadMenu').hide();
        ExportExcel();
    });

    $('#btnDownloadPdf').click(function () {
        $('#downloadMenu').hide();
        ExportPdf();
    });

    $(document).on('click', function () {
        $('#downloadMenu').hide();
    });

    // Auto-load the report for today's date on page load
    $('#btnShow').trigger('click');
});

function convertDateFormat(dateString) {
    // Input: YYYY-MM-DD, Output: DD-Mon-YYYY
    if (!dateString) return '';
    const [year, month, day] = dateString.split('-');
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return `${day}-${monthNames[parseInt(month) - 1]}-${year}`;
}

function isSummaryReport() {
    return $('#selReportType').val() === 'summary';
}

function updateReportHeading() {
    $("#ERPHeading").text(isSummaryReport() ? "Summary MIS Report" : "MIS Report");
    updateDownloadMenuLabels();
}

function getActiveReportMode() {
    if (isSummaryReport() && $('#divSummaryReportSections').is(':visible')) {
        return 'summary';
    }
    return 'detail';
}

function updateDownloadMenuLabels() {
    const kind = isSummaryReport() ? 'Summary' : 'Detail';
    $('#btnDownloadExcel').html(
        '<i class="fa-solid fa-file-excel" style="color:#1d6f42;"></i> Excel (' + kind + ')'
    );
    $('#btnDownloadPdf').html(
        '<i class="fa-solid fa-file-pdf" style="color:#c0392b;"></i> PDF (' + kind + ')'
    );
}

function pickArray(response, keys) {
    if (!response) return [];
    for (let i = 0; i < keys.length; i++) {
        const val = response[keys[i]];
        if (Array.isArray(val)) return val;
    }
    return [];
}

// Web API GetGroupWiseDayWiseMISReports payload:
// ReceivingData, DispatchData, PipeProductionData, SlittingProductionData,
// ItemWiseSummaryData (yield % shift × mill), YieldData (item-wise slitting)
function normalizeGroupWiseResponse(response) {
    return {
        MRNReceive: pickArray(response, [
            'ReceivingData', 'MRNReceive', 'mrnReceive', 'Receiving'
        ]),
        DispatchSales: pickArray(response, [
            'DispatchData', 'DispatchSales', 'dispatchSales', 'Dispatch'
        ]),
        ProductionData: pickArray(response, [
            'PipeProductionData', 'ProductionData', 'productionData', 'PipeProduction', 'Production'
        ]),
        SlittingShiftSummary: pickArray(response, [
            'SlittingProductionData', 'SlittingShiftSummary', 'slittingShiftSummary',
            'SlittingByShift', 'SlittingShiftData', 'SlittingSummaryByShift'
        ]),
        SlittingItemSummary: pickArray(response, [
            'YieldData', 'SlittingItemSummary', 'slittingItemSummary', 'SlittingByItem',
            'SlittingItemData', 'ItemWiseSlitting', 'SlittingSummaryByItem'
        ]),
        YieldPercentData: pickArray(response, [
            'ItemWiseSummaryData', 'YieldPercentData', 'yieldPercentData',
            'BatchYield', 'YieldHeatMap', 'PVCBatchYield'
        ]),
        RejectionItemData: pickArray(response, [
            'RejectionItemData', 'rejectionItemData', 'RejectionData', 'RejectionItems'
        ]),
        PipeCuttingData: pickArray(response, [
            'PipeCuttingData', 'pipeCuttingData', 'PipeCutting', 'CuttingProduction'
        ])
    };
}

function formatSummaryPcsDisplay(value) {
    return formatIntegerQuantity(value, '0');
}

function formatIntegerQuantity(value, emptyFallback) {
    if (value === null || value === undefined || value === '') {
        return emptyFallback === undefined ? '' : emptyFallback;
    }
    const num = parseFloat(value);
    if (isNaN(num)) return String(value);
    return String(Math.round(num));
}

function shortMachineLabel(machineNo) {
    const s = String(machineNo || '').trim();
    if (!s) return '—';
    const pipeCut = s.match(/pipe\s*cutter\s*[-]?\s*(\d+)/i);
    if (pipeCut) return 'CTL' + pipeCut[1];
    return s.length > 14 ? s.replace(/\s+/g, ' ') : s;
}

function renderPipeCuttingRibbon(rows) {
    const data = rows || [];
    const $section = $('#secSumPipeCutting');
    const $col = $('#colSumPipeCutting');
    const $cols = $('#pipeCuttingCols');

    $cols.empty();

    if (!data.length) {
        $section.hide();
        $col.hide();
        adjustTopFeatureRowLayout();
        return;
    }

    $section.show();
    $col.show();

    const order = data.map(function (r) { return r.MachineNo; });
    const sortedNames = sortMillNames(order.filter(function (v, i, a) { return a.indexOf(v) === i; }));
    const byMachine = {};
    data.forEach(function (r) {
        const key = r.MachineNo;
        if (!byMachine[key]) {
            byMachine[key] = { MachineNo: key, QtyMT: 0, QtyPC: 0 };
        }
        byMachine[key].QtyMT += parseFloat(r.QtyMT) || 0;
        byMachine[key].QtyPC += parseFloat(r.QtyPC) || 0;
    });

    let totalMt = 0;
    let totalPc = 0;

    sortedNames.forEach(function (machine) {
        const row = byMachine[machine];
        if (!row) return;
        totalMt += row.QtyMT;
        totalPc += row.QtyPC;

        const col = document.createElement('div');
        col.className = 'mis-pc-col';

        const lbl = document.createElement('div');
        lbl.className = 'mis-pc-col-label';
        lbl.textContent = shortMachineLabel(row.MachineNo);
        lbl.title = row.MachineNo;

        const mt = document.createElement('div');
        mt.className = 'mis-pc-col-mt';
        mt.textContent = formatSummaryNumeric(row.QtyMT) + ' MT';

        const pc = document.createElement('div');
        pc.className = 'mis-pc-col-pc';
        pc.textContent = '(' + formatSummaryPcsDisplay(row.QtyPC) + ' pcs)';

        col.appendChild(lbl);
        col.appendChild(mt);
        col.appendChild(pc);
        $cols[0].appendChild(col);
    });

    const titleMachines = sortedNames.join(', ');
    $('#pipeCuttingTitle').text(
        titleMachines
            ? 'Cutting Production ' + titleMachines
            : 'Cutting Production'
    );
    $('#pipeCuttingTotalMt').text(formatSummaryNumeric(totalMt) + ' MT');
    $('#pipeCuttingTotalPc').text('(' + formatSummaryPcsDisplay(totalPc) + ' pcs)');

    adjustTopFeatureRowLayout();
}

function adjustTopFeatureRowLayout() {
    const rejVisible = $('#colSumRejection').is(':visible') && $('#secSumRejection').is(':visible');
    const cutVisible = $('#colSumPipeCutting').is(':visible') && $('#secSumPipeCutting').is(':visible');
    $('#colSumRejection').removeClass('col-lg-6 col-lg-12');
    $('#colSumPipeCutting').removeClass('col-lg-6 col-lg-12');
    if (rejVisible && cutVisible) {
        $('#colSumRejection').addClass('col-lg-6');
        $('#colSumPipeCutting').addClass('col-lg-6');
    } else if (rejVisible) {
        $('#colSumRejection').addClass('col-lg-12');
    } else if (cutVisible) {
        $('#colSumPipeCutting').addClass('col-lg-12');
    }
}

function findQtyMtColumn(headers) {
    return headers.find(function (h) {
        const k = normalizeColName(h);
        return k === 'qtymt' || k === 'weightinmt' || (k.indexOf('qty') !== -1 && k.indexOf('mt') !== -1);
    }) || null;
}

function findWeightMtColumn(headers) {
    return headers.find(function (h) {
        const k = String(h || '').toLowerCase().replace(/[\s._%]/g, '');
        return k.indexOf('weight') !== -1 && k.indexOf('mt') !== -1;
    }) || null;
}

function sumColumn(data, columnKey) {
    if (!columnKey || !data || !data.length) return 0;
    return data.reduce(function (sum, row) {
        const num = parseFloat(row[columnKey]);
        return sum + (isNaN(num) ? 0 : num);
    }, 0);
}

function normalizeSlittingShiftRows(rows) {
    return (rows || []).map(function (row) {
        const copy = Object.assign({}, row);
        if (copy.ShiftName !== undefined && copy.Shift === undefined) {
            copy.Shift = copy.ShiftName;
            delete copy.ShiftName;
        }
        return copy;
    });
}

const SUMMARY_DECIMAL_PLACES = 3;
const SUMMARY_YIELD_DECIMAL_PLACES = 2;

function isSummaryLabelColumn(key) {
    if (!key) return false;
    if (isSerialColumn(key)) return true;
    const k = normalizeColName(key);
    return k === 'shift' || k === 'shiftname' || k === 'itemname' ||
        (k.indexOf('item') !== -1 && k.indexOf('name') !== -1);
}

function formatSummaryNumeric(value, decimalPlaces) {
    if (value === null || value === undefined || value === '') return '';
    const num = parseFloat(value);
    if (isNaN(num)) return String(value);
    const places = decimalPlaces === undefined ? SUMMARY_DECIMAL_PLACES : decimalPlaces;
    return num.toFixed(places);
}

function isSummaryYieldValueColumn(key, cellOpts) {
    if (isYieldColumn(key)) return true;
    if (cellOpts && cellOpts.yieldHeatmap && key && !isSummaryLabelColumn(key)) {
        return true;
    }
    return false;
}

function formatSummaryCellValue(value, key, cellOpts) {
    if (value === null || value === undefined) return '';
    if (isSummaryLabelColumn(key)) {
        const str = String(value);
        if (/^\d{4}-\d{2}-\d{2}T/.test(str)) return str.split('T')[0];
        return str;
    }
    if (isNumericValue(value)) {
        if (isPcsColumn(key)) {
            return formatIntegerQuantity(value);
        }
        if (isSummaryYieldValueColumn(key, cellOpts)) {
            return formatSummaryNumeric(value, SUMMARY_YIELD_DECIMAL_PLACES);
        }
        return formatSummaryNumeric(value);
    }
    return String(value);
}

function formatSummaryTotalValue(key, sum) {
    if (isSummaryLabelColumn(key) || isYieldColumn(key)) return '';
    if (isPcsColumn(key)) {
        return formatIntegerQuantity(sum);
    }
    return Number(sum).toFixed(SUMMARY_DECIMAL_PLACES);
}

function orderMatrixHeadersShiftFirst(headers, shiftKey) {
    if (!headers || !headers.length) return [];
    if (!shiftKey || headers.indexOf(shiftKey) === -1) return headers.slice();
    return [shiftKey].concat(headers.filter(function (h) { return h !== shiftKey; }));
}

function renderSummaryFlatTable(headerId, bodyId, footId, noDataId, data, options) {
    const opts = options || {};
    const $header = $('#' + headerId);
    const $body = $('#' + bodyId);
    const $foot = $('#' + footId);
    const $noData = $('#' + noDataId);
    const $table = $header.closest('table');

    $header.empty();
    $body.empty();
    $foot.empty();

    if (!data || data.length === 0) {
        $table.hide();
        $noData.show();
        return 0;
    }

    $noData.hide();
    $table.show();

    const sourceHeaders = Object.keys(data[0]);
    const renameMap = opts.rename || {};
    const displayHeaders = sourceHeaders.filter(function (h) {
        if (opts.hideSerial && isSerialColumn(h)) return false;
        return true;
    }).map(function (h) {
        return renameMap[h] || h;
    });

    const numericCols = getNumericColumns(data, sourceHeaders);
    const isRightAligned = makeAlignChecker(numericCols);
    const isTotalable = makeTotalChecker(numericCols);
    const totals = {};
    displayHeaders.forEach(function (dispKey) {
        const srcKey = Object.keys(renameMap).find(function (k) { return renameMap[k] === dispKey; }) || dispKey;
        if (isTotalable(srcKey)) totals[dispKey] = 0;
    });

    displayHeaders.forEach(function (key) {
        const th = document.createElement('th');
        th.textContent = key;
        $header[0].appendChild(th);
    });

    data.forEach(function (row) {
        const tr = document.createElement('tr');
        displayHeaders.forEach(function (dispKey) {
            const srcKey = Object.keys(renameMap).find(function (k) { return renameMap[k] === dispKey; }) || dispKey;
            const td = document.createElement('td');
            td.textContent = formatSummaryCellValue(row[srcKey], srcKey, null);
            if (isRightAligned(srcKey) || isYieldColumn(srcKey)) td.style.textAlign = 'right';
            if (isYieldColumn(srcKey)) applyYieldCellColour(td, row[srcKey]);
            tr.appendChild(td);
            if (isTotalable(srcKey)) {
                const num = parseFloat(row[srcKey]);
                if (!isNaN(num)) totals[dispKey] += num;
            }
        });
        $body[0].appendChild(tr);
    });

    const footTr = document.createElement('tr');
    buildTotalRowCells(displayHeaders, totals, function (key) {
        const srcKey = Object.keys(renameMap).find(function (k) { return renameMap[k] === key; }) || key;
        return isTotalable(srcKey);
    }, function (key) {
        const srcKey = Object.keys(renameMap).find(function (k) { return renameMap[k] === key; }) || key;
        return isRightAligned(srcKey);
    }, 'Total', opts.footerBg || '#1f4e8c', formatSummaryTotalValue).forEach(function (td) {
        td.style.color = '#fff';
        footTr.appendChild(td);
    });
    $foot[0].appendChild(footTr);
    $foot.attr('class', opts.footerClass || 'mis-sum-tfoot-default');

    const wtKey = findWeightMtColumn(sourceHeaders);
    return sumColumn(data, wtKey);
}

function renderSummaryMatrixTable(headerId, bodyId, footId, noDataId, data, options) {
    const opts = options || {};
    const $header = $('#' + headerId);
    const $body = $('#' + bodyId);
    const $foot = footId ? $('#' + footId) : $();
    const $noData = $('#' + noDataId);
    const $table = $header.closest('table');

    $header.empty();
    $body.empty();
    if ($foot.length) $foot.empty();

    if (!data || data.length === 0) {
        $table.hide();
        $noData.show();
        return 0;
    }

    $noData.hide();
    $table.show();

    const rawHeaders = Object.keys(data[0]);
    const shiftKey = rawHeaders.find(function (h) {
        const k = normalizeColName(h);
        return k === 'shift' || k === 'shiftname';
    }) || rawHeaders[0];
    const headers = orderMatrixHeadersShiftFirst(rawHeaders, shiftKey);

    const numericCols = getNumericColumns(data, rawHeaders);
    const isRightAligned = makeAlignChecker(numericCols);
    const isTotalable = makeTotalChecker(numericCols);
    const totals = {};
    headers.forEach(function (key) {
        if (key !== shiftKey && isTotalable(key)) totals[key] = 0;
    });

    headers.forEach(function (key) {
        const th = document.createElement('th');
        th.textContent = key === shiftKey ? 'Shift' : key;
        $header[0].appendChild(th);
    });

    let productionGrandTotal = 0;

    data.forEach(function (row) {
        const shiftVal = String(row[shiftKey] || '').trim();
        const tr = document.createElement('tr');
        if (shiftVal.toLowerCase() === 'avg') tr.className = 'row-avg';

        const summaryCellOpts = { yieldHeatmap: !!opts.yieldHeatmap };

        headers.forEach(function (key) {
            const td = document.createElement('td');
            td.textContent = formatSummaryCellValue(row[key], key, summaryCellOpts);
            if (key !== shiftKey && (isRightAligned(key) || isYieldColumn(key))) {
                td.style.textAlign = 'right';
            }
            if (opts.yieldHeatmap && key !== shiftKey) {
                applyYieldCellColour(td, row[key]);
            } else if (isYieldColumn(key)) {
                applyYieldCellColour(td, row[key]);
            }
            tr.appendChild(td);

            if (key !== shiftKey && isTotalable(key)) {
                const num = parseFloat(row[key]);
                if (!isNaN(num)) totals[key] += num;
            }
        });
        $body[0].appendChild(tr);
    });

    if ($foot.length && opts.showTotalRow !== false) {
        const footTr = document.createElement('tr');
        headers.forEach(function (key, idx) {
            const td = document.createElement('td');
            td.style.fontWeight = 'bold';
            td.style.color = '#fff';
            td.style.backgroundColor = opts.footerBg || '#1f4e8c';
            if (key === shiftKey) {
                td.textContent = 'Total';
            } else if (isTotalable(key)) {
                td.textContent = formatSummaryTotalValue(key, totals[key] || 0);
                td.style.textAlign = 'right';
            } else {
                td.textContent = '';
            }
            footTr.appendChild(td);
        });
        $foot[0].appendChild(footTr);
    }

    const totalCol = headers.find(function (h) {
        return normalizeColName(h) === 'total';
    });
    if (totalCol) {
        productionGrandTotal = sumColumn(data, totalCol);
    } else {
        productionGrandTotal = Object.keys(totals).reduce(function (s, k) {
            return s + (totals[k] || 0);
        }, 0);
    }

    return productionGrandTotal;
}

function renderSummaryReport(data, dateVal) {
    $('#divReportSections').hide();
    $('#divSummaryReportSections').show();
    $('#lblSummaryDate').text(convertDateFormat(dateVal) || dateVal);

    const rejectionRows = data.RejectionItemData || [];
    const rejectionMt = renderSummaryFlatTable(
        'tblSumRejection-header', 'tblSumRejection-body', 'tblSumRejection-foot', 'noSumRejection',
        rejectionRows,
        {
            hideSerial: true,
            footerClass: 'mis-sum-tfoot-rejection',
            footerBg: '#c55a11',
            rename: { ItemName: 'Item Name', QtyMT: 'Qty MT', QtyPC: 'Qty PC' }
        }
    );
    if (!rejectionRows.length) {
        $('#secSumRejection').hide();
        $('#colSumRejection').hide();
    } else {
        $('#secSumRejection').show();
        $('#colSumRejection').show();
    }

    renderPipeCuttingRibbon(data.PipeCuttingData);
    adjustTopFeatureRowLayout();

    const receiveMt = renderSummaryFlatTable(
        'tblSumReceive-header', 'tblSumReceive-body', 'tblSumReceive-foot', 'noSumReceive',
        data.MRNReceive,
        { hideSerial: true, footerClass: 'mis-sum-tfoot-receive', footerBg: '#005495' }
    );

    const dispatchMt = renderSummaryFlatTable(
        'tblSumDispatch-header', 'tblSumDispatch-body', 'tblSumDispatch-foot', 'noSumDispatch',
        data.DispatchSales,
        { hideSerial: true, footerClass: 'mis-sum-tfoot-dispatch', footerBg: '#1e7e34' }
    );

    const slittingShiftRows = normalizeSlittingShiftRows(data.SlittingShiftSummary);

    renderSummaryMatrixTable(
        'tblSumSlittingShift-header', 'tblSumSlittingShift-body', 'tblSumSlittingShift-foot',
        'noSumSlittingShift', slittingShiftRows,
        { showTotalRow: true, footerClass: 'mis-sum-tfoot-production', footerBg: '#5b4099' }
    );

    const productionMt = renderSummaryMatrixTable(
        'tblSumPipeProduction-header', 'tblSumPipeProduction-body', 'tblSumPipeProduction-foot',
        'noSumPipeProduction', data.ProductionData,
        { showTotalRow: true, footerClass: 'mis-sum-tfoot-production', footerBg: '#5b4099' }
    );

    renderSummaryMatrixTable(
        'tblSumYield-header', 'tblSumYield-body', null,
        'noSumYield', data.YieldPercentData,
        { yieldHeatmap: true, showTotalRow: false }
    );

    renderSummaryFlatTable(
        'tblSumSlittingItem-header', 'tblSumSlittingItem-body', 'tblSumSlittingItem-foot', 'noSumSlittingItem',
        data.SlittingItemSummary,
        {
            hideSerial: true,
            footerClass: 'mis-sum-tfoot-receive',
            footerBg: '#005495',
            rename: { ItemName: 'Item Name' }
        }
    );

    const rejectionTotalMt = rejectionMt || sumColumn(rejectionRows, findQtyMtColumn(
        rejectionRows.length ? Object.keys(rejectionRows[0]) : []
    ));

    $('#kpiReceiveMt').text(receiveMt ? Number(receiveMt).toFixed(3) + ' MT' : '—');
    $('#kpiDispatchMt').text(dispatchMt ? Number(dispatchMt).toFixed(3) + ' MT' : '—');
    $('#kpiProductionMt').text(productionMt ? Number(productionMt).toFixed(3) + ' MT' : '—');
    $('#kpiRejectionMt').text(rejectionTotalMt ? Number(rejectionTotalMt).toFixed(3) + ' MT' : '—');
}

function GetSummaryReportData(dateVal) {
    Promise.all([
        MISReportsServices.GetGroupWiseDayWiseMISReports(dateVal),
        getYieldConfigReady()
    ]).then(function (results) {
        const response = results[0];
        $('#btnShow').prop('hidden', false);
        $('#btnLoading').prop('hidden', true);

        if (!response) {
            toastr.error("No response from server.");
            return;
        }

        const normalized = normalizeGroupWiseResponse(response);
        lastReportMode = 'summary';
        lastReportData = {
            MRNReceive: normalized.MRNReceive,
            ProductionData: normalized.ProductionData,
            DispatchSales: normalized.DispatchSales,
            SlittingData: normalized.SlittingItemSummary,
            SlittingShiftSummary: normalized.SlittingShiftSummary,
            SlittingItemSummary: normalized.SlittingItemSummary,
            YieldPercentData: normalized.YieldPercentData,
            RejectionItemData: normalized.RejectionItemData,
            PipeCuttingData: normalized.PipeCuttingData
        };

        renderSummaryReport(lastReportData, dateVal);
    }).catch(function (error) {
        $('#btnShow').prop('hidden', false);
        $('#btnLoading').prop('hidden', true);
        console.error('Error fetching summary MIS report:', error);
        toastr.error("Error fetching summary report data.");
    });
}

function GetReportData() {
    const dateVal = $('#txtDate').val();

    if (!dateVal) {
        toastr.warning("Please select a Date.");
        $('#btnShow').prop('hidden', false);
        $('#btnLoading').prop('hidden', true);
        return;
    }

    if (isSummaryReport()) {
        GetSummaryReportData(dateVal);
        return;
    }

    const formattedDate = convertDateFormat(dateVal);

    Promise.all([
        MISReportsServices.GetDayWiseMISReports(formattedDate),
        getYieldConfigReady()
    ]).then(function (results) {
        const response = results[0];
        $('#btnShow').prop('hidden', false);
        $('#btnLoading').prop('hidden', true);

        if (!response) {
            toastr.error("No response from server.");
            return;
        }

        lastReportMode = 'detail';
        $('#divSummaryReportSections').hide();
        $('#divReportSections').show();

        const MRNReceive    = response.MRNReceive    || [];
        const ProductionData = response.ProductionData || [];
        const DispatchSales  = response.DispatchSales  || [];
        const SlittingData   = response.SlittingData   || response.SlittingDate || [];

        // Keep last data for PDF / export
        lastReportData = {
            MRNReceive: MRNReceive,
            ProductionData: ProductionData,
            DispatchSales: DispatchSales,
            SlittingData: SlittingData
        };

        RenderSection('tblMRNReceive-header', 'tblMRNReceive-body', 'noMRN', MRNReceive);
        RenderGroupedSection('tblProduction-header', 'tblProduction-body', 'noProduction', ProductionData, 'Machine');
        RenderSection('tblDispatch-header', 'tblDispatch-body', 'noDispatch', DispatchSales);
        RenderSlittingSection('tblSlitting', 'noSlitting', SlittingData);

    }).catch(function (error) {
        $('#btnShow').prop('hidden', false);
        $('#btnLoading').prop('hidden', true);
        console.error('Error fetching MIS report:', error);
        toastr.error("Error fetching report data.");
    });
}

function isDateString(value) {
    return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value);
}

function isNumericValue(value) {
    if (value === null || value === undefined || value === '') return false;
    if (isDateString(value)) return false;
    return !isNaN(parseFloat(value)) && isFinite(value);
}

function normalizeColName(key) {
    return String(key || '').toLowerCase().replace(/[\s._%]/g, '');
}

function isPcsColumn(key) {
    if (!key) return false;
    const k = normalizeColName(key);
    if (k === 'pcs' || k === 'qtypc' || k === 'pcqty' || k === 'qtyinpc') return true;
    if (k.indexOf('pct') !== -1 || k.indexOf('percent') !== -1) return false;
    if (k.indexOf('mt') !== -1) return false;
    if (k.indexOf('qty') !== -1 && k.indexOf('pc') !== -1) return true;
    return k.endsWith('pc') && k.length <= 6;
}

function isYieldColumn(key) {
    const k = normalizeColName(key);
    return k === 'yield' || k === 'yieldpct' || k === 'yieldpercent' || k === 'yeild' || k === 'yeildpct';
}

function formatYieldPct(value) {
    if (value === null || value === undefined || value === '') return '';
    const num = parseFloat(value);
    if (isNaN(num)) return '';
    return num.toFixed(2);
}

function yieldContrastTextColor(hex) {
    if (!hex) return '';
    const h = String(hex).replace('#', '').slice(0, 6);
    if (h.length < 6) return '#111827';
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return lum > 0.55 ? '#111827' : '#ffffff';
}

function yieldCellStyleOpts(value, baseOpts) {
    const opts = Object.assign({}, baseOpts || {});
    const colour = getYieldColour(value);
    if (colour) {
        opts.yieldBg = colour;
        opts.yieldFg = yieldContrastTextColor(colour);
    }
    return opts;
}

function sortMillNames(order) {
    return order.slice().sort(function (a, b) {
        const na = parseInt(String(a).replace(/\D/g, ''), 10);
        const nb = parseInt(String(b).replace(/\D/g, ''), 10);
        if (!isNaN(na) && !isNaN(nb) && na !== nb) return na - nb;
        return String(a).localeCompare(String(b));
    });
}

// Determine which columns hold numeric values (every non-empty value is numeric)
function getNumericColumns(data, headers) {
    const numeric = {};
    headers.forEach(function (key) {
        let hasValue = false;
        let allNumeric = true;
        for (let i = 0; i < data.length; i++) {
            const v = data[i][key];
            if (v === null || v === undefined || v === '') continue;
            hasValue = true;
            if (!isNumericValue(v)) {
                allNumeric = false;
                break;
            }
        }
        numeric[key] = hasValue && allNumeric;
    });
    return numeric;
}

function formatCellValue(value, key) {
    if (value === null || value === undefined) return '';

    if (isYieldColumn(key)) {
        return formatYieldPct(value);
    }

    if (isPcsColumn(key)) {
        return formatIntegerQuantity(value);
    }

    // Round Weight / Qty MT columns to 3 decimal places
    if (key) {
        const k = key.toLowerCase();
        if (k.indexOf('weight') !== -1 || k.replace(/[\s.]/g, '') === 'qtymt') {
            const num = parseFloat(value);
            if (!isNaN(num)) {
                return num.toFixed(3);
            }
        }
    }

    const str = String(value);
    // Strip time portion from ISO date strings e.g. "2026-04-30T00:00:00" → "2026-04-30"
    if (/^\d{4}-\d{2}-\d{2}T/.test(str)) {
        return str.split('T')[0];
    }
    return str;
}

function formatTotalValue(key, sum) {
    if (isYieldColumn(key)) {
        return '';
    }
    if (isPcsColumn(key)) {
        return formatIntegerQuantity(sum);
    }
    const k = String(key || '').toLowerCase();
    // Weight / Qty MT totals keep 3 decimals
    if (k.indexOf('weight') !== -1 || k.replace(/[\s.]/g, '') === 'qtymt') {
        return Number(sum).toFixed(3);
    }
    // Integer-only sums stay integer, otherwise show 2 decimals
    return Number.isInteger(sum) ? String(sum) : Number(sum).toFixed(2);
}

function isSerialColumn(key) {
    const k = key.toLowerCase().replace(/[\s.]/g, '');
    return k === 'sno' || k === 'srno' || k === 'serialno' || k === 'slno';
}

function makeAlignChecker(numericCols) {
    return function (key) {
        return numericCols[key] && !isSerialColumn(key);
    };
}

function makeTotalChecker(numericCols) {
    return function (key) {
        if (!numericCols[key]) return false;
        // Yield% is derived from totals — never sum the % values
        if (isYieldColumn(key)) return false;
        const k = key.toLowerCase().replace(/[\s.]/g, '');
        if (k.indexOf('code') !== -1) return false;
        if (isSerialColumn(key)) return false;
        return true;
    };
}

function productionTotalYieldPct(totals, displayCols) {
    const slit = displayCols.find(function (h) { return normalizeColName(h) === 'slitweightmt'; });
    const qty = displayCols.find(function (h) { return normalizeColName(h) === 'qtymt'; });
    if (!slit || !qty || !(totals[slit] > 0)) return null;
    return (totals[qty] * 100) / totals[slit];
}

function buildTotalRowCells(displayCols, totals, isTotalable, isRightAligned, labelText, bgColor, formatTotalFn, yieldPct) {
    let labelPlaced = false;
    const formatTotal = formatTotalFn || formatTotalValue;

    return displayCols.map(function (key) {
        const td = document.createElement('td');
        td.style.fontWeight = 'bold';
        td.style.backgroundColor = bgColor || '#f1f3f5';

        if (isYieldColumn(key)) {
            if (yieldPct != null && !isNaN(yieldPct)) {
                td.textContent = formatYieldPct(yieldPct);
                td.style.textAlign = 'right';
                applyYieldCellColour(td, yieldPct);
            } else {
                td.textContent = '';
            }
        } else if (isTotalable(key)) {
            td.textContent = formatTotal(key, totals[key] || 0);
            if (isRightAligned(key)) td.style.textAlign = 'right';
        } else if (!labelPlaced) {
            td.textContent = labelText;
            labelPlaced = true;
        } else {
            td.textContent = '';
        }
        return td;
    });
}

function buildTotalExportCells(displayCols, totals, isTotalable, labelText) {
    let labelPlaced = false;

    return displayCols.map(function (k) {
        if (isYieldColumn(k)) {
            return cell('', { type: 'total' });
        }
        if (isTotalable(k)) {
            return cell(formatTotalValue(k, totals[k] || 0), { type: 'total', bold: true, align: 'right' });
        }
        if (!labelPlaced) {
            labelPlaced = true;
            return cell(labelText, { type: 'total', bold: true });
        }
        return cell('', { type: 'total' });
    });
}

function RenderSection(headerId, bodyId, noDataId, data) {
    const $header = $('#' + headerId);
    const $body = $('#' + bodyId);
    const $noData = $('#' + noDataId);
    const $table = $header.closest('table');

    $header.empty();
    $body.empty();
    $table.find('tfoot').remove();

    if (!data || data.length === 0) {
        $table.hide();
        $noData.show();
        return;
    }

    $noData.hide();
    $table.show();

    const headers = Object.keys(data[0]);
    const numericCols = getNumericColumns(data, headers);
    const isSerialColumn = function (key) {
        const k = key.toLowerCase().replace(/[\s.]/g, '');
        return k === 'sno' || k === 'srno' || k === 'serialno' || k === 'slno';
    };
    // Serial-number columns keep default (left) alignment
    const isRightAligned = function (key) {
        return numericCols[key] && !isSerialColumn(key);
    };
    // Identifier-like columns are excluded from totals
    const isTotalable = function (key) {
        if (!numericCols[key]) return false;
        const k = key.toLowerCase().replace(/[\s.]/g, '');
        if (k.indexOf('code') !== -1) return false;
        if (isSerialColumn(key)) return false;
        return true;
    };

    // Build header (headers stay default/left aligned)
    headers.forEach(function (key) {
        const th = document.createElement('th');
        th.textContent = key;
        $header[0].appendChild(th);
    });

    // Build rows + accumulate totals
    const totals = {};
    headers.forEach(function (key) { if (isTotalable(key)) totals[key] = 0; });

    data.forEach(function (item) {
        const tr = document.createElement('tr');
        headers.forEach(function (key) {
            const td = document.createElement('td');
            td.textContent = formatCellValue(item[key], key);
            if (isRightAligned(key)) td.style.textAlign = 'right';
            if (isYieldColumn(key)) applyYieldCellColour(td, item[key]);
            tr.appendChild(td);
            if (isTotalable(key)) {
                const num = parseFloat(item[key]);
                if (!isNaN(num)) totals[key] += num;
            }
        });
        $body[0].appendChild(tr);
    });

    // Build totals footer row
    const hasTotals = Object.keys(totals).length > 0;
    if (hasTotals) {
        const tfoot = document.createElement('tfoot');
        const tr = document.createElement('tr');
        let labelPlaced = false;
        headers.forEach(function (key, idx) {
            const td = document.createElement('td');
            td.style.fontWeight = 'bold';
            if (isTotalable(key)) {
                td.textContent = formatTotalValue(key, totals[key]);
                if (isRightAligned(key)) td.style.textAlign = 'right';
            } else if (!labelPlaced) {
                td.textContent = 'Total';
                labelPlaced = true;
            } else {
                td.textContent = '';
            }
            tr.appendChild(td);
        });
        tfoot.appendChild(tr);
        tfoot.style.backgroundColor = '#f1f3f5';
        $table[0].appendChild(tfoot);
    }
}

// Renders a section grouped by a column (e.g. Machine), with a column header
// band and a subtotal row per group — like the A-1 / A-2 / A-3 layout.
function RenderGroupedSection(headerId, bodyId, noDataId, data, groupKeyName) {
    const $header = $('#' + headerId);
    const $body = $('#' + bodyId);
    const $noData = $('#' + noDataId);
    const $table = $header.closest('table');

    $header.empty();
    $body.empty();
    $table.find('tfoot').remove();

    if (!data || data.length === 0) {
        $table.hide();
        $noData.show();
        return;
    }

    $noData.hide();
    $table.show();

    const allHeaders = Object.keys(data[0]);
    const groupKey = allHeaders.find(function (h) {
        return h.toLowerCase() === groupKeyName.toLowerCase();
    });

    // If group column is missing, fall back to the standard renderer
    if (!groupKey) {
        RenderSection(headerId, bodyId, noDataId, data);
        return;
    }

    // Columns to display: drop the group column, identifier (code) and date columns
    const displayCols = allHeaders.filter(function (h) {
        if (h === groupKey) return false;
        if (h.toLowerCase().indexOf('code') !== -1) return false;
        if (data.some(function (r) { return isDateString(r[h]); })) return false;
        return true;
    });

    const numericCols = getNumericColumns(data, displayCols);
    const isRightAligned = makeAlignChecker(numericCols);
    const isTotalable = makeTotalChecker(numericCols);

    // Group rows preserving first-seen order; sort mills MILL-1, MILL-2, MILL-3...
    const groups = {};
    const order = [];
    data.forEach(function (r) {
        const g = (r[groupKey] === null || r[groupKey] === undefined) ? '' : r[groupKey];
        if (!groups[g]) { groups[g] = []; order.push(g); }
        groups[g].push(r);
    });
    const sortedOrder = sortMillNames(order);

    const colCount = displayCols.length;
    const grandTotals = {};
    displayCols.forEach(function (key) { if (isTotalable(key)) grandTotals[key] = 0; });
    const prodShiftYield = headerId === 'tblProduction-header';
    const shiftKey = prodShiftYield ? findDataColumn(data, ['Shift', 'ShiftName']) : null;

    sortedOrder.forEach(function (machine, machineIndex) {
        const rows = groups[machine];
        const isLastMill = machineIndex === sortedOrder.length - 1;

        // Group band row showing the machine name
        const bandTr = document.createElement('tr');
        const bandTd = document.createElement('td');
        bandTd.colSpan = colCount;
        bandTd.textContent = machine;
        bandTd.style.fontWeight = 'bold';
        bandTd.style.backgroundColor = '#343a40';
        bandTd.style.color = '#fff';
        bandTr.appendChild(bandTd);
        $body[0].appendChild(bandTr);

        // Column header row for this group
        const headTr = document.createElement('tr');
        displayCols.forEach(function (key) {
            const th = document.createElement('th');
            th.textContent = key;
            th.style.backgroundColor = '#1f4e8c';
            th.style.color = '#fff';
            headTr.appendChild(th);
        });
        $body[0].appendChild(headTr);

        // Data rows + subtotal accumulation
        const totals = {};
        displayCols.forEach(function (key) { if (isTotalable(key)) totals[key] = 0; });

        function shiftTotals(shift, list) {
            const t = {};
            displayCols.forEach(function (k) { if (isTotalable(k)) t[k] = 0; });
            (list || rows).forEach(function (item) {
                if (!list && String(item[shiftKey] || '').trim().toUpperCase() !== shift) return;
                displayCols.forEach(function (k) {
                    if (!isTotalable(k)) return;
                    const num = parseFloat(item[k]);
                    if (!isNaN(num)) t[k] += num;
                });
            });
            return t;
        }

        const prodMerge = (prodShiftYield && shiftKey) ? {} : null;
        if (prodMerge) {
            let i = 0;
            while (i < rows.length) {
                const s = String(rows[i][shiftKey] || '').trim().toUpperCase();
                let j = i + 1;
                while (j < rows.length && String(rows[j][shiftKey] || '').trim().toUpperCase() === s) j++;
                const block = rows.slice(i, j);
                prodMerge[i] = {
                    n: block.length,
                    y: productionTotalYieldPct(shiftTotals(s, block), displayCols)
                };
                i = j;
            }
        }

        rows.forEach(function (item, ri) {
            const tr = document.createElement('tr');
            const merge = prodMerge ? prodMerge[ri] : null;
            displayCols.forEach(function (key) {
                if (prodMerge && !merge && isYieldColumn(key)) return;
                const td = document.createElement('td');
                if (merge && isYieldColumn(key)) {
                    td.rowSpan = merge.n;
                    td.style.verticalAlign = 'middle';
                    td.style.textAlign = 'right';
                    if (merge.y != null && !isNaN(merge.y)) {
                        td.textContent = formatYieldPct(merge.y);
                        applyYieldCellColour(td, merge.y);
                    }
                } else if (prodShiftYield && isYieldColumn(key)) {
                    td.textContent = '';
                } else {
                    td.textContent = formatCellValue(item[key], key);
                }
                if (isRightAligned(key) || isYieldColumn(key)) td.style.textAlign = 'right';
                if (!prodShiftYield && isYieldColumn(key)) applyYieldCellColour(td, item[key]);
                tr.appendChild(td);
                if (isTotalable(key)) {
                    const num = parseFloat(item[key]);
                    if (!isNaN(num)) {
                        totals[key] += num;
                        grandTotals[key] += num;
                    }
                }
            });
            $body[0].appendChild(tr);
        });

        const totalTr = document.createElement('tr');
        buildTotalRowCells(displayCols, totals, isTotalable, isRightAligned, 'Total', '#f1f3f5')
            .forEach(function (td) { totalTr.appendChild(td); });
        $body[0].appendChild(totalTr);

        if (isLastMill && Object.keys(grandTotals).length > 0) {
            const grandTr = document.createElement('tr');
            buildTotalRowCells(
                displayCols, grandTotals, isTotalable, isRightAligned, 'Grand Total', '#dde5f0',
                null, prodShiftYield ? productionTotalYieldPct(grandTotals, displayCols) : undefined
            ).forEach(function (td) { grandTr.appendChild(td); });
            $body[0].appendChild(grandTr);
        }
    });
}

function findDataColumn(data, candidates) {
    if (!data || !data.length) return null;
    const keys = Object.keys(data[0]);
    for (let i = 0; i < candidates.length; i++) {
        const found = keys.find(function (k) {
            return k.toLowerCase() === candidates[i].toLowerCase();
        });
        if (found) return found;
    }
    return null;
}

function normalizeWeightType(value) {
    return String(value || '').trim().toLowerCase();
}

function slittingIssueColumnLabel(key, shiftKey, sizeKey, weightKey) {
    if (key === shiftKey) return 'Shift';
    if (key === sizeKey) return 'Size Desp';
    if (key === weightKey) return 'Weight MT';
    return key;
}

// Slitting: one Issue row per Code, many Receive rows — issue/receive side-by-side layout.
function RenderSlittingSection(tableId, noDataId, data) {
    const $table = $('#' + tableId);
    const $thead = $('#' + tableId + '-thead');
    const $body = $('#' + tableId + '-body');
    const $noData = $('#' + noDataId);

    $thead.empty();
    $body.empty();
    $table.find('tfoot').remove();

    if (!data || data.length === 0) {
        $table.hide();
        $noData.show();
        return;
    }

    const codeKey = findDataColumn(data, ['Code']);
    const shiftKey = findDataColumn(data, ['ShiftName', 'Shift']);
    const sizeKey = findDataColumn(data, ['SizeDesp', 'Size Desp', 'SizeDescription']);
    const typeKey = findDataColumn(data, ['WeightType', 'Type']);
    const weightKey = findDataColumn(data, ['WeightMT', 'WeightMT.', 'Weight MT', 'Weight']);
    const slitsKey = findDataColumn(data, ['NoOfSlits', 'NoOfSlit', 'NoofSlits', 'NoOfSlitting', 'Slits', 'No Of Slits']);

    // Fall back to flat table when the API does not send issue/receive rows
    if (!codeKey || !typeKey || !weightKey) {
        $table.removeClass('mis-slitting-table');
        const tr = document.createElement('tr');
        tr.id = tableId + '-fallback-header';
        $thead.empty().append(tr);
        RenderSection(tr.id, tableId + '-body', noDataId, data);
        return;
    }

    $table.addClass('mis-slitting-table');
    $noData.hide();
    $table.show();

    // Code is used for grouping only — not shown in the grid
    const issueCols = [shiftKey, sizeKey, weightKey].filter(Boolean);
    const receiveCols = 3;

    // Header band: Issue | Receive
    const bandTr = document.createElement('tr');
    const issueBand = document.createElement('th');
    issueBand.colSpan = issueCols.length;
    issueBand.textContent = 'Issue';
    issueBand.className = 'mis-slit-band-issue';
    bandTr.appendChild(issueBand);

    const receiveBand = document.createElement('th');
    receiveBand.colSpan = receiveCols;
    receiveBand.textContent = 'Receive';
    receiveBand.className = 'mis-slit-band-receive';
    bandTr.appendChild(receiveBand);
    $thead[0].appendChild(bandTr);

    // Sub-header row
    const subTr = document.createElement('tr');
    subTr.className = 'mis-slit-subhead';
    issueCols.forEach(function (key) {
        const th = document.createElement('th');
        th.textContent = slittingIssueColumnLabel(key, shiftKey, sizeKey, weightKey);
        subTr.appendChild(th);
    });
    ['Weight MT', 'No Of Slits', 'Size Desp'].forEach(function (label) {
        const th = document.createElement('th');
        th.className = 'mis-slit-subhead-receive';
        th.textContent = label;
        subTr.appendChild(th);
    });
    $thead[0].appendChild(subTr);

    // Group rows by Code preserving order
    const groups = {};
    const order = [];
    data.forEach(function (row) {
        const code = row[codeKey];
        if (!groups[code]) {
            groups[code] = [];
            order.push(code);
        }
        groups[code].push(row);
    });

    let totalIssueWeight = 0;
    let totalReceiveWeight = 0;

    order.forEach(function (code) {
        const rows = groups[code];
        const issueRow = rows.find(function (r) {
            return normalizeWeightType(r[typeKey]) === 'issue';
        });
        const receiveRows = rows.filter(function (r) {
            return normalizeWeightType(r[typeKey]) === 'receive';
        });

        const displayRows = receiveRows.length > 0 ? receiveRows : [null];
        const rowSpan = displayRows.length;

        displayRows.forEach(function (receiveRow, idx) {
            const tr = document.createElement('tr');
            if (idx === 0) tr.className = 'mis-slit-group-start';

            if (idx === 0) {
                issueCols.forEach(function (key) {
                    const td = document.createElement('td');
                    td.rowSpan = rowSpan;
                    td.className = 'mis-slit-issue-col' + (key === sizeKey ? ' mis-slit-size' : '');
                    if (key === weightKey) {
                        td.textContent = formatCellValue(issueRow ? issueRow[key] : '', key);
                        td.style.textAlign = 'right';
                        const n = parseFloat(issueRow ? issueRow[key] : '');
                        if (!isNaN(n)) totalIssueWeight += n;
                    } else {
                        td.textContent = formatCellValue(issueRow ? issueRow[key] : '', key);
                    }
                    tr.appendChild(td);
                });
            }

            const wtTd = document.createElement('td');
            wtTd.className = 'mis-slit-receive-col';
            wtTd.style.textAlign = 'right';
            wtTd.textContent = receiveRow ? formatCellValue(receiveRow[weightKey], weightKey) : '';
            tr.appendChild(wtTd);

            const slitsTd = document.createElement('td');
            slitsTd.className = 'mis-slit-receive-col';
            slitsTd.style.textAlign = 'right';
            slitsTd.textContent = receiveRow && slitsKey ? formatCellValue(receiveRow[slitsKey], slitsKey) : '';
            tr.appendChild(slitsTd);

            const sizeTd = document.createElement('td');
            sizeTd.className = 'mis-slit-receive-col mis-slit-size';
            sizeTd.textContent = receiveRow && sizeKey ? formatCellValue(receiveRow[sizeKey], sizeKey) : '';
            tr.appendChild(sizeTd);

            if (receiveRow) {
                const n = parseFloat(receiveRow[weightKey]);
                if (!isNaN(n)) totalReceiveWeight += n;
            }

            $body[0].appendChild(tr);
        });
    });

    // Footer totals
    const tfoot = document.createElement('tfoot');
    const totalTr = document.createElement('tr');
    let labelPlaced = false;

    issueCols.forEach(function (key) {
        const td = document.createElement('td');
        td.style.fontWeight = 'bold';
        td.style.backgroundColor = '#f1f3f5';
        if (key === weightKey) {
            td.textContent = formatTotalValue(key, totalIssueWeight);
            td.style.textAlign = 'right';
        } else if (!labelPlaced) {
            td.textContent = 'Total';
            labelPlaced = true;
        } else {
            td.textContent = '';
        }
        totalTr.appendChild(td);
    });

    const recvWtTd = document.createElement('td');
    recvWtTd.style.fontWeight = 'bold';
    recvWtTd.style.backgroundColor = '#f1f3f5';
    recvWtTd.style.textAlign = 'right';
    recvWtTd.textContent = formatTotalValue(weightKey, totalReceiveWeight);
    totalTr.appendChild(recvWtTd);

    const recvSlitsTd = document.createElement('td');
    recvSlitsTd.style.backgroundColor = '#f1f3f5';
    totalTr.appendChild(recvSlitsTd);

    const recvSizeTd = document.createElement('td');
    recvSizeTd.style.backgroundColor = '#f1f3f5';
    totalTr.appendChild(recvSizeTd);

    tfoot.appendChild(totalTr);
    $table[0].appendChild(tfoot);
}

// Build slitting block for Excel export (issue / receive side-by-side per Code).
function buildSlittingBlock(title, data) {
    if (!data || data.length === 0) {
        return { rows: [[cell(title, { type: 'title', bold: true })], [cell('No data')]], cols: 1 };
    }

    const codeKey = findDataColumn(data, ['Code']);
    const shiftKey = findDataColumn(data, ['ShiftName', 'Shift']);
    const sizeKey = findDataColumn(data, ['SizeDesp', 'Size Desp', 'SizeDescription']);
    const typeKey = findDataColumn(data, ['WeightType', 'Type']);
    const weightKey = findDataColumn(data, ['WeightMT', 'WeightMT.', 'Weight MT', 'Weight']);
    const slitsKey = findDataColumn(data, ['NoOfSlits', 'NoOfSlit', 'NoofSlits', 'NoOfSlitting', 'Slits', 'No Of Slits']);

    if (!codeKey || !typeKey || !weightKey) {
        return buildFlatBlock(title, data);
    }

    const issueCols = [shiftKey, sizeKey, weightKey].filter(Boolean);
    const cols = issueCols.length + 3;
    const rows = [];

    rows.push(tagExportRow([cell(title, { type: 'title', bold: true, align: 'center', colspan: cols })], 'sectionTitle'));

    const bandRow = [
        cell('Issue', { type: 'slitBandIssue', bold: true, align: 'center', colspan: issueCols.length }),
        cell('Receive', { type: 'slitBandReceive', bold: true, align: 'center', colspan: 3 })
    ];
    rows.push(tagExportRow(bandRow, 'slitBand', { repeat: true }));

    const subRow = issueCols.map(function (k) {
        const label = slittingIssueColumnLabel(k, shiftKey, sizeKey, weightKey);
        return cell(label, { type: 'slitHeadIssue', bold: true, align: 'center' });
    }).concat([
        cell('Weight MT', { type: 'slitHeadReceive', bold: true, align: 'center' }),
        cell('No Of Slits', { type: 'slitHeadReceive', bold: true, align: 'center' }),
        cell('Size Desp', { type: 'slitHeadReceive', bold: true, align: 'center' })
    ]);
    rows.push(tagExportRow(subRow, 'slitSubHead', { repeat: true }));

    const groups = {};
    const order = [];
    data.forEach(function (row) {
        const code = row[codeKey];
        if (!groups[code]) {
            groups[code] = [];
            order.push(code);
        }
        groups[code].push(row);
    });

    let totalIssueWeight = 0;
    let totalReceiveWeight = 0;

    order.forEach(function (code) {
        const groupRows = groups[code];
        const issueRow = groupRows.find(function (r) {
            return normalizeWeightType(r[typeKey]) === 'issue';
        });
        const receiveRows = groupRows.filter(function (r) {
            return normalizeWeightType(r[typeKey]) === 'receive';
        });
        const displayRows = receiveRows.length > 0 ? receiveRows : [null];
        const rowSpan = displayRows.length;

        displayRows.forEach(function (receiveRow, idx) {
            const row = [];

            // Issue columns — rowspan on first receive row only (matches on-screen table)
            if (idx === 0) {
                issueCols.forEach(function (key) {
                    const isWeight = key === weightKey;
                    const isSize = key === sizeKey;
                    const c = cell(formatCellValue(issueRow ? issueRow[key] : '', key), {
                        type: 'slitIssueCol',
                        align: isWeight ? 'right' : 'left',
                        valign: 'middle',
                        wrap: isSize,
                        rowspan: rowSpan > 1 ? rowSpan : undefined,
                        groupStart: true
                    });
                    if (isWeight) {
                        const n = parseFloat(issueRow ? issueRow[key] : '');
                        if (!isNaN(n)) totalIssueWeight += n;
                    }
                    row.push(c);
                });
            } else {
                row._skipPad = true;
            }

            if (receiveRow) {
                const n = parseFloat(receiveRow[weightKey]);
                if (!isNaN(n)) totalReceiveWeight += n;
            }

            row.push(cell(receiveRow ? formatCellValue(receiveRow[weightKey], weightKey) : '', {
                align: 'right', valign: 'middle', groupStart: idx === 0
            }));
            row.push(cell(receiveRow && slitsKey ? formatCellValue(receiveRow[slitsKey], slitsKey) : '', {
                align: 'right', valign: 'middle', groupStart: idx === 0
            }));
            row.push(cell(receiveRow && sizeKey ? formatCellValue(receiveRow[sizeKey], sizeKey) : '', {
                valign: 'middle', wrap: true, groupStart: idx === 0
            }));

            if (idx > 0) row._skipPad = true;
            tagExportRow(row, 'data', { slittingGroup: String(code) });
            rows.push(row);
        });
    });

    let labelPlaced = false;
    const totalRow = issueCols.map(function (key) {
        if (key === weightKey) {
            return cell(formatTotalValue(key, totalIssueWeight), { type: 'total', bold: true, align: 'right' });
        }
        if (!labelPlaced) {
            labelPlaced = true;
            return cell('Total', { type: 'total', bold: true });
        }
        return cell('', { type: 'total' });
    }).concat([
        cell(formatTotalValue(weightKey, totalReceiveWeight), { type: 'total', bold: true, align: 'right' }),
        cell('', { type: 'total' }),
        cell('', { type: 'total' })
    ]);
    rows.push(tagExportRow(totalRow, 'total'));

    rows.forEach(function (row) { row._exportCols = cols; });
    return { rows: rows, cols: cols };
}

/* =====================================================================
   COMBINED EXCEL EXPORT  (2x2 quadrant layout matching MIS template)
   Receiving | Production
   Dispatch  | Slitting
   ===================================================================== */

// Excel cell style palette (inline styles are preserved by table2excel)
const XL = {
    title:  { bg: '#1f4e8c', color: '#ffffff' },
    band:   { bg: '#4a5568', color: '#ffffff' },
    header: { bg: '#d9e0ee', color: '#1f2937' },
    total:  { bg: '#fde9c8', color: '#1f2937' },
    slitBandIssue:   { bg: '#2c5282', color: '#ffffff' },
    slitBandReceive: { bg: '#276749', color: '#ffffff' },
    slitHeadIssue:   { bg: '#3d5a80', color: '#ffffff' },
    slitHeadReceive: { bg: '#2f6b4f', color: '#ffffff' },
    slitIssueCol:    { bg: '#f0f4fa', color: '#1f2937' },
};

function cell(text, opts) {
    return Object.assign({ text: (text === null || text === undefined) ? '' : text }, opts || {});
}

function tagExportRow(row, type, opts) {
    row._exportType = type;
    if (opts) {
        if (opts.group) row._exportGroup = String(opts.group);
        if (opts.slittingGroup) row._exportSlittingGroup = String(opts.slittingGroup);
        if (opts.repeat) row._exportRepeat = true;
    }
    return row;
}

function applyExportRowMeta(tr, row) {
    if (!Array.isArray(row)) return;
    tr.setAttribute('data-export-cols', String(row._exportCols || rowWidth(row)));
    if (!row._exportType) return;
    tr.setAttribute('data-export-type', row._exportType);
    if (row._exportGroup) tr.setAttribute('data-export-group', row._exportGroup);
    if (row._exportSlittingGroup) tr.setAttribute('data-export-slitting-group', row._exportSlittingGroup);
    if (row._exportRepeat) tr.setAttribute('data-export-repeat', '1');
}

// Logical column width of a row (accounts for colspan).
function rowWidth(row) {
    return row.reduce(function (s, c) { return s + (c.colspan || 1); }, 0);
}

// Pad a row to occupy exactly `cols` logical columns with blank cells.
function padRowToWidth(row, cols) {
    const out = row.slice();
    let w = rowWidth(out);
    while (w < cols) { out.push(cell('')); w++; }
    return out;
}

// Build a cell grid for a flat section (title, header, data, total) —
// every row has exactly `cols` cells (no colspan, so columns align in Excel).
function buildFlatBlock(title, data, options) {
    const opts = options || {};

    if (!data || data.length === 0) {
        return { rows: [[cell(title, { type: 'title', bold: true })], [cell('No data')]], cols: 1 };
    }

    const formatCellFn = opts.formatCellFn || function (value, key) {
        return formatCellValue(value, key);
    };
    const formatTotalFn = opts.formatTotalFn || function (key, sum) {
        return formatTotalValue(key, sum);
    };
    const headerLabels = opts.headerLabels || {};
    const yieldHeatmap = !!opts.yieldHeatmap;

    const headers = Object.keys(data[0]).filter(function (h) {
        if (opts.hideSerial && isSerialColumn(h)) return false;
        if (h.toLowerCase().indexOf('code') !== -1) return false;
        if (data.some(function (r) { return isDateString(r[h]); })) return false;
        return true;
    });

    const numericCols = getNumericColumns(data, headers);
    const isRightAligned = makeAlignChecker(numericCols);
    const isTotalable = makeTotalChecker(numericCols);

    const cols = headers.length;
    const rows = [];

    rows.push(tagExportRow([cell(title, { type: 'title', bold: true, align: 'center', colspan: cols })], 'sectionTitle'));
    rows.push(tagExportRow(headers.map(function (k) {
        return cell(headerLabels[k] || k, { type: 'header', bold: true });
    }), 'columnHeader', { repeat: true }));

    const totals = {};
    headers.forEach(function (k) { if (isTotalable(k)) totals[k] = 0; });

    data.forEach(function (item) {
        rows.push(tagExportRow(headers.map(function (k) {
            if (isTotalable(k)) {
                const n = parseFloat(item[k]);
                if (!isNaN(n)) totals[k] += n;
            }
            const baseOpts = { align: (isRightAligned(k) || isYieldColumn(k)) ? 'right' : 'left' };
            let cellOpts = baseOpts;
            if (isYieldColumn(k)) {
                cellOpts = yieldCellStyleOpts(item[k], baseOpts);
            } else if (yieldHeatmap && !isSummaryLabelColumn(k)) {
                cellOpts = yieldCellStyleOpts(item[k], baseOpts);
            }
            return cell(formatCellFn(item[k], k), cellOpts);
        }), 'data'));
    });

    if (Object.keys(totals).length > 0) {
        let labelPlaced = false;
        rows.push(tagExportRow(headers.map(function (k) {
            if (isTotalable(k)) {
                return cell(formatTotalFn(k, totals[k]), { type: 'total', bold: true, align: 'right' });
            }
            if (!labelPlaced) { labelPlaced = true; return cell('Total', { type: 'total', bold: true }); }
            return cell('', { type: 'total' });
        }), 'total'));
    }

    rows.forEach(function (row) { row._exportCols = cols; });
    return { rows: rows, cols: cols };
}

// Build a grouped (by Machine) cell grid for the Production section.
function buildGroupedBlock(title, data, groupKeyName) {
    if (!data || data.length === 0) {
        return { rows: [[cell(title, { type: 'title', bold: true })], [cell('No data')]], cols: 1 };
    }

    const allHeaders = Object.keys(data[0]);
    const groupKey = allHeaders.find(function (h) { return h.toLowerCase() === groupKeyName.toLowerCase(); });
    if (!groupKey) return buildFlatBlock(title, data);

    const displayCols = allHeaders.filter(function (h) {
        if (h === groupKey) return false;
        if (h.toLowerCase().indexOf('code') !== -1) return false;
        if (data.some(function (r) { return isDateString(r[h]); })) return false;
        return true;
    });

    const numericCols = getNumericColumns(data, displayCols);
    const isRightAligned = makeAlignChecker(numericCols);
    const isTotalable = makeTotalChecker(numericCols);

    const groups = {};
    const order = [];
    data.forEach(function (r) {
        const g = (r[groupKey] === null || r[groupKey] === undefined) ? '' : r[groupKey];
        if (!groups[g]) { groups[g] = []; order.push(g); }
        groups[g].push(r);
    });
    const sortedOrder = sortMillNames(order);

    const cols = displayCols.length;
    const rows = [];
    const grandTotals = {};
    displayCols.forEach(function (k) { if (isTotalable(k)) grandTotals[k] = 0; });
    rows.push(tagExportRow([cell(title, { type: 'title', bold: true, align: 'center', colspan: cols })], 'sectionTitle'));

    sortedOrder.forEach(function (machine, machineIndex) {
        const isLastMill = machineIndex === sortedOrder.length - 1;
        rows.push(tagExportRow([cell(machine, { type: 'band', bold: true, align: 'center', colspan: cols })], 'groupBand', { group: machine }));
        rows.push(tagExportRow(displayCols.map(function (k) { return cell(k, { type: 'header', bold: true }); }), 'columnHeader', { group: machine, repeat: true }));

        const totals = {};
        displayCols.forEach(function (k) { if (isTotalable(k)) totals[k] = 0; });

        groups[machine].forEach(function (item) {
            rows.push(tagExportRow(displayCols.map(function (k) {
                if (isTotalable(k)) {
                    const n = parseFloat(item[k]);
                    if (!isNaN(n)) {
                        totals[k] += n;
                        grandTotals[k] += n;
                    }
                }
                const baseOpts = { align: (isRightAligned(k) || isYieldColumn(k)) ? 'right' : 'left' };
                return cell(
                    formatCellValue(item[k], k),
                    isYieldColumn(k) ? yieldCellStyleOpts(item[k], baseOpts) : baseOpts
                );
            }), 'data', { group: machine }));
        });

        rows.push(tagExportRow(buildTotalExportCells(displayCols, totals, isTotalable, 'Total'), 'total', { group: machine }));

        if (isLastMill && Object.keys(grandTotals).length > 0) {
            rows.push(tagExportRow(buildTotalExportCells(displayCols, grandTotals, isTotalable, 'Grand Total'), 'grandTotal'));
        }
    });

    return { rows: rows, cols: cols };
}

// Place two blocks side-by-side with a 1-column gap.
function combineSideBySide(leftBlock, rightBlock) {
    const leftCols = leftBlock.cols;
    const rightCols = rightBlock.cols;
    const maxRows = Math.max(leftBlock.rows.length, rightBlock.rows.length);
    const combined = [];

    for (let i = 0; i < maxRows; i++) {
        const leftRow = padRowToWidth(leftBlock.rows[i] || [], leftCols);
        const rawRight = rightBlock.rows[i] || [];
        const rightRow = rawRight._skipPad ? rawRight : padRowToWidth(rawRight, rightCols);
        combined.push(leftRow.concat([cell('', { spacer: true })]).concat(rightRow));
    }
    return combined;
}

function styleCell(td, cell) {
    const compact = _pdfExportCompact;
    td.style.border = '1px solid #b9c0cf';
    td.style.padding = compact ? PDF_LAYOUT.cellPadding : '3px 7px';
    td.style.fontSize = compact ? PDF_LAYOUT.fontSizePx : '11px';
    td.style.lineHeight = compact ? PDF_LAYOUT.lineHeight : 'normal';
    if (cell.bold) td.style.fontWeight = 'bold';
    if (cell.align) td.style.textAlign = cell.align;
    if (cell.valign) td.style.verticalAlign = compact ? 'top' : cell.valign;

    const palette = cell.type && XL[cell.type];
    if (palette) {
        td.style.backgroundColor = palette.bg;
        td.style.color = palette.color;
    }

    if (cell.type === 'slitHeadIssue' || cell.type === 'slitHeadReceive') {
        td.style.whiteSpace = 'normal';
        td.style.wordBreak = 'keep-all';
        td.style.textAlign = 'center';
        td.style.verticalAlign = 'middle';
    }

    if (cell.type === 'slitIssueCol') {
        td.style.borderRight = '2px solid #c8d2e8';
    }

    if (cell.groupStart) {
        td.style.borderTop = '2px solid #c8d2e8';
    }

    if (cell.wrap) {
        td.style.whiteSpace = 'normal';
        td.style.wordBreak = 'break-word';
        td.style.minWidth = compact ? '80px' : '140px';
        td.style.maxWidth = compact ? 'none' : '280px';
    }

    // Column headers: wrap only at spaces (never break words mid-character), centered
    if (cell.type === 'header') {
        td.style.whiteSpace = 'normal';
        td.style.wordBreak = 'keep-all';
        td.style.textAlign = 'center';
        td.style.verticalAlign = 'middle';
    }

    if (cell.spacer) {
        td.style.border = 'none';
        td.style.backgroundColor = '#ffffff';
        td.style.width = '24px';
    }

    // Yield% band colours (same config as Slitting Plan)
    if (cell.yieldBg) {
        td.style.backgroundColor = cell.yieldBg;
        if (cell.yieldFg) td.style.color = cell.yieldFg;
        td.style.fontWeight = '600';
    }
}

function renderCellGridToTable($tbody, gridRows) {
    gridRows.forEach(function (row) {
        const tr = document.createElement('tr');
        applyExportRowMeta(tr, row);
        row.forEach(function (c) {
            const td = document.createElement('td');
            td.textContent = c.text;
            if (c.colspan && c.colspan > 1) {
                td.colSpan = c.colspan;
                td.setAttribute('colspan', c.colspan);
            }
            if (c.rowspan && c.rowspan > 1) {
                td.rowSpan = c.rowspan;
                td.setAttribute('rowspan', c.rowspan);
            }
            styleCell(td, c);
            tr.appendChild(td);
        });
        $tbody[0].appendChild(tr);
    });
}

function summaryExportFlatOptions(extra) {
    return Object.assign({
        hideSerial: true,
        formatCellFn: function (value, key) {
            return formatSummaryCellValue(value, key, null);
        },
        formatTotalFn: formatSummaryTotalValue
    }, extra || {});
}

function buildPipeCuttingExportBlock(data) {
    const rows = data || [];
    if (!rows.length) {
        return { rows: [], cols: 0 };
    }

    const order = rows.map(function (r) { return r.MachineNo; });
    const sortedNames = sortMillNames(order.filter(function (v, i, a) { return a.indexOf(v) === i; }));
    const byMachine = {};
    rows.forEach(function (r) {
        const key = r.MachineNo;
        if (!byMachine[key]) {
            byMachine[key] = { MachineNo: key, QtyMT: 0, QtyPC: 0 };
        }
        byMachine[key].QtyMT += parseFloat(r.QtyMT) || 0;
        byMachine[key].QtyPC += parseFloat(r.QtyPC) || 0;
    });

    const flatRows = sortedNames.map(function (machine) {
        const row = byMachine[machine];
        return {
            Machine: shortMachineLabel(row.MachineNo),
            'Qty MT': row.QtyMT,
            'Qty PC': row.QtyPC
        };
    });

    return buildFlatBlock('CUTTING PRODUCTION', flatRows, summaryExportFlatOptions());
}

function appendExportSpacerRows($tbody, count) {
    for (let i = 0; i < count; i++) {
        $tbody[0].appendChild(document.createElement('tr'));
    }
}

function renderExportBlockRows($tbody, block) {
    if (!block || !block.rows || !block.rows.length) return;
    renderCellGridToTable($tbody, block.rows);
}

function renderExportBlockPair($tbody, left, right) {
    const leftOk = left && left.rows && left.rows.length;
    const rightOk = right && right.rows && right.rows.length;
    if (leftOk && rightOk) {
        renderCellGridToTable($tbody, combineSideBySide(left, right));
    } else if (leftOk) {
        renderExportBlockRows($tbody, left);
    } else if (rightOk) {
        renderExportBlockRows($tbody, right);
    }
}

function getSummaryExportBlocks() {
    const d = lastReportData || {};
    const flatOpts = summaryExportFlatOptions();

    return {
        title: {
            rows: [tagExportRow([cell(
                'SUMMARY OF MIS REPORT — ' + ($('#lblSummaryDate').text() || convertDateFormat($('#txtDate').val()) || ''),
                { type: 'title', bold: true, align: 'center', colspan: 6 }
            )], 'sectionTitle')],
            cols: 6
        },
        rejection: (d.RejectionItemData && d.RejectionItemData.length)
            ? buildFlatBlock('REJECTION', d.RejectionItemData, summaryExportFlatOptions({
                headerLabels: { ItemName: 'Item Name', QtyMT: 'Qty MT', QtyPC: 'Qty PC' }
            }))
            : null,
        pipeCutting: buildPipeCuttingExportBlock(d.PipeCuttingData),
        receiving: buildFlatBlock('RECEIVING', d.MRNReceive || [], flatOpts),
        dispatch: buildFlatBlock('DISPATCH', d.DispatchSales || [], flatOpts),
        pipeProduction: buildFlatBlock('PIPE PRODUCTION', d.ProductionData || [], flatOpts),
        slittingShift: buildFlatBlock(
            'SLITTING PRODUCTION',
            normalizeSlittingShiftRows(d.SlittingShiftSummary || []),
            flatOpts
        ),
        yield: buildFlatBlock('YIELD %', d.YieldPercentData || [], summaryExportFlatOptions({
            yieldHeatmap: true,
            formatCellFn: function (value, key) {
                return formatSummaryCellValue(value, key, { yieldHeatmap: true });
            }
        })),
        slittingItem: buildFlatBlock('ITEM WISE SUMMARY — SLITTING', d.SlittingItemSummary || [], summaryExportFlatOptions({
            headerLabels: { ItemName: 'Item Name' }
        }))
    };
}

function buildSummaryExportTable() {
    const sections = getSummaryExportBlocks();
    const $table = $('#tblExportMaster');
    const $tbody = $table.find('tbody');
    $tbody.empty();
    $table.attr('cellspacing', '0').attr('cellpadding', '0').css({ borderCollapse: 'collapse', width: '100%' });

    renderExportBlockRows($tbody, sections.title);
    appendExportSpacerRows($tbody, 2);
    renderExportBlockPair($tbody, sections.rejection, sections.pipeCutting);
    appendExportSpacerRows($tbody, 2);
    renderExportBlockPair($tbody, sections.receiving, sections.dispatch);
    appendExportSpacerRows($tbody, 2);
    renderExportBlockPair($tbody, sections.pipeProduction, sections.slittingShift);
    appendExportSpacerRows($tbody, 2);
    renderExportBlockPair($tbody, sections.yield, sections.slittingItem);
}

function buildExportTable() {
    if (getActiveReportMode() === 'summary') {
        buildSummaryExportTable();
        return;
    }

    const receivingBlock = buildFlatBlock('RECEIVING', lastReportData.MRNReceive);
    const productionBlock = buildGroupedBlock('PRODUCTION', lastReportData.ProductionData, 'Machine');
    const dispatchBlock   = buildFlatBlock('DISPATCH', lastReportData.DispatchSales);
    const slittingBlock   = buildSlittingBlock('SLITTING', lastReportData.SlittingData);

    const topRows    = combineSideBySide(receivingBlock, productionBlock);
    const bottomRows = combineSideBySide(dispatchBlock, slittingBlock);

    const $table = $('#tblExportMaster');
    const $tbody = $table.find('tbody');
    $tbody.empty();
    $table.attr('cellspacing', '0').attr('cellpadding', '0').css({ borderCollapse: 'collapse', width: '100%' });

    renderCellGridToTable($tbody, topRows);
    $tbody[0].appendChild(document.createElement('tr'));
    $tbody[0].appendChild(document.createElement('tr'));
    renderCellGridToTable($tbody, bottomRows);
}

function applyPdfTableStyles(table) {
    table.className = 'pdf-section-table';
    table.setAttribute('cellspacing', '0');
    table.setAttribute('cellpadding', '0');
    table.style.borderCollapse = 'collapse';
    table.style.width = '100%';
    table.style.minWidth = '100%';
    table.style.tableLayout = 'fixed';
    table.style.background = '#ffffff';
    table.style.fontSize = PDF_LAYOUT.fontSizePx;
}

// PDF: one full-width table per section so mixed column counts do not leave blank space on the right
function buildSummaryPdfExportDom(wrapper) {
    wrapper.querySelectorAll('table.pdf-section-table').forEach(function (t) { t.remove(); });

    const sections = getSummaryExportBlocks();
    const blocks = [
        sections.title,
        sections.rejection,
        sections.pipeCutting,
        sections.receiving,
        sections.dispatch,
        sections.pipeProduction,
        sections.slittingShift,
        sections.yield,
        sections.slittingItem
    ];

    const sectionTables = [];
    blocks.forEach(function (block) {
        if (!block || !block.rows || block.rows.length === 0) return;
        const table = document.createElement('table');
        applyPdfTableStyles(table);
        const tbody = document.createElement('tbody');
        renderCellGridToTable($(tbody), block.rows);
        table.appendChild(tbody);
        wrapper.appendChild(table);
        sectionTables.push(table);
    });
    return sectionTables;
}

function buildPdfExportDom(wrapper) {
    wrapper.querySelectorAll('table.pdf-section-table').forEach(function (t) { t.remove(); });

    if (getActiveReportMode() === 'summary') {
        return buildSummaryPdfExportDom(wrapper);
    }

    const blocks = [
        buildFlatBlock('RECEIVING', lastReportData.MRNReceive),
        buildGroupedBlock('PRODUCTION', lastReportData.ProductionData, 'Machine'),
        buildFlatBlock('DISPATCH', lastReportData.DispatchSales),
        buildSlittingBlock('SLITTING', lastReportData.SlittingData)
    ];

    const sectionTables = [];
    blocks.forEach(function (block) {
        if (!block || !block.rows || block.rows.length === 0) return;
        const table = document.createElement('table');
        applyPdfTableStyles(table);
        const tbody = document.createElement('tbody');
        renderCellGridToTable($(tbody), block.rows);
        table.appendChild(tbody);
        wrapper.appendChild(table);
        sectionTables.push(table);
    });
    return sectionTables;
}

function getPdfWrapperWidthPx(usableWMm) {
    return Math.max(960, Math.round((usableWMm / 25.4) * 96));
}

function updatePdfRepeatState(state, info) {
    if (!info) return;
    if (info.type === 'sectionTitle') {
        state.repeatTrs = [];
        return;
    }
    if (info.type === 'groupBand') {
        state.repeatTrs = [{ tr: info.tr, h: info.h }];
        return;
    }
    if (info.type === 'columnHeader') {
        if (state.repeatTrs.length === 1 &&
            state.repeatTrs[0].tr.getAttribute('data-export-type') === 'groupBand') {
            state.repeatTrs = [state.repeatTrs[0], { tr: info.tr, h: info.h }];
        } else {
            state.repeatTrs = [{ tr: info.tr, h: info.h }];
        }
        return;
    }
    if (info.type === 'slitBand') {
        state.repeatTrs = [{ tr: info.tr, h: info.h }];
        return;
    }
    if (info.type === 'slitSubHead') {
        if (state.repeatTrs.length &&
            state.repeatTrs[0].tr.getAttribute('data-export-type') === 'slitBand') {
            state.repeatTrs = [state.repeatTrs[0], { tr: info.tr, h: info.h }];
        } else {
            state.repeatTrs = [{ tr: info.tr, h: info.h }];
        }
    }
}

function collectSlittingGroupRows(rowInfos, startIndex) {
    const group = rowInfos[startIndex].slittingGroup;
    if (!group) return [rowInfos[startIndex]];
    const batch = [rowInfos[startIndex]];
    let j = startIndex + 1;
    while (j < rowInfos.length && rowInfos[j].slittingGroup === group) {
        batch.push(rowInfos[j]);
        j++;
    }
    return batch;
}

function measurePdfRowHeight(tr) {
    return Math.max(tr.offsetHeight || tr.getBoundingClientRect().height || 0, PDF_LAYOUT.minRowPx);
}

// Rowspan slitting groups: sum of row heights can under-count; use DOM span when possible
function measureBatchHeight(batch) {
    if (!batch || !batch.length) return 0;
    if (batch.length === 1) return batch[0].h;

    const firstTr = batch[0].tr;
    const lastTr = batch[batch.length - 1].tr;
    if (firstTr.offsetParent && firstTr.offsetParent === lastTr.offsetParent) {
        const spanH = lastTr.offsetTop + lastTr.offsetHeight - firstTr.offsetTop;
        if (spanH > 0) return spanH;
    }

    return batch.reduce(function (sum, info) { return sum + info.h; }, 0);
}

function buildPdfRowPages(sectionTables, usableHeightPx) {
    const rowInfos = [];
    sectionTables.forEach(function (table) {
        Array.from(table.querySelectorAll('tbody tr')).forEach(function (tr) {
            rowInfos.push({
                tr: tr,
                h: measurePdfRowHeight(tr),
                type: tr.getAttribute('data-export-type') || 'data',
                slittingGroup: tr.getAttribute('data-export-slitting-group') || '',
                cols: parseInt(tr.getAttribute('data-export-cols') || '0', 10) || tr.cells.length
            });
        });
    });
    const filtered = rowInfos.filter(function (info) { return info.type !== 'spacer'; });

    const pages = [];
    let current = [];
    let currentH = 0;
    const state = { repeatTrs: [] };

    function appendRepeatHeaders() {
        state.repeatTrs.forEach(function (item) {
            current.push(item.tr.cloneNode(true));
            currentH += item.h;
        });
    }

    function startNewPage() {
        if (current.length) pages.push({ rows: current, contentH: currentH });
        current = [];
        currentH = 0;
        appendRepeatHeaders();
    }

    for (let i = 0; i < filtered.length; i++) {
        const batch = filtered[i].slittingGroup
            ? collectSlittingGroupRows(filtered, i)
            : [filtered[i]];

        updatePdfRepeatState(state, batch[0]);
        const batchH = measureBatchHeight(batch);

        if (current.length > 0 && currentH + batchH > usableHeightPx) {
            startNewPage();
        }

        batch.forEach(function (info) {
            current.push(info.tr.cloneNode(true));
        });
        currentH += batchH;

        if (filtered[i].slittingGroup) {
            i += batch.length - 1;
        }
    }

    if (current.length) pages.push({ rows: current, contentH: currentH });
    return pages;
}

function buildPdfPageTable(pageRows) {
    const table = document.createElement('table');
    applyPdfTableStyles(table);
    const tbody = document.createElement('tbody');
    pageRows.forEach(function (tr) { tbody.appendChild(tr.cloneNode(true)); });
    table.appendChild(tbody);
    return table;
}

// Split page rows into separate full-width tables when column counts change between sections
function buildPdfPageFragment(pageRows) {
    const host = document.createElement('div');
    host.style.width = '100%';
    host.style.background = '#ffffff';

    let group = [];
    let groupCols = null;

    function flushGroup() {
        if (!group.length) return;
        host.appendChild(buildPdfPageTable(group));
        group = [];
    }

    pageRows.forEach(function (tr) {
        const cols = parseInt(tr.getAttribute('data-export-cols') || '0', 10) || tr.cells.length;
        const slitGroup = tr.getAttribute('data-export-slitting-group') || '';
        const prevSlit = group.length
            ? (group[group.length - 1].getAttribute('data-export-slitting-group') || '')
            : '';
        const sameSlitGroup = slitGroup && slitGroup === prevSlit;

        if (groupCols !== null && cols !== groupCols && !sameSlitGroup) flushGroup();
        if (!sameSlitGroup) groupCols = cols;
        group.push(tr);
    });
    flushGroup();
    return host;
}

function waitNextFrame() {
    return new Promise(function (resolve) { requestAnimationFrame(function () { resolve(); }); });
}

function getReportFileName() {
    const currentDate = new Date();
    const dateString = currentDate.getFullYear() + "-" +
        (currentDate.getMonth() + 1).toString().padStart(2, "0") + "-" +
        currentDate.getDate().toString().padStart(2, "0");
    const prefix = getActiveReportMode() === 'summary' ? 'MISReportSummary_' : 'MISReport_';
    return prefix + dateString;
}

function ExportExcel() {
    if (!lastReportData) {
        toastr.warning("Please load the report first.");
        return;
    }

    buildExportTable();
    const modeLabel = getActiveReportMode() === 'summary' ? 'Summary' : 'Detail';
    downloadTableAsExcel('tblExportMaster', getReportFileName());
    toastr.success(modeLabel + ' report exported to Excel.');
}

function downloadTableAsExcel(tableId, filename) {
    const table = document.getElementById(tableId);
    if (!table) return;

    const fileName = filename + '.xls';
    if (typeof XLSX !== 'undefined' && XLSX.utils && typeof window.bizsolSaveExcelWorkbook === 'function') {
        const wb = XLSX.utils.book_new();
        const ws = XLSX.utils.table_to_sheet(table, { raw: true });
        XLSX.utils.book_append_sheet(wb, ws, 'MIS Report');
        window.bizsolSaveExcelWorkbook(wb, fileName.replace(/\.xls$/i, '.xlsx'));
        return;
    }

    const tableHtml = table.outerHTML;
    const template =
        '<html xmlns:o="urn:schemas-microsoft-com:office:office" ' +
        'xmlns:x="urn:schemas-microsoft-com:office:excel" ' +
        'xmlns="http://www.w3.org/TR/REC-html40">' +
        '<head><meta charset="UTF-8">' +
        '<!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet>' +
        '<x:Name>MIS Report</x:Name>' +
        '<x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions>' +
        '</x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]-->' +
        '<style>td{mso-number-format:"\\@";}</style>' +
        '</head><body>' + tableHtml + '</body></html>';

    if (typeof window.bizsolDownloadExcelBlob === 'function') {
        const blob = new Blob([template], { type: 'application/octet-stream' });
        window.bizsolDownloadExcelBlob(blob, fileName);
        return;
    }

    const dataUri = 'data:application/vnd.ms-excel;base64,' + base64EncodeUnicode(template);
    const link = document.createElement('a');
    link.href = dataUri;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

function base64EncodeUnicode(str) {
    const utf8 = encodeURIComponent(str).replace(/%([0-9A-F]{2})/g, function (_, p1) {
        return String.fromCharCode(parseInt(p1, 16));
    });
    return window.btoa(utf8);
}

async function ExportPdf() {
    if (!lastReportData) {
        toastr.warning("Please load the report first.");
        return;
    }

    const JsPDF = (window.jspdf && window.jspdf.jsPDF) || window.jsPDF;
    if (!JsPDF || typeof html2canvas !== 'function') {
        toastr.error("PDF library not loaded. Please refresh the page.");
        return;
    }

    _pdfExportCompact = true;

    const wrapper = document.getElementById('misPdfExportWrap');
    if (!wrapper) {
        _pdfExportCompact = false;
        toastr.error("PDF export container not found.");
        return;
    }

    const sectionTables = buildPdfExportDom(wrapper);
    if (!sectionTables.length) {
        _pdfExportCompact = false;
        toastr.warning("No data available for PDF export.");
        return;
    }

    const prev = {
        display: wrapper.style.display,
        position: wrapper.style.position,
        left: wrapper.style.left,
        top: wrapper.style.top,
        zIndex: wrapper.style.zIndex,
        background: wrapper.style.background,
        width: wrapper.style.width
    };

    const pdf = new JsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const margin = PDF_LAYOUT.marginMm;
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const usableW = pageW - margin * 2;
    const usableH = pageH - margin * 2;
    const wrapperWidthPx = getPdfWrapperWidthPx(usableW);

    wrapper.style.display = 'block';
    wrapper.style.position = 'fixed';
    wrapper.style.left = '-12000px';
    wrapper.style.top = '0';
    wrapper.style.zIndex = '-1';
    wrapper.style.background = '#ffffff';
    wrapper.style.width = wrapperWidthPx + 'px';
    wrapper.style.overflow = 'hidden';

    const $btn = $('#btnDownload');
    $btn.prop('disabled', true);

    try {
        await waitNextFrame();
        await waitNextFrame();

        const usablePx = wrapperWidthPx * (usableH / usableW);
        const pages = buildPdfRowPages(sectionTables, usablePx);

        for (let p = 0; p < pages.length; p++) {
            const pageFragment = buildPdfPageFragment(pages[p].rows);
            const captureHost = document.createElement('div');
            captureHost.style.width = wrapperWidthPx + 'px';
            captureHost.style.overflow = 'hidden';
            captureHost.style.background = '#ffffff';
            captureHost.appendChild(pageFragment);
            wrapper.appendChild(captureHost);
            await waitNextFrame();

            const captureW = captureHost.offsetWidth;
            const captureH = captureHost.offsetHeight;

            const canvas = await html2canvas(captureHost, {
                scale: 2,
                useCORS: true,
                backgroundColor: '#ffffff',
                logging: false,
                width: captureW,
                height: captureH,
                windowWidth: captureW,
                windowHeight: captureH
            });

            wrapper.removeChild(captureHost);

            if (p > 0) pdf.addPage();

            // Scale to full page width; keep natural height (do not stretch short pages)
            const drawW = usableW;
            const drawH = Math.min(usableH, (captureH / captureW) * drawW);

            pdf.addImage(
                canvas.toDataURL('image/jpeg', 0.92),
                'JPEG',
                margin,
                margin,
                drawW,
                drawH,
                undefined,
                'FAST'
            );
        }

        pdf.save(getReportFileName() + '.pdf');
        toastr.success((getActiveReportMode() === 'summary' ? 'Summary' : 'Detail') + ' report exported to PDF.');
    } catch (err) {
        console.error('PDF export failed:', err);
        toastr.error("Failed to generate PDF.");
    } finally {
        _pdfExportCompact = false;
        wrapper.querySelectorAll('table.pdf-section-table').forEach(function (t) { t.remove(); });
        wrapper.style.display = prev.display;
        wrapper.style.position = prev.position;
        wrapper.style.left = prev.left;
        wrapper.style.top = prev.top;
        wrapper.style.zIndex = prev.zIndex;
        wrapper.style.background = prev.background;
        wrapper.style.width = prev.width;
        wrapper.style.overflow = '';
        $btn.prop('disabled', false);
    }
}

window.GetReportData = GetReportData;
window.ExportExcel = ExportExcel;
window.ExportPdf = ExportPdf;
