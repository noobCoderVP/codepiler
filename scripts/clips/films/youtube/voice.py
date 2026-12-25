"""Makes the YouTube film's voice lines with Kokoro, on this computer.

Usage: python voice.py <kokoro model> <voices file> <output folder>
Prints each line's length, which build.mjs reads from the files.
"""

import sys

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

LINES = {
    "v1": "Your AI agent isn't slow. It's lost.",
    "v2": "Ask it one question, and it starts digging. Search. Open a file. Open another.",
    "v3": "And every step, it re-reads everything so far. Eighty thousand tokens. For one question.",
    "v4": "And you never chose what it read.",
    "v5": "So stop making it search. This is Code Piler.",
    "v6": "Sort your project by size, and look at this. One file is fifteen percent of everything. One click... gone.",
    "v7": "Now pick the file your question is about. Add what it imports, and what uses it. Five files, instead of a hundred and sixty nine.",
    "v8": "Type your question, copy, and paste it into any AI. We tested it. Same answer... with six times fewer tokens.",
    "v9": "Now, ask for something bigger. An architecture diagram.",
    "v14": "Code Piler merges your whole codebase into one file. Your AI reads that file, and draws the diagram.",
    "v13": "On its own, the AI agent read three and a half million tokens. With Code Piler's file? Just over three hundred thousand. Almost eleven times fewer.",
    "v10": "Your whole codebase, on one page. Click a part, and see what it touches.",
    "v12": "Follow a flow, step by step.",
    "v15": "And know what to read first.",
    "v11": "It's free, and open source. It runs in your browser, so it never uploads your code.",
    "v16": "Try it, at code piler dot in. Or from your terminal, with N P X code piler.",
}

model, voices, out = sys.argv[1:4]
kokoro = Kokoro(model, voices)
for name, text in LINES.items():
    samples, rate = kokoro.create(text, voice="am_fenrir", speed=1.08)
    samples = np.asarray(samples, dtype=np.float32).flatten()
    sf.write(f"{out}/{name}.wav", samples, rate)
    print(name, round(len(samples) / rate, 2))
