var nearPlanets = db.Planets
    .Where(p => p.orderFromSun < 6)
    .Select(p => p.name)
    .ToList();

var rockyPlanets = db.Planets
    .Where(p => p.orderFromSun < 5)
    .Select(p => p.name)
    .ToList();

var difference = nearPlanets.Except(rockyPlanets).ToList();
var intersection = nearPlanets.Intersect(rockyPlanets).ToList();
