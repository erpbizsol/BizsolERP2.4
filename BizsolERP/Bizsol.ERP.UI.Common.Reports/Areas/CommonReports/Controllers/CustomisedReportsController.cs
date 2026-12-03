using Microsoft.AspNetCore.Mvc;

namespace Bizsol.WebERP.UI.Common.Reports.Areas.CommonReports.Controllers
{
    [Area("CommonReports")]
    public class CustomisedReportsController : Controller
    {
        public IActionResult CustomisedReports()
        {
            return View();
        }
    }
}
