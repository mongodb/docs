#!/bin/bash

set -o errexit
set -o pipefail

regex='/(.+)/(.+)/.+'
dir=${1%/}
connstr=$2

# stop if the snapshot directory or connection string is missing, so
# the script never operates on the root of the filesystem
if [[ -z "$dir" || ! -d "$dir" || -z "$connstr" ]]; then
  echo "Usage: $0 <snapshot-directory> <connection-string>" >&2
  exit 1
fi

# always remove the metadata directory when the script exits, even if
# a command fails, so the snapshot directory returns to the state it
# was in before the import
trap 'rm -rf "${dir}/metadata/"' EXIT

# create the required directory structure and copy/rename files
# as needed for mongorestore to create the collections, including
# time series collections, and their indexes from the exported
# snapshot metadata files
find "$dir" -type f -name '*metadata\.json' | while read -r line ; do
  [[ $line =~ $regex ]]
  db_name=${BASH_REMATCH[1]}
  col_name=${BASH_REMATCH[2]}
  mkdir -p "${dir}/metadata/${db_name}/"
  cp "$line" "${dir}/metadata/${db_name}/${col_name}.metadata.json"
done

# the script stops here if mongorestore fails, for example because a
# time series collection already exists on the destination cluster
mongorestore "$connstr" "${dir}/metadata/"

# remove the metadata directory because we do not need it anymore
rm -rf "${dir}/metadata/"

# iterate through the subdirectories of the downloaded and
# extracted snapshot export and restore the docs with mongoimport.
# time series collections don't support upserts, so the script
# imports them in insert mode
find "$dir" -type f -not -path '*/\.*' -not -path '*metadata\.json' | while read -r line ; do
  [[ $line =~ $regex ]]
  db_name=${BASH_REMATCH[1]}
  col_name=${BASH_REMATCH[2]}
  mode=upsert
  if grep -q '"type": *"timeseries"' "$(dirname "$line")/metadata.json" 2>/dev/null; then
    mode=insert
  fi
  mongoimport --uri "$connstr" --mode="$mode" -d "$db_name" -c "$col_name" --file "$line" --type json
done
