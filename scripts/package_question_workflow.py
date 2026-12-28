#!/usr/bin/env python3
"""Refresh the offline destination map and package the active local intake workflow."""
from datetime import date
import hashlib
import json
from pathlib import Path
import sys
import zipfile

ROOT = Path(__file__).resolve().parents[1]
CONTEXT = 'question-workflow/website-destination-context.json'
FILES = ['ADDING_QUESTIONS.md', 'CONVERSION_PROMPTS_MASTER.md', 'OCR_CLEANER_PROMPT.md',
         'QUESTION_IMPORT_WORKFLOW.md', 'question-workflow/LOCAL_INTAKE.md',
         'question-workflow/CHAPTER_ORGANIZATION_PROMPT.md', 'question-workflow/START_TO_FINISH.md',
         'question-workflow/README.md', 'data-format-v2/schema.md', 'data-format-v2/import-workflow.md',
         'scripts/question_drop.py', 'scripts/test_question_drop.py', 'scripts/module_library.py',
         'scripts/test_module_library.py', 'question-workflow/ANTIGRAVITY.md', CONTEXT]


def formatted(data):
    return (json.dumps(data, indent=2, ensure_ascii=False) + '\n').encode()


def valid_lectures(subject):
    names = subject.get('lectureNames')
    count = subject.get('lectureCount')
    if (type(count) is not int or not isinstance(names, list) or len(names) != count
            or any(not isinstance(name, str) or not name.strip() for name in names)):
        return False
    numbers = subject.get('lectureNumbers', list(range(1, count + 1)))
    if (not isinstance(numbers, list) or len(numbers) != count
            or any(type(n) is not int or n < 0 for n in numbers) or len(set(numbers)) != count):
        return False
    return all(type(q.get('lecture')) is int and q['lecture'] in numbers for q in subject['questions'])


def refresh():
    path = ROOT / CONTEXT
    context = json.loads(path.read_bytes())
    modules, flags = [], []
    for bank in sorted(ROOT.glob('src/imports/year-*/semester-*/*.json')):
        raw = bank.read_bytes()
        data = json.loads(raw)
        meta = data['meta']
        if bank.stem != meta['moduleCode']:
            raise ValueError(f'Module mismatch in {bank.name}')
        chapters = []
        for chapter in data['chapters']:
            info = {key: chapter[key] for key in ('id', 'title', 'subtitle', 'lectureRange', 'bankSection', 'examPeriod') if key in chapter}
            info['subjects'] = []
            for subject in chapter['subjects']:
                info['subjects'].append({k: subject[k] for k in ('id', 'name', 'iconName', 'lectures', 'lectureCount', 'lectureNames', 'lectureNumbers') if k in subject})
                if not valid_lectures(subject):
                    flags.append(dict(module=bank.stem, chapter_id=chapter['id'], subject=subject['id'],
                                      issue='Check lecture names, count and question numbers before mapping.'))
            chapters.append(info)
        modules.append(dict(canonical_path=str(bank.relative_to(ROOT)), bank_sha256=hashlib.sha256(raw).hexdigest(),
                            schema_version=data['schemaVersion'], meta=meta, chapters=chapters))
    if not modules or len(modules) != len({m['meta']['moduleCode'] for m in modules}):
        raise ValueError('Missing or duplicated module destinations')
    context.update(snapshot_date=date.today().isoformat(), modules=modules, metadata_review_flags=flags)
    path.write_bytes(formatted(context))
    print(len(modules), 'bank hashes refreshed,', len(flags), 'lecture metadata flags')


if __name__ == '__main__':
    if len(sys.argv) != 2 or Path(sys.argv[1]).suffix != '.zip':
        raise SystemExit('Usage: python3 scripts/package_question_workflow.py NEW-ARCHIVE.zip')
    target = Path(sys.argv[1])
    if target.exists():
        raise SystemExit('Archive exists. Choose a new filename.')
    refresh()
    assets = {name: (ROOT / name).read_bytes() for name in FILES}
    assets['PACKAGE_README.txt'] = b'Start with question-workflow/LOCAL_INTAKE.md for downloads or ADDING_QUESTIONS.md for reviewed material. Use the current repository for website commands. No question banks, credentials or private review records included.\n'
    assets['SHA256.json'] = formatted({name: hashlib.sha256(data).hexdigest() for name, data in assets.items()})
    with zipfile.ZipFile(target, 'x', zipfile.ZIP_DEFLATED) as bundle:
        for name, data in assets.items():
            bundle.writestr(name, data)
    with zipfile.ZipFile(target) as bundle:
        if any(bundle.read(name) != data for name, data in assets.items()):
            raise ValueError('Archive verification failed')
