namespace TelemetrySystem.Api.Models;

public class EventData
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public string SessionId { get; set; } = string.Empty;

    public string EventType { get; set; } = string.Empty;

    public string Url { get; set; } = string.Empty;

    public string? ElementTag { get; set; }

    public string? UserAgent { get; set; }

    public DateTime Timestamp { get; set; } = DateTime.UtcNow;

    public Guid AppId { get; set; }
}