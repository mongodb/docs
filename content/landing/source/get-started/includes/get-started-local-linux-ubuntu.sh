#!/bin/bash
# Get Started with MongoDB Atlas - Local Deployment (Ubuntu)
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

sudo apt-get install -y docker.io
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
