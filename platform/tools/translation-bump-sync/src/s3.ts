import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { DirObjects, type ObjectClient } from './store.js';

/** The two S3 calls the store makes, so tests can stand in for the SDK. */
export interface S3Like {
  send(command: GetObjectCommand | PutObjectCommand): Promise<unknown>;
}

/**
 * Objects in an S3 bucket, under an optional key prefix. Credentials and
 * region come from the SDK's default chain (OIDC role in the workflow).
 */
export class S3Objects implements ObjectClient {
  readonly #client: S3Like;
  readonly #bucket: string;
  readonly #prefix: string;

  constructor(bucket: string, prefix = '', client: S3Like = new S3Client({})) {
    this.#client = client;
    this.#bucket = bucket;
    this.#prefix = prefix === '' || prefix.endsWith('/') ? prefix : `${prefix}/`;
  }

  async get(name: string): Promise<string | undefined> {
    try {
      const out = (await this.#client.send(
        new GetObjectCommand({ Bucket: this.#bucket, Key: this.#prefix + name }),
      )) as { Body?: { transformToString(encoding?: string): Promise<string> } };
      return await out.Body?.transformToString('utf-8');
    } catch (error) {
      // A missing object is an empty store, not a failure. Anything else (no access, wrong bucket) must stop the run:
      // treating it as empty would retranslate and overwrite everything. Without s3:ListBucket, S3 answers a
      // missing key with AccessDenied (403), which is deliberately not treated as missing: grant s3:ListBucket.
      const { name: code, $metadata } = error as { name?: string; $metadata?: { httpStatusCode?: number } };
      if (code === 'NoSuchKey' || code === 'NotFound' || $metadata?.httpStatusCode === 404) return undefined;
      throw error;
    }
  }

  async put(name: string, body: string, contentType: string): Promise<void> {
    await this.#client.send(
      new PutObjectCommand({ Bucket: this.#bucket, Key: this.#prefix + name, Body: body, ContentType: contentType }),
    );
  }

  describe(): string {
    return `s3://${this.#bucket}/${this.#prefix}`;
  }
}

/** `s3://bucket/optional/prefix` opens a bucket; anything else is a local directory. */
export function openObjects(out: string): ObjectClient {
  const s3 = /^s3:\/\/([^/]+)\/?(.*)$/.exec(out);
  return s3 ? new S3Objects(s3[1]!, s3[2]) : new DirObjects(out);
}
