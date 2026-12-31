using Microsoft.AspNetCore.Mvc;

namespace Bizsol.ERP.UI.Finance.Masters.Areas.FinanceMasters.Controllers
{
    [Area("FinanceMasters")]
    public class LoanMasterController : Controller
    {
        public IActionResult LoanMaster()
        {
            return View();
        }
    }
}
