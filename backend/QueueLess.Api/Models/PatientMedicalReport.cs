using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace QueueLess.Api.Models;

public static class MedicalReportType
{
    public const string XRay = "X-Ray";
    public const string MRI = "MRI";
    public const string CTScan = "CT Scan";
    public const string Ultrasound = "Ultrasound";
    public const string BloodTest = "Blood Test";
    public const string Pathology = "Pathology";
    public const string ECG = "ECG";
    public const string General = "General Report";
}

public class PatientMedicalReport
{
    [Key]
    public Guid Id { get; set; } = Guid.NewGuid();

    [Required]
    public Guid HospitalId { get; set; }

    [Required]
    public Guid PatientUserId { get; set; }

    [Required]
    public Guid UploadedByUserId { get; set; }

    [Required]
    [MaxLength(200)]
    public string ReportTitle { get; set; } = string.Empty;

    [Required]
    [MaxLength(50)]
    public string ReportType { get; set; } = MedicalReportType.General;

    public DateTime ReportDate { get; set; } = DateTime.UtcNow;

    [MaxLength(200)]
    public string? FileName { get; set; }

    [MaxLength(100)]
    public string? MimeType { get; set; }

    public long? FileSize { get; set; }

    /// <summary>
    /// Base64 encoded file string (e.g., data:image/png;base64,... or data:application/pdf;base64,...)
    /// Allows seamless, self-contained document viewing and downloads across hospitals.
    /// </summary>
    public string? FileBase64 { get; set; }

    [MaxLength(2000)]
    public string? ClinicalFindings { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    // Navigation
    [ForeignKey(nameof(HospitalId))]
    public Hospital Hospital { get; set; } = null!;

    [ForeignKey(nameof(PatientUserId))]
    public User Patient { get; set; } = null!;

    [ForeignKey(nameof(UploadedByUserId))]
    public User UploadedByUser { get; set; } = null!;
}
