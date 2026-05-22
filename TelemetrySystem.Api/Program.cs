using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using System.Text;
using System.Threading.Channels;
using TelemetrySystem.Api.BackgroundTasks;
using TelemetrySystem.Api.Data;
using TelemetrySystem.Api.Models;
using TelemetrySystem.Api.Services;

var builder = WebApplication.CreateBuilder(args);

// 1. Налаштування бази даних PostgreSQL
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("DefaultConnection")));

// 2. Реєстрація Channel для черги подій (InMemory)
// BoundedChannel означає, що якщо БД впаде і черга заб'ється (до 100 000 записів),
// нові запити будуть відхилятись, щоб не "з'їсти" всю оперативну пам'ять сервера.
builder.Services.AddSingleton(Channel.CreateBounded<EventData>(new BoundedChannelOptions(100000)
{
    FullMode = BoundedChannelFullMode.DropOldest
}));

// 3. Реєстрація фонового воркера та сервісів
builder.Services.AddHostedService<TelemetryWriterService>();
builder.Services.AddScoped<IAnalyticsService, AnalyticsService>();

// 4. Налаштування CORS (Обов'язково для систем веб-аналітики)
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowAnySite", policy =>
        policy.AllowAnyOrigin()
              .AllowAnyMethod()
              .AllowAnyHeader());
});

var key = Encoding.ASCII.GetBytes("SuperSecretKeyForTelemetryDashboard12345!");
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(key),
            ValidateIssuer = false,
            ValidateAudience = false
        };
    });

builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

var app = builder.Build();

// Автоматичне застосування міграцій при старті (зручно для розробки)
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    db.Database.Migrate();
}

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

// Застосовуємо CORS політику
app.UseCors("AllowAnySite");

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

app.Run();