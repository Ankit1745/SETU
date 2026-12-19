/**
 * SETU Admin AI Agent Engine (Controlled Self-Coding, Defensive Security, GitHub PR & Ops Employee)
 * =================================================================================================
 * Security & Control Guarantees:
 * - Strictly isolated to verified ADMIN JWT sessions (and constant-time webhook secret for GitHub Cron).
 * - NEVER commits directly to main/production: all code modifications go to a feature branch -> Draft/Open PR
 *   for Vercel Preview & Admin 1-click Merge/Reject control.
 * - NEVER grants ADMIN roles automatically; KYC access triage prepares recommendations + 1-click actions.
 * - Encrypts any Admin-stored API tokens at rest via AES-256-GCM; NEVER echoes raw secrets back to clients.
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { validateAadhaarVerhoeff, INDIAN_MOBILE_REGEX } = require('../shared/kycValidators');
const { buildAdminSecurityAndAuditReport } = require('./adminHeroEngine');

const ROOT_DIR = path.join(__dirname, '..');

const BLOCKED_PATH_PATTERNS = [
  /(^|\/)\./, // dot-paths except explicit .github/workflows
  /node_modules\//i,
  /\.env/i,
  /package-lock\.json$/i,
  /dist\//i,
  /\.expo\//i,
  /backend\/database\.json/i,
  /backend\/uploads\//i,
  /\.(png|jpe?g|webp|gif|ico|ttf|otf|woff2?|mp4|mp3|pdf|pptx|xlsx|pem|key|p12)$/i,
];

function normalizeRepoPath(rawPath = '') {
  return String(rawPath || '')
    .replace(/\\/g, '/')
    .replace(/^\/+/, '')
    .trim();
}

function isAllowedRepoPath(rawPath = '') {
  const rel = normalizeRepoPath(rawPath);
  if (!rel || rel.length > 220 || rel.includes('..') || rel.includes('\0')) return false;
  if (rel.startsWith('.github/workflows/') && /\.ya?ml$/i.test(rel)) return true;
  for (const rx of BLOCKED_PATH_PATTERNS) {
    if (rx.test(rel)) return false;
  }
  return /^(App\.tsx|index\.js|app\.json|vercel\.json|package\.json|tsconfig\.json|\.env\.example|(?:src|backend|shared|api|scripts)\/.+\.(?:ts|tsx|js|jsx|py|json|md))$/i.test(
    rel
  );
}

function deriveEncryptionKey() {
  const seed =
    String(process.env.JWT_SECRET || '').trim() ||
    String(process.env.ADMIN_SECRET_KEY || '').trim() ||
    'setu-ephemeral-agent-storage-seed';
  return crypto.createHash('sha256').update(`setu-agent-aes:${seed}`).digest();
}

function encryptSecret(plaintext = '') {
  const clean = String(plaintext || '').trim();
  if (!clean) return '';
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', deriveEncryptionKey(), iv);
  const enc = Buffer.concat([cipher.update(clean, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString('hex')}:${tag.toString('hex')}:${enc.toString('hex')}`;
}

function decryptSecret(payload = '') {
  const raw = String(payload || '').trim();
  if (!raw) return '';
  if (!raw.startsWith('v1:')) return raw;
  const parts = raw.split(':');
  if (parts.length !== 4) return '';
  try {
    const [, ivHex, tagHex, dataHex] = parts;
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      deriveEncryptionKey(),
      Buffer.from(ivHex, 'hex')
    );
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const dec = Buffer.concat([decipher.update(Buffer.from(dataHex, 'hex')), decipher.final()]);
    return dec.toString('utf8');
  } catch {
    return '';
  }
}

function maskTokenHint(token = '') {
  const t = String(token || '').trim();
  if (!t) return '';
  if (t.length <= 8) return '****';
  return `${t.slice(0, 4)}...${t.slice(-4)}`;
}

async function loadAgentConfig({ getDbStatus, models, readLocalDb, cleanSecret }) {
  let stored = {};
  try {
    if (getDbStatus().isMongoConnected && models.PlatformConfig) {
      const doc = await models.PlatformConfig.findOne({ key: 'admin_agent_config_v1' }).lean();
      if (doc && doc.value) stored = doc.value;
    } else {
      const localData = readLocalDb();
      stored = localData?.platformConfig?.adminAgentConfig || {};
    }
  } catch {
    stored = {};
  }

  const githubToken =
    decryptSecret(stored.githubTokenEnc) || cleanSecret(process.env.GITHUB_TOKEN || '');
  const githubRepo =
    String(stored.githubRepo || '').trim() ||
    cleanSecret(process.env.GITHUB_REPO || '') ||
    'Ankit1745/SETU';
  const baseBranch =
    String(stored.baseBranch || '').trim() ||
    cleanSecret(process.env.GITHUB_BASE_BRANCH || '') ||
    'main';

  const localOllamaUrl =
    String(stored.localOllamaUrl || '').trim() ||
    cleanSecret(process.env.LOCAL_OLLAMA_URL || '');
  const localOllamaModel =
    String(stored.localOllamaModel || '').trim() ||
    cleanSecret(process.env.LOCAL_OLLAMA_MODEL || '') ||
    'qwen2.5-coder:1.5b';

  return {
    github: {
      token: githubToken,
      repo: githubRepo,
      baseBranch,
      configured: Boolean(githubToken && /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(githubRepo)),
    },
    localAi: {
      ollamaUrl: localOllamaUrl,
      ollamaModel: localOllamaModel,
      configured: Boolean(localOllamaUrl),
    },
    llmKeys: {
      gemini: decryptSecret(stored.geminiKeyEnc) || cleanSecret(process.env.GEMINI_API_KEY || ''),
      groq: decryptSecret(stored.groqKeyEnc) || cleanSecret(process.env.GROQ_API_KEY || ''),
      openRouter:
        decryptSecret(stored.openRouterKeyEnc) || cleanSecret(process.env.OPENROUTER_API_KEY || ''),
      cerebras:
        decryptSecret(stored.cerebrasKeyEnc) || cleanSecret(process.env.CEREBRAS_API_KEY || ''),
      githubModels: githubToken,
      localOllamaUrl,
      localOllamaModel,
    },
    updatedAt: stored.updatedAt || null,
  };
}

async function saveAgentConfig(
  { getDbStatus, models, readLocalDb, writeLocalDb },
  updates = {},
  actorName = 'ADMIN'
) {
  let existing = {};
  try {
    if (getDbStatus().isMongoConnected && models.PlatformConfig) {
      const doc = await models.PlatformConfig.findOne({ key: 'admin_agent_config_v1' }).lean();
      if (doc && doc.value) existing = doc.value;
    } else {
      const localData = readLocalDb();
      existing = localData?.platformConfig?.adminAgentConfig || {};
    }
  } catch {
    existing = {};
  }

  const next = {
    ...existing,
    githubRepo:
      typeof updates.githubRepo === 'string' && updates.githubRepo.trim()
        ? updates.githubRepo.trim()
        : existing.githubRepo || 'Ankit1745/SETU',
    baseBranch:
      typeof updates.baseBranch === 'string' && updates.baseBranch.trim()
        ? updates.baseBranch.trim()
        : existing.baseBranch || 'main',
    updatedBy: actorName,
    updatedAt: new Date().toISOString(),
  };

  if (typeof updates.githubToken === 'string' && updates.githubToken.trim()) {
    next.githubTokenEnc = encryptSecret(updates.githubToken.trim());
  }
  if (typeof updates.geminiApiKey === 'string' && updates.geminiApiKey.trim()) {
    next.geminiKeyEnc = encryptSecret(updates.geminiApiKey.trim());
  }
  if (typeof updates.groqApiKey === 'string' && updates.groqApiKey.trim()) {
    next.groqKeyEnc = encryptSecret(updates.groqApiKey.trim());
  }
  if (typeof updates.openRouterApiKey === 'string' && updates.openRouterApiKey.trim()) {
    next.openRouterKeyEnc = encryptSecret(updates.openRouterApiKey.trim());
  }
  if (typeof updates.cerebrasApiKey === 'string' && updates.cerebrasApiKey.trim()) {
    next.cerebrasKeyEnc = encryptSecret(updates.cerebrasApiKey.trim());
  }
  if (typeof updates.localOllamaUrl === 'string') {
    const cleanUrl = updates.localOllamaUrl.trim().replace(/\/+$/, '');
    if (!cleanUrl || /^https?:\/\/[A-Za-z0-9.:_-]+/i.test(cleanUrl)) {
      next.localOllamaUrl = cleanUrl;
    }
  }
  if (typeof updates.localOllamaModel === 'string' && updates.localOllamaModel.trim()) {
    next.localOllamaModel = updates.localOllamaModel.trim().slice(0, 80);
  }

  if (getDbStatus().isMongoConnected && models.PlatformConfig) {
    await models.PlatformConfig.updateOne(
      { key: 'admin_agent_config_v1' },
      { $set: { key: 'admin_agent_config_v1', value: next, updatedBy: actorName, updatedAt: new Date() } },
      { upsert: true }
    );
  }
  const localData = readLocalDb();
  if (!localData.platformConfig || typeof localData.platformConfig !== 'object') {
    localData.platformConfig = {};
  }
  localData.platformConfig.adminAgentConfig = next;
  writeLocalDb(localData);
  return next;
}

async function githubApiRequest(githubCfg, endpointPath, { method = 'GET', body = null } = {}) {
  if (!githubCfg?.token || !githubCfg?.repo) {
    return { ok: false, status: 400, error: 'GitHub Token या Repo कॉन्फ़िगर नहीं है।' };
  }
  const [owner, repo] = githubCfg.repo.split('/');
  if (!owner || !repo) {
    return { ok: false, status: 400, error: 'अमान्य GitHub Repo नाम (उदा. owner/repo)।' };
  }
  const url = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}${endpointPath}`;
  const resp = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${githubCfg.token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'SETU-Admin-Agent/1.0',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  const data = await resp.json().catch(() => null);
  if (!resp.ok) {
    return {
      ok: false,
      status: resp.status,
      error: data?.message || `GitHub API HTTP ${resp.status}`,
      data,
    };
  }
  return { ok: true, status: resp.status, data };
}

function listLocalRepoFiles(prefixFilter = '') {
  const roots = ['src', 'backend', 'shared', 'api', 'scripts', '.github'];
  const files = ['App.tsx', 'package.json', 'vercel.json', '.env.example'].filter((f) =>
    fs.existsSync(path.join(ROOT_DIR, f))
  );
  const walk = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (['node_modules', '.git', 'dist', '.expo', 'uploads'].includes(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else {
        const rel = normalizeRepoPath(path.relative(ROOT_DIR, full));
        if (isAllowedRepoPath(rel)) files.push(rel);
      }
    }
  };
  for (const r of roots) walk(path.join(ROOT_DIR, r));
  const cleanPrefix = normalizeRepoPath(prefixFilter).toLowerCase();
  const filtered = cleanPrefix ? files.filter((f) => f.toLowerCase().includes(cleanPrefix)) : files;
  return Array.from(new Set(filtered)).sort().slice(0, 220);
}

async function listRepoFilesSmart(githubCfg, prefixFilter = '') {
  const localFiles = listLocalRepoFiles(prefixFilter);
  if (localFiles.length > 5) return { files: localFiles, source: 'workspace' };

  if (githubCfg?.configured) {
    const treeRes = await githubApiRequest(
      githubCfg,
      `/git/trees/${encodeURIComponent(githubCfg.baseBranch)}?recursive=1`
    );
    if (treeRes.ok && Array.isArray(treeRes.data?.tree)) {
      const cleanPrefix = normalizeRepoPath(prefixFilter).toLowerCase();
      const ghFiles = treeRes.data.tree
        .filter((n) => n.type === 'blob' && isAllowedRepoPath(n.path))
        .map((n) => n.path)
        .filter((p) => (!cleanPrefix ? true : p.toLowerCase().includes(cleanPrefix)))
        .slice(0, 220);
      return { files: ghFiles, source: 'github' };
    }
  }
  return { files: localFiles, source: 'workspace' };
}

async function readRepoFileSmart(githubCfg, relPath) {
  const clean = normalizeRepoPath(relPath);
  if (!isAllowedRepoPath(clean)) {
    return { ok: false, error: `सुरक्षा नीति के कारण यह फ़ाइल पठनीय नहीं है: ${clean}` };
  }
  // Prefer GitHub latest head when configured so edits match live branch
  if (githubCfg?.configured) {
    const res = await githubApiRequest(
      githubCfg,
      `/contents/${clean.split('/').map(encodeURIComponent).join('/')}?ref=${encodeURIComponent(githubCfg.baseBranch)}`
    );
    if (res.ok && res.data?.content) {
      const content = Buffer.from(res.data.content, 'base64').toString('utf8');
      return { ok: true, path: clean, content, sha: res.data.sha, source: 'github' };
    }
  }
  const abs = path.join(ROOT_DIR, clean);
  if (!abs.startsWith(ROOT_DIR) || !fs.existsSync(abs)) {
    return { ok: false, error: `फ़ाइल नहीं मिली: ${clean}` };
  }
  const content = fs.readFileSync(abs, 'utf8');
  return { ok: true, path: clean, content, sha: '', source: 'workspace' };
}

function pickRelevantFilesForInstruction(instruction = '', allFiles = [], explicitPaths = []) {
  const chosen = [];
  for (const ep of explicitPaths || []) {
    const norm = normalizeRepoPath(ep);
    if (isAllowedRepoPath(norm) && !chosen.includes(norm)) chosen.push(norm);
  }
  const low = String(instruction || '').toLowerCase();
  const hints = [
    { rx: /home|customer|ग्राहक|कार्ड|search|turnkey/, path: 'src/screens/CustomerHome.tsx' },
    { rx: /header|nav|मेनू|ऊपर/, path: 'src/components/Header.tsx' },
    { rx: /bottom|बॉटम|mobile/, path: 'src/components/BottomNavBar.tsx' },
    { rx: /partner|onboarding|form|फ़ॉर्म|कारीगर रजिस्ट्रेशन/, path: 'src/components/PartnerRegistrationModal.tsx' },
    { rx: /contractor|dashboard|पार्टनर डैशबोर्ड|लीड/, path: 'src/screens/ContractorDashboard.tsx' },
    { rx: /job|vacancy|वैकेंसी|नौकरी/, path: 'src/components/JobBidsModal.tsx' },
    { rx: /admin|hero|एडमिन|agent/, path: 'src/screens/AdminDashboard.tsx' },
    { rx: /backend|api|server|security|rate|jwt|auth/, path: 'backend/server.js' },
    { rx: /kyc|aadhaar|pan|gst/, path: 'shared/kycValidators.js' },
    { rx: /match|skill|tag/, path: 'src/utils/skillMatching.ts' },
    { rx: /transl|lang|hindi|hinglish|भाषा/, path: 'src/i18n/translations.ts' },
  ];
  for (const h of hints) {
    if (chosen.length >= 3) break;
    if (h.rx.test(low) && !chosen.includes(h.path) && allFiles.includes(h.path)) {
      chosen.push(h.path);
    }
  }
  if (chosen.length === 0 && allFiles.length > 0) {
    for (const fallback of ['src/screens/AdminDashboard.tsx', 'backend/adminHeroEngine.js']) {
      if (allFiles.includes(fallback) && !chosen.includes(fallback)) chosen.push(fallback);
    }
  }
  return chosen.slice(0, 3);
}

function parseLooseJson(raw = '') {
  const txt = String(raw || '').replace(/^\uFEFF/, '').trim();
  if (!txt) return null;
  const fenced = txt.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const candidate = fenced ? fenced[1].trim() : txt;
  try {
    return JSON.parse(candidate);
  } catch {
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(candidate.slice(start, end + 1).replace(/,\s*([}\]])/g, '$1'));
      } catch {
        return null;
      }
    }
    return null;
  }
}

async function callOpenAiCompatibleText({ endpointUrl, apiKey, model, systemPrompt, userPrompt, extraHeaders = {}, timeoutMs = 22000 }) {
  const headers = { 'Content-Type': 'application/json', ...extraHeaders };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
  const resp = await fetch(endpointUrl, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model,
      temperature: 0.25,
      max_tokens: 4096,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt.slice(0, 26000) },
      ],
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    return { ok: false, error: `HTTP ${resp.status} ${errText.slice(0, 140)}` };
  }
  const data = await resp.json().catch(() => null);
  const content = data?.choices?.[0]?.message?.content || '';
  if (!content.trim()) return { ok: false, error: 'Empty response from provider' };
  return { ok: true, text: content };
}

function getRuntimeHardwareProfile() {
  const totalRamMb = Math.round(os.totalmem() / (1024 * 1024));
  const freeRamMb = Math.round(os.freemem() / (1024 * 1024));
  const cpus = os.cpus() || [];
  const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
  return {
    platform: os.platform(),
    arch: os.arch(),
    isServerless,
    environmentLabelHi: isServerless
      ? 'Vercel क्लाउड सर्वर (ऑफ़लाइन लैपटॉप AI सिर्फ़ लोकल PC पर चलता है)'
      : 'लोकल कंप्यूटर / सर्वर (Local Laptop AI समर्थित)',
    cpuModel: cpus[0]?.model || 'CPU',
    cpuCores: cpus.length || 1,
    totalRamMb,
    freeRamMb,
    localLlmReady: !isServerless && freeRamMb >= 1000,
    recommendedLaptopModel: totalRamMb <= 10240 ? 'qwen2.5-coder:1.5b' : 'qwen2.5-coder:7b',
  };
}

function isSafeOllamaUrl(rawUrl = '') {
  try {
    const u = new URL(rawUrl.trim());
    if (!['http:', 'https:'].includes(u.protocol)) return false;
    const h = u.hostname.toLowerCase();
    // Allow localhost/loopback ONLY when NOT running on multi-tenant serverless; allow HTTPS tunnels anywhere
    if (h === 'localhost' || h === '127.0.0.1') {
      return !Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
    }
    return u.protocol === 'https:' && !/^(10\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h);
  } catch {
    return false;
  }
}

/**
 * Multi-Provider Free Admin Coding & Strategy Router (Zero artificial topic blocks; ₹0 cascade + Optional 8GB Local Ollama)
 */
async function callAdminAgentLlm({ systemPrompt, userPrompt, llmKeys }) {
  const attempts = [];
  const hw = getRuntimeHardwareProfile();

  // 0. Optional Local / Tunnel Ollama Engine (Adaptive RAM Guard: only if >= 1000 MB free RAM when local)
  if (llmKeys?.localOllamaUrl && isSafeOllamaUrl(llmKeys.localOllamaUrl)) {
    const isLocalLoop = /127\.0\.0\.1|localhost/i.test(llmKeys.localOllamaUrl);
    if (!isLocalLoop || hw.localLlmReady) {
      try {
        const res = await callOpenAiCompatibleText({
          endpointUrl: `${llmKeys.localOllamaUrl.replace(/\/$/, '')}/v1/chat/completions`,
          apiKey: '',
          model: llmKeys.localOllamaModel || 'qwen2.5-coder:1.5b',
          systemPrompt,
          userPrompt: userPrompt.slice(0, 12000),
          timeoutMs: 28000,
        });
        if (res.ok) {
          const parsed = parseLooseJson(res.text);
          if (parsed) return { ok: true, provider: `Local Ollama (${llmKeys.localOllamaModel || '1.5b'})`, parsed, attempts };
          attempts.push('local-ollama: non-JSON output');
        } else {
          attempts.push(`local-ollama: ${res.error}`);
        }
      } catch (e) {
        attempts.push(`local-ollama: ${e.message}`);
      }
    } else {
      attempts.push(`local-ollama: skipped (free RAM ${hw.freeRamMb}MB < 1000MB)`);
    }
  }

  // 1. Google Gemini Free Tier (Best 1M context window for code files)
  if (llmKeys?.gemini && !/your_gemini/i.test(llmKeys.gemini)) {
    for (const model of ['gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite']) {
      try {
        const resp = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': llmKeys.gemini },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemPrompt }] },
              contents: [{ parts: [{ text: userPrompt.slice(0, 45000) }] }],
              generationConfig: {
                response_mime_type: 'application/json',
                temperature: 0.25,
                maxOutputTokens: 6144,
              },
            }),
            signal: AbortSignal.timeout(25000),
          }
        );
        if (resp.ok) {
          const data = await resp.json().catch(() => null);
          const raw = (data?.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('\n');
          const parsed = parseLooseJson(raw);
          if (parsed) return { ok: true, provider: `Gemini (${model})`, parsed, attempts };
          attempts.push(`${model}: non-JSON output`);
        } else {
          attempts.push(`${model}: HTTP ${resp.status}`);
        }
      } catch (e) {
        attempts.push(`${model}: ${e.message}`);
      }
    }
  }

  // 2. GitHub Models Free Inference (Reuses GITHUB_TOKEN cleanly at ₹0)
  if (llmKeys?.githubModels) {
    for (const model of ['gpt-4o-mini', 'Llama-3.3-70B-Instruct']) {
      try {
        const res = await callOpenAiCompatibleText({
          endpointUrl: 'https://models.inference.ai.azure.com/chat/completions',
          apiKey: llmKeys.githubModels,
          model,
          systemPrompt,
          userPrompt,
        });
        if (res.ok) {
          const parsed = parseLooseJson(res.text);
          if (parsed) return { ok: true, provider: `GitHub Models (${model})`, parsed, attempts };
          attempts.push(`github:${model}: non-JSON`);
        } else {
          attempts.push(`github:${model}: ${res.error}`);
        }
      } catch (e) {
        attempts.push(`github:${model}: ${e.message}`);
      }
    }
  }

  // 3. Groq + Cerebras + OpenRouter Free Cascade
  const openProviders = [];
  if (llmKeys?.groq) {
    openProviders.push({
      name: 'Groq (Llama-3.3-70B)',
      url: 'https://api.groq.com/openai/v1/chat/completions',
      key: llmKeys.groq,
      model: 'llama-3.3-70b-versatile',
    });
  }
  if (llmKeys?.cerebras) {
    openProviders.push({
      name: 'Cerebras (Llama-3.3-70B)',
      url: 'https://api.cerebras.ai/v1/chat/completions',
      key: llmKeys.cerebras,
      model: 'llama3.3-70b',
    });
  }
  if (llmKeys?.openRouter) {
    openProviders.push(
      {
        name: 'OpenRouter (Qwen-2.5-Coder-32B Free)',
        url: 'https://openrouter.ai/api/v1/chat/completions',
        key: llmKeys.openRouter,
        model: 'qwen/qwen-2.5-coder-32b-instruct:free',
      },
      {
        name: 'OpenRouter (Llama-3.3-70B Free)',
        url: 'https://openrouter.ai/api/v1/chat/completions',
        key: llmKeys.openRouter,
        model: 'meta-llama/llama-3.3-70b-instruct:free',
      }
    );
  }
  openProviders.push({
    name: 'Pollinations Free AI',
    url: 'https://text.pollinations.ai/openai',
    key: '',
    model: 'openai',
  });

  for (const prov of openProviders) {
    try {
      const res = await callOpenAiCompatibleText({
        endpointUrl: prov.url,
        apiKey: prov.key,
        model: prov.model,
        systemPrompt,
        userPrompt,
      });
      if (res.ok) {
        const parsed = parseLooseJson(res.text);
        if (parsed) return { ok: true, provider: prov.name, parsed, attempts };
        attempts.push(`${prov.name}: non-JSON`);
      } else {
        attempts.push(`${prov.name}: ${res.error}`);
      }
    } catch (e) {
      attempts.push(`${prov.name}: ${e.message}`);
    }
  }

  return { ok: false, provider: 'Deterministic Fallback', attempts, parsed: null };
}

async function generateAdminCodeProposal({
  instruction = '',
  targetPaths = [],
  mode = 'CODE',
  githubCfg,
  llmKeys,
  codeInspectionSummary = '',
}) {
  const { files: allFiles } = await listRepoFilesSmart(githubCfg, '');
  const selectedPaths = pickRelevantFilesForInstruction(instruction, allFiles, targetPaths);
  const fileSnippets = [];
  for (const p of selectedPaths) {
    const f = await readRepoFileSmart(githubCfg, p);
    if (f.ok) {
      const lines = f.content.split(/\r?\n/);
      // Keep snippets focused so prompt fits cleanly inside free tier limits
      const capped = lines.length > 420 ? `${lines.slice(0, 420).join('\n')}\n... [truncated ${lines.length - 420} lines]` : f.content;
      fileSnippets.push(`### FILE: ${p} (${lines.length} lines)\n\`\`\`\n${capped}\n\`\`\``);
    }
  }

  const systemPrompt = [
    'You are SETU-HERO Admin Engineering Agent — the private Principal Engineer & Security Guardian for the SETU Marketplace (React Native/Expo + Express + MongoDB + Vercel).',
    'The verified Admin Boss owns this codebase and wants clear Hindi/Hinglish explanations plus clean, bug-free production code patches.',
    'STRICT SECURITY RULES:',
    '1. Never propose deleting databases, disabling authentication, weakening JWT checks, or removing KYC verification.',
    '2. For edits, only modify allowed repo paths from REPO_FILES_LIST.',
    '3. Keep each file edit surgical and syntactically valid. Only include filesToEdit when the prompt explicitly asks to write/modify/add/remove code or fix a bug; for questions/audits return filesToEdit: [].',
    '4. When proposing file content in newContent, output the COMPLETE valid updated file (never omit sections with "...rest of code...") UNLESS file is >450 lines where you should return a smaller modular helper file to CREATE plus exact explanation.',
    'Respond STRICTLY with ONE valid JSON object matching schema:',
    '{',
    '  "summaryHi": "Detailed Hindi/Hinglish answer explaining exact findings, code changes, or protection steps",',
    '  "riskLevel": "LOW" | "MEDIUM" | "HIGH",',
    '  "prTitle": "feat/fix concise PR title",',
    '  "filesToEdit": [{ "path": "relative/path.ts", "action": "EDIT" | "CREATE", "reasonHi": "क्यों बदलें", "newContent": "full file content" }],',
    '  "securityNotes": ["defensive check 1"],',
    '  "upgradeIdeas": ["concrete business/tech improvement idea"]',
    '}',
  ].join('\n');

  const userPrompt = [
    `MODE: ${mode}`,
    `ADMIN INSTRUCTION: ${instruction}`,
    codeInspectionSummary ? `SYSTEM SUMMARY: ${codeInspectionSummary}` : '',
    `REPO_FILES_SAMPLE (${allFiles.length} total):\n${allFiles.slice(0, 90).join('\n')}`,
    fileSnippets.length > 0 ? `\nREAD FILES CONTEXT:\n${fileSnippets.join('\n\n')}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  const aiResult = await callAdminAgentLlm({ systemPrompt, userPrompt, llmKeys });
  if (aiResult.ok && aiResult.parsed) {
    const rawEdits = Array.isArray(aiResult.parsed.filesToEdit) ? aiResult.parsed.filesToEdit : [];
    const safeEdits = rawEdits
      .filter(
        (ed) =>
          ed &&
          isAllowedRepoPath(ed.path) &&
          typeof ed.newContent === 'string' &&
          ed.newContent.trim().length > 20 &&
          !/\.\.\.\s*(?:rest|existing)\s+of\s+code/i.test(ed.newContent)
      )
      .slice(0, 5)
      .map((ed) => ({
        path: normalizeRepoPath(ed.path),
        action: ed.action === 'CREATE' ? 'CREATE' : 'EDIT',
        reasonHi: String(ed.reasonHi || 'कोड सुधार / नया फीचर').slice(0, 240),
        newContent: ed.newContent,
      }));

    return {
      success: true,
      provider: aiResult.provider,
      inspectedFiles: selectedPaths,
      summaryHi: String(aiResult.parsed.summaryHi || 'कोड विश्लेषण तैयार है।'),
      riskLevel: ['LOW', 'MEDIUM', 'HIGH'].includes(aiResult.parsed.riskLevel)
        ? aiResult.parsed.riskLevel
        : 'MEDIUM',
      prTitle: String(aiResult.parsed.prTitle || `chore(agent): ${instruction.slice(0, 50)}`),
      filesToEdit: safeEdits,
      securityNotes: Array.isArray(aiResult.parsed.securityNotes) ? aiResult.parsed.securityNotes.slice(0, 6) : [],
      upgradeIdeas: Array.isArray(aiResult.parsed.upgradeIdeas) ? aiResult.parsed.upgradeIdeas.slice(0, 6) : [],
    };
  }

  return {
    success: true,
    provider: 'SETU Local Static Inspector (AI Key Offline)',
    inspectedFiles: selectedPaths,
    summaryHi:
      `⚠️ अभी कोई एक्सटर्नल LLM कुंजी (Gemini / Groq / OpenRouter / GitHub Models) सक्रिय नहीं मिल सकी या रेट-लिमिट पर है (${aiResult.attempts.join('; ') || 'No key'})।\n\n` +
      `📂 मैंने ये संबंधित फ़ाइलें पढ़ी हैं: ${selectedPaths.join(', ') || 'कोडबेस रूट'}।\n` +
      `👉 ऊपर **🔑 Agent Settings** में फ्री **Gemini / Groq / GitHub Token** सेव करते ही मैं पूरा कोड पैच व GitHub PR स्वतः तैयार कर दूँगा।`,
    riskLevel: 'LOW',
    prTitle: `chore(agent): ${instruction.slice(0, 48)}`,
    filesToEdit: [],
    securityNotes: ['हमेशा Draft PR -> Vercel Preview -> 1-Click Merge फ्लो उपयोग करें।'],
    upgradeIdeas: [],
  };
}

async function createGitHubPullRequest({ githubCfg, title, description, edits = [], branchPrefix = 'setu-agent' }) {
  if (!githubCfg?.configured) {
    return {
      ok: false,
      error: 'GitHub Token और Repo (जैसे Ankit1745/SETU) कॉन्फ़िगर करें तभी ऑटो-PR बन पाएगा।',
    };
  }
  const cleanEdits = (edits || []).filter(
    (ed) => ed && isAllowedRepoPath(ed.path) && typeof ed.newContent === 'string' && ed.newContent.trim()
  );
  if (cleanEdits.length === 0) {
    return { ok: false, error: 'कम से कम 1 वैध फ़ाइल बदलाव (edit) आवश्यक है।' };
  }

  const baseRef = await githubApiRequest(
    githubCfg,
    `/git/ref/heads/${encodeURIComponent(githubCfg.baseBranch)}`
  );
  if (!baseRef.ok || !baseRef.data?.object?.sha) {
    return { ok: false, error: baseRef.error || `Base branch '${githubCfg.baseBranch}' नहीं मिली।` };
  }
  const baseSha = baseRef.data.object.sha;
  const branchName = `${branchPrefix}/${Date.now()}`;

  const refCreate = await githubApiRequest(githubCfg, '/git/refs', {
    method: 'POST',
    body: { ref: `refs/heads/${branchName}`, sha: baseSha },
  });
  if (!refCreate.ok) {
    return { ok: false, error: refCreate.error || 'नई Git ब्रांच नहीं बन सकी।' };
  }

  const committedFiles = [];
  for (const ed of cleanEdits) {
    const filePath = normalizeRepoPath(ed.path);
    const encodedPath = filePath.split('/').map(encodeURIComponent).join('/');
    const existingRes = await githubApiRequest(
      githubCfg,
      `/contents/${encodedPath}?ref=${encodeURIComponent(branchName)}`
    );
    const putBody = {
      message: `${title || 'chore(setu-agent): update'} [${filePath}]`,
      content: Buffer.from(ed.newContent, 'utf8').toString('base64'),
      branch: branchName,
      ...(existingRes.ok && existingRes.data?.sha ? { sha: existingRes.data.sha } : {}),
    };
    const putRes = await githubApiRequest(githubCfg, `/contents/${encodedPath}`, {
      method: 'PUT',
      body: putBody,
    });
    if (!putRes.ok) {
      return { ok: false, error: `${filePath} कमिट विफल: ${putRes.error}` };
    }
    committedFiles.push(filePath);
  }

  const prRes = await githubApiRequest(githubCfg, '/pulls', {
    method: 'POST',
    body: {
      title: String(title || 'SETU Admin Agent Update').slice(0, 120),
      head: branchName,
      base: githubCfg.baseBranch,
      body: [
        description || 'Automated patch proposed by SETU Admin AI Agent.',
        '',
        '### Changed Files',
        ...committedFiles.map((f) => `- \`${f}\``),
        '',
        '> 🛡️ **Admin Control Gate:** This PR was generated safely by SETU-HERO Admin Agent and will NEVER reach live production until explicitly approved & merged by Super Admin.',
      ].join('\n'),
    },
  });
  if (!prRes.ok || !prRes.data?.number) {
    return { ok: false, error: prRes.error || 'Pull Request खोलने में त्रुटि आई।' };
  }

  return {
    ok: true,
    pr: {
      number: prRes.data.number,
      title: prRes.data.title,
      url: prRes.data.html_url,
      branch: branchName,
      state: prRes.data.state,
      files: committedFiles,
      createdAt: prRes.data.created_at,
    },
  };
}

async function listAgentPullRequests(githubCfg) {
  if (!githubCfg?.configured) {
    return { ok: true, configured: false, prs: [] };
  }
  const res = await githubApiRequest(githubCfg, '/pulls?state=all&per_page=20&sort=updated&direction=desc');
  if (!res.ok) {
    return { ok: false, configured: true, error: res.error, prs: [] };
  }
  const allPrs = Array.isArray(res.data) ? res.data : [];
  const agentPrs = allPrs
    .filter((p) => /^(setu-agent|setu-doctor)\//.test(String(p.head?.ref || '')))
    .slice(0, 12)
    .map((p) => ({
      number: p.number,
      title: p.title,
      state: p.merged_at ? 'merged' : p.state,
      url: p.html_url,
      branch: p.head?.ref,
      createdAt: p.created_at,
      updatedAt: p.updated_at,
    }));
  return { ok: true, configured: true, prs: agentPrs };
}

async function mergeOrCloseAgentPullRequest({ githubCfg, prNumber, action = 'MERGE' }) {
  if (!githubCfg?.configured) {
    return { ok: false, error: 'GitHub कॉन्फ़िगर नहीं है।' };
  }
  const num = Number(prNumber);
  if (!Number.isInteger(num) || num <= 0) {
    return { ok: false, error: 'अमान्य PR संख्या।' };
  }
  if (action === 'CLOSE') {
    const closeRes = await githubApiRequest(githubCfg, `/pulls/${num}`, {
      method: 'PATCH',
      body: { state: 'closed' },
    });
    if (!closeRes.ok) return { ok: false, error: closeRes.error };
    return { ok: true, state: 'closed', message: `PR #${num} सुरक्षित रूप से बंद किया गया।` };
  }
  const mergeRes = await githubApiRequest(githubCfg, `/pulls/${num}/merge`, {
    method: 'PUT',
    body: {
      merge_method: 'squash',
      commit_title: `Approved by SETU Super Admin (PR #${num})`,
    },
  });
  if (!mergeRes.ok) return { ok: false, error: mergeRes.error || 'PR मर्ज विफल रहा।' };
  return { ok: true, state: 'merged', message: `PR #${num} मुख्य ब्रांच में मर्ज हो गया — Vercel लाइव डिप्लॉय शुरू!` };
}

/**
 * Smart Access Governance ("किसे Access देना है"): Scores every Pending KYC application without auto-granting ADMIN.
 */
function buildSmartKycAccessTriage(snapshot = {}) {
  const kycApplications = Array.isArray(snapshot.kycApplications) ? snapshot.kycApplications : [];
  const users = Array.isArray(snapshot.users) ? snapshot.users : [];
  const contractors = Array.isArray(snapshot.contractors) ? snapshot.contractors : [];

  const phoneCounts = new Map();
  for (const u of users) {
    const p = String(u.phone || '').replace(/\D/g, '').slice(-10);
    if (p) phoneCounts.set(p, (phoneCounts.get(p) || 0) + 1);
  }

  const pendings = kycApplications.filter((k) => String(k.status || '').toUpperCase() === 'PENDING');
  const triaged = pendings.map((kyc) => {
    const cleanPhone = String(kyc.phone || kyc.rawPhone || '').replace(/\D/g, '').slice(-10);
    const full = kyc.fullProfileData || {};
    const docNum = String(kyc.docNumber || full.aadhaar || '').replace(/[\s-]/g, '');
    const docType = String(kyc.docType || '').toUpperCase();
    const matchedPro = contractors.find((c) => c.phone === cleanPhone || c.userId === kyc.userId);

    const reasonsHi = [];
    let score = 40;

    if (INDIAN_MOBILE_REGEX.test(cleanPhone)) {
      score += 20;
    } else {
      reasonsHi.push('अमान्य 10-अंकीय मोबाइल');
    }

    const dupUsers = phoneCounts.get(cleanPhone) || 0;
    let isHighRisk = false;
    if (dupUsers > 1) {
      isHighRisk = true;
      score -= 35;
      reasonsHi.push(`एक ही नंबर पर ${dupUsers} खाते`);
    }

    if (docType.includes('AADHAAR') || /^\d{12}$/.test(docNum)) {
      if (validateAadhaarVerhoeff(docNum)) {
        score += 25;
      } else {
        isHighRisk = true;
        score -= 30;
        reasonsHi.push('आधार Verhoeff चेकसम गलत');
      }
    } else if (docNum.length >= 6) {
      score += 15;
    } else {
      reasonsHi.push('दस्तावेज़ नंबर अधूरा');
    }

    if (kyc.docFilePath || full.kycPhotoUrl) {
      score += 10;
    } else {
      reasonsHi.push('KYC फोटो/ID फाइल अपलोड नहीं');
    }

    if (matchedPro?.category || kyc.tradeOrShop) {
      score += 5;
    } else {
      reasonsHi.push('कार्य श्रेणी अधूरी');
    }

    score = Math.max(0, Math.min(100, score));
    const recommendation = isHighRisk
      ? 'HIGH_RISK_HOLD'
      : score >= 85
      ? 'SAFE_TO_APPROVE'
      : 'NEEDS_CORRECTION';

    return {
      id: kyc.customId || kyc.id || kyc._id,
      name: kyc.name,
      role: kyc.role,
      partnerTier: kyc.partnerTier || matchedPro?.partnerTier || 'SKILLED_WORKER',
      tradeOrShop: kyc.tradeOrShop || matchedPro?.subCategory || matchedPro?.category || 'पार्टनर',
      phone: cleanPhone,
      score,
      recommendation,
      reasonsHi: reasonsHi.length > 0 ? reasonsHi : ['Verhoeff, मोबाइल व दस्तावेज़ पूर्ण'],
      draftSmsHi:
        recommendation === 'NEEDS_CORRECTION'
          ? `SETU: ${kyc.name} जी, कृपया अपनी प्रोफ़ाइल में (${reasonsHi.join(', ')}) अपडेट करें ताकि आपका ब्लू-टिक KYC तुरंत अप्रूव हो सके।`
          : '',
    };
  });

  return {
    totalPending: triaged.length,
    safeCount: triaged.filter((x) => x.recommendation === 'SAFE_TO_APPROVE').length,
    correctionCount: triaged.filter((x) => x.recommendation === 'NEEDS_CORRECTION').length,
    holdCount: triaged.filter((x) => x.recommendation === 'HIGH_RISK_HOLD').length,
    items: triaged,
  };
}

/**
 * Generates SETU Ops & Business Discovery Report + Send-to-Code-Agent Feature Proposals
 */
async function buildDailyAgentReport(snapshot = {}, source = 'ADMIN_MANUAL') {
  const audit = await buildAdminSecurityAndAuditReport({ ...snapshot, runPython: true });
  const kycTriage = buildSmartKycAccessTriage(snapshot);
  const brokenPros = audit.brokenProsCount || 0;
  const turnkeyCount = audit.tierBreakdown?.turnkeyContractors || 0;
  const supplyGaps = Array.isArray(audit.supplyGaps) ? audit.supplyGaps : [];

  const featureProposals = [];
  if (supplyGaps.length > 0) {
    featureProposals.push({
      id: 'prop_gap_campaign',
      titleHi: `डिमांड गैप भर्ती अलर्ट (${supplyGaps.slice(0, 3).join(', ')})`,
      whyHi: `ग्राहक इन श्रेणियों में खोज रहे हैं पर सत्यापित पार्टनर कम हैं — होमपेज पर "तुरंत जुड़ें" बैनर लगाने से बुकिंग बढ़ेगी।`,
      targetFiles: ['src/screens/CustomerHome.tsx'],
      agentInstruction: `CustomerHome में उन खाली श्रेणियों (${supplyGaps.slice(0, 3).join(', ')}) के खाली परिणाम आने पर पार्टनर पोर्टल जॉइनिंग कार्ड और आसान करें।`,
    });
  }
  if (turnkeyCount < 3) {
    featureProposals.push({
      id: 'prop_turnkey_fast_cta',
      titleHi: 'टर्नकी एजेंसी फ़ास्ट ऑनबोर्डिंग बैनर',
      whyHi: `अभी केवल ${turnkeyCount} टर्नकी कंपनियाँ सक्रिय हैं — पार्टनर पोर्टल में टर्नकी एजेंसी जोड़ने पर बड़े प्रोजेक्ट कमीशन बढ़ेंगे।`,
      targetFiles: ['src/components/WorkWithUsModal.tsx', 'src/components/PartnerRegistrationModal.tsx'],
      agentInstruction: 'WorkWithUsModal में Turnkey Company के फ़ायदे (Custom Job Form + Matched Specialists) 2 पंक्तियों में हाइलाइट करें।',
    });
  }
  featureProposals.push({
    id: 'prop_security_hardening',
    titleHi: 'API सुरक्षा व रेट-लिमिट जाँच',
    whyHi: 'रोज़ाना डिफेंसिव सुरक्षा जाँच से पब्लिक पोस्ट/ओटीपी एंडपॉइंट बॉट स्पैम से सुरक्षित रहते हैं।',
    targetFiles: ['backend/server.js'],
    agentInstruction: 'backend/server.js में सार्वजनिक GET/POST रूट्स के रेट-लिमिटर और वैलिडेशन गार्ड्स की समीक्षा करके किसी संभावित कमी का सुधार पैच दें।',
  });

  return {
    generatedAt: new Date().toISOString(),
    source,
    securityScore: audit.overallScore,
    findings: audit.findings || [],
    kycTriage,
    brokenProsCount: brokenPros,
    supplyGaps,
    counts: audit.counts,
    tierBreakdown: audit.tierBreakdown,
    featureProposals,
  };
}

async function loadKillSwitchState({ getDbStatus, models, readLocalDb }) {
  const fallback = { active: false, reason: '', updatedAt: null, updatedBy: '' };
  try {
    if (getDbStatus().isMongoConnected && models.PlatformConfig) {
      const doc = await models.PlatformConfig.findOne({ key: 'admin_agent_kill_switch_v1' }).lean();
      if (doc && doc.value) return { ...fallback, ...doc.value };
    }
    const localData = readLocalDb();
    if (localData?.platformConfig?.adminAgentKillSwitch) {
      return { ...fallback, ...localData.platformConfig.adminAgentKillSwitch };
    }
  } catch (err) {
    console.error('[SETU AdminAgent] Failed to load kill switch state:', err?.message || err);
    return { ...fallback, loadError: true };
  }
  return fallback;
}

async function saveKillSwitchState(
  { getDbStatus, models, readLocalDb, writeLocalDb },
  active,
  reason = '',
  actorName = 'ADMIN'
) {
  const next = {
    active: Boolean(active),
    reason: String(reason || (active ? 'Owner Emergency Pause Activated' : 'Resumed by Owner')).slice(0, 200),
    updatedAt: new Date().toISOString(),
    updatedBy: actorName,
  };
  if (getDbStatus().isMongoConnected && models.PlatformConfig) {
    await models.PlatformConfig.updateOne(
      { key: 'admin_agent_kill_switch_v1' },
      { $set: { key: 'admin_agent_kill_switch_v1', value: next, updatedBy: actorName, updatedAt: new Date() } },
      { upsert: true }
    );
  }
  const localData = readLocalDb();
  if (!localData.platformConfig || typeof localData.platformConfig !== 'object') {
    localData.platformConfig = {};
  }
  localData.platformConfig.adminAgentKillSwitch = next;
  writeLocalDb(localData);
  return next;
}

function buildSafeSystemBackup(snapshot = {}, configSummary = {}) {
  const cleanUsers = (snapshot.users || []).map(({ passwordHash: _p, ...u }) => u);
  const cleanBookings = (snapshot.bookings || []).map(({ completionOtp: _o, ...b }) => b);
  return {
    schemaVersion: 'setu-backup-v1',
    exportedAt: new Date().toISOString(),
    dbEngine: snapshot.dbStatus?.engine || 'SETU DB',
    counts: {
      users: cleanUsers.length,
      contractors: (snapshot.contractors || []).length,
      suppliers: (snapshot.suppliers || []).length,
      materials: (snapshot.materials || []).length,
      bookings: cleanBookings.length,
      kycApplications: (snapshot.kycApplications || []).length,
    },
    configSummary,
    data: {
      users: cleanUsers,
      contractors: snapshot.contractors || [],
      suppliers: snapshot.suppliers || [],
      materials: snapshot.materials || [],
      bookings: cleanBookings,
      kycApplications: snapshot.kycApplications || [],
      disputes: snapshot.disputes || [],
    },
  };
}

module.exports = {
  normalizeRepoPath,
  isAllowedRepoPath,
  maskTokenHint,
  getRuntimeHardwareProfile,
  loadAgentConfig,
  saveAgentConfig,
  loadKillSwitchState,
  saveKillSwitchState,
  buildSafeSystemBackup,
  listRepoFilesSmart,
  readRepoFileSmart,
  generateAdminCodeProposal,
  createGitHubPullRequest,
  listAgentPullRequests,
  mergeOrCloseAgentPullRequest,
  buildSmartKycAccessTriage,
  buildDailyAgentReport,
};
