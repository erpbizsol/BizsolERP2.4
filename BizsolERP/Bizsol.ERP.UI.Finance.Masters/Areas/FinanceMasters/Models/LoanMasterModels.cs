namespace Bizsol.ERP.UI.Finance.Masters.Areas.FinanceMasters.Models
{
    /// <summary>
    /// Matches USP_WebAPI_LoanMaster TVP dbo.TY_LoanMaster and api/LoanMaster save body.
    /// </summary>
    public class LoanMasterHeader
    {
        public int Code { get; set; }
        public int AccountMaster_Code { get; set; }
        public int LedgerMaster_Code { get; set; }
        public string? LedgerName { get; set; }
        public string LenderNature { get; set; } = "";
        public string LoanTenure { get; set; } = "";
        public DateTime? LoanDate { get; set; }
        public string? RepaymentFrequency { get; set; }
        public string? LoanType { get; set; }
        public decimal InterestRate { get; set; }
    }

    /// <summary>Matches dbo.TY_LoanTermSetup / LoanTermSetup.</summary>
    public class LoanTermSetup
    {
        public int Code { get; set; }
        public int LoanMaster_Code { get; set; }
        public decimal LoanAmount { get; set; }
        public int LoanPeriod { get; set; }
        public DateTime? SanctionDate { get; set; }
        public DateTime? ExpiryDate { get; set; }
        public string RepaymentFrequency { get; set; } = "";
        public decimal EMIAmount { get; set; }
        public string? RepaymentScheduleFile { get; set; }
    }

    /// <summary>Matches dbo.TY_LoanCashCreditDetails / LoanCashCreditDetails.</summary>
    public class LoanCashCreditDetails
    {
        public int Code { get; set; }
        public int LoanMaster_Code { get; set; }
        public decimal SanctionedLimit { get; set; }
        public DateTime? LimitValidFrom { get; set; }
        public DateTime? LimitValidTo { get; set; }
        public string IsRenewed { get; set; } = "N";
    }

    /// <summary>Existing LoanTransaction columns used for instalment save (AmountReceived is not written).</summary>
    public class LoanTransaction
    {
        public int Code { get; set; }
        public int LoanMaster_Code { get; set; }
        public DateTime? EMIDate { get; set; }
        public decimal EMIAmount { get; set; }
        public decimal PrincipalAmount { get; set; }
        public decimal InterestAmount { get; set; }
    }

    public class LoanMasterSaveRequest
    {
        public int Code { get; set; }
        public List<LoanMasterHeader> LoanMaster { get; set; } = new();
        public List<LoanTermSetup> LoanTermSetup { get; set; } = new();
        public List<LoanCashCreditDetails> LoanCashCreditDetails { get; set; } = new();
        public List<LoanTransaction> LoanTransaction { get; set; } = new();
    }
}
