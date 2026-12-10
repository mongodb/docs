#!/bin/bash
# Get Started with MongoDB Atlas - Cloud Deployment (macOS)
# https://www.mongodb.com/docs/get-started/

# Step 1: Install dependencies
# Requires Homebrew (https://brew.sh/)
# start-install
brew install mongodb-atlas
# end-install

# Step 2: Set up a cloud deployment
# start-setup
atlas setup --clusterName myDeployment \
  --provider AWS --region us-east-1 --skipSampleData \
  --username <username> --password <password> \
  --connectWith skip --force
# end-setup

# Step 3: Save your connection string
# start-env
export MONGODB_URI=$(atlas clusters connect myDeployment \
  --username <username> --password <password> \
  --connectWith connectionString)
# end-env

# start-ping
atlas clusters list
# end-ping


# Step 4: Test your connection
# start-test
atlas clusters connect myDeployment \
  --username <username> --password <password> \
  --connectWith mongosh
# end-test

exit
