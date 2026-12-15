import DOMPurify from 'dompurify';
import {
  Bold,
  Check,
  ChevronDown,
  Download,
  FilePlus2,
  FileText,
  FileUp,
  Italic,
  List,
  ListOrdered,
  Lock,
  Menu,
  Paperclip,
  Plus,
  Quote,
  RemoveFormatting,
  Search,
  Share2,
  Trash2,
  Underline,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { marked } from 'marked';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

const ALLOWED_HTML_TAGS = [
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
];

const LOCAL_STORE_KEY = 'folio_docs_workspace_v1';
const LOCAL_USER_KEY = 'folio_docs_active_user_v1';
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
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

function sanitizeClientHtml(html) {
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ALLOWED_HTML_TAGS,
    ALLOWED_ATTR: [],
  });
}

function escapeClientHtml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function plainTextToClientHtml(text) {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (!normalized) return '<p></p>';
  return normalized
    .split(/\n{2,}/)
    .map((block) => `<p>${escapeClientHtml(block).replace(/\n/g, '<br />')}</p>`)
    .join('');
}

function createLocalSeedStore() {
  const now = Date.now();
  const iso = (offsetMinutes) => new Date(now - offsetMinutes * 60_000).toISOString();

  return {
    users: [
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
    ],
    documents: [
      {
        id: 'doc_arch_brief',
        title: 'Q4 Document Platform Brief',
        contentHtml: sanitizeClientHtml(`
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
            <li>Finalize HTML sanitization and persistent workspace storage.</li>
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
        contentHtml: sanitizeClientHtml(`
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
        contentHtml: sanitizeClientHtml(`
          <h1>API Migration Runbook</h1>
          <p>Operational checklist maintained by <strong>Marcus Vance</strong> with edit access granted to Rita for product sign-off.</p>
          <h2>Pre-Deployment Verification</h2>
          <ol>
            <li>Confirm persistence storage and backup snapshots are mounted.</li>
            <li>Verify file upload size limits (5 MB maximum) and sanitization.</li>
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
        contentHtml: sanitizeClientHtml(`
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
    ],
  };
}

function readLocalStore() {
  try {
    const raw = localStorage.getItem(LOCAL_STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.users) && Array.isArray(parsed.documents)) {
        return parsed;
      }
    }
  } catch {
    // fallback to seed
  }
  const seed = createLocalSeedStore();
  writeLocalStore(seed);
  return seed;
}

function writeLocalStore(store) {
  localStorage.setItem(LOCAL_STORE_KEY, JSON.stringify(store));
}

function getLocalActiveUser(store) {
  try {
    const savedId = localStorage.getItem(LOCAL_USER_KEY);
    if (savedId) {
      const found = store.users.find((u) => u.id === savedId);
      if (found) return found;
    }
  } catch {
    // ignore
  }
  const first = store.users[0];
  try {
    localStorage.setItem(LOCAL_USER_KEY, first.id);
  } catch {
    // ignore
  }
  return first;
}

function getLocalUserRole(doc, userId) {
  if (doc.ownerId === userId) return 'owner';
  const share = doc.shares.find((s) => s.userId === userId);
  return share ? share.permission : null;
}

function formatLocalDoc(doc, currentUserId, users) {
  const userMap = new Map(users.map((u) => [u.id, u]));
  const owner = userMap.get(doc.ownerId) || {
    id: doc.ownerId,
    name: 'Unknown User',
    email: '',
    roleTitle: 'Member',
  };
  const lastEditedBy = userMap.get(doc.lastEditedById) || owner;
  const myRole = getLocalUserRole(doc, currentUserId);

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
      dataUrl: att.dataUrl,
    })),
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    lastEditedBy,
  };
}

async function parseFileClientSide(file) {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('File exceeds the 5 MB upload limit.');
  }
  const dotIdx = file.name.lastIndexOf('.');
  const ext = dotIdx >= 0 ? file.name.slice(dotIdx).toLowerCase() : '';
  if (!IMPORT_EXTENSIONS.has(ext)) {
    throw new Error(
      `Unsupported import format "${ext || 'unknown'}". Supported types: .txt, .md, .html, .docx`
    );
  }

  const baseTitle = (dotIdx >= 0 ? file.name.slice(0, dotIdx) : file.name).trim() || 'Imported Document';
  let rawHtml = '';

  if (ext === '.txt') {
    rawHtml = plainTextToClientHtml(await file.text());
  } else if (ext === '.md') {
    rawHtml = await marked.parse(await file.text(), { async: true });
  } else if (ext === '.html') {
    rawHtml = await file.text();
  } else if (ext === '.docx') {
    const mammothMod = await import('mammoth/mammoth.browser.min.js');
    const mammoth = mammothMod.default || mammothMod;
    const arrayBuffer = await file.arrayBuffer();
    const result = await mammoth.convertToHtml({ arrayBuffer });
    rawHtml = result.value || '<p></p>';
  }

  const sanitized = sanitizeClientHtml(rawHtml);
  return {
    html: sanitized.trim() ? sanitized : '<p></p>',
    suggestedTitle: baseTitle.slice(0, 120),
  };
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(file);
  });
}

function stripHtmlToText(html) {
  if (typeof document === 'undefined') return '';
  const el = document.createElement('div');
  el.innerHTML = sanitizeClientHtml(html);
  return (el.textContent || el.innerText || '').trim();
}

function getWordAndCharCount(html) {
  const text = stripHtmlToText(html);
  if (!text) return { words: 0, chars: 0 };
  const words = text.split(/\s+/).filter(Boolean).length;
  return { words, chars: text.length };
}

function formatRelativeTime(isoDate) {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(isoDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getInitials(name) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

export default function App() {
  const [users, setUsers] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [authToken, setAuthToken] = useState(null);
  const [useLocalFallback, setUseLocalFallback] = useState(false);
  const [documents, setDocuments] = useState([]);
  const [selectedDocId, setSelectedDocId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState(null);

  const [filter, setFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [draftTitle, setDraftTitle] = useState('');
  const [draftHtml, setDraftHtml] = useState('<p></p>');
  const [saveState, setSaveState] = useState('saved');
  const [proseFont, setProseFont] = useState(() => {
    try {
      return localStorage.getItem('folio_prose_font') === 'serif' ? 'serif' : 'sans';
    } catch {
      return 'sans';
    }
  });

  const [formatting, setFormatting] = useState({
    bold: false,
    italic: false,
    underline: false,
    unorderedList: false,
    orderedList: false,
    blockTag: 'p',
  });

  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [importModalMode, setImportModalMode] = useState(null);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const [shareEmailInput, setShareEmailInput] = useState('');
  const [sharePermissionInput, setSharePermissionInput] = useState('editor');
  const [shareSubmitting, setShareSubmitting] = useState(false);

  const [customLoginName, setCustomLoginName] = useState('');
  const [customLoginEmail, setCustomLoginEmail] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [importTitleInput, setImportTitleInput] = useState('');
  const [importFile, setImportFile] = useState(null);
  const [importSubmitting, setImportSubmitting] = useState(false);
  const [attachmentUploading, setAttachmentUploading] = useState(false);

  const editorRef = useRef(null);
  const autoSaveTimerRef = useRef(null);
  const loadedDocVersionRef = useRef('');
  const attachmentInputRef = useRef(null);
  const importInputRef = useRef(null);

  const selectedDoc = useMemo(
    () => documents.find((d) => d.id === selectedDocId) || null,
    [documents, selectedDocId]
  );

  const canEdit = selectedDoc ? selectedDoc.myRole === 'owner' || selectedDoc.myRole === 'editor' : false;

  const isJsonResponse = (res) => {
    const contentType = res.headers.get('content-type') || '';
    return contentType.includes('application/json');
  };

  const apiFetch = useCallback(
    async (url, options = {}) => {
      const headers = new Headers(options.headers || {});
      headers.set('X-Requested-With', 'FolioWorkspace');
      if (authToken) {
        headers.set('Authorization', `Bearer ${authToken}`);
      }
      if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }

      const res = await fetch(url, {
        ...options,
        headers,
        credentials: 'include',
      });

      if (!res.ok) {
        let errMessage = `Request failed (${res.status})`;
        if (isJsonResponse(res)) {
          try {
            const data = await res.json();
            if (data?.error) errMessage = data.error;
          } catch {
            // keep fallback message
          }
        }
        const error = new Error(errMessage);
        error.status = res.status;
        error.isJson = isJsonResponse(res);
        throw error;
      }

      return res;
    },
    [authToken]
  );

  const loadLocalDocuments = useCallback((preferredDocId) => {
    const store = readLocalStore();
    const activeUser = getLocalActiveUser(store);
    const visibleDocs = store.documents
      .filter((doc) => getLocalUserRole(doc, activeUser.id) !== null)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .map((doc) => formatLocalDoc(doc, activeUser.id, store.users));

    setCurrentUser(activeUser);
    setUsers(store.users);
    setDocuments(visibleDocs);
    setSelectedDocId((prevId) => {
      if (preferredDocId && visibleDocs.some((d) => d.id === preferredDocId)) return preferredDocId;
      if (prevId && visibleDocs.some((d) => d.id === prevId)) return prevId;
      return visibleDocs[0]?.id || null;
    });
  }, []);

  const loadDocuments = useCallback(
    async (tokenOverride, preferredDocId) => {
      if (useLocalFallback) {
        loadLocalDocuments(preferredDocId);
        return;
      }
      const headers = new Headers();
      const activeToken = tokenOverride !== undefined ? tokenOverride : authToken;
      if (activeToken) headers.set('Authorization', `Bearer ${activeToken}`);

      const res = await fetch('/api/documents', {
        headers,
        credentials: 'include',
      });
      if (!res.ok || !isJsonResponse(res)) {
        throw new Error('Failed to load workspace documents.');
      }
      const data = await res.json();
      setDocuments(data.documents);

      setSelectedDocId((prevId) => {
        if (preferredDocId && data.documents.some((d) => d.id === preferredDocId)) {
          return preferredDocId;
        }
        if (prevId && data.documents.some((d) => d.id === prevId)) {
          return prevId;
        }
        return data.documents[0]?.id || null;
      });
    },
    [authToken, useLocalFallback, loadLocalDocuments]
  );

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        setLoading(true);
        const res = await fetch('/api/auth/session', { credentials: 'include' });
        if (res.ok && isJsonResponse(res)) {
          const data = await res.json();
          if (!active) return;
          setUseLocalFallback(false);
          setCurrentUser(data.currentUser);
          setUsers(data.users);
          setAuthToken(data.token || null);
          await loadDocuments(data.token || null);
        } else {
          if (!active) return;
          setUseLocalFallback(true);
          loadLocalDocuments();
        }
      } catch {
        if (!active) return;
        setUseLocalFallback(true);
        loadLocalDocuments();
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!selectedDoc) {
      setDraftTitle('');
      setDraftHtml('<p></p>');
      loadedDocVersionRef.current = '';
      if (editorRef.current) editorRef.current.innerHTML = '';
      return;
    }

    const versionKey = `${selectedDoc.id}:${selectedDoc.updatedAt}`;
    if (loadedDocVersionRef.current !== versionKey) {
      loadedDocVersionRef.current = versionKey;
      setDraftTitle(selectedDoc.title);
      const cleanHtml = sanitizeClientHtml(selectedDoc.contentHtml || '<p></p>');
      setDraftHtml(cleanHtml);
      setSaveState('saved');
      setConfirmDeleteOpen(false);
      if (editorRef.current && editorRef.current.innerHTML !== cleanHtml) {
        editorRef.current.innerHTML = cleanHtml;
      }
    }
  }, [selectedDoc]);

  const updateToolbarState = useCallback(() => {
    if (!editorRef.current) return;
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return;
    if (!editorRef.current.contains(selection.anchorNode)) return;

    const rawBlock = (document.queryCommandValue('formatBlock') || 'p')
      .toLowerCase()
      .replace(/[<>]/g, '');
    const blockTag =
      rawBlock === 'h1' || rawBlock === 'h2' || rawBlock === 'h3' || rawBlock === 'blockquote'
        ? rawBlock
        : 'p';

    setFormatting({
      bold: document.queryCommandState('bold'),
      italic: document.queryCommandState('italic'),
      underline: document.queryCommandState('underline'),
      unorderedList: document.queryCommandState('insertUnorderedList'),
      orderedList: document.queryCommandState('insertOrderedList'),
      blockTag,
    });
  }, []);

  useEffect(() => {
    const handler = () => updateToolbarState();
    document.addEventListener('selectionchange', handler);
    return () => document.removeEventListener('selectionchange', handler);
  }, [updateToolbarState]);

  const persistDocument = useCallback(
    async (docId, nextTitle, nextHtml) => {
      const sanitizedHtml = sanitizeClientHtml(nextHtml || '<p></p>');
      setSaveState('saving');
      try {
        if (useLocalFallback) {
          const store = readLocalStore();
          const user = getLocalActiveUser(store);
          const doc = store.documents.find((d) => d.id === docId);
          if (!doc) throw new Error('Document not found.');
          const role = getLocalUserRole(doc, user.id);
          if (role !== 'owner' && role !== 'editor') {
            throw new Error('You only have view access to this document.');
          }
          doc.title = nextTitle.trim() ? nextTitle.trim().slice(0, 120) : 'Untitled Document';
          doc.contentHtml = sanitizedHtml || '<p></p>';
          doc.updatedAt = new Date().toISOString();
          doc.lastEditedById = user.id;
          writeLocalStore(store);
          const formatted = formatLocalDoc(doc, user.id, store.users);
          loadedDocVersionRef.current = `${formatted.id}:${formatted.updatedAt}`;
          setDocuments((prev) =>
            prev
              .map((d) => (d.id === formatted.id ? formatted : d))
              .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
          );
          setSaveState('saved');
          setErrorBanner(null);
          return;
        }

        const res = await apiFetch(`/api/documents/${docId}`, {
          method: 'PATCH',
          body: JSON.stringify({
            title: nextTitle.trim() || 'Untitled Document',
            contentHtml: sanitizedHtml,
          }),
        });
        const data = await res.json();
        loadedDocVersionRef.current = `${data.document.id}:${data.document.updatedAt}`;
        setDocuments((prev) =>
          prev
            .map((d) => (d.id === data.document.id ? data.document : d))
            .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
        );
        setSaveState('saved');
        setErrorBanner(null);
      } catch (err) {
        setSaveState('error');
        setErrorBanner(err instanceof Error ? err.message : 'Failed to save changes.');
      }
    },
    [apiFetch, useLocalFallback]
  );

  const scheduleAutoSave = useCallback(
    (docId, nextTitle, nextHtml) => {
      if (autoSaveTimerRef.current) {
        window.clearTimeout(autoSaveTimerRef.current);
      }
      setSaveState('dirty');
      autoSaveTimerRef.current = window.setTimeout(() => {
        void persistDocument(docId, nextTitle, nextHtml);
      }, 900);
    },
    [persistDocument]
  );

  useEffect(() => {
    return () => {
      if (autoSaveTimerRef.current) {
        window.clearTimeout(autoSaveTimerRef.current);
      }
    };
  }, []);

  const handleManualSave = useCallback(() => {
    if (!selectedDoc || !canEdit) return;
    if (autoSaveTimerRef.current) {
      window.clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    const currentHtml = editorRef.current ? editorRef.current.innerHTML : draftHtml;
    void persistDocument(selectedDoc.id, draftTitle, currentHtml);
  }, [selectedDoc, canEdit, draftTitle, draftHtml, persistDocument]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleManualSave();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleManualSave]);

  const handleSelectDocument = useCallback(
    async (docId) => {
      if (selectedDoc && canEdit && saveState === 'dirty') {
        if (autoSaveTimerRef.current) {
          window.clearTimeout(autoSaveTimerRef.current);
          autoSaveTimerRef.current = null;
        }
        const currentHtml = editorRef.current ? editorRef.current.innerHTML : draftHtml;
        await persistDocument(selectedDoc.id, draftTitle, currentHtml);
      }
      setSelectedDocId(docId);
      setSidebarOpen(false);
    },
    [selectedDoc, canEdit, saveState, draftTitle, draftHtml, persistDocument]
  );

  const handleCreateDocument = async () => {
    try {
      setErrorBanner(null);
      if (useLocalFallback) {
        const store = readLocalStore();
        const user = getLocalActiveUser(store);
        const now = new Date().toISOString();
        const newDoc = {
          id: `doc_${Math.random().toString(36).slice(2, 11)}`,
          title: 'Untitled Document',
          contentHtml: '<p></p>',
          ownerId: user.id,
          shares: [],
          attachments: [],
          createdAt: now,
          updatedAt: now,
          lastEditedById: user.id,
        };
        store.documents.unshift(newDoc);
        writeLocalStore(store);
        const formatted = formatLocalDoc(newDoc, user.id, store.users);
        setDocuments((prev) => [formatted, ...prev]);
        setSelectedDocId(formatted.id);
        setSidebarOpen(false);
        window.setTimeout(() => editorRef.current?.focus(), 60);
        return;
      }

      const res = await apiFetch('/api/documents', {
        method: 'POST',
        body: JSON.stringify({
          title: 'Untitled Document',
          contentHtml: '<p></p>',
        }),
      });
      const data = await res.json();
      setDocuments((prev) => [data.document, ...prev]);
      setSelectedDocId(data.document.id);
      setSidebarOpen(false);
      window.setTimeout(() => editorRef.current?.focus(), 60);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to create document.');
    }
  };

  const handleDeleteDocument = async () => {
    if (!selectedDoc || !selectedDoc.isOwner) return;
    try {
      if (useLocalFallback) {
        const store = readLocalStore();
        const user = getLocalActiveUser(store);
        const doc = store.documents.find((d) => d.id === selectedDoc.id);
        if (!doc || doc.ownerId !== user.id) {
          throw new Error('Only the document owner can delete this document.');
        }
        store.documents = store.documents.filter((d) => d.id !== selectedDoc.id);
        writeLocalStore(store);
        const remaining = documents.filter((d) => d.id !== selectedDoc.id);
        setDocuments(remaining);
        setSelectedDocId(remaining[0]?.id || null);
        setConfirmDeleteOpen(false);
        return;
      }

      await apiFetch(`/api/documents/${selectedDoc.id}`, { method: 'DELETE' });
      const remaining = documents.filter((d) => d.id !== selectedDoc.id);
      setDocuments(remaining);
      setSelectedDocId(remaining[0]?.id || null);
      setConfirmDeleteOpen(false);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to delete document.');
    }
  };

  const applyFormatCommand = (command, value) => {
    if (!editorRef.current || !canEdit || !selectedDoc) return;
    editorRef.current.focus();
    document.execCommand(command, false, value);
    const updatedHtml = editorRef.current.innerHTML;
    setDraftHtml(updatedHtml);
    updateToolbarState();
    scheduleAutoSave(selectedDoc.id, draftTitle, updatedHtml);
  };

  const handleBlockChange = (tag) => {
    applyFormatCommand('formatBlock', tag === 'p' ? 'P' : tag.toUpperCase());
  };

  const handleEditorInput = () => {
    if (!editorRef.current || !selectedDoc || !canEdit) return;
    const html = editorRef.current.innerHTML;
    setDraftHtml(html);
    updateToolbarState();
    scheduleAutoSave(selectedDoc.id, draftTitle, html);
  };

  const handleTitleChange = (value) => {
    if (!selectedDoc || !canEdit) return;
    setDraftTitle(value);
    const currentHtml = editorRef.current ? editorRef.current.innerHTML : draftHtml;
    scheduleAutoSave(selectedDoc.id, value, currentHtml);
  };

  const handleSwitchUser = async (payload) => {
    try {
      setAuthSubmitting(true);
      setErrorBanner(null);

      if (useLocalFallback) {
        const store = readLocalStore();
        let targetUser;
        if (payload.userId) {
          targetUser = store.users.find((u) => u.id === payload.userId);
          if (!targetUser) throw new Error('Selected user account was not found.');
        } else if (payload.email) {
          const normalizedEmail = payload.email.trim().toLowerCase();
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
            throw new Error('Please enter a valid email address.');
          }
          targetUser = store.users.find((u) => u.email.toLowerCase() === normalizedEmail);
          if (!targetUser) {
            targetUser = {
              id: `user_${Math.random().toString(36).slice(2, 10)}`,
              name: payload.name?.trim() || normalizedEmail.split('@')[0],
              email: normalizedEmail,
              roleTitle: 'Collaborator',
            };
            store.users.push(targetUser);
            writeLocalStore(store);
          }
        }
        localStorage.setItem(LOCAL_USER_KEY, targetUser.id);
        setSelectedDocId(null);
        loadedDocVersionRef.current = '';
        loadLocalDocuments();
        setAccountModalOpen(false);
        setCustomLoginName('');
        setCustomLoginEmail('');
        return;
      }

      const res = await apiFetch('/api/auth/switch', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      setCurrentUser(data.currentUser);
      setUsers(data.users);
      setAuthToken(data.token || null);
      setSelectedDocId(null);
      loadedDocVersionRef.current = '';
      await loadDocuments(data.token || null);
      setAccountModalOpen(false);
      setCustomLoginName('');
      setCustomLoginEmail('');
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to switch user.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLocalShareUpdate = ({ action, email, userId, permission }) => {
    const store = readLocalStore();
    const user = getLocalActiveUser(store);
    const doc = store.documents.find((d) => d.id === selectedDoc.id);
    if (!doc || doc.ownerId !== user.id) {
      throw new Error('Only the document owner can manage sharing.');
    }

    if (action === 'revoke') {
      doc.shares = doc.shares.filter((s) => s.userId !== userId);
    } else {
      const perm = permission === 'viewer' ? 'viewer' : 'editor';
      let recipient;
      if (userId) {
        recipient = store.users.find((u) => u.id === userId);
      } else if (email) {
        const normalizedEmail = email.trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
          throw new Error('Please provide a valid collaborator email address.');
        }
        recipient = store.users.find((u) => u.email.toLowerCase() === normalizedEmail);
        if (!recipient) {
          recipient = {
            id: `user_${Math.random().toString(36).slice(2, 10)}`,
            name: normalizedEmail.split('@')[0],
            email: normalizedEmail,
            roleTitle: 'Collaborator',
          };
          store.users.push(recipient);
        }
      }
      if (!recipient) throw new Error('Select a teammate or enter an email address.');
      if (recipient.id === doc.ownerId) {
        throw new Error('The document owner already has full access.');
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
    }

    doc.updatedAt = new Date().toISOString();
    writeLocalStore(store);
    const formatted = formatLocalDoc(doc, user.id, store.users);
    setUsers(store.users);
    setDocuments((prev) => prev.map((d) => (d.id === formatted.id ? formatted : d)));
  };

  const handleGrantShare = async (e) => {
    e.preventDefault();
    if (!selectedDoc || !selectedDoc.isOwner) return;
    if (!shareEmailInput.trim()) return;

    try {
      setShareSubmitting(true);
      if (useLocalFallback) {
        handleLocalShareUpdate({
          action: 'grant',
          email: shareEmailInput.trim(),
          permission: sharePermissionInput,
        });
        setShareEmailInput('');
        return;
      }

      const res = await apiFetch(`/api/documents/${selectedDoc.id}/shares`, {
        method: 'PUT',
        body: JSON.stringify({
          action: 'grant',
          email: shareEmailInput.trim(),
          permission: sharePermissionInput,
        }),
      });
      const data = await res.json();
      setUsers(data.users);
      setDocuments((prev) => prev.map((d) => (d.id === data.document.id ? data.document : d)));
      setShareEmailInput('');
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to share document.');
    } finally {
      setShareSubmitting(false);
    }
  };

  const handleQuickShareTeammate = async (userId, permission) => {
    if (!selectedDoc || !selectedDoc.isOwner) return;
    try {
      setShareSubmitting(true);
      if (useLocalFallback) {
        handleLocalShareUpdate({ action: 'grant', userId, permission });
        return;
      }
      const res = await apiFetch(`/api/documents/${selectedDoc.id}/shares`, {
        method: 'PUT',
        body: JSON.stringify({ action: 'grant', userId, permission }),
      });
      const data = await res.json();
      setUsers(data.users);
      setDocuments((prev) => prev.map((d) => (d.id === data.document.id ? data.document : d)));
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to update share permissions.');
    } finally {
      setShareSubmitting(false);
    }
  };

  const handleRevokeShare = async (userId) => {
    if (!selectedDoc || !selectedDoc.isOwner) return;
    try {
      setShareSubmitting(true);
      if (useLocalFallback) {
        handleLocalShareUpdate({ action: 'revoke', userId });
        return;
      }
      const res = await apiFetch(`/api/documents/${selectedDoc.id}/shares`, {
        method: 'PUT',
        body: JSON.stringify({ action: 'revoke', userId }),
      });
      const data = await res.json();
      setUsers(data.users);
      setDocuments((prev) => prev.map((d) => (d.id === data.document.id ? data.document : d)));
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to revoke access.');
    } finally {
      setShareSubmitting(false);
    }
  };

  const handleImportSubmit = async (e) => {
    e.preventDefault();
    if (!importFile || !importModalMode) return;
    try {
      setImportSubmitting(true);
      setErrorBanner(null);

      if (useLocalFallback) {
        const { html, suggestedTitle } = await parseFileClientSide(importFile);
        const store = readLocalStore();
        const user = getLocalActiveUser(store);
        const now = new Date().toISOString();

        if (importModalMode === 'append' && selectedDoc) {
          const doc = store.documents.find((d) => d.id === selectedDoc.id);
          if (!doc) throw new Error('Target document not found.');
          const role = getLocalUserRole(doc, user.id);
          if (role !== 'owner' && role !== 'editor') {
            throw new Error('You do not have edit access to this document.');
          }
          const existingClean = doc.contentHtml.trim() === '<p></p>' ? '' : doc.contentHtml;
          doc.contentHtml = sanitizeClientHtml(`${existingClean}${html}`);
          doc.updatedAt = now;
          doc.lastEditedById = user.id;
          writeLocalStore(store);
          const formatted = formatLocalDoc(doc, user.id, store.users);
          loadedDocVersionRef.current = `${formatted.id}:${formatted.updatedAt}`;
          setDocuments((prev) => prev.map((d) => (d.id === formatted.id ? formatted : d)));
          setDraftHtml(formatted.contentHtml);
          if (editorRef.current) editorRef.current.innerHTML = formatted.contentHtml;
        } else {
          const newDoc = {
            id: `doc_${Math.random().toString(36).slice(2, 11)}`,
            title: (importTitleInput.trim() || suggestedTitle).slice(0, 120),
            contentHtml: html,
            ownerId: user.id,
            shares: [],
            attachments: [],
            createdAt: now,
            updatedAt: now,
            lastEditedById: user.id,
          };
          store.documents.unshift(newDoc);
          writeLocalStore(store);
          const formatted = formatLocalDoc(newDoc, user.id, store.users);
          setDocuments((prev) => [formatted, ...prev]);
          setSelectedDocId(formatted.id);
        }

        setImportModalMode(null);
        setImportFile(null);
        setImportTitleInput('');
        setSidebarOpen(false);
        return;
      }

      const formData = new FormData();
      formData.append('file', importFile);
      formData.append('mode', importModalMode);
      if (importModalMode === 'new' && importTitleInput.trim()) {
        formData.append('title', importTitleInput.trim());
      }
      if (importModalMode === 'append' && selectedDoc) {
        formData.append('targetDocId', selectedDoc.id);
      }

      const res = await apiFetch('/api/documents/import', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      const sanitized = sanitizeClientHtml(data.document.contentHtml);

      if (importModalMode === 'append') {
        loadedDocVersionRef.current = `${data.document.id}:${data.document.updatedAt}`;
        setDocuments((prev) => prev.map((d) => (d.id === data.document.id ? data.document : d)));
        setDraftHtml(sanitized);
        if (editorRef.current) editorRef.current.innerHTML = sanitized;
      } else {
        setDocuments((prev) => [data.document, ...prev]);
        setSelectedDocId(data.document.id);
      }

      setImportModalMode(null);
      setImportFile(null);
      setImportTitleInput('');
      setSidebarOpen(false);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to import file.');
    } finally {
      setImportSubmitting(false);
    }
  };

  const handleAttachmentUpload = async (file) => {
    if (!selectedDoc || !canEdit) return;
    try {
      setAttachmentUploading(true);
      setErrorBanner(null);

      if (useLocalFallback) {
        if (file.size > MAX_UPLOAD_BYTES) {
          throw new Error('File exceeds the 5 MB upload limit.');
        }
        const dotIdx = file.name.lastIndexOf('.');
        const ext = dotIdx >= 0 ? file.name.slice(dotIdx).toLowerCase() : '';
        if (!ATTACHMENT_EXTENSIONS.has(ext)) {
          throw new Error(
            `Unsupported attachment type "${ext || 'unknown'}". Allowed: .txt, .md, .html, .docx, .pdf, .csv, .png, .jpg`
          );
        }
        const dataUrl = await readFileAsDataUrl(file);
        const store = readLocalStore();
        const user = getLocalActiveUser(store);
        const doc = store.documents.find((d) => d.id === selectedDoc.id);
        if (!doc) throw new Error('Document not found.');
        doc.attachments.push({
          id: `att_${Math.random().toString(36).slice(2, 11)}`,
          originalName: file.name.slice(0, 120),
          mimeType: file.type || 'application/octet-stream',
          sizeBytes: file.size,
          uploadedById: user.id,
          uploadedAt: new Date().toISOString(),
          dataUrl,
        });
        doc.updatedAt = new Date().toISOString();
        doc.lastEditedById = user.id;
        writeLocalStore(store);
        const formatted = formatLocalDoc(doc, user.id, store.users);
        loadedDocVersionRef.current = `${formatted.id}:${formatted.updatedAt}`;
        setDocuments((prev) => prev.map((d) => (d.id === formatted.id ? formatted : d)));
        return;
      }

      const formData = new FormData();
      formData.append('file', file);
      const res = await apiFetch(`/api/documents/${selectedDoc.id}/attachments`, {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      loadedDocVersionRef.current = `${data.document.id}:${data.document.updatedAt}`;
      setDocuments((prev) => prev.map((d) => (d.id === data.document.id ? data.document : d)));
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to upload attachment.');
    } finally {
      setAttachmentUploading(false);
      if (attachmentInputRef.current) attachmentInputRef.current.value = '';
    }
  };

  const handleDeleteAttachment = async (attachmentId) => {
    if (!selectedDoc || !canEdit) return;
    try {
      if (useLocalFallback) {
        const store = readLocalStore();
        const user = getLocalActiveUser(store);
        const doc = store.documents.find((d) => d.id === selectedDoc.id);
        if (!doc) throw new Error('Document not found.');
        doc.attachments = doc.attachments.filter((a) => a.id !== attachmentId);
        doc.updatedAt = new Date().toISOString();
        doc.lastEditedById = user.id;
        writeLocalStore(store);
        const formatted = formatLocalDoc(doc, user.id, store.users);
        loadedDocVersionRef.current = `${formatted.id}:${formatted.updatedAt}`;
        setDocuments((prev) => prev.map((d) => (d.id === formatted.id ? formatted : d)));
        return;
      }

      const res = await apiFetch(`/api/documents/${selectedDoc.id}/attachments/${attachmentId}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      loadedDocVersionRef.current = `${data.document.id}:${data.document.updatedAt}`;
      setDocuments((prev) => prev.map((d) => (d.id === data.document.id ? data.document : d)));
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to remove attachment.');
    }
  };

  const handleDownloadAttachment = async (att) => {
    if (!selectedDoc) return;
    try {
      if (useLocalFallback && att.dataUrl) {
        const link = document.createElement('a');
        link.href = att.dataUrl;
        link.download = att.originalName;
        document.body.appendChild(link);
        link.click();
        link.remove();
        return;
      }

      const res = await apiFetch(`/api/documents/${selectedDoc.id}/attachments/${att.id}`);
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = att.originalName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(blobUrl);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to download attachment.');
    }
  };

  const toggleProseFont = () => {
    const next = proseFont === 'sans' ? 'serif' : 'sans';
    setProseFont(next);
    try {
      localStorage.setItem('folio_prose_font', next);
    } catch {
      // ignore storage errors
    }
  };

  const filteredDocuments = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return documents.filter((doc) => {
      if (filter === 'owned' && !doc.isOwner) return false;
      if (filter === 'shared' && doc.isOwner) return false;
      if (!query) return true;
      return (
        doc.title.toLowerCase().includes(query) ||
        doc.owner.name.toLowerCase().includes(query) ||
        stripHtmlToText(doc.contentHtml).toLowerCase().includes(query)
      );
    });
  }, [documents, filter, searchQuery]);

  const ownedDocs = useMemo(
    () => filteredDocuments.filter((doc) => doc.isOwner),
    [filteredDocuments]
  );
  const sharedDocs = useMemo(
    () => filteredDocuments.filter((doc) => !doc.isOwner),
    [filteredDocuments]
  );

  const metrics = useMemo(() => getWordAndCharCount(draftHtml), [draftHtml]);

  const availableTeammates = useMemo(() => {
    if (!selectedDoc) return [];
    const sharedIds = new Set(selectedDoc.shares.map((s) => s.userId));
    return users.filter((u) => u.id !== selectedDoc.ownerId && !sharedIds.has(u.id));
  }, [users, selectedDoc]);

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#F6F6F7] text-zinc-900">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-zinc-950/30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[280px] shrink-0 flex-col border-r border-zinc-200 bg-white transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-14 items-center justify-between border-b border-zinc-200 px-5">
          <div className="flex items-center gap-2.5">
            <FileText className="h-5 w-5 text-blue-600" aria-hidden="true" />
            <span className="text-base font-semibold tracking-tight text-zinc-950 whitespace-nowrap">
              Folio Docs
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Primary Document Actions */}
        <div className="grid grid-cols-2 gap-2 border-b border-zinc-200 p-4">
          <button
            type="button"
            onClick={handleCreateDocument}
            className="flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>New Doc</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setImportFile(null);
              setImportTitleInput('');
              setImportModalMode('new');
            }}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 hover:text-zinc-950 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Import File</span>
          </button>
        </div>

        {/* Search + Filter */}
        <div className="space-y-3 border-b border-zinc-200 px-4 py-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search titles or content..."
              aria-label="Search documents"
              className="w-full rounded-lg border border-zinc-200 bg-zinc-50 py-1.5 pl-8 pr-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-3 gap-1 rounded-lg bg-zinc-100 p-1" role="tablist">
            {[
              ['all', 'All'],
              ['owned', 'Owned'],
              ['shared', 'Shared'],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={filter === key}
                onClick={() => setFilter(key)}
                className={`rounded-md px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  filter === key
                    ? 'bg-white text-zinc-950 shadow-xs'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Document List */}
        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-5" aria-label="Documents">
          {loading ? (
            <div className="space-y-2 px-2">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-14 animate-pulse rounded-lg bg-zinc-100" />
              ))}
            </div>
          ) : (
            <>
              {(filter === 'all' || filter === 'owned') && (
                <div>
                  <div className="mb-1.5 flex items-center justify-between px-2">
                    <span className="text-xs font-semibold text-zinc-500">My Documents</span>
                    <span className="font-mono-tabular text-xs text-zinc-400">
                      {ownedDocs.length}
                    </span>
                  </div>
                  {ownedDocs.length === 0 ? (
                    <p className="px-2 py-2 text-xs text-zinc-400">No owned documents match.</p>
                  ) : (
                    <ul className="space-y-1">
                      {ownedDocs.map((doc) => {
                        const active = doc.id === selectedDocId;
                        return (
                          <li key={doc.id}>
                            <button
                              type="button"
                              onClick={() => void handleSelectDocument(doc.id)}
                              className={`w-full rounded-lg px-2.5 py-2 text-left transition-colors ${
                                active
                                  ? 'bg-blue-50/80 text-zinc-950'
                                  : 'text-zinc-700 hover:bg-zinc-100/80'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className={`truncate text-sm ${
                                    active ? 'font-semibold text-blue-950' : 'font-medium'
                                  }`}
                                >
                                  {doc.title}
                                </span>
                                {doc.shares.length > 0 && (
                                  <Users
                                    className="h-3.5 w-3.5 shrink-0 text-blue-600"
                                    aria-label="Shared with collaborators"
                                  />
                                )}
                              </div>
                              <div className="mt-0.5 flex items-center gap-1.5 text-xs text-zinc-500">
                                <span>Owner</span>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono-tabular">
                                  {formatRelativeTime(doc.updatedAt)}
                                </span>
                                {doc.shares.length > 0 && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span>{doc.shares.length} shared</span>
                                  </>
                                )}
                              </div>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              )}

              {(filter === 'all' || filter === 'shared') && (
                <div>
                  <div className="mb-1.5 flex items-center justify-between px-2">
                    <span className="text-xs font-semibold text-zinc-500">Shared with me</span>
                    <span className="font-mono-tabular text-xs text-zinc-400">
                      {sharedDocs.length}
                    </span>
                  </div>
                  {sharedDocs.length === 0 ? (
                    <p className="px-2 py-2 text-xs text-zinc-400">
                      No documents shared with this account yet.
                    </p>
                  ) : (
                    <ul className="space-y-1">
                      {sharedDocs.map((doc) => {
                        const active = doc.id === selectedDocId;
                        return (
                          <li key={doc.id}>
                            <button
                              type="button"
                              onClick={() => void handleSelectDocument(doc.id)}
                              className={`w-full rounded-lg px-2.5 py-2 text-left transition-colors ${
                                active
                                  ? 'bg-blue-50/80 text-zinc-950'
                                  : 'text-zinc-700 hover:bg-zinc-100/80'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className={`truncate text-sm ${
                                    active ? 'font-semibold text-blue-950' : 'font-medium'
                                  }`}
                                >
                                  {doc.title}
                                </span>
                                {doc.myRole === 'viewer' && (
                                  <Lock
                                    className="h-3.5 w-3.5 shrink-0 text-zinc-400"
                                    aria-label="View only"
                                  />
                                )}
                              </div>
                              <div className="mt-0.5 flex items-center gap-1.5 text-xs text-zinc-500">
                                <span className="truncate">From {doc.owner.name}</span>
                                <span aria-hidden="true">·</span>
                                <span>{doc.myRole === 'editor' ? 'Can edit' : 'View only'}</span>
                              </div>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              )}
            </>
          )}
        </nav>

        {/* Active Account Switcher */}
        <div className="border-t border-zinc-200 p-3">
          <button
            type="button"
            onClick={() => setAccountModalOpen(true)}
            className="flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-xs font-semibold text-white">
                {currentUser ? getInitials(currentUser.name) : '?'}
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-zinc-900">
                  {currentUser ? currentUser.name : 'Loading...'}
                </p>
                <p className="truncate text-[11px] text-zinc-500">
                  {currentUser ? currentUser.email : 'Switch account'}
                </p>
              </div>
            </div>
            <ChevronDown className="h-4 w-4 shrink-0 text-zinc-400" aria-hidden="true" />
          </button>
        </div>
      </aside>

      {/* Main Editor Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-zinc-200 bg-white px-4 lg:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 lg:hidden"
              aria-label="Open document sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>

            {selectedDoc ? (
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-3">
                  <input
                    type="text"
                    value={draftTitle}
                    onChange={(e) => handleTitleChange(e.target.value)}
                    onBlur={handleManualSave}
                    disabled={!canEdit}
                    aria-label="Document title"
                    placeholder="Untitled Document"
                    className="w-full max-w-md truncate rounded-md border border-transparent bg-transparent px-1.5 py-0.5 text-base font-semibold tracking-tight text-zinc-950 transition-colors hover:border-zinc-200 focus:border-blue-600 focus:bg-white focus:outline-none disabled:cursor-default disabled:hover:border-transparent"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 px-1.5 text-xs text-zinc-500">
                  <span>
                    {selectedDoc.isOwner
                      ? 'Owned by you'
                      : `Owned by ${selectedDoc.owner.name}`}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {selectedDoc.myRole === 'owner'
                      ? 'Owner'
                      : selectedDoc.myRole === 'editor'
                      ? 'Shared editor'
                      : 'View only'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">
                    Updated {formatRelativeTime(selectedDoc.updatedAt)}
                  </span>
                </div>
              </div>
            ) : (
              <span className="text-sm font-medium text-zinc-500">Select or create a document</span>
            )}
          </div>

          {/* Header Actions */}
          {selectedDoc && (
            <div className="flex shrink-0 items-center gap-2">
              {canEdit && (
                <button
                  type="button"
                  onClick={handleManualSave}
                  className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    saveState === 'dirty'
                      ? 'border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100'
                      : saveState === 'error'
                      ? 'border-red-200 bg-red-50 text-red-700'
                      : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                  }`}
                >
                  {saveState === 'saved' && <Check className="h-3.5 w-3.5 text-emerald-600" />}
                  <span>
                    {saveState === 'saving'
                      ? 'Saving...'
                      : saveState === 'dirty'
                      ? 'Save changes'
                      : saveState === 'error'
                      ? 'Retry save'
                      : 'Saved'}
                  </span>
                </button>
              )}

              {canEdit && (
                <button
                  type="button"
                  onClick={() => {
                    setImportFile(null);
                    setImportModalMode('append');
                  }}
                  className="hidden sm:flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 hover:text-zinc-950 whitespace-nowrap shrink-0"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Import into Draft</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setShareModalOpen(true)}
                className="flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-zinc-800 whitespace-nowrap shrink-0"
              >
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  Share{selectedDoc.shares.length > 0 ? ` (${selectedDoc.shares.length})` : ''}
                </span>
              </button>

              {selectedDoc.isOwner && !confirmDeleteOpen && (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteOpen(true)}
                  aria-label="Delete document"
                  className="rounded-lg border border-zinc-200 p-1.5 text-zinc-500 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}

              {selectedDoc.isOwner && confirmDeleteOpen && (
                <div className="flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2 py-1">
                  <button
                    type="button"
                    onClick={handleDeleteDocument}
                    className="text-xs font-semibold text-red-700 hover:underline whitespace-nowrap"
                  >
                    Confirm delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteOpen(false)}
                    className="text-xs text-zinc-600 hover:text-zinc-900 whitespace-nowrap"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          )}
        </header>

        {/* Error Banner */}
        {errorBanner && (
          <div className="flex items-center justify-between gap-4 border-b border-red-200 bg-red-50 px-6 py-2.5 text-xs text-red-800">
            <span>{errorBanner}</span>
            <button
              type="button"
              onClick={() => setErrorBanner(null)}
              className="font-medium text-red-700 hover:underline whitespace-nowrap"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Rich-Text Formatting Toolbar */}
        {selectedDoc && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 bg-zinc-50/90 px-4 py-2 lg:px-6">
            {canEdit ? (
              <div className="flex flex-wrap items-center gap-1">
                <select
                  aria-label="Text style"
                  value={formatting.blockTag}
                  onChange={(e) => handleBlockChange(e.target.value)}
                  className="mr-1 rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-800 focus:border-blue-600 focus:outline-none"
                >
                  <option value="p">Normal text</option>
                  <option value="h1">Heading 1</option>
                  <option value="h2">Heading 2</option>
                  <option value="h3">Heading 3</option>
                  <option value="blockquote">Quote</option>
                </select>

                <div className="mx-1 h-4 w-px bg-zinc-300" aria-hidden="true" />

                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyFormatCommand('bold')}
                  title="Bold (Ctrl+B)"
                  aria-label="Bold"
                  aria-pressed={formatting.bold}
                  className={`rounded-md p-1.5 transition-colors ${
                    formatting.bold
                      ? 'bg-zinc-900 text-white'
                      : 'text-zinc-700 hover:bg-zinc-200/70'
                  }`}
                >
                  <Bold className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyFormatCommand('italic')}
                  title="Italic (Ctrl+I)"
                  aria-label="Italic"
                  aria-pressed={formatting.italic}
                  className={`rounded-md p-1.5 transition-colors ${
                    formatting.italic
                      ? 'bg-zinc-900 text-white'
                      : 'text-zinc-700 hover:bg-zinc-200/70'
                  }`}
                >
                  <Italic className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyFormatCommand('underline')}
                  title="Underline (Ctrl+U)"
                  aria-label="Underline"
                  aria-pressed={formatting.underline}
                  className={`rounded-md p-1.5 transition-colors ${
                    formatting.underline
                      ? 'bg-zinc-900 text-white'
                      : 'text-zinc-700 hover:bg-zinc-200/70'
                  }`}
                >
                  <Underline className="h-4 w-4" />
                </button>

                <div className="mx-1 h-4 w-px bg-zinc-300" aria-hidden="true" />

                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyFormatCommand('insertUnorderedList')}
                  title="Bulleted list"
                  aria-label="Bulleted list"
                  aria-pressed={formatting.unorderedList}
                  className={`rounded-md p-1.5 transition-colors ${
                    formatting.unorderedList
                      ? 'bg-zinc-900 text-white'
                      : 'text-zinc-700 hover:bg-zinc-200/70'
                  }`}
                >
                  <List className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyFormatCommand('insertOrderedList')}
                  title="Numbered list"
                  aria-label="Numbered list"
                  aria-pressed={formatting.orderedList}
                  className={`rounded-md p-1.5 transition-colors ${
                    formatting.orderedList
                      ? 'bg-zinc-900 text-white'
                      : 'text-zinc-700 hover:bg-zinc-200/70'
                  }`}
                >
                  <ListOrdered className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() =>
                    handleBlockChange(formatting.blockTag === 'blockquote' ? 'p' : 'blockquote')
                  }
                  title="Blockquote"
                  aria-label="Blockquote"
                  aria-pressed={formatting.blockTag === 'blockquote'}
                  className={`rounded-md p-1.5 transition-colors ${
                    formatting.blockTag === 'blockquote'
                      ? 'bg-zinc-900 text-white'
                      : 'text-zinc-700 hover:bg-zinc-200/70'
                  }`}
                >
                  <Quote className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyFormatCommand('removeFormat')}
                  title="Clear inline formatting"
                  aria-label="Clear formatting"
                  className="rounded-md p-1.5 text-zinc-600 transition-colors hover:bg-zinc-200/70 hover:text-zinc-950"
                >
                  <RemoveFormatting className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs text-zinc-600">
                <Lock className="h-3.5 w-3.5 text-zinc-500" aria-hidden="true" />
                <span>
                  Read-only access. Ask <strong>{selectedDoc.owner.name}</strong> for editor
                  permission to make changes.
                </span>
              </div>
            )}

            <div className="flex items-center gap-3 text-xs text-zinc-500">
              <button
                type="button"
                onClick={toggleProseFont}
                className="rounded-md border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 whitespace-nowrap"
              >
                {proseFont === 'sans' ? 'Sans Prose' : 'Serif Prose'}
              </button>
              <span className="font-mono-tabular whitespace-nowrap">
                {metrics.words} words · {metrics.chars} chars
              </span>
            </div>
          </div>
        )}

        {/* Document Desk Canvas */}
        <main className="flex-1 overflow-y-auto px-4 py-8 sm:px-8">
          {selectedDoc ? (
            <div className="mx-auto max-w-[800px] space-y-6">
              {/* Paper Writing Surface */}
              <div className="rounded-xl border border-zinc-200/90 bg-white px-7 py-9 shadow-xs sm:px-12 sm:py-12">
                {canEdit ? (
                  <div
                    ref={editorRef}
                    contentEditable
                    suppressContentEditableWarning
                    onInput={handleEditorInput}
                    onKeyUp={updateToolbarState}
                    onMouseUp={updateToolbarState}
                    data-placeholder="Start writing, format with the toolbar above, or import a .txt, .md, or .docx file..."
                    aria-label="Document content editor"
                    className={`folio-prose min-h-[420px] ${
                      proseFont === 'serif' ? 'font-serif-prose' : ''
                    }`}
                  />
                ) : (
                  <div
                    className={`folio-prose min-h-[360px] ${
                      proseFont === 'serif' ? 'font-serif-prose' : ''
                    }`}
                    dangerouslySetInnerHTML={{
                      __html: sanitizeClientHtml(selectedDoc.contentHtml || '<p></p>'),
                    }}
                  />
                )}
              </div>

              {/* Document Attachments Section */}
              <section
                aria-label="Document attachments"
                className="rounded-xl border border-zinc-200/90 bg-white p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-100 pb-4">
                  <div>
                    <h2 className="text-sm font-semibold text-zinc-900">
                      Document Attachments ({selectedDoc.attachments.length})
                    </h2>
                    <p className="mt-0.5 text-xs text-zinc-500">
                      Attach reference files (.txt, .md, .html, .docx, .pdf, .csv, .png, .jpg · max
                      5 MB)
                    </p>
                  </div>

                  {canEdit && (
                    <div>
                      <input
                        ref={attachmentInputRef}
                        type="file"
                        accept=".txt,.md,.html,.docx,.pdf,.csv,.png,.jpg,.jpeg"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void handleAttachmentUpload(file);
                        }}
                      />
                      <button
                        type="button"
                        disabled={attachmentUploading}
                        onClick={() => attachmentInputRef.current?.click()}
                        className="flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-50 disabled:opacity-50 whitespace-nowrap"
                      >
                        <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{attachmentUploading ? 'Uploading...' : 'Attach File'}</span>
                      </button>
                    </div>
                  )}
                </div>

                {selectedDoc.attachments.length === 0 ? (
                  <p className="pt-4 text-xs text-zinc-500">
                    No files attached to this document yet.
                  </p>
                ) : (
                  <ul className="divide-y divide-zinc-100 pt-2">
                    {selectedDoc.attachments.map((att) => (
                      <li
                        key={att.id}
                        className="flex items-center justify-between gap-4 py-3 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-zinc-900">{att.originalName}</p>
                          <p className="mt-0.5 text-zinc-500">
                            <span className="font-mono-tabular">{formatBytes(att.sizeBytes)}</span>
                            <span className="mx-1.5" aria-hidden="true">
                              ·
                            </span>
                            <span>Uploaded by {att.uploadedBy.name}</span>
                            <span className="mx-1.5" aria-hidden="true">
                              ·
                            </span>
                            <span className="font-mono-tabular">
                              {formatRelativeTime(att.uploadedAt)}
                            </span>
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleDownloadAttachment(att)}
                            className="flex items-center gap-1 rounded-md border border-zinc-200 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Download</span>
                          </button>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteAttachment(att.id)}
                              aria-label={`Remove ${att.originalName}`}
                              className="rounded-md p-1.5 text-zinc-400 hover:bg-red-50 hover:text-red-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          ) : (
            <div className="mx-auto mt-16 max-w-md rounded-xl border border-zinc-200 bg-white p-8 text-center">
              <FilePlus2 className="mx-auto h-10 w-10 text-zinc-400" aria-hidden="true" />
              <h1 className="mt-4 text-lg font-semibold text-zinc-950">No document selected</h1>
              <p className="mt-1.5 text-sm text-zinc-500">
                Create a blank rich-text document or import a .txt, .md, .html, or .docx file to
                begin editing.
              </p>
              <div className="mt-6 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handleCreateDocument}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
                >
                  New Document
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setImportFile(null);
                    setImportTitleInput('');
                    setImportModalMode('new');
                  }}
                  className="rounded-lg border border-zinc-200 bg-white px-4 py-2 text-xs font-medium text-zinc-800 hover:bg-zinc-50"
                >
                  Import File
                </button>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Share Document Modal */}
      {shareModalOpen && selectedDoc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="share-modal-title"
        >
          <div className="w-full max-w-lg rounded-xl border border-zinc-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-zinc-100 pb-4">
              <div>
                <h2 id="share-modal-title" className="text-base font-semibold text-zinc-950">
                  Share “{selectedDoc.title}”
                </h2>
                <p className="mt-0.5 text-xs text-zinc-500">
                  Owner: {selectedDoc.owner.name} ({selectedDoc.owner.email})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShareModalOpen(false)}
                className="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900"
                aria-label="Close sharing dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {selectedDoc.isOwner ? (
              <form onSubmit={handleGrantShare} className="mt-4 space-y-3">
                <label className="block text-xs font-medium text-zinc-700">
                  Invite teammate by email
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="email"
                    required
                    value={shareEmailInput}
                    onChange={(e) => setShareEmailInput(e.target.value)}
                    placeholder="colleague@company.com"
                    className="flex-1 rounded-lg border border-zinc-200 px-3 py-2 text-xs text-zinc-900 focus:border-blue-600 focus:outline-none"
                  />
                  <select
                    aria-label="Access level"
                    value={sharePermissionInput}
                    onChange={(e) => setSharePermissionInput(e.target.value)}
                    className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-800 focus:border-blue-600 focus:outline-none"
                  >
                    <option value="editor">Can edit</option>
                    <option value="viewer">View only</option>
                  </select>
                  <button
                    type="submit"
                    disabled={shareSubmitting}
                    className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap"
                  >
                    Grant Access
                  </button>
                </div>

                {availableTeammates.length > 0 && (
                  <div className="pt-1">
                    <p className="mb-1.5 text-[11px] font-medium text-zinc-500">
                      Quick-add workspace teammates:
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {availableTeammates.map((mate) => (
                        <button
                          key={mate.id}
                          type="button"
                          disabled={shareSubmitting}
                          onClick={() => void handleQuickShareTeammate(mate.id, 'editor')}
                          className="rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs text-zinc-700 hover:bg-zinc-100"
                        >
                          + {mate.name} ({mate.email})
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </form>
            ) : (
              <p className="mt-4 rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-xs text-zinc-600">
                Only the document owner ({selectedDoc.owner.name}) can add or remove collaborators.
              </p>
            )}

            <div className="mt-5 border-t border-zinc-100 pt-4">
              <h3 className="text-xs font-semibold text-zinc-700">People with access</h3>
              <ul className="mt-2.5 divide-y divide-zinc-100">
                <li className="flex items-center justify-between py-2.5 text-xs">
                  <div>
                    <p className="font-medium text-zinc-900">{selectedDoc.owner.name}</p>
                    <p className="text-zinc-500">{selectedDoc.owner.email}</p>
                  </div>
                  <span className="font-medium text-zinc-600">Owner</span>
                </li>
                {selectedDoc.shares.map((share) => (
                  <li key={share.userId} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-zinc-900">{share.user.name}</p>
                      <p className="truncate text-zinc-500">{share.user.email}</p>
                    </div>
                    {selectedDoc.isOwner ? (
                      <div className="flex shrink-0 items-center gap-2">
                        <select
                          aria-label={`Permission for ${share.user.name}`}
                          value={share.permission}
                          disabled={shareSubmitting}
                          onChange={(e) =>
                            void handleQuickShareTeammate(share.userId, e.target.value)
                          }
                          className="rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs text-zinc-800"
                        >
                          <option value="editor">Can edit</option>
                          <option value="viewer">View only</option>
                        </select>
                        <button
                          type="button"
                          disabled={shareSubmitting}
                          onClick={() => void handleRevokeShare(share.userId)}
                          className="text-xs font-medium text-red-600 hover:underline"
                        >
                          Remove
                        </button>
                      </div>
                    ) : (
                      <span className="text-zinc-600">
                        {share.permission === 'editor' ? 'Can edit' : 'View only'}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Import File Modal */}
      {importModalMode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="import-modal-title"
        >
          <div className="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-zinc-100 pb-4">
              <div>
                <h2 id="import-modal-title" className="text-base font-semibold text-zinc-950">
                  {importModalMode === 'new'
                    ? 'Import File as New Document'
                    : 'Import Content into Draft'}
                </h2>
                <p className="mt-0.5 text-xs text-zinc-500">
                  Supported formats: <strong>.txt</strong>, <strong>.md</strong>,{' '}
                  <strong>.html</strong>, <strong>.docx</strong> (max 5 MB)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setImportModalMode(null)}
                className="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900"
                aria-label="Close import dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleImportSubmit} className="mt-4 space-y-4">
              {importModalMode === 'new' && (
                <div>
                  <label className="block text-xs font-medium text-zinc-700">
                    Document title (optional)
                  </label>
                  <input
                    type="text"
                    value={importTitleInput}
                    onChange={(e) => setImportTitleInput(e.target.value)}
                    placeholder="Defaults to uploaded filename"
                    className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 text-xs text-zinc-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              )}

              <div>
                <input
                  ref={importInputRef}
                  type="file"
                  accept=".txt,.md,.html,.docx"
                  onChange={(e) => setImportFile(e.target.files?.[0] || null)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => importInputRef.current?.click()}
                  className="flex w-full flex-col items-center justify-center rounded-xl border border-dashed border-zinc-300 bg-zinc-50 px-4 py-7 text-center transition-colors hover:border-blue-500 hover:bg-blue-50/40"
                >
                  <FileUp className="h-6 w-6 text-zinc-500" aria-hidden="true" />
                  <span className="mt-2 text-xs font-medium text-zinc-800">
                    {importFile ? importFile.name : 'Choose a .txt, .md, .html, or .docx file'}
                  </span>
                  <span className="mt-1 font-mono-tabular text-[11px] text-zinc-500">
                    {importFile
                      ? `${formatBytes(importFile.size)} ready to convert`
                      : 'Headings, bold, italic, and lists are preserved'}
                  </span>
                </button>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setImportModalMode(null)}
                  className="rounded-lg border border-zinc-200 px-4 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!importFile || importSubmitting}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {importSubmitting
                    ? 'Importing...'
                    : importModalMode === 'new'
                    ? 'Create Editable Document'
                    : 'Append to Current Draft'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Account Switcher / Lightweight Login Modal */}
      {accountModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="account-modal-title"
        >
          <div className="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-zinc-100 pb-4">
              <div>
                <h2 id="account-modal-title" className="text-base font-semibold text-zinc-950">
                  Switch Workspace Account
                </h2>
                <p className="mt-0.5 text-xs text-zinc-500">
                  Switch between seeded users to test document ownership and shared permissions.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAccountModalOpen(false)}
                className="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900"
                aria-label="Close account switcher"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2">
              {users.map((user) => {
                const isActive = currentUser?.id === user.id;
                return (
                  <button
                    key={user.id}
                    type="button"
                    disabled={authSubmitting}
                    onClick={() => void handleSwitchUser({ userId: user.id })}
                    className={`flex w-full items-center justify-between rounded-lg border px-3.5 py-2.5 text-left transition-colors ${
                      isActive
                        ? 'border-blue-600 bg-blue-50/70'
                        : 'border-zinc-200 bg-white hover:bg-zinc-50'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-xs font-semibold text-white">
                        {getInitials(user.name)}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-zinc-900">{user.name}</p>
                        <p className="truncate text-[11px] text-zinc-500">
                          {user.email} · {user.roleTitle}
                        </p>
                      </div>
                    </div>
                    {isActive && (
                      <UserCheck className="h-4 w-4 shrink-0 text-blue-600" aria-label="Active" />
                    )}
                  </button>
                );
              })}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!customLoginEmail.trim()) return;
                void handleSwitchUser({
                  name: customLoginName.trim(),
                  email: customLoginEmail.trim(),
                });
              }}
              className="mt-5 space-y-2.5 border-t border-zinc-100 pt-4"
            >
              <p className="text-xs font-semibold text-zinc-700">Or sign in as another user</p>
              <input
                type="text"
                value={customLoginName}
                onChange={(e) => setCustomLoginName(e.target.value)}
                placeholder="Full name (optional)"
                className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-xs text-zinc-900 focus:border-blue-600 focus:outline-none"
              />
              <div className="flex gap-2">
                <input
                  type="email"
                  required
                  value={customLoginEmail}
                  onChange={(e) => setCustomLoginEmail(e.target.value)}
                  placeholder="name@company.com"
                  className="flex-1 rounded-lg border border-zinc-200 px-3 py-2 text-xs text-zinc-900 focus:border-blue-600 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="rounded-lg bg-zinc-900 px-4 py-2 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50 whitespace-nowrap"
                >
                  Sign in
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
