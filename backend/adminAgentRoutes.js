/**
 * Express Routes for SETU Admin AI Coding, PR & Autonomous Ops Employee
 * Mounted exclusively behind ADMIN JWT authentication (plus constant-time cron webhook secret).
 */

const crypto = require('crypto');
const {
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
  buildDailyAgentReport,
} = require('./adminAgentEngine');

async function persistDailyReport({ getDbStatus, models, readLocalDb, writeLocalDb }, report, actor = 'ADMIN_AGENT') {
  try {
    if (getDbStatus().isMongoConnected && models.PlatformConfig) {
      await models.PlatformConfig.updateOne(
        { key: 'admin_agent_daily_report_v1' },
        {
          $set: {
            key: 'admin_agent_daily_report_v1',
            value: report,
            updatedBy: actor,
            updatedAt: new Date(),
          },
        },
        { upsert: true }
      );
    }
    const localData = readLocalDb();
    if (!localData.platformConfig || typeof localData.platformConfig !== 'object') {
      localData.platformConfig = {};
    }
    localData.platformConfig.adminAgentDailyReport = report;
    writeLocalDb(localData);
  } catch (e) {
    console.warn('[AdminAgent] Save report warning:', e.message);
  }
}

async function readSavedDailyReport({ getDbStatus, models, readLocalDb }) {
  try {
    if (getDbStatus().isMongoConnected && models.PlatformConfig) {
      const doc = await models.PlatformConfig.findOne({ key: 'admin_agent_daily_report_v1' }).lean();
      if (doc && doc.value) return doc.value;
    }
    const localData = readLocalDb();
    return localData?.platformConfig?.adminAgentDailyReport || null;
  } catch {
    return null;
  }
}

function timingSafeEquals(a = '', b = '') {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function registerAdminAgentRoutes(app, deps) {
  const {
    getDbStatus,
    models,
    readLocalDb,
    writeLocalDb,
    requireAuth,
    requireRole,
    cleanSecret,
    asStr,
    gatherAdminControlState,
    recordAdminAuditFn,
    emitNotification,
  } = deps;

  const enforceKillSwitch = async (res) => {
    const ks = await loadKillSwitchState({ getDbStatus, models, readLocalDb });
    if (ks.active) {
      res.status(423).json({
        success: false,
        killSwitchActive: true,
        error: '🚨 Emergency Kill Switch सक्रिय है — सुरक्षा के लिए सभी AI कोड व बदलाव कार्य रोके गए हैं।',
      });
      return true;
    }
    return false;
  };

  // 0A. Real Emergency Kill Switch Status & Toggle
  app.get('/api/admin/agent/kill-switch', requireAuth, requireRole('ADMIN'), async (_req, res) => {
    try {
      const ks = await loadKillSwitchState({ getDbStatus, models, readLocalDb });
      return res.json({ success: true, killSwitch: ks });
    } catch (err) {
      return res.status(500).json({ success: false, error: err?.message || 'Kill switch status failed' });
    }
  });

  app.post('/api/admin/agent/kill-switch', requireAuth, requireRole('ADMIN'), async (req, res) => {
    try {
      const active = Boolean(req.body?.active);
      const reason = asStr(req.body?.reason || '', 180).trim();
      const actor = String(req.user?.setuId || req.user?.user || 'ADMIN');
      const ks = await saveKillSwitchState(
        { getDbStatus, models, readLocalDb, writeLocalDb },
        active,
        reason,
        actor
      );
      if (typeof recordAdminAuditFn === 'function') {
        await recordAdminAuditFn(
          req.user,
          active ? 'EMERGENCY_KILL_SWITCH_ON' : 'EMERGENCY_KILL_SWITCH_OFF',
          'SYSTEM',
          'admin_agent_kill_switch_v1',
          { reason: ks.reason }
        );
      }
      return res.json({ success: true, killSwitch: ks });
    } catch (err) {
      return res.status(500).json({ success: false, error: err?.message || 'Kill switch update failed' });
    }
  });

  // 0B. Master Audit Logs & 1-Click Safe DB Snapshot Backup
  app.get('/api/admin/agent/audit-logs', requireAuth, requireRole('ADMIN'), async (_req, res) => {
    try {
      let logs = [];
      if (getDbStatus().isMongoConnected && models.AdminAudit) {
        logs = await models.AdminAudit.find().sort({ createdAt: -1 }).limit(30).lean();
      } else {
        const localData = readLocalDb();
        logs = Array.isArray(localData.adminAudits) ? localData.adminAudits.slice(0, 30) : [];
      }
      return res.json({ success: true, logs });
    } catch (err) {
      return res.status(500).json({ success: false, error: err?.message || 'Audit log fetch failed' });
    }
  });

  app.get('/api/admin/agent/backup', requireAuth, requireRole('ADMIN'), async (req, res) => {
    try {
      const [state, cfg] = await Promise.all([
        gatherAdminControlState(),
        loadAgentConfig({ getDbStatus, models, readLocalDb, cleanSecret }),
      ]);
      const backup = buildSafeSystemBackup(state, {
        githubRepo: cfg.github.repo,
        baseBranch: cfg.github.baseBranch,
        localOllamaModel: cfg.localAi?.ollamaModel || '',
      });
      if (typeof recordAdminAuditFn === 'function') {
        await recordAdminAuditFn(req.user, 'ADMIN_BACKUP_EXPORTED', 'DATABASE', 'snapshot', {
          counts: backup.counts,
        });
      }
      return res.json({ success: true, backup });
    } catch (err) {
      return res.status(500).json({ success: false, error: err?.message || 'Backup export failed' });
    }
  });

  // 1. Safe Agent Config Read (Returns masked status + Hardware Profile + Kill Switch — NEVER leaks tokens!)
  app.get('/api/admin/agent/config', requireAuth, requireRole('ADMIN'), async (_req, res) => {
    try {
      const [cfg, killSwitch] = await Promise.all([
        loadAgentConfig({ getDbStatus, models, readLocalDb, cleanSecret }),
        loadKillSwitchState({ getDbStatus, models, readLocalDb }),
      ]);
      return res.json({
        success: true,
        hardware: getRuntimeHardwareProfile(),
        killSwitch,
        github: {
          configured: cfg.github.configured,
          repo: cfg.github.repo,
          baseBranch: cfg.github.baseBranch,
          tokenHint: maskTokenHint(cfg.github.token),
        },
        localAi: cfg.localAi,
        providers: {
          geminiConfigured: Boolean(cfg.llmKeys.gemini),
          geminiHint: maskTokenHint(cfg.llmKeys.gemini),
          groqConfigured: Boolean(cfg.llmKeys.groq),
          groqHint: maskTokenHint(cfg.llmKeys.groq),
          openRouterConfigured: Boolean(cfg.llmKeys.openRouter),
          openRouterHint: maskTokenHint(cfg.llmKeys.openRouter),
          cerebrasConfigured: Boolean(cfg.llmKeys.cerebras),
          cerebrasHint: maskTokenHint(cfg.llmKeys.cerebras),
          githubModelsActive: Boolean(cfg.llmKeys.githubModels),
          localOllamaConfigured: Boolean(cfg.localAi?.configured),
        },
        updatedAt: cfg.updatedAt,
      });
    } catch (err) {
      return res.status(500).json({ success: false, error: err?.message || 'Config load error' });
    }
  });

  // 2. Save Agent GitHub Repo / Encrypted Tokens / Local Ollama URL (Strictly ADMIN)
  app.post('/api/admin/agent/config', requireAuth, requireRole('ADMIN'), async (req, res) => {
    try {
      const body = req.body || {};
      const actor = String(req.user?.setuId || req.user?.user || 'ADMIN');
      await saveAgentConfig(
        { getDbStatus, models, readLocalDb, writeLocalDb },
        {
          githubRepo: asStr(body.githubRepo || '', 120),
          baseBranch: asStr(body.baseBranch || '', 80),
          githubToken: asStr(body.githubToken || '', 260),
          geminiApiKey: asStr(body.geminiApiKey || '', 260),
          groqApiKey: asStr(body.groqApiKey || '', 260),
          openRouterApiKey: asStr(body.openRouterApiKey || '', 260),
          cerebrasApiKey: asStr(body.cerebrasApiKey || '', 260),
          localOllamaUrl: typeof body.localOllamaUrl === 'string' ? asStr(body.localOllamaUrl, 200) : undefined,
          localOllamaModel: asStr(body.localOllamaModel || '', 80),
        },
        actor
      );
      if (typeof recordAdminAuditFn === 'function') {
        await recordAdminAuditFn(req.user, 'ADMIN_AGENT_CONFIG_UPDATED', 'SYSTEM', 'admin_agent_config_v1', {
          githubRepo: body.githubRepo || undefined,
        });
      }
      const fresh = await loadAgentConfig({ getDbStatus, models, readLocalDb, cleanSecret });
      return res.json({
        success: true,
        message: 'Admin AI Agent कॉन्फ़िगरेशन सुरक्षित रूप से सेव हो गया।',
        github: {
          configured: fresh.github.configured,
          repo: fresh.github.repo,
          baseBranch: fresh.github.baseBranch,
          tokenHint: maskTokenHint(fresh.github.token),
        },
        localAi: fresh.localAi,
      });
    } catch (err) {
      return res.status(500).json({ success: false, error: err?.message || 'Config save failed' });
    }
  });

  // 3. List Safe Repository Files
  app.get('/api/admin/agent/files', requireAuth, requireRole('ADMIN'), async (req, res) => {
    try {
      const prefix = asStr(req.query?.path || '', 120);
      const cfg = await loadAgentConfig({ getDbStatus, models, readLocalDb, cleanSecret });
      const result = await listRepoFilesSmart(cfg.github, prefix);
      return res.json({ success: true, ...result });
    } catch (err) {
      return res.status(500).json({ success: false, error: err?.message || 'File list failed' });
    }
  });

  // 4. Read Safe Single Repository File
  app.get('/api/admin/agent/file', requireAuth, requireRole('ADMIN'), async (req, res) => {
    try {
      const relPath = asStr(req.query?.path || '', 220);
      if (!relPath) return res.status(400).json({ success: false, error: 'फ़ाइल पथ (path) आवश्यक है।' });
      const cfg = await loadAgentConfig({ getDbStatus, models, readLocalDb, cleanSecret });
      const result = await readRepoFileSmart(cfg.github, relPath);
      if (!result.ok) return res.status(400).json({ success: false, error: result.error });
      return res.json({
        success: true,
        path: result.path,
        source: result.source,
        lineCount: result.content.split(/\r?\n/).length,
        content: result.content,
      });
    } catch (err) {
      return res.status(500).json({ success: false, error: err?.message || 'Read file failed' });
    }
  });

  // 5. Generate Code Patch / Security Audit / Feature Proposal (Preview only — NEVER mutates main directly)
  app.post('/api/admin/agent/code', requireAuth, requireRole('ADMIN'), async (req, res) => {
    try {
      if (await enforceKillSwitch(res)) return;
      const instruction = asStr(req.body?.instruction || '', 2500).trim();
      const targetPaths = Array.isArray(req.body?.targetPaths) ? req.body.targetPaths.slice(0, 4) : [];
      const mode = asStr(req.body?.mode || 'CODE', 32).toUpperCase();
      if (instruction.length < 4) {
        return res.status(400).json({ success: false, error: 'कृपया स्पष्ट निर्देश लिखें कि क्या बदलाव या ऑडिट करना है।' });
      }
      const cfg = await loadAgentConfig({ getDbStatus, models, readLocalDb, cleanSecret });
      const state = await gatherAdminControlState();
      const codeSummary = `Users: ${state.users.length}, Contractors: ${state.contractors.length}, Pending KYC: ${state.kycApplications.filter((k) => k.status === 'PENDING').length}, Errors: ${state.runtimeErrors.length}`;
      const proposal = await generateAdminCodeProposal({
        instruction,
        targetPaths,
        mode,
        githubCfg: cfg.github,
        llmKeys: cfg.llmKeys,
        codeInspectionSummary: codeSummary,
      });
      if (typeof recordAdminAuditFn === 'function') {
        await recordAdminAuditFn(req.user, 'ADMIN_AGENT_CODE_PROPOSAL', 'CODE', mode, {
          instruction: instruction.slice(0, 120),
          provider: proposal.provider,
          filesCount: (proposal.filesToEdit || []).length,
        });
      }
      return res.json(proposal);
    } catch (err) {
      return res.status(500).json({ success: false, error: err?.message || 'Code proposal failed' });
    }
  });

  // 6. Push Proposed Code Edits to Isolated Branch + Open GitHub Pull Request (Admin Review Gate)
  app.post('/api/admin/agent/pr', requireAuth, requireRole('ADMIN'), async (req, res) => {
    try {
      if (await enforceKillSwitch(res)) return;
      const title = asStr(req.body?.title || 'SETU Admin Agent Update', 120).trim();
      const description = asStr(req.body?.description || '', 1500).trim();
      const edits = Array.isArray(req.body?.edits) ? req.body.edits.slice(0, 5) : [];
      const cfg = await loadAgentConfig({ getDbStatus, models, readLocalDb, cleanSecret });
      const result = await createGitHubPullRequest({
        githubCfg: cfg.github,
        title,
        description,
        edits,
      });
      if (!result.ok) {
        return res.status(400).json({ success: false, error: result.error });
      }
      if (typeof recordAdminAuditFn === 'function') {
        await recordAdminAuditFn(req.user, 'ADMIN_AGENT_PR_CREATED', 'GITHUB_PR', String(result.pr.number), {
          url: result.pr.url,
          branch: result.pr.branch,
        });
      }
      return res.json({ success: true, pr: result.pr });
    } catch (err) {
      return res.status(500).json({ success: false, error: err?.message || 'PR create failed' });
    }
  });

  // 7. List Open & Recent SETU Agent PRs
  app.get('/api/admin/agent/prs', requireAuth, requireRole('ADMIN'), async (_req, res) => {
    try {
      const cfg = await loadAgentConfig({ getDbStatus, models, readLocalDb, cleanSecret });
      const result = await listAgentPullRequests(cfg.github);
      return res.json({ success: result.ok !== false, ...result });
    } catch (err) {
      return res.status(500).json({ success: false, error: err?.message || 'PR list failed' });
    }
  });

  // 8. Admin-Confirmed Merge or Reject/Close of Agent PR
  app.post('/api/admin/agent/pr/:number/decision', requireAuth, requireRole('ADMIN'), async (req, res) => {
    try {
      if (await enforceKillSwitch(res)) return;
      const action = String(req.body?.action || '').toUpperCase() === 'CLOSE' ? 'CLOSE' : 'MERGE';
      const cfg = await loadAgentConfig({ getDbStatus, models, readLocalDb, cleanSecret });
      const result = await mergeOrCloseAgentPullRequest({
        githubCfg: cfg.github,
        prNumber: req.params.number,
        action,
      });
      if (!result.ok) return res.status(400).json({ success: false, error: result.error });
      if (typeof recordAdminAuditFn === 'function') {
        await recordAdminAuditFn(req.user, `ADMIN_AGENT_PR_${action}`, 'GITHUB_PR', String(req.params.number), {
          state: result.state,
        });
      }
      return res.json({ success: true, ...result });
    } catch (err) {
      return res.status(500).json({ success: false, error: err?.message || 'PR decision failed' });
    }
  });

  // 9. Get Latest Daily Report + Live KYC Triage
  app.get('/api/admin/agent/daily-report', requireAuth, requireRole('ADMIN'), async (_req, res) => {
    try {
      const saved = await readSavedDailyReport({ getDbStatus, models, readLocalDb });
      if (saved) {
        return res.json({ success: true, report: saved, cached: true });
      }
      const state = await gatherAdminControlState();
      const fresh = await buildDailyAgentReport(state, 'LIVE_ADMIN_OPEN');
      await persistDailyReport({ getDbStatus, models, readLocalDb, writeLocalDb }, fresh, 'SYSTEM');
      return res.json({ success: true, report: fresh, cached: false });
    } catch (err) {
      return res.status(500).json({ success: false, error: err?.message || 'Report load failed' });
    }
  });

  // 10. Run Fresh Site Audit + KYC Access Triage + Business Discovery On Demand
  app.post('/api/admin/agent/daily-audit', requireAuth, requireRole('ADMIN'), async (req, res) => {
    try {
      if (await enforceKillSwitch(res)) return;
      const state = await gatherAdminControlState();
      const report = await buildDailyAgentReport(state, 'ADMIN_ON_DEMAND');
      await persistDailyReport(
        { getDbStatus, models, readLocalDb, writeLocalDb },
        report,
        String(req.user?.setuId || 'ADMIN')
      );
      return res.json({ success: true, report });
    } catch (err) {
      return res.status(500).json({ success: false, error: err?.message || 'Audit run failed' });
    }
  });

  // 11. Daily Automated GitHub Action Cron Webhook (Secured with Constant-Time Server Secret)
  app.post('/api/admin/agent/webhook-report', async (req, res) => {
    const serverSecret = cleanSecret(
      process.env.SETU_AGENT_WEBHOOK_SECRET || process.env.ADMIN_SECRET_KEY || ''
    );
    if (!serverSecret || serverSecret.length < 12) {
      return res.status(503).json({ success: false, error: 'Webhook secret not configured on server.' });
    }
    const incomingSecret = asStr(req.headers['x-setu-agent-secret'] || '', 260).trim();
    if (!timingSafeEquals(incomingSecret, serverSecret)) {
      return res.status(401).json({ success: false, error: 'Unauthorized agent webhook.' });
    }
    try {
      if (await enforceKillSwitch(res)) return;
      const state = await gatherAdminControlState();
      const report = await buildDailyAgentReport(state, 'GITHUB_DAILY_CRON');
      report.ciSummary = {
        tscOk: req.body?.tscOk !== false,
        lintErrors: Number(req.body?.lintErrors || 0),
        liveEndpointsOk: req.body?.liveEndpointsOk !== false,
        doctorPrUrl: asStr(req.body?.doctorPrUrl || '', 300),
        aiDiagnosisHi: asStr(req.body?.aiDiagnosisHi || '', 1500),
      };
      await persistDailyReport(
        { getDbStatus, models, readLocalDb, writeLocalDb },
        report,
        'GITHUB_ACTIONS_DOCTOR'
      );
      if (typeof emitNotification === 'function') {
        await emitNotification(
          { getDbStatus, models, readLocalDb, writeLocalDb },
          {
            idempotencyKey: `daily_doctor_${new Date().toISOString().slice(0, 10)}`,
            type: 'ADMIN_DAILY_DOCTOR',
            title: `🤖 दैनिक साइट ऑडिट (${report.securityScore}/100)`,
            message: `लंबित KYC: ${report.kycTriage.totalPending} (${report.kycTriage.safeCount} स्वीकृत योग्य) • ${report.ciSummary.doctorPrUrl ? 'सुधार PR तैयार है!' : 'साइट स्वस्थ है।'}`,
            targetRole: 'ADMIN',
          }
        );
      }
      return res.json({ success: true, securityScore: report.securityScore });
    } catch (err) {
      return res.status(500).json({ success: false, error: err?.message || 'Webhook save failed' });
    }
  });
}

module.exports = { registerAdminAgentRoutes };
