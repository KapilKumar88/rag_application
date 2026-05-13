# Local OCR Service

Local PaddleOCR HTTP service used by the NestJS document parser.

## Setup

```bash
cd ocr-service
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app:app --host 127.0.0.1 --port 8010
```

After setup, the service can also be started from the backend package:

```bash
cd server
npm run ocr:start
```

The first request may download PaddleOCR model files.

If Paddle fails with `ModuleNotFoundError: No module named 'setuptools'`, run:

```bash
pip install setuptools==75.8.0
```

## API

```http
POST /ocr
Content-Type: multipart/form-data
```

Fields:

- `file`: image file bytes
- `mimeType`: image MIME type
- `source`: parser source, such as `image` or `pdf_embedded_image`
- `pageNumber`: optional PDF page number

Response:

```json
{
  "text": "extracted text",
  "confidence": 0.91,
  "blocks": []
}
```

## Environment

- `OCR_LANG=en`
- `OCR_USE_ANGLE_CLS=true`
