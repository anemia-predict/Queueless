using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using QueueLess.Api.DTOs;
using QueueLess.Api.Models;
using QueueLess.Api.Services;

namespace QueueLess.Api.Controllers;

[Route("api/v1/medical-records")]
public class MedicalRecordsController : BaseApiController
{
    private readonly IMedicalRecordService _medicalRecordService;

    public MedicalRecordsController(IMedicalRecordService medicalRecordService)
    {
        _medicalRecordService = medicalRecordService;
    }

    /// <summary>
    /// Doctor creates a prescription upon or during patient consultation.
    /// </summary>
    [HttpPost("prescriptions")]
    [Authorize(Roles = $"{UserRoles.Doctor},{UserRoles.PlatformAdmin}")]
    public async Task<IActionResult> CreatePrescription([FromBody] CreatePrescriptionDto dto)
    {
        try
        {
            var userId = GetUserId();
            var prescription = await _medicalRecordService.CreatePrescriptionAsync(userId, dto);
            return Ok(prescription);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    /// <summary>
    /// Patient retrieves their own prescription history.
    /// </summary>
    [HttpGet("prescriptions/my")]
    [Authorize]
    public async Task<IActionResult> GetMyPrescriptions()
    {
        try
        {
            var userId = GetUserId();
            var prescriptions = await _medicalRecordService.GetPatientPrescriptionsAsync(userId);
            return Ok(prescriptions);
        }
        catch (Exception ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    /// <summary>
    /// Doctor, Hospital, or Patient views prescriptions for a specific patient.
    /// </summary>
    [HttpGet("prescriptions/patient/{patientId}")]
    [Authorize]
    public async Task<IActionResult> GetPatientPrescriptions(Guid patientId)
    {
        try
        {
            var prescriptions = await _medicalRecordService.GetPatientPrescriptionsAsync(patientId);
            return Ok(prescriptions);
        }
        catch (Exception ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    /// <summary>
    /// Hospital pharmacy looks up a prescription by hospital ID and token number.
    /// </summary>
    [HttpGet("prescriptions/pharmacy/token")]
    [Authorize]
    public async Task<IActionResult> GetPrescriptionByToken([FromQuery] Guid hospitalId, [FromQuery] int tokenNumber)
    {
        try
        {
            var prescription = await _medicalRecordService.GetPrescriptionByTokenAsync(hospitalId, tokenNumber);
            if (prescription == null)
            {
                return NotFound(new { message = $"No prescription found for Token #{tokenNumber} at this hospital." });
            }
            return Ok(prescription);
        }
        catch (Exception ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    /// <summary>
    /// Hospital pharmacy looks up a prescription by scanning booking ID / QR code.
    /// </summary>
    [HttpGet("prescriptions/pharmacy/booking/{bookingId}")]
    [Authorize]
    public async Task<IActionResult> GetPrescriptionByBooking(Guid bookingId)
    {
        try
        {
            var prescription = await _medicalRecordService.GetPrescriptionByBookingAsync(bookingId);
            if (prescription == null)
            {
                return NotFound(new { message = "No prescription found for this booking pass." });
            }
            return Ok(prescription);
        }
        catch (Exception ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    /// <summary>
    /// Hospital pharmacy marks prescription medicines as dispensed.
    /// </summary>
    [HttpPost("prescriptions/{prescriptionId}/dispense")]
    [Authorize(Roles = $"{UserRoles.Pharmacy},{UserRoles.PlatformAdmin}")]
    public async Task<IActionResult> DispensePrescription(Guid prescriptionId, [FromBody] DispensePrescriptionDto dto)
    {
        try
        {
            var pharmacistUserId = GetUserId();
            var result = await _medicalRecordService.DispensePrescriptionAsync(prescriptionId, pharmacistUserId, dto);
            return Ok(result);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    /// <summary>
    /// Diagnostic Lab staff uploads diagnostic / scan report (X-Ray, MRI, Blood test) for a patient.
    /// </summary>
    [HttpPost("reports")]
    [Authorize(Roles = $"{UserRoles.LabTechnician},{UserRoles.PlatformAdmin}")]
    public async Task<IActionResult> UploadReport([FromBody] UploadMedicalReportDto dto)
    {
        try
        {
            var uploaderUserId = GetUserId();
            var report = await _medicalRecordService.UploadReportAsync(uploaderUserId, dto);
            return Ok(report);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    /// <summary>
    /// Unified Medical History: Accessible by any doctor (in any hospital) consulting this patient,
    /// or by hospital staff and the patient.
    /// </summary>
    [HttpGet("history/{patientId}")]
    [Authorize]
    public async Task<IActionResult> GetPatientUnifiedHistory(Guid patientId)
    {
        try
        {
            var history = await _medicalRecordService.GetPatientUnifiedHistoryAsync(patientId);
            return Ok(history);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    /// <summary>
    /// Logged-in patient retrieves their own unified medical history (prescriptions + scan reports).
    /// </summary>
    [HttpGet("history/my")]
    [Authorize]
    public async Task<IActionResult> GetMyUnifiedHistory()
    {
        try
        {
            var userId = GetUserId();
            var history = await _medicalRecordService.GetPatientUnifiedHistoryAsync(userId);
            return Ok(history);
        }
        catch (Exception ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    /// <summary>
    /// Hospital searches patient by name, email, or phone to upload scan reports or dispense medicines.
    /// </summary>
    [HttpGet("search-patients")]
    [Authorize]
    public async Task<IActionResult> SearchPatients([FromQuery] string? query, [FromQuery] Guid? hospitalId)
    {
        try
        {
            var results = await _medicalRecordService.SearchPatientsAsync(query ?? string.Empty, hospitalId);
            return Ok(results);
        }
        catch (Exception ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }
}
