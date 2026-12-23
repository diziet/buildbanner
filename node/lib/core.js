/** Read Git information and build the BuildBanner JSON response for the Node adapters. */
'use strict';

const childProcess = require('child_process');
const crypto = require('crypto');

const DEFAULT_PATH = '/buildbanner.json';
const SHORT_SHA_LEN = 7;
const MIN_SHA_FULL_LEN = 8;
const MIN_TOKEN_LEN = 16;

// Tests call _setExec to replace _exec and mock Git commands.
let _exec = childProcess.execSync;

/** Run a Git command and return trimmed stdout. Return null if the command fails. */
function _runGit(command) {
  try {
    return _exec(command, {
      encoding: 'utf8',
      timeout: 5000,
      stdio: ['pipe', 'pipe', 'pipe'],
    }).trim();
  } catch {
    return null;
  }
}

/** Replace the exec function for tests. */
function _setExec(fn) {
  _exec = fn;
}

/** Restore the default exec function. */
function _resetExec() {
  _exec = childProcess.execSync;
}

/** Read Git information by running Git commands in subprocesses. */
function _readGitInfo() {
  const logLine = _runGit('git log -1 --format="%H %h %cd" --date=iso-strict');
  let shaFull = null;
  let sha = null;
  let commitDate = null;

  if (logLine) {
    const parts = logLine.split(' ');
    shaFull = parts[0] || null;
    // Cut the short SHA from the full one, because git's %h length varies by repo.
    sha = shaFull ? shaFull.slice(0, SHORT_SHA_LEN) : null;
    commitDate = parts[2] || null;
  }

  let branch = _runGit('git rev-parse --abbrev-ref HEAD');
  if (branch === 'HEAD') {
    const tag = _runGit('git describe --tags --exact-match');
    branch = tag || null;
  }

  const repoUrl = _runGit('git remote get-url origin');

  return { sha, shaFull, branch, commitDate, repoUrl };
}

/**
 * Sanitize a repo URL: convert the SSH forms to https, and remove the userinfo, the .git suffix
 * and trailing slashes. Returns null for a URL that does not parse.
 */
function _sanitizeUrl(raw) {
  if (!raw) return null;

  let url = raw;

  // Convert SSH shorthand (git@host:org/repo.git) to HTTPS
  const sshMatch = url.match(/^[\w.-]+@([\w.-]+):(.*)/);
  if (sshMatch) {
    url = `https://${sshMatch[1]}/${sshMatch[2]}`;
  }

  // Replace ssh:// with https://
  if (url.startsWith('ssh://')) {
    url = url.replace(/^ssh:\/\//, 'https://');
  }

  try {
    const parsed = new URL(url);
    parsed.username = '';
    parsed.password = '';
    url = parsed.toString();
  } catch {
    return null;
  }

  url = url.replace(/\.git$/, '');
  url = url.replace(/\/+$/, '');

  return url;
}

/** Merge entries from source into target. Skip null and undefined values and convert the rest to strings. */
function _mergeCustomFields(target, source) {
  for (const [key, value] of Object.entries(source)) {
    if (value == null) continue;
    target[key] = String(value);
  }
}

/** Read custom fields from BUILDBANNER_CUSTOM_* environment variables. */
function _readCustomEnv() {
  const custom = {};
  const prefix = 'BUILDBANNER_CUSTOM_';

  for (const key of Object.keys(process.env)) {
    if (key.startsWith(prefix) && key.length > prefix.length) {
      const suffix = key.slice(prefix.length).toLowerCase();
      const value = process.env[key];
      if (value != null) {
        custom[suffix] = String(value);
      }
    }
  }

  return Object.keys(custom).length > 0 ? custom : null;
}

/** Use environment variables to override values from Git. */
function _applyEnvOverrides(gitInfo) {
  const info = { ...gitInfo };

  if (process.env.BUILDBANNER_SHA) {
    const envSha = process.env.BUILDBANNER_SHA;
    info.sha = envSha.slice(0, SHORT_SHA_LEN);
    if (envSha.length >= MIN_SHA_FULL_LEN) {
      info.shaFull = envSha;
    }
  }

  if (process.env.BUILDBANNER_BRANCH) {
    info.branch = process.env.BUILDBANNER_BRANCH;
  }

  if (process.env.BUILDBANNER_REPO_URL) {
    info.repoUrl = process.env.BUILDBANNER_REPO_URL;
  }

  if (process.env.BUILDBANNER_COMMIT_DATE) {
    info.commitDate = process.env.BUILDBANNER_COMMIT_DATE;
  }

  return info;
}

/** Compare strings of equal byte length in constant time to prevent timing attacks. */
function _safeCompare(a, b) {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Create a BuildBanner handler configuration.
 * @param {object} [options] - Configuration options.
 * @param {string} [options.token] - Authentication token for the endpoint.
 * @param {Function} [options.extras] - Callback that returns dynamic fields.
 * @returns {{ getBannerData: Function, checkAuth: Function }}
 */
function createBanner(options = {}) {
  // Read Git information once when the banner is created. Every call reuses it.
  const gitInfo = _readGitInfo();
  const staticInfo = _applyEnvOverrides(gitInfo);
  const customEnv = _readCustomEnv();
  const serverStarted = new Date().toISOString();

  // Read these environment variables once when the banner is created.
  const deployedAt = process.env.BUILDBANNER_DEPLOYED_AT || null;
  const appName = process.env.BUILDBANNER_APP_NAME || null;
  const environment = process.env.BUILDBANNER_ENVIRONMENT || null;
  const portStr = process.env.BUILDBANNER_PORT;
  const portParsed = portStr ? parseInt(portStr, 10) : null;
  const port = Number.isNaN(portParsed) ? null : portParsed;

  let extrasErrorLogged = false;

  // options.token takes precedence over BUILDBANNER_TOKEN.
  const token = options.token ?? process.env.BUILDBANNER_TOKEN ?? null;
  let authEnabled = false;

  if (token) {
    if (token.length < MIN_TOKEN_LEN) {
      console.warn(
        'BuildBanner: token is shorter than 16 characters, auth check disabled'
      );
    } else {
      authEnabled = true;
      if (environment === 'production') {
        console.warn(
          'BuildBanner: token auth is enabled in production environment'
        );
      }
    }
  }

  /** Get the banner data object. */
  function getBannerData() {
    const data = {
      _buildbanner: { version: 1 },
      sha: staticInfo.sha,
      sha_full: staticInfo.shaFull,
      branch: staticInfo.branch,
      commit_date: staticInfo.commitDate || null,
      repo_url: _sanitizeUrl(staticInfo.repoUrl),
      server_started: serverStarted,
      deployed_at: deployedAt,
      app_name: appName,
      environment,
      port,
    };

    let custom = customEnv ? { ...customEnv } : null;

    if (options && typeof options.extras === 'function') {
      try {
        const extras = options.extras();
        if (extras && typeof extras === 'object') {
          for (const [key, value] of Object.entries(extras)) {
            if (key === 'custom' && value && typeof value === 'object') {
              custom = custom || {};
              _mergeCustomFields(custom, value);
            } else if (key !== '_buildbanner') {
              data[key] = value;
            }
          }
        }
      } catch (err) {
        if (!extrasErrorLogged) {
          console.error(
            `BuildBanner: extras callback threw: ${err.message}`
          );
          extrasErrorLogged = true;
        }
      }
    }

    if (custom) {
      if (Object.keys(custom).length > 0) {
        data.custom = custom;
      }
    }

    // Remove top-level fields whose value is null, except _buildbanner.
    for (const key of Object.keys(data)) {
      if (data[key] === null && key !== '_buildbanner') {
        delete data[key];
      }
    }

    return data;
  }

  /** Check the Authorization header against the configured token. */
  function checkAuth(authHeader) {
    if (!authEnabled) {
      return { authorized: true };
    }

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return { authorized: false };
    }

    const provided = authHeader.slice('Bearer '.length);
    return { authorized: _safeCompare(provided, token) };
  }

  return { getBannerData, checkAuth };
}

module.exports = {
  createBanner,
  DEFAULT_PATH,
  _sanitizeUrl,
  _runGit,
  _readGitInfo,
  _setExec,
  _resetExec,
};
