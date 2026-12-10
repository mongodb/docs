Select the operating system, architecture, and package type of the
host where you are installing the {+mdbagent+}.

.. composable-tutorial::
   :options: install-agent-platform, install-debian-arch, install-debian-version, install-debian-version-arm, install-rhel-arch, install-rhel-x86-version, install-rhel-arm64-version, install-rhel-ppc-version, install-rhel-s390x-version
   :defaults: windows, None, None, None, None, None, None, None, None

   .. selected-content::
      :selections: windows, None, None, None, None, None, None, None, None

      Use this procedure to install the {+mdbagent+} on x86_64
      architecture running Microsoft Windows:

      .. include:: /includes/steps-install-mongodb-agent-monitor-on-windows.rst

   .. selected-content::
      :selections: debian, x86, legacy, None, None, None, None, None, None

      .. include:: /includes/agents/binaries-removed-from-path.rst

      Use this procedure to install the {+mdbagent+} on x86_64
      architecture running Debian 8/9/10 or Ubuntu 16.x/18.x:

      .. include:: /includes/steps/install-mongodb-agent-monitor-amd64.ubuntu1604-deb.rst

   .. selected-content::
      :selections: debian, x86, ubuntu2004, None, None, None, None, None, None

      .. include:: /includes/agents/binaries-removed-from-path.rst

      Use this procedure to install the {+mdbagent+} on x86_64
      architecture running Ubuntu 20.x:

      .. include:: /includes/steps/install-mongodb-agent-monitor-amd64.ubuntu2004-deb.rst

   .. selected-content::
      :selections: debian, x86, ubuntu2204, None, None, None, None, None, None

      .. include:: /includes/agents/binaries-removed-from-path.rst

      Use this procedure to install the {+mdbagent+} on x86_64
      architecture running Ubuntu 22.x:

      .. include:: /includes/steps/install-mongodb-agent-monitor-amd64.ubuntu2204-deb.rst

   .. selected-content::
      :selections: debian, x86, ubuntu2404, None, None, None, None, None, None

      .. include:: /includes/agents/binaries-removed-from-path.rst

      Use this procedure to install the {+mdbagent+} on x86_64
      architecture running Ubuntu 24.x:

      .. include:: /includes/steps/install-mongodb-agent-monitor-amd64.ubuntu2404-deb.rst

   .. selected-content::
      :selections: debian, x86, debian11, None, None, None, None, None, None

      .. include:: /includes/agents/binaries-removed-from-path.rst

      Use this procedure to install the {+mdbagent+} on x86_64
      architecture running Debian 11:

      .. include:: /includes/steps/install-mongodb-agent-monitor-amd64.debian11-deb.rst

   .. selected-content::
      :selections: debian, x86, debian12, None, None, None, None, None, None

      .. include:: /includes/agents/binaries-removed-from-path.rst

      Use this procedure to install the {+mdbagent+} on x86_64
      architecture running Debian 12:

      .. include:: /includes/steps/install-mongodb-agent-monitor-amd64.debian12-deb.rst

   .. selected-content::
      :selections: debian, arm64, None, ubuntu2004, None, None, None, None, None

      .. include:: /includes/agents/binaries-removed-from-path.rst

      Use this procedure to install the {+mdbagent+} on ARM64
      architecture running Ubuntu 20.x:

      .. include:: /includes/steps/install-mongodb-agent-monitor-arm64.ubuntu2004-deb.rst

   .. selected-content::
      :selections: debian, arm64, None, ubuntu2204, None, None, None, None, None

      .. include:: /includes/agents/binaries-removed-from-path.rst

      Use this procedure to install the {+mdbagent+} on ARM64
      architecture running Ubuntu 22.x:

      .. include:: /includes/steps/install-mongodb-agent-monitor-arm64.ubuntu2204-deb.rst

   .. selected-content::
      :selections: debian, arm64, None, ubuntu2404, None, None, None, None, None

      .. include:: /includes/agents/binaries-removed-from-path.rst

      Use this procedure to install the {+mdbagent+} on ARM64
      architecture running Ubuntu 24.x:

      .. include:: /includes/steps/install-mongodb-agent-monitor-arm64.ubuntu2404-deb.rst

   .. selected-content::
      :selections: rhel, None, None, None, x86, v6, None, None, None

      .. include:: /includes/agents/binaries-removed-from-path.rst

      Use this procedure to install the {+mdbagent+} on x86_64
      architecture running Amazon Linux using an ``rpm`` package:

      .. include:: /includes/steps/install-mongodb-agent-monitor-x86-64-rpm.rst

   .. selected-content::
      :selections: rhel, None, None, None, x86, v7-rpm, None, None, None

      .. include:: /includes/agents/binaries-removed-from-path.rst

      Use this procedure to install the {+mdbagent+} on x86_64
      architecture running RHEL / CentOS 7.x or Amazon Linux 2
      using an ``rpm`` package:

      .. include:: /includes/steps/install-mongodb-agent-monitor-x86-64.rhel7-rpm.rst

   .. selected-content::
      :selections: rhel, None, None, None, x86, v7-tar, None, None, None

      Use this procedure to install the {+mdbagent+} on x86_64
      architecture running RHEL / CentOS 7.x or Amazon Linux 2
      using a ``tar`` archive:

      .. include:: /includes/steps/install-mongodb-agent-monitor-rhel7-x86-64-tar.rst

   .. selected-content::
      :selections: rhel, None, None, None, x86, v8-rpm, None, None, None

      .. include:: /includes/agents/binaries-removed-from-path.rst

      Use this procedure to install the {+mdbagent+} on x86_64
      architecture running RHEL / CentOS 8.x using an ``rpm``
      package:

      .. include:: /includes/steps/install-mongodb-agent-monitor-x86-64.rhel8-rpm.rst

   .. selected-content::
      :selections: rhel, None, None, None, x86, v8-tar, None, None, None

      Use this procedure to install the {+mdbagent+} on x86_64
      architecture running RHEL / CentOS 8.x using a ``tar``
      archive:

      .. include:: /includes/steps/install-mongodb-agent-monitor-rhel8-x86-64-tar.rst

   .. selected-content::
      :selections: rhel, None, None, None, x86, v9-rpm, None, None, None

      .. include:: /includes/agents/binaries-removed-from-path.rst

      Use this procedure to install the {+mdbagent+} on x86_64
      architecture running RHEL / CentOS 9.x using an ``rpm``
      package:

      .. include:: /includes/steps/install-mongodb-agent-monitor-x86-64.rhel9-rpm.rst

   .. selected-content::
      :selections: rhel, None, None, None, x86, v9-tar, None, None, None

      Use this procedure to install the {+mdbagent+} on x86_64
      architecture running RHEL / CentOS 9.x using a ``tar``
      archive:

      .. include:: /includes/steps/install-mongodb-agent-monitor-rhel9-x86-64-tar.rst

   .. selected-content::
      :selections: rhel, None, None, None, x86, suse12-rpm, None, None, None

      .. include:: /includes/agents/binaries-removed-from-path.rst

      Use this procedure to install the {+mdbagent+} on x86_64
      architecture running SUSE 12 using an ``rpm`` package:

      .. include:: /includes/steps/install-mongodb-agent-monitor-x86-64.suse12-rpm.rst

   .. selected-content::
      :selections: rhel, None, None, None, x86, suse12-tar, None, None, None

      Use this procedure to install the {+mdbagent+} on x86_64
      architecture running SUSE 12 using a ``tar`` archive:

      .. include:: /includes/steps/install-mongodb-agent-monitor-suse12-x86-64-tar.rst

   .. selected-content::
      :selections: rhel, None, None, None, x86, suse15-rpm, None, None, None

      .. include:: /includes/agents/binaries-removed-from-path.rst

      Use this procedure to install the {+mdbagent+} on x86_64
      architecture running SUSE 15 using an ``rpm`` package:

      .. include:: /includes/steps/install-mongodb-agent-monitor-x86-64.suse15-rpm.rst

   .. selected-content::
      :selections: rhel, None, None, None, x86, suse15-tar, None, None, None

      Use this procedure to install the {+mdbagent+} on x86_64
      architecture running SUSE 15 using a ``tar`` archive:

      .. include:: /includes/steps/install-mongodb-agent-monitor-suse15-x86-64-tar.rst

   .. selected-content::
      :selections: rhel, None, None, None, x86, al2023-rpm, None, None, None

      .. include:: /includes/agents/binaries-removed-from-path.rst

      Use this procedure to install the {+mdbagent+} on x86_64
      architecture running Amazon Linux 2023 using an ``rpm``
      package:

      .. include:: /includes/steps/install-mongodb-agent-monitor-x86-64.amzn2023-rpm.rst

   .. selected-content::
      :selections: rhel, None, None, None, x86, al2023-tar, None, None, None

      Use this procedure to install the {+mdbagent+} on x86_64
      architecture running Amazon Linux 2023 using a ``tar``
      archive:

      .. include:: /includes/steps/install-mongodb-agent-monitor-amzn2023-x86-64-tar.rst

   .. selected-content::
      :selections: rhel, None, None, None, arm64, None, amzn2-rpm, None, None

      .. include:: /includes/agents/binaries-removed-from-path.rst

      Use this procedure to install the {+mdbagent+} on ARM64
      architecture running RHEL / CentOS 7.x or Amazon Linux 2
      using the ``rpm`` package manager:

      .. include:: /includes/steps/install-mongodb-agent-monitor-arm64.amzn2-rpm.rst

   .. selected-content::
      :selections: rhel, None, None, None, arm64, None, amzn2-tar, None, None

      Use this procedure to install the {+mdbagent+} on ARM64
      architecture running RHEL / CentOS 7.x or Amazon Linux 2
      using a ``tar`` archive:

      .. include:: /includes/steps/install-mongodb-agent-monitor-amzn2-arm64-tar.rst

   .. selected-content::
      :selections: rhel, None, None, None, arm64, None, rhel8-rpm, None, None

      .. include:: /includes/agents/binaries-removed-from-path.rst

      Use this procedure to install the {+mdbagent+} on ARM64
      architecture running RHEL / CentOS 8.x using the ``rpm``
      package manager:

      .. include:: /includes/steps/install-mongodb-agent-monitor-arm64.rhel8-rpm.rst

   .. selected-content::
      :selections: rhel, None, None, None, arm64, None, rhel8-tar, None, None

      Use this procedure to install the {+mdbagent+} on ARM64
      architecture running RHEL / CentOS 8.x using a ``tar``
      archive:

      .. include:: /includes/steps/install-mongodb-agent-monitor-rhel8-arm64-tar.rst

   .. selected-content::
      :selections: rhel, None, None, None, arm64, None, rhel9-rpm, None, None

      .. include:: /includes/agents/binaries-removed-from-path.rst

      Use this procedure to install the {+mdbagent+} on ARM64
      architecture running RHEL / CentOS 9.x using the ``rpm``
      package manager:

      .. include:: /includes/steps/install-mongodb-agent-monitor-arm64.rhel9-rpm.rst

   .. selected-content::
      :selections: rhel, None, None, None, arm64, None, rhel9-tar, None, None

      Use this procedure to install the {+mdbagent+} on ARM64
      architecture running RHEL / CentOS 9.x using a ``tar``
      archive:

      .. include:: /includes/steps/install-mongodb-agent-monitor-rhel9-arm64-tar.rst

   .. selected-content::
      :selections: rhel, None, None, None, arm64, None, al2023-rpm, None, None

      .. include:: /includes/agents/binaries-removed-from-path.rst

      Use this procedure to install the {+mdbagent+} on ARM64
      architecture running Amazon Linux 2023 using the ``rpm``
      package manager:

      .. include:: /includes/steps/install-mongodb-agent-monitor-arm64.amzn2023-rpm.rst

   .. selected-content::
      :selections: rhel, None, None, None, arm64, None, al2023-tar, None, None

      Use this procedure to install the {+mdbagent+} on ARM64
      architecture running Amazon Linux 2023 using a ``tar``
      archive:

      .. include:: /includes/steps/install-mongodb-agent-monitor-amzn2023-arm64-tar.rst

   .. selected-content::
      :selections: rhel, None, None, None, ppc, None, None, rhel8-rpm, None

      .. include:: /includes/agents/binaries-removed-from-path.rst

      Use this procedure to install the {+mdbagent+} on RHEL /
      CentOS 8.x on PowerPC architecture (managing MongoDB 4.2 or
      later deployments) using an ``rpm`` package:

      .. include:: /includes/steps/install-mongodb-agent-monitor-ppc64le.rhel8-rpm.rst

   .. selected-content::
      :selections: rhel, None, None, None, ppc, None, None, rhel8-tar, None

      Use this procedure to install the {+mdbagent+} on RHEL /
      CentOS 8.x on PowerPC architecture (managing MongoDB 4.2 or
      later deployments) using a ``tar`` archive:

      .. include:: /includes/steps/install-mongodb-agent-monitor-rhel8-ppc64le-tar.rst

   .. selected-content::
      :selections: rhel, None, None, None, ppc, None, None, rhel9-rpm, None

      .. include:: /includes/agents/binaries-removed-from-path.rst

      Use this procedure to install the {+mdbagent+} on RHEL /
      CentOS 9.x on PowerPC architecture (managing MongoDB 8.0.7 or
      later deployments) using an ``rpm`` package:

      .. include:: /includes/steps/install-mongodb-agent-monitor-ppc64le.rhel9-rpm.rst

   .. selected-content::
      :selections: rhel, None, None, None, ppc, None, None, rhel9-tar, None

      Use this procedure to install the {+mdbagent+} on RHEL /
      CentOS 9.x on PowerPC architecture (managing MongoDB 8.0.7 or
      later deployments) using a ``tar`` archive:

      .. include:: /includes/steps/install-mongodb-agent-monitor-rhel9-ppc64le-tar.rst

   .. selected-content::
      :selections: rhel, None, None, None, s390x, None, None, None, rhel7

      .. include:: /includes/agents/binaries-removed-from-path.rst

      Use this procedure to install the {+mdbagent+} on zSeries
      architecture (managing MongoDB 4.0 or later deployments)
      running RHEL / CentOS 7.x using the ``rpm`` package manager:

      .. include:: /includes/steps/install-mongodb-agent-monitor-s390x.rhel7-rpm.rst

   .. selected-content::
      :selections: rhel, None, None, None, s390x, None, None, None, rhel8

      .. include:: /includes/agents/binaries-removed-from-path.rst

      Use this procedure to install the {+mdbagent+} on zSeries
      architecture (managing MongoDB 5.0 or later deployments)
      running RHEL / CentOS 8.x using the ``rpm`` package manager:

      .. include:: /includes/steps/install-mongodb-agent-monitor-s390x.rhel8-rpm.rst

   .. selected-content::
      :selections: rhel, None, None, None, s390x, None, None, None, rhel9

      .. include:: /includes/agents/binaries-removed-from-path.rst

      Use this procedure to install the {+mdbagent+} on zSeries
      architecture (managing MongoDB 7.0.20 or later deployments)
      running RHEL / CentOS 9.x using the ``rpm`` package manager:

      .. include:: /includes/steps/install-mongodb-agent-monitor-s390x.rhel9-rpm.rst

   .. selected-content::
      :selections: linux, None, None, None, None, None, None, None, None

      Use this procedure to install the {+mdbagent+} on Linux
      systems that do not use ``deb`` or ``rpm`` packages.

      .. include:: /includes/steps/install-mongodb-agent-monitor-linux-x86-64-tar.rst
