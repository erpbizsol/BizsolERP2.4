import { MaintenanceRequestService } from '../../Bizsol.WebERP.UI.Shared/js/JSServices/MaintenanceRequestService.js';
import { MaintenanceScheduleMasterService } from '../../Bizsol.WebERP.UI.Shared/js/JSServices/MaintenanceScheduleMasterService.js';
import { UOMMasterService } from '../../Bizsol.WebERP.UI.Shared/js/JSServices/UOMMasterService.js';
import { initializeObjectlistControl } from '../../Bizsol.WebERP.UI.Shared/js/Pages/CustomControl/_ObjectListControlPage.js';
import { BizSolHelperFunction } from '../../Bizsol.WebERP.UI.Shared/js/HelperFunction.js';
import { MenuService } from '../../Bizsol.WebERP.UI.Shared/js/JSServices/MenuServices.js';
import { BranchDetailsFunction } from '../../Bizsol.WebERP.UI.Shared/js/BranchdetailsFunction.js?v=branch-fn-v11';

const UPCOMING_TABLE_ID = 'tblUpcoming';
const UPCOMING_HEADER_TABLE_ID = 'tblUpcomingHeader';
const UPCOMING_BODY_ID = 'tblUpcomingBody';
const OPEN_TABLE_ID = 'tblOpenRequests';
const OPEN_BODY_ID = 'tblOpenRequestsBody';
const CLOSED_TABLE_ID = 'tblClosedClosure';
const CLOSED_BODY_ID = 'tblClosedClosureBody';
const CLOSED_COST_TABLE_ID = 'tblClosedCosting';
const CLOSED_COST_BODY_ID = 'tblClosedCostingBody';
const REPORT_TABLE_ID = 'tblReport';
const CLOSURE_ITEMS_TABLE_ID = 'tblItems';
const SENT_OUT_TABLE_ID = 'tblSentOut';
const PLANNED_SPARES_TABLE_ID = 'tblSpares';

const UPCOMING_PAGER_SVG = {
    first: '<path d="M18.41 16.59L13.82 12l4.59-4.59L17 6l-6 6 6 6zM6 6h2v12H6z"></path>',
    prev: '<path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z"></path>',
    next: '<path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z"></path>',
    last: '<path d="M5.59 7.41L10.18 12l-4.59 4.59L7 18l6-6-6-6zM16 6h2v12h-2z"></path>'
};

const page = {
    tab: 'schedule',
    items: [],
    uomByCode: {},
    spareStockByItemKey: {},
    spareStockByItemCode: {},
    spareQtyUsedByItemKey: {},
    spareStockQtyCacheKey: '',
    itemMasterStockSource: [],
    requestItemListDetails: [],
    maintenanceType: { value: '', text: '' },
    machines: [],
    priority: '',
    checklist: [],
    actions: [],
    plannedSpares: [{ itemKey: '', itemCode: '', itemName: '', plannedQty: '', action: '' }],
    spareLookupIndex: -1,
    closureItems: [{ itemKey: '', itemCode: '', itemName: '', store: '', stockOnHand: '', qtyUsed: '', unit: 'Nos' }],
    closureItemLookupIndex: -1,
    sentOutItems: [],
    sentOutItemLookupIndex: -1,
    costItems: [],
    costItemLookupIndex: -1,
    costItemsMasterCode: 0,
    closureReferenceLocked: false,
    /** True only after Open Requests → Close → (blocks direct Closure tab). */
    closureAccessGranted: false,
    closureDetailLoaded: false,
    closureReloadBusy: false,
    closureViewOnly: false,
    closedClosureSource: [],
    closedPage: 1,
    closedPageSize: 10,
    closedPaginatorReady: false,
    closedFilteredTotal: 0,
    closedClosureBusy: false,
    closedClosureListFetched: false,
    closedCostingSource: [],
    closedCostPage: 1,
    closedCostPageSize: 10,
    closedCostPaginatorReady: false,
    closedCostFilteredTotal: 0,
    closedCostingBusy: false,
    pendingClosedHighlightCode: 0,
    pendingClosedCostHighlightCode: 0,
    /** Tab to show after costing Save (ViewCosting from Closed Closure sets closedClosure). */
    costingReturnTab: '',
    /** ViewCosting open: skip client draft/cache until server detail is applied. */
    costingOpenFreshLoad: false,
    costingOpenMasterCode: 0,
    /** Tab to show after closure Save (Edit from Closed Closure sets closedClosure). */
    closureReturnTab: '',
    masterCode: 0,
    request: null,
    closure: null,
    costing: null,
    periodRequest: 0,
    upcoming: [],
    openRequests: [],
    openRequestsSource: [],
    scheduleFilterCount: 0,
    schedulePage: 1,
    schedulePageSize: 10,
    schedulePaginatorReady: false,
    openPage: 1,
    openPageSize: 10,
    openPaginatorReady: false,
    openFilteredTotal: 0,
    scheduleLocateBusy: false,
    scheduleListFetched: false,
    openRequestsBusy: false,
    openRequestsListFetched: false,
    reportListFetched: false,
    reportDisplaySummary: null,
    reportDisplayRows: null,
    reportDisplayTotals: null,
    scheduleMastersByMachine: {},
    maintenanceScheduleMasterCode: 0,
    upcomingSource: [],
    prefillFromSchedule: false,
    pendingScheduleRow: null,
    pendingPeriodOccurrence: '',
    periodicityOptionsCache: [],
    assignEmployees: [],
    assignEmployeeByCode: {},
    technicianEmployees: [],
    technicianEmployeeByCode: {},
    loadedMaster: null,
    closureCheckLists: [],
    persistedItemLists: [],
    raisedScheduleKeys: {},
    scheduleRaisedClearedKeys: {},
    scheduleGridHiddenKeys: {},
    activeScheduleRaiseRow: null,
    closureStores: [],
    sentOutVendors: [],
    sentOutDispositionOptions: null,
    glExpenseAccounts: [],
    approvedByOptions: [],
    rights: {
        hasNew: true,
        hasEdit: true,
        hasDelete: true,
        hasView: true,
        allowNew: true,
        allowEdit: true,
        allowDelete: true
    }
};

const MR_RAISED_SCHEDULE_STORAGE = 'mrMaintenanceRaisedSchedule';
const MR_PAGE_STATE_STORAGE = 'mrMaintenancePageState_v1';
const MR_REPORT_COST_CACHE = 'mrMaintenanceReportCostCache_v1';
const MR_MODULE_NAME = 'Maintenance Request';
const MR_WORKFLOW_TABS = ['closure', 'costing'];
/** Main module: workflow screens open from Open / Closed Closure actions, not the tab bar. */
const MR_TABS_HIDDEN_FROM_MAIN_NAV = ['closure', 'costing'];
const MR_TAB_ORDER = ['schedule', 'request', 'open', 'closure', 'closedClosure', 'costing'];
const MR_TAB_ORDER_FINANCE = ['report'];
const MR_TAB_PANEL_IDS = {
    schedule: 'panelSchedule',
    request: 'panelRequest',
    open: 'panelOpen',
    closure: 'panelClosure',
    closedClosure: 'panelClosedClosure',
    costing: 'panelCosting',
    report: 'panelReport'
};

/** Global ERP overlay loader (_Layout Showloader / HideLoader), with nested call support. */
let mrLoaderDepth = 0;

function mrShowLoader() {
    mrLoaderDepth += 1;
    if (mrLoaderDepth !== 1) return;
    if (typeof window.Showloader === 'function') window.Showloader();
    else if (typeof window.ShowLoader === 'function') window.ShowLoader();
}

function mrHideLoader() {
    if (mrLoaderDepth <= 0) {
        mrLoaderDepth = 0;
        return;
    }
    mrLoaderDepth -= 1;
    if (mrLoaderDepth === 0 && typeof window.HideLoader === 'function') window.HideLoader();
}

function mrIsFinancePage() {
    const root = document.getElementById('mrModule');
    return !!(root && root.getAttribute('data-mr-page') === 'finance');
}

function mrIsSingleReportPage() {
    const root = document.getElementById('mrModule');
    return !!(root && root.getAttribute('data-mr-single-report') === '1');
}

/** Refresh report from filters — AJAX only, no full-page ERP loader. */
function loadReportFromFilters() {
    loadReport(false, { filterRefresh: true });
}

function mrMaintenanceTabOrder() {
    return mrIsFinancePage() ? MR_TAB_ORDER_FINANCE : MR_TAB_ORDER;
}

function mrFinanceReportPagePath() {
    const path = window.location.pathname || '';
    const search = window.location.search || '';
    if (/MaintenanceRequestReport/i.test(path)) return path + search;
    if (/MaintenanceRequest/i.test(path)) {
        return path.replace(/MaintenanceRequest\/?$/i, 'MaintenanceRequestReport') + search;
    }
    return '/CommonMasters/RawMaterial/MaintenanceRequestReport' + search;
}

function mrMainMaintenancePagePath() {
    const path = window.location.pathname || '';
    const search = window.location.search || '';
    if (/MaintenanceRequestReport/i.test(path)) {
        return path.replace(/MaintenanceRequestReport\/?$/i, 'MaintenanceRequest') + search;
    }
    if (/MaintenanceRequest/i.test(path)) return path + search;
    return '/CommonMasters/RawMaterial/MaintenanceRequest' + search;
}

function mrGoToMainModule(tab, statePatch) {
    let saved = {};
    try {
        saved = readMaintenancePageState() || {};
    } catch (e) { saved = {}; }
    if (statePatch && typeof statePatch === 'object') {
        Object.keys(statePatch).forEach(function (key) { saved[key] = statePatch[key]; });
    }
    saved.tab = tab || 'schedule';
    try {
        sessionStorage.setItem(MR_PAGE_STATE_STORAGE, JSON.stringify(saved));
    } catch (e) { /* ignore */ }
    window.location.href = mrMainMaintenancePagePath();
}

function mrGoToFinancePage(tab, statePatch) {
    const targetTab = String(tab || 'report').trim() || 'report';
    if (targetTab === 'closedClosure' || targetTab === 'costing') {
        mrGoToMainModule(targetTab, statePatch);
        return;
    }
    let saved = {};
    try {
        saved = readMaintenancePageState() || {};
    } catch (e) { saved = {}; }
    if (statePatch && typeof statePatch === 'object') {
        Object.keys(statePatch).forEach(function (key) { saved[key] = statePatch[key]; });
    }
    saved.tab = targetTab === 'closedCosting' ? 'report' : targetTab;
    try {
        sessionStorage.setItem(MR_PAGE_STATE_STORAGE, JSON.stringify(saved));
    } catch (e) { /* ignore */ }
    window.location.href = mrFinanceReportPagePath();
}
const MR_TITLE_BRANCH_NEW = 'Adding a new maintenance request is not allowed for this branch.';
const MR_TITLE_BRANCH_EDIT = 'Editing is not allowed for this branch.';
const MR_TITLE_BRANCH_DELETE = 'Deleting is not allowed for this branch.';

function mrModuleName() {
    try {
        const fromUrl = new URLSearchParams(window.location.search).get('ModuleDesp');
        if (fromUrl && String(fromUrl).trim()) return decodeURIComponent(String(fromUrl).trim());
    } catch (e) { /* fallback */ }
    return MR_MODULE_NAME;
}

function mrFinYear() {
    if (BizSolHelperFunction && typeof BizSolHelperFunction.getFinancialYear === 'function') {
        return BizSolHelperFunction.getFinancialYear();
    }
    const now = new Date();
    const y = now.getFullYear();
    return now.getMonth() < 3 ? (y - 1) + '-' + y : y + '-' + (y + 1);
}

function mrCheckOptionRight(optionName, showMsg) {
    const show = showMsg == null ? 'Y' : showMsg;
    return MenuService.CheckModuleOptionRight(mrModuleName(), optionName, show, mrFinYear())
        .then(function (response) {
            if (response && response.CheckModuleOptionRight === 'N') {
                if (show === 'Y') { 
                    toastr.error((response.Msg || response.msg) || ('No rights for ' + optionName));
                }
                return false;
            }
            return true;
        })
        .catch(function () {
            if (show === 'Y') toastr.error('Unable to verify module rights.');
            return false;
        });
}

function canMrNew() { return !!(page.rights && page.rights.hasNew && page.rights.allowNew); }
function canMrEdit() { return !!(page.rights && page.rights.hasEdit && page.rights.allowEdit); }
function canMrDelete() { return !!(page.rights && page.rights.hasDelete && page.rights.allowDelete); }
function canMrView() { return !!(page.rights && page.rights.hasView); }

function canMrAccessWorkflowTabs() {
    return canMrNew() && canMrEdit() && canMrDelete();
}

function mrCostingAllowedOnFinancePage() {
    return mrIsFinancePage() && canMrEdit();
}

/** Costing tab on main module (Finance queue) — edit right, same as former finance page. */
function mrCostingAllowedOnMainModule() {
    return !mrIsFinancePage() && !!document.getElementById('panelCosting') && canMrEdit() && page.rights.allowEdit;
}

function mrCostingTabUserAllowed() {
    if (mrCostingAllowedOnFinancePage()) return true;
    if (mrCostingAllowedOnMainModule()) return true;
    if (canMrAccessWorkflowTabs()) return true;
    return false;
}

function mrCanSaveCosting() {
    if (!canMrEdit() || !page.rights.allowEdit) return false;
    if (canMrAccessWorkflowTabs()) return true;
    if (mrCostingAllowedOnFinancePage()) return true;
    if (mrCostingAllowedOnMainModule()) return true;
    return false;
}

function mrTabRequiresWorkflowRights(tab) {
    return MR_WORKFLOW_TABS.indexOf(String(tab || '')) >= 0;
}

function mrWorkflowTabsRightsMessage() {
    return 'You need New, Edit and Delete rights to open this tab.';
}

function mrHasAnyBrowseRight() {
    return canMrView() || canMrNew() || canMrEdit() || canMrDelete();
}

/** Tab visibility — same idea as MachineMaintenance.js ApplyButtonPermissions (show/hide by option right). */
function mrCanSeeTab(tabKey) {
    const tab = String(tabKey || '');
    if (tab === 'closedCosting') return false;
    if (!mrHasAnyBrowseRight()) return false;
    if (tab === 'schedule' || tab === 'open' || tab === 'report') {
        return canMrView() || canMrNew() || canMrEdit() || canMrDelete();
    }
    if (tab === 'request') return canMrNew() || canMrEdit();
    if (tab === 'closedClosure') return canMrView() || canMrEdit() || canMrAccessWorkflowTabs();
    if (tab === 'costing') {
        return canMrEdit() || canMrAccessWorkflowTabs();
    }
    if (MR_WORKFLOW_TABS.indexOf(tab) >= 0) return canMrAccessWorkflowTabs();
    return true;
}

function mrTabShownInNav(tabKey) {
    const tab = String(tabKey || '');
    if (!mrIsFinancePage() && MR_TABS_HIDDEN_FROM_MAIN_NAV.indexOf(tab) >= 0) return false;
    return mrCanSeeTab(tab);
}

function mrFirstAllowedTab() {
    const order = mrMaintenanceTabOrder();
    for (let i = 0; i < order.length; i++) {
        if (mrTabShownInNav(order[i])) return order[i];
    }
    return mrIsFinancePage() ? 'report' : 'schedule';
}

function renumberVisibleMaintenanceTabs() {
    const tabs = Array.from(document.querySelectorAll('#mrModule .mr-tab')).filter(function (btn) {
        return !btn.hidden && btn.style.display !== 'none';
    });
    tabs.forEach(function (btn, index) {
        const no = btn.querySelector('.mr-tab-no');
        if (no) no.textContent = String(index + 1);
    });
}

function ensureMaintenanceActiveTabIsAllowed() {
    const current = page.tab || 'schedule';
    if (mrCanSeeTab(current)) return false;
    const fallback = mrFirstAllowedTab();
    page.tab = fallback;
    document.querySelectorAll('.mr-tab').forEach(function (button) {
        const on = button.dataset.tab === fallback;
        button.classList.toggle('is-active', on);
        button.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    document.querySelectorAll('.mr-panel').forEach(function (panel) {
        panel.classList.toggle('is-hidden', panel.dataset.panel !== fallback);
    });
    updateClosureTabAccessUI();
    saveMaintenancePageState();
    return true;
}

function loadMaintenanceRequestBranchPermissions() {
    try {
        if (!BranchDetailsFunction || typeof BranchDetailsFunction.AllowNew !== 'function') {
            page.rights.allowNew = true;
            page.rights.allowEdit = true;
            page.rights.allowDelete = true;
            return Promise.resolve();
        }
        return Promise.all([
            BranchDetailsFunction.AllowNew(),
            BranchDetailsFunction.AllowEdit(),
            BranchDetailsFunction.AllowDelete()
        ]).then(function (results) {
            page.rights.allowNew = results[0] === true;
            page.rights.allowEdit = results[1] === true;
            page.rights.allowDelete = results[2] === true;
        }).catch(function () {
            page.rights.allowNew = false;
            page.rights.allowEdit = false;
            page.rights.allowDelete = false;
        });
    } catch (e) {
        page.rights.allowNew = true;
        page.rights.allowEdit = true;
        page.rights.allowDelete = true;
        return Promise.resolve();
    }
}

function applyMaintenanceRequestTabRightsToUI() {
    document.querySelectorAll('#mrModule .mr-tab').forEach(function (btn) {
        const tabKey = btn.dataset.tab || '';
        const visible = mrTabShownInNav(tabKey);
        btn.hidden = !visible;
        btn.style.display = visible ? '' : 'none';
        btn.classList.remove('is-tab-rights-locked');
        if (!visible) {
            btn.classList.remove('is-active');
            btn.setAttribute('aria-selected', 'false');
            btn.removeAttribute('aria-disabled');
            btn.title = '';
            return;
        }
        if (tabKey !== 'closure') {
            btn.setAttribute('aria-disabled', 'false');
            if (MR_WORKFLOW_TABS.indexOf(tabKey) < 0) btn.title = '';
        }
    });
    renumberVisibleMaintenanceTabs();
    updateClosureTabAccessUI();
    if (!page._mrInitComplete) return;
    if (ensureMaintenanceActiveTabIsAllowed()) {
        const tab = maintenanceSanitizeTabForCurrentPage(page.tab);
        page.tab = tab;
        if (tab === 'schedule') locateUpcomingSchedule();
        if (tab === 'open') loadOpenRequests();
        if (tab === 'report' && (mrIsFinancePage() || mrIsSingleReportPage())) loadReport();
        if (tab === 'closedClosure') loadClosedClosureRequests();
        if (tab === 'closedCosting' && mrIsFinancePage()) loadClosedCostingRequests();
    }
}

function applyMaintenanceRequestActionRightsToUI() {
    const show = function (id, visible) {
        const el = document.getElementById(id);
        if (!el) return;
        el.style.display = visible ? '' : 'none';
        el.disabled = !visible;
    };
    show('btnOpenNewRequest', canMrNew());
    const canSaveRequest = parseIntOr0(page.masterCode) <= 0 ? canMrNew() : canMrEdit();
    show('btnSubmit', canSaveRequest);
    const workflowActions = canMrAccessWorkflowTabs() && canMrEdit();
    const costingActions = mrCanSaveCosting();
    show('btnCloseItems', workflowActions);
    show('btnPostCost', costingActions);
    show('btnCostDraft', costingActions);
    const raiseOverdue = document.getElementById('btnRaiseOverdue');
    if (raiseOverdue) {
        raiseOverdue.disabled = !canMrNew();
        raiseOverdue.title = canMrNew() ? '' : 'You need New rights to raise a request.';
    }
}

/** Parallel option checks — same pattern as MachineMaintenance.js ApplyButtonPermissions / CheckPermission. */
function mrCheckPermission(optionName) {
    return MenuService.CheckModuleOptionRight(mrModuleName(), optionName, 'N', mrFinYear())
        .then(function (response) {
            if (response && response.CheckModuleOptionRight === 'N') return false;
            return true;
        })
        .catch(function () { return false; });
}

function loadMaintenanceRequestOptionRights() {
    page.rights = page.rights || {};
    page.rights.hasNew = false;
    page.rights.hasEdit = false;
    page.rights.hasDelete = false;
    page.rights.hasView = false;
    return Promise.all([
        mrCheckPermission('New'),
        mrCheckPermission('Edit'),
        mrCheckPermission('Delete'),
        mrCheckPermission('View')
    ]).then(function (results) {
        page.rights.hasNew = results[0] === true;
        page.rights.hasEdit = results[1] === true;
        page.rights.hasDelete = results[2] === true;
        page.rights.hasView = results[3] === true;
        return loadMaintenanceRequestBranchPermissions();
    }).then(function () {
        applyMaintenanceRequestTabRightsToUI();
        applyMaintenanceRequestActionRightsToUI();
        if (page.tab === 'open') renderOpenRequestsFromFilter();
        if (page.tab === 'schedule') renderScheduleFromFilter();
    }).catch(function () {
        page.rights.hasNew = true;
        page.rights.hasEdit = true;
        page.rights.hasDelete = true;
        page.rights.hasView = true;
        page.rights.allowNew = true;
        page.rights.allowEdit = true;
        page.rights.allowDelete = true;
        applyMaintenanceRequestTabRightsToUI();
        applyMaintenanceRequestActionRightsToUI();
    });
}

function mrGuardWorkflowTabAccess(tab, showMsg) {
    if (!mrTabRequiresWorkflowRights(tab)) return true;
    if (tab === 'costing' && mrCostingTabUserAllowed()) return true;
    if (canMrAccessWorkflowTabs()) return true;
    if (showMsg !== false) toastr.error(mrWorkflowTabsRightsMessage());
    return false;
}

mountFieldSize();

function resetMaintenancePageBusyFlags() {
    page.scheduleLocateBusy = false;
    page.openRequestsBusy = false;
    page.closedClosureBusy = false;
    page.closedCostingBusy = false;
}

function syncMaintenanceActiveTabFromDom() {
    const root = document.getElementById('mrModule');
    if (root && root.getAttribute('data-mr-single-report') === '1') {
        page.tab = 'report';
        return;
    }
    const active = document.querySelector('#mrModule .mr-tab.is-active');
    if (active && active.dataset.tab) page.tab = String(active.dataset.tab);
}

function clearMaintenanceTabBusyFlag(tabKey) {
    const tab = String(tabKey || '');
    if (tab === 'schedule') page.scheduleLocateBusy = false;
    if (tab === 'open') page.openRequestsBusy = false;
    if (tab === 'closedClosure') page.closedClosureBusy = false;
    if (tab === 'closedCosting') page.closedCostingBusy = false;
}

function maintenanceTabNeedsDataRefresh(previousTab, nextTab, options) {
    options = options || {};
    if (options.forceRefresh || options.userTabClick) return true;
    return String(previousTab || '') !== String(nextTab || '');
}

function maintenanceResetSelectDefault(selectId, defaultValue) {
    const select = document.getElementById(selectId);
    if (!select || !select.options.length) return;
    const token = defaultValue != null ? String(defaultValue) : '';
    if (token && Array.from(select.options).some(function (option) { return option.value === token; })) {
        select.value = token;
    } else {
        select.selectedIndex = 0;
    }
    markPlaceholder(select);
}

/** Reset list-tab filters to defaults when user picks another main tab. */
function resetMaintenanceTabFilterInputs(tab) {
    const key = String(tab || '').trim();
    if (key === 'schedule') {
        maintenanceResetSelectDefault('ddlScheduleWindow', '30');
        maintenanceResetSelectDefault('ddlScheduleMachine', '');
        maintenanceResetSelectDefault('ddlScheduleType', '');
        maintenanceResetSelectDefault('ddlSchedulePriority', '');
        page.schedulePage = 1;
        page.scheduleFilterCount = -1;
    } else if (key === 'open') {
        maintenanceResetSelectDefault('ddlOpenStatus', '');
        maintenanceResetSelectDefault('ddlOpenType', '');
        maintenanceResetSelectDefault('ddlOpenPriority', '');
        maintenanceResetSelectDefault('ddlOpenMachine', '');
        page.openPage = 1;
    } else if (key === 'closedClosure') {
        maintenanceResetSelectDefault('ddlClosedType', '');
        maintenanceResetSelectDefault('ddlClosedPriority', '');
        maintenanceResetSelectDefault('ddlClosedMachine', '');
        page.closedPage = 1;
    } else if (key === 'closedCosting') {
        maintenanceResetSelectDefault('ddlClosedCostType', '');
        maintenanceResetSelectDefault('ddlClosedCostPriority', '');
        maintenanceResetSelectDefault('ddlClosedCostMachine', '');
        page.closedCostPage = 1;
    } else if (key === 'report') {
        maintenanceResetSelectDefault('ddlReportMachine', '');
        maintenanceResetSelectDefault('ddlReportGroupBy', '');
        if (typeof setDefaultDates === 'function') setDefaultDates();
    }
}

/** Scroll module header + tab bar into view (do not anchor on a panel or tabs scroll off-screen). */
function scrollMaintenanceModuleChromeIntoView() {
    const anchor = document.querySelector('#mrModule .mr-hero')
        || document.querySelector('#mrModule .mr-tabs')
        || document.getElementById('mrModule');
    if (!anchor || typeof anchor.scrollIntoView !== 'function') return;
    window.requestAnimationFrame(function () {
        try {
            anchor.scrollIntoView({ behavior: 'auto', block: 'start' });
        } catch (e) {
            anchor.scrollIntoView(true);
        }
    });
}

function scrollMaintenancePanelIntoView(panelId, options) {
    options = options || {};
    if (options.keepTabsVisible !== false && String(panelId || '') === 'panelRequest') {
        scrollMaintenanceModuleChromeIntoView();
        return;
    }
    const panel = document.getElementById(panelId || '');
    if (!panel || typeof panel.scrollIntoView !== 'function') return;
    if (options.onlyIfNeeded) {
        const tabs = document.querySelector('#mrModule .mr-tabs');
        if (tabs) {
            const tabsRect = tabs.getBoundingClientRect();
            if (tabsRect.top >= 0 && tabsRect.bottom > 0) return;
        }
    }
    window.requestAnimationFrame(function () {
        try {
            panel.scrollIntoView({ behavior: 'auto', block: 'start' });
        } catch (e) {
            panel.scrollIntoView(true);
        }
    });
}

function repaintClosureTabFromCache() {
    if (!page.masterCode || !page.closureAccessGranted) return false;
    refreshClosureReferenceFromState();
    if (page.loadedMaster) {
        fillClosureReferenceFields(page.loadedMaster);
        applyClosureFieldsFromMaster(page.loadedMaster);
    }
    rerenderClosureGridsFromRequestDetails();
    refreshClosureGridsColumnResize();
    return true;
}

function reloadClosureTabFromServer(options) {
    options = options || {};
    const silent = !!options.silent;
    const tabSwitch = !!options.tabSwitch;
    const useOverlayLoader = !silent && !tabSwitch;
    if (!page.masterCode || !page.closureAccessGranted) return Promise.resolve();
    if (page.closureReloadBusy && !options.force) return Promise.resolve();
    const saved = readMaintenancePageState();
    const requestNo = valueOf('txtClosureRequestNo').trim() || saved.requestNo || '';
    page.closureReloadBusy = true;
    if (useOverlayLoader) mrShowLoader();
    return ensureMaintenanceActionMasterLoaded().then(function () {
        return fetchMaintenanceRequestDetailForClosure(page.masterCode, requestNo);
    }).then(function (detail) {
        return Promise.resolve(applyMaintenanceRequestDetail(detail)).then(function () {
            if (page.loadedMaster) {
                fillClosureReferenceFields(page.loadedMaster);
                applyClosureFieldsFromMaster(page.loadedMaster);
            }
            return rerenderClosureGridsFromRequestDetails();
        });
    }).catch(function () {
        refreshClosureReferenceFromState();
        rerenderClosureGridsFromRequestDetails();
        if (!silent && !tabSwitch) {
            toastr.warning('Could not reload closure; showing last loaded data.');
        }
    }).finally(function () {
        page.closureReloadBusy = false;
        page.closureDetailLoaded = true;
        refreshClosureGridsColumnResize();
        if (useOverlayLoader) mrHideLoader();
    });
}

function refreshScheduleTabPanel(ctx) {
    ctx = ctx || {};
    if (ctx.forceRefresh && page.scheduleListFetched) {
        page.scheduleFilterCount = -1;
        const runLocate = function () {
            if (page.scheduleLocateBusy) return;
            locateUpcomingSchedule(undefined, { force: true, silent: true, tabSwitch: true });
        };
        refreshMaintenanceQueuesFromServer({ silent: true })
            .then(runLocate)
            .catch(runLocate);
        return;
    }
    if (page.scheduleListFetched) {
        applyRaisedFromOpenRequestsToSchedule();
        renderScheduleFromFilter();
        ensureUpcomingTableColumnLayout();
        return;
    }
    if (page.scheduleLocateBusy) {
        renderSchedule();
        return;
    }
    locateUpcomingSchedule(undefined, { force: true, tabSwitch: true });
}

function refreshOpenTabPanel(ctx) {
    ctx = ctx || {};
    const tabChanged = !!ctx.tabChanged;
    if (page.openRequestsListFetched) {
        if (ctx.forceRefresh) {
            renderOpenRequestsFromFilter();
            if (!page.openRequestsBusy) {
                loadOpenRequests(true, { silent: true, tabSwitch: true });
            }
        } else {
            renderOpenRequests();
        }
        return;
    }
    if (page.openRequestsBusy) {
        renderOpenRequests();
        return;
    }
    loadOpenRequests(true, { tabSwitch: true });
}

function repaintReportFromCache() {
    if (!page.reportListFetched) return false;
    paintReportKpis(page.reportDisplaySummary || {});
    paintReport(page.reportDisplayRows || [], page.reportDisplayTotals || null);
    return true;
}

function refreshReportTabPanel(ctx) {
    ctx = ctx || {};
    const tabChanged = !!ctx.tabChanged;
    if (page.reportListFetched) {
        repaintReportFromCache();
        if (ctx.forceRefresh && !page.reportBusy) {
            loadReport(true, { silent: true });
        }
        return;
    }
    if (page.reportBusy) {
        repaintReportFromCache();
        return;
    }
    loadReport(true, { tabSwitch: true });
}

function refreshFinanceClosedClosureTabPanel(ctx) {
    ctx = ctx || {};
    const forceRefresh = !!ctx.forceRefresh;
    if (page.closedClosureListFetched) {
        if (forceRefresh) {
            renderClosedClosureFromFilter();
            if (!page.closedClosureBusy) {
                loadClosedClosureRequests(true, { silent: true, tabSwitch: true });
            }
        } else {
            renderClosedClosureRequests();
        }
        return;
    }
    if (page.closedClosureBusy && !forceRefresh) {
        renderClosedClosureRequests();
        return;
    }
    loadClosedClosureRequests(true, { silent: true, tabSwitch: true });
}

function refreshClosureTabPanel(ctx) {
    ctx = ctx || {};
    const tabChanged = !!ctx.tabChanged;
    if (!page.masterCode || !page.closureAccessGranted) return;
    if (page.closureDetailLoaded || page.loadedMaster) {
        repaintClosureTabFromCache();
        if (tabChanged && !page.closureReloadBusy) {
            reloadClosureTabFromServer({ silent: true });
        }
        return;
    }
    if (page.closureReloadBusy) {
        repaintClosureTabFromCache();
        return;
    }
    reloadClosureTabFromServer({ tabSwitch: true });
    if (ctx.tabChanged) {
        window.requestAnimationFrame(function () { refreshClosureGridsColumnResize(); });
    }
}

function refreshMaintenanceTabPanel(tab, ctx) {
    ctx = ctx || {};
    const skipScheduleLocate = !!ctx.skipScheduleLocate;
    if (tab === 'schedule' && !skipScheduleLocate) {
        refreshScheduleTabPanel(ctx);
    } else if (tab === 'open') {
        refreshOpenTabPanel(ctx);
    } else if (tab === 'request') {
        refreshRequestPanelUI();
        if (ctx.tabChanged) {
            scrollMaintenanceModuleChromeIntoView();
        }
        return;
    } else if (tab === 'closure') {
        refreshClosureTabPanel(ctx);
    } else if (tab === 'costing') {
        renderCostSheet();
    } else if (tab === 'report') {
        refreshReportTabPanel(ctx);
    } else if (tab === 'closedClosure') {
        refreshFinanceClosedClosureTabPanel(ctx);
    } else if (tab === 'closedCosting') {
        if (ctx.forceRefresh) {
            renderClosedCostingFromFilter();
            if (!page.closedCostingBusy) loadClosedCostingRequests(true);
        } else if (page.closedCostingSource && page.closedCostingSource.length) {
            renderClosedCostingRequests();
        } else if (!page.closedCostingBusy) {
            loadClosedCostingRequests(true);
        } else {
            renderClosedCostingRequests();
        }
    }
}

function readMaintenancePageState() {
    try {
        const raw = sessionStorage.getItem(MR_PAGE_STATE_STORAGE);
        if (!raw) return {};
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (error) {
        return {};
    }
}

function saveMaintenancePageState() {
    try {
        const requestNo = valueOf('txtClosureRequestNo').trim() || valueOf('txtRequestNo').trim();
        const rawTab = mrIsFinancePage() ? (page.tab || 'report') : (page.tab || 'schedule');
        sessionStorage.setItem(MR_PAGE_STATE_STORAGE, JSON.stringify({
            tab: maintenanceSanitizeTabForCurrentPage(rawTab),
            masterCode: parseIntOr0(page.masterCode),
            requestNo: requestNo,
            closureReferenceLocked: !!page.closureReferenceLocked,
            closureAccessGranted: !!page.closureAccessGranted,
            scheduleWindow: valueOf('ddlScheduleWindow'),
            scheduleMachine: valueOf('ddlScheduleMachine'),
            scheduleType: valueOf('ddlScheduleType'),
            schedulePriority: valueOf('ddlSchedulePriority'),
            schedulePage: parseIntOr0(page.schedulePage) || 1,
            openStatus: valueOf('ddlOpenStatus'),
            openType: valueOf('ddlOpenType'),
            openPriority: valueOf('ddlOpenPriority'),
            openMachine: valueOf('ddlOpenMachine'),
            openPage: parseIntOr0(page.openPage) || 1,
            closedType: valueOf('ddlClosedType'),
            closedPriority: valueOf('ddlClosedPriority'),
            closedMachine: valueOf('ddlClosedMachine'),
            closedPage: parseIntOr0(page.closedPage) || 1,
            costingReturnTab: String(page.costingReturnTab || '').trim(),
            closureReturnTab: String(page.closureReturnTab || '').trim()
        }));
    } catch (error) { /* ignore quota / privacy */ }
}

function restoreScheduleFiltersFromSavedState(saved) {
    if (!saved || typeof saved !== 'object') return;
    const windowSelect = document.getElementById('ddlScheduleWindow');
    if (windowSelect && saved.scheduleWindow != null && saved.scheduleWindow !== '') {
        const token = String(saved.scheduleWindow);
        if (Array.from(windowSelect.options).some(function (o) { return o.value === token; })) {
            windowSelect.value = token;
        }
    }
    if (saved.schedulePage > 0) page.schedulePage = parseIntOr0(saved.schedulePage) || 1;
    restoreScheduleFilterSelects({
        machine: saved.scheduleMachine || '',
        type: saved.scheduleType || '',
        priority: saved.schedulePriority || ''
    });
    restoreTabFiltersFromSavedState(saved);
}

function restoreMaintenanceSelectValue(selectId, savedValue) {
    if (savedValue == null || savedValue === '') return;
    const select = document.getElementById(selectId);
    if (!select) return;
    const token = String(savedValue);
    if (Array.from(select.options).some(function (option) { return option.value === token; })) {
        select.value = token;
        markPlaceholder(select);
    }
}

function restoreTabFiltersFromSavedState(saved) {
    if (!saved || typeof saved !== 'object') return;
    restoreMaintenanceSelectValue('ddlOpenStatus', saved.openStatus);
    restoreMaintenanceSelectValue('ddlOpenType', saved.openType);
    restoreMaintenanceSelectValue('ddlOpenPriority', saved.openPriority);
    restoreMaintenanceSelectValue('ddlOpenMachine', saved.openMachine);
    restoreMaintenanceSelectValue('ddlClosedType', saved.closedType);
    restoreMaintenanceSelectValue('ddlClosedPriority', saved.closedPriority);
    restoreMaintenanceSelectValue('ddlClosedMachine', saved.closedMachine);
    if (saved.openPage > 0) page.openPage = parseIntOr0(saved.openPage) || 1;
    if (saved.closedPage > 0) page.closedPage = parseIntOr0(saved.closedPage) || 1;
}

function clearMaintenancePageState() {
    try {
        sessionStorage.removeItem(MR_PAGE_STATE_STORAGE);
    } catch (error) { /* ignore */ }
}

/** Finance-only panels are not hosted on the main Maintenance Request page. */
function maintenanceTabRequiresFinancePage(tab) {
    const key = String(tab || '').trim().toLowerCase();
    return key === 'report' || key === 'closedcosting';
}

/** Map saved / requested tab to a panel that exists on the current HTML page. */
function maintenanceSanitizeTabForCurrentPage(tab) {
    const key = String(tab || '').trim();
    if (mrIsSingleReportPage()) {
        return key === 'costing' ? 'costing' : 'report';
    }
    if (mrIsFinancePage()) {
        if (key === 'schedule' || key === 'request' || key === 'open' || key === 'closure') {
            return 'report';
        }
        return key || 'report';
    }
    if (maintenanceTabRequiresFinancePage(key)) return 'schedule';
    return key || 'schedule';
}

/** Sync visible tab/panels to the current page before async init (prevents finance HTML flash on F5). */
function applyMaintenanceModuleDefaultView() {
    const root = document.getElementById('mrModule');
    if (!root) return;
    if (root.getAttribute('data-mr-single-report') === '1') {
        page.tab = 'report';
        document.querySelectorAll('#mrModule .mr-panel').forEach(function (panel) {
            panel.classList.toggle('is-hidden', panel.dataset.panel !== 'report');
        });
        return;
    }
    const defaultTab = maintenanceSanitizeTabForCurrentPage(mrIsFinancePage() ? 'report' : 'schedule');
    page.tab = defaultTab;
    document.querySelectorAll('#mrModule .mr-tab').forEach(function (button) {
        const tabKey = button.dataset.tab || '';
        const on = tabKey === defaultTab;
        button.classList.toggle('is-active', on);
        button.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    document.querySelectorAll('#mrModule .mr-panel').forEach(function (panel) {
        const panelKey = panel.dataset.panel || '';
        let hide = panelKey !== defaultTab;
        if (!mrIsFinancePage() && (panelKey === 'report' || panelKey === 'closedCosting')) {
            hide = true;
        }
        panel.classList.toggle('is-hidden', hide);
    });
}

function prepareMaintenanceModuleReloadState(tab) {
    try {
        const saved = readMaintenancePageState() || {};
        saved.tab = maintenanceSanitizeTabForCurrentPage(tab || 'schedule');
        saved.masterCode = 0;
        saved.closureAccessGranted = false;
        saved.closureReferenceLocked = false;
        delete saved.afterCostPost;
        sessionStorage.setItem(MR_PAGE_STATE_STORAGE, JSON.stringify(saved));
    } catch (error) { /* ignore */ }
}

/** True only for browser back/forward (incl. bfcache). Fresh URL entry and F5 reload open Upcoming Schedule. */
function maintenancePageShouldRestoreSavedTab(options) {
    options = options || {};
    if (options.fromBFCache) return true;
    try {
        const nav = performance.getEntriesByType('navigation')[0];
        if (!nav) return false;
        if (nav.type === 'back_forward') return true;
        if (nav.type === 'reload' || nav.type === 'navigate') return false;
    } catch (error) { /* ignore */ }
    return false;
}

function openMaintenanceUpcomingScheduleAsDefault(saved) {
    if (mrIsFinancePage()) {
        showTab('report', { skipScheduleLocate: true });
        return;
    }
    restoreScheduleFiltersFromSavedState(saved);
    showTab('schedule');
}

function restoreMaintenanceFinancePageAfterInit(options) {
    options = options || {};
    if (mrIsSingleReportPage()) {
        showTab('report', { skipScheduleLocate: true });
        loadReport(true, { silent: true });
        return;
    }
    const saved = readMaintenancePageState();
    let savedTab = String(saved.tab || 'report').trim() || 'report';
    if (savedTab === 'closedClosure' || savedTab === 'costing' || savedTab === 'closedCosting') {
        if (maintenancePageShouldRestoreSavedTab(options)) {
            mrGoToMainModule(savedTab === 'closedCosting' ? 'closedClosure' : savedTab, saved);
            return;
        }
        savedTab = 'report';
    }
    if (savedTab !== 'report') savedTab = 'report';

    if (saved.afterCostPost) {
        clearMaintenanceAfterCostPostFlag();
        showTab('report', { skipScheduleLocate: true });
        loadReport();
        return;
    }

    if (!maintenancePageShouldRestoreSavedTab(options)) {
        showTab('report', { skipScheduleLocate: true });
        loadReport(true, { silent: true });
        return;
    }
    if (!mrCanSeeTab(savedTab)) {
        showTab(mrFirstAllowedTab(), { skipScheduleLocate: true });
        return;
    }
    showTab(savedTab, { skipScheduleLocate: true });
    if (savedTab === 'report') loadReport();
}

function reloadActiveMaintenanceTabData() {
    resetMaintenancePageBusyFlags();
    const tab = page.tab || 'schedule';
    if (tab === 'schedule') {
        locateUpcomingSchedule(undefined, { force: true });
        return;
    }
    if (tab === 'open') {
        loadOpenRequests(true);
        return;
    }
    if (tab === 'closedClosure') {
        loadClosedClosureRequests(true);
        return;
    }
    if (tab === 'closedCosting') {
        loadClosedCostingRequests(true);
        return;
    }
    if (tab === 'report') {
        loadReport();
        return;
    }
    if (tab === 'costing') {
        renderCostSheet();
        return;
    }
    if (tab === 'request') {
        refreshRequestPanelUI();
        return;
    }
    if (tab === 'closure') {
        reloadClosureTabFromServer();
    }
}

function restoreMaintenancePageAfterInit(options) {
    options = options || {};
    const saved = readMaintenancePageState();
    let savedTab = maintenanceSanitizeTabForCurrentPage(String(saved.tab || 'schedule').trim() || 'schedule');
    if (!maintenancePageShouldRestoreSavedTab(options)) {
        openMaintenanceUpcomingScheduleAsDefault(saved);
        return;
    }
    const savedCode = parseIntOr0(saved.masterCode);
    if (savedTab === 'closure' && savedCode > 0 && saved.closureAccessGranted) {
        if (!canMrAccessWorkflowTabs()) {
            restoreScheduleFiltersFromSavedState(saved);
            showTab('schedule');
            return;
        }
        page.masterCode = savedCode;
        page.closureAccessGranted = true;
        openRequestForClosure(savedCode, { requestNo: saved.requestNo || '' });
        return;
    }
    if (savedTab === 'closure') {
        showTab('open');
        return;
    }
    if (saved.costingReturnTab) page.costingReturnTab = String(saved.costingReturnTab).trim();
    if (savedTab === 'closedClosure') {
        const highlight = parseIntOr0(saved.highlightClosedCode || saved.masterCode);
        if (highlight > 0) page.pendingClosedHighlightCode = highlight;
        restoreScheduleFiltersFromSavedState(saved);
        showTab('closedClosure', { skipScheduleLocate: true });
        loadClosedClosureRequests(saved.afterCostPost);
        if (saved.afterCostPost) {
            loadClosedCostingRequests(true);
            clearMaintenanceAfterCostPostFlag();
        }
        return;
    }
    if (savedTab === 'costing') {
        const pendingCode = parseIntOr0(saved.masterCode);
        restoreScheduleFiltersFromSavedState(saved);
        showTab('costing', { skipScheduleLocate: true });
        if (pendingCode > 0) {
            openCostingForClosedRequest(pendingCode, {
                code: pendingCode,
                requestNo: saved.requestNo || '',
                machine: saved.costingQueueMachine || '',
                problem: saved.costingQueueProblem || '',
                returnTab: saved.costingReturnTab || 'closedClosure'
            });
        }
        return;
    }
    if (savedTab === 'closedCosting') {
        const highlightCost = parseIntOr0(saved.highlightClosedCode || saved.masterCode);
        if (highlightCost > 0) page.pendingClosedCostHighlightCode = highlightCost;
        restoreScheduleFiltersFromSavedState(saved);
        showTab('closedCosting', { skipScheduleLocate: true });
        loadClosedCostingRequests(true);
        if (saved.afterCostPost) clearMaintenanceAfterCostPostFlag();
        return;
    }
    if (maintenanceTabRequiresFinancePage(savedTab)) {
        mrGoToFinancePage(savedTab === 'closedCosting' ? 'report' : savedTab);
        return;
    }
    if (saved.afterCostPost) {
        clearMaintenanceAfterCostPostFlag();
        showTab('closedClosure', { skipScheduleLocate: true });
        loadClosedClosureRequests(true);
        return;
    }
    if (!mrCanSeeTab(savedTab)) {
        restoreScheduleFiltersFromSavedState(saved);
        showTab(mrFirstAllowedTab());
        return;
    }
    restoreScheduleFiltersFromSavedState(saved);
    showTab(savedTab);
}

function clearMaintenanceAfterCostPostFlag() {
    try {
        const saved = readMaintenancePageState();
        if (!saved.afterCostPost) return;
        delete saved.afterCostPost;
        sessionStorage.setItem(MR_PAGE_STATE_STORAGE, JSON.stringify(saved));
    } catch (error) { /* ignore */ }
}

function maintenanceAcknowledgeMainPageEntry() {
    if (mrIsFinancePage()) return;
    try {
        const nav = performance.getEntriesByType('navigation')[0];
        if (nav && nav.type !== 'navigate' && nav.type !== 'reload') return;
        const saved = readMaintenancePageState() || {};
        if (maintenanceTabRequiresFinancePage(saved.tab)) {
            saved.tab = 'schedule';
            sessionStorage.setItem(MR_PAGE_STATE_STORAGE, JSON.stringify(saved));
        }
    } catch (error) { /* ignore */ }
}

document.addEventListener('DOMContentLoaded', function () {
    maintenanceAcknowledgeMainPageEntry();
    applyMaintenanceModuleDefaultView();
    mrShowLoader();
    resetMaintenancePageBusyFlags();
    syncMaintenanceActiveTabFromDom();
    if (!mrIsFinancePage()) {
        page.tab = maintenanceSanitizeTabForCurrentPage(page.tab || 'schedule');
    }
    if (!mrIsFinancePage()) loadRaisedScheduleStore();
    bindPage();
    setDefaultDates();
    if (!mrIsFinancePage()) {
        applyLoggedInReportedBy();
        scheduleLoggedInReportedByRetry();
    }
    loadLookups();
    loadMaintenanceRequestOptionRights().then(function () {
        if (mrIsFinancePage()) {
            restoreMaintenanceFinancePageAfterInit();
            if (!mrIsSingleReportPage()) loadClosedClosureRequests();
        } else {
            restoreMaintenancePageAfterInit();
            loadOpenRequests(false, { silent: true });
            renderPlannedSpares();
        }
        applyMaintenanceRequestActionRightsToUI();
        page._mrInitComplete = true;
    }).finally(function () {
        mrHideLoader();
    });
});

window.addEventListener('pageshow', function (event) {
    resetMaintenancePageBusyFlags();
    if (!event.persisted) {
        try {
            const nav = performance.getEntriesByType('navigation')[0];
            if (nav && (nav.type === 'reload' || nav.type === 'navigate')) {
                maintenanceAcknowledgeMainPageEntry();
                applyMaintenanceModuleDefaultView();
            }
        } catch (error) { /* ignore */ }
    }
    if (!page._mrInitComplete) return;
    const saved = readMaintenancePageState();
    if (event.persisted) {
        restoreScheduleFiltersFromSavedState(saved);
        mrShowLoader();
        loadMaintenanceRequestOptionRights().then(function () {
            if (mrIsFinancePage()) {
                restoreMaintenanceFinancePageAfterInit({ fromBFCache: true });
            } else {
                restoreMaintenancePageAfterInit({ fromBFCache: true });
            }
            applyMaintenanceRequestActionRightsToUI();
        }).finally(function () {
            mrHideLoader();
        });
        return;
    }
});

window.addEventListener('load', function () {
    if (mrIsFinancePage()) return;
    if ((page.tab || 'schedule') !== 'schedule') return;
    ensureUpcomingTableColumnLayout();
    if (!scheduleDatasetRows().length && !page.scheduleLocateBusy) {
        locateUpcomingSchedule(undefined, { force: true });
    }
});

function mountFieldSize() {
    if (document.getElementById('mr-field-size')) return;
    const style = document.createElement('style');
    style.id = 'mr-field-size';
    style.textContent = [
        '#mrModule .mr-control { height: 34px !important; min-height: 34px !important; padding: 0 12px !important; line-height: 32px !important; font-size: 13px !important; }',
        '#panelRequest .mr-control:not(textarea) { height: 40px !important; min-height: 40px !important; padding: 0 14px !important; line-height: 1.35 !important; font-size: 14px !important; font-weight: 500 !important; color: #0f172a !important; }',
        '#panelRequest .mr-grid-start .mr-control:not(textarea), #panelRequest .mr-field-compact .mr-control:not(textarea) { height: 32px !important; min-height: 32px !important; padding: 0 10px !important; line-height: 1.2 !important; font-size: 13px !important; border-radius: 8px !important; }',
        '#panelRequest select.mr-control { padding-right: 36px !important; font-weight: 600 !important; }',
        '#panelRequest .mr-grid-start select.mr-control, #panelRequest .mr-field-compact select.mr-control { padding: 0 28px 0 10px !important; }',
        '#panelRequest select.mr-control.is-placeholder { color: #6b7280 !important; font-weight: 500 !important; }',
        '#panelRequest input.mr-control:disabled { color: #1e293b !important; -webkit-text-fill-color: #1e293b !important; opacity: 1 !important; font-weight: 700 !important; }',
        '#panelRequest input.mr-control:disabled::placeholder { color: #94a3b8 !important; -webkit-text-fill-color: #94a3b8 !important; font-weight: 500 !important; opacity: 1 !important; }',
        '#panelRequest .mr-date-native { width: 44px !important; height: 40px !important; min-height: 40px !important; top: 0 !important; right: 0 !important; z-index: 2 !important; }',
        '#panelRequest input.mr-int-hours, #panelClosure input.mr-int-hours { text-align: right !important; -moz-appearance: textfield; }',
        '#panelRequest .mr-assign-grid .mr-assign-downtime { justify-self: end !important; max-width: 132px !important; width: 100% !important; }',
        '#panelRequest input.mr-int-hours::-webkit-outer-spin-button, #panelRequest input.mr-int-hours::-webkit-inner-spin-button, #panelClosure input.mr-int-hours::-webkit-outer-spin-button, #panelClosure input.mr-int-hours::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }',
        '#panelRequest textarea.mr-control { height: auto !important; min-height: 88px !important; padding: 10px 14px !important; line-height: 1.45 !important; font-size: 14px !important; }',
        '#panelRequest #txtProblem.mr-control { display: block !important; width: 100% !important; height: auto !important; min-height: 54px !important; max-height: none !important; padding: 6px 10px !important; font-size: 13px !important; line-height: 1.35 !important; resize: vertical !important; overflow: auto !important; }',
        '#panelRequest #mrSectionDetails .mr-control:not(textarea) { height: 32px !important; min-height: 32px !important; padding: 0 10px !important; line-height: 1.2 !important; font-size: 13px !important; border-radius: 8px !important; }',
        '#panelRequest #mrSectionDetails select.mr-control { padding-right: 28px !important; }',
        '#panelRequest #mrSectionDetails .mr-date .mr-control { padding-right: 36px !important; }',
        '#panelRequest #mrSectionDetails .mr-date.mr-date-fullpick, #panelRequest #mrSectionDetails .mr-date-native { height: 32px !important; min-height: 32px !important; }',
        '#panelRequest #mrSectionDetails .mr-priority-btn { height: 32px !important; min-height: 32px !important; font-size: 13px !important; border-radius: 8px !important; }',
        '#panelRequest #mrSectionDetails #txtProblem.mr-control { min-height: 42px !important; }',
        '#mrModule select.mr-control { padding: 0 32px 0 12px !important; }',
        '#mrModule .mr-date .mr-control { padding: 0 36px 0 12px !important; }',
        '#mrModule .mr-money .mr-control { padding: 0 12px 0 24px !important; }',
        '#mrModule textarea.mr-control { height: auto !important; min-height: 72px !important; padding: 8px 12px !important; line-height: 1.4 !important; font-size: 13px !important; }',
        '#mrModule tr.mr-row-highlight td { background: #ecfdf5 !important; box-shadow: inset 0 0 0 2px #10b981; }',
        '#mrModule .mr-table-wrap { max-height: 240px !important; }',
        '#mrModule .mr-table-wrap th { padding: 8px 12px !important; font-size: 11px !important; line-height: 1.2 !important; letter-spacing: 0.04em !important; }',
        '#mrModule .mr-table-wrap td { padding: 8px 12px !important; font-size: 13px !important; line-height: 1.35 !important; }',
        '#mrModule .mr-empty { padding: 8px 10px !important; }',
        '#mrModule .mr-row-delete { width: 22px !important; height: 22px !important; }',
        '#mrModule .mr-cell { height: 20px !important; min-height: 20px !important; padding: 1px 4px !important; line-height: 18px !important; font-size: 12px !important; }',
        '#mrModule .mr-date-native { width: 34px !important; height: 34px !important; min-height: 34px !important; padding: 0 !important; }',
        '#mrModule .mr-locate-btn { height: 34px !important; min-height: 34px !important; }',
        '#mrModule .mr-type-btn { height: 34px !important; min-height: 34px !important; }',
        '#panelRequest .mr-plan-grid .mr-type-btn { height: 32px !important; min-height: 32px !important; flex: 0 0 auto !important; width: auto !important; padding: 0 14px !important; font-size: 13px !important; }',
        '#mrModule .mr-breakdown-head { color: #7c4dff !important; }',
        '#mrModule select.mr-control:not(.is-placeholder), #mrModule select.mr-cell:not(.is-placeholder) { color: #111827 !important; }',
        '#mrModule select.mr-control option, #mrModule select.mr-cell option { color: #111827 !important; background-color: #fff !important; font-size: 14px !important; font-weight: 600 !important; }',
        '#mrModule select.mr-control option:hover, #mrModule select.mr-control option:focus, #mrModule select.mr-control option:active, #mrModule select.mr-control option:checked, #mrModule select.mr-cell option:hover, #mrModule select.mr-cell option:focus, #mrModule select.mr-cell option:active, #mrModule select.mr-cell option:checked { background: #ede9fe linear-gradient(#ede9fe, #ede9fe) !important; color: #111827 !important; }',
        '#mrModule .mr-planned-head { display: flex !important; align-items: center !important; gap: 12px !important; margin-bottom: 10px !important; }',
        '#mrModule .mr-planned-footer { display: flex !important; justify-content: flex-end !important; margin-top: 10px !important; }',
        '#mrModule .mr-add-spare { display: inline-flex !important; align-items: center !important; gap: 6px !important; height: 34px !important; padding: 0 14px !important; border: 0 !important; border-radius: 10px !important; background: #2563eb !important; color: #fff !important; font-size: 13px !important; font-weight: 700 !important; cursor: pointer !important; }',
        '#mrModule #tblSpares thead th { background: linear-gradient(90deg, #5b4bdb 0%, #6d5efc 100%) !important; color: #fff !important; }',
        '#mrModule #tblSpares .col-no { text-align: center !important; }',
        '#mrModule #tblSpares thead th.col-qty { text-align: left !important; }',
        '#mrModule #tblSpares tbody td.col-qty { text-align: right !important; }',
        '#mrModule #tblSpares .col-del { text-align: center !important; }',
        '#mrModule #tblSpares .mr-spare-action { width: 100% !important; min-height: 34px !important; padding: 0 28px 0 10px !important; font-weight: 600 !important; }',
        '#mrModule #tblSpares .mr-spare-field { height: 34px !important; min-height: 34px !important; padding: 0 10px !important; }',
        '#mrModule #tblSpares .mr-spare-qty { text-align: right !important; font-weight: 600 !important; -moz-appearance: textfield !important; }',
        '#mrModule #tblSpares .mr-spare-qty::-webkit-outer-spin-button, #mrModule #tblSpares .mr-spare-qty::-webkit-inner-spin-button { -webkit-appearance: none !important; margin: 0 !important; }',
        '#mrModule .mr-spare-delete { display: inline-grid !important; place-items: center !important; width: 34px !important; height: 34px !important; margin: 0 auto !important; padding: 0 !important; border: 0 !important; border-radius: 8px !important; background: #e11d48 !important; color: #fff !important; cursor: pointer !important; }',
        '#mrModule .mr-spare-delete svg { display: block !important; width: 16px !important; height: 16px !important; }',
        '#mrModule #tblItems thead th { background: linear-gradient(90deg, #5b4bdb 0%, #6d5efc 100%) !important; color: #fff !important; padding: 8px 10px !important; font-size: 12px !important; }',
        '#mrModule #tblItems tbody td { padding: 10px 14px !important; font-size: 13.5px !important; }',
        '#mrModule #tblItems .col-no { text-align: center !important; }',
        '#mrModule #tblItems .col-del { text-align: center !important; }',
        '#mrModule #tblItems.bizsol-manual-cols, #mrModule #tblSentOut.bizsol-manual-cols { min-width: 100% !important; }',
        '#mrModule #tblItems .mr-spare-field { height: 32px !important; min-height: 32px !important; padding: 0 10px !important; line-height: 30px !important; font-size: 13px !important; border-radius: 8px !important; }',
        '#mrModule #tblItems .mr-spare-field:focus { border-color: #7c4dff !important; box-shadow: 0 0 0 3px rgba(124, 77, 255, 0.14) !important; }',
        '#mrModule #tblItems thead th[data-bizsol-col="qty-used"] { text-align: left !important; }',
        '#mrModule #tblItems tbody td.col-qty-used { text-align: right !important; padding-right: 10px !important; }',
        '#mrModule #tblItems .mr-item-qty { text-align: right !important; font-weight: 600 !important; }',
        '#mrModule #tblSentOut thead th { background: linear-gradient(90deg, #5b4bdb 0%, #6d5efc 100%) !important; color: #fff !important; font-size: 11px !important; padding: 8px 8px !important; }',
        '#mrModule #tblSentOut tbody td { padding: 8px 10px !important; font-size: 13px !important; }',
        '#mrModule #tblSentOut .mr-spare-field { height: 32px !important; min-height: 32px !important; padding: 0 8px !important; font-size: 12.5px !important; }',
        '#mrModule .mr-closure-items-shell.mr-spare-wrap, #mrModule .mr-sent-out-shell.mr-spare-wrap { width: 100% !important; }',
        '#mrModule #tblItems, #mrModule #tblSentOut { width: 100% !important; }',
        '#mrModule #tblSentOut thead th { white-space: normal !important; font-size: 10px !important; padding: 6px 4px !important; text-align: center !important; }',
        '#mrModule #tblSentOut tbody td { padding: 6px 4px !important; }',
        '#mrModule #tblSentOut .mr-spare-field { height: 32px !important; min-height: 32px !important; font-size: 13px !important; line-height: 1.35 !important; padding: 0 8px !important; -webkit-font-smoothing: antialiased !important; }',
        '#mrModule #tblSentOut select.mr-spare-field.is-placeholder { color: #6b7280 !important; font-weight: 500 !important; }',
        '#mrModule #tblSentOut select.mr-spare-field:not(.is-placeholder) { color: #111827 !important; font-weight: 600 !important; }',
        '#mrModule #tblSentOut select.mr-spare-field option { color: #111827 !important; font-size: 14px !important; font-weight: 600 !important; }',
        '#mrModule #tblSentOut td.mr-sent-date-cell, #mrModule #tblSentOut td.mr-sent-return-cell { padding: 4px 3px !important; overflow: hidden !important; vertical-align: middle !important; }',
        '#mrModule #tblSentOut .mr-date-inline.mr-date-inline-fullpick { display: block !important; position: relative !important; width: 100% !important; max-width: 100% !important; min-width: 0 !important; height: 30px !important; min-height: 30px !important; box-sizing: border-box !important; border: 1px solid #d1d5db !important; border-radius: 8px !important; background: #fff !important; overflow: hidden !important; }',
        '#mrModule #tblSentOut .mr-date-inline-fullpick:focus-within { border-color: #7c4dff !important; box-shadow: 0 0 0 3px rgba(124, 77, 255, 0.14) !important; }',
        '#mrModule #tblSentOut .mr-date-inline-fullpick .mr-sent-date-text, #mrModule #tblSentOut .mr-date-inline-fullpick .mr-sent-return-text { display: block !important; width: 100% !important; max-width: 100% !important; height: 28px !important; min-height: 28px !important; margin: 0 !important; padding: 0 24px 0 6px !important; border: 0 !important; box-shadow: none !important; background: transparent !important; font-size: 10px !important; font-weight: 600 !important; line-height: 28px !important; white-space: nowrap !important; overflow: hidden !important; text-overflow: clip !important; box-sizing: border-box !important; }',
        '#mrModule #tblSentOut .mr-date-inline-fullpick .mr-date-inline-icon { position: absolute !important; top: 50% !important; right: 5px !important; width: 18px !important; transform: translateY(-50%) !important; display: flex !important; align-items: center !important; justify-content: center !important; font-size: 11px !important; margin: 0 !important; pointer-events: none !important; z-index: 2 !important; }',
        '#mrModule #paginator-tblUpcoming.paginator { display: flex !important; flex-flow: row nowrap !important; align-items: center !important; justify-content: flex-start !important; gap: 0 !important; width: 100% !important; margin: 0 !important; padding: 4px 8px 5px !important; flex-wrap: nowrap !important; box-sizing: border-box !important; min-height: 0 !important; font-size: 11px !important; }',
        '#mrModule #paginator-tblUpcoming.paginator button { margin: 0 !important; padding: 0 !important; }',
        '#mrModule #paginator-tblUpcoming .mr-pager-bar { display: inline-flex !important; align-items: center !important; gap: 8px !important; flex-wrap: nowrap !important; margin: 0 !important; width: auto !important; max-width: 100% !important; }',
        '#mrModule #paginator-tblUpcoming .page-size-select { display: inline-flex !important; align-items: center !important; gap: 5px !important; margin: 0 !important; flex: 0 0 auto !important; min-width: 0 !important; width: auto !important; }',
        '#mrModule #paginator-tblUpcoming .page-size-select label { margin: 0 !important; white-space: nowrap !important; font-size: 11px !important; }',
        '#mrModule #paginator-tblUpcoming select.pageSize.mr-pager-size, #mrModule #paginator-tblUpcoming select#pageSize-tblUpcoming { width: 72px !important; min-width: 72px !important; max-width: 72px !important; height: 28px !important; margin: 0 !important; margin-top: 0 !important; padding: 0 22px 0 8px !important; flex: 0 0 72px !important; box-sizing: border-box !important; font-size: 12px !important; line-height: 26px !important; text-align: left !important; }',
        '#mrModule #paginator-tblUpcoming .mr-pager-nav { display: inline-flex !important; align-items: center !important; gap: 3px !important; margin: 0 !important; margin-left: 0 !important; flex: 0 0 auto !important; flex-wrap: nowrap !important; min-width: 0 !important; }',
        '#mrModule #paginator-tblUpcoming .mr-pager-info, #mrModule #paginator-tblUpcoming .page-info { margin: 0 4px !important; white-space: nowrap !important; flex-shrink: 0 !important; font-size: 11px !important; }',
        '#mrModule #paginator-tblUpcoming .mr-pager-btn { width: 26px !important; height: 26px !important; flex-shrink: 0 !important; border-radius: 5px !important; }',
        '#mrModule #paginator-tblOpenRequests.paginator { display: flex !important; flex-flow: row nowrap !important; align-items: center !important; justify-content: flex-start !important; gap: 0 !important; width: 100% !important; margin: 0 !important; padding: 4px 8px 5px !important; flex-wrap: nowrap !important; box-sizing: border-box !important; min-height: 0 !important; font-size: 11px !important; }',
        '#mrModule #paginator-tblOpenRequests.paginator button { margin: 0 !important; padding: 0 !important; }',
        '#mrModule #paginator-tblOpenRequests .mr-pager-bar { display: inline-flex !important; align-items: center !important; gap: 8px !important; flex-wrap: nowrap !important; margin: 0 !important; width: auto !important; max-width: 100% !important; }',
        '#mrModule #paginator-tblOpenRequests .page-size-select { display: inline-flex !important; align-items: center !important; gap: 5px !important; margin: 0 !important; flex: 0 0 auto !important; min-width: 0 !important; width: auto !important; }',
        '#mrModule #paginator-tblOpenRequests .page-size-select label { margin: 0 !important; white-space: nowrap !important; font-size: 11px !important; }',
        '#mrModule #paginator-tblOpenRequests select.pageSize.mr-pager-size, #mrModule #paginator-tblOpenRequests select#pageSize-tblOpenRequests { width: 72px !important; min-width: 72px !important; max-width: 72px !important; height: 28px !important; margin: 0 !important; margin-top: 0 !important; padding: 0 22px 0 8px !important; flex: 0 0 72px !important; box-sizing: border-box !important; font-size: 12px !important; line-height: 26px !important; text-align: left !important; }',
        '#mrModule #paginator-tblOpenRequests .mr-pager-nav { display: inline-flex !important; align-items: center !important; gap: 3px !important; margin: 0 !important; flex: 0 0 auto !important; flex-wrap: nowrap !important; min-width: 0 !important; }',
        '#mrModule #paginator-tblOpenRequests .mr-pager-info, #mrModule #paginator-tblOpenRequests .page-info { margin: 0 4px !important; white-space: nowrap !important; flex-shrink: 0 !important; font-size: 11px !important; }',
        '#mrModule #paginator-tblOpenRequests .mr-pager-btn { width: 26px !important; height: 26px !important; flex-shrink: 0 !important; border-radius: 5px !important; }',
        '#panelOpen .mr-open-grid-shell > .mr-open-filters-bar.mr-filters { margin: 0 !important; margin-top: 0 !important; padding: 10px 12px 8px !important; }',
        '#panelOpen .mr-open-table-scroll.table-wrapper { min-height: 0 !important; margin: 0 !important; padding: 0 !important; }',
        '#panelOpen #tblOpenRequests { margin: 0 !important; }',
        '#mrModule #paginator-tblClosedClosure.paginator { display: flex !important; flex-flow: row nowrap !important; align-items: center !important; justify-content: flex-start !important; gap: 0 !important; width: 100% !important; margin: 0 !important; padding: 4px 8px 5px !important; flex-wrap: nowrap !important; box-sizing: border-box !important; min-height: 0 !important; font-size: 11px !important; border-top: 1px solid #e8ecf1 !important; background: #fafbff !important; }',
        '#mrModule #paginator-tblClosedClosure.paginator button { margin: 0 !important; padding: 0 !important; }',
        '#mrModule #paginator-tblClosedClosure .mr-pager-bar { display: inline-flex !important; align-items: center !important; gap: 8px !important; flex-wrap: nowrap !important; margin: 0 !important; width: auto !important; max-width: 100% !important; }',
        '#mrModule #paginator-tblClosedClosure .page-size-select { display: inline-flex !important; align-items: center !important; gap: 5px !important; margin: 0 !important; flex: 0 0 auto !important; min-width: 0 !important; width: auto !important; }',
        '#mrModule #paginator-tblClosedClosure .page-size-select label { margin: 0 !important; white-space: nowrap !important; font-size: 11px !important; }',
        '#mrModule #paginator-tblClosedClosure select.pageSize.mr-pager-size, #mrModule #paginator-tblClosedClosure select#pageSize-tblClosedClosure { width: 72px !important; min-width: 72px !important; max-width: 72px !important; height: 28px !important; margin: 0 !important; margin-top: 0 !important; padding: 0 22px 0 8px !important; flex: 0 0 72px !important; box-sizing: border-box !important; font-size: 12px !important; line-height: 26px !important; text-align: left !important; }',
        '#mrModule #paginator-tblClosedClosure .mr-pager-nav { display: inline-flex !important; align-items: center !important; gap: 3px !important; margin: 0 !important; flex: 0 0 auto !important; flex-wrap: nowrap !important; min-width: 0 !important; }',
        '#mrModule #paginator-tblClosedClosure .mr-pager-info, #mrModule #paginator-tblClosedClosure .page-info { margin: 0 4px !important; white-space: nowrap !important; flex-shrink: 0 !important; font-size: 11px !important; }',
        '#mrModule #paginator-tblClosedClosure .mr-pager-btn { width: 26px !important; height: 26px !important; flex-shrink: 0 !important; border-radius: 5px !important; }',
        '#mrModule #paginator-tblClosedCosting.paginator { display: flex !important; flex-flow: row nowrap !important; align-items: center !important; justify-content: flex-start !important; gap: 0 !important; width: 100% !important; margin: 0 !important; padding: 4px 8px 5px !important; flex-wrap: nowrap !important; box-sizing: border-box !important; min-height: 0 !important; font-size: 11px !important; border-top: 1px solid #e8ecf1 !important; background: #fafbff !important; }',
        '#mrModule #paginator-tblClosedCosting.paginator button { margin: 0 !important; padding: 0 !important; }',
        '#mrModule #paginator-tblClosedCosting .mr-pager-bar { display: inline-flex !important; align-items: center !important; gap: 8px !important; flex-wrap: nowrap !important; margin: 0 !important; width: auto !important; max-width: 100% !important; }',
        '#mrModule #paginator-tblClosedCosting .page-size-select { display: inline-flex !important; align-items: center !important; gap: 5px !important; margin: 0 !important; flex: 0 0 auto !important; min-width: 0 !important; width: auto !important; }',
        '#mrModule #paginator-tblClosedCosting .page-size-select label { margin: 0 !important; white-space: nowrap !important; font-size: 11px !important; }',
        '#mrModule #paginator-tblClosedCosting select.pageSize.mr-pager-size, #mrModule #paginator-tblClosedCosting select#pageSize-tblClosedCosting { width: 72px !important; min-width: 72px !important; max-width: 72px !important; height: 28px !important; margin: 0 !important; margin-top: 0 !important; padding: 0 22px 0 8px !important; flex: 0 0 72px !important; box-sizing: border-box !important; font-size: 12px !important; line-height: 26px !important; text-align: left !important; }',
        '#mrModule #paginator-tblClosedCosting .mr-pager-nav { display: inline-flex !important; align-items: center !important; gap: 3px !important; margin: 0 !important; flex: 0 0 auto !important; flex-wrap: nowrap !important; min-width: 0 !important; }',
        '#mrModule #paginator-tblClosedCosting .mr-pager-info, #mrModule #paginator-tblClosedCosting .page-info { margin: 0 4px !important; white-space: nowrap !important; flex-shrink: 0 !important; font-size: 11px !important; }',
        '#mrModule #paginator-tblClosedCosting .mr-pager-btn { width: 26px !important; height: 26px !important; flex-shrink: 0 !important; border-radius: 5px !important; }',
        '#mrModule .mr-tab[data-tab="closure"].is-closure-locked { opacity: 0.55 !important; cursor: not-allowed !important; }',
        '#mrModule .mr-tab.is-tab-rights-locked:not(.is-active) { opacity: 0.45 !important; cursor: not-allowed !important; filter: grayscale(0.12); }'
    ].join('\n');
    document.body.appendChild(style);
}

function refreshBizsolTableColumnResize(tableId) {
    if (typeof window.jQuery === 'undefined') return;
    const $table = window.jQuery('#' + tableId);
    if (!$table.length || !$table.hasClass('bizsol-col-expand')) return;
    if (!window['columnWidthsReady_' + tableId]) {
        if (typeof window.bizsolEnableManualColumnExpand === 'function') {
            window.bizsolEnableManualColumnExpand(tableId);
        } else if (typeof window.bizsolBindManualColumnExpand === 'function') {
            window.bizsolBindManualColumnExpand(tableId);
        }
        return;
    }
    if (typeof window.bizsolApplyManualColumnWidths === 'function') {
        window.bizsolApplyManualColumnWidths(tableId);
    }
}

function upcomingColumnWidthTotal(tableId) {
    const widths = window['columnWidths_' + tableId];
    if (!widths || typeof widths !== 'object') return 0;
    return Object.keys(widths).reduce(function (sum, key) {
        return sum + (parseInt(widths[key], 10) || 0);
    }, 0);
}

function resetUpcomingColumnWidthSnapshotIfNeeded() {
    const tableId = UPCOMING_TABLE_ID;
    const panel = document.getElementById('panelSchedule');
    if (!panel || panel.classList.contains('is-hidden')) return false;
    const body = document.getElementById(UPCOMING_BODY_ID);
    const hasRows = !!(body && body.querySelector('tr[data-row-key]'));
    const ready = !!window['columnWidthsReady_' + tableId];
    const total = upcomingColumnWidthTotal(tableId);
    if (!hasRows) return false;
    if (!ready || total < 360) {
        delete window['columnWidthsReady_' + tableId];
        delete window['columnWidths_' + tableId];
        return true;
    }
    return false;
}

function clipUpcomingScheduleActionCellsOverflow() {
    const table = document.getElementById(UPCOMING_TABLE_ID);
    if (!table) return;
    table.querySelectorAll('td.col-schedule-action.bizsol-action-cell').forEach(function (cell) {
        cell.style.overflow = 'hidden';
        cell.style.textOverflow = 'clip';
    });
}

function ensureUpcomingActionColumnMinWidth() {
    const tableId = UPCOMING_TABLE_ID;
    const widths = window['columnWidths_' + tableId];
    if (!widths || !window['columnWidthsReady_' + tableId]) return;
    const actionKey = '__bizsol_action__';
    const minAction = 108;
    if (!widths[actionKey] || widths[actionKey] < minAction) {
        widths[actionKey] = minAction;
        if (typeof window.bizsolApplyManualColumnWidths === 'function') {
            window.bizsolApplyManualColumnWidths(tableId);
        }
    }
}

function fitUpcomingScheduleTableInViewport() {
    const scroll = document.getElementById('mrScheduleTableScroll');
    const table = document.getElementById(UPCOMING_TABLE_ID);
    if (!scroll || !table) return;
    const clientW = scroll.clientWidth;
    if (clientW <= 0) return;
    const outerW = table.getBoundingClientRect().width;
    if (outerW <= clientW + 1) {
        table.style.maxWidth = '100%';
        if (!table.classList.contains('bizsol-manual-cols')) {
            table.style.width = '100%';
        }
    }
}

function copyUpcomingScheduleHeaderLayout() {
    const head = document.getElementById(UPCOMING_HEADER_TABLE_ID);
    if (!head) return;
    const main = document.getElementById(UPCOMING_TABLE_ID);
    const inner = document.getElementById('mrScheduleTheadInner');
    const scroll = document.getElementById('mrScheduleTableScroll');
    if (!main) return;
    const mainThs = main.querySelectorAll('thead th');
    const headThs = head.querySelectorAll('thead th');
    mainThs.forEach(function (th, i) {
        const mirror = headThs[i];
        if (!mirror) return;
        mirror.style.boxSizing = th.style.boxSizing || 'border-box';
        mirror.style.width = th.style.width || '';
        mirror.style.minWidth = th.style.minWidth || '';
        mirror.style.maxWidth = th.style.maxWidth || '';
    });
    head.style.width = main.style.width || '100%';
    if (inner && scroll) {
        const gutter = Math.max(0, scroll.offsetWidth - scroll.clientWidth);
        inner.style.paddingRight = gutter ? gutter + 'px' : '';
        inner.scrollLeft = scroll.scrollLeft;
    }
}

function bindUpcomingScheduleHeaderScrollSync() {
    const scroll = document.getElementById('mrScheduleTableScroll');
    const inner = document.getElementById('mrScheduleTheadInner');
    if (!scroll || !inner || scroll.dataset.mrHeadScrollSync) return;
    scroll.dataset.mrHeadScrollSync = '1';
    scroll.addEventListener('scroll', function () {
        inner.scrollLeft = scroll.scrollLeft;
    }, { passive: true });
    if (typeof ResizeObserver !== 'undefined') {
        const ro = new ResizeObserver(function () { copyUpcomingScheduleHeaderLayout(); });
        ro.observe(scroll);
    }
    if (!document.body.dataset.mrScheduleColResizeCopy) {
        document.body.dataset.mrScheduleColResizeCopy = '1';
        document.addEventListener('mouseup', function () {
            if (document.body.classList.contains('bizsol-col-resizing')) return;
            if (document.getElementById('panelSchedule') && !document.getElementById('panelSchedule').classList.contains('is-hidden')) {
                copyUpcomingScheduleHeaderLayout();
            }
        });
    }
}

const UPCOMING_SCHEDULE_COL_RATIO = {
    machine: 12,
    plan: 8,
    periodicity: 16,
    'last-done': 10,
    'next-due': 10,
    'due-in': 18,
    priority: 13,
    __bizsol_action__: 13
};

function seedUpcomingScheduleColumnWidths() {
    const tableId = UPCOMING_TABLE_ID;
    if (window['columnWidthsReady_' + tableId]) return false;
    const scroll = document.getElementById('mrScheduleTableScroll');
    const table = document.getElementById(tableId);
    if (!scroll || !table || scroll.clientWidth <= 0) return false;
    const containerW = scroll.clientWidth;
    const widths = {};
    const keys = [];
    table.querySelectorAll('thead tr:first-child th').forEach(function (th) {
        const col = th.getAttribute('data-bizsol-col');
        if (!col || th.style.display === 'none') return;
        keys.push(col);
    });
    if (!keys.length) return false;
    let sum = 0;
    keys.forEach(function (col) {
        const ratio = UPCOMING_SCHEDULE_COL_RATIO[col] || 10;
        const w = Math.max(48, Math.round(containerW * ratio / 100));
        widths[col] = w;
        sum += w;
    });
    const gap = containerW - sum;
    if (gap !== 0) {
        const absorb = keys.indexOf('due-in') >= 0 ? 'due-in' : keys[keys.length - 1];
        widths[absorb] = Math.max(48, (widths[absorb] || 48) + gap);
    }
    window['columnWidths_' + tableId] = widths;
    window['columnWidthsReady_' + tableId] = true;
    return true;
}

function stretchUpcomingScheduleTableToContainer() {
    const tableId = UPCOMING_TABLE_ID;
    const scroll = document.getElementById('mrScheduleTableScroll');
    const widths = window['columnWidths_' + tableId];
    if (!scroll || !widths || !window['columnWidthsReady_' + tableId]) return;
    const clientW = scroll.clientWidth;
    if (clientW <= 0) return;
    const sum = upcomingColumnWidthTotal(tableId);
    if (sum >= clientW - 2) return;
    const absorb = widths['due-in'] != null ? 'due-in' : Object.keys(widths)[0];
    widths[absorb] = Math.max(48, (parseInt(widths[absorb], 10) || 48) + (clientW - sum));
    if (typeof window.bizsolApplyManualColumnWidths === 'function') {
        window.bizsolApplyManualColumnWidths(tableId);
    }
}

function ensureUpcomingTableColumnLayout() {
    if (typeof window.jQuery === 'undefined') return;
    resetUpcomingColumnWidthSnapshotIfNeeded();
    const run = function () {
        seedUpcomingScheduleColumnWidths();
        if (!window['columnWidthsReady_' + UPCOMING_TABLE_ID]) {
            refreshBizsolTableColumnResize(UPCOMING_TABLE_ID);
        } else {
            if (typeof window.bizsolBindManualColumnExpand === 'function') {
                window.bizsolBindManualColumnExpand(UPCOMING_TABLE_ID);
            }
            refreshBizsolTableColumnResize(UPCOMING_TABLE_ID);
        }
        ensureUpcomingActionColumnMinWidth();
        stretchUpcomingScheduleTableToContainer();
        fitUpcomingScheduleTableInViewport();
        clipUpcomingScheduleActionCellsOverflow();
    };
    if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(function () { requestAnimationFrame(run); });
    } else {
        run();
    }
}

function refreshUpcomingScheduleColumnResize() {
    ensureUpcomingTableColumnLayout();
}

function closureGridScrollHost(tableId) {
    const table = document.getElementById(tableId);
    return table ? table.closest('.mr-spare-wrap') : null;
}

function closureGridLayoutPanelVisible(tableId) {
    const table = document.getElementById(tableId);
    if (!table) return false;
    const panel = table.closest('.mr-panel');
    if (panel && panel.classList.contains('is-hidden')) return false;
    const host = closureGridScrollHost(tableId);
    return !!(host && host.clientWidth > 0);
}

function resetClosureGridColumnSnapshotIfNeeded(tableId) {
    if (!closureGridLayoutPanelVisible(tableId)) return false;
    const host = closureGridScrollHost(tableId);
    if (!host) return false;
    const ready = !!window['columnWidthsReady_' + tableId];
    const total = closureGridColumnTotal(tableId);
    const clientW = host.clientWidth;
    if (!ready || total < clientW - 4) {
        delete window['columnWidthsReady_' + tableId];
        delete window['columnWidths_' + tableId];
        return true;
    }
    return false;
}

function ensureClosureGridTableExpand(table) {
    if (!table) return;
    table.classList.add('fixed-width-table', 'bizsol-col-expand');
    const legacyGroup = table.querySelector('colgroup');
    if (legacyGroup) legacyGroup.remove();
}

function closureGridColumnTotal(tableId) {
    return upcomingColumnWidthTotal(tableId);
}

function seedClosureGridColumnWidths(tableId, ratioMap) {
    if (window['columnWidthsReady_' + tableId]) return false;
    const host = closureGridScrollHost(tableId);
    const table = document.getElementById(tableId);
    if (!host || !table || host.clientWidth <= 0) return false;
    const containerW = host.clientWidth;
    const widths = {};
    const keys = [];
    table.querySelectorAll('thead tr:first-child th').forEach(function (th) {
        const col = th.getAttribute('data-bizsol-col');
        if (!col || th.style.display === 'none') return;
        keys.push(col);
    });
    if (!keys.length) return false;
    const ratioSum = keys.reduce(function (sum, col) {
        return sum + (ratioMap);
    }, 0);
    let allocated = 0;
    keys.forEach(function (col, idx) {
        const ratio = ratioMap;
        let w = Math.max(col === '__row_no__' ? 36 : 48, Math.round(containerW * ratio / ratioSum));
        if (col === 'sent-date' || col === 'expected-return') w = Math.max(122, w);
        if (col === '__bizsol_action__') w = Math.max(44, w);
        widths[col] = w;
        allocated += w;
    });
    const gap = containerW - allocated;
    if (gap !== 0) {
        const absorb = keys.indexOf('item-name') >= 0 ? 'item-name'
            : (keys.indexOf('item-part') >= 0 ? 'item-part' : keys[Math.max(0, keys.length - 2)]);
        widths[absorb] = Math.max(48, (widths[absorb] || 48) + gap);
    }
    window['columnWidths_' + tableId] = widths;
    window['columnWidthsReady_' + tableId] = true;
    return true;
}

function stretchClosureGridTableToContainer(tableId) {
    const host = closureGridScrollHost(tableId);
    const widths = window['columnWidths_' + tableId];
    if (!host || !widths || !window['columnWidthsReady_' + tableId]) return;
    const clientW = host.clientWidth;
    if (clientW <= 0) return;
    const sum = closureGridColumnTotal(tableId);
    if (sum >= clientW - 2) return;
    const absorbKey = widths['item-name'] != null ? 'item-name'
        : (widths['item-part'] != null ? 'item-part' : Object.keys(widths)[0]);
    widths[absorbKey] = Math.max(48, (parseInt(widths[absorbKey], 10) || 48) + (clientW - sum));
    if (typeof window.bizsolApplyManualColumnWidths === 'function') {
        window.bizsolApplyManualColumnWidths(tableId);
    }
}

function ensureClosureGridColumnLayout(tableId, ratioMap) {
    if (typeof window.jQuery === 'undefined') return;
    const run = function () {
        ensureClosureGridTableExpand(document.getElementById(tableId));
        resetClosureGridColumnSnapshotIfNeeded(tableId);
        seedClosureGridColumnWidths(tableId, ratioMap);
        if (!window['columnWidthsReady_' + tableId]) {
            refreshBizsolTableColumnResize(tableId);
        } else {
            if (typeof window.bizsolBindManualColumnExpand === 'function') {
                window.bizsolBindManualColumnExpand(tableId);
            }
            refreshBizsolTableColumnResize(tableId);
        }
        const actionKey = '__bizsol_action__';
        const widths = window['columnWidths_' + tableId];
        if (widths && window['columnWidthsReady_' + tableId] && (!widths[actionKey] || widths[actionKey] < 44)) {
            widths[actionKey] = 44;
            if (typeof window.bizsolApplyManualColumnWidths === 'function') {
                window.bizsolApplyManualColumnWidths(tableId);
            }
        }
        stretchClosureGridTableToContainer(tableId);
        if (tableId === SENT_OUT_TABLE_ID) {
            ensureSentOutDateColumnsMinWidth();
            wireSentOutDatePickerCells();
        }
    };
    if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(function () { requestAnimationFrame(run); });
    } else {
        run();
    }
}
function ensureSentOutDateColumnsMinWidth() {
    const tableId = SENT_OUT_TABLE_ID;
    const widths = window['columnWidths_' + tableId];
    if (!widths || !window['columnWidthsReady_' + tableId]) return;
    let changed = false;
    ['sent-date', 'expected-return'].forEach(function (key) {
        if (!widths[key] || widths[key] < 114) {
            widths[key] = 114;
            changed = true;
        }
    });
    if (changed && typeof window.bizsolApplyManualColumnWidths === 'function') {
        window.bizsolApplyManualColumnWidths(tableId);
    }
}

function refreshPlannedSparesColumnResize() {
    ensureClosureGridColumnLayout(PLANNED_SPARES_TABLE_ID);
}

function refreshClosureGridsColumnResize() {
}

function bindMrModuleTableScrollStability() {
    const hosts = document.querySelectorAll(
        '#mrModule .mr-schedule-table-scroll, #mrModule .mr-open-table-scroll, #mrModule .mr-report-table-wrap'
    );
    hosts.forEach(function (el) {
        if (el.dataset.mrScrollStable) return;
        el.dataset.mrScrollStable = '1';
        el.addEventListener('wheel', function (event) {
            if (el.scrollHeight <= el.clientHeight + 1) return;
            const dy = event.deltaY;
            if (!dy) return;
            const maxTop = el.scrollHeight - el.clientHeight;
            const atTop = el.scrollTop <= 0;
            const atBottom = el.scrollTop >= maxTop - 1;
            if ((dy < 0 && atTop) || (dy > 0 && atBottom)) {
                event.preventDefault();
            }
        }, { passive: false });
    });
}

const OPEN_REQUESTS_COL_RATIO = {
    request: 8,
    machine: 10,
    type: 7,
    'problem-plan': 15,
    raised: 6,
    'assigned-to': 12,
    priority: 8,
    status: 9,
    target: 6,
    __bizsol_action__: 19
};

const OPEN_QUEUE_ACTION_COL_MIN = 120;

function seedOpenRequestsColumnWidths() {
    const tableId = OPEN_TABLE_ID;
    if (window['columnWidthsReady_' + tableId]) return false;
    const scroll = document.getElementById('mrOpenTableScroll');
    const table = document.getElementById(tableId);
    if (!scroll || !table || scroll.clientWidth <= 0) return false;
    const containerW = scroll.clientWidth;
    const widths = {};
    const keys = [];
    table.querySelectorAll('thead tr:first-child th').forEach(function (th) {
        const col = th.getAttribute('data-bizsol-col');
        if (!col || th.style.display === 'none') return;
        keys.push(col);
    });
    if (!keys.length) return false;
    const ratioSum = keys.reduce(function (sum, col) {
        return sum + (OPEN_REQUESTS_COL_RATIO[col] || 8);
    }, 0);
    let allocated = 0;
    keys.forEach(function (col) {
        const ratio = OPEN_REQUESTS_COL_RATIO[col] || 8;
        let w = Math.max(48, Math.round(containerW * ratio / ratioSum));
        if (col === '__bizsol_action__') w = Math.max(OPEN_QUEUE_ACTION_COL_MIN, w);
        widths[col] = w;
        allocated += w;
    });
    const gap = containerW - allocated;
    if (gap !== 0) {
        const absorb = keys.indexOf('problem-plan') >= 0 ? 'problem-plan' : keys[keys.length - 2];
        widths[absorb] = Math.max(48, (widths[absorb] || 48) + gap);
    }
    window['columnWidths_' + tableId] = widths;
    window['columnWidthsReady_' + tableId] = true;
    return true;
}

function ensureOpenRequestsActionColumnMinWidth() {
    const tableId = OPEN_TABLE_ID;
    const widths = window['columnWidths_' + tableId];
    if (!widths || !window['columnWidthsReady_' + tableId]) return;
    const actionKey = '__bizsol_action__';
    if (!widths[actionKey] || widths[actionKey] < OPEN_QUEUE_ACTION_COL_MIN) {
        widths[actionKey] = OPEN_QUEUE_ACTION_COL_MIN;
        if (typeof window.bizsolApplyManualColumnWidths === 'function') {
            window.bizsolApplyManualColumnWidths(tableId);
        }
    }
}

function stretchOpenRequestsTableToContainer() {
    const tableId = OPEN_TABLE_ID;
    const scroll = document.getElementById('mrOpenTableScroll');
    const widths = window['columnWidths_' + tableId];
    if (!scroll || !widths || !window['columnWidthsReady_' + tableId]) return;
    const clientW = scroll.clientWidth;
    if (clientW <= 0) return;
    const sum = upcomingColumnWidthTotal(tableId);
    if (sum >= clientW - 2) return;
    const absorb = widths['problem-plan'] != null ? 'problem-plan' : Object.keys(widths)[0];
    widths[absorb] = Math.max(48, (parseInt(widths[absorb], 10) || 48) + (clientW - sum));
    if (typeof window.bizsolApplyManualColumnWidths === 'function') {
        window.bizsolApplyManualColumnWidths(tableId);
    }
}

function clipOpenQueueActionCellsOverflow(tableId) {
    const table = document.getElementById(tableId);
    if (!table) return;
    table.querySelectorAll('td.col-open-action.bizsol-action-cell').forEach(function (cell) {
        if (tableId === OPEN_TABLE_ID) {
            cell.style.overflow = 'visible';
            cell.style.textOverflow = 'clip';
            return;
        }
        cell.style.overflow = 'hidden';
        cell.style.textOverflow = 'clip';
    });
}

function ensureOpenRequestsTableColumnLayout() {
    if (typeof window.jQuery === 'undefined') return;
    const tableId = OPEN_TABLE_ID;
    const run = function () {
        seedOpenRequestsColumnWidths();
        if (!window['columnWidthsReady_' + tableId]) {
            refreshBizsolTableColumnResize(tableId);
        } else {
            if (typeof window.bizsolBindManualColumnExpand === 'function') {
                window.bizsolBindManualColumnExpand(tableId);
            }
            refreshBizsolTableColumnResize(tableId);
        }
        ensureOpenRequestsActionColumnMinWidth();
        stretchOpenRequestsTableToContainer();
        clipOpenQueueActionCellsOverflow(tableId);
    };
    if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(function () { requestAnimationFrame(run); });
    } else {
        run();
    }
}

function refreshOpenRequestsColumnResize() {
    ensureOpenRequestsTableColumnLayout();
}

function ensureClosedQueueActionColumnMinWidth() {
    const tableId = CLOSED_TABLE_ID;
    const widths = window['columnWidths_' + tableId];
    if (!widths || !window['columnWidthsReady_' + tableId]) return;
    const actionKey = '__bizsol_action__';
    if (!widths[actionKey] || widths[actionKey] < OPEN_QUEUE_ACTION_COL_MIN) {
        widths[actionKey] = OPEN_QUEUE_ACTION_COL_MIN;
        if (typeof window.bizsolApplyManualColumnWidths === 'function') {
            window.bizsolApplyManualColumnWidths(tableId);
        }
    }
}

function refreshClosedClosureColumnResize() {
    refreshBizsolTableColumnResize(CLOSED_TABLE_ID);
    ensureClosedQueueActionColumnMinWidth();
    clipOpenQueueActionCellsOverflow(CLOSED_TABLE_ID);
}

function refreshClosedCostingColumnResize() {
    refreshBizsolTableColumnResize(CLOSED_COST_TABLE_ID);
}

function refreshReportColumnResize() {
    refreshBizsolTableColumnResize(REPORT_TABLE_ID);
}

function bindFinancePageControls() {
    const root = document.getElementById('mrModule');
    if (!root || root.dataset.mrFinanceBound === '1') return;
    if (!document.getElementById('panelClosedClosure') && !document.getElementById('panelCosting') && !document.getElementById('panelReport')) {
        return;
    }
    root.dataset.mrFinanceBound = '1';
    refreshClosedClosureColumnResize();
    refreshClosedCostingColumnResize();
    refreshReportColumnResize();
    const closedBody = document.getElementById('tblClosedClosureBody');
    if (closedBody && closedBody.dataset.mrClosedClosureClickBound !== '1') {
        closedBody.dataset.mrClosedClosureClickBound = '1';
        closedBody.addEventListener('click', onClosedClosureTableClick);
    }
    const closedType = document.getElementById('ddlClosedType');
    if (closedType) closedType.addEventListener('change', renderClosedClosureFromFilter);
    const closedPriority = document.getElementById('ddlClosedPriority');
    if (closedPriority) closedPriority.addEventListener('change', renderClosedClosureFromFilter);
    const closedMachine = document.getElementById('ddlClosedMachine');
    if (closedMachine) closedMachine.addEventListener('change', renderClosedClosureFromFilter);
    const btnClosedBackOpen = document.getElementById('btnClosedBackOpen');
    if (btnClosedBackOpen) btnClosedBackOpen.addEventListener('click', function () {
        mrGoToMainModule('open');
    });
    const closedCostBody = document.getElementById('tblClosedCostingBody');
    if (closedCostBody) closedCostBody.addEventListener('click', function (event) {
        const viewBtn = event.target.closest('.mr-closed-view');
        if (!viewBtn) return;
        const code = parseIntOr0(viewBtn.dataset.code);
        openCostingForClosedRequest(code, {
            code: code,
            requestNo: viewBtn.dataset.requestNo || '',
            machine: viewBtn.dataset.machine || '',
            problem: viewBtn.dataset.problem || '',
            returnTab: 'closedCosting'
        });
    });
    const closedCostType = document.getElementById('ddlClosedCostType');
    if (closedCostType) closedCostType.addEventListener('change', renderClosedCostingFromFilter);
    const closedCostPriority = document.getElementById('ddlClosedCostPriority');
    if (closedCostPriority) closedCostPriority.addEventListener('change', renderClosedCostingFromFilter);
    const closedCostMachine = document.getElementById('ddlClosedCostMachine');
    if (closedCostMachine) closedCostMachine.addEventListener('change', renderClosedCostingFromFilter);
    const btnClosedCostBack = document.getElementById('btnClosedCostBack');
    if (btnClosedCostBack) btnClosedCostBack.addEventListener('click', function () { showTab('costing'); });
    const btnCostDraft = document.getElementById('btnCostDraft');
    if (btnCostDraft) btnCostDraft.addEventListener('click', function () { saveCosting('Draft'); });
    const btnPostCost = document.getElementById('btnPostCost');
    if (btnPostCost) btnPostCost.addEventListener('click', function () { saveCosting('Post'); });
    bindDateField('txtReportFrom', 'txtReportFromNative');
    bindDateField('txtReportTo', 'txtReportToNative');
    bindReportDateReload('txtReportFrom', 'txtReportFromNative');
    bindReportDateReload('txtReportTo', 'txtReportToNative');
    bindReportFilterEnterKey();
    const btnShowReport = document.getElementById('btnShowReport');
    if (btnShowReport) btnShowReport.addEventListener('click', loadReportFromFilters);
    const btnReportCsv = document.getElementById('btnReportExportCsv');
    if (btnReportCsv) btnReportCsv.addEventListener('click', exportReportCsv);
    const btnReportPrint = document.getElementById('btnReportPrint');
    if (btnReportPrint) btnReportPrint.addEventListener('click', function () { window.print(); });
    const ddlReportGroupBy = document.getElementById('ddlReportGroupBy');
    if (ddlReportGroupBy) ddlReportGroupBy.addEventListener('change', loadReportFromFilters);
    const ddlReportMachine = document.getElementById('ddlReportMachine');
    if (ddlReportMachine) ddlReportMachine.addEventListener('change', loadReportFromFilters);
    document.querySelectorAll('#mrModule select.mr-control').forEach(function (select) {
        select.addEventListener('change', function () {
            markPlaceholder(select);
            select.classList.remove('is-invalid');
        });
        markPlaceholder(select);
    });
    ['txtLabourRate', 'txtVendorCharge', 'txtMiscCharge'].forEach(function (id) {
        const input = document.getElementById(id);
        if (!input) return;
        input.addEventListener('input', function (event) {
            event.target.value = event.target.value.replace(/[^\d.]/g, '');
            paintTotal();
        });
    });
    const panelCosting = document.getElementById('panelCosting');
    if (panelCosting) {
        panelCosting.addEventListener('click', function (event) {
            const remove = event.target.closest('#tblCostBody .mr-cost-delete');
            if (!remove) return;
            const row = remove.closest('tr');
            const index = row ? Number(row.dataset.index) : -1;
            if (index < 0) return;
            const item = page.costItems[index];
            if (item && isCostItemClosureLocked(item)) {
                toastr.info('This line was carried from closure and cannot be removed.');
                return;
            }
            page.costItems.splice(index, 1);
            renderCostSheet();
        });
        panelCosting.addEventListener('change', function (event) {
            const item = costItemAt(event.target);
            if (!item) return;
            if (event.target.classList.contains('mr-cost-uom')) {
                const uomOpt = event.target.options[event.target.selectedIndex];
                item.uomMaster_Code = event.target.value;
                item.unit = uomOpt ? uomOpt.text : event.target.value;
            }
        });
        panelCosting.addEventListener('input', function (event) {
            const item = costItemAt(event.target);
            if (!item) return;
            if (event.target.classList.contains('mr-cost-rate')) {
                event.target.value = event.target.value.replace(/[^\d.]/g, '');
                item.rate = event.target.value;
                paintTotal();
                return;
            }
            if (isCostItemClosureLocked(item)) return;
            if (event.target.classList.contains('mr-cost-code')) item.itemCode = event.target.value;
            if (event.target.classList.contains('mr-cost-name')) item.itemName = event.target.value;
            if (event.target.classList.contains('mr-cost-qty')) {
                event.target.value = event.target.value.replace(/[^\d.]/g, '');
                item.qtyUsed = event.target.value;
                paintTotal();
            }
        });
        panelCosting.addEventListener('keydown', function (event) {
            if (event.key !== 'Enter') return;
            const code = event.target.closest('.mr-cost-code');
            const name = event.target.closest('.mr-cost-name');
            const qty = event.target.closest('.mr-cost-qty');
            const rate = event.target.closest('.mr-cost-rate');
            if (!code && !name && !qty && !rate) return;
            event.preventDefault();
            if (code) onCostItemCodeEnter(code);
            else if (name) onCostItemNameEnter(name);
            else if (qty) onCostItemQtyEnter(qty);
            else onCostItemRateEnter(rate);
        });
    }
}

function bindPage() {
    document.querySelectorAll('.mr-tab').forEach(function (button) {
        button.addEventListener('click', function (event) {
            event.preventDefault();
            event.stopPropagation();
            const nextTab = button.dataset.tab;
            if (nextTab === 'closure' && (!page.closureAccessGranted || !page.masterCode)) {
                toastr.info('Use Open Requests \u2192 Close \u2192 on a row first.');
                showTab('open', { userTabClick: true });
                return;
            }
            showTab(nextTab, { userTabClick: true });
        });
    });
    bindFinancePageControls();
    if (mrIsFinancePage()) return;
    const scheduleWindow = document.getElementById('ddlScheduleWindow');
    if (scheduleWindow) scheduleWindow.addEventListener('change', function () {
        page.schedulePage = 1;
        renderScheduleFromFilter();
        saveMaintenancePageState();
    });
    const scheduleType = document.getElementById('ddlScheduleType');
    if (scheduleType) scheduleType.addEventListener('change', function () {
        page.schedulePage = 1;
        renderScheduleFromFilter();
        saveMaintenancePageState();
    });
    const schedulePriority = document.getElementById('ddlSchedulePriority');
    if (schedulePriority) schedulePriority.addEventListener('change', function () {
        page.schedulePage = 1;
        renderScheduleFromFilter();
        saveMaintenancePageState();
    });
    const scheduleMachine = document.getElementById('ddlScheduleMachine');
    if (scheduleMachine) {
        scheduleMachine.addEventListener('change', function () {
            page.schedulePage = 1;
            renderScheduleFromFilter();
            saveMaintenancePageState();
        });
    }
    const btnLocateSchedule = document.getElementById('btnLocateUpcomingSchedule');
    if (btnLocateSchedule) {
        btnLocateSchedule.addEventListener('click', function () {
            const machineEl = document.getElementById('ddlScheduleMachine');
            locateUpcomingSchedule(machineEl ? parseIntOr0(machineEl.value) : 0, { force: true });
        });
    }
    const reviewOverdue = document.getElementById('btnReviewOverdue');
    if (reviewOverdue) reviewOverdue.addEventListener('click', function () {
        const windowSelect = document.getElementById('ddlScheduleWindow');
        if (windowSelect) windowSelect.value = 'overdue';
        renderScheduleFromFilter();
    });
    const raiseOverdue = document.getElementById('btnRaiseOverdue');
    if (raiseOverdue) raiseOverdue.addEventListener('click', function () {
        const overdue = (page.upcoming || [])
            .slice()
            .sort(function (a, b) { return scheduleDays(a) - scheduleDays(b); })
            .filter(function (row) { return scheduleDays(row) < 0; });
        if (overdue.length) raiseRequestFromScheduleRow(overdue[0]);
        else showTab('request');
    });
    bindMrModuleTableScrollStability();
    refreshUpcomingScheduleColumnResize();
    refreshOpenRequestsColumnResize();
    refreshClosedClosureColumnResize();
    refreshClosedCostingColumnResize();
    const upcomingBody = document.getElementById('tblUpcomingBody');
    if (upcomingBody) upcomingBody.addEventListener('click', function (event) {
        const editRaisedBtn = event.target.closest('.mr-schedule-raised-edit');
        if (editRaisedBtn) {
            if (editRaisedBtn.disabled || editRaisedBtn.getAttribute('aria-disabled') === 'true') return;
            const trEdit = editRaisedBtn.closest('tr');
            const keyEdit = trEdit ? trEdit.getAttribute('data-row-key') : '';
            const scheduleRowEdit = findUpcomingRowByKey(keyEdit);
            if (scheduleRowEdit) editRaisedScheduleRow(scheduleRowEdit);
            return;
        }
        const deleteRaisedBtn = event.target.closest('.mr-schedule-raised-delete');
        if (deleteRaisedBtn) {
            const tr = deleteRaisedBtn.closest('tr');
            const key = tr ? tr.getAttribute('data-row-key') : '';
            const scheduleRow = findUpcomingRowByKey(key);
            if (scheduleRow) deleteRaisedScheduleRow(scheduleRow);
            return;
        }
        const button = event.target.closest('.mr-raise');
        if (!button) return;
        const row = resolveUpcomingRowFromRaiseButton(button);
        if (row) raiseRequestFromScheduleRow(row);
    });
    const openBody = document.getElementById('tblOpenRequestsBody');
    if (openBody) openBody.addEventListener('click', function (event) {
        const editClosureBtn = event.target.closest('.mr-open-closure-edit');
        if (editClosureBtn) {
            if (editClosureBtn.disabled || editClosureBtn.getAttribute('aria-disabled') === 'true') return;
            const editCode = parseIntOr0(editClosureBtn.dataset.code);
            openRequestForClosure(editCode, {
                code: editCode,
                requestNo: editClosureBtn.dataset.requestNo || '',
                machine: editClosureBtn.dataset.machine || '',
                problem: editClosureBtn.dataset.problem || ''
            }, { editCompleted: true });
            return;
        }
        const deleteOpenBtn = event.target.closest('.mr-open-request-delete');
        if (deleteOpenBtn) {
            if (deleteOpenBtn.disabled || deleteOpenBtn.getAttribute('aria-disabled') === 'true') return;
            deleteOpenRequest(parseIntOr0(deleteOpenBtn.dataset.code), {
                requestNo: deleteOpenBtn.dataset.requestNo || ''
            });
            return;
        }
        const closeBtn = event.target.closest('.mr-open-close');
        if (closeBtn) {
            if (closeBtn.disabled || closeBtn.getAttribute('aria-disabled') === 'true') {
                toastr.info('Closure is already completed — use Edit to change items.');
                return;
            }
            const code = parseIntOr0(closeBtn.dataset.code);
            openRequestForClosure(code, {
                code: code,
                requestNo: closeBtn.dataset.requestNo || '',
                machine: closeBtn.dataset.machine || '',
                problem: closeBtn.dataset.problem || ''
            });
            return;
        }
    });
    const openStatus = document.getElementById('ddlOpenStatus');
    if (openStatus) openStatus.addEventListener('change', renderOpenRequestsFromFilter);
    const openType = document.getElementById('ddlOpenType');
    if (openType) openType.addEventListener('change', renderOpenRequestsFromFilter);
    const openPriority = document.getElementById('ddlOpenPriority');
    if (openPriority) openPriority.addEventListener('change', renderOpenRequestsFromFilter);
    const openMachine = document.getElementById('ddlOpenMachine');
    if (openMachine) openMachine.addEventListener('change', renderOpenRequestsFromFilter);
    const closedBody = document.getElementById('tblClosedClosureBody');
    if (closedBody && closedBody.dataset.mrClosedClosureClickBound !== '1') {
        closedBody.dataset.mrClosedClosureClickBound = '1';
        closedBody.addEventListener('click', onClosedClosureTableClick);
    }
    const closedType = document.getElementById('ddlClosedType');
    if (closedType) closedType.addEventListener('change', renderClosedClosureFromFilter);
    const closedPriority = document.getElementById('ddlClosedPriority');
    if (closedPriority) closedPriority.addEventListener('change', renderClosedClosureFromFilter);
    const closedMachine = document.getElementById('ddlClosedMachine');
    if (closedMachine) closedMachine.addEventListener('change', renderClosedClosureFromFilter);
    const closedCostBody = document.getElementById('tblClosedCostingBody');
    if (closedCostBody) closedCostBody.addEventListener('click', function (event) {
        const viewBtn = event.target.closest('.mr-closed-view');
        if (!viewBtn) return;
        const code = parseIntOr0(viewBtn.dataset.code);
        openCostingForClosedRequest(code, {
            code: code,
            requestNo: viewBtn.dataset.requestNo || '',
            machine: viewBtn.dataset.machine || '',
            problem: viewBtn.dataset.problem || '',
            returnTab: 'closedCosting'
        });
    });
    const closedCostType = document.getElementById('ddlClosedCostType');
    if (closedCostType) closedCostType.addEventListener('change', renderClosedCostingFromFilter);
    const closedCostPriority = document.getElementById('ddlClosedCostPriority');
    if (closedCostPriority) closedCostPriority.addEventListener('change', renderClosedCostingFromFilter);
    const closedCostMachine = document.getElementById('ddlClosedCostMachine');
    if (closedCostMachine) closedCostMachine.addEventListener('change', renderClosedCostingFromFilter);
    const btnClosedCostBack = document.getElementById('btnClosedCostBack');
    if (btnClosedCostBack) btnClosedCostBack.addEventListener('click', function () { showTab('costing'); });
    const btnClosedBackOpen = document.getElementById('btnClosedBackOpen');
    if (btnClosedBackOpen) btnClosedBackOpen.addEventListener('click', function () {
        if (mrIsFinancePage()) mrGoToMainModule('open');
        else showTab('open');
    });
    const btnOpenBack = document.getElementById('btnOpenBackSchedule');
    if (btnOpenBack) btnOpenBack.addEventListener('click', function () { showTab('schedule'); });
    const btnOpenNew = document.getElementById('btnOpenNewRequest');
    if (btnOpenNew) btnOpenNew.addEventListener('click', startNewMaintenanceRequest);

    const requestType = document.getElementById('ddlRequestType');
    if (requestType) {
        requestType.addEventListener('change', function () {
            const option = requestType.options[requestType.selectedIndex];
            const text = option ? String(option.text || '') : '';
            if (!/schedule/i.test(text)) hideSchedulePrefillBanner();
            showMachineSection();
        });
        requestType.addEventListener('input', showMachineSection);
        if (window.jQuery) {
            window.jQuery(requestType).on('change.mrMachine select2:select.mrMachine', showMachineSection);
        }
    }
    const ddlMachine = document.getElementById('ddlMachine');
    if (ddlMachine) {
        ddlMachine.addEventListener('change', function () {
            showPlanSection();
        });
    }
    const ddlPeriod = document.getElementById('ddlPeriod');
    if (ddlPeriod) {
        ddlPeriod.addEventListener('change', function () {
            applyPeriodSelectionFromSchedule();
        });
    }
    const mrPriorityHost = document.getElementById('mrPriority');
    if (mrPriorityHost) {
        mrPriorityHost.addEventListener('click', function (event) {
            const button = event.target.closest('.mr-priority-btn');
            if (!button) return;
            page.priority = button.textContent.trim();
            document.querySelectorAll('.mr-priority-btn').forEach(function (item) {
                item.classList.toggle('is-active', item === button);
            });
            mrPriorityHost.classList.remove('is-invalid');
        });
    }
    ensureChecklistSelect();
    const checklistSelect = document.getElementById('ddlChecklist');
    if (checklistSelect) {
        checklistSelect.addEventListener('change', function () {
            if (!checklistSelect.value) return;
            addChecklistItem(checklistSelect.value, selectedText('ddlChecklist'));
            checklistSelect.value = '';
            markPlaceholder(checklistSelect);
        });
    }
    const mrChips = document.getElementById('mrChips');
    if (mrChips) {
        mrChips.addEventListener('click', function (event) {
            const button = event.target.closest('.mr-chip-remove');
            if (!button) return;
            page.checklist = page.checklist.filter(function (item) {
                return String(item.value || item.text || item) !== button.dataset.item;
            });
            renderChecklist();
        });
    }
    bindDateTimeField('txtBreakdownAt', 'txtBreakdownAtNative', { fullPick: true });
    bindDateTimeField('txtNotedOn', 'txtNotedOnNative', { fullPick: true });
    bindDateTimeField('txtTargetOn', 'txtTargetOnNative', {
        fullPick: true,
        openOnMouseEnter: false,
        openOnFocus: true,
        onBeforeOpenPicker: function () {
            ensureTargetCompletionDateTime(false);
        }
    });
    bindIntegerHoursField('txtDowntime');
    bindIntegerHoursField('txtAssignDowntime');
    bindIntegerHoursField('txtClosureDowntime');
    bindIntegerHoursField('txtManHours');
    const mrPlanTypes = document.getElementById('mrPlanTypes');
    if (mrPlanTypes) mrPlanTypes.addEventListener('click', function (event) {
        const button = event.target.closest('.mr-type-btn');
        if (!button) return;
        chooseMaintenanceType(button.dataset.value, button.textContent.trim());
    });
    document.querySelectorAll('#mrModule select.mr-control').forEach(function (select) {
        select.addEventListener('change', function () {
            markPlaceholder(select);
            select.classList.remove('is-invalid');
        });
        markPlaceholder(select);
    });

    bindDateTimeField('txtRequestDate', 'txtRequestDateNative', { fullPick: true });
    bindDateField('txtReportFrom', 'txtReportFromNative');
    bindDateField('txtReportTo', 'txtReportToNative');
    bindReportDateReload('txtReportFrom', 'txtReportFromNative');
    bindReportDateReload('txtReportTo', 'txtReportToNative');
    bindReportFilterEnterKey();

    const btnRequestBack = document.getElementById('btnRequestBack');
    if (btnRequestBack) {
        btnRequestBack.addEventListener('click', returnFromMaintenanceRequestToSchedule);
    }
    const btnSaveDraft = document.getElementById('btnSaveDraft');
    if (btnSaveDraft) btnSaveDraft.addEventListener('click', function () { saveRequest('Draft'); });
    const btnSubmit = document.getElementById('btnSubmit');
    if (btnSubmit) btnSubmit.addEventListener('click', function () { saveRequest('Submit'); });
    const btnClosureBackOpen = document.getElementById('btnClosureBackOpen');
    if (btnClosureBackOpen) {
        btnClosureBackOpen.addEventListener('click', function () { showTab('open'); });
    }
    const btnClosureDraft = document.getElementById('btnClosureDraft');
    if (btnClosureDraft) btnClosureDraft.addEventListener('click', function () { saveClosure('Draft'); });
    const btnCloseItems = document.getElementById('btnCloseItems');
    if (btnCloseItems) btnCloseItems.addEventListener('click', function () { saveClosure('Close'); });
    const panelClosure = document.getElementById('panelClosure');
    const addItem = document.getElementById('btnAddItem');
    if (addItem) {
        addItem.addEventListener('click', function () {
            page.closureItems.push(blankClosureItem());
            renderClosureItems();
            focusClosureField(page.closureItems.length - 1, '.mr-item-code');
        });
    }
    if (panelClosure) {
        panelClosure.addEventListener('click', function (event) {
            const remove = event.target.closest('#tblItemsBody .mr-spare-delete');
            if (!remove) return;
            const row = remove.closest('tr');
            const index = row ? Number(row.dataset.index) : -1;
            if (index < 0) return;
            if (page.closureItems.length < 2) {
                page.closureItems[index] = blankClosureItem();
            } else {
                page.closureItems.splice(index, 1);
            }
            renderClosureItems();
        });
        panelClosure.addEventListener('change', function (event) {
            const item = closureItemAt(event.target);
            if (!item) return;
            if (event.target.classList.contains('mr-item-store')) {
                item.store = event.target.value;
                page.spareStockQtyCacheKey = '';
                event.target.classList.toggle('is-placeholder', !event.target.value);
            }
            if (event.target.classList.contains('mr-item-uom')) {
                const opt = event.target.options[event.target.selectedIndex];
                item.uomMaster_Code = event.target.value;
                item.unit = opt ? opt.text : event.target.value;
            }
        });
        panelClosure.addEventListener('input', function (event) {
            const item = closureItemAt(event.target);
            if (!item) return;
            if (closureItemFromMasterLocked(item)
                && (event.target.classList.contains('mr-item-code') || event.target.classList.contains('mr-item-name'))) {
                return;
            }
            if (event.target.classList.contains('mr-item-code')) item.itemCode = event.target.value;
            if (event.target.classList.contains('mr-item-name')) item.itemName = event.target.value;
            if (event.target.classList.contains('mr-item-stock') || event.target.classList.contains('mr-item-qty')) {
                event.target.value = event.target.value.replace(/[^\d.]/g, '');
                if (event.target.classList.contains('mr-item-stock')) {
                    item.stockOnHand = event.target.value;
                    paintStock(event.target.closest('tr'));
                } else {
                    item.qtyUsed = event.target.value;
                    paintStock(event.target.closest('tr'));
                }
            }
        });
        panelClosure.addEventListener('keydown', function (event) {
            if (event.key !== 'Enter') return;
            const code = event.target.closest('.mr-item-code');
            const name = event.target.closest('.mr-item-name');
            const qty = event.target.closest('.mr-item-qty');
            const part = event.target.closest('.mr-sent-part');
            if (!code && !name && !qty && !part) return;
            event.preventDefault();
            if (code) onClosureItemCodeEnter(code);
            else if (name) onClosureItemNameEnter(name);
            else if (qty) onClosureItemQtyEnter(qty);
            else if (part) onSentOutPartEnter(part);
        });
    }
    const btnAddSentOut = document.getElementById('btnAddSentOut');
    if (btnAddSentOut) {
        btnAddSentOut.addEventListener('click', function () {
            page.sentOutItems.push(blankSentOutItem());
            renderSentOutItems();
            focusSentOutField(page.sentOutItems.length - 1, '.mr-sent-part');
        });
    }
    if (panelClosure) {
        panelClosure.addEventListener('click', function (event) {
            const remove = event.target.closest('.mr-sent-delete');
            if (!remove) return;
            const row = remove.closest('tr');
            const index = row ? Number(row.dataset.index) : -1;
            if (index < 0) return;
            if (page.sentOutItems.length < 2) {
                page.sentOutItems[index] = blankSentOutItem();
            } else {
                page.sentOutItems.splice(index, 1);
            }
            renderSentOutItems();
        });
        panelClosure.addEventListener('input', function (event) {
            const item = sentOutItemAt(event.target);
            if (!item) return;
            if (event.target.classList.contains('mr-sent-part')) item.partName = event.target.value;
            if (event.target.classList.contains('mr-sent-serial')) item.serialTag = event.target.value;
            if (event.target.classList.contains('mr-sent-gate')) item.gatePassNo = event.target.value;
            if (event.target.classList.contains('mr-sent-date-text')) {
                item.sentDate = event.target.value;
                const sentDate = parseDisplayDate(event.target.value);
                item.sentDateIso = sentDate ? toIso(sentDate) : '';
                const sentNative = event.target.closest('.mr-date-inline') && event.target.closest('.mr-date-inline').querySelector('.mr-sent-date-native');
                if (sentNative) sentNative.value = sentDate ? toIso(sentDate) : '';
            }
            if (event.target.classList.contains('mr-sent-return-text')) {
                item.expectedReturn = event.target.value;
                const returnDate = parseDisplayDate(event.target.value);
                item.expectedReturnIso = returnDate ? toIso(returnDate) : '';
                const returnNative = event.target.closest('.mr-date-inline') && event.target.closest('.mr-date-inline').querySelector('.mr-sent-return-native');
                if (returnNative) returnNative.value = returnDate ? toIso(returnDate) : '';
            }
        });
        panelClosure.addEventListener('change', function (event) {
            const item = sentOutItemAt(event.target);
            if (item) {
                if (event.target.classList.contains('mr-sent-disposition')) {
                    item.disposition = event.target.value;
                    event.target.classList.toggle('is-placeholder', !event.target.value);
                }
                if (event.target.classList.contains('mr-sent-returnable')) item.returnable = event.target.value;
                if (event.target.classList.contains('mr-sent-vendor')) {
                    item.sentToVendor = event.target.value;
                    event.target.classList.toggle('is-placeholder', !event.target.value);
                }
            }
            if (event.target.classList.contains('mr-sent-date-native')) {
                const sent = sentOutItemAt(event.target);
                if (!sent) return;
                const cell = event.target.closest('td');
                const text = cell && cell.querySelector('.mr-sent-date-text');
                if (!event.target.value) return;
                const parts = event.target.value.split('-');
                if (text) text.value = parts[2] + '-' + parts[1] + '-' + parts[0];
                sent.sentDateIso = event.target.value;
                sent.sentDate = text ? text.value : '';
                return;
            }
            if (event.target.classList.contains('mr-sent-return-native')) {
                const sent = sentOutItemAt(event.target);
                if (!sent) return;
                const cell = event.target.closest('td');
                const text = cell && cell.querySelector('.mr-sent-return-text');
                if (!event.target.value) return;
                const parts = event.target.value.split('-');
                if (text) text.value = parts[2] + '-' + parts[1] + '-' + parts[0];
                sent.expectedReturnIso = event.target.value;
                sent.expectedReturn = text ? text.value : '';
            }
        });
    }
    const details = document.getElementById('mrSectionDetails');
    if (details) {
        details.addEventListener('click', function (event) {
            if (event.target.closest('#btnAddSpare')) {
                page.plannedSpares.push({ itemKey: '', itemCode: '', itemName: '', plannedQty: '', action: '' });
                renderPlannedSpares();
                return;
            }
            const remove = event.target.closest('.mr-spare-delete');
            if (!remove) return;
            const row = remove.closest('tr');
            const index = row ? Number(row.dataset.index) : -1;
            if (index < 0) return;
            if (page.plannedSpares.length < 2) {
                page.plannedSpares[index] = { itemKey: '', itemCode: '', itemName: '', plannedQty: '', action: '' };
            } else {
                page.plannedSpares.splice(index, 1);
            }
            renderPlannedSpares();
        });
        details.addEventListener('change', onPlannedSpareChange);
        details.addEventListener('input', function (event) {
            const qty = event.target.closest('.mr-spare-qty');
            if (qty) {
                const spare = spareAt(qty);
                if (spare) spare.plannedQty = qty.value;
                return;
            }
            const code = event.target.closest('.mr-spare-code');
            if (code) {
                const spare = spareAt(code);
                if (spare) spare.itemCode = code.value;
                return;
            }
            const name = event.target.closest('.mr-spare-name');
            if (name) {
                const spare = spareAt(name);
                if (spare) spare.itemName = name.value;
            }
        });
        details.addEventListener('keydown', function (event) {
            if (event.key !== 'Enter') return;
            const code = event.target.closest('.mr-spare-code');
            const name = event.target.closest('.mr-spare-name');
            const qty = event.target.closest('.mr-spare-qty');
            if (!code && !name && !qty) return;
            event.preventDefault();
            if (code) onSpareCodeEnter(code);
            else if (name) onSpareNameEnter(name);
            else onSpareQtyEnter(qty);
        });
    }
    if (document.getElementById('txtActualStartNative')) {
        bindDateTimeField('txtActualStart', 'txtActualStartNative', { fullPick: true });
        bindDateTimeField('txtActualEnd', 'txtActualEndNative', { fullPick: true });
    }

    ['txtLabourRate', 'txtVendorCharge', 'txtMiscCharge'].forEach(function (id) {
        const input = document.getElementById(id);
        if (!input) return;
        input.addEventListener('input', function (event) {
            event.target.value = event.target.value.replace(/[^\d.]/g, '');
            paintTotal();
        });
    });
    const panelCosting = document.getElementById('panelCosting');
    if (panelCosting) {
        panelCosting.addEventListener('click', function (event) {
            const remove = event.target.closest('#tblCostBody .mr-spare-delete');
            if (!remove) return;
            const row = remove.closest('tr');
            const index = row ? Number(row.dataset.index) : -1;
            if (index < 0) return;
            if (isCostItemClosureLocked(page.costItems[index])) return;
            if (page.costItems.length < 2) {
                page.costItems[index] = blankCostItem();
            } else {
                page.costItems.splice(index, 1);
            }
            renderCostSheet();
        });
        panelCosting.addEventListener('change', function (event) {
            const item = costItemAt(event.target);
            if (item && event.target.classList.contains('mr-cost-uom')) {
                if (isCostItemClosureLocked(item)) return;
                const uomOpt = event.target.options[event.target.selectedIndex];
                item.uomMaster_Code = event.target.value;
                item.unit = uomOpt ? uomOpt.text : event.target.value;
            }
        });
        panelCosting.addEventListener('input', function (event) {
            const item = costItemAt(event.target);
            if (!item) return;
            if (event.target.classList.contains('mr-cost-rate')) {
                event.target.value = event.target.value.replace(/[^\d.]/g, '');
                item.rate = event.target.value;
                paintTotal();
                return;
            }
            if (isCostItemClosureLocked(item)) return;
            if (event.target.classList.contains('mr-cost-code')) item.itemCode = event.target.value;
            if (event.target.classList.contains('mr-cost-name')) item.itemName = event.target.value;
            if (event.target.classList.contains('mr-cost-qty')) {
                event.target.value = event.target.value.replace(/[^\d.]/g, '');
                item.qtyUsed = event.target.value;
                paintTotal();
            }
        });
        panelCosting.addEventListener('keydown', function (event) {
            if (event.key !== 'Enter') return;
            const code = event.target.closest('.mr-cost-code');
            const name = event.target.closest('.mr-cost-name');
            const qty = event.target.closest('.mr-cost-qty');
            const rate = event.target.closest('.mr-cost-rate');
            if (!code && !name && !qty && !rate) return;
            event.preventDefault();
            if (code) onCostItemCodeEnter(code);
            else if (name) onCostItemNameEnter(name);
            else if (qty) onCostItemQtyEnter(qty);
            else onCostItemRateEnter(rate);
        });
    }

}

function updateClosureTabAccessUI() {
    const btn = document.querySelector('.mr-tab[data-tab="closure"]');
    if (!btn) return;
    if (!canMrAccessWorkflowTabs()) {
        btn.classList.add('is-tab-rights-locked');
        btn.classList.remove('is-closure-locked');
        btn.setAttribute('aria-disabled', 'true');
        btn.title = mrWorkflowTabsRightsMessage();
        return;
    }
    btn.classList.remove('is-tab-rights-locked');
    const mayEnter = page.closureAccessGranted && page.masterCode > 0;
    btn.classList.toggle('is-closure-locked', !mayEnter);
    btn.setAttribute('aria-disabled', mayEnter ? 'false' : 'true');
    btn.title = mayEnter ? '' : 'Use Open Requests \u2192 Close \u2192 on a row first';
}

function scrollMaintenanceActiveTabIntoView() {
    const nav = document.querySelector('#mrModule .mr-tabs');
    const active = nav ? nav.querySelector('.mr-tab.is-active') : null;
    if (!active || typeof active.scrollIntoView !== 'function') return;
    const navRect = nav.getBoundingClientRect();
    const tabRect = active.getBoundingClientRect();
    if (tabRect.left >= navRect.left && tabRect.right <= navRect.right) return;
    try {
        active.scrollIntoView({ behavior: 'auto', block: 'nearest', inline: 'nearest' });
    } catch (e) {
        active.scrollIntoView(false);
    }
}

function showTab(tab, options) {
    options = options || {};
    tab = maintenanceSanitizeTabForCurrentPage(tab);
    if (tab === 'closedCosting') {
        if (mrIsFinancePage() || mrIsSingleReportPage()) {
            showTab('report', options);
        } else {
            mrGoToFinancePage('report');
        }
        return;
    }
    if (tab === 'report' && !mrIsFinancePage() && !mrIsSingleReportPage()) {
        mrGoToFinancePage('report');
        return;
    }
    if (!mrCanSeeTab(tab)) {
        if (mrTabRequiresWorkflowRights(tab)) mrGuardWorkflowTabAccess(tab);
        else if (tab === 'request') toastr.error('You need New or Edit rights for Maintenance Request.');
        else toastr.error('You do not have rights to open this section.');
        ensureMaintenanceActiveTabIsAllowed();
        return;
    }
    if (mrTabRequiresWorkflowRights(tab) && !canMrAccessWorkflowTabs()) {
        if (!(tab === 'costing' && mrCostingTabUserAllowed())) {
            mrGuardWorkflowTabAccess(tab);
            return;
        }
    }
    const skipScheduleLocate = !!options.skipScheduleLocate;
    const previousTab = page.tab;
    if (tab === 'schedule' && !document.getElementById('panelSchedule')) {
        tab = mrIsFinancePage() ? 'costing' : 'request';
    }
    if (options.fromCloseButton || options.fromClosedClosureView) {
        page.closureAccessGranted = true;
    }
    if (tab === 'closure') {
        if (!page.masterCode || !page.closureAccessGranted) {
            tab = 'open';
        }
    }
    if (previousTab === 'closure' && tab !== 'closure' && !options.keepClosureAccess) {
        page.closureViewOnly = false;
        setClosureViewOnlyUI(false);
    }
    const tabChanged = String(previousTab || '') !== String(tab || '');
    const userSwitchedTab = !!(options.userTabClick && tabChanged);
    const refreshTabData = maintenanceTabNeedsDataRefresh(previousTab, tab, options);
    if (refreshTabData && previousTab && tabChanged) {
        clearMaintenanceTabBusyFlag(previousTab);
    }
    if (userSwitchedTab) {
        resetMaintenanceTabFilterInputs(tab);
        if (tab === 'request' && !options.keepRequestForm) {
            resetMaintenanceRequestForm({ fetchNextNo: true });
        }
    }
    page.tab = tab;
    document.querySelectorAll('.mr-tab').forEach(function (button) {
        const on = button.dataset.tab === tab;
        button.classList.toggle('is-active', on);
        button.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    document.querySelectorAll('.mr-panel').forEach(function (panel) {
        panel.classList.toggle('is-hidden', panel.dataset.panel !== tab);
    });
    if (tab === 'closure' || tab === 'costing') copyRequestLink();
    if (tab === 'closure' && !mrIsFinancePage()) {
        if (!page.sentOutItems.length) {
            page.sentOutItems = [blankSentOutItem(), blankSentOutItem(), blankSentOutItem()];
        }
        renderClosureItems();
        renderSentOutItems();
    }
    refreshMaintenanceTabPanel(tab, {
        previousTab: previousTab,
        tabChanged: tabChanged,
        userTabClick: !!options.userTabClick,
        forceRefresh: !!(options.forceRefresh || userSwitchedTab),
        skipScheduleLocate: skipScheduleLocate
    });
    updateClosureTabAccessUI();
    applyMaintenanceRequestActionRightsToUI();
    if (options.scrollTabsIntoView) {
        window.requestAnimationFrame(scrollMaintenanceActiveTabIntoView);
    }
    saveMaintenancePageState();
}

function refreshRequestPanelUI() {
    document.querySelectorAll('#panelRequest select.mr-control').forEach(function (select) {
        markPlaceholder(select);
    });
    showMachineSection();
}

function scheduleDays(row) {
    const value = Number(row && row.dueDays);
    return isFinite(value) ? value : 9999;
}

function upcomingScheduleCreatedOnTime(row) {
    if (!row) return 0;
    const raw = row.createdOn != null ? row.createdOn : row.CreatedOn;
    if (raw instanceof Date) {
        const t = raw.getTime();
        return isNaN(t) ? 0 : t;
    }
    const text = String(raw || '').trim();
    if (!text) {
        const txCode = parseIntOr0(row.scheduleTransactionCode);
        return txCode > 0 ? txCode : 0;
    }
    const parsed = parseAnyDateTime(text) || parseApiDate(text);
    if (parsed && !isNaN(parsed.getTime())) return parsed.getTime();
    const fallback = new Date(text);
    return isNaN(fallback.getTime()) ? 0 : fallback.getTime();
}

function compareUpcomingScheduleRows(a, b) {
    const createdDiff = upcomingScheduleCreatedOnTime(b) - upcomingScheduleCreatedOnTime(a);
    if (createdDiff !== 0) return createdDiff;
    const txDiff = parseIntOr0(b.scheduleTransactionCode) - parseIntOr0(a.scheduleTransactionCode);
    if (txDiff !== 0) return txDiff;
    return scheduleDays(a) - scheduleDays(b);
}

function sortUpcomingScheduleRows(rows) {
    return (rows || []).slice().sort(compareUpcomingScheduleRows);
}

function scheduleDatasetRows() {
    if (page.upcomingSource && page.upcomingSource.length) return page.upcomingSource;
    return page.upcoming || [];
}

function scheduleRowMatchesMachine(row, filterValue) {
    if (!filterValue) return true;
    const filterText = String(filterValue).trim();
    if (!filterText) return true;
    const machineSelect = document.getElementById('ddlScheduleMachine');
    const selectedOption = machineSelect
        ? Array.from(machineSelect.options).find(function (option) { return option.value === filterText; })
        : null;
    const filterLabel = selectedOption ? String(selectedOption.text || '').trim().toLowerCase() : '';
    const filterCode = parseIntOr0(filterText);
    const rowCode = parseIntOr0(row.machineCode);
    const rowMachine = String(row.machine || '').trim().toLowerCase();
    if (filterCode > 0 && rowCode > 0 && rowCode === filterCode) return true;
    if (filterLabel && rowMachine === filterLabel) return true;
    if (rowMachine === filterText.toLowerCase()) return true;
    if (filterLabel && rowMachine.indexOf(filterLabel) === 0) return true;
    if (filterCode > 0 && String(rowCode) === filterText) return true;
    return false;
}

function restoreScheduleFilterSelects(saved) {
    if (!saved) return;
    const machineSelect = document.getElementById('ddlScheduleMachine');
    if (machineSelect && saved.machine && Array.from(machineSelect.options).some(function (o) { return o.value === saved.machine; })) {
        machineSelect.value = saved.machine;
        markPlaceholder(machineSelect);
    }
    const typeSelect = document.getElementById('ddlScheduleType');
    if (typeSelect && saved.type && Array.from(typeSelect.options).some(function (o) { return o.value === saved.type; })) {
        typeSelect.value = saved.type;
        markPlaceholder(typeSelect);
    }
    const prioritySelect = document.getElementById('ddlSchedulePriority');
    if (prioritySelect && saved.priority && Array.from(prioritySelect.options).some(function (o) { return o.value === saved.priority; })) {
        prioritySelect.value = saved.priority;
        markPlaceholder(prioritySelect);
    }
}

function scheduleVisible(row) {
    const days = scheduleDays(row);
    const windowValue = valueOf('ddlScheduleWindow') || '30';
    const machine = valueOf('ddlScheduleMachine');
    const type = valueOf('ddlScheduleType');
    const priority = valueOf('ddlSchedulePriority');
    if (windowValue === 'overdue' && days >= 0) return false;
    if (windowValue === '7' && days > 7) return false;
    // ddlScheduleWindow: "30" = All Upcoming (no day cap); "all" = Next 30 days only
    if (windowValue === 'all' && days > 30) return false;
    if (!scheduleRowMatchesMachine(row, machine)) return false;
    if (type && String(row.plan || '').trim() !== String(type).trim()) return false;
    if (priority) {
        const rowPri = String(row.priority || '').trim().toLowerCase();
        const filterPri = String(priority).trim().toLowerCase();
        if (rowPri !== filterPri) return false;
    }
    return true;
}

function dueMarkup(days) {
    if (days < 0) return '<span class="mr-due is-over">' + Math.abs(days) + 'd overdue</span>';
    if (days === 0) return '<span class="mr-due is-soon">Due today</span>';
    if (days <= 7) return '<span class="mr-due is-soon">In ' + days + ' day' + (days === 1 ? '' : 's') + '</span>';
    return '<span class="mr-due is-ok">In ' + days + ' days</span>';
}

function dueUrgencyBar(days) {
    const value = Number(days);
    const cls = value < 0 ? 'is-over' : (value <= 7 ? 'is-soon' : 'is-ok');
    const width = value < 0 ? 100 : Math.max(12, Math.min(100, 100 - Math.min(value, 45) * 2));
    return '<span class="mr-due-track" aria-hidden="true"><i class="' + cls + '" style="width:' + width + '%"></i></span>';
}

function priorityClass(priority) {
    const name = String(priority || '').toLowerCase();
    if (name === 'critical') return 'is-critical';
    if (name === 'high') return 'is-high';
    if (name === 'medium') return 'is-medium';
    if (name === 'low') return 'is-low';
    return '';
}


function scheduleRowKey(row, index) {
    if (row && row.rowKey) return String(row.rowKey);
    return [row && row.machine, row && row.plan, row && row.periodicity, index].join('|');
}

function scheduleField(item, names) {
    return pick(item, names);
}

function parseApiDate(value) {
    const text = String(value || '').trim();
    if (!text) return null;
    const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    const parts = text.match(/^(\d{2})-(\d{2})-(\d{4})/);
    if (parts) return new Date(Number(parts[3]), Number(parts[2]) - 1, Number(parts[1]));
    const d = new Date(text);
    return isNaN(d.getTime()) ? null : d;
}

function addCalendarDays(date, days) {
    if (!date) return null;
    const next = new Date(date.getTime());
    next.setDate(next.getDate() + (Number(days) || 0));
    return next;
}

function formatShortMonthDate(date) {
    if (!date) return '';
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return date.getDate() + ' ' + months[date.getMonth()];
}

function priorityFromDueDays(days) {
    const value = Number(days);
    if (!isFinite(value)) return 'Medium';
    if (value < 0) return 'Critical';
    if (value <= 2) return 'Critical';
    if (value <= 7) return 'High';
    if (value <= 30) return 'Medium';
    return 'Low';
}

function daysUntil(date) {
    if (!date) return 9999;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(date.getTime());
    target.setHours(0, 0, 0, 0);
    return Math.round((target.getTime() - today.getTime()) / 86400000);
}

function maintenanceTypeLabel(code) {
    const button = document.querySelector('#mrPlanTypes .mr-type-btn[data-value="' + String(code) + '"]');
    return button ? button.textContent.trim() : '';
}

function normalizeMachineSubtitle(machine, detail) {
    const machineText = String(machine || '').trim();
    const detailText = String(detail || '').trim();
    if (!detailText || detailText === machineText) return '';
    return detailText;
}

function normalizePeriodMatchText(text) {
    return String(text || '').trim().toLowerCase()
        .replace(/\u00b7/g, '·')
        .replace(/\s*-\s*/g, ' · ')
        .replace(/[–—]/g, '-')
        .replace(/\s+/g, ' ');
}

function normalizePeriodicityName(name) {
    const text = String(name || '').trim();
    if (!text) return '';
    if (/^half[\s-]?yearly$/i.test(text)) return 'Half-yearly';
    if (/^quarterly$/i.test(text)) return 'Quarterly';
    if (/^annual$/i.test(text)) return 'Annual';
    if (/^monthly$/i.test(text)) return 'Monthly';
    return text.charAt(0).toUpperCase() + text.slice(1);
}

function formatPeriodWindowLabel(month, windowText) {
    const window = String(windowText || '').trim();
    if (window) {
        return /window/i.test(window) ? window.replace(/-/g, '–') : window.replace(/-/g, '–') + ' window';
    }
    const monthText = String(month || '').trim();
    if (!monthText) return '';
    if (/window/i.test(monthText)) return monthText.replace(/-/g, '–');
    return monthText.replace(/-/g, '–') + ' window';
}

function formatOccurrenceSegment(periodicity, occurrence, year) {
    const freq = String(periodicity || '').trim();
    const occNum = parseIntOr0(occurrence);
    const yearText = String(year || '').trim() || (occNum >= 1900 && occNum <= 2100 ? String(occNum) : '');
    if (/half[\s-]?year/i.test(freq)) {
        if (occNum === 1) return 'H1' + (yearText && yearText !== '1' ? ' ' + yearText : '');
        if (occNum === 2) return 'H2' + (yearText ? ' ' + yearText : '');
        if (yearText) return 'H2 ' + yearText;
        return occurrence != null && String(occurrence).trim() !== '' ? String(occurrence).trim() : '';
    }
    if (yearText && yearText !== String(occNum)) return yearText;
    if (occNum > 0 && occNum < 1900) return String(occNum);
    if (occurrence != null && String(occurrence).trim() !== '' && !yearText) {
        return String(occurrence).trim();
    }
    return yearText;
}

function formatPeriodOccurrenceRichLabel(periodicity, occurrence, month, windowText, year) {
    const freq = normalizePeriodicityName(periodicity);
    const occNum = parseIntOr0(occurrence);
    let resolvedYear = parseIntOr0(year);
    if (!(resolvedYear >= 1900 && resolvedYear <= 2100) && occNum >= 1900 && occNum <= 2100) {
        resolvedYear = occNum;
    }
    const occForSegment = resolvedYear >= 1900 && occNum >= 1900 ? '' : occurrence;
    const mid = formatOccurrenceSegment(freq, occForSegment, resolvedYear >= 1900 ? resolvedYear : '');
    if (!freq && !mid) return '';
    if (/[·(]/.test(freq)) return freq;
    let label = freq;
    if (mid) label += ' · ' + mid;
    const window = formatPeriodWindowLabel(month, windowText);
    if (window) label += ' (' + window + ')';
    return label;
}

function formatPeriodOccurrenceDisplay(periodicity, occurrence, month, windowText, year) {
    const periodText = String(periodicity || '').trim();
    if (periodText && (/[·(]/.test(periodText) || / - /.test(periodText))) {
        return periodText.replace(/\s+-\s+/g, ' · ');
    }
    return formatPeriodOccurrenceRichLabel(periodicity, occurrence, month, windowText, year);
}

function periodicityItemLabel(item) {
    const ready = scheduleField(item, [
        'PeriodText', 'PeriodOccurrence', 'periodOccurrence', 'DisplayText', 'displayText',
        'PeriodDisplay', 'PeriodicityText', 'periodicityText'
    ]);
    if (ready) {
        const text = String(ready).trim();
        if (text) return text.replace(/\s+-\s+/g, ' · ');
    }
    const periodicity = scheduleField(item, [
        'PeriodicityName', 'Periodicity', 'periodicity', 'Desp', 'DESP', 'Name'
    ]);
    const occurrence = scheduleField(item, ['Occurrence', 'occurrence', 'OccurrenceCount', 'OccurrenceNo']);
    const year = scheduleField(item, ['Year', 'year', 'OccurrenceYear', 'CalendarYear']);
    const month = scheduleField(item, ['Month', 'month', 'MonthName', 'PeriodMonth', 'FromMonth']);
    const windowText = scheduleField(item, ['PeriodWindow', 'WindowText', 'periodWindow', 'MonthWindow', 'Window']);
    return formatPeriodOccurrenceRichLabel(periodicity, occurrence, month, windowText, year);
}

function periodicityItemValue(item, label) {
    const periodKey = scheduleField(item, ['PeriodOccurrence', 'periodOccurrence', 'PeriodText', 'PeriodKey']);
    if (periodKey) return String(periodKey).trim();
    const code = scheduleField(item, [
        'Code', 'PeriodicityMaster_Code', 'MaintenanceScheduleTransaction_Code',
        'MaintenanceScheduleTransactionCode'
    ]);
    if (code) return String(code);
    return String(label || '').trim();
}

function scheduleMasterCodeFromApiItem(item) {
    return parseIntOr0(scheduleField(item, [
        'MaintenanceScheduleMaster_Code', 'maintenanceScheduleMaster_Code', 'scheduleCode', 'ScheduleCode'
    ]));
}

function scheduleMasterCodeFromSelectedPeriodOption() {
    const period = document.getElementById('ddlPeriod');
    if (!period || period.selectedIndex < 0) return 0;
    const opt = period.options[period.selectedIndex];
    if (!opt || !opt.value) return 0;
    const fromAttr = parseIntOr0(opt.getAttribute('data-schedule-master-code'));
    if (fromAttr > 0) return fromAttr;
    const cached = (page.periodicityOptionsCache || []).find(function (item) {
        return String(item.value) === String(opt.value);
    });
    return cached ? parseIntOr0(cached.scheduleMasterCode) : 0;
}

function cacheScheduleMasterForMachine(machineCode, scheduleMasterCode) {
    const machine = parseIntOr0(machineCode);
    const schedule = parseIntOr0(scheduleMasterCode);
    if (machine > 0 && schedule > 0) {
        page.scheduleMastersByMachine[machine] = schedule;
        page.maintenanceScheduleMasterCode = schedule;
    }
}

function rememberMaintenanceScheduleMasterCode(scheduleMasterCode, machineCode) {
    const schedule = parseIntOr0(scheduleMasterCode);
    if (schedule <= 0) return;
    page.maintenanceScheduleMasterCode = schedule;
    if (machineCode) cacheScheduleMasterForMachine(machineCode, schedule);
}

function mapPeriodicityListFromApi(list) {
    const options = [];
    const seen = {};
    asList(list).forEach(function (item) {
        const label = periodicityItemLabel(item);
        if (!label) return;
        const value = periodicityItemValue(item, label);
        const key = value + '|' + label;
        if (seen[key]) return;
        seen[key] = true;
        options.push({
            value: value,
            text: label,
            scheduleMasterCode: scheduleMasterCodeFromApiItem(item)
        });
    });
    return options;
}

function normalizePeriodOccurrenceLabel(text) {
    return String(text || '').trim()
        .replace(/\u00b7/g, '·')
        .replace(/\s*·\s*/g, ' - ')
        .replace(/\s*-\s*/g, ' - ')
        .replace(/\s+/g, ' ')
        .trim();
}

function tryParseJsonIfString(value) {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    if (!trimmed || (trimmed[0] !== '{' && trimmed[0] !== '[')) return value;
    try {
        return JSON.parse(trimmed);
    } catch (e) {
        return value;
    }
}

function listFromApiResponse(response) {
    if (response == null) return [];
    if (typeof response === 'string') {
        const parsed = tryParseJsonIfString(response);
        if (parsed !== response) return listFromApiResponse(parsed);
        return response.trim() ? [response.trim()] : [];
    }
    const direct = asList(response);
    if (direct.length) return direct;
    if (typeof response !== 'object') return [];
    const containerKeys = [
        'Data', 'data', 'Result', 'result', 'List', 'list', 'Items', 'items',
        'Rows', 'rows', 'Table', 'table', 'Table1', 'table1', 'Table2', 'table2',
        'periodOccurrenceList', 'PeriodOccurrenceList', 'PeriodOccurrences', 'periodOccurrences'
    ];
    for (let i = 0; i < containerKeys.length; i++) {
        const key = containerKeys[i];
        if (response[key] == null) continue;
        const nested = tryParseJsonIfString(response[key]);
        const list = listFromApiResponse(nested);
        if (list.length) return list;
    }
    if (response.value != null) {
        const list = listFromApiResponse(tryParseJsonIfString(response.value));
        if (list.length) return list;
    }
    if (scheduleField(response, ['PeriodOccurrence', 'periodOccurrence', 'PeriodText', 'Desp', 'Name'])) {
        return [response];
    }
    return [];
}

function mapPeriodOccurrenceListFromApi(list) {
    const options = [];
    const seen = {};
    asList(list).forEach(function (item) {
        let label = '';
        let value = '';
        if (typeof item === 'string' || typeof item === 'number') {
            label = normalizePeriodOccurrenceLabel(item);
            value = label;
        } else if (item) {
            label = normalizePeriodOccurrenceLabel(scheduleField(item, [
                'PeriodOccurrence', 'periodOccurrence', 'PeriodText', 'periodText',
                'Desp', 'DESP', 'Name', 'Value', 'Text', 'Label', 'DisplayText', 'displayText'
            ]));
            if (!label) {
                const period = scheduleField(item, ['Periodicity', 'periodicity', 'Period', 'period']);
                const occurrence = scheduleField(item, ['Occurrence', 'occurrence', 'OccurrenceNo']);
                if (period && occurrence) {
                    label = normalizePeriodOccurrenceLabel(period + ' - ' + occurrence);
                } else if (period || occurrence) {
                    label = normalizePeriodOccurrenceLabel(period || occurrence);
                }
            }
            if (!label && typeof item === 'object') {
                const first = Object.keys(item).map(function (key) { return item[key]; }).find(function (cell) {
                    return cell != null && typeof cell !== 'object' && String(cell).trim() !== '';
                });
                if (first != null) {
                    label = normalizePeriodOccurrenceLabel(first);
                }
            }
            value = normalizePeriodOccurrenceLabel(scheduleField(item, [
                'Code', 'Value', 'PeriodOccurrenceCode', 'code', 'PeriodOccurrence'
            ]) || label);
        }
        if (!label) return;
        if (!value) value = label;
        const key = value + '|' + label;
        if (seen[key]) return;
        seen[key] = true;
        const scheduleMasterCode = typeof item === 'object' && item
            ? scheduleMasterCodeFromApiItem(item)
            : 0;
        options.push({ value: value, text: label, scheduleMasterCode: scheduleMasterCode });
    });
    return options;
}

function resolveMaintenanceTypeCode(typeValue, typeText) {
    let code = parseIntOr0(typeValue);
    if (code > 0) return code;
    const active = document.querySelector('#mrPlanTypes .mr-type-btn.is-active');
    if (active) {
        code = parseIntOr0(active.dataset.value);
        if (code > 0) return code;
    }
    const label = String(typeText || page.maintenanceType.text || '').trim().toLowerCase();
    if (label) {
        const button = Array.from(document.querySelectorAll('#mrPlanTypes .mr-type-btn')).find(function (item) {
            return item.textContent.trim().toLowerCase() === label;
        });
        if (button) {
            code = parseIntOr0(button.dataset.value);
            if (code > 0) return code;
        }
    }
    return 0;
}

function maintenanceTypeMatchesFilter(item, typeCode, typeText) {
    const txType = parseIntOr0(scheduleField(item, [
        'maintenanceTypeMaster_Code', 'MaintenanceTypeMaster_Code', 'MaintenanceType_Code'
    ]));
    const txName = String(scheduleField(item, [
        'MaintenanceTypeName', 'maintenanceTypeName', 'Plan', 'plan', 'Type', 'type'
    ]) || '').trim().toLowerCase();
    const label = String(typeText || page.maintenanceType.text || '').trim().toLowerCase();
    if (typeCode > 0 && txType > 0) return txType === typeCode;
    if (label && txName) return txName === label || txName.indexOf(label) !== -1 || label.indexOf(txName) !== -1;
    if (typeCode > 0 && !txType && !txName) return true;
    if (!label) return true;
    return !txType && !txName;
}

function scheduleCodeForMachine(machineCode) {
    const code = parseIntOr0(machineCode);
    if (!code) return 0;
    if (page.scheduleMastersByMachine[code]) return parseIntOr0(page.scheduleMastersByMachine[code]);
    const row = scheduleDatasetRows().find(function (item) {
        return parseIntOr0(item.machineCode) === code && parseIntOr0(item.scheduleCode) > 0;
    });
    return row ? parseIntOr0(row.scheduleCode) : 0;
}

function ensureMachineScheduleCode(machineCode) {
    const cached = scheduleCodeForMachine(machineCode);
    if (cached) return Promise.resolve(cached);
    return MaintenanceRequestService.GetUpcomingScheduleLocate(machineCode)
        .then(function (response) {
            asList(response).forEach(function (item, index) {
                const row = mapUpcomingLocateRow(item, index);
                if (parseIntOr0(row.machineCode) && parseIntOr0(row.scheduleCode)) {
                    page.scheduleMastersByMachine[parseIntOr0(row.machineCode)] = parseIntOr0(row.scheduleCode);
                }
                if (!page.upcomingSource || !page.upcomingSource.length) {
                    if (isValidUpcomingRow(row)) {
                        page.upcomingSource = page.upcomingSource || [];
                        page.upcomingSource.push(row);
                    }
                }
            });
            return scheduleCodeForMachine(machineCode);
        })
        .catch(function () {
            return 0;
        });
}

function periodOptionsFromUpcomingRows(machineCode, typeCode, typeText) {
    const options = [];
    const seen = {};
    scheduleDatasetRows().forEach(function (row) {
        if (machineCode && parseIntOr0(row.machineCode) !== machineCode) return;
        if (!maintenanceTypeMatchesFilter({
            maintenanceTypeMaster_Code: row.maintenanceTypeCode,
            MaintenanceTypeName: row.plan
        }, typeCode, typeText)) return;
        const label = String(row.periodOccurrence || row.periodicity || '').trim();
        if (!label) return;
        const txCode = parseIntOr0(row.scheduleTransactionCode);
        const value = txCode ? String(txCode) : label;
        const key = value + '|' + label;
        if (seen[key]) return;
        seen[key] = true;
        options.push({ value: value, text: label });
    });
    return options;
}

function filterPeriodicityListForPlan(list, machineCode, typeCode, typeText) {
    const rows = asList(list);
    if (!rows.length) return [];
    const filtered = rows.filter(function (item) {
        return maintenanceTypeMatchesFilter({
            maintenanceTypeMaster_Code: scheduleField(item, [
                'MaintenanceTypeMaster_Code', 'maintenanceTypeMaster_Code', 'MaintenanceType_Code'
            ]),
            MaintenanceTypeName: scheduleField(item, [
                'MaintenanceTypeName', 'maintenanceTypeName', 'Plan', 'plan'
            ])
        }, typeCode, typeText) && (function () {
            const machine = parseIntOr0(scheduleField(item, ['MachineMaster_Code', 'machineMaster_Code']));
            return !machineCode || !machine || machine === machineCode;
        })();
    });
    return mapPeriodicityListFromApi(filtered.length ? filtered : rows);
}

function periodOptionsFromScheduleTransactions(transactions, typeCode, typeText, scheduleMasterCode) {
    const options = [];
    const seen = {};
    const masterCode = parseIntOr0(scheduleMasterCode);
    (transactions || []).forEach(function (item) {
        if (!maintenanceTypeMatchesFilter(item, typeCode, typeText)) return;
        const periodicity = scheduleField(item, ['periodicity', 'Periodicity']);
        const occurrence = scheduleField(item, ['occurrence', 'Occurrence']);
        const label = formatPeriodOccurrenceDisplay(
            periodicity,
            occurrence,
            scheduleField(item, ['month', 'Month']),
            scheduleField(item, ['windowText', 'WindowText', 'PeriodWindow']),
            scheduleField(item, ['year', 'Year'])
        ) || periodicityItemLabel(item);
        if (!label) return;
        const txCode = parseIntOr0(scheduleField(item, [
            'Code', 'code', 'MaintenanceScheduleTransaction_Code', 'maintenanceScheduleTransaction_Code'
        ]));
        const value = txCode ? String(txCode) : periodicityItemValue(item, label);
        const key = value + '|' + label;
        if (seen[key]) return;
        seen[key] = true;
        options.push({ value: value, text: label, scheduleMasterCode: masterCode });
    });
    return options;
}

function buildRowForPeriodSelection(machineCode, typeCode, typeText) {
    return {
        machineCode: machineCode,
        scheduleCode: scheduleMasterCodeFromSelectedPeriodOption() || scheduleCodeForMachine(machineCode),
        scheduleTransactionCode: parseIntOr0(valueOf('ddlPeriod')),
        maintenanceTypeCode: typeCode,
        plan: typeText,
        periodOccurrence: selectedText('ddlPeriod') || valueOf('ddlPeriod'),
        periodicity: selectedText('ddlPeriod') || valueOf('ddlPeriod')
    };
}

function applyPeriodSelectionFromSchedule() {
    const machineCode = parseIntOr0(valueOf('ddlMachine'));
    const typeCode = resolveMaintenanceTypeCode(page.maintenanceType.value, page.maintenanceType.text);
    const typeText = page.maintenanceType.text || '';
    if (!valueOf('ddlPeriod')) {
        showDetailSection();
        return;
    }
    showDetailSection();
    const row = buildRowForPeriodSelection(machineCode, typeCode, typeText);
    const scheduleCode = parseIntOr0(row.scheduleCode) || scheduleCodeForMachine(machineCode);
    if (!scheduleCode) return;
    row.scheduleCode = scheduleCode;
    rememberMaintenanceScheduleMasterCode(scheduleCode, machineCode);
    MaintenanceScheduleMasterService.GetMaintenanceScheduleMasterByCode(scheduleCode)
        .then(function (detail) {
            enrichRequestFromScheduleDetail(detail, row);
            updateScheduleMatchBanner(row);
        })
        .catch(function () { });
}

function loadPeriodicityOptionsFromApi(machineCode, typeCode, typeText) {
    return MaintenanceRequestService.GetPeriodicityList(machineCode, typeCode).then(function (response) {
        let options = filterPeriodicityListForPlan(response, machineCode, typeCode, typeText);
        if (options.length) return options;
        options = mapPeriodicityListFromApi(response);
        if (options.length) return options;
        if (machineCode && typeCode) {
            return MaintenanceRequestService.GetPeriodicityList(machineCode, 0).then(function (response2) {
                options = filterPeriodicityListForPlan(response2, machineCode, typeCode, typeText);
                if (options.length) return options;
                options = mapPeriodicityListFromApi(response2);
                if (options.length) return options;
                return MaintenanceRequestService.GetPeriodicityList(0, 0).then(function (response3) {
                    options = filterPeriodicityListForPlan(response3, machineCode, typeCode, typeText);
                    return options.length ? options : mapPeriodicityListFromApi(response3);
                });
            });
        }
        return MaintenanceRequestService.GetPeriodicityList(0, 0).then(function (response3) {
            options = filterPeriodicityListForPlan(response3, machineCode, typeCode, typeText);
            return options.length ? options : mapPeriodicityListFromApi(response3);
        });
    });
}

function loadPeriodOccurrenceOptionsFromApi(machineCode, typeCode, typeText) {
    const typeName = String(typeText || page.maintenanceType.text || '').trim();
    const fromResponse = function (response) {
        return mapPeriodOccurrenceListFromApi(listFromApiResponse(response));
    };
    const fetch = function (machine, type, name) {
        return MaintenanceRequestService.GetPeriodOccurrenceList(machine, type, name).then(fromResponse);
    };
    return fetch(machineCode, typeCode, typeName).then(function (options) {
        if (options.length) return options;
        if (typeCode > 0 && typeName) {
            return fetch(machineCode, 0, typeName).then(function (alt) {
                return alt.length ? alt : fetch(machineCode, typeCode, '');
            });
        }
        if (machineCode > 0 && !typeCode && typeName) {
            return fetch(machineCode, 0, typeName);
        }
        if (machineCode > 0) {
            return fetch(machineCode, 0, '').then(function (alt) {
                return alt.length ? alt : [];
            });
        }
        return fetch(0, 0, '');
    }).catch(function () {
        return [];
    });
}

function loadPeriodOccurrenceFallbackOptions(machineCode, typeCode, typeText) {
    const upcoming = periodOptionsFromUpcomingRows(machineCode, typeCode, typeText);
    if (upcoming.length) return Promise.resolve(upcoming);
    return ensureMachineScheduleCode(machineCode).then(function (scheduleCode) {
        if (!scheduleCode) {
            return loadPeriodicityOptionsFromApi(machineCode, typeCode, typeText);
        }
        return MaintenanceScheduleMasterService.GetMaintenanceScheduleMasterByCode(scheduleCode)
            .then(function (detail) {
                const transactions = scheduleDetailList(detail, ['transactions', 'Transactions']);
                let options = periodOptionsFromScheduleTransactions(transactions, typeCode, typeText, scheduleCode);
                if (!options.length && transactions.length) {
                    options = periodOptionsFromScheduleTransactions(transactions, 0, '', scheduleCode);
                }
                if (options.length) return options;
                return loadPeriodicityOptionsFromApi(machineCode, typeCode, typeText);
            })
            .catch(function () {
                return loadPeriodicityOptionsFromApi(machineCode, typeCode, typeText);
            });
    });
}

function loadPeriodDropdownForPlan(requestId) {
    const period = document.getElementById('ddlPeriod');
    if (!period) return;
    const machineCode = parseIntOr0(valueOf('ddlMachine'));
    const typeCode = resolveMaintenanceTypeCode(page.maintenanceType.value, page.maintenanceType.text);
    const typeText = page.maintenanceType.text || '';

    const finish = function (options) {
        if (requestId !== page.periodRequest) return;
        period.disabled = false;
        if (!options.length) {
            period.innerHTML = '<option value="">— No period found —</option>';
            markPlaceholder(period);
            showDetailSection();
            return;
        }
        page.periodicityOptionsCache = options.slice();
        fillSelect('ddlPeriod', options, '— select period —');
        applyPendingPeriodOccurrence();
        if (valueOf('ddlPeriod')) applyPeriodSelectionFromSchedule();
        else showDetailSection();
    };

    loadPeriodOccurrenceOptionsFromApi(machineCode, typeCode, typeText).then(function (apiOptions) {
        if (requestId !== page.periodRequest) return;
        if (apiOptions.length) {
            finish(apiOptions);
            return;
        }
        if (!machineCode) {
            loadPeriodicityOptionsFromApi(0, typeCode, typeText).then(finish).catch(function () { finish([]); });
            return;
        }
        loadPeriodOccurrenceFallbackOptions(machineCode, typeCode, typeText)
            .then(finish)
            .catch(function () { finish([]); });
    }).catch(function () {
        if (requestId !== page.periodRequest) return;
        loadPeriodOccurrenceFallbackOptions(machineCode, typeCode, typeText)
            .then(finish)
            .catch(function () { finish([]); });
    });
}

function mapUpcomingLocateRow(item, index) {
    const machineCode = parseIntOr0(scheduleField(item, ['MachineMaster_Code', 'machineMaster_Code']));
    const scheduleCode = parseIntOr0(scheduleField(item, ['MaintenanceScheduleMaster_Code', 'maintenanceScheduleMaster_Code']));
    const typeCode = parseIntOr0(scheduleField(item, ['MaintenanceTypeMaster_Code', 'maintenanceTypeMaster_Code']));
    const txCode = parseIntOr0(scheduleField(item, ['MaintenanceScheduleTransaction_Code', 'maintenanceScheduleTransaction_Code']));
    const plan = scheduleField(item, ['Plan', 'plan', 'MaintenanceTypeName']);
    const machine = scheduleField(item, ['Machine', 'machine', 'MachineNo']) || String(machineCode || '');
    const machineDetail = normalizeMachineSubtitle(
        machine,
        scheduleField(item, ['MachineDetail', 'machineDetail', 'MachineName', 'machineName', 'Desp'])
    );
    const periodOccurrence = scheduleField(item, ['PeriodOccurrence', 'periodOccurrence'])
        || formatPeriodOccurrenceDisplay(
            scheduleField(item, ['Periodicity', 'periodicity']),
            scheduleField(item, ['Occurrence', 'occurrence', 'OccurrenceCount', 'occurrenceCount']),
            scheduleField(item, ['Month', 'month', 'MonthName', 'PeriodWindow']),
            scheduleField(item, ['WindowText', 'PeriodWindowText', 'PeriodWindow']),
            scheduleField(item, ['Year', 'year', 'OccurrenceYear', 'CalendarYear'])
        );
    const dueDays = parseIntOr0(scheduleField(item, ['DueDays', 'dueDays']));
    if (machineCode && scheduleCode) page.scheduleMastersByMachine[machineCode] = scheduleCode;
    return {
        machine: machine,
        machineCode: machineCode,
        machineDetail: machineDetail,
        plan: plan,
        maintenanceTypeCode: typeCode,
        periodOccurrence: periodOccurrence,
        periodicity: periodOccurrence,
        lastDone: scheduleField(item, ['LastDone', 'lastDone']),
        nextDue: scheduleField(item, ['NextDue', 'nextDue']),
        dueDays: dueDays,
        priority: String(scheduleField(item, ['Priority', 'priority']) || '').trim(),
        scheduleCode: scheduleCode,
        scheduleTransactionCode: txCode,
        createdOn: scheduleField(item, ['CreatedOn', 'createdOn']),
        rowKey: [scheduleCode, txCode, typeCode, machineCode, index].join('-'),
        openRequestCode: parseIntOr0(scheduleField(item, [
            'MaintenanceRequestMaster_Code', 'maintenanceRequestMaster_Code', 'RequestCode', 'requestCode',
            'MaintenanceRequest_Code', 'maintenanceRequest_Code'
        ])),
        openRequestNo: String(scheduleField(item, [
            'RequestNo', 'requestNo', 'MaintenanceRequestNo', 'maintenanceRequestNo'
        ]) || '').trim(),
        isRaised: scheduleRowRaisedFromApiItem(item)
    };
}

function loadRaisedScheduleStore() {
    page.raisedScheduleKeys = {};
    page.scheduleRaisedClearedKeys = {};
    page.scheduleGridHiddenKeys = {};
    try {
        const raw = localStorage.getItem(MR_RAISED_SCHEDULE_STORAGE);
        const parsed = raw ? JSON.parse(raw) : null;
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            if (parsed.raised || parsed.cleared || parsed.hidden) {
                page.raisedScheduleKeys = parsed.raised && typeof parsed.raised === 'object' ? parsed.raised : {};
                page.scheduleRaisedClearedKeys = parsed.cleared && typeof parsed.cleared === 'object' ? parsed.cleared : {};
                page.scheduleGridHiddenKeys = parsed.hidden && typeof parsed.hidden === 'object' ? parsed.hidden : {};
                return;
            }
            page.raisedScheduleKeys = parsed;
        }
    } catch (e) {
        page.raisedScheduleKeys = {};
        page.scheduleRaisedClearedKeys = {};
        page.scheduleGridHiddenKeys = {};
    }
    if (!page.raisedScheduleKeys || typeof page.raisedScheduleKeys !== 'object') {
        page.raisedScheduleKeys = {};
    }
    if (!page.scheduleRaisedClearedKeys || typeof page.scheduleRaisedClearedKeys !== 'object') {
        page.scheduleRaisedClearedKeys = {};
    }
    if (!page.scheduleGridHiddenKeys || typeof page.scheduleGridHiddenKeys !== 'object') {
        page.scheduleGridHiddenKeys = {};
    }
}

function persistRaisedScheduleStore() {
    try {
        localStorage.setItem(MR_RAISED_SCHEDULE_STORAGE, JSON.stringify({
            raised: page.raisedScheduleKeys || {},
            cleared: page.scheduleRaisedClearedKeys || {},
            hidden: page.scheduleGridHiddenKeys || {}
        }));
    } catch (e) { /* storage full or disabled */ }
}

function maintenanceRequestMasterCodeInQueues(masterCode) {
    const code = parseIntOr0(masterCode);
    if (code <= 0) return false;
    return allMaintenanceRequestQueueRows().some(function (row) {
        return parseIntOr0(row.code) === code;
    });
}

function markScheduleRowHiddenFromUpcomingGrid(row) {
    if (!row) return;
    if (!page.scheduleGridHiddenKeys) page.scheduleGridHiddenKeys = {};
    scheduleRowRaisedIdentityKeys(row).forEach(function (key) {
        page.scheduleGridHiddenKeys[key] = true;
    });
    persistRaisedScheduleStore();
}

function clearScheduleRowHiddenFromUpcomingGrid(row) {
    if (!row || !page.scheduleGridHiddenKeys) return;
    scheduleRowRaisedIdentityKeys(row).forEach(function (key) {
        delete page.scheduleGridHiddenKeys[key];
    });
    persistRaisedScheduleStore();
}

function isScheduleRowPersistentlyHiddenFromUpcomingGrid(row) {
    if (!row) return false;
    const hidden = page.scheduleGridHiddenKeys || {};
    const keys = scheduleRowRaisedIdentityKeys(row);
    for (let index = 0; index < keys.length; index++) {
        if (hidden[keys[index]]) return true;
    }
    return false;
}

/** After maintenance-request delete: keep linked schedule rows off the Upcoming grid. */
function preserveScheduleRowsAfterOpenRequestDelete(code, openRow, scheduleRowHint) {
    const masterCode = parseIntOr0(code);
    if (masterCode <= 0) return;
    let linked = findScheduleRowsLinkedToOpenRequest(masterCode, openRow);
    if (!linked.length && scheduleRowHint) linked = [scheduleRowHint];
    if (!linked.length) return;
    const requestNo = String((openRow && openRow.requestNo) || (scheduleRowHint && scheduleRowHint.openRequestNo) || '').trim();
    linked.forEach(function (scheduleRow) {
        scheduleRow.openRequestCode = masterCode;
        if (requestNo) scheduleRow.openRequestNo = requestNo;
        markScheduleRowRaisedPermanent(scheduleRow);
        markScheduleRowHiddenFromUpcomingGrid(scheduleRow);
    });
    applyRaisedFlagsToScheduleRows(page.upcomingSource);
    applyRaisedFlagsToScheduleRows(page.upcoming);
}

function scheduleRowPersistenceKey(row) {
    if (!row) return '';
    const scheduleCode = parseIntOr0(row.scheduleCode);
    const txCode = parseIntOr0(row.scheduleTransactionCode);
    const typeCode = parseIntOr0(row.maintenanceTypeCode);
    const machineCode = parseIntOr0(row.machineCode);
    const plan = String(row.plan || '').trim().toLowerCase();
    const period = normalizePeriodMatchText(row.periodOccurrence || row.periodicity);
    return [scheduleCode, txCode, typeCode, machineCode, plan, period].join('|');
}

function persistScheduleRaisedFromApiRows(rows) {
    (rows || []).forEach(function (row) {
        if (!row || parseIntOr0(row.openRequestCode) <= 0) return;
        const hidden = page.scheduleGridHiddenKeys || {};
        const idKeys = scheduleRowRaisedIdentityKeys(row);
        if (idKeys.some(function (key) { return hidden[key]; })) return;
        markScheduleRowRaisedPermanent(row);
    });
}

function scheduleRowRaisedFromApiItem(item) {
    const raisedFlag = scheduleField(item, [
        'RequestRaised', 'requestRaised', 'IsRaised', 'isRaised', 'Raised', 'raised',
        'HasOpenRequest', 'hasOpenRequest', 'RequestSubmitted', 'requestSubmitted'
    ]);
    const openRequestCode = parseIntOr0(scheduleField(item, [
        'MaintenanceRequestMaster_Code', 'maintenanceRequestMaster_Code', 'RequestCode', 'requestCode',
        'MaintenanceRequest_Code', 'maintenanceRequest_Code'
    ]));
    const raisedText = String(raisedFlag || '').trim().toLowerCase();
    return openRequestCode > 0 || /^(y|yes|true|1|raised|submitted|done)$/.test(raisedText);
}

function scheduleRowRaisedIdentityKeys(row) {
    return [
        scheduleRowPersistenceKey(row),
        String(row.rowKey || '').trim()
    ].filter(Boolean);
}

function isScheduleRowRaised(row) {
    if (!row) return false;
    const keys = scheduleRowRaisedIdentityKeys(row);
    const cleared = page.scheduleRaisedClearedKeys || {};
    for (let index = 0; index < keys.length; index++) {
        if (cleared[keys[index]]) return false;
    }
    if (row.isRaised === true) return true;
    const store = page.raisedScheduleKeys || {};
    for (let i = 0; i < keys.length; i++) {
        if (store[keys[i]]) return true;
    }
    return false;
}

function markScheduleRowRaisedPermanent(row) {
    if (!row) return;
    if (!page.raisedScheduleKeys) page.raisedScheduleKeys = {};
    const keys = scheduleRowRaisedIdentityKeys(row);
    keys.forEach(function (key) {
        page.raisedScheduleKeys[key] = true;
        if (page.scheduleRaisedClearedKeys && page.scheduleRaisedClearedKeys[key]) {
            delete page.scheduleRaisedClearedKeys[key];
        }
    });
    row.isRaised = true;
    persistRaisedScheduleStore();
}

function unmarkScheduleRowRaised(row) {
    if (!row) return;
    const keys = scheduleRowRaisedIdentityKeys(row);
    if (!page.raisedScheduleKeys) page.raisedScheduleKeys = {};
    if (!page.scheduleRaisedClearedKeys) page.scheduleRaisedClearedKeys = {};
    keys.forEach(function (key) {
        delete page.raisedScheduleKeys[key];
        page.scheduleRaisedClearedKeys[key] = true;
    });
    clearScheduleRowHiddenFromUpcomingGrid(row);
    row.isRaised = false;
    persistRaisedScheduleStore();
    function clearInList(list) {
        (list || []).forEach(function (item) {
            const itemKeys = scheduleRowRaisedIdentityKeys(item);
            const same = keys.some(function (key) { return itemKeys.indexOf(key) >= 0; });
            if (same) item.isRaised = false;
        });
    }
    clearInList(page.upcoming);
    clearInList(page.upcomingSource);
}

function applyRaisedFlagsToScheduleRows(rows) {
    (rows || []).forEach(function (row) {
        row.isRaised = isScheduleRowRaised(row);
    });
}

function findOpenRequestForScheduleRow(scheduleRow) {
    const opens = page.openRequestsSource || [];
    const directCode = parseIntOr0(scheduleRow && scheduleRow.openRequestCode);
    if (directCode > 0) {
        for (let index = 0; index < opens.length; index++) {
            if (parseIntOr0(opens[index].code) === directCode) return opens[index];
        }
    }
    for (let index = 0; index < opens.length; index++) {
        if (openRequestMatchesScheduleRow(opens[index], scheduleRow)) return opens[index];
    }
    return null;
}

function resolvePendingMaintenanceRequestForScheduleEdit(scheduleRow) {
    if (!scheduleRow) return null;
    const pending = findPendingOpenRequestForScheduleRow(scheduleRow);
    if (pending) return pending;
    const directCode = parseIntOr0(scheduleRow.openRequestCode);
    const directNo = String(scheduleRow.openRequestNo || '').trim();
    if (directCode > 0) {
        return { code: directCode, requestNo: directNo, rawItem: {} };
    }
    return null;
}

function allMaintenanceRequestQueueRows() {
    const seen = {};
    const rows = [];
    function pushList(list) {
        (list || []).forEach(function (row) {
            const code = parseIntOr0(row.code);
            const key = code > 0 ? ('c:' + code) : ('r:' + String(row.requestNo || row.rowKey || ''));
            if (seen[key]) return;
            seen[key] = true;
            rows.push(row);
        });
    }
    pushList(page.openRequestsSource);
    pushList(page.closedClosureSource);
    pushList(page.closedCostingSource);
    return rows;
}

function findMaintenanceRequestForScheduleRow(scheduleRow) {
    const list = allMaintenanceRequestQueueRows();
    for (let index = 0; index < list.length; index++) {
        if (openRequestMatchesScheduleRow(list[index], scheduleRow)) return list[index];
    }
    return null;
}

function maintenanceRequestClosureStatus(requestRow) {
    if (!requestRow) return '';
    const raw = requestRow.rawItem || {};
    const fromRaw = scheduleField(raw, ['ClosureStatus', 'closureStatus']);
    if (fromRaw != null && String(fromRaw).trim() !== '') return String(fromRaw).trim();
    return String(requestRow.status || '').trim();
}

function isMaintenanceRequestClosureCompleted(requestRow) {
    return maintenanceRequestClosureStatus(requestRow).toLowerCase() === 'completed';
}

function isMaintenanceRequestClosurePending(requestRow) {
    if (!requestRow) return false;
    const closure = maintenanceRequestClosureStatus(requestRow).toLowerCase();
    if (closure === 'pending') return true;
    const display = String(requestRow.status || '').trim().toLowerCase();
    return display === 'pending' || display === 'open';
}

function findPendingOpenRequestForScheduleRow(scheduleRow) {
    const openRow = findOpenRequestForScheduleRow(scheduleRow);
    if (!openRow || !isMaintenanceRequestClosurePending(openRow)) return null;
    return openRow;
}

function scheduleRaisedResetBlocked(scheduleRow) {
    const openRow = findOpenRequestForScheduleRow(scheduleRow) || findMaintenanceRequestForScheduleRow(scheduleRow);
    if (!openRow) return false;
    if (isCostedMaintenanceStatus(openRow.status, openRow.rawItem)) return true;
    if (openRow.rawItem && hasMaintenanceRequestCostingRecord(openRow.rawItem)) return true;
    return false;
}

function scheduleRaisedDeleteAllowed(scheduleRow) {
    if (!isScheduleRowRaised(scheduleRow)) return false;
    return !scheduleRaisedResetBlocked(scheduleRow);
}

function scheduleRaisedEditAllowed(scheduleRow) {
    return !!findPendingOpenRequestForScheduleRow(scheduleRow);
}

function scheduleRaisedEditBlockMessage(scheduleRow) {
    const msg = scheduleRaisedDeleteBlockMessage(scheduleRow);
    return msg.replace(/^Delete\b/, 'Edit');
}

function scheduleRaisedDeleteBlocked(scheduleRow) {
    return !scheduleRaisedDeleteAllowed(scheduleRow);
}

/** Upcoming grid: hide schedule lines tied to a completed open/closed request, or costed rows that cannot be reset. */
function scheduleRowHiddenFromUpcomingGrid(scheduleRow) {
    if (isScheduleRowPersistentlyHiddenFromUpcomingGrid(scheduleRow)) return true;
    const linked = findMaintenanceRequestForScheduleRow(scheduleRow);
    if (linked && openRequestIsClosureCompleted(linked)) return true;
    const linkedCode = parseIntOr0(scheduleRow && scheduleRow.openRequestCode);
    if (linkedCode > 0 && !maintenanceRequestMasterCodeInQueues(linkedCode)) return true;
    if (isScheduleRowRaised(scheduleRow) && scheduleRaisedDeleteBlocked(scheduleRow)) return true;
    return false;
}

function upcomingScheduleDisplayRows() {
    return (scheduleDatasetRows() || []).filter(function (row) {
        return !scheduleRowHiddenFromUpcomingGrid(row);
    });
}

function scheduleRaisedDeleteBlockMessage(scheduleRow) {
    if (scheduleRaisedResetBlocked(scheduleRow)) {
        return 'Cannot reset this schedule while costing is posted for the linked request.';
    }
    return 'Reset is not available for this schedule row.';
}

function findScheduleRowsLinkedToOpenRequest(code, openRow) {
    const requestCode = parseIntOr0(code);
    const matches = [];
    const seenKeys = {};
    if (requestCode > 0) {
        function considerByRequestCode(row) {
            if (!row || parseIntOr0(row.openRequestCode) !== requestCode) return;
            const key = scheduleRowPersistenceKey(row) || String(row.rowKey || '');
            if (key && seenKeys[key]) return;
            if (key) seenKeys[key] = true;
            matches.push(row);
        }
        (page.upcomingSource || []).forEach(considerByRequestCode);
        (page.upcoming || []).forEach(considerByRequestCode);
        if (matches.length) return matches;
    }
    if (!openRow || requestCode <= 0) return [];
    function considerFallback(row) {
        if (!row || !openRequestMatchesScheduleRow(openRow, row)) return;
        if (parseIntOr0(row.openRequestCode) > 0 && parseIntOr0(row.openRequestCode) !== requestCode) return;
        const key = scheduleRowPersistenceKey(row) || String(row.rowKey || '');
        if (key && seenKeys[key]) return;
        if (key) seenKeys[key] = true;
        matches.push(row);
    }
    (page.upcomingSource || []).forEach(considerFallback);
    (page.upcoming || []).forEach(considerFallback);
    return matches;
}

function clearScheduleRaiseLinkForDeletedOpenRequest(code, openRow) {
    const linked = findScheduleRowsLinkedToOpenRequest(code, openRow);
    if (!linked.length) return false;
    linked.forEach(clearScheduleRowRaiseLink);
    applyRaisedFlagsToScheduleRows(page.upcomingSource);
    applyRaisedFlagsToScheduleRows(page.upcoming);
    return true;
}

function clearScheduleRowRaiseLink(scheduleRow) {
    if (!scheduleRow) return;
    unmarkScheduleRowRaised(scheduleRow);
    function touchRow(item) {
        const keys = scheduleRowRaisedIdentityKeys(scheduleRow);
        const itemKeys = scheduleRowRaisedIdentityKeys(item);
        if (!keys.some(function (key) { return itemKeys.indexOf(key) >= 0; })) return;
        item.isRaised = false;
        item.openRequestCode = 0;
        item.openRequestNo = '';
    }
    scheduleRow.isRaised = false;
    scheduleRow.openRequestCode = 0;
    scheduleRow.openRequestNo = '';
    (page.upcoming || []).forEach(touchRow);
    (page.upcomingSource || []).forEach(touchRow);
    persistRaisedScheduleStore();
}

function resolveMaintenanceRequestCodeForScheduleRow(scheduleRow) {
    if (!scheduleRow) return { code: 0, requestNo: '', openRow: null };
    const openRow = findOpenRequestForScheduleRow(scheduleRow) || findMaintenanceRequestForScheduleRow(scheduleRow);
    const code = parseIntOr0(scheduleRow.openRequestCode) || parseIntOr0(openRow && openRow.code);
    const requestNo = String(scheduleRow.openRequestNo || (openRow && openRow.requestNo) || '').trim();
    return { code: code, requestNo: requestNo, openRow: openRow };
}

function deleteRaisedScheduleRow(scheduleRow) {
    if (!scheduleRow || !isScheduleRowRaised(scheduleRow)) return;
    if (scheduleRaisedResetBlocked(scheduleRow)) {
        toastr.warning(scheduleRaisedDeleteBlockMessage(scheduleRow));
        return;
    }
    if (!canMrDelete()) {
        mrCheckOptionRight('Delete', 'Y');
        return;
    }
    if (!page.rights.allowDelete) {
        toastr.warning(MR_TITLE_BRANCH_DELETE);
        return;
    }
    const resolved = resolveMaintenanceRequestCodeForScheduleRow(scheduleRow);
    if (!resolved.code) {
        toastr.warning('Unable to resolve the linked maintenance request for this schedule row.');
        return;
    }
    deleteOpenRequest(resolved.code, {
        requestNo: resolved.requestNo,
        fromScheduleGrid: true,
        scheduleRow: scheduleRow,
        queueHint: resolved.openRow
    });
}

function applyScheduleContextAfterRequestHydrate(scheduleRow) {
    if (!scheduleRow) return;
    page.activeScheduleRaiseRow = scheduleRow;
    const periodText = String(page.pendingPeriodOccurrence || scheduleRow.periodOccurrence || scheduleRow.periodicity || '').trim();
    if (periodText) {
        page.pendingPeriodOccurrence = periodText;
        applyPendingPeriodOccurrence();
    }
    updateScheduleMatchBanner(scheduleRow);
    const scheduleCode = parseIntOr0(scheduleRow.scheduleCode)
        || (scheduleRow.machineCode ? page.scheduleMastersByMachine[scheduleRow.machineCode] : 0);
    if (!scheduleCode) return;
    MaintenanceScheduleMasterService.GetMaintenanceScheduleMasterByCode(scheduleCode)
        .then(function (detail) {
            if (!detail) return;
            enrichRequestFromScheduleDetail(detail, scheduleRow);
            const schedItems = scheduleDetailList(detail, ['items', 'Items']);
            if (schedItems.length && page.plannedSpares && page.plannedSpares.length) {
                let changed = false;
                page.plannedSpares.forEach(function (spare) {
                    const key = parseIntOr0(spare.itemKey);
                    if (!key || (String(spare.itemCode || '').trim() && String(spare.itemName || '').trim())) return;
                    const hit = schedItems.find(function (it) {
                        return parseIntOr0(scheduleField(it, ['ItemMaster_Code', 'itemMaster_Code', 'Code', 'code'])) === key;
                    });
                    if (!hit) return;
                    const ic = scheduleField(hit, ['ItemCode', 'itemCode', 'Item_Code', 'Item Code']);
                    const iname = scheduleField(hit, ['ItemName', 'itemName', 'Desp', 'Description', 'Item Name']);
                    if (ic && !String(spare.itemCode || '').trim()) { spare.itemCode = String(ic).trim(); changed = true; }
                    if (iname && !String(spare.itemName || '').trim()) { spare.itemName = String(iname).trim(); changed = true; }
                });
                if (changed) renderPlannedSpares();
            }
        })
        .catch(function () { });
}

function editRaisedScheduleRow(scheduleRow) {
    if (!scheduleRow || !isScheduleRowRaised(scheduleRow)) return;
    const openRow = resolvePendingMaintenanceRequestForScheduleEdit(scheduleRow);
    if (!openRow) {
        toastr.warning(scheduleRaisedEditBlockMessage(scheduleRow));
        return;
    }
    if (!canMrEdit()) {
        mrCheckOptionRight('Edit', 'Y');
        return;
    }
    if (!page.rights.allowEdit) {
        toastr.warning(MR_TITLE_BRANCH_EDIT);
        return;
    }
    const code = parseIntOr0(openRow.code);
    if (!code) {
        toastr.warning('Unable to resolve the maintenance request.');
        return;
    }
    page.activeScheduleRaiseRow = scheduleRow;
    page.prefillFromSchedule = false;
    page.pendingScheduleRow = null;
    hideSchedulePrefillBanner();
    page.closureAccessGranted = false;
    page.closureReferenceLocked = false;
    clearClosureReferenceLock();

    const requestNo = String(openRow.requestNo || '').trim();
    mrShowLoader();
    fetchMaintenanceRequestDetailForClosure(code, requestNo).then(function (detail) {
        if (!hydrateRequestPanelFromDetail(detail)) {
            toastr.warning('Request data not found.');
            return;
        }
        applyScheduleContextAfterRequestHydrate(scheduleRow);
        showTab('request');
        scrollMaintenanceModuleChromeIntoView();
    }).catch(function () {
        toastr.error('Unable to load request for editing.');
    }).finally(function () {
        mrHideLoader();
    });
}

function openRequestMatchesScheduleRow(openRow, scheduleRow) {
    if (!openRow || !scheduleRow) return false;
    const raw = openRow.rawItem || {};
    const schedTx = parseIntOr0(scheduleRow.scheduleTransactionCode);
    if (schedTx > 0) {
        const openTx = parseIntOr0(scheduleField(raw, [
            'MaintenanceScheduleTransaction_Code', 'maintenanceScheduleTransaction_Code',
            'ScheduleTransactionCode', 'scheduleTransactionCode'
        ]));
        if (openTx > 0 && openTx === schedTx) return true;
    }
    const directCode = parseIntOr0(scheduleRow.openRequestCode);
    if (directCode > 0 && parseIntOr0(openRow.code) === directCode) return true;
    const openMachine = parseIntOr0(openRow.machineCode);
    const schedMachine = parseIntOr0(scheduleRow.machineCode);
    if (openMachine && schedMachine && openMachine !== schedMachine) return false;
    if (!openMachine && !schedMachine) {
        const openName = String(openRow.machine || '').trim().toLowerCase();
        const schedName = String(scheduleRow.machine || '').trim().toLowerCase();
        if (openName && schedName && openName !== schedName) return false;
    }
    const plan = String(scheduleRow.plan || '').trim().toLowerCase();
    const typeName = String(scheduleField(raw, [
        'MaintenanceTypeName', 'maintenanceTypeName', 'Plan', 'plan'
    ]) || '').trim().toLowerCase();
    if (plan && typeName && plan !== typeName) return false;
    if (plan && !typeName) {
        const problem = String(openRow.problem || '').trim().toLowerCase();
        if (problem && problem.indexOf(plan) === -1) return false;
    }
    const schedPeriod = normalizePeriodMatchText(scheduleRow.periodOccurrence || scheduleRow.periodicity);
    const openPeriod = normalizePeriodMatchText(scheduleField(raw, [
        'PeriodOccurrence', 'periodOccurrence', 'Periodicity', 'periodicity'
    ]));
    if (schedPeriod && openPeriod && schedPeriod !== openPeriod
        && openPeriod.indexOf(schedPeriod) === -1 && schedPeriod.indexOf(openPeriod) === -1) {
        return false;
    }
    return true;
}

function maintenanceRequestsForScheduleRaiseSync() {
    const seen = {};
    const rows = [];
    function push(row) {
        const code = parseIntOr0(row && row.code);
        if (code <= 0) return;
        const key = 'c:' + code;
        if (seen[key]) return;
        seen[key] = true;
        rows.push(row);
    }
    (page.openRequestsSource || []).forEach(push);
    (page.closedClosureSource || []).forEach(push);
    return rows;
}

function applyRaisedFromOpenRequestsToSchedule() {
    const queues = maintenanceRequestsForScheduleRaiseSync();
    const rows = (page.upcomingSource && page.upcomingSource.length)
        ? page.upcomingSource
        : (page.upcoming || []);
    if (!queues.length || !rows.length) return;
    let changed = false;
    rows.forEach(function (scheduleRow) {
        if (isScheduleRowRaised(scheduleRow)) return;
        const cleared = page.scheduleRaisedClearedKeys || {};
        const idKeys = scheduleRowRaisedIdentityKeys(scheduleRow);
        if (idKeys.some(function (key) { return cleared[key]; })) return;
        const matchedOpen = queues.find(function (openRow) {
            return openRequestMatchesScheduleRow(openRow, scheduleRow);
        });
        if (matchedOpen) {
            scheduleRow.openRequestCode = parseIntOr0(matchedOpen.code);
            scheduleRow.openRequestNo = String(matchedOpen.requestNo || '').trim();
            markScheduleRowRaisedPermanent(scheduleRow);
            changed = true;
        }
    });
    if (changed) {
        applyRaisedFlagsToScheduleRows(rows);
        page.upcomingSource = sortUpcomingScheduleRows(rows.slice());
        page.upcoming = page.upcomingSource.slice();
        if (page.tab === 'schedule') renderSchedule();
    }
}

function markRaisedFromSubmittedRequest(savedCode, savedRequestNo) {
    const masterCode = parseIntOr0(savedCode);
    const requestNo = String(savedRequestNo || '').trim();
    const active = page.activeScheduleRaiseRow;
    if (active) {
        if (masterCode > 0) active.openRequestCode = masterCode;
        if (requestNo) active.openRequestNo = requestNo;
        markScheduleRowRaisedPermanent(active);
        clearScheduleRowHiddenFromUpcomingGrid(active);
        page.activeScheduleRaiseRow = null;
        return;
    }
    const machineCode = parseIntOr0(valueOf('ddlMachine'));
    const typeCode = parseIntOr0(page.maintenanceType.value);
    const period = normalizePeriodMatchText(selectedText('ddlPeriod') || valueOf('ddlPeriod'));
    const planText = String(page.maintenanceType.text || '').trim().toLowerCase();
    (page.upcomingSource || []).forEach(function (row) {
        if (isScheduleRowRaised(row)) return;
        if (machineCode && parseIntOr0(row.machineCode) !== machineCode) return;
        if (typeCode && parseIntOr0(row.maintenanceTypeCode) !== typeCode) return;
        if (!typeCode && planText && String(row.plan || '').trim().toLowerCase() !== planText) return;
        const rowPeriod = normalizePeriodMatchText(row.periodOccurrence || row.periodicity);
        if (period && rowPeriod && rowPeriod !== period) return;
        if (masterCode > 0) row.openRequestCode = masterCode;
        if (requestNo) row.openRequestNo = requestNo;
        markScheduleRowRaisedPermanent(row);
        clearScheduleRowHiddenFromUpcomingGrid(row);
    });
}

function ensureUpcomingScheduleLoadedForSync(machineMaster_Code) {
    const hasRows = (page.upcomingSource && page.upcomingSource.length)
        || (page.upcoming && page.upcoming.length);
    if (hasRows) return Promise.resolve();
    const machineCode = parseIntOr0(machineMaster_Code);
    return locateUpcomingSchedule(machineCode, { force: true, silent: true });
}

function isValidUpcomingRow(row) {
    if (!row) return false;
    const machine = String(row.machine || '').trim();
    const machineCode = parseIntOr0(row.machineCode);
    const plan = String(row.plan || '').trim();
    const scheduleCode = parseIntOr0(row.scheduleCode);
    const txCode = parseIntOr0(row.scheduleTransactionCode);
    const hasMachine = !!(machine || machineCode);
    const hasPlan = !!plan;
    const hasScheduleKeys = scheduleCode > 0 || txCode > 0;
    return hasMachine && (hasPlan || hasScheduleKeys);
}

/** Upcoming Schedule tab — locate via Maintenance Request API only. */
function locateUpcomingSchedule(machineMaster_Code, options) {
    options = options || {};
    const silent = !!options.silent;
    const tabSwitch = !!options.tabSwitch;
    const useOverlayLoader = !silent && !tabSwitch;
    if (page.scheduleLocateBusy && !options.force) return Promise.resolve();
    if (options.force) page.scheduleLocateBusy = false;
    page.schedulePage = 1;
    page.scheduleLocateBusy = true;
    page.scheduleMastersByMachine = {};
    let machineCode = parseIntOr0(machineMaster_Code);
    if (machineMaster_Code === undefined || machineMaster_Code === null) {
        const machineEl = document.getElementById('ddlScheduleMachine');
        if (machineEl && machineEl.value) machineCode = parseIntOr0(machineEl.value);
    }
    if (!silent) {
        if (!tabSwitch) page.upcoming = [];
        renderSchedule();
        if (useOverlayLoader) mrShowLoader();
    }
    return MaintenanceRequestService.GetUpcomingScheduleLocate(machineCode)
        .then(function (response) {
            const list = asList(response);
            page.upcoming = sortUpcomingScheduleRows(list.map(mapUpcomingLocateRow).filter(isValidUpcomingRow));
            page.upcomingSource = sortUpcomingScheduleRows(page.upcoming.slice());
            persistScheduleRaisedFromApiRows(page.upcomingSource);
            applyRaisedFlagsToScheduleRows(page.upcomingSource);
            applyRaisedFromOpenRequestsToSchedule();
            page.upcoming = page.upcomingSource.slice();
            page.scheduleFilterCount = 0;
            if (!silent) {
                if (!page.upcoming.length && list.length > 0) {
                    toastr.warning('Schedule data returned but could not be mapped. Check procedure column names.');
                } else if (!page.upcoming.length) {
                    toastr.info('No maintenance schedules found. Save plans in Maintenance Schedule Master first.');
                }
            }
            renderSchedule();
        })
        .catch(function (err) {
            page.upcoming = [];
            page.upcomingSource = [];
            const xhr = err && err.xhr;
            let apiMsg = '';
            if (xhr && xhr.responseText) apiMsg = String(xhr.responseText).trim().replace(/^"(.*)"$/s, '$1');
            if (!apiMsg && err && err.message) apiMsg = String(err.message);
            toastr.error(apiMsg
                ? ('Unable to load upcoming schedules: ' + apiMsg.substring(0, 220))
                : 'Unable to load upcoming schedules. Deploy USP_WebAPI_MaintenanceRequest mode UpcomingScheduleLocate.');
            renderSchedule();
        })
        .finally(function () {
            page.scheduleLocateBusy = false;
            page.scheduleListFetched = true;
            if (useOverlayLoader) mrHideLoader();
        });
}

function findUpcomingRowByKey(key) {
    if (!key) return null;
    const dataset = sortUpcomingScheduleRows(scheduleDatasetRows());
    for (let index = 0; index < dataset.length; index++) {
        const row = dataset[index];
        if (scheduleRowKey(row, index) === key || String(row.rowKey || '') === key) return row;
    }
    return null;
}

function resolveUpcomingRowFromRaiseButton(button) {
    if (!button) return null;
    const tr = button.closest('tr');
    const key = tr ? tr.getAttribute('data-row-key') : '';
    const resolved = findUpcomingRowByKey(key);
    if (resolved) return resolved;
    return {
        scheduleCode: button.dataset.scheduleCode || '',
        machineCode: button.dataset.machineCode || '',
        machine: button.dataset.machine || '',
        machineDetail: '',
        maintenanceTypeCode: button.dataset.maintenanceType || '',
        periodOccurrence: button.dataset.period || '',
        periodicity: button.dataset.period || '',
        plan: button.dataset.plan || '',
        priority: '',
        scheduleTransactionCode: 0,
        nextDue: ''
    };
}

function resolveMaintenanceTypeForRow(row) {
    if (!row) return;
    let code = String(row.maintenanceTypeCode || '').trim();
    let text = String(row.plan || '').trim();
    if (!code && text) {
        const button = Array.from(document.querySelectorAll('#mrPlanTypes .mr-type-btn')).find(function (item) {
            return item.textContent.trim().toLowerCase() === text.toLowerCase()
                || String(item.dataset.value || '') === text;
        });
        if (button) {
            code = String(button.dataset.value || '');
            text = button.textContent.trim();
        }
    }
    if (!code && text) {
        const fallback = FALLBACK_MAINTENANCE_TYPES.find(function (item) {
            return item.text.toLowerCase() === text.toLowerCase();
        });
        if (fallback) {
            code = fallback.value;
            text = fallback.text;
        }
    }
    if (code || text) {
        chooseMaintenanceType(code, text || maintenanceTypeLabel(code));
    }
}

function periodOptionMatches(option, target) {
    if (!option || !target) return false;
    const needle = normalizePeriodMatchText(target);
    if (!needle) return false;
    const value = normalizePeriodMatchText(option.value);
    const text = normalizePeriodMatchText(option.text);
    if (value === needle || text === needle) return true;
    if (text.indexOf(needle) !== -1 || needle.indexOf(text) !== -1) return true;
    const needleCore = needle.replace(/\s*\([^)]*\)\s*/g, '').trim();
    const textCore = text.replace(/\s*\([^)]*\)\s*/g, '').trim();
    return !!(needleCore && (textCore === needleCore || textCore.indexOf(needleCore) !== -1 || needleCore.indexOf(textCore) !== -1));
}

function ensurePendingPeriodOption(pending) {
    const text = String(pending || '').trim().replace(/\s+-\s+/g, ' · ');
    if (!text) return;
    const period = document.getElementById('ddlPeriod');
    if (!period) return;
    const exists = Array.from(period.options).some(function (option) {
        return periodOptionMatches(option, text);
    });
    if (exists) return;
    const option = document.createElement('option');
    option.value = text;
    option.textContent = text;
    period.appendChild(option);
}

function applyPendingPeriodOccurrence() {
    const pending = page.pendingPeriodOccurrence;
    if (!pending) return;
    const period = document.getElementById('ddlPeriod');
    if (!period || period.disabled || period.options.length < 2) return;
    ensurePendingPeriodOption(pending);
    const match = Array.from(period.options).find(function (option) {
        return periodOptionMatches(option, pending);
    });
    if (match) {
        period.value = match.value;
        markPlaceholder(period);
        showDetailSection();
        page.pendingPeriodOccurrence = '';
    }
}

function applyPriorityFromSchedule(priority) {
    const label = String(priority || '').trim();
    if (!label) return;
    page.priority = label;
    renderPriorities(page.prioritiesCache || []);
}

function setMachineFromScheduleRow(row) {
    const machineSelect = document.getElementById('ddlMachine');
    if (!machineSelect) return false;
    if (row.machineCode) {
        const hasCode = Array.from(machineSelect.options).some(function (option) {
            return option.value === String(row.machineCode);
        });
        if (hasCode) {
        machineSelect.value = String(row.machineCode);
        markPlaceholder(machineSelect);
            return true;
        }
    }
    if (row.machine) {
        const machineText = String(row.machine).trim().toLowerCase();
        const match = Array.from(machineSelect.options).find(function (option) {
            const text = String(option.text || '').trim().toLowerCase();
            return text.indexOf(machineText) !== -1 || text.split('·')[0].trim() === machineText;
        });
        if (match) {
            machineSelect.value = match.value;
            markPlaceholder(machineSelect);
            return true;
        }
    }
    return false;
}

function showSchedulePrefillBanner(row) {
    const banner = document.getElementById('mrSchedulePrefill');
    if (!banner || !row) return;
    const title = document.getElementById('mrSchedulePrefillTitle');
    const sub = document.getElementById('mrSchedulePrefillSub');
    const pri = document.getElementById('mrSchedulePrefillPri');
    const machine = String(row.machine || '').trim();
    const detail = String(row.machineDetail || '').trim();
    const plan = String(row.plan || '').trim();
    if (title) title.textContent = 'Auto-filled from schedule';
    if (sub) {
        sub.textContent = (machine + (detail ? ' (' + detail + ')' : ''))
            + (plan ? ' · ' + plan : '');
    }
    if (pri) {
        pri.textContent = String(row.priority || 'Medium').trim();
        pri.className = 'mr-pri ' + priorityClass(row.priority);
        pri.innerHTML = '<i></i>' + esc(String(row.priority || 'Medium').trim());
    }
    banner.hidden = false;
}

function hideSchedulePrefillBanner() {
    const banner = document.getElementById('mrSchedulePrefill');
    if (banner) banner.hidden = true;
}

function scheduleDetailList(detail, names) {
    if (!detail) return [];
    for (let index = 0; index < names.length; index++) {
        const list = asList(detail[names[index]]);
        if (list.length) return list;
    }
    return [];
}

function isMaintenanceRequestMasterRow(row) {
    if (!row || typeof row !== 'object') return false;
    return !!scheduleField(row, [
        'RequestNo', 'requestNo', 'ProblemSymptom', 'problemSymptom',
        'ClosureStatus', 'closureStatus', 'RequestType', 'requestType'
    ]);
}

function isMaintenanceRequestCheckListRow(row) {
    if (!row || typeof row !== 'object') return false;
    const checkCode = parseIntOr0(scheduleField(row, [
        'MaintenanceCheckListMaster_Code', 'maintenanceCheckListMaster_Code'
    ]));
    if (!checkCode) return false;
    return !parseIntOr0(scheduleField(row, ['ItemMaster_Code', 'itemMaster_Code']));
}

function isMaintenanceRequestItemListRow(row) {
    if (!row || typeof row !== 'object') return false;
    if (parseIntOr0(scheduleField(row, ['ItemMaster_Code', 'itemMaster_Code'])) > 0) return true;
    const masterLink = parseIntOr0(scheduleField(row, ['MaintenanceRequestMaster_Code', 'maintenanceRequestMaster_Code']));
    if (!masterLink) return false;
    return scheduleField(row, ['Qty', 'qty']) != null
        || scheduleField(row, ['QtyUsed', 'qtyUsed']) != null
        || scheduleField(row, ['Disposition', 'disposition'])
        || scheduleField(row, ['GatePassDcNo', 'gatePassDcNo']);
}

function partitionMaintenanceRequestRows(rows) {
    const master = [];
    const checkLists = [];
    const itemLists = [];
    const costing = [];
    asList(rows).forEach(function (row) {
        if (isMaintenanceRequestMasterRow(row)) {
            master.push(row);
            return;
        }
        if (isMaintenanceRequestCheckListRow(row)) {
            checkLists.push(row);
            return;
        }
        if (isMaintenanceRequestCostingRow(row)) {
            costing.push(row);
            return;
        }
        if (isMaintenanceRequestItemListRow(row)) {
            itemLists.push(row);
        }
    });
    return { master: master, checkLists: checkLists, itemLists: itemLists, costing: costing };
}

function isMaintenanceRequestCostingRow(row) {
    if (!row || typeof row !== 'object') return false;
    if (isMaintenanceRequestMasterRow(row)) return false;
    if (isMaintenanceRequestCheckListRow(row)) return false;
    if (isMaintenanceRequestItemListRow(row)) return false;
    if (parseIntOr0(scheduleField(row, ['MaintenanceRequestMaster_Code', 'maintenanceRequestMaster_Code'])) <= 0) return false;
    return scheduleField(row, [
        'ApprovedBy', 'approvedBy', 'CostingStatus', 'costingStatus',
        'TotalCost', 'totalCost', 'LabourCost', 'labourCost', 'PartsCost', 'partsCost',
        'GlAccount', 'glAccount', 'GlExpenseAccount', 'glExpenseAccount',
        'CostCentre', 'costCentre'
    ]) != null;
}

function mergeNormalizedDetailParts(master, checkLists, itemLists, costing) {
    let m = asList(master);
    let c = asList(checkLists);
    let i = asList(itemLists);
    let cost = asList(costing);
    if (m.length > 1 && !i.length && !c.length && !cost.length) {
        const split = partitionMaintenanceRequestRows(m);
        if (split.master.length || split.itemLists.length || split.checkLists.length || split.costing.length) {
            m = split.master.length ? split.master : m.slice(0, 1);
            c = c.concat(split.checkLists);
            i = i.concat(split.itemLists);
            cost = cost.concat(split.costing || []);
        }
    }
    return { master: m, checkLists: c, itemLists: i, costing: cost };
}

function mergeNormalizedMaintenanceDetails(primary, secondary) {
    const a = normalizeMaintenanceRequestDetail(primary);
    const b = normalizeMaintenanceRequestDetail(secondary);
    return {
        master: a.master.length ? a.master : b.master,
        checkLists: a.checkLists.length ? a.checkLists : b.checkLists,
        itemLists: a.itemLists.length ? a.itemLists : b.itemLists,
        costing: a.costing.length ? a.costing : b.costing
    };
}

function flattenNormalizedMaintenanceDetail(normalized) {
    if (!normalized) return [];
    return []
        .concat(normalized.master || [])
        .concat(normalized.checkLists || [])
        .concat(normalized.itemLists || [])
        .concat(normalized.costing || []);
}

/** Normalizes Locate / GetByCode API shapes to { master, checkLists, itemLists, costing }. */
function normalizeMaintenanceRequestDetail(response) {
    if (!response) return { master: [], checkLists: [], itemLists: [], costing: [] };
    if (Array.isArray(response)) {
        if (response.length && Array.isArray(response[0])) {
            return mergeNormalizedDetailParts(response[0], response[1], response[2], response[3]);
        }
        const partitioned = partitionMaintenanceRequestRows(response);
        if (partitioned.master.length || partitioned.itemLists.length || partitioned.checkLists.length || partitioned.costing.length) {
            return {
                master: partitioned.master,
                checkLists: partitioned.checkLists,
                itemLists: partitioned.itemLists,
                costing: partitioned.costing
            };
        }
        if (response.length === 1 && response[0] && typeof response[0] === 'object') {
            return normalizeMaintenanceRequestDetail(response[0]);
        }
        return mergeNormalizedDetailParts(response, [], [], []);
    }
    if (typeof response !== 'object') return { master: [], checkLists: [], itemLists: [], costing: [] };

    const master = asList(response.Master || response.master);
    const checkLists = scheduleDetailList(response, [
        'checkLists', 'CheckLists', 'CheckListDetails', 'checkListDetails'
    ]);
    let itemLists = scheduleDetailList(response, [
        'itemLists', 'ItemLists', 'ItemListDetails', 'itemListDetails',
        'MaintenanceRequestItemListDetails', 'maintenanceRequestItemListDetails'
    ]);
    const spares = scheduleDetailList(response, ['spares', 'Spares']);
    if (!itemLists.length && spares.length) {
        itemLists = spares;
    } else if (spares.length) {
        const seen = {};
        itemLists.forEach(function (row) {
            const key = parseIntOr0(scheduleField(row, ['Code', 'code']))
                || (String(parseIntOr0(scheduleField(row, ['ItemMaster_Code', 'itemMaster_Code']))) + '|' + parseIntOr0(scheduleField(row, ['Qty', 'qty'])));
            if (key) seen[key] = true;
        });
        spares.forEach(function (row) {
            const key = parseIntOr0(scheduleField(row, ['Code', 'code']))
                || (String(parseIntOr0(scheduleField(row, ['ItemMaster_Code', 'itemMaster_Code']))) + '|' + parseIntOr0(scheduleField(row, ['Qty', 'qty'])));
            if (!key || !seen[key]) itemLists.push(row);
        });
    }
    const costing = scheduleDetailList(response, [
        'costing', 'Costing', 'MaintenanceRequestCosting', 'maintenanceRequestCosting'
    ]);

    if (master.length || checkLists.length || itemLists.length || costing.length) {
        return mergeNormalizedDetailParts(master, checkLists, itemLists, costing);
    }

    const t0 = asList(response.Table || response.table);
    const t1 = asList(response.Table1 || response.table1);
    const t2 = asList(response.Table2 || response.table2);
    const t3 = asList(response.Table3 || response.table3);
    if (t0.length || t1.length || t2.length || t3.length) {
        return mergeNormalizedDetailParts(t0, t1, t2, t3);
    }

    const flat = listFromApiResponse(response);
    if (flat.length && flat[0] && typeof flat[0] === 'object') {
        const row = flat[0];
        if (scheduleField(row, ['RequestNo', 'requestNo', 'Code', 'code'])) {
            return { master: flat, checkLists: [], itemLists: [], costing: [] };
        }
    }
    return { master: [], checkLists: [], itemLists: [], costing: [] };
}

function applyLoadedCostingRow(costRow) {
    if (!costRow || typeof costRow !== 'object') {
        page.loadedCosting = null;
        return;
    }
    page.loadedCosting = costRow;
    const centre = scheduleField(costRow, ['CostCentre', 'costCentre']);
    if (centre) selectOptionByValue('ddlCostCentre', centre);
    const manHours = scheduleField(costRow, ['ManHours', 'manHours']);
    if (manHours != null && manHours !== '') {
        const mh = document.getElementById('txtCostManHours');
        if (mh) mh.value = String(manHours);
    }
    const labourRate = scheduleField(costRow, ['LabourRate', 'labourRate']);
    if (labourRate != null && labourRate !== '') {
        const lr = document.getElementById('txtLabourRate');
        if (lr) lr.value = String(labourRate);
    }
    const empCode = scheduleField(costRow, ['EmployeeMaster_Code', 'employeeMaster_Code', 'Employeemaster_Code']);
    const approvedBy = empCode || scheduleField(costRow, ['ApprovedBy', 'approvedBy']);
    if (approvedBy) renderApprovedBySelect(String(approvedBy));
    const gl = scheduleField(costRow, ['GlAccount', 'glAccount', 'GlExpenseAccount', 'glExpenseAccount']);
    if (gl) renderGlAccountSelect(String(gl));
    const vendor = scheduleField(costRow, [
        'VendorAmcCharge', 'vendorAmcCharge', 'VendorCharge', 'vendorCharge'
    ]);
    if (vendor != null && vendor !== '') {
        const vendorEl = document.getElementById('txtVendorCharge');
        if (vendorEl) vendorEl.value = String(vendor);
    }
    const misc = scheduleField(costRow, [
        'OtherMiscCharge', 'otherMiscCharge', 'OtherMisc', 'otherMisc'
    ]);
    if (misc != null && misc !== '') {
        const miscEl = document.getElementById('txtMiscCharge');
        if (miscEl) miscEl.value = String(misc);
    }
}

function applyCostingRatesFromPersistedItemLists() {
    const lists = page.persistedItemLists || [];
    if (!lists.length || !(page.costItems || []).length) return;
    page.costItems.forEach(function (row) {
        const itemMasterCode = parseIntOr0(row.itemKey);
        const itemCodeKey = String(row.itemCode || '').trim().toLowerCase();
        const itemNameKey = String(row.itemName || '').trim().toLowerCase();
        const match = lists.find(function (item) {
            const imc = parseIntOr0(scheduleField(item, ['ItemMaster_Code', 'itemMaster_Code']));
            if (itemMasterCode > 0 && imc === itemMasterCode) return true;
            const code = String(scheduleField(item, ['ItemCode', 'itemCode']) || '').trim().toLowerCase();
            const name = String(scheduleField(item, ['ItemName', 'itemName', 'Desp']) || '').trim().toLowerCase();
            return (itemCodeKey && code && code === itemCodeKey)
                || (itemNameKey && name && name === itemNameKey);
        });
        if (!match) return;
        const rate = costRateFromPersisted(scheduleField(match, ['Rate', 'rate']));
        if (rate) row.rate = rate;
    });
}

function formatClosureMachineLabel(master) {
    if (!master) return '';
    const machineNo = String(scheduleField(master, ['MachineNo', 'machineNo', 'Machine', 'machine']) || '').trim();
    const machineName = String(scheduleField(master, [
        'MachineName', 'machineName', 'Desp', 'desp', 'MachineDetail', 'machineDetail'
    ]) || '').trim();
    if (machineNo && machineName && machineName.toLowerCase() !== machineNo.toLowerCase()) {
        return machineNo + ' \u00b7 ' + machineName;
    }
    return machineName || machineNo || '';
}

function findMachineInLookup(machineCode) {
    const code = parseIntOr0(machineCode);
    if (!code) return null;
    const list = page.machines || [];
    return list.find(function (item) {
        return parseIntOr0(scheduleField(item, [
            'Code', 'code', 'MachineMaster_Code', 'machineMaster_Code'
        ])) === code;
    }) || null;
}

/** Machine label for Closure reference — master row, lookup list, or code. */
function resolveMachineLabelForClosure(master) {
    if (!master) return '';
    let text = formatClosureMachineLabel(master);
    if (text) return text;
    const machineCode = parseIntOr0(scheduleField(master, ['MachineMaster_Code', 'machineMaster_Code']));
    const found = findMachineInLookup(machineCode);
    if (found) {
        text = formatClosureMachineLabel(found);
        if (text) return text;
    }
    const masterCode = parseIntOr0(scheduleField(master, ['Code', 'code']));
    const requestNo = String(scheduleField(master, ['RequestNo', 'requestNo']) || '').trim();
    const queueRow = (page.openRequestsSource || []).find(function (row) {
        if (masterCode > 0 && parseIntOr0(row.code) === masterCode) return true;
        return requestNo && String(row.requestNo || '').trim() === requestNo;
    });
    if (queueRow) {
        text = openQueueMachineLabel(queueRow);
        if (text) return text;
    }
    if (machineCode > 0) return String(machineCode);
    return '';
}

function fillClosureReferenceFields(master) {
    if (!master) return;
    const requestNo = String(scheduleField(master, ['RequestNo', 'requestNo']) || '').trim();
    const machineText = resolveMachineLabelForClosure(master);
    const problem = String(scheduleField(master, [
        'ProblemSymptom', 'problemSymptom', 'Problem', 'problem'
    ]) || '').trim();

    const req = document.getElementById('txtClosureRequestNo');
    if (req && requestNo) req.value = requestNo;
    const machineInput = document.getElementById('txtClosureMachine');
    if (machineInput) machineInput.value = machineText;
    const problemInput = document.getElementById('txtClosureProblem');
    if (problemInput) problemInput.value = problem;
    const costMachine = document.getElementById('txtCostMachine');
    if (costMachine && machineText) costMachine.value = machineText;

    let closureStatus = scheduleField(master, ['ClosureStatus', 'closureStatus']);
    setSelectFieldValue('ddlClosureStatus', closureStatus ? closureStatus : 'Pending');

    if (requestNo) setRequestNo(requestNo);

    const context = document.getElementById('mrClosureContextLine');
    if (context) {
        const parts = [];
        if (requestNo) parts.push(requestNo);
        if (machineText) parts.push(machineText);
        if (problem) parts.push(problem);
        if (parts.length) {
            context.textContent = parts.join(' \u00b7 ');
            context.hidden = false;
        } else {
            context.textContent = '';
            context.hidden = true;
        }
    }
}

function refreshClosureReferenceFromState() {
    if (!page.masterCode) return;
    if (page.loadedMaster) {
        fillClosureReferenceFields(page.loadedMaster);
        return;
    }
    const queueRow = (page.openRequestsSource || []).find(function (row) {
        return parseIntOr0(row.code) === page.masterCode;
    });
    if (!queueRow) return;
    const seed = queueRow.rawItem
        ? Object.assign({}, queueRow.rawItem)
        : {
            Code: page.masterCode,
            RequestNo: queueRow.requestNo,
            ProblemSymptom: queueRow.problem,
            MachineMaster_Code: queueRow.machineCode,
            Machine: queueRow.machine,
            MachineNo: queueRow.machine
        };
    page.loadedMaster = seed;
    fillClosureReferenceFields(seed);
}

function transactionRowNoForScheduleRow(transactions, row) {
    const txCode = parseIntOr0(row && row.scheduleTransactionCode);
    const typeCode = parseIntOr0(row && row.maintenanceTypeCode);
    if (txCode) {
        const tx = transactions.find(function (item) {
            return parseIntOr0(scheduleField(item, [
                'Code', 'code', 'MaintenanceScheduleTransaction_Code', 'maintenanceScheduleTransaction_Code'
            ])) === txCode;
        });
        if (tx) return parseIntOr0(scheduleField(tx, ['rowNo', 'RowNo']));
    }
    if (typeCode) {
        const tx = transactions.find(function (item) {
            return parseIntOr0(scheduleField(item, [
                'maintenanceTypeMaster_Code', 'MaintenanceTypeMaster_Code'
            ])) === typeCode;
        });
        if (tx) return parseIntOr0(scheduleField(tx, ['rowNo', 'RowNo']));
    }
    return transactions.length ? parseIntOr0(scheduleField(transactions[0], ['rowNo', 'RowNo'])) : 0;
}

function checklistLabelForCode(code) {
    const select = document.getElementById('ddlChecklist');
    if (select) {
        const option = Array.from(select.options).find(function (item) {
            return item.value === String(code);
        });
        if (option && option.text) return option.text;
    }
    return 'Checklist';
}

function applyScheduleTargetFromRow(row) {
    ensureTargetCompletionDateTime(true);
}

function defaultTargetCompletionDateTime() {
    return closureActualDateTimeNowRounded();
}

function setTargetCompletionDateTime(date) {
    const text = document.getElementById('txtTargetOn');
    const native = document.getElementById('txtTargetOnNative');
    if (!text || !native || !date) return;
    native.value = toNativeDateTimeValue(date);
    text.value = formatDisplayDateTime(date);
    text.classList.remove('is-invalid');
}

function ensureTargetCompletionDateTime(forceNow) {
    const text = document.getElementById('txtTargetOn');
    const native = document.getElementById('txtTargetOnNative');
    if (!text || !native) return;
    const now = defaultTargetCompletionDateTime();
    const hasText = String(text.value || '').trim();
    const hasNative = String(native.value || '').trim();
    if (forceNow) {
        setTargetCompletionDateTime(now);
        return;
    }
    if (!hasText && !hasNative) {
        setTargetCompletionDateTime(now);
        return;
    }
    if (hasText) syncTextDateTimeToNative(text, native);
    else if (hasNative) syncNativeDateTimeToText(text, native);
    if (!String(native.value || '').trim()) setTargetCompletionDateTime(now);
}

function closureActualDateTimeNowRounded() {
    const now = new Date();
    now.setSeconds(0, 0);
    return now;
}

function ensureClosureActualDateTimeDefaults() {
    const pairs = [
        ['txtActualStart', 'txtActualStartNative'],
        ['txtActualEnd', 'txtActualEndNative']
    ];
    let changed = false;
    pairs.forEach(function (ids) {
        const text = document.getElementById(ids[0]);
        const native = document.getElementById(ids[1]);
        if (!text || !native) return;
        if (String(text.value || '').trim() || String(native.value || '').trim()) return;
        setDateTimeFieldsFromAny(ids[0], ids[1], closureActualDateTimeNowRounded());
        changed = true;
    });
    if (changed) paintDowntime();
}

function parseAnyDateTime(value) {
    if (value == null || value === '') return null;
    if (value instanceof Date) {
        return isNaN(value.getTime()) ? null : new Date(value.getTime());
    }
    const text = String(value).trim();
    if (!text) return null;
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(text)) {
        const d = new Date(text);
        if (!isNaN(d.getTime())) return d;
    }
    const spaced = parseDisplayDateTime(text);
    if (spaced) return spaced;
    const split = parseApiDateTime(text, '');
    if (split) return split;
    const d = new Date(text);
    return isNaN(d.getTime()) ? null : d;
}

function setDateTimeFieldsFromAny(textId, nativeId, value) {
    const parsed = parseAnyDateTime(value);
    if (!parsed) return;
    const native = document.getElementById(nativeId);
    const text = document.getElementById(textId);
    if (native) native.value = toNativeDateTimeValue(parsed);
    if (text) text.value = formatDisplayDateTime(parsed);
}

function toLocalDateTimeIsoString(date) {
    if (!date || isNaN(date.getTime())) return null;
    const pad = function (n) { return String(n).padStart(2, '0'); };
    return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate())
        + 'T' + pad(date.getHours()) + ':' + pad(date.getMinutes()) + ':' + pad(date.getSeconds());
}

function enrichRequestFromScheduleDetail(detail, row, options) {
    const opts = options || {};
    const masterScheduleCode = parseIntOr0(scheduleField(detail, [
        'code', 'Code', 'MaintenanceScheduleMaster_Code', 'maintenanceScheduleMaster_Code'
    ])) || parseIntOr0(row && row.scheduleCode);
    rememberMaintenanceScheduleMasterCode(
        masterScheduleCode,
        row && (row.machineCode || parseIntOr0(valueOf('ddlMachine')))
    );
    if (!opts.prefillItemsAndChecklist) {
        return;
    }
    const transactions = scheduleDetailList(detail, ['transactions', 'Transactions']);
    const checkLists = scheduleDetailList(detail, ['checkLists', 'CheckLists']);
    const items = scheduleDetailList(detail, ['items', 'Items']);
    const rowNo = transactionRowNoForScheduleRow(transactions, row);
    page.checklist = [];
    const checks = rowNo
        ? checkLists.filter(function (item) {
            return parseIntOr0(scheduleField(item, ['rowNo', 'RowNo'])) === rowNo;
        })
        : checkLists;
    checks.forEach(function (item) {
        const code = parseIntOr0(scheduleField(item, [
            'maintenanceCheckListMaster_Code', 'MaintenanceCheckListMaster_Code', 'Code', 'code'
        ]));
        if (code) addChecklistItem(String(code), checklistLabelForCode(code));
    });
    const spareRows = rowNo
        ? items.filter(function (item) {
            return parseIntOr0(scheduleField(item, ['rowNo', 'RowNo'])) === rowNo;
        })
        : items;
    page.plannedSpares = spareRows.map(function (item) {
            const key = parseIntOr0(scheduleField(item, ['ItemMaster_Code', 'itemMaster_Code', 'Code', 'code']));
            return {
                itemKey: key ? String(key) : '',
                itemCode: scheduleField(item, ['ItemCode', 'itemCode', 'Item_Code']) || '',
                itemName: scheduleField(item, ['ItemName', 'itemName', 'Desp', 'Description']) || '',
                plannedQty: String(parseIntOr0(scheduleField(item, ['Qty', 'qty', 'Quantity'])) || ''),
                action: scheduleField(item, ['Action', 'action']) || ''
            };
        }).filter(function (spare) { return spare.itemKey || spare.itemCode || spare.plannedQty; });
    if (!page.plannedSpares.length) {
        page.plannedSpares = [{ itemKey: '', itemCode: '', itemName: '', plannedQty: '', action: '' }];
    }
        renderPlannedSpares();
    if (transactions.length) {
        const tx = rowNo
            ? transactions.find(function (item) { return parseIntOr0(scheduleField(item, ['rowNo', 'RowNo'])) === rowNo; })
            : transactions[0];
        const problem = scheduleField(tx, ['Problem', 'problem', 'Remarks', 'remarks', 'Description', 'description']);
        const problemField = document.getElementById('txtProblem');
        if (problemField && problem && !String(problemField.value || '').trim()) {
            problemField.value = problem;
        }
    }
    applyScheduleTargetFromRow(row);
    updateScheduleMatchBanner(row);
}

function updateScheduleMatchBanner(row) {
    const title = document.getElementById('mrMatchTitle');
    const text = document.getElementById('mrMatchText');
    if (!title || !text || !row) return;
    const machineName = selectedText('ddlMachine') || String(row.machine || '').trim();
    const typeName = page.maintenanceType.text || String(row.plan || 'Plan').trim();
    const shortName = machineName.split('·')[0].trim() || machineName;
    const period = selectedText('ddlPeriod') || String(row.periodOccurrence || row.periodicity || '').trim();
    title.textContent = typeName + ' plan matched · ' + shortName;
    text.textContent = (period || 'Period') + ' · checklist and planned spares for this period';
}

function applyScheduleRowToRequest(row) {
    const requestType = document.getElementById('ddlRequestType');
    if (requestType) {
        const scheduleOption = Array.from(requestType.options).find(function (option) {
            return /schedule/i.test(String(option.text || ''));
        });
        if (scheduleOption) {
            requestType.value = scheduleOption.value;
            markPlaceholder(requestType);
            showMachineSection();
        }
    }
    if (setMachineFromScheduleRow(row)) {
        showPlanSection();
    }
    applyPriorityFromSchedule(row.priority);
    applyLoggedInReportedBy();
}

function loadScheduleDetailForRequest(row) {
    const scheduleCode = parseIntOr0(row.scheduleCode)
        || (row.machineCode ? page.scheduleMastersByMachine[row.machineCode] : 0);
    if (!scheduleCode) {
        page.prefillFromSchedule = false;
        page.pendingScheduleRow = null;
        return;
    }
    MaintenanceScheduleMasterService.GetMaintenanceScheduleMasterByCode(scheduleCode)
        .then(function (detail) {
            if (detail) enrichRequestFromScheduleDetail(detail, row, { prefillItemsAndChecklist: true });
        })
        .catch(function () { })
        .finally(function () {
            page.prefillFromSchedule = false;
            page.pendingScheduleRow = null;
        });
}

function raiseRequestFromScheduleRow(row) {
    if (!row) return;
    if (!canMrNew()) {
        mrCheckOptionRight('New', 'Y');
        return;
    }
    if (!page.rights.allowNew) {
        toastr.warning(MR_TITLE_BRANCH_NEW);
        return;
    }
    if (isScheduleRowRaised(row)) {
        toastr.info('A request is already raised for this schedule row.');
        return;
    }
    resetMaintenanceRequestForm({ fetchNextNo: true });
    rememberMaintenanceScheduleMasterCode(row.scheduleCode, row.machineCode);
    page.activeScheduleRaiseRow = row;
    page.prefillFromSchedule = true;
    page.pendingScheduleRow = row;
    page.pendingPeriodOccurrence = String(row.periodOccurrence || row.periodicity || '').trim();
    page.checklist = [];
    renderChecklist();
    showTab('request');
    applyScheduleRowToRequest(row);
    showSchedulePrefillBanner(row);
    loadScheduleDetailForRequest(row);
}

function startOfToday() {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

function parseApiDateTime(dateValue, timeValue) {
    const text = String(dateValue || '').trim();
    if (!text && !timeValue) return null;
    let date = parseApiDate(dateValue);
    let timeText = String(timeValue || '').trim();
    if (text && /\d{1,2}:\d{2}/.test(text) && text.indexOf(' ') !== -1) {
        const chunks = text.split(/\s+/);
        if (!date) date = parseApiDate(chunks[0]);
        if (!timeText && chunks.length > 1) timeText = chunks[chunks.length - 1];
    }
    if (!date) return null;
    if (timeText) {
        const match = timeText.match(/^(\d{1,2}):(\d{2})/);
        if (match) {
            date = new Date(date.getTime());
            date.setHours(Number(match[1]), Number(match[2]), 0, 0);
        }
    }
    return date;
}

function formatQueueDateTime(date) {
    if (!date) return '';
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const day = date.getDate() + ' ' + months[date.getMonth()];
    const hasTime = date.getHours() || date.getMinutes();
    if (!hasTime) return day;
    const hh = String(date.getHours()).padStart(2, '0');
    const mm = String(date.getMinutes()).padStart(2, '0');
    return day + ' \u00b7 ' + hh + ':' + mm;
}

function isClosedMaintenanceStatus(status) {
    const text = String(status || '').trim().toLowerCase();
    if (!text) return false;
    if (text.indexOf('completed') !== -1) return true;
    if (text.indexOf('closed') !== -1) return true;
    if (text.indexOf('costed') !== -1) return true;
    return false;
}

function isCostedMaintenanceStatus(status, rawItem) {
    const text = String(status || '').trim().toLowerCase();
    if (text.indexOf('costed') !== -1) return true;
    if (rawItem) {
        const costingStatus = String(scheduleField(rawItem, ['CostingStatus', 'costingStatus']) || '').trim().toLowerCase();
        if (costingStatus === 'costed') return true;
    }
    return false;
}

function hasMaintenanceRequestCostingRecord(rawItem) {
    if (!rawItem || typeof rawItem !== 'object') return false;
    const costingStatus = String(scheduleField(rawItem, ['CostingStatus', 'costingStatus']) || '').trim();
    if (costingStatus) return true;
    const total = parseFloat(scheduleField(rawItem, ['TotalCost', 'totalCost']));
    return isFinite(total) && total > 0;
}

/** Closed Closure (Items): keep completed rows visible after costing draft/post (API-driven list). */
function belongsInClosedClosureQueue(row) {
    if (!row || parseIntOr0(row.code) <= 0) return false;
    const closure = maintenanceRequestClosureStatus(row).toLowerCase();
    if (closure === 'completed') return true;
    if (openRequestIsClosureCompleted(row)) return true;
    if (isMaintenanceRequestClosureCompleted(row)) return true;
    if (isClosedMaintenanceStatus(row.status)) return true;
    if (isCostedMaintenanceStatus(row.status, row.rawItem)) return true;
    if (hasMaintenanceRequestCostingRecord(row.rawItem)) return true;
    const costingStatus = String(scheduleField(row.rawItem || {}, ['CostingStatus', 'costingStatus']) || '').trim().toLowerCase();
    return costingStatus === 'draft' || costingStatus === 'costed';
}

function mapMaintenanceRequestListRows(list) {
    return (list || []).map(function (row) {
        if (row && row.rawItem !== undefined && parseIntOr0(row.code) > 0) return row;
        return mapOpenRequestRow(row);
    }).filter(function (row) {
        return parseIntOr0(row.code) > 0;
    });
}

function applyClosedClosureQueuesFromApiList(list) {
    const mapped = mapMaintenanceRequestListRows(list);
    page.openRequestsSource = mapped.filter(belongsInOpenRequestsQueue);
    page.openRequests = page.openRequestsSource.slice();
    page.closedClosureSource = mapped.filter(belongsInClosedClosureQueue);
    page.closedCostingSource = mapped.filter(function (row) {
        return isCostedMaintenanceStatus(row.status, row.rawItem);
    });
    page.closedClosureListFetched = true;
    page.openRequestsListFetched = true;
}

/** Reload open / closed queues from API (keeps schedule raised flags in sync). */
function refreshMaintenanceQueuesFromServer(options) {
    options = options || {};
    const silent = !!options.silent;
    if (!silent) mrShowLoader();
    return MaintenanceRequestService.GetMaintenanceRequestList().then(function (response) {
        const list = listFromApiResponse(response);
        applyClosedClosureQueuesFromApiList(list);
        refreshOpenRequestFilters();
        refreshClosedClosureFilters();
        refreshClosedCostingFilters();
        remapClosedClosureAssignments();
        if (!options.skipScheduleSync) {
            applyRaisedFromOpenRequestsToSchedule();
            if (page.tab === 'schedule') renderSchedule();
        }
        return list;
    }).catch(function () {
        return [];
    }).finally(function () {
        if (!silent) mrHideLoader();
    });
}

function refreshClosedClosureQueuesFromServer(options) {
    options = options || {};
    return refreshMaintenanceQueuesFromServer(options).then(function (list) {
        renderClosedClosureKpis(page.closedClosureSource || []);
        renderClosedCostingKpis(page.closedCostingSource || []);
        renderClosedClosureRequests();
        if (page.tab === 'closedCosting') renderClosedCostingRequests();
        return list;
    });
}

function isOpenMaintenanceStatus(status) {
    const text = String(status || '').trim().toLowerCase();
    if (!text) return true;
    if (text.indexOf('completed') !== -1) return true;
    if (isClosedMaintenanceStatus(status)) return false;
    if (text === 'y' || text === 'n') return text !== 'y';
    return true;
}

/** Open Requests tab: pending/open rows plus closure Completed (until finance posts costing). */
function belongsInOpenRequestsQueue(row) {
    if (!row || parseIntOr0(row.code) <= 0) return false;
    if (isCostedMaintenanceStatus(row.status, row.rawItem)) return false;
    if (isMaintenanceRequestClosureCompleted(row)) return true;
    const statusLower = String(row.status || '').trim().toLowerCase();
    if (statusLower.indexOf('completed') >= 0) return true;
    return row.isOpen !== false && !isClosedMaintenanceStatus(row.status);
}

function openRequestTypeMeta(requestType) {
    const raw = String(requestType || '').trim();
    if (/breakdown/i.test(raw)) {
        return { label: 'Breakdown', tone: 'is-breakdown', filterKey: 'breakdown' };
    }
    if (/schedule|preventive|corrective|planned/i.test(raw)) {
        return { label: 'Scheduled', tone: 'is-scheduled', filterKey: 'scheduled' };
    }
    if (!raw) return { label: 'Scheduled', tone: 'is-scheduled', filterKey: 'scheduled' };
    return { label: raw, tone: 'is-other', filterKey: raw.toLowerCase() };
}

function openStatusMeta(status) {
    const text = String(status || 'Open').trim();
    const lower = text.toLowerCase();
    let tone = 'is-default';
    if (lower.indexOf('completed') !== -1 || lower.indexOf('closed') !== -1 || lower.indexOf('costed') !== -1) tone = 'is-completed';
    else if (lower.indexOf('progress') !== -1) tone = 'is-progress';
    else if (lower.indexOf('assigned') !== -1) tone = 'is-assigned';
    else if (lower.indexOf('await') !== -1) tone = 'is-await';
    else if (lower === 'open') tone = 'is-open';
    const filterKey = lower.indexOf('completed') !== -1 ? 'completed' : lower;
    return { text: text, tone: tone, filterKey: filterKey };
}

function lookupAssignEmployeeName(code) {
    const id = parseIntOr0(code);
    if (id <= 0) return '';
    const map = page.assignEmployeeByCode || {};
    if (map[id]) return String(map[id]).trim();
    const list = page.assignEmployees || [];
    for (let index = 0; index < list.length; index++) {
        const person = list[index];
        const personCode = parseIntOr0(scheduleField(person, [
            'Code', 'code', 'EmployeeMaster_Code', 'employeeMaster_Code', 'UserMaster_Code', 'userMaster_Code'
        ]));
        if (personCode !== id) continue;
        const text = scheduleField(person, ['EmployeeName', 'Name', 'Desp', 'DESP', 'UserName', 'PersonName']);
        if (text) return String(text).trim();
    }
    const select = document.getElementById('ddlAssignTo');
    if (select) {
        const option = Array.from(select.options).find(function (item) {
            return item.value === String(id);
        });
        if (option && option.text) return String(option.text).trim();
    }
    return '';
}

function resolveOpenRequestAssigned(item) {
    if (!item || typeof item !== 'object') return '';
    const assignCodeKeys = [
        'AssignTo', 'assignTo', 'AssignEmployeeMaster_Code', 'assignEmployeeMaster_Code',
        'AssignEmployee_Code', 'assignEmployee_Code', 'EmployeeMaster_Code', 'employeeMaster_Code',
        'UserMaster_Code', 'userMaster_Code', 'AssignToMaster_Code', 'assignToMaster_Code',
        'AssignEmployeeMasterCode', 'assignEmployeeMasterCode'
    ];
    const nameKeys = [
        'AssignedToName', 'assignedToName', 'AssignToName', 'assignToName',
        'AssignEmployeeName', 'assignEmployeeName', 'AssignedToDesp', 'assignedToDesp',
        'AssignToDesp', 'assignToDesp', 'AssignedEmployee', 'assignedEmployee',
        'EmployeeName', 'employeeName', 'Technician', 'technician', 'TechnicianName', 'technicianName',
        'VendorName', 'vendorName', 'PersonName', 'personName', 'UserName', 'userName'
    ];
    let assignCode = parseIntOr0(scheduleField(item, assignCodeKeys));
    const rawAssigned = scheduleField(item, ['AssignedTo', 'assignedTo'].concat(nameKeys));
    let name = String(rawAssigned || '').trim();
    if (name && /^\d+$/.test(name)) {
        if (!assignCode) assignCode = parseIntOr0(name);
        name = '';
    } else if (name && !/^\d+$/.test(name)) {
        return name;
    }
    if (!name) name = String(scheduleField(item, nameKeys) || '').trim();
    if (name && !/^\d+$/.test(name)) return name;
    if (!assignCode) {
        assignCode = parseIntOr0(scheduleField(item, nameKeys.concat(assignCodeKeys)));
    }
    if (assignCode > 0) {
        const lookedUp = lookupAssignEmployeeName(assignCode);
        if (lookedUp) return lookedUp;
    }
    const keys = Object.keys(item);
    for (let index = 0; index < keys.length; index++) {
        const key = keys[index];
        if (!/assign/i.test(key)) continue;
        const val = item[key];
        if (val == null) continue;
        const text = String(val).trim();
        if (!text || /^\d+$/.test(text)) continue;
        return text;
    }
    const team = scheduleField(item, ['MaintenanceTeam', 'maintenanceTeam', 'AssignTeam', 'assignTeam']);
    if (team) return String(team).trim();
    return name || '';
}

function openRequestAssignedDisplay(row) {
    if (!row) return '\u2014';
    let label = String(row.assigned || '').trim();
    const code = parseIntOr0(row.assignCode);
    if (label && label !== '\u2014' && !/^\d+$/.test(label)) return label;
    if (code > 0) {
        const resolved = lookupAssignEmployeeName(code);
        if (resolved) return resolved;
    }
    if (label && /^\d+$/.test(label)) {
        const resolved = lookupAssignEmployeeName(parseIntOr0(label));
        if (resolved) return resolved;
    }
    return label || '\u2014';
}

function remapOpenRequestAssignments() {
    if (!page.openRequestsSource || !page.openRequestsSource.length) return;
    page.openRequestsSource = page.openRequestsSource.map(function (row) {
        if (!row.rawItem) return row;
        const assigned = resolveOpenRequestAssigned(row.rawItem);
        return Object.assign({}, row, {
            assigned: assigned || '\u2014',
            assignCode: parseIntOr0(scheduleField(row.rawItem, [
                'AssignTo', 'assignTo', 'AssignEmployeeMaster_Code', 'assignEmployeeMaster_Code',
                'AssignEmployee_Code', 'assignEmployee_Code', 'EmployeeMaster_Code', 'employeeMaster_Code',
                'UserMaster_Code', 'userMaster_Code', 'AssignToMaster_Code', 'assignToMaster_Code'
            ])) || row.assignCode
        });
    });
    page.openRequests = page.openRequestsSource.slice();
    renderOpenRequests();
}

function mapOpenRequestRow(item) {
    const machineCode = parseIntOr0(scheduleField(item, ['MachineMaster_Code', 'machineMaster_Code']));
    const machine = scheduleField(item, ['MachineNo', 'machineNo', 'Machine', 'machine'])
        || scheduleField(item, ['MachineName', 'machineName', 'Desp', 'desp']);
    const machineDetail = scheduleField(item, ['MachineName', 'machineName', 'Desp', 'desp', 'MachineType', 'machineType']);
    const plan = scheduleField(item, ['MaintenanceTypeName', 'maintenanceTypeName', 'Plan', 'plan']);
    const period = scheduleField(item, ['PeriodOccurrence', 'periodOccurrence', 'Periodicity', 'periodicity']);
    const requestTypeRaw = scheduleField(item, ['RequestType', 'requestType']);
    const typeMeta = openRequestTypeMeta(requestTypeRaw);
    const statusRaw = scheduleField(item, ['ClosureStatus', 'closureStatus', 'Status', 'status', 'RequestStatus', 'requestStatus']) || 'Open';
    let statusMeta = openStatusMeta(statusRaw);
    const costingStatusLabel = String(scheduleField(item, ['CostingStatus', 'costingStatus']) || '').trim().toUpperCase();
    if (costingStatusLabel === 'COSTED') {
        statusMeta = { text: 'Costed', tone: 'is-completed', filterKey: 'costed' };
    }
    const raisedAt = parseApiDateTime(
        scheduleField(item, ['RequestDate', 'requestDate', 'RaisedOn', 'raisedOn', 'EntryDate']),
        scheduleField(item, ['RequestTime', 'requestTime', 'RaisedTime', 'raisedTime', 'EntryTime'])
    );
    const targetAt = parseApiDateTime(
        scheduleField(item, ['TargetCompletion', 'targetCompletion', 'TargetDate', 'targetDate']),
        scheduleField(item, ['TargetTime', 'targetTime', 'TargetCompletionTime'])
    );
    const problem = scheduleField(item, ['ProblemSymptom', 'problemSymptom', 'Problem', 'problem'])
        || [plan, period].filter(Boolean).join(' \u2014 ');
    const assignCodeKeys = [
        'AssignTo', 'assignTo', 'AssignEmployeeMaster_Code', 'assignEmployeeMaster_Code',
        'AssignEmployee_Code', 'assignEmployee_Code', 'EmployeeMaster_Code', 'employeeMaster_Code',
        'UserMaster_Code', 'userMaster_Code', 'AssignToMaster_Code', 'assignToMaster_Code'
    ];
    let assignCode = parseIntOr0(scheduleField(item, assignCodeKeys));
    if (!assignCode) {
        const assignRaw = scheduleField(item, ['AssignTo', 'assignedTo', 'AssignedTo', 'assignedTo']);
        if (assignRaw && /^\d+$/.test(String(assignRaw).trim())) assignCode = parseIntOr0(assignRaw);
    }
    const assigned = resolveOpenRequestAssigned(item);
    const priority = scheduleField(item, ['Priority', 'priority', 'PriorityName', 'priorityName']) || 'Medium';
    const today = startOfToday();
    const isPastTarget = !!(targetAt && targetAt < today);
    return {
        code: parseIntOr0(scheduleField(item, ['Code', 'code', 'MaintenanceRequestMaster_Code'])),
        requestNo: scheduleField(item, ['RequestNo', 'requestNo']) || '',
        requestType: requestTypeRaw,
        typeLabel: typeMeta.label,
        typeTone: typeMeta.tone,
        typeFilterKey: typeMeta.filterKey,
        machineCode: machineCode,
        machine: machine || '',
        machineDetail: machineDetail && String(machineDetail).trim() !== String(machine).trim() ? machineDetail : '',
        problem: problem || '',
        raised: formatQueueDateTime(raisedAt) || displayDate(scheduleField(item, ['RequestDate', 'requestDate'])),
        assigned: assigned || '\u2014',
        assignCode: assignCode,
        rawItem: item,
        priority: priority,
        status: statusMeta.text,
        statusTone: statusMeta.tone,
        statusFilterKey: statusMeta.filterKey,
        target: formatQueueDateTime(targetAt) || displayDate(scheduleField(item, ['TargetCompletion', 'targetCompletion'])),
        isOpen: isOpenMaintenanceStatus(statusRaw),
        isBreakdown: typeMeta.filterKey === 'breakdown',
        isAwaitingClosure: statusMeta.filterKey.indexOf('await') !== -1,
        isPastTarget: isPastTarget,
        canClose: statusMeta.filterKey !== 'completed',
        isClosureCompleted: maintenanceRequestRowClosureIsCompleted(item)
            || statusMeta.filterKey === 'completed'
    };
}

function maintenanceRequestRowClosureIsCompleted(source) {
    const raw = source && source.rawItem ? source.rawItem : source;
    if (!raw || typeof raw !== 'object') return false;
    const closure = String(scheduleField(raw, ['ClosureStatus', 'closureStatus']) || '').trim().toLowerCase();
    if (closure === 'completed' || closure === 'closed') return true;
    const isClosed = scheduleField(raw, ['IsClosed', 'isClosed']);
    if (isClosed === 1 || isClosed === true || String(isClosed).trim() === '1') return true;
    return false;
}

function openRequestIsClosureCompleted(row) {
    if (!row) return false;
    if (row.isClosureCompleted) return true;
    if (maintenanceRequestRowClosureIsCompleted(row)) return true;
    const closure = maintenanceRequestClosureStatus(row).toLowerCase();
    if (closure === 'completed' || closure === 'closed') return true;
    if (String(row.statusFilterKey || '').indexOf('completed') >= 0) return true;
    return String(row.status || '').trim().toLowerCase().indexOf('completed') >= 0;
}

function openRequestDeleteBlocked(row) {
    if (!row) return true;
    return isCostedMaintenanceStatus(row.status, row.rawItem);
}

function openRequestQueueActionDataAttrs(row) {
    return ' data-code="' + esc(row.code) + '"'
        + ' data-request-no="' + esc(row.requestNo) + '"'
        + ' data-machine="' + esc(openQueueMachineLabel(row)) + '"'
        + ' data-problem="' + esc(row.problem) + '"';
}

function filteredOpenRequestRows() {
    const source = page.openRequestsSource || [];
    const statusFilter = String(valueOf('ddlOpenStatus') || '').trim().toLowerCase();
    const typeFilter = String(valueOf('ddlOpenType') || '').trim().toLowerCase();
    const priorityFilter = String(valueOf('ddlOpenPriority') || '').trim().toLowerCase();
    const machineFilter = parseIntOr0(valueOf('ddlOpenMachine'));
    return source.filter(function (row) {
        if (statusFilter && row.statusFilterKey.indexOf(statusFilter) === -1) return false;
        if (typeFilter && row.typeFilterKey.indexOf(typeFilter) === -1) return false;
        if (priorityFilter && String(row.priority || '').trim().toLowerCase() !== priorityFilter) return false;
        if (machineFilter > 0 && parseIntOr0(row.machineCode) !== machineFilter) return false;
        return true;
    });
}

function refreshOpenRequestFilters() {
    const source = page.openRequestsSource || [];
    const prioritySelect = document.getElementById('ddlOpenPriority');
    if (prioritySelect) {
        const current = valueOf('ddlOpenPriority');
        const priorities = {};
        source.forEach(function (row) {
            const label = String(row.priority || '').trim();
            if (label) priorities[label.toLowerCase()] = label;
        });
        const options = [];
        Object.keys(priorities).sort().forEach(function (key) {
            options.push({ value: key, text: priorities[key] });
        });
        fillSelect('ddlOpenPriority', options, 'All priorities');
        if (current) prioritySelect.value = current;
    }
    const machineSelect = document.getElementById('ddlOpenMachine');
    if (machineSelect && machineSelect.options.length <= 1 && page.machines && page.machines.length) {
        const machines = page.machines.map(function (item) {
            const text = item.Desp || item.MachineNo || item.MachineName || item.Name || '';
            return text ? { value: String(item.Code != null ? item.Code : text), text: String(text) } : null;
        }).filter(Boolean);
        fillSelect('ddlOpenMachine', [{ value: '', text: 'All machines' }].concat(machines), 'All machines');
    }
}

function renderOpenRequestKpis(rows) {
    const total = rows.length;
    const breakdowns = rows.filter(function (row) { return row.isBreakdown; }).length;
    const awaiting = rows.filter(function (row) { return row.isAwaitingClosure; }).length;
    const late = rows.filter(function (row) { return row.isPastTarget; }).length;
    const setText = function (id, value) {
        const el = document.getElementById(id);
        if (el) el.textContent = String(value);
    };
    setText('mrOpenKpiTotal', total);
    setText('mrOpenKpiBreakdown', breakdowns);
    setText('mrOpenKpiAwaiting', awaiting);
    setText('mrOpenKpiLate', late);
    const badge = document.getElementById('mrOpenBadge');
    if (badge) {
        if (total > 0) {
            badge.hidden = false;
            badge.textContent = String(total);
        } else {
            badge.hidden = true;
        }
    }
}

function loadOpenRequests(forceReload, options) {
    options = options || {};
    const silent = !!options.silent;
    const tabSwitch = !!options.tabSwitch;
    const useOverlayLoader = !silent && !tabSwitch;
    if (page.openRequestsBusy && !forceReload) return;
    page.openRequestsBusy = true;
    if (!silent) {
        renderOpenRequests();
        if (useOverlayLoader) mrShowLoader();
    }
    MaintenanceRequestService.GetMaintenanceRequestList()
        .then(function (response) {
            const list = listFromApiResponse(response);
            applyClosedClosureQueuesFromApiList(list);
            refreshOpenRequestFilters();
            refreshClosedClosureFilters();
            refreshClosedCostingFilters();
            renderOpenRequests();
            renderClosedClosureKpis(page.closedClosureSource || []);
            renderClosedCostingKpis(page.closedCostingSource || []);
            if (page.tab === 'closedClosure') renderClosedClosureRequests();
            if (page.tab === 'closedCosting') renderClosedCostingRequests();
            if (!options.skipScheduleSync) {
                applyRaisedFromOpenRequestsToSchedule();
                renderSchedule();
            }
        })
        .catch(function () {
            page.openRequestsSource = [];
            page.openRequests = [];
            renderOpenRequests();
            if (!options.skipScheduleSync) renderSchedule();
        })
        .finally(function () {
            page.openRequestsBusy = false;
            page.openRequestsListFetched = true;
            if (useOverlayLoader) mrHideLoader();
            if ((silent || tabSwitch) && page.tab === 'open') renderOpenRequestsFromFilter();
        });
}

function syncOpenTableHeaderGutter() {
    const scrollHost = document.getElementById('mrOpenTableScroll');
    const headWrap = document.getElementById('mrOpenTableHeadWrap');
    if (!scrollHost || !headWrap) return;
    const gutter = Math.max(0, scrollHost.offsetWidth - scrollHost.clientWidth);
    headWrap.style.paddingRight = gutter ? gutter + 'px' : '';
}

function syncClosedTableHeaderGutter() {
    const scrollHost = document.getElementById('mrClosedTableScroll');
    const headWrap = document.getElementById('mrClosedTableHeadWrap');
    if (!scrollHost || !headWrap) return;
    const gutter = Math.max(0, scrollHost.offsetWidth - scrollHost.clientWidth);
    headWrap.style.paddingRight = gutter ? gutter + 'px' : '';
}

function filteredClosedClosureRows() {
    const source = page.closedClosureSource || [];
    const typeFilter = String(valueOf('ddlClosedType') || '').trim().toLowerCase();
    const priorityFilter = String(valueOf('ddlClosedPriority') || '').trim().toLowerCase();
    const machineFilter = parseIntOr0(valueOf('ddlClosedMachine'));
    return source.filter(function (row) {
        if (typeFilter && row.typeFilterKey.indexOf(typeFilter) === -1) return false;
        if (priorityFilter && String(row.priority || '').trim().toLowerCase() !== priorityFilter) return false;
        if (machineFilter > 0 && parseIntOr0(row.machineCode) !== machineFilter) return false;
        return true;
    });
}

function refreshClosedClosureFilters() {
    const source = page.closedClosureSource || [];
    const prioritySelect = document.getElementById('ddlClosedPriority');
    if (prioritySelect) {
        const current = valueOf('ddlClosedPriority');
        const priorities = {};
        source.forEach(function (row) {
            const label = String(row.priority || '').trim();
            if (label) priorities[label.toLowerCase()] = label;
        });
        const options = [];
        Object.keys(priorities).sort().forEach(function (key) {
            options.push({ value: key, text: priorities[key] });
        });
        fillSelect('ddlClosedPriority', options, 'All priorities');
        if (current) prioritySelect.value = current;
    }
    const machineSelect = document.getElementById('ddlClosedMachine');
    if (machineSelect && machineSelect.options.length <= 1 && page.machines && page.machines.length) {
        const machines = page.machines.map(function (item) {
            const text = item.Desp || item.MachineNo || item.MachineName || item.Name || '';
            return text ? { value: String(item.Code != null ? item.Code : text), text: String(text) } : null;
        }).filter(Boolean);
        fillSelect('ddlClosedMachine', [{ value: '', text: 'All machines' }].concat(machines), 'All machines');
    }
}

function renderClosedClosureKpis(rows) {
    const total = rows.length;
    const breakdowns = rows.filter(function (row) { return row.isBreakdown; }).length;
    const scheduled = rows.filter(function (row) { return row.typeFilterKey === 'scheduled'; }).length;
    const now = new Date();
    const month = now.getMonth();
    const year = now.getFullYear();
    const thisMonth = rows.filter(function (row) {
        const raw = row.rawItem ? scheduleField(row.rawItem, ['ActualEnd', 'actualEnd', 'RequestDate', 'requestDate']) : '';
        const dt = parseApiDateTime(raw, '');
        return dt && dt.getMonth() === month && dt.getFullYear() === year;
    }).length;
    const setText = function (id, value) {
        const el = document.getElementById(id);
        if (el) el.textContent = String(value);
    };
    setText('mrClosedKpiTotal', total);
    setText('mrClosedKpiBreakdown', breakdowns);
    setText('mrClosedKpiScheduled', scheduled);
    setText('mrClosedKpiMonth', thisMonth);
    const badge = document.getElementById('mrClosedClosureBadge');
    if (badge) {
        if (total > 0) {
            badge.hidden = false;
            badge.textContent = String(total);
        } else {
            badge.hidden = true;
        }
    }
}

function loadClosedClosureRequests(forceReload, options) {
    options = options || {};
    const silent = !!options.silent || !!options.tabSwitch;
    const tabSwitch = !!options.tabSwitch;
    const useOverlayLoader = !silent && !tabSwitch;
    if (page.closedClosureBusy && !forceReload) return;
    page.closedClosureBusy = true;
    if (!silent) {
        renderClosedClosureRequests();
        if (useOverlayLoader) mrShowLoader();
    }
    MaintenanceRequestService.GetMaintenanceRequestList()
        .then(function (response) {
            const list = listFromApiResponse(response);
            applyClosedClosureQueuesFromApiList(list);
            refreshClosedClosureFilters();
            refreshClosedCostingFilters();
            remapClosedClosureAssignments();
            applyRaisedFromOpenRequestsToSchedule();
            renderClosedClosureRequests();
            renderClosedCostingKpis(page.closedCostingSource || []);
            if (page.tab === 'schedule') renderSchedule();
        })
        .catch(function () {
            page.closedClosureSource = [];
            page.closedCostingSource = [];
            renderClosedClosureRequests();
            renderClosedCostingKpis([]);
        })
        .finally(function () {
            page.closedClosureBusy = false;
            page.closedClosureListFetched = true;
            if (useOverlayLoader) mrHideLoader();
            if (page.pendingClosedHighlightCode > 0) {
                const code = page.pendingClosedHighlightCode;
                page.pendingClosedHighlightCode = 0;
                window.setTimeout(function () { highlightClosedClosureRow(code); }, 200);
            }
        });
}

function highlightClosedClosureRow(code) {
    const masterCode = parseIntOr0(code);
    if (!masterCode) return;
    const body = document.getElementById(CLOSED_BODY_ID);
    if (!body) return;
    const btn = body.querySelector('button.mr-closed-view[data-code="' + String(masterCode) + '"]');
    const tr = btn ? btn.closest('tr') : null;
    if (!tr) return;
    tr.classList.add('mr-row-highlight');
    if (typeof tr.scrollIntoView === 'function') {
        tr.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    window.setTimeout(function () { tr.classList.remove('mr-row-highlight'); }, 4500);
}

function remapClosedClosureAssignments() {
    if (!page.closedClosureSource || !page.closedClosureSource.length) return;
    page.closedClosureSource = page.closedClosureSource.map(function (row) {
        if (!row.rawItem) return row;
        const assigned = resolveOpenRequestAssigned(row.rawItem);
        return Object.assign({}, row, { assigned: assigned || '\u2014' });
    });
    renderClosedClosureRequests();
}

function closedClosureRowIsCosted(row) {
    if (!row) return false;
    const display = String(row.status || '').trim().toLowerCase();
    if (display === 'costed') return true;
    if (String(row.statusFilterKey || '').trim().toLowerCase() === 'costed') return true;
    const costingStatus = String(scheduleField(row.rawItem || {}, ['CostingStatus', 'costingStatus']) || '').trim().toUpperCase();
    return costingStatus === 'COSTED';
}

/** Closed Closure grid: Pending until finance posts costing (ViewCosting saved as Costed). */
function closedClosureGridStatusDisplay(row) {
    if (closedClosureRowIsCosted(row)) {
        return { text: 'Costed', tone: 'is-costed' };
    }
    return { text: 'Pending', tone: 'is-default' };
}

function closedClosureGridStatusCellHtml(row) {
    const display = closedClosureGridStatusDisplay(row);
    return '<span class="mr-open-status-cell">'
        + '<span class="mr-status-pill ' + esc(display.tone) + '">' + esc(display.text) + '</span>'
        + '</span>';
}

function closedClosureActionHtml(row, options) {
    options = options || {};
    const actionLabel = options.actionLabel || 'ViewCosting';
    const dataAttrs = openRequestQueueActionDataAttrs(row);
    const isViewCosting = String(actionLabel).toLowerCase() === 'viewcosting';
    const isCosted = closedClosureRowIsCosted(row);
    const showView = options.showView !== false && (isViewCosting || String(actionLabel).toLowerCase() === 'viewreport');
    const showEdit = options.showEdit !== false && isViewCosting && isCosted;
    const showDelete = isCosted;
    const wrapClass = 'mr-closed-action-wrap'
        + (showEdit || showDelete ? ' has-edit-icons' : ' is-view-only');
    let html = '<span class="' + wrapClass + '">';
    if (showView) {
        html += '<button type="button" class="mr-closed-view" title="' + esc(actionLabel) + '" aria-label="' + esc(actionLabel) + '"'
            + dataAttrs + '>' + esc(actionLabel) + '</button>';
    }
    if (showEdit || showDelete) {
        html += '<span class="mr-closed-action-icons">';
        if (showEdit) {
            const editBlocked = !canMrEdit() || !mrCostingTabUserAllowed();
            const editTitle = editBlocked
                ? (!canMrEdit() ? 'You need Edit rights to change costing.' : 'You do not have rights to open Costing (Finance).')
                : 'Edit costing (Finance) for this request';
            html += '<button type="button" class="mr-closed-closure-edit is-icon-only'
                + (editBlocked ? ' is-disabled' : '')
                + '"' + (editBlocked ? ' disabled aria-disabled="true"' : '')
                + ' title="' + esc(editTitle) + '" aria-label="' + esc(editTitle) + '"'
                + dataAttrs + '>' + MR_SCHEDULE_RAISED_EDIT_ICON + '</button>';
        }
        if (showDelete) {
            const deleteBlocked = !canMrDelete() || !page.rights.allowDelete;
            let deleteTitle = 'Delete this maintenance request';
            if (!canMrDelete() || !page.rights.allowDelete) deleteTitle = 'You need Delete rights to remove this request.';
            html += '<button type="button" class="mr-closed-request-delete is-icon-only'
                + (deleteBlocked ? ' is-disabled' : '')
                + '"' + (deleteBlocked ? ' disabled aria-disabled="true"' : '')
                + ' title="' + esc(deleteTitle) + '" aria-label="' + esc(deleteTitle) + '"'
                + dataAttrs + '>' + MR_SCHEDULE_RAISED_DELETE_ICON + '</button>';
        }
        html += '</span>';
    }
    html += '</span>';
    return html;
}

function openClosedClosureCostingFromAction(el) {
    if (!el) return;
    const code = parseIntOr0(el.dataset.code);
    if (!code) return;
    openCostingForClosedRequest(code, {
        code: code,
        requestNo: el.dataset.requestNo || '',
        machine: el.dataset.machine || '',
        problem: el.dataset.problem || '',
        returnTab: 'closedClosure'
    });
}

function onClosedClosureTableClick(event) {
    const editBtn = event.target.closest('.mr-closed-closure-edit');
    if (editBtn) {
        if (editBtn.disabled || editBtn.getAttribute('aria-disabled') === 'true') return;
        openClosedClosureCostingFromAction(editBtn);
        return;
    }
    const deleteClosedBtn = event.target.closest('.mr-closed-request-delete');
    if (deleteClosedBtn) {
        if (deleteClosedBtn.disabled || deleteClosedBtn.getAttribute('aria-disabled') === 'true') return;
        deleteOpenRequest(parseIntOr0(deleteClosedBtn.dataset.code), {
            requestNo: deleteClosedBtn.dataset.requestNo || '',
            fromClosedGrid: true
        });
        return;
    }
    const viewBtn = event.target.closest('.mr-closed-view');
    if (!viewBtn) return;
    openClosedClosureCostingFromAction(viewBtn);
}

function closedClosureRowHtml(row, options) {
    options = options || {};
    const tone = priorityClass(row.priority);
    const statusCell = closedClosureGridStatusCellHtml(row);
    return '<tr>'
        + '<td class="col-open-req"><strong>' + esc(row.requestNo) + '</strong></td>'
        + '<td class="col-open-machine"><span class="mr-machine-name">' + esc(row.machine) + '</span>'
        + (row.machineDetail ? '<span class="mr-machine-sub">' + esc(row.machineDetail) + '</span>' : '') + '</td>'
        + '<td class="col-open-type"><span class="mr-open-type-cell"><span class="mr-req-type ' + esc(row.typeTone) + '">' + esc(row.typeLabel) + '</span></span></td>'
        + '<td class="col-open-problem">' + esc(row.problem) + '</td>'
        + '<td class="col-open-raised">' + esc(row.raised) + '</td>'
        + '<td class="col-open-assigned">' + esc(openRequestAssignedDisplay(row)) + '</td>'
        + '<td class="col-open-priority"><span class="mr-pri ' + tone + '"><i></i>' + esc(row.priority) + '</span></td>'
        + '<td class="col-open-status">' + statusCell + '</td>'
        + '<td class="col-open-target">' + esc(row.target) + '</td>'
        + '<td class="col-open-action bizsol-action-cell">' + closedClosureActionHtml(row, options) + '</td>'
        + '</tr>';
}

function renderClosedClosureRequests() {
    const body = document.getElementById(CLOSED_BODY_ID);
    if (!body) return;
    ensureClosedPaginator();
    const pageSizeEl = document.getElementById('pageSize-' + CLOSED_TABLE_ID);
    if (pageSizeEl) page.closedPageSize = parseIntOr0(pageSizeEl.value) || page.closedPageSize || 10;
    const rows = filteredClosedClosureRows();
    page.closedFilteredTotal = rows.length;
    renderClosedClosureKpis(page.closedClosureSource || []);
    const pageSize = parseIntOr0(page.closedPageSize) || 10;
    let pageNum = parseIntOr0(page.closedPage) || 1;
    const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
    if (pageNum > totalPages) pageNum = totalPages;
    if (pageNum < 1) pageNum = 1;
    page.closedPage = pageNum;
    const pageRows = rows.slice((pageNum - 1) * pageSize, pageNum * pageSize);
    body.innerHTML = pageRows.length ? pageRows.map(closedClosureRowHtml).join('')
        : '<tr><td colspan="10">' + (page.closedClosureBusy ? 'Loading closed closures\u2026' : 'No closed closure records yet. Complete a request from Open Requests \u2192 Close \u2192.') + '</td></tr>';
    updateClosedPaginator(rows.length, pageNum, pageSize);
    const scrollHost = document.getElementById('mrClosedTableScroll');
    if (scrollHost) scrollHost.scrollTop = 0;
    refreshClosedClosureColumnResize();
}

function renderClosedClosureFromFilter() {
    page.closedPage = 1;
    renderClosedClosureRequests();
}

function syncClosedCostTableHeaderGutter() {
    const scrollHost = document.getElementById('mrClosedCostTableScroll');
    const headWrap = document.getElementById('mrClosedCostTableHeadWrap');
    if (!scrollHost || !headWrap) return;
    const gutter = Math.max(0, scrollHost.offsetWidth - scrollHost.clientWidth);
    headWrap.style.paddingRight = gutter ? gutter + 'px' : '';
}

function filteredClosedCostingRows() {
    const source = page.closedCostingSource || [];
    const typeFilter = String(valueOf('ddlClosedCostType') || '').trim().toLowerCase();
    const priorityFilter = String(valueOf('ddlClosedCostPriority') || '').trim().toLowerCase();
    const machineFilter = parseIntOr0(valueOf('ddlClosedCostMachine'));
    return source.filter(function (row) {
        if (typeFilter && row.typeFilterKey.indexOf(typeFilter) === -1) return false;
        if (priorityFilter && String(row.priority || '').trim().toLowerCase() !== priorityFilter) return false;
        if (machineFilter > 0 && parseIntOr0(row.machineCode) !== machineFilter) return false;
        return true;
    });
}

function refreshClosedCostingFilters() {
    const source = page.closedCostingSource || [];
    const prioritySelect = document.getElementById('ddlClosedCostPriority');
    if (prioritySelect) {
        const current = valueOf('ddlClosedCostPriority');
        const priorities = {};
        source.forEach(function (row) {
            const label = String(row.priority || '').trim();
            if (label) priorities[label.toLowerCase()] = label;
        });
        const options = [];
        Object.keys(priorities).sort().forEach(function (key) {
            options.push({ value: key, text: priorities[key] });
        });
        fillSelect('ddlClosedCostPriority', options, 'All priorities');
        if (current) prioritySelect.value = current;
    }
    const machineSelect = document.getElementById('ddlClosedCostMachine');
    if (machineSelect && machineSelect.options.length <= 1 && page.machines && page.machines.length) {
        const machines = page.machines.map(function (item) {
            const text = item.Desp || item.MachineNo || item.MachineName || item.Name || '';
            return text ? { value: String(item.Code != null ? item.Code : text), text: String(text) } : null;
        }).filter(Boolean);
        fillSelect('ddlClosedCostMachine', [{ value: '', text: 'All machines' }].concat(machines), 'All machines');
    }
}

function renderClosedCostingKpis(rows) {
    const total = rows.length;
    const breakdowns = rows.filter(function (row) { return row.isBreakdown; }).length;
    const scheduled = rows.filter(function (row) { return row.typeFilterKey === 'scheduled'; }).length;
    const now = new Date();
    const month = now.getMonth();
    const year = now.getFullYear();
    const thisMonth = rows.filter(function (row) {
        const raw = row.rawItem ? scheduleField(row.rawItem, ['PostedOn', 'postedOn', 'ActualEnd', 'actualEnd', 'RequestDate', 'requestDate']) : '';
        const dt = parseApiDateTime(raw, '');
        return dt && dt.getMonth() === month && dt.getFullYear() === year;
    }).length;
    const setText = function (id, value) {
        const el = document.getElementById(id);
        if (el) el.textContent = String(value);
    };
    setText('mrClosedCostKpiTotal', total);
    setText('mrClosedCostKpiBreakdown', breakdowns);
    setText('mrClosedCostKpiScheduled', scheduled);
    setText('mrClosedCostKpiMonth', thisMonth);
    const badge = document.getElementById('mrClosedCostingBadge');
    if (badge) {
        if (total > 0) {
            badge.hidden = false;
            badge.textContent = String(total);
        } else {
            badge.hidden = true;
        }
    }
}

function loadClosedCostingRequests(forceReload) {
    if (page.closedCostingBusy && !forceReload) return;
    page.closedCostingBusy = true;
    renderClosedCostingRequests();
    mrShowLoader();
    MaintenanceRequestService.GetMaintenanceRequestList()
        .then(function (response) {
            const list = listFromApiResponse(response);
            applyClosedClosureQueuesFromApiList(list);
            refreshClosedClosureFilters();
            refreshClosedCostingFilters();
            remapClosedClosureAssignments();
            remapClosedCostingAssignments();
            renderClosedClosureKpis(page.closedClosureSource || []);
            renderClosedCostingKpis(page.closedCostingSource || []);
            if (page.tab === 'closedClosure') renderClosedClosureRequests();
            renderClosedCostingRequests();
        })
        .catch(function () {
            page.closedCostingSource = [];
            renderClosedCostingRequests();
            renderClosedCostingKpis([]);
        })
        .finally(function () {
            page.closedCostingBusy = false;
            mrHideLoader();
            if (page.pendingClosedCostHighlightCode > 0) {
                const code = page.pendingClosedCostHighlightCode;
                page.pendingClosedCostHighlightCode = 0;
                window.setTimeout(function () { highlightClosedCostingRow(code); }, 200);
            }
        });
}

function highlightClosedCostingRow(code) {
    const masterCode = parseIntOr0(code);
    if (!masterCode) return;
    const body = document.getElementById(CLOSED_COST_BODY_ID);
    if (!body) return;
    const btn = body.querySelector('button.mr-closed-view[data-code="' + String(masterCode) + '"]');
    const tr = btn ? btn.closest('tr') : null;
    if (!tr) return;
    tr.classList.add('mr-row-highlight');
    if (typeof tr.scrollIntoView === 'function') {
        tr.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    window.setTimeout(function () { tr.classList.remove('mr-row-highlight'); }, 4500);
}

function remapClosedCostingAssignments() {
    if (!page.closedCostingSource || !page.closedCostingSource.length) return;
    page.closedCostingSource = page.closedCostingSource.map(function (row) {
        if (!row.rawItem) return row;
        const assigned = resolveOpenRequestAssigned(row.rawItem);
        return Object.assign({}, row, { assigned: assigned || '\u2014' });
    });
    renderClosedCostingRequests();
}

function renderClosedCostingRequests() {
    const body = document.getElementById(CLOSED_COST_BODY_ID);
    if (!body) return;
    ensureClosedCostPaginator();
    const pageSizeEl = document.getElementById('pageSize-' + CLOSED_COST_TABLE_ID);
    if (pageSizeEl) page.closedCostPageSize = parseIntOr0(pageSizeEl.value) || page.closedCostPageSize || 10;
    const rows = filteredClosedCostingRows();
    page.closedCostFilteredTotal = rows.length;
    renderClosedCostingKpis(page.closedCostingSource || []);
    const pageSize = parseIntOr0(page.closedCostPageSize) || 10;
    let pageNum = parseIntOr0(page.closedCostPage) || 1;
    const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
    if (pageNum > totalPages) pageNum = totalPages;
    if (pageNum < 1) pageNum = 1;
    page.closedCostPage = pageNum;
    const pageRows = rows.slice((pageNum - 1) * pageSize, pageNum * pageSize);
    body.innerHTML = pageRows.length ? pageRows.map(function (row) {
        return closedClosureRowHtml(row, { actionLabel: 'ViewReport' });
    }).join('')
        : '<tr><td colspan="10">' + (page.closedCostingBusy ? 'Loading closed costing\u2026' : 'No cost-posted requests yet. Post cost from Costing (Finance).') + '</td></tr>';
    updateClosedCostPaginator(rows.length, pageNum, pageSize);
    const scrollHost = document.getElementById('mrClosedCostTableScroll');
    if (scrollHost) scrollHost.scrollTop = 0;
    refreshClosedCostingColumnResize();
}

function renderClosedCostingFromFilter() {
    page.closedCostPage = 1;
    renderClosedCostingRequests();
}

function renderOpenRequests() {
    const body = document.getElementById(OPEN_BODY_ID);
    if (!body) return;
    ensureOpenPaginator();
    const pageSizeEl = document.getElementById('pageSize-' + OPEN_TABLE_ID);
    if (pageSizeEl) page.openPageSize = parseIntOr0(pageSizeEl.value) || page.openPageSize || 10;
    const rows = page.openRequestsSource && page.openRequestsSource.length
        ? filteredOpenRequestRows()
        : (page.openRequests || []);
    page.openFilteredTotal = rows.length;
    renderOpenRequestKpis(page.openRequestsSource || []);
    const pageSize = parseIntOr0(page.openPageSize) || 10;
    let pageNum = parseIntOr0(page.openPage) || 1;
    const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
    if (pageNum > totalPages) pageNum = totalPages;
    if (pageNum < 1) pageNum = 1;
    page.openPage = pageNum;
    const pageRows = rows.slice((pageNum - 1) * pageSize, pageNum * pageSize);
    body.innerHTML = pageRows.length ? pageRows.map(openRequestRowHtml).join('')
        : '<tr><td colspan="10">' + (page.openRequestsBusy ? 'Loading requests\u2026' : 'No open requests in the queue. Submit a maintenance request or clear filters.') + '</td></tr>';
    updateOpenPaginator(rows.length, pageNum, pageSize);
    const scrollHost = document.getElementById('mrOpenTableScroll');
    if (scrollHost) scrollHost.scrollTop = 0;
    refreshOpenRequestsColumnResize();
}

function openRequestCloseActionHtml(row) {
    if (!canMrAccessWorkflowTabs()) {
        return '<span class="mr-open-close-denied" title="' + esc(mrWorkflowTabsRightsMessage()) + '">\u2014</span>';
    }
    const completed = openRequestIsClosureCompleted(row);
    const closeDisabled = completed || row.canClose === false;
    const closeTitle = closeDisabled
        ? 'Closure already completed — use Edit to change items.'
        : 'Open closure (items) for this request';
    const dataAttrs = openRequestQueueActionDataAttrs(row);
    const wrapClass = 'mr-open-action-wrap' + (completed ? ' has-action-icons is-closure-completed' : '');
    const closeLabel = completed ? 'Close' : 'Close \u2192';
    let html = '<span class="' + wrapClass + '">';
    html += '<button type="button" class="mr-open-close' + (closeDisabled ? ' is-disabled' : '') + '"'
        + (closeDisabled ? ' disabled aria-disabled="true"' : '')
        + ' title="' + esc(closeTitle) + '" aria-label="' + esc(closeTitle) + '"'
        + dataAttrs + '>' + closeLabel + '</button>';
    if (completed) {
        const editBlocked = !canMrEdit();
        const editTitle = editBlocked
            ? 'You need Edit rights to change closure.'
            : 'Edit closure (items) for this request';
        const deleteBlocked = !canMrDelete() || !page.rights.allowDelete || openRequestDeleteBlocked(row);
        let deleteTitle = 'Delete this maintenance request';
        if (openRequestDeleteBlocked(row)) deleteTitle = 'Cannot delete — costing has been posted.';
        else if (!canMrDelete() || !page.rights.allowDelete) deleteTitle = 'You need Delete rights to remove this request.';
        html += '<span class="mr-open-action-icons">';
        html += '<button type="button" class="mr-open-closure-edit is-icon-only'
            + (editBlocked ? ' is-disabled' : '')
            + '"' + (editBlocked ? ' disabled aria-disabled="true"' : '')
            + ' title="' + esc(editTitle) + '" aria-label="' + esc(editTitle) + '"'
            + dataAttrs + '>' + MR_SCHEDULE_RAISED_EDIT_ICON + '</button>';
        html += '<button type="button" class="mr-open-request-delete is-icon-only'
            + (deleteBlocked ? ' is-disabled' : '')
            + '"' + (deleteBlocked ? ' disabled aria-disabled="true"' : '')
            + ' title="' + esc(deleteTitle) + '" aria-label="' + esc(deleteTitle) + '"'
            + dataAttrs + '>' + MR_SCHEDULE_RAISED_DELETE_ICON + '</button>';
        html += '</span>';
    }
    html += '</span>';
    return html;
}

function openRequestGridStatusDisplay(row) {
    if (openRequestIsClosureCompleted(row)) {
        return { text: 'Completed', tone: 'is-completed' };
    }
    const closure = maintenanceRequestClosureStatus(row).toLowerCase();
    if (closure === 'pending' || !closure) {
        return { text: 'Pending', tone: 'is-default' };
    }
    const meta = openStatusMeta(row.status || closure);
    return { text: meta.text, tone: meta.tone };
}

function openRequestGridStatusCellHtml(row) {
    const display = openRequestGridStatusDisplay(row);
    return '<span class="mr-open-status-cell">'
        + '<span class="mr-status-pill ' + esc(display.tone) + '">' + esc(display.text) + '</span>'
        + '</span>';
}

function openRequestRowHtml(row) {
    const tone = priorityClass(row.priority);
    const statusCell = openRequestGridStatusCellHtml(row);
    return '<tr>'
        + '<td class="col-open-req"><strong>' + esc(row.requestNo) + '</strong></td>'
        + '<td class="col-open-machine"><span class="mr-machine-name">' + esc(row.machine) + '</span>'
        + (row.machineDetail ? '<span class="mr-machine-sub">' + esc(row.machineDetail) + '</span>' : '') + '</td>'
        + '<td class="col-open-type"><span class="mr-open-type-cell"><span class="mr-req-type ' + esc(row.typeTone) + '">' + esc(row.typeLabel) + '</span></span></td>'
        + '<td class="col-open-problem">' + esc(row.problem) + '</td>'
        + '<td class="col-open-raised">' + esc(row.raised) + '</td>'
        + '<td class="col-open-assigned">' + esc(openRequestAssignedDisplay(row)) + '</td>'
        + '<td class="col-open-priority"><span class="mr-pri ' + tone + '"><i></i>' + esc(row.priority) + '</span></td>'
        + '<td class="col-open-status">' + statusCell + '</td>'
        + '<td class="col-open-target">' + esc(row.target) + '</td>'
        + '<td class="col-open-action bizsol-action-cell">' + openRequestCloseActionHtml(row) + '</td>'
        + '</tr>';
}

function openQueueMachineLabel(row) {
    if (!row) return '';
    const main = String(row.machine || '').trim();
    const sub = String(row.machineDetail || '').trim();
    if (main && sub && sub !== main) return main + ' \u00b7 ' + sub;
    return main || sub;
}

function setClosureReferenceLockUI(locked) {
    const req = document.getElementById('txtClosureRequestNo');
    if (req) {
        req.readOnly = !!locked;
        req.classList.toggle('is-locked', !!locked);
    }
    ['txtClosureMachine', 'txtClosureProblem'].forEach(function (id) {
        const input = document.getElementById(id);
        if (input) {
            input.readOnly = true;
            input.classList.toggle('is-locked', !!locked);
        }
    });
}

function clearClosureReferenceLock() {
    page.closureReferenceLocked = false;
    setClosureReferenceLockUI(false);
}

function setClosureViewOnlyUI(viewOnly) {
    page.closureViewOnly = !!viewOnly;
    const panel = document.getElementById('panelClosure');
    if (panel) panel.classList.toggle('is-view-only', !!viewOnly);
    ['btnCloseItems', 'btnAddItem', 'btnAddSentOut'].forEach(function (id) {
        const el = document.getElementById(id);
        if (!el) return;
        el.disabled = !!viewOnly;
        el.classList.toggle('is-disabled', !!viewOnly);
    });
}

function resetClosureFormForEditLoad() {
    page.loadedMaster = null;
    page.closure = null;
    page.closureCheckLists = [];
    page.persistedItemLists = [];
    page.requestItemListDetails = [];
    clearInvalid();

    const closureStatus = document.getElementById('ddlClosureStatus');
    if (closureStatus) {
        closureStatus.value = 'Pending';
        markPlaceholder(closureStatus);
    }

    ['txtActualStart', 'txtActualEnd', 'txtClosureDowntime', 'txtActionTaken', 'txtObservation', 'txtManHours'].forEach(function (id) {
        const field = document.getElementById(id);
        if (field) field.value = '';
    });
    ['txtActualStartNative', 'txtActualEndNative'].forEach(function (id) {
        const field = document.getElementById(id);
        if (field) field.value = '';
    });

    ['ddlRootCause', 'ddlTechnician', 'ddlSupervisor'].forEach(function (id) {
        const select = document.getElementById(id);
        if (!select) return;
        select.selectedIndex = 0;
        markPlaceholder(select);
    });

    page.closureItems = [blankClosureItem()];
    page.sentOutItems = [blankSentOutItem()];
    renderClosureItems();
    renderSentOutItems();
    ensureClosureActualDateTimeDefaults();
}

function maintenanceDetailHasItemRows(detail) {
    const normalized = normalizeMaintenanceRequestDetail(detail);
    return !!(normalized.itemLists && normalized.itemLists.length);
}

function maintenanceDetailHasCostingRows(detail) {
    const normalized = normalizeMaintenanceRequestDetail(detail);
    return !!(normalized.costing && normalized.costing.length);
}

function fetchMaintenanceRequestDetailForClosure(code, requestNo) {
    return MaintenanceRequestService.GetMaintenanceRequestByCode(code);
}

function applyClosureDefaultsFromOpenRow(queueRow) {
    if (!queueRow) return;
    const raw = queueRow.rawItem || queueRow;
    if (!raw || typeof raw !== 'object') return;

    const actionBox = document.getElementById('txtActionTaken');
    if (actionBox && !valueOf('txtActionTaken').trim()) {
        const action = scheduleField(raw, [
            'ClosureActionTaken', 'closureActionTaken',
            'ImmediateTemporaryAction', 'immediateTemporaryAction'
        ]);
        if (action) actionBox.value = String(action);
    }

    const observation = document.getElementById('txtObservation');
    if (observation && !valueOf('txtObservation').trim()) {
        const note = scheduleField(raw, ['ObservationRecommendation', 'observationRecommendation', 'OperationalImpact', 'operationalImpact']);
        if (note) observation.value = String(note);
    }

    if (!valueOf('ddlTechnician')) {
        const tech = parseIntOr0(scheduleField(raw, [
            'Employeemaster_CodeTechnician', 'employeemaster_CodeTechnician',
            'AssignTo', 'assignTo'
        ])) || parseIntOr0(queueRow.assignCode);
        if (tech > 0) selectOptionByValue('ddlTechnician', tech);
    }

    const rootCause = scheduleField(raw, ['ClosureRootCause', 'closureRootCause', 'FailureCategory', 'failureCategory']);
    if (rootCause && !valueOf('ddlRootCause')) setSelectFieldValue('ddlRootCause', rootCause);

    if (!valueOf('txtActualStart').trim()) {
        const startIso = scheduleField(raw, ['ActualStartDate', 'actualStartDate', 'BreakdownOccurredDate', 'breakdownOccurredDate', 'RequestDate', 'requestDate']);
        if (startIso) setDateTimeFieldsFromIso('txtActualStart', 'txtActualStartNative', startIso);
    }
    if (!valueOf('txtActualEnd').trim()) {
        const endIso = scheduleField(raw, ['ActualEnd', 'actualEnd', 'TargetCompletion', 'targetCompletion']);
        if (endIso) setDateTimeFieldsFromIso('txtActualEnd', 'txtActualEndNative', endIso);
    }

    const downtime = scheduleField(raw, ['ClosureDowntime', 'closureDowntime', 'EsTargetDowntime', 'esTargetDowntime']);
    const downtimeBox = document.getElementById('txtClosureDowntime');
    if (downtimeBox && !valueOf('txtClosureDowntime').trim()) {
        const hours = parseIntOr0(downtime);
        downtimeBox.value = hours > 0 ? String(hours) : '';
    }
}

function seedClosureEditFromOpenQueue(queue) {
    if (!queue) return;
    const raw = queue.rawItem;
    if (!raw || typeof raw !== 'object') return;
    page.loadedMaster = raw;
    page.masterCode = parseIntOr0(scheduleField(raw, ['Code', 'code'])) || page.masterCode;
    fillClosureReferenceFields(raw);
    applyClosureFieldsFromMaster(raw);
    applyClosureDefaultsFromOpenRow(queue);
}

function resetClosureLocatePage() {
    clearClosureReferenceLock();
    clearMaintenancePageState();
    page.closureAccessGranted = false;
    page.closureDetailLoaded = false;
    page.closureReloadBusy = false;
    page.closureViewOnly = false;
    setClosureViewOnlyUI(false);
    page.masterCode = 0;
    page.loadedMaster = null;
    page.closure = null;
    page.closureCheckLists = [];
    page.persistedItemLists = [];
    clearInvalid();

    ['txtClosureRequestNo', 'txtClosureMachine', 'txtClosureProblem'].forEach(function (id) {
        const field = document.getElementById(id);
        if (field) field.value = '';
    });

    const closureStatus = document.getElementById('ddlClosureStatus');
    if (closureStatus) {
        closureStatus.value = 'Pending';
        markPlaceholder(closureStatus);
    }

    ['txtActualStart', 'txtActualEnd', 'txtClosureDowntime', 'txtActionTaken', 'txtObservation', 'txtManHours'].forEach(function (id) {
        const field = document.getElementById(id);
        if (field) field.value = '';
    });
    ['txtActualStartNative', 'txtActualEndNative'].forEach(function (id) {
        const field = document.getElementById(id);
        if (field) field.value = '';
    });

    ['ddlRootCause', 'ddlTechnician', 'ddlSupervisor'].forEach(function (id) {
        const select = document.getElementById(id);
        if (!select) return;
        select.selectedIndex = 0;
        markPlaceholder(select);
    });

    page.closureItems = [blankClosureItem()];
    page.sentOutItems = [blankSentOutItem()];
    renderClosureItems();
    renderSentOutItems();
    page.costItems = [];
    page.costItemsMasterCode = 0;
    const context = document.getElementById('mrClosureContextLine');
    if (context) {
        context.textContent = '';
        context.hidden = true;
    }
}

function applyClosureReferenceFields(requestNo, machine, problem, options) {
    options = options || {};
    const no = String(requestNo || '').trim();
    let machineText = String(machine || '').trim();
    if (!machineText && page.loadedMaster) machineText = resolveMachineLabelForClosure(page.loadedMaster);
    const problemText = String(problem || '').trim();
    if (no) setRequestNo(no);
    const req = document.getElementById('txtClosureRequestNo');
    if (req) req.value = no || req.value;
    const machineInput = document.getElementById('txtClosureMachine');
    if (machineInput) machineInput.value = machineText;
    const costMachine = document.getElementById('txtCostMachine');
    if (costMachine && machineText) costMachine.value = machineText;
    const problemInput = document.getElementById('txtClosureProblem');
    if (problemInput) problemInput.value = problemText;
    if (options.lock) {
        page.closureReferenceLocked = true;
        setClosureReferenceLockUI(true);
    }

    const context = document.getElementById('mrClosureContextLine');
    if (context) {
        const parts = [no, machineText, problemText].filter(function (part) {
            return String(part || '').trim() !== '';
        });
        if (parts.length) {
            context.textContent = parts.join(' \u00b7 ');
            context.hidden = false;
        }
    }
}

function startNewMaintenanceRequest() {
    if (!canMrNew()) {
        mrCheckOptionRight('New', 'Y');
        return;
    }
    if (!page.rights.allowNew) {
        toastr.warning(MR_TITLE_BRANCH_NEW);
        return;
    }
    resetMaintenanceRequestForm({ fetchNextNo: true });
    clearClosureReferenceLock();
    showTab('request');
}

function returnFromMaintenanceRequestToSchedule() {
    resetMaintenanceRequestForm({ fetchNextNo: false });
    page.scheduleFilterCount = -1;
    showTab('schedule', { forceRefresh: true, scrollTabsIntoView: true });
}

function resetMaintenanceRequestForm(options) {
    const opts = options || {};
    page.masterCode = 0;
    page.request = null;
    page.maintenanceType = { value: '', text: '' };
    page.priority = '';
    page.checklist = [];
    page.plannedSpares = [{ itemKey: '', itemCode: '', itemName: '', plannedQty: '', action: '' }];
    page.prefillFromSchedule = false;
    page.pendingScheduleRow = null;
    page.pendingPeriodOccurrence = '';
    page.activeScheduleRaiseRow = null;
    page.maintenanceScheduleMasterCode = 0;
    clearInvalid();
    hideSchedulePrefillBanner();
    setStatus('OPEN');

    document.querySelectorAll('#panelRequest select.mr-control').forEach(function (select) {
        select.selectedIndex = 0;
        markPlaceholder(select);
    });
    document.querySelectorAll('#panelRequest input.mr-control, #panelRequest textarea.mr-control').forEach(function (field) {
        if (field.id === 'txtRequestNo') return;
        if (field.type === 'date' || field.type === 'datetime-local' || field.id === 'txtRequestDate' || field.id === 'txtRequestDateNative') return;
        if (field.readOnly && (field.id === 'txtReportedBy' || field.id === 'txtLocation')) {
            field.value = '';
            return;
        }
        if (field.readOnly) return;
        field.value = '';
    });
    clearMrDateTimePair('txtTargetOn', 'txtTargetOnNative');
    clearMrDateTimePair('txtBreakdownAt', 'txtBreakdownAtNative');
    clearMrDateTimePair('txtNotedOn', 'txtNotedOnNative');
    ['txtRequestDateNative'].forEach(function (nativeId) {
        const native = document.getElementById(nativeId);
        if (native) native.value = '';
    });

    const period = document.getElementById('ddlPeriod');
    if (period) {
        period.disabled = true;
        period.innerHTML = '<option value="">— select period —</option>';
        markPlaceholder(period);
    }

    ['mrSectionMachine', 'mrSectionPlan', 'mrSectionDetails', 'mrSectionBreakdown'].forEach(function (id) {
        const section = document.getElementById(id);
        if (section) section.classList.remove('is-open');
    });

    document.querySelectorAll('#mrPlanTypes .mr-type-btn').forEach(function (btn) {
        btn.classList.remove('is-active');
    });
    document.getElementById('mrPlanTypes').classList.remove('is-invalid');
    document.getElementById('mrPriority').classList.remove('is-invalid');
    renderPriorities(page.prioritiesCache || []);
    renderChecklist();
    renderPlannedSpares();
    applyLoggedInReportedBy();
    setDefaultDates();

    setRequestNo('');
    if (opts.fetchNextNo) {
        MaintenanceRequestService.GetNextRequestNo().then(function (response) {
            const number = readRequestNo(response);
            if (number) setRequestNo(number);
        }).catch(function () { });
    }
}

function resetCostingFinanceInputFields() {
    ['txtLabourRate', 'txtCostManHours', 'txtVendorCharge', 'txtMiscCharge'].forEach(function (id) {
        const el = document.getElementById(id);
        if (el) el.value = '';
    });
    ['ddlCostCentre', 'ddlApprovedBy', 'ddlGlAccount'].forEach(function (id) {
        const select = document.getElementById(id);
        if (!select) return;
        select.selectedIndex = 0;
        markPlaceholder(select);
    });
}

function applyCostingDraftFieldsIfMatching() {
    const draft = page.costing;
    if (!draft) return;
    const req = valueOf('txtClosureRequestNo').trim() || valueOf('txtCostRequestNo').trim();
    if (!req || String(draft.RequestNo || '').trim() !== req) return;
    const draftMaster = parseIntOr0(draft.MasterCode || draft.masterCode);
    if (draftMaster > 0 && page.masterCode > 0 && draftMaster !== page.masterCode) return;
    const setIf = function (id, val) {
        if (val == null || val === '') return;
        const el = document.getElementById(id);
        if (el) el.value = String(val);
    };
    setIf('txtLabourRate', draft.LabourRate);
    setIf('txtCostManHours', draft.ManHours);
    if (draft.ApprovedBy) renderApprovedBySelect(String(draft.ApprovedBy));
    if (draft.CostCentre) selectOptionByValue('ddlCostCentre', draft.CostCentre);
    if (draft.GlAccount) renderGlAccountSelect(String(draft.GlAccount));
    if (!Array.isArray(draft.Items) || !page.costItems) return;
    page.costItems.forEach(function (row) {
        const saved = draft.Items.find(function (it) {
            const c = String(it.ItemCode || '').trim().toLowerCase();
            const n = String(it.ItemName || '').trim().toLowerCase();
            const rc = String(row.itemCode || '').trim().toLowerCase();
            const rn = String(row.itemName || '').trim().toLowerCase();
            return (c && rc && c === rc) || (n && rn && n === rn);
        });
        const draftRate = saved ? costRateFromPersisted(saved.Rate) : '';
        if (draftRate) row.rate = draftRate;
    });
}

function costLabelsFromClosureRow(src) {
    let itemCode = String(src.itemCode || '').trim();
    let itemName = String(src.itemName || '').trim();
    let itemKey = String(src.itemKey || '').trim();
    const masterCode = parseIntOr0(itemKey);
    if (masterCode > 0) {
        const master = findItemMasterByCode(masterCode);
        if (master) {
            if (!itemCode) itemCode = spareCode(master) || '';
            if (!itemName) itemName = spareName(master) || '';
            itemKey = String(masterCode);
        }
    }
    return { itemCode: itemCode, itemName: itemName, itemKey: itemKey };
}

function enrichCostItemsFromItemMaster() {
    (page.costItems || []).forEach(function (row) {
        const labels = costLabelsFromClosureRow(row);
        if (labels.itemCode) row.itemCode = labels.itemCode;
        if (labels.itemName) row.itemName = labels.itemName;
        if (labels.itemKey) row.itemKey = labels.itemKey;
    });
}

function finishCostingLoadFromClosedRequest() {
    const freshCostingOpen = !!page.costingOpenFreshLoad;
    page.costingOpenFreshLoad = false;
    return loadMaintenanceRequestItemMasterPickList().then(function () {
        enrichClosureGridRowsFromItemMaster();
        if (page.loadedMaster) fillClosureReferenceFields(page.loadedMaster);
        copyRequestLink();
        if (freshCostingOpen) resetCostingFinanceInputFields();
        page.costItemsMasterCode = 0;
        syncCostItemsFromClosure();
        enrichCostItemsFromItemMaster();
        if (!freshCostingOpen) applyCostingDraftFieldsIfMatching();
        if (page.loadedCosting) applyLoadedCostingRow(page.loadedCosting);
        applyCostingRatesFromPersistedItemLists();
        if (!freshCostingOpen) {
            applyCostingFormCache(page.masterCode, valueOf('txtClosureRequestNo').trim() || valueOf('txtCostRequestNo').trim());
        }
        applyCostingClosureSummaryFromMaster(page.loadedMaster);
        const master = page.loadedMaster || {};
        const savedApprover = scheduleField(page.loadedCosting || {}, ['EmployeeMaster_Code', 'employeeMaster_Code', 'ApprovedBy', 'approvedBy'])
            || scheduleField(master, ['ApprovedBy', 'approvedBy']);
        if (savedApprover && !valueOf('ddlApprovedBy')) renderApprovedBySelect(String(savedApprover));
        const savedGl = scheduleField(page.loadedCosting || {}, ['GlAccount', 'glAccount', 'GlExpenseAccount', 'glExpenseAccount'])
            || scheduleField(master, ['GlAccount', 'glAccount', 'AccountMaster_Code', 'accountMaster_Code']);
        if (savedGl && !valueOf('ddlGlAccount')) renderGlAccountSelect(String(savedGl));
        renderCostSheet();
        paintTotal();
        applyMaintenanceRequestActionRightsToUI();
        showTab('costing');
        scrollMaintenanceCostingPanelIntoView();
        saveMaintenancePageState();
    }).catch(function () {
        copyRequestLink();
        applyCostingClosureSummaryFromMaster(page.loadedMaster);
        page.costItemsMasterCode = 0;
        syncCostItemsFromClosure();
        renderCostSheet();
        paintTotal();
        applyMaintenanceRequestActionRightsToUI();
        showTab('costing');
        scrollMaintenanceCostingPanelIntoView();
        saveMaintenancePageState();
    });
}

function scrollMaintenanceCostingPanelIntoView() {
    scrollMaintenancePanelIntoView('panelCosting');
}

function openCostingForClosedRequest(code, queueHint) {
    if (!code) return;
    queueHint = queueHint || {};
    if (queueHint.returnTab) {
        page.costingReturnTab = String(queueHint.returnTab).trim();
        saveMaintenancePageState();
    }
    if (!mrCanSeeTab('costing')) {
        toastr.error('You do not have rights to open costing.');
        return;
    }
    if (!mrCostingTabUserAllowed()) {
        mrGuardWorkflowTabAccess('costing');
        return;
    }
    if (!document.getElementById('panelCosting')) {
        mrGoToFinancePage('costing', {
            masterCode: code,
            closureAccessGranted: true,
            pendingFinanceCosting: true,
            requestNo: queueHint.requestNo ? String(queueHint.requestNo) : '',
            costingQueueMachine: queueHint.machine != null ? String(queueHint.machine) : '',
            costingQueueProblem: queueHint.problem != null ? String(queueHint.problem) : '',
            costingReturnTab: page.costingReturnTab || queueHint.returnTab || 'closedClosure'
        });
        return;
    }
    page.closureViewOnly = false;
    setClosureViewOnlyUI(false);
    let queue = queueHint;
    if (!queue || (!queue.requestNo && !queue.machine && !queue.problem)) {
        queue = (page.closedClosureSource || []).find(function (row) {
            return parseIntOr0(row.code) === code;
        }) || (page.closedCostingSource || []).find(function (row) {
            return parseIntOr0(row.code) === code;
        });
    }
    if (queue) {
        applyClosureReferenceFields(
            queue.requestNo,
            queue.machine != null && String(queue.machine).trim() !== '' ? openQueueMachineLabel(queue) : queue.machine,
            queue.problem,
            { lock: true }
        );
    }
    const openingCode = parseIntOr0(code);
    if (parseIntOr0(page.costingOpenMasterCode) !== openingCode) {
        page.costing = null;
    }
    page.costingOpenMasterCode = openingCode;
    page.costingOpenFreshLoad = true;
    page.loadedCosting = null;
    resetCostingFinanceInputFields();
    page.masterCode = openingCode;
    page.costItemsMasterCode = 0;
    page.costItems = [];
    if (queue && queue.rawItem) page.loadedMaster = queue.rawItem;
    const requestNo = queue && queue.requestNo ? String(queue.requestNo).trim() : '';
    mrShowLoader();
    fetchMaintenanceRequestDetailForClosure(code, requestNo).then(function (detail) {
        return Promise.resolve(applyMaintenanceRequestDetail(detail)).then(function () {
            if (page.loadedMaster) {
                fillClosureReferenceFields(page.loadedMaster);
                applyClosureFieldsFromMaster(page.loadedMaster);
            }
            applyClosureDefaultsFromOpenRow(queue);
            return finishCostingLoadFromClosedRequest();
        });
    }).catch(function () {
        toastr.warning('Using list data; full costing detail could not be loaded.');
        if (queue) seedClosureEditFromOpenQueue(queue);
        return finishCostingLoadFromClosedRequest();
    }).finally(function () {
        mrHideLoader();
    });
}

function openRequestForClosure(code, queueHint, options) {
    options = options || {};
    if (!code) return;
    if (!mrGuardWorkflowTabAccess('closure')) return;
    if (options.editCompleted && !canMrEdit()) {
        mrCheckOptionRight('Edit', 'Y');
        return;
    }
    if (options.editCompleted && !page.rights.allowEdit) {
        toastr.warning(MR_TITLE_BRANCH_EDIT);
        return;
    }
    if (options.returnTab) {
        page.closureReturnTab = String(options.returnTab).trim();
        saveMaintenancePageState();
    } else if (!options.fromCloseButton) {
        page.closureReturnTab = '';
    }
    page.closureViewOnly = false;
    setClosureViewOnlyUI(false);
    let queue = queueHint;
    if (!queue || (!queue.requestNo && !queue.machine && !queue.problem)) {
        queue = (page.closedClosureSource || []).find(function (row) {
            return parseIntOr0(row.code) === code;
        }) || (page.openRequestsSource || []).find(function (row) {
            return parseIntOr0(row.code) === code;
        });
    }
    if (queue) {
        applyClosureReferenceFields(
            queue.requestNo,
            queue.machine != null && String(queue.machine).trim() !== '' ? openQueueMachineLabel(queue) : queue.machine,
            queue.problem,
            { lock: true }
        );
    }
    page.masterCode = code;
    page.closureAccessGranted = true;
    resetClosureFormForEditLoad();
    if (queue) seedClosureEditFromOpenQueue(queue);
    // Detail is loaded below; stop the tab switch from loading it a second time and rebuilding the grids.
    page.closureReloadBusy = true;
    showTab('closure', { fromCloseButton: true, keepClosureAccess: true });
    const requestNo = queue && queue.requestNo ? String(queue.requestNo).trim() : '';
    loadMaintenanceRequestItemMasterPickList();
    Promise.all([
        ensureMaintenanceActionMasterLoaded(),
        fetchMaintenanceRequestDetailForClosure(code, requestNo)
    ]).then(function (results) {
        const detail = results[1];
        return Promise.resolve(applyMaintenanceRequestDetail(detail)).then(function () {
            if (page.loadedMaster) {
                fillClosureReferenceFields(page.loadedMaster);
                applyClosureFieldsFromMaster(page.loadedMaster);
            }
            applyClosureDefaultsFromOpenRow(queue);
            ensureClosureActualDateTimeDefaults();
            enrichClosureGridRowsFromItemMaster();
            renderClosureItems();
            renderSentOutItems();
            const hasDetailItems = maintenanceDetailHasItemRows(detail);
            function closureRowsNeedLabels() {
                return (page.closureItems || []).some(function (r) {
                    return parseIntOr0(r.itemKey) > 0 && (!String(r.itemCode || '').trim() || !String(r.itemName || '').trim());
                }) || (page.sentOutItems || []).some(function (r) {
                    return parseIntOr0(r.itemKey) > 0 && (!String(r.itemCode || '').trim() || !String(r.partName || '').trim());
                });
            }
            const loadScheduleFallback = function () {
                const master = page.loadedMaster || {};
                const machineCode = parseIntOr0(scheduleField(master, [
                    'MachineMaster_Code', 'machineMaster_Code'
                ])) || parseIntOr0(queue && queue.machineCode);
                const directSchedCode = parseIntOr0(scheduleField(master, [
                    'MaintenanceScheduleMaster_Code', 'maintenanceScheduleMaster_Code'
                ])) || scheduleCodeForMachine(machineCode);
                const resolveSchedCode = directSchedCode > 0
                    ? Promise.resolve(directSchedCode)
                    : (machineCode > 0
                        ? MaintenanceRequestService.GetUpcomingScheduleLocate(machineCode).then(function (resp) {
                            const rows = asList(resp);
                            const found = rows.find(function (r) {
                                return parseIntOr0(scheduleField(r, ['MaintenanceScheduleMaster_Code', 'maintenanceScheduleMaster_Code', 'Code', 'code'])) > 0;
                            });
                            return found ? parseIntOr0(scheduleField(found, ['MaintenanceScheduleMaster_Code', 'maintenanceScheduleMaster_Code', 'Code', 'code'])) : 0;
                        }).catch(function () { return 0; })
                        : Promise.resolve(0));
                resolveSchedCode.then(function (schedCode) {
                    if (schedCode <= 0) {
                        finishClosureGridsAfterItemMasterLoad();
                        return;
                    }
                    return MaintenanceScheduleMasterService.GetMaintenanceScheduleMasterByCode(schedCode).then(function (schedDetail) {
                        const schedItems = scheduleDetailList(schedDetail, ['items', 'Items']);
                        if (!schedItems.length) {
                            finishClosureGridsAfterItemMasterLoad();
                            return;
                        }
                        if (!hasDetailItems) {
                            const txs = scheduleDetailList(schedDetail, ['transactions', 'Transactions']);
                            const rowNo = transactionRowNoForScheduleRow(txs, {
                                maintenanceTypeCode: parseIntOr0(scheduleField(master, ['MaintenanceTypeMaster_Code', 'maintenanceTypeMaster_Code'])),
                                periodOccurrence: scheduleField(master, ['PeriodOccurrence', 'periodOccurrence']) || ''
                            });
                            const matched = rowNo
                                ? schedItems.filter(function (it) { return parseIntOr0(scheduleField(it, ['rowNo', 'RowNo'])) === rowNo; })
                                : schedItems;
                            hydrateClosureGridsFromItems(matched.length ? matched : schedItems);
                            return;
                        }
                        (page.closureItems || []).forEach(function (row) {
                            const key = parseIntOr0(row.itemKey);
                            if (!key) return;
                            const hit = schedItems.find(function (it) {
                                return parseIntOr0(scheduleField(it, ['ItemMaster_Code', 'itemMaster_Code', 'Code', 'code'])) === key;
                            });
                            if (!hit) return;
                            const ic = scheduleField(hit, ['ItemCode', 'itemCode', 'Item_Code', 'Item Code']);
                            const iname = scheduleField(hit, ['ItemName', 'itemName', 'Desp', 'Description', 'Item Name']);
                            if (ic && !String(row.itemCode || '').trim()) row.itemCode = String(ic).trim();
                            if (iname && !String(row.itemName || '').trim()) row.itemName = String(iname).trim();
                        });
                        (page.sentOutItems || []).forEach(function (row) {
                            const key = parseIntOr0(row.itemKey);
                            if (!key) return;
                            const hit = schedItems.find(function (it) {
                                return parseIntOr0(scheduleField(it, ['ItemMaster_Code', 'itemMaster_Code', 'Code', 'code'])) === key;
                            });
                            if (!hit) return;
                            const ic = scheduleField(hit, ['ItemCode', 'itemCode', 'Item_Code', 'Item Code']);
                            const iname = scheduleField(hit, ['ItemName', 'itemName', 'Desp', 'Description', 'Item Name']);
                            if (ic && !String(row.itemCode || '').trim()) row.itemCode = String(ic).trim();
                            if (iname && !String(row.partName || '').trim()) row.partName = String(iname).trim();
                        });
                        renderClosureItems();
                        renderSentOutItems();
                    });
                }).catch(function () {
                    finishClosureGridsAfterItemMasterLoad();
                });
            };
            if (!hasDetailItems) {
                loadScheduleFallback();
            } else if (closureRowsNeedLabels()) {
                finishClosureGridsAfterItemMasterLoad().then(function () {
                    if (closureRowsNeedLabels()) loadScheduleFallback();
                });
            } else {
                finishClosureGridsAfterItemMasterLoad();
            }
        });
    }).catch(function () {
        toastr.warning('Could not load full request detail; showing values from the open queue.');
        if (queue) {
            applyClosureReferenceFields(queue.requestNo, openQueueMachineLabel(queue), queue.problem, { lock: true });
            seedClosureEditFromOpenQueue(queue);
        }
        ensureClosureActualDateTimeDefaults();
    }).finally(function () {
        page.closureReloadBusy = false;
        page.closureDetailLoaded = true;
    });
}

function findMaintenanceRequestQueueRow(masterCode, requestNo) {
    const lists = [page.openRequestsSource, page.closedClosureSource, page.closedCostingSource];
    for (let index = 0; index < lists.length; index++) {
        const list = lists[index] || [];
        for (let rowIndex = 0; rowIndex < list.length; rowIndex++) {
            if (openRequestQueueRowMatchesTarget(list[rowIndex], masterCode, requestNo)) return list[rowIndex];
        }
    }
    return null;
}

/** Drop one request from client queues. Open delete: keep Costed on Closed Closure; Closed grid delete removes that row only. */
function purgeMaintenanceRequestFromClientQueues(masterCode, requestNo, options) {
    options = options || {};
    const fromClosedGrid = !!options.fromClosedGrid;
    const code = parseIntOr0(masterCode);
    if (!code && !String(requestNo || '').trim()) return;
    function isTarget(row) {
        return openRequestQueueRowMatchesTarget(row, code, requestNo);
    }
    if (!fromClosedGrid) {
        page.openRequestsSource = (page.openRequestsSource || []).filter(function (row) { return !isTarget(row); });
        page.openRequests = page.openRequestsSource.slice();
    }
    page.closedClosureSource = (page.closedClosureSource || []).filter(function (row) {
        if (!isTarget(row)) return true;
        if (fromClosedGrid) return false;
        return closedClosureRowIsCosted(row);
    });
    page.closedCostingSource = (page.closedCostingSource || []).filter(function (row) { return !isTarget(row); });
}

function deleteOpenRequest(code, options) {
    options = options || {};
    const masterCode = parseIntOr0(code);
    if (!masterCode) return;
    if (!canMrDelete()) {
        mrCheckOptionRight('Delete', 'Y');
        return;
    }
    if (!page.rights.allowDelete) {
        toastr.warning(MR_TITLE_BRANCH_DELETE);
        return;
    }
    const requestNo = String(options.requestNo || '').trim();
    const fromClosedGrid = !!options.fromClosedGrid;
    const fromScheduleGrid = !!options.fromScheduleGrid;
    const scheduleRowHint = options.scheduleRow || null;
    const targetRow = findMaintenanceRequestQueueRow(masterCode, requestNo)
        || options.queueHint
        || null;
    const resolvedRequestNo = requestNo || (targetRow && targetRow.requestNo) || '';
    const closedMatch = (page.closedClosureSource || []).find(function (row) {
        return openRequestQueueRowMatchesTarget(row, masterCode, resolvedRequestNo);
    }) || null;
    if (fromClosedGrid) {
        if (closedMatch && !closedClosureRowIsCosted(closedMatch)) {
            toastr.warning('Pending rows are removed from Closed Closure when you delete from Open Requests.');
            return;
        }
    }
    const confirmLabel = resolvedRequestNo || ('#' + masterCode);
    let confirmText = 'Delete maintenance request ' + confirmLabel + '?';
    if (fromScheduleGrid) {
        confirmText += '\n\nThis removes the request from Open Requests and hides this schedule line.';
    }
    if (!window.confirm(confirmText)) return;
    const deletedQueueRow = targetRow
        || closedMatch
        || (page.openRequestsSource || []).find(function (row) {
            return openRequestQueueRowMatchesTarget(row, masterCode, resolvedRequestNo);
        })
        || (page.closedClosureSource || []).find(function (row) {
            return openRequestQueueRowMatchesTarget(row, masterCode, resolvedRequestNo);
        })
        || null;
    MaintenanceRequestService.DeleteMaintenanceRequest(masterCode).then(function (response) {
        const row = Array.isArray(response) ? (response[0] || {}) : (response || {});
        const status = String(row.Status || row.status || '').trim().toUpperCase();
        if (status === 'Y') {
            toastr.success(serverMessage(row, 'Request deleted.'));
            clearReportCostCacheForRequest(masterCode, resolvedRequestNo);
            invalidateMaintenanceReportClientCache();
            purgeMaintenanceRequestFromClientQueues(masterCode, resolvedRequestNo, { fromClosedGrid: fromClosedGrid });
            preserveScheduleRowsAfterOpenRequestDelete(masterCode, deletedQueueRow, scheduleRowHint);
            const skipScheduleOnDelete = true;
            if (page.masterCode === masterCode) {
                page.masterCode = 0;
                page.closureAccessGranted = false;
                page.activeScheduleRaiseRow = null;
            }
            const queueReloadOptions = { silent: true, skipScheduleSync: skipScheduleOnDelete };
            renderOpenRequests();
            renderOpenRequestKpis(page.openRequestsSource || []);
            renderClosedClosureRequests();
            renderClosedClosureKpis(page.closedClosureSource || []);
            renderClosedCostingKpis(page.closedCostingSource || []);
            loadOpenRequests(true, queueReloadOptions);
            refreshClosedClosureQueuesFromServer(queueReloadOptions).then(function () {
                renderOpenRequests();
                renderClosedClosureRequests();
                if (fromScheduleGrid) renderSchedule();
            });
            if (fromScheduleGrid) renderSchedule();
            return;
        }
        toastr.error(serverMessage(row, 'Unable to delete request.'));
    }).catch(function () {
        toastr.error('Unable to delete request.');
    });
}

function openSavedRequest(code) {
    if (!code) return;
    MaintenanceRequestService.GetMaintenanceRequestByCode(code).then(function (detail) {
        const masterRows = asList(detail && (detail.Master || detail.master));
        const master = masterRows.length ? masterRows[0] : null;
        if (!master) {
            toastr.warning('Request data not found.');
            return;
        }
        page.masterCode = code;
        const requestNo = scheduleField(master, ['RequestNo', 'requestNo']);
        if (requestNo) setRequestNo(requestNo);
        const machineCode = parseIntOr0(scheduleField(master, ['MachineMaster_Code', 'machineMaster_Code']));
        const machineSelect = document.getElementById('ddlMachine');
        if (machineSelect && machineCode) {
            machineSelect.value = String(machineCode);
            markPlaceholder(machineSelect);
        }
        const problem = document.getElementById('txtProblem');
        if (problem) problem.value = scheduleField(master, ['ProblemSymptom', 'problemSymptom']);
        page.priority = scheduleField(master, ['Priority', 'priority']) || '';
        renderPriorities(page.prioritiesCache || []);
        showTab('request');
        toastr.success('Request loaded.');
    }).catch(function () {
        toastr.error('Unable to load request.');
    });
}

function renderScheduleFromFilter() {
    page.schedulePage = 1;
    renderSchedule();
}

function upcomingPerPageConfig() {
    let cfg = { options: [10, 20, 30, 50, 100, 200], value: 10 };
    if (typeof window.getBizsolPerPageConfig === 'function') {
        cfg = window.getBizsolPerPageConfig() || cfg;
    }
    const options = (cfg.options || [10]).map(function (n) { return parseIntOr0(n) || 0; }).filter(function (n) { return n > 0; });
    options.sort(function (a, b) { return a - b; });
    const unique = [];
    options.forEach(function (n) {
        if (unique.indexOf(n) === -1) unique.push(n);
    });
    const value = parseIntOr0(page.schedulePageSize) || parseIntOr0(cfg.value) || unique[0] || 10;
    if (unique.indexOf(value) === -1) unique.push(value);
    unique.sort(function (a, b) { return a - b; });
    return { options: unique.length ? unique : [10, 20, 30, 50, 100], value: value };
}

function upcomingPageSizeOptionsHtml(cfg) {
    const config = cfg || upcomingPerPageConfig();
    if (typeof window.buildPageSizeOptionsHtml === 'function') {
        return window.buildPageSizeOptionsHtml(config.options, page.schedulePageSize || config.value);
    }
    const selected = parseIntOr0(page.schedulePageSize || config.value) || 10;
    return (config.options || [10]).map(function (size) {
        return '<option value="' + size + '"' + (size === selected ? ' selected' : '') + '>' + size + '</option>';
    }).join('');
}

function ensureUpcomingPaginator() {
    const host = document.getElementById('paginator-' + UPCOMING_TABLE_ID);
    if (!host) return;
    if (page.schedulePaginatorReady && host.querySelector('.mr-pager-bar')) return;
    if (host.querySelector('.mr-pager-spacer')) page.schedulePaginatorReady = false;
    page.schedulePaginatorReady = true;
    const cfg = upcomingPerPageConfig();
    page.schedulePageSize = parseIntOr0(page.schedulePageSize) || parseIntOr0(cfg.value) || 10;
    page.schedulePage = 1;
    host.innerHTML = ''
        + '<div class="mr-pager-bar">'
        + '<div class="page-size-select">'
        + '<label for="pageSize-' + UPCOMING_TABLE_ID + '">Rows per page</label>'
        + '<select class="pageSize mr-pager-size" id="pageSize-' + UPCOMING_TABLE_ID + '" title="Rows per page">'
        + upcomingPageSizeOptionsHtml(cfg)
        + '</select></div>'
        + '<div class="mr-pager-nav">'
        + '<button type="button" id="firstBtn-' + UPCOMING_TABLE_ID + '" class="mr-pager-btn" aria-label="First page">'
        + '<svg viewBox="0 0 24 24" focusable="false" aria-hidden="true" class="svg-icon">' + UPCOMING_PAGER_SVG.first + '</svg></button>'
        + '<button type="button" id="prevBtn-' + UPCOMING_TABLE_ID + '" class="mr-pager-btn" aria-label="Previous page">'
        + '<svg viewBox="0 0 24 24" focusable="false" aria-hidden="true" class="svg-icon">' + UPCOMING_PAGER_SVG.prev + '</svg></button>'
        + '<span class="page-info mr-pager-info" id="pageInfo-' + UPCOMING_TABLE_ID + '">0 – 0 of 0</span>'
        + '<button type="button" id="nextBtn-' + UPCOMING_TABLE_ID + '" class="mr-pager-btn" aria-label="Next page">'
        + '<svg viewBox="0 0 24 24" focusable="false" aria-hidden="true" class="svg-icon">' + UPCOMING_PAGER_SVG.next + '</svg></button>'
        + '<button type="button" id="lastBtn-' + UPCOMING_TABLE_ID + '" class="mr-pager-btn" aria-label="Last page">'
        + '<svg viewBox="0 0 24 24" focusable="false" aria-hidden="true" class="svg-icon">' + UPCOMING_PAGER_SVG.last + '</svg></button>'
        + '</div></div>';
    const pageSizeEl = document.getElementById('pageSize-' + UPCOMING_TABLE_ID);
    if (pageSizeEl) {
        pageSizeEl.addEventListener('change', function () {
            page.schedulePageSize = parseIntOr0(pageSizeEl.value) || 10;
            page.schedulePage = 1;
            renderSchedule();
        });
    }
    const firstBtn = document.getElementById('firstBtn-' + UPCOMING_TABLE_ID);
    const prevBtn = document.getElementById('prevBtn-' + UPCOMING_TABLE_ID);
    const nextBtn = document.getElementById('nextBtn-' + UPCOMING_TABLE_ID);
    const lastBtn = document.getElementById('lastBtn-' + UPCOMING_TABLE_ID);
    if (firstBtn) firstBtn.addEventListener('click', function () { page.schedulePage = 1; renderSchedule(); });
    if (prevBtn) prevBtn.addEventListener('click', function () {
        if (page.schedulePage > 1) {
            page.schedulePage--;
            renderSchedule();
        }
    });
    if (nextBtn) nextBtn.addEventListener('click', function () {
        const total = parseIntOr0(page.scheduleFilteredTotal);
        const pageSize = parseIntOr0(page.schedulePageSize) || 10;
        const totalPages = Math.max(1, Math.ceil(total / pageSize));
        if (page.schedulePage < totalPages) {
            page.schedulePage++;
            renderSchedule();
        }
    });
    if (lastBtn) lastBtn.addEventListener('click', function () {
        const total = parseIntOr0(page.scheduleFilteredTotal);
        const pageSize = parseIntOr0(page.schedulePageSize) || 10;
        page.schedulePage = Math.max(1, Math.ceil(total / pageSize));
        renderSchedule();
    });
}

function updateUpcomingPaginator(total, currentPage, pageSize) {
    const info = document.getElementById('pageInfo-' + UPCOMING_TABLE_ID);
    const totalPages = Math.max(1, Math.ceil((total || 0) / pageSize));
    let pageNum = currentPage;
    if (pageNum > totalPages) pageNum = totalPages;
    if (pageNum < 1) pageNum = 1;
    page.schedulePage = pageNum;
    const start = total ? ((pageNum - 1) * pageSize) + 1 : 0;
    const end = total ? Math.min(pageNum * pageSize, total) : 0;
    if (info) info.textContent = start + ' – ' + end + ' of ' + total;
    const ids = ['firstBtn', 'prevBtn', 'nextBtn', 'lastBtn'];
    ids.forEach(function (prefix, index) {
        const btn = document.getElementById(prefix + '-' + UPCOMING_TABLE_ID);
        if (!btn) return;
        const disabled = index < 2 ? pageNum <= 1 : pageNum >= totalPages || !total;
        btn.disabled = disabled;
    });
}

function renderOpenRequestsFromFilter() {
    page.openPage = 1;
    renderOpenRequests();
}

function openRequestQueueRowMatchesTarget(row, masterCode, requestNo) {
    if (!row) return false;
    const code = parseIntOr0(masterCode);
    const reqToken = String(requestNo || '').trim().toUpperCase();
    const rowCode = parseIntOr0(row.code);
    const rowReq = String(row.requestNo || '').trim().toUpperCase();
    if (code > 0 && rowCode === code) return true;
    if (reqToken && rowReq === reqToken) return true;
    return false;
}

function syncUpcomingScheduleWithOpenRequest(masterCode, requestNo) {
    const code = parseIntOr0(masterCode);
    const reqNo = String(requestNo || '').trim();
    let openRow = null;
    (page.openRequestsSource || []).some(function (row) {
        if (openRequestQueueRowMatchesTarget(row, code, reqNo)) {
            openRow = row;
            return true;
        }
        return false;
    });
    if (!openRow && code > 0) {
        (page.closedClosureSource || []).some(function (row) {
            if (openRequestQueueRowMatchesTarget(row, code, reqNo)) {
                openRow = row;
                return true;
            }
            return false;
        });
    }
    markRaisedFromSubmittedRequest(code, reqNo);
    const linked = findScheduleRowsLinkedToOpenRequest(code, openRow);
    if (linked.length) {
        linked.forEach(function (scheduleRow) {
            if (openRow) {
                scheduleRow.openRequestCode = parseIntOr0(openRow.code);
                scheduleRow.openRequestNo = String(openRow.requestNo || '').trim();
            } else if (code > 0) {
                scheduleRow.openRequestCode = code;
                if (reqNo) scheduleRow.openRequestNo = reqNo;
            }
            markScheduleRowRaisedPermanent(scheduleRow);
            clearScheduleRowHiddenFromUpcomingGrid(scheduleRow);
        });
    }
    applyRaisedFromOpenRequestsToSchedule();
    applyRaisedFlagsToScheduleRows(page.upcomingSource || page.upcoming || []);
    if (page.upcomingSource && page.upcomingSource.length) {
        page.upcoming = page.upcomingSource.slice();
    }
    page.scheduleListFetched = true;
}

function syncUpcomingScheduleAfterClosureSave(masterCode, requestNo) {
    syncUpcomingScheduleWithOpenRequest(masterCode, requestNo);
}

function markOpenRequestCompletedInQueue(masterCode, requestNo) {
    const code = parseIntOr0(masterCode);
    const reqToken = String(requestNo || '').trim().toUpperCase();
    if (!code && !reqToken) return false;
    let touched = false;
    page.openRequestsSource = (page.openRequestsSource || []).map(function (row) {
        if (!openRequestQueueRowMatchesTarget(row, code, requestNo)) return row;
        touched = true;
        const raw = Object.assign({}, row.rawItem || {}, {
            ClosureStatus: 'Completed',
            Status: 'Completed'
        });
        return mapOpenRequestRow(raw);
    }).filter(belongsInOpenRequestsQueue);
    page.openRequests = page.openRequestsSource.slice();
    if (touched) renderOpenRequests();
    return touched;
}

function openPageSizeOptionsHtml(cfg) {
    const config = cfg || upcomingPerPageConfig();
    const selected = parseIntOr0(page.openPageSize || config.value) || 10;
    return (config.options || [10]).map(function (size) {
        return '<option value="' + size + '"' + (size === selected ? ' selected' : '') + '>' + size + '</option>';
    }).join('');
}

function ensureOpenPaginator() {
    const host = document.getElementById('paginator-' + OPEN_TABLE_ID);
    if (!host) return;
    if (page.openPaginatorReady && host.querySelector('.mr-pager-bar')) return;
    page.openPaginatorReady = true;
    const cfg = upcomingPerPageConfig();
    page.openPageSize = parseIntOr0(page.openPageSize) || parseIntOr0(cfg.value) || 10;
    host.innerHTML = ''
        + '<div class="mr-pager-bar">'
        + '<div class="page-size-select">'
        + '<label for="pageSize-' + OPEN_TABLE_ID + '">Rows per page</label>'
        + '<select class="pageSize mr-pager-size" id="pageSize-' + OPEN_TABLE_ID + '" title="Rows per page">'
        + openPageSizeOptionsHtml(cfg)
        + '</select></div>'
        + '<div class="mr-pager-nav">'
        + '<button type="button" id="firstBtn-' + OPEN_TABLE_ID + '" class="mr-pager-btn" aria-label="First page">'
        + '<svg viewBox="0 0 24 24" focusable="false" aria-hidden="true" class="svg-icon">' + UPCOMING_PAGER_SVG.first + '</svg></button>'
        + '<button type="button" id="prevBtn-' + OPEN_TABLE_ID + '" class="mr-pager-btn" aria-label="Previous page">'
        + '<svg viewBox="0 0 24 24" focusable="false" aria-hidden="true" class="svg-icon">' + UPCOMING_PAGER_SVG.prev + '</svg></button>'
        + '<span class="page-info mr-pager-info" id="pageInfo-' + OPEN_TABLE_ID + '">0 – 0 of 0</span>'
        + '<button type="button" id="nextBtn-' + OPEN_TABLE_ID + '" class="mr-pager-btn" aria-label="Next page">'
        + '<svg viewBox="0 0 24 24" focusable="false" aria-hidden="true" class="svg-icon">' + UPCOMING_PAGER_SVG.next + '</svg></button>'
        + '<button type="button" id="lastBtn-' + OPEN_TABLE_ID + '" class="mr-pager-btn" aria-label="Last page">'
        + '<svg viewBox="0 0 24 24" focusable="false" aria-hidden="true" class="svg-icon">' + UPCOMING_PAGER_SVG.last + '</svg></button>'
        + '</div></div>';
    const pageSizeEl = document.getElementById('pageSize-' + OPEN_TABLE_ID);
    if (pageSizeEl) {
        pageSizeEl.addEventListener('change', function () {
            page.openPageSize = parseIntOr0(pageSizeEl.value) || 10;
            page.openPage = 1;
            renderOpenRequests();
        });
    }
    bindModulePagerNav(OPEN_TABLE_ID, function () {
        const total = parseIntOr0(page.openFilteredTotal);
        const pageSize = parseIntOr0(page.openPageSize) || 10;
        return Math.max(1, Math.ceil(total / pageSize));
    }, {
        getPage: function () { return page.openPage; },
        setPage: function (n) { page.openPage = n; },
        render: renderOpenRequests
    });
}

function bindModulePagerNav(tableId, totalPagesFn, state) {
    const firstBtn = document.getElementById('firstBtn-' + tableId);
    const prevBtn = document.getElementById('prevBtn-' + tableId);
    const nextBtn = document.getElementById('nextBtn-' + tableId);
    const lastBtn = document.getElementById('lastBtn-' + tableId);
    if (firstBtn) firstBtn.addEventListener('click', function () {
        state.setPage(1);
        state.render();
    });
    if (prevBtn) prevBtn.addEventListener('click', function () {
        if (state.getPage() > 1) {
            state.setPage(state.getPage() - 1);
            state.render();
        }
    });
    if (nextBtn) nextBtn.addEventListener('click', function () {
        const totalPages = totalPagesFn();
        if (state.getPage() < totalPages) {
            state.setPage(state.getPage() + 1);
            state.render();
        }
    });
    if (lastBtn) lastBtn.addEventListener('click', function () {
        state.setPage(totalPagesFn());
        state.render();
    });
}

function updateOpenPaginator(total, currentPage, pageSize) {
    const info = document.getElementById('pageInfo-' + OPEN_TABLE_ID);
    const totalPages = Math.max(1, Math.ceil((total || 0) / pageSize));
    let pageNum = currentPage;
    if (pageNum > totalPages) pageNum = totalPages;
    if (pageNum < 1) pageNum = 1;
    page.openPage = pageNum;
    const start = total ? ((pageNum - 1) * pageSize) + 1 : 0;
    const end = total ? Math.min(pageNum * pageSize, total) : 0;
    if (info) info.textContent = start + ' \u2013 ' + end + ' of ' + total;
    ['firstBtn', 'prevBtn', 'nextBtn', 'lastBtn'].forEach(function (prefix, index) {
        const btn = document.getElementById(prefix + '-' + OPEN_TABLE_ID);
        if (!btn) return;
        const disabled = index < 2 ? pageNum <= 1 : pageNum >= totalPages || !total;
        btn.disabled = disabled;
    });
}

function ensureClosedPaginator() {
    const host = document.getElementById('paginator-' + CLOSED_TABLE_ID);
    if (!host) return;
    if (page.closedPaginatorReady && host.querySelector('.mr-pager-bar')) return;
    page.closedPaginatorReady = true;
    const cfg = upcomingPerPageConfig();
    page.closedPageSize = parseIntOr0(page.closedPageSize) || parseIntOr0(cfg.value) || 10;
    host.innerHTML = ''
        + '<div class="mr-pager-bar">'
        + '<div class="page-size-select">'
        + '<label for="pageSize-' + CLOSED_TABLE_ID + '">Rows per page</label>'
        + '<select class="pageSize mr-pager-size" id="pageSize-' + CLOSED_TABLE_ID + '" title="Rows per page">'
        + openPageSizeOptionsHtml(cfg)
        + '</select></div>'
        + '<div class="mr-pager-nav">'
        + '<button type="button" id="firstBtn-' + CLOSED_TABLE_ID + '" class="mr-pager-btn" aria-label="First page">'
        + '<svg viewBox="0 0 24 24" focusable="false" aria-hidden="true" class="svg-icon">' + UPCOMING_PAGER_SVG.first + '</svg></button>'
        + '<button type="button" id="prevBtn-' + CLOSED_TABLE_ID + '" class="mr-pager-btn" aria-label="Previous page">'
        + '<svg viewBox="0 0 24 24" focusable="false" aria-hidden="true" class="svg-icon">' + UPCOMING_PAGER_SVG.prev + '</svg></button>'
        + '<span class="page-info mr-pager-info" id="pageInfo-' + CLOSED_TABLE_ID + '">0 – 0 of 0</span>'
        + '<button type="button" id="nextBtn-' + CLOSED_TABLE_ID + '" class="mr-pager-btn" aria-label="Next page">'
        + '<svg viewBox="0 0 24 24" focusable="false" aria-hidden="true" class="svg-icon">' + UPCOMING_PAGER_SVG.next + '</svg></button>'
        + '<button type="button" id="lastBtn-' + CLOSED_TABLE_ID + '" class="mr-pager-btn" aria-label="Last page">'
        + '<svg viewBox="0 0 24 24" focusable="false" aria-hidden="true" class="svg-icon">' + UPCOMING_PAGER_SVG.last + '</svg></button>'
        + '</div></div>';
    const pageSizeEl = document.getElementById('pageSize-' + CLOSED_TABLE_ID);
    if (pageSizeEl) {
        pageSizeEl.addEventListener('change', function () {
            page.closedPageSize = parseIntOr0(pageSizeEl.value) || 10;
            page.closedPage = 1;
            renderClosedClosureRequests();
        });
    }
    bindModulePagerNav(CLOSED_TABLE_ID, function () {
        const total = parseIntOr0(page.closedFilteredTotal);
        const pageSize = parseIntOr0(page.closedPageSize) || 10;
        return Math.max(1, Math.ceil(total / pageSize));
    }, {
        getPage: function () { return page.closedPage; },
        setPage: function (n) { page.closedPage = n; },
        render: renderClosedClosureRequests
    });
}

function updateClosedPaginator(total, currentPage, pageSize) {
    const info = document.getElementById('pageInfo-' + CLOSED_TABLE_ID);
    const totalPages = Math.max(1, Math.ceil((total || 0) / pageSize));
    let pageNum = currentPage;
    if (pageNum > totalPages) pageNum = totalPages;
    if (pageNum < 1) pageNum = 1;
    page.closedPage = pageNum;
    const start = total ? ((pageNum - 1) * pageSize) + 1 : 0;
    const end = total ? Math.min(pageNum * pageSize, total) : 0;
    if (info) info.textContent = start + ' \u2013 ' + end + ' of ' + total;
    ['firstBtn', 'prevBtn', 'nextBtn', 'lastBtn'].forEach(function (prefix, index) {
        const btn = document.getElementById(prefix + '-' + CLOSED_TABLE_ID);
        if (!btn) return;
        const disabled = index < 2 ? pageNum <= 1 : pageNum >= totalPages || !total;
        btn.disabled = disabled;
    });
}

function ensureClosedCostPaginator() {
    const host = document.getElementById('paginator-' + CLOSED_COST_TABLE_ID);
    if (!host) return;
    if (page.closedCostPaginatorReady && host.querySelector('.mr-pager-bar')) return;
    page.closedCostPaginatorReady = true;
    const cfg = upcomingPerPageConfig();
    page.closedCostPageSize = parseIntOr0(page.closedCostPageSize) || parseIntOr0(cfg.value) || 10;
    host.innerHTML = ''
        + '<div class="mr-pager-bar">'
        + '<div class="page-size-select">'
        + '<label for="pageSize-' + CLOSED_COST_TABLE_ID + '">Rows per page</label>'
        + '<select class="pageSize mr-pager-size" id="pageSize-' + CLOSED_COST_TABLE_ID + '" title="Rows per page">'
        + openPageSizeOptionsHtml(cfg)
        + '</select></div>'
        + '<div class="mr-pager-nav">'
        + '<button type="button" id="firstBtn-' + CLOSED_COST_TABLE_ID + '" class="mr-pager-btn" aria-label="First page">'
        + '<svg viewBox="0 0 24 24" focusable="false" aria-hidden="true" class="svg-icon">' + UPCOMING_PAGER_SVG.first + '</svg></button>'
        + '<button type="button" id="prevBtn-' + CLOSED_COST_TABLE_ID + '" class="mr-pager-btn" aria-label="Previous page">'
        + '<svg viewBox="0 0 24 24" focusable="false" aria-hidden="true" class="svg-icon">' + UPCOMING_PAGER_SVG.prev + '</svg></button>'
        + '<span class="page-info mr-pager-info" id="pageInfo-' + CLOSED_COST_TABLE_ID + '">0 – 0 of 0</span>'
        + '<button type="button" id="nextBtn-' + CLOSED_COST_TABLE_ID + '" class="mr-pager-btn" aria-label="Next page">'
        + '<svg viewBox="0 0 24 24" focusable="false" aria-hidden="true" class="svg-icon">' + UPCOMING_PAGER_SVG.next + '</svg></button>'
        + '<button type="button" id="lastBtn-' + CLOSED_COST_TABLE_ID + '" class="mr-pager-btn" aria-label="Last page">'
        + '<svg viewBox="0 0 24 24" focusable="false" aria-hidden="true" class="svg-icon">' + UPCOMING_PAGER_SVG.last + '</svg></button>'
        + '</div></div>';
    const pageSizeEl = document.getElementById('pageSize-' + CLOSED_COST_TABLE_ID);
    if (pageSizeEl) {
        pageSizeEl.addEventListener('change', function () {
            page.closedCostPageSize = parseIntOr0(pageSizeEl.value) || 10;
            page.closedCostPage = 1;
            renderClosedCostingRequests();
        });
    }
    bindModulePagerNav(CLOSED_COST_TABLE_ID, function () {
        const total = parseIntOr0(page.closedCostFilteredTotal);
        const pageSize = parseIntOr0(page.closedCostPageSize) || 10;
        return Math.max(1, Math.ceil(total / pageSize));
    }, {
        getPage: function () { return page.closedCostPage; },
        setPage: function (n) { page.closedCostPage = n; },
        render: renderClosedCostingRequests
    });
}

function updateClosedCostPaginator(total, currentPage, pageSize) {
    const info = document.getElementById('pageInfo-' + CLOSED_COST_TABLE_ID);
    const totalPages = Math.max(1, Math.ceil((total || 0) / pageSize));
    let pageNum = currentPage;
    if (pageNum > totalPages) pageNum = totalPages;
    if (pageNum < 1) pageNum = 1;
    page.closedCostPage = pageNum;
    const start = total ? ((pageNum - 1) * pageSize) + 1 : 0;
    const end = total ? Math.min(pageNum * pageSize, total) : 0;
    if (info) info.textContent = start + ' \u2013 ' + end + ' of ' + total;
    ['firstBtn', 'prevBtn', 'nextBtn', 'lastBtn'].forEach(function (prefix, index) {
        const btn = document.getElementById(prefix + '-' + CLOSED_COST_TABLE_ID);
        if (!btn) return;
        const disabled = index < 2 ? pageNum <= 1 : pageNum >= totalPages || !total;
        btn.disabled = disabled;
    });
}

const MR_SCHEDULE_RAISED_EDIT_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true">'
    + '<path fill="currentColor" d="M4 20h4l10.5-10.5a1.5 1.5 0 0 0-4.24-4.24L3.76 15.76 4 20zm14.71-9.04a1 1 0 0 0 0-1.41l-1.26-1.26a1 1 0 0 0-1.41 0l-1.13 1.13 2.67 2.67 1.13-1.13z"/></svg>';

const MR_SCHEDULE_RAISED_DELETE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true">'
    + '<path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" '
    + 'd="M4 7h16M9 7V5h6v2M7 7l1 13h8l1-13M10 11v6M14 11v6"/></svg>';

function upcomingScheduleActionHtml(row) {
    if (isScheduleRowRaised(row)) {
        const deleteBlocked = scheduleRaisedDeleteBlocked(row);
        const editBlocked = deleteBlocked || !canMrEdit();
        const editTitle = editBlocked
            ? (deleteBlocked ? scheduleRaisedEditBlockMessage(row) : 'You need Edit rights to change this request.')
            : 'Edit the raised maintenance request';
        const editAttrs = editBlocked
            ? ' class="mr-schedule-raised-edit is-disabled" disabled aria-disabled="true"'
            : ' class="mr-schedule-raised-edit"';
        const deleteTitle = deleteBlocked
            ? scheduleRaisedDeleteBlockMessage(row)
            : 'Delete linked request and remove this line from Upcoming Schedule';
        const deleteAttrs = deleteBlocked
            ? ' class="mr-schedule-raised-delete is-disabled" disabled aria-disabled="true"'
            : ' class="mr-schedule-raised-delete"';
        return '<span class="mr-schedule-raised-wrap">'
            + '<span class="mr-raised" aria-label="Request raised">\u2713 Raised</span>'
            + '<span class="mr-schedule-raised-actions">'
            + '<button type="button"' + editAttrs + ' title="' + esc(editTitle) + '" '
            + 'aria-label="' + esc(editTitle) + '">' + MR_SCHEDULE_RAISED_EDIT_ICON + '</button>'
            + '<button type="button"' + deleteAttrs + ' title="' + esc(deleteTitle) + '" '
            + 'aria-label="' + esc(deleteTitle) + '">' + MR_SCHEDULE_RAISED_DELETE_ICON + '</button>'
            + '</span></span>';
    }
    if (!canMrNew()) {
        return '<span class="mr-raise-denied" title="You need New rights to raise a request.">\u2014</span>';
    }
    return '<button type="button" class="mr-raise"'
        + ' data-schedule-code="' + esc(row.scheduleCode || '') + '"'
        + ' data-machine="' + esc(row.machine) + '"'
        + ' data-machine-code="' + esc(row.machineCode || '') + '"'
        + ' data-maintenance-type="' + esc(row.maintenanceTypeCode || '') + '"'
        + ' data-period="' + esc(row.periodOccurrence || '') + '"'
        + ' data-plan="' + esc(row.plan || '') + '">Raise Request</button>';
}

function upcomingScheduleRowHtml(row, rows) {
    const tone = priorityClass(row.priority);
    const sourceIndex = rows.indexOf(row);
    const rowKey = scheduleRowKey(row, sourceIndex);
    return '<tr data-row-key="' + esc(rowKey) + '">'
        + '<td class="col-machine"><span class="mr-machine-name">' + esc(row.machine) + '</span>'
        + (row.machineDetail ? '<span class="mr-machine-sub">' + esc(row.machineDetail) + '</span>' : '') + '</td>'
        + '<td class="col-plan">' + esc(row.plan) + '</td>'
        + '<td class="col-period">' + esc(row.periodicity || row.periodOccurrence || '') + '</td>'
        + '<td class="col-last">' + esc(row.lastDone) + '</td>'
        + '<td class="col-next">' + esc(row.nextDue) + '</td>'
        + '<td class="col-due-in"><div class="mr-due-cell">' + dueMarkup(scheduleDays(row)) + dueUrgencyBar(scheduleDays(row)) + '</div></td>'
        + '<td class="col-priority"><span class="mr-pri ' + tone + '"><i></i>' + esc(row.priority) + '</span></td>'
        + '<td class="col-schedule-action bizsol-action-cell">' + upcomingScheduleActionHtml(row) + '</td>'
        + '</tr>';
}

function scheduleMachineFilterOptions(dataset) {
    const byKey = {};
    (dataset || []).forEach(function (row) {
        const label = String(row.machine || '').trim();
        if (!label) return;
        const code = parseIntOr0(row.machineCode);
        const key = code > 0 ? 'c:' + code : 'n:' + label.toLowerCase();
        if (!byKey[key]) {
            byKey[key] = { value: code > 0 ? String(code) : label, text: label };
        }
    });
    return Object.keys(byKey).map(function (key) { return byKey[key]; })
        .sort(function (a, b) { return String(a.text).localeCompare(String(b.text)); });
}

function fillScheduleFilters() {
    const saved = {
        machine: valueOf('ddlScheduleMachine'),
        type: valueOf('ddlScheduleType'),
        priority: valueOf('ddlSchedulePriority')
    };
    const dataset = upcomingScheduleDisplayRows();
    const types = [];
    const priorities = [];
    dataset.forEach(function (row) {
        if (row.plan && types.indexOf(row.plan) === -1) types.push(row.plan);
        if (row.priority && priorities.indexOf(row.priority) === -1) priorities.push(row.priority);
    });
    fillSelect('ddlScheduleMachine', scheduleMachineFilterOptions(dataset), 'All machines');
    fillSelect('ddlScheduleType', types.map(function (item) { return { value: item, text: item }; }), 'All types');
    fillSelect('ddlSchedulePriority', priorities.map(function (item) { return { value: item, text: item }; }), 'All priorities');
    restoreScheduleFilterSelects(saved);
    ['ddlScheduleMachine', 'ddlScheduleType', 'ddlSchedulePriority'].forEach(function (id) {
        const select = document.getElementById(id);
        if (select && !select.value) markPlaceholder(select);
    });
}

function renderSchedule() {
    const body = document.getElementById('tblUpcomingBody');
    const dataset = upcomingScheduleDisplayRows();
    if (!body) return;
    if (page.scheduleFilterCount !== dataset.length) {
        fillScheduleFilters();
        page.scheduleFilterCount = dataset.length;
    }
    ensureUpcomingPaginator();
    const pageSizeEl = document.getElementById('pageSize-' + UPCOMING_TABLE_ID);
    if (pageSizeEl) page.schedulePageSize = parseIntOr0(pageSizeEl.value) || page.schedulePageSize || 10;
    const rows = sortUpcomingScheduleRows(dataset);
    const visible = rows.filter(scheduleVisible);
    page.scheduleFilteredTotal = visible.length;
    const kpiRows = dataset.slice();
    const overdue = kpiRows.filter(function (row) { return scheduleDays(row) < 0; });
    const week = kpiRows.filter(function (row) { return scheduleDays(row) >= 0 && scheduleDays(row) <= 7; });
    const month = kpiRows.filter(function (row) { return scheduleDays(row) >= 0 && scheduleDays(row) <= 30; });
    const compliance = kpiRows.length ? Math.round(((kpiRows.length - overdue.length) / kpiRows.length) * 100) : 0;
    const overdueEl = document.getElementById('mrKpiOverdue');
    if (overdueEl) overdueEl.textContent = String(overdue.length);
    const weekEl = document.getElementById('mrKpiWeek');
    if (weekEl) weekEl.textContent = String(week.length);
    const monthEl = document.getElementById('mrKpiUpcoming');
    if (monthEl) monthEl.textContent = String(month.length);
    const complianceEl = document.getElementById('mrKpiCompliance');
    if (complianceEl) complianceEl.textContent = compliance + '%';
    const badge = document.getElementById('mrScheduleBadge');
    if (badge) {
        const total = kpiRows.length;
        if (total > 0) {
            badge.hidden = false;
            badge.textContent = String(total);
        } else {
            badge.hidden = true;
        }
    }
    const alert = document.getElementById('mrScheduleAlert');
    if (alert) {
        const showAlert = overdue.length > 0 || week.length > 0;
        alert.hidden = !showAlert;
        if (showAlert) {
            const titleEl = document.getElementById('mrAlertTitle');
            const textEl = document.getElementById('mrAlertText');
            if (titleEl) {
                if (overdue.length) {
                    titleEl.textContent = overdue.length + ' schedule' + (overdue.length === 1 ? '' : 's') + ' overdue'
                        + (week.length ? ' · ' + week.length + ' due within 7 days' : '');
                } else {
                    titleEl.textContent = week.length + ' schedule' + (week.length === 1 ? '' : 's') + ' due within 7 days';
                }
            }
            if (textEl) {
                const focusRow = (overdue.length ? overdue : week)
                    .slice()
                    .sort(function (a, b) { return scheduleDays(a) - scheduleDays(b); })[0];
                if (focusRow) {
                    const days = scheduleDays(focusRow);
                    if (days < 0) {
                        textEl.textContent = focusRow.machine
                            + (focusRow.machineDetail ? ' (' + focusRow.machineDetail + ')' : '')
                            + ' ' + focusRow.plan + ' PM is '
                            + Math.abs(days) + ' days overdue (' + focusRow.priority + '). Raise requests now to stay compliant.';
                    } else {
                        textEl.textContent = focusRow.machine + ' ' + focusRow.plan
                            + ' is due in ' + days + ' day' + (days === 1 ? '' : 's') + ' (' + focusRow.priority + ').';
                    }
                }
            }
        }
    }
    const pageSize = parseIntOr0(page.schedulePageSize) || 10;
    let pageNum = parseIntOr0(page.schedulePage) || 1;
    const totalPages = Math.max(1, Math.ceil(visible.length / pageSize));
    if (pageNum > totalPages) pageNum = totalPages;
    if (pageNum < 1) pageNum = 1;
    page.schedulePage = pageNum;
    const sliceStart = (pageNum - 1) * pageSize;
    const pageRows = visible.slice(sliceStart, sliceStart + pageSize);
    body.innerHTML = pageRows.length
        ? pageRows.map(function (row) { return upcomingScheduleRowHtml(row, rows); }).join('')
        : '<tr class="mr-schedule-empty"><td colspan="8">' + (page.scheduleLocateBusy ? 'Loading schedules…' : 'No schedules in this window. Adjust filters or change the window.') + '</td></tr>';
    updateUpcomingPaginator(visible.length, pageNum, pageSize);
    const scrollHost = document.getElementById('mrScheduleTableScroll')
        || document.querySelector('#panelSchedule .mr-schedule-table-scroll');
    if (scrollHost) scrollHost.scrollTop = 0;
    refreshUpcomingScheduleColumnResize();
}

function spareText(item, names) {
    if (!item) return '';
    for (let i = 0; i < names.length; i++) {
        if (item[names[i]] != null && String(item[names[i]]).trim() !== '') return String(item[names[i]]).trim();
    }
    return '';
}

function spareKey(item) {
    return spareText(item, ['Code', 'code', 'ItemMaster_Code', 'ItemCode', 'itemCode', 'Item Name', 'ItemName']);
}

function spareCode(item) {
    return spareText(item, ['ItemCode', 'itemCode', 'Item Code', 'ITEMCODE', 'Item_Code']);
}

function spareName(item) {
    return spareText(item, ['ItemName', 'itemName', 'Desp', 'DESP', 'Description', 'Item Name', 'Name']);
}

function spareUnitLabel(item) {
    return spareText(item, ['UOM', 'Uom', 'Unit', 'unit', 'UOMDesp', 'UOMMasterName', 'UOMName']);
}

function spareUomMasterCode(item) {
    return spareText(item, ['UOMMaster_Code', 'uomMaster_Code', 'UOM_Code', 'uom_Code', 'UOMMasterCode']);
}

function buildUomMasterNameMap(uomList) {
    const map = {};
    asList(uomList).forEach(function (row) {
        const code = parseIntOr0(scheduleField(row, ['Code', 'code', 'UOMMaster_Code', 'uomMaster_Code']));
        const name = scheduleField(row, ['Desp', 'DESP', 'UOM', 'Uom', 'Unit', 'Name', 'Value']);
        if (code > 0 && name != null && String(name).trim() !== '') {
            map[code] = String(name).trim();
            map[String(code)] = String(name).trim();
        }
    });
    return map;
}

function itemMasterUomSnapshot(row) {
    const uomCodeRaw = scheduleField(row, ['UOMMaster_Code', 'uomMaster_Code', 'UOM_Code', 'uom_Code']);
    const uomCode = uomCodeRaw != null && String(uomCodeRaw).trim() !== '' ? String(uomCodeRaw).trim() : '';
    const uomText = spareUnitLabel(row);
    return { uomMaster_Code: uomCode, uomText: uomText };
}

function mergeUomOntoItem(item, snap) {
    if (!snap || (!snap.uomMaster_Code && !snap.uomText)) return item;
    const merged = Object.assign({}, item);
    if (snap.uomMaster_Code) {
        merged.UOMMaster_Code = snap.uomMaster_Code;
        merged.uomMaster_Code = snap.uomMaster_Code;
    }
    if (snap.uomText) {
        merged.UOM = snap.uomText;
        merged.Unit = snap.uomText;
    }
    return merged;
}

/** Maintenance schedule item list often omits UOM; merge from ItemMaster + UOMMaster tables. */
function enrichSpareItemsWithItemMasterUom(baseItems, itemMasterRows, uomList) {
    page.uomByCode = buildUomMasterNameMap(uomList);
    function resolveSnapText(snap) {
        if (!snap) return snap;
        if (snap.uomMaster_Code && !snap.uomText && page.uomByCode[snap.uomMaster_Code]) {
            return { uomMaster_Code: snap.uomMaster_Code, uomText: page.uomByCode[snap.uomMaster_Code] };
        }
        return snap;
    }
    const list = asList(baseItems);
    if (!list.length) {
        return asList(itemMasterRows).map(function (row) {
            return mergeUomOntoItem(row, resolveSnapText(itemMasterUomSnapshot(row)));
        });
    }
    const byMasterCode = {};
    const byItemCode = {};
    asList(itemMasterRows).forEach(function (row) {
        const snap = itemMasterUomSnapshot(row);
        const masterCode = parseIntOr0(scheduleField(row, ['Code', 'code', 'ItemMaster_Code', 'itemMaster_Code']));
        const itemCode = spareCode(row);
        if (masterCode > 0) {
            byMasterCode[masterCode] = snap;
            byMasterCode[String(masterCode)] = snap;
        }
        if (itemCode) byItemCode[itemCode.toLowerCase()] = snap;
    });
    return list.map(function (item) {
        let snap = itemMasterUomSnapshot(item);
        const masterCode = parseIntOr0(scheduleField(item, ['Code', 'code', 'ItemMaster_Code', 'itemMaster_Code']));
        const itemCode = (spareCode(item) || '').toLowerCase();
        const fromMaster = (masterCode && byMasterCode[masterCode]) || (masterCode && byMasterCode[String(masterCode)])
            || (itemCode && byItemCode[itemCode]);
        if (fromMaster) {
            snap = {
                uomMaster_Code: fromMaster.uomMaster_Code || snap.uomMaster_Code,
                uomText: fromMaster.uomText || snap.uomText
            };
        }
        return mergeUomOntoItem(item, resolveSnapText(snap));
    });
}

const SPARE_OBJECT_LIST_COLUMNS = [
    { field: 'Item Code', header: 'Item Code', visible: true },
    { field: 'Item Name', header: 'Item Name', visible: true },
    { field: 'Unit', header: 'Unit', visible: true },
    { field: 'StockOnHand', header: 'Stock Qty', visible: true },
    { field: 'Code', visible: false },
    { field: 'UOMMaster_Code', visible: false },
    { field: 'QtyUsed', visible: false }
];

/** One modal only — ObjectList control uses global #objListTableBody; multiple modals leave the visible grid empty. */
const MR_ITEM_OBJECT_LIST_MODAL_ID = 'MaintenanceRequestItemObjectListModal';

const SENT_OUT_OBJECT_LIST_COLUMNS = [
    { field: 'Item Code', header: 'Item Code', visible: true },
    { field: 'Item Name', header: 'Item Name', visible: true },
    { field: 'Code', visible: false },
    { field: 'UOMMaster_Code', visible: false }
];

function findSpareItem(key) {
    return (page.items || []).find(function (item) { return spareKey(item) === String(key || ''); }) || null;
}

function spareAt(field) {
    const row = field.closest('tr');
    const index = row ? Number(row.dataset.index) : -1;
    return index >= 0 ? page.plannedSpares[index] : null;
}

function spareSelect(options, selected, placeholder) {
    const current = String(selected || '');
    return '<option value="">' + esc(placeholder) + '</option>' + options.map(function (item) {
        return '<option value="' + esc(item.value) + '"' + (String(item.value) === current ? ' selected' : '') + '>' + esc(item.text) + '</option>';
    }).join('');
}

function blankSpare() {
    return { itemKey: '', itemCode: '', itemName: '', plannedQty: '', action: '' };
}

function spareListOpen(value) {
    const raw = String(value == null ? '' : value).trim();
    const useContains = raw.indexOf('*') >= 0;
    const cleaned = raw.replace(/\*/g, '').trim();
    const browse = cleaned === '' || cleaned === '.' || cleaned === '..';
    return { matchType: useContains ? 'contains' : 'startswith', searchValue: browse ? '.' : cleaned };
}

function spareItemMasterCode(item, key) {
    return resolveItemMasterCode(item, key);
}

function resolveItemMasterCode(item, key) {
    const fromItem = parseIntOr0(spareText(item, ['Code', 'code', 'ItemMaster_Code', 'itemMaster_Code']));
    if (fromItem > 0) return fromItem;
    const fromKey = parseIntOr0(key);
    if (fromKey > 0) return fromKey;
    const itemCode = spareCode(item);
    if (!itemCode) return 0;
    const sources = [].concat(page.itemMasterStockSource || [], page.items || []);
    const hit = sources.find(function (row) {
        return spareCode(row).toLowerCase() === itemCode.toLowerCase();
    });
    return hit ? parseIntOr0(scheduleField(hit, ['Code', 'code', 'ItemMaster_Code', 'itemMaster_Code'])) : 0;
}

function resolveClosureGodownCode(storeValue) {
    const raw = String(storeValue || '').trim();
    if (!raw) return '';
    if (/^\d+$/.test(raw)) return raw;
    const opts = closureStoreSelectOptions();
    let i = 0;
    for (i = 0; i < opts.length; i += 1) {
        const opt = opts[i];
        if (String(opt.value) === raw || String(opt.text) === raw) {
            return String(opt.value);
        }
    }
    return raw;
}

function spareStockQtyForItemMaster(masterCode, itemCode) {
    const k = masterCode > 0 ? String(masterCode) : '';
    const stockMap = page.spareStockByItemKey || {};
    const qtyMap = page.spareQtyUsedByItemKey || {};
    const codeMap = page.spareStockByItemCode || {};
    const codeKey = itemCode ? String(itemCode).toLowerCase() : '';
    let stockOnHand = '';
    if (k && stockMap[k] != null && stockMap[k] !== '') stockOnHand = String(stockMap[k]);
    else if (codeKey && codeMap[codeKey] != null && codeMap[codeKey] !== '') stockOnHand = String(codeMap[codeKey]);
    return {
        stockOnHand: stockOnHand,
        qtyUsed: k && qtyMap[k] != null ? String(qtyMap[k]) : ''
    };
}

function mergeStockQtyMapsFromStockRows(rows) {
    const stockMap = Object.assign({}, page.spareStockByItemKey || {});
    const qtyMap = Object.assign({}, page.spareQtyUsedByItemKey || {});
    const codeMap = Object.assign({}, page.spareStockByItemCode || {});
    asList(rows).forEach(function (row) {
        const im = parseIntOr0(scheduleField(row, ['ItemMaster_Code', 'itemMaster_Code', 'Code', 'code']));
        const itemCode = spareCode(row) || spareText(row, ['Item Code', 'ItemCode', 'itemCode']);
        const stock = scheduleField(row, [
            'StockQty', 'stockQty', 'Stock Qty', 'STOCKQTY',
            'StockOnHand', 'stockOnHand', 'StockInStore', 'stockInStore', 'Stock In Store',
            'ClosingStock', 'closingStock', 'CurrentStock', 'currentStock',
            'AvailableQty', 'availableQty', 'AvailableStock', 'availableStock',
            'BalanceQty', 'balanceQty', 'BalQty', 'balQty', 'QtyInStock', 'qtyInStock',
            'Stock', 'stock'
        ]);
        const qty = scheduleField(row, ['QtyUsed', 'qtyUsed']);
        if (im > 0 && stock != null && stock !== '') stockMap[String(im)] = String(stock);
        if (itemCode && stock != null && stock !== '') codeMap[String(itemCode).toLowerCase()] = String(stock);
        if (im > 0 && qty != null && qty !== '') qtyMap[String(im)] = String(qty);
    });
    page.spareStockByItemKey = stockMap;
    page.spareStockByItemCode = codeMap;
    page.spareQtyUsedByItemKey = qtyMap;
}

function rebuildSpareQtyUsedByItemKey() {
    page.spareQtyUsedByItemKey = page.spareQtyUsedByItemKey || {};
    (page.requestItemListDetails || []).forEach(function (row) {
        const im = parseIntOr0(scheduleField(row, ['ItemMaster_Code', 'itemMaster_Code']));
        const qty = parseIntOr0(scheduleField(row, ['QtyUsed', 'qtyUsed']));
        const disposition = String(scheduleField(row, ['Disposition', 'disposition']) || '').trim();
        const gatePass = String(scheduleField(row, ['GatePassDcNo', 'gatePassDcNo']) || '').trim();
        const serialTag = parseIntOr0(scheduleField(row, ['SeriaTagNo', 'seriaTagNo']));
        if (im <= 0 || qty <= 0) return;
        if (disposition || gatePass || serialTag > 0) return;
        page.spareQtyUsedByItemKey[String(im)] = String(qty);
    });
}

function rebuildSpareStockFromItemMasterRows(itemMasterRows) {
    mergeStockQtyMapsFromStockRows(itemMasterRows);
}

function applyClosureStockQtyFallbacks() {
    if (page.itemMasterStockSource && page.itemMasterStockSource.length) {
        mergeStockQtyMapsFromStockRows(page.itemMasterStockSource);
    }
    rebuildSpareQtyUsedByItemKey();
}

function loadClosureItemStockLookup(masterCode, godownValue) {
    const godownCode = resolveClosureGodownCode(godownValue);
    const cacheKey = String(masterCode || 0) + '|' + godownCode + '|' + String(godownValue || '').trim();
    if (page.spareStockQtyCacheKey === cacheKey) {
        return Promise.resolve();
    }
    function normalizeApiListResponse(response) {
        const list = asList(response);
        if (list.length) return list;
        if (response && typeof response === 'object' && !Array.isArray(response)) {
            const values = Object.keys(response).map(function (key) { return response[key]; }).filter(function (row) {
                return row && typeof row === 'object' && !Array.isArray(row);
            });
            if (values.length) return values;
        }
        return [];
    }

    function fetchStock(godownParam) {
        return MaintenanceRequestService.GetClosureItemStock(masterCode, godownParam).then(function (response) {
            return normalizeApiListResponse(response);
        }).catch(function () {
            return [];
        });
    }
    return fetchStock(godownCode).then(function (rows) {
        function finishStockRows(rows) {
            if (rows.length) {
                mergeStockQtyMapsFromStockRows(rows);
                return absorbRowsIntoSpareItemCache(rows).then(function () { return rows; });
            }
            return Promise.resolve(rows);
        }
        if (rows.length) {
            return finishStockRows(rows);
        }
        return fetchStock('').then(function (allRows) {
            return finishStockRows(allRows);
        });

    }).then(function () {
        applyClosureStockQtyFallbacks();
        page.spareStockQtyCacheKey = cacheKey;
    });
}

let maintenanceSpareUomPromise = null;
let plannedSparePickListPromise = null;

function loadMaintenanceSpareUomLookup() {
    if (maintenanceSpareUomPromise) return maintenanceSpareUomPromise;
    maintenanceSpareUomPromise = UOMMasterService.GetUOMMasterList().then(function (response) {
        page.uomByCode = buildUomMasterNameMap(response);
    }).catch(function () {
        page.uomByCode = page.uomByCode || {};
    });
    return maintenanceSpareUomPromise;
}

function rebuildSpareItemDatalist() {
    const list = document.getElementById('mrItemList');
    if (!list) return;
    const items = page.items || [];
    if (items.length > 200) {
        list.innerHTML = '';
        return;
    }
    list.innerHTML = items.map(function (item) {
        const name = item.ItemName || item.itemName || item.Desp || '';
        const code = item.ItemCode || item.itemCode || item['Item Code'] || '';
        return (code ? '<option value="' + esc(code) + '"></option>' : '')
            + (name ? '<option value="' + esc(name) + '"></option>' : '');
    }).join('');
}

function absorbRowsIntoSpareItemCache(rows) {
    const list = asList(rows);
    if (!list.length) return Promise.resolve();
    return loadMaintenanceSpareUomLookup().then(function () {
        page.items = enrichSpareItemsWithItemMasterUom(page.items || [], list, page.uomByCode);
        mergeStockQtyMapsFromStockRows(list);
        page.itemMasterStockSource = list.concat(page.itemMasterStockSource || []);
        rebuildSpareQtyUsedByItemKey();
        rebuildSpareItemDatalist();
    });
}

function buildMaintenanceItemObjectListRows(sourceRows) {
    const rows = normalizeMaintenanceRequestItemMasterRows(sourceRows);
    const built = rows.map(function (item) {
        const code = spareCode(item);
        const name = spareName(item);
        if (!code && !name) return null;
        const masterCode = parseIntOr0(scheduleField(item, ['Code', 'code', 'ItemMaster_Code', 'itemMaster_Code']));
        const uomCode = spareUomMasterCode(item);
        const unit = spareUnitLabel(item)
            || (uomCode && page.uomByCode && (page.uomByCode[uomCode] || page.uomByCode[parseIntOr0(uomCode)]))
            || '';
        const stockQty = spareStockQtyForItemMaster(masterCode, code);
        return {
            'Item Code': code,
            'Item Name': name,
            Unit: unit,
            StockOnHand: spareStockFromRecord(item) || stockQty.stockOnHand || '0',
            QtyUsed: stockQty.qtyUsed || '0',
            UOMMaster_Code: uomCode,
            Code: masterCode > 0 ? masterCode : spareKey(item) || code || name
        };
    }).filter(function (row) {
        return row && (row['Item Code'] || row['Item Name']);
    });
    page.mrItemObjectListRows = built;
    return built;
}

function maintenanceItemObjectListRows() {
    if (page.mrItemObjectListRows && page.mrItemObjectListRows.length) {
        return page.mrItemObjectListRows;
    }
    if (page.itemMasterStockSource && page.itemMasterStockSource.length) {
        return buildMaintenanceItemObjectListRows(page.itemMasterStockSource);
    }
    return spareObjectRows();
}

function normalizeMaintenanceRequestItemMasterRows(response) {
    return asList(response).map(function (row) {
        if (!row || typeof row !== 'object') return row;
        const copy = Object.assign({}, row);
        const itemCode = scheduleField(row, ['ItemCode', 'itemCode', 'Item Code', 'ITEMCODE', 'Item_Code', 'item_Code']);
        const itemName = scheduleField(row, ['ItemName', 'itemName', 'Item Name', 'Desp', 'DESP', 'Description', 'Name']);
        if (itemCode && !copy['Item Code']) copy['Item Code'] = itemCode;
        if (itemName && !copy['Item Name']) copy['Item Name'] = itemName;
        if (itemCode && !copy.ItemCode) copy.ItemCode = itemCode;
        if (itemName && !copy.ItemName) copy.ItemName = itemName;
        return copy;
    });
}

/** Object-list item source: MaintenanceRequest/GetItemMasterList (loaded on demand, not on page init). */
function loadMaintenanceRequestItemMasterPickList(forceReload) {
    if (forceReload) {
        plannedSparePickListPromise = null;
        page.mrItemObjectListRows = [];
    }
    if (!forceReload && plannedSparePickListPromise) {
        return plannedSparePickListPromise.then(function () { return maintenanceItemObjectListRows(); });
    }
    plannedSparePickListPromise = Promise.all([
        loadMaintenanceSpareUomLookup(),
        MaintenanceRequestService.GetItemMasterList()
    ]).then(function (results) {
        const response = results[1];
        const rows = normalizeMaintenanceRequestItemMasterRows(response);
        if (!rows.length) {
            page.mrItemObjectListRows = [];
            return [];
        }
        page.items = enrichSpareItemsWithItemMasterUom([], rows, page.uomByCode);
        page.itemMasterByCode = {};
        for (let i = 0; i < page.items.length; i++) {
            const it = page.items[i];
            if (!it || typeof it !== 'object') continue;
            const mc = parseIntOr0(it.ItemMaster_Code != null ? it.ItemMaster_Code : (it.itemMaster_Code != null ? it.itemMaster_Code : (it.Code != null ? it.Code : it.code)));
            if (mc > 0 && !page.itemMasterByCode[mc]) page.itemMasterByCode[mc] = it;
        }
        mergeStockQtyMapsFromStockRows(rows);
        page.itemMasterStockSource = rows.slice();
        page.mrItemObjectListRows = [];
        rebuildSpareQtyUsedByItemKey();
        rebuildSpareItemDatalist();
        return page.items;
    }).catch(function () {
        plannedSparePickListPromise = null;
        page.mrItemObjectListRows = [];
        return [];
    });
    return plannedSparePickListPromise;
}

function openMaintenanceItemObjectListModal(config) {
    const cfg = config || {};
    const open = spareListOpen(cfg.searchText || '..');
    const browseAll = open.searchValue === '.';
    initializeObjectlistControl({
        ModalId: MR_ITEM_OBJECT_LIST_MODAL_ID,
        searchvalue: browseAll ? '.' : open.searchValue,
        MatchType: browseAll ? 'contains' : open.matchType,
        MultiSelect: !!cfg.multiSelect,
        ClientOrderProjectData: cfg.list || [],
        CallBackFunctionName_btnDone: cfg.callback || '',
        DefaultColumnfilter: cfg.defaultColumn || 'Item Code',
        ModalTitle: cfg.title || 'Select Item',
        Columns: SPARE_OBJECT_LIST_COLUMNS
    });
}

function spareObjectRows() {
    return (page.items || []).map(function (item) {
        const code = spareCode(item);
        const name = spareName(item);
        const key = spareKey(item) || code || name;
        if (!key) return null;
        const masterCode = resolveItemMasterCode(item, key);
        const uomCode = spareUomMasterCode(item);
        const unit = spareUnitLabel(item)
            || (uomCode && page.uomByCode && (page.uomByCode[uomCode] || page.uomByCode[parseIntOr0(uomCode)]))
            || '';
        const stockQty = spareStockQtyForItemMaster(masterCode, code);
        const stockFromItem = spareStockFromRecord(item);
        let stockOnHand = stockFromItem || stockQty.stockOnHand;
        if (stockOnHand === '' && masterCode > 0 && page.spareStockByItemKey && page.spareStockByItemKey[String(masterCode)] != null) {
            stockOnHand = String(page.spareStockByItemKey[String(masterCode)]);
        }
        const qtyFromItem = spareText(item, ['QtyUsed', 'qtyUsed']);
        let qtyUsed = qtyFromItem || stockQty.qtyUsed;
        if (qtyUsed === '' && masterCode > 0) qtyUsed = '0';
        if (stockOnHand === '') stockOnHand = '0';
        return {
            'Item Code': code,
            'Item Name': name,
            Unit: unit,
            StockOnHand: stockOnHand,
            QtyUsed: qtyUsed,
            UOMMaster_Code: uomCode,
            Code: masterCode > 0 ? masterCode : key
        };
    }).filter(function (row) {
        return row['Item Code'] || row['Item Name'] || row.Code;
    });
}

function spareStockFromRecord(record) {
    if (!record) return '';
    const v = scheduleField(record, [
        'StockQty', 'stockQty', 'Stock Qty', 'STOCKQTY',
        'StockOnHand', 'stockOnHand', 'StockInStore', 'stockInStore', 'Stock In Store',
        'ClosingStock', 'closingStock', 'CurrentStock', 'currentStock',
        'AvailableQty', 'availableQty', 'AvailableStock', 'availableStock',
        'BalanceQty', 'balanceQty', 'BalQty', 'balQty', 'QtyInStock', 'qtyInStock',
        'Stock', 'stock'
    ]);
    return v != null && v !== '' ? String(v) : '';
}

function spareStoreValuationRate(record) {
    if (!record) return '';
    const raw = scheduleField(record, [
        'StoreValuation', 'storeValuation', 'StoreValuationRate', 'storeValuationRate',
        'ValuationRate', 'valuationRate', 'Valuation', 'valuation',
        'Rates', 'rates', 'Rate', 'rate', 'StandardRate', 'standardRate',
        'LastPurchaseRate', 'lastPurchaseRate', 'UnitCost', 'unitCost',
        'Cost', 'cost', 'MRP', 'mrp', 'AvgRate', 'avgRate', 'PurchaseRate', 'purchaseRate'
    ]);
    if (raw == null || raw === '') return '';
    const n = Number(raw);
    if (!isFinite(n) || n <= 0) return '';
    const rounded = Math.round(n * 100) / 100;
    return String(rounded);
}

function costRateIsEmpty(rate) {
    const s = String(rate ?? '').trim();
    if (s === '') return true;
    const n = Number(s.replace(/[^\d.]/g, ''));
    return isFinite(n) && n === 0;
}

function costRateForInput(rate) {
    return costRateIsEmpty(rate) ? '' : String(rate).trim();
}

function costRateFromPersisted(rate) {
    if (rate == null || String(rate).trim() === '') return '';
    if (costRateIsEmpty(rate)) return '';
    return String(rate).trim();
}

function applyDefaultCostRateFromMaster(row, masterOrSource) {
    if (!row || String(row.rate || '').trim() !== '') return;
    let rate = spareStoreValuationRate(masterOrSource);
    if (!rate && row.itemKey) rate = spareStoreValuationRate(findSpareItem(row.itemKey));
    if (!rate && row.itemCode) {
        const hit = (page.items || []).find(function (item) {
            return spareCode(item).toLowerCase() === String(row.itemCode).trim().toLowerCase();
        });
        if (hit) rate = spareStoreValuationRate(hit);
    }
    if (!rate && page.itemMasterStockSource && page.itemMasterStockSource.length) {
        const hit = page.itemMasterStockSource.find(function (item) {
            return spareCode(item).toLowerCase() === String(row.itemCode || '').trim().toLowerCase();
        });
        if (hit) rate = spareStoreValuationRate(hit);
    }
    if (rate && !costRateIsEmpty(rate)) row.rate = rate;
}

function spareUnitFromPick(picked, master) {
    const unit = spareText(picked, ['Unit', 'UOM', 'Uom']) || spareUnitLabel(picked)
        || spareUnitLabel(master) || spareText(master, ['Unit', 'UOM', 'Uom']);
    const uomCode = spareText(picked, ['UOMMaster_Code', 'uomMaster_Code'])
        || spareUomMasterCode(picked) || spareUomMasterCode(master);
    let unitText = unit;
    if (!unitText && uomCode && page.uomByCode) {
        unitText = page.uomByCode[uomCode] || page.uomByCode[parseIntOr0(uomCode)] || '';
    }
    return { unit: unitText, uomMaster_Code: uomCode };
}

function focusSpareField(index, selector) {
    const field = document.querySelector('#tblSparesBody tr[data-index="' + index + '"] ' + selector);
    if (!field) return;
    field.focus();
    if (field.select) {
        try { field.select(); } catch (error) { /* ignore */ }
    }
}

function applySpareItem(row, item) {
    if (!row || !item) return;
    const key = String(item.Code != null && String(item.Code) !== '' ? item.Code : spareKey(item));
    const master = findSpareItem(key) || item;
    row.itemKey = key;
    row.itemName = item['Item Name'] || spareName(master);
    row.itemCode = item['Item Code'] || spareCode(master) || row.itemName;
}

function openSpareItemObjectList(index, value, list) {
    page.spareLookupIndex = index;
    const open = spareListOpen(value);
    initializeObjectlistControl({
        ModalId: MR_ITEM_OBJECT_LIST_MODAL_ID,
        searchvalue: open.searchValue,
        MatchType: open.matchType,
        MultiSelect: index === page.plannedSpares.length - 1,
        ClientOrderProjectData: list,
        CallBackFunctionName_btnDone: 'onMaintenanceSpareItemSelected',
        DefaultColumnfilter: 'Item Code',
        ModalTitle: 'Select Item',
        Columns: SPARE_OBJECT_LIST_COLUMNS
    });
}

function showSpareItemList(index, value) {
    if (!String(value || '').trim()) {
        toastr.warning('Type .. and press Enter to open the item list.');
        return;
    }
    loadMaintenanceRequestItemMasterPickList().then(function (list) {
        if (!list.length) {
            toastr.warning('No item data available.');
            return;
        }
        openSpareItemObjectList(index, value, list);
    }).catch(function () {
        toastr.warning('No item data available.');
    });
}

const SPARES_TABLE_HEAD = ''
    + '<th class="col-no" data-bizsol-col="__row_no__">Sr no</th>'
    + '<th class="col-code" data-bizsol-col="item-code">Item Code</th>'
    + '<th class="col-name" data-bizsol-col="item-name">Item Name</th>'
    + '<th class="col-qty" data-bizsol-col="qty">Qty</th>'
    + '<th class="col-action" data-bizsol-col="action">Action</th>'
    + '<th class="col-del" data-bizsol-col="__bizsol_action__" aria-label="Remove row"></th>';

function ensurePlannedSparesTableExpand(table) {
    ensureClosureGridTableExpand(table);
}

function spareActionSelectHtml(selected) {
    const current = String(selected || '');
    let html = '<option value="">Select Action</option>';
    (page.actions || []).forEach(function (action) {
        const isSelected = current === String(action.value) || current === String(action.text);
        html += '<option value="' + esc(action.value) + '"' + (isSelected ? ' selected' : '') + '>' + esc(action.text) + '</option>';
    });
    return html;
}

function onSpareCodeEnter(input) {
    const spare = spareAt(input);
    const row = input.closest('tr');
    const index = row ? Number(row.dataset.index) : -1;
    if (!spare || index < 0) return;
    const raw = input.value.trim();
    if (!raw) {
        toastr.warning('Type .. and press Enter to open the item list.');
        return;
    }
    const selectedCode = spare.itemCode || '';
    if (spare.itemKey && raw.toLowerCase() === String(selectedCode).toLowerCase()) {
        focusSpareField(index, '.mr-spare-qty');
        return;
    }
    const browse = raw === '.' || raw === '..' || raw.indexOf('*') === 0;
    if (!browse) {
        const match = (page.items || []).find(function (item) {
            const code = spareCode(item);
            const name = spareName(item);
            return (code && code.toLowerCase() === raw.toLowerCase()) || (name && name.toLowerCase() === raw.toLowerCase());
        });
        if (match) {
            applySpareItem(spare, match);
            renderPlannedSpares();
            focusSpareField(index, '.mr-spare-qty');
            return;
        }
    }
    showSpareItemList(index, input.value);
}

function onSpareNameEnter(input) {
    const spare = spareAt(input);
    const row = input.closest('tr');
    const index = row ? Number(row.dataset.index) : -1;
    if (!spare || index < 0) return;
    const raw = input.value.trim();
    if (!raw) {
        focusSpareField(index, '.mr-spare-qty');
        return;
    }
    const selectedName = spare.itemName || '';
    if (spare.itemKey && raw.toLowerCase() === String(selectedName).toLowerCase()) {
        focusSpareField(index, '.mr-spare-qty');
        return;
    }
    const browse = raw === '.' || raw === '..' || raw.indexOf('*') === 0;
    if (!browse) {
        const match = (page.items || []).find(function (item) {
            const code = spareCode(item);
            const name = spareName(item);
            return (name && name.toLowerCase() === raw.toLowerCase()) || (code && code.toLowerCase() === raw.toLowerCase());
        });
        if (match) {
            applySpareItem(spare, match);
            renderPlannedSpares();
            focusSpareField(index, '.mr-spare-qty');
            return;
        }
    }
    showSpareItemList(index, input.value);
}

function onSpareQtyEnter(input) {
    const row = input.closest('tr');
    const index = row ? Number(row.dataset.index) : -1;
    if (index < 0) return;
    const spare = page.plannedSpares[index];
    if (spare) spare.plannedQty = input.value;
    const raw = input.value.trim();
    if (raw === '.' || raw === '..' || raw.indexOf('*') === 0) {
        showSpareItemList(index, input.value);
        return;
    }
    if (index < page.plannedSpares.length - 1) {
        focusSpareField(index + 1, '.mr-spare-code');
        return;
    }
    page.plannedSpares.push(blankSpare());
    renderPlannedSpares();
    focusSpareField(page.plannedSpares.length - 1, '.mr-spare-code');
}

window.onMaintenanceSpareItemSelected = function (response) {
    const start = page.spareLookupIndex;
    if (!response || !response.length || start < 0) return;
    page.spareLookupIndex = -1;
    response.forEach(function (item, offset) {
        let index = start;
        if (offset > 0) {
            page.plannedSpares.splice(start + offset, 0, blankSpare());
            index = start + offset;
        }
        applySpareItem(page.plannedSpares[index], item);
    });
    renderPlannedSpares();
    focusSpareField(start, '.mr-spare-qty');
};

function onPlannedSpareChange(event) {
    const field = event.target;
    const spare = spareAt(field);
    if (!spare) return;
    if (field.classList.contains('mr-spare-item')) {
        const match = findSpareItem(field.value);
        spare.itemKey = field.value;
        spare.itemCode = match ? spareCode(match) : '';
        spare.itemName = match ? spareName(match) : '';
        renderPlannedSpares();
        return;
    }
    if (field.classList.contains('mr-spare-action')) {
        spare.action = field.value;
        field.classList.toggle('is-placeholder', !field.value);
    }
}

function renderPlannedSpares() {
    const details = document.getElementById('mrSectionDetails');
    if (!details) return;
    if (!page.plannedSpares.length) {
        page.plannedSpares.push({ itemKey: '', itemCode: '', itemName: '', plannedQty: '', action: '' });
    }
    let block = document.getElementById('mrPlannedSpares');
    if (!block) {
        block = document.createElement('div');
        block.id = 'mrPlannedSpares';
        block.className = 'mr-planned';
        const assignment = details.querySelector('.mr-step');
        if (assignment) details.insertBefore(block, assignment);
        else details.appendChild(block);
    }
    if (!block.querySelector('#btnAddSpare')) {
        block.innerHTML = ''
            + '<div class="mr-planned-head"><div class="mr-kicker"><strong>PLANNED SPARES</strong><span>— expected items from the schedule</span></div></div>'
            + '<div class="mr-spare-wrap mr-planned-spares-wrap"><table id="tblSpares" class="mr-planned-spares-table fixed-width-table bizsol-col-expand">'
            + '<thead><tr>' + SPARES_TABLE_HEAD + '</tr></thead><tbody id="tblSparesBody"></tbody></table></div>'
            + '<div class="mr-planned-footer"><button type="button" class="mr-add-spare" id="btnAddSpare"><i class="fa-solid fa-plus"></i> Add Item</button></div>';
    }
    const table = document.getElementById('tblSpares');
    ensurePlannedSparesTableExpand(table);
    const head = document.querySelector('#tblSpares thead tr');
    if (head) head.innerHTML = SPARES_TABLE_HEAD;
    const body = document.getElementById('tblSparesBody');
    if (!body) return;
    body.innerHTML = page.plannedSpares.map(function (row, index) {
        return '<tr data-index="' + index + '">'
            + '<td class="col-no">' + (index + 1) + '</td>'
            + '<td class="col-code"><input type="text" class="mr-spare-field mr-spare-code" value="' + esc(row.itemCode) + '" placeholder="-- Select Item --" maxlength="40" autocomplete="off"></td>'
            + '<td class="col-name"><input type="text" class="mr-spare-field mr-spare-name" value="' + esc(row.itemName) + '" placeholder="-- Select Item --" maxlength="120" autocomplete="off"></td>'
            + '<td class="col-qty"><input type="number" class="mr-spare-field mr-spare-qty" inputmode="numeric" min="0" step="1" max="9999999999" autocomplete="off" value="' + esc(row.plannedQty) + '"></td>'
            + '<td class="col-action"><select class="mr-spare-field mr-spare-action">' + spareActionSelectHtml(row.action) + '</select></td>'
            + '<td class="col-del bizsol-action-cell"><button type="button" class="mr-spare-delete" title="Delete item" aria-label="Delete item"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M4 7h16M9 7V5h6v2M7 7l1 13h8l1-13M10 11v6M14 11v6"/></svg></button></td>'
            + '</tr>';
    }).join('');
    document.querySelectorAll('#tblSpares .mr-spare-action').forEach(function (select) {
        select.classList.toggle('is-placeholder', !select.value);
    });
    document.querySelectorAll('#tblSpares .mr-spare-qty').forEach(bindIntegerNumericInput);
    refreshPlannedSparesColumnResize();
}

function isBreakdownRequest() {
    const text = (selectedText('ddlRequestType') + ' ' + valueOf('ddlRequestType')).toLowerCase();
    if (!text.trim()) return false;
    if (text.indexOf('scheduled') !== -1 || text.indexOf('schedule') !== -1) return false;
    return text.indexOf('breakdown') !== -1;
}

function detailsReady() {
    return !!valueOf('ddlPeriod') || (isBreakdownRequest() && !!valueOf('ddlMachine'));
}

function showMachineSection() {
    const typeSelect = document.getElementById('ddlRequestType');
    const machineSection = document.getElementById('mrSectionMachine');
    if (!typeSelect || !machineSection) return;
    const option = typeSelect.options[typeSelect.selectedIndex];
    const text = option ? option.text.replace(/\s+/g, ' ').trim() : '';
    const open = typeSelect.selectedIndex > 0 && text !== '' && text.indexOf('Select request type') === -1;
    machineSection.classList.toggle('is-open', open);
    if (!open) {
        const machine = document.getElementById('ddlMachine');
        if (machine) {
            machine.value = '';
            markPlaceholder(machine);
        }
    }
    showPlanSection();
}

function showPlanSection() {
    const open = !!valueOf('ddlMachine');
    const breakdown = open && isBreakdownRequest();
    document.getElementById('mrSectionPlan').classList.toggle('is-open', open && !breakdown);
    const breakdownSection = document.getElementById('mrSectionBreakdown');
    if (breakdownSection) breakdownSection.classList.toggle('is-open', breakdown);
    const match = document.querySelector('#mrSectionDetails .mr-match');
    if (match) match.hidden = breakdown;
    applyMachineLocation();
    if (breakdown) {
        document.getElementById('mrSectionDetails').classList.add('is-open');
        applyLoggedInReportedBy();
        ensureTargetCompletionDateTime();
        hideSchedulePrefillBanner();
        return;
    }
    if (page.prefillFromSchedule && page.pendingScheduleRow) {
        resolveMaintenanceTypeForRow(page.pendingScheduleRow);
        return;
    }
    if (page.masterCode > 0 && page.maintenanceType && (page.maintenanceType.value || page.maintenanceType.text)) {
        if (page.pendingPeriodOccurrence) {
            applyPendingPeriodOccurrence();
        }
        showDetailSection();
        return;
    }
    chooseMaintenanceType('', '');
}

function renderPriorities(items) {
    const host = document.getElementById('mrPriority');
    if (!host) return;
    host.innerHTML = (items || []).map(function (item) {
        const selected = page.priority && (String(page.priority) === String(item.value) || String(page.priority) === String(item.text));
        return '<button type="button" class="mr-priority-btn' + (selected ? ' is-active' : '') + '" data-priority="' + esc(item.value) + '">' + esc(item.text) + '</button>';
    }).join('');
}

function renderMaintenanceTypes(types) {
    const host = document.getElementById('mrPlanTypes');
    const list = types && types.length ? types : FALLBACK_MAINTENANCE_TYPES;
    host.innerHTML = list.map(function (item) {
        return '<button type="button" class="mr-type-btn" data-value="' + esc(item.value) + '">' + esc(item.text) + '</button>';
    }).join('');
}

function chooseMaintenanceType(value, text) {
    page.maintenanceType = { value: value || '', text: text || '' };
    document.querySelectorAll('#mrPlanTypes .mr-type-btn').forEach(function (button) {
        button.classList.toggle('is-active', !!value && button.dataset.value === value);
    });
    document.getElementById('mrPlanTypes').classList.remove('is-invalid');
    const period = document.getElementById('ddlPeriod');
    const requestId = ++page.periodRequest;
    if (!value) {
        period.disabled = true;
        period.innerHTML = '<option value="">— choose type first —</option>';
        markPlaceholder(period);
        showDetailSection();
        return;
    }
    period.disabled = true;
    period.innerHTML = '<option value="">— select period —</option>';
    markPlaceholder(period);
    showDetailSection();
    loadPeriodDropdownForPlan(requestId);
}

function showDetailSection() {
    const period = selectedText('ddlPeriod');
    const open = !!valueOf('ddlPeriod');
    document.getElementById('mrSectionDetails').classList.toggle('is-open', open);
    if (!open) return;
    applyLoggedInReportedBy();
    const machineName = selectedText('ddlMachine');
    const typeName = page.maintenanceType.text || 'Plan';
    const shortName = machineName.split('·')[0].trim() || machineName;
    document.getElementById('mrMatchTitle').textContent = typeName + ' plan matched · ' + shortName;
    document.getElementById('mrMatchText').textContent = period + ' · checklist and planned spares for this period';
    applyMachineLocation();
    ensureTargetCompletionDateTime();
}

function getUserDetailsRow() {
    try {
        const details = JSON.parse(sessionStorage.getItem('UserDetails') || '[]');
        return Array.isArray(details) && details.length ? details[0] : null;
    } catch (e) {
        return null;
    }
}

function loggedInUserId() {
    const row = getUserDetailsRow();
    if (row) {
        const userId = String(row.UserID || row.UserId || row.userID || row.userId || '').trim();
        if (userId) return userId;
    }
    try {
        const auth = JSON.parse(sessionStorage.getItem('authKey') || '{}');
        return String(auth.UserID || auth.UserId || auth.UserMaster_Code || '').trim();
    } catch (e) {
        return '';
    }
}

function loggedInUserMasterCode() {
    try {
        const auth = JSON.parse(sessionStorage.getItem('authKey') || '{}');
        if (auth.UserMaster_Code) return parseIntOr0(auth.UserMaster_Code);
    } catch (e) { /* ignore */ }
    const row = getUserDetailsRow();
    return parseIntOr0(row && (row.Code || row.UserMaster_Code || row.code));
}

function applyLoggedInReportedBy() {
    const input = document.getElementById('txtReportedBy');
    if (!input) return;
    const userId = loggedInUserId();
    if (!userId) return;
    if (!input.value.trim()) input.value = userId;
    input.readOnly = true;
    input.classList.remove('is-invalid');
}

function scheduleLoggedInReportedByRetry() {
    let attempts = 0;
    const timer = setInterval(function () {
        applyLoggedInReportedBy();
        attempts += 1;
        const filled = !!valueOf('txtReportedBy').trim();
        if (filled || attempts >= 24) clearInterval(timer);
    }, 250);
}

function applyMachineLocation() {
    const input = document.getElementById('txtLocation');
    if (!input) return;
    input.value = machineLocation(selectedMachineRow());
}

function selectedMachineRow() {
    const code = valueOf('ddlMachine');
    const text = selectedText('ddlMachine').trim().toLowerCase();
    return page.machines.find(function (item) {
        const keys = [item.Code, item.code, item.MachineMaster_Code, item.MachineNo, item.machineNo, item.Desp, item.desp, item.MachineName, item.Name];
        return keys.some(function (value) {
            if (value == null || String(value).trim() === '') return false;
            const current = String(value).trim();
            return current === code || current.toLowerCase() === text;
        });
    }) || null;
}

function machineLocation(item) {
    if (!item || typeof item !== 'object') return '';
    const keys = Object.keys(item);
    const found = keys.find(function (key) {
        const name = key.replace(/[\s_]/g, '').toLowerCase();
        return name === 'location' || name === 'machinelocation' || name === 'locationname' || name === 'godownname' || name === 'loc';
    });
    return found && item[found] != null ? String(item[found]).trim() : '';
}

function ensureChecklistSelect() {
    if (document.getElementById('ddlChecklist')) return;
    const input = document.getElementById('txtChecklistAdd');
    if (!input) return;
    const chips = input.closest('.mr-chips');
    const field = chips ? chips.parentElement : input.parentElement;
    const select = document.createElement('select');
    select.id = 'ddlChecklist';
    select.className = 'mr-control is-placeholder';
    select.innerHTML = '<option value="">— Select checklist —</option>';
    if (chips) chips.before(select);
    input.remove();
    const hint = field ? field.querySelector('.mr-field-hint') : null;
    if (hint) hint.textContent = 'Select the checks to perform for this request.';
}

function addChecklistItem(value, text) {
    const name = String(text || value || '').trim();
    const code = String(value || name).trim();
    if (!name) return;
    if (page.checklist.some(function (item) {
        return String(item.value || item) === code || String(item.text || item) === name;
    })) return;
    page.checklist.push({ value: code, text: name });
    renderChecklist();
}

function renderChecklist() {
    const host = document.getElementById('mrChips');
    if (!host) return;
    host.innerHTML = page.checklist.map(function (item) {
        const name = item.text || item;
        const key = item.value || name;
        return '<span class="mr-chip">' + esc(name) + ' <button type="button" class="mr-chip-remove" data-item="' + esc(key) + '" aria-label="Remove">&times;</button></span>';
    }).join('');
    host.hidden = page.checklist.length === 0;
}

function formatDisplayDateTime(date) {
    if (!date || isNaN(date.getTime())) return '';
    return formatDisplayDate(date) + ' ' + String(date.getHours()).padStart(2, '0') + ':' + String(date.getMinutes()).padStart(2, '0');
}

function toNativeDateTimeValue(date) {
    if (!date || isNaN(date.getTime())) return '';
    return date.getFullYear() + '-'
        + String(date.getMonth() + 1).padStart(2, '0') + '-'
        + String(date.getDate()).padStart(2, '0') + 'T'
        + String(date.getHours()).padStart(2, '0') + ':'
        + String(date.getMinutes()).padStart(2, '0');
}

function syncNativeDateTimeToText(text, native) {
    if (!text || !native || !native.value) return;
    const d = new Date(native.value);
    if (isNaN(d.getTime())) return;
    text.value = formatDisplayDateTime(d);
}

function syncTextDateTimeToNative(text, native) {
    if (!text || !native) return;
    const raw = String(text.value || '').trim();
    if (!raw) {
        native.value = '';
        return;
    }
    const dt = parseAnyDateTime(raw);
    if (dt) native.value = toNativeDateTimeValue(dt);
}

function clearMrDateTimePair(textId, nativeId) {
    const text = document.getElementById(textId);
    const native = document.getElementById(nativeId);
    if (text) text.value = '';
    if (native) native.value = '';
}

function primeDateTimePickerFields(text, native, beforeOpen) {
    if (typeof beforeOpen === 'function') {
        beforeOpen(text, native);
    } else if (native && !String(native.value || '').trim() && text && !String(text.value || '').trim()) {
        const now = closureActualDateTimeNowRounded();
        native.value = toNativeDateTimeValue(now);
        syncNativeDateTimeToText(text, native);
    }
    if (!text || !native) return;
    if (beforeOpen && text.id === 'txtTargetOn') return;
    const hasText = String(text.value || '').trim();
    const hasNative = String(native.value || '').trim();
    if (!hasText && !hasNative) {
        const now = closureActualDateTimeNowRounded();
        native.value = toNativeDateTimeValue(now);
        syncNativeDateTimeToText(text, native);
        return;
    }
    if (hasText) syncTextDateTimeToNative(text, native);
    else if (hasNative) syncNativeDateTimeToText(text, native);
}

function openNativeDateTimePicker(native) {
    if (!native) return;
    if (typeof native.showPicker === 'function') {
        try { native.showPicker(); return; } catch (e) { /* fall through */ }
    }
    native.focus({ preventScroll: true });
    native.click();
}

let mrDateTimePickerOpenLock = 0;

function triggerMrDateTimePickerOpen(text, native, options) {
    options = options || {};
    const now = Date.now();
    if (now - mrDateTimePickerOpenLock < 350) return;
    mrDateTimePickerOpenLock = now;
    primeDateTimePickerFields(text, native, options.onBeforeOpenPicker);
    openNativeDateTimePicker(native);
}

function openNativeDatePicker(native) {
    if (!native) return;
    if (typeof native.showPicker === 'function') {
        try { native.showPicker(); return; } catch (e) { /* fall through */ }
    }
    native.focus();
    native.click();
}

function bindDateTimeField(textId, nativeId, options) {
    options = options || {};
    const text = document.getElementById(textId);
    const native = document.getElementById(nativeId);
    if (!text || !native) return;
    const wrap = text.closest('.mr-date');
    const fullPick = options.fullPick || (wrap && wrap.classList.contains('mr-date-fullpick'));
    if (wrap && !wrap.dataset.mrDateBound) {
        wrap.dataset.mrDateBound = '1';
        function openFromUserGesture(event) {
            if (event && event.button != null && event.button !== 0) return;
            if (event && event.cancelable) event.preventDefault();
            if (event) event.stopPropagation();
            triggerMrDateTimePickerOpen(text, native, options);
        }
        if (fullPick) {
            wrap.addEventListener('pointerdown', openFromUserGesture, true);
            wrap.addEventListener('mousedown', openFromUserGesture, true);
            native.addEventListener('click', openFromUserGesture);
            native.addEventListener('focus', function () {
                triggerMrDateTimePickerOpen(text, native, options);
            });
        } else {
            wrap.addEventListener('click', function (event) {
                if (event.target === native || event.target === text) return;
                triggerMrDateTimePickerOpen(text, native, options);
            });
        }
    }
    const dateCol = wrap && wrap.closest('.mr-datetime-col');
    if (dateCol && fullPick && !dateCol.dataset.mrDatetimeColBound) {
        dateCol.dataset.mrDatetimeColBound = '1';
        dateCol.addEventListener('click', function (event) {
            if (wrap.contains(event.target)) return;
            if (!event.target.closest('label')) return;
            event.preventDefault();
            triggerMrDateTimePickerOpen(text, native, options);
        });
    }
    if (fullPick && !text.readOnly) {
        text.readOnly = true;
    }
    let mrDateHoverTimer = null;
    function scheduleOpenDateTimePicker() {
        clearTimeout(mrDateHoverTimer);
        mrDateHoverTimer = setTimeout(function () {
            triggerMrDateTimePickerOpen(text, native, options);
        }, 60);
    }
    if (options.openOnMouseEnter && wrap) {
        wrap.addEventListener('mouseenter', scheduleOpenDateTimePicker);
        wrap.addEventListener('mouseleave', function () { clearTimeout(mrDateHoverTimer); });
    }
    native.addEventListener('change', function () {
        syncNativeDateTimeToText(text, native);
        text.classList.remove('is-invalid');
        paintDowntime();
    });
    native.addEventListener('input', function () {
        syncNativeDateTimeToText(text, native);
        text.classList.remove('is-invalid');
    });
    text.addEventListener('change', function () {
        syncTextDateTimeToNative(text, native);
        text.classList.remove('is-invalid');
        paintDowntime();
    });
    text.addEventListener('blur', function () {
        syncTextDateTimeToNative(text, native);
        if (textId === 'txtTargetOn') normalizeTargetCompletionText(text, native);
    });
    text.addEventListener('focus', function () {
        if (textId === 'txtTargetOn') ensureTargetCompletionDateTime();
        if (options.openOnFocus) scheduleOpenDateTimePicker();
    });
}

function normalizeTargetCompletionText(text, native) {
    if (!text) return;
    const raw = String(text.value || '').trim();
    if (!raw) return;
    const dt = parseAnyDateTime(raw);
    if (!dt) {
        text.classList.add('is-invalid');
        return;
    }
    text.classList.remove('is-invalid');
    if (native) native.value = toNativeDateTimeValue(dt);
    text.value = formatDisplayDateTime(dt);
}

function bindIntegerNumericInput(input) {
    if (!input || input.dataset.mrIntNumericBound) return;
    input.dataset.mrIntNumericBound = '1';
    input.addEventListener('keydown', function (event) {
        if (event.key === '.' || event.key === ',' || event.key === 'e' || event.key === 'E' || event.key === '-' || event.key === '+') {
            event.preventDefault();
        }
    });
    input.addEventListener('input', function () {
        const digits = String(input.value || '').replace(/\D/g, '');
        if (input.value !== digits) input.value = digits;
        input.classList.remove('is-invalid');
    });
    input.addEventListener('blur', function () {
        if (String(input.value || '').trim() === '') return;
        let n = parseIntOr0(input.value);
        const minAttr = input.getAttribute('min');
        if (minAttr != null && minAttr !== '') {
            const min = parseInt(minAttr, 10);
            if (isFinite(min) && n < min) n = min;
        }
        input.value = String(n);
    });
}

function bindIntegerHoursField(id) {
    bindIntegerNumericInput(document.getElementById(id));
}

function loadLookups() {
    MaintenanceRequestService.GetRequestTypeList().then(function (response) {
        const types = asOptions(asList(response), ['Desp', 'RequestType', 'Name', 'Type', 'text'], ['Code', 'value']);
        fillSelect('ddlRequestType', types.length ? types : FALLBACK_TYPES, '— Select request type —');
        showMachineSection();
    }).catch(function () {
        fillSelect('ddlRequestType', FALLBACK_TYPES, '— Select request type —');
        showMachineSection();
    });

    MaintenanceRequestService.GetNextRequestNo().then(function (response) {
        const number = readRequestNo(response);
        if (number) setRequestNo(number);
    }).catch(function () { });

    MaintenanceRequestService.GetMaintenanceTypeList().then(function (response) {
        const types = asOptions(asList(response), [
            'MaintenanceTypeName', 'MaintenanceCheckListName', 'Desp', 'DESP', 'Name', 'Type'
        ], ['Code', 'MaintenanceTypeMaster_Code']);
        renderMaintenanceTypes(types);
    }).catch(function () {
        renderMaintenanceTypes(FALLBACK_MAINTENANCE_TYPES);
    });

    MaintenanceRequestService.GetMachineMasterList().then(function (response) {
        page.machines = asList(response);
        const machines = page.machines.map(function (item) {
            const text = item.Desp || item.MachineNo || item.MachineName || item.Name || '';
            return text ? { value: String(item.Code != null ? item.Code : text), text: String(text) } : null;
        }).filter(Boolean);
        fillSelect('ddlMachine', machines, '— Select machine —');
        fillSelect('ddlReportMachine', machines, 'All Machines');
        fillSelect('ddlOpenMachine', [{ value: '', text: 'All machines' }].concat(machines), 'All machines');
    }).catch(function () { });

    MaintenanceRequestService.GetPriorityList().then(function (response) {
        const priorities = displayOptions(asList(response), [
            'PriorityName', 'Priority', 'Desp', 'DESP', 'Name', 'Value'
        ], ['Code', 'PriorityMaster_Code', 'Value']);
        page.prioritiesCache = priorities;
        renderPriorities(priorities);
    }).catch(function () {
        page.prioritiesCache = [];
        renderPriorities([]);
    });

    MaintenanceRequestService.GetChecktList().then(function (response) {
        const checks = displayOptions(asList(response), [
            'MaintenanceCheckListName', 'MaintenanceChecklistName', 'ChecklistName', 'CheckListName',
            'ChecktList', 'Desp', 'DESP', 'Name', 'Value'
        ], ['Code', 'MaintenanceCheckListMaster_Code', 'CheckListMaster_Code', 'Value']);
        fillSelect('ddlChecklist', checks, checks.length ? '— Select checklist —' : '— No checklist found —');
    }).catch(function () {
        fillSelect('ddlChecklist', [], '— No checklist found —');
    });

    MaintenanceRequestService.GetFailureCategoryList().then(function (response) {
        const categories = displayOptions(asList(response), [
            'FailureCategory', 'FailureCategoryName', 'Category', 'Desp', 'DESP', 'Name', 'Value'
        ], ['Code', 'FailureCategoryMaster_Code', 'FailureCategory', 'Desp', 'Value']);
        fillSelect('ddlFailureCategory', categories, categories.length ? '— Select category —' : '— No category found —');
    }).catch(function () {
        fillSelect('ddlFailureCategory', [], '— No category found —');
    });

    MaintenanceRequestService.GetRootCauseList().then(function (response) {
        const rootCauses = displayOptions(asList(response), [
            'ClosureRootCause', 'RootCause', 'rootCause', 'Desp', 'DESP', 'Name', 'Value'
        ], ['Code', 'ClosureRootCause', 'RootCause', 'Desp', 'Value']);
        const pending = valueOf('ddlRootCause');
        fillSelect('ddlRootCause', rootCauses, rootCauses.length ? '— Select root cause —' : '— No root cause found —');
        if (pending) setSelectFieldValue('ddlRootCause', pending);
    }).catch(function () {
        fillSelect('ddlRootCause', [], '— No root cause found —');
    });

    MaintenanceRequestService.GetDispositionList().then(function (response) {
        const dispositions = mapSentOutDispositionOptions(response);
        page.sentOutDispositionOptions = dispositions.length ? dispositions : null;
        if (page.tab === 'closure' || document.getElementById('tblSentOutBody')) {
            renderSentOutItems();
        }
    }).catch(function () {
        page.sentOutDispositionOptions = null;
        if (page.tab === 'closure' || document.getElementById('tblSentOutBody')) {
            renderSentOutItems();
        }
    });

    MaintenanceRequestService.GetProductionLineStoppedList().then(function (response) {
        const lines = displayOptions(asList(response), [
            'ProductionLineStopped', 'LineStopped', 'Desp', 'DESP', 'Name', 'Value'
        ], ['Code', 'ProductionLineStoppedMaster_Code', 'ProductionLineStopped', 'Desp', 'Value']);
        fillSelect('ddlLineStopped', lines, lines.length ? '— Select —' : '— No line status found —');
    }).catch(function () {
        fillSelect('ddlLineStopped', [], '— No line status found —');
    });

    MaintenanceRequestService.GetSeverityList().then(function (response) {
        const severities = displayOptions(asList(response), [
            'Severity', 'SeverityName', 'Desp', 'DESP', 'Name', 'Value'
        ], ['Code', 'SeverityMaster_Code', 'Severity', 'Desp', 'Value']);
        fillSelect('ddlSeverity', severities, severities.length ? '— Select severity —' : '— No severity found —');
    }).catch(function () {
        fillSelect('ddlSeverity', [], '— No severity found —');
    });

    MaintenanceRequestService.GetMachineStatusList().then(function (response) {
        const statuses = displayOptions(asList(response), [
            'MachineStatus', 'StatusName', 'Status', 'Desp', 'DESP', 'Name', 'Value'
        ], ['Code', 'MachineStatusMaster_Code', 'MachineStatus', 'Status', 'Desp', 'Value']);
        fillSelect('ddlMachineStatus', statuses, statuses.length ? '— Select status —' : '— No status found —');
    }).catch(function () {
        fillSelect('ddlMachineStatus', [], '— No status found —');
    });

    MaintenanceRequestService.GetDepartmentList().then(function (response) {
        const departments = asOptions(asList(response), [
            'DepartmentName', 'Department', 'Desp', 'DESP', 'Name'
        ], ['Code', 'DepartmentMaster_Code']);
        fillSelect('ddlDetailDepartment', departments, '— Select department —');
    }).catch(function () { });

    MaintenanceRequestService.GetPeriodOccurrenceList().then(function (response) {
        const departments = asOptions(asList(response), ['Desp', 'RequestType', 'Name', 'Type', 'text'], ['Code', 'value'])
        fillSelect('ddlPeriod', departments, '— Select Period —');
    }).catch(function () { });

    MaintenanceRequestService.GetAssignEmployeeList().then(function (response) {
        const list = asList(response);
        page.assignEmployees = list;
        page.assignEmployeeByCode = {};
        list.forEach(function (item) {
            const code = parseIntOr0(scheduleField(item, [
                'Code', 'code', 'EmployeeMaster_Code', 'employeeMaster_Code', 'UserMaster_Code', 'userMaster_Code'
            ]));
            const text = scheduleField(item, ['EmployeeName', 'Name', 'Desp', 'DESP', 'UserName', 'PersonName']);
            if (code > 0 && text) page.assignEmployeeByCode[code] = String(text).trim();
        });
        const people = list.map(function (item) {
            const text = item.EmployeeName || item.Name || item.Desp || item.UserName || '';
            return text ? { value: String(item.Code != null ? item.Code : text), text: String(text) } : null;
        }).filter(Boolean);
        fillSelect('ddlAssignTo', people, '— Select person —');
        remapOpenRequestAssignments();
    }).catch(function () { });

    MaintenanceRequestService.GetEmployeeTechnicianList().then(function (response) {
        const list = asList(response);
        page.technicianEmployees = list;
        page.technicianEmployeeByCode = {};
        list.forEach(function (item) {
            const code = parseIntOr0(scheduleField(item, [
                'Code', 'code', 'EmployeeMaster_Code', 'employeeMaster_Code', 'UserMaster_Code', 'userMaster_Code'
            ]));
            const text = scheduleField(item, ['EmployeeName', 'Name', 'Desp', 'DESP', 'UserName', 'PersonName']);
            if (code > 0 && text) page.technicianEmployeeByCode[code] = String(text).trim();
        });
        const people = employeeSelectOptions(list);
        fillSelect('ddlTechnician', people, '— Select technician —');
        fillSelect('ddlSupervisor', people, '— Select supervisor —');
        if (page.tab === 'costing' && page.loadedMaster) {
            applyCostingClosureSummaryFromMaster(page.loadedMaster);
        }
    }).catch(function () {
        fillSelect('ddlTechnician', [], '— No technicians found —');
        fillSelect('ddlSupervisor', [], '— No supervisors found —');
    });

    loadMaintenanceSpareUomLookup().catch(function () { });

    MaintenanceRequestService.GetActionMasterList().then(function (response) {
        page.actions = mapMaintenanceActionMasterResponse(response);
        renderPlannedSpares();
        rerenderClosureGridsFromRequestDetails();
    }).catch(function () { });

    MaintenanceRequestService.GetStoreList().then(function (response) {
        page.closureStores = mapClosureStoreOptions(response);
        renderClosureItems();
    }).catch(function () {
        page.closureStores = [];
        renderClosureItems();
    });

    MaintenanceRequestService.GetVendorList().then(function (response) {
        page.sentOutVendors = mapSentOutVendorOptions(response);
        renderSentOutItems();
    }).catch(function () {
        page.sentOutVendors = [];
        renderSentOutItems();
    });

    MaintenanceRequestService.GetGlAccountList().then(function (response) {
        page.glExpenseAccounts = mapGlAccountOptions(response);
        renderGlAccountSelect(preservedGlAccountSelection());
    }).catch(function () {
        page.glExpenseAccounts = [];
        renderGlAccountSelect(preservedGlAccountSelection());
    });

    MaintenanceRequestService.GetApprovedByList().then(function (response) {
        page.approvedByOptions = mapApprovedByOptions(response);
        renderApprovedBySelect(preservedApprovedBySelection());
    }).catch(function () {
        page.approvedByOptions = [];
        renderApprovedBySelect(preservedApprovedBySelection());
    });
}

function resolveMaintenanceScheduleMasterCodeForSave(machineMasterCode) {
    const machine = parseIntOr0(machineMasterCode);
    const fromPage = parseIntOr0(page.maintenanceScheduleMasterCode);
    if (fromPage > 0) return fromPage;
    const fromPeriod = scheduleMasterCodeFromSelectedPeriodOption();
    if (fromPeriod > 0) {
        cacheScheduleMasterForMachine(machine, fromPeriod);
        return fromPeriod;
    }
    const periodTxValue = parseIntOr0(valueOf('ddlPeriod'));
    if (periodTxValue > 0) {
        const cached = (page.periodicityOptionsCache || []).find(function (item) {
            return parseIntOr0(item.value) === periodTxValue;
        });
        const fromCache = cached ? parseIntOr0(cached.scheduleMasterCode) : 0;
        if (fromCache > 0) {
            cacheScheduleMasterForMachine(machine, fromCache);
            return fromCache;
        }
    }
    const active = page.activeScheduleRaiseRow || page.pendingScheduleRow;
    if (active && parseIntOr0(active.scheduleCode) > 0) {
        return parseIntOr0(active.scheduleCode);
    }
    if (machine > 0 && page.scheduleMastersByMachine && page.scheduleMastersByMachine[machine]) {
        return parseIntOr0(page.scheduleMastersByMachine[machine]);
    }
    const rows = (page.upcomingSource || []).concat(page.upcoming || []);
    const typeCode = parseIntOr0(page.maintenanceType.value);
    const period = normalizePeriodMatchText(selectedText('ddlPeriod') || valueOf('ddlPeriod'));
    for (let index = 0; index < rows.length; index++) {
        const row = rows[index];
        if (machine > 0 && parseIntOr0(row.machineCode) !== machine) continue;
        if (typeCode > 0 && parseIntOr0(row.maintenanceTypeCode) !== typeCode) continue;
        if (period) {
            const rowPeriod = normalizePeriodMatchText(row.periodOccurrence || row.periodicity);
            if (rowPeriod && rowPeriod !== period) continue;
        }
        const scheduleCode = parseIntOr0(row.scheduleCode);
        if (scheduleCode > 0) return scheduleCode;
    }
    return 0;
}

/** Numeric ItemMaster code held by an item-master row; 0 when the row does not carry one. */
function explicitItemMasterCode(item) {
    if (!item || typeof item !== 'object') return 0;
    const raw = String(scheduleField(item, ['ItemMaster_Code', 'Item Master Code', 'ItemMasterCode', 'Code'])).trim();
    return /^\d+$/.test(raw) ? parseIntOr0(raw) : 0;
}

/** Item codes can repeat (e.g. HARDWARE), so match code + name and accept only a single result. */
function plannedSpareMasterCode(row, pool) {
    const key = String(row.itemKey || '').trim();
    const code = String(row.itemCode || '').trim().toLowerCase();
    const name = String(row.itemName || '').trim().toLowerCase();
    // A key equal to the item code may be the text code, not the ItemMaster code.
    if (/^\d+$/.test(key) && parseIntOr0(key) > 0 && key.toLowerCase() !== code) return parseIntOr0(key);
    if (!code && !name) return 0;
    const found = {};
    (pool || []).forEach(function (item) {
        const masterCode = explicitItemMasterCode(item);
        if (!masterCode) return;
        if (code && spareCode(item).toLowerCase() !== code) return;
        if (name && spareName(item).toLowerCase() !== name) return;
        found[masterCode] = true;
    });
    const codes = Object.keys(found);
    return codes.length === 1 ? parseIntOr0(codes[0]) : 0;
}

/** Resolves every filled Planned Spares row; unresolved rows are reported instead of being dropped. */
function resolvePlannedSparesForSave() {
    const entries = (page.plannedSpares || []).map(function (row, index) {
        return { row: row, rowNo: index + 1, itemMasterCode: 0 };
    }).filter(function (entry) {
        const row = entry.row;
        return String(row.itemKey || '').trim() || String(row.itemCode || '').trim()
            || String(row.itemName || '').trim() || parseIntOr0(row.plannedQty) > 0;
    });
    function resolveFrom(pool) {
        entries.forEach(function (entry) {
            if (!entry.itemMasterCode) entry.itemMasterCode = plannedSpareMasterCode(entry.row, pool);
        });
        return entries.every(function (entry) { return entry.itemMasterCode > 0; });
    }
    function result() {
        return {
            rows: entries,
            missing: entries.filter(function (entry) { return !entry.itemMasterCode; })
                .map(function (entry) { return entry.rowNo; })
        };
    }
    if (resolveFrom([].concat(page.itemMasterStockSource || [], page.items || []))) return Promise.resolve(result());
    return MaintenanceScheduleMasterService.GetItemMasterList().then(function (response) {
        resolveFrom(asList(response));
        return result();
    }).catch(function () {
        return result();
    });
}

function saveRequest(mode) {
    const isNewRecord = parseIntOr0(page.masterCode) <= 0;
    if (isNewRecord) {
        if (!canMrNew()) {
            mrCheckOptionRight('New', 'Y');
            return;
        }
        if (!page.rights.allowNew) {
            toastr.warning(MR_TITLE_BRANCH_NEW);
            return;
        }
    } else {
        if (!canMrEdit()) {
            mrCheckOptionRight('Edit', 'Y');
            return;
        }
        if (!page.rights.allowEdit) {
            toastr.warning(MR_TITLE_BRANCH_EDIT);
            return;
        }
    }
    const dateText = valueOf('txtRequestDate');
    const requestType = valueOf('ddlRequestType');
    const machine = valueOf('ddlMachine');
    clearInvalid();

    if (!parseRequestDate(dateText)) {
        invalidate('txtRequestDate');
        toastr.warning('Enter request date and time (dd-mm-yyyy hh:mm).');
        return;
    }
    if (!requestType) {
        invalidate('ddlRequestType');
        toastr.warning('Select a request type.');
        return;
    }
    if (mode === 'Submit' && !machine) {
        document.getElementById('mrSectionMachine').classList.add('is-open');
        invalidate('ddlMachine');
        toastr.warning('Select the machine.');
        return;
    }
    const breakdown = isBreakdownRequest();
    if (mode === 'Submit' && machine && !breakdown && !page.maintenanceType.value) {
        document.getElementById('mrSectionPlan').classList.add('is-open');
        document.getElementById('mrPlanTypes').classList.add('is-invalid');
        toastr.warning('Select the maintenance type.');
        return;
    }
    if (mode === 'Submit' && machine && !breakdown && !valueOf('ddlPeriod')) {
        document.getElementById('mrSectionPlan').classList.add('is-open');
        invalidate('ddlPeriod');
        toastr.warning('Select the period.');
        return;
    }
    if (mode === 'Submit' && breakdown && document.getElementById('ddlFailureCategory') && !valueOf('ddlFailureCategory')) {
        const breakdownSection = document.getElementById('mrSectionBreakdown');
        if (breakdownSection) breakdownSection.classList.add('is-open');
        invalidate('ddlFailureCategory');
        toastr.warning('Select the failure category.');
        return;
    }
    if (mode === 'Submit' && breakdown && document.getElementById('txtBreakdownAt') && !valueOf('txtBreakdownAt').trim()) {
        const breakdownSection = document.getElementById('mrSectionBreakdown');
        if (breakdownSection) breakdownSection.classList.add('is-open');
        invalidate('txtBreakdownAt');
        toastr.warning('Enter when the breakdown occurred.');
        return;
    }
    applyLoggedInReportedBy();
    if (mode === 'Submit' && detailsReady() && !valueOf('txtReportedBy').trim() && !loggedInUserId()) {
        document.getElementById('mrSectionDetails').classList.add('is-open');
        invalidate('txtReportedBy');
        toastr.warning('Enter who reported it.');
        return;
    }
    if (mode === 'Submit' && detailsReady() && !page.priority) {
        document.getElementById('mrSectionDetails').classList.add('is-open');
        document.getElementById('mrPriority').classList.add('is-invalid');
        toastr.warning('Select the priority.');
        return;
    }
    if (mode === 'Submit' && detailsReady() && !valueOf('txtProblem').trim()) {
        document.getElementById('mrSectionDetails').classList.add('is-open');
        invalidate('txtProblem');
        toastr.warning('Describe the problem.');
        return;
    }
    if (mode === 'Submit' && detailsReady() && !valueOf('ddlAssignTo')) {
        document.getElementById('mrSectionDetails').classList.add('is-open');
        invalidate('ddlAssignTo');
        toastr.warning('Select who it is assigned to.');
        return;
    }
    const targetNative = document.getElementById('txtTargetOnNative');
    const targetText = document.getElementById('txtTargetOn');
    if (targetText && targetNative) normalizeTargetCompletionText(targetText, targetNative);
    if (mode === 'Submit' && detailsReady() && !parseAnyDateTime(valueOf('txtTargetOn'))) {
        document.getElementById('mrSectionDetails').classList.add('is-open');
        invalidate('txtTargetOn');
        toastr.warning('Enter target completion as dd-mm-yyyy hh:mm (use the calendar icon).');
        return;
    }

    const masterCode = page.masterCode || 0;
    const scheduleMasterCodeForSave = resolveMaintenanceScheduleMasterCodeForSave(machine);
    const scheduleTransactionCodeForSave = parseIntOr0(valueOf('ddlPeriod'));
    const payload = {
        code: masterCode,
        saveMode: mode,
        master: [{
            code: masterCode,
            requestNo: valueOf('txtRequestNo'),
            requestDate: fieldDateTimeIso('txtRequestDate', 'txtRequestDateNative'),
            requestType: selectedText('ddlRequestType') || requestType,
            machineMaster_Code: parseIntOr0(machine),
            maintenanceScheduleMaster_Code: scheduleMasterCodeForSave,
            MaintenanceScheduleMaster_Code: scheduleMasterCodeForSave,
            maintenanceScheduleTransaction_Code: scheduleTransactionCodeForSave,
            MaintenanceScheduleTransaction_Code: scheduleTransactionCodeForSave,
            maintenanceTypeMaster_Code: breakdown ? 0 : parseIntOr0(page.maintenanceType.value),
            periodOccurrence: selectedText('ddlPeriod') || valueOf('ddlPeriod'),
            departmentMaster_Code: parseIntOr0(valueOf('ddlDetailDepartment')),
            failureCategory: breakdown ? selectedText('ddlFailureCategory') : '',
            breakdownOccurredDate: breakdown ? fieldDateTimeIso('txtBreakdownAt', 'txtBreakdownAtNative') : null,
            productionLineStopped: breakdown ? selectedText('ddlLineStopped') : '',
            severity: breakdown ? selectedText('ddlSeverity') : '',
            immediateTemporaryAction: breakdown ? valueOf('txtImmediateAction').trim() : '',
            operationalImpact: breakdown ? valueOf('txtOperationalImpact').trim() : '',
            reportedBy: loggedInUserMasterCode() || parseIntOr0(valueOf('txtReportedBy').trim()),
            breakdown: breakdown ? fieldDateTimeIso('txtNotedOn', 'txtNotedOnNative') : null,
            priority: page.priority || '',
            machineStatus: selectedText('ddlMachineStatus'),
            esMachineStatusDowntime: parseIntOr0(valueOf('txtDowntime')),
            problemSymptom: valueOf('txtProblem').trim(),
            assignTo: parseIntOr0(valueOf('ddlAssignTo')),
            maintenanceTeam: valueOf('txtMaintenanceTeam').trim(),
            targetCompletion: fieldDateTimeIso('txtTargetOn', 'txtTargetOnNative'),
            esTargetDowntime: parseIntOr0(valueOf('txtAssignDowntime')),
            closureStatus: mode === 'Submit' ? 'Pending' : ''
        }],
        checkLists: page.checklist.map(function (item) {
            return {
                code: 0,
                maintenanceRequestMaster_Code: masterCode,
                maintenanceCheckListMaster_Code: parseIntOr0(item.value)
            };
        }).filter(function (row) { return row.maintenanceCheckListMaster_Code > 0; }),
        itemLists: []
    };

    mrShowLoader();
    resolvePlannedSparesForSave().then(function (resolved) {
        if (resolved.missing.length) {
            return {
                Status: 'N',
                Msg: 'Planned Spares row ' + resolved.missing.join(', ')
                    + ': item not found in Item Master. Please select the item again from the list.'
            };
        }
        payload.itemLists = resolved.rows.map(function (entry) {
            return {
                code: 0,
                maintenanceRequestMaster_Code: masterCode,
                itemMaster_Code: entry.itemMasterCode,
                qty: parseIntOr0(entry.row.plannedQty),
                action: entry.row.action || ''
            };
        });
        page.request = payload;
        setStatus(mode === 'Submit' ? 'SUBMITTED' : 'DRAFT');
        return MaintenanceRequestService.SaveMaintenanceRequest(payload);
    }).then(function (response) {
        const row = Array.isArray(response) ? (response[0] || {}) : (response || {});
        const status = String(row.Status || row.status || '').trim().toUpperCase();
        const msg = serverMessage(row, '');
        if (status === 'Y') {
            const savedCode = parseIntOr0(row.Code != null ? row.Code : (row.code != null ? row.code : row.CodeOutput));
            if (savedCode > 0) page.masterCode = savedCode;
            const number = readRequestNo(row) || valueOf('txtRequestNo');
            if (number) setRequestNo(number);
            purgeStaleReportCostCacheForRequest(savedCode, number);
            invalidateMaintenanceReportClientCache();
            const savedMachine = parseIntOr0(machine);
            const successMsg = msg || (mode === 'Submit' ? 'Request submitted.' : 'Draft saved.');
            toastr.success(successMsg);
            saveMaintenancePageState();
            return refreshMaintenanceQueuesFromServer({ silent: true }).then(function () {
                return ensureUpcomingScheduleLoadedForSync(savedMachine);
            }).then(function () {
                syncUpcomingScheduleWithOpenRequest(savedCode, number);
            }).then(function () {
                resetMaintenanceRequestForm({ fetchNextNo: false });
                showTab('open', { forceRefresh: true });
            });
        }
        toastr.error(msg || 'Failed to save maintenance request.');
    }).catch(function (err) {
        toastr.error('Error saving maintenance request.');
        if (err) console.error(err);
    }).finally(function () {
        mrHideLoader();
    });
}

function masterFieldOrEmpty(loaded, keys, fallback) {
    const value = scheduleField(loaded, keys);
    if (value == null || value === '') return fallback;
    return value;
}

function isoDateTimeFromYmd(ymd) {
    if (!ymd) return null;
    const s = String(ymd).slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
    const parts = s.split('-');
    const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return date.toISOString();
}

function setDateTimeFieldsFromIso(textId, nativeId, iso) {
    setDateTimeFieldsFromAny(textId, nativeId, iso);
}

function setSelectFieldValue(selectId, value) {
    const select = document.getElementById(selectId);
    if (!select || value == null || value === '') return;
    const token = String(value);
    let matched = false;
    Array.from(select.options).forEach(function (option) {
        if (!matched && option.value === token) {
            select.value = option.value;
            matched = true;
        }
    });
    if (!matched) {
        Array.from(select.options).forEach(function (option) {
            if (!matched && String(option.text || '').trim().toLowerCase() === token.toLowerCase()) {
                select.value = option.value;
                matched = true;
            }
        });
    }
    markPlaceholder(select);
}

function selectOptionByValue(selectId, value) {
    if (value == null || value === '') return;
    const select = document.getElementById(selectId);
    if (!select) return;
    const token = String(value);
    let matched = false;
    Array.from(select.options).forEach(function (option) {
        if (!matched && option.value === token) {
            select.value = option.value;
            matched = true;
        }
    });
    if (!matched) selectOptionByText(selectId, token);
    else markPlaceholder(select);
}

function hydrateRequestPanelFromDetail(detail) {
    const normalized = normalizeMaintenanceRequestDetail(detail);
    if (!normalized.master.length) return false;
    const master = normalized.master[0];

    page.masterCode = parseIntOr0(scheduleField(master, ['Code', 'code']));
    page.loadedMaster = master;

    const requestNo = scheduleField(master, ['RequestNo', 'requestNo']);
    if (requestNo) setRequestNo(requestNo);

    setDateTimeFieldsFromAny('txtRequestDate', 'txtRequestDateNative',
        scheduleField(master, ['RequestDate', 'requestDate']));

    setSelectFieldValue('ddlRequestType', scheduleField(master, ['RequestType', 'requestType']));

    const machineCode = parseIntOr0(scheduleField(master, ['MachineMaster_Code', 'machineMaster_Code']));
    if (machineCode) {
        selectOptionByValue('ddlMachine', machineCode);
    }
    showMachineSection();

    const typeCode = parseIntOr0(scheduleField(master, ['MaintenanceTypeMaster_Code', 'maintenanceTypeMaster_Code']));
    const typeName = String(scheduleField(master, [
        'MaintenanceTypeName', 'maintenanceTypeName', 'Plan', 'plan'
    ]) || '').trim();
    let typeBtn = typeCode
        ? document.querySelector('#mrPlanTypes .mr-type-btn[data-value="' + String(typeCode) + '"]')
        : null;
    if (!typeBtn && typeName) {
        typeBtn = Array.from(document.querySelectorAll('#mrPlanTypes .mr-type-btn')).find(function (button) {
            return button.textContent.trim().toLowerCase() === typeName.toLowerCase();
        });
    }
    chooseMaintenanceType(
        typeBtn ? typeBtn.dataset.value : (typeCode ? String(typeCode) : ''),
        typeBtn ? typeBtn.textContent.trim() : typeName
    );

    page.pendingPeriodOccurrence = String(scheduleField(master, ['PeriodOccurrence', 'periodOccurrence']) || '').trim();

    applyPriorityFromSchedule(scheduleField(master, ['Priority', 'priority']));

    setSelectFieldValue('ddlDetailDepartment', scheduleField(master, ['DepartmentMaster_Code', 'departmentMaster_Code']));
    setSelectFieldValue('ddlFailureCategory', scheduleField(master, ['FailureCategory', 'failureCategory']));
    setDateTimeFieldsFromAny('txtBreakdownAt', 'txtBreakdownAtNative',
        scheduleField(master, ['BreakdownOccurredDate', 'breakdownOccurredDate']));
    setSelectFieldValue('ddlLineStopped', scheduleField(master, ['ProductionLineStopped', 'productionLineStopped']));
    setSelectFieldValue('ddlSeverity', scheduleField(master, ['Severity', 'severity']));

    const immediate = document.getElementById('txtImmediateAction');
    if (immediate) {
        immediate.value = String(scheduleField(master, ['ImmediateTemporaryAction', 'immediateTemporaryAction']) || '');
    }
    const impact = document.getElementById('txtOperationalImpact');
    if (impact) {
        impact.value = String(scheduleField(master, ['OperationalImpact', 'operationalImpact']) || '');
    }

    setDateTimeFieldsFromAny('txtNotedOn', 'txtNotedOnNative', scheduleField(master, ['Breakdown', 'breakdown']));
    setSelectFieldValue('ddlMachineStatus', scheduleField(master, ['MachineStatus', 'machineStatus']));

    const downtime = document.getElementById('txtDowntime');
    if (downtime) {
        const hours = parseIntOr0(scheduleField(master, ['EsMachineStatusDowntime', 'esMachineStatusDowntime']));
        downtime.value = hours > 0 ? String(hours) : '';
    }

    const problem = document.getElementById('txtProblem');
    if (problem) {
        problem.value = String(scheduleField(master, ['ProblemSymptom', 'problemSymptom']) || '');
    }

    selectOptionByValue('ddlAssignTo', scheduleField(master, ['AssignTo', 'assignTo']));
    const team = document.getElementById('txtMaintenanceTeam');
    if (team) {
        team.value = String(scheduleField(master, ['MaintenanceTeam', 'maintenanceTeam']) || '');
    }

    setDateTimeFieldsFromAny('txtTargetOn', 'txtTargetOnNative',
        scheduleField(master, ['TargetCompletion', 'targetCompletion']));
    const assignDown = document.getElementById('txtAssignDowntime');
    if (assignDown) {
        const targetDown = parseIntOr0(scheduleField(master, ['EsTargetDowntime', 'esTargetDowntime']));
        assignDown.value = targetDown > 0 ? String(targetDown) : '';
    }

    page.checklist = [];
    (normalized.checkLists || []).forEach(function (item) {
        const code = parseIntOr0(scheduleField(item, [
            'MaintenanceCheckListMaster_Code', 'maintenanceCheckListMaster_Code', 'Code', 'code'
        ]));
        if (code) addChecklistItem(String(code), checklistLabelForCode(code));
    });
    renderChecklist();

    const spareRows = (normalized.itemLists || []).filter(function (item) {
        return parseIntOr0(scheduleField(item, ['QtyUsed', 'qtyUsed'])) <= 0;
    });
    page.plannedSpares = spareRows.map(function (item) {
        const key = parseIntOr0(scheduleField(item, ['ItemMaster_Code', 'itemMaster_Code']));
        return {
            itemKey: key ? String(key) : '',
            itemCode: scheduleField(item, ['ItemCode', 'itemCode']) || '',
            itemName: scheduleField(item, ['ItemName', 'itemName', 'Desp']) || '',
            plannedQty: String(parseIntOr0(scheduleField(item, ['Qty', 'qty'])) || ''),
            action: scheduleField(item, ['Action', 'action']) || ''
        };
    }).filter(function (spare) { return spare.itemKey || spare.itemCode || spare.plannedQty; });
    if (!page.plannedSpares.length) {
        page.plannedSpares = [{ itemKey: '', itemCode: '', itemName: '', plannedQty: '', action: '' }];
    }
    renderPlannedSpares();

    const machineSection = document.getElementById('mrSectionMachine');
    if (machineSection && machineCode) machineSection.classList.add('is-open');
    const planSection = document.getElementById('mrSectionPlan');
    if (planSection && (typeCode || typeName)) planSection.classList.add('is-open');
    if (page.pendingPeriodOccurrence) {
        const detailsSection = document.getElementById('mrSectionDetails');
        if (detailsSection) detailsSection.classList.add('is-open');
    }
    const breakdownSection = document.getElementById('mrSectionBreakdown');
    if (breakdownSection && isBreakdownRequest()) breakdownSection.classList.add('is-open');

    setStatus('SUBMITTED');
    applyMachineLocation();
    applyLoggedInReportedBy();
    document.querySelectorAll('#panelRequest select.mr-control').forEach(function (select) {
        markPlaceholder(select);
    });
    showPlanSection();
    if (!valueOf('ddlPeriod') && page.pendingPeriodOccurrence) {
        applyPendingPeriodOccurrence();
    }
    return true;
}

function applyClosureFieldsFromMaster(master) {
    if (!master) return;
    const closureStatusValue = scheduleField(master, ['ClosureStatus', 'closureStatus']);
    setSelectFieldValue('ddlClosureStatus', closureStatusValue || 'Pending');
    setSelectFieldValue('ddlRootCause', scheduleField(master, ['ClosureRootCause', 'closureRootCause']));
    setDateTimeFieldsFromIso('txtActualStart', 'txtActualStartNative',
        scheduleField(master, ['ActualStartDate', 'actualStartDate']));
    setDateTimeFieldsFromIso('txtActualEnd', 'txtActualEndNative',
        scheduleField(master, ['ActualEnd', 'actualEnd']));
    const downtimeBox = document.getElementById('txtClosureDowntime');
    const downtime = scheduleField(master, ['ClosureDowntime', 'closureDowntime']);
    if (downtimeBox) {
        const hours = parseIntOr0(downtime);
        downtimeBox.value = hours > 0 ? String(hours) : '';
    }
    const actionBox = document.getElementById('txtActionTaken');
    if (actionBox) {
        const actionText = scheduleField(master, ['ClosureActionTaken', 'closureActionTaken']);
        if (actionText) actionBox.value = actionText;
    }
    const observation = document.getElementById('txtObservation');
    if (observation) {
        const note = scheduleField(master, ['ObservationRecommendation', 'observationRecommendation']);
        if (note) observation.value = note;
    }
    const hours = document.getElementById('txtManHours');
    if (hours) {
        const manHours = scheduleField(master, ['ManHoursSpent', 'manHoursSpent']);
        const spent = Math.max(0, parseIntOr0(manHours));
        hours.value = spent > 0 ? String(spent) : '';
    }
    selectOptionByValue('ddlTechnician', scheduleField(master, [
        'Employeemaster_CodeTechnician', 'employeemaster_CodeTechnician'
    ]));
    selectOptionByValue('ddlSupervisor', scheduleField(master, [
        'Employeemaster_CodeSupervisor', 'employeemaster_CodeSupervisor'
    ]));
}

function findItemMasterByCode(itemMasterCode) {
    const code = parseIntOr0(itemMasterCode);
    if (!code) return null;
    if (page.itemMasterByCode && page.itemMasterByCode[code]) {
        return page.itemMasterByCode[code];
    }
    const pools = [page.items, page.itemMasterStockSource, page.mrItemObjectListRows];
    for (let p = 0; p < pools.length; p++) {
        const pool = pools[p] || [];
        for (let i = 0; i < pool.length; i++) {
            const row = pool[i];
            if (!row || typeof row !== 'object') continue;
            const direct = parseIntOr0(
                row.ItemMaster_Code != null ? row.ItemMaster_Code
                    : (row.itemMaster_Code != null ? row.itemMaster_Code
                        : (row.Code != null ? row.Code : row.code))
            );
            if (direct === code) {
                if (!page.itemMasterByCode) page.itemMasterByCode = {};
                page.itemMasterByCode[code] = row;
                return row;
            }
        }
    }
    return null;
}

function savedItemCodeAndName(item) {
    const enriched = enrichSavedItemRowFromItemMaster(item);
    const code = scheduleField(enriched, ['ItemCode', 'itemCode', 'Item_Code', 'Item Code'])
        || spareCode(enriched) || '';
    const name = scheduleField(enriched, ['ItemName', 'itemName', 'Desp', 'PartName', 'partName'])
        || itemListDisplayName(enriched) || spareName(enriched) || '';
    return {
        code: String(code || '').trim(),
        name: String(name || '').trim()
    };
}

function enrichSavedItemRowFromItemMaster(item) {
    if (!item || typeof item !== 'object') return item;
    const itemMasterCode = parseIntOr0(scheduleField(item, ['ItemMaster_Code', 'itemMaster_Code']));
    const master = itemMasterCode > 0 ? findItemMasterByCode(itemMasterCode) : null;
    if (!master) return item;
    const out = Object.assign({}, item);
    if (!String(scheduleField(out, ['ItemCode', 'itemCode']) || '').trim()) {
        out.ItemCode = spareCode(master);
        out.itemCode = spareCode(master);
    }
    if (!String(scheduleField(out, ['ItemName', 'itemName', 'Desp', 'PartName', 'partName']) || '').trim()) {
        const name = spareName(master);
        out.ItemName = name;
        out.itemName = name;
        out.PartName = name;
        out.partName = name;
    }
    if (!String(scheduleField(out, ['Unit', 'unit', 'UOM']) || '').trim()) {
        const unit = spareUnitLabel(master);
        if (unit) {
            out.Unit = unit;
            out.unit = unit;
        }
    }
    return out;
}

function itemListActionRaw(item) {
    if (!item || typeof item !== 'object') return '';
    return scheduleField(item, [
        'Action', 'action', 'ActionName', 'actionName',
        'ActionMaster_Code', 'actionMaster_Code', 'ActionMasterCode', 'actionMasterCode',
        'ActionMasterName', 'actionMasterName', 'ActionDesp', 'actionDesp'
    ]);
}

function mapMaintenanceActionMasterResponse(response) {
    return asList(response).map(function (item) {
        const text = item.ActionName || item.Action || item.Desp || item.DESP || item.Name || item.Value || '';
        const value = item.Code != null ? item.Code : (item.ActionMaster_Code != null ? item.ActionMaster_Code : text);
        return text ? { value: String(value), text: String(text) } : null;
    }).filter(Boolean);
}

function ensureMaintenanceActionMasterLoaded() {
    if (page.actions && page.actions.length) return Promise.resolve(page.actions);
    return MaintenanceRequestService.GetActionMasterList().then(function (response) {
        page.actions = mapMaintenanceActionMasterResponse(response);
        renderPlannedSpares();
        return page.actions;
    }).catch(function () {
        page.actions = page.actions || [];
        return page.actions;
    });
}

function enrichClosureGridRowsFromItemMaster() {
    (page.closureItems || []).forEach(function (row) {
        const masterCode = parseIntOr0(row.itemKey);
        if (!masterCode) return;
        const master = findItemMasterByCode(masterCode);
        if (!master) return;
        if (!String(row.itemCode || '').trim()) row.itemCode = spareCode(master) || '';
        if (!String(row.itemName || '').trim()) row.itemName = spareName(master) || '';
        const unitLabel = spareUnitLabel(master);
        if (unitLabel && (!String(row.unit || '').trim() || row.unit === 'Nos')) row.unit = unitLabel;
        const uomCode = spareUomMasterCode(master);
        if (uomCode && !String(row.uomMaster_Code || '').trim()) row.uomMaster_Code = uomCode;
        if (!String(row.stockOnHand || '').trim()) {
            const stock = spareStockFromRecord(master);
            if (stock !== '') row.stockOnHand = stock;
        }
    });
    (page.sentOutItems || []).forEach(enrichSentOutRowFromItemMaster);
}

function finishClosureGridsAfterItemMasterLoad() {
    return loadMaintenanceRequestItemMasterPickList().then(function () {
        enrichClosureGridRowsFromItemMaster();
        renderClosureItems();
        renderSentOutItems();
        if (page.masterCode > 0) {
            const store = page.closureItems && page.closureItems[0] ? String(page.closureItems[0].store || '').trim() : '';
            loadClosureItemStockLookup(page.masterCode, store);
        }
    }).catch(function () {
        renderClosureItems();
        renderSentOutItems();
    });
}

function actionLabelToKind(label) {
    const norm = String(label || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!norm) return '';
    if (norm === 'repair' || norm === 'repairable' || norm.indexOf('repair') !== -1) return 'repairable';
    if (norm.indexOf('replac') !== -1) return 'replace';
    return '';
}

function resolveMaintenanceItemActionLabel(actionRaw) {
    const token = String(actionRaw || '').trim();
    if (!token) return '';
    const actions = page.actions || [];
    const byValue = actions.find(function (entry) { return String(entry.value) === token; });
    if (byValue && byValue.text) return String(byValue.text).trim();
    const lower = token.toLowerCase();
    const byText = actions.find(function (entry) {
        return String(entry.text || '').trim().toLowerCase() === lower;
    });
    if (byText && byText.text) return String(byText.text).trim();
    return token;
}

/** 'replace' | 'repairable' | '' */
function maintenanceItemActionKind(actionRaw) {
    const token = String(actionRaw || '').trim();
    if (token) {
        const actions = page.actions || [];
        const entry = actions.find(function (row) {
            return String(row.value) === token
                || String(row.text || '').trim().toLowerCase() === token.toLowerCase();
        });
        if (entry && entry.text) {
            const fromMaster = actionLabelToKind(entry.text);
            if (fromMaster) return fromMaster;
        }
    }
    const labels = [
        resolveMaintenanceItemActionLabel(actionRaw),
        token
    ];
    for (let i = 0; i < labels.length; i++) {
        const kind = actionLabelToKind(labels[i]);
        if (kind) return kind;
    }
    return '';
}

function itemListDisplayName(item) {
    const enriched = enrichSavedItemRowFromItemMaster(item);
    const fromFields = scheduleField(enriched, ['ItemName', 'itemName', 'Desp', 'PartName', 'partName', 'Item Code', 'Item Name']);
    if (fromFields) return String(fromFields).trim();
    const im = parseIntOr0(scheduleField(enriched, ['ItemMaster_Code', 'itemMaster_Code', 'Code', 'code']));
    if (im > 0) {
        const master = (page.items || []).find(function (row) {
            return resolveItemMasterCode(row) === im || parseIntOr0(scheduleField(row, ['Code', 'code'])) === im;
        });
        if (master) return spareName(master) || spareCode(master) || '';
    }
    return spareName(enriched) || spareCode(enriched) || '';
}

function enrichSentOutRowFromItemMaster(row) {
    if (!row) return row;
    const key = parseIntOr0(row.itemKey);
    if (key > 0) {
        const master = findItemMasterByCode(key);
        if (master) {
            if (!String(row.itemCode || '').trim()) row.itemCode = spareCode(master) || '';
            if (!String(row.partName || '').trim()) row.partName = spareName(master) || row.itemCode || '';
        }
    }
    if (!String(row.partName || '').trim() && String(row.itemCode || '').trim()) row.partName = row.itemCode;
    return row;
}

function sentOutRowFromRepairableConsumedRow(row) {
    return {
        detailCode: parseIntOr0(row.detailCode),
        itemKey: String(row.itemKey || ''),
        itemCode: String(row.itemCode || ''),
        partName: String(row.itemName || row.itemCode || ''),
        serialTag: '',
        disposition: '',
        sentToVendor: '',
        gatePassNo: '',
        sentDate: '',
        sentDateIso: '',
        expectedReturn: '',
        expectedReturnIso: '',
        returnable: 'Yes',
        action: String(row.action || '')
    };
}

function splitRepairableRowsFromConsumed(consumed, sentOut) {
    const kept = [];
    (consumed || []).forEach(function (row) {
        if (maintenanceItemActionKind(row.action) === 'repairable') {
            sentOut.push(enrichSentOutRowFromItemMaster(sentOutRowFromRepairableConsumedRow(row)));
        } else {
            kept.push(row);
        }
    });
    return kept;
}

/** Object list rows: only request lines whose action is Repair / Repairable. */
function sentOutRepairablePickListRows() {
    const details = page.requestItemListDetails || [];
    const repairMasterCodes = [];
    const synthetic = [];
    details.forEach(function (raw) {
        const item = enrichSavedItemRowFromItemMaster(raw);
        if (maintenanceItemActionKind(itemListActionRaw(item)) !== 'repairable') return;
        const code = parseIntOr0(scheduleField(item, ['ItemMaster_Code', 'itemMaster_Code']));
        const displayName = itemListDisplayName(item);
        const itemCode = scheduleField(item, ['ItemCode', 'itemCode']) || '';
        if (code > 0) repairMasterCodes.push(code);
        if (displayName || itemCode) {
            synthetic.push({
                Code: code,
                ItemMaster_Code: code,
                'Item Code': itemCode,
                'Item Name': displayName || itemCode
            });
        }
    });
    if (!repairMasterCodes.length && !synthetic.length) return [];
    const all = spareObjectRows();
    const seen = {};
    const picked = [];
    function pushRow(row) {
        const key = String(resolveItemMasterCode(row) || spareCode(row) || spareName(row));
        if (!key || seen[key]) return;
        seen[key] = true;
        picked.push(row);
    }
    repairMasterCodes.forEach(function (code) {
        const match = all.find(function (row) { return resolveItemMasterCode(row) === code; });
        if (match) pushRow(match);
    });
    synthetic.forEach(pushRow);
    return picked.length ? picked : synthetic;
}

function rerenderClosureGridsFromRequestDetails() {
    if (page.tab !== 'closure' || !page.masterCode) return;
    if (page.requestItemListDetails && page.requestItemListDetails.length) {
        hydrateClosureGridsFromItems(page.requestItemListDetails);
        return;
    }
    (page.sentOutItems || []).forEach(enrichSentOutRowFromItemMaster);
    renderClosureItems();
    renderSentOutItems();
}

function closureConsumedRowFromItemListItem(item, detailCode, itemMasterCode, qtyUsed, qty) {
    const labels = savedItemCodeAndName(item);
    const usedQty = qtyUsed > 0 ? qtyUsed : qty;
    return {
        detailCode: detailCode,
        itemKey: itemMasterCode ? String(itemMasterCode) : '',
        itemCode: labels.code,
        itemName: labels.name,
        store: String(scheduleField(item, ['GodownMaster_Code', 'godownMaster_Code', 'Store']) || ''),
        stockOnHand: String(scheduleField(item, ['StockOnHand', 'stockOnHand']) || ''),
        qtyUsed: usedQty > 0 ? String(usedQty) : '',
        plannedQty: qty > 0 ? String(qty) : '',
        unit: String(scheduleField(item, ['Unit', 'unit']) || 'Nos'),
        action: String(itemListActionRaw(item) || '')
    };
}

function sentOutRowFromItemListItem(item, detailCode, itemMasterCode) {
    const sentIso = scheduleField(item, ['SentDate', 'sentDate']);
    const returnIso = scheduleField(item, ['ExpectedReturn', 'expectedReturn']);
    const disposition = String(scheduleField(item, ['Disposition', 'disposition']) || '').trim();
    const gatePass = String(scheduleField(item, ['GatePassDcNo', 'gatePassDcNo']) || '').trim();
    const serialTag = String(scheduleField(item, ['SeriaTagNo', 'seriaTagNo']) || '').trim();
    const name = itemListDisplayName(item);
    const code = String(scheduleField(item, ['ItemCode', 'itemCode']) || spareCode(item) || '');
    const row = enrichSentOutRowFromItemMaster({
        detailCode: detailCode,
        itemKey: itemMasterCode ? String(itemMasterCode) : '',
        itemCode: code,
        partName: name || code,
        serialTag: serialTag && serialTag !== '0' ? serialTag : '',
        disposition: disposition,
        sentToVendor: String(scheduleField(item, ['AccountMaster_Code', 'accountMaster_Code']) || ''),
        gatePassNo: gatePass,
        sentDate: sentIso ? displayDate(String(sentIso).slice(0, 10)) : '',
        sentDateIso: sentIso ? String(sentIso).slice(0, 10) : '',
        expectedReturn: returnIso ? displayDate(String(returnIso).slice(0, 10)) : '',
        expectedReturnIso: returnIso ? String(returnIso).slice(0, 10) : '',
        returnable: String(scheduleField(item, ['Returnable', 'returnable']) || 'Yes'),
        action: String(itemListActionRaw(item) || '')
    });
    return ensureSentOutRowDefaultDates(row);
}

function mapItemListRowFromApi(item, masterCode) {
    return {
        code: parseIntOr0(scheduleField(item, ['Code', 'code'])),
        maintenanceRequestMaster_Code: masterCode,
        itemMaster_Code: parseIntOr0(scheduleField(item, ['ItemMaster_Code', 'itemMaster_Code'])),
        qty: parseIntOr0(scheduleField(item, ['Qty', 'qty'])),
        godownMaster_Code: String(scheduleField(item, ['GodownMaster_Code', 'godownMaster_Code']) || ''),
        qtyUsed: parseIntOr0(scheduleField(item, ['QtyUsed', 'qtyUsed'])),
        seriaTagNo: parseIntOr0(scheduleField(item, ['SeriaTagNo', 'seriaTagNo'])),
        disposition: String(scheduleField(item, ['Disposition', 'disposition']) || ''),
        accountMaster_Code: String(scheduleField(item, ['AccountMaster_Code', 'accountMaster_Code']) || ''),
        gatePassDcNo: String(scheduleField(item, ['GatePassDcNo', 'gatePassDcNo']) || ''),
        sentDate: scheduleField(item, ['SentDate', 'sentDate']) || null,
        expectedReturn: scheduleField(item, ['ExpectedReturn', 'expectedReturn']) || null,
        returnable: String(scheduleField(item, ['Returnable', 'returnable']) || ''),
        action: String(scheduleField(item, ['Action', 'action']) || ''),
        rate: num(scheduleField(item, ['Rate', 'rate'])),
        amount: num(scheduleField(item, ['Amount', 'amount']))
    };
}

function hydrateClosureGridsFromItems(items) {
    page.requestItemListDetails = (items || []).slice();
    rebuildSpareQtyUsedByItemKey();
    let consumed = [];
    const sentOut = [];
    const persisted = [];
    (items || []).forEach(function (raw) {
        const item = enrichSavedItemRowFromItemMaster(raw);
        const detailCode = parseIntOr0(scheduleField(item, ['Code', 'code']));
        const itemMasterCode = parseIntOr0(scheduleField(item, ['ItemMaster_Code', 'itemMaster_Code']));
        const qtyUsed = parseIntOr0(scheduleField(item, ['QtyUsed', 'qtyUsed']));
        const qty = parseIntOr0(scheduleField(item, ['Qty', 'qty']));
        const disposition = String(scheduleField(item, ['Disposition', 'disposition']) || '').trim();
        const gatePass = String(scheduleField(item, ['GatePassDcNo', 'gatePassDcNo']) || '').trim();
        const serialTag = String(scheduleField(item, ['SeriaTagNo', 'seriaTagNo']) || '').trim();
        const actionRaw = itemListActionRaw(item);
        const actionKind = maintenanceItemActionKind(actionRaw);
        const isSentOut = !!(disposition || gatePass || (serialTag && serialTag !== '0'));

        if (actionKind === 'repairable' || isSentOut) {
            sentOut.push(sentOutRowFromItemListItem(item, detailCode, itemMasterCode));
            return;
        }

        if (actionKind === 'replace') {
            persisted.push(item);
            consumed.push(closureConsumedRowFromItemListItem(item, detailCode, itemMasterCode, qtyUsed, qty));
            return;
        }

        if (itemMasterCode > 0 || qty > 0 || qtyUsed > 0) {
            const kindRetry = maintenanceItemActionKind(actionRaw);
            if (kindRetry === 'repairable') {
                sentOut.push(sentOutRowFromItemListItem(item, detailCode, itemMasterCode));
                return;
            }
            persisted.push(item);
            consumed.push(closureConsumedRowFromItemListItem(item, detailCode, itemMasterCode, qtyUsed, qty));
        }
    });
    consumed = splitRepairableRowsFromConsumed(consumed, sentOut);
    page.persistedItemLists = persisted;
    page.closureItems = consumed.length ? consumed : [blankClosureItem()];
    page.sentOutItems = sentOut.length ? sentOut : [blankSentOutItem()];
    page.costItemsMasterCode = 0;
    page.costItems = [];
    if (page.tab === 'costing') renderCostSheet();
    renderClosureItems();
    renderSentOutItems();
    finishClosureGridsAfterItemMasterLoad();
}

function applyMaintenanceRequestDetail(detail) {
    const normalized = normalizeMaintenanceRequestDetail(detail);
    const masterRows = normalized.master;
    if (!masterRows.length) return;
    const master = masterRows[0];
    page.loadedMaster = master;
    page.masterCode = parseIntOr0(scheduleField(master, ['Code', 'code']));
    if (!page.closureReferenceLocked) {
        applyLocatedMaintenanceRequest(master);
    } else {
        fillClosureReferenceFields(master);
    }
    applyClosureFieldsFromMaster(master);
    page.closureCheckLists = normalized.checkLists;
    page.loadedCosting = normalized.costing && normalized.costing.length ? normalized.costing[0] : null;
    if (normalized.itemLists.length) {
        hydrateClosureGridsFromItems(normalized.itemLists);
        return;
    }
    if (page.tab === 'closure' && page.masterCode > 0) {
        renderClosureItems();
        renderSentOutItems();
        finishClosureGridsAfterItemMasterLoad();
    }
    if (page.tab === 'costing' && page.loadedCosting) applyLoadedCostingRow(page.loadedCosting);
}

function buildCheckListsForClosureSave(masterCode) {
    if (page.closureCheckLists && page.closureCheckLists.length) {
        return page.closureCheckLists.map(function (item) {
            return {
                code: parseIntOr0(scheduleField(item, ['Code', 'code'])),
                maintenanceRequestMaster_Code: masterCode,
                maintenanceCheckListMaster_Code: parseIntOr0(scheduleField(item, [
                    'MaintenanceCheckListMaster_Code', 'maintenanceCheckListMaster_Code', 'Code', 'code'
                ]))
            };
        }).filter(function (row) { return row.maintenanceCheckListMaster_Code > 0; });
    }
    return page.checklist.map(function (item) {
        return {
            code: 0,
            maintenanceRequestMaster_Code: masterCode,
            maintenanceCheckListMaster_Code: parseIntOr0(item.value)
        };
    }).filter(function (row) { return row.maintenanceCheckListMaster_Code > 0; });
}

function buildClosureItemListRows(masterCode) {
    const rows = [];
    const reservedDetailCodes = {};
    (page.closureItems || []).forEach(function (row) {
        const dc = parseIntOr0(row.detailCode);
        if (dc > 0) reservedDetailCodes[dc] = true;
    });
    (page.sentOutItems || []).forEach(function (row) {
        const dc = parseIntOr0(row.detailCode);
        if (dc > 0) reservedDetailCodes[dc] = true;
    });
    (page.persistedItemLists || []).forEach(function (item) {
        const detailCode = parseIntOr0(scheduleField(item, ['Code', 'code']));
        if (detailCode > 0 && reservedDetailCodes[detailCode]) return;
        rows.push(mapItemListRowFromApi(item, masterCode));
    });
    (page.plannedSpares || []).forEach(function (row) {
        const itemMasterCode = parseIntOr0(row.itemKey);
        if (!itemMasterCode) return;
        const exists = rows.some(function (existing) {
            return existing.itemMaster_Code === itemMasterCode && !existing.qtyUsed && !existing.disposition;
        });
        if (exists) return;
        rows.push({
            code: 0,
            maintenanceRequestMaster_Code: masterCode,
            itemMaster_Code: itemMasterCode,
            qty: parseIntOr0(row.plannedQty),
            godownMaster_Code: '',
            qtyUsed: 0,
            seriaTagNo: 0,
            disposition: '',
            accountMaster_Code: '',
            gatePassDcNo: '',
            sentDate: null,
            expectedReturn: null,
            returnable: '',
            action: String(row.action || '')
        });
    });
    (page.closureItems || []).forEach(function (row) {
        const itemMasterCode = parseIntOr0(row.itemKey);
        const qtyUsed = parseIntOr0(row.qtyUsed);
        if (!itemMasterCode && !row.itemCode && !qtyUsed) return;
        rows.push({
            code: parseIntOr0(row.detailCode),
            maintenanceRequestMaster_Code: masterCode,
            itemMaster_Code: itemMasterCode,
            qty: parseIntOr0(row.plannedQty),
            godownMaster_Code: String(row.store || ''),
            qtyUsed: qtyUsed,
            seriaTagNo: 0,
            disposition: '',
            accountMaster_Code: '',
            gatePassDcNo: '',
            sentDate: null,
            expectedReturn: null,
            returnable: '',
            action: resolveMaintenanceItemActionLabel(row.action) || String(row.action || 'Replace')
        });
    });
    (page.sentOutItems || []).forEach(function (row) {
        const itemMasterCode = parseIntOr0(row.itemKey);
        if (!row.partName && !row.serialTag && !row.gatePassNo && !row.sentToVendor && !row.disposition && !itemMasterCode) return;
        rows.push({
            code: parseIntOr0(row.detailCode),
            maintenanceRequestMaster_Code: masterCode,
            itemMaster_Code: parseIntOr0(row.itemKey),
            qty: 0,
            godownMaster_Code: '',
            qtyUsed: 0,
            seriaTagNo: parseIntOr0(row.serialTag) || 0,
            disposition: String(row.disposition || ''),
            accountMaster_Code: String(row.sentToVendor || ''),
            gatePassDcNo: String(row.gatePassNo || ''),
            sentDate: isoDateTimeFromYmd(row.sentDateIso),
            expectedReturn: isoDateTimeFromYmd(row.expectedReturnIso),
            returnable: String(row.returnable || ''),
            action: resolveMaintenanceItemActionLabel(row.action) || String(row.action || 'Repairable')
        });
    });
    return rows;
}

function buildMasterRowForClosureSave(mode) {
    const loaded = page.loadedMaster || {};
    const masterCode = page.masterCode || parseIntOr0(scheduleField(loaded, ['Code', 'code']));
    const requestNo = valueOf('txtClosureRequestNo').trim()
        || masterFieldOrEmpty(loaded, ['RequestNo', 'requestNo'], '')
        || valueOf('txtRequestNo').trim();
    let closureStatus = selectedText('ddlClosureStatus') || valueOf('ddlClosureStatus')
        || masterFieldOrEmpty(loaded, ['ClosureStatus', 'closureStatus'], '');
    if (mode === 'Close') closureStatus = 'Completed';
    return {
        code: masterCode,
        requestNo: requestNo,
        requestDate: masterFieldOrEmpty(loaded, ['RequestDate', 'requestDate'], null),
        requestType: masterFieldOrEmpty(loaded, ['RequestType', 'requestType'], ''),
        machineMaster_Code: parseIntOr0(masterFieldOrEmpty(loaded, ['MachineMaster_Code', 'machineMaster_Code'], 0)),
        maintenanceTypeMaster_Code: parseIntOr0(masterFieldOrEmpty(loaded, [
            'MaintenanceTypeMaster_Code', 'maintenanceTypeMaster_Code'
        ], 0)),
        periodOccurrence: masterFieldOrEmpty(loaded, ['PeriodOccurrence', 'periodOccurrence'], ''),
        departmentMaster_Code: parseIntOr0(masterFieldOrEmpty(loaded, ['DepartmentMaster_Code', 'departmentMaster_Code'], 0)),
        failureCategory: masterFieldOrEmpty(loaded, ['FailureCategory', 'failureCategory'], ''),
        breakdownOccurredDate: masterFieldOrEmpty(loaded, ['BreakdownOccurredDate', 'breakdownOccurredDate'], null),
        productionLineStopped: masterFieldOrEmpty(loaded, ['ProductionLineStopped', 'productionLineStopped'], ''),
        severity: masterFieldOrEmpty(loaded, ['Severity', 'severity'], ''),
        immediateTemporaryAction: masterFieldOrEmpty(loaded, ['ImmediateTemporaryAction', 'immediateTemporaryAction'], ''),
        operationalImpact: masterFieldOrEmpty(loaded, ['OperationalImpact', 'operationalImpact'], ''),
        reportedBy: parseIntOr0(masterFieldOrEmpty(loaded, ['ReportedBy', 'reportedBy'], 0)),
        breakdown: masterFieldOrEmpty(loaded, ['Breakdown', 'breakdown'], null),
        priority: masterFieldOrEmpty(loaded, ['Priority', 'priority'], ''),
        machineStatus: masterFieldOrEmpty(loaded, ['MachineStatus', 'machineStatus'], ''),
        esMachineStatusDowntime: parseIntOr0(masterFieldOrEmpty(loaded, ['EsMachineStatusDowntime', 'esMachineStatusDowntime'], 0)),
        problemSymptom: masterFieldOrEmpty(loaded, ['ProblemSymptom', 'problemSymptom'], valueOf('txtClosureProblem').trim()),
        assignTo: parseIntOr0(masterFieldOrEmpty(loaded, ['AssignTo', 'assignTo'], 0)),
        maintenanceTeam: masterFieldOrEmpty(loaded, ['MaintenanceTeam', 'maintenanceTeam'], ''),
        targetCompletion: masterFieldOrEmpty(loaded, ['TargetCompletion', 'targetCompletion'], null),
        esTargetDowntime: parseIntOr0(masterFieldOrEmpty(loaded, ['EsTargetDowntime', 'esTargetDowntime'], 0)),
        closureStatus: closureStatus,
        actualStartDate: fieldDateTimeIso('txtActualStart', 'txtActualStartNative'),
        actualEnd: fieldDateTimeIso('txtActualEnd', 'txtActualEndNative'),
        closureDowntime: parseIntOr0(valueOf('txtClosureDowntime')),
        closureRootCause: selectedText('ddlRootCause') || valueOf('ddlRootCause') || '',
        closureActionTaken: valueOf('txtActionTaken').trim(),
        observationRecommendation: valueOf('txtObservation').trim(),
        employeemaster_CodeTechnician: parseIntOr0(valueOf('ddlTechnician')),
        manHoursSpent: parseIntOr0(valueOf('txtManHours')),
        employeemaster_CodeSupervisor: parseIntOr0(valueOf('ddlSupervisor'))
    };
}

function parseClosureDowntimeHours() {
    const raw = valueOf('txtClosureDowntime').trim();
    if (!raw) return 0;
    const hours = Number(raw);
    if (!isFinite(hours)) return parseIntOr0(raw);
    return Math.round(hours);
}

function buildClosureSavePayload(mode) {
    const masterRow = buildMasterRowForClosureSave(mode);
    masterRow.closureDowntime = parseClosureDowntimeHours();
    const masterCode = parseIntOr0(masterRow.code);
    return {
        code: masterCode,
        saveMode: mode,
        master: [masterRow],
        checkLists: buildCheckListsForClosureSave(masterCode),
        itemLists: buildClosureItemListRows(masterCode)
    };
}

function saveClosure(mode) {
    if (!canMrAccessWorkflowTabs()) {
        mrGuardWorkflowTabAccess('closure');
        return;
    }
    if (!canMrEdit()) {
        mrCheckOptionRight('Edit', 'Y');
        return;
    }
    if (!page.rights.allowEdit) {
        toastr.warning(MR_TITLE_BRANCH_EDIT);
        return;
    }
    if (page.closureViewOnly) {
        toastr.info('This closure is read-only. Open from Open Requests \u2192 Close \u2192 to edit.');
        return;
    }
    copyRequestLink();
    const action = valueOf('txtActionTaken').trim();
    const start = valueOf('txtActualStart').trim();
    const end = valueOf('txtActualEnd').trim();
    clearInvalid();
    const requestNo = valueOf('txtClosureRequestNo').trim() || valueOf('txtRequestNo').trim();
    if (!page.masterCode && !requestNo) {
        toastr.warning('Open Requests → Close → on a row before saving closure.');
        return;
    }
    if (mode === 'Close') {
        if (!start) { invalidate('txtActualStart'); toastr.warning('Enter the actual start.'); return; }
        if (!end) { invalidate('txtActualEnd'); toastr.warning('Enter the actual end.'); return; }
        if (!action) { invalidate('txtActionTaken'); toastr.warning('Enter the action taken.'); return; }
        if (!valueOf('ddlTechnician')) { invalidate('ddlTechnician'); toastr.warning('Select the technician.'); return; }
        if (!valueOf('ddlSupervisor')) { invalidate('ddlSupervisor'); toastr.warning('Select who verified the closure.'); return; }
    }
    const payload = buildClosureSavePayload(mode);
    page.closure = payload;
    page.request = payload;
    if (mode === 'Close') setStatus('CLOSED');

    mrShowLoader();
    MaintenanceRequestService.SaveMaintenanceClosure(payload).then(function (response) {
        const row = Array.isArray(response) ? (response[0] || {}) : (response || {});
        const status = String(row.Status || row.status || '').trim().toUpperCase();
        const msg = serverMessage(row, '');
        if (status === 'Y') {
            const savedCode = parseIntOr0(row.Code != null ? row.Code : (row.code != null ? row.code : row.CodeOutput));
            const closedCode = savedCode
                || parseIntOr0(page.masterCode)
                || parseIntOr0(payload.master && payload.master[0] && payload.master[0].code);
            const returnTab = String(page.closureReturnTab || '').trim();
            if (returnTab) {
                markOpenRequestCompletedInQueue(closedCode, requestNo);
                resetClosureLocatePage();
                copyRequestLink();
                toastr.success(msg || (mode === 'Close' ? 'Closure updated.' : 'Closure saved.'));
                returnToMaintenanceTabAfterCostingSave(returnTab, closedCode);
                return;
            }
            if (mode === 'Close') {
                copyRequestLink();
                resetClosureLocatePage();
                if (page.loadedMaster && payload.master && payload.master[0]) {
                    page.loadedMaster = Object.assign({}, page.loadedMaster, payload.master[0], {
                        ClosureStatus: 'Completed',
                        closureStatus: 'Completed'
                    });
                }
                markOpenRequestCompletedInQueue(closedCode, requestNo);
                toastr.success(msg || 'Closure recorded.');
                page.tab = 'open';
                showTab('open', { skipScheduleLocate: true });
                return refreshMaintenanceQueuesFromServer({ silent: true }).then(function () {
                    markOpenRequestCompletedInQueue(closedCode, requestNo);
                    page.scheduleFilterCount = -1;
                    return locateUpcomingSchedule(undefined, { force: true, silent: true, tabSwitch: true });
                }).then(function () {
                    syncUpcomingScheduleAfterClosureSave(closedCode, requestNo);
                    renderSchedule();
                    renderOpenRequests();
                    saveMaintenancePageState();
                    const openPanel = document.getElementById('panelOpen');
                    if (openPanel) {
                        window.requestAnimationFrame(function () {
                            openPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        });
                    }
                });
            }
            if (savedCode > 0) page.masterCode = savedCode;
            if (payload.master && payload.master[0]) page.loadedMaster = payload.master[0];
            if (requestNo) setRequestNo(requestNo);
            loadOpenRequests();
            toastr.success(msg || 'Closure draft saved.');
            return;
        }
        toastr.error(msg || 'Failed to save closure.');
    }).catch(function (err) {
        toastr.error('Error saving closure.');
        if (err) console.error(err);
    }).finally(function () {
        mrHideLoader();
    });
}

function returnToMaintenanceTabAfterCostingSave(returnTab, highlightCode) {
    const tab = String(returnTab || page.costingReturnTab || page.closureReturnTab || 'closedClosure').trim() || 'closedClosure';
    const code = parseIntOr0(highlightCode);
    page.costingReturnTab = '';
    page.closureReturnTab = '';
    page.costing = null;
    page.loadedCosting = null;
    page.masterCode = 0;
    page.loadedMaster = null;
    page.costItems = [];
    page.costItemsMasterCode = 0;
    page.closureAccessGranted = false;
    page.closureReferenceLocked = false;
    page.tab = tab;
    showTab(tab, { skipScheduleLocate: true, forceRefresh: true });
    const panelId = tab === 'closedCosting' ? 'panelClosedCosting' : 'panelClosedClosure';
    if (document.getElementById(panelId)) {
        scrollMaintenancePanelIntoView(panelId);
    }
    if (typeof scrollMaintenanceActiveTabIntoView === 'function') {
        window.requestAnimationFrame(scrollMaintenanceActiveTabIntoView);
    }
    if (code > 0 && tab === 'closedClosure') page.pendingClosedHighlightCode = code;
    if (code > 0 && tab === 'closedCosting') page.pendingClosedCostHighlightCode = code;
    loadOpenRequests(true, { silent: true });
    const finishHighlight = function () {
        if (tab === 'closedClosure' && page.pendingClosedHighlightCode > 0) {
            const highlight = page.pendingClosedHighlightCode;
            page.pendingClosedHighlightCode = 0;
            window.setTimeout(function () { highlightClosedClosureRow(highlight); }, 250);
        }
        if (tab === 'closedCosting' && page.pendingClosedCostHighlightCode > 0) {
            const highlight = page.pendingClosedCostHighlightCode;
            page.pendingClosedCostHighlightCode = 0;
            window.setTimeout(function () { highlightClosedCostingRow(highlight); }, 250);
        }
        saveMaintenancePageState();
    };
    if (tab === 'closedClosure' || tab === 'closedCosting') {
        refreshClosedClosureQueuesFromServer({ silent: false }).then(finishHighlight);
    } else {
        finishHighlight();
    }
}

function refreshMaintenancePageAfterCostPost(successMessage, totals, masterCode, requestNo) {
    const code = parseIntOr0(masterCode) || page.masterCode
        || parseIntOr0(scheduleField(page.loadedMaster || {}, ['Code', 'code']));
    const reqNo = String(requestNo || '').trim()
        || valueOf('txtCostRequestNo').trim()
        || valueOf('txtClosureRequestNo').trim();
    const returnTab = String(page.costingReturnTab || 'closedClosure').trim() || 'closedClosure';
    rememberPostedCostForReport(code, reqNo, totals || paintTotal());
    if (mrIsFinancePage()) {
        const backToMain = returnTab === 'closedClosure' || returnTab === 'closedCosting';
        try {
            sessionStorage.setItem(MR_PAGE_STATE_STORAGE, JSON.stringify(backToMain ? {
                tab: returnTab,
                masterCode: 0,
                requestNo: reqNo,
                afterCostPost: true,
                highlightClosedCode: code,
                costingReturnTab: ''
            } : {
                tab: 'report',
                masterCode: 0,
                requestNo: reqNo,
                afterCostPost: true
            }));
        } catch (error) { /* ignore */ }
        toastr.success(successMessage || 'Cost posted to ledger.');
        window.setTimeout(function () {
            window.location.href = backToMain ? mrMainMaintenancePagePath() : mrFinanceReportPagePath();
        }, 400);
        return;
    }
    toastr.success(successMessage || 'Cost posted to ledger.');
    page.pendingClosedHighlightCode = 0;
    page.pendingClosedCostHighlightCode = 0;
    returnToMaintenanceTabAfterCostingSave(returnTab, 0);
}

function buildCostingItemListRows(masterCode) {
    flushCostRatesFromDom();
    const rateByItemMaster = {};
    const rateByItemCode = {};
    (page.costItems || []).forEach(function (row) {
        const rate = num(row.rate);
        const amount = num(row.qtyUsed) * rate;
        const itemMasterCode = parseIntOr0(row.itemKey) || itemMasterCodeFromCostRow(row);
        const itemCode = String(row.itemCode || '').trim().toLowerCase();
        if (itemMasterCode) rateByItemMaster[itemMasterCode] = { rate: rate, amount: amount };
        if (itemCode) rateByItemCode[itemCode] = { rate: rate, amount: amount };
    });
    return buildClosureItemListRows(masterCode).map(function (row) {
        const itemMasterCode = parseIntOr0(row.itemMaster_Code);
        let rateInfo = rateByItemMaster[itemMasterCode];
        if (!rateInfo && itemMasterCode) {
            const master = (page.items || []).find(function (item) {
                return parseIntOr0(spareKey(item)) === itemMasterCode;
            });
            const code = master ? String(spareCode(master) || '').trim().toLowerCase() : '';
            if (code) rateInfo = rateByItemCode[code];
        }
        const rate = rateInfo ? rateInfo.rate : 0;
        const qtyUsed = parseIntOr0(row.qtyUsed);
        const amount = rateInfo && rateInfo.amount > 0 ? rateInfo.amount : qtyUsed * rate;
        const persisted = (page.persistedItemLists || []).find(function (item) {
            return parseIntOr0(scheduleField(item, ['Code', 'code'])) === parseIntOr0(row.code)
                || parseIntOr0(scheduleField(item, ['ItemMaster_Code', 'itemMaster_Code'])) === itemMasterCode;
        });
        const dbRate = persisted ? num(scheduleField(persisted, ['Rate', 'rate'])) : 0;
        const dbAmount = persisted ? num(scheduleField(persisted, ['Amount', 'amount'])) : 0;
        const finalRate = rate > 0 ? rate : dbRate;
        const finalAmount = amount > 0 ? amount : (dbAmount > 0 ? dbAmount : qtyUsed * finalRate);
        return Object.assign({}, row, {
            maintenanceRequestMaster_Code: masterCode,
            rate: finalRate,
            amount: finalAmount
        });
    });
}

function itemMasterCodeFromCostRow(row) {
    const code = String(row.itemCode || '').trim().toLowerCase();
    const name = String(row.itemName || '').trim().toLowerCase();
    const match = (page.items || []).find(function (item) {
        const itemCode = String(spareCode(item) || '').trim().toLowerCase();
        const itemName = String(spareName(item) || '').trim().toLowerCase();
        return (code && itemCode === code) || (name && itemName === name);
    });
    return match ? parseIntOr0(spareKey(match)) : 0;
}

function mapGlAccountOptions(response) {
    return asList(response).map(function (item) {
        const text = String(scheduleField(item, [
            'AccountDesp', 'accountDesp', 'GlAccountName', 'glAccountName',
            'Desp', 'DESP', 'Name', 'Value', 'value'
        ]) || '').trim();
        if (!text) return null;
        const code = scheduleField(item, ['Code', 'code', 'AccountMaster_Code', 'accountMaster_Code']);
        const value = code != null && String(code).trim() !== '' ? String(code).trim() : '';
        if (!value || parseIntOr0(value) <= 0) return null;
        return { value: value, text: text };
    }).filter(Boolean);
}

function glAccountSelectOptions() {
    return page.glExpenseAccounts && page.glExpenseAccounts.length ? page.glExpenseAccounts : [];
}

function glAccountPlaceholder() {
    return '— Select GL / expense account —';
}

function preservedGlAccountSelection() {
    return valueOf('ddlGlAccount')
        || (page.costing && page.costing.GlAccount ? String(page.costing.GlAccount) : '')
        || '';
}

function renderGlAccountSelect(selectedValue) {
    const select = document.getElementById('ddlGlAccount');
    if (!select) return;
    const token = String(selectedValue || preservedGlAccountSelection() || '').trim();
    const options = glAccountSelectOptions();
    select.innerHTML = spareSelect(options, token, glAccountPlaceholder());
    if (token) selectOptionByValue('ddlGlAccount', token);
    else markPlaceholder(select);
}

function mapApprovedByOptions(response) {
    return asList(response).map(function (item) {
        const text = String(scheduleField(item, [
            'ApprovedBy', 'approvedBy', 'ApprovedByName', 'approvedByName',
            'EmployeeName', 'employeeName', 'Name', 'Desp', 'DESP', 'UserName', 'PersonName', 'text'
        ]) || '').trim();
        if (!text) return null;
        const code = scheduleField(item, [
            'Code', 'code', 'UserMaster_Code', 'userMaster_Code',
            'EmployeeMaster_Code', 'employeeMaster_Code', 'Employeemaster_Code'
        ]);
        const value = code != null && String(code).trim() !== '' ? String(code).trim() : text;
        return { value: value, text: text };
    }).filter(Boolean);
}

function approvedBySelectOptions() {
    return page.approvedByOptions && page.approvedByOptions.length ? page.approvedByOptions : [];
}

function approvedByPlaceholder() {
    return '— Select approver —';
}

function preservedApprovedBySelection() {
    return valueOf('ddlApprovedBy')
        || (page.costing && page.costing.ApprovedBy ? String(page.costing.ApprovedBy) : '')
        || '';
}

function renderApprovedBySelect(selectedValue) {
    const select = document.getElementById('ddlApprovedBy');
    if (!select) return;
    const token = String(selectedValue || preservedApprovedBySelection() || '').trim();
    const options = approvedBySelectOptions();
    select.innerHTML = spareSelect(options, '', approvedByPlaceholder());
    if (!token) {
        markPlaceholder(select);
        return;
    }
    let matched = false;
    options.forEach(function (opt) {
        if (!matched && (opt.value === token || String(opt.text).toLowerCase() === token.toLowerCase())) {
            select.value = opt.value;
            matched = true;
        }
    });
    if (!matched) {
        const saved = document.createElement('option');
        saved.value = token;
        saved.textContent = token;
        select.appendChild(saved);
        select.value = token;
    }
    markPlaceholder(select);
}

function costingApprovedByEmployeeCode() {
    const raw = parseIntOr0(valueOf('ddlApprovedBy'));
    if (raw > 0) return raw;
    const text = String(selectedText('ddlApprovedBy') || '').trim();
    if (!text) return 0;
    const list = approvedBySelectOptions();
    const byText = list.find(function (opt) {
        return String(opt.text || '').trim().toLowerCase() === text.toLowerCase();
    });
    return byText ? parseIntOr0(byText.value) : 0;
}

function costingApprovedByValue() {
    const text = String(selectedText('ddlApprovedBy') || '').trim();
    if (text) return text;
    const raw = String(valueOf('ddlApprovedBy') || '').trim();
    const list = approvedBySelectOptions();
    const byValue = list.find(function (opt) { return opt.value === raw; });
    return byValue ? String(byValue.text).trim() : raw;
}

/** TVP ApprovedBy: employee Code as string for dbo.MaintenanceRequestCosting.EmployeeMaster_Code mapping. */
function costingApprovedByTvpValue() {
    const code = costingApprovedByEmployeeCode();
    if (code > 0) return String(code);
    return costingApprovedByValue();
}

function costingGlAccountValue() {
    const raw = String(valueOf('ddlGlAccount') || '').trim();
    const text = String(selectedText('ddlGlAccount') || '').trim();
    if (raw && parseIntOr0(raw) > 0) return raw;
    const list = glAccountSelectOptions();
    const byText = list.find(function (opt) { return opt.text === text || opt.text === raw; });
    if (byText && parseIntOr0(byText.value) > 0) return String(byText.value);
    const byValue = list.find(function (opt) { return opt.value === raw; });
    if (byValue && parseIntOr0(byValue.value) > 0) return String(byValue.value);
    return '';
}

function buildCostingSavePayload(mode, totals) {
    const masterCode = page.masterCode || parseIntOr0(scheduleField(page.loadedMaster || {}, ['Code', 'code']));
    const requestNo = valueOf('txtCostRequestNo').trim() || valueOf('txtClosureRequestNo').trim();
    const approvedByName = costingApprovedByValue();
    const approvedByCode = costingApprovedByEmployeeCode();
    const approvedByTvp = costingApprovedByTvpValue();
    const summary = totals || paintTotal();
    const costingStatus = mode === 'Post' ? 'COSTED' : 'DRAFT';
    const glAccount = costingGlAccountValue();
    return {
        code: masterCode,
        requestNo: requestNo,
        saveMode: mode,
        itemLists: buildCostingItemListRows(masterCode),
        costing: [{
            code: parseIntOr0(scheduleField(page.loadedCosting || {}, ['Code', 'code'])),
            maintenanceRequestMaster_Code: masterCode,
            costCentre: valueOf('ddlCostCentre') || selectedText('ddlCostCentre'),
            manHours: parseIntOr0(valueOf('txtCostManHours')),
            labourRate: num(valueOf('txtLabourRate')),
            labourCost: summary.labour,
            vendorAmcCharge: summary.vendor,
            otherMiscCharge: summary.other,
            partsCost: summary.parts,
            totalCost: summary.total,
            glAccount: glAccount,
            approvedBy: approvedByTvp,
            employeeMaster_Code: approvedByCode,
            costingStatus: costingStatus,
            approvedByName: approvedByName
        }]
    };
}

function saveCosting(mode) {
    if (!mrCanSaveCosting()) {
        if (!canMrEdit()) mrCheckOptionRight('Edit', 'Y');
        else if (!page.rights.allowEdit) toastr.warning(MR_TITLE_BRANCH_EDIT);
        else mrGuardWorkflowTabAccess('costing');
        return;
    }
    copyRequestLink();
    const totals = paintTotal();
    const approvedBy = costingApprovedByValue();
    const approvedByCode = costingApprovedByEmployeeCode();
    clearInvalid();
    const requestNo = valueOf('txtCostRequestNo').trim() || valueOf('txtClosureRequestNo').trim();
    if (!page.masterCode && !requestNo) {
        toastr.warning('Open a closed request in Costing (Finance) before saving.');
        return;
    }
    if (mode === 'Post' && !approvedByCode && !approvedBy) {
        invalidate('ddlApprovedBy');
        toastr.warning('Select who approved the cost.');
        return;
    }
    if (mode === 'Post' && totals.total <= 0) {
        toastr.warning('Enter a rate or a charge before posting.');
        return;
    }
    const glAccountCode = costingGlAccountValue();
    if (mode === 'Post' && glAccountSelectOptions().length && !glAccountCode) {
        invalidate('ddlGlAccount');
        toastr.warning('Select a GL / expense account from the chart of accounts (not the old text-only list).');
        return;
    }
    const payload = buildCostingSavePayload(mode, totals);
    page.costing = Object.assign({
        MasterCode: page.masterCode,
        RequestNo: requestNo,
        MachineName: valueOf('txtCostMachine'),
        ClosedBy: valueOf('txtCostClosedBy'),
        CostCentre: payload.costing[0].costCentre,
        PartsCost: totals.parts,
        LabourCost: totals.labour,
        VendorCost: totals.vendor,
        OtherCost: totals.other,
        TotalCost: totals.total,
        ManHours: valueOf('txtCostManHours'),
        LabourRate: valueOf('txtLabourRate'),
        GlAccount: payload.costing[0].glAccount,
        ApprovedBy: approvedBy,
        EmployeeMaster_Code: approvedByCode,
        Items: readCostItems(),
        Status: mode === 'Post' ? 'COSTED' : 'DRAFT',
        SaveMode: mode
    }, payload);
    if (mode === 'Post') setStatus('COSTED');

    const btnPostCost = document.getElementById('btnPostCost');
    const btnCostDraft = document.getElementById('btnCostDraft');
    if (page.costingSaveBusy) return;
    page.costingSaveBusy = true;
    if (mode === 'Post' && btnPostCost) btnPostCost.disabled = true;
    if (btnCostDraft) btnCostDraft.disabled = true;
    mrShowLoader();

    MaintenanceRequestService.SaveMaintenanceCosting(payload).then(function (response) {
        const list = listFromApiResponse(response);
        const row = list.length ? list[0] : (Array.isArray(response) ? (response[0] || {}) : (response || {}));
        const status = String(row.Status || row.status || '').trim().toUpperCase();
        const msg = serverMessage(row, mode === 'Post' ? 'Cost posted to ledger.' : 'Costing draft saved.');
        const postedMasterCode = page.masterCode || parseIntOr0(scheduleField(page.loadedMaster || {}, ['Code', 'code']));
        const savedCode = parseIntOr0(row.Code != null ? row.Code : (row.code != null ? row.code : postedMasterCode));
        if (status && status !== 'Y' && status !== 'SUCCESS' && status !== 'COSTED' && status !== 'DRAFT') {
            const hint = /MaintenanceRequestCosting/i.test(msg)
                ? ' Run USP_WebAPI_MaintenanceRequest.sql (full file) and restart API. Check TVP_Contract.sql.'
                : '';
            toastr.error((msg || 'Unable to save costing.') + hint);
            return;
        }
        if (mode === 'Post') {
            const postedTotals = paintTotal();
            const postedRequestNo = valueOf('txtCostRequestNo').trim() || valueOf('txtClosureRequestNo').trim();
            refreshMaintenancePageAfterCostPost(msg, postedTotals, savedCode || postedMasterCode, postedRequestNo);
            return;
        }
        const draftCode = savedCode || postedMasterCode;
        const draftRequestNo = valueOf('txtCostRequestNo').trim() || valueOf('txtClosureRequestNo').trim();
        rememberCostingFormCache(draftCode, draftRequestNo, totals, {
            costingStatus: 'DRAFT',
            costingCode: parseIntOr0(scheduleField(page.loadedCosting || {}, ['Code', 'code']))
        });
        page.loadedCosting = Object.assign({}, page.loadedCosting || {}, payload.costing[0] || {});
        page.costing = Object.assign({}, page.costing || {}, {
            RequestNo: draftRequestNo,
            LabourRate: valueOf('txtLabourRate'),
            ManHours: valueOf('txtCostManHours'),
            ApprovedBy: approvedBy,
            EmployeeMaster_Code: approvedByCode,
            CostCentre: payload.costing[0].costCentre,
            GlAccount: payload.costing[0].glAccount,
            VendorCost: totals.vendor,
            OtherCost: totals.other,
            PartsCost: totals.parts,
            LabourCost: totals.labour,
            TotalCost: totals.total,
            Items: readCostItems(),
            Status: 'DRAFT',
            SaveMode: 'Draft'
        });
        toastr.success(msg);
        if (page.costingReturnTab) {
            returnToMaintenanceTabAfterCostingSave(page.costingReturnTab, draftCode || postedMasterCode);
            return;
        }
        page.pendingClosedHighlightCode = draftCode > 0 ? draftCode : 0;
        refreshClosedClosureQueuesFromServer({ silent: true }).then(function () {
            if (page.pendingClosedHighlightCode > 0) {
                const highlight = page.pendingClosedHighlightCode;
                page.pendingClosedHighlightCode = 0;
                window.setTimeout(function () { highlightClosedClosureRow(highlight); }, 200);
            }
        });
        saveMaintenancePageState();
    }).catch(function (err) {
        let detail = '';
        if (err && err.xhr && err.xhr.responseText) {
            try {
                const parsed = JSON.parse(err.xhr.responseText);
                detail = parsed.Msg || parsed.msg || parsed.title || parsed.message || '';
            } catch (parseError) {
                detail = String(err.xhr.responseText).trim();
            }
        }
        if (!detail && err && err.message) detail = String(err.message);
        toastr.error(detail || (mode === 'Post' ? 'Error posting cost to ledger.' : 'Error saving costing draft.'));
        if (err) console.error(err);
    }).finally(function () {
        page.costingSaveBusy = false;
        mrHideLoader();
        if (btnPostCost) btnPostCost.disabled = false;
        if (btnCostDraft) btnCostDraft.disabled = false;
    });
}

function reportPayloadObject(value) {
    if (!value || typeof value !== 'object') return {};
    if (Array.isArray(value)) return value[0] && typeof value[0] === 'object' ? value[0] : {};
    const listed = asList(value);
    if (listed.length) return listed[0] || {};
    return value;
}

function readReportCostCache() {
    try {
        const raw = localStorage.getItem(MR_REPORT_COST_CACHE)
            || sessionStorage.getItem(MR_REPORT_COST_CACHE)
            || '{}';
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (error) {
        return {};
    }
}

function writeReportCostCache(cache) {
    const text = JSON.stringify(cache || {});
    try {
        localStorage.setItem(MR_REPORT_COST_CACHE, text);
    } catch (error) { /* ignore */ }
    try {
        sessionStorage.setItem(MR_REPORT_COST_CACHE, text);
    } catch (error) { /* ignore */ }
}

function rememberCostingFormCache(masterCode, requestNo, totals, options) {
    options = options || {};
    const cache = readReportCostCache();
    const vendor = num(totals && totals.vendor);
    const misc = num(totals && totals.other);
    const code = parseIntOr0(masterCode);
    const entry = {
        masterCode: code,
        parts: num(totals && totals.parts),
        labour: num(totals && totals.labour),
        vendor: vendor,
        misc: misc,
        other: vendor + misc,
        total: num(totals && totals.total),
        manHours: valueOf('txtCostManHours'),
        labourRate: valueOf('txtLabourRate'),
        costCentre: valueOf('ddlCostCentre') || selectedText('ddlCostCentre'),
        glAccount: costingGlAccountValue(),
        approvedByCode: costingApprovedByEmployeeCode(),
        approvedBy: costingApprovedByValue(),
        items: readCostItems(),
        costingStatus: String(options.costingStatus || 'DRAFT').toUpperCase(),
        costingCode: parseIntOr0(options.costingCode)
    };
    const reqKey = String(requestNo || '').trim().toUpperCase();
    if (reqKey) cache[reqKey] = entry;
    if (code > 0) cache['c:' + code] = entry;
    writeReportCostCache(cache);
}

function applyCostingItemRatesFromCacheItems(items) {
    if (!Array.isArray(items) || !(page.costItems || []).length) return;
    page.costItems.forEach(function (row) {
        const saved = items.find(function (it) {
            const c = String(it.ItemCode || '').trim().toLowerCase();
            const n = String(it.ItemName || '').trim().toLowerCase();
            const rc = String(row.itemCode || '').trim().toLowerCase();
            const rn = String(row.itemName || '').trim().toLowerCase();
            return (c && rc && c === rc) || (n && rn && n === rn);
        });
        if (!saved) return;
        const cachedRate = costRateFromPersisted(saved.Rate);
        if (!cachedRate) return;
        if (!String(row.rate || '').trim()) row.rate = cachedRate;
    });
}

function applyCostingFormCache(masterCode, requestNo) {
    const code = parseIntOr0(masterCode);
    if (!code) return false;
    const cache = readReportCostCache();
    const reqKey = String(requestNo || '').trim().toUpperCase();
    const hit = cache['c:' + code] || (reqKey ? cache[reqKey] : null);
    if (!hit || parseIntOr0(hit.masterCode) !== code) return false;
    const cacheStatus = String(hit.costingStatus || '').trim().toUpperCase();
    if (page.loadedCosting) {
        applyCostingItemRatesFromCacheItems(hit.items);
        return true;
    }
    if (cacheStatus !== 'DRAFT') return false;
    const setAlways = function (id, val) {
        if (val == null || val === '') return;
        const el = document.getElementById(id);
        if (el) el.value = String(val);
    };
    setAlways('txtLabourRate', hit.labourRate);
    setAlways('txtCostManHours', hit.manHours);
    setAlways('txtVendorCharge', hit.vendor);
    setAlways('txtMiscCharge', hit.misc);
    if (hit.costCentre) selectOptionByValue('ddlCostCentre', hit.costCentre);
    if (hit.approvedByCode || hit.approvedBy) {
        renderApprovedBySelect(String(hit.approvedByCode || hit.approvedBy));
    }
    if (hit.glAccount) renderGlAccountSelect(String(hit.glAccount));
    applyCostingItemRatesFromCacheItems(hit.items);
    return true;
}

function rememberPostedCostForReport(masterCode, requestNo, totals) {
    rememberCostingFormCache(masterCode, requestNo, totals, { costingStatus: 'COSTED' });
}

/** Drop cached finance figures when request no. is reused for a different master code. */
function purgeStaleReportCostCacheForRequest(masterCode, requestNo) {
    const cache = readReportCostCache();
    if (!cache || !Object.keys(cache).length) return;
    const code = parseIntOr0(masterCode);
    const reqKey = String(requestNo || '').trim().toUpperCase();
    let changed = false;
    if (reqKey && cache[reqKey]) {
        const cachedCode = parseIntOr0(cache[reqKey].masterCode);
        if (code <= 0 || cachedCode <= 0 || cachedCode !== code) {
            delete cache[reqKey];
            changed = true;
        }
    }
    if (code > 0 && cache['c:' + code]) {
        const entry = cache['c:' + code];
        if (parseIntOr0(entry.masterCode) !== code) {
            delete cache['c:' + code];
            changed = true;
        }
    }
    if (changed) writeReportCostCache(cache);
}

function clearReportCostCacheForRequest(masterCode, requestNo) {
    const cache = readReportCostCache();
    const reqKey = String(requestNo || '').trim().toUpperCase();
    const code = parseIntOr0(masterCode);
    let changed = false;
    if (reqKey && cache[reqKey]) {
        delete cache[reqKey];
        changed = true;
    }
    if (code > 0 && cache['c:' + code]) {
        delete cache['c:' + code];
        changed = true;
    }
    if (changed) writeReportCostCache(cache);
}

function invalidateMaintenanceReportClientCache() {
    page.reportListFetched = false;
    page.reportDisplaySummary = null;
    page.reportDisplayRows = null;
    page.reportDisplayTotals = null;
    page.reportLastFilteredItems = null;
}

/** Only merge posted-cost cache for requests that are in the cost / closure pipeline — not fresh raises. */
function reportCostCacheEligibleListItem(item) {
    if (!item) return false;
    const costingStatus = String(scheduleField(item, ['CostingStatus', 'costingStatus']) || '').trim().toUpperCase();
    if (costingStatus === 'COSTED') return true;
    const closure = String(scheduleField(item, ['ClosureStatus', 'closureStatus']) || '').trim().toLowerCase();
    if (closure === 'costed' || closure === 'casted' || closure === 'completed' || closure === 'closed') {
        return true;
    }
    const queueStatus = String(scheduleField(item, ['Status', 'status']) || '').trim().toLowerCase();
    if (queueStatus === 'costed' || queueStatus.indexOf('await') >= 0) return true;
    return false;
}

function reportCostCacheHitForListItem(item, cache) {
    if (!item || !cache) return null;
    const req = String(scheduleField(item, ['RequestNo', 'requestNo']) || '').trim().toUpperCase();
    const code = parseIntOr0(scheduleField(item, ['Code', 'code']));
    let hit = null;
    if (code > 0 && cache['c:' + code]) hit = cache['c:' + code];
    else if (req && cache[req]) hit = cache[req];
    if (!hit) return null;
    const cachedCode = parseIntOr0(hit.masterCode);
    if (cachedCode > 0 && code > 0 && cachedCode !== code) return null;
    if (cachedCode > 0 && code <= 0) return null;
    if (!reportCostCacheEligibleListItem(item)) return null;
    return hit;
}

function reportCostCacheEligibleReportRow(row) {
    if (!row || typeof row !== 'object') return false;
    if (reportRowIsCosted(row)) return true;
    const status = String(row.ReportStatus || row.Status || row.status || '').trim().toLowerCase();
    if (status === 'costed' || status === 'casted' || status.indexOf('await') >= 0) return true;
    const costingStatus = String(row.CostingStatus || row.costingStatus || '').trim().toUpperCase();
    if (costingStatus === 'COSTED') return true;
    if (status === 'open' || status === 'pending' || status === '' || status.indexOf('progress') >= 0) {
        return false;
    }
    return false;
}

function maintenanceListItemHasCostFigures(item) {
    const parts = num(scheduleField(item, ['PartsCost', 'partsCost']));
    const labour = num(scheduleField(item, ['LabourCost', 'labourCost']));
    const total = num(scheduleField(item, ['TotalCost', 'totalCost']));
    const vendor = num(scheduleField(item, ['VendorAmcCharge', 'vendorAmcCharge', 'VendorCharge', 'vendorCharge']));
    const misc = num(scheduleField(item, ['OtherMiscCharge', 'otherMiscCharge', 'MiscCharge', 'miscCharge']));
    return parts > 0 || labour > 0 || vendor > 0 || misc > 0 || total > 0;
}

function applyReportCostCacheToList(list) {
    const cache = readReportCostCache();
    if (!cache || !Object.keys(cache).length) return list || [];
    return (list || []).map(function (item) {
        if (!item || maintenanceListItemHasCostFigures(item)) return item;
        const hit = reportCostCacheHitForListItem(item, cache);
        if (!hit) return item;
        return mergeCostingRecordIntoListItem(item, {
            PartsCost: hit.parts,
            LabourCost: hit.labour,
            VendorAmcCharge: hit.vendor,
            OtherMiscCharge: hit.misc,
            TotalCost: hit.total,
            CostingStatus: hit.costingStatus || 'COSTED'
        });
    });
}

function mergeCostingRecordIntoListItem(item, costRow) {
    if (!item) return item;
    if (!costRow || typeof costRow !== 'object') return item;
    const out = Object.assign({}, item);
    function copyField(sourceKeys, targetKey) {
        const value = scheduleField(costRow, sourceKeys);
        if (value != null && String(value).trim() !== '') out[targetKey] = value;
    }
    copyField(['PartsCost', 'partsCost'], 'PartsCost');
    copyField(['LabourCost', 'labourCost'], 'LabourCost');
    copyField(['VendorAmcCharge', 'vendorAmcCharge', 'VendorCharge', 'vendorCharge'], 'VendorAmcCharge');
    copyField(['OtherMiscCharge', 'otherMiscCharge', 'MiscCharge', 'miscCharge'], 'OtherMiscCharge');
    copyField(['TotalCost', 'totalCost'], 'TotalCost');
    copyField(['CostingStatus', 'costingStatus'], 'CostingStatus');
    const vendor = num(out.VendorAmcCharge);
    const misc = num(out.OtherMiscCharge);
    if (vendor || misc) out.OtherCost = vendor + misc;
    copyField(['OtherCost', 'otherCost'], 'OtherCost');
    return out;
}

function maintenanceListItemNeedsCostingFetch(item) {
    if (!item || maintenanceListItemHasCostFigures(item)) return false;
    const costingStatus = String(scheduleField(item, ['CostingStatus', 'costingStatus']) || '').trim().toUpperCase();
    if (costingStatus === 'COSTED') return true;
    const closure = String(scheduleField(item, ['ClosureStatus', 'closureStatus', 'Status', 'status']) || '').trim().toLowerCase();
    if (closure === 'costed' || closure === 'casted') return true;
    const status = reportStatusFromMaintenanceItem(item);
    const lower = String(status || '').trim().toLowerCase();
    return lower === 'costed' || lower === 'casted';
}

function maintenanceRequestDowntimeHours(item) {
    if (!item || typeof item !== 'object') return 0;
    const stored = num(scheduleField(item, [
        'EffectiveDowntimeHours', 'effectiveDowntimeHours',
        'ClosureDowntime', 'closureDowntime', 'Downtime', 'downtime'
    ]));
    if (stored > 0) return stored;
    const start = parseApiDateTime(
        scheduleField(item, ['ActualStartDate', 'actualStartDate', 'ActualStart', 'actualStart']),
        scheduleField(item, ['ActualStartTime', 'actualStartTime'])
    );
    const end = parseApiDateTime(
        scheduleField(item, ['ActualEnd', 'actualEnd', 'ActualEndDate', 'actualEndDate']),
        scheduleField(item, ['ActualEndTime', 'actualEndTime'])
    );
    if (start && end && end >= start) {
        const hours = (end.getTime() - start.getTime()) / 36e5;
        if (hours > 0) return Math.round(hours * 10) / 10;
    }
    const manHoursSpent = num(scheduleField(item, ['ManHoursSpent', 'manHoursSpent']));
    if (manHoursSpent > 0) return manHoursSpent;
    const costingManHours = num(scheduleField(item, ['CostingManHours', 'costingManHours', 'ManHours', 'manHours']));
    if (costingManHours > 0) return costingManHours;
    const targetDown = num(scheduleField(item, ['EsTargetDowntime', 'esTargetDowntime']));
    if (targetDown > 0) return targetDown;
    const machineDown = num(scheduleField(item, ['EsMachineStatusDowntime', 'esMachineStatusDowntime']));
    if (machineDown > 0) return machineDown;
    return 0;
}

function maintenanceRequestEligibleForDowntimeAvg(item) {
    if (!item) return false;
    if (maintenanceRequestIsClosedForReport(item)) return true;
    const status = String(reportStatusFromMaintenanceItem(item) || '').trim().toLowerCase();
    if (status === 'costed' || status === 'casted') return true;
    if (status.indexOf('await') !== -1) return true;
    if (status === 'pending' || status === 'completed' || status === 'closed') return true;
    return false;
}

function maintenanceListItemNeedsReportDetailFetch(item) {
    if (!item) return false;
    if (maintenanceListItemNeedsCostingFetch(item)) return true;
    if (!maintenanceRequestEligibleForDowntimeAvg(item)) return false;
    return maintenanceRequestDowntimeHours(item) <= 0;
}

function extractMasterRowFromDetail(detail) {
    const normalized = normalizeMaintenanceRequestDetail(detail);
    const master = normalized.master || [];
    return master.length ? master[0] : null;
}

function mergeMasterTimingIntoListItem(item, masterRow, costRow) {
    if (!item) return item;
    let out = Object.assign({}, item);
    if (masterRow && typeof masterRow === 'object') {
        function copyFromMaster(sourceKeys, targetKey) {
            const value = scheduleField(masterRow, sourceKeys);
            if (value != null && String(value).trim() !== '') out[targetKey] = value;
        }
        copyFromMaster(['ClosureDowntime', 'closureDowntime'], 'ClosureDowntime');
        copyFromMaster(['ActualStartDate', 'actualStartDate'], 'ActualStartDate');
        copyFromMaster(['ActualEnd', 'actualEnd'], 'ActualEnd');
        copyFromMaster(['ManHoursSpent', 'manHoursSpent'], 'ManHoursSpent');
        copyFromMaster(['EsTargetDowntime', 'esTargetDowntime'], 'EsTargetDowntime');
        copyFromMaster(['EsMachineStatusDowntime', 'esMachineStatusDowntime'], 'EsMachineStatusDowntime');
    }
    if (costRow && typeof costRow === 'object') {
        const manHours = scheduleField(costRow, ['ManHours', 'manHours']);
        if (manHours != null && String(manHours).trim() !== '') {
            out.CostingManHours = manHours;
            if (!out.ManHours) out.ManHours = manHours;
        }
    }
    out.EffectiveDowntimeHours = maintenanceRequestDowntimeHours(out);
    return out;
}

function computeReportAvgDowntimeHours(items) {
    let downtimeSum = 0;
    let downtimeCount = 0;
    (items || []).forEach(function (item) {
        if (!maintenanceRequestEligibleForDowntimeAvg(item)) return;
        const down = maintenanceRequestDowntimeHours(item);
        if (down > 0) {
            downtimeSum += down;
            downtimeCount += 1;
        }
    });
    return downtimeCount > 0 ? downtimeSum / downtimeCount : 0;
}

function extractCostingRowFromDetail(detail) {
    const normalized = normalizeMaintenanceRequestDetail(detail);
    const rows = normalized.costing || [];
    if (rows.length) return rows[0];
    const list = listFromApiResponse(detail);
    for (let i = 0; i < list.length; i++) {
        const row = list[i];
        if (!row || typeof row !== 'object') continue;
        if (isMaintenanceRequestCostingRow(row)) return row;
    }
    return null;
}

function enrichMaintenanceListWithCosting(list) {
    const items = applyReportCostCacheToList(list || []);
    const pending = [];
    items.forEach(function (item, index) {
        if (!maintenanceListItemNeedsReportDetailFetch(item)) return;
        const code = parseIntOr0(scheduleField(item, ['Code', 'code', 'MaintenanceRequestMaster_Code']));
        if (code <= 0) return;
        pending.push({ index: index, code: code });
    });
    if (!pending.length) return Promise.resolve(items);

    return Promise.all(pending.map(function (entry) {
        return MaintenanceRequestService.GetMaintenanceRequestByCode(entry.code).then(function (detail) {
            return {
                index: entry.index,
                masterRow: extractMasterRowFromDetail(detail),
                costRow: extractCostingRowFromDetail(detail)
            };
        }).catch(function () {
            return null;
        });
    })).then(function (results) {
        const merged = items.slice();
        (results || []).forEach(function (result) {
            if (!result || result.index < 0) return;
            let row = merged[result.index];
            if (result.costRow) row = mergeCostingRecordIntoListItem(row, result.costRow);
            row = mergeMasterTimingIntoListItem(row, result.masterRow, result.costRow);
            merged[result.index] = row;
        });
        return merged;
    });
}

function maintenanceRequestAnchorDate(item) {
    const raw = scheduleField(item, ['RequestDate', 'requestDate', 'CreatedOn', 'createdOn', 'EntryDate', 'entryDate']);
    return parseApiDate(raw);
}

function reportStatusFromMaintenanceItem(item) {
    const costingStatus = String(scheduleField(item, ['CostingStatus', 'costingStatus']) || '').trim().toUpperCase();
    const closureStatus = String(scheduleField(item, ['ClosureStatus', 'closureStatus', 'Status', 'status']) || '').trim();
    const closureLower = closureStatus.toLowerCase();
    if (costingStatus === 'COSTED') return 'Costed';
    if (closureLower === 'costed' || closureLower === 'casted') return 'Costed';
    if (closureLower === 'completed' || closureLower === 'closed') return 'Awaiting cost';
    if (closureLower.indexOf('progress') !== -1) return 'In Progress';
    if (!closureStatus) return 'Open';
    return closureStatus;
}

function maintenanceRequestIsClosedForReport(item) {
    const costingStatus = String(scheduleField(item, ['CostingStatus', 'costingStatus']) || '').trim().toUpperCase();
    const closureStatus = String(scheduleField(item, ['ClosureStatus', 'closureStatus']) || '').trim();
    const closureLower = closureStatus.toLowerCase();
    if (costingStatus === 'COSTED') return true;
    if (closureLower === 'costed' || closureLower === 'completed' || closureLower === 'closed') return true;
    return false;
}

function maintenanceRequestCostsFromItem(item, isCosted) {
    const parts = num(scheduleField(item, ['PartsCost', 'partsCost']));
    const labour = num(scheduleField(item, ['LabourCost', 'labourCost']));
    const vendor = num(scheduleField(item, ['VendorAmcCharge', 'vendorAmcCharge', 'VendorCharge', 'vendorCharge']));
    const misc = num(scheduleField(item, ['OtherMiscCharge', 'otherMiscCharge', 'MiscCharge', 'miscCharge']));
    const other = vendor + misc;
    let total = num(scheduleField(item, ['TotalCost', 'totalCost']));
    if (!total) total = parts + labour + other;
    if (!isCosted) {
        return { parts: 0, labour: 0, other: 0, total: 0 };
    }
    return { parts: parts, labour: labour, other: other, total: total };
}

function mapMaintenanceItemToReportPayload(item) {
    const status = reportStatusFromMaintenanceItem(item);
    const isCosted = reportRowIsCosted({
        ReportStatus: status,
        Status: status,
        CostingStatus: scheduleField(item, ['CostingStatus', 'costingStatus']),
        IsCosted: scheduleField(item, ['IsCosted', 'isCosted'])
    });
    const costs = maintenanceRequestCostsFromItem(item, isCosted);
    const machine = scheduleField(item, [
        'Machine', 'MachineNo', 'MachineName', 'machine', 'Desp', 'desp'
    ]) || '';
    return {
        RequestNo: scheduleField(item, ['RequestNo', 'requestNo', 'EntryNo']) || '',
        Machine: machine,
        RequestType: scheduleField(item, ['RequestType', 'requestType', 'Type']) || '',
        Priority: scheduleField(item, ['Priority', 'priority', 'PriorityName']) || '',
        ReportStatus: status,
        PartsCost: costs.parts,
        LabourCost: costs.labour,
        OtherCost: costs.other,
        TotalCost: costs.total,
        CostedRows: isCosted ? 1 : 0,
        ClosureDowntime: maintenanceRequestDowntimeHours(item),
        IsClosed: maintenanceRequestIsClosedForReport(item) ? 1 : 0
    };
}

function aggregateReportPayloadByPriority(rows) {
    const buckets = {};
    rows.forEach(function (row) {
        const key = String(row.Priority || '').trim() || '(No priority)';
        if (!buckets[key]) {
            buckets[key] = {
                Priority: key,
                count: 0,
                parts: 0,
                labour: 0,
                other: 0,
                total: 0,
                costedRows: 0
            };
        }
        const bucket = buckets[key];
        bucket.count += 1;
        bucket.parts += num(row.PartsCost);
        bucket.labour += num(row.LabourCost);
        bucket.other += num(row.OtherCost);
        bucket.total += num(row.TotalCost);
        bucket.costedRows += num(row.CostedRows) >= 1 ? 1 : 0;
    });
    return Object.keys(buckets).sort().map(function (key) {
        const bucket = buckets[key];
        return {
            RequestNo: '',
            Machine: bucket.Priority,
            RequestType: '',
            Priority: bucket.Priority,
            ReportStatus: String(bucket.count),
            PartsCost: bucket.parts,
            LabourCost: bucket.labour,
            OtherCost: bucket.other,
            TotalCost: bucket.total,
            CostedRows: bucket.costedRows >= 1 ? 1 : 0
        };
    });
}

function buildClientCostStockReport(list, fromText, toText, machineCode, groupBy) {
    const from = parseDisplayDate(fromText);
    const to = parseDisplayDate(toText);
    const machineFilter = parseIntOr0(machineCode);
    const startOfFrom = from
        ? new Date(from.getFullYear(), from.getMonth(), from.getDate(), 0, 0, 0, 0)
        : null;
    const endOfTo = to
        ? new Date(to.getFullYear(), to.getMonth(), to.getDate(), 23, 59, 59, 999)
        : null;
    const normalizedGroup = String(groupBy || 'Machine').trim().toLowerCase();

    const filtered = (list || []).filter(function (item) {
        if (!item || typeof item !== 'object') return false;
        const code = parseIntOr0(scheduleField(item, ['Code', 'code', 'MaintenanceRequestMaster_Code']));
        if (code <= 0) return false;
        const anchor = maintenanceRequestAnchorDate(item);
        if (startOfFrom && anchor && anchor < startOfFrom) return false;
        if (endOfTo && anchor && anchor > endOfTo) return false;
        const mc = parseIntOr0(scheduleField(item, ['MachineMaster_Code', 'machineMaster_Code']));
        if (machineFilter > 0 && mc !== machineFilter) return false;
        return true;
    });

    let rows = filtered.map(mapMaintenanceItemToReportPayload).filter(function (row) {
        return String(row.RequestNo || '').trim() !== '';
    });

    if (normalizedGroup === 'priority') {
        rows = aggregateReportPayloadByPriority(rows);
    } else if (normalizedGroup === 'storeitem') {
        rows = rows.filter(function (row) { return num(row.PartsCost) > 0; });
    }

    const requestCount = filtered.length;
    const closedCount = filtered.filter(maintenanceRequestIsClosedForReport).length;
    const openCount = Math.max(0, requestCount - closedCount);
    const closedPercent = requestCount > 0 ? (100 * closedCount / requestCount) : 0;
    let totalMaintCost = 0;
    filtered.forEach(function (item) {
        const row = mapMaintenanceItemToReportPayload(item);
        if (num(row.CostedRows) >= 1) totalMaintCost += num(row.TotalCost);
    });
    const avgDowntime = computeReportAvgDowntimeHours(filtered);

    let costedParts = 0;
    let costedLabour = 0;
    let costedOther = 0;
    let costedTotal = 0;
    let costedRowCount = 0;
    filtered.forEach(function (item) {
        const row = mapMaintenanceItemToReportPayload(item);
        if (num(row.CostedRows) < 1) return;
        costedRowCount += 1;
        costedParts += num(row.PartsCost);
        costedLabour += num(row.LabourCost);
        costedOther += num(row.OtherCost);
        costedTotal += num(row.TotalCost);
    });

    return {
        summary: {
            RequestsInRange: requestCount,
            OpenCount: openCount,
            ClosedCount: closedCount,
            ClosedPercent: closedPercent,
            TotalMaintCost: totalMaintCost,
            AvgDowntimeHours: avgDowntime,
            PeriodLabel: reportPeriodLabelFromFilters()
        },
        rows: rows,
        totals: {
            RequestNo: 'Total (costed)',
            PartsCost: costedParts,
            LabourCost: costedLabour,
            OtherCost: costedOther,
            TotalCost: costedTotal,
            CostedRows: costedRowCount
        },
    };
}

function loadReportFromMaintenanceListFallback(fromText, toText, machine, groupBy) {
    return MaintenanceRequestService.GetMaintenanceRequestList().then(function (response) {
        const list = listFromApiResponse(response);
        if (!list.length) {
            return { summary: {}, rows: [], totals: {} };
        }
        return enrichMaintenanceListWithCosting(list).then(function (enriched) {
            page.reportLastFilteredItems = enriched;
            return buildClientCostStockReport(enriched, fromText, toText, machine, groupBy);
        });
    });
}

function reportRowHasMoneyFigures(row) {
    if (!row || typeof row !== 'object') return false;
    const parts = num(scheduleField(row, ['PartsCost', 'partsCost', 'Parts', 'parts']));
    const labour = num(scheduleField(row, ['LabourCost', 'labourCost', 'Labour', 'labour']));
    let other = num(scheduleField(row, ['OtherCost', 'otherCost', 'Other', 'other']));
    if (!other) {
        other = num(scheduleField(row, ['VendorAmcCharge', 'vendorAmcCharge']))
            + num(scheduleField(row, ['OtherMiscCharge', 'otherMiscCharge']));
    }
    const total = num(scheduleField(row, ['TotalCost', 'totalCost', 'Total', 'total']));
    return parts > 0 || labour > 0 || other > 0 || total > 0;
}

function reportRowNeedsCostEnrichment(row) {
    return !!(row && reportRowIsCosted(row) && !reportRowHasMoneyFigures(row));
}

function recomputeReportTotalsFromRows(normalized) {
    const base = normalized && typeof normalized === 'object' ? normalized : { summary: {}, rows: [], totals: {} };
    const rows = asList(base.rows);
    let costedParts = 0;
    let costedLabour = 0;
    let costedOther = 0;
    let costedTotal = 0;
    let costedCount = 0;
    rows.forEach(function (row) {
        if (!reportRowIsCosted(row)) return;
        const mapped = mapReportRow(row);
        if (!mapped) return;
        costedCount += 1;
        costedParts += mapped.parts;
        costedLabour += mapped.labour;
        costedOther += mapped.other;
        costedTotal += mapped.total;
    });
    const summary = Object.assign({}, reportPayloadObject(base.summary));
    if (costedTotal > 0 || costedCount > 0) {
        summary.TotalMaintCost = costedTotal;
    }
    const totals = Object.assign({}, reportPayloadObject(base.totals), {
        RequestNo: 'Total (costed)',
        PartsCost: costedParts,
        LabourCost: costedLabour,
        OtherCost: costedOther,
        TotalCost: costedTotal,
        CostedRows: costedCount
    });
    return { summary: summary, rows: rows, totals: totals };
}

function mergeReportPayloadWithListCosts(apiPayload) {
    const normalized = normalizeCostStockReportResponse(apiPayload);
    const needsEnrich = (normalized.rows || []).some(reportRowNeedsCostEnrichment);
    if (!needsEnrich) {
        return Promise.resolve(apiPayload);
    }

    return MaintenanceRequestService.GetMaintenanceRequestList().then(function (listResp) {
        const list = applyReportCostCacheToList(listFromApiResponse(listResp));
        const byReq = {};
        const byCode = {};
        list.forEach(function (item) {
            const req = String(scheduleField(item, ['RequestNo', 'requestNo']) || '').trim().toUpperCase();
            const code = parseIntOr0(scheduleField(item, ['Code', 'code', 'MaintenanceRequestMaster_Code']));
            if (req) byReq[req] = item;
            if (code > 0) byCode[code] = item;
        });
        const rows = (normalized.rows || []).map(function (row) {
            if (!reportRowNeedsCostEnrichment(row)) return row;
            const req = String(scheduleField(row, ['RequestNo', 'requestNo']) || '').trim().toUpperCase();
            const code = parseIntOr0(scheduleField(row, ['Code', 'code', 'MaintenanceRequestMaster_Code']));
            const hit = (req && byReq[req]) || (code > 0 && byCode[code]);
            if (!hit) return row;
            let merged = mergeCostingRecordIntoListItem(row, hit);
            if (!reportRowHasMoneyFigures(merged)) {
                const costs = maintenanceRequestCostsFromItem(merged, true);
                merged = Object.assign({}, merged, {
                    PartsCost: costs.parts,
                    LabourCost: costs.labour,
                    OtherCost: costs.other,
                    TotalCost: costs.total
                });
            }
            merged.ReportStatus = merged.ReportStatus || row.ReportStatus || 'Costed';
            merged.Status = merged.Status || merged.ReportStatus;
            merged.CostedRows = 1;
            merged.IsCosted = 1;
            return merged;
        });
        return recomputeReportTotalsFromRows({ summary: normalized.summary, rows: rows, totals: normalized.totals });
    }).catch(function () {
        return apiPayload;
    });
}

function reportCostCacheHitForRow(row) {
    const cache = readReportCostCache();
    if (!cache || !Object.keys(cache).length || !reportCostCacheEligibleReportRow(row)) return null;
    const req = String(row.RequestNo || row.requestNo || '').trim().toUpperCase();
    const code = parseIntOr0(row.Code || row.code || row.MaintenanceRequestMaster_Code);
    let hit = null;
    if (code > 0 && cache['c:' + code]) hit = cache['c:' + code];
    else if (req && cache[req]) hit = cache[req];
    if (!hit) return null;
    const cachedCode = parseIntOr0(hit.masterCode);
    if (cachedCode > 0 && code > 0 && cachedCode !== code) return null;
    if (cachedCode > 0 && code <= 0) return null;
    return hit;
}

function applyReportCostCacheToNormalizedReport(normalized) {
    const base = normalized && typeof normalized === 'object' ? normalized : { summary: {}, rows: [], totals: {} };
    const rows = asList(base.rows).map(function (row) {
        if (!row || typeof row !== 'object') return row;
        if (reportRowHasMoneyFigures(row)) return row;
        const hit = reportCostCacheHitForRow(row);
        if (!hit) return row;
        const merged = Object.assign({}, row);
        merged.PartsCost = hit.parts;
        merged.LabourCost = hit.labour;
        merged.OtherCost = hit.other;
        merged.TotalCost = hit.total;
        merged.CostingStatus = 'COSTED';
        merged.ReportStatus = 'Costed';
        merged.Status = 'Costed';
        merged.CostedRows = 1;
        merged.IsCosted = 1;
        return merged;
    });
    let costedParts = 0;
    let costedLabour = 0;
    let costedOther = 0;
    let costedTotal = 0;
    let costedCount = 0;
    rows.forEach(function (row) {
        if (!reportRowIsCosted(row)) return;
        costedCount += 1;
        costedParts += num(row.PartsCost);
        costedLabour += num(row.LabourCost);
        costedOther += num(row.OtherCost);
        costedTotal += num(row.TotalCost);
    });
    const summary = Object.assign({}, reportPayloadObject(base.summary));
    if (costedTotal > 0 || costedCount > 0) {
        summary.TotalMaintCost = costedTotal;
    }
    const totals = Object.assign({}, reportPayloadObject(base.totals), {
        RequestNo: 'Total (costed)',
        PartsCost: costedParts,
        LabourCost: costedLabour,
        OtherCost: costedOther,
        TotalCost: costedTotal,
        CostedRows: costedCount
    });
    return recomputeReportTotalsFromRows({ summary: summary, rows: rows, totals: totals });
}

function applyCostStockReportPayload(payload) {
    let normalized = normalizeCostStockReportResponse(payload);
    normalized = applyReportCostCacheToNormalizedReport(normalized);
    normalized = recomputeReportTotalsFromRows(normalized);
  const summary = reportPayloadObject(normalized.summary);
    const avgExisting = num(summary.AvgDowntimeHours != null ? summary.AvgDowntimeHours : summary.avgDowntimeHours);
    if (avgExisting <= 0 && page.reportLastFilteredItems && page.reportLastFilteredItems.length) {
        summary.AvgDowntimeHours = computeReportAvgDowntimeHours(page.reportLastFilteredItems);
    } else if (avgExisting <= 0 && normalized.rows && normalized.rows.length) {
        summary.AvgDowntimeHours = computeReportAvgDowntimeHours(normalized.rows);
    }
    normalized.summary = summary;
    const rows = normalized.rows.map(function (item) { return mapReportRow(item); }).filter(Boolean);
    page.reportListFetched = true;
    page.reportDisplaySummary = summary;
    page.reportDisplayRows = rows;
    page.reportDisplayTotals = normalized.totals;
    paintReportKpis(summary);
    paintReport(rows, normalized.totals);
}

function reportApiErrorMessage(err) {
    if (!err || !err.xhr) return '';
    const xhr = err.xhr;
    if (xhr.responseJSON) {
        const body = xhr.responseJSON;
        return String(body.Msg || body.msg || body.message || body.title || '').trim();
    }
    const text = String(xhr.responseText || '').trim();
    if (!text) return '';
    if (text.length > 220) return text.slice(0, 220) + '…';
    return text;
}

function normalizeCostStockReportResponse(response) {
    const root = response && typeof response === 'object' ? response : {};
    if (root.summary || root.rows || root.totals || root.Summary || root.Rows || root.Totals) {
        return {
            summary: reportPayloadObject(root.summary || root.Summary),
            rows: asList(root.rows || root.Rows),
            totals: reportPayloadObject(root.totals || root.Totals)
        };
    }

    const list = asList(response);
    let summary = {};
    let totals = {};
    const rows = [];
    list.forEach(function (item) {
        if (!item || typeof item !== 'object') return;
        if (item.RequestsInRange != null || item.requestsInRange != null) {
            summary = item;
            return;
        }
        const requestNo = String(item.RequestNo || item.requestNo || '').trim();
        if (requestNo === 'Total (costed)') {
            totals = item;
            return;
        }
        rows.push(item);
    });
    return { summary: summary, rows: rows, totals: totals };
}

function reportStatusCell(status) {
    const text = String(status || 'Open').trim();
    const lower = text.toLowerCase();
    let tone = 'is-default';
    if (lower === 'costed') tone = 'is-costed';
    else if (lower.indexOf('await') !== -1) tone = 'is-awaiting-cost';
    else if (lower.indexOf('progress') !== -1) tone = 'is-in-progress';
    else {
        const meta = openStatusMeta(text);
        tone = meta.tone;
    }
    return '<span class="mr-status-pill ' + esc(tone) + '">' + esc(text) + '</span>';
}

function formatRupeeCompact(value) {
    const amount = num(value);
    if (amount >= 10000000) return '₹' + (amount / 10000000).toFixed(2).replace(/\.00$/, '') + 'Cr';
    if (amount >= 100000) return '₹' + (amount / 100000).toFixed(2).replace(/\.00$/, '') + 'L';
    if (amount >= 1000) return '₹' + (amount / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
    return rupee(amount);
}

function reportRowIsCosted(item) {
    if (!item || typeof item !== 'object') return false;
    const flag = item.CostedRows != null ? item.CostedRows : (item.IsCosted != null ? item.IsCosted : item.isCosted);
    if (flag != null && String(flag).trim() !== '') {
        const n = Number(flag);
        if (n >= 1) return true;
        if (n === 0) return false;
    }
    const status = String(item.ReportStatus || item.Status || item.status || '').trim().toLowerCase();
    if (status === 'costed' || status === 'casted') return true;
    const costingStatus = String(item.CostingStatus || item.costingStatus || '').trim().toUpperCase();
    return costingStatus === 'COSTED';
}

function mapReportRow(item, options) {
    options = options || {};
    if (!item || typeof item !== 'object') return null;
    const parts = num(scheduleField(item, ['PartsCost', 'partsCost', 'Parts', 'parts']));
    const labour = num(scheduleField(item, ['LabourCost', 'labourCost', 'Labour', 'labour']));
    let other = num(scheduleField(item, ['OtherCost', 'otherCost', 'Other', 'other']));
    if (!other) {
        other = num(scheduleField(item, ['VendorAmcCharge', 'vendorAmcCharge']))
            + num(scheduleField(item, ['OtherMiscCharge', 'otherMiscCharge']));
    }
    let total = num(scheduleField(item, ['TotalCost', 'totalCost', 'Total', 'total']));
    if (!total) total = parts + labour + other;
    const status = scheduleField(item, ['ReportStatus', 'Status', 'status']) || '';
    const requestType = scheduleField(item, ['RequestType', 'Type', 'requestType']) || '';
    const isCosted = options.forceCosted === true || reportRowIsCosted(item);
    return {
        requestNo: item.RequestNo || item.requestNo || item.EntryNo || '',
        requestDate: item.RequestDate || item.Date || item.requestDate || '',
        requestType: requestType,
        machine: item.Machine || item.MachineName || item.MachineNo || item.machine || '',
        priority: item.Priority || item.priority || '',
        status: status,
        parts: parts,
        labour: labour,
        other: other,
        total: total,
        isCosted: isCosted,
        isTotalRow: !!options.isTotalRow
    };
}

function reportMoneyDisplay(value) {
    const amount = num(value);
    if (Math.abs(amount - Math.round(amount)) < 0.005) {
        return amount.toLocaleString('en-IN', { maximumFractionDigits: 0 });
    }
    return moneyText(value);
}

function reportMoneyCell(value, isCosted) {
    if (!isCosted) return '—';
    return reportMoneyDisplay(value);
}

function paintReportKpis(summary) {
    const sum = summary && typeof summary === 'object' ? summary : {};
    const requests = parseIntOr0(sum.RequestsInRange != null ? sum.RequestsInRange : sum.requestsInRange);
    const openCount = parseIntOr0(sum.OpenCount != null ? sum.OpenCount : sum.openCount);
    const closedCount = parseIntOr0(sum.ClosedCount != null ? sum.ClosedCount : sum.closedCount);
    const closedPct = num(sum.ClosedPercent != null ? sum.ClosedPercent : sum.closedPercent);
    const totalCost = num(sum.TotalMaintCost != null ? sum.TotalMaintCost : sum.totalMaintCost);
    const avgDown = num(sum.AvgDowntimeHours != null ? sum.AvgDowntimeHours : sum.avgDowntimeHours);
    const period = scheduleField(sum, ['PeriodLabel', 'periodLabel']) || '';

    const elReq = document.getElementById('mrKpiReportRequests');
    if (elReq) elReq.textContent = String(requests);
    const elOpenSub = document.getElementById('mrKpiReportOpenSub');
    if (elOpenSub) elOpenSub.textContent = '· ' + openCount + ' open';
    const elClosed = document.getElementById('mrKpiReportClosed');
    if (elClosed) elClosed.textContent = String(closedCount);
    const elPct = document.getElementById('mrKpiReportClosedPct');
    if (elPct) elPct.textContent = '· ' + Math.round(closedPct) + '%';
    const elCost = document.getElementById('mrKpiReportTotalCost');
    if (elCost) elCost.textContent = formatRupeeCompact(totalCost);
    const elDown = document.getElementById('mrKpiReportAvgDown');
    if (elDown) elDown.textContent = (avgDown > 0 ? avgDown.toFixed(1) : '0') + ' hrs';
    const elPeriod = document.getElementById('mrReportPeriodLabel');
    if (elPeriod) elPeriod.textContent = period || reportPeriodLabelFromFilters();
}

function paintReport(rows, totals) {
    const body = document.getElementById('tblReportBody');
    const empty = document.getElementById('mrReportEmpty');
    const wrap = document.getElementById('mrReportTableWrap');
    if (!body || !empty) return;

    page.reportExportRows = (rows || []).slice();

    if (!rows || !rows.length) {
        body.innerHTML = '';
        empty.hidden = false;
        if (wrap) wrap.hidden = true;
        document.getElementById('mrReportCount').textContent = '0 rows';
        return;
    }
    empty.hidden = true;
    if (wrap) wrap.hidden = false;
    document.getElementById('mrReportCount').textContent = rows.length + (rows.length === 1 ? ' row' : ' rows');

    let html = rows.map(function (row) {
        const priClass = priorityClass(row.priority);
        return '<tr>'
            + '<td class="col-report-req"><strong>' + esc(row.requestNo) + '</strong></td>'
            + '<td class="col-report-machine">' + esc(row.machine) + '</td>'
            + '<td class="col-report-type">' + esc(row.requestType) + '</td>'
            + '<td class="col-report-priority"><span class="mr-pri ' + priClass + '"><i></i>' + esc(row.priority || '—') + '</span></td>'
            + '<td class="col-report-status">' + reportStatusCell(row.status) + '</td>'
            + '<td class="col-report-parts num">' + reportMoneyCell(row.parts, row.isCosted) + '</td>'
            + '<td class="col-report-labour num">' + reportMoneyCell(row.labour, row.isCosted) + '</td>'
            + '<td class="col-report-other num">' + reportMoneyCell(row.other, row.isCosted) + '</td>'
            + '<td class="col-report-total num">' + reportMoneyCell(row.total, row.isCosted) + '</td>'
            + '</tr>';
    }).join('');

    const totalRow = totals && typeof totals === 'object'
        ? mapReportRow(totals, { forceCosted: true, isTotalRow: true })
        : null;
    if (totalRow && (totalRow.parts || totalRow.labour || totalRow.other || totalRow.total)) {
        totalRow.requestNo = 'Total (costed)';
        totalRow.machine = '';
        totalRow.requestType = '';
        totalRow.priority = '';
        totalRow.status = '';
        page.reportExportRows.push(totalRow);
        html += '<tr class="mr-report-total-row">'
            + '<td class="col-report-req"><strong>' + esc(totalRow.requestNo) + '</strong></td>'
            + '<td class="col-report-machine"></td>'
            + '<td class="col-report-type"></td>'
            + '<td class="col-report-priority"></td>'
            + '<td class="col-report-status"></td>'
            + '<td class="col-report-parts num">' + reportMoneyDisplay(totalRow.parts) + '</td>'
            + '<td class="col-report-labour num">' + reportMoneyDisplay(totalRow.labour) + '</td>'
            + '<td class="col-report-other num">' + reportMoneyDisplay(totalRow.other) + '</td>'
            + '<td class="col-report-total num is-total">' + reportMoneyDisplay(totalRow.total) + '</td>'
            + '</tr>';
    }

    body.innerHTML = html;
    if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(refreshReportColumnResize);
    } else {
        refreshReportColumnResize();
    }
}

function loadReport(forceReload, options) {
    options = options || {};
    if (forceReload && typeof forceReload === 'object') {
        options = forceReload;
        forceReload = false;
    }
    const silent = !!options.silent;
    const tabSwitch = !!options.tabSwitch;
    const filterRefresh = !!options.filterRefresh;
    const useOverlayLoader = !silent && !tabSwitch && !filterRefresh && !mrIsSingleReportPage();
    const fromText = valueOf('txtReportFrom');
    const toText = valueOf('txtReportTo');
    const machine = valueOf('ddlReportMachine');
    const groupBy = valueOf('ddlReportGroupBy') || 'Machine';
    if ((fromText && !parseDisplayDate(fromText)) || (toText && !parseDisplayDate(toText))) {
        toastr.warning('Enter report dates as dd-mm-yyyy.');
        return;
    }
    if (page.reportBusy && !forceReload) return;

    page.reportBusy = true;
    const countEl = document.getElementById('mrReportCount');
    const tableWrap = document.getElementById('mrReportTableWrap');
    if (!silent && countEl && !tabSwitch) countEl.textContent = 'Loading…';
    if (filterRefresh && tableWrap) tableWrap.classList.add('is-loading');
    if (useOverlayLoader) mrShowLoader();

    const fromIso = toIsoText(fromText);
    const toIsoVal = toIsoText(toText);

    function finishWithFallback(primaryErr) {
        return loadReportFromMaintenanceListFallback(fromText, toText, machine, groupBy)
            .then(function (payload) {
                applyCostStockReportPayload(payload);
            })
            .catch(function (fallbackErr) {
                const detail = reportApiErrorMessage(primaryErr) || reportApiErrorMessage(fallbackErr);
                const status = primaryErr && primaryErr.xhr ? primaryErr.xhr.status : 0;
                let hint = '';
                if (status === 404 || (detail && /not found/i.test(detail))) {
                    hint = ' Add GET MaintenanceRequest/GetCostStockReport on the API (see Scripts/WebAPI).';
                }
                toastr.error(detail || ('Could not load maintenance report.' + hint));
                paintReportKpis({});
                paintReport([], {});
            });
    }

    MaintenanceRequestService.GetCostStockReport(fromIso, toIsoVal, machine, groupBy)
        .then(function (response) {
            return mergeReportPayloadWithListCosts(response);
        })
        .then(function (response) {
            applyCostStockReportPayload(response);
        })
        .catch(function (err) {
            return finishWithFallback(err);
        })
        .finally(function () {
            page.reportBusy = false;
            if (tableWrap) tableWrap.classList.remove('is-loading');
            if (useOverlayLoader) mrHideLoader();
            if ((silent || tabSwitch) && page.tab === 'report') repaintReportFromCache();
        });
}

function exportReportCsv() {
    const rows = page.reportExportRows || [];
    if (!rows.length) {
        toastr.warning('No report data to export.');
        return;
    }
    const headers = ['Request', 'Machine', 'Type', 'Priority', 'Status', 'Parts', 'Labour', 'Other', 'Total'];
    const lines = [headers.join(',')];
    rows.forEach(function (row) {
        lines.push([
            csvCell(row.requestNo),
            csvCell(row.machine),
            csvCell(row.requestType),
            csvCell(row.priority),
            csvCell(row.status),
            csvCell(row.isCosted || row.isTotalRow ? row.parts : ''),
            csvCell(row.isCosted || row.isTotalRow ? row.labour : ''),
            csvCell(row.isCosted || row.isTotalRow ? row.other : ''),
            csvCell(row.isCosted || row.isTotalRow ? row.total : '')
        ].join(','));
    });
    const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'maintenance-cost-stock-report.csv';
    link.click();
    URL.revokeObjectURL(link.href);
}

function csvCell(value) {
    const text = value == null ? '' : String(value);
    if (text.indexOf(',') >= 0 || text.indexOf('"') >= 0) return '"' + text.replace(/"/g, '""') + '"';
    return text;
}

const CLOSURE_STORE_OPTIONS_FALLBACK = [
    { value: 'Main Store', text: 'Main Store' },
    { value: 'Tool Store', text: 'Tool Store' },
    { value: 'Spare Store', text: 'Spare Store' }
];

function mapClosureStoreOptions(response) {
    const rows = asList(response).map(function (item) {
        const text = String(scheduleField(item, [
            'GodownName', 'godownName', 'StoreName', 'storeName', 'Store', 'store',
            'Desp', 'DESP', 'Name', 'Warehouse', 'warehouse', 'Value', 'value'
        ]) || '').trim();
        if (!text) return null;
        const code = scheduleField(item, ['Code', 'code', 'GodownMaster_Code', 'godownMaster_Code']);
        const value = code != null && String(code).trim() !== '' ? String(code).trim() : text;
        return { value: value, text: text };
    }).filter(Boolean);
    return rows.length ? rows : CLOSURE_STORE_OPTIONS_FALLBACK.slice();
}

function closureStoreSelectOptions() {
    return page.closureStores && page.closureStores.length
        ? page.closureStores
        : CLOSURE_STORE_OPTIONS_FALLBACK;
}

function closureStorePlaceholder() {
    return '— Select store —';
}

function matchGridSelectValue(options, stored) {
    const current = String(stored || '').trim();
    if (!current || !options || !options.length) return current;
    if (options.some(function (opt) { return String(opt.value) === current; })) return current;
    const byText = options.find(function (opt) {
        return String(opt.text || '').trim().toLowerCase() === current.toLowerCase();
    });
    return byText ? String(byText.value) : current;
}

function paintGridSelectPlaceholders(containerSelector) {
    document.querySelectorAll(containerSelector + ' select.mr-spare-field').forEach(function (select) {
        if (select.classList.contains('mr-sent-returnable')) return;
        select.classList.toggle('is-placeholder', !select.value);
    });
}

const CLOSURE_UOM_OPTIONS = [
    { value: 'Nos', text: 'Nos' },
    { value: 'Set', text: 'Set' },
    { value: 'Kg', text: 'Kg' },
    { value: 'Ltr', text: 'Ltr' },
    { value: 'Mtr', text: 'Mtr' }
];

function closureUomSelectOptions(row) {
    const opts = CLOSURE_UOM_OPTIONS.slice();
    const seen = {};
    opts.forEach(function (opt) { seen[opt.value] = true; });
    const uomCode = row && row.uomMaster_Code ? String(row.uomMaster_Code).trim() : '';
    const unit = row && row.unit ? String(row.unit).trim() : '';
    if (uomCode && page.uomByCode && page.uomByCode[uomCode] && !seen[uomCode]) {
        const text = page.uomByCode[uomCode];
        opts.unshift({ value: uomCode, text: text });
        seen[uomCode] = true;
    }
    if (unit && !seen[unit]) {
        opts.unshift({ value: unit, text: unit });
    }
    return opts;
}

function blankClosureItem() {
    return { detailCode: 0, itemKey: '', itemCode: '', itemName: '', store: '', stockOnHand: '', qtyUsed: '', unit: 'Nos', uomMaster_Code: '' };
}

function closureItemFromMasterLocked(row) {
    return !!(row && row.itemKey != null && String(row.itemKey).trim() !== '');
}

function closureItemAt(field) {
    const row = field.closest('tr');
    const index = row ? Number(row.dataset.index) : -1;
    return index >= 0 ? page.closureItems[index] : null;
}

function focusClosureField(index, selector) {
    const field = document.querySelector('#tblItemsBody tr[data-index="' + index + '"] ' + selector);
    if (!field) return;
    field.focus();
    if (field.select) {
        try { field.select(); } catch (error) { /* ignore */ }
    }
}

function applyClosureItemFromMaster(row, item) {
    if (!row || !item) return;
    applySpareItem(row, item);
    const master = findSpareItem(row.itemKey) || item;
    const uom = spareUnitFromPick(item, master);
    if (uom.unit) row.unit = uom.unit;
    if (uom.uomMaster_Code) row.uomMaster_Code = uom.uomMaster_Code;
    const stockPick = spareStockFromRecord(item);
    const stockMaster = spareStockFromRecord(master);
    if (stockPick) row.stockOnHand = stockPick;
    else if (stockMaster) row.stockOnHand = stockMaster;
    else {
        const cached = spareStockQtyForItemMaster(parseIntOr0(row.itemKey));
        if (cached.stockOnHand) row.stockOnHand = cached.stockOnHand;
    }
    const qtyPick = spareText(item, ['QtyUsed', 'qtyUsed']);
    if (qtyPick && parseIntOr0(qtyPick) > 0
        && (!row.qtyUsed || String(row.qtyUsed).trim() === '' || String(row.qtyUsed).trim() === '0')) {
        row.qtyUsed = qtyPick;
    }
}

function openClosureItemObjectListModal(index, value, defaultColumn, listOverride) {
    const list = (listOverride && listOverride.length) ? listOverride : maintenanceItemObjectListRows();
    if (!list.length) {
        toastr.warning('No item data available.');
        return;
    }
    page.closureItemLookupIndex = index;
    const open = spareListOpen(value);
    initializeObjectlistControl({
        ModalId: MR_ITEM_OBJECT_LIST_MODAL_ID,
        searchvalue: open.searchValue,
        MatchType: open.matchType,
        MultiSelect: index === page.closureItems.length - 1,
        ClientOrderProjectData: list,
        CallBackFunctionName_btnDone: 'onMaintenanceClosureItemSelected',
        DefaultColumnfilter: defaultColumn || 'Item Code',
        ModalTitle: 'Select Item',
        Columns: SPARE_OBJECT_LIST_COLUMNS
    });
}

function showClosureItemList(index, value, defaultColumn) {
    if (!String(value || '').trim()) {
        toastr.warning('Type .. and press Enter to open the item list.');
        return;
    }
    const closureRow = page.closureItems[index];
    const godown = closureRow ? String(closureRow.store || '').trim() : '';
    loadClosureItemStockLookup(page.masterCode || 0, godown).then(function () {
        return loadMaintenanceRequestItemMasterPickList();
    }).then(function (list) {
        const rows = (list && list.length) ? list : maintenanceItemObjectListRows();
        openClosureItemObjectListModal(index, value, defaultColumn, rows);
    }).catch(function () {
        toastr.warning('No item data available.');
    });
}

function onClosureItemCodeEnter(input) {
    const item = closureItemAt(input);
    const row = input.closest('tr');
    const index = row ? Number(row.dataset.index) : -1;
    if (!item || index < 0) return;
    if (closureItemFromMasterLocked(item)) {
        focusClosureField(index, '.mr-item-qty');
        return;
    }
    const raw = input.value.trim();
    if (!raw) {
        toastr.warning('Type .. and press Enter to open the item list.');
        return;
    }
    const selectedCode = item.itemCode || '';
    if (item.itemKey && raw.toLowerCase() === String(selectedCode).toLowerCase()) {
        focusClosureField(index, '.mr-item-qty');
        return;
    }
    const browse = raw === '.' || raw === '..' || raw.indexOf('*') === 0;
    if (!browse) {
        const match = (page.items || []).find(function (master) {
            const code = spareCode(master);
            const name = spareName(master);
            return (code && code.toLowerCase() === raw.toLowerCase()) || (name && name.toLowerCase() === raw.toLowerCase());
        });
        if (match) {
            loadClosureItemStockLookup(page.masterCode || 0, String(item.store || '').trim()).then(function () {
                applyClosureItemFromMaster(item, match);
                renderClosureItems();
                focusClosureField(index, '.mr-item-qty');
            });
            return;
        }
    }
    showClosureItemList(index, input.value, 'Item Code');
}

function onClosureItemNameEnter(input) {
    const item = closureItemAt(input);
    const row = input.closest('tr');
    const index = row ? Number(row.dataset.index) : -1;
    if (!item || index < 0) return;
    if (closureItemFromMasterLocked(item)) {
        focusClosureField(index, '.mr-item-qty');
        return;
    }
    const raw = input.value.trim();
    if (!raw) {
        toastr.warning('Type .. and press Enter to open the item list.');
        return;
    }
    const selectedName = item.itemName || '';
    if (item.itemKey && raw.toLowerCase() === String(selectedName).toLowerCase()) {
        focusClosureField(index, '.mr-item-qty');
        return;
    }
    const browse = raw === '.' || raw === '..' || raw.indexOf('*') === 0;
    if (!browse) {
        const match = (page.items || []).find(function (master) {
            const name = spareName(master);
            return name && name.toLowerCase() === raw.toLowerCase();
        });
        if (match) {
            loadClosureItemStockLookup(page.masterCode || 0, String(item.store || '').trim()).then(function () {
                applyClosureItemFromMaster(item, match);
                renderClosureItems();
                focusClosureField(index, '.mr-item-qty');
            });
            return;
        }
    }
    showClosureItemList(index, input.value, 'Item Name');
}

function onClosureItemQtyEnter(input) {
    const row = input.closest('tr');
    const index = row ? Number(row.dataset.index) : -1;
    if (index < 0) return;
    const item = page.closureItems[index];
    if (item) item.qtyUsed = input.value;
    input.value = input.value.replace(/[^\d.]/g, '');
        paintStock(row);
    if (index < page.closureItems.length - 1) {
        focusClosureField(index + 1, '.mr-item-code');
        return;
    }
    page.closureItems.push(blankClosureItem());
    renderClosureItems();
    focusClosureField(page.closureItems.length - 1, '.mr-item-code');
}

window.onMaintenanceClosureItemSelected = function (response) {
    const start = page.closureItemLookupIndex;
    if (!response || !response.length || start < 0) return;
    page.closureItemLookupIndex = -1;
    response.forEach(function (picked, offset) {
        let index = start + offset;
        if (offset > 0) {
            page.closureItems.splice(start + offset, 0, blankClosureItem());
        }
        const row = page.closureItems[index];
        if (row) applyClosureItemFromMaster(row, picked);
    });
    renderClosureItems();
    focusClosureField(start, '.mr-item-qty');
};

function renderClosureItems() {
    const body = document.getElementById('tblItemsBody');
    if (!body) return;
    if (!page.closureItems.length) page.closureItems.push(blankClosureItem());
    body.innerHTML = page.closureItems.map(function (row, index) {
        const stockClass = (function () {
            const stock = Number(row.stockOnHand);
            const qty = Number(row.qtyUsed);
            if (!isFinite(stock) || row.stockOnHand === '') return '';
            return (stock - qty) <= 3 ? 'is-low' : 'is-ok';
        })();
        const masterLocked = !!page.closureViewOnly;
        const lockClass = masterLocked ? ' is-locked' : '';
        const lockAttr = masterLocked ? ' readonly' : '';
        const stockReadonly = masterLocked ? ' readonly' : '';
        const uomDisabled = masterLocked ? ' disabled' : '';
        return '<tr data-index="' + index + '">'
            + '<td class="col-no mr-item-no">' + (index + 1) + '</td>'
            + '<td><input type="text" class="mr-spare-field mr-item-code' + lockClass + '" value="' + esc(row.itemCode) + '" placeholder="-- Select Item --" maxlength="40" autocomplete="off"' + lockAttr + '></td>'
            + '<td><input type="text" class="mr-spare-field mr-item-name' + lockClass + '" value="' + esc(row.itemName) + '" placeholder="-- Select Item --" maxlength="120" autocomplete="off"' + lockAttr + '></td>'
            + '<td><select class="mr-spare-field mr-item-store is-placeholder">' + spareSelect(closureStoreSelectOptions(), matchGridSelectValue(closureStoreSelectOptions(), row.store), closureStorePlaceholder()) + '</select></td>'
            + '<td><input type="text" class="mr-spare-field mr-item-stock' + (stockClass ? ' ' + stockClass : '') + '" inputmode="decimal" maxlength="10" value="' + esc(row.stockOnHand) + '"' + stockReadonly + '></td>'
            + '<td class="col-qty-used"><input type="text" class="mr-spare-field mr-item-qty" inputmode="decimal" maxlength="10" value="' + esc(row.qtyUsed) + '" placeholder="0"></td>'
            + '<td><select class="mr-spare-field mr-item-uom' + lockClass + '"' + uomDisabled + '>' + spareSelect(closureUomSelectOptions(row), row.uomMaster_Code || row.unit, 'Nos') + '</select></td>'
            + '<td class="col-del bizsol-action-cell"><button type="button" class="mr-spare-delete" title="Remove item" aria-label="Remove item"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M4 7h16M9 7V5h6v2M7 7l1 13h8l1-13M10 11v6M14 11v6"/></svg></button></td>'
            + '</tr>';
    }).join('');
    paintGridSelectPlaceholders('#tblItemsBody');
}

function mapSentOutVendorOptions(response) {
    return asList(response).map(function (item) {
        const text = String(scheduleField(item, [
            'AccountDesp', 'accountDesp', 'VendorName', 'vendorName', 'AccountName', 'accountName',
            'Desp', 'DESP', 'Name', 'Value', 'value'
        ]) || '').trim();
        if (!text) return null;
        const code = scheduleField(item, ['Code', 'code', 'AccountMaster_Code', 'accountMaster_Code']);
        const value = code != null && String(code).trim() !== '' ? String(code).trim() : text;
        return { value: value, text: text };
    }).filter(Boolean);
}

function sentOutVendorSelectOptions() {
    return page.sentOutVendors && page.sentOutVendors.length ? page.sentOutVendors : [];
}

function sentOutVendorPlaceholder() {
    return '— Select vendor —';
}

function mapSentOutDispositionOptions(response) {
    return asList(response).map(function (item) {
        const text = String(scheduleField(item, [
            'Disposition', 'disposition', 'Desp', 'DESP', 'Name', 'Value', 'value'
        ]) || '').trim();
        if (!text) return null;
        const code = scheduleField(item, ['Code', 'code', 'DispositionMaster_Code', 'dispositionMaster_Code']);
        const value = code != null && String(code).trim() !== '' ? String(code).trim() : text;
        return { value: value, text: text };
    }).filter(Boolean);
}

function sentOutDispositionSelectOptions() {
    if (page.sentOutDispositionOptions && page.sentOutDispositionOptions.length) {
        return page.sentOutDispositionOptions;
    }
    return SENT_OUT_DISPOSITIONS;
}

function sentOutDispositionPlaceholder() {
    return '— Select disposition —';
}

const SENT_OUT_DISPOSITIONS = [
    { value: 'Sent out for repair', text: 'Sent out for repair' },
    { value: 'Scrap', text: 'Scrap' },
    { value: 'Warranty return', text: 'Warranty return' },
    { value: 'External calibration', text: 'External calibration' },
    { value: 'Other', text: 'Other' }
];

const SENT_OUT_RETURNABLE = [
    { value: 'Yes', text: 'Yes' },
    { value: 'No', text: 'No' }
];

function defaultSentOutDateFields() {
    const today = new Date();
    const iso = toIso(today);
    const display = formatDisplayDate(today);
    return {
        sentDate: display,
        sentDateIso: iso,
        expectedReturn: display,
        expectedReturnIso: iso
    };
}

function ensureSentOutRowDefaultDates(row) {
    if (!row) return row;
    const def = defaultSentOutDateFields();
    if (!String(row.sentDate || '').trim() && !String(row.sentDateIso || '').trim()) {
        row.sentDate = def.sentDate;
        row.sentDateIso = def.sentDateIso;
    }
    if (!String(row.expectedReturn || '').trim() && !String(row.expectedReturnIso || '').trim()) {
        row.expectedReturn = def.expectedReturn;
        row.expectedReturnIso = def.expectedReturnIso;
    }
    return row;
}

function blankSentOutItem() {
    const def = defaultSentOutDateFields();
    return {
        detailCode: 0,
        itemKey: '',
        itemCode: '',
        partName: '',
        serialTag: '',
        disposition: '',
        sentToVendor: '',
        gatePassNo: '',
        sentDate: def.sentDate,
        sentDateIso: def.sentDateIso,
        expectedReturn: def.expectedReturn,
        expectedReturnIso: def.expectedReturnIso,
        returnable: 'Yes'
    };
}

function sentOutItemAt(field) {
    const row = field.closest('tr');
    const index = row ? Number(row.dataset.index) : -1;
    return index >= 0 ? page.sentOutItems[index] : null;
}

function focusSentOutField(index, selector) {
    const field = document.querySelector('#tblSentOutBody tr[data-index="' + index + '"] ' + selector);
    if (!field) return;
    field.focus();
    if (field.select) {
        try { field.select(); } catch (error) { /* ignore */ }
    }
}

function applySentOutItemFromMaster(row, item) {
    if (!row || !item) return;
    const key = String(item.Code != null && String(item.Code) !== '' ? item.Code : spareKey(item));
    const master = findSpareItem(key) || item;
    row.itemKey = key;
    row.itemCode = item['Item Code'] || spareCode(master) || '';
    row.partName = item['Item Name'] || spareName(master) || row.itemCode;
}

function findSentOutItemMasterMatch(raw) {
    const term = String(raw || '').trim().toLowerCase();
    if (!term) return null;
    return maintenanceItemObjectListRows().find(function (master) {
        const code = String(master['Item Code'] || spareCode(master) || '').trim().toLowerCase();
        const name = String(master['Item Name'] || spareName(master) || '').trim().toLowerCase();
        return (code && code === term) || (name && name === term);
    }) || null;
}

function showSentOutItemList(index, value) {
    if (!String(value || '').trim()) {
        toastr.warning('Type .. and press Enter to open the item list.');
        return;
    }
    page.sentOutItemLookupIndex = index;
    loadMaintenanceRequestItemMasterPickList(true).then(function (list) {
        if (!list.length) {
            toastr.warning('No item data available.');
            return;
        }
        openMaintenanceItemObjectListModal({
            list: list,
            searchText: value,
            multiSelect: index === page.sentOutItems.length - 1,
            callback: 'onMaintenanceSentOutItemSelected',
            defaultColumn: 'Item Code',
            title: 'Select Item'
        });
    }).catch(function () {
        toastr.warning('No item data available.');
    });
}

function onSentOutPartEnter(input) {
    const item = sentOutItemAt(input);
    const row = input.closest('tr');
    const index = row ? Number(row.dataset.index) : -1;
    if (!item || index < 0) return;
    const raw = input.value.trim();
    if (!raw) {
        toastr.warning('Type .. and press Enter to open the item list, or type a part name.');
        return;
    }
    if (item.itemKey && raw.toLowerCase() === String(item.partName || '').toLowerCase()) {
        focusSentOutField(index, '.mr-sent-serial');
        return;
    }
    const browse = raw === '.' || raw === '..' || raw.indexOf('*') === 0;
    if (!browse) {
        const applyMatch = function (match) {
            if (!match) return false;
            applySentOutItemFromMaster(item, match);
            renderSentOutItems();
            focusSentOutField(index, '.mr-sent-serial');
            return true;
        };
        if (applyMatch(findSentOutItemMasterMatch(raw))) return;
        loadMaintenanceRequestItemMasterPickList(true).then(function () {
            if (applyMatch(findSentOutItemMasterMatch(raw))) return;
            item.partName = raw;
            item.itemCode = '';
            item.itemKey = '';
            renderSentOutItems();
            focusSentOutField(index, '.mr-sent-serial');
        });
        return;
    }
    showSentOutItemList(index, input.value);
}

window.onMaintenanceSentOutItemSelected = function (response) {
    const start = page.sentOutItemLookupIndex;
    if (!response || !response.length || start < 0) return;
    page.sentOutItemLookupIndex = -1;
    response.forEach(function (picked, offset) {
        let index = start + offset;
        if (offset > 0) {
            page.sentOutItems.splice(start + offset, 0, blankSentOutItem());
        }
        const row = page.sentOutItems[index];
        if (row) applySentOutItemFromMaster(row, picked);
    });
    renderSentOutItems();
    focusSentOutField(start, '.mr-sent-serial');
};

let mrSentOutDateOpenLock = 0;

function primeSentOutInlineDatePicker(text, native) {
    if (!text || !native) return;
    const parsed = parseDisplayDate(String(text.value || '').trim());
    if (parsed) native.value = toIso(parsed);
    else if (!String(native.value || '').trim()) native.value = toIso(new Date());
}

function triggerSentOutInlineDatePicker(text, native) {
    if (!text || !native) return;
    const now = Date.now();
    if (now - mrSentOutDateOpenLock < 350) return;
    mrSentOutDateOpenLock = now;
    primeSentOutInlineDatePicker(text, native);
    openNativeDatePicker(native);
}

function wireSentOutDatePickerCells() {
    document.querySelectorAll('#tblSentOut .mr-date-inline-fullpick').forEach(function (wrap) {
        if (wrap.dataset.mrPickBound) return;
        wrap.dataset.mrPickBound = '1';
        const text = wrap.querySelector('.mr-sent-date-text, .mr-sent-return-text');
        const native = wrap.querySelector('.mr-sent-date-native, .mr-sent-return-native');
        if (!text || !native) return;
        function openFromUserGesture(event) {
            if (event && event.button != null && event.button !== 0) return;
            if (event && event.cancelable) event.preventDefault();
            if (event) event.stopPropagation();
            triggerSentOutInlineDatePicker(text, native);
        }
        wrap.addEventListener('pointerdown', openFromUserGesture, true);
        wrap.addEventListener('mousedown', openFromUserGesture, true);
        native.addEventListener('click', openFromUserGesture);
        native.addEventListener('focus', function () {
            triggerSentOutInlineDatePicker(text, native);
        });
    });
}

function sentOutDateCell(dateText, dateIso) {
    return '<div class="mr-date-inline mr-date-inline-pick mr-date-inline-fullpick" title="Click to choose sent date">'
        + '<input type="text" class="mr-spare-field mr-sent-date-text" value="' + esc(dateText) + '" placeholder="dd-mm-yyyy" maxlength="10" autocomplete="off" readonly tabindex="0" aria-label="Sent date">'
        + '<i class="fa-regular fa-calendar mr-date-inline-icon" aria-hidden="true"></i>'
        + '<input type="date" class="mr-sent-date-native" value="' + esc(dateIso || '') + '" tabindex="-1" aria-label="Pick sent date">'
        + '</div>';
}

function sentOutReturnCell(dateText, dateIso) {
    return '<div class="mr-date-inline mr-date-inline-pick mr-date-inline-fullpick" title="Click to choose expected return date">'
        + '<input type="text" class="mr-spare-field mr-sent-return-text" value="' + esc(dateText) + '" placeholder="dd-mm-yyyy" maxlength="10" autocomplete="off" readonly tabindex="0" aria-label="Expected return date">'
        + '<i class="fa-regular fa-calendar mr-date-inline-icon" aria-hidden="true"></i>'
        + '<input type="date" class="mr-sent-return-native" value="' + esc(dateIso || '') + '" tabindex="-1" aria-label="Pick expected return">'
        + '</div>';
}

function renderSentOutItems() {
    const body = document.getElementById('tblSentOutBody');
    if (!body) return;
    if (!page.sentOutItems.length) page.sentOutItems = [blankSentOutItem()];
    page.sentOutItems = page.sentOutItems.map(function (row) { return ensureSentOutRowDefaultDates(row); });
    const dispositionOptions = sentOutDispositionSelectOptions();
    body.innerHTML = page.sentOutItems.map(function (row, index) {
        const dispositionValue = matchGridSelectValue(dispositionOptions, row.disposition);
        const vendorValue = matchGridSelectValue(sentOutVendorSelectOptions(), row.sentToVendor);
        return '<tr data-index="' + index + '">'
            + '<td class="col-no">' + (index + 1) + '</td>'
            + '<td><input type="text" class="mr-spare-field mr-sent-part" value="' + esc(row.partName || row.itemCode) + '" placeholder="Type .. for item list" maxlength="120" autocomplete="off"></td>'
            + '<td><input type="text" class="mr-spare-field mr-sent-serial" value="' + esc(row.serialTag) + '" placeholder="Serial / tag" maxlength="60" autocomplete="off"></td>'
            + '<td><select class="mr-spare-field mr-sent-disposition is-placeholder">' + spareSelect(dispositionOptions, dispositionValue, sentOutDispositionPlaceholder()) + '</select></td>'
            + '<td><select class="mr-spare-field mr-sent-vendor is-placeholder">' + spareSelect(sentOutVendorSelectOptions(), vendorValue, sentOutVendorPlaceholder()) + '</select></td>'
            + '<td><input type="text" class="mr-spare-field mr-sent-gate" value="' + esc(row.gatePassNo) + '" placeholder="GP / DC no" maxlength="40" autocomplete="off"></td>'
            + '<td class="mr-sent-date-cell">' + sentOutDateCell(row.sentDate, row.sentDateIso) + '</td>'
            + '<td class="mr-sent-return-cell">' + sentOutReturnCell(row.expectedReturn, row.expectedReturnIso) + '</td>'
            + '<td><select class="mr-spare-field mr-sent-returnable">' + spareSelect(SENT_OUT_RETURNABLE, row.returnable, 'Yes') + '</select></td>'
            + '<td class="col-del bizsol-action-cell"><button type="button" class="mr-spare-delete mr-sent-delete" title="Remove row" aria-label="Remove row"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M4 7h16M9 7V5h6v2M7 7l1 13h8l1-13M10 11v6M14 11v6"/></svg></button></td>'
            + '</tr>';
    }).join('');
    paintGridSelectPlaceholders('#tblSentOutBody');
    wireSentOutDatePickerCells();
}

function readSentOutItems() {
    return (page.sentOutItems || []).map(function (row) {
        return {
            ItemMaster_Code: parseIntOr0(row.itemKey),
            ItemCode: String(row.itemCode || '').trim(),
            PartName: String(row.partName || '').trim(),
            SerialTag: String(row.serialTag || '').trim(),
            Disposition: String(row.disposition || '').trim(),
            SentToVendor: String(row.sentToVendor || '').trim(),
            GatePassNo: String(row.gatePassNo || '').trim(),
            SentDate: String(row.sentDate || '').trim(),
            ExpectedReturn: String(row.expectedReturn || '').trim(),
            Returnable: String(row.returnable || '').trim()
        };
    }).filter(function (item) {
        return item.PartName || item.SerialTag || item.GatePassNo || item.SentToVendor;
    });
}

function paintStock(row) {
    if (!row) return;
    const input = row.querySelector('.mr-item-stock');
    if (!input) return;
    input.classList.remove('is-ok', 'is-low');
    if (input.value === '') return;
    const stock = Number(input.value);
    const qty = Number(row.querySelector('.mr-item-qty').value || 0);
    if (!isFinite(stock)) return;
    input.classList.add((stock - qty) <= 3 ? 'is-low' : 'is-ok');
}

function paintDowntime() {
    const box = document.getElementById('txtClosureDowntime');
    if (!box) return;
    const start = parseDisplayDateTime(valueOf('txtActualStart'));
    const end = parseDisplayDateTime(valueOf('txtActualEnd'));
    if (!start || !end || end < start) return;
    const hours = Math.round((end.getTime() - start.getTime()) / 36e5);
    box.value = hours > 0 ? String(hours) : '';
}

function applyLocatedMaintenanceRequest(master) {
    if (!master) return;
    clearClosureReferenceLock();
    page.masterCode = parseIntOr0(scheduleField(master, ['Code', 'code']));
    fillClosureReferenceFields(master);
}

function readItems() {
    return (page.closureItems || []).map(function (row) {
        return {
            ItemCode: String(row.itemCode || '').trim(),
            ItemName: String(row.itemName || '').trim(),
            Store: String(row.store || '').trim(),
            StockOnHand: String(row.stockOnHand || '').trim(),
            QtyUsed: String(row.qtyUsed || '').trim() || String(row.plannedQty || '').trim(),
            Unit: String(row.unit || '').trim()
        };
    }).filter(function (item) {
        return item.ItemCode || item.ItemName || item.QtyUsed;
    });
}

function closureMachineText() {
    const selected = selectedText('ddlMachine');
    const row = selectedMachineRow();
    if (!row) return selected;
    const code = String(row.MachineNo || row.machineNo || '').trim();
    const name = String(row.Desp || row.MachineName || row.Name || selected || '').trim();
    if (code && name && name.toLowerCase().indexOf(code.toLowerCase()) === -1) return code + ' · ' + name;
    return name || code || selected;
}

function closureMachineForLink() {
    const onClosure = valueOf('txtClosureMachine').trim();
    if (onClosure) return onClosure;
    if (page.loadedMaster) {
        const fromMaster = resolveMachineLabelForClosure(page.loadedMaster);
        if (fromMaster) return fromMaster;
    }
    return closureMachineText();
}

function copyRequestLink() {
    const requestNo = page.masterCode > 0
        ? (valueOf('txtClosureRequestNo').trim() || valueOf('txtRequestNo'))
        : valueOf('txtRequestNo');
    const machine = closureMachineForLink();
    const problem = page.masterCode > 0 && valueOf('txtClosureProblem').trim()
        ? valueOf('txtClosureProblem').trim()
        : valueOf('txtProblem').trim();
    const technician = selectedText('ddlAssignTo');
    if (!page.closureReferenceLocked) {
    if (!page.masterCode) {
        ['txtClosureRequestNo', 'txtCostRequestNo'].forEach(function (id) {
            const input = document.getElementById(id);
            if (input) input.value = requestNo;
        });
    }
    const closureMachine = document.getElementById('txtClosureMachine');
    if (closureMachine && machine) closureMachine.value = machine;
    const costMachine = document.getElementById('txtCostMachine');
    if (costMachine && machine) costMachine.value = machine;
    const problemBox = document.getElementById('txtClosureProblem');
    if (problemBox && problem && !page.masterCode) problemBox.value = problem;
    else if (problemBox && problem && !valueOf('txtClosureProblem').trim()) problemBox.value = problem;
    } else {
        let linkedReq = valueOf('txtClosureRequestNo').trim() || requestNo;
        if (!linkedReq && page.loadedMaster) {
            linkedReq = String(scheduleField(page.loadedMaster, ['RequestNo', 'requestNo']) || '').trim();
        }
        if (linkedReq) {
            const closureNo = document.getElementById('txtClosureRequestNo');
            if (closureNo && !valueOf('txtClosureRequestNo').trim()) closureNo.value = linkedReq;
            const costNo = document.getElementById('txtCostRequestNo');
            if (costNo) costNo.value = linkedReq;
        }
        const costMachine = document.getElementById('txtCostMachine');
        if (costMachine && !costMachine.value.trim()) costMachine.value = valueOf('txtClosureMachine') || machine;
    }
    if (technician) selectOptionByText('ddlTechnician', technician);
    applyCostingClosureSummaryFromMaster(page.loadedMaster);
}

function setRequestNo(number) {
    ['txtRequestNo', 'txtClosureRequestNo', 'txtCostRequestNo'].forEach(function (id) {
        const input = document.getElementById(id);
        if (input) input.value = number;
    });
}

function setStatus(status) {
    document.querySelectorAll('.mr-status').forEach(function (badge) {
        badge.textContent = status;
    });
}

function resolveClosureTechnicianName(master) {
    if (!master || typeof master !== 'object') return '';
    const techCode = parseIntOr0(scheduleField(master, [
        'Employeemaster_CodeTechnician', 'employeemaster_CodeTechnician',
        'EmployeeMaster_CodeTechnician', 'employeeMaster_CodeTechnician'
    ]));
    if (techCode > 0 && page.technicianEmployeeByCode && page.technicianEmployeeByCode[techCode]) {
        return page.technicianEmployeeByCode[techCode];
    }
    const named = scheduleField(master, [
        'TechnicianName', 'technicianName', 'Technician', 'technician',
        'ClosedByName', 'closedByName', 'ClosedBy', 'closedBy'
    ]);
    if (named && String(named).trim() && !/^\d+$/.test(String(named).trim())) {
        return String(named).trim();
    }
    if (techCode > 0) {
        const lookedUp = lookupAssignEmployeeName(techCode);
        if (lookedUp) return lookedUp;
    }
    return '';
}

function closureActualEndDisplayFromMaster(master) {
    if (!master) return '';
    const endIso = scheduleField(master, ['ActualEnd', 'actualEnd']);
    if (!endIso) return '';
    const ended = parseAnyDateTime(endIso);
    if (!ended) return displayDate(String(endIso).slice(0, 10)) || '';
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return ended.getDate() + '-' + months[ended.getMonth()];
}

function closedByTextFromMaster(master) {
    const name = resolveClosureTechnicianName(master);
    const when = closureActualEndDisplayFromMaster(master);
    if (name && when) return name + ' \u00b7 ' + when;
    return name || when;
}

function applyCostingClosureSummaryFromMaster(master) {
    const closedByEl = document.getElementById('txtCostClosedBy');
    const manHoursEl = document.getElementById('txtCostManHours');
    if (!closedByEl && !manHoursEl) return;
    const summary = closedByTextFromMaster(master) || closedByText();
    if (closedByEl && summary && !valueOf('txtCostClosedBy').trim()) {
        closedByEl.value = summary;
    } else if (closedByEl && summary) {
        closedByEl.value = summary;
    }
    if (!manHoursEl) return;
    if (valueOf('txtCostManHours').trim()) return;
    let spentText = valueOf('txtManHours').trim();
    if (!spentText && master) {
        const manHours = scheduleField(master, ['ManHoursSpent', 'manHoursSpent']);
        const spent = Math.max(0, parseIntOr0(manHours));
        if (spent > 0) spentText = String(spent);
        else if (manHours != null && String(manHours).trim() !== '') spentText = String(parseIntOr0(manHours));
    }
    if (spentText) manHoursEl.value = spentText;
}

function closedByText() {
    let name = selectedText('ddlTechnician') || valueOf('ddlTechnician').trim() || selectedText('ddlAssignTo');
    let ended = parseDisplayDateTime(valueOf('txtActualEnd'));
    if ((!name || !ended) && page.loadedMaster) {
        if (!name) name = resolveClosureTechnicianName(page.loadedMaster);
        if (!ended) {
            const endIso = scheduleField(page.loadedMaster, ['ActualEnd', 'actualEnd']);
            ended = parseAnyDateTime(endIso);
        }
    }
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const when = ended ? ended.getDate() + '-' + months[ended.getMonth()] : '';
    if (name && when) return name + ' \u00b7 ' + when;
    return name || when;
}

function blankCostItem() {
    return {
        itemKey: '',
        itemCode: '',
        itemName: '',
        qtyUsed: '',
        unit: 'Nos',
        uomMaster_Code: '',
        rate: '',
        closureLocked: false
    };
}

function isCostItemClosureLocked(item) {
    return !!(item && item.closureLocked);
}

function costItemUnitCellHtml(row, locked) {
    const unitLabel = String(row.unit || 'Nos').trim() || 'Nos';
    if (locked) {
        return '<td class="col-cost-uom"><span class="mr-cost-unit-static">' + esc(unitLabel) + '</span></td>';
    }
    return '<td class="col-cost-uom"><select class="mr-spare-field mr-cost-uom" title="Unit of measure">'
        + spareSelect(closureUomSelectOptions(row), row.uomMaster_Code || row.unit, 'Nos') + '</select></td>';
}

function ensureCostItemUomDisplay(row) {
    if (!row) return;
    const code = String(row.uomMaster_Code || '').trim();
    if (code && page.uomByCode) {
        const label = page.uomByCode[code] || page.uomByCode[String(parseIntOr0(code))];
        if (label) row.unit = label;
    }
    if (!String(row.unit || '').trim() && code) {
        row.unit = code;
    }
    if (!String(row.unit || '').trim()) {
        row.unit = 'Nos';
    }
}

function costItemAt(field) {
    const row = field.closest('tr');
    const index = row ? Number(row.dataset.index) : -1;
    return index >= 0 ? page.costItems[index] : null;
}

function focusCostField(index, selector) {
    const field = document.querySelector('#tblCostBody tr[data-index="' + index + '"] ' + selector);
    if (!field) return;
    field.focus();
    if (field.select) {
        try { field.select(); } catch (error) { /* ignore */ }
    }
}

function applyCostItemFromMaster(row, item) {
    if (!row || !item) return;
    applySpareItem(row, item);
    const master = findSpareItem(row.itemKey) || item;
    const uom = spareUnitFromPick(item, master);
    if (uom.unit) row.unit = uom.unit;
    if (uom.uomMaster_Code) row.uomMaster_Code = uom.uomMaster_Code;
    applyDefaultCostRateFromMaster(row, master || item);
}

function syncCostItemsFromClosure() {
    const masterCode = page.masterCode || 0;
    const costHasData = (page.costItems || []).some(function (row) {
        return row.itemCode || row.itemName || row.qtyUsed || row.rate;
    });
    if (page.costItemsMasterCode === masterCode && costHasData) {
        return;
    }
    page.costItemsMasterCode = masterCode;
    const closureSources = (page.closureItems || []).filter(function (src) {
        return String(src.itemCode || '').trim()
            || String(src.itemName || '').trim()
            || String(src.qtyUsed || '').trim()
            || String(src.plannedQty || '').trim();
    });
    if (closureSources.length) {
        const savedRates = {};
        (page.costItems || []).forEach(function (prev) {
            const key = (String(prev.itemCode || '').trim() + '|' + String(prev.itemName || '').trim()).toLowerCase();
            if (key !== '|' && prev.rate != null && String(prev.rate).trim() !== '') {
                savedRates[key] = String(prev.rate).trim();
            }
        });
        const closureRows = closureSources.map(function (src) {
            const labels = costLabelsFromClosureRow(src);
            const itemCode = labels.itemCode;
            const itemName = labels.itemName;
            const rateKey = (itemCode + '|' + itemName).toLowerCase();
            const row = {
                itemKey: labels.itemKey || '',
                itemCode: itemCode,
                itemName: itemName,
                qtyUsed: String(src.qtyUsed || '').trim() || String(src.plannedQty || '').trim(),
                unit: String(src.unit || '').trim(),
                uomMaster_Code: String(src.uomMaster_Code || '').trim(),
                rate: savedRates[rateKey] || '',
                closureLocked: true
            };
            ensureCostItemUomDisplay(row);
            const match = (page.items || []).find(function (master) {
                const code = spareCode(master);
                const name = spareName(master);
                return (row.itemCode && code && code.toLowerCase() === row.itemCode.toLowerCase())
                    || (row.itemName && name && name.toLowerCase() === row.itemName.toLowerCase());
            });
            if (match) {
                row.itemKey = spareKey(match);
                const uom = spareUnitFromPick(src, match);
                if (uom.uomMaster_Code) row.uomMaster_Code = uom.uomMaster_Code;
                if (uom.unit) row.unit = uom.unit;
            }
            ensureCostItemUomDisplay(row);
            if (!String(row.rate || '').trim()) {
                applyDefaultCostRateFromMaster(row, match || src);
            }
            return row;
        });
        page.costItems = closureRows;
        return;
    }
    page.costItems = [blankCostItem()];
}

function showCostItemList(index, value, defaultColumn) {
    if (!String(value || '').trim()) {
        toastr.warning('Type .. and press Enter to open the item list.');
        return;
    }
    loadMaintenanceRequestItemMasterPickList().then(function (list) {
        if (!list.length) {
            toastr.warning('No item data available.');
            return;
        }
        page.costItemLookupIndex = index;
        const open = spareListOpen(value);
        initializeObjectlistControl({
            ModalId: MR_ITEM_OBJECT_LIST_MODAL_ID,
            searchvalue: open.searchValue,
            MatchType: open.matchType,
            MultiSelect: index === page.costItems.length - 1,
            ClientOrderProjectData: list,
            CallBackFunctionName_btnDone: 'onMaintenanceCostItemSelected',
            DefaultColumnfilter: defaultColumn || 'Item Code',
            ModalTitle: 'Select Item',
            Columns: SPARE_OBJECT_LIST_COLUMNS
        });
    }).catch(function () {
        toastr.warning('No item data available.');
    });
}

function onCostItemCodeEnter(input) {
    const item = costItemAt(input);
    const row = input.closest('tr');
    const index = row ? Number(row.dataset.index) : -1;
    if (!item || index < 0) return;
    if (isCostItemClosureLocked(item)) {
        focusCostField(index, '.mr-cost-rate');
        return;
    }
    const raw = input.value.trim();
    if (!raw) {
        toastr.warning('Type .. and press Enter to open the item list.');
        return;
    }
    const selectedCode = item.itemCode || '';
    if (item.itemKey && raw.toLowerCase() === String(selectedCode).toLowerCase()) {
        focusCostField(index, '.mr-cost-qty');
        return;
    }
    const browse = raw === '.' || raw === '..' || raw.indexOf('*') === 0;
    if (!browse) {
        const match = (page.items || []).find(function (master) {
            const code = spareCode(master);
            const name = spareName(master);
            return (code && code.toLowerCase() === raw.toLowerCase()) || (name && name.toLowerCase() === raw.toLowerCase());
        });
        if (match) {
            applyCostItemFromMaster(item, match);
            renderCostSheet();
            focusCostField(index, '.mr-cost-qty');
            return;
        }
    }
    showCostItemList(index, input.value, 'Item Code');
}

function onCostItemNameEnter(input) {
    const item = costItemAt(input);
    const row = input.closest('tr');
    const index = row ? Number(row.dataset.index) : -1;
    if (!item || index < 0) return;
    if (isCostItemClosureLocked(item)) {
        focusCostField(index, '.mr-cost-rate');
        return;
    }
    const raw = input.value.trim();
    if (!raw) {
        toastr.warning('Type .. and press Enter to open the item list.');
        return;
    }
    const selectedName = item.itemName || '';
    if (item.itemKey && raw.toLowerCase() === String(selectedName).toLowerCase()) {
        focusCostField(index, '.mr-cost-qty');
        return;
    }
    const browse = raw === '.' || raw === '..' || raw.indexOf('*') === 0;
    if (!browse) {
        const match = (page.items || []).find(function (master) {
            const name = spareName(master);
            return name && name.toLowerCase() === raw.toLowerCase();
        });
        if (match) {
            applyCostItemFromMaster(item, match);
            renderCostSheet();
            focusCostField(index, '.mr-cost-qty');
            return;
        }
    }
    showCostItemList(index, input.value, 'Item Name');
}

function onCostItemQtyEnter(input) {
    const row = input.closest('tr');
    const index = row ? Number(row.dataset.index) : -1;
    if (index < 0) return;
    const item = page.costItems[index];
    if (isCostItemClosureLocked(item)) {
        focusCostField(index, '.mr-cost-rate');
        return;
    }
    if (item) item.qtyUsed = input.value.replace(/[^\d.]/g, '');
    input.value = item ? item.qtyUsed : input.value;
    paintTotal();
    focusCostField(index, '.mr-cost-rate');
}

function onCostItemRateEnter(input) {
    const row = input.closest('tr');
    const index = row ? Number(row.dataset.index) : -1;
    if (index < 0) return;
    const item = page.costItems[index];
    if (item) item.rate = input.value.replace(/[^\d.]/g, '');
    paintTotal();
    if (index < page.costItems.length - 1) {
        focusCostField(index + 1, '.mr-cost-rate');
    }
}

window.onMaintenanceCostItemSelected = function (response) {
    const start = page.costItemLookupIndex;
    if (!response || !response.length || start < 0) return;
    page.costItemLookupIndex = -1;
    response.forEach(function (picked, offset) {
        let index = start + offset;
        if (offset > 0) {
            page.costItems.splice(start + offset, 0, blankCostItem());
        }
        const row = page.costItems[index];
        if (row) applyCostItemFromMaster(row, picked);
    });
    renderCostSheet();
    focusCostField(start, '.mr-cost-qty');
};

function flushCostRatesFromDom() {
    document.querySelectorAll('#tblCostBody tr[data-index]').forEach(function (tr) {
        const index = Number(tr.dataset.index);
        if (!isFinite(index) || index < 0 || !page.costItems[index]) return;
        const rateBox = tr.querySelector('.mr-cost-rate');
        if (rateBox) page.costItems[index].rate = rateBox.value.replace(/[^\d.]/g, '');
        const qtyBox = tr.querySelector('.mr-cost-qty');
        if (qtyBox && !isCostItemClosureLocked(page.costItems[index])) {
            page.costItems[index].qtyUsed = qtyBox.value.replace(/[^\d.]/g, '');
        }
    });
}

function renderCostSheet() {
    flushCostRatesFromDom();
    syncCostItemsFromClosure();
    const closureLines = (page.costItems || []).filter(function (row) { return isCostItemClosureLocked(row); });
    if (closureLines.length) page.costItems = closureLines;
    let needsMasterLookup = false;
    (page.costItems || []).forEach(function (row) {
        const masterCode = parseIntOr0(row.itemKey);
        if (masterCode > 0 && (!String(row.itemCode || '').trim() || !String(row.itemName || '').trim())) {
            const master = findItemMasterByCode(masterCode);
            if (master) {
                if (!String(row.itemCode || '').trim()) row.itemCode = spareCode(master) || '';
                if (!String(row.itemName || '').trim()) row.itemName = spareName(master) || '';
            } else {
                needsMasterLookup = true;
            }
        }
        ensureCostItemUomDisplay(row);
        if (costRateIsEmpty(row.rate)) row.rate = '';
    });
    if (needsMasterLookup && !plannedSparePickListPromise && !page.costItemsEnrichAttempted) {
        page.costItemsEnrichAttempted = true;
        loadMaintenanceRequestItemMasterPickList().then(function () {
            if (page.tab === 'costing') renderCostSheet();
        }).catch(function () {});
    }
    const body = document.getElementById('tblCostBody');
    if (!body) return;
    if (!page.costItems.length) page.costItems = [blankCostItem()];
    body.innerHTML = page.costItems.map(function (row, index) {
        const locked = isCostItemClosureLocked(row);
        const lockClass = locked ? ' is-locked' : '';
        const lockAttr = locked ? ' readonly tabindex="-1"' : '';
        const rowClass = locked ? ' is-cost-closure-locked' : '';
        const delBtn = locked
            ? '<td class="col-del" aria-hidden="true"></td>'
            : '<td class="col-del"><button type="button" class="mr-spare-delete" title="Remove item" aria-label="Remove item"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M4 7h16M9 7V5h6v2M7 7l1 13h8l1-13M10 11v6M14 11v6"/></svg></button></td>';
        const qtyCell = locked
            ? '<td class="num mr-cost-qty-static">' + esc(row.qtyUsed) + '</td>'
            : '<td class="num"><input type="text" class="mr-spare-field mr-cost-qty" inputmode="decimal" maxlength="10" value="' + esc(row.qtyUsed) + '"></td>';
        return '<tr data-index="' + index + '" class="' + rowClass.trim() + '">'
            + '<td class="mr-item-no">' + (index + 1) + '</td>'
            + '<td><input type="text" class="mr-spare-field mr-cost-code' + lockClass + '" value="' + esc(row.itemCode) + '" placeholder="-- Select Item --" maxlength="40" autocomplete="off"' + lockAttr + '></td>'
            + '<td><input type="text" class="mr-spare-field mr-cost-name' + lockClass + '" value="' + esc(row.itemName) + '" placeholder="-- Select Item --" maxlength="120" autocomplete="off"' + lockAttr + '></td>'
            + qtyCell
            + costItemUnitCellHtml(row, locked)
            + '<td class="num"><input type="text" class="mr-spare-field mr-cost-rate" inputmode="decimal" maxlength="12" value="' + esc(costRateForInput(row.rate)) + '" placeholder="" autocomplete="off"></td>'
            + '<td class="mr-cost-amount num"></td>'
            + delBtn
            + '</tr>';
    }).join('');
    paintTotal();
}

function readCostItems() {
    return (page.costItems || []).map(function (row) {
        const qty = num(row.qtyUsed);
        const rate = num(row.rate);
        return {
            ItemCode: String(row.itemCode || '').trim(),
            ItemName: String(row.itemName || '').trim(),
            QtyUsed: qty,
            Unit: String(row.unit || 'Nos').trim(),
            Rate: rate,
            Amount: qty * rate
        };
    }).filter(function (item) {
        return item.ItemCode || item.ItemName || item.QtyUsed;
    });
}

function rupee(value) {
    return '₹ ' + moneyText(value);
}

function costRowQtyForCalc(index, rowEl) {
    const item = index >= 0 && page.costItems ? page.costItems[index] : null;
    if (item && isCostItemClosureLocked(item) && String(item.qtyUsed || '').trim() !== '') {
        return String(item.qtyUsed).trim();
    }
    const qtyBox = rowEl ? rowEl.querySelector('.mr-cost-qty') : null;
    if (qtyBox) return String(qtyBox.value || '').trim();
    const qtyStatic = rowEl ? rowEl.querySelector('.mr-cost-qty-static') : null;
    if (qtyStatic) return String(qtyStatic.textContent || '').trim();
    return item ? String(item.qtyUsed || '').trim() : '';
}

function costRowRateForCalc(index, rateBox) {
    if (rateBox && rateBox.value !== undefined) return String(rateBox.value).replace(/[^\d.]/g, '');
    const item = index >= 0 && page.costItems ? page.costItems[index] : null;
    return item ? String(item.rate || '').replace(/[^\d.]/g, '') : '';
}

function paintTotal() {
    const empty = { parts: 0, labour: 0, vendor: 0, other: 0, total: 0 };
    if (!document.getElementById('mrSumParts')) return empty;
    let parts = 0;
    document.querySelectorAll('#tblCostBody tr[data-index]').forEach(function (row) {
        const index = Number(row.dataset.index);
        const rateBox = row.querySelector('.mr-cost-rate');
        const amountCell = row.querySelector('.mr-cost-amount');
        if (!rateBox || !amountCell) return;
        const qtyVal = costRowQtyForCalc(index, row);
        const rateVal = costRowRateForCalc(index, rateBox);
        const amount = num(qtyVal) * num(rateVal);
        amountCell.textContent = rateVal === '' && qtyVal === '' ? '' : moneyText(amount);
        if (index >= 0 && page.costItems[index]) {
            page.costItems[index].rate = rateVal;
        }
        parts += amount;
    });
    const labour = num(valueOf('txtCostManHours')) * num(valueOf('txtLabourRate'));
    const vendor = num(valueOf('txtVendorCharge'));
    const other = num(valueOf('txtMiscCharge'));
    const total = parts + labour + vendor + other;
    document.getElementById('mrSumParts').textContent = rupee(parts);
    document.getElementById('mrSumLabour').textContent = rupee(labour);
    document.getElementById('mrSumVendor').textContent = rupee(vendor);
    document.getElementById('mrSumOther').textContent = rupee(other);
    document.getElementById('mrSumTotal').textContent = rupee(total);
    return { parts: parts, labour: labour, vendor: vendor, other: other, total: total };
}

function writeRequestDateTime(textId, nativeId, date) {
    const text = document.getElementById(textId);
    const native = document.getElementById(nativeId);
    if (!text || !native || !date) return;
    native.value = toNativeDateTimeValue(date);
    text.value = formatDisplayDateTime(date);
}

function setDefaultDates() {
    const today = new Date();
    const first = new Date(today.getFullYear(), today.getMonth(), 1);
    const lastOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0);
    writeRequestDateTime('txtRequestDate', 'txtRequestDateNative', today);
    writeDate('txtReportFrom', 'txtReportFromNative', first);
    writeDate('txtReportTo', 'txtReportToNative', lastOfMonth);
    ensureTargetCompletionDateTime(true);
}

function reportPeriodLabelFromFilters() {
    const toDate = parseDisplayDate(valueOf('txtReportTo'));
    const fromDate = parseDisplayDate(valueOf('txtReportFrom'));
    const anchor = toDate || fromDate;
    if (!anchor) return '—';
    return anchor.toLocaleString('en-US', { month: 'short', year: 'numeric' }).toUpperCase();
}

function scheduleReportReload() {
    if (page.tab !== 'report' && !mrIsSingleReportPage()) return;
    if (page.reportBusy) return;
    clearTimeout(page.reportReloadTimer);
    page.reportReloadTimer = setTimeout(loadReportFromFilters, 350);
}

function bindReportFilterEnterKey() {
    const panel = document.getElementById('panelReport');
    if (!panel || panel.dataset.mrReportEnterBound === '1') return;
    panel.dataset.mrReportEnterBound = '1';
    panel.querySelectorAll('.mr-report-filters input.mr-control').forEach(function (input) {
        input.addEventListener('keydown', function (event) {
            if (event.key !== 'Enter') return;
            event.preventDefault();
            if (parseDisplayDate(input.value)) loadReportFromFilters();
        });
    });
}

function bindReportDateReload(textId, nativeId) {
    const text = document.getElementById(textId);
    const native = document.getElementById(nativeId);
    if (!text || !native) return;
    if (text.dataset.mrReportReloadBound === '1') return;
    text.dataset.mrReportReloadBound = '1';
    text.addEventListener('change', function () {
        if (parseDisplayDate(text.value)) scheduleReportReload();
    });
    native.addEventListener('change', function () {
        if (native.value) scheduleReportReload();
    });
}

function writeDate(textId, nativeId, date) {
    const text = document.getElementById(textId);
    const native = document.getElementById(nativeId);
    if (!text || !native || !date) return;
    text.value = formatDisplayDate(date);
    native.value = toIso(date);
}

function bindDateField(textId, nativeId) {
    const text = document.getElementById(textId);
    const native = document.getElementById(nativeId);
    if (!text || !native) return;
    if (text.dataset.mrDateBound === '1') return;
    text.dataset.mrDateBound = '1';
    native.addEventListener('change', function () {
        if (!native.value) return;
        const parts = native.value.split('-');
        text.value = parts[2] + '-' + parts[1] + '-' + parts[0];
        text.classList.remove('is-invalid');
    });
    text.addEventListener('change', function () {
        const date = parseDisplayDate(text.value);
        if (date) native.value = toIso(date);
        text.classList.remove('is-invalid');
    });
}

function employeeSelectOptions(list) {
    return (list || []).map(function (item) {
        const text = scheduleField(item, [
            'EmployeeName', 'employeeName', 'Name', 'Desp', 'DESP', 'UserName', 'PersonName'
        ]) || item.EmployeeName || item.Name || item.Desp || item.UserName || '';
        if (!String(text).trim()) return null;
        const code = parseIntOr0(scheduleField(item, [
            'Code', 'code', 'EmployeeMaster_Code', 'employeeMaster_Code', 'UserMaster_Code', 'userMaster_Code'
        ]));
        const value = code > 0 ? String(code) : String(text).trim();
        return { value: value, text: String(text).trim() };
    }).filter(Boolean);
}

function selectOptionByText(selectId, label) {
    const select = document.getElementById(selectId);
    if (!select || !label) return;
    const needle = String(label).trim().toLowerCase();
    if (!needle) return;
    let matched = false;
    Array.from(select.options).forEach(function (option) {
        if (!matched && String(option.text || '').trim().toLowerCase() === needle) {
            select.value = option.value;
            matched = true;
        }
    });
    if (!matched) {
        Array.from(select.options).forEach(function (option) {
            if (!matched && String(option.text || '').toLowerCase().indexOf(needle) >= 0) {
                select.value = option.value;
                matched = true;
            }
        });
    }
    markPlaceholder(select);
}

function fillSelect(id, items, placeholder) {
    const select = document.getElementById(id);
    if (!select) return;
    const current = select.value;
    const rows = (items || []).filter(function (item) {
        if (!placeholder) return true;
        return String(item.value || '') !== '';
    });
    const head = placeholder
        ? '<option value="">' + esc(placeholder) + '</option>'
        : '';
    select.innerHTML = head + rows.map(function (item) {
        const scheduleAttr = parseIntOr0(item.scheduleMasterCode) > 0
            ? ' data-schedule-master-code="' + esc(String(item.scheduleMasterCode)) + '"'
            : '';
        return '<option value="' + esc(item.value) + '"' + scheduleAttr + '>' + esc(item.text) + '</option>';
    }).join('');
    if (current && Array.from(select.options).some(function (option) { return option.value === current; })) {
        select.value = current;
    }
    markPlaceholder(select);
}

function markPlaceholder(select) {
    select.classList.toggle('is-placeholder', !select.value);
}

function asList(response) {
    if (Array.isArray(response)) return response;
    if (!response || typeof response !== 'object') return [];
    if (Array.isArray(response.$values)) return response.$values;
    if (Array.isArray(response.data)) return response.data;
    if (Array.isArray(response.Data)) return response.Data;
    if (Array.isArray(response.Result)) return response.Result;
    if (Array.isArray(response.result)) return response.result;
    if (Array.isArray(response.Table)) return response.Table;
    if (Array.isArray(response.table)) return response.table;
    if (Array.isArray(response.Table1)) return response.Table1;
    if (Array.isArray(response.table1)) return response.table1;
    if (Array.isArray(response.value)) return response.value;
    if (Array.isArray(response.Value)) return response.Value;
    if (Array.isArray(response.items)) return response.items;
    if (Array.isArray(response.Items)) return response.Items;
    const objectRows = Object.keys(response).map(function (key) { return response[key]; }).filter(function (row) {
        return row && typeof row === 'object' && !Array.isArray(row);
    });
    if (objectRows.length && objectRows.some(function (row) {
        return row.ItemCode != null || row.itemCode != null || row['Item Code'] != null
            || row.ItemName != null || row.itemName != null || row.Desp != null || row.Code != null;
    })) {
        return objectRows;
    }
    return [];
}

function displayOptions(list, textNames, valueNames) {
    return (list || []).map(function (item) {
        const mapped = asOptions([item], textNames, valueNames);
        if (mapped.length) return mapped[0];
        if (!item || typeof item !== 'object') return null;
        const text = Object.keys(item).map(function (key) { return item[key]; }).find(function (value) {
            return value != null && typeof value !== 'object' && String(value).trim() !== '';
        });
        return text != null ? { value: String(text).trim(), text: String(text).trim() } : null;
    }).filter(Boolean);
}

function asOptions(list, textNames, valueNames) {
    return list.map(function (item) {
        if (item == null) return null;
        if (typeof item === 'string' || typeof item === 'number') {
            return { value: String(item), text: String(item) };
        }
        const text = pick(item, textNames);
        const value = pick(item, valueNames) || text;
        if (!text && !value) return null;
        return { value: String(value), text: String(text || value) };
    }).filter(Boolean);
}

function pick(item, names) {
    const keys = Object.keys(item);
    for (let index = 0; index < names.length; index++) {
        const found = keys.find(function (key) { return key.toLowerCase() === names[index].toLowerCase(); });
        if (found != null && item[found] != null && String(item[found]).trim() !== '') return item[found];
    }
    return '';
}

function readRequestNo(response) {
    if (!response) return '';
    if (typeof response === 'string') return response.trim();
    return String(response.RequestNo || response.requestNo || response.EntryNo || response.Number || '').trim();
}

function serverMessage(response, fallback) {
    if (response && typeof response === 'object') {
        const message = response.Msg || response.msg || response.Message || response.message;
        if (message) return String(message);
    }
    return fallback;
}

function valueOf(id) {
    const el = document.getElementById(id);
    return el ? String(el.value || '') : '';
}

function selectedText(id) {
    const select = document.getElementById(id);
    if (!select || !select.value) return '';
    return select.options[select.selectedIndex] ? select.options[select.selectedIndex].text : '';
}

function money(id) {
    const number = Number(valueOf(id));
    return isFinite(number) ? number : 0;
}

function num(value) {
    const number = Number(value);
    return isFinite(number) ? number : 0;
}

function moneyText(value) {
    return num(value).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function invalidate(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add('is-invalid');
}

function clearInvalid() {
    document.querySelectorAll('#mrModule .is-invalid').forEach(function (el) {
        el.classList.remove('is-invalid');
    });
}

function parseIntOr0(value) {
    const n = parseInt(String(value == null ? '' : value).trim(), 10);
    return isNaN(n) ? 0 : n;
}

function parseRequestDate(text) {
    const native = document.getElementById('txtRequestDateNative');
    if (native && native.value) {
        const fromNative = new Date(native.value);
        if (!isNaN(fromNative.getTime())) return fromNative;
    }
    const raw = String(text || '').trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
        const parts = raw.split('-');
        return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    }
    return parseAnyDateTime(raw) || parseDisplayDate(raw);
}

function fieldDateTimeIso(textId, nativeId) {
    const native = document.getElementById(nativeId);
    if (native && native.value) {
        const d = new Date(native.value);
        if (!isNaN(d.getTime())) return toLocalDateTimeIsoString(d);
    }
    const dt = parseAnyDateTime(valueOf(textId));
    return dt ? toLocalDateTimeIsoString(dt) : null;
}

function parseDisplayDateTime(text) {
    const match = /^(\d{2})-(\d{2})-(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(String(text || '').trim());
    if (!match) return null;
    const year = Number(match[3]);
    const month = Number(match[2]);
    const day = Number(match[1]);
    const hours = Number(match[4] || 0);
    const minutes = Number(match[5] || 0);
    const seconds = Number(match[6] || 0);
    const date = new Date(year, month - 1, day, hours, minutes, seconds);
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
    return date;
}

function parseDisplayDate(text) {
    const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(String(text || '').trim());
    if (!match) return null;
    const day = Number(match[1]);
    const month = Number(match[2]);
    const year = Number(match[3]);
    const date = new Date(year, month - 1, day);
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
    return date;
}

function formatDisplayDate(date) {
    return String(date.getDate()).padStart(2, '0') + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + date.getFullYear();
}

function toIso(date) {
    return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
}

function toIsoText(text) {
    const date = parseDisplayDate(text);
    return date ? toIso(date) : '';
}

function displayDate(value) {
    const text = String(value || '');
    if (/^\d{4}-\d{2}-\d{2}/.test(text)) {
        const parts = text.slice(0, 10).split('-');
        return parts[2] + '-' + parts[1] + '-' + parts[0];
    }
    return text;
}

function esc(value) {
    return String(value == null ? '' : value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}
