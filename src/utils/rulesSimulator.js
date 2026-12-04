/**
 * Firestore Rules Simulator
 *
 * Implements deterministic Firestore Security Rules matching and evaluation
 * for unit testing explicit subcollection isolation and aiUsage anti-tamper rules
 * (Task 5.5 & Security Hardening).
 */

const EXPLICIT_SUBCOLLECTIONS = new Set(['periods', 'dailyLogs', 'doctorVisits', 'aiUsage']);
const AI_DAILY_CAP = 50;
const DATE_ID_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function hasExactAllowedUsageKeys(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
  const keys = Object.keys(data);
  return keys.length === 2 && keys.includes('count') && keys.includes('updatedAt');
}

/**
 * Evaluates whether an access request to a path is allowed under the rules.
 *
 * @param {string} path - Document path, e.g. "/users/alice" or "/users/alice/aiUsage/2026-12-01"
 * @param {'read'|'write'|'create'|'update'|'delete'} operation - The Firestore operation
 * @param {{ uid: string } | null} auth - Authenticated user context or null
 * @param {object} [context] - Optional document payload context for validation checks
 * @param {object} [context.existingData] - Current document fields (for update)
 * @param {object} [context.newData] - Incoming document fields (for create/update)
 * @param {boolean} [context.userProfileExists=true] - Whether /users/{userId} doc exists
 * @returns {{ allowed: boolean, reason: string }}
 */
export function evaluateFirestoreRule(path, operation, auth, context = {}) {
  const cleanPath = path.replace(/^\/+|\/+$/g, '');
  const segments = cleanPath.split('/').filter(Boolean);

  if (segments.length === 0) {
    return { allowed: false, reason: 'Root database access denied' };
  }

  // 1. User root collection checks
  if (segments[0] === 'users') {
    if (segments.length === 1) {
      return { allowed: false, reason: 'Listing root users collection is not allowed' };
    }

    const userId = segments[1];
    const isAuthenticated = auth !== null && auth !== undefined && Boolean(auth.uid);
    const isOwner = isAuthenticated && auth.uid === userId;

    if (!isAuthenticated) {
      return {
        allowed: false,
        reason: 'Unauthenticated access denied: request.auth is null',
      };
    }

    if (!isOwner) {
      return {
        allowed: false,
        reason: `Cross-user access denied: request.auth.uid (${auth.uid}) does not match userId (${userId})`,
      };
    }

    // Exact profile document: /users/{userId}
    if (segments.length === 2) {
      return {
        allowed: true,
        reason: 'Access granted: authenticated owner matches userId',
      };
    }

    // Explicit subcollections: /users/{userId}/{subcollection}/{docId}
    const subcollection = segments[2];
    const docId = segments[3];

    if (segments.length !== 4 || !EXPLICIT_SUBCOLLECTIONS.has(subcollection)) {
      return {
        allowed: false,
        reason: `Default deny: undeclared subcollection or nested path "${subcollection}" is blocked`,
      };
    }

    // Standard subcollections: periods, dailyLogs, doctorVisits
    if (subcollection !== 'aiUsage') {
      return {
        allowed: true,
        reason: `Access granted: authenticated owner accessing explicit subcollection "${subcollection}"`,
      };
    }

    // Hardened aiUsage rules
    if (operation === 'read') {
      return {
        allowed: true,
        reason: 'Access granted: authenticated owner reading aiUsage document',
      };
    }

    if (operation === 'delete') {
      const profileExists = context.userProfileExists !== false;
      if (profileExists) {
        return {
          allowed: false,
          reason: 'aiUsage delete denied: cannot delete usage counter while profile exists',
        };
      }
      return {
        allowed: true,
        reason: 'aiUsage delete allowed during GDPR erasure after profile deletion',
      };
    }

    if (!DATE_ID_REGEX.test(docId)) {
      return {
        allowed: false,
        reason: 'aiUsage write denied: document ID must be YYYY-MM-DD',
      };
    }

    const { existingData = null, newData = null } = context;

    if (!hasExactAllowedUsageKeys(newData)) {
      return {
        allowed: false,
        reason: 'aiUsage write denied: keys must be exactly count and updatedAt',
      };
    }

    if (operation === 'create' || (operation === 'write' && !existingData)) {
      if (newData.count !== 1) {
        return {
          allowed: false,
          reason: 'aiUsage create denied: initial count must be strictly 1',
        };
      }
      return {
        allowed: true,
        reason: 'aiUsage create granted with initial count == 1',
      };
    }

    if (operation === 'update' || (operation === 'write' && existingData)) {
      if (!existingData || typeof existingData.count !== 'number') {
        return {
          allowed: false,
          reason: 'aiUsage update denied: missing valid existing count',
        };
      }
      if (!Number.isInteger(newData.count)) {
        return {
          allowed: false,
          reason: 'aiUsage update denied: count must be an integer',
        };
      }
      if (existingData.count >= AI_DAILY_CAP || newData.count > AI_DAILY_CAP) {
        return {
          allowed: false,
          reason: `aiUsage update denied: daily limit (${AI_DAILY_CAP}) reached`,
        };
      }
      if (newData.count !== existingData.count + 1) {
        return {
          allowed: false,
          reason: 'aiUsage update denied: count can only increment strictly by +1',
        };
      }
      return {
        allowed: true,
        reason: 'aiUsage update granted: monotonic +1 increment within daily cap',
      };
    }

    return {
      allowed: false,
      reason: 'aiUsage write denied: unsupported write payload',
    };
  }

  // 2. Default deny for all other collections
  return {
    allowed: false,
    reason: `Default deny: no rule allows access to collection "${segments[0]}"`,
  };
}

/**
 * Validates the raw firestore.rules file content against strict security best practices.
 *
 * @param {string} rulesText - Raw text of firestore.rules
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateFirestoreRulesText(rulesText) {
  const errors = [];

  if (!rulesText.includes("rules_version = '2'")) {
    errors.push("Missing rules_version = '2'");
  }

  if (!rulesText.includes('service cloud.firestore')) {
    errors.push("Missing 'service cloud.firestore'");
  }

  if (
    rulesText.includes('allow read, write: if true;') ||
    rulesText.includes('allow read: if true;') ||
    rulesText.includes('allow write: if true;')
  ) {
    errors.push('CRITICAL: Insecure open rule detected (allow ... if true)');
  }

  if (!rulesText.includes('request.auth != null')) {
    errors.push('Missing authentication check: request.auth != null');
  }

  if (!rulesText.includes('request.auth.uid == userId')) {
    errors.push('Missing owner isolation check: request.auth.uid == userId');
  }

  if (!rulesText.includes('allow read, write: false;')) {
    errors.push('Missing default deny rule: allow read, write: false;');
  }

  // Verify wildcard inside /users/{userId} has been removed (only root default-deny match /{document=**} remains)
  const wildcardMatches = rulesText.match(/match\s*\/\{document=\*\*\}/g) || [];
  if (wildcardMatches.length !== 1) {
    errors.push(
      `Expected exactly 1 wildcard match (root default-deny), found ${wildcardMatches.length}`
    );
  }

  // Verify all explicit subcollections are declared
  ['periods', 'dailyLogs', 'doctorVisits', 'aiUsage'].forEach((sub) => {
    if (!rulesText.includes(`match /${sub}/`)) {
      errors.push(`Missing explicit rule for subcollection "${sub}"`);
    }
  });

  // Verify aiUsage cap and monotonic counter rule
  if (!rulesText.includes('resource.data.count < 50') || !rulesText.includes('resource.data.count + 1')) {
    errors.push('Missing aiUsage daily cap (< 50) or monotonic +1 enforcement');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
