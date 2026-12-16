"use strict";

// ============================================================================
// 1. SIMSTATE EXTENSION & LEGACY GLOBAL BRIDGE
// ============================================================================

function CreateDefaultRecorderState() {
    return {
        samples: [],
        bpPoints: [],
        events: [],
        lastSampleSec: -999,
        lastArtBpSec: -999
    };
}

function EnsureRecorderState() {
    if (typeof SimState === "undefined" || !SimState) return null;
    if (!SimState.recorder) {
        SimState.recorder = CreateDefaultRecorderState();
    }
    return SimState.recorder;
}

(function bindRecorderGlobals() {
    var recorderAliases = [
        ["AimsSamples",       "samples",       []],
        ["AimsBpPoints",      "bpPoints",      []],
        ["AimsEvents",        "events",        []],
        ["LastAimsSampleSec", "lastSampleSec", -999],
        ["LastArtBpSec",      "lastArtBpSec",  -999]
    ];

    for (var i = 0; i < recorderAliases.length; i++) {
        (function (globalName, prop, fallback) {
            Object.defineProperty(window, globalName, {
                enumerable: true,
                configurable: true,
                get: function () {
                    var rec = EnsureRecorderState();
                    return rec ? rec[prop] : fallback;
                },
                set: function (val) {
                    var rec = EnsureRecorderState();
                    if (rec) rec[prop] = val;
                }
            });
        })(recorderAliases[i][0], recorderAliases[i][1], recorderAliases[i][2]);
    }
})();

// ============================================================================
// 2. DATA CAPTURE & AIMS LOGGING
// ============================================================================

function RefreshTrendChartIfVisible() {
    if (typeof RefreshQuickDockTicker === "function") RefreshQuickDockTicker();
    var c = (typeof $ === "function") ? $("canvasTrendChart") : document.getElementById("canvasTrendChart");
    if (c) RenderTrendChart(c);
}

function FormatTimeStr() {
    if (typeof MakeTimeStr === "function") return MakeTimeStr();
    var sec = Math.max(0, Math.floor(CaseTimeInSec || 0));
    var hh = Math.floor(sec / 3600);
    var mm = Math.floor((sec % 3600) / 60);
    var ss = sec % 60;
    return (hh < 10 ? "0" : "") + hh + ":" + (mm < 10 ? "0" : "") + mm + ":" + (ss < 10 ? "0" : "") + ss;
}

function ResetRecorder() {
    var rec = EnsureRecorderState();
    if (!rec) return;
    rec.samples = [];
    rec.bpPoints = [];
    rec.events = [];
    rec.lastSampleSec = -999;
    rec.lastArtBpSec = -999;
}

function RecordEvent(label, category) {
    if (!UserCaseRunning || !label) return;
    AimsEvents.push({
        t: CaseTimeInSec,
        label: String(label),
        cat: category || "event"
    });
    RefreshTrendChartIfVisible();
}

function RecordBpPoint(sbp, dbp) {
    if (!UserCaseRunning || sbp < 30) return;
    AimsBpPoints.push({
        t: CaseTimeInSec,
        sbp: Math.round(sbp),
        dbp: Math.round(dbp)
    });
    RefreshTrendChartIfVisible();
}

function RecordSample(force) {
    if (!UserCaseRunning || !CurrentState) return;
    if (!force && (CaseTimeInSec - LastAimsSampleSec) < 5) return;

    LastAimsSampleSec = CaseTimeInSec;
    AimsSamples.push({
        t: CaseTimeInSec,
        hr: Math.round(PddHr || 0),
        spo2: Math.round(PrpSpO2 || 0),
        etco2: Math.round(PrpEtCO2 || 0),
        mac: +(PrpMac || 0).toFixed(2),
        temp: +(PrpTemperature || 36.9).toFixed(1)
    });

    // Auto-record continuous ABP every 15s when an arterial line is placed
    if (UserInsertedArtLineFlag && (CaseTimeInSec - LastArtBpSec) >= 15) {
        LastArtBpSec = CaseTimeInSec;
        AimsBpPoints.push({
            t: CaseTimeInSec,
            sbp: Math.round(PddAbpS || 0),
            dbp: Math.round(PddAbpD || 0)
        });
    }

    RefreshTrendChartIfVisible();
}

function RecordHeader() {
    var rhythmDesc = (CurrentHemoWave && CurrentHemoWave.RhythmDescription)
        ? CurrentHemoWave.RhythmDescription
        : "Normal sinus rhythm";

    var line = FormatTimeStr() + "    " + (CurrentState.recordMsg || "") + "\n";
    line += "ECG: " + rhythmDesc + ",  HR " + PddHr.toFixed(0) + ",  BP " + PddAbpS.toFixed(0) + "/" + PddAbpD.toFixed(0);
    if (UserConnectedFlag) {
        line += ",  FiO2 " + PrpFiO2.toFixed(0) + ",  RR " + PrpMonRr.toFixed(0) + ",  TV " + PrpMonTv.toFixed(0);
    }
    line += ",  SpO2 " + PrpSpO2.toFixed(0);
    if (UserConnectedFlag) {
        line += ",  ET-CO2 " + PrpEtCO2.toFixed(0) + ",  ET-" + UserVapStr + " " + PrpFeAgt.toFixed(1) + ",  MAC " + PrpMac.toFixed(2);
    }

    CaseLogStr2 = CaseLogStr2.concat(line + "\n");
    if (CaseTimeInSec > 0 && CurrentState && CurrentState.recordMsg) {
        AimsEvents.push({
            t: CaseTimeInSec,
            label: CurrentState.recordMsg,
            cat: "milestone"
        });
    }
    RecordSample(true);
}

function RecordMeds(bAmount, iAmount) {
    var d = DrugInfo.Drugs[UserDrugIndex];
    if (!d) return;

    var bolus = parseFloat(bAmount) || 0;
    var infRate = parseFloat(iAmount) || 0;
    var msg = "";

    if (bolus > 0) {
        var lbl = d.nameStr + " " + bolus + d.bolusUnit;
        msg += d.nameStr + " " + bolus + " " + d.bolusUnit + ". ";
        var lastEv = AimsEvents.length > 0 ? AimsEvents[AimsEvents.length - 1] : null;
        if (lastEv && lastEv.cat === "drug" && lastEv.label === lbl && (CaseTimeInSec - lastEv.t) <= 60) {
            lastEv.t = CaseTimeInSec;
            lastEv.count = (lastEv.count || 1) + 1;
        } else {
            AimsEvents.push({ t: CaseTimeInSec, label: lbl, cat: "drug", count: 1 });
        }
    }
    if (infRate > 0) {
        msg += d.nameStr + " infusion " + infRate + " " + d.infusionUnit + ".";
        AimsEvents.push({ t: CaseTimeInSec, label: d.nameStr + " inf " + infRate, cat: "drug", count: 1 });
    } else if (bolus === 0 && infRate === 0) {
        msg += d.nameStr + " infusion stopped.";
    }

    CaseLogStr2 = CaseLogStr2.concat(FormatTimeStr() + "  " + msg.trim() + "\n");
    RefreshTrendChartIfVisible();
}

function RecordAirwayEvent(label) {
    RecordEvent(label, "airway");
}

function RecordFluids() {
    var parts = [];
    for (var i = 0; i <= 1; i++) {
        var iv = IvAdmin.Iv[i];
        if (iv.fluidStr !== "None") {
            var s = "IV #" + (i + 1) + " " + iv.fluidStr;
            if (iv.infusionRate > 0) s += " @ " + iv.infusionRate + " mL/hr";
            if (iv.bolusAmount > 0) {
                s += " + " + iv.bolusAmount + " mL bolus";
                if (iv.bolusAmount >= 50) {
                    AimsEvents.push({
                        t: CaseTimeInSec,
                        label: iv.fluidStr.split(" ")[0] + " " + iv.bolusAmount + "mL",
                        cat: "fluid"
                    });
                }
            }
            parts.push(s);
        }
    }
    if (parts.length > 0) {
        CaseLogStr2 = CaseLogStr2.concat(FormatTimeStr() + "  " + parts.join("; ") + ".\n");
        RefreshTrendChartIfVisible();
    }
}

function BuildCaseSummaryFooter() {
    var lines = ["\n--- AIMS Case Summary ---"];
    lines.push("Duration: " + FormatTimeStr());
    lines.push(
        "Fluids: LR " + Math.round(PddTlr || 0) + " mL, NS " + Math.round(PddTns || 0) +
        " mL, PL " + Math.round(PddTpl || 0) + " mL, Alb " + Math.round(PddTalb || 0) +
        " mL, PRBC " + Math.round(PddTprbc || 0) + " mL"
    );
    lines.push("EBL: " + Math.round(PddTebl || 0) + " mL | UO: " + Math.round(PddTuo || 0) + " mL");

    if (typeof SimState !== "undefined" && SimState && SimState.case) {
        var comps = SimState.case.triggeredComplications || [];
        var allergens = SimState.case.exposedAllergens || [];
        if (comps.length > 0) lines.push("Complications Triggered: " + comps.join(", "));
        if (allergens.length > 0) lines.push("Allergen Exposures: " + allergens.join(", "));
    }
    return lines.join("\n") + "\n";
}

function DownloadCaseLog() {
    var text = CaseLogStr1 + CaseLogStr2 + BuildCaseSummaryFooter();
    var blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    var safeTitle = (CurrentCase && CurrentCase.title ? CurrentCase.title : "Case").replace(/[^a-z0-9_-]+/gi, "_");
    a.href = url;
    a.download = "Anesthesia_Log_" + safeTitle + ".txt";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

// ============================================================================
// 3. AIMS TREND CHART RENDERER (HIGH-DPI + INTERACTIVE HOVER)
// ============================================================================

function ShortEventLabel(ev) {
    var txt = String(ev.label || "").trim();
    var suffix = (ev.count && ev.count > 1) ? (" x" + ev.count) : "";
    if (ev.cat === "drug") {
        var sp = txt.split(/\s+/);
        if (sp.length >= 2) return sp[0].slice(0, 4) + " " + sp[1].replace(/[a-zA-Z/]+$/, "") + suffix;
    }
    return txt.slice(0, 7) + suffix;
}

function RenderTrendChart(canvas) {
    if (!canvas) return;
    var w = (canvas.parentElement && canvas.parentElement.clientWidth) ? canvas.parentElement.clientWidth : 378;
    var h = (canvas.parentElement && canvas.parentElement.clientHeight) ? canvas.parentElement.clientHeight : 326;
    var dpr = Math.max(window.devicePixelRatio || 1, 3);

    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        canvas.style.width = w + "px";
        canvas.style.height = h + "px";
    }

    var ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, w, h);

    var padL = 28, padR = 26, padT = 24, padB = 42;
    var pw = Math.max(40, w - padL - padR);
    var ph = Math.max(40, h - padT - padB);
    var lastT = AimsSamples.length ? AimsSamples[AimsSamples.length - 1].t : 0;
    var maxT = Math.max(120, Math.ceil(lastT / 60) * 60);

    var maxSbp = 180;
    for (var b = 0; b < AimsBpPoints.length; b++) {
        if (AimsBpPoints[b].sbp > maxSbp) maxSbp = AimsBpPoints[b].sbp;
    }
    var yMax = Math.min(300, Math.max(200, Math.ceil((maxSbp + 10) / 50) * 50));

    function xAt(t) { return padL + (t / maxT) * pw; }
    function yAt(v) { return padT + ph - (Math.max(0, Math.min(yMax, v)) / yMax) * ph; }
    function yMac(m) { return padT + ph - (Math.max(0, Math.min(3.0, m)) / 3.0) * ph; }

    // Horizontal gridlines & left Y-axis
    ctx.font = "10px 'IBM Plex Sans', sans-serif";
    for (var yv = 0; yv <= yMax; yv += 25) {
        var gy = yAt(yv);
        ctx.strokeStyle = (yv % 50 === 0) ? "#222222" : "#121212";
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(padL, gy); ctx.lineTo(w - padR, gy); ctx.stroke();
        if (yv % 50 === 0) {
            ctx.fillStyle = "#7a8594";
            ctx.fillText(String(yv), 3, gy + 3);
        }
    }

    // Right MAC scale
    var hasMac = false;
    for (var mIdx = 0; mIdx < AimsSamples.length; mIdx++) {
        if ((AimsSamples[mIdx].mac || 0) > 0.02) { hasMac = true; break; }
    }
    if (hasMac) {
        ctx.fillStyle = "#B980D0";
        ctx.font = "9px 'IBM Plex Sans', sans-serif";
        for (var mv = 1; mv <= 3; mv++) {
            var my = yMac(mv);
            ctx.fillText(mv + "M", w - padR + 4, my + 3);
        }
    }

    // Time gridlines
    var stepSec = maxT > 900 ? 300 : (maxT > 300 ? 120 : 60);
    ctx.font = "10px 'IBM Plex Sans', sans-serif";
    for (var ts = 0; ts <= maxT; ts += stepSec) {
        var tx = xAt(ts);
        ctx.strokeStyle = "#1a1a1a";
        ctx.beginPath(); ctx.moveTo(tx, padT); ctx.lineTo(tx, padT + ph); ctx.stroke();
        ctx.fillStyle = "#7a8594";
        ctx.fillText(Math.floor(ts / 60) + "m", tx - 6, padT + ph + 12);
    }

    // Legend
    var items = [
        { lbl: "HR",    col: "#28E828" },
        { lbl: "∨/∧ BP", col: "#FF4444" },
        { lbl: "SpO2",  col: "#FFFFFF" },
        { lbl: "EtCO2", col: "#FFE600" },
        { lbl: "MAC",   col: "#B980D0" }
    ];
    var lx = padL;
    ctx.font = "bold 10px 'IBM Plex Sans', sans-serif";
    for (var li = 0; li < items.length; li++) {
        ctx.fillStyle = items[li].col;
        ctx.fillText(items[li].lbl, lx, 14);
        lx += 54;
    }

    if (AimsSamples.length === 0) return;

    function plotLine(key, color, width, mapper, dashed) {
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = width || 1.4;
        if (dashed) ctx.setLineDash([3, 3]);
        ctx.beginPath();
        for (var i = 0; i < AimsSamples.length; i++) {
            var x = xAt(AimsSamples[i].t);
            var y = mapper ? mapper(AimsSamples[i][key] || 0) : yAt(AimsSamples[i][key] || 0);
            if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
        if (AimsSamples.length === 1) {
            var sx = xAt(AimsSamples[0].t);
            var sy = mapper ? mapper(AimsSamples[0][key] || 0) : yAt(AimsSamples[0][key] || 0);
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.arc(sx, sy, 1.8, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }

    if (hasMac) plotLine("mac", "rgba(185,128,208,0.8)", 1.2, yMac, true);
    plotLine("spo2", "rgba(255,255,255,0.85)", 1.3);
    plotLine("etco2", "#FFE600", 1.3);
    plotLine("hr", "#28E828", 1.5);

    // Classic AIMS V/^ Blood Pressure marks
    ctx.lineWidth = 1.2;
    for (var i = 0; i < AimsBpPoints.length; i++) {
        var bp = AimsBpPoints[i];
        var bx = xAt(bp.t);
        var ys = yAt(bp.sbp);
        var yd = yAt(bp.dbp);
        ctx.strokeStyle = "rgba(255,68,68,0.45)";
        ctx.beginPath(); ctx.moveTo(bx, ys); ctx.lineTo(bx, yd); ctx.stroke();

        ctx.strokeStyle = "#FF4444";
        ctx.beginPath();
        ctx.moveTo(bx - 3, ys - 3); ctx.lineTo(bx, ys); ctx.lineTo(bx + 3, ys - 3);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(bx - 3, yd + 3); ctx.lineTo(bx, yd); ctx.lineTo(bx + 3, yd + 3);
        ctx.stroke();
    }

    // Staggered 2-row color-coded event markers
    var catColors = {
        drug: "#62B5E5",
        airway: "#6ECEB2",
        fluid: "#F4A27E",
        milestone: "#FCE300",
        event: "#94A3B8"
    };
    ctx.font = "8.5px 'IBM Plex Sans', sans-serif";
    var rowLastX = [-99, -99];
    for (var e = 0; e < AimsEvents.length; e++) {
        var ev = AimsEvents[e];
        var ex = xAt(ev.t);
        var col = catColors[ev.cat] || catColors.event;
        ctx.strokeStyle = col;
        ctx.beginPath(); ctx.moveTo(ex, padT + ph); ctx.lineTo(ex, padT + ph + 4); ctx.stroke();

        var lbl = ShortEventLabel(ev);
        var row = -1;
        if (ex - rowLastX[0] >= 30) row = 0;
        else if (ex - rowLastX[1] >= 30) row = 1;

        if (row !== -1) {
            rowLastX[row] = ex;
            ctx.fillStyle = col;
            var ly = padT + ph + (row === 0 ? 22 : 33);
            ctx.fillText(lbl, Math.min(w - padR - 24, Math.max(padL, ex - 10)), ly);
        }
    }

    // Hover crosshair & tooltip state
    canvas._aimsState = {
        padL: padL, padR: padR, padT: padT, padB: padB,
        pw: pw, ph: ph, maxT: maxT, yMax: yMax,
        hoverX: canvas._aimsState ? canvas._aimsState.hoverX : null
    };

    if (!canvas._aimsHoverBound) {
        canvas._aimsHoverBound = true;
        canvas.addEventListener("mousemove", function (evt) {
            var st = canvas._aimsState;
            if (!st) return;
            var rect = canvas.getBoundingClientRect();
            var cssW = parseFloat(canvas.style.width) || rect.width;
            st.hoverX = (evt.clientX - rect.left) * (cssW / rect.width);
            RenderTrendChart(canvas);
        });
        canvas.addEventListener("mouseleave", function () {
            if (canvas._aimsState) canvas._aimsState.hoverX = null;
            RenderTrendChart(canvas);
        });
    }

    var hx = canvas._aimsState.hoverX;
    if (hx !== null && hx >= padL && hx <= padL + pw) {
        var targetT = ((hx - padL) / pw) * maxT;
        var bestS = null, bestDist = 1e9;
        for (var si = 0; si < AimsSamples.length; si++) {
            var d = Math.abs(AimsSamples[si].t - targetT);
            if (d < bestDist) { bestDist = d; bestS = AimsSamples[si]; }
        }
        if (bestS) {
            var cx = xAt(bestS.t);
            ctx.save();
            ctx.strokeStyle = "rgba(255,255,255,0.28)";
            ctx.setLineDash([2, 2]);
            ctx.beginPath(); ctx.moveTo(cx, padT); ctx.lineTo(cx, padT + ph); ctx.stroke();
            ctx.restore();

            var bpText = "";
            var bestBp = null, bestBpDist = 20;
            for (var bi = 0; bi < AimsBpPoints.length; bi++) {
                var bd = Math.abs(AimsBpPoints[bi].t - bestS.t);
                if (bd < bestBpDist) { bestBpDist = bd; bestBp = AimsBpPoints[bi]; }
            }
            if (bestBp) bpText = " BP:" + bestBp.sbp + "/" + bestBp.dbp;

            var mMin = Math.floor(bestS.t / 60);
            var mSec = bestS.t % 60;
            var tLbl = mMin + ":" + (mSec < 10 ? "0" : "") + mSec;
            var tip = tLbl + " HR:" + bestS.hr + bpText + " SpO2:" + bestS.spo2 + " EtCO2:" + bestS.etco2 + " MAC:" + bestS.mac.toFixed(2);

            ctx.font = "9.5px 'IBM Plex Sans', sans-serif";
            var tw = Math.min(w - padL - 6, ctx.measureText(tip).width + 10);
            var txBox = Math.min(w - tw - 4, Math.max(padL, cx - tw / 2));
            ctx.fillStyle = "rgba(11, 15, 20, 0.94)";
            ctx.fillRect(txBox, padT + 2, tw, 15);
            ctx.strokeStyle = "#262c38";
            ctx.strokeRect(txBox, padT + 2, tw, 15);
            ctx.fillStyle = "#e2e8f0";
            ctx.fillText(tip, txBox + 5, padT + 13);
        }
    }
}