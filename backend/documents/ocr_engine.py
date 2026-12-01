"""Local OCR adapter and conservative extraction of quantitative result rows."""

from collections import defaultdict
from hashlib import sha256
from io import BytesIO
import re
from typing import Any

from PIL import Image
import pypdfium2 as pdfium
import pytesseract
from pytesseract import Output


RESULT_ROW = re.compile(
    r"^(?P<analyte>[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ0-9 ()/_.-]{1,79}?)\s+"
    r"(?P<value>-?\d+(?:[.,]\d+)?)\s+"
    r"(?P<unit>[A-Za-zÀ-ÿµμ%]+(?:/[A-Za-zÀ-ÿµμ%]+)*)"
    r"(?:\s+(?P<reference>.+))?$"
)


def extract_quantitative_results(lines: list[dict[str, Any]]) -> list[dict[str, Any]]:
    results = []
    for line in lines:
        normalized = " ".join(str(line["text"]).split())
        match = RESULT_ROW.fullmatch(normalized)
        if not match:
            continue
        analyte = match.group("analyte").strip(" .:-")
        if not analyte:
            continue
        field_id = sha256(f"{line['page']}:{line['line']}".encode()).hexdigest()[:24]
        results.append({
            "field_id": field_id,
            "analyte": analyte,
            "value": match.group("value").replace(",", "."),
            "unit": match.group("unit"),
            "collected_on": None,
            "reference_range": match.group("reference"),
            "confidence": max(0.0, min(1.0, float(line["confidence"]) / 100)),
            "reviewed": False,
            "original_value": match.group("value").replace(",", "."),
        })
    return results


class TesseractOCREngine:
    def __init__(self, *, languages: str = "por+eng"):
        self.languages = languages

    def extract(self, content: bytes, media_type: str) -> dict[str, Any]:
        images = self._images(content, media_type)
        lines: list[dict[str, Any]] = []
        text_pages = []
        for page_number, image in enumerate(images, start=1):
            data = pytesseract.image_to_data(
                image,
                lang=self.languages,
                config="--psm 6",
                output_type=Output.DICT,
            )
            grouped: dict[tuple, list[tuple[str, float]]] = defaultdict(list)
            for index, raw_text in enumerate(data["text"]):
                word = raw_text.strip()
                try:
                    confidence = float(data["conf"][index])
                except (TypeError, ValueError):
                    continue
                if word and confidence >= 0:
                    key = (
                        data["block_num"][index], data["par_num"][index],
                        data["line_num"][index],
                    )
                    grouped[key].append((word, confidence))
            for line_number, words in enumerate(grouped.values(), start=1):
                text = " ".join(word for word, _ in words)
                confidence = sum(score for _, score in words) / len(words)
                lines.append({
                    "text": text,
                    "confidence": confidence,
                    "page": page_number,
                    "line": line_number,
                })
                text_pages.append(text)
            image.close()
        return {
            "text": "\n".join(text_pages),
            "results": extract_quantitative_results(lines),
        }

    @staticmethod
    def _images(content: bytes, media_type: str):
        if media_type == "application/pdf":
            document = pdfium.PdfDocument(content)
            try:
                for page_index in range(len(document)):
                    page = document[page_index]
                    bitmap = page.render(scale=300 / 72)
                    image = bitmap.to_pil()
                    yield image.convert("RGB")
                    page.close()
            finally:
                document.close()
            return
        if media_type in {"image/jpeg", "image/png"}:
            image = Image.open(BytesIO(content))
            try:
                yield image.convert("RGB")
            finally:
                image.close()
            return
        raise ValueError("unsupported_media_type")
