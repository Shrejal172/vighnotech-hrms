const fs = require('fs');
const path = require('path');

function getUploadsDir() {
  const configured = process.env.UPLOADS_DIR;
  return configured
    ? path.resolve(configured)
    : path.resolve(__dirname, '../../uploads');
}

const UPLOADS_DIR = getUploadsDir();

function ensureUploadsDir() {
  const dir = getUploadsDir();
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function isInsideDir(targetPath, baseDir) {
  if (process.platform === 'win32') {
    const t = targetPath.toLowerCase();
    const b = baseDir.toLowerCase();
    return t.startsWith(b + path.sep) || t === b;
  }
  return targetPath.startsWith(baseDir + path.sep) || targetPath === baseDir;
}

/**
 * Safely resolves a stored file record to an absolute path inside uploads dir.
 * Prevents path traversal and handles Windows drive-letter casing & legacy paths.
 */
function resolveSafeUploadPath(fileRecord) {
  if (!fileRecord) return null;
  const uploadsDir = getUploadsDir();

  const candidate = fileRecord.filename
    ? path.join(uploadsDir, path.basename(fileRecord.filename))
    : fileRecord.filepath
      ? path.resolve(fileRecord.filepath)
      : null;

  if (!candidate) return null;

  const resolved = path.resolve(candidate);
  if (!isInsideDir(resolved, uploadsDir)) {
    return null;
  }
  return resolved;
}

function isUploadAvailable(fileRecord) {
  if (!fileRecord || (!fileRecord.filename && !fileRecord.filepath)) {
    return false;
  }
  const safePath = resolveSafeUploadPath(fileRecord);
  return Boolean(safePath && fs.existsSync(safePath));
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
  getUploadsDir,
  ensureUploadsDir,
  resolveSafeUploadPath,
  isUploadAvailable,
  removeUploadedFile,
  sanitizeDownloadFilename
};
