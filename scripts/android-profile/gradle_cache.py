"""Plan and report the Gradle cache reuse experiment."""

import json
from pathlib import Path
import re
from statistics import median
import sys


INPUTS = ("identical", "js", "version", "native")
CANDIDATES = ("deps", "outputs")
# Miss probes measure cold regression with each candidate's wiring in place.
MISSES = ("deps-miss", "outputs-miss")


def plan(ref):
    if ref == "refs/heads/main":
        return [
            {"role": role, "scenario": "seed", "condition": "seed", "pair": 0}
            for role in ("release", "kotlin")
        ]
    if not ref.startswith("refs/tags/gradle-cache-probe-"):
        raise ValueError(f"Seed on refs/heads/main or probe on a gradle-cache-probe-* tag, not {ref}")
    samples = []
    for pair in range(1, 4):
        for scenario in INPUTS:
            misses = MISSES if scenario == "identical" else ()
            for condition in ("cold", *CANDIDATES, *misses):
                samples.append({"role": "release", "scenario": scenario, "condition": condition, "pair": pair})
        for condition in ("cold", *CANDIDATES):
            samples.append({"role": "kotlin", "scenario": "identical", "condition": condition, "pair": pair})
    return samples


def read_sample(directory):
    timing = {}
    for line in (directory / "timing.txt").read_text().splitlines():
        name, value = line.split()
        timing[name] = int(value)
    meta = dict(
        line.split("=", 1)
        for line in (directory / "cache.txt").read_text().splitlines()
    )
    log = (directory / "gradle.log").read_text() if (directory / "gradle.log").is_file() else ""
    tasks = re.findall(r"^> Task (\S+)(?: (\S[^\n]*))?$", log, re.M)
    outcomes = {"EXECUTED": 0}
    for _, outcome in tasks:
        key = outcome or "EXECUTED"
        outcomes[key] = outcomes.get(key, 0) + 1
    return {
        **meta,
        "timing": timing,
        "outcomes": outcomes,
        "from_cache": sorted(name for name, outcome in tasks if outcome == "FROM-CACHE"),
        "verified": (directory / "verify.txt").read_text() if (directory / "verify.txt").is_file() else "",
        "manifest": json.loads((directory / "update.json").read_text()) if (directory / "update.json").is_file() else None,
        "entries": (directory / "apk-entries.txt").read_text().splitlines() if (directory / "apk-entries.txt").is_file() else None,
    }


def seconds(value):
    return "—" if value is None else f"{value / 1000:.2f}s"


def restore_ms(sample):
    timing = sample["timing"]
    if "cache_restore_deps_ms" not in timing:
        return None
    return timing["cache_restore_deps_ms"] + timing.get("cache_restore_outputs_ms", 0)


def summarize(root):
    root = Path(root)
    samples = {}
    for directory in sorted(root.glob("gradle-cache-*")):
        if (directory / "cache.txt").is_file() and (directory / "timing.txt").is_file():
            sample = read_sample(directory)
            samples[(sample["role"], sample["scenario"], sample["condition"], int(sample["pair"]))] = sample
    caches = json.loads((root / "caches.json").read_text()) if (root / "caches.json").is_file() else []

    print("# Gradle cache reuse\n")
    print("Each sample starts on a fresh runner with a fresh pnpm store and Metro cache. Restored samples use the Actions cache saved by the `refs/heads/main` seed; miss samples request a key no seed saved. End-to-end runs from runner initialization through the build and, for release samples, APK and update manifest verification.\n")
    print("## Seeds\n")
    print("| Key | Ref | Compressed | Created |\n|---|---|---:|---|")
    for cache in sorted(caches, key=lambda cache: cache["key"]):
        print(f"| `{cache['key']}` | `{cache['ref']}` | {cache['size_in_bytes'] / 2**20:.0f} MiB ({cache['size_in_bytes']} B) | {cache['created_at']} |")
    for key, sample in sorted(samples.items()):
        if key[2] == "seed":
            timing = sample["timing"]
            print(f"\n- **{key[0]} seed** end-to-end {seconds(timing.get('end_to_end_ms'))}, Gradle {seconds(timing.get('gradle_ms'))}, dependency save {seconds(timing.get('cache_save_deps_ms'))}, output save {seconds(timing.get('cache_save_outputs_ms'))}, ref `{sample['ref']}`.")

    print("\n## Samples\n")
    print("| Role | Input | Condition | Pair | End-to-end | Gradle | Restore | Restored keys | Downloads | Executed | FROM-CACHE | UP-TO-DATE |")
    print("|---|---|---|---:|---:|---:|---:|---|---:|---:|---:|---:|")
    for (role, scenario, condition, pair), sample in sorted(samples.items()):
        if condition == "seed":
            continue
        timing, outcomes = sample["timing"], sample["outcomes"]
        restored = ", ".join(
            f"`{sample[name]}`" for name in ("matched_deps", "matched_outputs") if sample.get(name)
        ) or "—"
        print(
            f"| {role} | {scenario} | {condition} | {pair} | {seconds(timing.get('end_to_end_ms'))} | "
            f"{seconds(timing.get('gradle_ms'))} | {seconds(restore_ms(sample))} | {restored} | "
            f"{timing.get('dependency_downloads', '—')} | {outcomes['EXECUTED']} | "
            f"{outcomes.get('FROM-CACHE', 0)} | {outcomes.get('UP-TO-DATE', 0)} |"
        )

    print("\n## Paired differences from cold\n")
    print("Median of per-pair differences, candidate minus cold. Negative is faster.\n")
    print("| Role | Input | Condition | Pairs | End-to-end | Gradle | Median restore | Median downloads |")
    print("|---|---|---|---:|---:|---:|---:|---:|")
    groups = sorted({(role, scenario, condition) for role, scenario, condition, _ in samples if condition not in ("cold", "seed")})
    for role, scenario, condition in groups:
        diffs, gradle, restores, downloads = [], [], [], []
        for pair in range(1, 4):
            cold = samples.get((role, scenario, "cold", pair))
            sample = samples.get((role, scenario, condition, pair))
            if not cold or not sample or "end_to_end_ms" not in sample["timing"] or "end_to_end_ms" not in cold["timing"]:
                continue
            diffs.append(sample["timing"]["end_to_end_ms"] - cold["timing"]["end_to_end_ms"])
            gradle.append(sample["timing"]["gradle_ms"] - cold["timing"]["gradle_ms"])
            if restore_ms(sample) is not None:
                restores.append(restore_ms(sample))
            downloads.append(sample["timing"].get("dependency_downloads", 0))
        if diffs:
            print(
                f"| {role} | {scenario} | {condition} | {len(diffs)}/3 | {seconds(median(diffs))} | "
                f"{seconds(median(gradle))} | {seconds(median(restores) if restores else None)} | {median(downloads):.0f} |"
            )

    print("\n## Release verification\n")

    def differing(left, right):
        return sorted({line.split(" ", 2)[2] for line in set(left) ^ set(right)})

    # Cold-to-cold differences are the nondeterminism baseline.
    for scenario in INPUTS:
        colds = [samples.get(("release", scenario, "cold", pair)) for pair in range(1, 4)]
        colds = [sample for sample in colds if sample and sample["entries"] is not None]
        if len(colds) > 1:
            names = sorted({name for other in colds[1:] for name in differing(colds[0]["entries"], other["entries"])})
            print(f"- **{scenario} cold baseline** entries differing between cold pairs: {', '.join(f'`{name}`' for name in names) or 'none'}.")
    for (role, scenario, condition, pair), sample in sorted(samples.items()):
        if role != "release" or condition in ("cold", "seed"):
            continue
        cold = samples.get((role, scenario, "cold", pair))
        if not cold or sample["entries"] is None or cold["entries"] is None:
            print(f"- **{scenario} / {condition} / {pair}** missing cold or restored payload.")
            continue
        changed = sorted(set(sample["entries"]) ^ set(cold["entries"]))
        names = sorted({line.split(" ", 2)[2] for line in changed})
        same_identity = all(
            sample["manifest"][field] == cold["manifest"][field] for field in ("versionName", "versionCode")
        )
        print(
            f"- **{scenario} / {condition} / {pair}** verified with its own disposable certificate: "
            f"{'Verified release APK with disposable signing identity' in sample['verified']}; "
            f"version {sample['manifest']['versionName']} ({sample['manifest']['versionCode']}) matches cold: {same_identity}; "
            f"payload entries differing from cold: {', '.join(f'`{name}`' for name in names) or 'none'}."
        )
    print("\n## FROM-CACHE tasks\n")
    for (role, scenario, condition, pair), sample in sorted(samples.items()):
        if pair == 1 and sample["from_cache"]:
            print(f"<details><summary>{role} / {scenario} / {condition} / 1: {len(sample['from_cache'])} tasks</summary>\n\n```text")
            print("\n".join(sample["from_cache"]))
            print("```\n</details>\n")
    json.dump(
        {"/".join(map(str, key)): {k: v for k, v in sample.items() if k != "entries"} for key, sample in samples.items()},
        (root / "samples.json").open("w"),
        indent=1,
    )


if __name__ == "__main__":
    command, *args = sys.argv[1:]
    if command == "plan":
        print(f"matrix={json.dumps({'include': plan(*args)})}")
    elif command == "summarize":
        summarize(*args)
    else:
        raise ValueError(f"Unknown command: {command}")
