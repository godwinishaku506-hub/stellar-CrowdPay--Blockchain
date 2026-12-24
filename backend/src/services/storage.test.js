/**
 * Storage key namespace and orphan cleanup (#561).
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const proxyquire = require('proxyquire').noCallThru();

const sent = [];
class FakeS3 {
  async send(cmd) {
    sent.push(cmd);
    return {};
  }
}
class PutObjectCommand {
  constructor(input) {
    this.type = 'put';
    this.input = input;
  }
}
class DeleteObjectCommand {
  constructor(input) {
    this.type = 'delete';
    this.input = input;
  }
}
const storage = proxyquire('./storage', {
  '@aws-sdk/client-s3': { S3Client: FakeS3, PutObjectCommand, DeleteObjectCommand },
});

const CAMPAIGN = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';

test.beforeEach(() => {
  sent.length = 0;
  process.env.STORAGE_ENDPOINT = 'https://r2.example.com';
  process.env.STORAGE_BUCKET = 'covers';
});

test('cover keys live under campaigns/<id>/cover/ with a type-derived extension', async () => {
  const url = await storage.uploadCampaignCoverImage(CAMPAIGN, {
    buffer: Buffer.from('x'),
    mimetype: 'image/png',
  });
  const key = sent[0].input.Key;
  assert.ok(key.startsWith(`campaigns/${CAMPAIGN}/cover/`), key);
  assert.ok(key.endsWith('.png'));
  assert.equal(storage.keyFromPublicUrl(url), key);
});

test('deleteStoredObjectByUrl deletes only keys inside the campaign namespace', async () => {
  const own = `https://r2.example.com/covers/${encodeURIComponent(`campaigns/${CAMPAIGN}/cover/a.png`)}`;
  assert.equal(await storage.deleteStoredObjectByUrl(own, CAMPAIGN), true);
  assert.equal(sent[0].type, 'delete');
  assert.equal(sent[0].input.Key, `campaigns/${CAMPAIGN}/cover/a.png`);

  sent.length = 0;
  // Another campaign's object, a foreign host, and path tricks are ignored.
  const otherCampaign = `https://r2.example.com/covers/${encodeURIComponent(`campaigns/${OTHER}/cover/a.png`)}`;
  const traversal = `https://r2.example.com/covers/${encodeURIComponent(`campaigns/${CAMPAIGN}/../${OTHER}/a.png`)}`;
  assert.equal(await storage.deleteStoredObjectByUrl(otherCampaign, CAMPAIGN), false);
  assert.equal(await storage.deleteStoredObjectByUrl('https://evil.example/covers/x', CAMPAIGN), false);
  assert.equal(await storage.deleteStoredObjectByUrl(traversal, CAMPAIGN), false);
  assert.equal(await storage.deleteStoredObjectByUrl(null, CAMPAIGN), false);
  assert.equal(sent.length, 0);
});
