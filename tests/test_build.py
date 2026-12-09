"""Checks for the config handling in build.py. Run: python -m unittest discover tests"""
import pathlib
import sys
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))
import build  # noqa: E402


class Hours(unittest.TestCase):
    def spec(self, days, time):
        build.WARN.clear()
        return build.opening_hours([{"days": days, "time": time}])

    def test_common_ways_owners_type_hours(self):
        self.assertEqual(self.spec("Mon – Fri", "7:00 AM – 6:00 PM")[0]["dayOfWeek"], build.DAYS[:5])
        self.assertEqual(self.spec("Mon-Fri", "7am-6pm")[0]["opens"], "07:00")
        self.assertEqual(self.spec("Monday to Friday", "7 AM to 6 PM")[0]["closes"], "18:00")
        self.assertEqual(self.spec("Sat", "8:00 AM – noon")[0], {"@type": "OpeningHoursSpecification", "dayOfWeek": "Saturday", "opens": "08:00", "closes": "12:00"})
        self.assertEqual(self.spec("Sat & Sun", "9:30 a.m. – 2 p.m.")[0]["dayOfWeek"], ["Saturday", "Sunday"])

    def test_closed_and_unreadable_rows_stay_off_the_google_data(self):
        self.assertEqual(self.spec("Sun", "Closed"), [])
        self.assertEqual(self.spec("Holidays", "By appointment"), [])
        self.assertTrue(build.WARN)


class Text(unittest.TestCase):
    def test_owner_text_is_escaped_but_links_work(self):
        out = str(build.para("Fish & chips <b>x</b> [After a storm](storm.html)"))
        self.assertEqual(out, '<p>Fish &amp; chips &lt;b&gt;x&lt;/b&gt; <a href="storm.html">After a storm</a></p>')

    def test_script_links_are_dropped(self):
        self.assertIn('href="#"', str(build.para("[x](javascript:alert(1))")))

    def test_blank_line_starts_a_paragraph(self):
        self.assertEqual(str(build.para("One.\n\nTwo.")), "<p>One.</p><p>Two.</p>")

    def test_phone_needs_ten_digits(self):
        self.assertEqual(build.digits("(614) 555-0142"), "16145550142")
        with self.assertRaises(SystemExit):
            build.digits("555-0142")


class Config(unittest.TestCase):
    def test_shipped_config_loads_and_has_every_section(self):
        cfg = build.load_config()
        build.make_theme(cfg["theme"])
        self.assertIn(cfg["logo"]["icon"], build.ICONS)

    def test_tokens_are_filled_everywhere(self):
        out = build.fill_tokens({"a": ["Call {phone} or {email}", {"b": "{company} in {city}"}], "c": "Thanks{name}!"},
                                {"phone": "P", "email": "E", "company": "C", "city": "T"})
        self.assertEqual(out, {"a": ["Call P or E", {"b": "C in T"}], "c": "Thanks{name}!"})

    def test_light_accent_is_refused_for_white_button_text(self):
        with self.assertRaises(SystemExit):
            build.make_theme({"primary": "#14301f", "accent": "#f2c744"})

    def test_light_primary_is_refused(self):
        with self.assertRaises(SystemExit):
            build.make_theme({"primary": "#99aabb", "accent": "#2e7d32"})

    def test_choices_accept_words_or_pairs(self):
        self.assertEqual(build.opts(["A", {"value": "B", "label": "Bee"}]),
                         [{"value": "A", "label": "A"}, {"value": "B", "label": "Bee"}])

    def test_every_logo_mark_draws_in_three_colours(self):
        th = build.make_theme({"primary": "#14301f", "accent": "#2e7d32", "accent_light": "#9bd8a4"})
        for name in build.ICONS:
            svg = build.logo_svg(name, th)
            self.assertIn("<svg", svg, name)
            self.assertIn("#9bd8a4", svg, name)

    def test_unknown_logo_mark_is_refused_with_the_choices(self):
        th = build.make_theme({"primary": "#14301f", "accent": "#2e7d32"})
        with self.assertRaises(SystemExit):
            build.logo_svg("nope", th)

    def test_heading_font_and_corner_radius(self):
        th = build.make_theme({"primary": "#14301f", "accent": "#2e7d32", "heading_font": "serif", "radius": 16})
        self.assertEqual(th["radius"], 16)
        self.assertIn("Georgia", th["font"])
        default = build.make_theme({"primary": "#14301f", "accent": "#2e7d32"})
        self.assertEqual((default["radius"], default["font"]), (4, build.FONTS["sans"]))
        for bad in ({"heading_font": "comic"}, {"radius": 40}, {"radius": "round"}):
            with self.assertRaises(SystemExit):
                build.make_theme({"primary": "#14301f", "accent": "#2e7d32", **bad})


class Chat(unittest.TestCase):
    def test_numeric_keywords_become_text(self):
        out = build.chat_config({"items": [{"k": [911, "help"], "a": "x"}], "answers": [{"k": [24, "open"], "a": "y"}]}, {"name": "B"})
        self.assertEqual(out["items"][0]["k"], ["911", "help"])
        self.assertEqual(out["answers"][0]["k"], ["24", "open"])


class Menu(unittest.TestCase):
    def menu(self, text="Two eggs any style with toast"):
        return {"nav_label": "Menu", "button": "See the menu", "title": "Menu", "intro": "Hi", "sections": [{"title": "Breakfast", "items": [{"name": "Eggs", "text": text, "tags": ["V"]}]}]}

    def test_dishes_and_descriptions_are_accepted(self):
        out = build.check_menu(self.menu("Two eggs any style, hash browns and toast. Ask for 3 slices."))
        self.assertEqual(out["sections"][0]["id"], "breakfast")

    def test_prices_are_refused(self):
        for bad in ("Two eggs for $9", "Two eggs 9.50", "Only 8 dollars", "€5 extra"):
            with self.assertRaises(SystemExit, msg=bad):
                build.check_menu(self.menu(bad))

    def test_a_dish_needs_a_description(self):
        m = self.menu()
        m["sections"][0]["items"][0]["text"] = ""
        with self.assertRaises(SystemExit):
            build.check_menu(m)


if __name__ == "__main__":
    unittest.main()
