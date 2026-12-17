"""Identify existing aligned private takes. New synthesis belongs to Gateway."""
import hashlib
import json

voice = "2obo5BDZJao0uNveDo1G"
model = "eleven_v4"


def payload(text):
    return dict(text=text, model_id=model, language_code="fr")


def key(text):
    return hashlib.sha256(
        (voice + "mp3_44100_128" + json.dumps(payload(text), sort_keys=True)).encode()
    ).hexdigest()
