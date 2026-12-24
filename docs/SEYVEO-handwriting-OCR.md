# SEYVEO local handwriting OCR

The scanner first uses its existing Tesseract Russian/English print OCR. Uncertain pages or confidently recognised pages with measurable uncovered line-sized ink get a separate on-device OCR pass. An alternate cannot replace strong print unless it preserves the recognised token sequence and adds plausible detected text. No generated corrections, remote inference, or upload of document pixels. The worker only fetches pinned, same-origin public model assets; it may cache them locally.

## Third-party components

- Cyrillic recognition: [Metrika Labs PP-OCRv6 small Cyrillic ONNX](https://huggingface.co/metrika-labs/PP-OCRv6_small_rec_cyrillic_onnx/tree/38d4ce346f2308f392bda631ace4046ad977fb67), Apache-2.0. Based on PaddlePaddle PP-OCRv6; Cyrillic training by Metrika Labs. Supports Russian handwriting; difficult cursive may contain mistakes. The original 12,520,635-byte ONNX is split into three binary parts solely for transport; concatenation is byte-preserving. SHA-256 `2a65cb1e61be839195045783d6d85413374232cbaa7c9713a0c163c0ebf76e53`. Character dictionary extracted from its published inference.yml.
- Text detection: [PaddlePaddle PP-OCRv5 mobile detector ONNX](https://huggingface.co/PaddlePaddle/PP-OCRv5_mobile_det_onnx/tree/e6f4fa85f00e168c862bc462aebca69eef9b3d3d), Apache-2.0. SHA-256 `a431985659dc921974177a95adcfbb90fd9e51989a5e04d70d0b75f597b6e61d`.
- [ONNX Runtime Web 1.18.0](https://github.com/microsoft/onnxruntime/tree/v1.18.0), MIT, standard WASM-only distributable. WASM binaries shipped gzip-compressed, SIMD selected on supported browsers, single CPU thread. 
- [fflate 0.8.2](https://github.com/101arrowz/fflate/tree/v0.8.2), MIT, stock UMD distributable for decompression.

Licenses and upstream notices are in `docs/third-party-htr/`. The local server permits only explicitly named model/worker assets, not arbitrary binaries or outside paths. Changes require restarting the local server after Pull origin. The phone gateway forwards the same-origin resources.

The recognition result remains editable; low-confidence text is marked for review. In very complex pages the detector is bounded to prevent resource exhaustion; this is OCR, not a handwriting language model. Russian is the specifically supported handwriting language.
