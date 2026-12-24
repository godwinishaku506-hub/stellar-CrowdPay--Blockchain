/**
 * Image type checks for uploads.
 *
 * multer's fileFilter only sees the Content-Type the client declared, so a
 * renamed HTML or SVG file can claim to be `image/png`. `sniffImageType`
 * reads the file's leading bytes instead, and `extensionForImageType` gives
 * the storage key an extension derived from the verified type rather than
 * from the client-supplied filename.
 */

const EXTENSIONS = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** The image MIME type the bytes actually contain, or null if not JPEG/PNG/WEBP. */
function sniffImageType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (buffer.subarray(0, 8).equals(PNG_SIGNATURE)) return 'image/png';
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') {
    return 'image/webp';
  }
  return null;
}

/**
 * Structural check beyond the leading signature (#560). Rejects files that
 * only start like an image: a JPEG must end with the EOI marker, a PNG with
 * its IEND chunk, and a WEBP's RIFF length must match the buffer. Text
 * payloads appended to or embedded in an image (HTML/SVG/script polyglots)
 * are refused as well.
 */
const POLYGLOT_MARKERS = [/<script/i, /<svg/i, /<html/i, /<\?php/i, /<iframe/i, /javascript:/i];

function isWellFormedImage(buffer, mimeType) {
  const type = sniffImageType(buffer);
  if (!type || type !== mimeType) return false;
  if (type === 'image/jpeg') {
    if (buffer[buffer.length - 2] !== 0xff || buffer[buffer.length - 1] !== 0xd9) return false;
  } else if (type === 'image/png') {
    // Last chunk: length (0) + "IEND" + CRC = 12 bytes.
    if (buffer.length < 20 || buffer.toString('ascii', buffer.length - 8, buffer.length - 4) !== 'IEND') {
      return false;
    }
  } else if (type === 'image/webp') {
    if (buffer.readUInt32LE(4) + 8 !== buffer.length) return false;
  }
  const text = buffer.toString('latin1');
  return !POLYGLOT_MARKERS.some((re) => re.test(text));
}

function extensionForImageType(mimeType) {
  return EXTENSIONS[mimeType] || '';
}

module.exports = { sniffImageType, isWellFormedImage, extensionForImageType, IMAGE_EXTENSIONS: EXTENSIONS };
