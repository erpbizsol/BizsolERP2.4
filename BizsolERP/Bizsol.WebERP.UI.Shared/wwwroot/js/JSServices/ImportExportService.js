import { UrlService } from '../URL.js';
import { promiseAjaxCallApi } from '../PromiseAjaxCallApi.js';

function asList(value) {
    if (Array.isArray(value)) return value;
    if (value == null) return [];
    return [value];
}

function normalizeImportCellValue(value) {
    if (value == null || value === undefined) return '';
    return value;
}

function normalizeImportRow(row) {
    var out = {};
    if (!row || typeof row !== 'object') return out;

    Object.keys(row).forEach(function (key) {
        if (String(key).toLowerCase() === 'rowno') return;
        out[key] = normalizeImportCellValue(row[key]);
    });
    return out;
}

function parseImportRowsJson(importRowsJson) {
    if (importRowsJson == null || importRowsJson === '') return [];
    if (Array.isArray(importRowsJson)) return importRowsJson;

    try {
        var parsed = JSON.parse(importRowsJson);
        return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
        return [];
    }
}

function parseImportRowsFromSaveResponse(response) {
    if (!response || typeof response !== 'object') return [];

    var json = response.ImportRowsJson || response.importRowsJson;
    if (json != null && json !== '') {
        return parseImportRowsJson(json).map(normalizeImportRow);
    }

    return asList(response.ImportRows || response.importRows).map(normalizeImportRow);
}

function normalizeSaveImportResponse(response) {
    if (!response || typeof response !== 'object') return response || {};
    var normalized = Object.assign({}, response);
    normalized.ImportRows = parseImportRowsFromSaveResponse(response);
    return normalized;
}

/** Import connect modal only: POST with timeout (does not change shared PromiseAjaxCallApi). */
var IMPORT_CONNECTION_DEFAULT_TIMEOUT_MS = 45000;

function callImportConnectionPost(url, payload, options) {
    options = options || {};
    var timeoutMs = (options.timeout && options.timeout > 0)
        ? options.timeout
        : IMPORT_CONNECTION_DEFAULT_TIMEOUT_MS;

    return new Promise(function (resolve, reject) {
        $.ajax({
            url: url,
            method: 'POST',
            contentType: 'application/json',
            data: JSON.stringify(payload || {}),
            dataType: 'json',
            timeout: timeoutMs,
            success: function (response) {
                resolve(response);
            },
            error: function (xhr, status, error) {
                var errorMessage = status + ': ' + error;
                if (!options.suppressErrorToast) {
                    toastr.error('Data Error : ' + errorMessage + ' ON API:' + new URL(url).pathname);
                }
                reject({ message: errorMessage, xhr: xhr, status: status });
                if (typeof HideLoader === 'function') HideLoader();
            }
        });
    });
}

const ImportExportService = {

    GetImportTemplateConfigurationList: function GetImportTemplateConfigurationList() {
        var URL = UrlService.API_ENDPOINT_IMPORT_EXPORT + '/GetImportTemplateConfigurationList';
        return promiseAjaxCallApi.CallAPI('GET', URL, '').then(function (value) {
            return value;
        });
    },

    GetImportTemplateColumns: function GetImportTemplateColumns(importExportTemplateConfigurationCode) {
        var URL = UrlService.API_ENDPOINT_IMPORT_EXPORT
            + '/GetImportTemplateColumns?ImportExportTemplateConfiguration_Code='
            + encodeURIComponent(importExportTemplateConfigurationCode || 0);
        return promiseAjaxCallApi.CallAPI('GET', URL, '').then(function (value) {
            return value;
        });
    },

    SaveImportMasterData: function SaveImportMasterData(payload) {
        var URL = UrlService.API_ENDPOINT_IMPORT_EXPORT + '/SaveImportMasterData';
        return promiseAjaxCallApi.CallAPI('POST', URL, JSON.stringify(payload || {})).then(function (value) {
            return normalizeSaveImportResponse(value);
        });
    },

    GetImportDatabaseList: function GetImportDatabaseList(payload, options) {
        var URL = UrlService.API_ENDPOINT_IMPORT_EXPORT + '/GetImportDatabaseList';
        return callImportConnectionPost(URL, payload, options);
    },

    ValidateImportConnection: function ValidateImportConnection(payload, options) {
        var URL = UrlService.API_ENDPOINT_IMPORT_EXPORT + '/ValidateImportConnection';
        return callImportConnectionPost(URL, payload, options);
    },

    BuildImportAuthKey: function BuildImportAuthKey(payload, options) {
        var URL = UrlService.API_ENDPOINT_IMPORT_CONNECTION + '/BuildImportAuthKey';
        return callImportConnectionPost(URL, payload, options);
    },

    normalizeImportCellValue: normalizeImportCellValue,
    normalizeImportRow: normalizeImportRow,
    parseImportRowsJson: parseImportRowsJson,
    parseImportRowsFromSaveResponse: parseImportRowsFromSaveResponse
};

export { ImportExportService };
