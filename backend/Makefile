# Plain uv commands; see the root README.
.PHONY: sync test lint fmt dev

sync:
	uv sync

test:
	uv run pytest -q

lint:
	uv run ruff check

fmt:
	uv run ruff check --fix

dev:
	uv run uvicorn resume_lens.api.app:app --host 127.0.0.1 --port 8000 --reload --no-access-log
