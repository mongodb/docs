// Sets the enabled SSL protocols to TLS 1.2 and TLS 1.3

// start enabled ssl protocols
var settings = MongoClientSettings.FromConnectionString(connectionString);
settings.SslSettings ??= new SslSettings();
settings.SslSettings.EnabledSslProtocols = SslProtocols.Tls12 | SslProtocols.Tls13;
var client = new MongoClient(settings);
// end enabled ssl protocols
