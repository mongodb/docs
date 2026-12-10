#!/bin/bash
# Get Started with MongoDB Atlas - Cloud Deployment (Ubuntu)
# https://www.mongodb.com/docs/get-started/

# Step 1: Install dependencies
# start-install
curl -fsSL https://pgp.mongodb.com/server-8.0.asc | \
  sudo gpg -o /usr/share/keyrings/mongodb-server-8.0.gpg --dearmor
echo "deb [ arch=amd64,arm64 signed-by=/usr/share/keyrings/mongodb-server-8.0.gpg ] \
  https://repo.mongodb.org/apt/ubuntu $(lsb_release -cs)/mongodb-org/8.0 multiverse" | \
  sudo tee /etc/apt/sources.list.d/mongodb-org-8.0.list
sudo apt-get update
sudo apt-get install -y mongodb-atlas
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
