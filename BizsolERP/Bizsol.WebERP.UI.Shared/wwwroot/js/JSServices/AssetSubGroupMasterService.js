import { UrlService } from '../URL.js';
import { promiseAjaxCallApi } from '../PromiseAjaxCallApi.js';

const AssetSubGroupMasterService = {
    GetAssetSubGroupMasterList: function () {
        var url = UrlService.API_ENDPOINT_ASSETSUBGROUP + '/GetAssetSubGroupMasterList';
        return promiseAjaxCallApi.CallAPI('GET', url, '', { suppressErrorToast: true });
    },
    GetAssetSubGroupMasterByCode: function (code) {
        var url = UrlService.API_ENDPOINT_ASSETSUBGROUP + '/' + encodeURIComponent(code);
        return promiseAjaxCallApi.CallAPI('GET', url, '', { suppressErrorToast: true });
    },
    SaveAssetSubGroupMaster: function (data) {
        var url = UrlService.API_ENDPOINT_ASSETSUBGROUP + '/SaveAssetSubGroupMaster';
        return promiseAjaxCallApi.CallAPI('POST', url, JSON.stringify(data), { suppressErrorToast: true });
    },
    DeleteAssetSubGroupMaster: function (code, reasonForDelete) {
        var url = UrlService.API_ENDPOINT_ASSETSUBGROUP
            + '/DeleteAssetSubGroupMaster?Code=' + encodeURIComponent(code)
            + '&ReasonForDelete=' + encodeURIComponent(reasonForDelete || '')
            + '&IPAddress=1&Location=1';
        return promiseAjaxCallApi.CallAPI('POST', url, '');
    },
    VerifyAssetSubGroupMaster: function (code) {
        var url = UrlService.API_ENDPOINT_ASSETSUBGROUP
            + '/VerifyAssetSubGroupMaster?Code=' + encodeURIComponent(code);
        return promiseAjaxCallApi.CallAPI('POST', url, '', { suppressErrorToast: true });
    },
    GetAccountMasterFieldConfig: function () {
        var url = UrlService.API_ENDPOINT_ASSETSUBGROUP + '/GetAccountMasterFieldConfig';
        return promiseAjaxCallApi.CallAPI('GET', url, '', { suppressErrorToast: true });
    },
    GetAccountLedgerList: function () {
        var url = UrlService.API_ENDPOINT_ASSETSUBGROUP + '/GetAccountLedgerList';
        return promiseAjaxCallApi.CallAPI('GET', url, '', { suppressErrorToast: true });
    }
};

export { AssetSubGroupMasterService };
