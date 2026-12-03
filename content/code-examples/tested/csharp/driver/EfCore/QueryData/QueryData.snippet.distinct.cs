var hasRingValues = db.Planets
    .Select(p => p.hasRings)
    .Distinct();

foreach (var value in hasRingValues)
{
    Console.WriteLine("Has rings: " + value);
}
