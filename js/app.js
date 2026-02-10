import { DOMAINS } from './questions.js';
import { createClient, PROVIDERS, DEFAULT_MODELS } from './llm.js';
import { synthesizeUniversalProfile, synthesizeSoulSection, generateFollowUps, formatAnswersForPrompt } from './profile.js';
import {
  saveSession, loadSession, listSessions, deleteSession,
  createSession, setActiveSession, getActiveSession, exportSession
} from './storage.js';

// --- State ---

const state = {
  currentScreen: 'welcome',
  session: null,
  client: null,
  // Interview navigation
  showingIntro: false,
  showingFollowups: false,
};

// --- DOM Helpers ---

function $(sel) { return document.querySelector(sel); }
function $$(sel) { return document.querySelectorAll(sel); }

function navigateTo(screen) {
  const current = $(`.screen.active`);
  if (current) {
    current.classList.remove('active', 'fade-in');
  }
  const next = $(`[data-screen="${screen}"]`);
  if (next) {
    next.classList.add('active', 'fade-in');
    state.currentScreen = screen;
  }
}

function toast(message, type = 'info') {
  const container = $('#toastContainer');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.style.animation = 'toastOut 0.2s ease forwards';
    setTimeout(() => el.remove(), 200);
  }, 3500);
}

// --- Session Management ---

function refreshSessionList() {
  const sessions = listSessions();
  const container = $('#sessionList');
  const items = $('#sessionListItems');

  if (sessions.length === 0) {
    container.style.display = 'none';
    return;
  }

  container.style.display = '';
  items.innerHTML = '';

  for (const s of sessions) {
    const card = document.createElement('div');
    card.className = 'session-card';
    const completedDomains = s.domainProgress
      ? Object.values(s.domainProgress).filter(v => v === 'complete').length
      : 0;
    card.innerHTML = `
      <div class="session-card-info">
        <div class="session-card-name">${escapeHtml(s.name)}</div>
        <div class="session-card-meta">${completedDomains}/10 domains &middot; ${formatDate(s.lastModified)}</div>
      </div>
      <button class="session-card-delete" data-id="${s.id}" title="Delete session">&times;</button>
    `;
    card.addEventListener('click', (e) => {
      if (e.target.classList.contains('session-card-delete')) return;
      resumeSession(s.id);
    });
    card.querySelector('.session-card-delete').addEventListener('click', (e) => {
      e.stopPropagation();
      deleteSession(s.id);
      refreshSessionList();
      toast('Session deleted', 'info');
    });
    items.appendChild(card);
  }
}

function resumeSession(id) {
  const session = loadSession(id);
  if (!session) {
    toast('Session not found', 'error');
    return;
  }
  state.session = session;
  setActiveSession(id);

  // Rebuild LLM client
  if (session.config.apiKey && session.config.provider) {
    try {
      state.client = createClient(
        session.config.provider,
        session.config.apiKey,
        session.config.model || undefined
      );
    } catch (e) {
      // Will need to re-setup
    }
  }

  // Determine where to resume
  if (session.generatedProfiles && session.generatedProfiles.universal) {
    showPreview();
  } else {
    navigateTo('interview');
    buildSidebar();
    showCurrentPosition();
  }
}

// --- Setup ---

function setupEventListeners() {
  // Welcome
  $('#btnNewSession').addEventListener('click', () => navigateTo('setup'));

  // Setup
  $('#btnBackToWelcome').addEventListener('click', () => {
    navigateTo('welcome');
    refreshSessionList();
  });

  $('#btnTestConnection').addEventListener('click', testConnection);
  $('#btnBeginInterview').addEventListener('click', beginInterview);

  // Enable begin button when required fields filled
  for (const id of ['setupName', 'setupApiKey']) {
    $(`#${id}`).addEventListener('input', validateSetup);
  }
  $('#setupProvider').addEventListener('change', validateSetup);

  // Interview navigation
  $('#btnNext').addEventListener('click', handleNext);
  $('#btnPrev').addEventListener('click', handlePrev);
  $('#btnStartDomain').addEventListener('click', startDomainQuestions);
  $('#btnSkipFollowups').addEventListener('click', skipFollowUps);

  // Review
  $('#btnBackToInterview').addEventListener('click', () => {
    navigateTo('interview');
    showCurrentPosition();
  });
  $('#btnGenerateProfile').addEventListener('click', startSynthesis);

  // Preview
  $$('.preview-tab').forEach(tab => {
    tab.addEventListener('click', () => switchPreviewTab(tab.dataset.tab));
  });
  $('#btnBackToReview').addEventListener('click', () => navigateTo('review'));
  $('#btnCopyProfile').addEventListener('click', () => copyActiveProfile());
  $('#btnDownloadProfile').addEventListener('click', () => downloadActiveProfile());
  $('#btnExport').addEventListener('click', () => navigateTo('export'));

  // Export
  $('#btnCopyUniversal').addEventListener('click', () => copyProfile('universal'));
  $('#btnDownloadUniversal').addEventListener('click', () => downloadProfile('universal'));
  $('#btnCopySoul').addEventListener('click', () => copyProfile('soul'));
  $('#btnDownloadSoul').addEventListener('click', () => downloadProfile('soul'));
  $('#btnBackToPreview').addEventListener('click', () => {
    navigateTo('preview');
  });
  $('#btnStartOver').addEventListener('click', () => {
    if (confirm('Start a new interview? Your current session will be saved.')) {
      navigateTo('welcome');
      refreshSessionList();
    }
  });

  // Keyboard navigation
  document.addEventListener('keydown', handleKeyboard);
}

function validateSetup() {
  const name = $('#setupName').value.trim();
  const key = $('#setupApiKey').value.trim();
  $('#btnBeginInterview').disabled = !(name && key);
}

async function testConnection() {
  const provider = $('#setupProvider').value;
  const apiKey = $('#setupApiKey').value.trim();
  const model = $('#setupModel').value.trim() || undefined;

  if (!apiKey) {
    toast('Enter an API key first', 'error');
    return;
  }

  const statusEl = $('#connectionStatus');
  const dot = $('#connectionDot');
  const text = $('#connectionText');

  statusEl.style.display = '';
  dot.className = 'connection-dot testing';
  text.textContent = 'Testing...';

  try {
    const client = createClient(provider, apiKey, model);
    const result = await client.testConnection();

    if (result.ok) {
      dot.className = 'connection-dot success';
      text.textContent = `Connected (${result.model})`;
    } else {
      dot.className = 'connection-dot error';
      text.textContent = result.error || 'Connection failed';
    }
  } catch (e) {
    dot.className = 'connection-dot error';
    text.textContent = e.message;
  }
}

function beginInterview() {
  const name = $('#setupName').value.trim();
  const provider = $('#setupProvider').value;
  const apiKey = $('#setupApiKey').value.trim();
  const model = $('#setupModel').value.trim() || undefined;

  // Create session
  const session = createSession(name, { userName: name, provider, apiKey, model });
  state.session = session;
  setActiveSession(session.id);

  // Create LLM client
  state.client = createClient(provider, apiKey, model);

  // Initialize domain status
  for (const domain of DOMAINS) {
    session.domainStatus[domain.id] = 'pending';
    session.answers[domain.id] = [];
    session.followUpQuestions[domain.id] = [];
  }
  session.currentDomainIndex = 0;
  session.currentQuestionIndex = -1; // -1 means show intro
  saveSession(session);

  navigateTo('interview');
  buildSidebar();
  showDomainIntro();
}

// --- Domain Sidebar ---

function buildSidebar() {
  const sidebar = $('#domainSidebar');
  sidebar.innerHTML = '';
  DOMAINS.forEach((domain, i) => {
    const dot = document.createElement('div');
    dot.className = 'domain-dot';
    dot.dataset.index = i;
    dot.title = domain.name;
    dot.innerHTML = `<span>${i + 1}</span>`;
    dot.addEventListener('click', () => jumpToDomain(i));
    sidebar.appendChild(dot);
  });
  updateSidebar();
}

function updateSidebar() {
  const session = state.session;
  if (!session) return;

  $$('.domain-dot').forEach((dot, i) => {
    dot.classList.remove('active', 'complete');
    const domain = DOMAINS[i];
    if (session.domainStatus[domain.id] === 'complete') {
      dot.classList.add('complete');
    }
    if (i === session.currentDomainIndex) {
      dot.classList.add('active');
    }
  });
}

function jumpToDomain(index) {
  const session = state.session;
  session.currentDomainIndex = index;
  session.currentQuestionIndex = -1;
  saveSession(session);
  showDomainIntro();
}

// --- Interview Flow ---

function showCurrentPosition() {
  const session = state.session;
  if (session.currentQuestionIndex === -1) {
    showDomainIntro();
  } else {
    showQuestion();
  }
}

function showDomainIntro() {
  const session = state.session;
  const domain = DOMAINS[session.currentDomainIndex];

  state.showingIntro = true;

  $('#domainIntro').style.display = '';
  $('#questionDisplay').style.display = 'none';
  $('#followupLoading').style.display = 'none';
  $('#btnSkipFollowups').style.display = 'none';

  $('#domainIntroIcon').textContent = domain.icon;
  $('#domainIntroTitle').textContent = domain.name;
  $('#domainIntroDesc').textContent = domain.description;

  $('#interviewDomainName').textContent = `Domain ${session.currentDomainIndex + 1} of ${DOMAINS.length}`;
  $('#interviewProgress').textContent = domain.name;

  updateNavCounter();
  updateSidebar();

  // Disable prev if first domain intro
  $('#btnPrev').disabled = session.currentDomainIndex === 0;
  $('#btnNext').textContent = 'Begin \u2192';
}

function startDomainQuestions() {
  const session = state.session;
  const domain = DOMAINS[session.currentDomainIndex];

  session.currentQuestionIndex = 0;
  session.domainStatus[domain.id] = 'in-progress';
  saveSession(session);

  state.showingIntro = false;
  showQuestion();
}

function showQuestion() {
  const session = state.session;
  const domain = DOMAINS[session.currentDomainIndex];
  const domainAnswers = session.answers[domain.id] || [];
  const followUps = session.followUpQuestions[domain.id] || [];
  const seedCount = domain.questions.length;
  const totalQuestions = seedCount + followUps.length;
  const qi = session.currentQuestionIndex;

  state.showingIntro = false;

  $('#domainIntro').style.display = 'none';
  $('#questionDisplay').style.display = '';
  $('#followupLoading').style.display = 'none';

  let questionText, isFollowUp = false, context = null;

  if (qi < seedCount) {
    // Seed question
    questionText = domain.questions[qi];
  } else {
    // Follow-up question
    const fuIndex = qi - seedCount;
    if (fuIndex < followUps.length) {
      questionText = followUps[fuIndex].question;
      context = followUps[fuIndex].context;
      isFollowUp = true;
    } else {
      // Past all questions - advance to next domain
      completeDomain();
      return;
    }
  }

  const qEl = $('#questionText');
  qEl.textContent = questionText;
  qEl.className = 'question-text' + (isFollowUp ? ' follow-up' : '');

  const ctxEl = $('#questionContext');
  if (context) {
    ctxEl.textContent = context;
    ctxEl.style.display = '';
  } else {
    ctxEl.style.display = 'none';
  }

  // Load existing answer if any
  const existingAnswer = domainAnswers.find(a => a.question === questionText);
  const textarea = $('#answerTextarea');
  textarea.value = existingAnswer ? existingAnswer.answer : '';
  textarea.focus();

  // Show/hide skip button for follow-ups
  $('#btnSkipFollowups').style.display = isFollowUp ? '' : 'none';

  // Update header
  $('#interviewDomainName').textContent = domain.name;
  $('#interviewProgress').textContent = `Question ${qi + 1} of ${totalQuestions}`;

  // Nav state
  $('#btnPrev').disabled = (session.currentDomainIndex === 0 && qi === 0);
  $('#btnNext').textContent = 'Continue \u2192';

  updateNavCounter();
  updateSidebar();
}

function saveCurrentAnswer() {
  const session = state.session;
  if (!session || state.showingIntro) return;

  const domain = DOMAINS[session.currentDomainIndex];
  const qi = session.currentQuestionIndex;
  const seedCount = domain.questions.length;
  const followUps = session.followUpQuestions[domain.id] || [];
  const answer = $('#answerTextarea').value.trim();

  let questionText, isFollowUp = false;
  if (qi < seedCount) {
    questionText = domain.questions[qi];
  } else {
    const fuIndex = qi - seedCount;
    if (fuIndex < followUps.length) {
      questionText = followUps[fuIndex].question;
      isFollowUp = true;
    } else {
      return;
    }
  }

  if (!answer) return;

  // Update or add answer
  const answers = session.answers[domain.id];
  const existing = answers.findIndex(a => a.question === questionText);
  const entry = {
    question: questionText,
    answer,
    isFollowUp,
    timestamp: new Date().toISOString()
  };

  if (existing >= 0) {
    answers[existing] = entry;
  } else {
    answers.push(entry);
  }

  saveSession(session);
}

// --- Navigation Handlers ---

function handleNext() {
  if (state.showingIntro) {
    startDomainQuestions();
    return;
  }

  saveCurrentAnswer();

  const session = state.session;
  const domain = DOMAINS[session.currentDomainIndex];
  const seedCount = domain.questions.length;
  const followUps = session.followUpQuestions[domain.id] || [];
  const totalQuestions = seedCount + followUps.length;
  const qi = session.currentQuestionIndex;

  if (qi + 1 < totalQuestions) {
    // More questions in this domain
    session.currentQuestionIndex = qi + 1;
    saveSession(session);
    showQuestion();
  } else if (qi + 1 === seedCount && followUps.length === 0) {
    // Just finished seed questions, generate follow-ups
    generateDomainFollowUps();
  } else {
    // Done with this domain
    completeDomain();
  }
}

function handlePrev() {
  if (state.showingIntro) {
    if (state.session.currentDomainIndex > 0) {
      state.session.currentDomainIndex--;
      state.session.currentQuestionIndex = -1;
      saveSession(state.session);
      showDomainIntro();
    }
    return;
  }

  saveCurrentAnswer();

  const session = state.session;
  const qi = session.currentQuestionIndex;

  if (qi > 0) {
    session.currentQuestionIndex = qi - 1;
    saveSession(session);
    showQuestion();
  } else {
    // Back to domain intro
    session.currentQuestionIndex = -1;
    saveSession(session);
    showDomainIntro();
  }
}

async function generateDomainFollowUps() {
  const session = state.session;
  const domain = DOMAINS[session.currentDomainIndex];
  const answers = session.answers[domain.id] || [];

  if (!state.client || answers.length === 0) {
    completeDomain();
    return;
  }

  // Show loading
  $('#domainIntro').style.display = 'none';
  $('#questionDisplay').style.display = 'none';
  $('#followupLoading').style.display = '';

  try {
    const followUps = await generateFollowUps(
      answers.map(a => ({ question: a.question, answer: a.answer })),
      { id: domain.id, name: domain.name, description: domain.description },
      state.client
    );

    if (followUps && followUps.length > 0) {
      session.followUpQuestions[domain.id] = followUps;
      session.currentQuestionIndex = domain.questions.length; // First follow-up
      state.showingFollowups = true;
      saveSession(session);
      showQuestion();
    } else {
      completeDomain();
    }
  } catch (e) {
    console.error('Follow-up generation failed:', e);
    toast('Follow-up generation failed, continuing to next domain', 'error');
    completeDomain();
  }
}

function skipFollowUps() {
  saveCurrentAnswer();
  completeDomain();
}

function completeDomain() {
  const session = state.session;
  const domain = DOMAINS[session.currentDomainIndex];

  session.domainStatus[domain.id] = 'complete';
  state.showingFollowups = false;

  if (session.currentDomainIndex < DOMAINS.length - 1) {
    // Next domain
    session.currentDomainIndex++;
    session.currentQuestionIndex = -1;
    saveSession(session);
    showDomainIntro();
  } else {
    // All domains done
    saveSession(session);
    showReview();
  }
}

function updateNavCounter() {
  const session = state.session;
  const domain = DOMAINS[session.currentDomainIndex];
  const answeredInDomain = (session.answers[domain.id] || []).length;
  const totalAnswered = Object.values(session.answers).reduce((sum, arr) => sum + arr.length, 0);

  if (state.showingIntro) {
    $('#navCounter').textContent = `Domain ${session.currentDomainIndex + 1}/${DOMAINS.length} \u00b7 ${totalAnswered} answers total`;
  } else {
    $('#navCounter').textContent = `${answeredInDomain} answered \u00b7 ${totalAnswered} total`;
  }
}

// --- Review Screen ---

function showReview() {
  navigateTo('review');
  const session = state.session;
  const container = $('#reviewDomains');
  container.innerHTML = '';

  for (const domain of DOMAINS) {
    const answers = session.answers[domain.id] || [];
    if (answers.length === 0) continue;

    const section = document.createElement('div');
    section.className = 'review-domain';
    section.innerHTML = `
      <div class="review-domain-header">
        <div class="review-domain-title">
          ${domain.icon} ${escapeHtml(domain.name)}
          <span class="review-domain-count">${answers.length} answers</span>
        </div>
        <span class="review-domain-toggle">\u25BE</span>
      </div>
      <div class="review-domain-body"></div>
    `;

    const body = section.querySelector('.review-domain-body');
    answers.forEach((a, ai) => {
      const qa = document.createElement('div');
      qa.className = 'review-qa';
      qa.innerHTML = `
        <div class="review-question ${a.isFollowUp ? 'follow-up' : ''}">${escapeHtml(a.question)}</div>
        <textarea class="review-answer-textarea" data-domain="${domain.id}" data-index="${ai}">${escapeHtml(a.answer)}</textarea>
      `;
      body.appendChild(qa);
    });

    // Toggle expand
    section.querySelector('.review-domain-header').addEventListener('click', () => {
      section.classList.toggle('expanded');
    });

    container.appendChild(section);
  }

  // Save edits on blur
  container.addEventListener('focusout', (e) => {
    if (e.target.classList.contains('review-answer-textarea')) {
      const domainId = e.target.dataset.domain;
      const index = parseInt(e.target.dataset.index, 10);
      const newAnswer = e.target.value.trim();
      const answers = session.answers[domainId];
      if (answers && answers[index]) {
        answers[index].answer = newAnswer;
        answers[index].timestamp = new Date().toISOString();
        saveSession(session);
      }
    }
  });
}

// --- Synthesis ---

async function startSynthesis() {
  if (!state.client) {
    toast('No LLM connection. Go back to setup.', 'error');
    return;
  }

  navigateTo('synthesizing');
  const session = state.session;

  const steps = $$('.synth-step');

  try {
    // Step 1: Universal profile
    setStepState(steps[0], 'active');
    $('#synthStatus').textContent = 'Generating universal alignment profile...';

    const universal = await synthesizeUniversalProfile(
      session.answers,
      DOMAINS,
      session.config.userName,
      state.client
    );
    session.generatedProfiles.universal = universal;
    saveSession(session);
    setStepState(steps[0], 'done');

    // Step 2: SOUL.md section
    setStepState(steps[1], 'active');
    $('#synthStatus').textContent = 'Generating SOUL.md section...';

    const soul = await synthesizeSoulSection(
      session.answers,
      DOMAINS,
      session.config.userName,
      state.client
    );
    session.generatedProfiles.soul = soul;
    saveSession(session);
    setStepState(steps[1], 'done');

    $('#synthStatus').textContent = 'Done!';
    setTimeout(() => showPreview(), 500);

  } catch (e) {
    console.error('Synthesis failed:', e);
    toast('Profile generation failed: ' + e.message, 'error');
    $('#synthStatus').textContent = 'Generation failed. Try again from review.';

    // If we got the universal but not soul, still show what we have
    if (session.generatedProfiles.universal) {
      setTimeout(() => showPreview(), 1500);
    }
  }
}

function setStepState(el, stepState) {
  el.classList.remove('active', 'done');
  el.classList.add(stepState);
  const icon = el.querySelector('.synth-step-icon');
  if (stepState === 'active') icon.textContent = '\u25CB';
  else if (stepState === 'done') icon.textContent = '\u2713';
}

// --- Preview ---

function showPreview() {
  navigateTo('preview');
  const session = state.session;

  if (session.generatedProfiles.universal) {
    $('#previewUniversal').innerHTML = renderMarkdown(session.generatedProfiles.universal);
  } else {
    $('#previewUniversal').innerHTML = '<p style="color: var(--text-dim)">No universal profile generated.</p>';
  }

  if (session.generatedProfiles.soul) {
    $('#previewSoul').innerHTML = renderMarkdown(session.generatedProfiles.soul);
  } else {
    $('#previewSoul').innerHTML = '<p style="color: var(--text-dim)">No SOUL.md section generated.</p>';
  }
}

function switchPreviewTab(tab) {
  $$('.preview-tab').forEach(t => t.classList.remove('active'));
  $$(`.preview-tab[data-tab="${tab}"]`).forEach(t => t.classList.add('active'));
  $$('.preview-pane').forEach(p => p.classList.remove('active'));
  $$(`[data-pane="${tab}"]`).forEach(p => p.classList.add('active'));
}

// --- Export / Copy ---

function getActiveTab() {
  const active = $('.preview-tab.active');
  return active ? active.dataset.tab : 'universal';
}

function getProfileContent(type) {
  const session = state.session;
  if (!session) return '';
  if (type === 'soul') return session.generatedProfiles.soul || '';
  return session.generatedProfiles.universal || '';
}

function copyActiveProfile() {
  copyProfile(getActiveTab());
}

function downloadActiveProfile() {
  downloadProfile(getActiveTab());
}

async function copyProfile(type) {
  const content = getProfileContent(type);
  if (!content) {
    toast('No profile to copy', 'error');
    return;
  }
  try {
    await navigator.clipboard.writeText(content);
    toast('Copied to clipboard!', 'success');

    // Visual feedback
    const btnId = type === 'soul' ? 'btnCopySoul' : 'btnCopyUniversal';
    const btn = $(`#${btnId}`);
    if (btn) {
      btn.classList.add('copied');
      setTimeout(() => btn.classList.remove('copied'), 2000);
    }
  } catch (e) {
    toast('Copy failed. Try selecting the text manually.', 'error');
  }
}

function downloadProfile(type) {
  const content = getProfileContent(type);
  if (!content) {
    toast('No profile to download', 'error');
    return;
  }
  const name = state.session?.config?.userName || 'alignment';
  const filename = type === 'soul'
    ? `${name}-soul-section.md`
    : `${name}-alignment-profile.md`;

  const blob = new Blob([content], { type: 'text/markdown' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  toast(`Downloaded ${filename}`, 'success');
}

// --- Keyboard Navigation ---

function handleKeyboard(e) {
  if (state.currentScreen !== 'interview') return;

  const textarea = document.activeElement;
  const isInTextarea = textarea && textarea.tagName === 'TEXTAREA';

  // Cmd+Enter or Ctrl+Enter always advances
  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
    e.preventDefault();
    handleNext();
    return;
  }

  // Escape goes back
  if (e.key === 'Escape') {
    e.preventDefault();
    handlePrev();
    return;
  }

  // Arrow keys only when not in textarea
  if (!isInTextarea) {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      handleNext();
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      handlePrev();
    }
  }
}

// --- Markdown Renderer (simple) ---

function renderMarkdown(md) {
  if (!md) return '';

  // Strip YAML frontmatter
  let text = md.replace(/^---\n[\s\S]*?\n---\n/, '');

  // Preserve HTML details/summary blocks before escaping
  const detailsBlocks = [];
  text = text.replace(/<details>\s*<summary>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/g, (_, summary, content) => {
    const idx = detailsBlocks.length;
    detailsBlocks.push({ summary, content });
    return `%%DETAILS_${idx}%%`;
  });

  // Code blocks - extract and protect before escaping
  const codeBlocks = [];
  text = text.replace(/```(\w*)\n?([\s\S]*?)```/g, (_, lang, code) => {
    const idx = codeBlocks.length;
    codeBlocks.push(escapeHtml(code.trimEnd()));
    return `%%CODE_${idx}%%`;
  });

  // Escape remaining HTML
  text = escapeHtml(text);

  // Headers
  text = text.replace(/^### (.+)$/gm, '<h3>$1</h3>');
  text = text.replace(/^## (.+)$/gm, '<h2>$1</h2>');
  text = text.replace(/^# (.+)$/gm, '<h1>$1</h1>');

  // Bold and italic
  text = text.replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>');
  text = text.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  text = text.replace(/\*(.+?)\*/g, '<em>$1</em>');

  // Inline code
  text = text.replace(/`([^`]+)`/g, '<code>$1</code>');

  // Horizontal rules
  text = text.replace(/^---$/gm, '<hr>');

  // Lists
  text = text.replace(/^(\s*)[-*] (.+)$/gm, '$1<li>$2</li>');
  text = text.replace(/((?:<li>.*<\/li>\n?)+)/g, '<ul>$1</ul>');

  // Paragraphs (lines not already wrapped in tags or placeholders)
  text = text.replace(/^(?!<[huplod]|%%|$)(.+)$/gm, '<p>$1</p>');

  // Restore code blocks
  text = text.replace(/%%CODE_(\d+)%%/g, (_, idx) => `<pre><code>${codeBlocks[idx]}</code></pre>`);

  // Restore details blocks
  text = text.replace(/%%DETAILS_(\d+)%%/g, (_, idx) => {
    const block = detailsBlocks[idx];
    const innerHtml = renderMarkdown(block.content);
    return `<details><summary>${escapeHtml(block.summary.trim())}</summary>${innerHtml}</details>`;
  });

  // Clean up extra newlines
  text = text.replace(/\n{3,}/g, '\n\n');

  return text;
}

// --- Utilities ---

function escapeHtml(str) {
  if (!str) return '';
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric'
  });
}

// --- Init ---

function init() {
  setupEventListeners();

  // Check for existing sessions
  const activeId = getActiveSession();
  if (activeId) {
    const session = loadSession(activeId);
    if (session) {
      state.session = session;
    }
  }
  refreshSessionList();
}

document.addEventListener('DOMContentLoaded', init);
