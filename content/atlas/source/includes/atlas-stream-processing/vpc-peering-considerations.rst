|vpc| peering requires one of the following `RFC 1918
<https://datatracker.ietf.org/doc/html/rfc1918>`__ private IP ranges:
``10.0.0.0/8``, ``172.16.0.0/12``, and ``192.168.0.0/16``. After you
establish the peering connection, configure route tables in your
application's |vpc| to direct traffic to your |service| |vpc| |cidr|
block. For |vpc|-peered {+kafka+} connections, select ``SASL_SSL`` as
your security protocol.
