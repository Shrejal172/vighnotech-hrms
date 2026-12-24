const fs = require('fs');
const path = require('path');

const UPLOADS_DIR = path.resolve(__dirname, '../../uploads');

function ensureUploadsDir() {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
  return UPLOADS_DIR;
}

/**
 * Safely resolves a stored file record to an absolute path inside UPLOADS_DIR.
 * Prevents path traversal and handles both legacy relative paths and filenames.
 */
function resolveSafeUploadPath(fileRecord) {
  if (!fileRecord) return null;
  const candidate = fileRecord.filename
    ? path.join(UPLOADS_DIR, path.basename(fileRecord.filename))
    : fileRecord.filepath
      ? path.resolve(fileRecord.filepath)
      : null;

  if (!candidate) return null;

  const resolved = path.resolve(candidate);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep) && resolved !== UPLOADS_DIR) {
    return null;
  }
  return resolved;
}

function removeUploadedFile(fileRecord) {
  const safePath = resolveSafeUploadPath(fileRecord);
  if (safePath && fs.existsSync(safePath)) {
    try {
      fs.unlinkSync(safePath);
    } catch {
      // Ignore cleanup errors so primary request isn't disrupted
    }
  }
}

function sanitizeDownloadFilename(originalName, fallback = 'document.pdf') {
  const raw = (originalName || fallback).toString().trim();
  const base = path.basename(raw).replace(/[\r\n"<>|:*?\\/]+/g, '_');
  if (!base) return fallback;
  return base.toLowerCase().endsWith('.pdf') ? base : `${base}.pdf`;
}

module.exports = {
  UPLOADS_DIR,
  ensureUploadsDir,
  resolveSafeUploadPath,
  removeUploadedFile,
  sanitizeDownloadFilename
};
