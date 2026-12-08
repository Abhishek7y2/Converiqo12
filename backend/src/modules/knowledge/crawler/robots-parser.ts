export interface RobotsRule {
  type: 'allow' | 'disallow';
  pattern: string;
}

export class RobotsTxtParser {
  private rules: RobotsRule[] = [];

  constructor(robotsTxtContent?: string, userAgent = 'ConveriqoBot') {
    if (robotsTxtContent) {
      this.parse(robotsTxtContent, userAgent);
    }
  }

  public parse(content: string, targetAgent = 'ConveriqoBot') {
    this.rules = [];
    const lines = content.split(/\r?\n/);
    let currentUserAgentApplies = false;

    for (let rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;

      const colonIdx = line.indexOf(':');
      if (colonIdx === -1) continue;

      const field = line.slice(0, colonIdx).trim().toLowerCase();
      const value = line.slice(colonIdx + 1).trim();

      if (field === 'user-agent') {
        const agent = value.toLowerCase();
        if (agent === '*' || agent === targetAgent.toLowerCase()) {
          currentUserAgentApplies = true;
        } else {
          currentUserAgentApplies = false;
        }
      } else if (currentUserAgentApplies) {
        if (field === 'disallow') {
          if (value.length > 0) {
            this.rules.push({ type: 'disallow', pattern: value });
          }
        } else if (field === 'allow') {
          if (value.length > 0) {
            this.rules.push({ type: 'allow', pattern: value });
          }
        }
      }
    }
  }

  /**
   * Checks whether a given path is permitted under parsed robots.txt rules.
   * Default: allowed if no rule matches.
   */
  public isAllowed(pathname: string): boolean {
    if (this.rules.length === 0) return true;

    let matchingRule: RobotsRule | null = null;
    let longestMatchLen = -1;

    for (const rule of this.rules) {
      if (this.matchesPattern(pathname, rule.pattern)) {
        if (rule.pattern.length > longestMatchLen) {
          longestMatchLen = rule.pattern.length;
          matchingRule = rule;
        }
      }
    }

    if (!matchingRule) return true;
    return matchingRule.type === 'allow';
  }

  private matchesPattern(pathname: string, pattern: string): boolean {
    if (pattern === '/') return true;
    const cleanPattern = pattern.endsWith('/') ? pattern.slice(0, -1) : pattern;
    if (pathname.startsWith(cleanPattern)) return true;
    return false;
  }
}
