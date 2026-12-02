import { UrlService } from '../URL.js';
import { promiseAjaxCallApi } from '../PromiseAjaxCallApi.js';

/**
 * All calls go to one API action: GET {CustomisedReports}/GetCustomisedReports?Mode=...&Code=...
 * Modes (USP_WebAPI_CustomisedReports):
 *   GetCustomisedReportsTemplateList         -> template dropdown
 *   GetCustomisedReportsTemplateDetailsList  -> filter fields for a template (Code = template code)
 *   GetobjList                               -> dropdown values for a filter field (Code = CustomisedReportDetails.Code)
 */
const CustomisedReportsService = {

    GetCustomisedReports: function GetCustomisedReports(Mode, Code) {
        var URL = UrlService.API_ENDPOINT_CUSTOMISED_REPORTS
            + '/GetCustomisedReports?Mode=' + encodeURIComponent(Mode || '')
            + '&Code=' + encodeURIComponent(Code || 0);
        return promiseAjaxCallApi.CallAPI('GET', URL, '').then(function (value) {
            return value;
        });
    },

    GetTemplateList: function GetTemplateList() {
        return CustomisedReportsService.GetCustomisedReports('GetCustomisedReportsTemplateList', 0);
    },

    GetTemplateDetailsList: function GetTemplateDetailsList(TemplateCode) {
        return CustomisedReportsService.GetCustomisedReports('GetCustomisedReportsTemplateDetailsList', TemplateCode);
    },

    GetObjList: function GetObjList(DetailCode) {
        return CustomisedReportsService.GetCustomisedReports('GetobjList', DetailCode);
    },

    /**
     * Show button: sends the Crystal report file name and its parameters to the Crystal API.
     * ProcedureParametersAndValues format: Name='value'#Name2='value'  (same as Template Reports).
     */
    ShowReport: function ShowReport(ReportFileName, ProcedureParametersAndValues) {
        var URL = UrlService.API_ENDPOINT_CRYSTAL + '/PrintTemplateReport';
        var payload = {
            ReportFileName: String(ReportFileName || '').trim(),
            ProcedureParametersAndValues: ProcedureParametersAndValues || '',
        };
        return promiseAjaxCallApi.CallAPI('POST', URL, JSON.stringify(payload), { suppressErrorToast: true });
    },
};

export { CustomisedReportsService };
