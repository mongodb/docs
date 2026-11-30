{
  // start-srv-allowed-hosts-suffix-uri
  // Replace <hostname> with your deployment's SRV host name
  const uri =
    "mongodb+srv://<hostname>/?srvAllowedHostsSuffix=mydomain.net";
  // end-srv-allowed-hosts-suffix-uri
}

{
  // start-srv-allowed-hosts-suffix-options
  const { MongoClient } = require("mongodb");

  // Replace <hostname> with your deployment's SRV host name
  const uri = "mongodb+srv://<hostname>/";

  const client = new MongoClient(uri, {
    srvAllowedHostsSuffix: "mydomain.net",
  });
  // end-srv-allowed-hosts-suffix-options
}

{
  // start-srv-host-validator
  const { MongoClient } = require("mongodb");

  // Replace <hostname> with your deployment's SRV host name
  const uri = "mongodb+srv://<hostname>/";

  // Include the leading period so "evilmydomain.net" isn't accepted
  const allowedSuffixes = [".mydomain.net", ".partner.example"];

  const client = new MongoClient(uri, {
    srvHostValidator: (host) =>
      allowedSuffixes.some((suffix) => host.endsWith(suffix)),
  });
  // end-srv-host-validator
}
