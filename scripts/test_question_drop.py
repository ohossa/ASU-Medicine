import io
import json
import shutil
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
from zipfile import ZipFile

import fitz
import question_drop as drop

TEXT = "12. Which symbol is positive?\nE. minus sign\nF. plus sign\nG. comma\nH. period\nAnswer: F"


def archive(items):
    data = io.BytesIO()
    with ZipFile(data, 'w') as z:
        for name, content in items:
            z.writestr(name, content)
    return data.getvalue()


class IntakeTest(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.home = Path(temp.name)
        self.inbox = self.home / 'Drop Here'
        self.inbox.mkdir()

    def test_drive_download(self):
        source = self.inbox / 'Drive.zip'
        data = archive([('2025/final.txt', TEXT), ('Other.zip', archive([('quiz.txt', TEXT)])),
                        ('notes.txt', 'These are lecture notes.'), ('unknown.txt', '...'),
                        ('../escape.txt', TEXT), ('broken.pdf', 'bad')])
        source.write_bytes(data)
        job = drop.run(self.home)
        rows = json.loads((job / 'MANIFEST.json').read_text())['files']
        self.assertEqual(len(rows), 6)
        self.assertEqual(len(list((job / 'INPUT/Questions').iterdir())), 1)
        self.assertEqual(len(list((job / 'INPUT/References').iterdir())), 1)
        self.assertEqual(sum(r['category'] == 'Review' for r in rows), 3)
        self.assertFalse((self.home / 'escape.txt').exists())
        self.assertEqual(source.read_bytes(), data)
        items = json.loads((job / 'EXTRACTION/occurrences.json').read_text())
        self.assertEqual(items[0]['labels'], list('EFGH'))
        self.assertEqual(items[0]['raw'], TEXT)
        self.assertNotIn('correctIndex', items[0])
        self.assertEqual(items[0]['options'][1], {'page': 1, 'line': 3, 'label': 'F', 'text': 'plus sign'})
        self.assertEqual(items[0]['printed_keys'], [{'page': 1, 'line': 6, 'raw': 'Answer: F'}])
        self.assertTrue(items[0]['needsReview'])
        self.assertIsNone(drop.run(self.home))
        (self.inbox / '<script>second.txt').write_text(TEXT)
        second = drop.run(self.home)
        self.assertNotIn('<script>', (second / 'START HERE.html').read_text())
        self.assertEqual(len(json.loads((second / 'MANIFEST.json').read_text())['files']), 1)

    def test_unnumbered_quiz_prompts(self):
        (self.inbox / 'quiz.txt').write_text(
            'Test yourself\n\nThis phrase means:\na) option?\nb) second\nAnother question?\na) third\nc) final')
        job = drop.run(self.home)
        items = json.loads((job / 'EXTRACTION/occurrences.json').read_text())
        self.assertEqual([item['labels'] for item in items], [['a','b'], ['a','c']])
        self.assertTrue(all(item['needsReview'] for item in items))

    def test_ocr_right_to_left_numbers_and_quiz_screens(self):
        (self.inbox / 'quiz.png').write_bytes(b'fixture')
        frames = ['Two plus two .1\nA) four\nFive minus two .2\nB) three',
                  'Time\n€ Quiz2\n\nA square has:\nfour sides\nYou have completed 33% of the lesson',
                  '€ Quiz\n\nFinish the sentence\nYou have completed 100% of the lesson']
        with patch.object(drop, 'native_pages', return_value=[('', True)] * 3), \
             patch.object(drop, 'needs_ocr', return_value=True), patch.object(drop, 'render', return_value=b''), \
             patch.object(drop, 'ocr', side_effect=frames):
            job = drop.run(self.home)
        items = json.loads((job / 'EXTRACTION/occurrences.json').read_text())
        self.assertEqual([item['number'] for item in items], ['1', '2', None, None])
        self.assertEqual(items[2]['start'], 2)
        self.assertTrue(items[3]['raw'].startswith('Finish'))

    def test_pdf_page_decisions_and_continuation(self):
        with fitz.open() as source:
            source.new_page().insert_text((60, 60), TEXT, fontsize=16)
            scan = source[0].get_pixmap().tobytes()
            source.new_page().insert_image(fitz.Rect(0, 0, 595, 842), stream=scan)
            source[1].insert_text((15, 20), 'Page header')
            source.save(self.inbox / 'MCQs.pdf')
        with patch.object(drop, 'ocr', return_value='Unnumbered continuation or answer key') as ocr:
            job = drop.run(self.home)
        ocr.assert_called_once()
        pages = json.loads((job / 'EXTRACTION/pages.json').read_text())
        self.assertEqual([p['method'] for p in pages], ['native', 'ocr'])
        self.assertEqual(len(list((job / 'PAGES').glob('*.png'))), 2)
        self.assertEqual(json.loads((job / 'EXTRACTION/occurrences.json').read_text())[0]['end'], 2)

    def test_unknowns_and_failure(self):
        (self.inbox / 'pending.part').write_text(TEXT)
        (self.inbox / 'link.txt').symlink_to('/etc/hosts')
        self.assertIsNone(drop.run(self.home))
        with fitz.open() as source:
            source.new_page()
            source.save(self.inbox / 'questions.pdf')
        with patch.object(drop, 'ocr', side_effect=RuntimeError('missing OCR')):
            job = drop.run(self.home)
        self.assertIn('missing OCR', (job / 'REVIEW/queue.json').read_text())
        self.assertFalse(json.loads((job / 'CHECKPOINT.json').read_text())['ready'])

    @unittest.skipUnless(shutil.which('tesseract'), 'Tesseract unavailable')
    def test_real_scan_and_mixed_files(self):
        with fitz.open() as source:
            source.new_page().insert_text((60, 60), TEXT, fontsize=22)
            source[0].get_pixmap(matrix=fitz.Matrix(2, 2)).save(self.inbox / 'page.png')
        (self.inbox / 'lecture notes.txt').write_text(TEXT)
        (self.inbox / 'answers.txt').write_text("1. A")
        job = drop.run(self.home)
        self.assertEqual(len(list((job / 'INPUT/Review').iterdir())), 2)
        self.assertIn('positive', next((job / 'OCR').glob('*.ocr.txt')).read_text().lower())
        self.assertIn('review', (job / 'START HERE.md').read_text().lower())

    def test_zip_links_and_broken_containers(self):
        from zipfile import ZipInfo
        entry = ZipInfo('linked.txt')
        entry.external_attr = 0o120777 << 16
        (self.inbox / 'folder.zip').write_bytes(archive([(entry, '/etc/hosts')]))
        (self.inbox / 'other.zip').write_bytes(b'bad')
        job = drop.run(self.home)
        rows = json.loads((job / 'MANIFEST.json').read_text())['files']
        self.assertEqual([r['category'] for r in rows], ['Review', 'Review'])
        self.assertEqual(len(list((job / 'INPUT/Archives').iterdir())), 2)
        self.assertFalse(list((job / 'INPUT/Questions').iterdir()))

    def test_duplicate_filenames_and_keys_with_no_inferred_answer(self):
        (self.inbox / 'mixed.zip').write_bytes(archive([
            ('2019/final.txt', '1. How many items?\nA) One\nB) Two'),
            ('2020/final.txt', '1. Which one?\nA) First\nB) Second\nAnswer: Z'),
        ]))
        job = drop.run(self.home)
        rows = json.loads((job / 'EXTRACTION/occurrences.json').read_text())
        self.assertEqual(len({r['id'] for r in rows}), 2)
        self.assertEqual(rows[0]['printed_keys'], [])
        self.assertEqual(rows[1]['printed_keys'][0]['raw'], 'Answer: Z')
        self.assertTrue(all(r['needsReview'] and 'correctIndex' not in r for r in rows))

    def test_word_and_manual_sort(self):
        (self.inbox / 'unknown.docx').write_bytes(archive([('word/document.xml',
            '<doc>' + ''.join('<p><t>'+line+'</t></p>' for line in TEXT.splitlines()) + '</doc>')]))
        manual = self.inbox / 'Force Questions'
        manual.mkdir()
        (manual / 'notes.txt').write_text('Describe this process.')
        job = drop.run(self.home)
        self.assertEqual(len(list((job / 'INPUT/Questions').iterdir())), 2)
        self.assertIn('Describe this process.', (job / 'EXTRACTION/occurrences.json').read_text())


if __name__ == '__main__':
    unittest.main()
