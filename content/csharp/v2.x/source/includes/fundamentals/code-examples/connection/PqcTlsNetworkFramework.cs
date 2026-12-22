// Switches .NET to the Network.framework TLS backend

// start network framework backend
AppContext.SetSwitch("System.Net.Security.UseNetworkFramework", true);
// end network framework backend
