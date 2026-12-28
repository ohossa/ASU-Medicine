#!/usr/bin/env python3
"""Read-only local intake. Produce review packets, never a release or an answer key."""
import argparse
import fcntl
import hashlib
import json
import os
import re
import shutil
import stat
import subprocess
import tempfile
import time
import zipfile
from datetime import datetime
from html import escape
from urllib.parse import quote
from pathlib import Path
from xml.etree import ElementTree

import fitz

QUESTIONS = re.compile(r'\b(?:mcqs?|questions?|tests?|finals?|exams?|quizz?es|quiz|past papers?|recalls?|answer keys?|midterms?|ospe|osce|essays?)\b|[أا]سئلة|امتحان|تجميع', re.I)
BOOKS = re.compile(r'\b(?:books?|textbooks?|manual|notes?|handouts?|slides?|lectures?|summary)\b|كتاب|ملخص|محاضر', re.I)
NUMBER = re.compile(r'^\s*(?:q(?:uestion)?\s*)?(\d{1,4})[.):\-]\s*(?=\D)', re.I)
RTL_NUMBER = re.compile(r'(?<=[A-Za-z]) +\.(\d{1,3}) *$')
PROMPT = re.compile(r'^\s*(?:which|what|where|why|how|describe|list|enumerate|explain|compare|define|اذكر|ما هو|اختر)\b', re.I)
OPTION = re.compile(r'^\s*\(?([A-Hأبجده])\s*[.)\-:]\s*(\S.*)', re.I)
PRINTED_KEY = re.compile(r'^\s*(?:(?:correct|model)\s+)?(?:answer|ans|key|الإجابة|الاجابة)\s*[.:\-]\s*\S', re.I)
IMAGE = {'.png', '.jpg', '.jpeg', '.tiff', '.tif', '.bmp', '.webp'}
MIB = 1024 * 1024


def save(path, data):
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + '\n', encoding='utf8')


def digest(path):
    with path.open('rb') as file:
        return hashlib.file_digest(file, 'sha256').hexdigest()


def discover(inbox):
    files = {}
    for base, dirs, names in os.walk(inbox):
        dirs[:] = [d for d in dirs if not d.startswith('.') and not d.endswith('.download')]
        for name in sorted(names):
            path = Path(base) / name
            if name.startswith(('.', '~$')) or name.endswith(('.part', '.download', '.crdownload', '.tmp')):
                continue
            info = path.lstat()
            if stat.S_ISREG(info.st_mode):
                files[path.relative_to(inbox).as_posix()] = (info.st_size, info.st_mtime_ns)
    return files


def office_text(path):
    from io import StringIO
    if path.suffix == '.xlsx':
        import openpyxl
        book = openpyxl.load_workbook(path, read_only=True, keep_links=False)
        try:
            for sheet in book:
                out = StringIO()
                for row in sheet.values:
                    out.write('\t'.join('' if v is None else str(v) for v in row) + '\n')
                    if out.tell() > 10 * MIB:
                        raise ValueError('Large worksheet requires manual extraction')
                yield sheet.title + '\n' + out.getvalue()
        finally:
            book.close()
        return
    with zipfile.ZipFile(path) as archive:
        names = ['word/document.xml'] if path.suffix == '.docx' else sorted(
            (n for n in archive.namelist() if re.fullmatch(r'ppt/slides/slide\d+\.xml', n)),
            key=lambda n: int(re.search(r'\d+', n)[0]))
        for name in names:
            root = ElementTree.fromstring(archive.read(name))
            yield '\n'.join(''.join(t.text or '' for t in p.iter() if t.tag.split('}')[-1] == 't')
                            for p in root.iter() if p.tag.split('}')[-1] == 'p')


def native_pages(path):
    ext = path.suffix
    if ext in IMAGE or ext == '.pdf':
        with fitz.open(path) as doc:
            if doc.needs_pass or not len(doc):
                raise ValueError('Locked or empty document')
            for page in doc:
                yield page.get_text(sort=True) if doc.is_pdf else '', page
    elif ext in {'.docx', '.pptx', '.xlsx'}:
        with zipfile.ZipFile(path) as z:
            if sum(i.file_size for i in z.infolist()) > 128 * MIB:
                raise ValueError('Large Office container requires manual extraction')
        for text in office_text(path):
            yield text, None
    elif ext in {'.txt', '.md', '.csv', '.tsv', '.json'} and path.stat().st_size <= 32 * MIB:
        for text in path.read_text(encoding='utf-8-sig').split('\f'):
            yield text, None
    else:
        raise ValueError('Unsupported format or size')


def needs_ocr(text, page):
    if len(re.findall(r'\w', text)) < 35 or re.search(r'\ufffd|\(cid:\d+\)|[\x00-\x08]', text):
        return True
    # A searchable header is common above a scanned body.
    return any((fitz.Rect(image['bbox']) & page.rect).get_area() > page.rect.get_area() * .25
               for image in page.get_image_info())


def render(page, dpi):
    area = page.rect.get_area()
    if area <= 0:
        raise ValueError('Invalid page geometry')
    scale = min(dpi / 72, (14_000_000 / area) ** .5, 8000 / max(page.rect.width, page.rect.height))
    return page.get_pixmap(matrix=fitz.Matrix(scale, scale), alpha=False).tobytes('png')


def ocr(image):
    result = subprocess.run(['tesseract', 'stdin', 'stdout', '-l', os.getenv('QUESTION_OCR_LANG', 'eng')],
                            input=image, capture_output=True, timeout=90)
    if result.returncode:
        raise ValueError('OCR failed: ' + result.stderr.decode(errors='replace')[:200])
    return result.stdout.decode().strip()


def classify(path, origin, force):
    if path.suffix in IMAGE and path.stat().st_size > 48 * MIB:
        raise ValueError('Large image requires review')
    name = re.sub(r'[_\-]+', ' ', Path(origin).stem)
    hint, book = bool(QUESTIONS.search(name)), bool(BOOKS.search(name))
    scanned = found = False
    for n, (text, page) in enumerate(native_pages(path)):
        found = True
        if force:
            return 'Questions', 'Explicit selection'
        if n in (0, 1) and page is not None and needs_ocr(text, page) and not (hint or book):
            scanned = True
            text += '\n' + ocr(render(page, 140))
        lines = text.splitlines()
        prompts = sum(bool(PROMPT.match(line) or NUMBER.match(line) or re.search('[?؟]', line)) for line in lines)
        choices = sum(bool(OPTION.match(line)) for line in lines)
        if (prompts and choices >= 2) or sum(bool(PROMPT.match(line)) for line in lines) >= 2:
            return ('Review', 'Question signals in reference') if book else ('Questions', 'Prompts and choices or repeated prompts')
        if n >= 4:
            break
    if not found:
        raise ValueError('No readable sections')
    if hint and book:
        return 'Review', 'Conflicting filename signals'
    if hint:
        return 'Questions', 'Question filename, check contents'
    if book:
        return 'References', 'Book or notes filename, confirm exclusion'
    return 'Review', 'Unclear scan' if scanned else 'Unclear contents'


def collect(job, inputs, classifier=classify):
    rows, copies = [], {}
    remaining = 8 * 1024 * MIB
    def visit(path, origin, force, depth=0):
        nonlocal remaining
        sha = digest(path)
        if path.suffix.lower() == '.zip' and depth < 3:
            try:
                with zipfile.ZipFile(path) as z:
                    if len(z.infolist()) > 20000:
                        raise ValueError('Too many ZIP entries')
                    start = len(rows)
                    for i, info in enumerate(z.infolist()):
                        name = info.filename.replace('\\', '/')
                        if info.is_dir() or name.startswith('__MACOSX/') or Path(name).name.startswith('._') or Path(name).name == '.DS_Store':
                            continue
                        source = f'{origin}!/{name}'
                        if len(rows) >= 20000:
                            raise ValueError('File count limit')
                        member = path.parent / f'entry-{depth}-{i}{safe_ext(name)}'
                        try:
                            if ('..' in Path(name).parts or name.startswith('/') or re.match('^[a-zA-Z]:', name)
                                    or stat.S_ISLNK(info.external_attr >> 16) or info.flag_bits & 1
                                    or info.file_size > min(512 * MIB, remaining)):
                                raise ValueError('Unsafe, encrypted or oversized ZIP member')
                            remaining -= info.file_size
                            with z.open(info) as src, member.open('xb') as dst:
                                shutil.copyfileobj(src, dst)
                            visit(member, source, force, depth + 1)
                        except (ValueError, zipfile.BadZipFile, RuntimeError, EOFError) as err:
                            rows.append(dict(source=source, category='Review', reason=str(err)))
                        finally:
                            member.unlink(missing_ok=True)
                    if len(rows) > start:
                        return
            except (ValueError, zipfile.BadZipFile) as err:
                rows.append(dict(source=origin, sha256=sha, category='Review', reason=str(err)))
                return
        try:
            category, reason = classifier(path, origin, force)
        except Exception as err:
            category, reason = 'Review', str(err)
        row = dict(source=origin, sha256=sha, category=category, reason=reason)
        key = (category, sha, path.suffix)
        if key not in copies:
            label = re.sub(r'[^\w.-]+', ' ', origin).strip(' .').encode()[-140:].decode(errors='ignore')
            label = Path(label or 'file').stem
            target = Path('INPUT') / category / f'{len(rows)+1:05} - {label} - {sha[:12]}{path.suffix}'
            shutil.copyfile(path, job / target)
            copies[key] = str(target)
        else:
            row['duplicate'] = True
        rows.append(dict(row, copy=copies[key]))

    for path, origin in inputs:
        visit(path, origin, origin.startswith('Force Questions/'))
    return rows


def safe_ext(name):
    ext = Path(name).suffix.lower()
    return ext if re.fullmatch(r'\.[a-z0-9]{1,10}', ext) else '.bin'


def extract(job, rows):
    pages, items, queue = [], [], []
    for row in rows:
        if row['category'] != 'Questions':
            queue.append(row)
            continue
        if row.get('duplicate'):
            continue
        source = row['copy']
        current = None
        try:
            for number, (text, page) in enumerate(native_pages(job / source), 1):
                key = f'{Path(source).name[:5]}-p{number:04}'
                record = dict(source=source, page=number, id=key, method='native', checked=False)
                pages.append(record)
                native = Path('OCR') / f'{key}.native.txt'
                (job / native).write_text(text)
                record['text'] = str(native)
                if page is not None:
                    try:
                        scan = needs_ocr(text, page)
                        png = render(page, 300 if scan else 130)
                        (job / 'PAGES' / f'{key}.png').write_bytes(png)
                        if scan:
                            result = ocr(png)
                            candidate = Path('OCR') / f'{key}.ocr.txt'
                            (job / candidate).write_text(result)
                            if len(re.findall(r'\w', result)) < 10:
                                raise ValueError('Sparse OCR, check page manually')
                            record.update(method='ocr', text=str(candidate))
                            text = result
                    except Exception as err:
                        record.update(method='review', error=str(err))
                else:
                    record['unit'] = 'logical section, inspect original layout and embedded images'
                queue.append(dict(record, reason=record.get('error', 'Check transcription, figures, keys and completeness')))
                lines = text.splitlines()
                quiz_start = None
                rtl = {}
                if record['method'] == 'ocr':
                    # Some exported quizzes place the question ordinal at the right margin.
                    markers = {i:m for i,s in enumerate(lines, 1) if (m := RTL_NUMBER.search(s))}
                    nums = [int(m[1]) for m in markers.values()]
                    if any(b == a + 1 for a,b in zip(nums, nums[1:])):
                        rtl = markers
                    if re.search(r'you have completed \d+%', text, re.I):
                        header = next((i for i,s in enumerate(lines[:8]) if re.search(r'\bquiz\d*\s*$',s,re.I)), None)
                        if header is not None:
                            quiz_start = next((i for i,s in enumerate(lines,1) if i>header+1 and s.strip()), None)
                            current = None
                for line_no, line in enumerate(lines, 1):
                    if quiz_start and line_no < quiz_start:
                        continue
                    numbered = NUMBER.match(line) or rtl.get(line_no)
                    prompt = PROMPT.match(line) or (
                        line.rstrip().endswith(('?', '؟', ':')) and not OPTION.match(line)
                        and not PRINTED_KEY.match(line) and any(OPTION.match(s) for s in lines[line_no:line_no+3]))
                    if numbered or line_no == quiz_start or (prompt and (not current or current['labels'])):
                        current = dict(id=f"{row['sha256']}-p{number}-l{line_no}", source=source,
                                       start=number, end=number, line=line_no, number=numbered[1] if numbered else None,
                                       labels=[], options=[], printed_keys=[], raw=[], needsReview=True)
                        items.append(current)
                    if current:
                        current['raw'].append(line)
                        current['end'] = number
                        if match := OPTION.match(line):
                            current['labels'].append(match[1])
                            current['options'].append(dict(page=number, line=line_no, label=match[1], text=match[2]))
                        elif PRINTED_KEY.match(line):
                            current['printed_keys'].append(dict(page=number, line=line_no, raw=line))
            if not current:
                queue.append(dict(source=source, reason='No reliable boundary, inspect every section'))
        except Exception as err:
            queue.append(dict(source=source, reason=f'Incomplete extraction: {err}'))
    for item in items:
        item['raw'] = '\n'.join(item['raw'])
    save(job / 'EXTRACTION/pages.json', pages)
    save(job / 'EXTRACTION/occurrences.json', items)
    save(job / 'REVIEW/queue.json', queue)
    counts = {name: sum(r['category'] == name for r in rows) for name in ('Questions', 'References', 'Review')}
    counts.update(pages=len(pages), ocr=sum(p['method'] == 'ocr' for p in pages),
                  failed_pages=sum(p['method'] == 'review' for p in pages), candidates=len(items))
    save(job / 'CHECKPOINT.json', dict(stage='source-review', ready=False, counts=counts))
    summary = ['# Local question intake', '', 'Review required. No answers inferred or banks changed.', '']
    summary.extend(f'- {name} — {count}' for name, count in counts.items())
    summary += ['', '## Next steps', '', '1. Check all file decisions below, including references. See REVIEW/queue.json.',
                '2. Compare every page with the originals, including answer keys, continuations and images.',
                '3. Reconcile EXTRACTION/occurrences.json with the source. Follow QUESTION_IMPORT_WORKFLOW.md for medical review, placement, staging and tests.',
                '', '## Files', '']
    summary.extend('    ' + json.dumps([r['category'], r['source'], r['reason'], r.get('copy')], ensure_ascii=False) for r in rows)
    (job / 'START HERE.md').write_text('\n'.join(summary) + '\n')
    report = ["""<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline'">
<title>A-Plus · Source review</title>
<style>
:root{color-scheme:light dark}body{font:16px/1.55 system-ui;margin:auto;max-width:64rem;padding:4vw}
header{border-block-end:2px solid #37928c;padding-bottom:1rem}h1{margin:.25em 0;letter-spacing:-.04em}
a{color:light-dark(#06665e,#7adccd);text-underline-offset:.2em}li{border-bottom:1px solid #8886;padding-block:.8em;overflow-wrap:anywhere}
ul{padding:0;list-style:none}small{display:block;opacity:.85}nav{display:flex;gap:1rem;flex-wrap:wrap}
</style><header><b>A-Plus &nbsp; / &nbsp; Source review</b><h1>Check the source files</h1>
<p>Review every file decision and compare every page before approving any questions. No answers inferred or banks changed.</p>
<nav><a href="EXTRACTION/occurrences.json">Read candidates</a><a href="PAGES/">View pages</a>
<a href="OCR/">Read text</a><a href="REVIEW/queue.json">Review queue</a><a href="MANIFEST.json">Source records</a></nav></header>"""]
    report.append('<p>' + ' · '.join(f'{counts[k]} {k.replace("_", " ")}' for k in ('pages','ocr','failed_pages','candidates')) + '</p>')
    for category in ('Review', 'Questions', 'References'):
        report.append(f'<h2>{category} ({counts[category]})</h2><ul>')
        for row in rows:
            if row['category'] == category:
                name = escape(row['source'])
                if row.get('copy') and category != 'Review' and Path(row['copy']).suffix in IMAGE | {'.pdf', '.txt', '.csv'}:
                    name = f'<a href="{quote(row["copy"])}">{name}</a>'
                detail = escape(row['reason']) + (' · duplicate copy' if row.get('duplicate') else '')
                report.append(f'<li>{name}<small>{detail}</small></li>')
        report.append('</ul>')
    (job / 'START HERE.html').write_text('\n'.join(report) + '</html>')


def run(home):
    inbox, jobs = home / 'Drop Here', home / 'Jobs'
    for directory in (inbox, jobs):
        directory.mkdir(mode=0o700, parents=True, exist_ok=True)
        if directory.is_symlink():
            raise ValueError('Use real intake directories')
    with (home / '.lock').open('w') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        before = discover(inbox)
        if not before:
            return
        seen = set()
        for manifest in jobs.glob('*/MANIFEST.json'):
            if manifest.parent.name.startswith('.'):
                continue
            for name, sha in json.loads(manifest.read_text())['inputs'].items():
                seen.add((name, sha))
        fresh = {}
        for name in sorted(before):
            sha = digest(inbox / name)
            if (name, sha) not in seen:
                fresh[name] = sha
        if not fresh:
            return
        with tempfile.TemporaryDirectory(dir=jobs, prefix='.work-') as tmp:
            work = Path(tmp)
            job = work / 'job'
            for folder in ('INPUT/Archives', 'INPUT/Questions', 'INPUT/References', 'INPUT/Review', 'PAGES', 'OCR',
                           'EXTRACTION', 'REVIEW', 'ORGANIZATION', 'STAGING', 'VERIFICATION', 'DELIVERY'):
                (job / folder).mkdir(parents=True)
            inputs = []
            for i, (name, sha) in enumerate(fresh.items()):
                snapshot = work / f'input-{i}{safe_ext(name)}'
                shutil.copyfile(inbox / name, snapshot)
                if digest(snapshot) != sha:
                    raise ValueError('Input changed while copying, retry when download finishes')
                inputs.append((snapshot, name))
            rows = collect(job, inputs)
            save(job / 'MANIFEST.json', dict(inputs=fresh, files=rows))
            for path, name in inputs:
                if path.suffix == '.zip':
                    path.rename(job / 'INPUT/Archives' / (fresh[name] + '.zip'))
            extract(job, rows)
            after = discover(inbox)
            if any(before[name] != after.get(name) for name in fresh):
                raise ValueError('A source changed, retry when stable')
            target = jobs / datetime.now().strftime('%Y-%m-%d_%H%M%S-%f')
            job.rename(target)
            return target


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('home', type=Path)
    parser.add_argument('--watch', action='store_true')
    args = parser.parse_args()
    os.umask(0o077)
    last = None
    while True:
        try:
            if args.watch:
                now = discover(args.home / 'Drop Here')
                time.sleep(5)
                if now == last or now != discover(args.home / 'Drop Here'):
                    continue
            job = run(args.home)
            print(f'Review {job / "START HERE.html"}' if job else 'No new files.', flush=True)
            if not args.watch:
                break
            last = now
        except (OSError, ValueError) as err:
            if not args.watch:
                raise
            print(f'Intake paused, retrying: {err}', flush=True)
            time.sleep(15)


if __name__ == '__main__':
    main()
