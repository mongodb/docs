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
