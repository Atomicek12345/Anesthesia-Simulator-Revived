"use strict";


// 1. SIMSTATE EXTENSION + LEGACY GLOBAL BRIDGE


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


// 2. DATA CAPTURE + AIMS LOGGING


function RefreshTrendChartIfVisible() {
    if (typeof RefreshQuickDockTicker === "function") RefreshQuickDockTicker();
    var c = (typeof $ === "function") ? $("canvasTrendChart") : document.getElementById("canvasTrendChart");
    if (c) RenderTrendChart(c);
}

function FormatTimeStr() {
    if (typeof MakeTimeStr === "function") return MakeTimeStr();
    var sec = Math.max(0, Math.floor(SimState.case.timeInSec || 0));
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
    if (!SimState.case.running || !label) return;
    var cat = category || "event";
    AimsEvents.push({
        t: SimState.case.timeInSec,
        label: String(label),
        cat: cat
    });
    PushTimelineEvent(cat === "drug" ? "drug" : "event", String(label), "", false);
    RefreshTrendChartIfVisible();
}

/**
 * Appends a structured timestamped entry to the capped post-case event timeline.
 * Caps storage at 400 entries and marks diagnostic entries for mid-case blinding.
 * @param {string} kind Category (drug, alarm, lab, surgeon, complication, event).
 * @param {string} label Short headline label.
 * @param {string} detail Optional detail string.
 * @param {boolean} diagOnly True when entry reveals a hidden diagnosis.
 */
function PushTimelineEvent(kind, label, detail, diagOnly) {
    if (typeof SimState === "undefined" || !SimState || !SimState.ui || !label) return;
    if (!Array.isArray(SimState.ui.timelineEvents)) SimState.ui.timelineEvents = [];
    var list = SimState.ui.timelineEvents;
    var sec = Math.max(0, Math.floor(typeof SimState.case.timeInSec === "number" && isFinite(SimState.case.timeInSec) ? SimState.case.timeInSec : 0));
    var mm = Math.floor(sec / 60);
    var ss = sec % 60;
    var timeStr = (mm < 10 ? "0" : "") + mm + ":" + (ss < 10 ? "0" : "") + ss;
    list.push({
        timeSec: sec,
        timeStr: timeStr,
        kind: String(kind || "event"),
        label: String(label),
        detail: detail ? String(detail) : "",
        diagOnly: Boolean(diagOnly)
    });
    if (list.length > 400) {
        list.splice(0, list.length - 400);
    }
}

/**
 * Returns timeline entries filtered by category with optional diagnostic blinding.
 * @param {string} filterKind One of all, drug, alarm, lab, event.
 * @param {boolean} includeDiag True post-case to reveal diagnostic complication names.
 * @return {Array<object>} Filtered shallow list of timeline entries.
 */
function GetFilteredTimelineEvents(filterKind, includeDiag) {
    if (typeof SimState === "undefined" || !SimState || !SimState.ui || !Array.isArray(SimState.ui.timelineEvents)) return [];
    var f = String(filterKind || "all").toLowerCase();
    var out = [];
    var list = SimState.ui.timelineEvents;
    for (var i = 0; i < list.length; i++) {
        var ev = list[i];
        if (!ev) continue;
        if (ev.diagOnly && !includeDiag) continue;
        if (f === "all") {
            out.push(ev);
        } else if (f === "drug" && ev.kind === "drug") {
            out.push(ev);
        } else if (f === "alarm" && ev.kind === "alarm") {
            out.push(ev);
        } else if (f === "lab" && ev.kind === "lab") {
            out.push(ev);
        } else if (f === "event" && (ev.kind === "event" || ev.kind === "surgeon" || ev.kind === "complication")) {
            out.push(ev);
        }
    }
    return out;
}

/**
 * Serializes the filtered event timeline to JSON string.
 * @param {boolean} includeDiag True post-case to include diagnostic entries.
 * @return {string} Pretty-printed JSON report.
 */
function SerializeTimelineJson(includeDiag) {
    var title = (typeof SimState.case.currentCase !== "undefined" && SimState.case.currentCase && SimState.case.currentCase.title) ? SimState.case.currentCase.title : "Case";
    var scoreVal = (typeof SimState.case.score === "number" && isFinite(SimState.case.score)) ? SimState.case.score : 0;
    var possibleVal = (typeof SimState.case.currentCase !== "undefined" && SimState.case.currentCase && SimState.case.currentCase.possiblePoints) ? SimState.case.currentCase.possiblePoints : 1000;
    var events = GetFilteredTimelineEvents("all", Boolean(includeDiag));
    return JSON.stringify({
        caseTitle: title,
        score: scoreVal,
        possiblePoints: possibleVal,
        finalState: (typeof SimState.case.currentState !== "undefined" && SimState.case.currentState) ? SimState.case.currentState.finalState : 0,
        diagnosticIncluded: Boolean(includeDiag),
        events: events
    }, null, 2);
}

/**
 * Escapes a single CSV field safely for spreadsheet import.
 * @param {string|number} val Raw cell value.
 * @return {string} Escaped CSV cell.
 */
function EscapeCsvField(val) {
    var s = String(val === undefined || val === null ? "" : val);
    if (s.indexOf("\"") !== -1 || s.indexOf(",") !== -1 || s.indexOf("\n") !== -1) {
        return "\"" + s.replace(/"/g, "\"\"") + "\"";
    }
    return s;
}

/**
 * Serializes the filtered event timeline to CSV text.
 * @param {boolean} includeDiag True post-case to include diagnostic entries.
 * @return {string} CSV table with header row.
 */
function SerializeTimelineCsv(includeDiag) {
    var events = GetFilteredTimelineEvents("all", Boolean(includeDiag));
    var rows = ["time_sec,time_mmss,kind,label,detail"];
    for (var i = 0; i < events.length; i++) {
        var ev = events[i];
        rows.push([
            EscapeCsvField(ev.timeSec),
            EscapeCsvField(ev.timeStr),
            EscapeCsvField(ev.kind),
            EscapeCsvField(ev.label),
            EscapeCsvField(ev.detail)
        ].join(","));
    }
    return rows.join("\n") + "\n";
}

/**
 * Triggers a browser download of the event timeline in JSON or CSV format.
 * Reuses the tracked downloadRevokeTimer on SimState.ui.
 * @param {string} format Either "json" or "csv".
 */
function DownloadTimelineFile(format) {
    var fmt = (format === "csv") ? "csv" : "json";
    var includeDiag = Boolean(typeof SimState.case.currentState !== "undefined" && SimState.case.currentState && SimState.case.currentState.finalState !== 0);
    var content = (fmt === "csv") ? SerializeTimelineCsv(includeDiag) : SerializeTimelineJson(includeDiag);
    var mime = (fmt === "csv") ? "text/csv;charset=utf-8" : "application/json;charset=utf-8";
    var blob = new Blob([content], { type: mime });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    var safeTitle = (SimState.case.currentCase && SimState.case.currentCase.title ? SimState.case.currentCase.title : "Case").replace(/[^a-z0-9_-]+/gi, "_");
    a.href = url;
    a.download = "Anesthesia_Timeline_" + safeTitle + "." + fmt;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    if (typeof SimState !== "undefined" && SimState && SimState.ui) {
        if (SimState.ui.downloadRevokeTimer != null) {
            clearTimeout(SimState.ui.downloadRevokeTimer);
        }
        SimState.ui.downloadRevokeTimer = setTimeout(function () {
            if (SimState && SimState.ui) SimState.ui.downloadRevokeTimer = null;
            URL.revokeObjectURL(url);
        }, 1000);
    } else {
        URL.revokeObjectURL(url);
    }
}

function RecordBpPoint(sbp, dbp) {
    if (!SimState.case.running || sbp < 30) return;
    AimsBpPoints.push({
        t: SimState.case.timeInSec,
        sbp: Math.round(sbp),
        dbp: Math.round(dbp)
    });
    RefreshTrendChartIfVisible();
}

function RecordSample(force) {
    if (!SimState.case.running || !SimState.case.currentState) return;
    if (!force && (SimState.case.timeInSec - LastAimsSampleSec) < 5) return;

    LastAimsSampleSec = SimState.case.timeInSec;
    AimsSamples.push({
        t: SimState.case.timeInSec,
        hr: Math.round(SimState.hemo.hr || 0),
        spo2: Math.round(SimState.gas.spo2 || 0),
        etco2: Math.round(SimState.gas.etCo2 || 0),
        mac: +(SimState.gas.mac || 0).toFixed(2),
        temp: +(SimState.hemo.temperature || 36.9).toFixed(1)
    });

    // Auto-record continuous ABP every 15s when an arterial line is placed
    if (SimState.monitor.insertedArtLineFlag && (SimState.case.timeInSec - LastArtBpSec) >= 15) {
        LastArtBpSec = SimState.case.timeInSec;
        AimsBpPoints.push({
            t: SimState.case.timeInSec,
            sbp: Math.round(SimState.hemo.abpS || 0),
            dbp: Math.round(SimState.hemo.abpD || 0)
        });
    }

    RefreshTrendChartIfVisible();
}

function RecordHeader() {
    var rhythmDesc = (SimState.monitor.currentHemoWave && SimState.monitor.currentHemoWave.RhythmDescription)
        ? SimState.monitor.currentHemoWave.RhythmDescription
        : "Normal sinus rhythm";

    var line = FormatTimeStr() + "    " + (SimState.case.currentState.recordMsg || "") + "\n";
    line += "ECG: " + rhythmDesc + ",  HR " + SimState.hemo.hr.toFixed(0) + ",  BP " + SimState.hemo.abpS.toFixed(0) + "/" + SimState.hemo.abpD.toFixed(0);
    if (SimState.monitor.connectedFlag) {
        line += ",  FiO2 " + SimState.gas.fiO2.toFixed(0) + ",  RR " + SimState.resp.monRr.toFixed(0) + ",  TV " + SimState.resp.monTv.toFixed(0);
    }
    line += ",  SpO2 " + SimState.gas.spo2.toFixed(0);
    if (SimState.monitor.connectedFlag) {
        line += ",  ET-CO2 " + SimState.gas.etCo2.toFixed(0) + ",  ET-" + SimState.vent.vapStr + " " + SimState.gas.feAgt.toFixed(1) + ",  MAC " + SimState.gas.mac.toFixed(2);
    }

    SimState.ui.caseLogStr2 = SimState.ui.caseLogStr2.concat(line + "\n");
    if (SimState.case.timeInSec > 0 && SimState.case.currentState && SimState.case.currentState.recordMsg) {
        AimsEvents.push({
            t: SimState.case.timeInSec,
            label: SimState.case.currentState.recordMsg,
            cat: "milestone"
        });
    }
    RecordSample(true);
}

function RecordMeds(bAmount, iAmount) {
    var d = DrugInfo.Drugs[SimState.drugs.selectedIndex];
    if (!d) return;

    var bolus = parseFloat(bAmount) || 0;
    var infRate = parseFloat(iAmount) || 0;
    var msg = "";

    if (bolus > 0) {
        var lbl = d.nameStr + " " + bolus + d.bolusUnit;
        msg += d.nameStr + " " + bolus + " " + d.bolusUnit + ". ";
        var lastEv = AimsEvents.length > 0 ? AimsEvents[AimsEvents.length - 1] : null;
        if (lastEv && lastEv.cat === "drug" && lastEv.label === lbl && (SimState.case.timeInSec - lastEv.t) <= 60) {
            lastEv.t = SimState.case.timeInSec;
            lastEv.count = (lastEv.count || 1) + 1;
        } else {
            AimsEvents.push({ t: SimState.case.timeInSec, label: lbl, cat: "drug", count: 1 });
        }
    }
    if (infRate > 0) {
        msg += d.nameStr + " infusion " + infRate + " " + d.infusionUnit + ".";
        AimsEvents.push({ t: SimState.case.timeInSec, label: d.nameStr + " inf " + infRate, cat: "drug", count: 1 });
    } else if (bolus === 0 && infRate === 0) {
        var wasRunning = (arguments.length >= 3) ? Boolean(arguments[2]) : Boolean(d.adminInfusionFlag || d.adminInfusionRate > 0);
        if (wasRunning) {
            msg += d.nameStr + " infusion stopped.";
        }
    }

    if (!msg) return;
    SimState.ui.caseLogStr2 = SimState.ui.caseLogStr2.concat(FormatTimeStr() + "  " + msg.trim() + "\n");
    PushTimelineEvent("drug", d.nameStr, msg.trim(), false);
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
                        t: SimState.case.timeInSec,
                        label: iv.fluidStr.split(" ")[0] + " " + iv.bolusAmount + "mL",
                        cat: "fluid"
                    });
                }
            }
            parts.push(s);
        }
    }
    if (parts.length > 0) {
        SimState.ui.caseLogStr2 = SimState.ui.caseLogStr2.concat(FormatTimeStr() + "  " + parts.join("; ") + ".\n");
        RefreshTrendChartIfVisible();
    }
}

function BuildCaseSummaryFooter(includeDiagnostics) {
    var showDiag = (typeof includeDiagnostics === "boolean")
        ? includeDiagnostics
        : Boolean(SimState.case.currentState && SimState.case.currentState.finalState !== 0);
    var lines = ["\n--- AIMS Case Summary ---"];
    lines.push("Duration: " + FormatTimeStr());
    lines.push(
        "Fluids: LR " + Math.round(SimState.fluids.totalLr || 0) + " mL, NS " + Math.round(SimState.fluids.totalNs || 0) +
        " mL, PL " + Math.round(SimState.fluids.totalPl || 0) + " mL, Alb " + Math.round(SimState.fluids.totalAlb || 0) +
        " mL, PRBC " + Math.round(SimState.fluids.totalPrbc || 0) + " mL"
    );
    lines.push("EBL: " + Math.round(SimState.fluids.totalEbl || 0) + " mL | UO: " + Math.round(SimState.fluids.totalUo || 0) + " mL");

    if (showDiag && typeof SimState !== "undefined" && SimState && SimState.case) {
        var comps = SimState.case.triggeredComplications || [];
        var allergens = SimState.case.exposedAllergens || [];
        if (comps.length > 0) lines.push("Complications Triggered: " + comps.join(", "));
        if (allergens.length > 0) lines.push("Allergen Exposures: " + allergens.join(", "));
    }
    return lines.join("\n") + "\n";
}

function DownloadCaseLog() {
    var text = SimState.ui.caseLogStr1 + SimState.ui.caseLogStr2 + BuildCaseSummaryFooter(Boolean(SimState.case.currentState && SimState.case.currentState.finalState !== 0));
    var blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    var safeTitle = (SimState.case.currentCase && SimState.case.currentCase.title ? SimState.case.currentCase.title : "Case").replace(/[^a-z0-9_-]+/gi, "_");
    a.href = url;
    a.download = "Anesthesia_Log_" + safeTitle + ".txt";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    if (typeof SimState !== "undefined" && SimState && SimState.ui) {
        if (SimState.ui.downloadRevokeTimer != null) {
            clearTimeout(SimState.ui.downloadRevokeTimer);
        }
        SimState.ui.downloadRevokeTimer = setTimeout(function () {
            if (SimState && SimState.ui) SimState.ui.downloadRevokeTimer = null;
            URL.revokeObjectURL(url);
        }, 1000);
    } else {
        URL.revokeObjectURL(url);
    }
}

/**
 * Escapes text for safe insertion into generated HTML and SVG record output.
 * @param {string|number} val Raw value.
 * @return {string} HTML-escaped string.
 */
function EscapeHtmlRecord(val) {
    return String(val === undefined || val === null ? "" : val)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

/**
 * Builds a self-contained inline SVG trend plot for printable anesthetic records.
 * @return {string} SVG markup string representing HR, BP, SpO2, EtCO2, and MAC trends.
 */
function BuildPrintableTrendSvg() {
    var w = 720;
    var h = 220;
    var padL = 36;
    var padR = 36;
    var padT = 22;
    var padB = 34;
    var pw = w - padL - padR;
    var ph = h - padT - padB;
    var samples = Array.isArray(AimsSamples) ? AimsSamples : [];
    var bps = Array.isArray(AimsBpPoints) ? AimsBpPoints : [];
    var evs = Array.isArray(AimsEvents) ? AimsEvents : [];
    var lastT = samples.length > 0 ? (samples[samples.length - 1].t || 0) : (SimState.case.timeInSec || 0);
    var maxT = Math.max(120, Math.ceil(lastT / 60) * 60);
    var maxSbp = 180;
    for (var b = 0; b < bps.length; b++) {
        if (bps[b] && bps[b].sbp > maxSbp) maxSbp = bps[b].sbp;
    }
    var yMax = Math.min(300, Math.max(200, Math.ceil((maxSbp + 10) / 50) * 50));

    function xAt(t) { return padL + (Math.max(0, Math.min(maxT, t)) / maxT) * pw; }
    function yAt(v) { return padT + ph - (Math.max(0, Math.min(yMax, v)) / yMax) * ph; }
    function yMac(m) { return padT + ph - (Math.max(0, Math.min(3.0, m)) / 3.0) * ph; }

    var parts = [
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" width="100%" style="height:auto;display:block;background:#ffffff;border:1px solid #cbd5e1;font-family:Arial,sans-serif;">'
    ];
    for (var yv = 0; yv <= yMax; yv += 50) {
        var gy = yAt(yv).toFixed(1);
        parts.push('<line x1="' + padL + '" y1="' + gy + '" x2="' + (w - padR) + '" y2="' + gy + '" stroke="#e2e8f0" stroke-width="1"/>');
        parts.push('<text x="4" y="' + (parseFloat(gy) + 3).toFixed(1) + '" font-size="9" fill="#475569">' + yv + '</text>');
    }
    var stepSec = maxT > 900 ? 300 : (maxT > 300 ? 120 : 60);
    for (var ts = 0; ts <= maxT; ts += stepSec) {
        var tx = xAt(ts).toFixed(1);
        parts.push('<line x1="' + tx + '" y1="' + padT + '" x2="' + tx + '" y2="' + (padT + ph) + '" stroke="#f1f5f9" stroke-width="1"/>');
        parts.push('<text x="' + (parseFloat(tx) - 6).toFixed(1) + '" y="' + (padT + ph + 13) + '" font-size="9" fill="#475569">' + Math.floor(ts / 60) + 'm</text>');
    }
    parts.push('<rect x="' + padL + '" y="' + padT + '" width="' + pw + '" height="' + ph + '" fill="none" stroke="#94a3b8" stroke-width="1"/>');

    function poly(key, stroke, width, dash, mapper) {
        if (samples.length === 0) return "";
        var pts = [];
        for (var i = 0; i < samples.length; i++) {
            var sx = xAt(samples[i].t || 0).toFixed(1);
            var sy = (mapper ? mapper(samples[i][key] || 0) : yAt(samples[i][key] || 0)).toFixed(1);
            pts.push(sx + "," + sy);
        }
        return '<polyline fill="none" stroke="' + stroke + '" stroke-width="' + width + '"' + (dash ? ' stroke-dasharray="' + dash + '"' : "") + ' points="' + pts.join(" ") + '"/>';
    }

    parts.push(poly("mac", "#7c3aed", 1.3, "4,3", yMac));
    parts.push(poly("spo2", "#0f766e", 1.5, "", null));
    parts.push(poly("etco2", "#b45309", 1.4, "", null));
    parts.push(poly("hr", "#15803d", 1.8, "", null));

    for (var bi = 0; bi < bps.length; bi++) {
        var bp = bps[bi];
        if (!bp) continue;
        var bx = xAt(bp.t || 0);
        var ys = yAt(bp.sbp || 0);
        var yd = yAt(bp.dbp || 0);
        parts.push('<line x1="' + bx.toFixed(1) + '" y1="' + ys.toFixed(1) + '" x2="' + bx.toFixed(1) + '" y2="' + yd.toFixed(1) + '" stroke="#dc2626" stroke-width="1" stroke-opacity="0.5"/>');
        parts.push('<polyline fill="none" stroke="#dc2626" stroke-width="1.3" points="' + (bx - 3).toFixed(1) + ',' + (ys - 3).toFixed(1) + ' ' + bx.toFixed(1) + ',' + ys.toFixed(1) + ' ' + (bx + 3).toFixed(1) + ',' + (ys - 3).toFixed(1) + '"/>');
        parts.push('<polyline fill="none" stroke="#dc2626" stroke-width="1.3" points="' + (bx - 3).toFixed(1) + ',' + (yd + 3).toFixed(1) + ' ' + bx.toFixed(1) + ',' + yd.toFixed(1) + ' ' + (bx + 3).toFixed(1) + ',' + (yd + 3).toFixed(1) + '"/>');
    }

    for (var ei = 0; ei < Math.min(evs.length, 40); ei++) {
        var ev = evs[ei];
        if (!ev) continue;
        var ex = xAt(ev.t || 0).toFixed(1);
        parts.push('<line x1="' + ex + '" y1="' + (padT + ph) + '" x2="' + ex + '" y2="' + (padT + ph + 4) + '" stroke="#1e293b" stroke-width="1"/>');
    }

    parts.push('<text x="' + padL + '" y="14" font-size="10" font-weight="bold" fill="#15803d">HR</text>');
    parts.push('<text x="' + (padL + 36) + '" y="14" font-size="10" font-weight="bold" fill="#dc2626">BP (v/^)</text>');
    parts.push('<text x="' + (padL + 98) + '" y="14" font-size="10" font-weight="bold" fill="#0f766e">SpO2</text>');
    parts.push('<text x="' + (padL + 144) + '" y="14" font-size="10" font-weight="bold" fill="#b45309">EtCO2</text>');
    parts.push('<text x="' + (padL + 194) + '" y="14" font-size="10" font-weight="bold" fill="#7c3aed">MAC (right 0-3)</text>');
    parts.push('<text x="' + (w - padR + 4) + '" y="' + (yMac(3) + 3).toFixed(1) + '" font-size="9" fill="#7c3aed">3M</text>');
    parts.push('<text x="' + (w - padR + 4) + '" y="' + (yMac(2) + 3).toFixed(1) + '" font-size="9" fill="#7c3aed">2M</text>');
    parts.push('<text x="' + (w - padR + 4) + '" y="' + (yMac(1) + 3).toFixed(1) + '" font-size="9" fill="#7c3aed">1M</text>');
    if (samples.length === 0) {
        parts.push('<text x="' + (w / 2) + '" y="' + (padT + ph / 2) + '" text-anchor="middle" font-size="11" fill="#64748b">No trend samples recorded yet</text>');
    }
    parts.push("</svg>");
    return parts.join("");
}

/**
 * Generates a standalone printable HTML anesthetic record with trend SVG and timeline.
 * @param {boolean} includeDiag True post-case to reveal diagnostic complication entries.
 * @return {string} Complete HTML document string safe for download or preview.
 */
function BuildPrintableRecordHtml(includeDiag) {
    var c = (SimState && SimState.case && SimState.case.currentCase) ? SimState.case.currentCase : null;
    var title = (c && c.title) ? c.title : "Anevia Simulator Case";
    var lbm = (c && c.leanBodyMass) ? c.leanBodyMass : 70;
    var scoreVal = (SimState && SimState.case && typeof SimState.case.score === "number") ? SimState.case.score : 0;
    var possibleVal = (c && c.possiblePoints) ? c.possiblePoints : 1000;
    var grade = (SimState && SimState.case && SimState.case.gradeStr) ? SimState.case.gradeStr : "Incomplete";
    var samples = Array.isArray(AimsSamples) ? AimsSamples : [];
    var events = GetFilteredTimelineEvents("all", Boolean(includeDiag));

    var minHr = 999, maxHr = 0, minSpo2 = 999, minTemp = 999, maxTemp = 0;
    for (var i = 0; i < samples.length; i++) {
        var s = samples[i];
        if (!s) continue;
        if (s.hr > 0 && s.hr < minHr) minHr = s.hr;
        if (s.hr > maxHr) maxHr = s.hr;
        if (s.spo2 > 0 && s.spo2 < minSpo2) minSpo2 = s.spo2;
        if (s.temp > 0 && s.temp < minTemp) minTemp = s.temp;
        if (s.temp > maxTemp) maxTemp = s.temp;
    }

    var rowHtml = [];
    for (var j = 0; j < events.length; j++) {
        var ev = events[j];
        rowHtml.push(
            "<tr><td>" + EscapeHtmlRecord(ev.timeStr || "00:00") + "</td>" +
            "<td>" + EscapeHtmlRecord(String(ev.kind || "event").toUpperCase()) + "</td>" +
            "<td>" + EscapeHtmlRecord(ev.label || "") + "</td>" +
            "<td>" + EscapeHtmlRecord(ev.detail || "") + "</td></tr>"
        );
    }
    if (rowHtml.length === 0) {
        rowHtml.push('<tr><td colspan="4" style="color:#64748b">No timeline events recorded.</td></tr>');
    }

    var footerLines = BuildCaseSummaryFooter(Boolean(includeDiag)).trim().replace(/\n/g, "<br/>");
    return '<!doctype html><html lang="en"><head><meta charset="utf-8"/>' +
        "<title>Anesthetic Record - " + EscapeHtmlRecord(title) + "</title>" +
        "<style>" +
        "body{font-family:Arial,Helvetica,sans-serif;color:#111827;background:#ffffff;margin:20px;font-size:12px;line-height:1.35;}" +
        "h1{font-size:18px;margin:0 0 4px 0;border-bottom:2px solid #0f172a;padding-bottom:6px;}" +
        ".meta{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:10px 0 12px 0;padding:8px;border:1px solid #cbd5e1;background:#f8fafc;}" +
        ".meta b{display:block;font-size:10px;text-transform:uppercase;color:#475569;}" +
        "h2{font-size:12px;text-transform:uppercase;letter-spacing:0.04em;margin:14px 0 6px 0;color:#0f172a;border-bottom:1px solid #cbd5e1;padding-bottom:3px;}" +
        "table{width:100%;border-collapse:collapse;font-size:11px;}" +
        "th,td{border:1px solid #cbd5e1;padding:4px 6px;text-align:left;vertical-align:top;}" +
        "th{background:#f1f5f9;font-size:10px;text-transform:uppercase;color:#334155;}" +
        ".foot{margin-top:12px;font-size:11px;padding:8px;border:1px solid #cbd5e1;background:#f8fafc;}" +
        ".disc{margin-top:10px;font-size:10px;color:#64748b;}" +
        "@media print{body{margin:8mm;}}" +
        "</style></head><body>" +
        "<h1>Anesthetic Record - " + EscapeHtmlRecord(title) + "</h1>" +
        '<div class="meta">' +
        "<div><b>Duration</b>" + EscapeHtmlRecord(FormatTimeStr()) + "</div>" +
        "<div><b>LBM / Score</b>" + EscapeHtmlRecord(lbm + " kg / " + scoreVal + " / " + possibleVal) + "</div>" +
        "<div><b>Grade</b>" + EscapeHtmlRecord(grade) + "</div>" +
        "<div><b>HR / SpO2 / Temp</b>" + EscapeHtmlRecord((minHr < 999 ? minHr + "-" + maxHr : "--") + " bpm / min " + (minSpo2 < 999 ? minSpo2 + "%" : "--") + " / " + (minTemp < 999 ? minTemp.toFixed(1) + "-" + maxTemp.toFixed(1) + " C" : "--")) + "</div>" +
        "</div>" +
        "<h2>Vital Signs Trend</h2>" +
        BuildPrintableTrendSvg() +
        "<h2>Chronological Event Timeline</h2>" +
        "<table><thead><tr><th style=\"width:58px\">Time</th><th style=\"width:88px\">Type</th><th style=\"width:180px\">Event</th><th>Detail</th></tr></thead><tbody>" +
        rowHtml.join("") +
        "</tbody></table>" +
        '<div class="foot">' + footerLines + "</div>" +
        '<div class="disc">For education only. Not for clinical use. Generated by Anevia Simulator.</div>' +
        "</body></html>";
}

/**
 * Downloads the standalone printable HTML anesthetic record file.
 * Reuses the tracked downloadRevokeTimer on SimState.ui.
 */
function DownloadPrintableRecord() {
    var includeDiag = Boolean(SimState && SimState.case && SimState.case.currentState && SimState.case.currentState.finalState !== 0);
    var html = BuildPrintableRecordHtml(includeDiag);
    var blob = new Blob([html], { type: "text/html;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    var safeTitle = (SimState.case.currentCase && SimState.case.currentCase.title ? SimState.case.currentCase.title : "Case").replace(/[^a-z0-9_-]+/gi, "_");
    a.href = url;
    a.download = "Anesthesia_Record_" + safeTitle + ".html";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    if (typeof SimState !== "undefined" && SimState && SimState.ui) {
        if (SimState.ui.downloadRevokeTimer != null) clearTimeout(SimState.ui.downloadRevokeTimer);
        SimState.ui.downloadRevokeTimer = setTimeout(function () {
            if (SimState && SimState.ui) SimState.ui.downloadRevokeTimer = null;
            URL.revokeObjectURL(url);
        }, 1000);
    } else {
        URL.revokeObjectURL(url);
    }
}


// 3. AIMS TREND CHART RENDERER (HIGH-DPI + INTERACTIVE HOVER)


function ShortEventLabel(ev) {
    var txt = String(ev.label || "").trim();
    var suffix = (ev.count && ev.count > 1) ? (" x" + ev.count) : "";
    if (ev.cat === "drug") {
        var sp = txt.split(/\s+/);
        if (sp.length >= 2) return sp[0].slice(0, 4) + " " + sp[1] + suffix;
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

    var padL = 28, padR = 26, padT = 24, padB = 52;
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

    // Horizontal gridlines + left Y-axis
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
        event: "#868d98"
    };
    ctx.font = "8.5px 'IBM Plex Sans', sans-serif";
    var rowRightEdge = [-999, -999, -999];
    var rowOffsets = [23, 35, 47];
    var labelGap = 6;
    var maxRight = w - padR;
    for (var e = 0; e < AimsEvents.length; e++) {
        var ev = AimsEvents[e];
        var ex = xAt(ev.t);
        var col = catColors[ev.cat] || catColors.event;
        ctx.strokeStyle = col;
        ctx.beginPath(); ctx.moveTo(ex, padT + ph); ctx.lineTo(ex, padT + ph + 4); ctx.stroke();

        var lbl = ShortEventLabel(ev);
        var textW = ctx.measureText(lbl).width;
        var drawX = Math.max(padL, Math.min(maxRight - textW, ex - 6));
        var row = -1;
        for (var rIdx = 0; rIdx < rowRightEdge.length; rIdx++) {
            if (drawX >= rowRightEdge[rIdx] + labelGap) {
                row = rIdx;
                break;
            }
        }

        if (row !== -1) {
            rowRightEdge[row] = drawX + textW;
            ctx.fillStyle = col;
            ctx.fillText(lbl, drawX, padT + ph + rowOffsets[row]);
        }
    }

    // Hover crosshair + tooltip state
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
            if (!(rect.width > 0)) return;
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
            ctx.fillStyle = "#e9eaed";
            ctx.fillText(tip, txBox + 5, padT + 13);
        }
    }
}