.. note::

   These roles form the starting set that the {+mdbagent+} requires.
   After the {+mdbagent+} connects, it grants its user additional
   roles and privileges depending on the deployment's |fcv|. For
   example, on |fcv| 7.0 and later, the {+mdbagent+} grants the
   :authrole:`directShardOperations` role. On |fcv| 8.0 and later,
   it grants the :authaction:`bypassDefaultMaxTimeMS` privilege.
