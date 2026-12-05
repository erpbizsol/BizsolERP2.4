import { UrlService } from '../URL.js';
import { promiseAjaxCallApi } from '../PromiseAjaxCallApi.js';

const StockAgeingReportService = {
    PrintTemplateReport: function PrintTemplateReport(reportFileName, procedureParametersAndValues) {
        var URL = UrlService.API_ENDPOINT_CRYSTAL + '/PrintTemplateReport';
        var payload = {
            ReportFileName: String(reportFileName || '').trim(),
            ProcedureParametersAndValues: procedureParametersAndValues || ''
        };
        return promiseAjaxCallApi.CallAPI('POST', URL, JSON.stringify(payload), { suppressErrorToast: true }).then(
            function (value) {
                return value;
            }
        );
    },
    GetStockReportPlantWiseCategory: function GetStockReportPlantWiseCategory(asOnDate, filterCondition) {
        var URL = UrlService.API_DOCUMENT_StockAgeingReport
            + "/GetStockReportPlantWiseCategory?asOnDate=" + encodeURIComponent(asOnDate)
            + "&FilterCondition=" + encodeURIComponent(filterCondition);
        return promiseAjaxCallApi.CallAPI('GET', URL, "").then(
            function (value) {
                return value;
            }
        );
    },
    GetStockAgeingReportList: function GetStockAgeingReportList(Payload) {
        var URL = UrlService.API_DOCUMENT_StockAgeingReport + "/GetStockAgeingReportList";
        return promiseAjaxCallApi.CallAPI('POST', URL, JSON.stringify(Payload)).then(
            function (value) {
                return value;
            }
        );
    },
    GetLogicalStockDetail: function GetLogicalStockDetail(Payload) {
        var URL = UrlService.API_DOCUMENT_StockAgeingReport + "/GetStockAgeingReportList";
        return promiseAjaxCallApi.CallAPI('POST', URL, JSON.stringify(Payload)).then(
            function (value) {
                return value;
            }
        );
    },
    GetCategoryList: function GetCategoryList() {
        var URL = UrlService.API_DOCUMENT_StockAgeingReport + "/GetCategoryList";
        return promiseAjaxCallApi.CallAPI('GET', URL, "").then(
            function (value) {
                return value;
            }
        );
    },
    GetItemTypeList: function GetItemTypeList() {
        var URL = UrlService.API_DOCUMENT_StockAgeingReport + "/GetItemTypeList";
        return promiseAjaxCallApi.CallAPI('GET', URL, "").then(
            function (value) {
                return value;
            }
        );
    },
    GetWarehouseList: function GetWarehouseList(warehouseGroupName) {
        var URL = UrlService.API_DOCUMENT_StockAgeingReport + "/GetWarehouseList";
        if (warehouseGroupName) {
            URL += "?WarehouseGroupName=" + encodeURIComponent(warehouseGroupName);
        }
        return promiseAjaxCallApi.CallAPI('GET', URL, "").then(
            function (value) {
                return value;
            }
        );
    },
    GetWarehouseGroupsList: function GetWarehouseGroupsList() {
        var URL = UrlService.API_DOCUMENT_StockAgeingReport + "/GetWarehouseGroupsList";
        return promiseAjaxCallApi.CallAPI('GET', URL, "").then(
            function (value) {
                return value;
            }
        );
    },
    GetFixedParameter: function GetFixedParameter() {
        var URL = UrlService.API_DOCUMENT_StockAgeingReport + "/GetFixedParameter";
        return promiseAjaxCallApi.CallAPI('GET', URL, "").then(
            function (value) {
                return value;
            }
        );
    },
    GetReportOptionList: function GetReportOptionList() {
        var URL = UrlService.API_DOCUMENT_StockAgeingReport + "/GetReportOptionList";
        return promiseAjaxCallApi.CallAPI('GET', URL, "").then(
            function (value) {
                return value;
            }
        );
    },
    GetItemNameList: function GetItemNameList(Category, ItemType) {
        var URL = UrlService.API_DOCUMENT_StockAgeingReport + "/GetItemNameList?Category=" + Category + "&ItemType=" + ItemType;
        return promiseAjaxCallApi.CallAPI('GET', URL, "").then(
            function (value) {
                return value;
            }
        );
    },
    GetParameterMasterFilter: function GetParameterMasterFilter(ItemMaster_Code) {
        var URL = UrlService.API_ENDPOINT_ItemSize + "/GetParameterMasterFilter?ItemMaster_Codes=" + encodeURIComponent(ItemMaster_Code);
        return promiseAjaxCallApi.CallAPI('GET', URL, "").then(
            function (value) {
                return value;
            }
        );
    },
    GetStockData: function GetStockData(Level, Code, GodownMasterCode, FilterPayload) {
        var authKeyData = JSON.parse(sessionStorage.getItem('authKey'));
        var payload = FilterPayload || {};
        payload.level            = Level;
        payload.code             = Code;
        payload.godownMasterCode = GodownMasterCode;
        var URL = UrlService.API_DOCUMENT_StockAgeingReport + '/GetStockWithChart';
        return promiseAjaxCallApi.CallAPI('POST', URL, JSON.stringify(payload)).then(
            function (value) {
                return value;
            }
        );
    },

    GetYieldConfigurationList: function GetYieldConfigurationList() {
        var URL = UrlService.API_DOCUMENT_StockAgeingYieldConfiguration + '/GetYieldConfigurationList';
        return promiseAjaxCallApi.CallAPI('GET', URL, '').then(function (value) {
            return value;
        });
    },
    SaveYieldConfigurationRow: function SaveYieldConfigurationRow(payload) {
        var URL = UrlService.API_DOCUMENT_StockAgeingYieldConfiguration + '/SaveYieldConfigurationRow';
        return promiseAjaxCallApi.CallAPI('POST', URL, JSON.stringify(payload)).then(function (value) {
            return value;
        });
    },

    DeleteYieldConfigurationRow: function DeleteYieldConfigurationRow(code) {
        var URL =
            UrlService.API_DOCUMENT_StockAgeingYieldConfiguration +
            '/DeleteYieldConfigurationRow?Code=' +
            encodeURIComponent(code);
        return promiseAjaxCallApi.CallAPI('GET', URL, '').then(function (value) {
            return value;
        });
    },
}

export { StockAgeingReportService }
