# Skeleton: Get-Started Page — Code Tutorial

Use this skeleton when generating `<framework>/get-started.txt` for a **code-based**
framework (the user writes Python/JS/etc. to use it — e.g. Mem0, Agno, DocArray, Google
ADK, Vercel AI SDK).

For a complete example, see the `mem0/get-started.txt` page.
Read this live file alongside this skeleton before drafting.
This skeleton file shows structure, not finished prose.

Fill in output blocks only after running the code
locally, per Step 4 of SKILL.md.

```rst
.. _<framework>-get-started:

====================================================
Get Started with the MongoDB <Framework> Integration
====================================================

.. meta::
   :description: <120-160 char unique meta description>

.. contents:: On this page
   :local:
   :backlinks: none
   :depth: 2
   :class: singlecol

You can integrate MongoDB with <Framework> to <brief
description of the integration's functionality.> This
tutorial <summary of what the user creates.>

In this tutorial, you perform the following tasks:

<List of tasks.>

Background
----------

<Description of the framework that adds context the reference page doesn't
cover.> <Description of the additional features MongoDB provides.>

This tutorial <summary of the integration components
used.>

Prerequisites
-------------

To complete this tutorial, you must have the following resources:

- <MongoDB Atlas cluster requirement, tier, network access>
- <API keys for embedding/LLM providers>
- <Language/runtime version>
- <Any other prerequisites>

Set Up the Environment
----------------------

In this section, you prepare your environment by <list
of elements the user sets up.>

.. procedure::
   :style: normal

   .. step:: Install the dependencies.

      Run the following commands in your terminal to create a new
      directory named ``<framework>-mongodb-project`` and install the
      required dependencies:

      .. code-block:: shell

         mkdir <framework>-mongodb-project
         cd <framework>-mongodb-project
         <installation command>

   .. step:: Set your environment variables.

      In your ``<framework>-mongodb-project`` directory, create a
      ``.env`` file and add the following code:

      .. code-block:: bash

         <environment variables>

   .. step:: Create a project file.

      In your ``<framework>-mongodb-project`` directory, create a
      file named ``<file>``. Add the following code to this file to
      load your environment variables and import the required
      modules:

      .. code-block:: language

         <import statements, file setup code>

      In future steps, you add code to this file to
      <brief summary of what file will do.>

   <Any additional setup steps>

Build the <Application/Project/etc>
-------------------------------------

In this section, you <brief summary of what the user does.>

.. procedure::
   :style: normal

   .. step:: <Step title>

      <Instruction.>

      .. literalinclude:: /includes/ai-integrations/<framework>/<file>.py
         :language: python

Run the File
------------

To run the ``<file>`` file, run the following command from your
``<framework>-mongodb-project`` directory:

.. code-block:: shell

   <run command>

If the command runs successfully, the output resembles the
following:

.. code-block:: text
   :copyable: false

   <verified real output>

Next Steps
----------

To learn more about the <integration components>,
see :ref:`<link to reference page>`.

To learn more about <Framework>, see the `<Framework> Documentation <url>`__.
```

If the "Build the \<Application\>" section has more than four steps, split it into dedicated sections instead (e.g. "Create Your Collection and Index", then "Configure Agent Tools")
rather than keeping one long procedure. Each procedure should have at least three steps.
