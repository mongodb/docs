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
	collection := client.Database("<database>").Collection("<collection>")

	// define your MongoDB Search index
	index := mongo.SearchIndexModel{
		Definition: bson.D{
			{"mappings", bson.D{
				{"dynamic", false},
				{"fields", bson.D{
					{"<field-name>", bson.D{
						{"type", "autoEmbed"},
						{"modality", "text"},
						{"model", "voyage-4-lite | voyage-4 | voyage-4-large | voyage-code-4 | voyage-code-3"},
						{"numDimensions", 256 | 512 | 1024 | 2048},
						{"similarity", "euclidean | cosine | dotProduct"},
						{"quantization", "float | scalar | binary | binaryNoRescore"},
						{"indexingMethod", "hnsw | flat"},
						{"hnswOptions", bson.D{
							{"maxEdges", 16-64},
							{"numEdgeCandidates", 100-3200},
						}},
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
