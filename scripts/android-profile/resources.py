"""Sample the Gradle process tree (including the daemon) on Linux."""

import ctypes
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import time


def process_tree(root):
    processes = {}
    for directory in Path("/proc").iterdir():
        if not directory.name.isdigit():
            continue
        try:
            stat = (directory / "stat").read_text().rsplit(")", 1)[1].split()
        except (FileNotFoundError, ProcessLookupError, PermissionError):
            continue
        processes[int(directory.name)] = (
            int(stat[1]), sum(map(int, stat[11:15])), int(stat[21])
        )
    tree = {root}
    while True:
        children = {
            pid for pid, (parent, _, _) in processes.items() if parent in tree
        } - tree
        if not children:
            break
        tree.update(children)
    tree.remove(root)
    ticks = sum(processes[pid][1] for pid in tree)
    rss_pages = sum(processes[pid][2] for pid in tree)
    return ticks, rss_pages * os.sysconf("SC_PAGE_SIZE")


def disk_counters(device):
    for line in Path("/proc/diskstats").read_text().splitlines():
        fields = line.split()
        if ":".join(fields[:2]) == device:
            return int(fields[5]) * 512, int(fields[9]) * 512
    raise RuntimeError(f"Missing /proc/diskstats row for {device}")


def main():
    profile = Path(os.environ["PROFILE_DIR"])
    disk = subprocess.check_output(
        ["findmnt", "-n", "-o", "MAJ:MIN", "--target", str(profile)], text=True
    ).strip()
    initial_read, initial_write = disk_counters(disk)
    # Adopt detached Gradle daemons as soon as their launcher exits.
    if ctypes.CDLL(None, use_errno=True).prctl(36, 1, 0, 0, 0) != 0:
        raise OSError(ctypes.get_errno(), "PR_SET_CHILD_SUBREAPER")
    peak_rss = cpu_ticks = 0
    minimum_free = shutil.disk_usage(profile).free
    start = time.monotonic()
    process = subprocess.Popen(sys.argv[1:])
    while True:
        ticks, rss = process_tree(os.getpid())
        cpu_ticks = max(cpu_ticks, ticks)
        peak_rss = max(peak_rss, rss)
        minimum_free = min(minimum_free, shutil.disk_usage(profile).free)
        if process.poll() is not None:
            break
        time.sleep(0.25)
    elapsed = time.monotonic() - start
    final_read, final_write = disk_counters(disk)
    cpu_seconds = cpu_ticks / os.sysconf("SC_CLK_TCK")
    (profile / "resources.json").write_text(json.dumps({
        "peak_tree_rss_bytes": peak_rss,
        "runner_memory_bytes": os.sysconf("SC_PHYS_PAGES") * os.sysconf("SC_PAGE_SIZE"),
        "sampled_tree_cpu_seconds": round(cpu_seconds, 2),
        "mean_tree_cpu_cores": round(cpu_seconds / elapsed, 2),
        "runner_disk_read_bytes": final_read - initial_read,
        "runner_disk_write_bytes": final_write - initial_write,
        "minimum_free_bytes": minimum_free,
        "runner_disk_device": disk,
    }, indent=2) + "\n")
    return process.returncode


if __name__ == "__main__":
    sys.exit(main())
