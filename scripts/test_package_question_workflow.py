import unittest

from package_question_workflow import valid_lectures


class LectureMetadataTest(unittest.TestCase):
    def test_sparse_numbers_are_explicit_and_complete(self):
        subject = dict(lectureCount=2, questions=[dict(lecture=0), dict(lecture=10)])
        self.assertFalse(valid_lectures(subject))
        subject['lectureNames'] = ['Histology essays', 'Review']
        self.assertFalse(valid_lectures(subject))
        for numbers in ([0], [0, 0], [0, 2], [0, -1], [False, 10], [0, '10'], None):
            with self.subTest(numbers=numbers):
                self.assertFalse(valid_lectures(dict(subject, lectureNumbers=numbers)))
        subject['lectureNumbers'] = [0, 10]
        self.assertTrue(valid_lectures(subject))
        self.assertFalse(valid_lectures(dict(subject, lectureNames=['', 'Review'])))
        self.assertFalse(valid_lectures(dict(subject, lectureCount=1)))

    def test_ordinary_numbering_stays_one_based(self):
        subject = dict(lectureCount=1, lectureNames=['Topic'], questions=[dict(lecture=1)])
        self.assertTrue(valid_lectures(subject))
        for number in (None, True, 0, 2):
            self.assertFalse(valid_lectures(dict(subject, questions=[dict(lecture=number)])))


if __name__ == '__main__':
    unittest.main()
