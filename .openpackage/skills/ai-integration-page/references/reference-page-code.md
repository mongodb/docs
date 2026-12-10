# Skeleton: Reference Page — Code-Based Framework

Use this skeleton when generating `<framework>.txt` for a **code-based** framework (the
user writes Python/JS/etc. to use it — e.g. Mem0, Agno, DocArray, Google ADK, Vercel AI
SDK).

For a complete example, see the `mem0.txt` page.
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

.. facet::
   :name: programming_language
   :values: python

.. meta::
   :keywords: <keyword>, <keyword>, code example, python
   :description: Integrate MongoDB with <Framework> to <one-sentence value prop>.

.. contents:: On this page
   :local:
   :backlinks: none
   :depth: 2
   :class: singlecol

You can integrate MongoDB with `<Framework> <https://framework-docs-url>`__,
a <description of the framework>. <One or two sentence overview of MongoDB's
integration with the framework>.

<List of the features MongoDB offers>.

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

<How to configure MongoDB as the framework's data store/provider.
If applicable, use Basic Initialization and Custom Configuration tabs
to show simplified and detailed configuration examples.>

<Collapsible table of parameters / configuration options.>

Methods
-------

This section describes the methods available in the integration.

<method_name>()
~~~~~~~~~~~~~~~

<Method, class, or other component description. Return value.>

The following example <code description>:

.. io-code-block::

   .. input:: /includes/ai-integrations/<framework>/<method>.py
      :language: python

   .. output::
      :language: json

      <verified real output>

<Collapsible table of parameters / configuration options.>

Search Indexes
--------------

<Index definition(s) the integration requires, if any.
Specify whether these indexes are created automatically,
or if the user must create them.>

.. code-block:: json

   <index definition>

Additional Resources
---------------------

- `<Framework> Documentation <url>`__
- :github:`<Framework> <url>` GitHub repository
```

## Section headers

Name the API section after `Usage` based on what the integration actually exposes (`Methods`, `Classes`, `Components`, etc). Rename the subsections accordingly.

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
