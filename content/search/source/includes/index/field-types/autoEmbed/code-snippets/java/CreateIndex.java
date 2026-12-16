import com.mongodb.client.MongoClient;
import com.mongodb.client.MongoClients;
import com.mongodb.client.MongoCollection;
import com.mongodb.client.MongoDatabase;
import org.bson.Document;

public class CreateIndex {
    public static void main(String[] args) {
        // connect to your Atlas deployment
        String uri = "<connection-string>";

        try (MongoClient mongoClient = MongoClients.create(uri)) {
            // set namespace
            MongoDatabase database = mongoClient.getDatabase("<database>");
            MongoCollection<Document> collection = database.getCollection("<collection>");

            // define your MongoDB Search index
            Document index = new Document("mappings",
                    new Document("dynamic", false)
                        .append("fields", new Document("<field-name>",
                                new Document("type", "autoEmbed")
                                        .append("modality", "text")
                                        .append("model", "voyage-4-lite | voyage-4 | voyage-4-large | voyage-code-4 | voyage-code-3")
                                        .append("numDimensions", 256 | 512 | 1024 | 2048)
                                        .append("similarity", "euclidean | cosine | dotProduct")
                                        .append("quantization", "float | scalar | binary | binaryNoRescore")
                                        .append("indexingMethod", "hnsw | flat")
                                        .append("hnswOptions", new Document("maxEdges", 16-64)
                                                .append("numEdgeCandidates", 100-3200)))));

            // create the index
            String result = collection.createSearchIndex(index);
            System.out.println("New index name: " + result);
        }
    }
}
