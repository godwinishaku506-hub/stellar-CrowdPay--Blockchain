const crypto = require('crypto');
const { extensionForImageType } = require('../utils/imageType');
const { S3Client, PutObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');

/**
 * Storage key layout (#561): every campaign object lives under
 * `campaigns/<campaignId>/<kind>/`, so a campaign's objects can be listed and
 * removed by prefix, and a URL can be checked to belong to one campaign before
 * anything is deleted.
 */
const CAMPAIGN_PREFIX = 'campaigns';

function campaignObjectPrefix(campaignId, kind) {
  return `${CAMPAIGN_PREFIX}/${campaignId}/${kind}/`;
}

function createStorageClient() {
  const endpoint = process.env.STORAGE_ENDPOINT;
  const bucket = process.env.STORAGE_BUCKET;

  if (!endpoint || !bucket) {
    throw new Error('Object storage is not configured. Set STORAGE_ENDPOINT and STORAGE_BUCKET.');
  }

  return new S3Client({
    endpoint,
    region: process.env.STORAGE_REGION || 'auto',
    forcePathStyle: true,
    credentials:
      process.env.STORAGE_ACCESS_KEY && process.env.STORAGE_SECRET_KEY
        ? {
            accessKeyId: process.env.STORAGE_ACCESS_KEY,
            secretAccessKey: process.env.STORAGE_SECRET_KEY,
          }
        : undefined,
  });
}

function buildPublicUrl(key) {
  const endpoint = process.env.STORAGE_ENDPOINT;
  const bucket = process.env.STORAGE_BUCKET;
  const normalizedEndpoint = endpoint.replace(/\/+$/, '');

  if (normalizedEndpoint.startsWith('http')) {
    return `${normalizedEndpoint}/${bucket}/${encodeURIComponent(key)}`;
  }

  return `https://${bucket}.${normalizedEndpoint}/${encodeURIComponent(key)}`;
}

async function uploadCampaignCoverImage(campaignId, file) {
  if (!file || !file.buffer) {
    throw new Error('Missing file buffer for upload');
  }

  // Derive the extension from the (already verified) MIME type, never from the
  // client-supplied filename, so an upload named `x.html` cannot be stored
  // under an executable-looking key.
  const extension = extensionForImageType(file.mimetype);
  const key = `${campaignObjectPrefix(campaignId, 'cover')}${Date.now()}-${crypto.randomBytes(8).toString('hex')}${extension}`;

  const client = createStorageClient();
  await client.send(
    new PutObjectCommand({
      Bucket: process.env.STORAGE_BUCKET,
      Key: key,
      Body: file.buffer,
      ContentType: file.mimetype,
      CacheControl: 'public, max-age=31536000, immutable',
    })
  );

  return buildPublicUrl(key);
}

/**
 * The storage key behind a public URL built by `buildPublicUrl`, or null when
 * the URL is not one of ours (other host, other bucket, malformed).
 */
function keyFromPublicUrl(url) {
  if (typeof url !== 'string' || !process.env.STORAGE_ENDPOINT || !process.env.STORAGE_BUCKET) return null;
  const prefix = buildPublicUrl('');
  if (!url.startsWith(prefix) || url.length === prefix.length) return null;
  try {
    return decodeURIComponent(url.slice(prefix.length));
  } catch {
    return null;
  }
}

/**
 * Deletes the object behind `url` if, and only if, it is a key under
 * `campaigns/<campaignId>/`. Returns whether a delete was sent.
 */
async function deleteStoredObjectByUrl(url, campaignId) {
  const key = keyFromPublicUrl(url);
  if (!key || !key.startsWith(`${CAMPAIGN_PREFIX}/${campaignId}/`) || key.includes('..')) return false;
  const client = createStorageClient();
  await client.send(new DeleteObjectCommand({ Bucket: process.env.STORAGE_BUCKET, Key: key }));
  return true;
}

module.exports = {
  uploadCampaignCoverImage,
  deleteStoredObjectByUrl,
  keyFromPublicUrl,
  campaignObjectPrefix,
};
