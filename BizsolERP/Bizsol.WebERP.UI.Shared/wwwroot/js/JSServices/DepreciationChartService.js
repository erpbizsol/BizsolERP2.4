import { UrlService } from '../URL.js';
import { promiseAjaxCallApi } from '../PromiseAjaxCallApi.js';

const DepreciationChartService = {
    /** GET api/DepreciationChart/GetDepreciationChart?FromDate=&ToDate= — flat rows: group / type / asset */
    GetDepreciationChart: function GetDepreciationChart(fromDate, toDate) {
        var URL = UrlService.API_ENDPOINT_DEPRECIATION_CHART
            + '/GetDepreciationChart?FromDate=' + encodeURIComponent(fromDate || '')
            + '&ToDate=' + encodeURIComponent(toDate || '');
        return promiseAjaxCallApi.CallAPI('GET', URL, '', { suppressErrorToast: true }).then(function (value) {
            return value;
        });
    },

    /** GET api/DepreciationChart/GetFinYearStartDate — financial year start used as From date */
    GetFinYearStartDate: function GetFinYearStartDate() {
        var URL = UrlService.API_ENDPOINT_DEPRECIATION_CHART + '/GetFinYearStartDate';
        return promiseAjaxCallApi.CallAPI('GET', URL, '', { suppressErrorToast: true }).then(function (value) {
            return value;
        });
    },

    /** GET api/DepreciationChart/GetDepreciationPeriod — Year or Month */
    GetDepreciationPeriod: function GetDepreciationPeriod() {
        var URL = UrlService.API_ENDPOINT_DEPRECIATION_CHART + '/GetDepreciationPeriod';
        return promiseAjaxCallApi.CallAPI('GET', URL, '', { suppressErrorToast: true }).then(function (value) {
            return value;
        });
    },

    /** GET api/DepreciationChart/CheckFreeze?ToDate= — Status only; the message is not shown */
    CheckFreeze: function CheckFreeze(toDate) {
        var URL = UrlService.API_ENDPOINT_DEPRECIATION_CHART
            + '/CheckFreeze?ToDate=' + encodeURIComponent(toDate || '');
        return promiseAjaxCallApi.CallAPI('GET', URL, '', { suppressErrorToast: true }).then(function (value) {
            return value;
        });
    },

    /** POST api/DepreciationChart/FreezeAssetsDepreciation { fromDate, toDate, assetGroupMaster_Code } */
    FreezeAssetsDepreciation: function FreezeAssetsDepreciation(fromDate, toDate, assetGroupMasterCode) {
        var URL = UrlService.API_ENDPOINT_DEPRECIATION_CHART + '/FreezeAssetsDepreciation';
        var data = JSON.stringify({
            fromDate: fromDate || '',
            toDate: toDate || '',
            assetGroupMaster_Code: parseInt(assetGroupMasterCode, 10) || 0
        });
        return promiseAjaxCallApi.CallAPI('POST', URL, data, { suppressErrorToast: true }).then(function (value) {
            return value;
        });
    },

    /** POST api/DepreciationChart/VerifyAssetsDepreciation { fromDate, toDate, assetGroupMaster_Code } */
    VerifyAssetsDepreciation: function VerifyAssetsDepreciation(fromDate, toDate, assetGroupMasterCode) {
        var URL = UrlService.API_ENDPOINT_DEPRECIATION_CHART + '/VerifyAssetsDepreciation';
        var data = JSON.stringify({
            fromDate: fromDate || '',
            toDate: toDate || '',
            assetGroupMaster_Code: parseInt(assetGroupMasterCode, 10) || 0
        });
        return promiseAjaxCallApi.CallAPI('POST', URL, data, { suppressErrorToast: true }).then(function (value) {
            return value;
        });
    },

    /** POST api/DepreciationChart/UnFreezeAssetsDepreciation { fromDate, toDate } */
    UnFreezeAssetsDepreciation: function UnFreezeAssetsDepreciation(fromDate, toDate) {
        var URL = UrlService.API_ENDPOINT_DEPRECIATION_CHART + '/UnFreezeAssetsDepreciation';
        var data = JSON.stringify({
            fromDate: fromDate || '',
            toDate: toDate || ''
        });
        return promiseAjaxCallApi.CallAPI('POST', URL, data, { suppressErrorToast: true }).then(function (value) {
            return value;
        });
    },

    /** GET api/DepreciationChart/GetDepreciationDetails?AssetsMaster_Code= */
    GetDepreciationDetails: function GetDepreciationDetails(assetsMasterCode) {
        var URL = UrlService.API_ENDPOINT_DEPRECIATION_CHART
            + '/GetDepreciationDetails?AssetsMaster_Code=' + encodeURIComponent(assetsMasterCode || 0);
        return promiseAjaxCallApi.CallAPI('GET', URL, '', { suppressErrorToast: true }).then(function (value) {
            return value;
        });
    }
};

export { DepreciationChartService };
