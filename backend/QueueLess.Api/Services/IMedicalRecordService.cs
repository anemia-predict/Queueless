using QueueLess.Api.DTOs;

namespace QueueLess.Api.Services;

public interface IMedicalRecordService
{
    Task<PrescriptionDto> CreatePrescriptionAsync(Guid doctorUserId, CreatePrescriptionDto dto);
    Task<List<PrescriptionDto>> GetPatientPrescriptionsAsync(Guid patientUserId);
    Task<PrescriptionDto?> GetPrescriptionByTokenAsync(Guid hospitalId, int tokenNumber);
    Task<PrescriptionDto?> GetPrescriptionByBookingAsync(Guid bookingId);
    Task<PrescriptionDto> DispensePrescriptionAsync(Guid prescriptionId, Guid pharmacistUserId, DispensePrescriptionDto dto);
    
    Task<MedicalReportDto> UploadReportAsync(Guid uploaderUserId, UploadMedicalReportDto dto);
    Task<PatientUnifiedHistoryDto> GetPatientUnifiedHistoryAsync(Guid patientUserId);
    Task<List<PatientSearchResultDto>> SearchPatientsAsync(string query, Guid? hospitalId = null);
}
