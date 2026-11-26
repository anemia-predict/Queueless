using Microsoft.AspNetCore.SignalR;

namespace QueueLess.Api.Hubs;

public class QueueHub : Hub
{
    public async Task JoinQueueSession(string sessionId)
    {
        if (!string.IsNullOrWhiteSpace(sessionId))
        {
            await Groups.AddToGroupAsync(Context.ConnectionId, $"QueueSession_{sessionId}");
        }
    }

    public async Task LeaveQueueSession(string sessionId)
    {
        if (!string.IsNullOrWhiteSpace(sessionId))
        {
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, $"QueueSession_{sessionId}");
        }
    }

    public async Task JoinPatientChannel(string patientUserId)
    {
        if (!string.IsNullOrWhiteSpace(patientUserId))
        {
            await Groups.AddToGroupAsync(Context.ConnectionId, $"Patient_{patientUserId}");
        }
    }

    public async Task LeavePatientChannel(string patientUserId)
    {
        if (!string.IsNullOrWhiteSpace(patientUserId))
        {
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, $"Patient_{patientUserId}");
        }
    }

    public async Task JoinHospitalChannel(string hospitalId)
    {
        if (!string.IsNullOrWhiteSpace(hospitalId))
        {
            await Groups.AddToGroupAsync(Context.ConnectionId, $"Hospital_{hospitalId}");
        }
    }

    public async Task LeaveHospitalChannel(string hospitalId)
    {
        if (!string.IsNullOrWhiteSpace(hospitalId))
        {
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, $"Hospital_{hospitalId}");
        }
    }

    public async Task JoinDoctorChannel(string doctorId)
    {
        if (!string.IsNullOrWhiteSpace(doctorId))
        {
            await Groups.AddToGroupAsync(Context.ConnectionId, $"Doctor_{doctorId}");
        }
    }

    public async Task LeaveDoctorChannel(string doctorId)
    {
        if (!string.IsNullOrWhiteSpace(doctorId))
        {
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, $"Doctor_{doctorId}");
        }
    }
}
