#!/usr/bin/env python3
"""Put a newline between adjacent tags so copied or extracted text keeps word breaks."""
import re, sys

SKIP = re.compile(r"(<(script|style)\b.*?</\2>)", re.S | re.I)
GAP = re.compile(r"(</[a-zA-Z0-9]+>(?=<[a-zA-Z])|<br>(?=[^\s]))")


def sep(html: str) -> str:
    parts = SKIP.split(html)
    out = []
    i = 0
    while i < len(parts):
        out.append(GAP.sub(lambda m: m.group(1) + "\n", parts[i]))
        if i + 1 < len(parts):
            out.append(parts[i + 1])
        i += 3
    return "".join(out)


if __name__ == "__main__":
    for path in sys.argv[1:]:
        with open(path) as f:
            s = f.read()
        with open(path, "w") as f:
            f.write(sep(s))
