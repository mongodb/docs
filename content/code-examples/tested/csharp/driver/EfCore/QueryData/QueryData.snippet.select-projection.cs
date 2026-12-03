var planets = db.Planets
    .Select(p => new { p.name, p.orderFromSun })
    .OrderBy(p => p.orderFromSun)
    .ToList();

foreach (var p in planets)
{
    Console.WriteLine($"{p.orderFromSun}: {p.name}");
}
