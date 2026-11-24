using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace QueueLess.Api.Models;

public static class PrescriptionStatus
{
    public const string Prescribed = "PRESCRIBED";
    public const string Dispensed = "DISPENSED";
}

public class Prescription
{
    [Key]
    public Guid Id { get; set; } = Guid.NewGuid();

    [Required]
    public Guid HospitalId { get; set; }

    [Required]
    public Guid PatientUserId { get; set; }

    [Required]
    public Guid DoctorId { get; set; }

    [Required]
    public Guid DepartmentId { get; set; }

    public Guid? BookingId { get; set; }

    public int TokenNumber { get; set; }

    [MaxLength(500)]
    public string? Diagnosis { get; set; }

    [MaxLength(1000)]
    public string? ClinicalNotes { get; set; }

    public DateTime PrescribedAt { get; set; } = DateTime.UtcNow;

    [Required]
    [MaxLength(30)]
    public string Status { get; set; } = PrescriptionStatus.Prescribed;

    public DateTime? DispensedAt { get; set; }

    public Guid? DispensedByUserId { get; set; }

    [MaxLength(500)]
    public string? PharmacistNotes { get; set; }

    /// <summary>
    /// JSON serialized array of PrescriptionItemDto:
    /// [{ MedicineName, Dosage, Frequency, Duration, Instructions }]
    /// </summary>
    public string MedicinesJson { get; set; } = "[]";

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    // Navigation
    [ForeignKey(nameof(HospitalId))]
    public Hospital Hospital { get; set; } = null!;

    [ForeignKey(nameof(PatientUserId))]
    public User Patient { get; set; } = null!;

    [ForeignKey(nameof(DoctorId))]
    public Doctor Doctor { get; set; } = null!;

    [ForeignKey(nameof(DepartmentId))]
    public Department Department { get; set; } = null!;

    [ForeignKey(nameof(BookingId))]
    public Booking? Booking { get; set; }

    [ForeignKey(nameof(DispensedByUserId))]
    public User? DispensedByUser { get; set; }
}
