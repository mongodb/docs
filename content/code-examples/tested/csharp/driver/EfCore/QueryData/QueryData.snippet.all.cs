var allHaveOrder = db.Planets.All(p => p.orderFromSun > 0);

Console.WriteLine("All planets have a positive order: " + allHaveOrder);
