using Microsoft.AspNetCore.Mvc;

namespace Bizsol.WebERP.UI.Common.Masters.Areas.CommonMasters.Controllers
{
    [Area("CommonMasters")]
    public class AssetSubGroupMasterController : Controller
    {
        public IActionResult AssetSubGroupMaster()
        {
            return View();
        }
    }
}
