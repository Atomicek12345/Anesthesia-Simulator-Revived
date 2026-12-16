"use strict";

// ============================================================================
// 1. 1991 VGA CLINICAL PALETTE & 4x4 BAYER ORDERED DITHER ENGINE
// ============================================================================

var VGA_CLINICAL_PALETTE = [
    [9, 13, 18],     // 0: Deep CRT black
    [18, 25, 36],    // 1: Dark steel slate
    [34, 44, 61],    // 2: Structural grid / rib slate
    [62, 76, 98],    // 3: Steel frame mid
    [116, 132, 152], // 4: Metallic highlight
    [216, 226, 238], // 5: Crisp white/silver device highlight
    [76, 48, 38],    // 6: Skin deep shadow
    [128, 84, 68],   // 7: Skin shadow
    [178, 122, 98],  // 8: Skin midtone
    [220, 168, 140], // 9: Skin highlight
    [136, 44, 52],   // 10: Deep mucosa / pharynx
    [198, 72, 82],   // 11: Pink-coral mucosa / lips
    [236, 124, 132], // 12: Bright oral / glottic highlight
    [114, 78, 118],  // 13: Mild hypoxia mauve
    [66, 94, 138],   // 14: Cyanotic blue-grey
    [96, 36, 52],    // 15: Hypoperfused lung shadow
    [184, 62, 84],   // 16: Oxygenated lung midtone
    [230, 108, 124], // 17: Bright lung highlight
    [214, 42, 46],   // 18: Arterial / alarm red
    [28, 140, 156],  // 19: Teal mask / O2 flow
    [104, 224, 240], // 20: Bright O2 particle cyan
    [214, 166, 52],  // 21: Amber secretions / Sevo
    [176, 112, 224], // 22: Isoflurane purple accent
    [44, 186, 96]    // 23: Emerald active/OK accent
];

var BAYER_4X4 = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5]
];

var _scratchBuffers = {};
var _lastAirwayRenderMs = 0;

function GetScratchBuffer(w, h) {
    var key = w + "x" + h;
    if (!_scratchBuffers[key]) {
        var c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        var ctx = c.getContext("2d", { willReadFrequently: true });
        _scratchBuffers[key] = { canvas: c, ctx: ctx };
    }
    return _scratchBuffers[key];
}

function ApplyBayerDither(ctx, w, h, strength) {
    var img = ctx.getImageData(0, 0, w, h);
    var data = img.data;
    var amp = strength || 30;
    var palLen = VGA_CLINICAL_PALETTE.length;

    for (var y = 0; y < h; y++) {
        var rowIdx = y * w * 4;
        var bRow = BAYER_4X4[y & 3];
        for (var x = 0; x < w; x++) {
            var p = rowIdx + x * 4;
            if (data[p + 3] < 12) {
                data[p] = 9; data[p + 1] = 13; data[p + 2] = 18; data[p + 3] = 255;
                continue;
            }
            var t = ((bRow[x & 3] / 16) - 0.5) * amp;
            var r = data[p] + t;
            var g = data[p + 1] + t;
            var b = data[p + 2] + t;

            var bestIdx = 0;
            var bestDist = 1e9;
            for (var k = 0; k < palLen; k++) {
                var pc = VGA_CLINICAL_PALETTE[k];
                var dr = r - pc[0];
                var dg = g - pc[1];
                var db = b - pc[2];
                var dist = dr * dr * 0.30 + dg * dg * 0.59 + db * db * 0.11;
                if (dist < bestDist) {
                    bestDist = dist;
                    bestIdx = k;
                }
            }
            var chosen = VGA_CLINICAL_PALETTE[bestIdx];
            data[p] = chosen[0];
            data[p + 1] = chosen[1];
            data[p + 2] = chosen[2];
            data[p + 3] = 255;
        }
    }
    ctx.putImageData(img, 0, 0);
}

// ============================================================================
// 2. CRISP 3x5 BITMAP PIXEL HUD FONT (DRAWN POST-DITHER FOR LEGIBILITY)
// ============================================================================

var PIXEL_FONT_3X5 = {
    "A": [2,5,7,5,5], "B": [6,5,6,5,6], "C": [3,4,4,4,3], "D": [6,5,5,5,6],
    "E": [7,4,6,4,7], "F": [7,4,6,4,4], "G": [3,4,5,5,3], "H": [5,5,7,5,5],
    "I": [7,2,2,2,7], "J": [1,1,1,5,2], "K": [5,5,6,5,5], "L": [4,4,4,4,7],
    "M": [5,7,5,5,5], "N": [5,7,7,5,5], "O": [2,5,5,5,2], "P": [6,5,6,4,4],
    "Q": [2,5,5,7,3], "R": [6,5,6,5,5], "S": [3,4,2,1,6], "T": [7,2,2,2,2],
    "U": [5,5,5,5,7], "V": [5,5,5,5,2], "W": [5,5,5,7,5], "X": [5,5,2,5,5],
    "Y": [5,5,2,2,2], "Z": [7,1,2,4,7],
    "0": [7,5,5,5,7], "1": [2,6,2,2,7], "2": [7,1,7,4,7], "3": [7,1,3,1,7],
    "4": [5,5,7,1,1], "5": [7,4,7,1,7], "6": [7,4,7,5,7], "7": [7,1,1,2,2],
    "8": [7,5,7,5,7], "9": [7,5,7,1,7],
    ":": [0,2,0,2,0], "-": [0,0,7,0,0], "/": [1,1,2,4,4], "%": [5,1,2,4,5],
    "!": [2,2,2,0,2], ".": [0,0,0,0,2], " ": [0,0,0,0,0], "+": [0,2,7,2,0]
};

function DrawPixelText(ctx, text, x, y, color, bg) {
    var str = String(text || "").toUpperCase();
    var padW = str.length * 4 + 3;
    if (bg) {
        ctx.fillStyle = bg;
        ctx.fillRect(Math.floor(x) - 2, Math.floor(y) - 1, padW, 7);
    }
    ctx.fillStyle = color || "#d8e2ee";
    var cx = Math.floor(x);
    var cy = Math.floor(y);
    for (var i = 0; i < str.length; i++) {
        var glyph = PIXEL_FONT_3X5[str[i]] || PIXEL_FONT_3X5[" "];
        for (var r = 0; r < 5; r++) {
            var bits = glyph[r];
            if (bits & 4) ctx.fillRect(cx, cy + r, 1, 1);
            if (bits & 2) ctx.fillRect(cx + 1, cy + r, 1, 1);
            if (bits & 1) ctx.fillRect(cx + 2, cy + r, 1, 1);
        }
        cx += 4;
    }
}

// ============================================================================
// 3. HELPER TELEMETRY READOUT FOR ANATOMY LAYERS
// ============================================================================

function GetAirwayRenderState(opts) {
    var preview = Boolean(opts && opts.preview);
    var synth = (typeof SimState !== "undefined" && SimState && SimState.monitor && SimState.monitor.synth)
        ? SimState.monitor.synth
        : null;
    var hasCase = Boolean(!preview && typeof UserCaseRunning !== "undefined" && UserCaseRunning && CurrentCase && CurrentState);

    var spo2 = hasCase && typeof PrpSpO2 === "number" ? PrpSpO2 : 99;
    var temp = hasCase && typeof PrpTemperature === "number" ? PrpTemperature : 36.8;
    var co = hasCase && typeof PddCo === "number" ? PddCo : 5.2;
    var rhythm = (hasCase && CurrentState.rhythm) ? CurrentState.rhythm : "Sinus1";
    var airway = hasCase ? (UserAirwayStr || "none") : "none";
    var tubeStatus = hasCase ? (PrpTubeStatusStr || "noTube") : "noTube";
    var tubeDepth = hasCase ? (Number(UserDepthTubeCurrent) || 0) : 0;
    var depthCords = (hasCase && CurrentCase.depthCords) ? CurrentCase.depthCords : 18;
    var depthCarina = (hasCase && CurrentCase.depthCarina) ? CurrentCase.depthCarina : 25;
    var headTilt = hasCase ? Boolean(UserAdjustedHeadFlag) : false;
    var oralAw = hasCase ? Boolean(UserInsertedOralFlag) : false;
    var nasalAw = hasCase ? Boolean(UserInsertedNasalFlag) : false;
    var cricoid = hasCase ? Boolean(UserDoingCricoidFlag) : false;
    var chestTube = hasCase ? Boolean(UserInsertedChestTubeFlag) : false;
    var laryngospasm = hasCase && typeof PrpLaryngospasm === "number" ? PrpLaryngospasm : 0;
    var pneumo = hasCase ? Boolean(typeof PrpPneumothorax !== "undefined" && PrpPneumothorax) : false;
    var secretions = hasCase ? ((CurrentState.sputumAmount || 0) > 0 || Boolean(typeof PrpAspirated !== "undefined" && PrpAspirated)) : false;
    var breathMode = hasCase ? (UserBreathModeStr || "spontaneous") : "spontaneous";
    var ventSubMode = hasCase ? (UserVentSubMode || "VC-CMV") : "VC-CMV";
    var simPaused = hasCase && typeof IsSimPaused === "function" && IsSimPaused();
    var ventPaused = hasCase && typeof UserVentPausedSec === "number" && UserVentPausedSec > 0;
    var fault = (hasCase && typeof SimState !== "undefined" && SimState.vent) ? SimState.vent.circuitFault : null;
    var cpr = hasCase ? Boolean(UserDoingCprFlag) : false;
    var rr = hasCase && typeof PrpMonRr === "number" ? PrpMonRr : 14;
    var tv = hasCase && typeof PrpAlvTv === "number" ? PrpAlvTv : 450;
    var lbm = (hasCase && CurrentCase.leanBodyMass) ? CurrentCase.leanBodyMass : 70;
    var vapAgent = hasCase ? (UserVaporizerStr || "Sevoflurane") : "Sevoflurane";
    var vapAmt = hasCase ? (Number(UserVaporizerAmount) || 0) : 0;
    var fiO2 = hasCase && typeof PrpFiO2 === "number" ? PrpFiO2 : 21;
    var heartRate = hasCase && typeof PddHr === "number" ? PddHr : 72;

    var lungExpand = 0.25;
    if (preview) {
        lungExpand = 0.25 + 0.15 * Math.sin(performance.now() * 0.002);
    } else if (synth && !simPaused && !ventPaused && fault !== "disconnect") {
        if (breathMode === "ventilator") {
            lungExpand = Math.max(0.08, Math.min(1.0, 1.0 - synth.bellowsLevel));
        } else if (breathMode === "bagControl") {
            lungExpand = Math.max(0.08, Math.min(1.0, 1.0 - synth.bagInflation));
        } else {
            var eff = (typeof PrpSpontEffort === "number") ? PrpSpontEffort : 0.7;
            var amp = synth.inActiveWave ? Math.sin(Math.min(1, synth.wavePhase) * Math.PI) : 0.15;
            lungExpand = Math.max(0.08, Math.min(0.85, 0.15 + eff * amp * 0.55));
        }
    }

    return {
        preview: preview,
        hasCase: hasCase,
        spo2: spo2,
        temp: temp,
        co: co,
        rhythm: rhythm,
        airway: airway,
        tubeStatus: tubeStatus,
        tubeDepth: tubeDepth,
        depthCords: depthCords,
        depthCarina: depthCarina,
        headTilt: headTilt,
        oralAw: oralAw,
        nasalAw: nasalAw,
        cricoid: cricoid,
        chestTube: chestTube,
        laryngospasm: laryngospasm,
        pneumo: pneumo,
        secretions: secretions,
        breathMode: breathMode,
        ventSubMode: ventSubMode,
        simPaused: simPaused,
        ventPaused: ventPaused,
        fault: fault,
        cpr: cpr,
        rr: rr,
        tv: tv,
        lbm: lbm,
        vapAgent: vapAgent,
        vapAmt: vapAmt,
        fiO2: fiO2,
        heartRate: heartRate,
        synth: synth,
        lungExpand: lungExpand
    };
}

function MixRgb(c1, c2, t) {
    var k = Math.max(0, Math.min(1, t));
    return [
        Math.round(c1[0] + (c2[0] - c1[0]) * k),
        Math.round(c1[1] + (c2[1] - c1[1]) * k),
        Math.round(c1[2] + (c2[2] - c1[2]) * k)
    ];
}

function RgbStr(rgb) {
    return "rgb(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + ")";
}

// ============================================================================
// 4. SAGITTAL HEAD, AIRWAY & THORAX BAYER-DITHERED MONITOR (200x112)
// ============================================================================

function RenderSagittalPatient(canvas, opts) {
    if (!canvas) return;
    var W = 200, H = 112;
    if (canvas.width !== W) canvas.width = W;
    if (canvas.height !== H) canvas.height = H;

    var st = GetAirwayRenderState(opts);
    var scratch = GetScratchBuffer(W, H);
    var ctx = scratch.ctx;

    // --- LAYER 0: CRT Backdrop & Clinical Grid ---
    ctx.fillStyle = "#090d12";
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "#161f2c";
    ctx.lineWidth = 1;
    for (var gx = 20; gx < W; gx += 20) {
        ctx.beginPath(); ctx.moveTo(gx + 0.5, 0); ctx.lineTo(gx + 0.5, H); ctx.stroke();
    }
    for (var gy = 16; gy < H; gy += 16) {
        ctx.beginPath(); ctx.moveTo(0, gy + 0.5); ctx.lineTo(W, gy + 0.5); ctx.stroke();
    }

    // Perfusion & Saturation color interpolation
    var satNorm = Math.max(0, Math.min(1, (st.spo2 - 72) / 26));
    var lipColor = satNorm > 0.5
        ? MixRgb([138, 72, 118], [214, 72, 84], (satNorm - 0.5) * 2)
        : MixRgb([62, 92, 140], [138, 72, 118], satNorm * 2);
    var skinChill = st.temp < 35.6 ? Math.min(1, (35.6 - st.temp) / 2.5) : 0;
    var skinHi = MixRgb([224, 170, 140], [176, 174, 186], skinChill * 0.45);
    var skinMid = MixRgb([178, 122, 98], [136, 128, 138], skinChill * 0.45);
    var skinDark = MixRgb([106, 66, 52], [78, 74, 84], skinChill * 0.45);

    var tiltDy = st.headTilt ? -3 : 0;
    var tiltDx = st.headTilt ? -3 : 0;

    // --- LAYER 1 & 2: Head, Neck, Thorax Silhouette + Skin Perfusion ---
    // Torso / thorax contour (Right side: x=86..190)
    var chestLift = Math.round(st.lungExpand * 3.5);
    var torsoGrad = ctx.createLinearGradient(88, 12, 184, 108);
    torsoGrad.addColorStop(0, RgbStr(skinHi));
    torsoGrad.addColorStop(0.5, RgbStr(skinMid));
    torsoGrad.addColorStop(1, RgbStr(skinDark));

    ctx.fillStyle = torsoGrad;
    ctx.beginPath();
    ctx.moveTo(74, 52 + tiltDy * 0.3);
    ctx.quadraticCurveTo(96, 22 - chestLift, 140, 18 - chestLift);
    ctx.lineTo(188, 22 - chestLift * 0.6);
    ctx.lineTo(188, 104);
    ctx.lineTo(74, 104);
    ctx.quadraticCurveTo(72, 82, 74, 52 + tiltDy * 0.3);
    ctx.closePath();
    ctx.fill();

    // Cranium & face contour (Left side: facing left)
    var headGrad = ctx.createLinearGradient(16, 10, 82, 68);
    headGrad.addColorStop(0, RgbStr(skinHi));
    headGrad.addColorStop(0.65, RgbStr(skinMid));
    headGrad.addColorStop(1, RgbStr(skinDark));

    ctx.fillStyle = headGrad;
    ctx.beginPath();
    // Crown & forehead
    ctx.moveTo(78, 42 + tiltDy * 0.3);
    ctx.quadraticCurveTo(76, 12 + tiltDy, 48, 10 + tiltDy);
    ctx.quadraticCurveTo(22, 10 + tiltDy, 20, 26 + tiltDy);
    // Nose bridge & tip
    ctx.lineTo(11 + tiltDx, 34 + tiltDy);
    ctx.lineTo(19 + tiltDx, 37 + tiltDy);
    // Upper lip & mouth notch
    ctx.lineTo(17 + tiltDx, 41 + tiltDy);
    ctx.lineTo(22 + tiltDx, 43 + tiltDy);
    // Lower lip & chin
    ctx.lineTo(18 + tiltDx, 48 + tiltDy);
    ctx.quadraticCurveTo(22 + tiltDx, 56 + tiltDy, 36 + tiltDx * 0.5, 56 + tiltDy * 0.5);
    // Submandibular & anterior neck
    ctx.quadraticCurveTo(56, 56, 74, 72);
    ctx.lineTo(84, 72);
    ctx.closePath();
    ctx.fill();

    // Cranium inner sagittal brain/vault texture
    ctx.fillStyle = "#483430";
    ctx.beginPath();
    ctx.ellipse(50, 23 + tiltDy * 0.8, 18, 9, -0.1, 0, Math.PI * 2);
    ctx.fill();

    // Lips perfusion highlight
    ctx.fillStyle = RgbStr(lipColor);
    ctx.fillRect(17 + tiltDx, 40 + tiltDy, 5, 2);
    ctx.fillRect(17 + tiltDx, 44 + tiltDy, 5, 3);

    // --- LAYER 1B: Oral Cavity, Nasopharynx, Trachea & Esophagus Cutaway ---
    // Nasopharynx & oral cavity
    ctx.fillStyle = "#7a2a34";
    ctx.beginPath();
    ctx.moveTo(19 + tiltDx, 35 + tiltDy);
    ctx.lineTo(54, 33 + tiltDy * 0.5);
    ctx.quadraticCurveTo(66, 36, 68, 56);
    ctx.lineTo(68, 92);
    ctx.lineTo(57, 92);
    ctx.lineTo(57, 52);
    ctx.quadraticCurveTo(45, 45, 21 + tiltDx, 43 + tiltDy);
    ctx.closePath();
    ctx.fill();

    // Tongue (drops slightly forward with headTilt/jaw thrust, lifted with oral AW)
    var tongueShift = (st.headTilt || st.oralAw) ? -3 : 1;
    ctx.fillStyle = "#c8525d";
    ctx.beginPath();
    ctx.ellipse(39 + tongueShift, 44 + tiltDy * 0.6, 13, 5, 0.15, 0, Math.PI * 2);
    ctx.fill();

    // Esophagus (posterior muscular tube behind trachea)
    var esophNarrow = st.cricoid ? 2 : 5;
    ctx.fillStyle = "#5c202a";
    ctx.fillRect(68, 56, esophNarrow, 42);

    // Trachea & Bronchial Tree extending into Thorax
    ctx.fillStyle = "#161f2c";
    ctx.beginPath();
    ctx.moveTo(57, 54);
    ctx.lineTo(66, 54);
    ctx.lineTo(82, 62);
    ctx.lineTo(126, 60);
    ctx.lineTo(126, 67);
    ctx.lineTo(78, 69);
    ctx.lineTo(57, 60);
    ctx.closePath();
    ctx.fill();

    // Cartilaginous tracheal rings
    ctx.fillStyle = "#b8c6d8";
    for (var rx = 68; rx <= 122; rx += 5) {
        var ry = 55 + (rx - 68) * 0.1;
        ctx.fillRect(rx, Math.round(ry), 2, 1);
    }

    // --- LAYER 3: Thoracic Cavity, Diaphragm, Dual Lungs & Pathology ---
    var lungLeft = 100, lungTop = 26 - chestLift;
    var lungW = 80, lungH = 66 + chestLift;

    // Thoracic pleura cutaway well
    ctx.fillStyle = "#0e141e";
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(96, 22 - chestLift, 88, 74 + chestLift, 8) : ctx.fillRect(96, 22 - chestLift, 88, 74 + chestLift);
    ctx.fill();

    // Lung perfusion color (pale grey-pink in low CO/arrest, vibrant coral-pink when oxygenated & perfused)
    var perfFactor = Math.max(0.15, Math.min(1, st.co / 3.5));
    var lungBase = MixRgb([88, 60, 74], [184, 62, 84], satNorm * perfFactor);
    var lungGlow = MixRgb([124, 92, 108], [234, 114, 130], satNorm * perfFactor);

    var isRmb = (st.airway === "tube" && st.tubeStatus === "tubeInRightMainstem");
    var isEsophEtt = (st.airway === "tube" && st.tubeStatus === "tubeInEsophagus");

    // Upper/Right Lung Lobe (inflates well even in RMB; pneumo collapses if untreated!)
    var rightExpand = isEsophEtt ? 0.05 : st.lungExpand;
    var leftExpand = (isEsophEtt || isRmb) ? 0.06 : st.lungExpand;

    // Pneumothorax dark air pocket on upper lobe if untreated
    var pneumoCollapse = (st.pneumo && !st.chestTube);

    // Draw Left/Posterior Lung Lobe (lower/posterior in cutaway)
    var lScale = 0.72 + leftExpand * 0.28;
    var lGrad = ctx.createRadialGradient(148, 68, 4, 148, 68, 32);
    lGrad.addColorStop(0, RgbStr(lungGlow));
    lGrad.addColorStop(1, RgbStr(lungBase));
    ctx.fillStyle = lGrad;
    ctx.beginPath();
    ctx.ellipse(152, 68, Math.round(24 * lScale), Math.round(20 * lScale), -0.25, 0, Math.PI * 2);
    ctx.fill();

    // Draw Right/Anterior Lung Lobe (or collapsed lung on pneumothorax)
    if (pneumoCollapse) {
        // Pleural air dark space + collapsed small lung nub near hilum
        ctx.fillStyle = "#090d12";
        ctx.fillRect(104, 24, 52, 34);
        ctx.fillStyle = RgbStr(lungBase);
        ctx.beginPath();
        ctx.ellipse(122, 46, 11, 9, 0.2, 0, Math.PI * 2);
        ctx.fill();
    } else {
        var rScale = 0.72 + rightExpand * 0.28;
        var rGrad = ctx.createRadialGradient(136, 44 - chestLift * 0.4, 3, 136, 44, 28);
        rGrad.addColorStop(0, RgbStr(lungGlow));
        rGrad.addColorStop(1, RgbStr(lungBase));
        ctx.fillStyle = rGrad;
        ctx.beginPath();
        ctx.ellipse(134, 42 - chestLift * 0.4, Math.round(23 * rScale), Math.round(16 * rScale), 0.15, 0, Math.PI * 2);
        ctx.fill();
    }

    // Chest tube catheter visualization when placed
    if (st.chestTube) {
        ctx.strokeStyle = "#d8e2ee";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(186, 48);
        ctx.lineTo(126, 36);
        ctx.stroke();
    }

    // Diaphragm dome
    var diaphY = 90 + Math.round(st.lungExpand * 5);
    ctx.strokeStyle = "#c8525d";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(100, 96);
    ctx.quadraticCurveTo(142, diaphY - 10, 182, 95);
    ctx.stroke();

    // Rib silhouette ticks along superior chest wall
    ctx.fillStyle = "#d8e2ee";
    for (var ribX = 104; ribX <= 176; ribX += 14) {
        ctx.fillRect(ribX, 20 - chestLift, 5, 2);
    }

    // --- LAYER 4: Airway Pathology (Laryngospasm & Secretions) ---
    if (st.laryngospasm > 0.25) {
        // Clamped red vocal cords at glottis (x=59..65, y=54..58)
        ctx.fillStyle = "#d62a2e";
        ctx.fillRect(57, 54, 10, 5);
        ctx.fillStyle = "#ec7c84";
        ctx.fillRect(59, 55, 6, 2);
    } else {
        // Normal open glottic aperture
        ctx.fillStyle = "#ec7c84";
        ctx.fillRect(58, 54, 2, 4);
        ctx.fillRect(65, 54, 2, 4);
    }

    if (st.secretions) {
        ctx.fillStyle = "#d6a634";
        var secPts = [[48, 46], [56, 51], [62, 57], [78, 63], [96, 64]];
        for (var sp = 0; sp < secPts.length; sp++) {
            ctx.fillRect(secPts[sp][0], secPts[sp][1], 3, 2);
        }
    }

    // --- LAYER 5: Animated O2 & Anesthetic Agent Flow Particles ---
    var flowActive = !st.simPaused && !st.ventPaused && st.fault !== "disconnect" &&
        ((st.synth && st.synth.inActiveWave && st.synth.isInsp) || (st.breathMode === "spontaneous" && st.rr > 2));
    if (flowActive && (st.airway !== "none" || st.breathMode === "spontaneous")) {
        var vapCol = "#68e0f0";
        if (st.vapAmt > 0.05) {
            if (st.vapAgent === "Sevoflurane") vapCol = "#d6a634";
            else if (st.vapAgent === "Isoflurane") vapCol = "#b070e0";
            else if (st.vapAgent === "Desflurane") vapCol = "#68e0f0";
            else if (st.vapAgent === "Halothane" || st.vapAgent === "Enflurane") vapCol = "#ec7c84";
        }
        var phaseT = (performance.now() * 0.008) % 1;
        var blockedAtCords = (st.laryngospasm > 0.25 && st.airway !== "tube" && st.airway !== "crico");
        for (var pi = 0; pi < 7; pi++) {
            var frac = (pi / 7 + phaseT) % 1;
            var px, py;
            if (isEsophEtt) {
                px = 22 + frac * 48;
                py = 44 + frac * 34;
            } else if (blockedAtCords) {
                px = 22 + frac * 38;
                py = 44 + frac * 10;
            } else if (st.airway === "crico") {
                px = 58 + frac * 68;
                py = 62 + Math.sin(frac * 6) * 2;
            } else {
                if (frac < 0.45) {
                    var f1 = frac / 0.45;
                    px = 20 + f1 * 42;
                    py = 42 + f1 * 16;
                } else {
                    var f2 = (frac - 0.45) / 0.55;
                    px = 62 + f2 * 64;
                    py = 58 + f2 * 6;
                }
            }
            ctx.fillStyle = (pi % 2 === 0 || st.vapAmt <= 0.05) ? "#68e0f0" : vapCol;
            ctx.fillRect(Math.round(px), Math.round(py), 2, 2);
        }
    }

    // --- LAYER 6: Modular Airway Devices ---
    if (st.oralAw) {
        // Curved white/silver Guedel oropharyngeal airway
        ctx.strokeStyle = "#d8e2ee";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(16 + tiltDx, 42 + tiltDy);
        ctx.quadraticCurveTo(50, 38 + tiltDy * 0.5, 58, 52);
        ctx.stroke();
    }

    if (st.nasalAw) {
        // Curved soft-blue nasopharyngeal trumpet
        ctx.strokeStyle = "#68e0f0";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(12 + tiltDx, 34 + tiltDy);
        ctx.quadraticCurveTo(52, 29 + tiltDy * 0.5, 62, 50);
        ctx.stroke();
    }

    if (st.airway === "mask") {
        // Translucent teal face mask over nose & mouth
        ctx.fillStyle = "rgba(28, 140, 156, 0.55)";
        ctx.beginPath();
        ctx.moveTo(4, 38 + tiltDy);
        ctx.lineTo(22 + tiltDx, 28 + tiltDy);
        ctx.lineTo(24 + tiltDx, 52 + tiltDy);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "#68e0f0";
        ctx.lineWidth = 1.5;
        ctx.stroke();
    }

    if (st.airway === "lma") {
        // LMA shaft + inflated supraglottic cuff over glottis
        ctx.strokeStyle = "#d6a634";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(10 + tiltDx, 42 + tiltDy);
        ctx.quadraticCurveTo(48, 40, 61, 52);
        ctx.stroke();
        ctx.fillStyle = "#2cba60";
        ctx.beginPath();
        ctx.ellipse(62, 54, 7, 5, 0.4, 0, Math.PI * 2);
        ctx.fill();
    }

    if (st.airway === "tube") {
        var tipX;
        if (st.tubeStatus === "tubeAboveCords") {
            tipX = 54;
        } else if (st.tubeStatus === "tubeInEsophagus") {
            tipX = 80;
        } else if (st.tubeStatus === "tubeInRightMainstem") {
            tipX = 128;
        } else {
            var spanFrac = Math.max(0, Math.min(1, (st.tubeDepth - st.depthCords) / Math.max(1, st.depthCarina - st.depthCords)));
            tipX = 68 + spanFrac * 44;
        }

        ctx.strokeStyle = "#d8e2ee";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(8 + tiltDx, 42 + tiltDy);
        ctx.quadraticCurveTo(46, 40, 62, st.tubeStatus === "tubeInEsophagus" ? 64 : 58);
        if (st.tubeStatus === "tubeInEsophagus") {
            ctx.lineTo(72, 86);
        } else {
            ctx.lineTo(tipX, 63);
        }
        ctx.stroke();

        // ETT Pilot Cuff
        if (st.tubeStatus !== "tubeAboveCords") {
            ctx.fillStyle = "#68e0f0";
            if (st.tubeStatus === "tubeInEsophagus") {
                ctx.fillRect(68, 76, 5, 5);
            } else {
                ctx.fillRect(Math.round(tipX - 8), 59, 6, 7);
            }
        }
    }

    if (st.airway === "crico") {
        // 12G needle-catheter entering anteriorly at cricothyroid membrane (x=54, y=64)
        ctx.strokeStyle = "#2cba60";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(46, 68);
        ctx.lineTo(66, 62);
        ctx.stroke();
    }

    if (st.cricoid) {
        // Gloved finger pressing posterior against anterior neck/cricoid
        ctx.fillStyle = "#1c8c9c";
        ctx.fillRect(54, 61, 11, 5);
        ctx.fillStyle = "#68e0f0";
        ctx.fillRect(54, 61, 3, 5);
    }

    // --- LAYER 7: Pulsating Heart & Bayer Quantization ---
    var isArrest = (st.rhythm === "Asystole1" || st.rhythm === "Vfib2" || st.heartRate < 11);
    var heartPulse = 0;
    if (st.cpr) {
        heartPulse = ((performance.now() % 600) < 250) ? -2 : 0;
    } else if (!isArrest && st.synth) {
        heartPulse = (st.synth.beatPhase < 0.25) ? 1.5 : 0;
    } else if (st.rhythm === "Vfib2") {
        heartPulse = Math.sin(performance.now() * 0.04) * 1.2;
    }

    var hx = 116, hy = 74 + Math.round(heartPulse < 0 ? 2 : 0);
    var hr = Math.round(8 + Math.max(0, heartPulse));
    ctx.fillStyle = isArrest ? "#602434" : "#d62a2e";
    ctx.beginPath();
    ctx.ellipse(hx, hy, hr, hr - 1, 0.3, 0, Math.PI * 2);
    ctx.fill();
    if (!isArrest) {
        ctx.fillStyle = "#ec7c84";
        ctx.fillRect(hx - 2, hy - 3, 3, 2);
    }

    // Apply authentic 4x4 Bayer VGA quantization
    ApplyBayerDither(ctx, W, H, 28);

    // Blit quantized canvas to display canvas
    var disp = canvas.getContext("2d");
    disp.imageSmoothingEnabled = false;
    disp.drawImage(scratch.canvas, 0, 0, W, H);

    // --- Crisp 3x5 Bitmap HUD Text Overlay (post-dither) ---
    var satColor = (st.spo2 < 88) ? "#ef4444" : ((st.spo2 < 94) ? "#f59e0b" : "#68e0f0");
    DrawPixelText(disp, "SPO2 " + Math.round(st.spo2) + "%", 5, 4, satColor, "rgba(9,13,18,0.85)");

    var awBadge = "NATIVE";
    if (st.airway === "mask") awBadge = "MASK";
    else if (st.airway === "lma") awBadge = "LMA";
    else if (st.airway === "crico") awBadge = "CRICO";
    else if (st.airway === "tube") awBadge = "ETT " + Math.round(st.tubeDepth) + "CM";
    DrawPixelText(disp, awBadge, 5, 102, "#d8e2ee", "rgba(9,13,18,0.85)");

    // Clinical Alert Badges (top-right stack)
    var alerts = [];
    if (st.simPaused) alerts.push({ t: "PAUSED", c: "#fde047" });
    else if (st.ventPaused) alerts.push({ t: "VENT HOLD", c: "#fde047" });
    if (st.fault === "disconnect") alerts.push({ t: "DISCON!", c: "#ef4444" });
    if (isArrest) alerts.push({ t: st.cpr ? "CPR!" : "ARREST!", c: "#ef4444" });
    if (st.laryngospasm > 0.25 && st.airway !== "tube" && st.airway !== "crico") alerts.push({ t: "SPASM!", c: "#ef4444" });
    if (pneumoCollapse) alerts.push({ t: "PNEUMO!", c: "#f59e0b" });
    if (isEsophEtt) alerts.push({ t: "ESOPH ETT!", c: "#ef4444" });
    else if (isRmb) alerts.push({ t: "RMB ETT!", c: "#f59e0b" });
    else if (st.airway === "tube" && st.tubeStatus === "tubeAboveCords") alerts.push({ t: "ABOVE CORD", c: "#f59e0b" });

    var ay = 4;
    for (var ai = 0; ai < Math.min(3, alerts.length); ai++) {
        var al = alerts[ai];
        var ax = W - (al.t.length * 4 + 6);
        DrawPixelText(disp, al.t, ax, ay, al.c, "rgba(9,13,18,0.92)");
        ay += 9;
    }
}

// ============================================================================
// 5. ANIMATED BELLOWS / RESERVOIR BAG WIDGET (90x112)
// ============================================================================

function RenderBagVentWidget(canvas) {
    if (!canvas) return;
    var W = 90, H = 112;
    if (canvas.width !== W) canvas.width = W;
    if (canvas.height !== H) canvas.height = H;

    var st = GetAirwayRenderState({ preview: false });
    var scratch = GetScratchBuffer(W, H);
    var ctx = scratch.ctx;

    ctx.fillStyle = "#090d12";
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "#18202c";
    ctx.lineWidth = 1;
    ctx.strokeRect(2.5, 2.5, W - 5, H - 5);

    var mode = st.breathMode;
    var synth = st.synth;

    if (mode === "ventilator") {
        // Transparent acrylic cylinder housing
        ctx.fillStyle = "#121924";
        ctx.fillRect(18, 12, 54, 84);
        ctx.strokeStyle = (st.fault === "disconnect") ? "#d62a2e" : "#748498";
        ctx.lineWidth = 2;
        ctx.strokeRect(18, 12, 54, 84);

        // Top & bottom endcaps
        ctx.fillStyle = "#3e4c62";
        ctx.fillRect(16, 8, 58, 6);
        ctx.fillRect(16, 94, 58, 8);

        // Ascending/descending concertina bellows
        var level = st.fault === "disconnect" ? 0.08 : (synth ? synth.bellowsLevel : 0.9);
        var bHeight = Math.round(14 + level * 62);
        var bTop = 94 - bHeight;
        var pleats = 6;
        var pH = bHeight / pleats;
        for (var i = 0; i < pleats; i++) {
            var py = bTop + i * pH;
            ctx.fillStyle = (i % 2 === 0) ? "#d8e2ee" : "#748498";
            ctx.fillRect(23, Math.round(py), 44, Math.max(2, Math.ceil(pH * 0.85)));
        }
        // Top cap of bellows
        ctx.fillStyle = (st.fault === "disconnect") ? "#d62a2e" : "#2cba60";
        ctx.fillRect(22, bTop - 3, 46, 3);
    } else {
        // Manual Bag or Spontaneous circuit reservoir bag + APL stem
        var inf = (mode === "bagControl")
            ? (synth ? synth.bagInflation : 0.65)
            : (0.45 + st.lungExpand * 0.35);
        if (st.fault === "disconnect") inf = 0.12;

        // Metal mount & APL stem at top
        ctx.fillStyle = "#748498";
        ctx.fillRect(36, 8, 18, 12);
        ctx.fillStyle = "#3e4c62";
        ctx.fillRect(32, 16, 26, 6);

        // Flexible charcoal/slate reservoir bag
        var bw = Math.round(12 + inf * 18);
        var bh = Math.round(28 + inf * 10);
        var bGrad = ctx.createRadialGradient(41, 52, 3, 45, 56, 30);
        bGrad.addColorStop(0, "#748498");
        bGrad.addColorStop(0.55, "#222c3d");
        bGrad.addColorStop(1, "#121924");
        ctx.fillStyle = bGrad;
        ctx.beginPath();
        ctx.ellipse(45, 58, bw, bh, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = (mode === "bagControl") ? "#68e0f0" : "#3e4c62";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Ribbed tail loop
        ctx.fillStyle = "#222c3d";
        ctx.fillRect(42, 58 + bh - 2, 6, 8);
    }

    ApplyBayerDither(ctx, W, H, 22);
    var disp = canvas.getContext("2d");
    disp.imageSmoothingEnabled = false;
    disp.drawImage(scratch.canvas, 0, 0, W, H);

    if (st.ventPaused) {
        DrawPixelText(disp, "HOLD", 34, 52, "#fde047", "rgba(9,13,18,0.9)");
    } else if (st.fault === "disconnect") {
        DrawPixelText(disp, "DISCON", 28, 52, "#ef4444", "rgba(9,13,18,0.92)");
    } else if (mode === "spontaneous") {
        DrawPixelText(disp, "SPONT", 32, 102, "#68e0f0", "rgba(9,13,18,0.85)");
    } else if (mode === "bagControl") {
        DrawPixelText(disp, "BAG", 37, 102, "#4ade80", "rgba(9,13,18,0.85)");
    } else {
        DrawPixelText(disp, st.ventSubMode, 28, 102, "#4ade80", "rgba(9,13,18,0.85)");
    }
}

// ============================================================================
// 6. 9 BAYER-DITHERED CIRCULAR SCOPE VIEWS (120x120)
// ============================================================================

function RenderScopeView(canvas, viewKey) {
    if (!canvas) return;
    var W = 120, H = 120;
    if (canvas.width !== W) canvas.width = W;
    if (canvas.height !== H) canvas.height = H;

    var scratch = GetScratchBuffer(W, H);
    var ctx = scratch.ctx;

    ctx.fillStyle = "#090d12";
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.beginPath();
    ctx.arc(60, 60, 56, 0, Math.PI * 2);
    ctx.clip();

    // Mucosa ambient background
    var bgGrad = ctx.createRadialGradient(56, 52, 8, 60, 60, 58);
    bgGrad.addColorStop(0, "#ec7c84");
    bgGrad.addColorStop(0.5, "#c64852");
    bgGrad.addColorStop(1, "#4c1a24");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    if (viewKey === "lary_1" || viewKey === "lary_3" || viewKey === "lary_4") {
        // Epiglottis crescent at top
        ctx.fillStyle = "#dca88c";
        ctx.beginPath();
        ctx.ellipse(60, 20, 32, 12, 0, 0, Math.PI);
        ctx.fill();

        // Dark tracheal inlet behind cords
        ctx.fillStyle = "#090d12";
        ctx.beginPath();
        ctx.moveTo(60, 34);
        ctx.lineTo(78, 80);
        ctx.lineTo(42, 80);
        ctx.closePath();
        ctx.fill();

        // Pearly white V-shaped vocal cords
        ctx.strokeStyle = "#d8e2ee";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(60, 34); ctx.lineTo(40, 82);
        ctx.moveTo(60, 34); ctx.lineTo(80, 82);
        ctx.stroke();

        // Arytenoid cartilages at base
        ctx.fillStyle = "#ec7c84";
        ctx.beginPath(); ctx.arc(40, 84, 7, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(80, 84, 7, 0, Math.PI * 2); ctx.fill();

        if (viewKey === "lary_3") {
            // ETT passing cleanly BETWEEN vocal cords
            ctx.strokeStyle = "#68e0f0";
            ctx.lineWidth = 10;
            ctx.beginPath(); ctx.moveTo(76, 114); ctx.quadraticCurveTo(66, 80, 60, 56); ctx.stroke();
            ctx.strokeStyle = "#d8e2ee";
            ctx.lineWidth = 5;
            ctx.beginPath(); ctx.moveTo(76, 114); ctx.quadraticCurveTo(66, 80, 60, 56); ctx.stroke();
        } else if (viewKey === "lary_4") {
            // ETT misdirected POSTERIORLY into esophagus below arytenoids
            ctx.fillStyle = "#602434";
            ctx.beginPath(); ctx.ellipse(60, 96, 16, 8, 0, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = "#68e0f0";
            ctx.lineWidth = 10;
            ctx.beginPath(); ctx.moveTo(76, 116); ctx.lineTo(62, 95); ctx.stroke();
            ctx.strokeStyle = "#d8e2ee";
            ctx.lineWidth = 5;
            ctx.beginPath(); ctx.moveTo(76, 116); ctx.lineTo(62, 95); ctx.stroke();
        }
    } else if (viewKey === "lary_2") {
        // Poor Grade 3-4 / Spasm view: overhanging swollen epiglottis + clamped slit
        ctx.fillStyle = "#b83e54";
        ctx.beginPath(); ctx.ellipse(60, 42, 42, 22, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#d62a2e";
        ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(58, 52); ctx.lineTo(54, 88); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(62, 52); ctx.lineTo(66, 88); ctx.stroke();
    } else if (viewKey === "fo_carina") {
        // Concentric tracheal rings + carinal bifurcation
        ctx.fillStyle = "#090d12";
        ctx.beginPath(); ctx.arc(60, 60, 44, 0, Math.PI * 2); ctx.fill();
        for (var r = 46; r >= 22; r -= 8) {
            ctx.strokeStyle = (r % 16 === 0) ? "#d8e2ee" : "#805444";
            ctx.lineWidth = 2.5;
            ctx.beginPath(); ctx.arc(60, 60, r, 0, Math.PI * 2); ctx.stroke();
        }
        // Left & right mainstem dark openings
        ctx.fillStyle = "#090d12";
        ctx.beginPath(); ctx.ellipse(42, 62, 13, 18, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(78, 62, 13, 18, 0, 0, Math.PI * 2); ctx.fill();
        // Sharp vertical carinal ridge
        ctx.fillStyle = "#dca88c";
        ctx.fillRect(57, 36, 6, 48);
    } else if (viewKey === "fo_rightmainstem") {
        // Off-center carina pressed left + right upper lobe spur
        ctx.fillStyle = "#090d12";
        ctx.beginPath(); ctx.arc(60, 60, 42, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#d8e2ee";
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(60, 60, 38, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = "#090d12";
        ctx.beginPath(); ctx.ellipse(72, 60, 20, 24, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#dca88c";
        ctx.fillRect(36, 32, 7, 56);
    } else if (viewKey === "fo_lma") {
        // LMA mask aperture bars + vocal cords beyond
        ctx.fillStyle = "#090d12";
        ctx.beginPath(); ctx.arc(60, 56, 30, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#d8e2ee";
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(60, 38); ctx.lineTo(48, 72); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(60, 38); ctx.lineTo(72, 72); ctx.stroke();
        // Vertical silicone LMA aperture bars
        ctx.strokeStyle = "#d6a634";
        ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(46, 16); ctx.lineTo(46, 104); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(74, 16); ctx.lineTo(74, 104); ctx.stroke();
    } else if (viewKey === "fo_esophagus") {
        // Collapsed wet pink longitudinal mucosal rugae folds
        ctx.fillStyle = "#882c34";
        ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = "#c64852";
        ctx.lineWidth = 4;
        for (var ang = 0; ang < 8; ang++) {
            var a = (ang / 8) * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(60 + Math.cos(a) * 6, 60 + Math.sin(a) * 6);
            ctx.lineTo(60 + Math.cos(a) * 54, 60 + Math.sin(a) * 54);
            ctx.stroke();
        }
        ctx.fillStyle = "#090d12";
        ctx.beginPath(); ctx.ellipse(60, 60, 7, 4, 0, 0, Math.PI * 2); ctx.fill();
    } else {
        // fo_secretions: frothy amber bubbles occluding lumen
        ctx.fillStyle = "#805444";
        ctx.fillRect(0, 0, W, H);
        var bubbles = [[38, 42, 16], [76, 48, 18], [52, 74, 20], [82, 82, 14], [32, 76, 12], [60, 36, 13]];
        for (var bi = 0; bi < bubbles.length; bi++) {
            var b = bubbles[bi];
            ctx.fillStyle = "#d6a634";
            ctx.beginPath(); ctx.arc(b[0], b[1], b[2], 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#d8e2ee";
            ctx.beginPath(); ctx.arc(b[0] - 4, b[1] - 4, Math.max(2, b[2] * 0.25), 0, Math.PI * 2); ctx.fill();
        }
    }

    ctx.restore();

    // Circular scope vignette ring
    ctx.strokeStyle = "#3e4c62";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(60, 60, 56, 0, Math.PI * 2);
    ctx.stroke();

    ApplyBayerDither(ctx, W, H, 26);

    var disp = canvas.getContext("2d");
    disp.imageSmoothingEnabled = false;
    disp.drawImage(scratch.canvas, 0, 0, W, H);
}

// ============================================================================
// 7. THROTTLED FRAME DISPATCHER (CALLED FROM WAVEFORMSYNTH & UIPANELS)
// ============================================================================

function RenderAirwayAndBellows(now, force) {
    var t = now || performance.now();
    if (!force && (t - _lastAirwayRenderMs) < 34) return;
    _lastAirwayRenderMs = t;

    var cSag = document.getElementById("canvasAirwayMonitor");
    if (cSag && cSag.offsetParent !== null) {
        RenderSagittalPatient(cSag, { preview: false });
    }
    var cBag = document.getElementById("canvasBagVent");
    if (cBag && cBag.offsetParent !== null) {
        RenderBagVentWidget(cBag);
    }
    if (typeof RefreshAirwayStatusText === "function" && document.getElementById("badgeAirwayTof")) {
        RefreshAirwayStatusText();
    }
}
