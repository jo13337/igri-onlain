"""Reserved nicknames are checked only when creating accounts."""

import re
import unicodedata

ROLES = """
admin administrator administration superadmin owner moderator moder
админ адмін администратор адміністратор овнер оунер владелец власник
модератор модер разработчик розробник developer support поддержка
техподдержка адміністрація администрация создатель webmaster
""".split()
SHORT = {"mod", "мод", "dev", "root", "staff", "дев", "стафф"}
LETTERS = str.maketrans(
    {
        "а": "a",
        "д": "d",
        "е": "e",
        "ё": "e",
        "і": "i",
        "и": "i",
        "й": "i",
        "ї": "i",
        "м": "m",
        "н": "n",
        "о": "o",
        "в": "v",
        "р": "p",
        "т": "t",
        "с": "c",
        "у": "y",
        "к": "k",
        "х": "x",
        "ω": "w",
        "ο": "o",
        "α": "a",
        "ι": "i",
        "ı": "i",
        "ј": "j",
        "0": "o",
        "1": "i",
        "3": "e",
        "4": "a",
        "5": "s",
        "7": "t",
        "l": "i",
    }
)


def folded(name):
    return unicodedata.normalize("NFKC", name).casefold()


def skeleton(name):
    text = unicodedata.normalize("NFKD", folded(name)).translate(LETTERS)
    return "".join(c for c in text if c.isalnum())


def compact(word):
    return re.sub(r"(.)\1+", r"\1", word)


def reserved(name, extra=""):
    text = folded(name)
    variants = {compact(skeleton(text)), compact(skeleton(re.sub(r"\d", "", text)))}
    for candidate in variants:
        # Phonetic and visual Cyrillic substitutions.
        shapes = {
            candidate,
            candidate.replace("p", "r"),
            candidate.replace("h", "n"),
            candidate.replace("v", "w"),
        }
        if any(compact(skeleton(role)) in shape for role in ROLES for shape in shapes):
            return True
    tokens = re.split(r"[-_\d]+", text)
    if {skeleton(t) for t in tokens + [text.strip("0123456789_-")]} & {
        skeleton(s) for s in SHORT
    }:
        return True
    return skeleton(text) in {
        skeleton(line) for line in extra.splitlines() if line.strip()
    }
