"""
Parses every logs/transcript_*.txt file (real output from local test/sandbox runs
of agent.py) into dashboard/data/matches.json for the static dashboard to read.

No network calls, no fabricated data — every field here is read directly out of
the plaintext transcript files already committed in logs/.

Run: python3 dashboard/build_data.py
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LOGS_DIR = ROOT / "logs"
OUT_PATH = Path(__file__).resolve().parent / "data" / "matches.json"

TS = r"(\d{2}:\d{2}:\d{2})"
FENCE_DASH = "-" * 60
FENCE_EQ = "=" * 60

RE_MATCH_STATE = re.compile(
    rf"^{TS}  MATCH STATE — topic: (.*) \| stance: (\w+) \| turn: (\S+) \| remaining: (\d+)s$"
)
RE_SERVER_ERROR = re.compile(rf"^{TS}  SERVER ERROR: (.*)$")
RE_TS_ONLY = re.compile(rf"^{TS}  $")
RE_US_HEADER = re.compile(r"^\[US — (\w+)\] \((\d+) chars, ([\d.]+)s, phase=(\w+)\):$")
RE_OPPONENT_HEADER = re.compile(r"^\[OPPONENT\] \((\d+) chars\):$")
RE_MATCH_FINISHED = re.compile(
    r"^MATCH FINISHED — API calls: (\d+) \| Input tokens: (\d+) \| "
    r"Output tokens: (\d+) \| Est\. cost: \$([\d.]+)$"
)


def hms_to_seconds(hms: str) -> int:
    h, m, s = (int(x) for x in hms.split(":"))
    return h * 3600 + m * 60 + s


def parse_transcript(path: Path) -> dict:
    lines = path.read_text(encoding="utf-8").splitlines()

    topic = None
    stance = None
    max_remaining = None
    turns = []
    errors = []
    usage = None
    first_ts = None
    last_ts = None
    turn_index = 0

    i = 0
    n = len(lines)
    while i < n:
        line = lines[i]

        m = RE_MATCH_STATE.match(line)
        if m:
            ts, t_topic, t_stance, _turn, remaining = m.groups()
            first_ts = first_ts or ts
            last_ts = ts
            if topic is None:
                topic = t_topic
                stance = t_stance
            remaining = int(remaining)
            if max_remaining is None or remaining > max_remaining:
                max_remaining = remaining
            i += 1
            continue

        m = RE_SERVER_ERROR.match(line)
        if m:
            ts, msg = m.groups()
            first_ts = first_ts or ts
            last_ts = ts
            errors.append({"timestamp": ts, "message": msg})
            i += 1
            continue

        m = RE_TS_ONLY.match(line)
        if m:
            ts = m.group(1)
            first_ts = first_ts or ts
            last_ts = ts
            nxt = lines[i + 1] if i + 1 < n else ""

            if nxt == FENCE_DASH:
                header = lines[i + 2] if i + 2 < n else ""
                hm = RE_US_HEADER.match(header)
                if hm:
                    mode, chars, resp_s, phase = hm.groups()
                    body_start = i + 3
                    j = body_start
                    while j < n and lines[j] != FENCE_DASH:
                        j += 1
                    text = "\n".join(lines[body_start:j]).strip()
                    turn_index += 1
                    turns.append({
                        "n": turn_index,
                        "speaker": "us",
                        "timestamp": ts,
                        "call_mode": mode.lower(),
                        "phase": phase,
                        "chars": int(chars),
                        "response_time_s": float(resp_s),
                        "text": text,
                    })
                    i = j + 1
                    continue

            if nxt == FENCE_EQ:
                header = lines[i + 2] if i + 2 < n else ""
                hm = RE_OPPONENT_HEADER.match(header)
                if hm:
                    chars = hm.group(1)
                    body_start = i + 3
                    j = body_start
                    while j < n and lines[j] != FENCE_EQ:
                        j += 1
                    text = "\n".join(lines[body_start:j]).strip()
                    turn_index += 1
                    turns.append({
                        "n": turn_index,
                        "speaker": "opponent",
                        "timestamp": ts,
                        "call_mode": None,
                        "phase": None,
                        "chars": int(chars),
                        "response_time_s": None,
                        "text": text,
                    })
                    i = j + 1
                    continue

            if nxt.startswith("MATCH FINISHED"):
                fm = RE_MATCH_FINISHED.match(nxt)
                if fm:
                    calls, in_tok, out_tok, cost = fm.groups()
                    usage = {
                        "api_calls": int(calls),
                        "input_tokens": int(in_tok),
                        "output_tokens": int(out_tok),
                        "est_cost_usd": float(cost),
                    }
                i += 2
                continue

            # Bare timestamp line we don't otherwise recognize (defensive fallback)
            i += 1
            continue

        # Unrecognized line — skip (defensive; keeps parser from ever crashing on
        # a format we haven't seen rather than silently dropping the rest of the file)
        i += 1

    us_turns = [t for t in turns if t["speaker"] == "us"]
    opp_turns = [t for t in turns if t["speaker"] == "opponent"]
    response_times = [t["response_time_s"] for t in us_turns if t["response_time_s"] is not None]

    elapsed_s = None
    if first_ts and last_ts:
        elapsed_s = max(0, hms_to_seconds(last_ts) - hms_to_seconds(first_ts))

    match_id = path.stem.replace("transcript_", "")
    date = f"{match_id[0:4]}-{match_id[4:6]}-{match_id[6:8]}" if len(match_id) >= 8 else None

    return {
        "id": match_id,
        "date": date,
        "start_time": first_ts,
        "topic": topic,
        "stance": stance,
        "match_duration_s": max_remaining,
        "elapsed_s": elapsed_s,
        "turn_count": len(turns),
        "us_turn_count": len(us_turns),
        "opponent_turn_count": len(opp_turns),
        "avg_response_time_s": (
            round(sum(response_times) / len(response_times), 2) if response_times else None
        ),
        "error_count": len(errors),
        "errors": errors,
        "usage": usage,
        "turns": turns,
    }


def main():
    files = sorted(LOGS_DIR.glob("transcript_*.txt"))
    matches = [parse_transcript(f) for f in files]
    matches.sort(key=lambda m: m["id"])

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps({"matches": matches}, indent=2), encoding="utf-8")

    print(f"Parsed {len(matches)} transcript files -> {OUT_PATH}")
    for m in matches:
        print(
            f"  {m['id']}: topic={m['topic']!r} turns={m['turn_count']} "
            f"(us={m['us_turn_count']}, opp={m['opponent_turn_count']}) "
            f"errors={m['error_count']} usage={'yes' if m['usage'] else 'no'}"
        )


if __name__ == "__main__":
    main()
