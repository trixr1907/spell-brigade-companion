"""Liest Felder von MonoBehaviour-Konfigurationsobjekten aus Unity-Assets (nur lesend).

Aufruf:
    python dump_config.py <data-ordner> <klassen-regex> [--max-chars N]

Ausgabe je Treffer: Quelldatei, Pfad-ID, Klassenname und die Felder als JSON.
Objekte ohne lesbare Typetree-Daten werden als Fehler gemeldet, nicht geschätzt.
"""
import json
import re
import sys

import UnityPy


def script_class_name(data):
    try:
        script = data.m_Script.read()
        return script.m_ClassName or script.m_Name or ""
    except Exception:
        return ""


def main():
    if len(sys.argv) < 3:
        print("Aufruf: dump_config.py <data-ordner> <klassen-regex> [--max-chars N]", file=sys.stderr)
        return 2

    root = sys.argv[1]
    pattern = re.compile(sys.argv[2])
    max_chars = 4000
    if "--max-chars" in sys.argv:
        max_chars = int(sys.argv[sys.argv.index("--max-chars") + 1])

    env = UnityPy.load(root)
    found = 0
    errors = 0

    for obj in env.objects:
        if obj.type.name != "MonoBehaviour":
            continue
        try:
            data = obj.read()
            class_name = script_class_name(data)
        except Exception as exc:
            errors += 1
            if errors <= 3:
                print("FEHLER | {} | {} | {}".format(getattr(obj.assets_file, "name", "?"), obj.path_id, exc))
            continue
        if not class_name or not pattern.search(class_name):
            continue

        source = getattr(obj.assets_file, "name", "?")
        try:
            tree = obj.read_typetree()
        except Exception as exc:
            errors += 1
            print("FEHLER | {} | {} | {} | {}".format(source, obj.path_id, class_name, exc))
            continue

        found += 1
        text = json.dumps(tree, ensure_ascii=False, default=str)
        if len(text) > max_chars:
            text = text[:max_chars] + " ...(gekürzt)"
        print("== {} | {} | {} | {}".format(source, obj.path_id, class_name, getattr(data, "m_Name", "")))
        print(text)
        print()

    print("Treffer: {}, Fehler: {}".format(found, errors))
    return 0


if __name__ == "__main__":
    sys.exit(main())