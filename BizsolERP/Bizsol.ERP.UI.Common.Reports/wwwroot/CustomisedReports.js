import { BizSolHelperFunction } from '../Bizsol.WebERP.UI.Shared/js/HelperFunction.js';
import { CustomisedReportsService } from '../Bizsol.WebERP.UI.Shared/js/JSServices/CustomisedReportsService.js';
import { LedgerService } from '../Bizsol.WebERP.UI.Shared/js/JSServices/LedgerService.js';

/* ------------------------- state ------------------------- */
var G_CR_Templates = [];      // [{ Code, ReportFileName, Desp }]
var G_CR_Fields = [];         // normalized CustomisedReportDetails rows of the selected template
var G_CR_LoadSeq = 0;

/* ------------------------- helpers ------------------------- */
function escapeHtml(val) {
    return String(val == null ? '' : val)
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function prop(row, names) {
    if (!row) return null;
    for (var i = 0; i < names.length; i++) {
        if (row[names[i]] != null && row[names[i]] !== '') return row[names[i]];
    }
    var rowKeys = Object.keys(row);
    for (var j = 0; j < names.length; j++) {
        var want = names[j].toLowerCase();
        for (var k = 0; k < rowKeys.length; k++) {
            if (rowKeys[k].toLowerCase() === want && row[rowKeys[k]] != null && row[rowKeys[k]] !== '') {
                return row[rowKeys[k]];
            }
        }
    }
    return null;
}

/** Procedure can return several result sets; the first one is the data we want. */
function unwrapApiList(payload) {
    if (!payload) return [];
    if (Array.isArray(payload)) {
        if (payload.length && Array.isArray(payload[0])) return payload[0];
        return payload;
    }
    if (payload.$values && Array.isArray(payload.$values)) return payload.$values;
    var keys = ['Data', 'data', 'Result', 'result', 'Table', 'table', 'Rows', 'rows', 'value', 'Value'];
    for (var i = 0; i < keys.length; i++) {
        var v = payload[keys[i]];
        if (v) {
            var list = unwrapApiList(v);
            if (list.length) return list;
        }
    }
    return [];
}

function isY(val) {
    return String(val == null ? '' : val).trim().toUpperCase() === 'Y';
}

function pad2(n) {
    return String(n).padStart(2, '0');
}

function todayIso() {
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
}

var MONTH_ABBR = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** yyyy-mm-dd (input[type=date]) -> d-mon-yyyy, e.g. 1-nov-2026. */
function isoToDdMmYyyy(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || '').trim());
    if (!m) return '';
    var month = MONTH_ABBR[parseInt(m[2], 10) - 1];
    return month ? (parseInt(m[3], 10) + '-' + month + '-' + m[1]) : '';
}

/** dd/mm/yyyy or yyyy-mm-dd(Thh:mm) -> yyyy-mm-dd for input[type=date]. */
function toInputDate(val) {
    var s = String(val == null ? '' : val).trim();
    if (!s) return '';
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
    if (m) return m[1] + '-' + m[2] + '-' + m[3];
    m = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(s);
    if (m) return m[3] + '-' + m[2] + '-' + m[1];
    return '';
}

function warn(msg) {
    if (typeof toastr !== 'undefined') toastr.warning(msg);
}
function fail(msg) {
    if (typeof toastr !== 'undefined') toastr.error(msg);
}
function showLoader() {
    if (typeof ShowLoader === 'function') ShowLoader();
}
function hideLoader() {
    if (typeof HideLoader === 'function') HideLoader();
}

/* ------------------------- normalizers ------------------------- */
function normalizeTemplate(r) {
    return {
        Code: parseInt(prop(r, ['Code', 'code']), 10) || 0,
        ReportFileName: String(prop(r, ['ReportFileName', 'reportFileName']) || '').trim(),
        Desp: String(prop(r, ['Desp', 'desp']) || '').trim(),
    };
}

function normalizeField(r) {
    return {
        Code: parseInt(prop(r, ['Code', 'code']), 10) || 0,
        TemplateCode: parseInt(prop(r, ['CustomisedReportsMaster_Code', 'customisedReportsMaster_Code']), 10) || 0,
        Desp: String(prop(r, ['Desp', 'desp']) || '').trim(),
        FieldName: String(prop(r, ['FieldName', 'fieldName']) || '').trim(),
        ObjListApplicable: isY(prop(r, ['ObjListApplicable', 'objListApplicable'])),
        Type: String(prop(r, ['Type', 'type']) || '').trim(),
        IsFromAndToDate: isY(prop(r, ['IsFromAndToDateApplicable', 'isFromAndToDateApplicable'])),
        DefaultValue: String(prop(r, ['DefaultValue', 'defaultValue', 'DefaultVal', 'DefaultV']) || '').trim(),
    };
}

function isDateField(f) {
    return f.Type.toLowerCase() === 'date';
}

function isNumberField(f) {
    var t = f.Type.toLowerCase();
    return t === 'int' || t === 'number' || t === 'numeric' || t === 'decimal' || t === 'float';
}

/** "TextObj" fields send the selected text, other object lists send the selected Code. */
function sendsTextForObjList(f) {
    return f.Type.toLowerCase().indexOf('text') >= 0;
}

/* ------------------------- template dropdown ------------------------- */
function bindTemplateDropdown() {
    var $t = $('#crTemplate');
    $t.empty();
    $t.append($('<option/>').attr('value', '0').text('-- Select Report --'));
    G_CR_Templates.forEach(function (t) {
        if (!t.Code) return;
        $t.append($('<option/>').attr('value', String(t.Code)).text(t.Desp || t.ReportFileName));
    });
    $t.val('0');
}

function loadTemplates() {
    showLoader();
    return CustomisedReportsService.GetTemplateList()
        .then(function (res) {
            G_CR_Templates = unwrapApiList(res).map(normalizeTemplate).filter(function (t) { return t.Code > 0; });
            bindTemplateDropdown();
        })
        .catch(function () {
            G_CR_Templates = [];
            bindTemplateDropdown();
            fail('Could not load report templates.');
        })
        .finally(hideLoader);
}

function selectedTemplate() {
    var code = parseInt($('#crTemplate').val(), 10) || 0;
    return G_CR_Templates.find(function (t) { return t.Code === code; }) || null;
}

/* ------------------------- filter grid ------------------------- */
function renderEmptyGrid(message) {
    $('#crFilterBody').html(
        '<tr><td colspan="3" class="cr-empty"><i class="fas fa-filter"></i> ' + escapeHtml(message) + '</td></tr>'
    );
}

function dateInputHtml(id, value) {
    return '<input type="date" class="cr-input" id="' + id + '" value="' + escapeHtml(value) + '" />';
}

/** One control per CustomisedReportDetails row. */
function controlHtml(f, idx) {
    var id = 'crField_' + idx;
    if (f.ObjListApplicable) {
        return '<select class="cr-input cr-objlist" id="' + id + '" data-idx="' + idx + '" multiple="multiple"></select>';
    }
    if (isDateField(f)) {
        var def = todayIso();
        if (f.IsFromAndToDate) {
            return '<div class="cr-date-pair">' +
                dateInputHtml(id + '_from', def) +
                '<span class="cr-date-sep">to</span>' +
                dateInputHtml(id + '_to', def) +
                '</div>';
        }
        return dateInputHtml(id, def);
    }
    if (isNumberField(f)) {
        return '<input type="number" class="cr-input" id="' + id + '" value="' + escapeHtml(f.DefaultValue) + '" />';
    }
    return '<input type="text" class="cr-input" id="' + id + '" value="' + escapeHtml(f.DefaultValue) + '" />';
}

function renderFilterGrid() {
    if (!G_CR_Fields.length) {
        renderEmptyGrid('No filters are configured for this report.');
        return;
    }
    var html = '';
    G_CR_Fields.forEach(function (f, idx) {
        html += '<tr>' +
            '<td class="cr-sno">' + (idx + 1) + '</td>' +
            '<td class="cr-label">' + escapeHtml(f.Desp || f.FieldName) + '</td>' +
            '<td>' + controlHtml(f, idx) + '</td>' +
            '</tr>';
    });
    $('#crFilterBody').html(html);
    bindObjListDropdowns();
}

/** ObjListApplicable = 'Y' -> dropdown bound with GetobjList (Code = CustomisedReportDetails.Code). */
function bindObjListDropdowns() {
    var seq = G_CR_LoadSeq;
    G_CR_Fields.forEach(function (f, idx) {
        if (!f.ObjListApplicable) return;
        var $sel = $('#crField_' + idx);
        CustomisedReportsService.GetObjList(f.Code)
            .then(function (res) {
                if (seq !== G_CR_LoadSeq) return;
                $sel.empty();
                unwrapApiList(res).forEach(function (row) {
                    var code = prop(row, ['Code', 'code']);
                    /* list is "SELECT <ObjListFieldName> AS [<Desp>], Code" -> text column is named by Desp */
                    var text = prop(row, [f.Desp, f.FieldName, 'Desp', 'desp', 'Name', 'name']);
                    if (text == null) {
                        var keys = Object.keys(row).filter(function (k) { return k.toLowerCase() !== 'code'; });
                        text = keys.length ? row[keys[0]] : code;
                    }
                    if (code == null) return;
                    $sel.append($('<option/>').attr('value', String(code)).text(String(text)));
                });
                if (typeof $.fn.select2 !== 'undefined') {
                    $sel.select2({
                        width: '100%',
                        multiple: true,
                        closeOnSelect: false,
                        placeholder: '-- All --',
                        allowClear: true,
                    });
                }
                $sel.val(null).trigger('change');
            })
            .catch(function () {
                $sel.empty();
                fail('Could not load list for ' + (f.Desp || f.FieldName) + '.');
            });
    });
}

function loadTemplateDetails(templateCode) {
    var seq = ++G_CR_LoadSeq;
    G_CR_Fields = [];
    $('#crShow').prop('disabled', true);

    if (!templateCode) {
        renderEmptyGrid('Select a report template to see its filters.');
        return Promise.resolve();
    }

    showLoader();
    return CustomisedReportsService.GetTemplateDetailsList(templateCode)
        .then(function (res) {
            if (seq !== G_CR_LoadSeq) return;
            G_CR_Fields = unwrapApiList(res)
                .map(normalizeField)
                .filter(function (f) {
                    /* skip non-detail rows (e.g. debug result sets) and rows of another template */
                    if (!f.FieldName) return false;
                    return !f.TemplateCode || f.TemplateCode === templateCode;
                });
            renderFilterGrid();
            $('#crShow').prop('disabled', false);
        })
        .catch(function () {
            if (seq !== G_CR_LoadSeq) return;
            renderEmptyGrid('Could not load the filters for this report.');
            fail('Could not load report filters.');
        })
        .finally(hideLoader);
}

/* ------------------------- Show ------------------------- */
function quote(value) {
    return '\'' + String(value == null ? '' : value).replace(/'/g, "''") + '\'';
}

/**
 * Multi-select value. Nothing selected means "All" -> every option is passed.
 *   text list (TextObj): 'a','b','v'   (single quotes inside a value are doubled)
 *   code list:           1,2,3,4
 */
function objListValue($sel, f) {
    var $opts = $sel.find('option:selected');
    if (!$opts.length) $opts = $sel.find('option');
    var items = [];
    $opts.each(function () {
        items.push({ code: String($(this).attr('value') || '').trim(), text: $(this).text() });
    });
    if (sendsTextForObjList(f)) {
        return items.map(function (i) { return quote(i.text); }).join(',');
    }
    return items.map(function (i) { return i.code; }).filter(Boolean).join(',');
}

/** Builds  FieldName='value'#FieldName2='value'  from the filter grid. */
function buildReportParameters() {
    var parts = [];
    G_CR_Fields.forEach(function (f, idx) {
        var id = '#crField_' + idx;
        if (f.ObjListApplicable) {
            parts.push(f.FieldName + '=' + quote(objListValue($(id), f)));
            return;
        }
        if (isDateField(f)) {
            if (f.IsFromAndToDate) {
                parts.push('From' + f.FieldName + '=' + quote(isoToDdMmYyyy($(id + '_from').val())));
                parts.push('To' + f.FieldName + '=' + quote(isoToDdMmYyyy($(id + '_to').val())));
            } else {
                parts.push(f.FieldName + '=' + quote(isoToDdMmYyyy($(id).val())));
            }
            return;
        }
        parts.push(f.FieldName + '=' + quote($(id).val()));
    });
    return parts.join('#');
}

function validateDateRanges() {
    for (var i = 0; i < G_CR_Fields.length; i++) {
        var f = G_CR_Fields[i];
        if (!isDateField(f)) continue;
        var id = '#crField_' + i;
        if (f.IsFromAndToDate) {
            var from = $(id + '_from').val();
            var to = $(id + '_to').val();
            if (!from || !to) { warn('Please select From and To date for ' + (f.Desp || f.FieldName) + '.'); return false; }
            if (from > to) { warn('From date cannot be later than To date for ' + (f.Desp || f.FieldName) + '.'); return false; }
        } else if (!$(id).val()) {
            warn('Please select ' + (f.Desp || f.FieldName) + '.');
            return false;
        }
    }
    return true;
}

/** Open exactly once. (window.open with 'noopener' always returns null, so never use its result as a "blocked" check.) */
function openCrystalUrl(url) {
    var a = document.createElement('a');
    a.style.display = 'none';
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.href = url;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
}

function errorMessageFrom(payload, err) {
    if (typeof payload === 'string' && payload.trim()) return payload.trim().replace(/^"|"$/g, '');
    if (payload && typeof payload === 'object') {
        var m = prop(payload, ['Message', 'message', 'Msg', 'msg', 'Error', 'error']);
        if (m) return String(m);
    }
    if (err && err.xhr && err.xhr.responseText) return String(err.xhr.responseText).replace(/^"|"$/g, '');
    if (err && err.message) return String(err.message);
    return '';
}

function showReport() {
    var tpl = selectedTemplate();
    if (!tpl) { warn('Please select a report template.'); return; }
    if (!tpl.ReportFileName) { warn('Report file is not configured for this template.'); return; }
    if (!validateDateRanges()) return;

    var $btn = $('#crShow');
    $btn.prop('disabled', true);
    showLoader();

    CustomisedReportsService.ShowReport(tpl.ReportFileName, buildReportParameters())
        .then(function (response) {
            var url = LedgerService.extractCrystalUrl(response);
            if (!url) {
                fail(errorMessageFrom(response) || 'Report could not be opened.');
                return;
            }
            openCrystalUrl(url);
        })
        .catch(function (err) {
            fail(errorMessageFrom(null, err) || 'Report request failed.');
        })
        .finally(function () {
            $btn.prop('disabled', false);
            hideLoader();
        });
}

/* ------------------------- bootstrap ------------------------- */
$(document).ready(function () {
    var moduleDesp = decodeURI(BizSolHelperFunction.getUrlVars()['ModuleDesp'] || '');
    if (moduleDesp && moduleDesp !== 'undefined' && moduleDesp.trim() !== '') {
        BizSolHelperFunction.setHeadingFromQueryParam('#ERPHeading', 'ModuleDesp');
    } else {
        $('#ERPHeading').text('Customised Reports');
    }

    loadTemplates();

    $('#crTemplate').on('change', function () {
        loadTemplateDetails(parseInt($(this).val(), 10) || 0);
    });

    $('#crShow').on('click', showReport);
});
