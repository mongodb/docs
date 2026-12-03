var planets = db.Planets.Where(p => p.name.StartsWith("J"));

foreach (var p in planets)
{
    Console.WriteLine(p.name);
}
