"""Plan the hosted matrix and report samples with matching inputs."""

from collections import Counter
from functools import cache
from hashlib import sha256
import json
from pathlib import Path
import re
from statistics import median
import sys


SCENARIOS = ("cold", "restored", "js", "version", "native")
PHASES = {
    "codegen": r"codegen",
    "native": r"cmake|nativebuild|nativelibs|strip.*symbols|jni",
    "jvm": r"compile.*(?:java|kotlin)",
    "bundle": r"^createBundle.*JsAndAssets$",
    "r8": r"minify.*r8",
    "packaging": r"package.*release",
}


def plan(experiment):
    if experiment == "stock":
        scenarios, modes = SCENARIOS, ("control", "profile")
    elif experiment in ("metaspace", "workers"):
        scenarios, modes = SCENARIOS[:2], ("profile", experiment)
    else:
        raise ValueError(f"Unknown experiment: {experiment}")
    return [
        {"scenario": scenario, "pair": pair, "mode": mode}
        for scenario in scenarios
        for pair in range(1, 4)
        for mode in modes
    ]


def task_observations(directory):
    events = [
        json.loads(line) for line in (directory / "events.jsonl").read_text().splitlines()
    ]
    tasks = {event["id"]: event for event in events if event["kind"] == "task"}
    prerequisites = {
        task["id"]: task["dependencies"]
        for event in events if event["kind"] == "graph"
        for task in event["tasks"]
    }
    if not tasks or not prerequisites or not any(event["kind"] == "resolve" for event in events):
        raise ValueError("Missing task, dependency graph or resolution events")

    def duration(event):
        return event["end"] - event["start"]

    @cache
    def critical_path(task_id):
        task = tasks[task_id]
        previous = max(
            (
                critical_path(dep)
                for dep in prerequisites.get(task_id, ())
                if dep in tasks and tasks[dep]["end"] <= task["start"]
                and (tasks[dep]["start"] < task["start"] or dep < task_id)
            ),
            default=(0, ()),
        )
        return previous[0] + duration(task), (*previous[1], task["name"])

    path_time, path = max(critical_path(task_id) for task_id in tasks)
    outcomes = Counter(event["outcome"] for event in tasks.values())
    phases = {
        phase: [
            event for event in tasks.values()
            if re.search(pattern, event["name"].rsplit(":", 1)[-1], re.I)
        ]
        for phase, pattern in PHASES.items()
    }
    phases.update({
        kind: [event for event in events if event["kind"] == kind]
        for kind in ("resolve", "transform")
    })
    print(f"- Gradle task outcomes {dict(outcomes)}")
    print(f"- Dependency critical path {seconds(path_time)}. " + " → ".join(path))
    for name, entries in phases.items():
        if entries:
            slowest = max(entries, key=duration)
            print(f"- **{name}** {len(entries)} events, {seconds(sum(map(duration, entries)))} cumulative, "
                  f"longest {slowest['name']} at {seconds(duration(slowest))}")
    gradle_log = (directory / "gradle.log").read_text()
    metro_ms = re.findall(r"Android Bundled (\d+)ms", gradle_log)
    if metro_ms and phases["bundle"]:
        metro = sum(map(int, metro_ms))
        bundle = sum(map(duration, phases["bundle"]))
        print(f"- Metro reported {seconds(metro)}. The remaining {seconds(bundle - metro)} "
              "of the bundling task includes Hermes, source map composition and task overhead.")


def print_profile(directory):
    task_observations(directory)
    resource = json.loads((directory / "resources.json").read_text())
    print(f"- Peak sampled process-tree RSS {mib(resource['peak_tree_rss_bytes'])}, "
          f"mean CPU cores {resource['mean_tree_cpu_cores']}, "
          f"CPU seconds {resource['sampled_tree_cpu_seconds']}")
    print(f"- Runner volume read {mib(resource['runner_disk_read_bytes'])}, "
          f"wrote {mib(resource['runner_disk_write_bytes'])}, "
          f"minimum free {mib(resource['minimum_free_bytes'])}")
    gc_logs = list(directory.glob("gc-*.log"))
    daemon_logs = list(directory.glob("daemon-*.out.log"))
    if not gc_logs or not daemon_logs:
        raise ValueError("Missing GC or daemon log")
    gc_pauses = [
        float(pause) for path in gc_logs
        for pause in re.findall(r"Pause .*? ([\d.]+)ms$", path.read_text(), re.M)
    ]
    daemon = "\n".join(path.read_text() for path in daemon_logs)
    warnings = sorted({
        line.strip() for line in daemon.splitlines()
        if re.search(
            r"(?:\[WARN(?:ING)?\]|\[ERROR\]).*(?:metaspace|heap (?:space|size))"
            r"|(?:ran|running|run) out of JVM (?:metaspace|heap space)",
            line, re.I,
        )
    })
    print(f"- {len(daemon_logs)} daemon logs, {len(gc_pauses)} GC pauses "
          f"with {sum(gc_pauses):.0f} ms cumulative pause time")
    for warning in warnings:
        print(f"  - {warning}")
    return resource["peak_tree_rss_bytes"] / resource["runner_memory_bytes"], bool(warnings)


def read_sample(directory):
    timings = {
        key: int(value)
        for key, value in (
            line.split() for line in (directory / "timing.txt").read_text().splitlines()
        )
    }
    metadata = (directory / "inputs.txt").read_text().splitlines()
    verifier = (directory / "verify.txt").read_text().strip()
    if not verifier.startswith("Verified release APK with disposable signing identity"):
        raise ValueError("Missing successful APK verification")
    # Keep comparisons on the same commit, runner image, tools, lockfile and seed.
    inputs = [
        line for line in metadata
        if not line.startswith(("mode=", "jvm=", "gradle_argument="))
    ]
    inputs.append(sha256((directory / "source.diff").read_bytes()).hexdigest())
    return timings, inputs, metadata, verifier


def seconds(milliseconds):
    return f"{milliseconds / 1000:.2f}s"


def mib(size):
    return f"{size / 2**20:.0f} MiB"


def summarize(experiment, root):
    matrix = plan(experiment)
    print(f"# Android release profile · {experiment}\n")
    print("End-to-end spans runner initialization through APK verification, including cache restore. "
          "Gradle wall time includes wrapper startup. Task critical paths weight the "
          "dependency and hard ordering edges between observed task events. Independent "
          "tasks can overlap. Configuration, transforms and worker waits can add wall time. "
          "Raw profiles, source diffs, resource samples and verifier logs are retained per job.\n")
    seed, _, seed_metadata, _ = read_sample(root / "android-profile-seed-0-control")
    print(f"Cache seed {mib(seed['cache_bytes'])}, packed in {seconds(seed['cache_pack_ms'])}, "
          f"uploaded in {seconds(seed['cache_upload_ms'])} on "
          f"`{next(line[6:] for line in seed_metadata if line.startswith('image='))}`.\n")
    print("| Scenario | Pair | Mode | End-to-end | SDK | Install | Prebuild | Gradle | Verify | Cache download | Verify/unpack | Cache size |")
    print("|---|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|")
    samples = {}
    errors = []
    seed_digests = set()
    for row in matrix:
        scenario, pair, mode = row["scenario"], row["pair"], row["mode"]
        directory = root / f"android-profile-{scenario}-{pair}-{mode}"
        try:
            times, inputs, metadata, verifier = read_sample(directory)
            values = [seconds(times[key]) for key in (
                "end_to_end_ms", "sdk_ms", "install_ms", "prebuild_ms", "gradle_ms", "verify_ms"
            )]
            if scenario != "cold":
                values += [seconds(times["cache_download_ms"]), seconds(times["cache_verify_unpack_ms"]), mib(times["cache_bytes"])]
                seed_digests.add(next(line for line in inputs if line.startswith("seed=")))
            else:
                values += ["—", "—", "—"]
            print(f"| {scenario} | {pair} | {mode} | " + " | ".join(values) + " |")
            samples[(scenario, pair, mode)] = times, inputs, metadata, verifier, directory
        except (OSError, ValueError, KeyError) as error:
            errors.append(f"{directory.name}: {error}")

    print("\n## Matched differences\n")
    first, second = ("control", "profile") if experiment == "stock" else ("profile", experiment)
    for scenario in dict.fromkeys(row["scenario"] for row in matrix):
        deltas = []
        for pair in range(1, 4):
            left = samples.get((scenario, pair, first))
            right = samples.get((scenario, pair, second))
            if left is None or right is None:
                continue
            if left[1] != right[1]:
                errors.append(f"{scenario} pair {pair}: mismatched source, runner image, tools or cache seed")
                continue
            deltas.append(tuple(right[0][key] - left[0][key] for key in ("end_to_end_ms", "gradle_ms")))
        if deltas:
            end_to_end, gradle = map(median, zip(*deltas))
            print(f"- **{scenario}** {len(deltas)}/3 pairs, {second} minus {first} median "
                  f"{seconds(end_to_end)} end-to-end and {seconds(gradle)} Gradle.")

    print("\n## APK verification and profiles\n")
    stock_resources = []
    for (scenario, pair, mode), (_, _, metadata, verifier, directory) in samples.items():
        print(f"<details><summary>{scenario} / {pair} / {mode}</summary>\n")
        print("```text\n" + "\n".join(metadata) + "\n" + verifier + "\n```\n")
        if mode == "control":
            log = (directory / "gradle.log").read_text()
            outcome = re.findall(r"^\d+ actionable tasks?: .+$", log, re.M)
            if outcome:
                print(f"- Gradle reported {outcome[-1]}")
        else:
            try:
                resource = print_profile(directory)
                if mode == "profile":
                    stock_resources.append(resource)
            except (OSError, ValueError, KeyError) as error:
                errors.append(f"{directory.name}: {error}")
        print("\n</details>\n")
    if stock_resources:
        print("## Tuning observations\n")
        print(f"- {sum(warning for _, warning in stock_resources)}/{len(stock_resources)} stock profiles "
              "contain a Metaspace or heap warning. Inspect daemon and GC logs before trying a cap.")
        print(f"- Highest sampled process-tree RSS was {max(ratio for ratio, _ in stock_resources):.0%} "
              "of runner RAM. RSS sums shared pages across processes.")
    if len(seed_digests) != 1 or "seed=" in seed_digests:
        errors.append("Restored samples did not all use the same cache digest")
    for error in errors:
        print(f"- Incomplete evidence · {error}")
    return int(bool(errors))


if __name__ == "__main__":
    command, experiment, *paths = sys.argv[1:]
    if command == "plan":
        print("matrix=" + json.dumps({"include": plan(experiment)}, separators=(",", ":")))
    elif command == "summarize":
        sys.exit(summarize(experiment, Path(paths[0])))
    else:
        raise ValueError(f"Unknown command: {command}")
