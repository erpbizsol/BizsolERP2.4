using Microsoft.AspNetCore.Mvc;

namespace Bizsol.WebERP.UI.Common.Transactions.Areas.CommonTransactions.Controllers
{
    [Area("CommonTransactions")]
    public class DeliveryScheduleController : Controller
    {
        public IActionResult DeliverySchedule()
        {
            return View();
        }
    }
}