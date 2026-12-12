#!/usr/bin/env node
/**
 * SETU Daily Automated Site Doctor (₹0 GitHub Actions Worker)
 * -----------------------------------------------------------------------------
 * Runs daily at 8:00 AM IST via .github/workflows/setu-daily-agent.yml:
 * 1. Verifies live Vercel endpoints (/api/health, /api/contractors, /api/config/categories).
 * 2. Inspects codebase parity (src/ vs shared/ vs backend/).
 * 3. Uses Free AI (Gemini / GitHub Models / Groq / OpenRouter) to diagnose issues or suggest upgrades.
 * 4. Posts Daily Audit summary to SETU Admin Agent webhook (if SETU_AGENT_WEBHOOK_SECRET is configured).
 * 5. Opens an isolated Doctor PR ONLY on genuine errors (never pushes directly to main!).
 */

const fs = require('fs');
const { inspectWebsiteCodebaseForAdmin } = require('../backend/setuRagEngine');
const {
  generateAdminCodeProposal,
  createGitHubPullRequest,
} = require('../backend/adminAgentEngine');

async function probeEndpoint(baseUrl, path) {
  const url = `${baseUrl.replace(/\/$/, '')}${path}`;
  const t0 = Date.now();
  try {
    const resp = await fetch(url, { signal: AbortSignal.timeout(12000) });
    return {
      path,
      ok: resp.ok,
      status: resp.status,
      latencyMs: Date.now() - t0,
    };
  } catch (err) {
    return {
      path,
      ok: false,
      status: 0,
      latencyMs: Date.now() - t0,
      error: err?.message || 'Timeout',
    };
  }
}

async function main() {
  const liveUrl = (process.env.SETU_LIVE_URL || 'https://setu-1-nine.vercel.app').trim();
  const tscOk = process.env.TSC_OK !== 'false';
  const syntaxOk = process.env.SYNTAX_OK !== 'false';
  const tscErrorsSnippet = fs.existsSync('doctor-tsc-errors.txt')
    ? fs.readFileSync('doctor-tsc-errors.txt', 'utf8').slice(0, 2500)
    : '';

  console.log(`🩺 SETU Daily Site Doctor starting against ${liveUrl}...`);

  const endpoints = await Promise.all([
    probeEndpoint(liveUrl, '/api/health'),
    probeEndpoint(liveUrl, '/api/contractors'),
    probeEndpoint(liveUrl, '/api/config/categories'),
  ]);
  const liveEndpointsOk = endpoints.every((e) => e.ok);

  const codeReport = inspectWebsiteCodebaseForAdmin('full daily audit');
  const hasRealDefect = !tscOk || !syntaxOk || !liveEndpointsOk || !codeReport.categoryParityOk;

  const llmKeys = {
    gemini: (process.env.GEMINI_API_KEY || '').trim(),
    groq: (process.env.GROQ_API_KEY || '').trim(),
    openRouter: (process.env.OPENROUTER_API_KEY || '').trim(),
    cerebras: (process.env.CEREBRAS_API_KEY || '').trim(),
    githubModels: (process.env.GITHUB_TOKEN || '').trim(),
  };

  const githubCfg = {
    token: (process.env.GITHUB_TOKEN || '').trim(),
    repo: (process.env.GITHUB_REPOSITORY || 'Ankit1745/SETU').trim(),
    baseBranch: (process.env.GITHUB_BASE_BRANCH || 'main').trim(),
    configured: Boolean(process.env.GITHUB_TOKEN && (process.env.GITHUB_REPOSITORY || '').includes('/')),
  };

  let aiDiagnosisHi = '';
  let doctorPrUrl = '';

  if (hasRealDefect) {
    const prompt = [
      `Daily Site Check found issues:`,
      `- TypeScript OK: ${tscOk}`,
      `- Backend JS Syntax OK: ${syntaxOk}`,
      `- Live Endpoints (${liveUrl}): ${JSON.stringify(endpoints)}`,
      `- Category Parity OK: ${codeReport.categoryParityOk} (${(codeReport.parityWarnings || []).join('; ')})`,
      tscErrorsSnippet ? `\nTSC OUTPUT:\n${tscErrorsSnippet}` : '',
      `\nDiagnose root cause in crisp Hindi and ONLY return filesToEdit if there is a 100% confident small bug fix patch.`,
    ].join('\n');

    const prop = await generateAdminCodeProposal({
      instruction: prompt,
      mode: 'DAILY_DOCTOR',
      githubCfg,
      llmKeys,
    });
    aiDiagnosisHi = prop.summaryHi || '';

    if (githubCfg.configured && Array.isArray(prop.filesToEdit) && prop.filesToEdit.length > 0) {
      const prRes = await createGitHubPullRequest({
        githubCfg,
        branchPrefix: 'setu-doctor',
        title: `fix(doctor): ${prop.prTitle || 'Daily Site Health Patch'}`,
        description: aiDiagnosisHi,
        edits: prop.filesToEdit,
      });
      if (prRes.ok && prRes.pr?.url) {
        doctorPrUrl = prRes.pr.url;
        console.log(`🚀 Opened Doctor Fix PR: ${doctorPrUrl}`);
      }
    }
  } else {
    aiDiagnosisHi = `✅ आज की दैनिक जाँच में SETU (${liveUrl}) पूरी तरह स्वस्थ है। TypeScript, Backend सिंटैक्स, कैटेगरी समरूपता और सभी लाइव APIs (${endpoints.map((e) => `${e.path}:${e.status}`).join(', ')}) सही काम कर रहे हैं।`;
  }

  // Send summary to Admin Dashboard Webhook if configured
  const webhookSecret = (process.env.SETU_AGENT_WEBHOOK_SECRET || '').trim();
  if (webhookSecret.length >= 12) {
    try {
      const hookResp = await fetch(`${liveUrl.replace(/\/$/, '')}/api/admin/agent/webhook-report`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-setu-agent-secret': webhookSecret,
        },
        body: JSON.stringify({
          tscOk,
          lintErrors: syntaxOk ? 0 : 1,
          liveEndpointsOk,
          doctorPrUrl,
          aiDiagnosisHi,
        }),
        signal: AbortSignal.timeout(15000),
      });
      console.log(`📡 Webhook report status: HTTP ${hookResp.status}`);
    } catch (e) {
      console.warn('⚠️ Webhook delivery warning:', e.message);
    }
  } else {
    console.log('ℹ️ SETU_AGENT_WEBHOOK_SECRET not set in GitHub Secrets — skipping Admin Dashboard push.');
  }

  // Write clean Markdown Step Summary for GitHub Actions UI
  const summaryLines = [
    `## 🤖 SETU Daily Site Doctor Report`,
    `- **Target:** ${liveUrl}`,
    `- **TypeScript:** ${tscOk ? '✅ Passed' : '❌ Failed'}`,
    `- **Backend Syntax:** ${syntaxOk ? '✅ Passed' : '❌ Failed'}`,
    `- **Live Endpoints:** ${endpoints.map((e) => `\`${e.path}\` HTTP ${e.status} (${e.latencyMs}ms)`).join(' • ')}`,
    doctorPrUrl ? `- **Auto-Fix PR Created:** ${doctorPrUrl}` : '',
    '',
    `### Diagnosis`,
    aiDiagnosisHi,
  ].filter(Boolean);

  console.log('\n' + summaryLines.join('\n'));
  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, summaryLines.join('\n') + '\n');
  }
}

main().catch((err) => {
  console.error('Doctor fatal error:', err);
  process.exit(0); // Do not spam GitHub failure emails unless explicitly strict
});
