package aggregation.builders.score;

import static com.mongodb.client.model.Aggregates.limit;
import static com.mongodb.client.model.Aggregates.match;
import static com.mongodb.client.model.Aggregates.project;
import static com.mongodb.client.model.Aggregates.score;
import static com.mongodb.client.model.Aggregates.sort;
import static com.mongodb.client.model.Filters.type;
import static com.mongodb.client.model.Projections.excludeId;
import static com.mongodb.client.model.Projections.fields;
import static com.mongodb.client.model.Projections.include;
import static com.mongodb.client.model.Projections.meta;
import static com.mongodb.client.model.Sorts.ascending;
import static com.mongodb.client.model.Sorts.descending;
import static com.mongodb.client.model.Sorts.orderBy;
import static java.util.Arrays.asList;

import com.mongodb.client.MongoClient;
import com.mongodb.client.MongoClients;
import com.mongodb.client.MongoCollection;
// :snippet-start: score-imports
import com.mongodb.client.model.ScoreNormalization;
import com.mongodb.client.model.ScoreOptions;
// :snippet-end:
import java.util.ArrayList;
import java.util.List;
import org.bson.Document;
import org.bson.conversions.Bson;

// Requires MongoDB 8.2 or later and the sample_mflix sample dataset.
public class ScoreStage {
    public List<Document> runApp() {
        String uri = System.getenv("CONNECTION_STRING");

        try (MongoClient client = MongoClients.create(uri)) {
            MongoCollection<Document> collection = client
                .getDatabase("sample_mflix")
                .getCollection("movies");

            // :snippet-start: score-stage
            Bson scoreStage = score("$imdb.rating", ScoreOptions.scoreOptions()
                .normalization(ScoreNormalization.MIN_MAX_SCALER)
                .weight(0.5));
            // :snippet-end:

            // :snippet-start: score-pipeline
            List<Bson> pipeline = asList(
                match(type("imdb.rating", "number")),
                scoreStage,
                project(fields(
                    include("title"),
                    meta("score", "score"),
                    excludeId())),
                sort(orderBy(descending("score"), ascending("title"))),
                limit(3));

            List<Document> results = collection.aggregate(pipeline)
                .into(new ArrayList<>());

            results.forEach(doc -> System.out.println(doc.toJson()));
            // :snippet-end:

            return results; // :remove:
        }
    }
}
