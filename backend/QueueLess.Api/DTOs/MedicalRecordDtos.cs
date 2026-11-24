using System.ComponentModel.DataAnnotations;

namespace QueueLess.Api.DTOs;

public class PrescriptionItemDto
{
    [Required]
    public string MedicineName { get; set; } = string.Empty;

    public string? Dosage { get; set; } // e.g., "500 mg", "1 tablet"

    public string? Frequency { get; set; } // e.g., "1-0-1", "Twice daily"

    public string? Duration { get; set; } // e.g., "5 days"

    public string? Instructions { get; set; } // e.g., "After meals"
}

public class CreatePrescriptionDto
{
    [Required]
    public Guid BookingId { get; set; }

    [MaxLength(500)]
    public string? Diagnosis { get; set; }

    [MaxLength(1000)]
    public string? ClinicalNotes { get; set; }

    public List<PrescriptionItemDto> Medicines { get; set; } = new();
}

public class DispensePrescriptionDto
{
    [MaxLength(500)]
    public string? PharmacistNotes { get; set; }
}

public class PrescriptionDto
{
    public Guid Id { get; set; }
    public Guid HospitalId { get; set; }
    public string HospitalName { get; set; } = string.Empty;
    public string? HospitalCity { get; set; }
    public Guid PatientUserId { get; set; }
    public string PatientName { get; set; } = string.Empty;
    public string? PatientPhone { get; set; }
    public string? PatientEmail { get; set; }
    public Guid DoctorId { get; set; }
    public string DoctorName { get; set; } = string.Empty;
    public string? DoctorSpecialization { get; set; }
    public Guid DepartmentId { get; set; }
    public string DepartmentName { get; set; } = string.Empty;
    public Guid? BookingId { get; set; }
    public int TokenNumber { get; set; }
    public string? Diagnosis { get; set; }
    public string? ClinicalNotes { get; set; }
    public DateTime PrescribedAt { get; set; }
    public string Status { get; set; } = string.Empty;
    public DateTime? DispensedAt { get; set; }
    public string? DispensedByName { get; set; }
    public string? PharmacistNotes { get; set; }
    public List<PrescriptionItemDto> Medicines { get; set; } = new();
}

public class UploadMedicalReportDto
{
    [Required]
    public Guid PatientUserId { get; set; }

    [Required]
    public Guid HospitalId { get; set; }

    [Required]
    [MaxLength(200)]
    public string ReportTitle { get; set; } = string.Empty;

    [Required]
    [MaxLength(50)]
    public string ReportType { get; set; } = "General Report";

    public DateTime? ReportDate { get; set; }

    [MaxLength(200)]
    public string? FileName { get; set; }

    [MaxLength(100)]
    public string? MimeType { get; set; }

    public long? FileSize { get; set; }

    public string? FileBase64 { get; set; }

    [MaxLength(2000)]
    public string? ClinicalFindings { get; set; }
}

public class MedicalReportDto
{
    public Guid Id { get; set; }
    public Guid HospitalId { get; set; }
    public string HospitalName { get; set; } = string.Empty;
    public string? HospitalCity { get; set; }
    public Guid PatientUserId { get; set; }
    public string PatientName { get; set; } = string.Empty;
    public string? PatientPhone { get; set; }
    public Guid UploadedByUserId { get; set; }
    public string UploadedByName { get; set; } = string.Empty;
    public string ReportTitle { get; set; } = string.Empty;
    public string ReportType { get; set; } = string.Empty;
    public DateTime ReportDate { get; set; }
    public string? FileName { get; set; }
    public string? MimeType { get; set; }
    public long? FileSize { get; set; }
    public string? FileBase64 { get; set; }
    public string? ClinicalFindings { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class PatientUnifiedHistoryDto
{
    public Guid PatientId { get; set; }
    public string PatientName { get; set; } = string.Empty;
    public string PatientEmail { get; set; } = string.Empty;
    public string? PatientPhone { get; set; }
    public List<PrescriptionDto> Prescriptions { get; set; } = new();
    public List<MedicalReportDto> MedicalReports { get; set; } = new();
}

public class PatientSearchResultDto
{
    public Guid Id { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string? PhoneNumber { get; set; }
    public int? LatestTokenNumber { get; set; }
    public string? LatestHospitalName { get; set; }
}
