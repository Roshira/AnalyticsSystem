using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Threading.Channels;
using TelemetrySystem.Api.Models;
using TelemetrySystem.Api.Services;

namespace TelemetrySystem.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class TelemetryController : ControllerBase
{
    private readonly Channel<EventData> _channel;
    private readonly IAnalyticsService _analyticsService;

    public TelemetryController(Channel<EventData> channel, IAnalyticsService analyticsService)
    {
        _channel = channel;
        _analyticsService = analyticsService;
    }

    // [POST] api/telemetry/track - Сюди шле дані JS-скрипт
    [HttpPost("track")]
    public async Task<IActionResult> TrackEvent([FromBody] TrackEventRequest request)
    {
        var newEvent = new EventData
        {
            SessionId = request.SessionId,
            EventType = request.EventType,
            Url = request.Url,
            ElementTag = request.ElementTag,
            UserAgent = Request.Headers.UserAgent.ToString(), // Зчитуємо User-Agent з HTTP-запиту
            Timestamp = DateTime.UtcNow
        };

        // Пишемо подію в чергу (миттєве виконання)
        await _channel.Writer.WriteAsync(newEvent);

        return Ok(); // Відпускаємо клієнта, не чекаючи запису в БД
    }

    // [GET] api/telemetry/stats - Дані для Angular
    [Authorize]
    [HttpGet("stats")]
    public async Task<IActionResult> GetStats()
    {
        var stats = await _analyticsService.GetGeneralStatsAsync();
        return Ok(stats);
    }

    // [GET] api/telemetry/funnel?step1=cart&step2=checkout
    [Authorize]
    [HttpGet("funnel")]
    public async Task<IActionResult> GetFunnel([FromQuery] string step1, [FromQuery] string step2)
    {
        var funnel = await _analyticsService.GetFunnelAsync(step1, step2);
        return Ok(funnel);
    }
}