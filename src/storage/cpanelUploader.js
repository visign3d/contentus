import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

/**
 * File uploader for contentus_creator_app:
 * 1. Always writes a local copy in B:\Samaversum\contentus\uploads\ so previews work offline/locally.
 * 2. When cPanel credentials are configured (env or runtime settings), uploads via multipart POST:
 *      Authorization: cpanel <token-or-user:token>
 *      dir=/public_html/uploads
 *      file-1=<binary>
 *    and returns the live public URL (e.g. https://samaversum.com/uploads/<filename>).
 */
export class CpanelUploader {
  constructor(config = {}) {
    this.uploadsDir = config.uploadsDir;
    this.uploadUrl = config.cpanelUploadUrl || process.env.CPANEL_UPLOAD_URL || 'https://samaversum.com/uploads/upload.php';
    this.authToken = config.cpanelAuthToken || process.env.CPANEL_AUTH_TOKEN || '';
    this.remoteDir = config.cpanelDir || process.env.CPANEL_DIR || '/public_html/uploads/contentus';
    this.publicBaseUrl = (
      config.cpanelPublicBaseUrl ||
      process.env.CPANEL_PUBLIC_BASE_URL ||
      'https://samaversum.com/uploads/contentus'
    ).replace(/\/$/, '');
  }

  configure(partial = {}) {
    if (typeof partial.uploadUrl === 'string' && partial.uploadUrl.trim()) {
      this.uploadUrl = partial.uploadUrl.trim();
    }
    if (typeof partial.authToken === 'string') {
      this.authToken = partial.authToken.trim();
    }
    if (typeof partial.remoteDir === 'string' && partial.remoteDir.trim()) {
      this.remoteDir = partial.remoteDir.trim();
    }
    if (typeof partial.publicBaseUrl === 'string' && partial.publicBaseUrl.trim()) {
      this.publicBaseUrl = partial.publicBaseUrl.trim().replace(/\/$/, '');
    }
  }

  getStatus() {
    return {
      configured: Boolean(this.authToken),
      uploadUrl: this.uploadUrl,
      remoteDir: this.remoteDir,
      publicBaseUrl: this.publicBaseUrl,
      localUploadsDir: this.uploadsDir,
    };
  }

  /**
   * Upload a file buffer or base64 data URI.
   */
  async upload({ filename, base64Data, buffer, mimeType = 'application/octet-stream', pushToCpanel = true }) {
    const cleanBase = sanitizeFilename(filename || `upload_${Date.now()}.bin`);
    const uniqueName = `${Date.now()}_${crypto.randomBytes(3).toString('hex')}_${cleanBase}`;

    let fileBuf = buffer;
    if (!fileBuf && base64Data) {
      const stripped = String(base64Data).replace(/^data:[^;]+;base64,/, '');
      fileBuf = Buffer.from(stripped, 'base64');
    }
    if (!fileBuf || !fileBuf.length) {
      throw new Error('Empty file payload');
    }

    // 1. Save local copy
    await fs.mkdir(this.uploadsDir, { recursive: true });
    const localPath = path.join(this.uploadsDir, uniqueName);
    await fs.writeFile(localPath, fileBuf);
    const localUrl = `/uploads/${encodeURIComponent(uniqueName)}`;

    // 2. Optionally upload to cPanel (matching contentus.md spec)
    let remote = { attempted: false, ok: false, url: null, error: null };
    if (pushToCpanel && this.authToken) {
      remote.attempted = true;
      try {
        const normalizedSubdir = String(this.remoteDir || '')
          .replace(/^\/?public_html\/uploads(?:\/contentus)?\/?/i, '')
          .replace(/^\/+|\/+$/g, '');
        const form = new FormData();
        form.append('dir', this.remoteDir);
        form.append('subdir', normalizedSubdir === 'contentus' ? '' : normalizedSubdir);
        form.append('filename', uniqueName);
        form.append('file-1', new Blob([fileBuf], { type: mimeType }), uniqueName);

        const authHeader = /^(?:bearer|cpanel)\s+/i.test(this.authToken)
          ? this.authToken
          : `Bearer ${this.authToken}`;

        const res = await fetch(this.uploadUrl, {
          method: 'POST',
          headers: { Authorization: authHeader },
          body: form,
        });

        let payload = null;
        try { payload = await res.json(); } catch {}

        if (!res.ok || (payload && payload.ok === false)) {
          remote.error = payload?.error || `cPanel HTTP ${res.status}`;
        } else {
          remote.ok = true;
          remote.url = payload?.url || `${this.publicBaseUrl}/${encodeURIComponent(uniqueName)}`;
        }
      } catch (err) {
        remote.error = err.message || 'cpanel_upload_failed';
      }
    }

    return {
      filename: uniqueName,
      mimeType,
      bytes: fileBuf.length,
      localPath,
      localUrl,
      publicUrl: remote.ok ? remote.url : localUrl,
      remote,
    };
  }
}

function sanitizeFilename(name) {
  return String(name)
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+/, '')
    .slice(0, 90) || 'file.bin';
}
