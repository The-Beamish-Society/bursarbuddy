import unittest

from ai.local_summary import summarize_locally


class LocalSummaryTests(unittest.TestCase):
    def test_empty(self):
        self.assertEqual(
            summarize_locally([], []),
            "Across all dates, you logged 0 expenses totaling $0.00. "
            "Roommates logged 0 other group expenses totaling $0.00.",
        )

    def test_personal_and_group_totals_stay_separate(self):
        summary = summarize_locally([("Books", 100000), ("Coffee", 505)], [("Water", 4079)])
        self.assertIn("2 expenses totaling $1,005.05", summary)
        self.assertIn("1 other group", summary)
        self.assertIn("$40.79", summary)
        self.assertNotIn("Books", summary)
