#!/bin/bash
# Get Started with MongoDB Atlas - Local Deployment (Amazon Linux 2023)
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

sudo yum install -y docker
# end-install

# start-docker
sudo systemctl start docker
sudo usermod -aG docker $USER
# end-docker

# start-verify-docker
docker --version
# end-verify-docker

# Step 2: Create a local deployment
# start-setup
atlas local setup myDeployment \
  --mdbVersion 8.0 --connectWith connectionString
# end-setup

# Step 3: Save your connection string
# start-env
export MONGODB_URI=$(atlas local connect myDeployment --connectWith connectionString)
# end-env

# start-ping
atlas local list
# end-ping


# Step 4: Test your connection
# start-test
atlas local connect myDeployment --connectWith mongosh
# end-test
