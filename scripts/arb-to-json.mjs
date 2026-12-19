// ARB (mobil tətbiqin l10n mənbəyi) → src/messages/*.json
// İstifadə: node scripts/arb-to-json.mjs <tofun_business/lib/l10n qovluğu>
import fs from 'node:fs';
import path from 'node:path';

const src = process.argv[2];
if (!src) {
  console.error('ARB qovluğunu göstərin: node scripts/arb-to-json.mjs ../tofun_business/lib/l10n');
  process.exit(1);
}

const out = path.resolve('src/messages');
for (const locale of ['az', 'en', 'ru', 'tr']) {
  const arb = JSON.parse(fs.readFileSync(path.join(src, `app_${locale}.arb`), 'utf8'));
  const messages = {};
  for (const [key, value] of Object.entries(arb)) {
    if (key.startsWith('@')) continue;
    messages[key] = value;
  }
  fs.writeFileSync(path.join(out, `${locale}.json`), JSON.stringify(messages, null, 1) + '\n');
  console.log(locale, Object.keys(messages).length);
}
