using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using QueueLess.Api.Data;
using QueueLess.Api.DTOs;
using QueueLess.Api.Models;

namespace QueueLess.Api.Services;

public class MedicalRecordService : IMedicalRecordService
{
    private readonly ApplicationDbContext _db;

    public MedicalRecordService(ApplicationDbContext db)
    {
        _db = db;
    }

    public async Task<PrescriptionDto> CreatePrescriptionAsync(Guid doctorUserId, CreatePrescriptionDto dto)
    {
        var booking = await _db.Bookings
            .Include(b => b.Hospital)
            .Include(b => b.Patient)
            .Include(b => b.Doctor)
            .Include(b => b.Department)
            .FirstOrDefaultAsync(b => b.Id == dto.BookingId);

        if (booking == null)
            throw new KeyNotFoundException("Booking not found.");

        if (booking.Status == BookingStatus.NoShow || booking.Status == BookingStatus.Cancelled)
        {
            throw new InvalidOperationException($"Cannot issue prescription: Token #{booking.TokenNumber} is marked as {booking.Status}. Prescriptions can only be given to active consulting or attended patients.");
        }

        var existingPrescription = await _db.Prescriptions.FirstOrDefaultAsync(p => p.BookingId == booking.Id);
        if (existingPrescription != null)
        {
            throw new InvalidOperationException($"A prescription has already been issued for Token #{booking.TokenNumber}.");
        }

        var doctor = await _db.Doctors.FirstOrDefaultAsync(d => d.Id == booking.DoctorId || d.UserId == doctorUserId);
        var doctorId = doctor?.Id ?? booking.DoctorId;

        var medicinesJson = JsonSerializer.Serialize(dto.Medicines ?? new List<PrescriptionItemDto>());

        var prescription = new Prescription
        {
            Id = Guid.NewGuid(),
            HospitalId = booking.HospitalId,
            PatientUserId = booking.PatientUserId,
            DoctorId = doctorId,
            DepartmentId = booking.DepartmentId,
            BookingId = booking.Id,
            TokenNumber = booking.TokenNumber,
            Diagnosis = dto.Diagnosis,
            ClinicalNotes = dto.ClinicalNotes,
            PrescribedAt = DateTime.UtcNow,
            Status = PrescriptionStatus.Prescribed,
            MedicinesJson = medicinesJson,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        _db.Prescriptions.Add(prescription);
        await _db.SaveChangesAsync();

        return MapToPrescriptionDto(prescription, booking.Hospital, booking.Patient, booking.Doctor, booking.Department);
    }

    public async Task<List<PrescriptionDto>> GetPatientPrescriptionsAsync(Guid patientUserId)
    {
        var prescriptions = await _db.Prescriptions
            .Include(p => p.Hospital)
            .Include(p => p.Patient)
            .Include(p => p.Doctor)
            .Include(p => p.Department)
            .Include(p => p.DispensedByUser)
            .Where(p => p.PatientUserId == patientUserId)
            .OrderByDescending(p => p.PrescribedAt)
            .ToListAsync();

        return prescriptions.Select(p => MapToPrescriptionDto(p, p.Hospital, p.Patient, p.Doctor, p.Department, p.DispensedByUser)).ToList();
    }

    public async Task<PrescriptionDto?> GetPrescriptionByTokenAsync(Guid hospitalId, int tokenNumber)
    {
        var prescription = await _db.Prescriptions
            .Include(p => p.Hospital)
            .Include(p => p.Patient)
            .Include(p => p.Doctor)
            .Include(p => p.Department)
            .Include(p => p.DispensedByUser)
            .Where(p => p.HospitalId == hospitalId && p.TokenNumber == tokenNumber)
            .OrderByDescending(p => p.PrescribedAt)
            .FirstOrDefaultAsync();

        if (prescription == null) return null;

        return MapToPrescriptionDto(prescription, prescription.Hospital, prescription.Patient, prescription.Doctor, prescription.Department, prescription.DispensedByUser);
    }

    public async Task<PrescriptionDto?> GetPrescriptionByBookingAsync(Guid bookingId)
    {
        var prescription = await _db.Prescriptions
            .Include(p => p.Hospital)
            .Include(p => p.Patient)
            .Include(p => p.Doctor)
            .Include(p => p.Department)
            .Include(p => p.DispensedByUser)
            .Where(p => p.BookingId == bookingId)
            .OrderByDescending(p => p.PrescribedAt)
            .FirstOrDefaultAsync();

        if (prescription == null) return null;

        return MapToPrescriptionDto(prescription, prescription.Hospital, prescription.Patient, prescription.Doctor, prescription.Department, prescription.DispensedByUser);
    }

    public async Task<PrescriptionDto> DispensePrescriptionAsync(Guid prescriptionId, Guid pharmacistUserId, DispensePrescriptionDto dto)
    {
        var prescription = await _db.Prescriptions
            .Include(p => p.Hospital)
            .Include(p => p.Patient)
            .Include(p => p.Doctor)
            .Include(p => p.Department)
            .Include(p => p.DispensedByUser)
            .FirstOrDefaultAsync(p => p.Id == prescriptionId);

        if (prescription == null)
            throw new KeyNotFoundException("Prescription not found.");

        prescription.Status = PrescriptionStatus.Dispensed;
        prescription.DispensedAt = DateTime.UtcNow;
        prescription.DispensedByUserId = pharmacistUserId;
        prescription.PharmacistNotes = dto.PharmacistNotes;
        prescription.UpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync();

        var pharmacist = await _db.Users.FirstOrDefaultAsync(u => u.Id == pharmacistUserId);
        return MapToPrescriptionDto(prescription, prescription.Hospital, prescription.Patient, prescription.Doctor, prescription.Department, pharmacist);
    }

    public async Task<MedicalReportDto> UploadReportAsync(Guid uploaderUserId, UploadMedicalReportDto dto)
    {
        var patient = await _db.Users.FirstOrDefaultAsync(u => u.Id == dto.PatientUserId);
        if (patient == null)
            throw new KeyNotFoundException("Patient not found.");

        var hospital = await _db.Hospitals.FirstOrDefaultAsync(h => h.Id == dto.HospitalId);
        if (hospital == null)
            throw new KeyNotFoundException("Hospital not found.");

        var uploader = await _db.Users.FirstOrDefaultAsync(u => u.Id == uploaderUserId);

        var report = new PatientMedicalReport
        {
            Id = Guid.NewGuid(),
            HospitalId = dto.HospitalId,
            PatientUserId = dto.PatientUserId,
            UploadedByUserId = uploaderUserId,
            ReportTitle = dto.ReportTitle,
            ReportType = string.IsNullOrWhiteSpace(dto.ReportType) ? MedicalReportType.General : dto.ReportType,
            ReportDate = dto.ReportDate ?? DateTime.UtcNow,
            FileName = dto.FileName,
            MimeType = dto.MimeType,
            FileSize = dto.FileSize,
            FileBase64 = dto.FileBase64,
            ClinicalFindings = dto.ClinicalFindings,
            CreatedAt = DateTime.UtcNow
        };

        _db.PatientMedicalReports.Add(report);
        await _db.SaveChangesAsync();

        return new MedicalReportDto
        {
            Id = report.Id,
            HospitalId = report.HospitalId,
            HospitalName = hospital.Name,
            HospitalCity = hospital.City,
            PatientUserId = report.PatientUserId,
            PatientName = patient.FullName,
            PatientPhone = patient.PhoneNumber,
            UploadedByUserId = uploaderUserId,
            UploadedByName = uploader?.FullName ?? "Hospital Staff",
            ReportTitle = report.ReportTitle,
            ReportType = report.ReportType,
            ReportDate = report.ReportDate,
            FileName = report.FileName,
            MimeType = report.MimeType,
            FileSize = report.FileSize,
            FileBase64 = report.FileBase64,
            ClinicalFindings = report.ClinicalFindings,
            CreatedAt = report.CreatedAt
        };
    }

    public async Task<PatientUnifiedHistoryDto> GetPatientUnifiedHistoryAsync(Guid patientUserId)
    {
        var patient = await _db.Users.FirstOrDefaultAsync(u => u.Id == patientUserId);
        if (patient == null)
            throw new KeyNotFoundException("Patient not found.");

        // Fetch ALL prescriptions across ALL hospitals
        var prescriptions = await _db.Prescriptions
            .Include(p => p.Hospital)
            .Include(p => p.Doctor)
            .Include(p => p.Department)
            .Include(p => p.DispensedByUser)
            .Where(p => p.PatientUserId == patientUserId)
            .OrderByDescending(p => p.PrescribedAt)
            .ToListAsync();

        // Fetch ALL scan / lab reports across ALL hospitals
        var reports = await _db.PatientMedicalReports
            .Include(r => r.Hospital)
            .Include(r => r.UploadedByUser)
            .Where(r => r.PatientUserId == patientUserId)
            .OrderByDescending(r => r.ReportDate)
            .ToListAsync();

        return new PatientUnifiedHistoryDto
        {
            PatientId = patient.Id,
            PatientName = patient.FullName,
            PatientEmail = patient.Email,
            PatientPhone = patient.PhoneNumber,
            Prescriptions = prescriptions.Select(p => MapToPrescriptionDto(p, p.Hospital, patient, p.Doctor, p.Department, p.DispensedByUser)).ToList(),
            MedicalReports = reports.Select(r => new MedicalReportDto
            {
                Id = r.Id,
                HospitalId = r.HospitalId,
                HospitalName = r.Hospital?.Name ?? "Unknown Hospital",
                HospitalCity = r.Hospital?.City,
                PatientUserId = r.PatientUserId,
                PatientName = patient.FullName,
                PatientPhone = patient.PhoneNumber,
                UploadedByUserId = r.UploadedByUserId,
                UploadedByName = r.UploadedByUser?.FullName ?? "Hospital Diagnostic Staff",
                ReportTitle = r.ReportTitle,
                ReportType = r.ReportType,
                ReportDate = r.ReportDate,
                FileName = r.FileName,
                MimeType = r.MimeType,
                FileSize = r.FileSize,
                FileBase64 = r.FileBase64,
                ClinicalFindings = r.ClinicalFindings,
                CreatedAt = r.CreatedAt
            }).ToList()
        };
    }

    public async Task<List<PatientSearchResultDto>> SearchPatientsAsync(string query, Guid? hospitalId = null)
    {
        query = (query ?? string.Empty).Trim().ToLower();

        var usersQuery = _db.Users.AsQueryable();

        if (!string.IsNullOrEmpty(query))
        {
            usersQuery = usersQuery.Where(u =>
                u.FullName.ToLower().Contains(query) ||
                u.Email.ToLower().Contains(query) ||
                (u.PhoneNumber != null && u.PhoneNumber.Contains(query)));
        }

        var patients = await usersQuery
            .Where(u => u.Role == UserRoles.Patient)
            .Take(15)
            .ToListAsync();

        var results = new List<PatientSearchResultDto>();

        foreach (var p in patients)
        {
            var latestBooking = await _db.Bookings
                .Include(b => b.Hospital)
                .Where(b => b.PatientUserId == p.Id)
                .OrderByDescending(b => b.BookingTime)
                .FirstOrDefaultAsync();

            results.Add(new PatientSearchResultDto
            {
                Id = p.Id,
                FullName = p.FullName,
                Email = p.Email,
                PhoneNumber = p.PhoneNumber,
                LatestTokenNumber = latestBooking?.TokenNumber,
                LatestHospitalName = latestBooking?.Hospital?.Name
            });
        }

        return results;
    }

    private static PrescriptionDto MapToPrescriptionDto(
        Prescription p,
        Hospital? hospital,
        User? patient,
        Doctor? doctor,
        Department? department,
        User? dispensedBy = null)
    {
        List<PrescriptionItemDto> medicines;
        try
        {
            medicines = string.IsNullOrWhiteSpace(p.MedicinesJson)
                ? new List<PrescriptionItemDto>()
                : JsonSerializer.Deserialize<List<PrescriptionItemDto>>(p.MedicinesJson) ?? new List<PrescriptionItemDto>();
        }
        catch
        {
            medicines = new List<PrescriptionItemDto>();
        }

        return new PrescriptionDto
        {
            Id = p.Id,
            HospitalId = p.HospitalId,
            HospitalName = hospital?.Name ?? "Hospital",
            HospitalCity = hospital?.City,
            PatientUserId = p.PatientUserId,
            PatientName = patient?.FullName ?? "Patient",
            PatientPhone = patient?.PhoneNumber,
            PatientEmail = patient?.Email,
            DoctorId = p.DoctorId,
            DoctorName = doctor?.FullName ?? "Doctor",
            DoctorSpecialization = doctor?.Specialization,
            DepartmentId = p.DepartmentId,
            DepartmentName = department?.Name ?? "Department",
            BookingId = p.BookingId,
            TokenNumber = p.TokenNumber,
            Diagnosis = p.Diagnosis,
            ClinicalNotes = p.ClinicalNotes,
            PrescribedAt = p.PrescribedAt,
            Status = p.Status,
            DispensedAt = p.DispensedAt,
            DispensedByName = dispensedBy?.FullName,
            PharmacistNotes = p.PharmacistNotes,
            Medicines = medicines
        };
    }
}
