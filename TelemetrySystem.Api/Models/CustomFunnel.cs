public class CustomFunnel
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid AppId { get; set; }
    public string Name { get; set; } = string.Empty;

    public List<string> Steps { get; set; } = new();
}