import importlib.util
from pathlib import Path
import unittest
from unittest.mock import Mock

spec = importlib.util.spec_from_file_location('fix_review_log', Path(__file__).with_name('fix-review-log.py'))
repair = importlib.util.module_from_spec(spec)
spec.loader.exec_module(repair)


class ReviewLogMigrationTests(unittest.TestCase):
    def test_migrates_only_a_missing_table_and_checks_the_expected_columns(self):
        query = Mock(side_effect=['0', '', ''])
        self.assertTrue(repair.prepare_table(query, 'CREATE TABLE IF NOT EXISTS video_review_log (...)'))
        self.assertIn('CREATE TABLE IF NOT EXISTS', query.call_args_list[1][0][0])
        self.assertIn('FROM video_review_log', query.call_args_list[2][0][0])

    def test_keeps_an_existing_table(self):
        query = Mock(side_effect=['1', ''])
        self.assertFalse(repair.prepare_table(query, 'migration'))
        self.assertEqual(query.call_count, 2)

    def test_unexpected_metadata_stops_before_any_change(self):
        query = Mock(return_value='')
        with self.assertRaisesRegex(RuntimeError, 'UNEXPECTED_TABLE_COUNT'):
            repair.prepare_table(query, 'migration')
        query.assert_called_once()
