"""Numbers in an Urdu line, written out in words. The voice engine guesses when it meets digits: 2024 and 350 came out wrong every time."""
import re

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
    """The line as it has to be read."""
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

    return re.sub(r"([$£€])?(\d{1,3}(?:,\d{2,3})+|\d+)(?:\.(\d+))?(\s?[%٪])?", words, text.translate(DIGITS))
