using Microsoft.AspNetCore.Mvc;

namespace Bizsol.ERP.UI.Finance.Transactions.Areas.FinanceTransactions.Controllers
{
    [Area("FinanceTransactions")]
    public class PaymentPlanController : Controller
    {
        public IActionResult PaymentPlan()
        {
            return View();
        }
    }
}
