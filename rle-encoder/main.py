import os


def main():
    try:
        name = os.listdir("/input")[0]
    except OSError:
        name = None

    if name is None:
        # Local fallback: read one line from stdin, write to stdout.
        import sys

        data = sys.stdin.buffer.read()
        out = encode(data)
        sys.stdout.buffer.write(out)
        return

    with open("/input/" + name, "rb") as f:
        data = f.read()
    out = encode(data)
    with open("/output/" + name[:-3] + ".out", "wb") as f:
        f.write(out)


def encode(data):
    # Strip one trailing line end (LF, CRLF, or none).
    if data[-1:] == b"\n":
        data = data[:-1]
        if data[-1:] == b"\r":
            data = data[:-1]
    if not data:
        return b"\n"

    # Fast path: the whole line is a single run (bytes.strip is C-speed
    # and stops at the first different byte from either end).
    if not data.strip(data[:1]):
        return data[:1] + str(len(data)).encode() + b"\n"

    # Precomputed b"<letter><count>" for counts 0..63, indexed by
    # (letter << 6) | count. Most runs are short, so the inner loop
    # only does a list lookup per run instead of formatting numbers.
    cache = [None] * 8192
    for c in range(97, 123):
        base = c << 6
        ch = bytes((c,))
        for i in range(64):
            cache[base + i] = ch + str(i).encode()

    parts = []
    append = parts.append
    prev = data[0]
    n = 1
    for c in data[1:]:
        if c == prev:
            n += 1
        else:
            append(cache[(prev << 6) | n] if n < 64
                   else bytes((prev,)) + str(n).encode())
            prev = c
            n = 1
    append(cache[(prev << 6) | n] if n < 64
           else bytes((prev,)) + str(n).encode())
    append(b"\n")
    return b"".join(parts)


main()
