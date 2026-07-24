// caption.swift — render a TikTok-style caption to a transparent PNG for ffmpeg overlay.
//
//   swift caption.swift <out.png> <width> <height> <yFrac> <size> <plain|box> <line1> [line2...]
//
// Example:
//   swift caption.swift cap1.png 720 1280 0.62 34 plain "i couldn't say this out loud" "to anyone..."
//   swift caption.swift cap2.png 720 1280 0.57 30 box   "so i told Selah"
//
// yFrac is the vertical CENTER of the text block as a fraction of frame height.
// ~0.62 puts it over the chest, which is where this genre always sits it: the
// viewer reads the words and the expression at the same time.
//
// Styles:
//   plain — white with a soft drop shadow. Correct over dark/photographic footage.
//   box   — white on a translucent rounded plate, mirroring TikTok's background
//           text style. Use over light app UI, where plain white vanishes.
//
// NOTE: prefer captioning inside TikTok when possible — its Classic style is
// Proxima Nova, a commercial font not present on macOS. This script uses Avenir
// Next Demi Bold, the closest system substitute. Burn captions in only when a
// finished file is required (batch variants, paid ads, client deliverables).

import AppKit
import Foundation

let a = CommandLine.arguments
guard a.count >= 8 else {
    FileHandle.standardError.write(Data(
        "usage: caption.swift <out.png> <w> <h> <yFrac> <size> <plain|box> <line>...\n".utf8))
    exit(2)
}

let out = a[1]
let W = Int(a[2])!, H = Int(a[3])!
let yFrac = Double(a[4])!
let fontSize = Double(a[5])!
let style = a[6]
let lines = Array(a.dropFirst(7))

// Draw into an explicitly sized bitmap rather than NSImage.lockFocus().
//
// lockFocus() adopts the main display's backing scale, so on a Retina Mac a
// "720x1280" canvas silently becomes a 1440x2560 PNG. ffmpeg's overlay=0:0 then
// pins that oversized image at the top-left and only its first quadrant lands on
// the video — text positioned in the lower half disappears entirely, with no
// error from either tool. Sizing the bitmap directly avoids the whole class of bug.
let rep = NSBitmapImageRep(
    bitmapDataPlanes: nil, pixelsWide: W, pixelsHigh: H,
    bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true,
    isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!

NSGraphicsContext.saveGraphicsState()
NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)!
NSColor.clear.set()
NSRect(x: 0, y: 0, width: W, height: H).fill()

let font = NSFont(name: "AvenirNext-DemiBold", size: fontSize)
    ?? NSFont.boldSystemFont(ofSize: fontSize)
let para = NSMutableParagraphStyle()
para.alignment = .center

var attrs: [NSAttributedString.Key: Any] = [
    .font: font, .foregroundColor: NSColor.white, .paragraphStyle: para,
]
if style == "plain" {
    let sh = NSShadow()
    sh.shadowColor = NSColor.black.withAlphaComponent(0.55)
    sh.shadowBlurRadius = 5
    sh.shadowOffset = NSSize(width: 0, height: -1.5)
    attrs[.shadow] = sh
}

let lineH = fontSize * 1.30
let top = Double(H) * yFrac - (lineH * Double(lines.count)) / 2

if style == "box" {
    let padX = fontSize * 0.42, padY = fontSize * 0.20
    for (i, line) in lines.enumerated() {
        let tw = NSAttributedString(string: line, attributes: [.font: font]).size().width
        let yTop = top + Double(i) * lineH
        let r = NSRect(x: (Double(W) - tw) / 2 - padX,
                       y: Double(H) - yTop - lineH - padY + fontSize * 0.20,
                       width: tw + padX * 2,
                       height: lineH + padY * 2 - fontSize * 0.16)
        NSColor.black.withAlphaComponent(0.42).set()
        NSBezierPath(roundedRect: r, xRadius: 7, yRadius: 7).fill()
    }
}

for (i, line) in lines.enumerated() {
    let yTop = top + Double(i) * lineH
    // AppKit's origin is bottom-left; flip to measure from the top of the frame.
    NSAttributedString(string: line, attributes: attrs).draw(
        with: NSRect(x: 0, y: Double(H) - yTop - lineH, width: Double(W), height: lineH),
        options: [.usesLineFragmentOrigin])
}

NSGraphicsContext.restoreGraphicsState()
try! rep.representation(using: .png, properties: [:])!
    .write(to: URL(fileURLWithPath: out))
print("wrote \(out) \(rep.pixelsWide)x\(rep.pixelsHigh)")
