import json
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from zipfile import ZipFile

import module_library as lib
import question_drop as drop

MCQ = '2. Which word is plural?\nA) Books\nB) Book\nAnswer: A'


class LibraryTests(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.home = Path(temp.name)
        drop.save(self.home / 'Website destinations.json', {'modules': [
            {'meta':dict(moduleCode=code, moduleName='Example', year=3, semester=2)}
            for code in ('CEO-3', 'FT-3')]})
        self.modules = lib.setup(self.home)
        self.module = self.modules['CEO-3']
        self.inbox = self.module / lib.INBOX

    def test_mixed_zip_and_cross_module_isolation(self):
        with ZipFile(self.inbox / 'mixed.zip', 'w') as z:
            z.writestr('MCQs/2024 final.txt', MCQ)
            z.writestr('MCQs/another.txt', MCQ)
            z.writestr('Dr Lee/Lecture 2.txt', 'Class notes')
            z.writestr('Book.txt', 'Reference')
            z.writestr('../outside.txt', MCQ)
            z.writestr('Unknown.xyz', 'Unrecognized')
        rows = lib.organize(self.module)
        self.assertEqual(len(rows), 6)
        self.assertEqual(len({r['file'] for r in rows if r['group'] == lib.QUESTIONS}), 1)
        self.assertEqual(sum(r['group'] == lib.REVIEW for r in rows), 2)
        self.assertFalse((self.home/'outside.txt').exists())
        self.assertTrue(any(r['group']==lib.DOCTORS for r in rows))
        self.assertTrue(any(r['group']==lib.BOOKS for r in rows))
        self.assertFalse(lib.organize(self.module))
        self.assertTrue((self.inbox / 'mixed.zip').exists())
        self.assertEqual(lib.records(self.modules['FT-3']), [])
        lib.extract_pending(self.home, self.module)
        jobs=list((self.home/'Jobs').rglob('occurrences.json'))
        self.assertEqual(len(jobs), 1)
        self.assertEqual(json.loads(jobs[0].read_text())[0]['raw'],MCQ)
        lib.extract_pending(self.home,self.module)
        self.assertEqual(len(list((self.home/'Jobs').rglob('occurrences.json'))),1)

    def test_name_conflicts_and_edit_protection(self):
        p=self.inbox/'Lec 2.txt'
        p.write_text('notes one')
        first=lib.organize(self.module)[0]
        p.write_text('notes two')
        second=lib.organize(self.module)[0]
        self.assertNotEqual(first['file'],second['file'])
        self.assertEqual((self.module/first['file']).read_text(),'notes one')
        (self.module/second['file']).write_text('my changes')
        (self.inbox/'Lecture 3.txt').write_text('notes two')
        with self.assertRaises(ValueError):
            lib.organize(self.module)
        self.assertEqual((self.module/second['file']).read_text(),'my changes')

    def test_semester_index_and_launchers(self):
        lib.install(self.home, self.modules)
        self.assertTrue((self.module/'Extract Questions.command').stat().st_mode & 0o100)
        self.assertIn('--watch', (self.home/'Watch Intake.command').read_text())
        (self.inbox/'Quiz.txt').write_text(MCQ)
        lib.organize(self.module)
        index=(self.module.parent/'Open Semester.html').read_text()
        self.assertIn('CEO-3', index)
        self.assertIn('FT-3', index)
        self.assertIn('1 question file', index)
        self.assertIn('00%20Drop%20Here', index)

    def test_one_pass_sorts_then_extracts_and_resumes(self):
        lib.install(self.home, self.modules)
        archive=self.home/'Old'
        archive.mkdir()
        (archive/'MCQ.txt').write_text(MCQ+' old')
        lib.organize(self.module,archive)
        (self.inbox/'Quiz.txt').write_text(MCQ)
        (self.inbox/'Lecture.txt').write_text('Introduction')
        for _ in range(2):
            subprocess.run([sys.executable,lib.__file__,self.home],check=True)
        self.assertEqual(len(lib.records(self.module)),3)
        self.assertEqual(len(list(self.home.rglob('CHECKPOINT.json'))),1)
        subprocess.run([sys.executable,lib.__file__,self.home,'--extract','CEO-3'],check=True)
        self.assertEqual(len(list(self.home.rglob('CHECKPOINT.json'))),2)

    def test_real_path_conventions(self):
        for name,group in [('Questions and notes/Lecture 1.txt',lib.LECTURES),
                           ('Questions and notes/Book.txt',lib.BOOKS),
                           ('Questions and notes/Dr Lee/Slides.txt',lib.DOCTORS),
                           ('Lectures/Quiz 2.txt',lib.QUESTIONS),
                           ('Qs both /Qs toxo /2.txt',lib.QUESTIONS),
                           ('كتب القسم /🛑Practical Qs.txt',lib.QUESTIONS),
                           ('MCQs/ENT cases keywords.txt',lib.NOTES),
                           ('كتاب القسم.txt',lib.BOOKS),
                           ('Slides /2-general.txt',lib.LECTURES),
                           ('Theortical/Ext. ear.txt',lib.LECTURES),
                           ('Question /Previous year /FINAL_2019-Answerd.txt',lib.QUESTIONS),
                           ('mock/Answer-Sheet.txt',lib.QUESTIONS)]:
            p=self.inbox/name
            p.parent.mkdir(parents=True,exist_ok=True)
            p.write_text(name)
            self.assertEqual(lib.organize(self.module)[0]['group'],group,name)


if __name__ == '__main__':
    unittest.main()
