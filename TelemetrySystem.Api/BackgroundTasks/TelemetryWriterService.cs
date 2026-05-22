using System.Threading.Channels;
using Microsoft.EntityFrameworkCore;
using TelemetrySystem.Api.Data;
using TelemetrySystem.Api.Models;

namespace TelemetrySystem.Api.BackgroundTasks;

public class TelemetryWriterService : BackgroundService
{
    private readonly Channel<EventData> _channel;
    private readonly IServiceProvider _serviceProvider;
    private readonly ILogger<TelemetryWriterService> _logger;

    public TelemetryWriterService(
        Channel<EventData> channel,
        IServiceProvider serviceProvider,
        ILogger<TelemetryWriterService> logger)
    {
        _channel = channel;
        _serviceProvider = serviceProvider;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("Background Telemetry Writer started.");

        // Читаємо події з черги, поки додаток працює
        await foreach (var eventData in _channel.Reader.ReadAllAsync(stoppingToken))
        {
            try
            {
                // Оскільки AppDbContext є Scoped, ми маємо створити scope для фонової задачі
                using var scope = _serviceProvider.CreateScope();
                var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();

                dbContext.Events.Add(eventData);
                await dbContext.SaveChangesAsync(stoppingToken);

                // Для production тут краще збирати події в List<EventData> 
                // і робити SaveChangesAsync раз на 100 подій або кожні 2 секунди (Batching).
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error occurred while saving telemetry data.");
            }
        }
    }
}