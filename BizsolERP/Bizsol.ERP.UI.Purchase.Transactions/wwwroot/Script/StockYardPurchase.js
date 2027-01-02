import { StockYardPurchaseService } from '../../Bizsol.WebERP.UI.Shared/js/JSServices/StockYardPurchaseService.js';
import { MenuService } from '../../Bizsol.WebERP.UI.Shared/js/JSServices/MenuServices.js';
import { BizSolHelperFunction } from '../../Bizsol.WebERP.UI.Shared/js/HelperFunction.js';

/* Excel headers mapped to StockYardPurchase table columns, including common aliases. */
const EXCEL_HEADER_ROW = {
    'Material': 'Material',
    'Warehouse': 'Warehouse',
    'SLoc.': 'SLoc',
    'Batch': 'Batch',
    'Product': 'Product',
    'Product Desc.': 'ProductDesc',
    'Grade': 'Grade',
    'Wagon Number': 'WagonNumber',
    'Arrival Date': 'ArrivalDate',
    'Link Date': 'LinkDate',
    'Dim. 1[mm]': 'Dim1MM',
    'Dim. 2[mm]': 'Dim2MM',
    'Dim. 3[mm]': 'Dim3MM',
    'Dim. 4[mm]': 'Dim4MM',
    'Available Stock[MT]': 'AvailableStockMT',
    'TDC': 'TDC',
    'Installment No.': 'InstallmentNo',
    'CA Number': 'CANumber',
    'Age (In Days)': 'AgeInDays'
};

const YARD_HEADER_ALIASES = {
    Material: ['material', 'material code', 'material no', 'material number'],
    Warehouse: ['warehouse', 'warehouse code', 'wh', 'ship to party', 'ship to'],
    SLoc: ['sloc', 's loc', 'storage location', 'storage loc', 'stor loc'],
    Batch: ['batch', 'batch no', 'batch number', 'batch nr'],
    Product: ['product', 'material grp', 'mat grp', 'material group', 'mat group'],
    ProductDesc: ['product desc', 'product description', 'mat desc', 'material desc', 'material description', 'description', 'mat grp desc'],
    Grade: ['grade', 'quality', 'qlty'],
    WagonNumber: ['wagon number', 'wagon no', 'wagon numb', 'wagon num', 'wagon nr', 'wagon'],
    ArrivalDate: ['arrival date', 'arrival', 'arr date', 'created on', 'created date'],
    LinkDate: ['link date', 'linked date'],
    Dim1MM: ['dim 1 mm', 'dim 1', 'dim1', 'd1', 'thickness', 'thk'],
    Dim2MM: ['dim 2 mm', 'dim 2', 'dim2', 'd2', 'width'],
    Dim3MM: ['dim 3 mm', 'dim 3', 'dim3', 'd3'],
    Dim4MM: ['dim 4 mm', 'dim 4', 'dim4', 'd4'],
    AvailableStockMT: ['available stock mt', 'available stock', 'avail stock mt', 'avail stock', 'avail mt', 'stock mt', 'stock', 'delivery quantity', 'delivery qty', 'qty mt', 'quantity mt'],
    TDC: ['tdc'],
    InstallmentNo: ['installment no', 'installment number', 'inst no', 'inst number'],
    CANumber: ['ca number', 'ca no', 'ca num', 'ca'],
    AgeInDays: ['age in days', 'age days', 'age'],
    OwningRailway: ['owning railway', 'railway', 'rly']
};

let G_LastSypWrapWidth = 0;

BizSolHelperFunction.setHeadingFromQueryParam('#ERPHeading', 'ModuleDesp');

let G_YardRows = [];
let G_OfferRows = [];
let G_ValidityRows = [];
let G_ValidityExtendMode = false;
let G_ActiveTab = 'import';
/** Codes marked Accept in UI (pending rows) — show Rate / Expiry inputs. */
let G_OfferAcceptEdit = {};
let G_PendingOfferActionCode = 0;
let G_OfferSaving = {};
/** Offer tab row checkboxes (for Excel export). */
let G_OfferChecked = {};
/** GodownMaster list for Sent For PO dropdown (Code, Desp). */
let G_GodownList = [];
/** Vendor/client list for yard import (Code, AccountDesp). */
let G_VendorList = [];
/** Show Sent SO toolbar button after offer Excel download (same checkbox rows). */
let G_OfferExcelDownloaded = false;
/** Last OL header parsed from offer PDF import (shown until API returns OLNo). */
let G_LastDocOlHeader = { olNo: '', olDate: '', validUpto: '' };

const OFFER_IMPORT_HEADERS = {
    'Batch': 'Batch',
    'GRADE': 'Grade',
    'Grade': 'Grade',
    'D1': 'D1',
    'D2': 'D2',
    'Dim.1': 'D1',
    'Dim.2': 'D2',
    'Dim1': 'D1',
    'Dim2': 'D2',
    'Dim. 1[mm]': 'D1',
    'Dim. 2[mm]': 'D2',
    'Dim.1 [MM]': 'D1',
    'Dim.2 [MM]': 'D2',
    'Rate': 'OLRate',
    'RATE': 'OLRate',
    'OL Rate': 'OLRate',
    'OLRate': 'OLRate',
    'Expiry Date': 'ValidUpto',
    'Expiry': 'ValidUpto',
    'EXPIRY DATE': 'ValidUpto',
    'Valid Upto': 'ValidUpto',
    'ValidUpto': 'ValidUpto',
    'TDC': 'TDC',
    'OL No': 'OLNo',
    'OLNo': 'OLNo',
    'OL Date': 'OLDate',
    'Dated': 'OLDate',
    'OLDate': 'OLDate'
};

function _norm(v) { return String(v == null ? '' : v).trim().toLowerCase(); }
function _fmtNum(v, d) {
    const n = parseFloat(v); if (isNaN(n)) return '0.' + '0'.repeat(d || 3);
    return n.toLocaleString('en-IN', { minimumFractionDigits: d || 3, maximumFractionDigits: d || 3 });
}
function _toast(type, msg) {
    if (window.toastr && toastr[type]) toastr[type](msg);
    else if (type === 'error') alert(msg);
    else if (type === 'warning') alert(msg);
    else alert(msg);
}

function _saveResult(res) {
    const row = Array.isArray(res) ? res[0] : res;
    const status = row ? (row.Status || row.status) : 'N';
    return { ok: status !== 'N', msg: (row && (row.Msg || row.msg)) || '' };
}

/* Offer tab status dropdown -> stored procedure mode (one mode per filter). */
const OFFER_LIST_MODES = {
    OFFERLIST_ALL: 'All',
    OFFERLIST_PENDING: 'Mark For Offer',
    OFFERLIST_OFFERSENT: 'Offer Sent',
    OFFERLIST_OFFERRECEIVED: 'Offer Received',
    OFFERLIST_SENTSO: 'Sent For SO',
    OFFERLIST_SENTPO: 'Sent For DO',
    OFFERLIST_COMPLETED: 'Completed',
    OFFERLIST_RELEASED: 'Released (Closed)'
};

function _isReportOpenTo() {
    return String($('#ddlYardOpenTo').val() || '').trim() === 'Report';
}

function _offerStatusMode() {
    const v = ($('#ddlYardStatus').val() || '').trim();
    if (OFFER_LIST_MODES[v]) return v;
    return 'OFFERLIST_ALL';
}

function _offerListMode() {
    const statusMode = _offerStatusMode();
    if (_isReportOpenTo()) return statusMode.replace('OFFERLIST_', 'REPORTLIST_');
    return statusMode;
}

/** Which offer grid columns to show for the current status filter. */
function _offerGridUi() {
    const mode = _offerStatusMode();
    const isReport = _isReportOpenTo();
    return {
        olCols: mode !== 'OFFERLIST_PENDING',
        allExtraCols: mode === 'OFFERLIST_ALL',
        releasedReason: mode === 'OFFERLIST_ALL' || mode === 'OFFERLIST_RELEASED',
        godownCols: mode === 'OFFERLIST_ALL' || mode === 'OFFERLIST_SENTPO' || mode === 'OFFERLIST_COMPLETED',
        sentPoCol: mode === 'OFFERLIST_ALL' || mode === 'OFFERLIST_SENTSO' || mode === 'OFFERLIST_SENTPO' || mode === 'OFFERLIST_COMPLETED',
        actionCol: !isReport && (mode === 'OFFERLIST_OFFERSENT' || mode === 'OFFERLIST_OFFERRECEIVED'),
        allowAcceptBtn: !isReport && (mode === 'OFFERLIST_OFFERSENT' || mode === 'OFFERLIST_OFFERRECEIVED'),
        allowCloseBtn: !isReport && mode === 'OFFERLIST_OFFERRECEIVED',
        showSentSoToolbar: !isReport && mode === 'OFFERLIST_OFFERRECEIVED',
        showSaveMrnBtn: !isReport && mode === 'OFFERLIST_SENTPO',
        viewMode: isReport || mode === 'OFFERLIST_ALL' || mode === 'OFFERLIST_COMPLETED',
        showImportBtn: !isReport && mode === 'OFFERLIST_OFFERSENT',
        showSaveBtn: !isReport && mode === 'OFFERLIST_PENDING',
        statusDateCol: isReport
    };
}

function _filterParams() {
    return {
        fromDate: $('#txtFromDate').val() || '',
        toDate: $('#txtToDate').val() || '',
        listMode: _offerListMode()
    };
}

function _ynFlag(v) {
    return String(v || 'N').trim().toUpperCase() === 'Y' ? 'Y' : 'N';
}

/** DB stores P / A / C — grid shows Pending / Accept / Released. */
function _normOfferStatus(v) {
    const s = _norm(v);
    if (s === 'a' || s === 'accept') return 'Accept';
    if (s === 'c' || s === 'closed' || s === 'close' || s === 'released') return 'Released';
    return 'Pending';
}

function _fieldKeyVariants(name) {
    const keys = [name];
    if (name.length > 2 && name.indexOf('OL') === 0) {
        keys.push('ol' + name.slice(2));
    }
    keys.push(name.charAt(0).toLowerCase() + name.slice(1));
    return keys;
}

function _field(row, name) {
    if (!row) return undefined;
    let fallback;
    _fieldKeyVariants(name).forEach(function (key) {
        const val = row[key];
        if (val !== undefined && val !== null && val !== '') {
            if (fallback === undefined) fallback = val;
        } else if (val !== undefined && fallback === undefined) {
            fallback = val;
        }
    });
    return fallback;
}

function _offerRate(row) {
    const ol = _field(row, 'OLRate');
    if (ol !== undefined && ol !== null && ol !== '') return ol;
    return _field(row, 'Rate');
}

function _offerValidUpto(row) {
    const vu = _field(row, 'ValidUpto');
    if (vu !== undefined && vu !== null && vu !== '') return vu;
    return _field(row, 'ExpiryDate');
}

/** Offer-tab processing uses ValidityExtendedDate when it is set. */
function _offerEffectiveValidUpto(row) {
    const ext = _field(row, 'ValidityExtendedDate') || _field(row, 'EffectiveValidUpto');
    if (ext !== undefined && ext !== null && ext !== '') return ext;
    return _offerValidUpto(row);
}

function _resolveRowOlNo(row) {
    const fromRow = String(_field(row, 'OLNo') || '').trim();
    if (fromRow) return fromRow;
    const hdr = G_LastDocOlHeader || {};
    if (!hdr.olNo) return '';
    const rowOd = _dateToIso(_field(row, 'OLDate'));
    const rowVu = _dateToIso(_offerValidUpto(row));
    const hdrOd = _dateToIso(hdr.olDate);
    const hdrVu = _dateToIso(hdr.validUpto);
    if (rowOd && hdrOd && rowOd === hdrOd) return String(hdr.olNo).trim();
    if (rowOd && rowVu && hdrOd && hdrVu && rowOd === hdrOd && rowVu === hdrVu) return String(hdr.olNo).trim();
    return '';
}

function _setOfferOlFields(row, olNo, olDateIso, olRate, validUptoIso) {
    if (!row) return;
    if (olNo !== undefined) row.OLNo = olNo;
    if (olDateIso !== undefined) row.OLDate = olDateIso;
    if (olRate !== undefined) row.OLRate = olRate;
    if (validUptoIso !== undefined) row.ValidUpto = validUptoIso;
}

function _normBatch(b) {
    let s = String(b == null ? '' : b).trim().replace(/\D/g, '');
    if (!s) return '';
    while (s.length > 1 && s.charAt(0) === '0') {
        s = s.slice(1);
    }
    return s;
}

function _batchMatches(importBatch, rowBatch) {
    const a = _normBatch(importBatch);
    const b = _normBatch(rowBatch);
    if (!a || !b) return false;
    if (a === b) return true;
    if (a.length >= 6 && b.length >= 6 && (a.endsWith(b) || b.endsWith(a))) return true;
    return false;
}

function _offerGridBatchNorms() {
    const gridNorms = {};
    G_OfferRows.forEach(function (r) {
        const n = _normBatch(_field(r, 'Batch'));
        if (n) gridNorms[n] = true;
    });
    return gridNorms;
}

function _isProductHsCode(digits) {
    return /^72\d{6,8}$/.test(digits);
}

/** Pick coil batch from PDF text block (batch often on next line after dimensions). */
function _pickImportBatchFromText(text, olNoDigits) {
    const gridNorms = _offerGridBatchNorms();
    const sailRaw = text.match(/\b(00\d{8,10})\b/g) || [];
    for (let i = 0; i < sailRaw.length; i++) {
        const digits = sailRaw[i].replace(/\D/g, '');
        if (olNoDigits && digits === olNoDigits) continue;
        const norm = _normBatch(sailRaw[i]);
        if (!norm) continue;
        if (gridNorms[norm]) return norm;
    }
    if (sailRaw.length) return _normBatch(sailRaw[0]);

    const nums = text.match(/\b\d{7,12}\b/g) || [];
    const candidates = [];
    nums.forEach(function (raw) {
        const digits = raw.replace(/\D/g, '');
        if (!digits || digits.length < 7) return;
        if (olNoDigits && digits === olNoDigits) return;
        if (_isProductHsCode(digits)) return;
        const norm = _normBatch(raw);
        if (!norm) return;
        candidates.push({ raw: raw, norm: norm, hasLeading00: /^00/.test(digits) });
    });
    if (!candidates.length) return '';

    let hit = candidates.find(function (c) { return gridNorms[c.norm]; });
    if (hit) return hit.norm;
    hit = candidates.find(function (c) { return c.hasLeading00; });
    if (hit) return hit.norm;
    return candidates[candidates.length - 1].norm;
}

function _contextBlock(lines, idx, before, after) {
    const parts = [];
    for (let j = Math.max(0, idx - before); j <= Math.min(lines.length - 1, idx + after); j++) {
        parts.push(lines[j] || '');
    }
    return parts.join('\t');
}

function _extractOlRateFromText(text) {
    const plusM = text.match(/\b(\d{4,6})\.\+/);
    if (plusM) return parseFloat(plusM[1]) || 0;
    const candidates = (text.match(/\b\d{4,6}(?:\.\+)?\b/g) || [])
        .map(function (x) { return parseFloat(String(x).replace(/\.$/, '').replace(/\+$/, '')); })
        .filter(function (n) {
            return !isNaN(n) && n >= 10000 && n < 1000000;
        });
    return candidates.length ? candidates[0] : 0;
}

function _normGradeKey(g) {
    return String(g == null ? '' : g).replace(/\s+/g, ' ').trim().toLowerCase();
}

function _parseDotDate(s) {
    if (!s) return '';
    const t = String(s).trim();
    const m = t.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
    if (m) {
        return _isoDateLocal(new Date(parseInt(m[3], 10), parseInt(m[2], 10) - 1, parseInt(m[1], 10)));
    }
    return _dateToIso(t);
}

function _pdfMatrixToText(matrix) {
    return (matrix || []).map(function (row) {
        return (row || []).map(function (c) { return String(c || '').trim(); }).join('\t');
    }).join('\n');
}

function _normDigits(v) {
    return String(v == null ? '' : v).replace(/\D/g, '');
}

/** MOU Doc (e.g. 11795400) and party codes must never become OL No. */
function _collectExcludedOlNumbers(matrix, text) {
    const ex = new Set();
    const m = matrix || [];
    for (let i = 0; i < Math.min(m.length, 80); i++) {
        const row = m[i] || [];
        for (let c = 0; c < row.length - 1; c++) {
            const label = String(row[c] == null ? '' : row[c]).trim();
            const val = _normDigits(row[c + 1]);
            if (!val) continue;
            if (/MOU\s*Doc/i.test(label)) ex.add(val);
            if (/Sold\s*To/i.test(label) && val.length >= 8) ex.add(val);
            if (/Ship\s*To/i.test(label) && val.length >= 8) ex.add(val);
            if (/Bill\s*to/i.test(label) && val.length >= 8) ex.add(val);
        }
    }
    const t = String(text || '');
    const mouM = t.match(/MOU\s*Doc[^\d]{0,24}(\d{5,12})/i);
    if (mouM) ex.add(_normDigits(mouM[1]));
    return ex;
}

function _isLikelyOlNo(digits, excluded) {
    const d = _normDigits(digits);
    if (!/^\d{5,12}$/.test(d)) return false;
    if (d.length >= 10 && d.indexOf('1000') === 0) return false;
    if (excluded && excluded.has(d)) return false;
    return true;
}

function _headerTripleFromCells(cells, excluded) {
    const line = (cells || []).map(function (x) { return String(x || '').trim(); }).join(' ');
    const spacedRe = /(\d{5,12})\s+(\d{1,2}\.\d{1,2}\.\d{4})\s+(\d{1,2}\.\d{1,2}\.\d{4})/g;
    let spaced;
    while ((spaced = spacedRe.exec(line)) !== null) {
        if (_isLikelyOlNo(spaced[1], excluded)) {
            return {
                olNo: _normDigits(spaced[1]),
                olDate: _parseDotDate(spaced[2]),
                validUpto: _parseDotDate(spaced[3])
            };
        }
    }
    const arr = (cells || []).map(function (x) { return String(x || '').trim(); });
    for (let c = 0; c < arr.length; c++) {
        const cell = arr[c].replace(/\s/g, '');
        if (!_isLikelyOlNo(cell, excluded)) continue;
        if (_parseDotDate(arr[c + 1]) && _parseDotDate(arr[c + 2])) {
            return {
                olNo: _normDigits(cell),
                olDate: _parseDotDate(arr[c + 1]),
                validUpto: _parseDotDate(arr[c + 2])
            };
        }
    }
    return null;
}

function _extractOlNoNearLabel(text, excluded) {
    const t = String(text || '');
    const re = /OL\s*No\.?/gi;
    let match;
    while ((match = re.exec(t)) !== null) {
        const slice = t.slice(match.index, match.index + 280);
        const inline = slice.match(/OL\s*No\.?\s*[:\s]*(\d{5,12})/i);
        if (inline && _isLikelyOlNo(inline[1], excluded)) {
            return _normDigits(inline[1]);
        }
        const tripleRe = /(\d{5,12})\s+(\d{1,2}\.\d{1,2}\.\d{4})\s+(\d{1,2}\.\d{1,2}\.\d{4})/g;
        let triple;
        while ((triple = tripleRe.exec(slice)) !== null) {
            if (_isLikelyOlNo(triple[1], excluded)) return _normDigits(triple[1]);
        }
    }
    return '';
}

/** SAIL PDF: OL No. | 22028026 | Dated | 08.12.2026 | Valid Upto | 14.12.2026 on one row. */
function _parseOlHeaderLabelValueRow(row, excluded) {
    const arr = row || [];
    let olNo = '';
    let olDate = '';
    let validUpto = '';
    for (let c = 0; c < arr.length; c++) {
        const label = String(arr[c] == null ? '' : arr[c]).trim();
        const next = String(arr[c + 1] == null ? '' : arr[c + 1]).trim();
        if (/MOU\s*Doc/i.test(label)) continue;
        if (/OL\s*No/i.test(label)) {
            const inLabel = label.match(/OL\s*No\.?\s*[:\s-]*(\d{5,12})/i);
            if (inLabel && _isLikelyOlNo(inLabel[1], excluded)) olNo = _normDigits(inLabel[1]);
            const nextDigits = next.replace(/\s/g, '');
            if (!olNo && _isLikelyOlNo(nextDigits, excluded)) olNo = _normDigits(nextDigits);
        }
        if (/^Dated\b/i.test(label)) olDate = _parseDotDate(next) || olDate;
        if (/Valid\s*Upto/i.test(label)) validUpto = _parseDotDate(next) || validUpto;
    }
    if (olNo || olDate || validUpto) return { olNo: olNo, olDate: olDate, validUpto: validUpto };
    return null;
}

function _dotDateVariants(isoOrDate) {
    const iso = _dateToIso(isoOrDate);
    const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return [];
    const y = m[1];
    const mo = parseInt(m[2], 10);
    const d = parseInt(m[3], 10);
    const pad = String(d).padStart(2, '0') + '.' + String(mo).padStart(2, '0') + '.' + y;
    const loose = d + '.' + mo + '.' + y;
    return [pad, loose, pad.replace(/\./g, ' '), loose.replace(/\./g, ' ')];
}

function _cellMatchesDotDate(cell, isoOrDate) {
    const c = String(cell == null ? '' : cell).trim();
    if (!c) return false;
    const variants = _dotDateVariants(isoOrDate);
    return variants.some(function (v) {
        return c === v || c.indexOf(v) >= 0;
    });
}

/** SAIL PDF: label row then value row — OL No value in column under "OL No." */
function _parseOlHeaderValuesBelowLabels(matrix, excluded) {
    const m = matrix || [];
    for (let i = 0; i < Math.min(m.length - 1, 40); i++) {
        const labelRow = m[i] || [];
        const valRow = m[i + 1] || [];
        const labelText = labelRow.map(function (x) { return String(x || ''); }).join('\t');
        if (!/OL\s*No/i.test(labelText) || !/Dated/i.test(labelText)) continue;
        if (/MOU\s*Doc/i.test(labelText) && !/Valid\s*Upto/i.test(labelText)) continue;

        const triple = _headerTripleFromCells(valRow, excluded);
        if (triple && triple.olNo) return triple;

        let olNo = '';
        let olDate = '';
        let validUpto = '';
        for (let c = 0; c < labelRow.length; c++) {
            const lbl = String(labelRow[c] || '').trim();
            let valC = c;
            if (/OL\s*No/i.test(lbl)) {
                const inLabel = lbl.match(/OL\s*No\.?\s*[:\s-]*(\d{5,12})/i);
                if (inLabel && _isLikelyOlNo(inLabel[1], excluded)) olNo = _normDigits(inLabel[1]);
                for (let dc = 0; dc <= 2; dc++) {
                    const v = String(valRow[valC + dc] || valRow[c + dc] || '').trim().replace(/\s/g, '');
                    if (!olNo && _isLikelyOlNo(v, excluded)) olNo = _normDigits(v);
                }
            }
            if (/^Dated\b/i.test(lbl)) {
                olDate = _parseDotDate(valRow[c]) || _parseDotDate(valRow[c + 1]) || olDate;
            }
            if (/Valid\s*Upto/i.test(lbl)) {
                validUpto = _parseDotDate(valRow[c]) || _parseDotDate(valRow[c + 1]) || validUpto;
            }
        }
        if (!olNo) {
            for (let c = 0; c < valRow.length; c++) {
                const v = _normDigits(valRow[c]);
                if (_isLikelyOlNo(v, excluded)) {
                    olNo = v;
                    if (!olDate) olDate = _parseDotDate(valRow[c + 1]);
                    if (!validUpto) validUpto = _parseDotDate(valRow[c + 2]);
                    break;
                }
            }
        }
        if (olNo || olDate || validUpto) {
            return { olNo: olNo, olDate: olDate, validUpto: validUpto };
        }
    }
    return null;
}

function _parseOlNoFromMatrixWhenDatesKnown(matrix, excluded, olDate, validUpto) {
    const wantD = _dateToIso(olDate);
    const wantV = _dateToIso(validUpto);
    if (!wantD && !wantV) return '';
    const m = matrix || [];
    for (let i = 0; i < Math.min(m.length, 45); i++) {
        const row = m[i] || [];
        const hasD = wantD && row.some(function (cell) { return _cellMatchesDotDate(cell, wantD); });
        const hasV = wantV && row.some(function (cell) { return _cellMatchesDotDate(cell, wantV); });
        if (!hasD && !hasV) continue;
        if (hasD && wantV && !hasV) continue;
        for (let c = 0; c < row.length; c++) {
            const v = _normDigits(row[c]);
            if (_isLikelyOlNo(v, excluded)) return v;
        }
        const prev = m[i - 1] || [];
        for (let c = 0; c < prev.length; c++) {
            const v = _normDigits(prev[c]);
            if (_isLikelyOlNo(v, excluded)) return v;
        }
    }
    return '';
}

function _finalizeOlHeader(hdr, matrix, text) {
    const h = hdr || { olNo: '', olDate: '', validUpto: '' };
    const t = String(text || '');
    const excluded = _collectExcludedOlNumbers(matrix, t);
    let olNo = String(h.olNo || '').trim();
    let olDate = h.olDate || '';
    let validUpto = h.validUpto || '';

    if (!olNo) {
        olNo = _parseOlNoFromMatrixWhenDatesKnown(matrix, excluded, olDate, validUpto)
            || _resolveOlNoFromKnownDates(t.slice(0, 8000), excluded, olDate, validUpto)
            || _scanMatrixOlNoCell(matrix, excluded)
            || _extractOlNoNearLabel(t.slice(0, 8000), excluded)
            || '';
    }
    return { olNo: String(olNo || '').trim(), olDate: olDate, validUpto: validUpto };
}

function _parseOlHeaderFromTabLine(line, excluded) {
    const parts = String(line || '').split(/\t/).map(function (p) { return p.trim(); });
    return _parseOlHeaderLabelValueRow(parts, excluded);
}

/**
 * SAIL OL header: same row (label|value pairs) or next row with values only.
 */
function _parseOlHeaderFromMatrix(matrix, excluded) {
    const m = matrix || [];
    const merged = { olNo: '', olDate: '', validUpto: '' };
    for (let i = 0; i < Math.min(m.length, 45); i++) {
        const row = m[i] || [];
        const pairRow = _parseOlHeaderLabelValueRow(row, excluded);
        if (pairRow) {
            if (pairRow.olNo) merged.olNo = pairRow.olNo;
            if (pairRow.olDate) merged.olDate = pairRow.olDate;
            if (pairRow.validUpto) merged.validUpto = pairRow.validUpto;
        }
    }
    if (merged.olNo && merged.olDate && merged.validUpto) return merged;
    const below = _parseOlHeaderValuesBelowLabels(matrix, excluded);
    if (below) {
        merged.olNo = merged.olNo || below.olNo;
        merged.olDate = merged.olDate || below.olDate;
        merged.validUpto = merged.validUpto || below.validUpto;
    }
    if (merged.olNo) return merged;
    for (let i = 0; i < Math.min(m.length, 35); i++) {
        const row = m[i] || [];
        for (let c = 0; c < row.length; c++) {
            const cell = String(row[c] || '');
            if (!/OL\s*No/i.test(cell)) continue;
            let valCell = String(row[c + 1] || '').trim().replace(/\s/g, '');
            if (!_isLikelyOlNo(valCell, excluded) && m[i + 1]) {
                valCell = String(m[i + 1][c] || m[i + 1][c + 1] || '').trim().replace(/\s/g, '');
            }
            if (_isLikelyOlNo(valCell, excluded)) {
                let olDate = '';
                let validUpto = '';
                for (let j = 0; j < row.length - 1; j++) {
                    const lbl = String(row[j] || '').trim();
                    if (/^Dated\b/i.test(lbl)) olDate = _parseDotDate(row[j + 1]) || olDate;
                    if (/Valid\s*Upto/i.test(lbl)) validUpto = _parseDotDate(row[j + 1]) || validUpto;
                }
                return { olNo: _normDigits(valCell), olDate: olDate, validUpto: validUpto };
            }
            const inCell = cell.match(/OL\s*No\.?\s*[:\s-]*(\d{5,12})/i);
            if (inCell && _isLikelyOlNo(inCell[1], excluded)) {
                return {
                    olNo: _normDigits(inCell[1]),
                    olDate: _parseDotDate(row[c + 1]),
                    validUpto: _parseDotDate(row[c + 2])
                };
            }
            if (m[i + 1]) {
                const below = _headerTripleFromCells(m[i + 1], excluded);
                if (below) return below;
            }
        }
    }
    for (let i = 0; i < Math.min(m.length, 30) - 1; i++) {
        const rowText = (m[i] || []).map(function (x) { return String(x || ''); }).join('\t');
        if (!/OL\s*No/i.test(rowText) || !/Dated/i.test(rowText)) continue;
        if (/MOU\s*Doc/i.test(rowText)) continue;
        const below = _headerTripleFromCells(m[i + 1], excluded);
        if (below) return below;
    }
    if (merged.olNo || merged.olDate || merged.validUpto) return merged;
    return null;
}

function _parseOlHeaderFields(text, matrix) {
    const t = String(text || '').replace(/\u00a0/g, ' ');
    const excluded = _collectExcludedOlNumbers(matrix, t);
    let olNo = '';
    let olDate = '';
    let validUpto = '';
    const fromMatrix = _parseOlHeaderFromMatrix(matrix, excluded);
    if (fromMatrix) {
        olNo = fromMatrix.olNo || olNo;
        olDate = fromMatrix.olDate || olDate;
        validUpto = fromMatrix.validUpto || validUpto;
    }
    const belowLabels = _parseOlHeaderValuesBelowLabels(matrix, excluded);
    if (belowLabels) {
        olNo = olNo || belowLabels.olNo;
        olDate = olDate || belowLabels.olDate;
        validUpto = validUpto || belowLabels.validUpto;
    }

    const head = t.slice(0, 5000);
    const lines = head.split(/\n/);

    for (let li = 0; li < Math.min(lines.length, 40); li++) {
        const tabPair = _parseOlHeaderFromTabLine(lines[li], excluded);
        if (tabPair && tabPair.olNo) {
            olNo = tabPair.olNo;
            olDate = tabPair.olDate || olDate;
            validUpto = tabPair.validUpto || validUpto;
            break;
        }
    }

    for (let i = 0; i < lines.length - 1; i++) {
        const line = lines[i];
        const next = lines[i + 1] || '';
        if (!/OL\s*No\.?/i.test(line)) continue;
        if (!/Dated/i.test(line)) continue;
        const spacedRe = /(\d{5,12})\s+(\d{1,2}\.\d{1,2}\.\d{4})\s+(\d{1,2}\.\d{1,2}\.\d{4})/g;
        let spaced;
        while ((spaced = spacedRe.exec(next)) !== null) {
            if (_isLikelyOlNo(spaced[1], excluded)) {
                olNo = _normDigits(spaced[1]);
                olDate = _parseDotDate(spaced[2]);
                validUpto = _parseDotDate(spaced[3]);
                break;
            }
        }
        if (olNo) break;
        const triple = _headerTripleFromCells(next.split(/\t/), excluded);
        if (triple) {
            olNo = triple.olNo;
            olDate = triple.olDate;
            validUpto = triple.validUpto;
            break;
        }
    }

    if (!olNo) {
        const inlineRe = /\b(\d{5,12})\b\s+(\d{1,2}\.\d{1,2}\.\d{4})\s+(\d{1,2}\.\d{1,2}\.\d{4})/g;
        let inline;
        while ((inline = inlineRe.exec(head)) !== null) {
            if (!_isLikelyOlNo(inline[1], excluded)) continue;
            if (head.search(/OL\s*No/i) < 0 || inline.index > 4000) continue;
            olNo = _normDigits(inline[1]);
            olDate = _parseDotDate(inline[2]);
            validUpto = _parseDotDate(inline[3]);
            break;
        }
    }

    if (!olNo) olNo = _extractOlNoNearLabel(head, excluded);

    if (!olDate) olDate = _parseDotDate((head.match(/Dated\s*[:\s]*([\d.]+)/i) || [])[1]);
    if (!validUpto) validUpto = _parseDotDate((head.match(/Valid\s*Upto\s*[:\s]*([\d.]+)/i) || [])[1]);

    if (!olNo) olNo = _resolveOlNoFromKnownDates(head, excluded, olDate, validUpto);
    if (!olNo) olNo = _scanMatrixOlNoCell(matrix, excluded);

    return _finalizeOlHeader({ olNo: olNo, olDate: olDate, validUpto: validUpto }, matrix, t);
}

/** When Dated / Valid Upto are known, OL No is the number before those dates (e.g. 22028026 08.12.2026 14.12.2026). */
function _resolveOlNoFromKnownDates(head, excluded, olDate, validUpto) {
    const wantD = _dateToIso(olDate);
    const wantV = _dateToIso(validUpto);
    if (!wantD || !wantV || !head) return '';
    const re = /(\d{5,12})\s+(\d{1,2})\.(\d{1,2})\.(\d{4})\s+(\d{1,2})\.(\d{1,2})\.(\d{4})/g;
    let m;
    while ((m = re.exec(head)) !== null) {
        if (m.index > 8000) break;
        if (!_isLikelyOlNo(m[1], excluded)) continue;
        const d1 = _parseDotDate(m[2] + '.' + m[3] + '.' + m[4]);
        const d2 = _parseDotDate(m[5] + '.' + m[6] + '.' + m[7]);
        if (d1 === wantD && d2 === wantV) return _normDigits(m[1]);
    }
    return '';
}

function _scanMatrixOlNoCell(matrix, excluded) {
    const m = matrix || [];
    for (let i = 0; i < Math.min(m.length, 35); i++) {
        const row = m[i] || [];
        for (let c = 0; c < row.length; c++) {
            const v = _normDigits(row[c]);
            if (!/^2\d{7}$/.test(v)) continue;
            if (!_isLikelyOlNo(v, excluded)) continue;
            const ctx = [m[i - 1], row, m[i + 1]].filter(Boolean).map(function (r) {
                return (r || []).join(' ');
            }).join(' ');
            if (/OL\s*No/i.test(ctx) || /Dated/i.test(ctx)) return v;
        }
    }
    return '';
}

/** Parse SAIL offer letter PDF text (OL No, Valid Upto, line items with batch/grade/dim/rate/TDC). */
function _parseSailOfferLetter(matrix) {
    const text = _pdfMatrixToText(matrix);
    if (!text.trim()) return [];

    const header = _parseOlHeaderFields(text, matrix);
    const olNo = header.olNo;
    const olDate = header.olDate;
    const validUpto = header.validUpto;

    let defaultTdc = '';
    const tdcLine = (text.match(/TDC[\s\S]{0,80}?([A-Za-z0-9,\/\s]+?)(?:\t|\n|Rate)/i) || [])[1];
    if (tdcLine) defaultTdc = String(tdcLine).split(/[,\/]/)[0].trim();

    const rows = [];
    const lines = text.split(/\n/);
    const olNoDigits = olNo.replace(/\D/g, '');
    const gradeRe = /(IS\s*\d+\s*Gr\d+|IS\s*\d+\s*E\d+[A-Z0-9]*|IS\d+\s*ISH\w+)/i;
    const dimRe = /(\d+(?:\.\d+)?)\s*mm\s*x\s*([\d,]+(?:\.\d+)?)/i;

    lines.forEach(function (line, idx) {
        if (!dimRe.test(line)) return;
        dimRe.lastIndex = 0;
        const dimM = line.match(dimRe);
        if (!dimM) return;
        const d1 = dimM[1];
        const d2 = dimM[2].replace(/,/g, '');
        const block = _contextBlock(lines, idx, 2, 5);

        let grade = '';
        const gM = block.match(gradeRe);
        if (gM) grade = gM[1];
        grade = String(grade || '').replace(/\s+/g, ' ').trim();
        if (!grade) return;

        const batch = _pickImportBatchFromText(block, olNoDigits);
        if (!batch) return;

        let rate = _extractOlRateFromText(block);
        if (!rate) rate = _extractOlRateFromText(_contextBlock(lines, idx, 0, 8));
        if (!rate) return;

        let tdc = defaultTdc;
        if (/\bSiAlK\b/i.test(line)) tdc = 'SiAlK';

        rows.push({
            Batch: batch,
            Grade: grade,
            D1: d1,
            D2: d2,
            OLRate: rate,
            ValidUpto: validUpto,
            OLNo: olNo,
            OLDate: olDate,
            TDC: tdc
        });
    });
    return rows;
}

function _dateToIso(v) {
    if (!v) return '';
    const s = String(v).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
    const monMatch = s.match(/^(\d{1,2})\s+([A-Za-z]{3})\s+(\d{2,4})$/);
    if (monMatch) {
        const months = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
        const day = parseInt(monMatch[1], 10);
        const mon = months[monMatch[2].toLowerCase()];
        let year = parseInt(monMatch[3], 10);
        if (mon === undefined || isNaN(day)) return '';
        if (year < 100) year += 2000;
        return _isoDateLocal(new Date(year, mon, day));
    }
    const d = new Date(s);
    return isNaN(d.getTime()) ? '' : _isoDateLocal(d);
}

function _normalizeOfferListRow(row) {
    if (!row) return row;
    return Object.assign({}, row, {
        Code: _field(row, 'Code'),
        Status: _field(row, 'Status'),
        DisplayStatus: _field(row, 'DisplayStatus') || '',
        OLRate: _offerRate(row),
        ValidUpto: _field(row, 'ValidUpto'),
        ValidityExtendedDate: _field(row, 'ValidityExtendedDate'),
        EffectiveValidUpto: _offerEffectiveValidUpto(row),
        OLNo: _resolveRowOlNo(row),
        OLDate: _field(row, 'OLDate'),
        TDC: _field(row, 'TDC'),
        ReleasedReason: _field(row, 'ReleasedReason') || _field(row, 'RejectReason'),
        Material: _field(row, 'Material') || '',
        Product: _field(row, 'Product') || '',
        ProductDesc: _field(row, 'ProductDesc') || '',
        WagonNumber: _field(row, 'WagonNumber') || '',
        Grade: _field(row, 'Grade'),
        Batch: _field(row, 'Batch'),
        Dim1MM: _field(row, 'Dim1MM'),
        Dim2MM: _field(row, 'Dim2MM'),
        ArrivalDate: _field(row, 'ArrivalDate'),
        CANumber: _field(row, 'CANumber'),
        InstallmentNo: _field(row, 'InstallmentNo'),
        SLoc: _field(row, 'SLoc'),
        AvailableStockMT: _field(row, 'AvailableStockMT'),
        IsOffered: _ynFlag(_field(row, 'IsOffered')),
        IsSentForSO: _ynFlag(_field(row, 'IsSentForSO')),
        IsSentForDO: _ynFlag(_field(row, 'IsSentForDO') || _field(row, 'IsSentForPO')),
        Warehouse: _field(row, 'Warehouse') || '',
        GodownMaster_Code: parseInt(_field(row, 'GodownMaster_Code'), 10) || 0,
        GodownName: _field(row, 'GodownName') || '',
        AccountMaster_Code: parseInt(_field(row, 'AccountMaster_Code'), 10) || 0,
        AccountDesp: _field(row, 'AccountDesp') || '',
        MRNMaster_Code: parseInt(_field(row, 'MRNMaster_Code'), 10) || 0,
        StatusDate: _field(row, 'StatusDate') || '',
        MarkForOfferOn: _field(row, 'MarkForOfferOn') || '',
        OfferSentOn: _field(row, 'OfferSentOn') || '',
        OfferReceivedOn: _field(row, 'OfferReceivedOn') || '',
        SentSOOn: _field(row, 'SentSOOn') || '',
        SentPOOn: _field(row, 'SentPOOn') || '',
        CompletedOn: _field(row, 'CompletedOn') || '',
        ReleasedOn: _field(row, 'ReleasedOn') || ''
    });
}

function _fmtStatusDateDisplay(row) {
    const raw = _field(row, 'StatusDate') || '';
    if (!raw) return '';
    const iso = _dateToIso(raw);
    if (iso) {
        const time = String(raw).length >= 16 ? String(raw).slice(11, 16) : '';
        return time ? (iso + ' ' + time) : iso;
    }
    return String(raw);
}

function _isAdminUser() {
    try {
        const details = JSON.parse(sessionStorage.getItem('UserDetails') || '[]');
        const row = Array.isArray(details) && details[0] ? details[0] : null;
        return String((row && row.UserType) || '').trim().toUpperCase() === 'A';
    } catch (e) {
        return false;
    }
}

function _ensureVendorList() {
    if (G_VendorList.length) return Promise.resolve(G_VendorList);
    return StockYardPurchaseService.GetVendorList().then(function (data) {
        G_VendorList = Array.isArray(data) ? data : [];
        return G_VendorList;
    }).catch(function () {
        G_VendorList = [];
        return G_VendorList;
    });
}

function _fillYardImportClientDropdown() {
    const $ddl = $('#ddlYardImportClient');
    const selected = String($ddl.val() || '0');
    $ddl.empty().append('<option value="0">-- Select client --</option>');
    G_VendorList.forEach(function (v) {
        const code = parseInt(v.Code != null ? v.Code : v.code, 10) || 0;
        if (!code) return;
        const label = String(v.AccountDesp || v.accountDesp || v.Desp || '').replace(/</g, '&lt;');
        $ddl.append('<option value="' + code + '">' + label + '</option>');
    });
    if (selected && selected !== '0') $ddl.val(selected);
}

function _ensureGodownList() {
    if (G_GodownList.length) return Promise.resolve(G_GodownList);
    return StockYardPurchaseService.GetGodownList().then(function (data) {
        G_GodownList = Array.isArray(data) ? data : [];
        return G_GodownList;
    }).catch(function () {
        G_GodownList = [];
        return G_GodownList;
    });
}

function _godownSelectHtml(code, selectedCode) {
    const sel = parseInt(selectedCode, 10) || 0;
    let html = '<select class="syp-cell-input offer-godown" data-code="' + code + '">';
    html += '<option value="0">-- Select godown --</option>';
    G_GodownList.forEach(function (g) {
        const c = parseInt(g.Code != null ? g.Code : g.code, 10) || 0;
        if (!c) return;
        const label = String(g.Desp || g.GodownName || g.godownName || '').replace(/</g, '&lt;');
        html += '<option value="' + c + '"' + (c === sel ? ' selected' : '') + '>' + label + '</option>';
    });
    html += '</select>';
    return html;
}

function _saveGodownMaster(code) {
    const codeNum = parseInt(code, 10) || 0;
    if (!codeNum) return Promise.resolve();
    return CheckRight('Edit').then(function (respCheck) {
        if (_rightDenied(respCheck)) {
            RenderOfferGrid();
            return;
        }
        const gm = parseInt($('.offer-godown[data-code="' + codeNum + '"]').val(), 10) || 0;
        const row = G_OfferRows.find(function (r) { return String(r.Code) === String(codeNum); });
        if (row) row.GodownMaster_Code = gm;
        if (!gm) return;
        return StockYardPurchaseService.Save('UPDATEGODOWN', [{ Code: codeNum, GodownMaster_Code: gm }]).then(function (res) {
            const out = _saveResult(res);
            if (!out.ok) _toast('error', out.msg || 'Could not save godown.');
            else {
                const g = G_GodownList.find(function (x) {
                    return (parseInt(x.Code || x.code, 10) || 0) === gm;
                });
                if (row && g) row.GodownName = g.Desp || g.GodownName || '';
            }
        });
    });
}

function _clearBizsolGridTotals(tableId, bodyId) {
    window['filteredData_' + tableId] = [];
    if (window['filteredDataTemp_' + tableId]) window['filteredDataTemp_' + tableId] = [];
    $('#' + bodyId).find('tr.grand-total-row, tr.total-row').remove();
    $('#tfoot-' + bodyId).empty();
}

function _rebuildOfferFilteredDisplayData() {
    const tableId = 'tblYardOffer';
    ['filteredData_' + tableId, 'filteredDataTemp_' + tableId].forEach(function (key) {
        const arr = window[key];
        if (!Array.isArray(arr)) return;
        for (let i = 0; i < arr.length; i++) {
            const code = arr[i].Code;
            const row = G_OfferRows.find(function (r) { return String(r.Code) === String(code); });
            if (row) arr[i] = _mapOfferRowToDisplay(row);
        }
    });
}

function _patchOfferGridPaginationSync() {
    if (window._sypOfferPagPatched || typeof window.renderTableWithPagination !== 'function') return;
    window._sypOfferPagPatched = true;
    const orig = window.renderTableWithPagination;
    window.renderTableWithPagination = function (tableId, bodyId) {
        if (tableId === 'tblYardOffer') {
            _syncOfferInputsToRows();
            _rebuildOfferFilteredDisplayData();
            const fd = window['filteredData_' + tableId];
            if (!Array.isArray(fd) || !fd.length) {
                $('#tfoot-tblYardOfferBody').empty();
                $('#tblYardOfferBody').find('tr.grand-total-row, tr.total-row').remove();
            }
            setTimeout(function () {
                _injectOfferSelAllHeader();
                _syncOfferSelAllHeader();
                _fitSypColumnWidths('tblYardOffer', SYP_OFFER_COL_WIDTHS);
            }, 0);
        }
        if (tableId === 'tblYardImport') {
            setTimeout(function () {
                _injectImportSelAllHeader();
                _syncSelAllHeader();
                _fitSypColumnWidths('tblYardImport', SYP_IMPORT_COL_WIDTHS);
            }, 0);
        }
        return orig.apply(this, arguments);
    };
}

function _isoDateLocal(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
}

function _setDefaultOfferDates() {
    const now = new Date();
    const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    $('#txtFromDate').val(_isoDateLocal(firstOfMonth));
    $('#txtToDate').val(_isoDateLocal(now));
}

function _ensureOfferFilterDates() {
    if (!$('#txtFromDate').val() || !$('#txtToDate').val()) _setDefaultOfferDates();
}

let G_SypLayoutTimer = null;

function _layoutSypTableHeights() {
    const configs = [
        { panel: '#tabImport', wrap: '#tabImport .syp-table-wrap', pag: '#paginator-tblYardImport' },
        { panel: '#tabOffer', wrap: '#tabOffer .syp-table-wrap', pag: '#paginator-tblYardOffer' },
        { panel: '#tabValidity', wrap: '#tabValidity .syp-validity-scroll', pag: null }
    ];
    const viewH = window.innerHeight || document.documentElement.clientHeight || 600;
    const bottomPad = 14;

    configs.forEach(function (cfg) {
        const $panel = $(cfg.panel);
        const $wrap = $(cfg.wrap);
        if (!$panel.length || !$wrap.length || !$panel.is(':visible')) return;

        const rect = $wrap[0].getBoundingClientRect();
        let pagH = 0;
        if (cfg.pag) {
            const $pag = $(cfg.pag);
            if ($pag.length && $pag.is(':visible')) pagH = $pag.outerHeight(true) || 0;
        }
        const available = viewH - rect.top - pagH - bottomPad;
        const h = Math.max(140, Math.floor(available));
        $wrap.css({ maxHeight: h + 'px', height: h + 'px' });
    });
}

function CheckRight(OptionName) {
    const ModuleName = $('#ERPHeading').text().trim();
    const ShowMsg = 'Y';
    const FinYear = BizSolHelperFunction.getFinancialYear();
    return MenuService.CheckModuleOptionRight(ModuleName, OptionName, ShowMsg, FinYear);
}

function _rightDenied(respCheck) {
    if (respCheck && respCheck.CheckModuleOptionRight == 'N') {
        toastr.error(respCheck.Msg);
        return true;
    }
    return false;
}

function _scheduleSypLayout() {
    if (G_SypLayoutTimer) clearTimeout(G_SypLayoutTimer);
    G_SypLayoutTimer = setTimeout(function () {
        G_SypLayoutTimer = null;
        _layoutSypTableHeights();
        const wrap = document.querySelector('.syp-card:not([style*="display:none"]) .syp-table-wrap, #tabValidity .syp-table-wrap');
        const w = wrap ? wrap.clientWidth : 0;
        if (w && w !== G_LastSypWrapWidth) {
            G_LastSypWrapWidth = w;
            _fitVisibleSypColumnWidths();
        }
    }, 80);
}

const SYP_IMPORT_COL_WIDTHS = {
    ALL: 58,
    'SLoc.': 80,
    Batch: 112,
    Grade: 148,
    'Wagon Number': 122,
    'Arrival Date': 118,
    'Dim.1 [MM]': 108,
    'Dim.2 [MM]': 108,
    'Available Stock [MT]': 152,
    'CA No.': 133,
    'Inst. No.': 86
};

const SYP_OFFER_COL_WIDTHS = {
    ALL: 58,
    Material: 260,
    Product: 80,
    'Product Desc.': 110,
    Grade: 140,
    D1: 72,
    D2: 72,
    Batch: 112,
    'Wagon Number': 122,
    Arrival: 120,
    'CA No.': 133,
    'Inst No.': 80,
    'SLoc.': 78,
    'Avail [MT]': 100,
    Status: 150,
    'Status Date': 140,
    'OL No': 108,
    'OL Date': 132,
    'OL Rate': 90,
    'Valid Upto': 132,
    'Released Reason': 140,
    Warehouse: 96,
    'Godown Name': 140,
    'Sent DO': 78,
    Action: 72
};

const SYP_VALIDITY_COL_WIDTHS = {
    GRADE: 150,
    'SIZE (D1 x D2)': 140,
    BATCH: 120,
    'SLOC.': 80,
    'AVAIL [MT]': 100,
    'OL RATE': 90,
    'VALID UPTO': 120,
    'DAYS LEFT': 120,
    STATUS: 170,
    'VALIDITY EXTENDED DATE': 190
};

function _sypHeaderKey(th) {
    if (typeof window.bizsolHeaderColumnKey === 'function') {
        return window.bizsolHeaderColumnKey(th);
    }
    return String(th.textContent || '').replace(/\s+/g, ' ').trim();
}

function _fitSypColumnWidths(tableId, baseWidths) {
    const table = document.getElementById(tableId);
    if (!table || !table.tHead || !table.tHead.rows.length) return;
    const wrap = table.closest('.syp-table-wrap');
    const wrapW = wrap ? wrap.clientWidth : 0;
    const ths = table.tHead.rows[0].children;
    const keys = [];
    const widths = {};
    let sum = 0;
    for (let i = 0; i < ths.length; i++) {
        const th = ths[i];
        if (th.style.display === 'none') continue;
        const key = _sypHeaderKey(th) || ('col-' + i);
        const w = baseWidths[key] || Math.max(72, Math.round(th.getBoundingClientRect().width) || 100);
        keys.push({ th: th, key: key, w: w });
        widths[key] = w;
        sum += w;
    }
    if (wrapW > sum + 8 && keys.length) {
        const extra = wrapW - sum;
        const growKeys = keys.filter(function (c) { return c.key !== 'ALL' && c.key !== 'Action'; });
        const growSum = growKeys.reduce(function (n, c) { return n + c.w; }, 0) || 1;
        growKeys.forEach(function (c) {
            const add = Math.floor(extra * (c.w / growSum));
            widths[c.key] = c.w + add;
        });
    }
    window['columnWidths_' + tableId] = widths;
    window['columnWidthsReady_' + tableId] = true;
    if (typeof window.bizsolEnableManualColumnExpand === 'function' && table.classList.contains('bizsol-col-expand')) {
        window.bizsolEnableManualColumnExpand(tableId);
        return;
    }
    let total = 0;
    keys.forEach(function (c) {
        const w = widths[c.key] || c.w;
        total += w;
        c.th.style.width = w + 'px';
        c.th.style.minWidth = w + 'px';
    });
    $(table).find('tbody tr').each(function () {
        const cells = this.children;
        let idx = 0;
        for (let i = 0; i < ths.length; i++) {
            if (ths[i].style.display === 'none') continue;
            const cell = cells[i];
            const w = widths[keys[idx] && keys[idx].key] || 0;
            idx++;
            if (!cell || !w) continue;
            cell.style.width = w + 'px';
            cell.style.minWidth = w + 'px';
        }
    });
    table.style.width = total + 'px';
}

function _fitVisibleSypColumnWidths() {
    if ($('#tabImport').is(':visible')) _fitSypColumnWidths('tblYardImport', SYP_IMPORT_COL_WIDTHS);
    if ($('#tabOffer').is(':visible')) _fitSypColumnWidths('tblYardOffer', SYP_OFFER_COL_WIDTHS);
    if ($('#tabValidity').is(':visible')) _fitSypColumnWidths('tblYardValidity', SYP_VALIDITY_COL_WIDTHS);
}

function _updateTabChrome() {
    const isReport = _isReportOpenTo();
    $('.syp-tab[data-tab="import"], .syp-tab[data-tab="validity"]').toggle(!isReport);
    $('#btnFloatSaveImport').toggle(!isReport && G_ActiveTab === 'import');
    $('#btnImportTop').toggle(!isReport && G_ActiveTab === 'import');
    $('#btnSypColorInfo').show();
    $('#sypOfferFilterBar').toggle(isReport || G_ActiveTab === 'offer');
    $('.syp-header-meta').toggle(!isReport && G_ActiveTab === 'import');
    const offerUi = _offerGridUi();
    const onOffer = isReport || G_ActiveTab === 'offer';
    $('#btnOfferSentSO').toggle(onOffer && offerUi.showSentSoToolbar);
    $('#btnOfferSaveMRN').toggle(onOffer && offerUi.showSaveMrnBtn);
    $('#btnOfferImport').toggle(onOffer && offerUi.showImportBtn);
    $('#btnOfferSave').toggle(onOffer && offerUi.showSaveBtn);
    $('#btnOfferExcelDownload').toggle(onOffer);
    _scheduleSypLayout();
}

function _applyOpenToMode(reload) {
    const isReport = _isReportOpenTo();
    if (isReport) {
        G_ActiveTab = 'offer';
        $('.syp-tab').removeClass('is-active');
        $('.syp-tab[data-tab="offer"]').addClass('is-active');
        $('#tabImport,#tabValidity').hide();
        $('#tabOffer').show();
        _ensureOfferFilterDates();
    } else if (G_ActiveTab === 'offer') {
        $('#tabImport,#tabValidity').hide();
        $('#tabOffer').show();
        _ensureOfferFilterDates();
    }
    _updateTabChrome();
    if (reload && (isReport || G_ActiveTab === 'offer')) LoadOfferList();
}

function _hasFilterGrid() {
    return typeof BizsolCustomFilterGrid !== 'undefined' && BizsolCustomFilterGrid.CreateDataTable;
}

function _syncSelAllHeader() {
    const $boxes = $('#tblYardImportBody .yard-sel');
    const $all = $('#chkSelAll');
    if (!$all.length) return;
    if (!$boxes.length) {
        $all.prop({ checked: false, indeterminate: false });
        return;
    }
    const checked = $boxes.filter(':checked').length;
    $all.prop('checked', checked === $boxes.length);
    $all.prop('indeterminate', checked > 0 && checked < $boxes.length);
}

function _dimMatchKey(v) {
    const n = parseFloat(String(v == null ? '' : v).replace(/,/g, ''));
    if (isNaN(n)) return '';
    return n.toFixed(3);
}

function _offerMatchKey(batch, grade, d1, d2) {
    return _normBatch(batch) + '|' + _normGradeKey(grade) + '|' + _dimMatchKey(d1) + '|' + _dimMatchKey(d2);
}

function _selAllHeaderTh(headerSelector) {
    const $header = $(headerSelector);
    if (!$header.length) return $();
    let $match = $();
    $header.find('th').each(function () {
        const $th = $(this);
        if ($th.css('display') === 'none') return;
        const label = $th.text().replace(/\s+/g, ' ').trim().toUpperCase();
        if (label === 'ALL' || label.endsWith(' ALL')) {
            $match = $th;
            return false;
        }
    });
    if (!$match.length) {
        $match = $header.find('th').filter(function () {
            return $(this).css('display') !== 'none';
        }).filter(function () {
            return $(this).text().trim().toUpperCase() === 'ALL';
        });
    }
    return $match;
}

function _injectOfferSelAllHeader() {
    const $th = _selAllHeaderTh('#tblYardOfferHeader');
    if ($th.length) {
        $th.addClass('syp-sel-col');
        $th.html('<label class="syp-sel-all-label mb-0"><input type="checkbox" id="chkOfferSelAll" title="Select all on this page" /><span>ALL</span></label>');
    }
}

function _syncOfferSelAllHeader() {
    const $boxes = $('#tblYardOfferBody .offer-sel');
    const $all = $('#chkOfferSelAll');
    if (!$all.length) return;
    if (!$boxes.length) {
        $all.prop({ checked: false, indeterminate: false });
        return;
    }
    const checked = $boxes.filter(':checked').length;
    $all.prop('checked', checked === $boxes.length);
    $all.prop('indeterminate', checked > 0 && checked < $boxes.length);
}

function _syncOfferCheckedFromDom() {
    $('#tblYardOfferBody .offer-sel').each(function () {
        const code = parseInt($(this).data('code'), 10) || 0;
        if (code) G_OfferChecked[code] = $(this).is(':checked');
    });
}

function _pdfFileToMatrix(file) {
    return new Promise(function (resolve, reject) {
        if (!window.pdfjsLib) {
            reject(new Error('PDF library not loaded'));
            return;
        }
        const pdfjsLib = window.pdfjsLib;
        pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
        const reader = new FileReader();
        reader.onload = function (e) {
            pdfjsLib.getDocument({ data: e.target.result }).promise.then(function (pdf) {
                let chain = Promise.resolve();
                const lines = [];
                for (let p = 1; p <= pdf.numPages; p++) {
                    (function (pageNum) {
                        chain = chain.then(function () {
                            return pdf.getPage(pageNum).then(function (page) {
                                return page.getTextContent().then(function (tc) {
                                    let row = '';
                                    let lastY = null;
                                    tc.items.forEach(function (it) {
                                        if (lastY != null && Math.abs(it.transform[5] - lastY) > 2) row += '\n';
                                        else if (row && !row.endsWith('\t') && !row.endsWith('\n')) row += '\t';
                                        row += (it.str || '').trim();
                                        lastY = it.transform[5];
                                    });
                                    if (row.trim()) lines.push(row);
                                });
                            });
                        });
                    })(p);
                }
                chain.then(function () {
                    resolve(_matrixFromText(lines.join('\n')));
                }).catch(reject);
            }).catch(reject);
        };
        reader.onerror = function () { reject(new Error('Read failed')); };
        reader.readAsArrayBuffer(file);
    });
}

function _fileToMatrix(file, preferYardHeaders) {
    return new Promise(function (resolve, reject) {
        if (!file) {
            reject(new Error('No file'));
            return;
        }
        const name = String(file.name || '').toLowerCase();
        if (name.endsWith('.pdf')) {
            _pdfFileToMatrix(file).then(resolve).catch(reject);
            return;
        }
        const reader = new FileReader();
        if (name.endsWith('.xlsx') || name.endsWith('.xls') || name.endsWith('.xltx')) {
            if (typeof XLSX === 'undefined') {
                reject(new Error('Excel reader not loaded'));
                return;
            }
            reader.onload = function (e) { resolve(_excelBufferToMatrix(e.target.result, !!preferYardHeaders)); };
            reader.readAsArrayBuffer(file);
            return;
        }
        reader.onload = function (e) { resolve(_matrixFromText(e.target.result || '')); };
        reader.readAsText(file);
    });
}

function _sanitizeImportRows(rows) {
    const dateKeys = ['ArrivalDate', 'LinkDate', 'ValidUpto', 'OLDate'];
    const numKeys = ['Dim1MM', 'Dim2MM', 'Dim3MM', 'Dim4MM', 'AvailableStockMT', 'OLRate', 'AgeInDays'];
    return (rows || []).map(function (r) {
        const o = Object.assign({}, r);
        dateKeys.forEach(function (k) {
            if (o[k] === '' || o[k] == null) o[k] = null;
        });
        numKeys.forEach(function (k) {
            if (o[k] === '' || o[k] == null) o[k] = 0;
            else o[k] = _parseImportNumber(o[k]);
        });
        if (o.AgeInDays != null) o.AgeInDays = Math.round(Number(o.AgeInDays) || 0);
        if (o.OLNo != null) o.OLNo = String(o.OLNo).trim();
        if (o.AccountMaster_Code != null) o.AccountMaster_Code = parseInt(o.AccountMaster_Code, 10) || 0;
        if (o.GodownMaster_Code != null) o.GodownMaster_Code = parseInt(o.GodownMaster_Code, 10) || 0;
        return o;
    });
}

function _yardModal(id, action) {
    const el = document.getElementById(id);
    if (!el) return;
    if (window.bootstrap && window.bootstrap.Modal) {
        const modal = action === 'show' ? bootstrap.Modal.getOrCreateInstance(el) : bootstrap.Modal.getInstance(el);
        if (modal) modal[action]();
    } else {
        $(el).modal(action);
    }
}

function _splitDelimited(line, delimiter) {
    const cells = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
        const character = line[i];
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

function _matrixFromText(text) {
    const rawLines = String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/);
    const sample = rawLines.find(function (l) { return String(l || '').trim() !== ''; }) || '';
    const delimiter = sample.indexOf('\t') >= 0 ? '\t' : ',';
    const matrix = [];
    rawLines.forEach(function (line) {
        if (String(line || '').trim() === '') return;
        matrix.push(_splitDelimited(line, delimiter).map(function (c) { return String(c || '').trim(); }));
    });
    return matrix;
}

function _excelBufferToMatrix(buffer, preferYardHeaders) {
    if (typeof XLSX === 'undefined') return [];
    const wb = XLSX.read(buffer, { type: 'array', cellDates: true });
    let best = [];
    let bestRows = 0;
    let bestScore = -1;
    wb.SheetNames.forEach(function (name) {
        const m = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: '' });
        const count = (m || []).filter(function (r) { return r && r.some(function (c) { return String(c || '').trim() !== ''; }); }).length;
        if (preferYardHeaders) {
            const score = _scoreYardMatrix(m);
            if (score > bestScore || (score === bestScore && count > bestRows)) {
                bestScore = score;
                bestRows = count;
                best = m;
            }
            return;
        }
        if (count > bestRows) {
            bestRows = count;
            best = m;
        }
    });
    return best;
}

function _excelDate(v) {
    if (v == null || v === '') return null;
    if (v instanceof Date && !isNaN(v.getTime())) return _isoDateLocal(v);
    if (typeof v === 'number' && v > 20000) {
        const d = new Date(Math.round((v - 25569) * 86400 * 1000));
        return d.toISOString().slice(0, 10);
    }
    const s = String(v).trim();
    const dmy = s.match(/^(\d{1,2})[.\-\/](\d{1,2})[.\-\/](\d{2,4})$/);
    if (dmy) {
        let year = parseInt(dmy[3], 10);
        if (year < 100) year += 2000;
        const day = parseInt(dmy[1], 10);
        const month = parseInt(dmy[2], 10);
        if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
            return _isoDateLocal(new Date(year, month - 1, day));
        }
    }
    const mon = s.match(/^(\d{1,2})[\s\-\/]*([A-Za-z]{3})[\s\-\/]*(\d{2,4})$/);
    if (mon) {
        const months = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
        const day = parseInt(mon[1], 10);
        const month = months[mon[2].toLowerCase()];
        let year = parseInt(mon[3], 10);
        if (year < 100) year += 2000;
        if (month !== undefined && day >= 1 && day <= 31) return _isoDateLocal(new Date(year, month, day));
    }
    const d = new Date(s);
    return isNaN(d.getTime()) ? null : _isoDateLocal(d);
}

function _normYardHeader(h) {
    return String(h || '')
        .toLowerCase()
        .replace(/[\[\]\(\)\{\}]/g, ' ')
        .replace(/[^a-z0-9]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function _yardHeaderProp(header) {
    const key = _normYardHeader(header);
    if (!key) return '';
    const names = Object.keys(YARD_HEADER_ALIASES);
    for (let i = 0; i < names.length; i++) {
        const prop = names[i];
        if (YARD_HEADER_ALIASES[prop].indexOf(key) >= 0) return prop;
    }
    if (EXCEL_HEADER_ROW[String(header || '').trim()]) return EXCEL_HEADER_ROW[String(header || '').trim()];
    return '';
}

function _yardHeaderRank(header, prop) {
    const key = _normYardHeader(header);
    const list = YARD_HEADER_ALIASES[prop] || [];
    const idx = list.indexOf(key);
    return idx < 0 ? 999 : idx;
}

function _parseImportNumber(v) {
    const n = parseFloat(String(v == null ? '' : v).replace(/,/g, '').trim());
    return isNaN(n) ? 0 : n;
}

function _fillYardRowFromText(obj) {
    const text = String(obj.Material || obj.ProductDesc || obj.Grade || '').trim();
    if (!text) return obj;
    if (!obj.Material) obj.Material = text;
    if (!obj.ProductDesc) obj.ProductDesc = text;
    if (!obj.Grade) {
        const g = text.match(/(IS\s*\d+\s*(?:GR\s*)?\d+[A-Z0-9]*|IS\s*\d+\s*[A-Z][A-Z0-9]*|\d+\s*MNCRB5|IS\d+[A-Z0-9]*)/i);
        if (g) obj.Grade = g[1].replace(/\s+/g, ' ').trim();
    }
    if (!(parseFloat(obj.Dim1MM) > 0) || !(parseFloat(obj.Dim2MM) > 0)) {
        const d = text.match(/(\d+(?:\.\d+)?)\s*[*xX]\s*(\d+(?:\.\d+)?)/);
        if (d) {
            if (!(parseFloat(obj.Dim1MM) > 0)) obj.Dim1MM = parseFloat(d[1]) || 0;
            if (!(parseFloat(obj.Dim2MM) > 0)) obj.Dim2MM = parseFloat(d[2]) || 0;
        }
    }
    return obj;
}

function _scoreYardMatrix(matrix) {
    let best = 0;
    (matrix || []).forEach(function (row) {
        const props = {};
        (row || []).forEach(function (c) {
            const prop = _yardHeaderProp(c);
            if (prop) props[prop] = true;
        });
        const score = Object.keys(props).length;
        if (score > best) best = score;
    });
    return best;
}

function _bindTabs() {
    $('.syp-tab').on('click', function () {
        const $tab = $(this);
        CheckRight('View').then(function (respCheck) {
            if (_rightDenied(respCheck)) return;
            let tab = $tab.data('tab');
            if (_isReportOpenTo()) tab = 'offer';
            G_ActiveTab = tab || 'import';
            $('.syp-tab').removeClass('is-active');
            $('.syp-tab[data-tab="' + G_ActiveTab + '"]').addClass('is-active');
            $('#tabImport,#tabOffer,#tabValidity').hide();
            if (G_ActiveTab === 'offer') {
                $('#tabOffer').show();
                _ensureOfferFilterDates();
                LoadOfferList();
            }
            else if (G_ActiveTab === 'validity') { $('#tabValidity').show(); LoadValidityReport(); }
            else { $('#tabImport').show(); LoadYardList(); }
            _updateTabChrome();
        });
    });
}

function LoadImportMeta() {
    StockYardPurchaseService.GetImportListInfo().then(function (data) {
        const row = (Array.isArray(data) && data[0]) ? data[0] : {};
        $('#lblListImported').text('List imported: ' + (row.ListImportedOn || '—'));
        if (row.HasCurrentList === 'Y') $('#lblListActive').text('Current list · active').addClass('ok');
        else $('#lblListActive').text('No active list').removeClass('ok');
    });
}

function _injectImportSelAllHeader() {
    const $th = _selAllHeaderTh('#tblYardImportHeader');
    if ($th.length) {
        $th.addClass('syp-sel-col');
        $th.html('<label class="syp-sel-all-label mb-0"><input type="checkbox" id="chkSelAll" title="Select all on this page" /><span>ALL</span></label>');
    }
}

function RenderYardImport() {
    if (!_hasFilterGrid()) {
        $('#tblYardImportBody').html('<tr><td colspan="12" class="text-center text-muted">Filter grid not loaded.</td></tr>');
        return;
    }
    if (!G_YardRows.length) {
        $('#tblYardImportHeader').html('');
        $('#tblYardImportBody').html('<tr><td colspan="12" class="text-center text-muted">No yard stock loaded. Import Excel list.</td></tr>');
        $('#paginator-tblYardImport').empty();
        _clearBizsolGridTotals('tblYardImport', 'tblYardImportBody');
        _scheduleSypLayout();
        return;
    }
  const displayData = G_YardRows.map(function (row) {
        const code = row.Code;
        const sel = _ynFlag(row.IsCurrentList) === 'Y';
        const mapped = {
            Code: code,
            ALL: '<input type="checkbox" class="yard-sel" data-code="' + code + '" ' + (sel ? 'checked' : '') + ' />',
            'SLoc.': row.SLoc || '',
            Batch: row.Batch || '',
            Grade: row.Grade || '',
            'Wagon Number': row.WagonNumber || '',
            'Arrival Date': row.ArrivalDate || '',
            'Dim.1 [MM]': parseFloat(row.Dim1MM) || 0,
            'Dim.2 [MM]': parseFloat(row.Dim2MM) || 0,
            'Available Stock [MT]': parseFloat(row.AvailableStockMT) || 0,
            'CA No.': row.CANumber || '',
            'Inst. No.': row.InstallmentNo || ''
        };
        if (parseInt(String(row.InstallmentNo || '').trim(), 10) === 61) {
            mapped.__bizsolRowClass = 'syp-offer-row-validity-green';
        }
        return mapped;
    });
    BizsolCustomFilterGrid.CreateDataTable(
        'tblYardImportHeader',
        'tblYardImportBody',
        displayData,
        false,
        [],
        ['SLoc.', 'Batch', 'Grade', 'Wagon Number', 'CA No.', 'Inst. No.'],
        ['Dim.1 [MM]', 'Dim.2 [MM]', 'Available Stock [MT]'],
        ['Arrival Date'],
        [],
        ['Code', '__bizsolRowClass'],
        { 'Dim.1 [MM]': 'right', 'Dim.2 [MM]': 'right', 'Available Stock [MT]': 'right' },
        true,
        ['Available Stock [MT]'],
        { 'Dim.1 [MM]': 3, 'Dim.2 [MM]': 3, 'Available Stock [MT]': 3 },
        ['Dim.1 [MM]', 'Dim.2 [MM]', 'Available Stock [MT]'],
        false,
        true
    );
    _injectImportSelAllHeader();
    _syncSelAllHeader();
    _fitSypColumnWidths('tblYardImport', SYP_IMPORT_COL_WIDTHS);
    _scheduleSypLayout();
}

function LoadYardList() {
    StockYardPurchaseService.GetYardList('', '', 'ALL').then(function (data) {
        G_YardRows = Array.isArray(data) ? data : [];
        RenderYardImport();
        LoadImportMeta();
    });
}

function _syncOfferInputsToRows() {
    $('.offer-rate').each(function () {
        const code = parseInt($(this).data('code'), 10) || 0;
        if (!code) return;
        const row = G_OfferRows.find(function (r) { return String(r.Code) === String(code); });
        if (!row) return;
        const $tr = $(this).closest('tr');
        _setOfferOlFields(
            row,
            $tr.find('.offer-olno').val(),
            $tr.find('.offer-oldate').val() || _dateToIso(_field(row, 'OLDate')),
            $(this).val(),
            $tr.find('.offer-validupto').val() || _offerValidUpto(row)
        );
    });
}

function _offerHasRateExpiry(row) {
    const rateNum = parseFloat(_offerRate(row));
    const expiryIso = _dateToIso(_offerEffectiveValidUpto(row));
    return ((!isNaN(rateNum) && rateNum > 0) || !!expiryIso);
}

function _fmtExpiryDisplay(row) {
    const iso = _dateToIso(_offerEffectiveValidUpto(row));
    if (iso) return iso;
    const raw = _offerEffectiveValidUpto(row);
    return raw ? String(raw).trim() : '';
}

function _fmtArrivalDisplay(v) {
    const raw = v == null ? '' : String(v).trim();
    if (!raw) return '';
    const iso = _dateToIso(raw);
    if (!iso) return raw;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const p = iso.split('-');
    const day = String(parseInt(p[2], 10)).padStart(2, '0');
    const mon = months[parseInt(p[1], 10) - 1] || '';
    return day + ' ' + mon + ' ' + p[0];
}

/** Days from today until effective Valid Upto (negative = expired). */
function _offerValidUptoDaysLeft(row) {
    const iso = _dateToIso(_offerEffectiveValidUpto(row));
    if (!iso) return null;
    const today = new Date();
    const today0 = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const p = iso.split('-');
    if (p.length < 3) return null;
    const vu = new Date(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10));
    return Math.round((vu.getTime() - today0.getTime()) / 86400000);
}

function _offerInstallmentNo(row) {
    const v = _field(row, 'InstallmentNo');
    if (v === undefined || v === null) return '';
    return String(v).trim();
}

function _offerIsInstNo61(row) {
    const n = parseInt(_offerInstallmentNo(row), 10);
    return n === 61;
}

function _offerRowCssClass(row) {
    const code = parseInt(_field(row, 'Code'), 10) || 0;
    const st = _normOfferStatus(_field(row, 'Status'));
    const inAcceptEdit = code && G_OfferAcceptEdit[code] === true;
    const treatedAccept = st === 'Accept' || (st === 'Pending' && inAcceptEdit);
    const days = _offerValidUptoDaysLeft(row);
  if (treatedAccept && days !== null) {
        if (days <= 2) return 'syp-offer-row-validity-red';
        if (_offerIsInstNo61(row)) return 'syp-offer-row-validity-green';
        return 'syp-offer-row-validity-green';
    }
    if (_offerIsInstNo61(row)) return 'syp-offer-row-validity-green';
    return '';
}

function _refreshOfferRowColor(code) {
    const codeNum = parseInt(code, 10) || 0;
    if (!codeNum) return;
    const row = G_OfferRows.find(function (r) { return String(r.Code) === String(codeNum); });
    if (!row) return;
    const cls = _offerRowCssClass(row);
    $('.offer-validupto[data-code="' + codeNum + '"], .offer-rate[data-code="' + codeNum + '"]').closest('tr')
        .attr('class', cls);
}

function _mapOfferRowToDisplay(row) {
    const ui = _offerGridUi();
    const code = parseInt(_field(row, 'Code'), 10) || 0;
    const st = _normOfferStatus(_field(row, 'Status'));
    const inAcceptEdit = G_OfferAcceptEdit[code] === true;
    const hasSavedRateExpiry = _offerHasRateExpiry(row);
    const canEditRateExpiry = !ui.viewMode && (st === 'Accept' || (st === 'Pending' && inAcceptEdit));
    const showRateExpiry = ui.olCols && (st !== 'Released') && (canEditRateExpiry || hasSavedRateExpiry);
    const olNoVal = _resolveRowOlNo(row);
    const olDateIso = _dateToIso(_field(row, 'OLDate'));
    const showOlMeta = ui.olCols && (showRateExpiry || !!olNoVal || !!olDateIso);
    const showReleasedReason = ui.releasedReason && st === 'Released';
    const showActions = ui.allowAcceptBtn && st === 'Pending' && !inAcceptEdit;
    const sentPo = _ynFlag(_field(row, 'IsSentForDO')) === 'Y';
    const showClosedBtn = ui.allowCloseBtn && st === 'Accept' && !sentPo;
    const rawRate = _offerRate(row);
    const rateNum = parseFloat(rawRate);
    const rateVal = !isNaN(rateNum) && rateNum > 0 ? rateNum : (rawRate === 0 || rawRate === '0' ? 0 : '');
    const validUptoIso = _dateToIso(_offerEffectiveValidUpto(row));
    const displayStatus = (st === 'Pending' && inAcceptEdit)
        ? 'Accept'
        : (_field(row, 'DisplayStatus') || st);
    let olNoHtml = '';
    let olDateHtml = '';
    let rateHtml = '';
    let validUptoHtml = '';
    if (showOlMeta) {
        if (canEditRateExpiry) {
            const dateBounds = _validityMonthBounds();
            olNoHtml = '<input type="text" class="syp-cell-input offer-olno" data-code="' + code + '" value="' + String(olNoVal).replace(/"/g, '&quot;') + '" autocomplete="off" />';
            olDateHtml = '<input type="date" class="syp-cell-input offer-oldate" data-code="' + code + '" min="' + dateBounds.min + '" max="' + dateBounds.max + '" value="' + olDateIso + '" autocomplete="off" />';
        } else {
            olNoHtml = olNoVal ? String(olNoVal) : '';
            olDateHtml = olDateIso || '';
        }
    }
    if (showRateExpiry) {
        if (canEditRateExpiry) {
            const dateBounds = _validityMonthBounds();
            const vuMin = _offerValidUptoMinIso(olDateIso);
            rateHtml = '<input type="number" class="syp-cell-input offer-rate" data-code="' + code + '" step="0.01" value="' + (rateVal === '' || isNaN(rateVal) ? '' : rateVal) + '" autocomplete="off" />';
            validUptoHtml = '<input type="date" class="syp-cell-input offer-validupto" data-code="' + code + '" min="' + vuMin + '" max="' + dateBounds.max + '" value="' + validUptoIso + '" autocomplete="off" />';
        } else {
            rateHtml = (rateVal !== '' && !isNaN(rateVal)) ? String(rateVal) : '';
            validUptoHtml = _fmtExpiryDisplay(row);
        }
    }
    const offerChecked = G_OfferChecked[code] === true;
    const gmCode = parseInt(row.GodownMaster_Code, 10) || 0;
    const sentPoDisabled = ui.viewMode || !_isAdminUser();
    const sentPoHtml = '<input type="checkbox" class="offer-sent-po" data-code="' + code + '" title="Sent for DO" ' + (sentPo ? 'checked' : '') + (sentPoDisabled ? ' disabled' : '') + ' />';
    let actionHtml = '';
    if (showActions) {
        actionHtml = '<button type="button" class="syp-icon-act accept" title="Accept" onclick="OfferAcceptClick(' + code + ')"><i class="fa fa-check"></i></button>';
    } else if (showClosedBtn) {
        actionHtml = '<button type="button" class="syp-icon-act closed" title="Close line" onclick="OfferClosedClick(' + code + ')"><i class="fa fa-lock"></i></button>';
    }

    const out = {
        Code: code,
        ALL: '<input type="checkbox" class="offer-sel" data-code="' + code + '" ' + (offerChecked ? 'checked' : '') + ' />',
        Grade: row.Grade || '',
        D1: parseFloat(row.Dim1MM) || 0,
        D2: parseFloat(row.Dim2MM) || 0,
        Batch: row.Batch || '',
        Arrival: _fmtArrivalDisplay(row.ArrivalDate),
        'CA No.': row.CANumber || '',
        'Inst No.': row.InstallmentNo || '',
        'SLoc.': row.SLoc || '',
        'Avail [MT]': parseFloat(row.AvailableStockMT) || 0,
        Status: displayStatus
    };
    if (ui.statusDateCol) {
        out['Status Date'] = _fmtStatusDateDisplay(row);
    }
    if (ui.allExtraCols) {
        out.Material = row.Material || '';
        out.Product = row.Product || '';
        out['Product Desc.'] = row.ProductDesc || '';
        out['Wagon Number'] = row.WagonNumber || '';
    }
    if (ui.olCols) {
        out['OL No'] = olNoHtml;
        out['OL Date'] = olDateHtml;
        out['OL Rate'] = rateHtml;
        out['Valid Upto'] = validUptoHtml;
    }
    if (ui.releasedReason) {
        out['Released Reason'] = showReleasedReason ? (row.ReleasedReason || '') : '';
    }
    if (ui.godownCols) {
        out.Warehouse = row.Warehouse || '';
        out['Godown Name'] = (!ui.viewMode && G_GodownList.length)
            ? _godownSelectHtml(code, gmCode)
            : (row.GodownName || '');
    }
    if (ui.sentPoCol) {
        out['Sent DO'] = sentPoHtml;
    }
    if (ui.actionCol) {
        out.Action = actionHtml || '';
    }
    const rowClass = _offerRowCssClass(row);
    if (rowClass) out.__bizsolRowClass = rowClass;
    return _orderOfferDisplayRow(out);
}

function _orderOfferDisplayRow(src) {
    const order = [
        'Code', 'ALL', 'Material', 'Product', 'Product Desc.', 'Grade', 'D1', 'D2', 'Batch',
        'Wagon Number', 'Arrival', 'CA No.', 'Inst No.',
        'SLoc.', 'Avail [MT]', 'Status', 'Status Date', 'OL No', 'OL Date', 'OL Rate', 'Valid Upto',
        'Released Reason', 'Warehouse', 'Godown Name', 'Sent DO', 'Action', '__bizsolRowClass'
    ];
    const out = {};
    order.forEach(function (key) {
        if (Object.prototype.hasOwnProperty.call(src, key)) out[key] = src[key];
    });
    Object.keys(src).forEach(function (key) {
        if (!Object.prototype.hasOwnProperty.call(out, key)) out[key] = src[key];
    });
    return out;
}

function RenderOfferGrid() {
    if (!_hasFilterGrid()) {
        $('#tblYardOfferBody').html('<tr><td colspan="18" class="text-center text-muted">Filter grid not loaded.</td></tr>');
        return;
    }
    if (!G_OfferRows.length) {
        $('#tblYardOfferHeader').html('');
        const emptyMsg = (!_isReportOpenTo() && _offerStatusMode() === 'OFFERLIST_PENDING')
            ? 'No Mark For Offer rows. Save selection on Import tab first.'
            : 'No rows for this status.';
        $('#tblYardOfferBody').html('<tr><td colspan="18" class="text-center text-muted">' + emptyMsg + '</td></tr>');
        $('#paginator-tblYardOffer').empty();
        _clearBizsolGridTotals('tblYardOffer', 'tblYardOfferBody');
        _scheduleSypLayout();
        return;
    }
    _syncOfferInputsToRows();
    const displayData = G_OfferRows.map(_mapOfferRowToDisplay);
    BizsolCustomFilterGrid.CreateDataTable(
        'tblYardOfferHeader',
        'tblYardOfferBody',
        displayData,
        false,
        [],
        ['Material', 'Product', 'Product Desc.', 'Grade', 'Batch', 'Wagon Number', 'CA No.', 'Inst No.', 'SLoc.', 'Warehouse', 'Godown Name', 'Status', 'Status Date', 'OL No', 'Released Reason'],
        ['D1', 'D2', 'Avail [MT]', 'OL Rate'],
        ['Arrival', 'Status Date', 'OL Date', 'Valid Upto'],
        [],
        ['Code', '__bizsolRowClass'],
        { D1: 'right', D2: 'right', 'Avail [MT]': 'right', 'OL Rate': 'right' },
        true,
        ['Avail [MT]'],
        { 'Avail [MT]': 3 },
        ['Avail [MT]'],
        false,
        true
    );
    _injectOfferSelAllHeader();
    _syncOfferSelAllHeader();
    _fitSypColumnWidths('tblYardOffer', SYP_OFFER_COL_WIDTHS);
    _scheduleSypLayout();
}

function SaveOfferRow(code, fromExpiry) {
    if (_isReportOpenTo()) return Promise.resolve();
    const codeNum = parseInt(code, 10) || 0;
    if (!codeNum || G_OfferSaving[codeNum]) return Promise.resolve();
    const row = G_OfferRows.find(function (r) { return String(r.Code) === String(codeNum); });
    if (!row) return Promise.resolve();
    const st = _normOfferStatus(row.Status);
    const inEdit = G_OfferAcceptEdit[codeNum] === true;
    if (!(st === 'Accept' || (st === 'Pending' && inEdit))) return Promise.resolve();

    return CheckRight('Edit').then(function (respCheck) {
        if (_rightDenied(respCheck)) return;
        const $rate = $('.offer-rate[data-code="' + codeNum + '"]');
        const $valid = $('.offer-validupto[data-code="' + codeNum + '"]');
        const $olno = $('.offer-olno[data-code="' + codeNum + '"]');
        const $oldate = $('.offer-oldate[data-code="' + codeNum + '"]');
        const rate = parseFloat($rate.val() || 0);
        const validUpto = $valid.val() || '';
        const olNo = ($olno.val() || '').trim();
        const olDate = $oldate.val() || '';
        _setOfferOlFields(row, olNo, olDate, $rate.val(), validUpto);
        if (!rate) {
            if (!fromExpiry) _toast('warning', 'Enter OL rate before saving.');
            return;
        }
        if (!olDate) {
            if (!fromExpiry) _toast('warning', 'Enter OL Date before saving.');
            return;
        }
        if (!validUpto) {
            if (!fromExpiry) _toast('warning', 'Enter Valid Upto before saving.');
            return;
        }
        const dateCheck = _validateOfferOlDates(olDate, validUpto);
        if (!dateCheck.ok) {
            _toast('warning', dateCheck.msg);
            return;
        }

        _syncOfferInputsToRows();
        G_OfferSaving[codeNum] = true;
        const payload = [{
            Code: codeNum,
            Status: 'Accept',
            OLNo: olNo,
            OLDate: olDate || null,
            OLRate: rate,
            ValidUpto: validUpto
        }];
        return StockYardPurchaseService.Save('UPDATEOFFER', _sanitizeImportRows(payload)).then(function (res) {
            const out = _saveResult(res);
            if (!out.ok) {
                _toast('error', out.msg || 'Save failed');
                return;
            }
            delete G_OfferAcceptEdit[codeNum];
            row.Status = 'Accept';
            _setOfferOlFields(row, olNo, olDate, rate, validUpto);
            _toast('success', out.msg || 'Offer accepted and saved.');
            RenderOfferGrid();
            LoadOfferList();
            LoadValidityReport();
        }).finally(function () {
            delete G_OfferSaving[codeNum];
        });
    });
}

function _offerFieldFocusOut(code) {
    setTimeout(function () {
        const codeNum = parseInt(code, 10) || 0;
        const $active = $('.offer-rate[data-code="' + codeNum + '"], .offer-validupto[data-code="' + codeNum + '"]');
        if ($active.is(':focus')) return;
        SaveOfferRow(codeNum, false);
    }, 120);
}

function LoadOfferList() {
    const f = _filterParams();
    const fetchRows = function () {
        return StockYardPurchaseService.GetOfferList(f.fromDate, f.toDate, f.listMode).then(function (data) {
        G_OfferRows = (Array.isArray(data) ? data : []).map(_normalizeOfferListRow);
        G_OfferChecked = {};
        const keep = {};
        G_OfferRows.forEach(function (r) {
            if (G_OfferAcceptEdit[r.Code] && _normOfferStatus(r.Status) === 'Pending') keep[r.Code] = true;
        });
        G_OfferAcceptEdit = keep;
        RenderOfferGrid();
    }).catch(function () {
        _toast('error', 'Could not load offer list. Re-run USP_WebAPI_StockYardPurchase on the database.');
    });
    };
    if (_offerStatusMode() === 'OFFERLIST_SENTPO' || _offerStatusMode() === 'OFFERLIST_ALL') {
        return _ensureGodownList().then(fetchRows);
    }
    return fetchRows();
}

window.OfferAcceptClick = function (code) {
    if (_isReportOpenTo()) return;
    CheckRight('Offer Received').then(function (respCheck) {
        if (_rightDenied(respCheck)) return;
        G_PendingOfferActionCode = parseInt(code, 10) || 0;
        if (!G_PendingOfferActionCode) return;
        _yardModal('dvSypAcceptConfirmModal', 'show');
    });
};

window.ConfirmOfferAccept = function () {
    CheckRight('Verify').then(function (respCheck) {
        if (_rightDenied(respCheck)) return;
        const code = G_PendingOfferActionCode;
        if (!code) return;
        _yardModal('dvSypAcceptConfirmModal', 'hide');
        G_OfferAcceptEdit[code] = true;
        G_PendingOfferActionCode = 0;
        RenderOfferGrid();
        setTimeout(function () {
            const $olno = $('.offer-olno[data-code="' + code + '"]');
            if ($olno.length) $olno.trigger('focus');
        }, 200);
    });
};

window.ConfirmOfferRelease = function () {
    CheckRight('Released').then(function (respCheck) {
        if (_rightDenied(respCheck)) return;
        const code = G_PendingOfferActionCode;
        if (!code) return;
        const reason = String($('#txtSypReleasedReason').val() || '').trim();
        if (!reason) {
            _toast('warning', 'Released reason is required.');
            $('#txtSypReleasedReason').trigger('focus');
            return;
        }
        const payload = [{ Code: code, Status: 'Closed', ReleasedReason: reason }];
        StockYardPurchaseService.Save('UPDATEOFFER', payload).then(function (res) {
            const out = _saveResult(res);
            if (!out.ok) {
                _toast('error', out.msg || 'Release failed');
                return;
            }
            _yardModal('dvSypReleaseModal', 'hide');
            G_PendingOfferActionCode = 0;
            _toast('success', out.msg || 'Line released.');
            LoadOfferList();
        });
    });
};

function _validityClass(status) {
    const s = _norm(status);
    if (s === 'expired today' || s === 'expired') return 'expired';
    if (s.indexOf('soon') >= 0 || s.indexOf('expiring') >= 0) return 'expired';
    if (s === 'valid' || s.indexOf('accept') >= 0 || s.indexOf('received') >= 0) return 'valid';
    return 'pending';
}

function _validityStatusFromDays(daysLeft, fallback) {
    if (daysLeft == null || isNaN(daysLeft)) return fallback || '';
    if (daysLeft <= 0) return 'Expired today';
    if (daysLeft <= 2) return 'Expired soon';
    return fallback || 'Valid';
}

function _validityCoilStatus(row) {
    const ds = String(_field(row, 'DisplayStatus') || '').trim();
    if (ds && !/^(expired|expired today|expired soon|valid)$/i.test(ds)) return ds;
    const st = _norm(_field(row, 'Status'));
    if (parseInt(_field(row, 'MRNMaster_Code'), 10) > 0) return 'Completed';
    if (st === 'c' || st === 'closed' || st === 'close' || st === 'released') return 'Released';
    if (_validitySentYn(row, 'IsSentForDO') === 'Y') return 'Sent For DO';
    if (_validitySentYn(row, 'IsSentForSO') === 'Y') return 'Sent For SO';
    if (st === 'a' || st === 'accept') return 'Offer Received(Accept)';
    if (_ynFlag(_field(row, 'IsOffered')) === 'Y') return 'Offer Sent';
    if (st === 'p' || st === 'pending' || st === '') return 'Offer Received(Accept)';
    if (/expired|valid|soon/i.test(st)) return 'Offer Received(Accept)';
    return ds || 'Offer Received(Accept)';
}

function _validityDaysLeftText(daysLeft) {
    if (daysLeft == null || isNaN(daysLeft)) return '';
    if (daysLeft <= 0) return 'Expired today';
    return String(daysLeft);
}

function _validityMonthBounds() {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return { min: _isoDateLocal(start), max: _isoDateLocal(end) };
}

function _offerValidUptoMinIso(olDateIso) {
    const bounds = _validityMonthBounds();
    let min = bounds.min;
    const od = _dateToIso(olDateIso);
    if (od) {
        const d = new Date(od + 'T00:00:00');
        d.setDate(d.getDate() + 1);
        const nextDay = _isoDateLocal(d);
        if (nextDay > min) min = nextDay;
    }
    return min;
}

function _validateOfferOlDates(olDate, validUpto) {
    const bounds = _validityMonthBounds();
    const od = _dateToIso(olDate);
    const vu = _dateToIso(validUpto);
    if (od && (od < bounds.min || od > bounds.max)) {
        return { ok: false, msg: 'OL Date must be in the current calendar month.' };
    }
    if (vu && (vu < bounds.min || vu > bounds.max)) {
        return { ok: false, msg: 'Valid Upto must be in the current calendar month.' };
    }
    if (od && vu && vu <= od) {
        return { ok: false, msg: 'Valid Upto must be later than OL Date.' };
    }
    return { ok: true, olDate: od, validUpto: vu };
}

function _syncOfferValidUptoMin(code) {
    const codeNum = parseInt(code, 10) || 0;
    if (!codeNum) return;
    const olDate = $('.offer-oldate[data-code="' + codeNum + '"]').val() || '';
    $('.offer-validupto[data-code="' + codeNum + '"]').attr('min', _offerValidUptoMinIso(olDate));
}

function _validitySentYn(row, field) {
    const v = _field(row, field);
    if (v === true || v === 1 || v === '1') return 'Y';
    return _ynFlag(v);
}

function _validityExtendMinIso(row) {
    const bounds = _validityMonthBounds();
    let min = bounds.min;
    const vu = _dateToIso(_offerEffectiveValidUpto(row));
    if (vu) {
        const d = new Date(vu + 'T00:00:00');
        d.setDate(d.getDate() + 1);
        const nextDay = _isoDateLocal(d);
        if (nextDay > min) min = nextDay;
    }
    if (min > bounds.max) return bounds.max;
    return min;
}

function _validityBlockedBySent(row) {
    return _validitySentYn(row, 'IsSentForSO') === 'Y' || _validitySentYn(row, 'IsSentForDO') === 'Y';
}

function _validityExtendedIso(row) {
    const ext = _field(row, 'ValidityExtendedDate');
    if (!ext) return '';
    const s = String(ext).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
    return _dateToIso(ext);
}

function _validityExtendedInputValue(row) {
    const iso = _validityExtendedIso(row);
    return iso || '';
}

function RenderValidityReport() {
    const bounds = _validityMonthBounds();
    let head = '<tr>'
        + '<th>GRADE</th><th>SIZE (D1 x D2)</th><th>BATCH</th><th>SLOC.</th><th>AVAIL [MT]</th><th>OL RATE</th>'
        + '<th>VALID UPTO</th><th>DAYS LEFT</th><th>STATUS</th>';
    if (G_ValidityExtendMode) {
        head += '<th>VALIDITY EXTENDED DATE</th>';
    }
    head += '</tr>';
    $('#tblYardValidity thead').html(head);

    let exp = 0;
    let expsoon = 0;
    let html = '';
    G_ValidityRows.forEach(function (row) {
        const daysLeft = parseInt(row.DaysLeft, 10);
        if (isNaN(daysLeft) || daysLeft > 2) return;
        const validitySt = _validityStatusFromDays(daysLeft, row.ValidityStatus || '');
        const st = _validityCoilStatus(row);
        if (_norm(validitySt) === 'expired today' || daysLeft <= 0) exp++;
        if (_norm(validitySt).indexOf('soon') >= 0) expsoon++;
        const code = parseInt(_field(row, 'Code'), 10) || 0;
        const minIso = _validityExtendMinIso(row);
        let extendCell = '';
        if (G_ValidityExtendMode) {
            const blocked = _validityBlockedBySent(row);
            const val = _validityExtendedInputValue(row);
            extendCell = '<div class="d-flex align-items-center gap-1 validity-extend-cell">'
                + '<input type="date" class="syp-cell-input validity-extend-dt" data-code="' + code + '"'
                + ' min="' + minIso + '" max="' + bounds.max + '" value="' + val + '"'
                + (blocked ? ' disabled title="Already sent for SO / PO"' : '')
                + ' autocomplete="off" />'
                + (blocked ? '' : '<button type="button" class="syp-icon-act accept" title="Save extension" onclick="SaveValidityExtended(' + code + ')"><i class="fa fa-check"></i></button>')
                + '</div>';
        }
        const effectiveVu = _field(row, 'EffectiveValidUpto') || _offerValidUpto(row);
        const rowRed = daysLeft <= 2;
        html += '<tr' + (rowRed ? ' class="syp-offer-row-validity-red" style="background:#fee2e2;"' : '') + '>'
            + '<td' + (rowRed ? ' style="background:#fee2e2;"' : '') + '>' + (row.Grade || '') + '</td>'
            + '<td' + (rowRed ? ' style="background:#fee2e2;"' : '') + '>' + (row.SizeText || '') + '</td>'
            + '<td' + (rowRed ? ' style="background:#fee2e2;"' : '') + '>' + (row.Batch || '') + '</td>'
            + '<td' + (rowRed ? ' style="background:#fee2e2;"' : '') + '>' + (row.SLoc || '') + '</td>'
            + '<td' + (rowRed ? ' style="background:#fee2e2;"' : '') + '>' + _fmtNum(row.AvailableStockMT, 3) + '</td>'
            + '<td' + (rowRed ? ' style="background:#fee2e2;"' : '') + '>' + (_offerRate(row) ? Number(_offerRate(row)).toLocaleString('en-IN') : '') + '</td>'
            + '<td' + (rowRed ? ' style="background:#fee2e2;"' : '') + '>' + (_offerValidUpto(row) || '') + (effectiveVu && _dateToIso(effectiveVu) !== _dateToIso(_offerValidUpto(row))
                ? '<div class="text-muted" style="font-size:0.75rem;">Effective: ' + effectiveVu + '</div>' : '') + '</td>'
            + '<td' + (rowRed ? ' style="background:#fee2e2;"' : '') + '>' + _validityDaysLeftText(daysLeft) + '</td>'
            + '<td' + (rowRed ? ' style="background:#fee2e2;"' : '') + '><span class="syp-badge ' + _validityClass(st) + '">' + st + '</span></td>';
        if (G_ValidityExtendMode) {
            html += '<td class="validity-extend-td">' + extendCell + '</td>';
        }
        html += '</tr>';
    });
    const colSpan = G_ValidityExtendMode ? 10 : 9;
    $('#tblYardValidity tbody').html(html || '<tr><td colspan="' + colSpan + '" class="text-center text-muted">No coils expiring today or within 2 days.</td></tr>');
    $('#lblValiditySummary').text(expsoon + ' expired soon · ' + exp + ' expired today');
    $('#btnValidityExtend').toggleClass('is-active', G_ValidityExtendMode);
    _fitSypColumnWidths('tblYardValidity', SYP_VALIDITY_COL_WIDTHS);
    _scheduleSypLayout();
}

function LoadValidityReport() {
    const today = new Date();
    const asOn = today.toLocaleDateString('en-GB').replace(/\//g, '-');
    $('#lblValidityTitle').text('Coils available in the yard — by offer-letter validity (as on ' + asOn + ')');
    StockYardPurchaseService.GetValidityReport(asOn).then(function (data) {
        G_ValidityRows = Array.isArray(data) ? data : [];
        RenderValidityReport();
    }).catch(function () {
        _toast('error', 'Could not load validity report.');
    });
}

function _validateValidityExtendInput(code) {
    const codeNum = parseInt(code, 10) || 0;
    const row = G_ValidityRows.find(function (r) { return String(r.Code) === String(codeNum); });
    if (!row) return { ok: false, msg: 'Row not found.' };
    const $inp = $('.validity-extend-dt[data-code="' + codeNum + '"]');
    const raw = String($inp.val() || '').trim();
    if (!raw) return { ok: false, msg: 'Select validity extended date.' };
    if (_validityBlockedBySent(row)) {
        return { ok: false, msg: 'Cannot extend validity for rows sent for SO or PO.' };
    }
    const bounds = _validityMonthBounds();
    const extIso = raw.slice(0, 10);
    if (extIso < bounds.min || extIso > bounds.max) {
        return { ok: false, msg: 'Extended date must be in the current calendar month.' };
    }
    const minIso = _validityExtendMinIso(row);
    if (minIso && extIso < minIso) {
        return { ok: false, msg: 'Extended date must be after current validity (' + (_offerEffectiveValidUpto(row) || '') + ').' };
    }
    const vuIso = _dateToIso(_offerEffectiveValidUpto(row));
    if (vuIso && extIso <= vuIso) {
        return { ok: false, msg: 'Validity extended date must be later than current validity.' };
    }
    return { ok: true, row: row, payloadDate: extIso, isoDate: extIso };
}

window.SaveValidityExtended = function (code) {
    CheckRight('Validity Extend').then(function (respCheck) {
        if (_rightDenied(respCheck)) return;
        const v = _validateValidityExtendInput(code);
        if (!v.ok) {
            _toast('warning', v.msg);
            return;
        }
        const payload = [{ Code: parseInt(code, 10) || 0, ValidityExtendedDate: v.payloadDate }];
        StockYardPurchaseService.Save('UPDATEVALIDITYEXTEND', payload).then(function (res) {
            const out = _saveResult(res);
            if (!out.ok) {
                _toast('error', out.msg || 'Could not save validity extension.');
                return;
            }
            _toast('success', out.msg || 'Validity extended.');
            LoadValidityReport();
            if (G_ActiveTab === 'offer') LoadOfferList();
        });
    });
};

window.ToggleValidityExtendMode = function () {
    CheckRight('Validity Extend').then(function (respCheck) {
        if (_rightDenied(respCheck)) return;
        G_ValidityExtendMode = !G_ValidityExtendMode;
        RenderValidityReport();
    });
};

function _mapExcelRows(matrix) {
    let headerIndex = -1;
    let headerKeys = [];
    let bestScore = 0;
    for (let i = 0; i < (matrix || []).length; i++) {
        const row = matrix[i] || [];
        const props = {};
        row.forEach(function (c) {
            const prop = _yardHeaderProp(c);
            if (prop) props[prop] = true;
        });
        const score = Object.keys(props).length;
        const usable = props.Material || props.Batch || props.Grade || props.ProductDesc || props.WagonNumber;
        if (usable && score >= 3 && score > bestScore) {
            bestScore = score;
            headerIndex = i;
            headerKeys = row.map(function (c) { return String(c || '').trim(); });
        }
    }
    if (headerIndex < 0) return [];

    const colMap = [];
    const usedProps = {};
    headerKeys.forEach(function (h, idx) {
        const prop = _yardHeaderProp(h);
        if (!prop) return;
        if (usedProps[prop] != null) {
            const prev = colMap[usedProps[prop]];
            if (_yardHeaderRank(h, prop) < _yardHeaderRank(headerKeys[prev.idx], prop)) {
                prev.idx = idx;
            }
            return;
        }
        usedProps[prop] = colMap.length;
        colMap.push({ idx: idx, prop: prop });
    });

    const out = [];
    for (let r = headerIndex + 1; r < matrix.length; r++) {
        const src = matrix[r] || [];
        if (!src.some(function (c) { return String(c || '').trim() !== ''; })) continue;
        const obj = {};
        let railway = '';
        colMap.forEach(function (c) {
            let val = src[c.idx];
            if (c.prop === 'OwningRailway') {
                railway = val == null ? '' : String(val).trim();
                return;
            }
            if (c.prop.indexOf('Date') >= 0) {
                obj[c.prop] = _excelDate(val);
            } else if (['Dim1MM', 'Dim2MM', 'Dim3MM', 'Dim4MM', 'AvailableStockMT', 'AgeInDays'].indexOf(c.prop) >= 0) {
                obj[c.prop] = _parseImportNumber(val);
            } else {
                obj[c.prop] = val == null ? '' : String(val).trim();
            }
        });
        if (railway && obj.WagonNumber && String(obj.WagonNumber).toUpperCase().indexOf(railway.toUpperCase()) !== 0) {
            obj.WagonNumber = railway + String(obj.WagonNumber).replace(/\s+/g, '');
        } else if (!obj.WagonNumber && railway) {
            obj.WagonNumber = railway;
        }
        _fillYardRowFromText(obj);
        const qty = parseFloat(obj.AvailableStockMT) || 0;
        if (!obj.Material && !obj.Batch && !obj.Grade && !obj.ProductDesc) continue;
        if (!obj.Batch && qty <= 0) continue;
        out.push(obj);
    }
    return out;
}

function _mapOfferImportMatrix(matrix) {
    let headerIndex = -1;
    let headerKeys = [];
    for (let i = 0; i < (matrix || []).length; i++) {
        const row = matrix[i] || [];
        const texts = row.map(function (c) { return String(c || '').trim(); });
        const hasBatch = texts.some(function (t) { return _norm(t) === 'batch'; });
        const hasGrade = texts.some(function (t) { return _norm(t) === 'grade'; });
        if (hasBatch && hasGrade) {
            headerIndex = i;
            headerKeys = texts;
            break;
        }
    }
    if (headerIndex < 0) return [];

    const colMap = [];
    headerKeys.forEach(function (h, idx) {
        const key = String(h || '').trim();
        let prop = OFFER_IMPORT_HEADERS[key];
        if (!prop) prop = OFFER_IMPORT_HEADERS[key.toUpperCase()];
        if (!prop && _norm(key) === 'batch') prop = 'Batch';
        if (!prop && _norm(key) === 'grade') prop = 'Grade';
        if (prop) colMap.push({ idx: idx, prop: prop });
    });
    if (!colMap.some(function (c) { return c.prop === 'Batch'; })) return [];

    const out = [];
    for (let r = headerIndex + 1; r < matrix.length; r++) {
        const src = matrix[r] || [];
        if (!src.some(function (c) { return String(c || '').trim() !== ''; })) continue;
        const obj = { Batch: '', Grade: '', D1: '', D2: '', OLRate: '', ValidUpto: '', OLNo: '', OLDate: '', TDC: '' };
        colMap.forEach(function (c) {
            obj[c.prop] = src[c.idx];
        });
        if (!String(obj.Batch || '').trim() && !String(obj.Grade || '').trim()) continue;
        obj.Batch = _normBatch(obj.Batch);
        if (!obj.Batch) continue;
        obj.OLRate = parseFloat(String(obj.OLRate || '').replace(/,/g, '')) || 0;
        obj.ValidUpto = _dateToIso(obj.ValidUpto) || _parseDotDate(obj.ValidUpto);
        obj.OLDate = _dateToIso(obj.OLDate) || _parseDotDate(obj.OLDate);
        if (!obj.OLRate || !obj.ValidUpto) continue;
        out.push(obj);
    }
    return out;
}

function _applyOfferImportRows(importRows, docHeader, importMatrix) {
    if (!importRows.length) {
        _toast('warning', 'No valid offer import rows. Need Batch, Grade, D1, D2, OL rate, and Valid Upto.');
        return Promise.resolve();
    }
    const hdr = docHeader || G_LastDocOlHeader || {};
    const sharedOlDate = hdr.olDate || (importRows.find(function (r) { return r.OLDate; }) || {}).OLDate || '';
    const sharedValidUpto = hdr.validUpto || (importRows.find(function (r) { return r.ValidUpto; }) || {}).ValidUpto || '';
    let sharedOlNo = (hdr.olNo || (importRows.find(function (r) { return r.OLNo; }) || {}).OLNo || '').trim();
    if (!sharedOlNo && importMatrix) {
        const fin = _finalizeOlHeader(
            { olNo: '', olDate: sharedOlDate, validUpto: sharedValidUpto },
            importMatrix,
            _pdfMatrixToText(importMatrix)
        );
        sharedOlNo = (fin.olNo || '').trim();
    }
    if (sharedOlNo || sharedOlDate || sharedValidUpto) {
        G_LastDocOlHeader.olNo = sharedOlNo || G_LastDocOlHeader.olNo;
        if (sharedOlDate) G_LastDocOlHeader.olDate = sharedOlDate;
        if (sharedValidUpto) G_LastDocOlHeader.validUpto = sharedValidUpto;
    }
    const payload = [];
    importRows.forEach(function (ir) {
        ir.OLDate = sharedOlDate || ir.OLDate || null;
        ir.ValidUpto = sharedValidUpto || ir.ValidUpto || null;
        ir.OLNo = sharedOlNo || String(ir.OLNo || '').trim();
        ir.Batch = _normBatch(ir.Batch);
        if (!ir.OLRate || !ir.ValidUpto || !ir.Batch) return;
        const key = _offerMatchKey(ir.Batch, ir.Grade, ir.D1, ir.D2);
        const row = G_OfferRows.find(function (r) {
            if (!_batchMatches(ir.Batch, _field(r, 'Batch'))) return false;
            return _normGradeKey(_field(r, 'Grade')) === _normGradeKey(ir.Grade)
                && _dimMatchKey(_field(r, 'Dim1MM')) === _dimMatchKey(ir.D1)
                && _dimMatchKey(_field(r, 'Dim2MM')) === _dimMatchKey(ir.D2);
        });
        if (!row) return;
        const bindOlNo = (ir.OLNo || sharedOlNo || '').trim();
        const bindOlDate = ir.OLDate || sharedOlDate || null;
        payload.push({
            Code: _field(row, 'Code'),
            Status: 'Accept',
            OLRate: ir.OLRate,
            ValidUpto: ir.ValidUpto,
            OLNo: bindOlNo,
            OLDate: bindOlDate,
            TDC: ir.TDC || _field(row, 'TDC') || ''
        });
        if (bindOlNo) row.OLNo = bindOlNo;
        if (bindOlDate) row.OLDate = bindOlDate;
    });
    if (!payload.length) {
        _yardModal('dvOfferImportModal', 'hide');
        return Promise.resolve();
    }
    for (let i = 0; i < payload.length; i++) {
        const dateCheck = _validateOfferOlDates(payload[i].OLDate, payload[i].ValidUpto);
        if (!dateCheck.ok) {
            _toast('warning', dateCheck.msg);
            return Promise.resolve();
        }
    }
    if (sharedOlNo && payload.some(function (p) { return !p.OLNo; })) {
        payload.forEach(function (p) {
            if (!p.OLNo) p.OLNo = sharedOlNo;
        });
    }
    return StockYardPurchaseService.Save('UPDATEOFFER', _sanitizeImportRows(payload)).then(function (res) {
        const out = _saveResult(res);
        if (!out.ok) {
            _toast('error', out.msg || 'Offer import save failed');
            return;
        }
        _yardModal('dvOfferImportModal', 'hide');
        const savedOlNo = (sharedOlNo || (importRows[0] && importRows[0].OLNo) || '').trim();
        _toast('success', (out.msg || 'Offer updated.') + ' Matched ' + payload.length + ' row(s).'
            + (savedOlNo ? ' OL No. ' + savedOlNo : ''));
        LoadOfferList().then(function () {
            payload.forEach(function (p) {
                const ol = (p.OLNo || savedOlNo || '').trim();
                if (!ol) return;
                const row = G_OfferRows.find(function (r) { return String(_field(r, 'Code')) === String(p.Code); });
                if (row) row.OLNo = ol;
            });
            if (savedOlNo) G_LastDocOlHeader.olNo = savedOlNo;
            G_OfferRows.forEach(function (r) {
                const ol = _resolveRowOlNo(r);
                if (ol && !_field(r, 'OLNo')) r.OLNo = ol;
            });
            RenderOfferGrid();
        });
        LoadValidityReport();
    });
}

window.OpenOfferImport = function OpenOfferImport() {
    if (_isReportOpenTo()) return;
    CheckRight('Offer Received').then(function (respCheck) {
        if (_rightDenied(respCheck)) return;
        $('#fileOfferImport').val('');
        $('#txtOfferImportPaste').val('');
        _yardModal('dvOfferImportModal', 'show');
    });
};

window.ImportOfferRates = function ImportOfferRates() {
    CheckRight('Offer Received').then(function (respCheck) {
        if (_rightDenied(respCheck)) return;
        const file = document.getElementById('fileOfferImport') && document.getElementById('fileOfferImport').files[0];
        const pasted = $('#txtOfferImportPaste').val() || '';

        const run = function (matrix) {
            const m = matrix || [];
            const header = _parseOlHeaderFields(_pdfMatrixToText(m), m);
            G_LastDocOlHeader = {
                olNo: header.olNo || '',
                olDate: header.olDate || '',
                validUpto: header.validUpto || ''
            };
            let rows = _mapOfferImportMatrix(m);
            if (!rows.length) rows = _parseSailOfferLetter(m);
            rows.forEach(function (r) {
                r.OLDate = header.olDate || r.OLDate || null;
                r.ValidUpto = header.validUpto || r.ValidUpto || null;
                r.OLNo = header.olNo || String(r.OLNo || '').trim();
            });
            if (!header.olNo) {
                _toast('warning', 'Could not read OL No from file. OL Date/Valid Upto were applied; check PDF header or enter OL No manually.');
            }
            _applyOfferImportRows(rows, header, m);
        };

        if (file) {
            _fileToMatrix(file).then(run).catch(function () {
                _toast('error', 'Could not read file. For PDF, ensure text is selectable or paste from Excel.');
            });
            return;
        }
        if (!String(pasted).trim()) {
            _toast('warning', 'Choose a file or paste offer rows.');
            return;
        }
        run(_matrixFromText(pasted));
    });
};

function _offerOfferedPayload() {
    _syncOfferCheckedFromDom();
    return G_OfferRows.map(function (r) {
        const code = parseInt(_field(r, 'Code'), 10) || 0;
        return { Code: code, IsOffered: G_OfferChecked[code] === true ? 'Y' : 'N' };
    });
}

function _saveOfferOfferedFlags() {
    const offeredPayload = _offerOfferedPayload();
    if (!offeredPayload.length) {
        _toast('warning', 'No offer rows to save.');
        return Promise.resolve(false);
    }
    return StockYardPurchaseService.Save('UPDATEOFFERED', offeredPayload).then(function (res) {
        const out = _saveResult(res);
        if (!out.ok) {
            _toast('error', out.msg || 'Could not update Offer Sent flags.');
            return false;
        }
        offeredPayload.forEach(function (p) {
            const row = G_OfferRows.find(function (r) { return String(r.Code) === String(p.Code); });
            if (row) row.IsOffered = p.IsOffered;
            G_OfferChecked[p.Code] = p.IsOffered === 'Y';
        });
        return true;
    });
}

window.SaveOfferOffered = function SaveOfferOffered() {
    CheckRight('Offer Sent').then(function (respCheck) {
        if (_rightDenied(respCheck)) return;
        if (_isReportOpenTo() || _offerStatusMode() !== 'OFFERLIST_PENDING') return;
        _syncOfferCheckedFromDom();
        const selected = G_OfferRows.filter(function (r) {
            return G_OfferChecked[parseInt(_field(r, 'Code'), 10)] === true;
        });
        if (!selected.length) {
            _toast('warning', 'Select at least one row using the checkboxes.');
            return;
        }
        _saveOfferOfferedFlags().then(function (ok) {
            if (!ok) return;
            _toast('success', 'Offer Sent saved for checked rows.');
            LoadOfferList();
        });
    });
};

window.DownloadOfferExcelChecked = function DownloadOfferExcelChecked() {
    CheckRight('Offer Sent').then(function (respCheck) {
        if (_rightDenied(respCheck)) return;
        _syncOfferCheckedFromDom();
        const selected = G_OfferRows.filter(function (r) {
            return G_OfferChecked[parseInt(_field(r, 'Code'), 10)] === true;
        });
        if (!selected.length) {
            _toast('warning', 'Select at least one row using the checkboxes.');
            return;
        }
        if (typeof XLSX === 'undefined') {
            _toast('error', 'Excel library not loaded.');
            return;
        }

        const writeExcel = function () {
            const sheetRows = selected.map(function (r) {
                const excelRow = {
                    Grade: _field(r, 'Grade') || '',
                    D1: parseFloat(_field(r, 'Dim1MM')) || 0,
                    D2: parseFloat(_field(r, 'Dim2MM')) || 0,
                    Batch: _field(r, 'Batch') || '',
                    Arrival: _fmtArrivalDisplay(_field(r, 'ArrivalDate')),
                    'CA No.': _field(r, 'CANumber') || '',
                    'Inst No.': _field(r, 'InstallmentNo') || '',
                    'SLoc.': _field(r, 'SLoc') || '',
                    'Avail [MT]': parseFloat(_field(r, 'AvailableStockMT')) || 0,
                    Status: _field(r, 'DisplayStatus') || _normOfferStatus(_field(r, 'Status')),
                    OLNo: _field(r, 'OLNo') || '',
                    'OL Date': _dateToIso(_field(r, 'OLDate')) || '',
                    TDC: _field(r, 'TDC') || '',
                    OLRate: parseFloat(_offerRate(r)) || 0,
                    ValidUpto: _fmtExpiryDisplay(r)
                };
                if (_isReportOpenTo()) excelRow['Status Date'] = _fmtStatusDateDisplay(r);
                return excelRow;
            });
            const ws = XLSX.utils.json_to_sheet(sheetRows);
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, 'Offer');
            const stamp = _isoDateLocal(new Date());
            XLSX.writeFile(wb, 'StockYardOffer_' + stamp + '.xlsx');
        };

        writeExcel();
        _toast('success', 'Excel downloaded for checked rows.');
    });
};

window.SaveMRNChecked = function SaveMRNChecked() {
    CheckRight('Sent PO').then(function (respCheck) {
        if (_rightDenied(respCheck)) return;
        if (_isReportOpenTo() || _offerStatusMode() !== 'OFFERLIST_SENTPO') return;
        _syncOfferCheckedFromDom();
        const selected = G_OfferRows.filter(function (r) {
            return G_OfferChecked[parseInt(_field(r, 'Code'), 10)] === true;
        });
        if (!selected.length) {
            _toast('warning', 'Select at least one row using the checkboxes.');
            return;
        }
        const payload = [];
        for (let i = 0; i < selected.length; i++) {
            const r = selected[i];
            const code = parseInt(_field(r, 'Code'), 10) || 0;
            const gm = parseInt($('.offer-godown[data-code="' + code + '"]').val(), 10) || parseInt(r.GodownMaster_Code, 10) || 0;
            if (!gm) {
                _toast('warning', 'Godown name is mandatory for selected rows.');
                return;
            }
            if (!(parseInt(r.AccountMaster_Code, 10) || 0)) {
                _toast('warning', 'Client name is missing on selected rows.');
                return;
            }
            r.GodownMaster_Code = gm;
            payload.push({
                Code: code,
                GodownMaster_Code: gm,
                AccountMaster_Code: parseInt(r.AccountMaster_Code, 10) || 0
            });
        }
        StockYardPurchaseService.Save('SAVEMRN', payload).then(function (res) {
            const out = _saveResult(res);
            if (!out.ok) {
                _toast('error', out.msg || 'Could not save MRN.');
                return;
            }
            _toast('success', out.msg || 'MRN saved.');
            G_OfferChecked = {};
            LoadOfferList();
        });
    });
};

window.ApplySentSOChecked = function ApplySentSOChecked() {
    if (_isReportOpenTo()) return;
    CheckRight('Sent SO').then(function (respCheck) {
        if (_rightDenied(respCheck)) return;
        _syncOfferCheckedFromDom();
        const selected = G_OfferRows.filter(function (r) {
            return G_OfferChecked[parseInt(_field(r, 'Code'), 10)] === true;
        });
        if (!selected.length) {
            _toast('warning', 'Select at least one row using the checkboxes.');
            return;
        }
        const payload = G_OfferRows.map(function (r) {
            const code = parseInt(_field(r, 'Code'), 10) || 0;
            return {
                Code: code,
                IsSentForSO: G_OfferChecked[code] === true ? 'Y' : 'N',
                IsSentForDO: _ynFlag(r.IsSentForDO)
            };
        });
        StockYardPurchaseService.Save('UPDATESENT', payload).then(function (res) {
            const out = _saveResult(res);
            if (!out.ok) {
                _toast('error', out.msg || 'Could not update Sent for SO.');
                return;
            }
            payload.forEach(function (p) {
                const row = G_OfferRows.find(function (r) { return String(r.Code) === String(p.Code); });
                if (row) row.IsSentForSO = p.IsSentForSO;
            });
            const n = selected.length;
            _toast('success', 'Sent for SO updated for ' + n + ' selected row(s).');
            LoadOfferList();
        });
    });
};

function _saveSentPoFlag(code) {
    CheckRight('Sent PO').then(function (respCheck) {
        if (_rightDenied(respCheck)) {
            RenderOfferGrid();
            return;
        }
        const codeNum = parseInt(code, 10) || 0;
        if (!codeNum) return;
        const po = $('.offer-sent-po[data-code="' + codeNum + '"]').is(':checked') ? 'Y' : 'N';
        const row = G_OfferRows.find(function (r) { return String(r.Code) === String(codeNum); });
        const so = row ? _ynFlag(row.IsSentForSO) : 'N';
        if (row) row.IsSentForDO = po;
        return StockYardPurchaseService.Save('UPDATESENT', [{ Code: codeNum, IsSentForSO: so, IsSentForDO: po }]).then(function (res) {
            const out = _saveResult(res);
            if (!out.ok) _toast('error', out.msg || 'Could not save Sent for DO.');
            else LoadOfferList();
        });
    });
}

window.OfferClosedClick = function OfferClosedClick(code) {
    if (_isReportOpenTo()) return;
    CheckRight('Released').then(function (respCheck) {
        if (_rightDenied(respCheck)) return;
        G_PendingOfferActionCode = parseInt(code, 10) || 0;
        if (!G_PendingOfferActionCode) return;
        const row = G_OfferRows.find(function (r) { return String(r.Code) === String(G_PendingOfferActionCode); });
        if (row && _ynFlag(row.IsSentForDO) === 'Y') {
            _toast('warning', 'Cannot release: Sent for DO is already Yes.');
            G_PendingOfferActionCode = 0;
            return;
        }
        $('#txtSypReleasedReason').val('');
        _yardModal('dvSypReleaseModal', 'show');
        setTimeout(function () { $('#txtSypReleasedReason').trigger('focus'); }, 300);
    });
};

function _selectedYardImportClient() {
    return parseInt($('#ddlYardImportClient').val(), 10) || 0;
}

function _postYardImport(rows) {
    const clientCode = _selectedYardImportClient();
    if (!clientCode) {
        _toast('warning', 'Client name is mandatory.');
        $('#ddlYardImportClient').trigger('focus');
        return;
    }
    const clean = _sanitizeImportRows(rows).map(function (r) {
        r.AccountMaster_Code = clientCode;
        return r;
    });
    if (!clean.length) {
        _toast('warning', 'No yard stock rows found. Check that the header row has yard columns such as Material, Batch, Grade, Wagon Number, or Description.');
        return;
    }
    StockYardPurchaseService.Save('IMPORT', clean).then(function (res) {
        const out = _saveResult(res);
        if (!out.ok) {
            _toast('error', out.msg || 'Import failed');
            return;
        }
        _yardModal('dvYardImportModal', 'hide');
        _toast('success', out.msg || 'Yard stock list imported successfully.');
        $('.syp-tab[data-tab="import"]').trigger('click');
        LoadYardList();
    });
}

const YARD_IMPORT_TEMPLATE_HEADERS = [
    'Material', 'Warehouse', 'SLoc.', 'Batch', 'Product', 'Product Desc.', 'Grade',
    'Wagon Number', 'Arrival Date', 'Link Date',
    'Dim.1 [MM]', 'Dim.2 [MM]', 'Dim.3 [MM]', 'Dim.4 [MM]',
    'Available Stock [MT]', 'TDC', 'Inst. No.', 'CA No.', 'Age (In Days)'
];

function _ensureSypColorUi() {
    if (!$('#sypColorUiStyle').length) {
        $('head').append(
            '<style id="sypColorUiStyle">'
            + '.syp-info-btn{display:inline-flex;align-items:center;justify-content:center;width:42px;height:42px;border-radius:10px;border:2px solid rgba(255,255,255,0.6);background:#fff;color:#5b43d6;cursor:pointer;flex-shrink:0;box-shadow:0 3px 12px rgba(0,0,0,0.12);font-size:1.15rem;}'
            + '.syp-info-btn:hover{background:#f0f4ff;color:#5b43d6;}'
            + '.syp-color-legend{display:flex;flex-direction:column;gap:10px;}'
            + '.syp-color-item{display:flex;gap:12px;align-items:flex-start;padding:10px 12px;border:1px solid #ece8f8;border-radius:10px;background:#faf8ff;}'
            + '.syp-color-swatch{width:28px;height:28px;border-radius:6px;border:1px solid #cbd5e1;flex-shrink:0;margin-top:2px;}'
            + '.syp-color-swatch.green{background:#dcfce7;}.syp-color-swatch.red{background:#fee2e2;}.syp-color-swatch.white{background:#fff;}'
            + '.syp-color-item strong{display:block;font-size:0.86rem;color:#1e293b;}'
            + '.syp-color-item span{display:block;font-size:0.8rem;color:#64748b;line-height:1.45;}'
            + '.syp-template-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:12px;}'
            + '</style>'
        );
    }
    if (!$('#btnSypColorInfo').length) {
        const $actions = $('#sypHeaderActions').length ? $('#sypHeaderActions') : $('.syp-header-actions').first();
        if ($actions.length) {
            $actions.append('<button type="button" class="syp-info-btn" id="btnSypColorInfo" title="Color information"><i class="fa fa-info"></i></button>');
        }
    }
    if (!$('#dvSypColorInfoModal').length) {
        $('body').append(
            '<div class="modal fade sail-modal" id="dvSypColorInfoModal" tabindex="-1" aria-hidden="true">'
            + '<div class="modal-dialog modal-dialog-centered" style="max-width:560px;"><div class="modal-content">'
            + '<div class="modal-header"><h5 class="modal-title"><i class="fa fa-info-circle me-2"></i>Row Color Information</h5>'
            + '<button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button></div>'
            + '<div class="modal-body"><div class="syp-color-legend">'
            + '<div class="syp-color-item"><div class="syp-color-swatch green"></div><div><strong>Green — Import tab</strong><span>Used when Installment No. is 61. Purpose: highlight these coils on the yard list so they can be identified quickly.</span></div></div>'
            + '<div class="syp-color-item"><div class="syp-color-swatch green"></div><div><strong>Green — Offer tab</strong><span>Used when the offer is accepted and Valid Upto has more than 2 days left, or when Installment No. is 61. Purpose: show coils that are still valid for offer processing.</span></div></div>'
            + '<div class="syp-color-item"><div class="syp-color-swatch red"></div><div><strong>Red — Offer tab</strong><span>Used when the offer is accepted and Valid Upto expires today or within 2 days. Purpose: warn that validity is ending and action is needed.</span></div></div>'
            + '<div class="syp-color-item"><div class="syp-color-swatch red"></div><div><strong>Red — Validity Report tab</strong><span>Used when offer-letter validity expires today or within 2 days. Purpose: show coils that need validity extend or follow-up.</span></div></div>'
            + '<div class="syp-color-item"><div class="syp-color-swatch white"></div><div><strong>White — all tabs</strong><span>Used for rows that do not match the green or red rules. Purpose: normal display with no special color alert.</span></div></div>'
            + '</div></div>'
            + '<div class="modal-footer"><button type="button" class="btn btn-primary" data-bs-dismiss="modal">Close</button></div>'
            + '</div></div></div>'
        );
    }
    const $modalBody = $('#dvYardImportModal .modal-body');
    if ($modalBody.length && !$('#btnYardImportTemplate').length) {
        $modalBody.prepend(
            '<div class="syp-template-bar">'
            + '<p class="mb-0" style="font-size:0.82rem;color:#64748b;">Download the template, fill the values, then upload. Header names match the import table columns.</p>'
            + '<button type="button" class="syp-tool-btn" id="btnYardImportTemplate"><i class="fa fa-download me-1"></i>Template Download</button>'
            + '</div>'
        );
        $modalBody.children('p').filter(function () {
            return String($(this).text() || '').indexOf('Upload the SAIL yard Excel') >= 0;
        }).hide();
    }
    $('#btnSypColorInfo').off('click.sypColor').on('click.sypColor', function (e) {
        e.preventDefault();
        e.stopPropagation();
        window.OpenSypColorInfo();
    });
    $('#btnYardImportTemplate').off('click.sypTemplate').on('click.sypTemplate', function (e) {
        e.preventDefault();
        e.stopPropagation();
        window.DownloadYardImportTemplate();
    });
}

let G_YardTemplateDownloading = false;

window.DownloadYardImportTemplate = function DownloadYardImportTemplate() {
    if (G_YardTemplateDownloading) return;
    G_YardTemplateDownloading = true;
    try {
        if (typeof XLSX === 'undefined') {
            _toast('error', 'Excel library not loaded.');
            return;
        }
        const headers = YARD_IMPORT_TEMPLATE_HEADERS.slice();
        const ws = XLSX.utils.aoa_to_sheet([headers, headers.map(function () { return ''; })]);
        ws['!cols'] = headers.map(function (h) { return { wch: Math.max(14, String(h).length + 2) }; });
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'YardImport');
        XLSX.writeFile(wb, 'StockYardPurchase_Import_Template.xlsx');
        _toast('success', 'Import template downloaded. Fill the values and upload this file.');
    } finally {
        setTimeout(function () { G_YardTemplateDownloading = false; }, 800);
    }
};

window.OpenSypColorInfo = function OpenSypColorInfo() {
    _ensureSypColorUi();
    _yardModal('dvSypColorInfoModal', 'show');
};

window.OpenYardImport = function OpenYardImport() {
    if (_isReportOpenTo()) return;
    CheckRight('Import').then(function (respCheck) {
        if (_rightDenied(respCheck)) return;
        $('#fileYardImport').val('');
        $('#txtYardImportPaste').val('');
        $('#ddlYardImportClient').val('0');
        _ensureVendorList().then(function () {
            _fillYardImportClientDropdown();
            _ensureSypColorUi();
            _yardModal('dvYardImportModal', 'show');
        });
    });
};

window.ImportYardStock = function ImportYardStock() {
    CheckRight('Import').then(function (respCheck) {
        if (_rightDenied(respCheck)) return;
        if (!_selectedYardImportClient()) {
            _toast('warning', 'Client name is mandatory.');
            $('#ddlYardImportClient').trigger('focus');
            return;
        }
        const file = document.getElementById('fileYardImport') && document.getElementById('fileYardImport').files[0];
        const pasted = $('#txtYardImportPaste').val() || '';

        const processMatrix = function (matrix) {
            _postYardImport(_mapExcelRows(matrix || []));
        };

        if (file) {
            _fileToMatrix(file, true).then(processMatrix).catch(function () {
                _toast('error', 'Could not read file. For PDF yard lists, use Excel export or paste the grid.');
            });
            return;
        }

        if (!String(pasted).trim()) {
            _toast('warning', 'Choose a yard file or paste rows from Excel.');
            return;
        }
        processMatrix(_matrixFromText(pasted));
    });
};

function SaveSelection(goToOffer) {
    CheckRight('Edit').then(function (respCheck) {
        if (_rightDenied(respCheck)) return;
        $('#tblYardImportBody .yard-sel').each(function () {
            const code = parseInt($(this).data('code'), 10) || 0;
            const row = G_YardRows.find(function (r) { return String(r.Code) === String(code); });
            if (row) row.IsCurrentList = $(this).is(':checked') ? 'Y' : 'N';
        });
        const payload = G_YardRows.map(function (r) {
            return { Code: r.Code, IsCurrentList: _ynFlag(r.IsCurrentList) };
        });
        if (!payload.length) {
            _toast('warning', 'No rows to save.');
            return;
        }
        const anySel = payload.some(function (p) { return p.IsCurrentList === 'Y'; });
        if (!anySel) {
            _toast('warning', 'Select at least one coil row before saving.');
            return;
        }
        return StockYardPurchaseService.Save('UPDATESELECTION', payload).then(function (res) {
            const out = _saveResult(res);
            if (!out.ok) {
                _toast('error', out.msg || 'Save failed');
                return;
            }
            _toast('success', out.msg || 'Selection saved.');
            LoadYardList();
            LoadOfferList();
            if (goToOffer) $('.syp-tab[data-tab="offer"]').trigger('click');
        });
    });
}

$(function () {
    $('body').addClass('syp-page');
    _ensureSypColorUi();
    _patchOfferGridPaginationSync();
    _bindTabs();
    _updateTabChrome();
    CheckRight('View').then(function (respCheck) {
        if (_rightDenied(respCheck)) return;
        LoadYardList();
    });

    $(window).on('resize.sypLayout orientationchange.sypLayout', function () {
        _scheduleSypLayout();
    });
    if (window.ResizeObserver) {
        try {
            const ro = new ResizeObserver(function () { _scheduleSypLayout(); });
            ['sypImportMetaBar', 'sypOfferFilterBar', 'paginator-tblYardImport', 'paginator-tblYardOffer'].forEach(function (id) {
                const el = document.getElementById(id);
                if (el) ro.observe(el);
            });
        } catch (e) { }
    }

    $('#btnApplyYardFilter').on('click', function () {
        if (!_isReportOpenTo() && G_ActiveTab !== 'offer') return;
        CheckRight('View').then(function (respCheck) {
            if (_rightDenied(respCheck)) return;
            _ensureOfferFilterDates();
            LoadOfferList();
        });
    });
    $('#txtFromDate, #txtToDate').on('change', function () {
        if (_isReportOpenTo() || G_ActiveTab === 'offer') $('#btnApplyYardFilter').trigger('click');
    });
    $('#ddlYardStatus').on('change', function () {
        if (!_isReportOpenTo() && G_ActiveTab !== 'offer') return;
        CheckRight('View').then(function (respCheck) {
            if (_rightDenied(respCheck)) return;
            G_OfferChecked = {};
            $('#chkOfferSelAll').prop({ checked: false, indeterminate: false });
            _ensureOfferFilterDates();
            _updateTabChrome();
            LoadOfferList();
        });
    });
    $('#ddlYardOpenTo').on('change', function () {
        CheckRight('View').then(function (respCheck) {
            if (_rightDenied(respCheck)) return;
            G_OfferChecked = {};
            G_OfferAcceptEdit = {};
            $('#chkOfferSelAll').prop({ checked: false, indeterminate: false });
            _applyOpenToMode(true);
        });
    });
    $('#btnValidityExtend').on('click', function () { window.ToggleValidityExtendMode(); });

    $('#btnImportTop').on('click', function () { window.OpenYardImport(); });
    $('#btnOfferImport').on('click', function () { window.OpenOfferImport(); });
    $('#btnOfferSave').on('click', function () { window.SaveOfferOffered(); });
    $('#btnOfferExcelDownload').on('click', function () { window.DownloadOfferExcelChecked(); });
    $('#btnOfferSentSO').on('click', function () { window.ApplySentSOChecked(); });
    $('#btnOfferSaveMRN').on('click', function () { window.SaveMRNChecked(); });

    $('#btnFloatSaveImport').on('click', function () { SaveSelection(false); });

    $(document).on('change', '#chkSelAll', function () {
        const checked = $(this).is(':checked');
        $('#tblYardImportBody .yard-sel').prop('checked', checked);
        $(this).prop('indeterminate', false);
    });

    $(document).on('change', '.yard-sel', function () {
        const code = parseInt($(this).data('code'), 10) || 0;
        const row = G_YardRows.find(function (r) { return String(r.Code) === String(code); });
        if (row) row.IsCurrentList = $(this).is(':checked') ? 'Y' : 'N';
        _syncSelAllHeader();
    });

    $(document).on('change', '.offer-sent-po', function () {
        if (_isReportOpenTo()) {
            RenderOfferGrid();
            return;
        }
        if (!_isAdminUser()) {
            $(this).prop('checked', !$(this).is(':checked'));
            _toast('warning', 'Only admin user can change Sent for DO.');
            return;
        }
        _saveSentPoFlag($(this).data('code'));
    });

    $(document).on('change', '.offer-godown', function () {
        if (_isReportOpenTo()) {
            RenderOfferGrid();
            return;
        }
        _saveGodownMaster($(this).data('code'));
    });

    $(document).on('change', '#chkOfferSelAll', function () {
        const checked = $(this).is(':checked');
        $('#tblYardOfferBody .offer-sel').each(function () {
            $(this).prop('checked', checked);
            const code = parseInt($(this).data('code'), 10) || 0;
            if (code) G_OfferChecked[code] = checked;
        });
        $(this).prop('indeterminate', false);
    });

    $(document).on('change', '.offer-sel', function () {
        const code = parseInt($(this).data('code'), 10) || 0;
        if (code) G_OfferChecked[code] = $(this).is(':checked');
        _syncOfferSelAllHeader();
    });

    $(document).on('input change', '.offer-olno, .offer-oldate, .offer-rate, .offer-validupto', function () {
        const code = $(this).data('code');
        const row = G_OfferRows.find(function (r) { return String(r.Code) === String(code); });
        if (!row) return;
        const $tr = $(this).closest('tr');
        _setOfferOlFields(
            row,
            $tr.find('.offer-olno').val(),
            $tr.find('.offer-oldate').val(),
            $tr.find('.offer-rate').val(),
            $tr.find('.offer-validupto').val()
        );
        _refreshOfferRowColor(code);
        _rebuildOfferFilteredDisplayData();
    });

    $(document).on('change', '.offer-oldate', function () {
        const code = $(this).data('code');
        const olDate = String($(this).val() || '').trim();
        const validUpto = String($('.offer-validupto[data-code="' + code + '"]').val() || '').trim();
        if (olDate) {
            const dateCheck = _validateOfferOlDates(olDate, '');
            if (!dateCheck.ok) {
                _toast('warning', dateCheck.msg);
                $(this).val('');
                _syncOfferValidUptoMin(code);
                return;
            }
        }
        _syncOfferValidUptoMin(code);
        if (olDate && validUpto) {
            const pairCheck = _validateOfferOlDates(olDate, validUpto);
            if (!pairCheck.ok) {
                _toast('warning', pairCheck.msg);
                $('.offer-validupto[data-code="' + code + '"]').val('');
            }
        }
    });

    $(document).on('change', '.offer-validupto', function () {
        const code = $(this).data('code');
        const olDate = String($('.offer-oldate[data-code="' + code + '"]').val() || '').trim();
        const validUpto = String($(this).val() || '').trim();
        if (!validUpto) return;
        const dateCheck = _validateOfferOlDates(olDate, validUpto);
        if (!dateCheck.ok) {
            _toast('warning', dateCheck.msg);
            $(this).val('');
        }
    });

    $(document).on('focusout', '.offer-rate', function () {
        _offerFieldFocusOut($(this).data('code'));
    });

    $(document).on('focusout', '.offer-validupto', function () {
        SaveOfferRow($(this).data('code'), true);
    });

    $(document).on('click', '#tblYardOfferHeader .table-filter-arrow, #tblYardOfferHeader .filter-table-heading', function () {
        _syncOfferInputsToRows();
    });
});