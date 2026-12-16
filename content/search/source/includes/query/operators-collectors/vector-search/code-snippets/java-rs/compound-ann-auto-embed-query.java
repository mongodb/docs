import com.mongodb.reactivestreams.client.MongoClient;
import com.mongodb.reactivestreams.client.MongoClients;
import com.mongodb.reactivestreams.client.MongoCollection;
import com.mongodb.reactivestreams.client.MongoDatabase;
import java.util.List;
import org.bson.Document;
import reactor.core.publisher.Flux;

public class CompoundAnnAutoEmbedQuery {
    public static void main(String[] args) {
        // connect to your Atlas deployment
        String uri = "<connection-string>";

        try (MongoClient mongoClient = MongoClients.create(uri)) {
            // set namespace
            MongoDatabase database = mongoClient.getDatabase("sample_mflix");
            MongoCollection<Document> collection = database.getCollection("movies");

            // define query
            Document compound = new Document("must", List.of(
                            new Document("equals", new Document("path", "genres").append("value", "Drama"))))
                    .append("mustNot", List.of(
                            new Document("equals", new Document("path", "genres").append("value", "Comedy"))));

            Document search = new Document("index", "<index-name>")
                    .append("vectorSearch", new Document("path", "plot")
                            .append("query", new Document("text", "crime, friendship, and redemption"))
                            .append("filter", new Document("compound", compound))
                            .append("numCandidates", 100)
                            .append("limit", 10));

            Document project = new Document("_id", 0)
                    .append("title", 1)
                    .append("genres", 1)
                    .append("plot", 1);

            List<Document> pipeline = List.of(
                    new Document("$search", search),
                    new Document("$project", project));

            // run query and print results
            Flux.from(collection.aggregate(pipeline))
                    .doOnNext(doc -> System.out.println(doc.toJson()))
                    .blockLast();
        }
    }
}
