# Skeleton: Get-Started Page — Visual/Low-Code Tutorial

Use this skeleton when generating `<framework>/get-started.txt` for a **visual/low-code**
framework (built around a GUI or node-based builder — e.g. Langflow, n8n).

For a complete example, see the `langflow/get-started.txt` page.
Read this live file alongside this skeleton before drafting.
This skeleton file shows structure, not finished prose.

```rst
.. _<framework>-get-started:

============================================
Get Started with the <Framework> Integration
============================================

.. meta::
   :description: <150-200 char unique meta description>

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

<Description of the framework.> <Description of the additional features
MongoDB provides.>

This tutorial <summary of the integration components
used.>

Prerequisites
-------------

To complete this tutorial, you must have the following resources:

- <MongoDB Atlas cluster requirement, tier, network access>
- <API keys for embedding/LLM providers>
- <Language/runtime version>
- <Any other prerequisites>

Considerations
~~~~~~~~~~~~~~

<Any caveats the user should know before running the tutorial.>

Store Data in MongoDB
---------------------

In this section, you <description of how MongoDB is configured.>

.. procedure::
   :style: normal

   .. step:: <Step title>

      <Instruction, referencing specific UI elements with :guilabel:.>

Build the <Agent | Application | etc>
-------------------------------------

In this section, you <description of how to run the agent
or application and what it does.>

.. procedure::
   :style: normal

   .. step:: <Step title>

      <Instruction.>

Next Steps
----------

To learn more about the <integration components>,
see :ref:`<link to reference page>`.

To learn more about <Framework>, see the `<Framework> Documentation <url>`__.
```

If any section has more than five steps, split it into dedicated
sections instead of keeping one long procedure. You can split "Store Data in MongoDB" into "Configure your MongoDB Connection" and "Create Your Collection and Index", for example.
Each procedure should have at least three steps.