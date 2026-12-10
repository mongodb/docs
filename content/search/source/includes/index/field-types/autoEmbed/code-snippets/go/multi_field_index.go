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

	// define your MongoDB Search index
	index := mongo.SearchIndexModel{
		Definition: bson.D{
			{"mappings", bson.D{
				{"dynamic", false},
				{"fields", bson.D{
					{"_id", bson.D{{"type", "objectId"}}},
					{"genres", bson.D{{"type", "token"}}},
					{"title", bson.D{
						{"type", "autoEmbed"},
						{"model", "voyage-4-large"},
						{"modality", "text"},
						{"quantization", "scalar"},
					}},
					{"plot", bson.D{
						{"type", "autoEmbed"},
						{"model", "voyage-4"},
						{"modality", "text"},
						{"quantization", "scalar"},
					}},
				}},
			}},
		},
		Options: options.SearchIndexes().SetName("default").SetType("search"),
	}

	// create the index
	result, err := collection.SearchIndexes().CreateOne(ctx, index)
	if err != nil {
		panic(err)
	}
	fmt.Println("New index name: " + result)
}
