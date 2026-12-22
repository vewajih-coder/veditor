import unittest

from studio import titles


def scenes():
    return [{"id": "a", "type": "title", "track": "t3", "start": 0.0, "end": 2.0, "props": {"text": "One"}},
            {"id": "b", "type": "list", "track": "t2", "start": 2.0, "end": 5.0, "props": {}},
            {"id": "c", "type": "title", "track": "t3", "start": 5.0, "end": 7.0, "props": {"text": "Two"}}]


class Titles(unittest.TestCase):
    def test_nothing_chosen_changes_nothing(self):
        self.assertEqual(titles.timed(scenes(), None), scenes())
        self.assertEqual(titles.timed(scenes(), {"look": "card"}), scenes())

    def test_a_title_moves_but_never_over_another(self):
        given = scenes()
        out = titles.timed(given, {"each": {"c": {"start": 1.0, "end": 1.2}}})
        self.assertEqual((out[2]["start"], out[2]["end"]), (2.0, 3.0))
        self.assertEqual(out[1], given[1])
        self.assertEqual(given[2]["start"], 5.0)  # the film itself is left alone

    def test_bad_times_are_ignored(self):
        out = titles.timed(scenes(), {"each": {"a": {"start": -3, "end": True}}})
        self.assertEqual((out[0]["start"], out[0]["end"]), (0.0, 2.0))

    def test_the_same_twice_gives_the_same(self):
        t = {"each": {"c": {"start": 1.5}}}
        once = titles.timed(scenes(), t)
        self.assertEqual(titles.timed(once, t), once)


if __name__ == "__main__":
    unittest.main()
