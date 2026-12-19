import { UrlService } from '../URL.js';
import { promiseAjaxCallApi } from '../PromiseAjaxCallApi.js';

function authUserCode() {
    try {
        const authKeyData = JSON.parse(sessionStorage.getItem('authKey') || '{}');
        return authKeyData.UserMaster_Code || 0;
    } catch (e) {
        return 0;
    }
}

const VehicleMasterService = {
    GetVehicleMasterList: function GetVehicleMasterList() {
        var url = UrlService.API_ENDPOINT_VehicleMaster + '/GetVehicleMasterList';
        return promiseAjaxCallApi.CallAPI('GET', url, '', { suppressErrorToast: true });
    },
    GetVehicleMasterByCode: function GetVehicleMasterByCode(code) {
        var url = UrlService.API_ENDPOINT_VehicleMaster + '/' + encodeURIComponent(code || 0);
        return promiseAjaxCallApi.CallAPI('GET', url, '', { suppressErrorToast: true });
    },
    GetVehicleMasterDropdownList: function GetVehicleMasterDropdownList() {
        var url = UrlService.API_ENDPOINT_VehicleMaster + '/GetVehicleMasterDropdownList';
        return promiseAjaxCallApi.CallAPI('GET', url, '', { suppressErrorToast: true });
    },
    GetVehicleCategoryList: function GetVehicleCategoryList() {
        var url = UrlService.API_ENDPOINT_VehicleMaster + '/GetVehicleCategoryList';
        return promiseAjaxCallApi.CallAPI('GET', url, '', { suppressErrorToast: true });
    },
    SaveVehicleMaster: function SaveVehicleMaster(data) {
        var payload = Array.isArray(data) ? data : [data];
        var url = UrlService.API_ENDPOINT_VehicleMaster + '/SaveVehicleMaster';
        return promiseAjaxCallApi.CallAPI('POST', url, JSON.stringify(payload), { suppressErrorToast: true });
    },
    DeleteVehicleMaster: function DeleteVehicleMaster(code, reasonForDelete) {
        var url = UrlService.API_ENDPOINT_VehicleMaster
            + '/DeleteVehicleMaster?Code=' + encodeURIComponent(code)
            + '&UserMaster_Code=' + encodeURIComponent(authUserCode())
            + '&ReasonForDelete=' + encodeURIComponent(reasonForDelete || '')
            + '&IPAddress=1&Location=1';
        return promiseAjaxCallApi.CallAPI('POST', url, '');
    }
};

export { VehicleMasterService };
