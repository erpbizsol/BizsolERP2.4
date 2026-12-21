import { UrlService } from '../URL.js';
import { promiseAjaxCallApi } from '../PromiseAjaxCallApi.js';

function opQuery(otherParameter, fallback) {
    return 'OtherParameter=' + encodeURIComponent(otherParameter || fallback || 'BUYER');
}

const DeliveryScheduleService = {
    GetNextEntryNo: function GetNextEntryNo(otherParameter, options) {
        var url = UrlService.API_ENDPOINT_DELIVERY_SCHEDULE
            + '/GetNextEntryNo?' + opQuery(otherParameter, 'BUYER');
        return promiseAjaxCallApi.CallAPI('GET', url, '', options || {});
    },

    GetUOMMasterList: function GetUOMMasterList(options) {
        var url = UrlService.API_ENDPOINT_UOM + '/GetUOMMasterList';
        return promiseAjaxCallApi.CallAPI('GET', url, '', options || {});
    },

    GetMaintainStockInSingleUnit: function GetMaintainStockInSingleUnit(options) {
        var url = UrlService.API_ENDPOINT_DELIVERY_SCHEDULE + '/GetMaintainStockInSingleUnit';
        return promiseAjaxCallApi.CallAPI('GET', url, '', options || {});
    },

    GetQtyGridDisplayParams: function GetQtyGridDisplayParams(options) {
        var url = UrlService.API_ENDPOINT_DELIVERY_SCHEDULE + '/GetQtyGridDisplayParams';
        return promiseAjaxCallApi.CallAPI('GET', url, '', options || {});
    },

    GetMonthWiseWeeks: function GetMonthWiseWeeks(monthStartDate, options) {
        var url = UrlService.API_ENDPOINT_DELIVERY_SCHEDULE
            + '/GetMonthWiseWeeks?MonthStartDate=' + encodeURIComponent(monthStartDate || '');
        return promiseAjaxCallApi.CallAPI('GET', url, '', options || {});
    },

    GetPendingBuyerClientsAndOrders: function GetPendingBuyerClientsAndOrders(customerMasterCode, options) {
        var url = UrlService.API_ENDPOINT_DELIVERY_SCHEDULE
            + '/GetPendingBuyerClientsAndOrders?CustomerMaster_Code='
            + encodeURIComponent(customerMasterCode || 0);
        return promiseAjaxCallApi.CallAPI('GET', url, '', options || {});
    },

    GetBuyerPOOrderLines: function GetBuyerPOOrderLines(orderNo, options) {
        var url = UrlService.API_ENDPOINT_DELIVERY_SCHEDULE
            + '/GetBuyerPOOrderLines?OrderNo=' + encodeURIComponent(orderNo || '');
        return promiseAjaxCallApi.CallAPI('GET', url, '', options || {});
    },

    GetPendingPoVendorsAndOrders: function GetPendingPoVendorsAndOrders(vendorMasterCode, otherParameter, options) {
        var url = UrlService.API_ENDPOINT_DELIVERY_SCHEDULE
            + '/GetPendingPoVendorsAndOrders?VendorMaster_Code='
            + encodeURIComponent(vendorMasterCode || 0)
            + '&' + opQuery(otherParameter, 'POS');
        return promiseAjaxCallApi.CallAPI('GET', url, '', options || {});
    },

    GetPoOrderLines: function GetPoOrderLines(purchaseOrderMasterCode, otherParameter, options) {
        var url = UrlService.API_ENDPOINT_DELIVERY_SCHEDULE
            + '/GetPoOrderLines?PurchaseOrderMaster_Code='
            + encodeURIComponent(purchaseOrderMasterCode || 0)
            + '&' + opQuery(otherParameter, 'POS');
        return promiseAjaxCallApi.CallAPI('GET', url, '', options || {});
    },

    GetEntryList: function GetEntryList(otherParameter, options) {
        var url = UrlService.API_ENDPOINT_DELIVERY_SCHEDULE
            + '/GetEntryList?' + opQuery(otherParameter, 'BUYER');
        return promiseAjaxCallApi.CallAPI('GET', url, '', options || {});
    },

    GetEntryDetail: function GetEntryDetail(otherParameter, entryNo, finYear, options) {
        var url = UrlService.API_ENDPOINT_DELIVERY_SCHEDULE
            + '/GetEntryDetail?' + opQuery(otherParameter, 'BUYER')
            + '&EntryNo=' + encodeURIComponent(entryNo || 0)
            + '&FinYear=' + encodeURIComponent(finYear || '');
        return promiseAjaxCallApi.CallAPI('GET', url, '', options || {});
    },

    GetBuyerEntryDispatchStatus: function GetBuyerEntryDispatchStatus(entryNo, finYear, options) {
        var url = UrlService.API_ENDPOINT_DELIVERY_SCHEDULE
            + '/GetBuyerEntryDispatchStatus?EntryNo=' + encodeURIComponent(entryNo || 0)
            + '&FinYear=' + encodeURIComponent(finYear || '');
        return promiseAjaxCallApi.CallAPI('GET', url, '', options || {});
    },

    GetBuyerEntryDeleteStatus: function GetBuyerEntryDeleteStatus(entryNo, finYear, options) {
        var url = UrlService.API_ENDPOINT_DELIVERY_SCHEDULE
            + '/GetBuyerEntryDeleteStatus?EntryNo=' + encodeURIComponent(entryNo || 0)
            + '&FinYear=' + encodeURIComponent(finYear || '');
        return promiseAjaxCallApi.CallAPI('GET', url, '', options || {});
    },

    GetPoEntryDispatchStatus: function GetPoEntryDispatchStatus(entryNo, finYear, options) {
        var url = UrlService.API_ENDPOINT_DELIVERY_SCHEDULE
            + '/GetPoEntryDispatchStatus?EntryNo=' + encodeURIComponent(entryNo || 0)
            + '&FinYear=' + encodeURIComponent(finYear || '');
        return promiseAjaxCallApi.CallAPI('GET', url, '', options || {});
    },

    GetPoEntryDeleteStatus: function GetPoEntryDeleteStatus(entryNo, finYear, options) {
        var url = UrlService.API_ENDPOINT_DELIVERY_SCHEDULE
            + '/GetPoEntryDeleteStatus?EntryNo=' + encodeURIComponent(entryNo || 0)
            + '&FinYear=' + encodeURIComponent(finYear || '');
        return promiseAjaxCallApi.CallAPI('GET', url, '', options || {});
    },

    GetPoDeliveryPreview: function GetPoDeliveryPreview(otherParameter, entryNo, finYear, options) {
        var url = UrlService.API_ENDPOINT_DELIVERY_SCHEDULE
            + '/GetPoDeliveryPreview?' + opQuery(otherParameter, 'POR')
            + '&EntryNo=' + encodeURIComponent(entryNo || 0)
            + '&FinYear=' + encodeURIComponent(finYear || '');
        return promiseAjaxCallApi.CallAPI('GET', url, '', options || {});
    },

    DeleteEntry: function DeleteEntry(otherParameter, entryNo, finYear, reasonForDelete) {
        var url = UrlService.API_ENDPOINT_DELIVERY_SCHEDULE
            + '/DeleteEntry?' + opQuery(otherParameter, 'BUYER')
            + '&EntryNo=' + encodeURIComponent(entryNo || 0)
            + '&FinYear=' + encodeURIComponent(finYear || '')
            + '&ReasonForDelete=' + encodeURIComponent(reasonForDelete || '')
            + '&IPAddress=1&Location=1';
        return promiseAjaxCallApi.CallAPI('DELETE', url, '');
    },

    SaveBuyerPODeliverySchedule: function SaveBuyerPODeliverySchedule(payload) {
        var url = UrlService.API_ENDPOINT_DELIVERY_SCHEDULE + '/SaveBuyerPODeliverySchedule';
        return promiseAjaxCallApi.CallAPI('POST', url, JSON.stringify(payload || {}));
    },

    SavePurchaseOrderDeliverySchedule: function SavePurchaseOrderDeliverySchedule(payload) {
        var url = UrlService.API_ENDPOINT_DELIVERY_SCHEDULE + '/SavePurchaseOrderDeliverySchedule';
        return promiseAjaxCallApi.CallAPI('POST', url, JSON.stringify(payload || {}));
    },

    VerifyEntry: function VerifyEntry(otherParameter, entryNo, finYear, options) {
        var url = UrlService.API_ENDPOINT_DELIVERY_SCHEDULE
            + '/VerifyEntry?' + opQuery(otherParameter, 'BUYER')
            + '&EntryNo=' + encodeURIComponent(entryNo || 0)
            + '&FinYear=' + encodeURIComponent(finYear || '');
        return promiseAjaxCallApi.CallAPI('PUT', url, '', options || {});
    },

    UpdatePoTransactionUom: function UpdatePoTransactionUom(purchaseOrderTransactionCode, uomMasterCode, options) {
        var url = UrlService.API_ENDPOINT_DELIVERY_SCHEDULE
            + '/UpdatePoTransactionUom?PurchaseOrderTransaction_Code='
            + encodeURIComponent(purchaseOrderTransactionCode || 0)
            + '&UOMMaster_Code=' + encodeURIComponent(uomMasterCode || 0);
        return promiseAjaxCallApi.CallAPI('PUT', url, '', options || {});
    }
};

export { DeliveryScheduleService };