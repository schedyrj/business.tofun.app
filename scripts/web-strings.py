# Yalnız vebə aid mətnlər: açar → (az, en, ru, tr). İşə salın: python3 scripts/web-strings.py
import json, os, sys
path = os.path.join(os.path.dirname(__file__), '..', 'src', 'messages', 'web')
NEW = json.loads(sys.stdin.read())
for i, loc in enumerate(['az', 'en', 'ru', 'tr']):
    f = os.path.join(path, f'{loc}.json')
    data = json.load(open(f))
    for k, v in NEW.items():
        data[k] = v[i]
    json.dump(data, open(f, 'w'), ensure_ascii=False, indent=1)
print('ok', len(NEW))
