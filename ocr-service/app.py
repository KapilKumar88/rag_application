import io
import os
from functools import lru_cache
from typing import Optional

import numpy as np
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from paddleocr import PaddleOCR
from PIL import Image, UnidentifiedImageError
from pydantic import BaseModel, Field


class BoundingBox(BaseModel):
    left: float
    top: float
    width: float
    height: float


class OcrBlock(BaseModel):
    text: str
    confidence: float = Field(ge=0, le=1)
    pageNumber: Optional[int] = Field(default=None)
    boundingBox: Optional[BoundingBox] = Field(default=None)


class OcrResponse(BaseModel):
    text: str
    confidence: Optional[float] = Field(default=None, ge=0, le=1)
    blocks: list[OcrBlock]


app = FastAPI(title="Local Paddle OCR Service")


@lru_cache(maxsize=1)
def get_ocr_engine() -> PaddleOCR:
    lang = os.getenv("OCR_LANG", "en")
    use_angle_cls = os.getenv("OCR_USE_ANGLE_CLS", "true").lower() == "true"

    return PaddleOCR(
        use_angle_cls=use_angle_cls,
        lang=lang,
        show_log=False,
    )


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/ocr", response_model=OcrResponse)
async def extract_ocr(
    file: UploadFile = File(...),
    mimeType: str = Form("application/octet-stream"),
    source: str = Form("image"),
    pageNumber: Optional[int] = Form(default=None),
) -> OcrResponse:
    del mimeType, source

    image = await read_image(file)
    result = get_ocr_engine().ocr(np.array(image), cls=True)
    blocks = normalize_result(result, pageNumber)
    text = "\n".join(block.text for block in blocks if block.text.strip())
    confidence = calculate_average_confidence(blocks)

    return OcrResponse(text=text, confidence=confidence, blocks=blocks)


async def read_image(file: UploadFile) -> Image.Image:
    contents = await file.read()

    if not contents:
        raise HTTPException(status_code=422, detail="Image file is empty")

    try:
        return Image.open(io.BytesIO(contents)).convert("RGB")
    except UnidentifiedImageError as error:
        raise HTTPException(
            status_code=422,
            detail="File is not a supported image",
        ) from error


def normalize_result(result: list, page_number: Optional[int]) -> list[OcrBlock]:
    if not result:
        return []

    lines = result[0] if len(result) == 1 and isinstance(result[0], list) else result
    blocks: list[OcrBlock] = []

    for line in lines:
        parsed_line = parse_line(line, page_number)

        if parsed_line is not None:
            blocks.append(parsed_line)

    return blocks


def parse_line(line: object, page_number: Optional[int]) -> Optional[OcrBlock]:
    if not isinstance(line, list) or len(line) < 2:
        return None

    points = line[0]
    text_score = line[1]

    if not isinstance(text_score, tuple) or len(text_score) < 2:
        return None

    text = str(text_score[0]).strip()
    confidence = float(text_score[1])

    if not text:
        return None

    return OcrBlock(
        text=text,
        confidence=max(0, min(1, confidence)),
        pageNumber=page_number,
        boundingBox=create_bounding_box(points),
    )


def create_bounding_box(points: object) -> Optional[BoundingBox]:
    if not isinstance(points, list) or not points:
        return None

    try:
        xs = [float(point[0]) for point in points]
        ys = [float(point[1]) for point in points]
    except (TypeError, ValueError, IndexError):
        return None

    left = min(xs)
    top = min(ys)

    return BoundingBox(
        left=left,
        top=top,
        width=max(xs) - left,
        height=max(ys) - top,
    )


def calculate_average_confidence(blocks: list[OcrBlock]) -> Optional[float]:
    if not blocks:
        return None

    return sum(block.confidence for block in blocks) / len(blocks)
