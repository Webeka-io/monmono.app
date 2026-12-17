"""Private, resumable ElevenLabs v4 takes. One ledger per authorised collection."""

import threading, concurrent.futures, os, json, base64, hashlib, time, fcntl, sys, urllib.request as http, urllib.error, subprocess
from pathlib import Path

os.umask(0o077)
voice = "2obo5BDZJao0uNveDo1G"
model = "eleven_v4"


def payload(text):
    return dict(text=text, model_id=model, language_code="fr")


def key(text):
    return hashlib.sha256(
        (voice + "mp3_44100_128" + json.dumps(payload(text), sort_keys=True)).encode()
    ).hexdigest()


def api(path, body=None):
    req = http.Request(
        "https://api.elevenlabs.io/" + path,
        headers={
            "xi-api-key": os.environ["ELEVENLABS_API_KEY"],
            "Content-Type": "application/json",
        },
        data=None if body is None else json.dumps(body).encode(),
    )
    try:
        with http.urlopen(req, timeout=100) as r:
            return json.load(r), r.headers
    except urllib.error.HTTPError as ex:
        print(ex.code, ex.read()[:300], flush=True)
        raise


def save(p, obj):
    t = p.with_suffix(".tmp")
    t.write_text(json.dumps(obj, ensure_ascii=False))
    t.replace(p)


def run():
    folder = Path(os.environ["PACO_TAKES"]).resolve()
    assert not folder.is_relative_to(Path.cwd()) and folder != Path("/")
    folder.mkdir(exist_ok=True, parents=True, mode=0o700)
    lock = open(folder / "lock", "a")
    fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    plan = json.loads((Path(os.environ["PACO_APP_DIR"]) / "plan.json").read_text())
    jobs = [
        (s["id"] + "-" + p, s[p])
        for e in plan["episodes"]
        for s in e["steps"]
        for p in ["question", "correction"]
    ]
    assert len(jobs) == 504 and sum(len(t) for _, t in jobs) == 59242
    cap = int(os.environ.get("PACO_AUTHORIZED_INCLUDED_CREDITS", "0"))
    assert 0 < cap <= 60000
    v = next(
        x
        for x in api("v2/voices?search=Mon%20Mono")[0]["voices"]
        if x["voice_id"] == voice
    )
    assert v["is_owner"] and v["sharing"] is None and v["name"] == "Mon Mono - Paco"
    m = next(x for x in api("v1/models")[0] if x["model_id"] == model)
    assert (
        m["can_do_text_to_speech"]
        and m["model_rates"]["character_cost_multiplier"] == 1
        and m["token_cost_factor"] == 1
    )

    def balance():
        b = api("v1/user/subscription")[0]
        assert (
            b["status"] == "active"
            and b["max_credit_limit_extension"]
            == b["max_character_limit_extension"]
            == 0
            and not b["allowed_to_extend_character_limit"]
            and float(b["current_overage"]["amount"]) == 0
        )
        return b["character_count"], b["character_limit"]

    ledger = folder / "ledger.json"
    db = json.loads(ledger.read_text()) if ledger.exists() else {}
    assert all(
        r.get("status") == "settled" for r in db.values()
    ), "Reconcile pending requests first"
    count, limit = balance()
    mutex = threading.Lock()
    stop = threading.Event()

    def job(task):
        nonlocal count, limit
        i, (name, text) = task
        if stop.is_set():
            return
        k = key(text)
        path = folder / (k + ".json")
        if k in db:
            assert hashlib.sha256(path.read_bytes()).hexdigest() == db[k]["hash"]
            return
        with mutex:
            if i % 24 == 0:
                count, limit = balance()
                count += sum(
                    r["credits"] for r in db.values() if r["status"] == "reserved"
                )
            spent = sum(r["credits"] for r in db.values())
            if spent + len(text) > cap or count + len(text) > limit:
                raise ValueError("Plafond atteint")
            db[k] = r = dict(
                name=name,
                status="reserved",
                credits=len(text),
                before=count,
                utc=time.time(),
            )
            save(ledger, db)
            count += len(text)
        take, h = api(
            "v1/text-to-speech/"
            + voice
            + "/with-timestamps?output_format=mp3_44100_128",
            payload(text),
        )
        save(path, take)
        with mutex:
            r.update(
                request=h.get("request-id"),
                hash=hashlib.sha256(path.read_bytes()).hexdigest(),
            )
            save(ledger, db)
        cost = int(h["character-cost"]) if h.get("character-cost") else 0
        assert 0 < cost <= len(text), (cost, len(text))
        assert "".join(take["alignment"]["characters"]) == text
        assert len(base64.b64decode(take["audio_base64"])) > 2000
        with mutex:
            r.update(credits=cost, status="settled")
            save(ledger, db)
            count += cost - len(text)
        print(i + 1, name, cost, spent + cost, flush=True)

    def guarded(task):
        try:
            job(task)
        except Exception:
            stop.set()
            raise

    with concurrent.futures.ThreadPoolExecutor(3) as pool:
        list(pool.map(guarded, enumerate(jobs[: int(sys.argv[1])])))
    print("Balance", balance(), sum(x["credits"] for x in db.values()))


if __name__ == "__main__":
    run()
