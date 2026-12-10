package main

import (
	"context"
	"fmt"

	"go.mongodb.org/mongo-driver/v2/bson"
	"go.mongodb.org/mongo-driver/v2/mongo"
	"go.mongodb.org/mongo-driver/v2/mongo/options"
)

func main() {
	ctx := context.Background()

	// connect to your Atlas deployment
	uri := "<connection-string>"
	client, err := mongo.Connect(options.Client().ApplyURI(uri))
	if err != nil {
		panic(err)
	}
	defer func() {
		if err := client.Disconnect(ctx); err != nil {
			panic(err)
		}
	}()

	// set namespace
	collection := client.Database("sample_mflix").Collection("movies")

	// define query
	searchStage := bson.D{{"$search", bson.D{
		{"index", "<index-name>"},
		{"vectorSearch", bson.D{
			{"path", "plot"},
			{"query", bson.D{{"text", "crime, friendship, and redemption"}}},
			{"filter", bson.D{
				{"compound", bson.D{
					{"must", bson.A{
						bson.D{{"equals", bson.D{
							{"path", "genres"},
							{"value", "Drama"},
						}}},
					}},
					{"mustNot", bson.A{
						bson.D{{"equals", bson.D{
							{"path", "genres"},
							{"value", "Comedy"},
						}}},
					}},
				}},
			}},
			{"numCandidates", 100},
			{"limit", 10},
		}},
	}}}

	projectStage := bson.D{{"$project", bson.D{
		{"_id", 0},
		{"title", 1},
		{"genres", 1},
		{"plot", 1},
	}}}

	// run query and print results
	cursor, err := collection.Aggregate(ctx, mongo.Pipeline{searchStage, projectStage})
	if err != nil {
		panic(err)
	}
	var results []bson.D
	if err = cursor.All(ctx, &results); err != nil {
		panic(err)
	}
	for _, result := range results {
		fmt.Println(result)
	}
}
