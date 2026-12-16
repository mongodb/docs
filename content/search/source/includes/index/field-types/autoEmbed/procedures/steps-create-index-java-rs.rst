.. procedure::
   :style: normal

   .. step:: Set up your Java project with the MongoDB Java Reactive Streams driver.

      In your IDE, create a new `Maven <https://maven.apache.org/>`__ or
      `Gradle <https://gradle.org/>`__ project, then add the Java
      Reactive Streams driver and the Project Reactor library to your
      project. The examples on this page use Project Reactor to wait for
      the results of each driver operation.

      Select from the following **Maven** and **Gradle** tabs to view
      instructions for adding the dependencies to your project:

      .. tabs::

         .. tab:: Maven
            :tabid: maven

            Add the following dependencies to your ``pom.xml`` file:

            .. code-block:: xml
               :caption: pom.xml
               :copyable: true

               <dependencies>
                   <dependency>
                       <groupId>org.mongodb</groupId>
                       <artifactId>mongodb-driver-reactivestreams</artifactId>
                       <version>5.17.0</version>
                   </dependency>
                   <dependency>
                       <groupId>io.projectreactor</groupId>
                       <artifactId>reactor-core</artifactId>
                       <version>3.9.0</version>
                   </dependency>
               </dependencies>

         .. tab:: Gradle
            :tabid: gradle

            Add the following dependencies to your ``build.gradle`` file:

            .. code-block:: groovy
               :caption: build.gradle
               :copyable: true

               dependencies {
                   implementation 'org.mongodb:mongodb-driver-reactivestreams:5.17.0'
                   implementation 'io.projectreactor:reactor-core:3.9.0'
               }

      Run your package manager to install the dependencies to your
      project.

      For more detailed installation instructions and version
      compatibility, see the `MongoDB Java Reactive Streams Driver
      documentation
      <https://www.mongodb.com/docs/languages/java/reactive-streams-driver/current/get-started/download-and-install/>`__.

   .. step:: Define the index.

      In your project's base package directory, create a
      ``CreateIndex.java`` file and copy and paste the following code
      into this file.

      .. literalinclude:: /includes/index/field-types/autoEmbed/code-snippets/java-rs/CreateIndex.java
         :language: java
         :category: syntax example
         :caption: CreateIndex.java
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

   .. step:: Compile and run the file to create the index.

      Compile and run the ``CreateIndex`` class in your IDE. If you use
      Maven, you can instead run the following command from your
      project's root directory:

      .. io-code-block::
         :copyable: true

         .. input::
            :language: shell
            :category: usage example

            mvn compile exec:java -Dexec.mainClass=CreateIndex -Dexec.cleanupDaemonThreads=false

         .. output::
            :visible: false

            New index name: default
