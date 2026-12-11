package aggregation.builders.score;

import mongodb.comparison.Expect;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import sampledatautil.RequiresSampleData;

public class ScoreStageTests {
    @Test
    @RequiresSampleData(value = "sample_mflix", collections = {"movies"})
    @DisplayName("Test that the $score example returns the expected output")
    void TestScoreStage() {
        var output = new ScoreStage().runApp();

        Expect.that(output)
            .withOrderedSort()
            .shouldMatch("src/main/java/aggregation/builders/score/ScoreStageOutput.txt");
    }
}
