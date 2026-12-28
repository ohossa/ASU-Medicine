"""Local semester library. Only read module inboxes and the existing unfiled drop."""
import argparse
from collections import Counter
import fcntl
from html import escape
import json
import os
from pathlib import Path
import re
import shutil
import shlex
import sys
import tempfile
import time
from urllib.parse import quote

import question_drop as drop

INBOX = '00 Drop Here'
QUESTIONS = '01 Questions'
LECTURES = '02 Lectures and slides'
BOOKS = '03 Books and handouts'
DOCTORS = '04 Doctor materials'
NOTES = '05 Notes and revision'
PRACTICAL = '06 Clinical and practical'
REVIEW = '07 Check manually'
GROUPS = (QUESTIONS, LECTURES, BOOKS, DOCTORS, NOTES, PRACTICAL, REVIEW)
QUESTION_PATH = re.compile(r'\b(?:q(?:s|uestions?)|mcqs?|quiz(?:zes)?|formative[s]?|previous (?:year|pos)|exams?|essays?|mock|osce|ospe|qbank|endrounds?)\b|[أا]س[ئء]لة|امتحان',re.I)
DOCTOR = re.compile(r'(?:^|\s)(?:dr|doctor|prof)(?:\.\s*|\s+)\w+|^د[. _]|الشوربجي',re.I)
SUPPORTED = drop.IMAGE | {'.pdf','.md','.txt','.csv','.tsv','.json','.pptx','.docx','.xlsx','.ppt'}


def clean(text):
    text = re.sub(r'[_\s]+', ' ', re.sub(r'[^\w\s&()+.,–-]', ' ', text)).strip(' .-')
    return text.encode()[:150].decode(errors='ignore').strip() or 'Untitled'


def setup(home):
    home=home.resolve()
    catalog = home/'Website destinations.json'
    if not catalog.exists():
        catalog = Path(__file__).resolve().parents[1]/'question-workflow/website-destination-context.json'
    modules = {}
    for entry in json.loads(catalog.read_text())['modules']:
        meta = entry['meta']
        code = meta['moduleCode']
        if not re.fullmatch(r'[A-Z0-9-]+',code) or code in modules:
            raise ValueError('Invalid or repeated catalog code')
        module = (home/'Modules'/f"Year {int(meta['year'])}"/f"Semester {int(meta['semester'])}"
                  /f"{code} · {clean(meta['moduleName'])}")
        for folder in (INBOX,*GROUPS):
            dest=module/folder
            if dest.resolve()!=dest.absolute():
                raise ValueError('Use real module directories')
            dest.mkdir(mode=0o700,parents=True,exist_ok=True)
        modules[code]=module
    return modules


def group(path, origin, force):
    name = re.sub(r'[_-]+',' ',Path(origin).stem).lower()
    context = re.sub(r'[_-]+',' ',origin).lower()
    if path.suffix not in SUPPORTED:
        return 'Review','Unknown format'
    if force or 'force questions/' in context:
        return 'Questions','Explicit selection'
    if re.search(r'\bkeywords?\d*\b',name):
        return 'References',NOTES
    if not QUESTION_PATH.search(name) and not re.search(r'\b(?:answers?|answered|finals?)\b',name):
        if re.search(r'\b(?:books?|textbooks?|handouts?|manuals?)\b|كتاب القسم',name):return 'References',BOOKS
        if re.search(r'\b(?:notes?|summaries)\b|ملخص',name):return 'References',NOTES
        if re.search(r'\b(?:lec|lectures?|slides?)\b',name):
            if any(DOCTOR.search(part) for part in Path(origin).parts):
                return 'References',DOCTORS
            return 'References',LECTURES
    if (QUESTION_PATH.search(context) or re.search(r'\b(?:answers?|answered|finals?|test bank)\b|الاجابة|الإجابة',name)):
        return 'Questions','Question folder, assessment or key'
    if any(DOCTOR.search(part) for part in Path(origin).parts) or 'khaled' in name:
        return 'References',DOCTORS
    if re.search(r'\b(?:books?|textbooks?|handouts?|manuals?)\b|كتاب|كتب القسم|ملزمة',context):
        return 'References',BOOKS
    if re.search(r'\b(?:rev|revisions?|notes?|mnemonics?|summary|summaries|cheat sheet)\b|تلخيص|ملخص|تجميعات|زتونة|ملازم',context):
        return 'References',NOTES
    if re.search(r'\b(?:practical|clinical|skills|instruments?)\b|عملي',context):
        return 'References',PRACTICAL
    if (path.suffix in {'.ppt','.pptx'} or re.search(r'\b(?:lec|lectures?|slides?|theortical|theoretical|ppt)\b|سلايد|محاضر',context)):
        return 'References',LECTURES
    category,reason=drop.classify(path,origin,force)
    return (category, NOTES if category=='References' else reason)


def section(origin, category):
    context = re.sub(r'[_-]+',' ',origin).lower()
    if category==QUESTIONS:
        if re.search(r'answer sheet|^answers?$|emp2 answers|الإجابة النموذجية',Path(context).stem):return '06 Answer keys'
        if re.search(r'practical|clinical|mock|osce|ospe|عملي',context):return '03 Clinical and practical'
        for folder, pattern in [
            ('01 Past exams',r'previous|prev essay|final|endround|past (?:paper|exam)|سابق'),
            ('02 Quizzes and formatives',r'quiz|formative|\bpos\b|test yourself'),
            ('04 Essays',r'essay|written'),
            ('05 Cases',r'\bcases?\b'),
            ('07 MCQs',r'mcq|department|lec qs')]:
            if re.search(pattern,context):
                return folder
        return '08 Other question files'
    if category==DOCTORS:
        for part in Path(origin).parts[:-1]:
            if DOCTOR.search(part):
                return clean(part)
        if 'decision making screened' in context:return 'Prof. Nayera Samy Mostafa'
        if 'khaled' in context:
            return 'Khaled'
    return ''


def filename(code,origin,ext):
    title = clean(Path(origin).stem)
    title = re.sub(r'(?i)\s+(?:pdf|pptx|copy)$','',title).strip(' -')
    title = re.sub(r'^(\d{1,2})(?=[. -])',lambda m:m[1].zfill(2),title)
    title = re.sub(r'(?i)^(screenshot [\d-]+).+$',r'\1',title)
    if re.match(r'(?i)^photo from',title) and 'prev essay' in origin.lower():
        title='Previous essay photo'
    if code=='CEO-3' and '/Department/' in origin:title='Department MCQs · '+title
    if code=='P6-3' and origin.startswith('Leadership🗣️/') and title.startswith('Screenshot'):title='Test yourself · '+title.removeprefix('Screenshot ')
    if code=='FT-3' and title.isdigit():title='Mixed questions · '+title
    if code=='FT-3':
        origin=origin.removeprefix('Toxo w forensic/')
        tox=bool(re.search('toxo|toxic|toxidrome',origin,re.I))
        forensic=bool(re.search('forens|foresic',origin,re.I))
        if tox!=forensic:
            title=('Toxicology' if tox else 'Forensic')+' · '+title
    return f'{code} · {title}{ext}'


def records(module):
    file=module/'Inventory.json'
    return json.loads(file.read_text()) if file.exists() else []


def semester_index(semester):
    title = escape(semester.parent.name+' · '+semester.name)
    html = ['''<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>A-Plus · Semester library</title><style>
:root{color-scheme:light dark;--ink:light-dark(#182638,#edf3f9);--accent:light-dark(#006957,#70ddca)}
body{font:16px/1.55 system-ui;margin:auto;max-width:58rem;padding:5vw;color:var(--ink)}
header{border-bottom:3px solid var(--accent);padding-bottom:1rem}
h1,h2{line-height:1.2;letter-spacing:-.03em;margin:.5em 0}h1{font-size:clamp(2rem,6vw,3.5rem)}
section{padding:1.3rem 0;border-bottom:1px solid #8886}p{margin:.6rem 0}
a{color:var(--accent);text-underline-offset:.23em}nav{display:flex;gap:.3rem 1.4rem;flex-wrap:wrap}
nav a{padding:.6rem 0}small{font-weight:650;color:var(--accent)}
</style><header><small>A-PLUS &nbsp; / &nbsp; STUDY LIBRARY</small>''',
            f'<h1>{title}</h1><p>Paste a folder or ZIP into the module’s <b>00 Drop Here</b> folder in Finder. Keep Watch Intake open. Refresh this page after sorting.</p></header>']
    for module in sorted(semester.iterdir()):
        if module.is_symlink() or not (module/INBOX).is_dir():
            continue
        counts = Counter(r['group'] for r in records(module) if not r.get('duplicate'))
        code, _, title = module.name.partition(' · ')
        base = quote(module.name)+'/'
        html.append(f'<section><small>{escape(code)}</small><h2>{escape(title)}</h2>')
        html.append(f'<p>{counts[QUESTIONS]} question files · {sum(counts[g] for g in GROUPS[1:-1])} study materials · {counts[REVIEW]} to check</p><nav>')
        for folder in (INBOX,*GROUPS):
            if folder == INBOX or counts[folder]:
                html.append(f'<a href="{base+quote(folder)}/">{escape(folder[3:])}</a>')
        if (module/'Library.html').exists():
            html.append(f'<a href="{base}Library.html">All source files</a>')
        html.append('</nav></section>')
    (semester/'Open Semester.html').write_text('\n'.join(html)+'</html>')


def install(home, modules):
    runner = shlex.join([sys.executable, str(Path(__file__).resolve())])
    def launcher(path, args):
        if path.is_symlink():
            raise ValueError('Unexpected launcher link')
        path.write_text('#!/bin/zsh\nset -eu\nexport PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"\n'
                        'cd -- "$0:h"\numask 077\nexec '+runner+' '+args+'\n')
        path.chmod(0o700)
    (home/'Drop Here').mkdir(exist_ok=True)
    for code,module in modules.items():
        launcher(module/'Extract Questions.command', '"$PWD/../../../.." --extract '+code)
        if rows:=records(module):
            index(module, rows)
    for semester in {module.parent for module in modules.values()}:
        semester_index(semester)
    launcher(home/'Run Intake.command','"$PWD"')
    launcher(home/'Watch Intake.command','"$PWD" --watch')


def index(module,rows):
    counts=Counter(r['group'] for r in rows if not r.get('duplicate'))
    html=['''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>A-Plus · Module library</title><style>body{font:16px/1.55 system-ui;margin:auto;max-width:64rem;padding:4vw;color:#17243c;background:#f6f8fc}a{color:#144c99}summary{font-weight:650;cursor:pointer}details{background:white;border:1px solid #dde4ed;border-radius:12px;padding:16px;margin:12px 0}li{overflow-wrap:anywhere;margin:.6em 0}small{display:block;color:#58647b}h1{line-height:1.2}</style>''',
          '<b>A-Plus / '+escape(str(module.relative_to(module.parents[2])))+'</b>',
          f'<h1>{len(rows)} source files</h1><p>Includes {sum(bool(r.get("duplicate")) for r in rows)} duplicate paths. Check mixed documents against the originals. No content approved for release.</p>']
    for group_name in GROUPS:
        html.append(f'<details{" open" if group_name==REVIEW else ""}><summary>{escape(group_name)} · {counts[group_name]}</summary><ul>')
        for r in sorted(rows,key=lambda r:r.get('file','')):
            if r['group']!=group_name: continue
            source=escape(r['source'])
            label='Duplicate · ' if r.get('duplicate') else ''
            if r.get('file'):
                html.append(f'<li>{label}<a href="{quote(r["file"])}">{escape(Path(r["file"]).name)}</a><small>{source}</small></li>')
            else:
                html.append(f'<li>{source} · {escape(r["reason"])}</li>')
        html.append('</ul></details>')
    (module/'Library.html').write_text('\n'.join(html)+'</html>')


def organize(module, inbox=None, decisions=None):
    code=module.name.split()[0]
    automatic=inbox is None
    inbox=inbox or module/INBOX
    if inbox.is_symlink(): raise ValueError('Inbox is a link')
    rows=records(module)
    seen={(r['input'],r['inputHash']) for r in rows}
    existing={r['sha256']:r for r in rows if r.get('file')}
    added=[]
    with tempfile.TemporaryDirectory(dir=module,prefix='.sort-') as tmp:
        stage=Path(tmp)
        for folder in ('Questions','References','Review'):
            (stage/'INPUT'/folder).mkdir(parents=True)
        inputs=[]
        sources={}
        for i,name in enumerate(sorted(drop.discover(inbox))):
            src=inbox/name
            origin=f'{inbox.name}/{name}' if inbox.name!=INBOX else name
            sha=drop.digest(src)
            if (origin,sha) in seen: continue
            ext=drop.safe_ext(name)
            if ext not in SUPPORTED:
                with src.open('rb') as f:
                    if f.read(5)==b'%PDF-':ext='.pdf'
            snapshot=stage/f'{i}{ext}'
            shutil.copyfile(src,snapshot)
            if drop.digest(snapshot)!=sha:raise ValueError('Download changed during copy')
            inputs.append((snapshot,origin))
            sources[origin]=sha
        def classify(path, origin, force):
            override=(decisions or {}).get(origin)
            if override:
                return ('Questions','Question material confirmed by inspection') if override==QUESTIONS else ('References',override)
            return group(path,origin,force)
        for row in drop.collect(stage,inputs,classify):
            source=row['source']
            origin=source if source in sources else next(k for k in sources if source.startswith(k+'!/'))
            category={'Questions':QUESTIONS,'References':row['reason'],'Review':REVIEW}[row['category']]
            record=dict(module=code,source=source,input=origin,inputHash=sources[origin],group=category,reason=row['reason'])
            if row.get('copy'):
                sha=row['sha256']
                src=stage/row['copy']
                prior=existing.get(sha)
                if prior:
                    dest=module/prior['file']
                    if dest.resolve()!=dest.absolute() or drop.digest(dest)!=sha:
                        raise ValueError('Existing library copy changed: '+str(dest))
                    record.update(group=prior['group'],duplicate=True)
                else:
                    folder=module/category/section(source,category)
                    if folder.resolve()!=folder.absolute() or category not in GROUPS:
                        raise ValueError('Invalid destination')
                    folder.mkdir(exist_ok=True)
                    dest=folder/filename(code,source,src.suffix)
                    if dest.exists() and (dest.is_symlink() or drop.digest(dest)!=sha):
                        dest=dest.with_name(dest.stem+' · '+sha[:12]+dest.suffix)
                    if dest.is_symlink(): raise ValueError('Unexpected link')
                    if not dest.exists():os.link(src,dest)
                    if drop.digest(dest)!=sha:raise ValueError('Copy mismatch')
                    existing[sha]=record
                record.update(sha256=sha,file=str(dest.relative_to(module)))
            if automatic and record['group']==QUESTIONS:
                record['extractOnDrop']=True
            added.append(record)
        if added:
            rows.extend(added)
            drop.save(stage/'inventory',rows)
            (stage/'inventory').replace(module/'Inventory.json')
            index(module,rows)
            semester_index(module.parent)
    return added


def extract_pending(home,module,automatic=False):
    home=home.resolve()
    rows=records(module)
    for row in rows:
        if row['group']!=QUESTIONS or row.get('duplicate') or not row.get('file'):
            continue
        if automatic and not row.get('extractOnDrop'):
            continue
        source=module/row['file']
        if (row['module']!=module.name.split()[0] or not source.resolve().is_relative_to(module/QUESTIONS)
                or source.resolve()!=source.absolute() or not re.fullmatch('[a-f0-9]{64}',row['sha256'])):
            raise ValueError('Check module inventory before extraction')
        sha=row['sha256']
        parent=home/'Jobs'/'By module'/row['module']
        job=parent/(source.stem+' · '+sha[:12])
        if job.resolve()!=job.absolute():
            raise ValueError('Use real job directories')
        if (job/'CHECKPOINT.json').is_file():continue
        if source.is_symlink() or drop.digest(source)!=sha:raise ValueError('Review changed source '+str(source))
        parent.mkdir(mode=0o700,parents=True,exist_ok=True)
        with tempfile.TemporaryDirectory(dir=parent,prefix='.extract-') as tmp:
            stage=Path(tmp)/'packet'
            for folder in ('INPUT/Questions','PAGES','OCR','EXTRACTION','REVIEW','ORGANIZATION','STAGING','VERIFICATION','DELIVERY'):
                (stage/folder).mkdir(parents=True)
            rel='INPUT/Questions/00001 - '+source.name
            shutil.copyfile(source,stage/rel)
            if drop.digest(stage/rel)!=sha:raise ValueError('Source changed during extraction')
            files=[dict(r,category='Questions',copy=rel) for r in rows if r.get('sha256')==sha]
            drop.save(stage/'MANIFEST.json',dict(module=row['module'],inputs={r['input']:r['inputHash'] for r in files},files=files))
            drop.extract(stage,files)
            stage.rename(job)
            print('Review',job/'START HERE.html',flush=True)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('home',type=Path)
    actions=parser.add_mutually_exclusive_group()
    actions.add_argument('--watch',action='store_true')
    actions.add_argument('--install',action='store_true')
    actions.add_argument('--extract',metavar='MODULE')
    args=parser.parse_args()
    os.umask(0o077)
    home=args.home.resolve()
    modules=setup(home)
    if args.install:
        install(home, modules)
        print('Installed',len(modules),'module folders and launchers in',home)
        return
    if args.watch:
        print('Watching Drop Here and',len(modules),'module inboxes. Press Control-C to stop.',flush=True)
    if args.extract:
        if args.extract not in modules:parser.error('Unknown module')
        with (modules[args.extract]/'.extract.lock').open('a') as lock:
            fcntl.flock(lock,fcntl.LOCK_EX)
            extract_pending(home,modules[args.extract])
        return
    folders=[home/'Drop Here',*(m/INBOX for m in modules.values())]
    last={}
    while True:
        if args.watch:
            snapshots={path:drop.discover(path) for path in folders}
            time.sleep(5)
        changed=[]
        for path in folders:
            try:
                if args.watch and (last.get(path)==snapshots[path] or snapshots[path]!=drop.discover(path)):
                    continue
                if path==folders[0]:
                    if job:=drop.run(home):print('Review',job/'START HERE.html',flush=True)
                else:
                    with (path.parent/'.sort.lock').open('a') as lock:
                        fcntl.flock(lock,fcntl.LOCK_EX)
                        if added:=organize(path.parent):
                            print(len(added),'sources organized in',path.parent,flush=True)
                    changed.append(path.parent)
                if args.watch:last[path]=snapshots[path]
            except (ValueError,OSError) as error:
                if not args.watch: raise
                print('Check',path,error,flush=True)
        for module in changed:
            try:
                with (module/'.extract.lock').open('a') as lock:
                    fcntl.flock(lock,fcntl.LOCK_EX)
                    extract_pending(home,module,automatic=True)
            except (ValueError,OSError) as error:
                if not args.watch: raise
                print('Check',module,error,flush=True)
        if not args.watch:break


if __name__=='__main__':
    try:main()
    except KeyboardInterrupt:pass
