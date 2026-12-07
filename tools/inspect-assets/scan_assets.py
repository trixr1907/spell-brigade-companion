"""Liest Unity-Assets des Spiels (nur lesend) und listet Objekttypen und Namen.

Aufruf:
    python scan_assets.py <data-ordner> <name-regex> [--max N]

Ausgabe:
    1. Anzahl der Objekte je Unity-Typ (Top 25)
    2. Objekte vom Typ TextAsset, MonoBehaviour, MonoScript und ScriptableObject,
       deren Name zur Regex passt (Typ | Pfad-ID | Name | Quelldatei)
"""
import collections
import re
import sys

import UnityPy

CANDIDATE_TYPES = {"TextAsset", "MonoBehaviour", "MonoScript", "ScriptableObject"}


def object_name(obj):
    try:
        name = obj.peek_name()
        if name:
            return name
    except Exception:
        pass
    try:
        data = obj.read()
        return getattr(data, "m_Name", "") or ""
    except Exception:
        return ""


def main():
    if len(sys.argv) < 3:
        print("Aufruf: scan_assets.py <data-ordner> <name-regex> [--max N]", file=sys.stderr)
        return 2

    root = sys.argv[1]
    pattern = re.compile(sys.argv[2], re.IGNORECASE)
    limit = 200
    if "--max" in sys.argv:
        limit = int(sys.argv[sys.argv.index("--max") + 1])

    env = UnityPy.load(root)
    counts = collections.Counter()
    hits = []

    for obj in env.objects:
        type_name = obj.type.name
        counts[type_name] += 1
        if type_name not in CANDIDATE_TYPES:
            continue
        name = object_name(obj)
        if name and pattern.search(name):
            source = getattr(obj.assets_file, "name", "?")
            hits.append((type_name, obj.path_id, name, source))

    print("== Objekttypen (Top 25) ==")
    for type_name, count in counts.most_common(25):
        print("{:>8}  {}".format(count, type_name))

    print()
    print("== Treffer ({} gesamt, zeige {}) ==".format(len(hits), min(limit, len(hits))))
    for type_name, path_id, name, source in hits[:limit]:
        print("{} | {} | {} | {}".format(type_name, path_id, name, source))
    return 0


if __name__ == "__main__":
    sys.exit(main())