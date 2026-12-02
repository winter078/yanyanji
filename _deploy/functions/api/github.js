// GitHub 只读代理：公开仓库搜索、README/Issue、目录、文件、最近提交。
// 仍然不提供任何写入能力；用户可选填只读 Token，用来提高匿名额度。
const API_URL = 'https://api.github.com';
const TIMEOUT_MS = 20000;
const DEFAULT_REPO = 'winter078/yanyanji';
const MAX_FILE_CHARS = 8000;

function json(status, payload) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
  });
}

function headersFor(token, accept) {
  const headers = {
    accept: accept || 'application/vnd.github+json',
    'user-agent': 'momo-phone-github-read',
    'x-github-api-version': '2022-11-28'
  };
  if (token) headers.authorization = 'Bearer ' + token;
  return headers;
}

async function githubFetch(path, token, accept) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const resp = await fetch(API_URL + path, { headers: headersFor(token, accept), signal: controller.signal });
    const text = await resp.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch (e) { data = null; }
    return { resp, text, data };
  } finally {
    clearTimeout(timer);
  }
}

function rateInfo(resp) {
  return {
    remaining: resp.headers.get('x-ratelimit-remaining'),
    reset: resp.headers.get('x-ratelimit-reset'),
    limit: resp.headers.get('x-ratelimit-limit')
  };
}

function providerError(resp, data) {
  const message = String((data && data.message) || '').trim();
  if (resp.status === 401) return json(401, { error: 'invalid_github_token', detail: message.slice(0, 200) });
  if (resp.status === 403 || resp.status === 429) {
    const info = rateInfo(resp);
    if (String(info.remaining || '') === '0' || /rate limit/i.test(message)) {
      return json(429, {
        error: 'github_rate_limited',
        detail: message.slice(0, 200),
        reset_at: info.reset ? Number(info.reset) * 1000 : null,
        remaining: info.remaining
      });
    }
    return json(403, { error: 'github_forbidden', detail: message.slice(0, 200) });
  }
  if (resp.status === 404) return json(404, { error: 'not_found', detail: message.slice(0, 200) });
  return json(502, {
    error: 'github_error',
    status: resp.status,
    detail: message.slice(0, 200) || ('http_' + resp.status)
  });
}

function networkError(err) {
  const text = String((err && err.message) || err || '');
  return json(/abort|timeout/i.test(text) ? 504 : 502, {
    error: /abort|timeout/i.test(text) ? 'github_timeout' : 'github_network_error'
  });
}

const WEB_TIMEOUT_MS = 20000;

async function webFetch(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), WEB_TIMEOUT_MS);
  try {
    const resp = await fetch(url, {
      headers: {
        'user-agent': 'Mozilla/5.0 (compatible; momo-phone-github-read)',
        accept: 'text/html,application/xhtml+xml,application/atom+xml,text/plain,*/*'
      },
      signal: controller.signal
    });
    const text = await resp.text();
    if (!resp.ok) throw new Error('web_http_' + resp.status);
    return text;
  } finally {
    clearTimeout(timer);
  }
}

function decodeEntities(value) {
  return String(value || '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ');
}

async function fetchTreeFromWeb(fullName, targetPath) {
  const clean = String(targetPath || '').replace(/^\/+|\/+$/g, '');
  const refs = ['main', 'master'];
  let lastError = null;
  for (const ref of refs) {
    try {
      const url = 'https://github.com/' + fullName + '/tree/' + ref + (clean ? '/' + encodePath(clean) : '');
      const html = await webFetch(url);
      const marker = 'react-app.embeddedData">';
      const start = html.indexOf(marker);
      if (start < 0) throw new Error('web_tree_missing');
      const end = html.indexOf('</script>', start);
      if (end < 0) throw new Error('web_tree_missing');
      const data = JSON.parse(html.slice(start + marker.length, end));
      const route = data && data.payload && data.payload.codeViewTreeRoute;
      const rows = route && route.tree && Array.isArray(route.tree.items) ? route.tree.items : [];
      const entries = rows.map(function (row) {
        return {
          name: String(row.name || ''),
          path: String(row.path || ''),
          type: row.contentType === 'directory' ? 'dir' : 'file',
          size: Number(row.size || 0)
        };
      }).filter(function (row) { return row.name; }).slice(0, 100);
      return { entries: entries, ref: (route && route.refInfo && route.refInfo.name) || ref, truncated: rows.length > 100 };
    } catch (err) {
      lastError = err;
      if (!/web_http_404/.test(String(err && err.message || ''))) break;
    }
  }
  throw lastError || new Error('web_tree_failed');
}

async function fetchRawFromWeb(fullName, filePath) {
  const clean = String(filePath || '').replace(/^\/+|\/+$/g, '');
  const refs = ['main', 'master'];
  let lastError = null;
  for (const ref of refs) {
    try {
      const url = 'https://github.com/' + fullName + '/blob/' + ref + '/' + encodePath(clean);
      const html = await webFetch(url);
      const marker = 'react-app.embeddedData">';
      const start = html.indexOf(marker);
      if (start < 0) throw new Error('web_blob_missing');
      const end = html.indexOf('</script>', start);
      if (end < 0) throw new Error('web_blob_missing');
      const data = JSON.parse(html.slice(start + marker.length, end));
      const styled = data && data.payload && data.payload['codeViewBlobLayoutRoute.StyledBlob'];
      const lines = styled && Array.isArray(styled.rawLines) ? styled.rawLines : null;
      if (!lines) throw new Error('web_blob_empty');
      return { content: lines.join('\n'), ref: ref };
    } catch (err) {
      lastError = err;
      if (!/web_http_404/.test(String(err && err.message || ''))) break;
    }
  }
  throw lastError || new Error('web_blob_failed');
}

async function fetchCommitsFromWeb(fullName) {
  const url = 'https://github.com/' + fullName + '/commits/main.atom';
  const xml = await webFetch(url);
  const entries = [];
  const re = /<entry>([\s\S]*?)<\/entry>/g;
  let match;
  while ((match = re.exec(xml)) && entries.length < 5) {
    const body = match[1];
    const titleMatch = body.match(/<title[^>]*>([\s\S]*?)<\/title>/);
    const linkMatch = body.match(/<link[^>]*href="([^"]+)"/);
    const updatedMatch = body.match(/<updated>(.*?)<\/updated>/);
    const authorMatch = body.match(/<author>[\s\S]*?<name>(.*?)<\/name>/);
    const link = linkMatch ? decodeEntities(linkMatch[1]) : '';
    const shaMatch = link.match(/commit\/([0-9a-f]{7,40})/i);
    entries.push({
      sha: shaMatch ? shaMatch[1].slice(0, 12) : '',
      message: titleMatch ? decodeEntities(titleMatch[1]).replace(/\s+/g, ' ').trim().slice(0, 180) : '',
      author: authorMatch ? decodeEntities(authorMatch[1]).trim().slice(0, 60) : '',
      date: updatedMatch ? String(updatedMatch[1] || '').trim() : ''
    });
  }
  return entries;
}

function normalizeRepo(row) {
  if (!row || typeof row !== 'object' || !row.full_name) return null;
  return {
    full_name: String(row.full_name),
    name: String(row.name || ''),
    owner: String((row.owner && row.owner.login) || ''),
    url: String(row.html_url || ('https://github.com/' + row.full_name)),
    description: String(row.description || '').trim(),
    homepage: String(row.homepage || '').trim(),
    language: String(row.language || '').trim(),
    license: String((row.license && (row.license.spdx_id || row.license.name)) || '').trim(),
    stars: Number(row.stargazers_count || 0),
    forks: Number(row.forks_count || 0),
    open_issues: Number(row.open_issues_count || 0),
    topics: Array.isArray(row.topics) ? row.topics.slice(0, 10).map(String) : [],
    updated_at: String(row.updated_at || ''),
    pushed_at: String(row.pushed_at || ''),
    archived: row.archived === true,
    fork: row.fork === true
  };
}

function normalizeIssue(row) {
  if (!row || row.pull_request) return null;
  return {
    number: Number(row.number || 0),
    title: String(row.title || '').trim().slice(0, 200),
    url: String(row.html_url || ''),
    comments: Number(row.comments || 0),
    state: String(row.state || ''),
    labels: Array.isArray(row.labels) ? row.labels.map(function (l) { return String((l && l.name) || ''); }).filter(Boolean).slice(0, 5) : []
  };
}

function normalizeEntry(row) {
  if (!row || !row.name) return null;
  return {
    name: String(row.name),
    path: String(row.path || ''),
    type: String(row.type || ''),
    size: Number(row.size || 0)
  };
}

function normalizeCommit(row) {
  if (!row || !row.commit) return null;
  const commit = row.commit || {};
  const author = commit.author || {};
  const gitAuthor = commit.committer || {};
  return {
    sha: String(row.sha || '').slice(0, 12),
    message: String(commit.message || '').split('\n')[0].trim().slice(0, 180),
    author: String((author.name || gitAuthor.name || '') || '').slice(0, 60),
    date: String((author.date || gitAuthor.date || '') || '')
  };
}

function encodePath(value) {
  return String(value || '').split('/').filter(Boolean).map(encodeURIComponent).join('/');
}

function fullNameFrom(params) {
  return String((params && params.full_name) || '').trim() || DEFAULT_REPO;
}

export async function onRequestPost(context) {
  let body = {};
  try { body = await context.request.json(); } catch (e) { return json(400, { error: 'bad_json' }); }

  const action = String(body.action || 'search').trim();
  if (['search', 'repo', 'list', 'read', 'commits'].indexOf(action) === -1) return json(400, { error: 'bad_action' });

  const token = String(body.token || context.request.headers.get('x-github-token') || '').trim();
  if (token && token.length < 10) return json(400, { error: 'bad_github_token' });

  const params = body.params && typeof body.params === 'object' ? body.params : {};

  if (action === 'search') {
    const query = String(params.query || '').replace(/\s+/g, ' ').trim().slice(0, 200);
    if (!query) return json(400, { error: 'missing_query' });
    const limit = Math.min(20, Math.max(1, Number(params.limit) || 10));
    const path = '/search/repositories?q=' + encodeURIComponent(query) + '&sort=stars&order=desc&per_page=' + limit;
    let result;
    try {
      result = await githubFetch(path, token);
    } catch (err) {
      return networkError(err);
    }
    if (!result.resp.ok) return providerError(result.resp, result.data);
    const items = (result.data && Array.isArray(result.data.items)) ? result.data.items : [];
    const repos = items.map(normalizeRepo).filter(Boolean);
    return json(200, {
      ok: true,
      action: 'search',
      query: query,
      repos: repos,
      count: repos.length,
      total_count: Number((result.data && result.data.total_count) || 0),
      rate: rateInfo(result.resp)
    });
  }

  const fullName = fullNameFrom(params);
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(fullName)) return json(400, { error: 'bad_repo' });
  const repoPath = '/repos/' + fullName.split('/').map(encodeURIComponent).join('/');

  if (action === 'commits') {
    const limit = Math.min(10, Math.max(1, Number(params.limit) || 5));
    const ref = String(params.ref || '').trim();
    const url = repoPath + '/commits?per_page=' + limit + (ref ? '&sha=' + encodeURIComponent(ref) : '');
    let result;
    try {
      result = await githubFetch(url, token);
    } catch (err) {
      return networkError(err);
    }
    if (!result.resp.ok) {
      try {
        const webCommits = await fetchCommitsFromWeb(fullName);
        return json(200, {
          ok: true,
          action: 'commits',
          full_name: fullName,
          commits: webCommits,
          count: webCommits.length,
          rate: null
        });
      } catch (fallbackErr) {
        if (result.resp.status === 401 || result.resp.status === 403) return providerError(result.resp, result.data);
        return networkError(fallbackErr);
      }
    }
    const rows = Array.isArray(result.data) ? result.data : [];
    const commits = rows.map(normalizeCommit).filter(Boolean);
    return json(200, {
      ok: true,
      action: 'commits',
      full_name: fullName,
      commits: commits,
      count: commits.length,
      rate: rateInfo(result.resp)
    });
  }

  if (action === 'list' || action === 'read') {
    const targetPath = String(params.path || '').replace(/^\/+|\/+$/g, '').slice(0, 300);
    if (action === 'read' && !targetPath) return json(400, { error: 'missing_path' });
    const target = repoPath + '/contents' + (targetPath ? '/' + encodePath(targetPath) : '');
    let result;
    try {
      result = await githubFetch(target, token, action === 'read' ? 'application/vnd.github.raw+json' : 'application/vnd.github+json');
    } catch (err) {
      return networkError(err);
    }
    if (!result.resp.ok) {
      try {
        if (action === 'list') {
          const webTree = await fetchTreeFromWeb(fullName, targetPath);
          return json(200, {
            ok: true,
            action: 'list',
            full_name: fullName,
            path: targetPath,
            entries: webTree.entries,
            count: webTree.entries.length,
            truncated: !!webTree.truncated,
            rate: null
          });
        }
        const webFile = await fetchRawFromWeb(fullName, targetPath);
        const webContent = String(webFile.content || '');
        return json(200, {
          ok: true,
          action: 'read',
          full_name: fullName,
          path: targetPath,
          content: webContent.slice(0, MAX_FILE_CHARS),
          truncated: webContent.length > MAX_FILE_CHARS,
          size: webContent.length,
          rate: null
        });
      } catch (fallbackErr) {
        if (result.resp.status === 404) return providerError(result.resp, result.data);
        return networkError(fallbackErr);
      }
    }

    if (action === 'list') {
      const rows = Array.isArray(result.data) ? result.data : (result.data ? [result.data] : []);
      const entries = rows.map(normalizeEntry).filter(Boolean).slice(0, 100);
      return json(200, {
        ok: true,
        action: 'list',
        full_name: fullName,
        path: targetPath,
        entries: entries,
        count: entries.length,
        truncated: rows.length > entries.length,
        rate: rateInfo(result.resp)
      });
    }

    const contentType = String(result.resp.headers.get('content-type') || '');
    if (/application\/json/i.test(contentType) && result.data && Array.isArray(result.data)) {
      return json(400, { error: 'is_directory', detail: '这个路径是目录，用 list 动作列目录' });
    }
    const content = String(result.text || '');
    return json(200, {
      ok: true,
      action: 'read',
      full_name: fullName,
      path: targetPath,
      content: content.slice(0, MAX_FILE_CHARS),
      truncated: content.length > MAX_FILE_CHARS,
      size: Number(result.resp.headers.get('content-length') || content.length),
      rate: rateInfo(result.resp)
    });
  }

  const results = await Promise.allSettled([
    fetchTreeFromWeb(fullName, ''),
    fetchRawFromWeb(fullName, 'README.md'),
    fetchCommitsFromWeb(fullName)
  ]);

  const treeResult = results[0].status === 'fulfilled' ? results[0].value : null;
  const readmeResult = results[1].status === 'fulfilled' ? results[1].value : null;
  const commitsResult = results[2].status === 'fulfilled' ? results[2].value : null;
  const networkErrorValue = results.find(function (r) { return r.status === 'rejected'; });

  if (!treeResult && !readmeResult && !commitsResult) {
    return networkError(networkErrorValue && networkErrorValue.reason);
  }

  return json(200, {
    ok: true,
    action: 'repo',
    full_name: fullName,
    readme: readmeResult ? String(readmeResult.content || '').slice(0, 7000) : '',
    issues: [],
    entries: treeResult ? treeResult.entries : [],
    commits: commitsResult || [],
    rate: null
  });
}
