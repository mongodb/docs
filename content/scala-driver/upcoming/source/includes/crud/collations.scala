import org.mongodb.scala._
import org.mongodb.scala.bson.Document
import org.mongodb.scala.model.Filters.{equal, lt}
import org.mongodb.scala.model.Sorts.ascending
import org.mongodb.scala.model.Updates.set
import org.mongodb.scala.model.{
  Accumulators,
  Aggregates,
  CreateCollectionOptions,
  FindOneAndDeleteOptions,
  FindOneAndUpdateOptions,
  IndexOptions,
  Indexes,
  ReturnDocument
}
import com.mongodb.client.model.{Collation, CollationStrength}

import scala.concurrent.Await
import scala.concurrent.duration.Duration
import java.util.concurrent.TimeUnit

object Collations {

  def main(args: Array[String]): Unit = {
    val mongoClient = MongoClient("<connection string URI>")
    val database = mongoClient.getDatabase("collations_db")

    // start-create-collection-options
    val collation = Collation.builder().locale("en_US").build()
    val options = CreateCollectionOptions().collation(collation)

    Await.result(database.createCollection("items", options).toFuture(), Duration(10, TimeUnit.SECONDS))
    // end-create-collection-options

    val collection: MongoCollection[Document] = database.getCollection("items")

    // start-list-indexes
    collection.listIndexes().subscribe(
      (doc: Document) => println(doc.toJson()),
      (e: Throwable) => println(s"There was an error: $e")
    )
    // end-list-indexes

    // start-create-index
    val indexCollation = Collation.builder().locale("en_US").build()
    val indexOptions = IndexOptions().collation(indexCollation)

    Await.result(
      collection.createIndex(Indexes.ascending("name"), indexOptions).toFuture(),
      Duration(10, TimeUnit.SECONDS)
    )
    // end-create-index

    // start-index-operation
    collection.find(equal("name", "Yvette")).collation(indexCollation).subscribe(
      (doc: Document) => println(doc.toJson()),
      (e: Throwable) => println(s"There was an error: $e")
    )
    // end-index-operation

    // start-custom-collation-operation
    val customCollation = Collation.builder().locale("is").build()

    collection.find(equal("name", "Yvette")).collation(customCollation).subscribe(
      (doc: Document) => println(doc.toJson()),
      (e: Throwable) => println(s"There was an error: $e")
    )
    // end-custom-collation-operation

    // start-collation-builder
    val builderCollation = Collation.builder()
      .locale("de@collation=phonebook")
      .collationStrength(CollationStrength.SECONDARY)
      .build()
    // end-collation-builder

    // start-find-and-sort
    val phonebookCollation = Collation.builder().locale("de@collation=phonebook").build()

    collection.find().collation(phonebookCollation).sort(ascending("firstName")).subscribe(
      (doc: Document) => println(doc.toJson()),
      (e: Throwable) => println(s"There was an error: $e")
    )
    // end-find-and-sort

    // start-find-one-and-update
    val updateOptions = new FindOneAndUpdateOptions()
      .collation(phonebookCollation)
      .sort(ascending("firstName"))
      .returnDocument(ReturnDocument.AFTER)

    val updateObservable: SingleObservable[Document] = collection.findOneAndUpdate(
      lt("firstName", "Gunter"),
      set("verified", true),
      updateOptions
    )

    updateObservable.subscribe(
      (doc: Document) => println(s"Updated document: ${doc.toJson()}"),
      (e: Throwable) => println(s"There was an error: $e")
    )
    // end-find-one-and-update

    // start-find-one-and-delete
    val numericCollation = Collation.builder().locale("en").numericOrdering(true).build()
    val deleteOptions = new FindOneAndDeleteOptions().collation(numericCollation)

    val deleteObservable: SingleObservable[Document] =
      collection.findOneAndDelete(lt("a", "20"), deleteOptions)

    deleteObservable.subscribe(
      (doc: Document) => println(s"Deleted document: ${doc.toJson()}"),
      (e: Throwable) => println(s"There was an error: $e")
    )
    // end-find-one-and-delete

    // start-aggregation-example
    val aggregationCollation = Collation.builder()
      .locale("de")
      .collationStrength(CollationStrength.PRIMARY)
      .build()

    val pipeline = Seq(
      Aggregates.group("$firstName", Accumulators.sum("nameCount", 1)),
      Aggregates.sort(ascending("_id"))
    )

    collection.aggregate(pipeline).collation(aggregationCollation).subscribe(
      (doc: Document) => println(doc.toJson()),
      (e: Throwable) => println(s"There was an error: $e")
    )
    // end-aggregation-example

    Thread.sleep(1000)
    mongoClient.close()
  }
}
