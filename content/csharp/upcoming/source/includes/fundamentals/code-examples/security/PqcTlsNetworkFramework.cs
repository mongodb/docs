// Switches .NET to the Network.framework TLS backend

// start-network-framework
AppContext.SetSwitch("System.Net.Security.UseNetworkFramework", true);
// end-network-framework
