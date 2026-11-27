"""Read a single PDF file part from a multipart/form-data request, entirely in memory.

Starlette's form parser spools file parts larger than 1 MB to a temporary file on disk, so
``UploadFile`` / ``request.form()`` are deliberately not used. The body is streamed with a byte
cap and fed to python-multipart with callbacks that write into a ``bytearray``.
"""

from __future__ import annotations

from dataclasses import dataclass, field

from python_multipart import MultipartParser
from python_multipart.multipart import parse_options_header
from starlette.requests import Request

FILE_FIELD = "file"


class UploadError(Exception):
    def __init__(self, status: int, code: str, message: str) -> None:
        super().__init__(message)
        self.status = status
        self.code = code
        self.message = message


def too_large() -> UploadError:
    return UploadError(413, "file_too_large", "The file is larger than the 5 MB limit.")


@dataclass
class _PartState:
    headers: dict[bytes, bytes] = field(default_factory=dict)
    header_field: bytearray = field(default_factory=bytearray)
    header_value: bytearray = field(default_factory=bytearray)
    is_target: bool = False
    is_file: bool = False
    data: bytearray = field(default_factory=bytearray)


async def read_pdf_part(request: Request, max_file_bytes: int, overhead: int) -> bytes:
    content_type = request.headers.get("content-type", "")
    ctype, params = parse_options_header(content_type)
    if ctype != b"multipart/form-data":
        raise UploadError(415, "unsupported_media_type", "Send the file as multipart/form-data.")
    boundary = params.get(b"boundary")
    if not boundary:
        raise UploadError(400, "bad_request", "Malformed multipart request.")

    max_body = max_file_bytes + overhead
    declared = request.headers.get("content-length")
    if declared is not None:
        try:
            if int(declared) > max_body:
                raise too_large()
        except ValueError:
            raise UploadError(400, "bad_request", "Malformed request.") from None

    state = _PartState()
    found: list[bytes] = []
    file_parts = 0
    errors: list[UploadError] = []

    def on_part_begin() -> None:
        nonlocal state
        state = _PartState()

    def on_header_field(data: bytes, start: int, end: int) -> None:
        state.header_field += data[start:end]

    def on_header_value(data: bytes, start: int, end: int) -> None:
        state.header_value += data[start:end]

    def on_header_end() -> None:
        state.headers[bytes(state.header_field).lower()] = bytes(state.header_value)
        state.header_field.clear()
        state.header_value.clear()

    def on_headers_finished() -> None:
        nonlocal file_parts
        disp, opts = parse_options_header(state.headers.get(b"content-disposition", b""))
        state.is_file = b"filename" in opts  # the filename itself is never read or logged
        state.is_target = disp == b"form-data" and opts.get(b"name") == FILE_FIELD.encode()
        if state.is_file:
            file_parts += 1

    def on_part_data(data: bytes, start: int, end: int) -> None:
        if not state.is_target:
            return  # other fields are discarded, not buffered
        state.data += data[start:end]
        if len(state.data) > max_file_bytes:
            errors.append(too_large())

    def on_part_end() -> None:
        if state.is_target:
            found.append(bytes(state.data))
        state.data = bytearray()

    parser = MultipartParser(
        boundary,
        {
            "on_part_begin": on_part_begin,
            "on_part_data": on_part_data,
            "on_part_end": on_part_end,
            "on_header_field": on_header_field,
            "on_header_value": on_header_value,
            "on_header_end": on_header_end,
            "on_headers_finished": on_headers_finished,
        },
    )

    received = 0
    try:
        async for chunk in request.stream():
            received += len(chunk)
            if received > max_body:
                raise too_large()
            parser.write(chunk)
            if errors:
                raise errors[0]
        parser.finalize()
    except UploadError:
        raise
    except Exception:
        raise UploadError(400, "bad_request", "Malformed multipart request.") from None

    if file_parts > 1 or len(found) > 1:
        raise UploadError(400, "too_many_files", "Send exactly one file in the 'file' field.")
    if not found:
        raise UploadError(400, "missing_file", "No file was sent in the 'file' field.")
    if not found[0]:
        raise UploadError(400, "empty_file", "The uploaded file is empty.")
    return found[0]
