import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import mammoth from 'mammoth';
import { marked } from 'marked';
import multer from 'multer';
import path from 'path';
import sanitizeHtml from 'sanitize-html';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const PORT = 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const STORE_PATH = path.resolve(DATA_DIR, 'workspace.json');
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_COOKIE_NAME = 'folio_session';

const IMPORT_EXTENSIONS = new Set(['.txt', '.md', '.html', '.docx']);
const ATTACHMENT_EXTENSIONS = new Set([
  '.txt',
  '.md',
  '.html',
  '.docx',
  '.pdf',
  '.csv',
  '.png',
  '.jpg',
  '.jpeg',
]);

function ensureStorageDirs() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

function createInitialSeed() {
  const now = Date.now();
  const iso = (offsetMinutes) => new Date(now - offsetMinutes * 60_000).toISOString();

  const users = [
    {
      id: 'user_rita',
      name: 'Rita Kharel',
      email: 'ritakharel807@gmail.com',
      roleTitle: 'Product Lead',
    },
    {
      id: 'user_marcus',
      name: 'Marcus Vance',
      email: 'marcus@folio.work',
      roleTitle: 'Staff Engineer',
    },
    {
      id: 'user_elena',
      name: 'Elena Rostova',
      email: 'elena@folio.work',
      roleTitle: 'Editorial Designer',
    },
  ];

  const documents = [
    {
      id: 'doc_arch_brief',
      title: 'Q4 Document Platform Brief',
      contentHtml: sanitizeDocumentHtml(`
        <h1>Q4 Document Platform Brief</h1>
        <p>This specification outlines the core milestones for our collaborative writing workspace, focusing on <strong>reliable formatting</strong>, <em>fast file imports</em>, and <u>transparent document sharing</u>.</p>
        <h2>Core Objectives</h2>
        <ul>
          <li>Support clean rich-text authoring with semantic headings, inline emphasis, and structured lists.</li>
          <li>Allow teammates to import <strong>.txt</strong>, <strong>.md</strong>, <strong>.html</strong>, and <strong>.docx</strong> drafts directly into editable pages.</li>
          <li>Maintain clear ownership boundaries between personal drafts and shared team documents.</li>
        </ul>
        <h2>Launch Checklist</h2>
        <ol>
          <li>Finalize server-side HTML sanitization and persistent storage.</li>
          <li>Validate owner vs. collaborator permission enforcement across refresh.</li>
          <li>Review accessibility and keyboard shortcuts across desktop and mobile viewports.</li>
        </ol>
        <blockquote>Good tools stay out of the writer's way while keeping team handoffs effortless.</blockquote>
      `),
      ownerId: 'user_rita',
      shares: [
        { userId: 'user_marcus', permission: 'editor', addedAt: iso(180) },
        { userId: 'user_elena', permission: 'viewer', addedAt: iso(120) },
      ],
      attachments: [],
      createdAt: iso(640),
      updatedAt: iso(18),
      lastEditedById: 'user_rita',
    },
    {
      id: 'doc_research_notes',
      title: 'Customer Research Synthesis',
      contentHtml: sanitizeDocumentHtml(`
        <h1>Customer Research Synthesis</h1>
        <p>Notes compiled from 12 engineering and editorial teams evaluating lightweight document workflows.</p>
        <h2>Key Findings</h2>
        <ul>
          <li><strong>Import friction</strong> is the primary reason teams abandon new writing tools—existing <em>Markdown</em> and <em>Word</em> drafts must open cleanly.</li>
          <li>Writers strongly prefer clear distinction between <u>Owned</u> documents and <u>Shared with me</u> files.</li>
        </ul>
      `),
      ownerId: 'user_rita',
      shares: [],
      attachments: [],
      createdAt: iso(1440),
      updatedAt: iso(210),
      lastEditedById: 'user_rita',
    },
    {
      id: 'doc_api_runbook',
      title: 'API Migration Runbook',
      contentHtml: sanitizeDocumentHtml(`
        <h1>API Migration Runbook</h1>
        <p>Operational checklist maintained by <strong>Marcus Vance</strong> with edit access granted to Rita for product sign-off.</p>
        <h2>Pre-Deployment Verification</h2>
        <ol>
          <li>Confirm disk persistence path and backup snapshots are mounted.</li>
          <li>Verify file upload size limits (5 MB maximum) and MIME sanitization.</li>
          <li>Run smoke tests for document creation, renaming, and role-based sharing.</li>
        </ol>
      `),
      ownerId: 'user_marcus',
      shares: [{ userId: 'user_rita', permission: 'editor', addedAt: iso(95) }],
      attachments: [],
      createdAt: iso(960),
      updatedAt: iso(42),
      lastEditedById: 'user_marcus',
    },
    {
      id: 'doc_typography_guide',
      title: 'Editorial Typography System',
      contentHtml: sanitizeDocumentHtml(`
        <h1>Editorial Typography System</h1>
        <p>Design reference shared in <em>read-only viewer mode</em> so stakeholders can review type hierarchy without accidental edits.</p>
        <h2>Type Scale</h2>
        <ul>
          <li><strong>Heading 1</strong> — 30px Bold, tight tracking for primary document titles.</li>
          <li><strong>Heading 2</strong> — 22px SemiBold for major section breaks.</li>
          <li><strong>Body Prose</strong> — 16px Regular with 1.7 line-height for sustained reading comfort.</li>
        </ul>
      `),
      ownerId: 'user_elena',
      shares: [{ userId: 'user_rita', permission: 'viewer', addedAt: iso(300) }],
      attachments: [],
      createdAt: iso(2200),
      updatedAt: iso(300),
      lastEditedById: 'user_elena',
    },
  ];

  return { users, documents };
}

function readStore() {
  ensureStorageDirs();
  if (!fs.existsSync(STORE_PATH)) {
    const seed = createInitialSeed();
    writeStore(seed);
    return seed;
  }
  const raw = fs.readFileSync(STORE_PATH, 'utf8');
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed.users) || !Array.isArray(parsed.documents)) {
    const seed = createInitialSeed();
    writeStore(seed);
    return seed;
  }
  return parsed;
}

function writeStore(store) {
  ensureStorageDirs();
  const tempPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tempPath, STORE_PATH);
}

function sanitizeDocumentHtml(html) {
  return sanitizeHtml(html, {
    allowedTags: [
      'h1',
      'h2',
      'h3',
      'p',
      'br',
      'b',
      'strong',
      'i',
      'em',
      'u',
      's',
      'ul',
      'ol',
      'li',
      'blockquote',
      'hr',
      'code',
      'pre',
      'div',
      'span',
    ],
    allowedAttributes: {},
    disallowedTagsMode: 'discard',
  });
}

function escapeHtml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function plainTextToHtml(text) {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (!normalized) return '<p></p>';
  const blocks = normalized.split(/\n{2,}/);
  return blocks
    .map((block) => `<p>${escapeHtml(block).replace(/\n/g, '<br />')}</p>`)
    .join('');
}

function signSessionToken(userId) {
  const payload = Buffer.from(JSON.stringify({ userId, iat: Date.now() }), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token) {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return typeof parsed.userId === 'string' ? parsed.userId : null;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader) {
  if (!cookieHeader) return {};
  const result = {};
  for (const part of cookieHeader.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = part.slice(0, eqIndex).trim();
    const val = decodeURIComponent(part.slice(eqIndex + 1).trim());
    result[key] = val;
  }
  return result;
}

function setSessionCookie(req, res, userId) {
  const token = signSessionToken(userId);
  const isHttps = req.secure || req.get('x-forwarded-proto') === 'https';
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'Max-Age=2592000',
  ];
  if (isHttps) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
  return token;
}

function getAuthenticatedUser(req, store) {
  const authHeader = req.get('authorization');
  let token = null;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  }
  if (!token) {
    const cookies = parseCookies(req.headers.cookie);
    token = cookies[SESSION_COOKIE_NAME] || null;
  }
  if (!token) return null;
  const userId = verifySessionToken(token);
  if (!userId) return null;
  return store.users.find((u) => u.id === userId) || null;
}

function getUserRoleForDocument(doc, userId) {
  if (doc.ownerId === userId) return 'owner';
  const share = doc.shares.find((s) => s.userId === userId);
  return share ? share.permission : null;
}

function formatDocumentForUser(doc, currentUserId, users) {
  const userMap = new Map(users.map((u) => [u.id, u]));
  const owner = userMap.get(doc.ownerId) || {
    id: doc.ownerId,
    name: 'Unknown User',
    email: '',
    roleTitle: 'Member',
  };
  const lastEditedBy = userMap.get(doc.lastEditedById) || owner;
  const myRole = getUserRoleForDocument(doc, currentUserId);

  return {
    id: doc.id,
    title: doc.title,
    contentHtml: doc.contentHtml,
    ownerId: doc.ownerId,
    owner,
    myRole,
    isOwner: doc.ownerId === currentUserId,
    shares: doc.shares
      .map((s) => {
        const user = userMap.get(s.userId);
        if (!user) return null;
        return {
          userId: s.userId,
          permission: s.permission,
          addedAt: s.addedAt,
          user,
        };
      })
      .filter(Boolean),
    attachments: doc.attachments.map((att) => ({
      id: att.id,
      originalName: att.originalName,
      mimeType: att.mimeType,
      sizeBytes: att.sizeBytes,
      uploadedAt: att.uploadedAt,
      uploadedBy: userMap.get(att.uploadedById) || owner,
    })),
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    lastEditedBy,
  };
}

function verifyMutatingHeader(req, res, next) {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    if (req.get('X-Requested-With') !== 'FolioWorkspace') {
      res.status(403).json({ error: 'Missing required workspace request header.' });
      return;
    }
  }
  next();
}

async function parseImportedFileToHtml(buffer, originalName) {
  const ext = path.extname(originalName).toLowerCase();
  if (!IMPORT_EXTENSIONS.has(ext)) {
    throw new Error(
      `Unsupported import format "${ext || 'unknown'}". Supported types: .txt, .md, .html, .docx`
    );
  }

  const baseTitle = path.basename(originalName, ext).trim() || 'Imported Document';
  let rawHtml = '';

  if (ext === '.txt') {
    rawHtml = plainTextToHtml(buffer.toString('utf8'));
  } else if (ext === '.md') {
    const markdownText = buffer.toString('utf8');
    rawHtml = await marked.parse(markdownText, { async: true });
  } else if (ext === '.html') {
    rawHtml = buffer.toString('utf8');
  } else if (ext === '.docx') {
    const result = await mammoth.convertToHtml({ buffer });
    rawHtml = result.value || '<p></p>';
  }

  const sanitized = sanitizeDocumentHtml(rawHtml);
  return {
    html: sanitized.trim() ? sanitized : '<p></p>',
    suggestedTitle: baseTitle.slice(0, 120),
  };
}

async function startServer() {
  ensureStorageDirs();
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_UPLOAD_BYTES },
  });

  app.use('/api', verifyMutatingHeader);

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/auth/session', (req, res) => {
    const store = readStore();
    let user = getAuthenticatedUser(req, store);
    let token;
    if (!user) {
      user = store.users[0];
      token = setSessionCookie(req, res, user.id);
    } else {
      token = signSessionToken(user.id);
    }
    res.json({
      currentUser: user,
      users: store.users,
      token,
    });
  });

  app.post('/api/auth/switch', (req, res) => {
    const store = readStore();
    const { userId, name, email } = req.body || {};

    let targetUser;

    if (typeof userId === 'string' && userId.trim()) {
      targetUser = store.users.find((u) => u.id === userId.trim());
      if (!targetUser) {
        res.status(404).json({ error: 'Selected user account was not found.' });
        return;
      }
    } else if (typeof email === 'string' && email.trim()) {
      const normalizedEmail = email.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      targetUser = store.users.find((u) => u.email.toLowerCase() === normalizedEmail);
      if (!targetUser) {
        const cleanName =
          typeof name === 'string' && name.trim()
            ? name.trim().slice(0, 60)
            : normalizedEmail.split('@')[0];
        targetUser = {
          id: `user_${crypto.randomUUID().slice(0, 8)}`,
          name: cleanName,
          email: normalizedEmail,
          roleTitle: 'Collaborator',
        };
        store.users.push(targetUser);
        writeStore(store);
      }
    } else {
      res.status(400).json({ error: 'Provide either a userId or email to sign in.' });
      return;
    }

    const token = setSessionCookie(req, res, targetUser.id);
    res.json({
      currentUser: targetUser,
      users: store.users,
      token,
    });
  });

  app.get('/api/documents', (req, res) => {
    const store = readStore();
    const user = getAuthenticatedUser(req, store);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const visibleDocs = store.documents
      .filter((doc) => getUserRoleForDocument(doc, user.id) !== null)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .map((doc) => formatDocumentForUser(doc, user.id, store.users));

    res.json({ documents: visibleDocs });
  });

  app.post('/api/documents', (req, res) => {
    const store = readStore();
    const user = getAuthenticatedUser(req, store);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const { title, contentHtml } = req.body || {};
    const cleanTitle =
      typeof title === 'string' && title.trim() ? title.trim().slice(0, 120) : 'Untitled Document';
    const cleanHtml =
      typeof contentHtml === 'string' && contentHtml.trim()
        ? sanitizeDocumentHtml(contentHtml)
        : '<p></p>';

    const now = new Date().toISOString();
    const newDoc = {
      id: `doc_${crypto.randomUUID().slice(0, 10)}`,
      title: cleanTitle,
      contentHtml: cleanHtml,
      ownerId: user.id,
      shares: [],
      attachments: [],
      createdAt: now,
      updatedAt: now,
      lastEditedById: user.id,
    };

    store.documents.unshift(newDoc);
    writeStore(store);

    res.status(201).json({
      document: formatDocumentForUser(newDoc, user.id, store.users),
    });
  });

  app.post('/api/documents/import', upload.single('file'), async (req, res) => {
    const store = readStore();
    const user = getAuthenticatedUser(req, store);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    if (!req.file) {
      res.status(400).json({ error: 'Please select a file to import (.txt, .md, .html, or .docx).' });
      return;
    }

    const mode = req.body.mode === 'append' ? 'append' : 'new';
    const targetDocId = typeof req.body.targetDocId === 'string' ? req.body.targetDocId : '';
    const customTitle = typeof req.body.title === 'string' ? req.body.title.trim() : '';

    try {
      const { html, suggestedTitle } = await parseImportedFileToHtml(
        req.file.buffer,
        req.file.originalname
      );
      const now = new Date().toISOString();

      if (mode === 'append' && targetDocId) {
        const doc = store.documents.find((d) => d.id === targetDocId);
        if (!doc) {
          res.status(404).json({ error: 'Target document not found.' });
          return;
        }
        const role = getUserRoleForDocument(doc, user.id);
        if (role !== 'owner' && role !== 'editor') {
          res.status(403).json({ error: 'You do not have edit access to this document.' });
          return;
        }

        const existingClean = doc.contentHtml.trim() === '<p></p>' ? '' : doc.contentHtml;
        doc.contentHtml = sanitizeDocumentHtml(`${existingClean}${html}`);
        doc.updatedAt = now;
        doc.lastEditedById = user.id;
        writeStore(store);

        res.json({
          document: formatDocumentForUser(doc, user.id, store.users),
        });
        return;
      }

      const newDoc = {
        id: `doc_${crypto.randomUUID().slice(0, 10)}`,
        title: (customTitle || suggestedTitle).slice(0, 120),
        contentHtml: html,
        ownerId: user.id,
        shares: [],
        attachments: [],
        createdAt: now,
        updatedAt: now,
        lastEditedById: user.id,
      };

      store.documents.unshift(newDoc);
      writeStore(store);

      res.status(201).json({
        document: formatDocumentForUser(newDoc, user.id, store.users),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to parse uploaded file.';
      res.status(400).json({ error: message });
    }
  });

  app.patch('/api/documents/:id', (req, res) => {
    const store = readStore();
    const user = getAuthenticatedUser(req, store);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const doc = store.documents.find((d) => d.id === req.params.id);
    if (!doc) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }

    const role = getUserRoleForDocument(doc, user.id);
    if (role !== 'owner' && role !== 'editor') {
      res.status(403).json({ error: 'You only have view access to this document.' });
      return;
    }

    const { title, contentHtml } = req.body || {};

    if (typeof title === 'string') {
      const trimmed = title.trim();
      doc.title = trimmed ? trimmed.slice(0, 120) : 'Untitled Document';
    }

    if (typeof contentHtml === 'string') {
      doc.contentHtml = sanitizeDocumentHtml(contentHtml) || '<p></p>';
    }

    doc.updatedAt = new Date().toISOString();
    doc.lastEditedById = user.id;
    writeStore(store);

    res.json({
      document: formatDocumentForUser(doc, user.id, store.users),
    });
  });

  app.delete('/api/documents/:id', (req, res) => {
    const store = readStore();
    const user = getAuthenticatedUser(req, store);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const index = store.documents.findIndex((d) => d.id === req.params.id);
    if (index === -1) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }

    const doc = store.documents[index];
    if (doc.ownerId !== user.id) {
      res.status(403).json({ error: 'Only the document owner can delete this document.' });
      return;
    }

    for (const att of doc.attachments) {
      const targetPath = path.resolve(UPLOADS_DIR, path.basename(att.storedName));
      if (targetPath.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(targetPath)) {
        fs.unlinkSync(targetPath);
      }
    }

    store.documents.splice(index, 1);
    writeStore(store);
    res.json({ deletedId: doc.id });
  });

  app.put('/api/documents/:id/shares', (req, res) => {
    const store = readStore();
    const user = getAuthenticatedUser(req, store);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const doc = store.documents.find((d) => d.id === req.params.id);
    if (!doc) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }

    if (doc.ownerId !== user.id) {
      res.status(403).json({ error: 'Only the document owner can manage sharing.' });
      return;
    }

    const { action, email, userId, permission } = req.body || {};

    if (action === 'revoke') {
      if (typeof userId !== 'string') {
        res.status(400).json({ error: 'User ID is required to revoke access.' });
        return;
      }
      doc.shares = doc.shares.filter((s) => s.userId !== userId);
      doc.updatedAt = new Date().toISOString();
      writeStore(store);
      res.json({ document: formatDocumentForUser(doc, user.id, store.users), users: store.users });
      return;
    }

    const perm = permission === 'viewer' ? 'viewer' : 'editor';
    let recipient;

    if (typeof userId === 'string' && userId.trim()) {
      recipient = store.users.find((u) => u.id === userId.trim());
    } else if (typeof email === 'string' && email.trim()) {
      const normalizedEmail = email.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        res.status(400).json({ error: 'Please provide a valid collaborator email address.' });
        return;
      }
      recipient = store.users.find((u) => u.email.toLowerCase() === normalizedEmail);
      if (!recipient) {
        recipient = {
          id: `user_${crypto.randomUUID().slice(0, 8)}`,
          name: normalizedEmail.split('@')[0],
          email: normalizedEmail,
          roleTitle: 'Collaborator',
        };
        store.users.push(recipient);
      }
    }

    if (!recipient) {
      res.status(400).json({ error: 'Select a teammate or enter an email address.' });
      return;
    }

    if (recipient.id === doc.ownerId) {
      res.status(400).json({ error: 'The document owner already has full access.' });
      return;
    }

    const existing = doc.shares.find((s) => s.userId === recipient.id);
    if (existing) {
      existing.permission = perm;
    } else {
      doc.shares.push({
        userId: recipient.id,
        permission: perm,
        addedAt: new Date().toISOString(),
      });
    }

    doc.updatedAt = new Date().toISOString();
    writeStore(store);

    res.json({
      document: formatDocumentForUser(doc, user.id, store.users),
      users: store.users,
    });
  });

  app.post('/api/documents/:id/attachments', upload.single('file'), (req, res) => {
    const store = readStore();
    const user = getAuthenticatedUser(req, store);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const doc = store.documents.find((d) => d.id === req.params.id);
    if (!doc) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }

    const role = getUserRoleForDocument(doc, user.id);
    if (role !== 'owner' && role !== 'editor') {
      res.status(403).json({ error: 'Only owners and editors can upload attachments.' });
      return;
    }

    if (!req.file) {
      res.status(400).json({ error: 'Please choose a file to attach.' });
      return;
    }

    const ext = path.extname(req.file.originalname).toLowerCase();
    if (!ATTACHMENT_EXTENSIONS.has(ext)) {
      res.status(400).json({
        error: `Unsupported attachment type "${ext || 'unknown'}". Allowed: .txt, .md, .html, .docx, .pdf, .csv, .png, .jpg`,
      });
      return;
    }

    const storedName = `${crypto.randomUUID()}${ext}`;
    const targetPath = path.resolve(UPLOADS_DIR, storedName);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload path.' });
      return;
    }

    fs.writeFileSync(targetPath, req.file.buffer);

    const attachment = {
      id: `att_${crypto.randomUUID().slice(0, 10)}`,
      originalName: path.basename(req.file.originalname).slice(0, 120),
      storedName,
      mimeType: req.file.mimetype || 'application/octet-stream',
      sizeBytes: req.file.size,
      uploadedById: user.id,
      uploadedAt: new Date().toISOString(),
    };

    doc.attachments.push(attachment);
    doc.updatedAt = new Date().toISOString();
    doc.lastEditedById = user.id;
    writeStore(store);

    res.status(201).json({
      document: formatDocumentForUser(doc, user.id, store.users),
    });
  });

  app.get('/api/documents/:id/attachments/:attachmentId', (req, res) => {
    const store = readStore();
    const user = getAuthenticatedUser(req, store);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const doc = store.documents.find((d) => d.id === req.params.id);
    if (!doc) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }

    if (!getUserRoleForDocument(doc, user.id)) {
      res.status(403).json({ error: 'You do not have access to this document.' });
      return;
    }

    const attachment = doc.attachments.find((a) => a.id === req.params.attachmentId);
    if (!attachment) {
      res.status(404).json({ error: 'Attachment not found.' });
      return;
    }

    const filePath = path.resolve(UPLOADS_DIR, path.basename(attachment.storedName));
    if (!filePath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(filePath)) {
      res.status(404).json({ error: 'Attachment file is missing from storage.' });
      return;
    }

    const safeFilename = attachment.originalName.replace(/[^\w.\- ()]/g, '_');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);
    res.setHeader('Content-Type', attachment.mimeType || 'application/octet-stream');
    res.sendFile(filePath);
  });

  app.delete('/api/documents/:id/attachments/:attachmentId', (req, res) => {
    const store = readStore();
    const user = getAuthenticatedUser(req, store);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const doc = store.documents.find((d) => d.id === req.params.id);
    if (!doc) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }

    const role = getUserRoleForDocument(doc, user.id);
    if (role !== 'owner' && role !== 'editor') {
      res.status(403).json({ error: 'Only owners and editors can remove attachments.' });
      return;
    }

    const idx = doc.attachments.findIndex((a) => a.id === req.params.attachmentId);
    if (idx === -1) {
      res.status(404).json({ error: 'Attachment not found.' });
      return;
    }

    const [removed] = doc.attachments.splice(idx, 1);
    const filePath = path.resolve(UPLOADS_DIR, path.basename(removed.storedName));
    if (filePath.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    doc.updatedAt = new Date().toISOString();
    doc.lastEditedById = user.id;
    writeStore(store);

    res.json({
      document: formatDocumentForUser(doc, user.id, store.users),
    });
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  app.use((err, _req, res, _next) => {
    if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
      res.status(400).json({ error: 'File exceeds the 5 MB upload limit.' });
      return;
    }
    const message = err instanceof Error ? err.message : 'Unexpected server error.';
    res.status(500).json({ error: message });
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Folio Docs running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
