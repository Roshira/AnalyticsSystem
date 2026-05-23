namespace TelemetrySystem.Api.Models;

public class Company
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Name { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;

    // Це унікальний ключ, який компанія буде вставляти у свій JS-скрипт
    public Guid AppId { get; set; } = Guid.NewGuid();
}