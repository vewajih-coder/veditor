import json
import unittest
from unittest import mock

from studio import cast


class Designs(unittest.TestCase):
    def test_the_same_words_give_the_same_character_and_the_look_is_read(self):
        a = cast.design("Babb", "a short round man in a navy blazer with glasses and a crown")
        self.assertEqual(a, cast.design("Babb", "a short round man in a navy blazer with glasses and a crown"))
        self.assertEqual((a["top"], a["glasses"], a["hat"], a["height"] < 1, a["build"] > 1), ("#1F2E5A", True, "crown", True, True))
        chef = cast.design("Chef", "a nervous chef")
        self.assertEqual(chef["hat"], "chef")
        self.assertEqual(cast.design("Girl", "a little girl")["kid"], True)

    def test_the_narrator_is_no_character_and_a_hand_made_design_is_kept(self):
        got = cast.designs([{"name": "Narrator", "look": ""}, {"name": "Babb", "look": "red", "design": {"top": "#000000"}}])
        self.assertEqual([c["name"] for c in got], ["Babb"])
        self.assertEqual(got[0]["top"], "#000000")


class Mouths(unittest.TestCase):
    def test_letters_give_closed_lips_for_m_and_round_for_o_and_close_in_pauses(self):
        cues = cast.from_words([{"word": "mo", "start": 1.0, "end": 1.4}, {"word": "ba", "start": 2.0, "end": 2.2}])
        self.assertEqual([c["shape"] for c in cues], ["A", "E", "X", "A", "D", "X"])
        self.assertEqual(cues[2]["t"], 1.4)

    def test_urdu_letters_have_shapes_too(self):
        self.assertEqual([c["shape"] for c in cast.letters("ماں", 0, 0.3)][:2], ["A", "D"])

    def test_only_speakers_get_mouths_and_rhubarb_output_is_read(self):
        with mock.patch.object(cast, "rhubarb", return_value=None):
            got = cast.mouths([{"start": 0, "end": 1, "speaker": "Babb"}, {"start": 1, "end": 2, "speaker": "narrator"}],
                              [{"word": "hi", "start": 0.1, "end": 0.4}, {"word": "there", "start": 1.1, "end": 1.5}])
        self.assertEqual(list(got), ["Babb"])
        r = cast.parse_rhubarb(json.dumps({"mouthCues": [{"start": 0.0, "end": 0.2, "value": "X"}, {"start": 0.2, "end": 0.4, "value": "D"}, {"start": 0.4, "value": "Q"}]}), 5.0)
        self.assertEqual(r, [{"t": 5.0, "shape": "X"}, {"t": 5.2, "shape": "D"}, {"t": 5.4, "shape": "X"}])


if __name__ == "__main__":
    unittest.main()


class Groups(unittest.TestCase):
    def test_a_crowd_is_a_group_and_named_characters_never_share_clothes(self):
        got = {c["name"]: c for c in cast.designs([{"name": "Kid", "look": "a boy in a blue cap"}, {"name": "Butler", "look": "a man in blue"},
                                                   {"name": "Crowd", "look": "city people with hats"}])}
        self.assertTrue(got["Crowd"]["group"])
        self.assertIsNone(got["Crowd"]["hat"])
        self.assertNotEqual(got["Kid"]["top"], got["Butler"]["top"])
        self.assertFalse(got["Kid"].get("group"))
