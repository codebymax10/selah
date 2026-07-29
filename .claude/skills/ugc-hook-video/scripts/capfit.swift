// capfit.swift — compute a safe caption yFrac for a clip, by finding the face.
//
//   swift capfit.swift <video-or-image> [sampleCount]
//
// Prints a recommended yFrac for caption.swift, plus what it found.
//
// Why this exists: "put it at 0.60" is a rule of thumb that holds only while the
// framing does. A reclining pose, a tighter crop, or a low camera angle drops the
// face far enough that a fixed 0.60 lands on the chin. This measures instead.
//
// Placement logic — TARGET first, face as a safety floor.
//
// Measuring the three reference videos in this genre showed no consistent
// chin-to-caption gap (0.02, 0.05, 0.15). What they share is landing in a band
// around 0.53–0.69 absolute, regardless of where the face is. Driving placement
// FROM the chin therefore produces the wrong answer and varies pointlessly across
// a cast. So:
//
//   1. Aim for TARGET, calibrated to the references.
//   2. Detect faces across N sampled frames; take the LOWEST chin seen, so the
//      caption clears the face for the whole clip rather than just frame one.
//   3. Only push lower than TARGET if the face would otherwise be covered.
//   4. Clamp into TikTok's safe zone — above ~0.78 (username, caption, sound row)
//      and below ~0.15 (status bar, and text that high reads as a title card).
//   5. If the face runs so low there is no room beneath it, go ABOVE the face
//      instead and say so, because silently clamping would put text on the chin.
//
// Consistent placement across a cast is a feature: viewers stop noticing the
// caption and just read it.

import AVFoundation
import AppKit
import Vision

// TikTok's own UI occupies the bottom ~22% (caption, handle, sound) and the right
// rail. Text below this vanishes behind it on the real platform, which you cannot
// see when previewing the bare MP4.
let SAFE_BOTTOM = 0.78
let SAFE_TOP = 0.15
let TARGET = 0.68    // calibrated to reference C (0.69), the closest match to this genre's framing
let MIN_GAP = 0.06   // minimum clearance between the lowest chin and the caption centre

let args = CommandLine.arguments
guard args.count >= 2 else {
    FileHandle.standardError.write(Data("usage: capfit.swift <video-or-image> [samples]\n".utf8))
    exit(2)
}
let path = args[1]
let samples = args.count > 2 ? Int(args[2])! : 5

func faceChins(in cg: CGImage) -> [Double] {
    let req = VNDetectFaceRectanglesRequest()
    try? VNImageRequestHandler(cgImage: cg, options: [:]).perform([req])
    // Vision's origin is bottom-left; convert to "fraction from top".
    return (req.results ?? []).map { 1.0 - Double($0.boundingBox.minY) }
}

var chins: [Double] = []
var frames = 0

if path.lowercased().hasSuffix(".png") || path.lowercased().hasSuffix(".jpg") {
    if let img = NSImage(contentsOfFile: path),
       let cg = img.cgImage(forProposedRect: nil, context: nil, hints: nil) {
        chins += faceChins(in: cg); frames = 1
    }
} else {
    let asset = AVURLAsset(url: URL(fileURLWithPath: path))
    let gen = AVAssetImageGenerator(asset: asset)
    gen.appliesPreferredTrackTransform = true

    // The sync AVFoundation calls are deprecated; these thin semaphore wrappers use
    // the async replacements while keeping this file a straight-line script.
    func blocking<T>(_ op: @escaping () async throws -> T) -> T? {
        let sem = DispatchSemaphore(value: 0)
        var out: T?
        Task { out = try? await op(); sem.signal() }
        sem.wait()
        return out
    }

    let dur = CMTimeGetSeconds(blocking { try await asset.load(.duration) } ?? .zero)
    for i in 0..<samples {
        let t = CMTime(seconds: dur * (Double(i) + 0.5) / Double(samples), preferredTimescale: 600)
        if let cg = blocking({ try await gen.image(at: t).image }) {
            chins += faceChins(in: cg); frames += 1
        }
    }
}

guard let lowestChin = chins.max() else {
    print(String(format: "no face found — using target %.2f", TARGET))
    print(String(format: "YFRAC=%.2f", TARGET))
    exit(0)
}

let floor = lowestChin + MIN_GAP
var yFrac = TARGET
var note = "target band"

if floor > TARGET {
    // Face sits low enough that the target would cover it. Push down.
    yFrac = floor
    note = String(format: "pushed down to %.2f — face sits low, target would have covered it", floor)
}

if yFrac > SAFE_BOTTOM {
    // No room underneath. Going above beats clamping onto the face.
    let above = chins.min()! - MIN_GAP - 0.06
    if above > SAFE_TOP {
        yFrac = above
        note = "ABOVE the face — it sits too low for a caption beneath it"
    } else {
        yFrac = SAFE_BOTTOM
        note = "CLAMPED to the safe zone — face is low and there is no clean gap; reframe or reroll"
    }
}
yFrac = min(max(yFrac, SAFE_TOP), SAFE_BOTTOM)

print(String(format: "faces on %d/%d sampled frames, lowest chin at %.2f", chins.count, frames, lowestChin))
print("placement: \(note)")
print(String(format: "YFRAC=%.2f", yFrac))
