import { UrlService } from '../URL.js';
import { promiseAjaxCallApi } from '../PromiseAjaxCallApi.js';

const StockYardPurchaseService = {

    Getddl: function Getddl(Mode, Code = 0, FromDate = '', ToDate = '', StatusFilter = '') {
        let url = UrlService.API_ENDPOINT_StockYardPurchase + `/Getddl?Mode=${encodeURIComponent(Mode)}`;
        url += `&Code=${encodeURIComponent(Code || 0)}`;
        if (FromDate) url += `&FromDate=${encodeURIComponent(FromDate)}`;
        if (ToDate) url += `&ToDate=${encodeURIComponent(ToDate)}`;
        if (StatusFilter) url += `&StatusFilter=${encodeURIComponent(StatusFilter)}`;
        return promiseAjaxCallApi.CallAPI('GET', url, '').then(function (value) { return value; });
    },

    GetYardList: function GetYardList(fromDate, toDate, statusFilter) {
        return StockYardPurchaseService.Getddl('YARDLIST', 0, fromDate || '', toDate || '', statusFilter || '');
    },

    GetOfferList: function GetOfferList(fromDate, toDate, listMode) {
        const mode = listMode || 'OFFERLIST_PENDING';
        return StockYardPurchaseService.Getddl(mode, 0, fromDate || '', toDate || '', '');
    },

    GetValidityReport: function GetValidityReport(asOnDate) {
        return StockYardPurchaseService.Getddl('VALIDITYREPORT', 0, asOnDate || '');
    },

    GetImportListInfo: function GetImportListInfo() {
        return StockYardPurchaseService.Getddl('IMPORTLISTINFO');
    },

    GetGodownList: function GetGodownList() {
        return StockYardPurchaseService.Getddl('DDL_GODOWNLIST');
    },

    GetVendorList: function GetVendorList() {
        return StockYardPurchaseService.Getddl('DDL_VENDORLIST');
    },

    Save: function Save(mode, payload) {
        let rows = payload;
        if (typeof rows === 'string') {
            try { rows = JSON.parse(rows); } catch (e) { rows = []; }
        }
        if (!Array.isArray(rows)) rows = [];
        const body = {
            Mode: mode || 'IMPORT',
            StockYardPurchase: rows
        };
        const url = UrlService.API_ENDPOINT_StockYardPurchase + `/SaveStockYardPurchase`;
        return promiseAjaxCallApi.CallAPI('POST', url, JSON.stringify(body)).then(function (value) { return value; });
    },

    DeleteRow: function DeleteRow(code) {
        const url = UrlService.API_ENDPOINT_StockYardPurchase + `/DeleteStockYardPurchase?Code=${encodeURIComponent(code || 0)}`;
        return promiseAjaxCallApi.CallAPI('POST', url, '').then(function (value) { return value; });
    }
};

export { StockYardPurchaseService };