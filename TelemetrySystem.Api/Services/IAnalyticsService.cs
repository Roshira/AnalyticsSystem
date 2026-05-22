using Microsoft.EntityFrameworkCore;
using TelemetrySystem.Api.Data;

namespace TelemetrySystem.Api.Services;

public interface IAnalyticsService
{
    Task<object> GetGeneralStatsAsync();
    Task<object> GetFunnelAsync(string step1Url, string step2Url);
}

public class AnalyticsService : IAnalyticsService
{
    private readonly AppDbContext _dbContext;

    public AnalyticsService(AppDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task<object> GetGeneralStatsAsync()
    {
        var totalEvents = await _dbContext.Events.CountAsync();

        var eventsByType = await _dbContext.Events
            .GroupBy(e => e.EventType)
            .Select(g => new { EventType = g.Key, Count = g.Count() })
            .ToListAsync();

        var uniqueUsers = await _dbContext.Events
            .Select(e => e.SessionId)
            .Distinct()
            .CountAsync();

        return new
        {
            TotalEvents = totalEvents,
            UniqueUsers = uniqueUsers,
            EventsByType = eventsByType
        };
    }

    // Приклад побудови простої воронки конверсії
    public async Task<object> GetFunnelAsync(string step1Url, string step2Url)
    {
        var step1Users = await _dbContext.Events
            .Where(e => e.Url.Contains(step1Url))
            .Select(e => e.SessionId)
            .Distinct()
            .ToListAsync();

        var step2Users = await _dbContext.Events
            .Where(e => step1Users.Contains(e.SessionId) && e.Url.Contains(step2Url))
            .Select(e => e.SessionId)
            .Distinct()
            .CountAsync();

        return new
        {
            Step1Count = step1Users.Count,
            Step2Count = step2Users,
            ConversionRate = step1Users.Count > 0
                ? Math.Round((double)step2Users / step1Users.Count * 100, 2)
                : 0
        };
    }
}