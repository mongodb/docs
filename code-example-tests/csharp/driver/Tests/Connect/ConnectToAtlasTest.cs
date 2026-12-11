using Examples.Connect;
using Utilities.Comparison;

namespace Tests.Connect;

public class ConnectToAtlasTest
{
    [Test]
    [Description("Tests that the client connects to the deployment and responds to a ping.")]
    public void TestConnectToAtlas()
    {
        var example = new ConnectToAtlas();
        var result = example.RunApp();

        // The ping response can include deployment-specific fields such as
        // $clusterTime, so check only the ok field.
        Expect.That(result["ok"].ToDouble()).ShouldMatch(1.0);
    }
}
