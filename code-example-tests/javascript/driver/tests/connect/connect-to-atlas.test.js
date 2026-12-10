import { runConnectToAtlas } from '../../examples/connect/connect-to-atlas.js';
import { runConnectWithAuthSource } from '../../examples/connect/connect-with-auth-source.js';
import Expect from '../../utils/Expect.js';

describe('Connect to Atlas tests', () => {
  it('Should connect and return a successful ping response', async () => {
    const result = await runConnectToAtlas();

    Expect.that(result.ok).shouldMatch(1);
  });

  it('Should connect with MongoClient.connect() and return a successful ping response', async () => {
    const result = await runConnectWithAuthSource();

    Expect.that(result.ok).shouldMatch(1);
  });
});
