// storage.js - localStorage wrapper for alignment interview app

const PREFIX = 'alignment-app-';
const SESSIONS_INDEX_KEY = PREFIX + 'sessions';
const ACTIVE_SESSION_KEY = PREFIX + 'active';

function sessionKey(id) {
  return PREFIX + 'session-' + id;
}

function safeParse(json, fallback) {
  if (json == null) return fallback;
  try {
    return JSON.parse(json);
  } catch {
    return fallback;
  }
}

function safeWrite(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (e) {
    console.warn('localStorage write failed (quota exceeded?):', e.message);
    return false;
  }
}

function getSessionsIndex() {
  const raw = localStorage.getItem(SESSIONS_INDEX_KEY);
  return safeParse(raw, []);
}

function setSessionsIndex(index) {
  return safeWrite(SESSIONS_INDEX_KEY, index);
}

export function saveSession(session) {
  session.lastModified = new Date().toISOString();
  const ok = safeWrite(sessionKey(session.id), session);
  if (!ok) return false;

  const index = getSessionsIndex();
  const entry = index.find(e => e.id === session.id);
  if (entry) {
    entry.name = session.name;
    entry.lastModified = session.lastModified;
    entry.domainProgress = session.domainStatus ? { ...session.domainStatus } : {};
  } else {
    index.push({
      id: session.id,
      name: session.name,
      createdAt: session.createdAt,
      lastModified: session.lastModified,
      domainProgress: session.domainStatus ? { ...session.domainStatus } : {}
    });
  }
  return setSessionsIndex(index);
}

export function loadSession(id) {
  const resolvedId = id || getActiveSession();
  if (!resolvedId) return null;
  const raw = localStorage.getItem(sessionKey(resolvedId));
  return safeParse(raw, null);
}

export function listSessions() {
  return getSessionsIndex().map(entry => ({
    id: entry.id,
    name: entry.name,
    createdAt: entry.createdAt,
    lastModified: entry.lastModified,
    domainProgress: entry.domainProgress || {}
  }));
}

export function deleteSession(id) {
  localStorage.removeItem(sessionKey(id));
  const index = getSessionsIndex().filter(e => e.id !== id);
  setSessionsIndex(index);

  if (getActiveSession() === id) {
    localStorage.removeItem(ACTIVE_SESSION_KEY);
  }
}

export function createSession(name, config) {
  const now = new Date().toISOString();
  const session = {
    id: crypto.randomUUID(),
    name: name,
    createdAt: now,
    lastModified: now,
    config: config || {},
    currentDomainIndex: 0,
    currentQuestionIndex: 0,
    answers: {},
    followUpQuestions: {},
    domainStatus: {},
    generatedProfiles: {
      universal: null,
      soul: null
    }
  };

  const ok = saveSession(session);
  if (!ok) return null;
  return session;
}

export function setActiveSession(id) {
  try {
    localStorage.setItem(ACTIVE_SESSION_KEY, id);
    return true;
  } catch (e) {
    console.warn('localStorage write failed (quota exceeded?):', e.message);
    return false;
  }
}

export function getActiveSession() {
  return localStorage.getItem(ACTIVE_SESSION_KEY);
}

export function exportSession(id) {
  const session = loadSession(id);
  if (!session) return null;
  return JSON.stringify(session, null, 2);
}
