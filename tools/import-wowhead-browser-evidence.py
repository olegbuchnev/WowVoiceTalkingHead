"""Validate a browser export offline, then save only confirmed public NPC evidence."""
import argparse
import hashlib
import importlib.util
import json
from pathlib import Path

spec = importlib.util.spec_from_file_location('appearances', Path(__file__).with_name('fill-wowhead-appearances.py'))
appearances = importlib.util.module_from_spec(spec)
spec.loader.exec_module(appearances)


def validate(data):
    if data.get('schema') != 'talkinghead-wowhead-evidence-v1':
        raise ValueError('Unexpected browser evidence schema')
    ids = data.get('requestedNPCs')
    if not isinstance(ids, list) or not 0 < len(ids) <= 500 or any(type(n) is not int or not 0 < n < 900000000 for n in ids) or len(set(ids)) != len(ids):
        raise ValueError('Invalid requested NPC list')
    records = data.get('records')
    if not isinstance(records, list) or len(records) > len(ids):
        raise ValueError('Invalid browser records')
    verified, seen = [], set()
    for row in records:
        npc = row.get('npcID')
        if type(npc) is not int or npc not in ids or npc in seen:
            raise ValueError('Unexpected or duplicate NPC')
        seen.add(npc)
        if row.get('status') != 'verified':
            continue
        body = row.get('evidenceHtml')
        if row.get('httpStatus') != 200 or not isinstance(body, str) or len(body) > 200000:
            raise ValueError('Invalid page evidence')
        if hashlib.sha256(body.encode()).hexdigest() != row.get('evidenceSHA256'):
            raise ValueError('Evidence hash mismatch')
        supplement = appearances.parse_page(npc, body, row.get('url', ''))
        verified.append((npc, body, supplement))
    return verified


def run():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('bundle', type=Path)
    parser.add_argument('--output', type=Path, default=appearances.ROOT/'artifacts/review/wowhead-pages')
    args = parser.parse_args()
    if args.bundle.stat().st_size > 50_000_000:
        raise ValueError('Evidence bundle is too large')
    data = json.loads(args.bundle.read_text(encoding='utf-8-sig'))
    verified = validate(data)  # Validate the whole bundle before writing any page.
    args.output.mkdir(parents=True, exist_ok=True)
    for npc, body, _ in verified:
        target = args.output/f'{npc}.html'
        if target.exists() and target.read_text(encoding='utf-8') != body:
            raise ValueError(f'Existing evidence differs for NPC {npc}; use a new output directory')
    for npc, body, _ in verified:
        (args.output/f'{npc}.html').write_text(body, encoding='utf-8')
    report = {'requested':len(data['requestedNPCs']), 'received':len(data['records']),
              'verified':len(verified), 'pendingNPCs':[n for n in data['requestedNPCs'] if n not in {v[0] for v in verified}],
              'supplements':{str(n):s for n,_,s in verified}}
    appearances.save(args.output/'browser-import-report.json', report)
    print(json.dumps({k:v for k,v in report.items() if k!='supplements'}))


if __name__ == '__main__':
    run()
