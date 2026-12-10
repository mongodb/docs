.. procedure::
   :style: normal

   .. step:: Set up the .NET/C# project.

      .. literalinclude:: /includes/index/shared/code-snippets/initialize-project-csharp.sh
         :language: shell
         :category: usage example
         :copyable: true

      For detailed installation instructions, see the
      :driver:`MongoDB .NET/C# Driver documentation </csharp/current/get-started>`.

   .. step:: Define the index.

      Replace the contents of the ``Program.cs`` file in your project
      directory with the following code.

      .. literalinclude:: /includes/index/field-types/autoEmbed/code-snippets/csharp/CreateIndex.cs
         :language: csharp
         :category: syntax example
         :caption: Program.cs
         :linenos:
         :copyable: true

      In the preceding code, replace ``<field-name>`` with the name of
      the field for which you want to automatically generate embeddings.
      For each option that lists values separated by pipes (``|``),
      choose one value and delete the others. For ``maxEdges`` and
      ``numEdgeCandidates``, specify a value in the range shown.
      ``numDimensions``, ``maxEdges``, and ``numEdgeCandidates`` must be
      integers. To learn more about each option and its supported
      values, see :ref:`fts-autoembed-field-type-properties`.

      .. include:: /includes/index/shared/facts/find-connection-string.rst

   .. step:: Create the index.

      .. io-code-block::
         :copyable: true

         .. input::
            :language: shell
            :category: usage example

            dotnet run

         .. output::
            :language: none
            :visible: false

            New index name: default
