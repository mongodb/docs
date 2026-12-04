A private endpoint becomes inactive when you remove or stop
referencing it in every {+spw+}'s connection registry. {+atlas-sp+}
automatically deletes a private endpoint if no connection
registry entry references it for 30 consecutive days. {+service+}
tracks this inactivity and takes the following actions:

- After 15 days of inactivity, {+service+} sends an email alert to
  project owners and {+atlas-sp+} owners, and displays a warning in
  the {+atlas-ui+} on the affected private endpoint.
- After 25 days of inactivity, {+service+} sends a second email alert.
- After 30 days of inactivity, {+service+} sends a final email alert
  and deletes the private endpoint.

To prevent deletion, reference the private endpoint in at least
one {+spw+}'s connection registry before the 30-day period elapses.
{+service+} resets the inactivity period when you add a reference to
the endpoint.
