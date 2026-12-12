"""Reconstruct inputs from pinned public snapshots and the historical Git object."""
import csv
import hashlib
import io
import json
from pathlib import Path
import subprocess
import sys
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parent
SOURCES = {
    "results.csv": (
        "martj42/international_results/ca84241bb3eed854a1956a2fab442fe4daad40dd/results.csv",
        "c1773d3e75629ceaa8215f09173f00a9053c04ecfb6bd1beb0b76080b1528dfb",
    ),
    "worldcup.json": (
        "openfootball/worldcup.json/80111f3af1dc58cadda66ac90f139cd440ad1dd4/2026/worldcup.json",
        "0ae2c18109b5aa86bc11928b43586ca430c234804d5bbf808d2c3bf2051ecfca",
    ),
}


def source(name):
    path, expected = SOURCES[name]
    if len(sys.argv) > 1:
        data = (Path(sys.argv[1]) / name).read_bytes()
    else:
        with urlopen("https://raw.githubusercontent.com/" + path, timeout=45) as response:
            data = response.read()
    if hashlib.sha256(data).hexdigest() != expected:
        raise ValueError(name)
    return data.decode()


def archive(name):
    raw = subprocess.check_output(
        ["git", "show", "2c1d3af22f1972987e38596f5abe5a80783a18f4:data/" + name]
    )
    return list(csv.DictReader(io.StringIO(raw.decode())))


def save(name, value):
    (ROOT / name).write_bytes((json.dumps(value, ensure_ascii=False, separators=(",", ":")) + "\n").encode())


def main():
    rows = list(csv.reader(io.StringIO(source("results.csv"))))[1:]
    assert len(rows) == len(set(map(tuple, rows))) == 50093
    history, actual = [], {}
    for date, a, b, x, y, event, city, country, neutral in rows:
        if date < "1990-01-01" or date > "2026-07-19":
            continue
        assert a and b and a != b and x.isdigit() and y.isdigit() and neutral in {"TRUE", "FALSE"}
        if date < "2026-06-11":
            history.append([date, a, b, int(x), int(y), int(neutral == "FALSE"),
                            int(event == "Friendly"), int(event == "FIFA World Cup")])
        elif event == "FIFA World Cup":
            actual[a, b] = [int(x), int(y)]
    history.sort()
    assert len(actual) == 104
    save("history.json", history)
    names = {"USA": "United States", "Bosnia & Herzegovina": "Bosnia and Herzegovina"}
    games = []
    for m in json.loads(source("worldcup.json"))["matches"]:
        a, b = [names.get(m[key], m[key]) for key in ("team1", "team2")]
        score = m["score"]
        end = score.get("et", score["ft"])
        other = actual.pop((a, b)) if (a, b) in actual else actual.pop((b, a))[::-1]
        assert other == end, (a, b, end)
        games.append(dict(date=m["date"], a=a, b=b, group=m.get("group", "")[-1:],
                          round=m["round"], ft=score["ft"], et=score.get("et"), pens=score.get("p")))
    assert not actual and len(games) == 104
    save("results.json", games)
    names.update({"Czechia": "Czech Republic", "Cabo Verde": "Cape Verde",
                  "Cote d'Ivoire": "Ivory Coast", "Curacao": "Curaçao", "Turkiye": "Turkey"})
    countries = {r["ID"]: names.get(r["country"], r["country"]) for r in archive("Test.csv")}
    original = archive("submission_final.csv")
    assert {g[k] for g in games for k in ("a", "b")} == set(countries.values())
    assert len(original) == len(countries) == 48
    save("archive.json", {countries[r["ID"]]: [float(r["total_goals"]), r["Target"]]
                          for r in original})
    (ROOT / "submission_final.csv").write_bytes(subprocess.check_output(
        ["git", "show", "2c1d3af22f1972987e38596f5abe5a80783a18f4:data/submission_final.csv"]))
    print(len(history), history[0], history[-1], len(games))


if __name__ == "__main__":
    main()
