"""Offline dialogue rehearsal. Run python scripts/rehearse_call.py from the repo root.

Try: Who are you? / I keep putting off my essay / Put Professor Later on /
I already started / Bean, come back / Bye. No API, audio or saved caller data.
"""

import sys

BEAN = "Officer Bean"
LATER = "Professor Later"


def rehearse(lines):
    speaker = BEAN
    goal = ""
    started = False
    yield BEAN, "Habit Police. Officer Bean, AI detective. What's getting in your way?"
    for line in lines:
        words = " ".join(line.lower().split()).strip(" .!?")
        if not words:
            continue
        if words in {"bye", "goodbye", "hang up", "stop", "quit"}:
            yield speaker, "I'll handle the paperwork. Goodbye."
            return
        if "bean" in words or "come back" in words:
            speaker = BEAN
            if started:
                reply = "Later has an alibi. Where did you get stuck?"
            elif goal:
                reply = f'You said, "{goal}" What would count as a tiny start?'
            else:
                reply = "I'm back. What's the case?"
        elif "professor later" in words or words == "put him on":
            speaker = LATER
            reply = "Professor Later speaking. Shall we schedule a time to discuss starting?"
        elif "already started" in words:
            started = True
            reply = (
                "Then I'm innocent. I demand an apology. Tomorrow."
                if speaker == LATER
                else "Then we can clear Later. Where did you get stuck?"
            )
        elif speaker == LATER:
            reply = "Before we begin, have you considered making a list of better lists?"
        elif "who are you" in words:
            reply = "They ordered an artificial human being. Somebody typed bean. I run HQ now."
        else:
            goal = line.strip()
            started = False
            reply = "Want Professor Later on the line? He's been holding since Tuesday."
        yield speaker, reply


if __name__ == "__main__":
    print("Scripted text rehearsal | Type bye to end")
    for name, text in rehearse(sys.stdin):
        print(f"{name}: {text}", flush=True)
