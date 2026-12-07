import { UrlService } from '../URL.js';
import { promiseAjaxCallApi } from '../PromiseAjaxCallApi.js';

const PaymentPlanService = {
    GetPaymentPlanPayTypeList: function GetPaymentPlanPayTypeList() {
        var URL = UrlService.API_ENDPOINT_PAYMENT_PLAN + '/GetPaymentPlanPayTypeList';
        return promiseAjaxCallApi.CallAPI('GET', URL, '').then(function (value) {
            return value;
        });
    },
    GetMasterAccountList: function GetMasterAccountList(payTypeMasterCode) {
        var q = '?payTypeMasterCode=' + encodeURIComponent(payTypeMasterCode || 0);
        var URL = UrlService.API_ENDPOINT_PAYMENT_PLAN + '/GetMasterAccountList' + q;
        return promiseAjaxCallApi.CallAPI('GET', URL, '').then(function (value) {
            return value;
        });
    },
    GetBankAccountList: function GetBankAccountList() {
        var URL = UrlService.API_ENDPOINT_PAYMENT_PLAN + '/GetBankAccountList';
        return promiseAjaxCallApi.CallAPI('GET', URL, '').then(function (value) {
            return value;
        });
    },
    GetPartyBankList: function GetPartyBankList(partyName) {
        var q = '?partyName=' + encodeURIComponent(partyName || '');
        var URL = UrlService.API_ENDPOINT_PAYMENT_PLAN + '/GetPartyBankList' + q;
        return promiseAjaxCallApi.CallAPI('GET', URL, '').then(function (value) {
            return value;
        });
    },
    GetEmployeeList: function GetEmployeeList() {
        var URL = UrlService.API_ENDPOINT_PAYMENT_PLAN + '/GetEmployeeList';
        return promiseAjaxCallApi.CallAPI('GET', URL, '').then(function (value) {
            return value;
        });
    },
    GetTableStructure: function GetTableStructure(structureFor) {
        var q = '?structureFor=' + encodeURIComponent(structureFor || 'GRID');
        var URL = UrlService.API_ENDPOINT_PAYMENT_PLAN + '/GetTableStructure' + q;
        return promiseAjaxCallApi.CallAPI('GET', URL, '').then(function (value) {
            return value;
        });
    },
    GetPaymentPlanLocate: function GetPaymentPlanLocate(fromDate, toDate) {
        var q = '?fromDate=' + encodeURIComponent(fromDate || '')
            + '&toDate=' + encodeURIComponent(toDate || '');
        var URL = UrlService.API_ENDPOINT_PAYMENT_PLAN + '/GetPaymentPlanLocate' + q;
        return promiseAjaxCallApi.CallAPI('GET', URL, '').then(function (value) {
            return value;
        });
    },
    GetPayTypeVerificationConfiguration: function GetPayTypeVerificationConfiguration(paymentPlanMasterCode) {
        var q = '?paymentPlanMasterCode=' + encodeURIComponent(paymentPlanMasterCode || 0);
        var URL = UrlService.API_ENDPOINT_PAYMENT_PLAN + '/GetPayTypeVerificationConfiguration' + q;
        return promiseAjaxCallApi.CallAPI('GET', URL, '').then(function (value) {
            return value;
        });
    },
    GetPaymentPlanOldestPendingDate: function GetPaymentPlanOldestPendingDate() {
        var URL = UrlService.API_ENDPOINT_PAYMENT_PLAN + '/GetPaymentPlanOldestPendingDate';
        return promiseAjaxCallApi.CallAPI('GET', URL, '').then(function (value) {
            return value;
        });
    },
    GetPaymentPlanLandingCounts: function GetPaymentPlanLandingCounts(fromDate, toDate) {
        var q = '?fromDate=' + encodeURIComponent(fromDate || '')
            + '&toDate=' + encodeURIComponent(toDate || '');
        var URL = UrlService.API_ENDPOINT_PAYMENT_PLAN + '/GetPaymentPlanLandingCounts' + q;
        return promiseAjaxCallApi.CallAPI('GET', URL, '').then(function (value) {
            return value;
        });
    },
    GetPaymentPlanLandingList: function GetPaymentPlanLandingList(viewTab, fromDate, toDate, statusFilter) {
        var q = '?viewTab=' + encodeURIComponent(viewTab || 'ALL')
            + '&fromDate=' + encodeURIComponent(fromDate || '')
            + '&toDate=' + encodeURIComponent(toDate || '')
            + '&statusFilter=' + encodeURIComponent(statusFilter || '');
        var URL = UrlService.API_ENDPOINT_PAYMENT_PLAN + '/GetPaymentPlanLandingList' + q;
        return promiseAjaxCallApi.CallAPI('GET', URL, '').then(function (value) {
            return value;
        });
    },
    GetPaymentPlanGrid: function GetPaymentPlanGrid(paymentDate, entryType, masterAccountCode, fromBillDate, toBillDate, payTypeMasterCode) {
        var q = '?paymentDate=' + encodeURIComponent(paymentDate || '')
            + '&entryType=' + encodeURIComponent(entryType || 'Go')
            + '&masterAccountCode=' + encodeURIComponent(masterAccountCode || 0)
            + '&fromBillDate=' + encodeURIComponent(fromBillDate || '')
            + '&toBillDate=' + encodeURIComponent(toBillDate || '')
            + '&payTypeMasterCode=' + encodeURIComponent(payTypeMasterCode || 0);
        var URL = UrlService.API_ENDPOINT_PAYMENT_PLAN + '/GetPaymentPlanGrid' + q;
        return promiseAjaxCallApi.CallAPI('GET', URL, '').then(function (value) {
            return value;
        });
    },
    SavePaymentPlan: function SavePaymentPlan(payload) {
        var URL = UrlService.API_ENDPOINT_PAYMENT_PLAN + '/SavePaymentPlan';
        return promiseAjaxCallApi.CallAPI('POST', URL, JSON.stringify(payload)).then(function (value) {
            return value;
        });
    },
    VerifyPaymentPlan: function VerifyPaymentPlan(payload) {
        var URL = UrlService.API_ENDPOINT_PAYMENT_PLAN + '/VerifyPaymentPlan';
        return promiseAjaxCallApi.CallAPI('POST', URL, JSON.stringify(payload)).then(function (value) {
            return value;
        });
    },
    ApprovePaymentPlan: function ApprovePaymentPlan(payload) {
        var URL = UrlService.API_ENDPOINT_PAYMENT_PLAN + '/ApprovePaymentPlan';
        return promiseAjaxCallApi.CallAPI('POST', URL, JSON.stringify(payload)).then(function (value) {
            return value;
        });
    },
    UpdatePaymentPlanReferenceNo: function UpdatePaymentPlanReferenceNo(payload) {
        var URL = UrlService.API_ENDPOINT_PAYMENT_PLAN + '/UpdatePaymentPlanReferenceNo';
        return promiseAjaxCallApi.CallAPI('POST', URL, JSON.stringify(payload)).then(function (value) {
            return value;
        });
    },
    CreatePaymentPlanVoucher: function CreatePaymentPlanVoucher(payload) {
        var URL = UrlService.API_ENDPOINT_PAYMENT_PLAN + '/CreatePaymentPlanVoucher';
        return promiseAjaxCallApi.CallAPI('POST', URL, JSON.stringify(payload)).then(function (value) {
            return value;
        });
    }
};

export { PaymentPlanService };
