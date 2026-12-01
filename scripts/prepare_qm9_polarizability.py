"""Extract one reproducible CC0 QM9 polarizability record per composition."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import tarfile

ARCHIVE_SHA = "3a63848ac80691bdb8d41834b575afad345b9300d7a2db0c38adb7f6eaa8360c"
EXCLUSIONS_SHA = "3aa5115d540b356de94791d4a74c3bf1ed91c469ecf52a4f5d7cc0506fe02e24"
ATOMS = "CHNOF"
DIFFICULT = {21725, 87037, 59827, 117523, 128113, 129053, 129152, 129158, 130535, 6620, 59818}


def verify(path, expected):
    with path.open("rb") as stream:
        if hashlib.file_digest(stream, "sha256").hexdigest() != expected:
            raise ValueError(f"Unexpected source checksum for {path.name}")


def prepare(archive_path, exclusion_path):
    verify(archive_path, ARCHIVE_SHA)
    verify(exclusion_path, EXCLUSIONS_SHA)
    exclusions = {
        int(result.group(1)) for line in exclusion_path.read_text().splitlines()
        if (result := re.match(r"^\s*(\d+)\s+\S", line))
    }
    if len(exclusions) != 3054:
        raise ValueError("Unexpected exclusion count")
    compositions = {}
    with tarfile.open(archive_path, mode="r|bz2") as archive:
        for member in archive:
            match = re.fullmatch(r"(?:\./)?dsgdb9nsd_(\d+)\.xyz", member.name)
            if not match or not member.isfile() or member.size > 4096:
                raise ValueError(f"Unexpected archive entry {member.name}")
            index = int(match.group(1))
            if index in exclusions or index in DIFFICULT:
                continue
            with archive.extractfile(member) as stream:
                lines = stream.read().decode("ascii").splitlines()
            size = int(lines[0])
            properties = lines[1].split()
            if properties[0] not in {"gdb", "gdb9"} or int(properties[1]) != index or len(properties) != 17:
                raise ValueError(f"Unexpected record {index}")
            labels = [line.split()[0] for line in lines[2:size + 2]]
            counts = tuple(labels.count(atom) for atom in ATOMS)
            if sum(counts) != size or counts[0] == 0:
                continue
            rank = hashlib.sha256(f"qal-qm9-representative-1:{index}".encode()).digest()
            if counts not in compositions or rank < compositions[counts][0]:
                compositions[counts] = (rank, index, float(properties[6]))
    def split_rank(counts):
        return hashlib.sha256(f"qal-qm9-split-1:{counts}".encode()).digest()
    items = [
        [compositions[counts][1], *counts, compositions[counts][2]]
        for counts in sorted(compositions, key=split_rank)
    ]
    if len(items) < 150:
        raise ValueError("Too few distinct compositions")
    calibration_end = len(items) * 8 // 10
    training_end = len(items) * 6 // 10
    return {"version": "QM9-v2-polarizability-1", "trainingEnd": training_end,
            "calibrationEnd": calibration_end, "columns": ["id", *ATOMS, "alpha_a0_cubed"],
            "records": items}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("exclusions", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    data = prepare(args.archive, args.exclusions)
    rows = ",\n".join("    " + json.dumps(row, separators=(",", ":")) for row in data.pop("records"))
    metadata = json.dumps(data, indent=2)[:-2]
    args.output.write_text(metadata + ',\n  "records": [\n' + rows + "\n  ]\n}\n")
