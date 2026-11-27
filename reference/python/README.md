# resume-lens backend

Python 3.12 package `resume_lens`: rule-based PDF resume parser and FastAPI service.
See the repository root README for usage.

```
src/resume_lens/
  parsing/   extract.py (PDF -> document model, reading order, layout signals)
             sections.py (heading detection, section splitting)
             fields.py (name, contact, links, skills, education, experience, projects)
             models.py (pydantic ParsedResume schema)
             pipeline.py (bytes -> ParsedResume)
  api/       FastAPI app: GET /health, POST /parse
```
