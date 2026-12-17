import { UrlService } from '../URL.js';
import { promiseAjaxCallApi } from '../PromiseAjaxCallApi.js';

const MaintenanceRequestService = {
    GetRequestTypeList: function () {
        var URL = UrlService.API_ENDPOINT_MaintenanceRequest + '/GetRequestTypeList';
        return promiseAjaxCallApi.CallAPI('GET', URL, '', { suppressErrorToast: true });
    },

    GetNextRequestNo: function () {
        var URL = UrlService.API_ENDPOINT_MaintenanceRequest + '/GetNextRequestNo';
        return promiseAjaxCallApi.CallAPI('GET', URL, '', { suppressErrorToast: true });
    },

    GetMaintenanceRequestList: function () {
        var URL = UrlService.API_ENDPOINT_MaintenanceRequest + '/GetMaintenanceRequestList';
        return promiseAjaxCallApi.CallAPI('GET', URL, '', { suppressErrorToast: true });
    },

    /* Upcoming Schedule grid (MaintenanceScheduleMaster + transaction/checklist/items). */
    GetUpcomingScheduleLocate: function (machineMaster_Code) {
        var URL = UrlService.API_ENDPOINT_MaintenanceRequest
            + '/GetUpcomingScheduleLocate?machineMaster_Code=' + encodeURIComponent(machineMaster_Code || 0);
        return promiseAjaxCallApi.CallAPI('GET', URL, '', { suppressErrorToast: true });
    },

    LocateMaintenanceRequest: function (requestNo, code) {
        var URL = UrlService.API_ENDPOINT_MaintenanceRequest
            + '/LocateMaintenanceRequest?requestNo=' + encodeURIComponent(requestNo || '')
            + '&code=' + encodeURIComponent(code || 0);
        return promiseAjaxCallApi.CallAPI('GET', URL, '', { suppressErrorToast: true });
    },

    GetMaintenanceRequestByCode: function (code) {
        var URL = UrlService.API_ENDPOINT_MaintenanceRequest + '/GetMaintenanceRequestByCode?code=' + encodeURIComponent(code || 0);
        return promiseAjaxCallApi.CallAPI('GET', URL, '', { suppressErrorToast: true });
    },

    DeleteMaintenanceRequest: function (code) {
        var URL = UrlService.API_ENDPOINT_MaintenanceRequest + '/DeleteMaintenanceRequest?code=' + encodeURIComponent(code || 0);
        return promiseAjaxCallApi.CallAPI('POST', URL, '', { suppressErrorToast: true });
    },

    GetMachineMasterList: function () {
        var nameUrl = UrlService.API_ENDPOINT_MaintenanceRequest + '/GetMaintenanceNameList';
        var locationUrl = UrlService.API_ENDPOINT_MaintenanceScheduleMaster + '/GetMachineMasterList';
        return promiseAjaxCallApi.CallAPI('GET', nameUrl, '', { suppressErrorToast: true }).then(function (names) {
            return promiseAjaxCallApi.CallAPI('GET', locationUrl, '', { suppressErrorToast: true }).then(function (locations) {
                return mergeMachineLocations(names, locations);
            }).catch(function () {
                return names;
            });
        });
    },

    GetMaintenanceTypeList: function () {
        var URL = UrlService.API_ENDPOINT_MaintenanceRequest + '/GetMaintenanceTypeList';
        return promiseAjaxCallApi.CallAPI('GET', URL, '', { suppressErrorToast: true });
    },
    GetDepartmentList: function () {
        var URL = UrlService.API_ENDPOINT_MaintenanceRequest + '/GetDepartmentList';
        return promiseAjaxCallApi.CallAPI('GET', URL, '', { suppressErrorToast: true });
    },
    GetPeriodicityList: function (machineMaster_Code, maintenanceTypeMaster_Code) {
        var URL = UrlService.API_ENDPOINT_MaintenanceRequest + '/GetPeriodicityList';
        var machineCode = parseInt(machineMaster_Code, 10) || 0;
        var typeCode = parseInt(maintenanceTypeMaster_Code, 10) || 0;
        if (machineCode > 0 || typeCode > 0) {
            URL += '?machineMaster_Code=' + encodeURIComponent(machineCode)
                + '&maintenanceTypeMaster_Code=' + encodeURIComponent(typeCode);
        }
        return promiseAjaxCallApi.CallAPI('GET', URL, '', { suppressErrorToast: true });
    },

    GetPeriodOccurrenceList: function (machineMaster_Code, maintenanceTypeMaster_Code, maintenanceTypeName) {
        var URL = UrlService.API_ENDPOINT_MaintenanceRequest + '/GetPeriodOccurrenceList';
        var machineCode = parseInt(machineMaster_Code, 10) || 0;
        var typeCode = parseInt(maintenanceTypeMaster_Code, 10) || 0;
        var typeName = String(maintenanceTypeName || '').trim();
        var query = [];
        if (machineCode > 0) {
            query.push('machineMaster_Code=' + encodeURIComponent(machineCode));
        }
        if (typeCode > 0) {
            query.push('maintenanceTypeMaster_Code=' + encodeURIComponent(typeCode));
        }
        if (typeName) {
            query.push('maintenanceTypeName=' + encodeURIComponent(typeName));
        }
        if (query.length) {
            URL += '?' + query.join('&');
        }
        return promiseAjaxCallApi.CallAPI('GET', URL, '', { suppressErrorToast: true });
    },

    GetPriorityList: function () {
        var URL = UrlService.API_ENDPOINT_MaintenanceRequest + '/GetPriorityList';
        return promiseAjaxCallApi.CallAPI('GET', URL, '', { suppressErrorToast: true });
    },

    GetMachineStatusList: function () {
        var URL = UrlService.API_ENDPOINT_MaintenanceRequest + '/GetMachineStatusList';
        return promiseAjaxCallApi.CallAPI('GET', URL, '', { suppressErrorToast: true });
    },

    GetVendorList: function () {
        var URL = UrlService.API_ENDPOINT_MaintenanceRequest + '/GetVendorList';
        return promiseAjaxCallApi.CallAPI('GET', URL, '', { suppressErrorToast: true });
    },

    GetGlAccountList: function () {
        var URL = UrlService.API_ENDPOINT_MaintenanceRequest + '/GetGlAccountList';
        return promiseAjaxCallApi.CallAPI('GET', URL, '', { suppressErrorToast: true });
    },

    GetApprovedByList: function () {
        var URL = UrlService.API_ENDPOINT_MaintenanceRequest + '/GetApprovedByList';
        return promiseAjaxCallApi.CallAPI('GET', URL, '', { suppressErrorToast: true });
    },


    GetStoreList: function () {
        var URL = UrlService.API_ENDPOINT_MaintenanceRequest + '/GetStoreList';
        return promiseAjaxCallApi.CallAPI('GET', URL, '', { suppressErrorToast: true });
    },


    GetFailureCategoryList: function () {
        var URL = UrlService.API_ENDPOINT_MaintenanceRequest + '/GetFailureCategoryList';
        return promiseAjaxCallApi.CallAPI('GET', URL, '', { suppressErrorToast: true });
    },

    GetRootCauseList: function () {
        var URL = UrlService.API_ENDPOINT_MaintenanceRequest + '/GetRootCauseList';
        return promiseAjaxCallApi.CallAPI('GET', URL, '', { suppressErrorToast: true });
    },

    GetDispositionList: function () {
        var URL = UrlService.API_ENDPOINT_MaintenanceRequest + '/GetDispositionList';
        return promiseAjaxCallApi.CallAPI('GET', URL, '', { suppressErrorToast: true });
    },

    GetProductionLineStoppedList: function () {
        var URL = UrlService.API_ENDPOINT_MaintenanceRequest + '/GetProductionLineStoppedList';
        return promiseAjaxCallApi.CallAPI('GET', URL, '', { suppressErrorToast: true });
    },

    GetSeverityList: function () {
        var URL = UrlService.API_ENDPOINT_MaintenanceRequest + '/GetSeverityList';
        return promiseAjaxCallApi.CallAPI('GET', URL, '', { suppressErrorToast: true });
    },

    GetAssignEmployeeList: function () {
        var URL = UrlService.API_ENDPOINT_MaintenanceRequest + '/GetAssignEmployeeList';
        return promiseAjaxCallApi.CallAPI('GET', URL, '', { suppressErrorToast: true });
    },

    GetEmployeeTechnicianList: function () {
        var URL = UrlService.API_ENDPOINT_MaintenanceRequest + '/GetEmployeeTechnicianList';                    
        return promiseAjaxCallApi.CallAPI('GET', URL, '', { suppressErrorToast: true });
    },

    GetMaintenanceTeamList: function () {
        var URL = UrlService.API_ENDPOINT_MaintenanceRequest + '/GetMaintenanceTeamList';
        return promiseAjaxCallApi.CallAPI('GET', URL, '', { suppressErrorToast: true });
    },
    GetChecktList: function () {
        var URL = UrlService.API_ENDPOINT_MaintenanceRequest + '/GetChecktList';
        return promiseAjaxCallApi.CallAPI('GET', URL, '', { suppressErrorToast: true });
    },

    GetClosureItemStock: function (maintenanceRequestCode, godownMaster_Code) {
        var URL = UrlService.API_ENDPOINT_MaintenanceRequest
            + '/GetClosureItemStock?code=' + encodeURIComponent(maintenanceRequestCode || 0)
            + '&godownMaster_Code=' + encodeURIComponent(godownMaster_Code || '');
        return promiseAjaxCallApi.CallAPI('GET', URL, '', { suppressErrorToast: true });
    },

    GetActionMasterList: function () {
        var URL = UrlService.API_ENDPOINT_MaintenanceScheduleMaster + '/GetActionMasterList';
        return promiseAjaxCallApi.CallAPI('GET', URL, '', { suppressErrorToast: true });
    },

    GetItemMasterList: function () {
        var URL = UrlService.API_ENDPOINT_MaintenanceRequest + '/GetItemMasterList';
        return promiseAjaxCallApi.CallAPI('GET', URL, '', { suppressErrorToast: true });
    },

    SaveMaintenanceRequest: function (data) {
        var URL = UrlService.API_ENDPOINT_MaintenanceRequest + '/SaveMaintenanceRequest';
        return promiseAjaxCallApi.CallAPI('POST', URL, JSON.stringify(data || {}), { suppressErrorToast: true });
    },

    SaveMaintenanceClosure: function (data) {
        var URL = UrlService.API_ENDPOINT_MaintenanceRequest + '/SaveMaintenanceClosure';
        return promiseAjaxCallApi.CallAPI('POST', URL, JSON.stringify(data || {}), { suppressErrorToast: true });
    },

    SaveMaintenanceCosting: function (data) {
        var URL = UrlService.API_ENDPOINT_MaintenanceRequest + '/SaveMaintenanceCosting';
        return promiseAjaxCallApi.CallAPI('POST', URL, JSON.stringify(data || {}), { suppressErrorToast: true });
    },

    GetCostStockReport: function (fromDate, toDate, machineCode, groupBy) {
        var mc = machineCode == null || machineCode === '' ? 0 : machineCode;
        var query = '?fromDate=' + encodeURIComponent(fromDate || '')
            + '&toDate=' + encodeURIComponent(toDate || '')
            + '&machineCode=' + encodeURIComponent(mc)
            + '&groupBy=' + encodeURIComponent(groupBy || 'Machine');
        var base = UrlService.API_ENDPOINT_MaintenanceRequest;
        var primary = base + '/GetCostStockReport' + query;
        return promiseAjaxCallApi.CallAPI('GET', primary, '', { suppressErrorToast: true }).catch(function (err) {
            var status = err && err.xhr ? err.xhr.status : 0;
            if (status !== 404 && status !== 405) {
                throw err;
            }
            var alias = base + '/CostStockReport' + query;
            return promiseAjaxCallApi.CallAPI('GET', alias, '', { suppressErrorToast: true });
        });
    }
};

function asRows(response) {
    if (Array.isArray(response)) return response;
    if (response && Array.isArray(response.$values)) return response.$values;
    if (response && Array.isArray(response.data)) return response.data;
    return [];
}

function locationText(item) {
    if (!item || typeof item !== 'object') return '';
    const keys = Object.keys(item);
    const found = keys.find(function (key) {
        const name = key.replace(/[\s_]/g, '').toLowerCase();
        return name === 'location' || name === 'machinelocation' || name === 'locationname' || name === 'godownname' || name === 'loc';
    });
    return found && item[found] != null ? String(item[found]).trim() : '';
}

function machineKeys(item) {
    return [item.Code, item.code, item.MachineMaster_Code, item.MachineNo, item.machineNo, item.Desp, item.desp, item.MachineName, item.Name]
        .filter(function (value) { return value != null && String(value).trim() !== ''; })
        .map(function (value) { return String(value).trim().toLowerCase(); });
}

function mergeMachineLocations(names, locations) {
    const nameList = asRows(names);
    const locationList = asRows(locations);
    const byKey = {};
    locationList.forEach(function (item) {
        const location = locationText(item);
        if (!location) return;
        machineKeys(item).forEach(function (key) { byKey[key] = location; });
    });
    const target = nameList.length ? nameList : locationList;
    target.forEach(function (item) {
        if (locationText(item)) return;
        const match = machineKeys(item).find(function (key) { return byKey[key]; });
        if (match) item.Location = byKey[match];
    });
    return target;
}

export { MaintenanceRequestService };
