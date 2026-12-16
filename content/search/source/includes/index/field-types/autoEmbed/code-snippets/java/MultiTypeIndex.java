import com.mongodb.client.MongoClient;
import com.mongodb.client.MongoClients;
import com.mongodb.client.MongoCollection;
import com.mongodb.client.MongoDatabase;
import java.util.List;
import org.bson.Document;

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
                        .append("fields", new Document("genres", new Document("type", "token"))
                                .append("plot", List.of(
                                        new Document("type", "string"),
                                        new Document("type", "autoEmbed")
                                                .append("model", "voyage-4")
                                                .append("modality", "text")))));

            // create the index
            String result = collection.createSearchIndex(index);
            System.out.println("New index name: " + result);
        }
    }
}
