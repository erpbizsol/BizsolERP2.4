import { MaintenanceRequestService } from '../../Bizsol.WebERP.UI.Shared/js/JSServices/MaintenanceRequestService.js';
import { MaintenanceScheduleMasterService } from '../../Bizsol.WebERP.UI.Shared/js/JSServices/MaintenanceScheduleMasterService.js';
import { initializeObjectlistControl } from '../../Bizsol.WebERP.UI.Shared/js/Pages/CustomControl/_ObjectListControlPage.js';
import { BizSolHelperFunction } from '../../Bizsol.WebERP.UI.Shared/js/HelperFunction.js';
import { MenuService } from '../../Bizsol.WebERP.UI.Shared/js/JSServices/MenuServices.js';
import { BranchDetailsFunction } from '../../Bizsol.WebERP.UI.Shared/js/BranchdetailsFunction.js?v=branch-fn-v11';

/* ================= Data kept on the page ================= */

const page = {
    rights: { New: false, Edit: false, Delete: false, View: false },
    machines: [],
    employees: [],
    actions: [],
    stores: [],
    vendors: [],
    dispositions: [],
    items: [],
    itemsLoading: null,

    schedules: [],
    openRequests: [],
    closedRequests: [],

    requestCode: 0,
    scheduleCode: 0,
    maintenanceType: 0,
    priority: '',
    periods: [],
    checklist: [],

    detail: null,
    pager: {}
};

const EDIT_ICON = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>';
const DELETE_ICON = '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M4 7h16M9 7V5h6v2M7 7l1 13h8l1-13M10 11v6M14 11v6"/></svg>';

// Used only while the DispositionList mode in SQL returns no rows.
const DEFAULT_DISPOSITIONS = ['Sent out for repair', 'Scrap', 'Warranty return', 'External calibration', 'Other'];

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

function selectedText(id) {
    const select = el(id);
    return select.value ? select.options[select.selectedIndex].text : '';
}

function isBreakdown(requestType) {
    return String(requestType || '').toLowerCase().includes('breakdown');
}

function isSentOut(item) {
    return !!item.SentDate || String(item.Action || '').toLowerCase().includes('repair');
}

function employeeName(code) {
    const employee = page.employees.find(function (row) { return row.Code == code; });
    return employee ? employee.Desp : '';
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

// Shows the message returned by SQL. Returns true when the save worked.
function saveSucceeded(response) {
    if (response.Status === 'Y') {
        toastr.success(response.Msg);
        return true;
    }
    toastr.error(response.Msg);
    return false;
}

/* ================= Dates ================= */

function pad(n) { return String(n).padStart(2, '0'); }

function isoDate(date) {
    return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
}

function nowDateTime() {
    const now = new Date();
    return isoDate(now) + 'T' + pad(now.getHours()) + ':' + pad(now.getMinutes());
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

function getDate(id) {
    return val(id + 'Native') || null;
}

function openPicker(input) {
    try { input.showPicker(); } catch (error) { input.focus(); }
}

function bindDateTime(id) {
    const native = el(id + 'Native');
    native.closest('.mr-date').addEventListener('click', function (event) {
        event.preventDefault();
        openPicker(native);
    });
    native.addEventListener('change', function () { setDate(id, native.value); });
}

/* ================= Dropdowns ================= */

// Converts SQL rows into [{ value, text }].
function toOptions(rows, valueField, textField) {
    return (rows || []).map(function (row) {
        const value = row[valueField || 'Code'] ?? row.code ?? row.Desp ?? row.Value ?? '';
        const text = row[textField || 'Desp'] ?? row.Value ?? row.Code ?? '';
        return { value: String(value).trim(), text: text };
    });
}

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

// Selects a saved value, adding it when the list does not contain it.
function selectValue(id, value) {
    const select = el(id);
    const text = value ? String(value).trim() : '';
    if (text && !Array.from(select.options).some(function (o) { return o.value === text; })) {
        select.add(new Option(text, text));
    }
    select.value = text;
}

// Fills a filter with the distinct values found in the grid rows.
function fillFilter(id, rows, valueField, textField) {
    const seen = {};
    const unique = rows.filter(function (row) {
        const value = String(row[valueField] || '').trim();
        if (!value || seen[value]) return false;
        seen[value] = true;
        return true;
    });
    fillSelect(id, toOptions(unique, valueField, textField || valueField));
}

function matchesFilter(id, value) {
    return !val(id) || val(id) === String(value).trim();
}

/* ================= Shared grid pager ================= */

function showGrid(tableId, rows, rowHtml, emptyText) {
    const pager = page.pager[tableId] || (page.pager[tableId] = { page: 1, size: int(getBizsolPerPageConfig().value) || 10 });
    const lastPage = Math.max(1, Math.ceil(rows.length / pager.size));
    pager.page = Math.min(Math.max(pager.page, 1), lastPage);
    const start = (pager.page - 1) * pager.size;
    const visible = rows.slice(start, start + pager.size);

    el(tableId + 'Body').innerHTML = visible.length
        ? visible.map(rowHtml).join('')
        : '<tr><td colspan="' + el(tableId).tHead.rows[0].cells.length + '">' + emptyText + '</td></tr>';

    function button(target, label, disabled) {
        return '<button type="button" class="mr-pager-btn" data-page="' + target + '"' + (disabled ? ' disabled' : '') + '>' + label + '</button>';
    }
    const host = el('paginator-' + tableId);
    host.innerHTML = '<div class="mr-pager-bar">'
        + '<div class="page-size-select"><label>Rows per page</label><select class="pageSize mr-pager-size">'
        + buildPageSizeOptionsHtml(getBizsolPerPageConfig().options, pager.size) + '</select></div>'
        + '<div class="mr-pager-nav">'
        + button(1, '&laquo;', pager.page === 1)
        + button(pager.page - 1, '&lsaquo;', pager.page === 1)
        + '<span class="page-info mr-pager-info">' + (rows.length ? start + 1 : 0) + ' – ' + (start + visible.length) + ' of ' + rows.length + '</span>'
        + button(pager.page + 1, '&rsaquo;', pager.page === lastPage)
        + button(lastPage, '&raquo;', pager.page === lastPage)
        + '</div></div>';
    host.onchange = function (event) {
        pager.size = int(event.target.value);
        pager.page = 1;
        showGrid(tableId, rows, rowHtml, emptyText);
    };
    host.onclick = function (event) {
        if (!event.target.dataset.page) return;
        pager.page = int(event.target.dataset.page);
        showGrid(tableId, rows, rowHtml, emptyText);
    };
}

function bindFilters(tableId, ids, render) {
    ids.forEach(function (id) {
        on(id, 'change', function () {
            if (page.pager[tableId]) page.pager[tableId].page = 1;
            render();
        });
    });
}

function setBadge(id, count) {
    setText(id, count);
    el(id).hidden = count === 0;
}

function priorityHtml(priority) {
    return '<span class="mr-pri is-' + esc(String(priority || '').toLowerCase()) + '"><i></i>' + esc(priority) + '</span>';
}

function statusHtml(status) {
    return '<span class="mr-status-pill is-' + esc(String(status || '').toLowerCase()) + '">' + esc(status) + '</span>';
}

/* ================= Rights and tabs ================= */

async function hasRight(option) {
    const moduleName = new URLSearchParams(location.search).get('ModuleDesp') || 'Maintenance Request';
    const response = await MenuService.CheckModuleOptionRight(moduleName, option, 'N', BizSolHelperFunction.getFinancialYear());
    return !response || response.CheckModuleOptionRight !== 'N';
}

async function loadRights() {
    const rights = page.rights;
    rights.New = await hasRight('New') && await BranchDetailsFunction.AllowNew();
    rights.Edit = await hasRight('Edit') && await BranchDetailsFunction.AllowEdit();
    rights.Delete = await hasRight('Delete') && await BranchDetailsFunction.AllowDelete();
    rights.View = await hasRight('View');

    const canBrowse = rights.View || rights.New || rights.Edit || rights.Delete;
    if (!canBrowse) {
        showTab('');
        toastr.error('You do not have rights for this module.');
    }
    return canBrowse;
}

function applyRightsToTabs() {
    const rights = page.rights;
    const allowed = {
        schedule: true,
        request: rights.New || rights.Edit,
        open: true,
        closedClosure: rights.View || rights.Edit
    };
    let number = 0;
    document.querySelectorAll('.mr-tab').forEach(function (tab) {
        tab.hidden = !allowed[tab.dataset.tab];
        if (!tab.hidden) tab.querySelector('.mr-tab-no').textContent = ++number;
    });
}

function canClose() {
    return page.rights.New && page.rights.Edit && page.rights.Delete;
}

function showTab(name) {
    document.querySelectorAll('.mr-tab').forEach(function (tab) {
        tab.classList.toggle('is-active', tab.dataset.tab === name);
        tab.setAttribute('aria-selected', tab.dataset.tab === name);
    });
    document.querySelectorAll('.mr-panel').forEach(function (panel) {
        panel.classList.toggle('is-hidden', panel.dataset.panel !== name);
    });
    markPlaceholders();
    el('mrModule').scrollIntoView();
}

function openTab(name) {
    showTab(name);
    if (name === 'schedule') withLoader(loadSchedules);
    if (name === 'request') newRequest();
    if (name === 'open') withLoader(loadOpenRequests);
    if (name === 'closedClosure') withLoader(loadClosedRequests);
}

/* ================= Upcoming Schedule ================= */

function asList(response) {
    if (Array.isArray(response)) return response;
    if (response && Array.isArray(response.data)) return response.data;
    if (response && Array.isArray(response.$values)) return response.$values;
    return [];
}

function rowText(row, names) {
    for (let i = 0; i < names.length; i++) {
        const value = row && row[names[i]];
        if (value != null && String(value).trim() !== '') return String(value).trim();
    }
    return '';
}

function requestIsRaised(row) {
    return rowText(row, ['RequestRaised', 'requestRaised']).toUpperCase() === 'Y';
}

function linkedRequest(row) {
    const code = int(rowText(row, ['MaintenanceRequestMaster_Code', 'maintenanceRequestMaster_Code', 'RequestCode', 'requestCode']));
    const match = code > 0
        ? page.openRequests.concat(page.closedRequests).find(function (item) { return int(item.Code) === code; })
        : null;
    return {
        code: code,
        no: (match && match.RequestNo) || rowText(row, ['RequestNo', 'requestNo']) || '',
        status: (match && match.Status) || rowText(row, ['RequestStatus', 'requestStatus']) || 'Open'
    };
}

async function loadSchedules() {
    page.schedules = asList(await MaintenanceRequestService.GetUpcomingScheduleLocate(0));
    fillFilter('ddlScheduleMachine', page.schedules, 'MachineMaster_Code', 'Machine');
    fillFilter('ddlScheduleType', page.schedules, 'Plan');
    fillFilter('ddlSchedulePriority', page.schedules, 'Priority');

    const total = page.schedules.length;
    const overdue = page.schedules.filter(function (row) { return row.DueDays < 0; }).length;
    setText('mrKpiOverdue', overdue);
    setText('mrKpiWeek', page.schedules.filter(function (row) { return row.DueDays >= 0 && row.DueDays <= 7; }).length);
    setText('mrKpiUpcoming', page.schedules.filter(function (row) { return row.DueDays >= 0 && row.DueDays <= 30; }).length);
    setText('mrKpiCompliance', (total ? Math.round((total - overdue) * 100 / total) : 0) + '%');
    setBadge('mrScheduleBadge', total);
    renderSchedules();
}

function renderSchedules() {
    const windowValue = val('ddlScheduleWindow');
    const limit = { '30': 30, '60': 60, '90': 90 }[windowValue];
    const rows = page.schedules.filter(function (row) {
        const dueDays = Number(row.DueDays);
        if (windowValue === 'overdue' && !(dueDays < 0)) return false;
        if (limit !== undefined && dueDays > limit) return false;
        return matchesFilter('ddlScheduleMachine', row.MachineMaster_Code)
            && matchesFilter('ddlScheduleType', row.Plan)
            && matchesFilter('ddlSchedulePriority', row.Priority);
    });
    showGrid('tblUpcoming', rows, scheduleRowHtml, 'No schedules found.');
}

function scheduleRowHtml(row) {
    const days = row.DueDays;
    const tone = days < 0 ? 'is-over' : days <= 7 ? 'is-soon' : 'is-ok';
    const due = days < 0 ? -days + 'd overdue' : days === 0 ? 'Due today' : 'In ' + days + ' days';
    const width = days < 0 ? 100 : Math.max(12, 100 - days * 2);
    const request = linkedRequest(row);
    let action = '—';
    if (requestIsRaised(row)) {
        action = '<div class="mr-schedule-raised-wrap">'
            + '<span class="mr-raised">✓ Raised</span>'
            + '<div class="mr-schedule-raised-actions">'
            + iconButton('Edit', page.rights.Edit)
            + iconButton('Delete', page.rights.Delete)
            + '</div></div>';
    } else if (page.rights.New) {
        action = '<button type="button" class="mr-raise" data-index="' + page.schedules.indexOf(row) + '">Raise Request</button>';
    }
    return '<tr data-code="' + request.code + '" data-no="' + esc(request.no) + '" data-status="' + esc(request.status) + '" data-index="' + page.schedules.indexOf(row) + '">'
        + '<td class="col-machine"><span class="mr-machine-name">' + esc(row.Machine) + '</span></td>'
        + '<td class="col-plan">' + esc(row.Plan) + '</td>'
        + '<td class="col-period">' + esc(row.PeriodOccurrence) + '</td>'
        + '<td class="col-last">' + esc(row.LastDone) + '</td>'
        + '<td class="col-next">' + esc(row.NextDue) + '</td>'
        + '<td class="col-due-in"><div class="mr-due-cell"><span class="mr-due ' + tone + '">' + due + '</span>'
        + '<span class="mr-due-track"><i class="' + tone + '" style="width:' + width + '%"></i></span></div></td>'
        + '<td class="col-priority">' + priorityHtml(row.Priority) + '</td>'
        + '<td class="col-schedule-action bizsol-action-cell">' + action + '</td>'
        + '</tr>';
}

/* ================= Open and Closed request lists ================= */

async function loadOpenRequests() {
    const open = await MaintenanceRequestService.GetMaintenanceRequestList('OpenRequestList');
    page.openRequests = open;
    const today = isoDate(new Date());
    function count(test) { return open.filter(test).length; }
    function breakdown(row) { return isBreakdown(row.RequestType); }

    setText('mrOpenKpiTotal', open.length);
    setText('mrOpenKpiBreakdown', count(breakdown));
    setText('mrOpenKpiAwaiting', count(function (row) { return row.Status !== 'Completed'; }));
    setText('mrOpenKpiLate', count(function (row) { return row.TargetCompletion && row.TargetCompletion.slice(0, 10) < today; }));
    setBadge('mrOpenBadge', open.length);

    fillFilter('ddlOpenStatus', open, 'Status');
    fillFilter('ddlOpenType', open, 'RequestType');
    fillFilter('ddlOpenPriority', open, 'Priority');
    fillFilter('ddlOpenMachine', open, 'MachineMaster_Code', 'Machine');
    renderOpenRequests();
}

async function loadClosedRequests() {
    const closed = await MaintenanceRequestService.GetMaintenanceRequestList('ClosureItemList');
    page.closedRequests = closed;
    const today = isoDate(new Date());
    function count(test) { return closed.filter(test).length; }
    function breakdown(row) { return isBreakdown(row.RequestType); }

    setText('mrClosedKpiTotal', closed.length);
    setText('mrClosedKpiBreakdown', count(breakdown));
    setText('mrClosedKpiScheduled', count(function (row) { return !breakdown(row); }));
    setText('mrClosedKpiMonth', count(function (row) { return String(row.RequestDate).slice(0, 7) === today.slice(0, 7); }));
    setBadge('mrClosedClosureBadge', closed.length);

    fillFilter('ddlClosedType', closed, 'RequestType');
    fillFilter('ddlClosedPriority', closed, 'Priority');
    fillFilter('ddlClosedMachine', closed, 'MachineMaster_Code', 'Machine');
    renderClosedRequests();
}

async function loadRequests() {
    await Promise.all([loadOpenRequests(), loadClosedRequests()]);
    if (page.schedules.length) renderSchedules();
}

function renderOpenRequests() {
    const rows = page.openRequests.filter(function (row) {
        return matchesFilter('ddlOpenStatus', row.Status)
            && matchesFilter('ddlOpenType', row.RequestType)
            && matchesFilter('ddlOpenPriority', row.Priority)
            && matchesFilter('ddlOpenMachine', row.MachineMaster_Code);
    });
    showGrid('tblOpenRequests', rows, function (row) { return requestRowHtml(row, openActionHtml(row)); }, 'No open requests.');
}

function renderClosedRequests() {
    const rows = page.closedRequests.filter(function (row) {
        return matchesFilter('ddlClosedType', row.RequestType)
            && matchesFilter('ddlClosedPriority', row.Priority)
            && matchesFilter('ddlClosedMachine', row.MachineMaster_Code);
    });
    showGrid('tblClosedClosure', rows, function (row) { return requestRowHtml(row, closedActionHtml(row)); }, 'No closed requests.');
}

// Shows the date with the time underneath it.
function dateHtml(value) {
    const parts = showDate(value).split(' ');
    return esc(parts[0]) + '<span class="mr-cell-sub">' + esc(parts[1]) + '</span>';
}

function requestRowHtml(row, actionHtml) {
    const typeTone = isBreakdown(row.RequestType) ? 'is-breakdown' : 'is-scheduled';
    return '<tr data-code="' + row.Code + '" data-no="' + esc(row.RequestNo) + '" data-status="' + esc(row.Status) + '">'
        + '<td class="col-open-req">' + esc(row.RequestNo) + '</td>'
        + '<td class="col-open-text"><strong>' + esc(row.Machine) + '</strong><span class="mr-cell-sub">' + esc(row.MachineName) + '</span></td>'
        + '<td><span class="mr-req-type ' + typeTone + '">' + esc(row.RequestType) + '</span></td>'
        + '<td class="col-open-text col-open-problem"><span title="' + esc(row.ProblemSymptom) + '">' + esc(row.ProblemSymptom) + '</span></td>'
        + '<td>' + dateHtml(row.RequestDate) + '</td>'
        + '<td class="col-open-text">' + esc(employeeName(row.AssignTo)) + '</td>'
        + '<td>' + priorityHtml(row.Priority) + '</td>'
        + '<td>' + statusHtml(row.Status) + '</td>'
        + '<td>' + dateHtml(row.TargetCompletion) + '</td>'
        + '<td class="col-open-action"><div class="mr-row-actions">' + actionHtml + '</div></td>'
        + '</tr>';
}

function iconButton(action, allowed) {
    if (!allowed) return '';
    const isDelete = action === 'Delete';
    return '<button type="button" class="mr-icon-btn' + (isDelete ? ' is-delete' : '') + '" data-action="' + action + '" title="' + (isDelete ? 'Delete' : 'Edit') + '">'
        + (isDelete ? DELETE_ICON : EDIT_ICON) + '</button>';
}

function openActionHtml(row) {
    const closeButton = canClose()
        ? '<button type="button" class="mr-open-close" data-action="Close">Close →</button>'
        : '';
    if (String(row.Status || '').trim().toLowerCase() !== 'completed') {
        return closeButton;
    }
    return closeButton + iconButton('Edit', page.rights.Edit) + iconButton('Delete', page.rights.Delete);
}

function closedActionHtml(row) {
    const viewButton = page.rights.Edit ? '<button type="button" class="mr-closed-view" data-action="Costing">View Costing</button>' : '';
    if (String(row.Status || '').trim().toLowerCase() === 'pending') {
        return viewButton;
    }
    const editAction = row.Status === 'Costed' ? 'Costing' : 'Close';
    return viewButton + iconButton(editAction, page.rights.Edit) + iconButton('Delete', page.rights.Delete);
}

function onRequestAction(event) {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const row = button.closest('tr').dataset;
    const action = button.dataset.action;
    if (!int(row.code)) {
        toastr.warning('The raised maintenance request could not be found.');
        return;
    }

    if (action === 'Delete') {
        const status = button.closest('tr').dataset.status;
        const mode = status === 'Costed' ? 'DELETECOST' : status === 'Completed' ? 'DELETECLOSURE' : 'DELETEREQUEST';
        const ask = {
            DELETECOST: 'Delete costing for ' + row.no + '?',
            DELETECLOSURE: 'Delete closure for ' + row.no + '?',
            DELETEREQUEST: 'Delete maintenance request ' + row.no + '?'
        }[mode];
        if (!confirm(ask)) return;
        withLoader(async function () {
            if (!saveSucceeded(await MaintenanceRequestService.DeleteMaintenanceRequest(row.code, mode))) return;
            await Promise.all([loadSchedules(), loadRequests()]);
        });
        return;
    }

    withLoader(async function () {
        await loadItems();
        const detail = await MaintenanceRequestService.LocateMaintenanceRequest(row.no, row.code);
        if (!detail.Master || !detail.Master[0]) {
            toastr.error('Maintenance request not found.');
            return;
        }
        detail.Master = detail.Master[0];
        detail.CheckLists = detail.CheckLists || [];
        detail.ItemLists = (detail.ItemLists || []).map(function (item) { return Object.assign({}, item, findItem(item.ItemMaster_Code)); });
        page.detail = detail;
        const status = detail.Master.ClosureStatus || row.status || 'Open';
        if (action === 'Edit') {
            if (status === 'Costed') openCosting(detail);
            else if (status === 'Completed') openClosure(detail);
            else await editRequest(detail);
        }
        if (action === 'Close') openClosure(detail);
        if (action === 'Costing') openCosting(detail);
    });
}

function machineName(code) {
    const machine = page.machines.find(function (row) { return row.Code == code; });
    return machine ? machine.Desp || machine.MachineNo : '';
}

/* ================= Item picker and editable item grids ================= */

// Item codes come from the schedule item list; unit and stock come from the maintenance item list.
function loadItems() {
    if (!page.itemsLoading) {
        page.itemsLoading = Promise.all([
            MaintenanceScheduleMasterService.GetItemMasterList(),
            MaintenanceRequestService.GetItemMasterList()
        ]).then(function (results) {
            const stockByItem = {};
            results[1].forEach(function (row) { stockByItem[row.ItemCode + '|' + row.ItemName] = row; });
            page.items = results[0].map(function (row) {
                const stock = stockByItem[row.ItemCode + '|' + row.ItemName] || {};
                return {
                    ItemCode: row.ItemCode,
                    ItemName: row.ItemName,
                    UOM: stock.UOM || '',
                    Stock: stock['Stock Qty'] || 0,
                    ItemMaster_Code: row.Code
                };
            });
        }).catch(function (error) {
            page.itemsLoading = null;
            throw error;
        });
    }
    return page.itemsLoading;
}

function findItem(code) {
    return page.items.find(function (item) { return item.ItemMaster_Code == code; }) || {};
}

let pickerTarget = null;

function openItemPicker(grid, index, field, search) {
    withLoader(async function () {
        await loadItems();
        pickerTarget = { grid: grid, index: index };
        initializeObjectlistControl({
            ModalId: 'MaintenanceRequestItemObjectListModal',
            ModalTitle: 'Select Item',
            ClientOrderProjectData: page.items,
            NoOfHideColumn: 1,
            searchvalue: search.replace(/^\.+$/, '.'),
            DefaultColumnfilter: field,
            MultiSelect: index === grid.rows.length - 1,
            CallBackFunctionName_btnDone: 'onMaintenanceItemSelected'
        });
    });
}

window.onMaintenanceItemSelected = function (selected) {
    const grid = pickerTarget.grid;
    selected.forEach(function (item, i) {
        const index = pickerTarget.index + i;
        grid.rows[index] = Object.assign(i === 0 ? grid.rows[index] : grid.newRow(), item);
    });
    renderItems(grid);
};

function inputCell(item, field, cssClass, extra) {
    return '<input type="text" class="mr-spare-field ' + (cssClass || '') + '" data-field="' + field + '" value="' + esc(item[field]) + '" autocomplete="off" ' + (extra || '') + '>';
}

function itemCell(item, field, cssClass) {
    return inputCell(item, field, cssClass, 'data-picker="1" placeholder="Type .. and press Enter"');
}

function selectCell(item, field, options, placeholder, cssClass) {
    return '<select class="mr-spare-field ' + (cssClass || '') + '" data-field="' + field + '">' + optionsHtml(options, placeholder, item[field]) + '</select>';
}

function dateCell(item, field, kind) {
    const date = (item[field] || '').slice(0, 10);
    return '<div class="mr-date-inline mr-date-inline-pick mr-date-inline-fullpick">'
        + '<input type="text" class="mr-spare-field mr-sent-' + kind + '-text" value="' + showDate(date) + '" readonly>'
        + '<i class="fa-regular fa-calendar mr-date-inline-icon"></i>'
        + '<input type="date" class="mr-sent-' + kind + '-native" data-field="' + field + '" value="' + date + '"></div>';
}

function renderItems(grid) {
    if (!grid.rows.length) grid.rows.push(grid.newRow());
    el(grid.body).innerHTML = grid.rows.map(function (item, index) {
        return '<tr data-index="' + index + '"><td class="col-no">' + (index + 1) + '</td>' + grid.cells(item)
            + '<td class="col-del bizsol-action-cell"><div class="mr-row-actions">'
            + (grid.showEdit === false ? '' : '<button type="button" class="mr-icon-btn mr-spare-edit" title="Edit">' + EDIT_ICON + '</button>')
            + '<button type="button" class="mr-spare-delete" title="Delete">' + DELETE_ICON + '</button>'
            + '</div></td></tr>';
    }).join('');
}

function bindItemGrid(grid, addButtonId) {
    const body = el(grid.body);
    function rowIndex(event) { return int(event.target.closest('tr').dataset.index); }

    on(addButtonId, 'click', function () {
        grid.rows.push(grid.newRow());
        renderItems(grid);
    });
    body.addEventListener('click', function (event) {
        if (event.target.closest('.mr-spare-delete')) {
            grid.rows.splice(rowIndex(event), 1);
            renderItems(grid);
        } else if (event.target.closest('.mr-spare-edit')) {
            const field = event.target.closest('tr').querySelector('.mr-spare-field:not([readonly])');
            if (field) field.focus();
        } else if (event.target.type === 'date') {
            openPicker(event.target);
        }
    });
    body.addEventListener('input', function (event) {
        const input = event.target;
        const item = grid.rows[rowIndex(event)];
        if (input.dataset.number) input.value = input.value.replace(/\D/g, '');
        if (input.dataset.picker) item.ItemMaster_Code = 0;
        item[input.dataset.field] = input.value;
        if (input.type === 'date') input.parentElement.querySelector('input').value = showDate(input.value);
    });
    body.addEventListener('keydown', function (event) {
        const input = event.target;
        if (event.key !== 'Enter' || !input.dataset.picker) return;
        event.preventDefault();
        openItemPicker(grid, rowIndex(event), input.dataset.field, input.value.trim() || '.');
    });
}

const NUMBER = 'data-number="1" inputmode="numeric" maxlength="9"';

const sparesGrid = {
    body: 'tblSparesBody',
    showEdit: false,
    rows: [],
    newRow: function () { return {}; },
    cells: function (item) {
        return '<td class="col-code">' + itemCell(item, 'ItemCode', 'mr-spare-code') + '</td>'
            + '<td class="col-name">' + itemCell(item, 'ItemName', 'mr-spare-name') + '</td>'
            + '<td class="col-qty">' + inputCell(item, 'Qty', 'mr-spare-qty', NUMBER) + '</td>'
            + '<td class="col-action">' + selectCell(item, 'Action', page.actions, 'Select Action', 'mr-spare-action') + '</td>';
    }
};

const usedGrid = {
    body: 'tblItemsBody',
    showEdit: false,
    rows: [],
    newRow: function () { return {}; },
    cells: function (item) {
        return '<td>' + itemCell(item, 'ItemCode', 'mr-item-code') + '</td>'
            + '<td>' + itemCell(item, 'ItemName', 'mr-item-name') + '</td>'
            + '<td>' + selectCell(item, 'GodownMaster_Code', page.stores, '— Select store —', 'mr-item-store') + '</td>'
            + '<td><input type="text" class="mr-spare-field mr-item-stock" value="' + esc(item.Stock) + '" readonly></td>'
            + '<td class="col-qty-used">' + inputCell(item, 'QtyUsed', 'mr-item-qty', NUMBER) + '</td>'
            + '<td><input type="text" class="mr-spare-field" value="' + esc(item.UOM) + '" readonly></td>';
    }
};

const sentOutGrid = {
    body: 'tblSentOutBody',
    showEdit: false,
    rows: [],
    newRow: function () { return { SentDate: isoDate(new Date()), ExpectedReturn: isoDate(new Date()), Returnable: 'Yes' }; },
    cells: function (item) {
        const yesNo = [{ value: 'Yes', text: 'Yes' }, { value: 'No', text: 'No' }];
        return '<td>' + itemCell(item, 'ItemName', 'mr-sent-part') + '</td>'
            + '<td>' + inputCell(item, 'SeriaTagNo', '', NUMBER) + '</td>'
            + '<td>' + selectCell(item, 'Disposition', page.dispositions, '— Select disposition —', 'mr-sent-disposition') + '</td>'
            + '<td>' + selectCell(item, 'AccountMaster_Code', page.vendors, '— Select vendor —', 'mr-sent-vendor') + '</td>'
            + '<td>' + inputCell(item, 'GatePassDcNo') + '</td>'
            + '<td class="mr-sent-date-cell">' + dateCell(item, 'SentDate', 'date') + '</td>'
            + '<td class="mr-sent-return-cell">' + dateCell(item, 'ExpectedReturn', 'return') + '</td>'
            + '<td>' + selectCell(item, 'Returnable', yesNo, '—', 'mr-sent-returnable') + '</td>';
    }
};

// Builds the item rows for saving. Returns null if a typed item was not picked from the list.
function itemsForSave(rows) {
    const missing = rows.find(function (item) { return !item.ItemMaster_Code && (item.ItemCode || item.ItemName || int(item.Qty) || int(item.QtyUsed)); });
    if (missing) {
        toastr.warning('Please select "' + (missing.ItemCode || missing.ItemName || 'item') + '" from the item list.');
        return null;
    }
    return rows.map(function (item) {
        return {
            Code: int(item.Code),
            ItemMaster_Code: int(item.ItemMaster_Code),
            Qty: int(item.Qty),
            QtyUsed: int(item.QtyUsed),
            GodownMaster_Code: String(item.GodownMaster_Code || ''),
            SeriaTagNo: int(item.SeriaTagNo),
            Disposition: item.Disposition || '',
            AccountMaster_Code: String(item.AccountMaster_Code || ''),
            GatePassDcNo: item.GatePassDcNo || '',
            SentDate: item.SentDate || null,
            ExpectedReturn: item.ExpectedReturn || null,
            Returnable: item.Returnable || '',
            Action: item.Action || '',
            Rate: num(item.Rate),
            Amount: num(item.Amount)
        };
    });
}

/* ================= Maintenance Request form ================= */

function showSections() {
    const type = val('ddlRequestType');
    const machine = val('ddlMachine');
    const breakdown = isBreakdown(type);
    const period = selectedText('ddlPeriod');
    markPlaceholders();
    el('mrSectionMachine').classList.toggle('is-open', !!type);
    el('mrSectionBreakdown').classList.toggle('is-open', !!machine && breakdown);
    el('mrSectionPlan').classList.toggle('is-open', !!machine && !breakdown);
    el('mrSectionDetails').classList.toggle('is-open', !!machine && (breakdown || !!period));

    const found = page.machines.find(function (row) { return row.Code == machine; });
    setVal('txtLocation', found ? found.Location : '');
    document.querySelector('#mrSectionDetails .mr-match').hidden = breakdown;
    const typeButton = document.querySelector('#mrPlanTypes .is-active');
    setText('mrMatchTitle', (typeButton ? typeButton.textContent : '') + ' plan matched · ' + selectedText('ddlMachine'));
    setText('mrMatchText', period + ' · checklist and planned spares for this period');
}

function chooseButton(hostId, value) {
    document.querySelectorAll('#' + hostId + ' button').forEach(function (button) {
        button.classList.toggle('is-active', button.dataset.value == value);
    });
}

function setPriority(priority) {
    page.priority = priority || '';
    chooseButton('mrPriority', page.priority);
}

async function setMaintenanceType(code) {
    page.maintenanceType = int(code);
    chooseButton('mrPlanTypes', page.maintenanceType);
    page.periods = page.maintenanceType
        ? await MaintenanceRequestService.GetPeriodicityList(val('ddlMachine'), page.maintenanceType)
        : [];
    setVal('ddlPeriod', '');
    fillSelect('ddlPeriod', toOptions(page.periods, 'MaintenanceScheduleTransaction_Code', 'PeriodOccurrence'));
    el('ddlPeriod').disabled = !page.maintenanceType;
    showSections();
}

function renderChecklist() {
    const options = Array.from(el('ddlChecklist').options);
    el('mrChips').innerHTML = page.checklist.map(function (code) {
        const option = options.find(function (o) { return o.value == code; });
        return '<span class="mr-chip">' + esc(option ? option.text : code)
            + ' <button type="button" class="mr-chip-remove" data-code="' + code + '">&times;</button></span>';
    }).join('');
    el('mrChips').hidden = !page.checklist.length;
}

function addChecklist(code) {
    if (code && !page.checklist.includes(int(code))) page.checklist.push(int(code));
    renderChecklist();
}

// Copies the checklist and spares of the chosen schedule period into the form.
async function fillFromSchedule() {
    showSections();
    const period = page.periods.find(function (row) { return row.MaintenanceScheduleTransaction_Code == val('ddlPeriod'); });
    if (!period) return;
    page.scheduleCode = period.MaintenanceScheduleMaster_Code;
    await loadItems();
    const schedule = await MaintenanceScheduleMasterService.GetMaintenanceScheduleMasterByCode(page.scheduleCode);
    function samePeriod(row) { return row.MaintenanceScheduleTransaction_Code == period.MaintenanceScheduleTransaction_Code; }
    page.checklist = [];
    renderChecklist();
    (schedule.CheckLists || []).filter(samePeriod).forEach(function (row) { addChecklist(row.MaintenanceCheckListMaster_Code); });
    sparesGrid.rows = (schedule.Items || []).filter(samePeriod).map(function (row) { return Object.assign({}, row); });
    renderItems(sparesGrid);
}

function clearRequest() {
    document.querySelectorAll('#panelRequest input, #panelRequest select, #panelRequest textarea').forEach(function (field) { field.value = ''; });
    page.requestCode = 0;
    page.scheduleCode = 0;
    page.checklist = [];
    sparesGrid.rows = [];
    setMaintenanceType(0);
    setPriority('');
    renderChecklist();
    renderItems(sparesGrid);
    setDate('txtRequestDate', nowDateTime());
    setDate('txtTargetOn', nowDateTime());
    const users = JSON.parse(sessionStorage.getItem('UserDetails') || '[]');
    setVal('txtReportedBy', users.length ? users[0].UserID : '');
    document.querySelector('.mr-status').textContent = 'OPEN';
    el('btnSubmit').hidden = !page.rights.New;
}

async function loadNextRequestNo() {
    const rows = await MaintenanceRequestService.GetNextRequestNo();
    if (!page.requestCode) setVal('txtRequestNo', rows[0].RequestNo);
}

function newRequest() {
    clearRequest();
    showTab('request');
    loadNextRequestNo();
}

function raiseFromSchedule(row) {
    newRequest();
    const scheduleType = Array.from(el('ddlRequestType').options).find(function (o) { return /schedule/i.test(o.value); });
    setVal('ddlRequestType', scheduleType ? scheduleType.value : '');
    setVal('ddlMachine', row.MachineMaster_Code);
    setPriority(row.Priority);
    page.scheduleCode = row.MaintenanceScheduleMaster_Code;
    withLoader(async function () {
        await setMaintenanceType(row.MaintenanceTypeMaster_Code);
        setVal('ddlPeriod', row.MaintenanceScheduleTransaction_Code);
        await fillFromSchedule();
    });
}

async function editRequest(detail) {
    const m = detail.Master;
    clearRequest();
    page.requestCode = m.Code;
    page.scheduleCode = m.MaintenanceScheduleMaster_Code;
    setVal('txtRequestNo', m.RequestNo);
    setDate('txtRequestDate', m.RequestDate);
    selectValue('ddlRequestType', m.RequestType);
    setVal('ddlMachine', m.MachineMaster_Code);
    if (m.MaintenanceTypeMaster_Code) {
        await setMaintenanceType(m.MaintenanceTypeMaster_Code);
        const period = page.periods.find(function (row) { return row.PeriodOccurrence === m.PeriodOccurrence; });
        selectValue('ddlPeriod', period ? period.MaintenanceScheduleTransaction_Code : m.PeriodOccurrence);
    }
    selectValue('ddlFailureCategory', m.FailureCategory);
    setDate('txtBreakdownAt', m.BreakdownOccurredDate);
    selectValue('ddlLineStopped', m.ProductionLineStopped);
    selectValue('ddlSeverity', m.Severity);
    setVal('txtImmediateAction', m.ImmediateTemporaryAction);
    setVal('txtOperationalImpact', m.OperationalImpact);
    setVal('ddlDetailDepartment', m.DepartmentMaster_Code || '');
    setDate('txtNotedOn', m.Breakdown);
    setPriority(m.Priority);
    selectValue('ddlMachineStatus', m.MachineStatus);
    setVal('txtDowntime', m.EsMachineStatusDowntime || '');
    setVal('txtProblem', m.ProblemSymptom);
    setVal('ddlAssignTo', m.AssignTo || '');
    setVal('txtMaintenanceTeam', m.MaintenanceTeam);
    setDate('txtTargetOn', m.TargetCompletion);
    setVal('txtAssignDowntime', m.EsTargetDowntime || '');
    detail.CheckLists.forEach(function (row) { addChecklist(row.MaintenanceCheckListMaster_Code); });
    sparesGrid.rows = detail.ItemLists;
    renderItems(sparesGrid);
    document.querySelector('.mr-status').textContent = 'SUBMITTED';
    el('btnSubmit').hidden = !page.rights.Edit;
    showSections();
    showTab('request');
}

function saveRequest() {
    const items = itemsForSave(sparesGrid.rows);
    if (!items) return;
    const breakdown = isBreakdown(val('ddlRequestType'));
    const master = {
        Code: page.requestCode,
        RequestNo: page.requestCode ? val('txtRequestNo') : '',
        RequestDate: getDate('txtRequestDate'),
        RequestType: val('ddlRequestType'),
        MachineMaster_Code: int(val('ddlMachine')),
        DepartmentMaster_Code: int(val('ddlDetailDepartment')),
        ReportedBy: page.requestCode ? 0 : int(JSON.parse(sessionStorage.getItem('authKey')).UserMaster_Code),
        Priority: page.priority,
        MachineStatus: val('ddlMachineStatus'),
        EsMachineStatusDowntime: int(val('txtDowntime')),
        ProblemSymptom: val('txtProblem'),
        AssignTo: int(val('ddlAssignTo')),
        MaintenanceTeam: val('txtMaintenanceTeam'),
        TargetCompletion: getDate('txtTargetOn'),
        EsTargetDowntime: int(val('txtAssignDowntime')),
        MaintenanceScheduleMaster_Code: int(page.scheduleCode)
    };
    if (breakdown) {
        master.FailureCategory = val('ddlFailureCategory');
        master.BreakdownOccurredDate = getDate('txtBreakdownAt');
        master.ProductionLineStopped = val('ddlLineStopped');
        master.Severity = val('ddlSeverity');
        master.ImmediateTemporaryAction = val('txtImmediateAction');
        master.OperationalImpact = val('txtOperationalImpact');
        master.Breakdown = getDate('txtNotedOn');
    } else {
        master.MaintenanceTypeMaster_Code = page.maintenanceType;
        master.PeriodOccurrence = selectedText('ddlPeriod');
    }

    withLoader(async function () {
        const response = await MaintenanceRequestService.SaveMaintenanceRequest({
            Code: page.requestCode,
            SaveMode: 'SUBMIT',
            Master: [master],
            CheckLists: page.checklist.map(function (code) { return { MaintenanceCheckListMaster_Code: code }; }),
            ItemLists: items
        });
        if (saveSucceeded(response)) {
            showTab('open');
            await Promise.all([loadSchedules(), loadRequests()]);
        }
    });
}

/* ================= Closure form ================= */

function openClosure(detail) {
    const m = detail.Master;
    setText('mrClosureContextLine', [m.RequestNo, machineName(m.MachineMaster_Code), m.ProblemSymptom].join(' · '));
    el('mrClosureContextLine').hidden = false;
    setDate('txtActualStart', m.ActualStartDate || nowDateTime());
    setDate('txtActualEnd', m.ActualEnd || nowDateTime());
    calculateDowntime();
    if (m.ClosureDowntime) setVal('txtClosureDowntime', m.ClosureDowntime);
    selectValue('ddlRootCause', m.ClosureRootCause);
    setVal('txtActionTaken', m.ClosureActionTaken);
    setVal('txtObservation', m.ObservationRecommendation);
    setVal('ddlTechnician', m.Employeemaster_CodeTechnician || m.AssignTo || '');
    setVal('txtManHours', m.ManHoursSpent || '');
    setVal('ddlSupervisor', m.Employeemaster_CodeSupervisor || '');

    usedGrid.rows = detail.ItemLists.filter(function (item) { return !isSentOut(item); });
    usedGrid.rows.forEach(function (item) { item.QtyUsed = item.QtyUsed || item.Qty; });
    sentOutGrid.rows = detail.ItemLists.filter(isSentOut).map(function (item) {
        const blank = sentOutGrid.newRow();
        return Object.assign(item, {
            SeriaTagNo: item.SeriaTagNo || '',
            SentDate: item.SentDate || blank.SentDate,
            ExpectedReturn: item.ExpectedReturn || blank.ExpectedReturn,
            Returnable: item.Returnable || blank.Returnable
        });
    });
    renderItems(usedGrid);
    renderItems(sentOutGrid);
    showTab('closure');
}

function calculateDowntime() {
    const hours = Math.round((new Date(getDate('txtActualEnd')) - new Date(getDate('txtActualStart'))) / 3600000);
    setVal('txtClosureDowntime', hours > 0 ? hours : 0);
}

function saveClosure() {
    // SQL does not check these closure fields.
    const required = {
        txtActualStartNative: 'Enter the actual start.',
        txtActualEndNative: 'Enter the actual end.',
        txtActionTaken: 'Enter the action taken.',
        ddlTechnician: 'Select the technician.',
        ddlSupervisor: 'Select who verified the closure.'
    };
    const missing = Object.keys(required).find(function (id) { return !val(id); });
    if (missing) {
        toastr.warning(required[missing]);
        return;
    }
    const items = itemsForSave(usedGrid.rows.concat(sentOutGrid.rows));
    if (!items) return;
    const m = page.detail.Master;

    withLoader(async function () {
        const response = await MaintenanceRequestService.SaveMaintenanceClosure({
            Code: m.Code,
            SaveMode: 'SAVECLOSURE',
            Master: [{
                Code: m.Code,
                RequestNo: m.RequestNo,
                MaintenanceScheduleMaster_Code: int(m.MaintenanceScheduleMaster_Code),
                ActualStartDate: getDate('txtActualStart'),
                ActualEnd: getDate('txtActualEnd'),
                ClosureDowntime: int(val('txtClosureDowntime')),
                ClosureRootCause: val('ddlRootCause'),
                ClosureActionTaken: val('txtActionTaken'),
                ObservationRecommendation: val('txtObservation'),
                Employeemaster_CodeTechnician: int(val('ddlTechnician')),
                ManHoursSpent: int(val('txtManHours')),
                Employeemaster_CodeSupervisor: int(val('ddlSupervisor'))
            }],
            CheckLists: page.detail.CheckLists.map(function (row) { return { MaintenanceCheckListMaster_Code: row.MaintenanceCheckListMaster_Code }; }),
            ItemLists: items
        });
        if (saveSucceeded(response)) {
            showTab('open');
            await Promise.all([loadSchedules(), loadRequests()]);
        }
    });
}

/* ================= Costing form ================= */

let costItems = [];

function openCosting(detail) {
    const m = detail.Master;
    const cost = (detail.Costing || [])[0] || {};
    setVal('txtCostRequestNo', m.RequestNo);
    setVal('txtCostMachine', machineName(m.MachineMaster_Code));
    setVal('txtCostClosedBy', employeeName(m.Employeemaster_CodeTechnician) + ' · ' + showDate(String(m.ActualEnd || '').slice(0, 10)));
    el('ddlCostCentre').selectedIndex = 0;
    if (cost.CostCentre) selectValue('ddlCostCentre', cost.CostCentre);
    setVal('txtCostManHours', m.ManHoursSpent || 0);
    setVal('txtLabourRate', cost.LabourRate || '');
    setVal('txtVendorCharge', cost.VendorAmcCharge || '');
    setVal('txtMiscCharge', cost.OtherMisc || '');
    setVal('ddlApprovedBy', cost.EmployeeMaster_Code || '');

    costItems = detail.ItemLists.filter(function (item) { return !isSentOut(item); });
    el('tblCostBody').innerHTML = costItems.map(function (item, index) {
        item.QtyUsed = item.QtyUsed || item.Qty;
        return '<tr class="is-cost-closure-locked" data-index="' + index + '">'
            + '<td class="mr-item-no">' + (index + 1) + '</td>'
            + '<td><input type="text" class="mr-spare-field mr-cost-code is-locked" value="' + esc(item.ItemCode) + '" readonly></td>'
            + '<td><input type="text" class="mr-spare-field mr-cost-name is-locked" value="' + esc(item.ItemName) + '" readonly></td>'
            + '<td class="num mr-cost-qty-static">' + item.QtyUsed + '</td>'
            + '<td class="col-cost-uom"><span class="mr-cost-unit-static">' + esc(item.UOM) + '</span></td>'
            + '<td class="num">' + inputCell({ Rate: item.Rate || '' }, 'Rate', 'mr-cost-rate', 'inputmode="decimal"') + '</td>'
            + '<td class="mr-cost-amount num"></td>'
            + '<td class="col-del bizsol-action-cell"><div class="mr-row-actions">'
            + '<button type="button" class="mr-icon-btn mr-cost-edit" title="Edit">' + EDIT_ICON + '</button>'
            + '</div></td></tr>';
    }).join('');
    calculateCost();
    showTab('costing');
}

function calculateCost() {
    let parts = 0;
    document.querySelectorAll('#tblCostBody tr').forEach(function (row, index) {
        const item = costItems[index];
        item.Rate = num(row.querySelector('.mr-cost-rate').value);
        item.Amount = item.QtyUsed * item.Rate;
        row.querySelector('.mr-cost-amount').textContent = money(item.Amount);
        parts += item.Amount;
    });
    const cost = {
        PartsCost: parts,
        LabourCost: num(val('txtCostManHours')) * num(val('txtLabourRate')),
        VendorAmcCharge: num(val('txtVendorCharge')),
        OtherMiscCharge: num(val('txtMiscCharge'))
    };
    cost.TotalCost = cost.PartsCost + cost.LabourCost + cost.VendorAmcCharge + cost.OtherMiscCharge;
    setText('mrSumParts', '₹ ' + money(cost.PartsCost));
    setText('mrSumLabour', '₹ ' + money(cost.LabourCost));
    setText('mrSumVendor', '₹ ' + money(cost.VendorAmcCharge));
    setText('mrSumOther', '₹ ' + money(cost.OtherMiscCharge));
    setText('mrSumTotal', '₹ ' + money(cost.TotalCost));
    return cost;
}

function saveCosting() {
    const m = page.detail.Master;
    const cost = calculateCost();
    cost.CostCentre = val('ddlCostCentre');
    cost.ManHours = int(val('txtCostManHours'));
    cost.LabourRate = num(val('txtLabourRate'));
    cost.ApprovedBy = val('ddlApprovedBy');

    withLoader(async function () {
        const response = await MaintenanceRequestService.SaveMaintenanceCosting({
            Code: m.Code,
            RequestNo: m.RequestNo,
            SaveMode: 'POSTCOST',
            ItemLists: itemsForSave(costItems),
            Costing: [cost]
        });
        if (saveSucceeded(response)) {
            showTab('closedClosure');
            await Promise.all([loadSchedules(), loadRequests()]);
        }
    });
}

/* ================= Page start ================= */

function machineOptions(rows) {
    return rows.map(function (row) { return { value: String(row.Code), text: row.Desp || row.MachineNo }; });
}

async function loadLookups() {
    const api = MaintenanceRequestService;
    function lookup(call, ids, valueField, textField) {
        return call().then(function (rows) {
            ids.forEach(function (id) { fillSelect(id, toOptions(rows, valueField, textField)); });
            return rows;
        });
    }
    await Promise.all([
        lookup(api.GetRequestTypeList, ['ddlRequestType']),
        lookup(api.GetFailureCategoryList, ['ddlFailureCategory']),
        lookup(api.GetProductionLineStoppedList, ['ddlLineStopped']),
        lookup(api.GetSeverityList, ['ddlSeverity']),
        lookup(api.GetMachineStatusList, ['ddlMachineStatus']),
        lookup(api.GetChecktList, ['ddlChecklist']),
        lookup(api.GetDepartmentList, ['ddlDetailDepartment'], 'Code', 'DepartmentName'),
        lookup(api.GetEmployeeTechnicianList, ['ddlTechnician', 'ddlSupervisor']),
        lookup(api.GetApprovedByList, ['ddlApprovedBy']),
        lookup(api.GetAssignEmployeeList, ['ddlAssignTo']).then(function (rows) { page.employees = rows; }),
        api.GetMachineMasterList().then(function (rows) { page.machines = rows; fillSelect('ddlMachine', machineOptions(rows)); }),
        api.GetMaintenanceTypeList().then(function (rows) {
            el('mrPlanTypes').innerHTML = rows.map(function (row) { return '<button type="button" class="mr-type-btn" data-value="' + row.Code + '">' + esc(row.MaintenanceTypeName) + '</button>'; }).join('');
        }),
        api.GetPriorityList().then(function (rows) {
            el('mrPriority').innerHTML = rows.map(function (row) { return '<button type="button" class="mr-priority-btn" data-value="' + esc(row.Code || row.Desp) + '">' + esc(row.Desp || row.Code) + '</button>'; }).join('');
        }),
        api.GetRootCauseList().then(function (rows) { if (rows.length) fillSelect('ddlRootCause', toOptions(rows)); }),
        api.GetActionMasterList().then(function (rows) { page.actions = toOptions(rows, 'Value', 'Value'); }),
        api.GetStoreList().then(function (rows) { page.stores = toOptions(rows, 'code', 'GodownName'); }),
        api.GetVendorList().then(function (rows) { page.vendors = toOptions(rows, 'Code', 'AccountDesp'); }),
        api.GetDispositionList().then(function (rows) {
            page.dispositions = rows.length ? toOptions(rows) : DEFAULT_DISPOSITIONS.map(function (text) { return { value: text, text: text }; });
        })
    ]);
}

function bindPage() {
    document.querySelectorAll('.mr-tab').forEach(function (tab) {
        tab.addEventListener('click', function () { openTab(tab.dataset.tab); });
    });
    ['txtRequestDate', 'txtBreakdownAt', 'txtNotedOn', 'txtTargetOn', 'txtActualStart', 'txtActualEnd'].forEach(bindDateTime);

    // Schedule
    bindFilters('tblUpcoming', ['ddlScheduleWindow', 'ddlScheduleMachine', 'ddlScheduleType', 'ddlSchedulePriority'], renderSchedules);
    on('tblUpcomingBody', 'click', function (event) {
        if (event.target.closest('[data-action]')) {
            onRequestAction(event);
            return;
        }
        const raise = event.target.closest('.mr-raise');
        if (raise) raiseFromSchedule(page.schedules[int(raise.dataset.index)]);
    });

    // Request lists
    bindFilters('tblOpenRequests', ['ddlOpenStatus', 'ddlOpenType', 'ddlOpenPriority', 'ddlOpenMachine'], renderOpenRequests);
    bindFilters('tblClosedClosure', ['ddlClosedType', 'ddlClosedPriority', 'ddlClosedMachine'], renderClosedRequests);
    on('tblOpenRequestsBody', 'click', onRequestAction);
    on('tblClosedClosureBody', 'click', onRequestAction);

    // Request form
    ['ddlRequestType', 'ddlMachine'].forEach(function (id) {
        on(id, 'change', function () {
            page.scheduleCode = 0;
            setMaintenanceType(0);
        });
    });
    on('mrPlanTypes', 'click', function (event) {
        if (event.target.dataset.value) setMaintenanceType(event.target.dataset.value);
    });
    on('ddlPeriod', 'change', function () { withLoader(fillFromSchedule); });
    on('mrPriority', 'click', function (event) {
        if (event.target.dataset.value) setPriority(event.target.dataset.value);
    });
    on('ddlChecklist', 'change', function () {
        addChecklist(val('ddlChecklist'));
        setVal('ddlChecklist', '');
    });
    on('mrChips', 'click', function (event) {
        const code = int(event.target.dataset.code);
        page.checklist = page.checklist.filter(function (item) { return item !== code; });
        renderChecklist();
    });
    bindItemGrid(sparesGrid, 'btnAddSpare');
    on('btnRequestBack', 'click', function () { openTab('schedule'); });
    on('btnSubmit', 'click', saveRequest);

    // Closure and costing
    on('txtActualStartNative', 'change', calculateDowntime);
    on('txtActualEndNative', 'change', calculateDowntime);
    bindItemGrid(usedGrid, 'btnAddItem');
    bindItemGrid(sentOutGrid, 'btnAddSentOut');
    on('btnClosureBackOpen', 'click', function () { showTab('open'); });
    on('btnCloseItems', 'click', saveClosure);
    on('panelCosting', 'input', calculateCost);
    on('tblCostBody', 'click', function (event) {
        if (!event.target.closest('.mr-cost-edit')) return;
        const rate = event.target.closest('tr').querySelector('.mr-cost-rate');
        if (rate) rate.focus();
    });
    on('btnPostCost', 'click', saveCosting);
}

on('mrModule', 'change', markPlaceholders);

withLoader(async function () {
    if (!await loadRights()) return;
    bindPage();
    applyRightsToTabs();
    await loadLookups();
    await Promise.all([loadSchedules(), loadRequests()]);
});
