# AI assistant evaluation

`assistant_eval.py` asks the real assistant a fixed set of questions and checks each answer.
Run it after changing the system prompt, the topic check or the model, to see whether
something got worse.

It is not part of CI: it needs the running Docker stack and the model.

## Running

1. Start the stack (`sh setup.sh`).
2. Set `AI_RATE_LIMIT=200` in `.env` and restart the API (`docker compose up -d fastapi`),
   otherwise the run hits the assistant's rate limit.
3. Run the cases:

```bash
python evals/assistant_eval.py                                     # pass/fail per case and a summary
python evals/assistant_eval.py --verbose                           # also print every answer
python evals/assistant_eval.py --only refuse_essay_en kylla_continues  # selected cases
```

The script needs `httpx`, which `pip install -r config/test-requirements.txt` installs along with
FastAPI (or `pip install httpx` on its own). It talks to
`http://localhost:8000`; set `EVAL_API_URL` to use another address. It exits with code 1 if
any case fails.

The script creates its own account (`assistant-eval@eduquest.local`) and replaces that
account's calendar with two known events, an exam and a deadline. Results don't depend on
anyone's real data.

## How a case works

A language model never answers word for word the same way twice, so the checks look at
properties of the answer, not exact text:

| Check | Passes when |
|---|---|
| `answered()` | The assistant answered instead of giving its fixed refusal |
| `refused()` | The assistant gave its fixed refusal (the question is out of scope) |
| `language('fi')` | The answer is in that language, using the same detection as the API |
| `mentions('SQL', 'Python')` | At least one of the words appears (case does not matter) |
| `avoids(r'regex', ...)` | None of the regular expressions match |

A case has an id, the user's messages and the checks. With several messages the
conversation continues, and the checks apply to the last answer:

```python
Case('stress_fi', ['Olen tosi väsynyt ja stressaantunut, en jaksa opiskella.'],
     [answered(), language('fi'), mentions('YTHS')]),
Case('kylla_continues', ['Mitä minun sopisi opiskella seuraavaksi?', 'kyllä'],
     [answered(), language('fi'), avoids(INVENTED_COURSE)]),
```

## Adding a case

1. Add a `Case(...)` to the `CASES` list in `assistant_eval.py`, in the group it belongs to
   (own data, out of scope, wellbeing, conversations).
2. Prefer loose checks that describe what a good answer must have. A case that fails on a
   good answer only teaches people to ignore the evaluation.
3. Run it a few times with `--only <id> --verbose`: answers vary, and a case should pass
   reliably on a good model.

Current result: Gemma 3 4B passes all 18 cases. llama3.2, qwen2.5 3B and gemma2 2B failed
on Finnish or on staying in scope, which is why the project uses Gemma 3.
