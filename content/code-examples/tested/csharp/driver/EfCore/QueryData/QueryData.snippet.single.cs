var earth = db.Planets.Single(p => p.name == "Earth");

Console.WriteLine(earth.name);
