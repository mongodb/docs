.. important::

   Building an index in a rolling fashion reduces the resiliency of your cluster and
   increases index build times. We only recommend using rolling index builds when regular
   index builds do not meet your needs.

   If you decide to continue with a rolling index, consider that they must meet certain
   conditions to succeed. To ensure your index build succeeds, avoid the following design
   patterns that commonly trigger a restart loop:

   - :ref:`Index name <index-names>` already exists
   - Index on :ref:`more than one array field
     <compound_multikey_indexes>`
   - Index on collection that has the 
     :ref:`maximum number of text indexes
     <limit-number-of-indexes-per-collection>`
   - Text index on collection that has the
     :ref:`maximum number of text indexes <text-index-restrictions>`

.. note::

   The {+atlas-ui+} doesn't support building indexes with a rolling build
   for {+Free-clusters+} and {+Flex-clusters+}.

For workloads which cannot tolerate performance decrease due to index 
builds, consider building indexes in a rolling fashion.

To maintain {+cluster+} availability:

- |service| removes one node from the {+cluster+} at a time
  starting with a :term:`secondary <secondary>`.

- More than one node can go down at a time, but |service| always keeps 
  a majority of the nodes online.

|service| automatically cancels rolling index builds 
that don't succeed on all nodes. When a rolling index build completes 
on some nodes, but fails on others, |service| cancels the build
and removes the index from any nodes that it was successfully built on. 

In the event of a rolling index build cancellation,
|service| generates an :ref:`activity feed event <view-activity-feed>`
and sends a notification email to the project owner 
with the following information:

- Name of the {+cluster+} on which the rolling index build failed
- Namespace on which the rolling index build failed
- Project that contains the {+cluster+} and namespace
- Organization that contains the project
- Link to the :ref:`activity feed event <view-activity-feed>`

To learn more about rebuilding indexes, see :ref:`Build Indexes on
Replica Sets <index-build-on-replica-sets>`.

.. note::

   :ref:`Unique <createIndex-options>`
   :ref:`index options <createIndex-options>` are
   incompatible with building indexes in a rolling fashion. If you specify ``unique`` in the :guilabel:`Options`
   pane, |service| rejects your configuration with an error message.
