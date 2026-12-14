// This code produces an error and mongosync stops migrating 
use admin
db.runCommand( { renameCollection: "students.graduate", to: "students.notAFilteredCollection" } )
