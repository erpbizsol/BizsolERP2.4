import { UrlService } from '../URL.js';
import { promiseAjaxCallApi } from '../PromiseAjaxCallApi.js';

const RMOrderBookingService = {

    GetRMOrderBookingList: function GetRMOrderBookingList(FromDate, ToDate) {
        return RMOrderBookingService.Getddl('LOCATE', 0, FromDate, ToDate);
    },

    GetRMOrderBookingById: function GetRMOrderBookingById(code) {
        return RMOrderBookingService.Getddl('SHOWDATA', code);
    },

    GetExcelData: function GetExcelData(code) {
        let url = UrlService.API_ENDPOINT_RMOrderBooking + `/GetExcelData?Code=${encodeURIComponent(code || 0)}`;
        return promiseAjaxCallApi.CallAPI('GET', url, '').then(function (value) { return value; });
    },

    Getddl: function Getddl(Mode, Code = 0, FromDate = null, ToDate = null) {
        let url = UrlService.API_ENDPOINT_RMOrderBooking + `/Getddl?Mode=${encodeURIComponent(Mode)}`;
        url += `&Code=${encodeURIComponent(Code || 0)}`;
        if (FromDate !== null && FromDate !== undefined && String(FromDate).length > 0) {
            url += `&FromDate=${encodeURIComponent(FromDate)}`;
        }
        if (ToDate !== null && ToDate !== undefined && String(ToDate).length > 0) {
            url += `&ToDate=${encodeURIComponent(ToDate)}`;
        }
        return promiseAjaxCallApi.CallAPI('GET', url, '').then(function (value) { return value; });
    },

    GetNextBookingNumber: function GetNextBookingNumber() {
        return RMOrderBookingService.Getddl('GETNEXTBOOKINGNUMBER');
    },

    GetItemList: function GetItemList() {
        return RMOrderBookingService.Getddl('DDL_ITEMLIST');
    },

    GetGradeList: function GetGradeList() {
        return RMOrderBookingService.Getddl('DDL_GRADELIST');
    },

    GetWidthList: function GetWidthList() {
        return RMOrderBookingService.Getddl('DDL_WIDTHLIST');
    },

    GetThicknessList: function GetThicknessList() {
        return RMOrderBookingService.Getddl('DDL_THICKNESSLIST');
    },

    GetPriorityList: function GetPriorityList() {
        return RMOrderBookingService.Getddl('DDL_PRIORITYLIST');
    },

    GetPlantList: function GetPlantList() {
        return RMOrderBookingService.Getddl('DDL_PlantLIST');
    },

    GetImportFormat: function GetImportFormat() {
        return RMOrderBookingService.Getddl('GETIMPORTFORMAT');
    },

    SaveRMOrderBooking: function SaveRMOrderBooking(payload) {
        let url = UrlService.API_ENDPOINT_RMOrderBooking + `/SaveRMOrderBooking`;
        return promiseAjaxCallApi.CallAPI('POST', url, payload).then(function (value) { return value; });
    },

    DeleteRMOrderBooking: function DeleteRMOrderBooking(code, ReasonForDelete) {
        let url = UrlService.API_ENDPOINT_RMOrderBooking + `/DeleteRMOrderBooking?Code=${code}&ReasonForDelete=${encodeURIComponent(ReasonForDelete || '')}`;
        return promiseAjaxCallApi.CallAPI('POST', url, '').then(function (value) { return value; });
    }
};

export { RMOrderBookingService };
