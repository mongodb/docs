Bson scoreStage = score("$imdb.rating", ScoreOptions.scoreOptions()
    .normalization(ScoreNormalization.MIN_MAX_SCALER)
    .weight(0.5));
