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

const LoanMasterService = {
    GetLoanMasterList: function GetLoanMasterList(queryCondition) {
        const URL =
            UrlService.API_ENDPOINT_LOAN_MASTER +
            '/GetLoanMasterList?QueryCondition=' +
            encodeURIComponent(queryCondition || '');
        return promiseAjaxCallApi.CallAPI('GET', URL, '').then(function (value) {
            return value;
        });
    },

    GetLoanMasterLocate: function GetLoanMasterLocate(queryCondition) {
        return LoanMasterService.GetLoanMasterList(queryCondition);
    },

    GetLoanMasterByCode: function GetLoanMasterByCode(code) {
        const URL =
            UrlService.API_ENDPOINT_LOAN_MASTER +
            '/GetLoanMasterByCode?code=' +
            encodeURIComponent(code || 0);
        return promiseAjaxCallApi.CallAPI('GET', URL, '').then(function (value) {
            return value;
        });
    },

    GetLedgerList: function GetLedgerList() {
        const URL = UrlService.API_ENDPOINT_LOAN_MASTER + '/GetLedgerList';
        return promiseAjaxCallApi.CallAPI('GET', URL, '').then(function (value) {
            return value;
        });
    },

    /**
     * POST body matches USP_WebAPI_LoanMaster TVPs.
     * TY_LoanMaster: Code, AccountMaster_Code, LenderNature, LoanTenure, LoanDate, RepaymentFrequency.
     * Files are not posted here; use existing DocumentAttachment / AttachmentControl (DMS).
     */
    SaveLoanMaster: function SaveLoanMaster(payload) {
        const URL = UrlService.API_ENDPOINT_LOAN_MASTER + '/SaveLoanMaster';
        return promiseAjaxCallApi.CallAPI('POST', URL, JSON.stringify(payload)).then(function (value) {
            return value;
        });
    },
    
    DeleteLoanMaster: function DeleteLoanMaster(code, reason) {
        const userCode = authUserCode();
        const URL =
            UrlService.API_ENDPOINT_LOAN_MASTER +
            '/DeleteLoanMaster?Code=' +
            encodeURIComponent(code || 0) +
            '&UserMaster_Code=' +
            encodeURIComponent(userCode) +
            '&ReasonForDelete=' +
            encodeURIComponent(reason || '') +
            '&IPAddress=1&Location=1';
        return promiseAjaxCallApi.CallAPI('POST', URL, '').then(function (value) {
            return value;
        });
    }
};

export { LoanMasterService };
