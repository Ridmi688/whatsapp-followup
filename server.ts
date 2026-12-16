import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import dns from 'dns/promises';
import net from 'net';
import { createServer as createViteServer } from 'vite';

interface FirebaseConfigFile {
  apiKey?: string;
  projectId?: string;
}

interface BatchRecipientInput {
  id: string;
  name: string;
  phone: string;
  sector: string;
  message: string;
}

interface BatchSendRequestBody {
  recipients?: BatchRecipientInput[];
  imageBase64?: string;
  imageMimeType?: string;
  imageFileName?: string;
  imageUrl?: string;
  phoneNumberId?: string;
  accessToken?: string;
}

interface AuthedRequest extends Request {
  authUser?: {
    uid: string;
    email?: string;
  };
}

const PORT = 3000;
const ALLOWED_IMAGE_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_BATCH_SIZE = 500;

const firebaseConfigPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
let firebaseApiKey = '';
if (fs.existsSync(firebaseConfigPath)) {
  try {
    const parsed = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf-8')) as FirebaseConfigFile;
    firebaseApiKey = parsed.apiKey ?? '';
  } catch {
    firebaseApiKey = '';
  }
}

function isPrivateOrReservedIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const normalized = ip.toLowerCase();
    if (
      normalized === '::1' ||
      normalized === '::' ||
      normalized.startsWith('fc') ||
      normalized.startsWith('fd') ||
      normalized.startsWith('fe80') ||
      normalized.startsWith('::ffff:127.') ||
      normalized.startsWith('::ffff:10.') ||
      normalized.startsWith('::ffff:192.168.') ||
      normalized.startsWith('::ffff:169.254.')
    ) {
      return true;
    }
    return false;
  }
  return true;
}

async function validatePublicImageUrl(rawUrl: string): Promise<string> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Invalid image URL format.');
  }

  if (parsed.protocol !== 'https:') {
    throw new Error('Image URL must use HTTPS.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('Image URL cannot contain embedded credentials.');
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw new Error('Local or internal hostnames are not permitted.');
  }

  if (net.isIP(host)) {
    if (isPrivateOrReservedIp(host)) {
      throw new Error('Private or reserved IP addresses are not permitted.');
    }
    return parsed.toString();
  }

  const resolved = await dns.lookup(host, { all: true });
  if (!resolved.length) {
    throw new Error('Image URL host could not be resolved.');
  }
  for (const record of resolved) {
    if (isPrivateOrReservedIp(record.address)) {
      throw new Error('Image URL resolves to a restricted network address.');
    }
  }
  return parsed.toString();
}

async function requireFirebaseAuth(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in with Google.' });
    return;
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken || !firebaseApiKey) {
    res.status(401).json({ error: 'Invalid authentication session.' });
    return;
  }

  try {
    const verifyRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );

    if (!verifyRes.ok) {
      res.status(401).json({ error: 'Session expired. Please sign in again.' });
      return;
    }

    const data = (await verifyRes.json()) as {
      users?: Array<{ localId?: string; email?: string }>;
    };
    const user = data.users?.[0];
    if (!user?.localId) {
      res.status(401).json({ error: 'Unable to verify user identity.' });
      return;
    }

    req.authUser = { uid: user.localId, email: user.email };
    next();
  } catch {
    res.status(401).json({ error: 'Authentication verification failed.' });
  }
}

function writeNdjson(res: Response, payload: unknown): void {
  res.write(JSON.stringify(payload) + '\n');
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get(
    '/api/whatsapp/config',
    requireFirebaseAuth,
    (_req: AuthedRequest, res: Response) => {
      const envToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim() ?? '';
      const envPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() ?? '';
      const serverConfigured = Boolean(envToken && envPhoneId);
      const maskedPhoneId =
        envPhoneId.length > 4
          ? `${'•'.repeat(Math.max(0, envPhoneId.length - 4))}${envPhoneId.slice(-4)}`
          : envPhoneId;

      res.json({
        serverConfigured,
        maskedPhoneNumberId: serverConfigured ? maskedPhoneId : null,
      });
    }
  );

  app.post(
    '/api/whatsapp/send-batch',
    requireFirebaseAuth,
    async (req: AuthedRequest, res: Response) => {
      const body = (req.body ?? {}) as BatchSendRequestBody;
      const recipients = Array.isArray(body.recipients) ? body.recipients : [];

      if (recipients.length === 0) {
        res.status(400).json({ error: 'Select at least one recipient before broadcasting.' });
        return;
      }
      if (recipients.length > MAX_BATCH_SIZE) {
        res.status(400).json({
          error: `Batch size cannot exceed ${MAX_BATCH_SIZE} recipients per dispatch.`,
        });
        return;
      }

      const envToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim() ?? '';
      const envPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() ?? '';

      const activeToken = envToken || (typeof body.accessToken === 'string' ? body.accessToken.trim() : '');
      const activePhoneId =
        envPhoneId || (typeof body.phoneNumberId === 'string' ? body.phoneNumberId.trim() : '');

      if (!activeToken || !activePhoneId) {
        res.status(400).json({
          error:
            'WhatsApp Cloud API credentials are missing. Configure them in API Setup or switch to WhatsApp Web Queue mode.',
        });
        return;
      }

      if (!/^[0-9]{5,30}$/.test(activePhoneId)) {
        res.status(400).json({
          error: 'WhatsApp Phone Number ID must be a numeric ID (5 to 30 digits).',
        });
        return;
      }

      let safeImageUrl: string | null = null;
      let imageBuffer: Buffer | null = null;
      let imageMimeType: string | null = null;

      if (typeof body.imageBase64 === 'string' && body.imageBase64.trim().length > 0) {
        const mime = typeof body.imageMimeType === 'string' ? body.imageMimeType.trim() : '';
        if (!ALLOWED_IMAGE_MIME.has(mime)) {
          res.status(400).json({ error: 'Only JPEG, PNG, or WebP images are supported.' });
          return;
        }
        const rawBase64 = body.imageBase64.replace(/^data:[^;]+;base64,/, '');
        const decoded = Buffer.from(rawBase64, 'base64');
        if (decoded.length === 0 || decoded.length > MAX_IMAGE_BYTES) {
          res.status(400).json({ error: 'Image attachment must be under 5 MB.' });
          return;
        }
        imageBuffer = decoded;
        imageMimeType = mime;
      } else if (typeof body.imageUrl === 'string' && body.imageUrl.trim().length > 0) {
        try {
          safeImageUrl = await validatePublicImageUrl(body.imageUrl.trim());
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Invalid image URL.';
          res.status(400).json({ error: message });
          return;
        }
      }

      res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('X-Content-Type-Options', 'nosniff');

      let uploadedMediaId: string | null = null;

      if (imageBuffer && imageMimeType) {
        try {
          const form = new FormData();
          const ext = imageMimeType === 'image/png' ? 'png' : imageMimeType === 'image/webp' ? 'webp' : 'jpg';
          const safeFileName =
            typeof body.imageFileName === 'string' && body.imageFileName.trim()
              ? path.basename(body.imageFileName.trim()).slice(0, 80)
              : `campaign-image.${ext}`;
          const blob = new Blob([new Uint8Array(imageBuffer)], { type: imageMimeType });
          form.append('messaging_product', 'whatsapp');
          form.append('type', imageMimeType);
          form.append('file', blob, safeFileName);

          const mediaRes = await fetch(
            `https://graph.facebook.com/v21.0/${activePhoneId}/media`,
            {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${activeToken}`,
              },
              body: form,
            }
          );

          const mediaData = (await mediaRes.json()) as {
            id?: string;
            error?: { message?: string };
          };

          if (!mediaRes.ok || !mediaData.id) {
            writeNdjson(res, {
              type: 'error',
              message:
                mediaData.error?.message ??
                'Failed to upload image attachment to WhatsApp Cloud API.',
            });
            res.end();
            return;
          }

          uploadedMediaId = mediaData.id;
          writeNdjson(res, {
            type: 'media_uploaded',
            mediaId: uploadedMediaId,
          });
        } catch (err) {
          writeNdjson(res, {
            type: 'error',
            message:
              err instanceof Error
                ? err.message
                : 'Network error while uploading image to WhatsApp Cloud API.',
          });
          res.end();
          return;
        }
      }

      let sentCount = 0;
      let failedCount = 0;

      for (let i = 0; i < recipients.length; i++) {
        const item = recipients[i];
        const digitsOnly = String(item.phone ?? '').replace(/[^0-9]/g, '');
        const cleanMessage = String(item.message ?? '').trim();

        if (digitsOnly.length < 7 || digitsOnly.length > 16) {
          failedCount++;
          writeNdjson(res, {
            type: 'progress',
            contactId: item.id,
            status: 'failed',
            errorMessage: 'Invalid phone number length for WhatsApp.',
          });
          continue;
        }

        const payload = uploadedMediaId
          ? {
              messaging_product: 'whatsapp',
              recipient_type: 'individual',
              to: digitsOnly,
              type: 'image',
              image: {
                id: uploadedMediaId,
                ...(cleanMessage ? { caption: cleanMessage.slice(0, 1024) } : {}),
              },
            }
          : safeImageUrl
            ? {
                messaging_product: 'whatsapp',
                recipient_type: 'individual',
                to: digitsOnly,
                type: 'image',
                image: {
                  link: safeImageUrl,
                  ...(cleanMessage ? { caption: cleanMessage.slice(0, 1024) } : {}),
                },
              }
            : {
                messaging_product: 'whatsapp',
                recipient_type: 'individual',
                to: digitsOnly,
                type: 'text',
                text: {
                  preview_url: true,
                  body: cleanMessage.slice(0, 4096),
                },
              };

        try {
          const msgRes = await fetch(
            `https://graph.facebook.com/v21.0/${activePhoneId}/messages`,
            {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${activeToken}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify(payload),
            }
          );

          const msgJson = (await msgRes.json()) as {
            messages?: Array<{ id?: string }>;
            error?: { message?: string; code?: number };
          };

          if (msgRes.ok && msgJson.messages?.[0]?.id) {
            sentCount++;
            writeNdjson(res, {
              type: 'progress',
              contactId: item.id,
              status: 'sent',
              messageId: msgJson.messages[0].id,
            });
          } else {
            failedCount++;
            writeNdjson(res, {
              type: 'progress',
              contactId: item.id,
              status: 'failed',
              errorMessage:
                msgJson.error?.message ?? `WhatsApp API returned status ${msgRes.status}`,
            });
          }
        } catch (err) {
          failedCount++;
          writeNdjson(res, {
            type: 'progress',
            contactId: item.id,
            status: 'failed',
            errorMessage: err instanceof Error ? err.message : 'Request failed.',
          });
        }

        if (i < recipients.length - 1) {
          await sleep(120);
        }
      }

      writeNdjson(res, {
        type: 'done',
        sentCount,
        failedCount,
      });
      res.end();
    }
  );

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SheetCast server listening on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
