
// start-restaurant-model
public class Restaurant
{
    public ObjectId Id { get; set; }

    public string Name { get; set; }

    [BsonElement("restaurant_id")]
    public string RestaurantId { get; set; }

    public string Cuisine { get; set; }

    public Address Address { get; set; }

    public string Borough { get; set; }

    public List<GradeEntry> Grades { get; set; }

}
// end-restaurant-model

// start-address-model
public class Address
{
    public string Building { get; set; }

    [BsonElement("coord")]
    public double[] Coordinates { get; set; }

    public string Street { get; set; }

    [BsonElement("zipcode")]
    public string ZipCode { get; set; }
}
// end-address-model

// start-grade-model
public class GradeEntry
{
    public DateTime Date { get; set; }

    public string Grade { get; set; }

    public float Score { get; set; }
}
// end-grade-model


// start-review-model

public class Review
{
    public ObjectId Id { get; set; }

    [BsonElement("restaurant_name")]
    public string RestaurantName { get; set; }

    public string Reviewer { get; set; }

    [BsonElement("review_text")]
    public string ReviewText { get; set; }
}

// end-review-model

// start-ingredient-model

public class Ingredient 
{
    public int Id { get; set; }

    public string Name { get; set; }

    [BsonElement("is_available")]
    public int? IsAvailable { get; set; }

    [BsonElement("is_cheap")]
    public int? IsCheap { get; set; }
}

// end-ingredient-model

// start-nested-SelectMany
var query = queryableCollection
    .Select(r => r.Restaurants.SelectMany(r => r.Grades));
// end-nested-SelectMany

// start-bitAnd-example

var query = queryableCollection
    .Where(i => i.Name == "watermelon")
    .Select(i => i.IsAvailable & i.IsCheap);

// end-bitAnd-example

// start-bitAnd-collection-example

var query = queryableCollection
    .Select(i => i.IsAvailable & i.IsCheap);

// end-bitAnd-collection-example

// start-bitOr-example

var query = queryableCollection
    .Where(i => i.Name == "onions")
    .Select(i => i.IsAvailable | i.IsCheap);

// end-bitOr-example

// start-bitNot-example

var query = queryableCollection
    .Select(i => ~i.IsCheap);

// end-bitNot-example

// start-bitXor-example

var query = queryableCollection
    .Where(i => i.Name == "watermelon" || i.Name == "onions")
    .Select(i => i.IsAvailable ^ i.IsCheap);

// end-bitXor-example

// start-vector-model
public class VectorDocument
{
    public int Id { get; set; }

    [BsonElement("vector1")]
    public float[] Vector1 { get; set; }

    [BsonElement("vector2")]
    public float[] Vector2 { get; set; }
}
// end-vector-model

// start-similarityDotProduct-example
var query = queryableCollection
    .Select(x => Mql.SimilarityDotProduct(x.Vector1, x.Vector2, true));
// end-similarityDotProduct-example

// start-similarityCosine-example
var query = queryableCollection
    .Select(x => Mql.SimilarityCosine(x.Vector1, x.Vector2, true));
// end-similarityCosine-example

// start-similarityEuclidean-example
var query = queryableCollection
    .Select(x => Mql.SimilarityEuclidean(x.Vector1, x.Vector2, true));
// end-similarityEuclidean-example

// start-convert-base-example
var query = queryableCollection
    .Select(r => Mql.Convert(r.RestaurantId,
        new ConvertOptions<int>
        {
            Base = ConvertBase.Hexadecimal
        }));
// end-convert-base-example

// start-convert-string-example
var query = queryableCollection
    .Select(r => Mql.Convert(r.Id, new ConvertOptions<string>()));
// end-convert-string-example

// start-convert-object-example
var query = queryableCollection
    .Select(d => Mql.Convert(d.JsonData, new ConvertOptions<BsonDocument>()));
// end-convert-object-example

// start-convert-array-example
var query = queryableCollection
    .Select(d => Mql.Convert(d.JsonData, new ConvertOptions<BsonArray>()));
// end-convert-array-example

// start-createObjectId-example
var query = queryableCollection
    .Select(d => new { NewId = Mql.CreateObjectId() });
// end-createObjectId-example

// start-serializeEJson-example
var query = queryableCollection
    .Select(r => Mql.SerializeEJson<ObjectId, BsonDocument>(
        r.Id,
        new SerializeEJsonOptions<BsonDocument>()));
// end-serializeEJson-example

// start-deserializeEJson-example
var rawCollection = myDatabase
    .GetCollection<BsonDocument>("myCollection")
    .AsQueryable();

var query = rawCollection
    .Select(doc => Mql.DeserializeEJson<BsonDocument, BsonDocument>(
        doc["ejsonId"].AsBsonDocument,
        new DeserializeEJsonOptions<BsonDocument>()));
// end-deserializeEJson-example

// start-linq-read-preference
var linqResults = restaurantsCollection
    .WithReadPreference(ReadPreference.Secondary)
    .AsQueryable()
    .Where(r => r.Cuisine == "Italian")
    .ToList();
// end-linq-read-preference
