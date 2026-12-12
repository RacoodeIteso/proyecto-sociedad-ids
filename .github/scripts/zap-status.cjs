/* eslint-disable @typescript-eslint/no-require-imports -- required by actions/github-script */
const fs = require('fs');

const MARKER = '<!-- owasp-zap-status-comment -->';
const RISK_CODES = { 3: 'High', 2: 'Medium', 1: 'Low', 0: 'Informational' };

function ignoredRuleIds(rulesPath) {
  if (!fs.existsSync(rulesPath)) return new Set();
  return new Set(
    fs
      .readFileSync(rulesPath, 'utf8')
      .split('\n')
      .map((line) => line.split('\t'))
      .filter(([, action]) => action?.trim().toUpperCase() === 'IGNORE')
      .map(([id]) => id.trim())
  );
}

function countAlerts(reportPath, rulesPath) {
  if (!reportPath || !fs.existsSync(reportPath)) return null;

  const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
  const ignored = ignoredRuleIds(rulesPath);
  const counts = { High: 0, Medium: 0, Low: 0, Informational: 0 };

  for (const site of report.site ?? []) {
    for (const alert of site.alerts ?? []) {
      const risk = RISK_CODES[alert.riskcode];
      // The JSON report still lists rules ignored via rules.tsv; skip them.
      if (!risk || ignored.has(alert.pluginid)) continue;
      counts[risk] += Math.max(alert.instances?.length ?? 0, 1);
    }
  }

  return counts;
}

async function findStickyComment(github, context) {
  const { owner, repo } = context.repo;

  for (let page = 1; page <= 10; page += 1) {
    const { data } = await github.rest.issues.listComments({
      owner,
      repo,
      issue_number: context.issue.number,
      per_page: 100,
      page,
    });

    const comment = data.find((item) => item.body?.includes(MARKER));
    if (comment) return comment;
    if (data.length < 100) return null;
  }

  return null;
}

function buildBody({ phase, counts, runUrl }) {
  const header = '## 🛡️ OWASP ZAP Baseline Scan';
  if (phase === 'running') {
    return [
      MARKER,
      header,
      '',
      '**Status:** ⏳ Running OWASP ZAP scan against `http://localhost:3000`...',
      '',
      `[View workflow run](${runUrl})`,
    ].join('\n');
  }

  const found = counts ?? { High: 0, Medium: 0, Low: 0, Informational: 0 };
  const passed = counts !== null && found.High === 0 && found.Medium === 0;
  const status = counts === null ? '❌ Failed (scan report not found)' : passed ? '✅ Passed' : '❌ Failed';

  return [
    MARKER,
    header,
    '',
    `**Status:** ${status}`,
    '',
    '| Risk level | Alerts |',
    '| --- | --- |',
    `| High | ${found.High} |`,
    `| Medium | ${found.Medium} |`,
    `| Low | ${found.Low} |`,
    `| Informational | ${found.Informational} |`,
    '',
    passed
      ? 'No High or Medium alerts. The pipeline fails when High or Medium alerts are reported.'
      : 'Threshold: the pipeline fails when High or Medium alerts are reported.',
    '',
    `[View workflow run](${runUrl}) · [Download reports](${runUrl}#artifacts)`,
  ].join('\n');
}

module.exports = async function zapStatus({ github, context, core, phase, reportPath, rulesPath = '.zap/rules.tsv' }) {
  const { owner, repo } = context.repo;
  const counts = phase === 'finished' ? countAlerts(reportPath, rulesPath) : null;
  const runUrl = `${context.serverUrl}/${owner}/${repo}/actions/runs/${context.runId}`;
  const body = buildBody({ phase, counts, runUrl });

  try {
    const sticky = await findStickyComment(github, context);
    if (sticky) {
      await github.rest.issues.updateComment({ owner, repo, comment_id: sticky.id, body });
    } else {
      await github.rest.issues.createComment({ owner, repo, issue_number: context.issue.number, body });
    }
  } catch (error) {
    core.warning(`Could not post the ZAP status comment: ${error.message}`);
  }

  if (phase === 'finished' && (counts === null || counts.High > 0 || counts.Medium > 0)) {
    core.setFailed(
      counts === null
        ? 'ZAP report was not generated; treating the scan as failed.'
        : `ZAP reported ${counts.High} High and ${counts.Medium} Medium alerts.`
    );
  }
};
