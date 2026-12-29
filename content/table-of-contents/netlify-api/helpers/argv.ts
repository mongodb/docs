import yargs from 'yargs';
import { hideBin } from 'yargs/helpers';

export const tableOfContentApiOptions = yargs(hideBin(process.argv))
  .option('branch', {
    alias: 'b',
    type: 'string',
    demandOption: true,
    describe: 'Assigns which branch to use to point the build webhook to.',
  })
  .option('all-prod', {
    alias: 'ap',
    type: 'boolean',
    default: false,
    describe: 'Triggers a deploy all for prod sites',
  })
  .option('all-predprod', {
    alias: 'aprd',
    type: 'boolean',
    default: false,
    describe: 'Triggers a deploy all for predprod sites',
  })
  .option('skip-translated', {
    alias: 'st',
    type: 'boolean',
    default: false,
    describe:
      'With --all-prod or --all-predprod, skips translated sites (names ending in -<locale>)',
  })
  .option('locale', {
    type: 'string',
    describe:
      'Rebuilds the sites of this locale that a locale sync changed. Needs --changed-files',
  })
  .option('changed-files', {
    type: 'string',
    describe:
      'With --locale, a file listing the files the locale sync committed, one path per line',
  })
  .option('dry-run', {
    type: 'boolean',
    default: false,
    describe:
      'With --locale, logs the sites that would rebuild and triggers nothing',
  })
  .help()
  .alias('help', 'h').argv;
