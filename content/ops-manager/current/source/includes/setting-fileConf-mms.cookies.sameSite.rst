.. setting:: mms.cookies.sameSite

   *Type*: string

   *Default*: ``Lax``

   ``SameSite`` attribute that |onprem| sets on its cookies. Accepts
   the following values:

   - ``Lax``: Sends cookies with top-level navigation and blocks them
     in cross-site requests.
   - ``Strict``: Sends cookies only in same-site requests.
   - ``None``: Sends cookies in all cross-site requests. Requires
     HTTPS.

   Corresponds to :setting:`Cookies SameSite setting`.
