"""How an Urdu line has to be written for the voice engine, and the check that Urdu is not in Hindi letters.

Numbers are written out in words, because the engine guesses when it meets digits: 2024 and 350 came out wrong every time. English
words go to it in English letters, because it says video as an Urdu word when it reads ویڈیو. What is on screen does not change."""
import re

HINDI = re.compile(r"[\u0900-\u097F\uA8E0-\uA8FF]")
ENGLISH = {
    "ویڈیو": "video", "ویڈیوز": "videos", "یوٹیوب": "YouTube", "یو ٹیوب": "YouTube", "چینل": "channel", "چینلز": "channels", "سبسکرائب": "subscribe", "سبسکرائبر": "subscriber",
    "سبسکرائبرز": "subscribers", "لائک": "like", "شیئر": "share", "کلک": "click", "لنک": "link", "کمنٹ": "comment", "کمنٹس": "comments", "ایڈیٹنگ": "editing", "ایڈیٹر": "editor", "ایڈٹ": "edit",
    "پریمیئر": "Premiere", "پریمیر": "Premiere", "اینیمیشن": "animation", "گرافکس": "graphics", "ریکارڈنگ": "recording", "وائس": "voice", "کلون": "clone", "مائیکروفون": "microphone",
    "انٹرنیٹ": "internet", "آن لائن": "online", "ویب سائٹ": "website", "سافٹ ویئر": "software", "سافٹویئر": "software", "کمپیوٹر": "computer", "لیپ ٹاپ": "laptop", "اسمارٹ فون": "smartphone",
    "ڈاؤن لوڈ": "download", "ڈاؤنلوڈ": "download", "اپ لوڈ": "upload", "اپلوڈ": "upload", "گوگل": "Google", "فیس بک": "Facebook", "انسٹاگرام": "Instagram", "ٹک ٹاک": "TikTok", "واٹس ایپ": "WhatsApp",
}
LETTER = r"[\w\u0610-\u061A\u064B-\u0655\u0670]"  # with the small vowel signs, so a longer word is never cut
WRITTEN = re.compile(rf"(?<!{LETTER})(" + "|".join(sorted(map(re.escape, ENGLISH), key=len, reverse=True)) + rf")(?!{LETTER})")


def english(text: str) -> str:
    """The everyday English words of an Urdu line, in English letters."""
    return WRITTEN.sub(lambda m: ENGLISH[m[1]], text)


def in_urdu(texts: list[str]) -> None:
    """Stops at a line in Hindi letters. The voice would read it, but it is not Urdu and can not be shown as Urdu."""
    if bad := [t for t in texts if HINDI.search(t)]:
        raise SystemExit(f"{len(bad)} {'line is' if len(bad) == 1 else 'lines are'} in Hindi letters, not Urdu: {bad[0][:80]}. Write it in Urdu, with English words in English letters.")


UNDER = """صفر ایک دو تین چار پانچ چھ سات آٹھ نو دس گیارہ بارہ تیرہ چودہ پندرہ سولہ سترہ اٹھارہ انیس بیس اکیس بائیس تئیس چوبیس پچیس چھبیس ستائیس اٹھائیس انتیس
تیس اکتیس بتیس تینتیس چونتیس پینتیس چھتیس سینتیس اڑتیس انتالیس چالیس اکتالیس بیالیس تینتالیس چوالیس پینتالیس چھیالیس سینتالیس اڑتالیس انچاس
پچاس اکاون باون ترپن چون پچپن چھپن ستاون اٹھاون انسٹھ ساٹھ اکسٹھ باسٹھ تریسٹھ چونسٹھ پینسٹھ چھیاسٹھ سڑسٹھ اڑسٹھ انہتر
ستر اکہتر بہتر تہتر چوہتر پچہتر چھہتر ستتر اٹھہتر اناسی اسی اکیاسی بیاسی تراسی چوراسی پچاسی چھیاسی ستاسی اٹھاسی نواسی
نوے اکانوے بانوے ترانوے چورانوے پچانوے چھیانوے ستانوے اٹھانوے ننانوے""".split()
STEPS = ((10**9, "ارب"), (10**7, "کروڑ"), (10**5, "لاکھ"), (1000, "ہزار"), (100, "سو"))
DIGITS = str.maketrans("۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩٫٬", "01234567890123456789.,")


def number(n: int) -> str:
    if n < 100:
        return UNDER[n]
    for size, word in STEPS:
        if n >= size:
            many, rest = divmod(n, size)
            return f"{number(many)} {word}" + (f" {number(rest)}" if rest else "")
    raise AssertionError


def spoken(text: str) -> str:
    """The line as it has to be read. A number inside an English name, such as MP4, stays as it is."""
    def words(m: re.Match) -> str:
        money, whole, part, after = m.groups()
        plain = whole.replace(",", "")
        if len(plain) > 11 or (plain[0] == "0" and len(plain) > 1):  # a phone number or a code, read one by one
            said = " ".join(UNDER[int(c)] for c in plain)
        elif 1100 <= int(plain) < 2000 and "," not in whole and not part and not money and int(plain) % 100:  # a year: nineteen hundred
            said = f"{UNDER[int(plain) // 100]} سو {UNDER[int(plain) % 100]}"
        else:
            said = number(int(plain))
        if part:
            said += " اعشاریہ " + " ".join(UNDER[int(c)] for c in part)
        return said + {"$": " ڈالر", "£": " پاؤنڈ", "€": " یورو"}.get(money or "", "") + (" فیصد" if after else "")

    return re.sub(r"(?<![A-Za-z\d])([$£€])?(\d{1,3}(?:,\d{2,3})+|\d+)(?:\.(\d+))?(\s?[%٪])?(?![A-Za-z\d])", words, english(text).translate(DIGITS))
