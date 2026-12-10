import type { TocItem } from '../types';
import mckLegacy from './mck-legacy';
import mckUpcoming from './mck-upcoming';

const tocData: TocItem[] = [
  {
    label: 'MongoDB Controllers for Kubernetes Operator',
    contentSite: 'mck',
    versionDropdown: true,
    group: true,
    versions: {
      excludes: [
        'upcoming',
        'current',
        'v1.9',
        'v1.10',
        'v1.11',
        'v1.12',
        'v1.13',
        'v1.14',
        'v1.15',
        'v1.16',
      ],
    },
    items: mckLegacy,
  },
  {
    label: 'MongoDB Controllers for Kubernetes Operator',
    contentSite: 'mck',
    versionDropdown: true,
    group: true,
    versions: {
      includes: [
        'upcoming',
        'current',
        'v1.9',
        'v1.10',
        'v1.11',
        'v1.12',
        'v1.13',
        'v1.14',
        'v1.15',
        'v1.16',
      ],
    },
    items: mckUpcoming,
  },
];

export default tocData;
