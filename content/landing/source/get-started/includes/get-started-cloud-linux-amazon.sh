#!/bin/bash
# Get Started with MongoDB Atlas - Cloud Deployment (Amazon Linux 2023)
# https://www.mongodb.com/docs/get-started/

# Step 1: Install dependencies
# start-install
cat <<EOF | sudo tee /etc/yum.repos.d/mongodb-org-8.0.repo
[mongodb-org-8.0]
name=MongoDB Repository
baseurl=https://repo.mongodb.org/yum/amazon/2023/mongodb-org/8.0/x86_64/
gpgcheck=1
enabled=1
gpgkey=https://pgp.mongodb.com/server-8.0.asc
EOF
sudo yum install -y mongodb-atlas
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
