import unittest
from unittest.mock import patch

from fastapi import HTTPException
from openai import OpenAIError

from app.ai.brief import Brief, BriefUnavailable, summarize
from app.core.config import Settings
from app.incidents.briefing import preview, reviewed_excerpt


class BriefTests(unittest.TestCase):
    def test_mask_and_remove_only(self):
        text = preview({"reporter": "driver2", "description":
                       "DRIVER2 CT-2026-10001 9876 5432 name@example.test 23.54321 توقف تدريبي مؤقت"})
        self.assertEqual(text, "… … … … … توقف تدريبي مؤقت")
        self.assertEqual(reviewed_excerpt(text, "توقف مؤقت"), "توقف مؤقت")
        for other in ("مؤقت توقف", "توقف توقف", "توقف جديد", "…", "driver2"):
            with self.assertRaises(HTTPException) as error:
                reviewed_excerpt(text, other)
            self.assertEqual(error.exception.status_code, 422)

    @patch("app.ai.brief.OpenAI")
    def test_only_reviewed_input_and_no_retry(self, provider):
        settings = Settings.from_environment()
        parse = provider.return_value.__enter__.return_value.responses.parse
        parse.return_value.status = "completed"
        parse.return_value.output_parsed = Brief(summary="Drill", questions=[])
        self.assertEqual(summarize(settings, "Drill", "en").summary, "Drill")
        self.assertEqual(parse.call_args.kwargs["input"], "Drill")
        self.assertIs(parse.call_args.kwargs["store"], False)
        self.assertEqual(provider.call_args.kwargs["max_retries"], 0)
        parse.return_value.output_parsed = None
        with self.assertRaises(BriefUnavailable):
            summarize(settings, "Drill", "en")
        parse.side_effect = OpenAIError("upstream failed")
        with self.assertRaises(BriefUnavailable):
            summarize(settings, "Drill", "ar")
