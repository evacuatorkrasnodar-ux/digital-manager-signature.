# Scanner benchmark — 2026-12-24

Five synthetic Russian/English document images (same 540-character text, no personal documents).
Measured normalized character error rate (whitespace collapsed, case-insensitive, Levenshtein distance / reference length).
The prior raw Tesseract baseline uses the repository's exact rus+eng traineddata and PSM 3.
PaddleOCR PP-OCRv5 mobile detector + East Slavic recognizer tested locally in RapidOCR 3.10.0 / ONNX Runtime CPU.
The new SEYVEO browser pipeline uses the actual repository Tesseract WASM worker and those same traineddata,
with automatic geometry correction, measured illumination, and adaptive retry.

| Synthetic case | Raw Tesseract CER | PaddleOCR CER | New SEYVEO browser CER |
|---|---:|---:|---:|
| Clean text | 0.00% | 0.93% | 0.00% |
| Uneven shadow | 65.93% | 1.11% | 0.00% |
| Mild optical blur | 0.19% | 1.11% | 1.48% |
| Curved text baselines | 0.00% | 10.74% | 0.00% |
| 4° tilt | 76.67% | 1.30% | 0.00% |

These are intentionally small controlled tests, not a population-wide accuracy claim.
PaddleOCR was faster after model warmup on this CPU for the difficult cases, but did not consistently
improve accuracy (especially mixed English/Cyrillic and the curved case), so keep the proven local
browser engine for now. Real mobile camera images, handwritten text, dense tables and strong 3D
book curvature require additional evaluation. The new non-generative document correction only
applies a conservative text-line curvature estimate when neighbouring strips agree. It preserves
the source, and does not invent letters. Searchable PDF exports real OCR data; table cells are not
yet reconstructed as editable spreadsheet cells.

A separate five-row three-column Russian price-list fixture initially lost three single-digit cells with PSM 3. The adaptive table-specific PSM 6 retry recovered all cells; repeated column coordinates produced tab-separated rows. Missing cells remain empty, not shifted. This is conservative table text recovery, not an Excel conversion.
