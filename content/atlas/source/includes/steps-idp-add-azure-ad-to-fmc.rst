.. procedure::
   :style: normal
      
   .. include:: /includes/nav/steps-federation.rst
      
   .. step:: Add |idp-provider| to |service| as an Identity Provider.
      
      a. Click :guilabel:`Configure Identity Providers`.
      
      #. If you do not have any Identity Providers configured yet, click
         :guilabel:`Setup Identity Provider`. Otherwise, on the
         :guilabel:`Identity Providers` screen, click
         :guilabel:`Add Identity Provider`.
      
      #. Enter or select the following |saml| Protocol Settings. All fields
         are required:
      
         .. list-table::
             :header-rows: 1
             :widths: 20 40
      
             * - Field
               - Description
      
             * - :guilabel:`Configuration Name`
               - Descriptive name, such as ``Microsoft Entra ID``.
      
             * - :guilabel:`IdP Issuer URI`
               - :guilabel:`Microsoft Entra ID Identifier` you copied from
                 |azure| earlier in the tutorial.
      
             * - :guilabel:`IdP Single Sign-On URL`
               - :guilabel:`Login URL` that you copied from |azure|
                 earlier in the tutorial.
      
             * - :guilabel:`IdP Signature Certificate`
               - ``Base64``-encoded |saml| signing certificate 
                 you downloaded from |azure| earlier in the tutorial.
      
                 You can either:
      
                 - Upload the certificate from your computer, or
       
                 - Paste the contents of the certificate into a text box.
      
             * - :guilabel:`Request Binding`
               - :guilabel:`HTTP POST`.
      
             * - :guilabel:`Response Signature Algorithm`
               - :guilabel:`SHA-256`.
      
      #. Click :guilabel:`Next`.
      
   .. step:: Download the metadata file with details that recognize
      MongoDB as a Service Provider.

      a. Click :guilabel:`Download metadata`. You upload this file to
         |idp-provider| in the next step.

         .. figure:: /images/customer-fed-download-metadata-border.png
            :figwidth: 550px
            :alt: |service| metadata download screen.

         The metadata file includes the :guilabel:`Assertion Consumer
         Service URL` and :guilabel:`Audience URI` for your |service|
         configuration.

      b. Click :guilabel:`Finish`.

   .. step:: Upload the metadata file to |azure| to finish configuring
      |idp-provider| as an |idp|.

      Return to the |saml| configuration page in |idp-provider|. Click
      :guilabel:`Upload metadata file`, then select the file that you
      downloaded from |service|. The file provides the |service| values
      for the final |saml| configuration.

      For more information, see :azure:`Enable single sign-on for an app
      </active-directory/manage-apps/add-application-portal-setup-sso#enable-single-sign-on-for-an-app>`
      in the |azure| documentation.
      
      .. include:: /includes/optional-idp-relay-state-step.rst
      