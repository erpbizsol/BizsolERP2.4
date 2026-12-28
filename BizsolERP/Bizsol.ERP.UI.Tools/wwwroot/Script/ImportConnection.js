import { ImportExportService } from '../../Bizsol.WebERP.UI.Shared/js/JSServices/ImportExportService.js';

/*
 * Default Import uses login session DB. "Import Others Client" opens Connect modal.
 * G_ImportAuthKey is sent only on /ImportExport API calls via ajaxPrefilter when set.
 */

var G_ImportAuthKey = null;
var G_ImportConnectedMeta = { server: '', database: '', companyCode: '' };
var dbListLoaded = false;
var importPrefilterInstalled = false;
var importConnModal = null;
var importModuleLoaded = false;
/** Import connection modal: errors in #impConnMessage; client timeout slightly above SQL connect timeout on API. */
var IMPORT_CONN_API_OPTS = { suppressErrorToast: true, timeout: 45000 };

function normalizeAuthKeyHeaderValue(key) {
    if (key == null || key === '') return '';
    if (typeof key === 'string') return key;
    try {
        return JSON.stringify(key);
    } catch (e) {
        return String(key);
    }
}

function dispatchImportConnectionChanged(active) {
    if (typeof window === 'undefined' || typeof window.CustomEvent === 'undefined') return;
    window.dispatchEvent(new CustomEvent('bizsol-import-connection-changed', {
        detail: {
            active: !!active,
            server: G_ImportConnectedMeta.server,
            database: G_ImportConnectedMeta.database,
            companyCode: G_ImportConnectedMeta.companyCode
        }
    }));
}

function apiVal(res, pascalKey) {
    if (!res) return '';
    if (res[pascalKey] != null && res[pascalKey] !== '') return res[pascalKey];
    var camel = pascalKey.charAt(0).toLowerCase() + pascalKey.slice(1);
    return res[camel] != null ? res[camel] : '';
}

function apiStatus(res) { return apiVal(res, 'Status') || 'N'; }
function apiMsg(res) { return apiVal(res, 'Msg') || res.message || ''; }
function apiAuthKey(res) { return apiVal(res, 'AuthKey'); }
function apiDatabases(res) {
    if (!res) return [];
    return res.Databases || res.databases || [];
}

function isWindowsAuth() {
    return $('#impConnWindowsAuth').is(':checked');
}

function applyAuthFieldsState() {
    var win = isWindowsAuth();
    $('#impConnUser, #impConnPassword').prop('disabled', win);
    if (win) {
        $('#impConnUser, #impConnPassword').val('');
    }
}

function resetDatabaseList() {
    dbListLoaded = false;
    $('#impConnDbRow').show();
    $('#impConnDatabase').empty()
        .append($('<option>', { value: '', text: '-- Click Load Database --' }))
        .prop('disabled', true);
    $('#impConnConnect').prop('disabled', true);
    $('#impConnLoadDb').show();
}

function setConnMessage(text, isError) {
    var $m = $('#impConnMessage');
  if (!text) {
    $m.hide().text('');
    return;
  }
    $m.show().text(text).toggleClass('imp-conn-err', !!isError).toggleClass('imp-conn-ok', !isError);
}

function getConnectionPayload() {
    return {
        ServerName: ($('#impConnServer').val() || '').trim(),
        UseWindowsAuthentication: isWindowsAuth(),
        UserName: ($('#impConnUser').val() || '').trim(),
        Password: $('#impConnPassword').val() || ''
    };
}

function validateForLoadDb() {
    var p = getConnectionPayload();
    if (!p.ServerName) {
        setConnMessage('Enter Server Name.', true);
        return null;
    }
    if (!p.UseWindowsAuthentication) {
        if (!p.UserName) {
            setConnMessage('User Name is required.', true);
            return null;
        }
        if (!p.Password) {
            setConnMessage('Password is required.', true);
            return null;
        }
    }
    return p;
}

function connTrim(v) {
    return String(v == null ? '' : v).trim();
}

function friendlyLoadError(message) {
    var text = connTrim(message) || 'Unable to load databases.';
    if (/login failed/i.test(text))
        return 'Login failed. Check Server Name, User Name, and Password.';
    if (/network-related|timeout|host|named pipes|actively refused/i.test(text))
        return 'Cannot reach the server. Check Server Name / IP and network.';
    if (/^error:\s*/i.test(text))
        text = text.replace(/^error:\s*/i, '').trim();
    if (/^parsererror:/i.test(text))
        return 'Server did not return a valid response. Check Web API URL and that Import Export API is running.';
    if (/^timeout:/i.test(text) || /timeout/i.test(text))
        return 'Connection timed out. Check Server Name/IP, SQL port (1433), firewall, and that Web API can reach SQL Server.';
    return text;
}

function extractApiErrorMessage(err) {
    if (!err) return '';
    var xhr = err.xhr;
    if (xhr && xhr.responseJSON) {
        var fromJson = apiMsg(xhr.responseJSON);
        if (fromJson) return fromJson;
    }
    if (xhr && xhr.responseText) {
        var raw = String(xhr.responseText).trim();
        if (raw) {
            try {
                var parsed = JSON.parse(raw);
                var msg = apiMsg(parsed);
                if (msg) return msg;
            } catch (e) { /* plain text or HTML */ }
            if (raw.indexOf('<') < 0 && raw.length <= 600) return raw;
        }
    }
    return err.message || '';
}

function installImportAuthPrefilter() {
    if (importPrefilterInstalled) return;
    importPrefilterInstalled = true;

    $.ajaxPrefilter(function (options) {
        if (!G_ImportAuthKey) return;
        var url = (options.url || '').toString();
        if (url.indexOf('ImportExport') === -1) return;
        options.headers = $.extend({}, options.headers, {
            'auth-key': normalizeAuthKeyHeaderValue(G_ImportAuthKey)
        });
    });
}

function showImportBadge(server, database) {
    var $host = $('#impConnBadgeHost');
    $host.show().html(
        '<span class="imp-conn-badge">' +
        '<span class="imp-conn-badge-label">Import target (not login company):</span> ' +
        escHtml(server) + ' / ' + escHtml(database) +
        '<button type="button" class="imp-conn-change" id="impConnChangeLink">Change</button>' +
        '</span>'
    );
    $('#impConnChangeLink').off('click').on('click', function () {
        showImportConnModal();
    });
}

function escHtml(v) {
    return String(v || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function loadImportModule() {
    if (importModuleLoaded) return Promise.resolve();
    importModuleLoaded = true;
    return import('./Import.js?v=import-allowance-cols-v1');
}

function onConnectSuccess(authKey, server, database, companyCode) {
    G_ImportAuthKey = normalizeAuthKeyHeaderValue(authKey);
    G_ImportConnectedMeta = {
        server: server || '',
        database: database || '',
        companyCode: companyCode || ''
    };
    installImportAuthPrefilter();
    if (importConnModal) importConnModal.hide();
    $('#ImportPage').show();
    showImportBadge(server, database);
    loadImportModule().then(function () {
        dispatchImportConnectionChanged(true);
    });
    if (typeof toastr !== 'undefined') {
        toastr.success('Connected. Templates and save will use: ' + (database || 'selected client database') + '.');
    }
}

function onLoadDatabases() {
    var payload = validateForLoadDb();
    if (!payload) return;

    setConnMessage('Connecting to SQL Server…', false);
    $('#impConnLoadDb').prop('disabled', true);
    if (typeof Showloader === 'function') Showloader();
    ImportExportService.GetImportDatabaseList(payload, IMPORT_CONN_API_OPTS).then(function (res) {
        if (apiStatus(res) !== 'Y') {
            setConnMessage(friendlyLoadError(apiMsg(res) || 'Unable to load databases.'), true);
            resetDatabaseList();
            return;
        }

        var list = apiDatabases(res);
        var $select = $('#impConnDatabase');
        $select.empty().append($('<option>', { value: '', text: '-- Select Database --' }));
        list.forEach(function (name) {
            $select.append($('<option>', { value: name, text: name }));
        });
        $select.prop('disabled', false);
        dbListLoaded = true;
        $('#impConnConnect').prop('disabled', true);
        setConnMessage(list.length + ' database(s) found.', false);
        $select.focus();
        try {
            if (typeof $select[0].showPicker === 'function') $select[0].showPicker();
        } catch (e) { /* ignore */ }
    }).catch(function (err) {
        setConnMessage(friendlyLoadError(extractApiErrorMessage(err)), true);
        resetDatabaseList();
    }).finally(function () {
        $('#impConnLoadDb').prop('disabled', false);
        if (typeof HideLoader === 'function') HideLoader();
    });
}

function onConnect() {
    setConnMessage('', false);
    var base = getConnectionPayload();
    if (!validateForLoadDb()) return;
    if (!dbListLoaded) {
        setConnMessage('Load databases first, then select a database.', true);
        return;
    }

    var database = ($('#impConnDatabase').val() || '').trim();
    if (!database) {
        setConnMessage('Select a Database Name.', true);
        return;
    }

    var validatePayload = Object.assign({}, base, { DatabaseName: database });
    $('#impConnConnect').prop('disabled', true);
    setConnMessage('Validating connection…', false);
    if (typeof Showloader === 'function') Showloader();

    ImportExportService.ValidateImportConnection(validatePayload, IMPORT_CONN_API_OPTS).then(function (res) {
        if (apiStatus(res) !== 'Y') {
            setConnMessage(apiMsg(res) || 'Connection failed.', true);
            return;
        }

        var currentAuthKey = sessionStorage.getItem('authKey') || '';
        if (!currentAuthKey) {
            setConnMessage('Session Auth-Key missing. Open Import from the main menu again.', true);
            return;
        }

        var erpDb = apiVal(res, 'ErpDb_Name');
        var mainDb = apiVal(res, 'MainDb_Name');
        var dmsDb = apiVal(res, 'DmsDb_Name');
        if (!erpDb || !mainDb || !dmsDb) {
            setConnMessage(apiMsg(res) || 'Could not resolve ERP / Main / DMS from FixedParameter.', true);
            return;
        }

        return ImportExportService.BuildImportAuthKey({
            CurrentAuthKey: currentAuthKey,
            ServerName: base.ServerName,
            UseWindowsAuthentication: base.UseWindowsAuthentication,
            UserName: base.UserName,
            Password: base.Password,
            DatabaseName: database,
            ErpDatabaseName: erpDb,
            MainDatabaseName: mainDb,
            DmsDatabaseName: dmsDb,
            CompanyCode: apiVal(res, 'CompanyCode')
        }, IMPORT_CONN_API_OPTS).then(function (keyRes) {
            var newKey = apiAuthKey(keyRes);
            if (apiStatus(keyRes) !== 'Y' || !newKey) {
                setConnMessage(apiMsg(keyRes) || 'Could not build connection key.', true);
                return;
            }
            onConnectSuccess(newKey, base.ServerName, erpDb, apiVal(res, 'CompanyCode'));
        }).catch(function (err) {
            setConnMessage(friendlyLoadError(extractApiErrorMessage(err) || 'Could not build connection key.'), true);
        });
    }).catch(function (err) {
        setConnMessage(friendlyLoadError(extractApiErrorMessage(err) || 'Connection failed.'), true);
    }).finally(function () {
        $('#impConnConnect').prop('disabled', !($('#impConnDatabase').val()));
        if (typeof HideLoader === 'function') HideLoader();
    });
}

function ensureImportConnModal() {
    var modalEl = document.getElementById('impConnModal');
    if (!modalEl || !window.bootstrap) return false;
    if (!importConnModal) {
        importConnModal = new bootstrap.Modal(modalEl, {
            backdrop: 'static',
            keyboard: false
        });
        modalEl.addEventListener('shown.bs.modal', function () {
            $('#impConnServer').focus();
        }, { once: false });
    }
    return true;
}

function showImportConnModal() {
    if (!ensureImportConnModal()) return;
    $('#impConnServer, #impConnUser, #impConnPassword').val('');
    resetDatabaseList();
    applyAuthFieldsState();
    setConnMessage('', false);
    importConnModal.show();
}

$(function () {
    $('#ImportPage').show();
    loadImportModule();
    resetDatabaseList();
    applyAuthFieldsState();

    $('#impConnWindowsAuth').on('change', function () {
        applyAuthFieldsState();
        resetDatabaseList();
        setConnMessage('', false);
    });

    $('#impConnServer, #impConnUser, #impConnPassword').on('input', function () {
        resetDatabaseList();
        setConnMessage('', false);
    });

    $('#impConnLoadDb').on('click', onLoadDatabases);
    $('#impConnDatabase').on('change', function () {
        $('#impConnConnect').prop('disabled', !($(this).val()));
    });

    $('#impConnConnect').on('click', onConnect);
    $('#impConnClose').on('click', function () {
        if (importConnModal) importConnModal.hide();
    });

    $(document).on('click', '#btnImportOthersClient', function () {
        showImportConnModal();
    });
});

window.BizsolImportConnection = {
    isActive: function () { return !!G_ImportAuthKey; },
    getAuthKey: function () { return G_ImportAuthKey; },
    getMeta: function () { return Object.assign({}, G_ImportConnectedMeta); }
};