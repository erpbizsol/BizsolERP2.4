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

const TransporterRegistrationService = {
    GetTransporterRegistrationList: function GetTransporterRegistrationList(cityMasterCode, accountMasterCode) {
        var url = UrlService.API_ENDPOINT_TransporterRegistration
            + '/GetTransporterRegistrationList?CityMaster_Code=' + encodeURIComponent(cityMasterCode || 0)
            + '&AccountMaster_Code=' + encodeURIComponent(accountMasterCode || 0);
        return promiseAjaxCallApi.CallAPI('GET', url, '', { suppressErrorToast: true });
    },
    GetTransporterRegistrationByCode: function GetTransporterRegistrationByCode(code) {
        var url = UrlService.API_ENDPOINT_TransporterRegistration + '/' + encodeURIComponent(code || 0);
        return promiseAjaxCallApi.CallAPI('GET', url, '', { suppressErrorToast: true });
    },
    GetTransporterList: function GetTransporterList() {
        var url = UrlService.API_ENDPOINT_TransporterRegistration + '/GetTransporterList';
        return promiseAjaxCallApi.CallAPI('GET', url, '', { suppressErrorToast: true });
    },
    GetCityList: function GetCityList() {
        var url = UrlService.API_ENDPOINT_TransporterRegistration + '/GetCityList';
        return promiseAjaxCallApi.CallAPI('GET', url, '', { suppressErrorToast: true });
    },
    GetAccountNatureList: function GetAccountNatureList() {
        var url = UrlService.API_ENDPOINT_TransporterRegistration + '/GetAccountNatureList';
        return promiseAjaxCallApi.CallAPI('GET', url, '', { suppressErrorToast: true });
    },
    SaveTransporterRegistration: function SaveTransporterRegistration(data) {
        var payload = Array.isArray(data) ? data : [data];
        var url = UrlService.API_ENDPOINT_TransporterRegistration + '/SaveTransporterRegistration';
        return promiseAjaxCallApi.CallAPI('POST', url, JSON.stringify(payload), { suppressErrorToast: true });
    },
    DeleteTransporterRegistration: function DeleteTransporterRegistration(code, reasonForDelete, cityMasterCode) {
        var url = UrlService.API_ENDPOINT_TransporterRegistration
            + '/DeleteTransporterRegistration?Code=' + encodeURIComponent(code)
            + '&UserMaster_Code=' + encodeURIComponent(authUserCode())
            + '&ReasonForDelete=' + encodeURIComponent(reasonForDelete || '')
            + '&CityMaster_Code=' + encodeURIComponent(cityMasterCode || 0)
            + '&IPAddress=1&Location=1';
        return promiseAjaxCallApi.CallAPI('POST', url, '');
    }
};

export { TransporterRegistrationService };
