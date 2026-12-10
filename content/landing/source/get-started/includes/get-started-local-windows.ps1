# Get Started with MongoDB Atlas - Local Deployment (Windows)
# https://www.mongodb.com/docs/get-started/

# Step 1: Install dependencies
# start-install-atlas
choco install mongodb-atlas
# end-install-atlas

# start-install-docker
choco install docker-desktop
# end-install-docker

# start-verify-docker
docker --version
# end-verify-docker

# After installing Docker Desktop, create a Docker account and
# start the Docker Desktop application before continuing.
Read-Host "Press Enter after Docker Desktop is running to continue"

# Step 2: Set up a local deployment
# start-setup
atlas local setup myDeployment `
  --mdbVersion 8.0 --connectWith connectionString
# end-setup

# Save the connection string URI from the command output.
Read-Host "Press Enter after you have saved your connection string"

# Step 3: Save your connection string
# start-env
$env:MONGODB_URI = atlas local connect myDeployment --connectWith connectionString
# end-env

# start-ping
atlas local list
# end-ping


# Step 4: Test your connection
# start-test
atlas local connect myDeployment --connectWith mongosh
# end-test

exit
