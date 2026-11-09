"""Build the app's bundled Quran data from the QUL downloads.

Usage:
    python -I -X utf8 build_data.py <qul-data dir> <APPCODE/src/data dir>

Inputs (from qul.tarteel.ai):
    taj-indopak-16-lines/taj-indopak-16-lines.db           page/line layout
    indopak-nastaleeq/indopak-nastaleeq.db                 word-by-word script
    quran-metadata-surah-name/quran-metadata-surah-name.sqlite  surah names

Outputs:
    pages.json  [page][line] = [type, centered, surah, words[], width, juz]
                type: "a" ayah, "s" surah name, "b" bismillah
                width: the line's natural width in ems, filled in afterwards by
                       tools/js/measure-lines.ts (0 until then)
                juz:   the juz number when a new juz (para) begins on this line, else 0
    meta.json   {"surahs": [...], "juz": [...], "pageCount": n}
"""

import json
import os
import sqlite3
import sys

# The IndoPak juz (para) starting verses and their customary names. A para's name is its opening words (or,
# where it opens a surah with letters such as الم, the next ayah's), and six paras start an ayah or more away
# from the Madani juz: 4 (3:92), 7 (5:83), 11 (9:94), 20 (27:60), 21 (29:45) and 23 (36:22).
JUZ = [
    ((1, 1), "الم"), ((2, 142), "سیقول"), ((2, 253), "تلک الرسل"),
    ((3, 92), "لن تنالوا"), ((4, 24), "والمحصنات"), ((4, 148), "لا یحب اللہ"),
    ((5, 83), "واذا سمعوا"), ((6, 111), "ولو اننا"), ((7, 88), "قال الملا"),
    ((8, 41), "واعلموا"), ((9, 94), "یعتذرون"), ((11, 6), "وما من دابۃ"),
    ((12, 53), "وما ابرئ"), ((15, 1), "ربما"), ((17, 1), "سبحٰن الذی"),
    ((18, 75), "قال الم"), ((21, 1), "اقترب للناس"), ((23, 1), "قد افلح"),
    ((25, 21), "وقال الذین"), ((27, 60), "امن خلق"), ((29, 45), "اتل ما اوحی"),
    ((33, 31), "ومن یقنت"), ((36, 22), "وما لی"), ((39, 32), "فمن اظلم"),
    ((41, 47), "الیہ یرد"), ((46, 1), "حٰم"), ((51, 31), "قال فما خطبکم"),
    ((58, 1), "قد سمع اللہ"), ((67, 1), "تبٰرک الذی"), ((78, 1), "عم"),
]


def ro(path):
    return sqlite3.connect(f"file:{path}?mode=ro", uri=True)


def main(src, out):
    layout = ro(os.path.join(src, "taj-indopak-16-lines", "taj-indopak-16-lines.db"))
    script = ro(os.path.join(src, "indopak-nastaleeq", "indopak-nastaleeq.db"))
    names = ro(os.path.join(src, "quran-metadata-surah-name", "quran-metadata-surah-name.sqlite"))

    words = {wid: (s, a, text) for wid, s, a, text in
             script.execute("select id, surah, ayah, text from words")}
    first_word_of = {}  # (surah, ayah) -> word id
    for wid, (s, a, _) in sorted(words.items()):
        first_word_of.setdefault((s, a), wid)

    page_count = layout.execute("select number_of_pages from info").fetchone()[0]
    pages = [[] for _ in range(page_count)]
    word_page = {}
    word_line = {}  # word id -> (page, index of its line on that page)
    surah_page = {}
    for page, line, ltype, centered, first, last, surah in layout.execute(
            "select page_number, line_number, line_type, is_centered, first_word_id,"
            " last_word_id, surah_number from pages order by page_number, line_number"):
        surah = surah or 0
        if ltype == "ayah":
            ids = range(int(first), int(last) + 1)
            line_words = [words[i][2] for i in ids]
            for i in ids:
                word_page[i] = page
                word_line[i] = (page, len(pages[page - 1]))
            pages[page - 1].append(["a", int(centered), 0, line_words, 0, 0])
        elif ltype == "surah_name":
            surah_page.setdefault(surah, page)
            pages[page - 1].append(["s", 1, surah, [], 0, 0])
        elif ltype == "basmallah":
            pages[page - 1].append(["b", 1, 0, [], 0, 0])
        else:
            raise ValueError(f"unknown line_type {ltype!r} on page {page}")

    missing = [i for i in words if i not in word_page]
    if missing:
        raise ValueError(f"{len(missing)} words are not placed on any page, e.g. {missing[:5]}")

    surahs = []
    for sid, name, simple, arabic, order, place, verses in names.execute(
            "select id, name, name_simple, name_arabic, revelation_order,"
            " revelation_place, verses_count from chapters order by id"):
        surahs.append({
            "n": sid, "name": simple, "translit": name, "arabic": arabic,
            "place": place, "verses": verses, "order": order,
            "page": surah_page.get(sid) or word_page[first_word_of[(sid, 1)]],
        })

    juz = []
    for n, ((s, a), name) in enumerate(JUZ, start=1):
        first = first_word_of[(s, a)]
        juz.append({"n": n, "arabic": name, "start": f"{s}:{a}", "page": word_page[first]})
        page, line = word_line[first]
        pages[page - 1][line][5] = n  # this line opens juz n

    bismillah = [words[i][2] for i in range(1, 5)]

    os.makedirs(out, exist_ok=True)
    with open(os.path.join(out, "pages.json"), "w", encoding="utf-8") as f:
        json.dump(pages, f, ensure_ascii=False, separators=(",", ":"))
    with open(os.path.join(out, "meta.json"), "w", encoding="utf-8") as f:
        json.dump({"pageCount": page_count, "bismillah": bismillah,
                   "surahs": surahs, "juz": juz}, f, ensure_ascii=False, indent=1)

    longest = max(len(p) for p in pages)
    print(f"pages={page_count} lines={sum(len(p) for p in pages)} max_lines_per_page={longest}")
    print(f"words placed={len(word_page)} surahs={len(surahs)} juz={len(juz)}")
    print("juz pages:", [j["page"] for j in juz])


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
