# Skeleton: Reference Page — Visual/Low-Code Framework

Use this skeleton when generating `<framework>.txt` for a **visual/low-code** framework
(built around a GUI or node-based builder — e.g. Langflow, n8n).

For a complete example, see the `langflow.txt` page.
Read this live file alongside this skeleton before drafting.
This skeleton file shows structure, not finished prose.

```rst
.. _<framework>:

==================================
Integrate MongoDB with <Framework>
==================================

.. facet::
   :name: genre
   :values: reference

.. meta::
   :keywords: <keyword>, low-code, visual, <keyword>
   :description: Integrate MongoDB with <Framework> to <one-sentence value prop>.

.. contents:: On this page
   :local:
   :backlinks: none
   :depth: 2
   :class: singlecol

You can integrate MongoDB with `<Framework> <https://framework-docs-url>`__,
a <description of the framework>. <One or two sentence overview of MongoDB's
integration with the framework>.

<List and brief description of the features MongoDB offers>.

Get Started
-----------

To complete a tutorial that configures <Framework> to use MongoDB, see
:ref:`<framework>-get-started`.

Installation
------------

To install the MongoDB integration for <Framework>, run the following
command:

.. code-block:: shell

   <installation command>

<Brief description of dependencies, if any. Code sample that shows
the dependency installation command.>

.. note::

   <Framework> requires <version constraints>.

Usage
-----

<How to add/configure MongoDB in the UI.>

The following tabs describe different ways to use MongoDB
in your <Framework> <application/project/flow>:

.. tabs::

   .. tab:: <Tab title>
      :tabid: <tabid>

      <Description of how to use MongoDB in this way.>

   .. tab:: <Tab title>
      :tabid: <tabid>

      <Description of how to use MongoDB in this way.>

   ...

Settings/Parameters
~~~~~~~~~~~~~~~~~~~~

<Brief description of MongoDB configuration settings or parameters.>

.. list-table::
   :header-rows: 1
   :widths: 20 80

   * - Parameter
     - Description
   * - <parameter>
     - <description>

Additional Resources
---------------------

- `<Framework> Documentation <url>`__
- :github:`<Framework> <url>` GitHub repository
```

## Get Started section

The `Get Started` section links to `<framework>-get-started`. Write that section only if the get-started page exists or is being created in the same run. Otherwise, comment out the whole section with a 
TODO note. Use this format:

```rst
.. TODO: Uncomment once the get started is created
.. Get Started
   -----------

   To complete a tutorial that configures <Framework> to use MongoDB, see
   :ref:`<framework>-get-started`.
```
