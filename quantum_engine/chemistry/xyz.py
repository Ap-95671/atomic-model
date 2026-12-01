"""Small XYZ input contract for closed-shell local electronic structure."""
import math
import re

SUPPORTED_SYMBOLS = {"H": 1, "He": 2, "Li": 3, "B": 5, "C": 6, "N": 7, "O": 8, "F": 9, "Ne": 10}
NUMBER = re.compile(r"[+-]?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?:[eE][+-]?[0-9]+)?")


def parse_xyz(text: str):
    """Return supported atomic numbers and Cartesian input positions in Å."""
    if not isinstance(text, str) or len(text.encode("utf-8", errors="replace")) > 4096:
        raise ValueError("XYZ input must be text no larger than 4096 bytes")
    lines = text.splitlines()
    if len(lines) < 4 or not re.fullmatch(r"[2-5]", lines[0].strip()):
        raise ValueError("XYZ needs a count of 2–5 atoms and a comment line")
    count = int(lines[0].strip())
    if len(lines) < count+2 or any(line.strip() for line in lines[count+2:]):
        raise ValueError("XYZ must contain one frame matching the atom count")
    elements, coordinates = [], []
    for index, line in enumerate(lines[2:count+2], start=1):
        parts = line.split()
        if len(parts) != 4 or parts[0] not in SUPPORTED_SYMBOLS or any(not NUMBER.fullmatch(v) for v in parts[1:]):
            raise ValueError(f"XYZ atom {index} needs a supported element and three decimal coordinates")
        position = tuple(float(v) for v in parts[1:])
        if any(not math.isfinite(v) or abs(v)>12 for v in position):
            raise ValueError("XYZ coordinates must be finite and within ±12 Å")
        if any(math.dist(position, previous)<.22 for previous in coordinates):
            raise ValueError("XYZ nuclei must be separated by at least 0.22 Å")
        elements.append(SUPPORTED_SYMBOLS[parts[0]])
        coordinates.append(position)
    return elements, coordinates
