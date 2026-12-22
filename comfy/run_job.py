"""Runs a studio AI job through ComfyUI and zips what it made, with a manifest.

Used inside the Colab notebook that `studio ai-job` writes. Standard library only, so it runs anywhere ComfyUI does.
  python run_job.py job.json result.zip --comfy /content/ComfyUI        starts ComfyUI itself
  python run_job.py job.json result.zip --url URL --outputs DIR         uses one that is already running
"""

import argparse
import json
import os
import subprocess
import sys
import time
import urllib.request
import zipfile


def call(url, data=None):
    body = json.dumps(data).encode() if data is not None else None
    request = urllib.request.Request(url, data=body, headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(request, timeout=60) as reply:
        return json.load(reply)


def wait_until_up(url, server):
    for _ in range(300):
        if server and server.poll() is not None:
            raise RuntimeError("ComfyUI stopped while starting. Its last lines are in comfyui.log")
        try:
            return call(url + "/system_stats")
        except OSError:
            time.sleep(2)
    raise RuntimeError("ComfyUI did not start within 10 minutes")


def generate(url, outputs, item, server):
    reply = call(url + "/prompt", {"prompt": item["workflow"]})
    if reply.get("node_errors"):
        raise RuntimeError("ComfyUI refused the workflow: " + json.dumps(reply["node_errors"])[:800])
    prompt_id = reply["prompt_id"]
    while True:
        if server and server.poll() is not None:
            raise RuntimeError("ComfyUI stopped, usually because memory ran out. Its last lines are in comfyui.log")
        history = call(f"{url}/history/{prompt_id}")
        if prompt_id in history:
            break
        time.sleep(3)
    entry = history[prompt_id]
    status = entry.get("status", {})
    if status.get("status_str") != "success":
        said = [m[1].get("exception_message", "") for m in status.get("messages", []) if m[0] == "execution_error"]
        raise RuntimeError("generation failed: " + ("; ".join(said) or "no reason given")[:800])
    return sorted(
        os.path.join(outputs, image.get("subfolder", ""), image["filename"])
        for node in entry.get("outputs", {}).values()
        for image in node.get("images", [])
        if image.get("type") == "output"
    )


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("job")
    parser.add_argument("result")
    parser.add_argument("--comfy", help="ComfyUI folder: start it from there")
    parser.add_argument("--url", default="http://127.0.0.1:8188")
    parser.add_argument("--outputs", help="ComfyUI's output folder, when it is already running")
    args = parser.parse_args()
    with open(args.job, encoding="utf8") as f:
        job = json.load(f)

    server = None
    outputs = args.outputs
    if args.comfy:
        log = open("comfyui.log", "w")
        # Partner nodes call paid online models; they stay off.
        server = subprocess.Popen([sys.executable, "main.py", "--disable-partner-nodes", "--listen", "127.0.0.1", "--port", "8188"], cwd=args.comfy, stdout=log, stderr=subprocess.STDOUT)
        outputs = os.path.join(args.comfy, "output")
    made = []
    try:
        wait_until_up(args.url, server)
        # PNG is already compressed: storing is as small and much quicker.
        with zipfile.ZipFile(args.result, "w", zipfile.ZIP_STORED) as z:
            for n, item in enumerate(job["items"], 1):
                print(f"[{n}/{len(job['items'])}] {item['kind']} {item['name']} ...", flush=True)
                begun = time.time()
                record = {key: item[key] for key in ("name", "kind", "prompt", "seed")}
                try:
                    files = generate(args.url, outputs, item, server)
                    if not files:
                        raise RuntimeError("nothing was saved")
                    record["files"] = []
                    for i, file in enumerate(files):
                        z.write(file, f"{item['name']}/{i:05d}.png")
                        record["files"].append(f"{item['name']}/{i:05d}.png")
                except Exception as e:  # one failure should not lose the others
                    record["error"] = str(e)
                    if server and server.poll() is not None:
                        made.append(record)
                        break
                record["seconds"] = round(time.time() - begun)
                print(f"      {'FAILED: ' + record['error'] if 'error' in record else 'done'} ({record['seconds']}s)", flush=True)
                made.append(record)
            z.writestr("manifest.json", json.dumps({"job": job["id"], "items": made}, indent=2))
    finally:
        if server:
            server.terminate()
    failed = [r["name"] for r in made if "error" in r]
    print(f"{len(made) - len(failed)} made, {len(failed)} failed{': ' + ', '.join(failed) if failed else ''}. Result: {args.result}")


if __name__ == "__main__":
    main()
