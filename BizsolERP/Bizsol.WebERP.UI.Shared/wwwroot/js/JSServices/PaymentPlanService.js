import { UrlService } from '../URL.js';
import { promiseAjaxCallApi } from '../PromiseAjaxCallApi.js';

function ppUserGroupMasterCode() {
    var groupCode = 0;
    try {
        var details = JSON.parse(sessionStorage.getItem('UserDetails') || 'null');
        if (Array.isArray(details) && details[0] && details[0].GroupMaster_Code != null) {
            groupCode = parseInt(details[0].GroupMaster_Code, 10) || 0;
        }
    } catch (e) {
        groupCode = 0;
    }
    return groupCode;
}

function ppGroupQuery(first) {
    return (first ? '?' : '&') + 'userGroupMasterCode=' + encodeURIComponent(ppUserGroupMasterCode());
}

const PaymentPlanService = {
    GetPaymentPlanPayTypeList: function GetPaymentPlanPayTypeList() {
        var URL = UrlService.API_ENDPOINT_PAYMENT_PLAN + '/GetPaymentPlanPayTypeList' + ppGroupQuery(true);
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
    // "All payment plans" grid: USP_WebAPI_PaymentPlan LOCATE. The list is AS ON DATE - the proc reads @AsOnDate,
    // else @ToDate, so pass the as-on date as toDate (fromDate is ignored).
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
    // Level progress of one plan (plan = payment date + pay type): USP_PaymentPlanApprovalWorkFlow PLANLEVELS
    GetPaymentPlanApprovalLevels: function GetPaymentPlanApprovalLevels(paymentDate, payTypeMasterCode) {
        var q = '?paymentDate=' + encodeURIComponent(paymentDate || '')
            + '&payTypeMasterCode=' + encodeURIComponent(payTypeMasterCode || 0)
            + ppGroupQuery(false);
        var URL = UrlService.API_ENDPOINT_PAYMENT_PLAN + '/GetPaymentPlanApprovalLevels' + q;
        return promiseAjaxCallApi.CallAPI('GET', URL, '').then(function (value) {
            return value;
        });
    },
    // Lines of one plan with status + CanAct / CanUndo for the logged-in user: USP_PaymentPlanApprovalWorkFlow PLANLINES
    GetPaymentPlanApprovalLines: function GetPaymentPlanApprovalLines(paymentDate, payTypeMasterCode) {
        var q = '?paymentDate=' + encodeURIComponent(paymentDate || '')
            + '&payTypeMasterCode=' + encodeURIComponent(payTypeMasterCode || 0)
            + ppGroupQuery(false);
        var URL = UrlService.API_ENDPOINT_PAYMENT_PLAN + '/GetPaymentPlanApprovalLines' + q;
        return promiseAjaxCallApi.CallAPI('GET', URL, '').then(function (value) {
            return value;
        });
    },
    // One decision per call. The API reads request.Lines, so lines is always filled (also for PARTY and PLAN).
    // payload: { paymentDate, payTypeMasterCode, action: 'A|N|V|R|P', scope: 'LINE|PARTY|PLAN', remarks,
    //   lines: [{ code, accountMasterCode, partyName, dueAmount, remarks }] }
    SubmitPaymentPlanApproval: function SubmitPaymentPlanApproval(payload) {
        var URL = UrlService.API_ENDPOINT_PAYMENT_PLAN + '/SubmitPaymentPlanApproval' + ppGroupQuery(true);
        return promiseAjaxCallApi.CallAPI('POST', URL, JSON.stringify(payload)).then(function (value) {
            return value;
        });
    },
    GetPaymentPlanOldestPendingDate: function GetPaymentPlanOldestPendingDate() {
        var URL = UrlService.API_ENDPOINT_PAYMENT_PLAN + '/GetPaymentPlanOldestPendingDate' + ppGroupQuery(true);
        return promiseAjaxCallApi.CallAPI('GET', URL, '').then(function (value) {
            return value;
        });
    },
    GetPaymentPlanLandingCounts: function GetPaymentPlanLandingCounts(fromDate, toDate) {
        var q = '?fromDate=' + encodeURIComponent(fromDate || '')
            + '&toDate=' + encodeURIComponent(toDate || '')
            + ppGroupQuery(false);
        var URL = UrlService.API_ENDPOINT_PAYMENT_PLAN + '/GetPaymentPlanLandingCounts' + q;
        return promiseAjaxCallApi.CallAPI('GET', URL, '').then(function (value) {
            return value;
        });
    },
    GetPaymentPlanLandingList: function GetPaymentPlanLandingList(viewTab, fromDate, toDate, statusFilter) {
        var q = '?viewTab=' + encodeURIComponent(viewTab || 'ALL')
            + '&fromDate=' + encodeURIComponent(fromDate || '')
            + '&toDate=' + encodeURIComponent(toDate || '')
            + '&statusFilter=' + encodeURIComponent(statusFilter || '')
            + ppGroupQuery(false);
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
            + '&payTypeMasterCode=' + encodeURIComponent(payTypeMasterCode || 0)
            + ppGroupQuery(false);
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
        var URL = UrlService.API_ENDPOINT_PAYMENT_PLAN + '/VerifyPaymentPlan' + ppGroupQuery(true);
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
