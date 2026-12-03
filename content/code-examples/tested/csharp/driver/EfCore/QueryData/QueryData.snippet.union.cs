var gasGiants = db.Planets.Where(p => p.orderFromSun > 4);
var rockyPlanets = db.Planets.Where(p => p.orderFromSun < 5);

var allPlanets = gasGiants
    .Union(rockyPlanets)
    .OrderBy(p => p.orderFromSun);

foreach (var p in allPlanets)
{
    Console.WriteLine(p.name);
}
