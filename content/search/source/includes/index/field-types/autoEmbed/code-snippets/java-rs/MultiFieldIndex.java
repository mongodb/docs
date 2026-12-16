import com.mongodb.reactivestreams.client.MongoClient;
import com.mongodb.reactivestreams.client.MongoClients;
import com.mongodb.reactivestreams.client.MongoCollection;
import com.mongodb.reactivestreams.client.MongoDatabase;
import org.bson.Document;
import reactor.core.publisher.Mono;

public class CreateIndex {
    public static void main(String[] args) {
        // connect to your Atlas deployment
        String uri = "<connection-string>";

        try (MongoClient mongoClient = MongoClients.create(uri)) {
            // set namespace
            MongoDatabase database = mongoClient.getDatabase("sample_mflix");
            MongoCollection<Document> collection = database.getCollection("movies");

            // define your MongoDB Search index
            Document index = new Document("mappings",
                    new Document("dynamic", false)
                        .append("fields", new Document("_id", new Document("type", "objectId"))
                                .append("genres", new Document("type", "token"))
                                .append("title", new Document("type", "autoEmbed")
                                        .append("model", "voyage-4-large")
                                        .append("modality", "text")
                                        .append("quantization", "scalar"))
                                .append("plot", new Document("type", "autoEmbed")
                                        .append("model", "voyage-4")
                                        .append("modality", "text")
                                        .append("quantization", "scalar"))));

            // create the index
            String result = Mono.from(collection.createSearchIndex(index)).block();
            System.out.println("New index name: " + result);
        }
    }
}
