// Barcode scanning. iOS Safari has no BarcodeDetector, so ZXing is loaded on demand.
let zx;
async function lib() {
  if (!zx) zx = await import('../vendor/zxing.js');
  return zx;
}

// start(videoEl, onCode) -> stop()
export async function startScan(video, onCode) {
  const { BrowserMultiFormatReader, DecodeHintType, BarcodeFormat } = await lib();
  const hints = new Map();
  hints.set(DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E, BarcodeFormat.CODE_128]);
  const reader = new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 120 });
  let done = false;
  let controls = null;
  controls = await reader.decodeFromConstraints(
    { audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } },
    video,
    (result) => {
      if (result && !done) {
        done = true;
        controls?.stop();
        onCode(result.getText());
      }
    },
  );
  return () => { done = true; controls.stop(); };
}
