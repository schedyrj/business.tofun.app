/**
 * ARB mətnləri üçün kiçik ICU formatlayıcı: `{name}`, `{count, plural, =1{…} other{…}}`
 * və `{kind, select, a{…} other{…}}`. Bütöv kitabxana yükləməyə dəyməz.
 */

type Params = Record<string, string | number>;

function matchBrace(text: string, open: number): number {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === '{') depth++;
    else if (text[i] === '}') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function parseOptions(body: string): Record<string, string> {
  const options: Record<string, string> = {};
  let i = 0;
  while (i < body.length) {
    while (i < body.length && /\s/.test(body[i])) i++;
    const start = i;
    while (i < body.length && body[i] !== '{' && !/\s/.test(body[i])) i++;
    const key = body.slice(start, i);
    while (i < body.length && /\s/.test(body[i])) i++;
    if (body[i] !== '{') break;
    const end = matchBrace(body, i);
    if (end < 0) break;
    options[key] = body.slice(i + 1, end);
    i = end + 1;
  }
  return options;
}

export function formatIcu(template: string, params: Params | undefined, locale: string): string {
  if (!template.includes('{')) return template;
  let out = '';
  let i = 0;
  while (i < template.length) {
    const ch = template[i];
    if (ch !== '{') {
      out += ch;
      i++;
      continue;
    }
    const end = matchBrace(template, i);
    if (end < 0) {
      out += template.slice(i);
      break;
    }
    const inner = template.slice(i + 1, end);
    const complex = /^\s*(\w+)\s*,\s*(plural|select)\s*,([\s\S]*)$/.exec(inner);
    if (complex) {
      const [, name, kind, rest] = complex;
      const value = params?.[name];
      const options = parseOptions(rest);
      let chosen: string | undefined;
      if (kind === 'plural') {
        const n = Number(value ?? 0);
        chosen = options[`=${n}`] ?? options[new Intl.PluralRules(locale).select(n)] ?? options.other;
        if (chosen !== undefined) chosen = chosen.replace(/#/g, String(n));
      } else {
        chosen = options[String(value)] ?? options.other;
      }
      out += formatIcu(chosen ?? '', params, locale);
    } else {
      const name = inner.trim();
      out += params && name in params ? String(params[name]) : `{${inner}}`;
    }
    i = end + 1;
  }
  return out;
}
