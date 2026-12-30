"use strict";

// 1. SIMSTATE ALARM STATE & LEGACY BRIDGE

var _fallbackAlarmState = null;
var _activeAlarmBurst = null;
var _alarmResumePending = false;

var ALARM_CONFIG_STORAGE_KEY = "anesthSimAlarmConfig_v1";

function LoadAlarmConfig() {
    var cfg = {
        alarmVolume: 0.8,
        limitsByCategory: {},
        behavior: {
            validationDelaySec: 2,
            escalatePersistent: false,
            neonatalO2Warn: true,
            xMacWarn: true,
            stAlarmEnabled: true
        }
    };
    try {
        var raw = localStorage.getItem(ALARM_CONFIG_STORAGE_KEY);
        if (raw) {
            var parsed = JSON.parse(raw);
            if (parsed && typeof parsed === "object") {
                if (typeof parsed.alarmVolume === "number" && isFinite(parsed.alarmVolume)) {
                    cfg.alarmVolume = Math.max(0.1, Math.min(1.0, parsed.alarmVolume));
                }
                if (parsed.limitsByCategory && typeof parsed.limitsByCategory === "object") {
                    var cats = ["neonatal", "pediatric", "adult", "elderly"];
                    for (var ci = 0; ci < cats.length; ci++) {
                        var ck = cats[ci];
                        var src = parsed.limitsByCategory[ck];
                        if (src && typeof src === "object") {
                            var clean = {};
                            for (var lk in src) {
                                if (Object.prototype.hasOwnProperty.call(src, lk) &&
                                    lk !== "fio2High" &&
                                    typeof src[lk] === "number" && isFinite(src[lk])) {
                                    clean[lk] = src[lk];
                                }
                            }
                            if (Object.keys(clean).length > 0) cfg.limitsByCategory[ck] = clean;
                        }
                    }
                }
                if (parsed.behavior && typeof parsed.behavior === "object") {
                    var b = parsed.behavior;
                    if (typeof b.validationDelaySec === "number" && isFinite(b.validationDelaySec)) {
                        cfg.behavior.validationDelaySec = Math.max(0, Math.min(10, b.validationDelaySec));
                    }
                    if (typeof b.escalatePersistent === "boolean") cfg.behavior.escalatePersistent = b.escalatePersistent;
                    if (typeof b.neonatalO2Warn === "boolean") cfg.behavior.neonatalO2Warn = b.neonatalO2Warn;
                    if (typeof b.xMacWarn === "boolean") cfg.behavior.xMacWarn = b.xMacWarn;
                    if (typeof b.stAlarmEnabled === "boolean") cfg.behavior.stAlarmEnabled = b.stAlarmEnabled;
                }
            }
        }
    } catch (e) {}
    return cfg;
}

function SaveAlarmConfigFromState(al) {
    if (!al) return;
    try {
        var beh = al.behavior || {};
        var payload = {
            alarmVolume: (typeof al.alarmVolume === "number" && isFinite(al.alarmVolume)) ? al.alarmVolume : 0.8,
            limitsByCategory: al.limitsByCategory || {},
        behavior: {
                validationDelaySec: (typeof beh.validationDelaySec === "number" && isFinite(beh.validationDelaySec)) ? beh.validationDelaySec : 2,
                escalatePersistent: Boolean(beh.escalatePersistent),
                neonatalO2Warn: beh.neonatalO2Warn !== false,
                xMacWarn: beh.xMacWarn !== false,
                stAlarmEnabled: beh.stAlarmEnabled !== false
            }
        };
        localStorage.setItem(ALARM_CONFIG_STORAGE_KEY, JSON.stringify(payload));
    } catch (e) {}
}

function CreateDefaultAlarmState() {
    var saved = LoadAlarmConfig();
    return {
        pausedUntilSec: 0,
        apneaSec: 0,
        co2ApneaSec: 0,
        lastPlayTime: 0,
        lastPrio: "",
        activeAlarms: [],
        cachedBpSys: NaN,
        cachedBpMean: NaN,
        noPerfusionSec: 0,
        abpNoPulseSec: 0,
        spo2NoPerfConfirmed: false,
        abpNoPulseConfirmed: false,
        simPausedAtMs: 0,
        loopStopped: false,
        burstEndCtxTime: 0,
        lastEvalCaseSec: NaN,
        alarmVolume: saved.alarmVolume,
        limitsByCategory: saved.limitsByCategory,
        behavior: saved.behavior,
        conditionStartMs: {},
        conditionStartSec: {},
        ackedKeys: {},
        lastAckAtSec: -1,
        lastAckPrioRank: 0,
        lastAckKeys: [],
        prevActiveMap: {},
        alarmHistory: [],
        ventActiveEver: false,
        agentActiveEver: false,
        cycleIndex: 0,
        cycleLastCaseSec: 0,
        catAudioIdx: 0,
        lastPlayedCatByPrio: {},
        pendingAudioKey: "",
        pendingAudioCat: "",
        pendingAudioPrio: "",
        xMacWashoutAcked: false,
        lastXMacDial: 0,
        arrRelearnUntilSec: 10,
        lastArrRhythm: "Sinus1",
        scioWarmupDone: false,
        scioWarmupUntilSec: -1,
        scioLastZeroSec: -1,
        scioZeroUntilSec: -1,
        prevConnected: false
    };
}

function IsSimPaused() {
    var mon = $("divMonitor");
    var al = EnsureAlarmState();
    return Boolean(
        (mon && mon.classList.contains("sim-paused")) ||
        al.loopStopped
    );
}

/**
 * Returns the live SimState.alarms object, initializing missing fields with safe defaults.
 * @returns {object} Active SimState alarm state container.
 */
function EnsureAlarmState() {
    if (typeof SimState === "undefined" || !SimState) {
        if (!_fallbackAlarmState) {
            _fallbackAlarmState = CreateDefaultAlarmState();
        }
        return _fallbackAlarmState;
    }
    if (!SimState.alarms) {
        SimState.alarms = _fallbackAlarmState || CreateDefaultAlarmState();
        _fallbackAlarmState = null;
    }
    var al = SimState.alarms;
    if (typeof al.alarmVolume !== "number" || !al.limitsByCategory) {
        var saved = LoadAlarmConfig();
        if (typeof al.alarmVolume !== "number") al.alarmVolume = saved.alarmVolume;
        if (!al.limitsByCategory) al.limitsByCategory = saved.limitsByCategory;
        if (!al.behavior) al.behavior = saved.behavior;
    }
    if (!al.behavior) al.behavior = { validationDelaySec: 2, escalatePersistent: false, neonatalO2Warn: true, xMacWarn: true, stAlarmEnabled: true };
    if (!al.conditionStartMs) al.conditionStartMs = {};
    if (!al.conditionStartSec) al.conditionStartSec = {};
    if (!al.ackedKeys) al.ackedKeys = {};
    if (!al.prevActiveMap) al.prevActiveMap = {};
    if (!Array.isArray(al.alarmHistory)) al.alarmHistory = [];
    if (!Array.isArray(al.activeAlarms)) al.activeAlarms = [];
    if (typeof al.pausedUntilSec !== "number" || !isFinite(al.pausedUntilSec)) al.pausedUntilSec = 0;
    if (typeof al.apneaSec !== "number" || !isFinite(al.apneaSec)) al.apneaSec = 0;
    if (typeof al.co2ApneaSec !== "number" || !isFinite(al.co2ApneaSec)) al.co2ApneaSec = 0;
    if (typeof al.lastPlayTime !== "number" || !isFinite(al.lastPlayTime)) al.lastPlayTime = 0;
    if (typeof al.noPerfusionSec !== "number" || !isFinite(al.noPerfusionSec)) al.noPerfusionSec = 0;
    if (typeof al.abpNoPulseSec !== "number" || !isFinite(al.abpNoPulseSec)) al.abpNoPulseSec = 0;
    if (typeof al.cycleIndex !== "number") al.cycleIndex = 0;
    if (typeof al.cycleLastCaseSec !== "number") al.cycleLastCaseSec = 0;
    if (typeof al.catAudioIdx !== "number") al.catAudioIdx = 0;
    if (!al.lastPlayedCatByPrio) al.lastPlayedCatByPrio = {};
    if (typeof al.pendingAudioKey !== "string") al.pendingAudioKey = "";
    if (typeof al.pendingAudioCat !== "string") al.pendingAudioCat = "";
    if (typeof al.pendingAudioPrio !== "string") al.pendingAudioPrio = "";
    return al;
}

Object.defineProperty(window, "ActiveAlarms", {
    enumerable: true,
    configurable: true,
    get: function () { return EnsureAlarmState().activeAlarms; },
    set: function (val) { EnsureAlarmState().activeAlarms = val; }
});

function ReadMonitorNum(id) {
    var el = $(id);
    if (!el || el.offsetParent === null) return NaN;
    var v = parseFloat(el.textContent);
    return isFinite(v) ? v : NaN;
}

function FormatAlarmClockStr(sec) {
    var s = Math.max(0, Math.floor(sec || 0));
    var mm = Math.floor(s / 60);
    var ss = s % 60;
    return (mm < 10 ? "0" : "") + mm + ":" + (ss < 10 ? "0" : "") + ss;
}

function PushAlarmHistoryEntry(al, eventType, prio, msg) {
    if (!al) return;
    if (!Array.isArray(al.alarmHistory)) al.alarmHistory = [];
    var cleanMsg = String(msg || "").replace(/^[!*]+\s*|\s*[!*]+$/g, "");
    al.alarmHistory.unshift({
        timeStr: FormatAlarmClockStr(typeof SimState.case.timeInSec === "number" ? SimState.case.timeInSec : 0),
        event: eventType,
        prio: prio || "low",
        msg: cleanMsg
    });
    if (al.alarmHistory.length > 100) {
        al.alarmHistory.length = 100;
    }
    if (eventType === "ON" && (prio === "high" || prio === "medium" || prio === "low") && typeof PushTimelineEvent === "function") {
        var prioLabel = (prio === "high") ? "HIGH: " : ((prio === "medium") ? "MED: " : "LOW: ");
        PushTimelineEvent("alarm", prioLabel + cleanMsg, "", false);
    }
}


// 2. IEC 60601-1-8 MELODIC ALARM AUDIO SYNTHESIZER


var IEC_NOTES = {
    C4: 261.63, D4: 293.67, E4: 329.63, F4: 349.23,
    Fs4: 369.99, G4: 392.00, A4: 440.00, B4: 493.88, C5: 523.25
};

var IEC_MELODIES = {
    general:     { low: ["C4", "E4"], med: ["C4", "C4", "C4"], high: ["C4", "C4", "C4", "C4", "C4"] },
    oxygen:      { low: ["C5", "B4"], med: ["C5", "B4", "A4"], high: ["C5", "B4", "A4", "G4", "F4"] },
    cardiac:     { low: ["C4", "E4"], med: ["C4", "E4", "G4"], high: ["C4", "E4", "G4", "G4", "C5"] },
    ventilation: { low: ["C4", "A4"], med: ["C4", "A4", "F4"], high: ["C4", "A4", "F4", "A4", "F4"] },
    temperature: { low: ["C4", "D4"], med: ["C4", "D4", "E4"], high: ["C4", "D4", "E4", "F4", "G4"] },
    perfusion:   { low: ["C4", "Fs4"], med: ["C4", "Fs4", "C4"], high: ["C4", "Fs4", "C4", "C4", "Fs4"] }
};

function StopActiveAlarmBurst(immediate) {
    var al = EnsureAlarmState();
    al.burstEndCtxTime = 0;
    if (!_activeAlarmBurst) return;

    var burst = _activeAlarmBurst;
    _activeAlarmBurst = null;

    var hasCtx = (typeof SynthAudioCtx !== "undefined" && SynthAudioCtx);
    try {
        if (hasCtx && burst.gain) {
            var now = SynthAudioCtx.currentTime;
            burst.gain.gain.cancelScheduledValues(now);
            if (immediate) {
                burst.gain.gain.setValueAtTime(0, now);
                burst.gain.disconnect();
            } else {
                burst.gain.gain.setValueAtTime(Math.max(burst.gain.gain.value, 0.0001), now);
                burst.gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.015);
            }
        }
        if (burst.oscs) {
            var stopAt = hasCtx ? (SynthAudioCtx.currentTime + (immediate ? 0 : 0.025)) : 0;
            for (var i = 0; i < burst.oscs.length; i++) {
                try { burst.oscs[i].stop(stopAt); } catch (e) {}
            }
        }
    } catch (e) {}
}

/**
 * Updates the ECG arrhythmia badge text and priority color class.
 * @param {string} code Arrhythmia code string.
 * @param {string} prio Alarm priority ("high", "medium", "low", or "").
 */
function UpdateEcgArrBadge(code, prio) {
    if (typeof SimState !== "undefined" && SimState && SimState.monitor) {
        SimState.monitor.ecgArrCode = code || "";
        SimState.monitor.ecgArrPrio = prio || "";
    }
    var badge = (typeof $ === "function") ? $("txtArrCode") : null;
    if (!badge) return;
    badge.textContent = code || "";
    badge.classList.remove("arr-high", "arr-medium", "arr-low");
    if (prio === "high") badge.classList.add("arr-high");
    else if (prio === "medium") badge.classList.add("arr-medium");
    else if (prio === "low") badge.classList.add("arr-low");
}

function ResetAlarms() {
    StopActiveAlarmBurst(false);
    var prev = (typeof SimState !== "undefined" && SimState && SimState.alarms)
        ? SimState.alarms
        : _fallbackAlarmState;
    var keepLoopStopped = prev ? Boolean(prev.loopStopped) : false;

    var fresh = CreateDefaultAlarmState();
    fresh.loopStopped = keepLoopStopped;

    if (typeof SimState !== "undefined" && SimState) {
        SimState.alarms = fresh;
        _fallbackAlarmState = null;
    } else {
        _fallbackAlarmState = fresh;
    }
    UpdateEcgArrBadge("", "");
    ClearAlarmClasses();
    UpdateAlarmHeaderUi();
}

function AcknowledgeAlarms() {
    if (!SimState.case.running || IsSimPaused()) return;
    if (typeof EnsureAudioCtx === "function") { EnsureAudioCtx(); }
    var al = EnsureAlarmState();
    var rank = { high: 3, medium: 2, low: 1 };
    var hasActive = al.activeAlarms && al.activeAlarms.length > 0;
    var isCurrentlySilenced = al.pausedUntilSec > SimState.case.timeInSec;

    // Check if there are unacknowledged active alarms
    var hasUnacked = false;
    if (hasActive) {
        for (var i = 0; i < al.activeAlarms.length; i++) {
            if (!al.ackedKeys[al.activeAlarms[i].key]) {
                hasUnacked = true;
                break;
            }
        }
    }

    if (isCurrentlySilenced && !hasUnacked) {
        // Re-enable alarm audio immediately
        al.pausedUntilSec = 0;
    } else {
        // Drager Acknowledge: silence 120s, record acked keys & max priority for breakthrough
        al.pausedUntilSec = SimState.case.timeInSec + 120;
        al.lastAckAtSec = SimState.case.timeInSec;
        var maxRank = 0;
        var ackList = [];
        if (hasActive) {
            for (var j = 0; j < al.activeAlarms.length; j++) {
                var a = al.activeAlarms[j];
                al.ackedKeys[a.key] = true;
                if (a.key === "xmac_low") {
                    al.xMacWashoutAcked = true;
                }
                ackList.push(a.key);
                if ((rank[a.prio] || 0) > maxRank) maxRank = rank[a.prio] || 0;
            }
            PushAlarmHistoryEntry(al, "ACK", al.activeAlarms[0].prio, al.activeAlarms[0].msg);
        }
        al.lastAckKeys = ackList;
        al.lastAckPrioRank = maxRank;
        StopActiveAlarmBurst(false);
    }
    UpdateAlarmHeaderUi();
}

function ToggleAlarmPause() {
    AcknowledgeAlarms();
}

function PlayIecNote(freq, startTime, durationSec, gainLevel, targetDest, oscCollector) {
    if (typeof SynthAudioCtx === "undefined" || !SynthAudioCtx || SynthAudioCtx.state !== "running") return;
    var harmonics = [
        { mult: 1, amp: 0.45 },
        { mult: 2, amp: 0.72 },
        { mult: 3, amp: 0.40 },
        { mult: 4, amp: 0.22 }
    ];
    var master = SynthAudioCtx.createGain();
    var filter = SynthAudioCtx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(3200, startTime);

    master.gain.value = 0;
    master.gain.setValueAtTime(0.0001, startTime);
    master.gain.linearRampToValueAtTime(gainLevel, startTime + 0.008);
    master.gain.setValueAtTime(gainLevel, startTime + durationSec - 0.014);
    master.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

    filter.connect(master);
    master.connect(targetDest || (typeof GetAudioMasterDest === "function" ? GetAudioMasterDest() : null) || SynthAudioCtx.destination);

    for (var i = 0; i < harmonics.length; i++) {
        var osc = SynthAudioCtx.createOscillator();
        var hg = SynthAudioCtx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq * harmonics[i].mult, startTime);
        hg.gain.setValueAtTime(harmonics[i].amp, startTime);
        osc.connect(hg);
        hg.connect(filter);
        osc.start(startTime);
        osc.stop(startTime + durationSec + 0.01);
        if (oscCollector) {
            oscCollector.push(osc);
        }
    }
}

function PlayIecAlarmBurst(category, priority) {
    if (IsSimPaused()) return false;
    if (typeof EnsureAudioCtx === "function") { EnsureAudioCtx(); }
    if (typeof SynthAudioCtx === "undefined" || !SynthAudioCtx) return false;

    if (SynthAudioCtx.state === "suspended") {
        if (!_alarmResumePending) {
            _alarmResumePending = true;
            SynthAudioCtx.resume().then(function () {
                _alarmResumePending = false;
            }, function () {
                _alarmResumePending = false;
            });
        }
        return false;
    }
    if (SynthAudioCtx.state !== "running") return false;

    StopActiveAlarmBurst(false);

    var al = EnsureAlarmState();
    var volScale = Math.max(0.05, Math.min(1.0, typeof al.alarmVolume === "number" ? al.alarmVolume : 0.8));
    var mel = IEC_MELODIES[category] || IEC_MELODIES.general;
    var now = SynthAudioCtx.currentTime + 0.02;
    var dest = (typeof GetAudioMasterDest === "function" ? GetAudioMasterDest() : null) || SynthAudioCtx.destination;
    var burstGain = SynthAudioCtx.createGain();
    burstGain.gain.setValueAtTime(volScale, now);
    burstGain.connect(dest);

    var oscs = [];
    _activeAlarmBurst = { gain: burstGain, oscs: oscs };

    if (priority === "high") {
        var offsets = [0.00, 0.24, 0.48, 0.90, 1.14];
        for (var rep = 0; rep < 2; rep++) {
            var base = now + rep * 1.85;
            for (var i = 0; i < 5; i++) {
                PlayIecNote(IEC_NOTES[mel.high[i]], base + offsets[i], 0.155, 0.18, burstGain, oscs);
            }
        }
        al.burstEndCtxTime = now + 3.16;
        return true;
    } else if (priority === "medium") {
        var medOffsets = [0.00, 0.34, 0.68];
        for (var j = 0; j < 3; j++) {
            PlayIecNote(IEC_NOTES[mel.med[j]], now + medOffsets[j], 0.19, 0.13, burstGain, oscs);
        }
        al.burstEndCtxTime = now + 0.88;
        return true;
    } else if (priority === "low") {
        var lowNotes = mel.low || ["C4", "E4"];
        PlayIecNote(IEC_NOTES[lowNotes[0]], now, 0.20, 0.08, burstGain, oscs);
        PlayIecNote(IEC_NOTES[lowNotes[1]], now + 0.34, 0.20, 0.08, burstGain, oscs);
        al.burstEndCtxTime = now + 0.56;
        return true;
    }
    return false;
}


// 3. ALARM THRESHOLDS & EVALUATION ENGINE


function GetCurrentPatientAgeCategory() {
    if (!SimState.case.currentCase) return "adult";
    var lbm = SimState.case.currentCase.leanBodyMass || 70;
    var imgSet = Number(SimState.case.currentCase.imageSet) || 0;
    var cat = String(SimState.case.currentCase.patientCategory || "").toLowerCase();
    var demoLabel = String((SimState.case.currentCase.ctx && SimState.case.currentCase.ctx.demo && SimState.case.currentCase.ctx.demo.label) || "");
    var titleStr = String(SimState.case.currentCase.title || "");

    if (cat === "neonatal" || imgSet === 8 || lbm < 12) return "neonatal";
    if (cat === "pediatric" || imgSet === 1 || lbm < 40) return "pediatric";
    if (cat === "elderly" || imgSet === 6 || imgSet === 7 || /senior|elderly/i.test(demoLabel) || /senior|elderly/i.test(titleStr)) {
        return "elderly";
    }
    return "adult";
}

/**
 * Returns true when a neonatal-weight case is an older infant (2+ months) rather than a newborn neonate.
 * @returns {boolean} True if hyperoxia ROP warning should stay disabled.
 */
function IsOlderInfantNotNeonate() {
    var cur = (typeof SimState !== "undefined" && SimState && SimState.case) ? SimState.case.currentCase : null;
    if (!cur) return false;
    var ageStr = (cur.ctx && typeof cur.ctx.ageStr === "string") ? cur.ctx.ageStr : "";
    var text = ageStr + " " + String(cur.title || "") + " " + String(cur.preopMsg || "");
    var monthMatch = text.match(/\b(\d+)\s*-?\s*month/i);
    if (monthMatch && parseInt(monthMatch[1], 10) >= 2) return true;
    if (/\b(?:neonate|neonatal|newborn|preterm|premature|week|day)\b/i.test(text)) return false;
    var lbm = Number(cur.leanBodyMass);
    if (isFinite(lbm) && lbm >= 5.5) return true;
    return false;
}

/**
 * Returns default age-scaled Drager alarm thresholds.
 * @param {string} catOverride Optional age category override.
 * @returns {object} Default threshold map for the active age category.
 */
function GetDefaultAlarmLimits(catOverride) {
    var cat = catOverride || GetCurrentPatientAgeCategory();
    var defaults;

    if (cat === "neonatal") {
        var isOlderInfant = IsOlderInfantNotNeonate();
        defaults = {
            hrLowHigh: 75,  hrLowMed: 90,  hrHighMed: 175, hrHighHigh: 195,
            sbpLowHigh: 48, sbpLowMed: 58, sbpHighMed: 100, sbpHighHigh: 115,
            mapLowHigh: 35, mapLowMed: 42, mapHighMed: 75,  mapHighHigh: 85,
            pawLow: 5, pawHighMed: 28, pawHighHigh: 35,
            peepLow: 0, peepHigh: 10,
            mvLow: 0.4, mvHigh: 3.0,
            spo2LowHigh: 85, spo2LowMed: 90, spo2High: isOlderInfant ? 100 : 96,
            fio2LowHigh: 19, fio2LowMed: 21,
            etco2LowHigh: 18, etco2LowMed: 25, etco2HighMed: 48, etco2HighHigh: 55,
            apneaSec: 6, co2ApneaSec: 6,
            stDevMed: 0.5, stDevHigh: 1.5,
            xMacLow: 0.5,
            tempLowHigh: 34.0, tempLowMed: 35.4, tempHighMed: 38.0, tempHighHigh: 39.0
        };
    } else if (cat === "pediatric") {
        defaults = {
            hrLowHigh: 55,  hrLowMed: 65,  hrHighMed: 135, hrHighHigh: 155,
            sbpLowHigh: 68, sbpLowMed: 78, sbpHighMed: 130, sbpHighHigh: 145,
            mapLowHigh: 45, mapLowMed: 52, mapHighMed: 95,  mapHighHigh: 105,
            pawLow: 6, pawHighMed: 30, pawHighHigh: 38,
            peepLow: 0, peepHigh: 12,
            mvLow: 1.2, mvHigh: 8.0,
            spo2LowHigh: 88, spo2LowMed: 92, spo2High: 100,
            fio2LowHigh: 19, fio2LowMed: 21,
            etco2LowHigh: 18, etco2LowMed: 25, etco2HighMed: 48, etco2HighHigh: 55,
            apneaSec: 6, co2ApneaSec: 6,
            stDevMed: 0.5, stDevHigh: 1.5,
            xMacLow: 0.5,
            tempLowHigh: 34.0, tempLowMed: 35.4, tempHighMed: 38.0, tempHighHigh: 39.0
        };
    } else if (cat === "elderly") {
        defaults = {
            hrLowHigh: 45,  hrLowMed: 50,  hrHighMed: 110, hrHighHigh: 130,
            sbpLowHigh: 85, sbpLowMed: 95, sbpHighMed: 175, sbpHighHigh: 200,
            mapLowHigh: 60, mapLowMed: 68, mapHighMed: 120, mapHighHigh: 135,
            pawLow: 8, pawHighMed: 34, pawHighHigh: 40,
            peepLow: 0, peepHigh: 15,
            mvLow: 2.5, mvHigh: 14.0,
            spo2LowHigh: 88, spo2LowMed: 92, spo2High: 100,
            fio2LowHigh: 19, fio2LowMed: 21,
            etco2LowHigh: 18, etco2LowMed: 25, etco2HighMed: 48, etco2HighHigh: 55,
            apneaSec: 13, co2ApneaSec: 13,
            stDevMed: 0.5, stDevHigh: 1.5,
            xMacLow: 0.4,
            tempLowHigh: 34.0, tempLowMed: 35.4, tempHighMed: 38.0, tempHighHigh: 39.0
        };
    } else {
        defaults = {
            hrLowHigh: 45,  hrLowMed: 52,  hrHighMed: 115, hrHighHigh: 140,
            sbpLowHigh: 75, sbpLowMed: 88, sbpHighMed: 165, sbpHighHigh: 190,
            mapLowHigh: 55, mapLowMed: 62, mapHighMed: 115, mapHighHigh: 130,
            pawLow: 8, pawHighMed: 34, pawHighHigh: 40,
            peepLow: 0, peepHigh: 15,
            mvLow: 2.5, mvHigh: 14.0,
            spo2LowHigh: 88, spo2LowMed: 92, spo2High: 100,
            fio2LowHigh: 19, fio2LowMed: 21,
            etco2LowHigh: 18, etco2LowMed: 25, etco2HighMed: 48, etco2HighHigh: 55,
            apneaSec: 13, co2ApneaSec: 13,
            stDevMed: 0.5, stDevHigh: 1.5,
            xMacLow: 0.5,
            tempLowHigh: 34.0, tempLowMed: 35.4, tempHighMed: 38.0, tempHighHigh: 39.0
        };
    }

    if (SimState.case.currentCase && SimState.case.currentCase.alarmLimits) {
        for (var k in SimState.case.currentCase.alarmLimits) {
            if (Object.prototype.hasOwnProperty.call(SimState.case.currentCase.alarmLimits, k) && k !== "fio2High") {
                defaults[k] = SimState.case.currentCase.alarmLimits[k];
            }
        }
    }
    return defaults;
}

function GetAlarmLimits() {
    var cat = GetCurrentPatientAgeCategory();
    var limits = GetDefaultAlarmLimits(cat);
    var al = EnsureAlarmState();
    var catLimits = (al && al.limitsByCategory) ? al.limitsByCategory[cat] : null;
    if (catLimits) {
        for (var k in catLimits) {
            if (Object.prototype.hasOwnProperty.call(catLimits, k) &&
                k !== "fio2High" &&
                typeof catLimits[k] === "number" && isFinite(catLimits[k])) {
                limits[k] = catLimits[k];
            }
        }
    }
    return limits;
}

function SetUserAlarmLimit(key, val) {
    if (key === "fio2High") return false;
    var num = parseFloat(val);
    if (!isFinite(num)) return false;
    var al = EnsureAlarmState();
    var cat = GetCurrentPatientAgeCategory();
    if (!al.limitsByCategory) al.limitsByCategory = {};
    if (!al.limitsByCategory[cat]) al.limitsByCategory[cat] = {};
    al.limitsByCategory[cat][key] = num;
    SaveAlarmConfigFromState(al);
    return true;
}

function SaveAlarmSettings() {
    var al = EnsureAlarmState();
    SaveAlarmConfigFromState(al);
}

function ResetAlarmLimitsToDefault() {
    var al = EnsureAlarmState();
    var cat = GetCurrentPatientAgeCategory();
    if (al.limitsByCategory && al.limitsByCategory[cat]) {
        delete al.limitsByCategory[cat];
    }
    if (!al.behavior) al.behavior = {};
    al.behavior.neonatalO2Warn = true;
    al.behavior.validationDelaySec = 2;
    al.behavior.escalatePersistent = false;
    al.behavior.xMacWarn = true;
    al.behavior.stAlarmEnabled = true;
    SaveAlarmConfigFromState(al);
    if (typeof UpdateAlarms === "function") UpdateAlarms(true);
}

function AutoSetAlarmLimits() {
    var al = EnsureAlarmState();
    var cat = GetCurrentPatientAgeCategory();
    var base = GetAlarmLimits();
    if (!al.limitsByCategory) al.limitsByCategory = {};
    if (!al.limitsByCategory[cat]) al.limitsByCategory[cat] = {};
    var dst = al.limitsByCategory[cat];

    var hr = ReadMonitorNum("txtHr");
    if (isFinite(hr) && hr > 20) {
        dst.hrLowMed = Math.max(25, Math.round(hr * 0.78));
        dst.hrLowHigh = Math.max(20, Math.round(hr * 0.65));
        dst.hrHighMed = Math.min(220, Math.round(hr * 1.25));
        dst.hrHighHigh = Math.min(240, Math.round(hr * 1.40));
    }
    var mapVal = isFinite(al.cachedBpMean) ? al.cachedBpMean : SimState.hemo.abpM;
    var sbpVal = isFinite(al.cachedBpSys) ? al.cachedBpSys : SimState.hemo.abpS;
    if (isFinite(sbpVal) && sbpVal > 30) {
        dst.sbpLowMed = Math.max(35, Math.round(sbpVal * 0.78));
        dst.sbpLowHigh = Math.max(30, Math.round(sbpVal * 0.65));
        dst.sbpHighMed = Math.min(250, Math.round(sbpVal * 1.25));
        dst.sbpHighHigh = Math.min(270, Math.round(sbpVal * 1.40));
    }
    if (isFinite(mapVal) && mapVal > 25) {
        dst.mapLowMed = Math.max(25, Math.round(mapVal * 0.78));
        dst.mapLowHigh = Math.max(20, Math.round(mapVal * 0.65));
        dst.mapHighMed = Math.min(180, Math.round(mapVal * 1.25));
        dst.mapHighHigh = Math.min(200, Math.round(mapVal * 1.40));
    }
    var etco2 = ReadMonitorNum("txtEtCO2");
    if (isFinite(etco2) && etco2 > 15) {
        dst.etco2LowMed = Math.max(15, Math.round(etco2 - 8));
        dst.etco2LowHigh = Math.max(10, Math.round(etco2 - 13));
        dst.etco2HighMed = Math.min(75, Math.round(etco2 + 10));
        dst.etco2HighHigh = Math.min(85, Math.round(etco2 + 16));
    }
    var mvNow = (typeof SimState.resp.monRr === "number" && typeof SimState.resp.monTv === "number") ? ((SimState.resp.monRr * SimState.resp.monTv) / 1000.0) : 0;
    if (mvNow > 0.2) {
        dst.mvLow = +(Math.max(0.2, mvNow * 0.6)).toFixed(1);
        dst.mvHigh = +(mvNow * 1.6).toFixed(1);
    }
    if (!isFinite(dst.stDevMed)) dst.stDevMed = base.stDevMed || 0.5;
    SaveAlarmConfigFromState(al);
    if (typeof UpdateAlarms === "function") UpdateAlarms(true);
}

/**
 * Evaluates all Drager physiological and technical alarm conditions in simulated time.
 * @param {boolean} uiOnly True when triggered outside the 1 Hz simulation step.
 * @returns {Array<object>} Validated active alarm descriptors.
 */
function EvaluateAlarms(uiOnly) {
    var list = [];
    if (!SimState.case.running || !SimState.case.currentState || IsSimPaused()) {
        return list;
    }

    var al = EnsureAlarmState();
    var beh = al.behavior || {};
    var cat = GetCurrentPatientAgeCategory();
    var neoO2Warn = (cat === "neonatal" && beh.neonatalO2Warn !== false && !IsOlderInfantNotNeonate());
    var curSec = (typeof SimState.case.timeInSec === "number" && isFinite(SimState.case.timeInSec)) ? SimState.case.timeInSec : 0;

    var faultDisc = (typeof HasCircuitFault === "function") && HasCircuitFault("disconnect");
    var faultAbsorb = (typeof HasCircuitFault === "function") && HasCircuitFault("exhaustedAbsorbent");
    var faultVap = (typeof HasCircuitFault === "function") && HasCircuitFault("vaporizerEmpty");
    var faultO2Low = (typeof HasCircuitFault === "function") && HasCircuitFault("o2SupplyLow");
    var faultSampleOcc = (typeof HasCircuitFault === "function") && HasCircuitFault("sampleLineOccluded");
    var faultWaterTrap = (typeof HasCircuitFault === "function") && HasCircuitFault("waterTrapFull");
    var faultGasOff = faultSampleOcc || faultWaterTrap;
    var faultEcgOff = (typeof HasCircuitFault === "function") && HasCircuitFault("ecgLeadsOff");
    var faultSpo2Off = (typeof HasCircuitFault === "function") && HasCircuitFault("spo2SensorOff");
    var faultTempOff = (typeof HasCircuitFault === "function") && HasCircuitFault("tempProbeUnplugged");

    var rhythm = SimState.case.currentState.rhythm || "Sinus1";
    var hrEl = $("txtHr");
    var dispHr = ReadMonitorNum("txtHr");
    if (isNaN(dispHr) && (!hrEl || hrEl.offsetParent === null)) {
        dispHr = (typeof SimState.hemo.hr === "number" && isFinite(SimState.hemo.hr)) ? SimState.hemo.hr : NaN;
    }
    var hemo = (typeof SimState !== "undefined" && SimState) ? SimState.hemo : null;
    var arr = (typeof DynamicArrhythmia !== "undefined" && DynamicArrhythmia) ? DynamicArrhythmia : null;
    var synth = (typeof SimState !== "undefined" && SimState && SimState.monitor && SimState.monitor.synth) ? SimState.monitor.synth : null;
    var latches = (synth && synth.arrLatches) ? synth.arrLatches : { RUN: 0, CPT: 0, BGM: 0, PAUSE: 0, ARTF: 0 };
    var isDead = Boolean(hemo && hemo.dead);
    var isPea = Boolean(hemo && hemo.peaActive && !isDead && rhythm !== "Asystole1" && rhythm !== "Vfib2" && rhythm !== "Vtach3");
    var isPulselessVt = Boolean(hemo && hemo.pulselessVtach && rhythm === "Vtach3" && !isDead);
    var pauseElapsed = Math.max(
        (arr && arr.pauseActive) ? (arr.pauseSec || 0) : 0,
        (hemo && hemo.adenosinePauseSec > 0) ? hemo.adenosinePauseSec : 0,
        (synth && typeof synth.noQrsSec === "number") ? synth.noQrsSec : 0
    );
    var isTransientPause = Boolean(
        !isDead &&
        rhythm !== "Asystole1" &&
        rhythm !== "Vfib2" &&
        !isPea &&
        !isPulselessVt &&
        ((arr && arr.pauseActive && pauseElapsed < 4.5) ||
         (hemo && hemo.adenosinePauseSec > 0 && hemo.adenosinePauseSec < 4.5) ||
         (pauseElapsed >= 1.8 && pauseElapsed < 4.5))
    );
    var isEcgArrest = (!faultEcgOff) && (isDead || rhythm === "Asystole1" || rhythm === "Vfib2" || (!isTransientPause && (dispHr === 0 || SimState.hemo.hr < 11 || pauseElapsed >= 4.5)));
    var isMechanicalArrest = (isDead || isPea || isPulselessVt || rhythm === "Asystole1" || rhythm === "Vfib2" || (!isTransientPause && SimState.hemo.hr < 11));
    var lim = GetAlarmLimits();
    var isVentPaused = (typeof UserVentPausedSec === "number" && UserVentPausedSec > 0);
    var isPosPressMode = (SimState.vent.breathModeStr === "ventilator" || SimState.vent.breathModeStr === "bagControl");
    var cuffInflating = (SimState.monitor.displayStr === "nbp" && SimState.monitor.nbpModeStr === "inflating");

    if (SimState.monitor.connectedFlag && isPosPressMode && !isVentPaused && SimState.resp.monRr > 0) {
        al.ventActiveEver = true;
    }
    if ((typeof SimState.gas.mac === "number" && SimState.gas.mac >= 0.45) || (typeof SimState.vent.vaporizerAmount === "number" && SimState.vent.vaporizerAmount > 0.2)) {
        al.agentActiveEver = true;
    }

    var dtSec = 0;
    if (!uiOnly) {
        dtSec = 1;
        if (typeof al.lastEvalCaseSec === "number" && isFinite(al.lastEvalCaseSec)) {
            dtSec = (curSec >= al.lastEvalCaseSec)
                ? Math.min(curSec - al.lastEvalCaseSec, 5)
                : 1;
        }
        al.lastEvalCaseSec = curSec;

        if (SimState.monitor.connectedFlag && !al.prevConnected) {
            al.prevConnected = true;
            if (!al.scioWarmupDone) {
                al.scioWarmupDone = true;
                al.scioWarmupUntilSec = curSec + 8;
                al.scioLastZeroSec = curSec;
            }
        } else if (!SimState.monitor.connectedFlag) {
            al.prevConnected = false;
        }
        if (SimState.monitor.connectedFlag && al.scioLastZeroSec >= 0 && (curSec - al.scioLastZeroSec) >= 600) {
            al.scioLastZeroSec = curSec;
            al.scioZeroUntilSec = curSec + 5;
        }
        if (rhythm !== al.lastArrRhythm) {
            al.lastArrRhythm = rhythm;
            al.arrRelearnUntilSec = curSec + 7;
        }
    }

    var candidates = [];
    var pushCand = function (key, catName, prio, box, msg, extra) {
        var item = {
            key: key,
            cat: catName,
            prio: prio,
            box: box,
            msg: msg,
            delaySec: (extra && typeof extra.delaySec === "number") ? extra.delaySec : 0,
            noEscalate: Boolean(extra && extra.noEscalate)
        };
        if (extra) {
            if (typeof extra.arrRank === "number") item.arrRank = extra.arrRank;
            if (extra.arrCode) item.arrCode = extra.arrCode;
        }
        candidates.push(item);
    };

    var valDelay = (typeof beh.validationDelaySec === "number") ? beh.validationDelaySec : 2;

    if (!isDead && !isVentPaused && faultDisc) {
        pushCand("circ_disc", "general", "high", "fieldsetAgm", "BREATHING CIRC DISC", { delaySec: 0, noEscalate: true });
    } else if (!isDead && !isVentPaused && !SimState.monitor.connectedFlag && curSec > 45 && SimState.drugs.doa > 0.8) {
        pushCand("circ_disc", "general", "medium", "fieldsetAgm", "CIRCUIT DISCONNECTED", { delaySec: 2, noEscalate: true });
    }
    if (faultO2Low) {
        pushCand("o2_supply_low", "general", "high", "fieldsetAgm", "O2 SUPPLY LOW", { delaySec: 0, noEscalate: true });
    }
    var fgDeficit = (typeof SimState !== "undefined" && SimState && SimState.vent && typeof SimState.vent.freshGasDeficitSec === "number")
        ? SimState.vent.freshGasDeficitSec
        : 0;
    if (!isDead && !isVentPaused && SimState.monitor.connectedFlag && !faultDisc && isPosPressMode && fgDeficit >= 6) {
        if (fgDeficit >= 42) {
            pushCand("fresh_gas_low", "general", "high", "fieldsetAwp", "FRESH GAS / BAG EMPTY", { delaySec: 0, noEscalate: true });
        } else if (fgDeficit >= 20) {
            pushCand("fresh_gas_low", "general", "medium", "fieldsetAwp", "BAG ALMOST EMPTY", { delaySec: 0, noEscalate: true });
        } else {
            pushCand("fresh_gas_low", "general", "low", "fieldsetAwp", "FRESH GAS LOW", { delaySec: 0, noEscalate: true });
        }
    }
    if (faultAbsorb) {
        pushCand("absorber_exhausted", "general", "low", "fieldsetAgm", "CHECK CO2 ABSORBER", { delaySec: 0, noEscalate: true });
    }
    if (faultVap) {
        pushCand("vap_empty", "general", (SimState.vent.vaporizerAmount > 0.1 ? "medium" : "low"), "fieldsetAgm", "VAPORIZER EMPTY", { delaySec: 0, noEscalate: true });
    }
    if (faultSampleOcc) {
        pushCand("sample_occluded", "general", "low", "fieldsetAgm", "GAS SAMPLE OCCLUDED", { delaySec: 0, noEscalate: true });
    } else if (faultWaterTrap) {
        pushCand("water_trap", "general", "low", "fieldsetAgm", "CHECK WATER TRAP", { delaySec: 0, noEscalate: true });
    }
    if (SimState.monitor.connectedFlag && !faultGasOff && curSec < (al.scioWarmupUntilSec || -1)) {
        pushCand("scio_warmup", "general", "low", "fieldsetAgm", "GAS SENSOR WARMING", { delaySec: 0, noEscalate: true });
    } else if (SimState.monitor.connectedFlag && !faultGasOff && curSec < (al.scioZeroUntilSec || -1)) {
        pushCand("scio_zero", "general", "low", "fieldsetAgm", "GAS MODULE ZEROING", { delaySec: 0, noEscalate: true });
    }
    if (!isDead && isVentPaused) {
        pushCand("vent_paused", "general", "low", "fieldsetAwp", "VENT PAUSED " + Math.ceil(UserVentPausedSec) + "s", { delaySec: 0, noEscalate: true });
    }
    if (!faultEcgOff && !isDead && curSec < (al.arrRelearnUntilSec || 0)) {
        pushCand("arr_relearn", "general", "low", "fieldsetEcg", "ARR RELEARNING", { delaySec: 0, noEscalate: true });
    }

    if (faultEcgOff) {
        pushCand("ecg_leads_off", "cardiac", "low", "fieldsetEcg", "ECG LEADS OFF", { delaySec: 0, noEscalate: true });
    } else {
        var isAsy = Boolean(isDead || rhythm === "Asystole1" || (rhythm !== "Vfib2" && !isTransientPause && (dispHr === 0 || SimState.hemo.hr < 11 || pauseElapsed >= 4.5)));
        var isLethalEcgRhythm = (isAsy || rhythm === "Vfib2" || rhythm === "Vtach3");

        if (isAsy) {
            pushCand("arr_asy", "cardiac", "high", "fieldsetEcg", "ASY", { arrRank: 1, arrCode: "ASY", delaySec: 0 });
        } else if (rhythm === "Vfib2") {
            pushCand("arr_vf", "cardiac", "high", "fieldsetEcg", "VF", { arrRank: 2, arrCode: "VF", delaySec: 0 });
        } else if (rhythm === "Vtach3") {
            pushCand("arr_vt", "cardiac", "high", "fieldsetEcg", "VTACH", { arrRank: 3, arrCode: "VTACH", delaySec: 0 });
        }

        if (!isAsy && rhythm !== "Vfib2") {
            var hasRun = Boolean((synth && synth.consecPvcCount >= 3) || latches.RUN > 0);
            var hasCpt = Boolean(!hasRun && ((synth && synth.consecPvcCount === 2) || latches.CPT > 0));
            var hasBgm = Boolean(rhythm === "Bigeminy" || rhythm === "Sinus3" || latches.BGM > 0);

            if (hasRun) {
                pushCand("arr_run", "cardiac", "medium", "fieldsetEcg", "RUN", { arrRank: 4, arrCode: "RUN", delaySec: 0 });
            }
            if (rhythm === "AIVR" || (arr && arr.aivrActive)) {
                pushCand("arr_aivr", "cardiac", "medium", "fieldsetEcg", "AIVR", { arrRank: 5, arrCode: "AIVR", delaySec: 0 });
            }
            if (rhythm === "SVT" || (arr && arr.svtActive)) {
                pushCand("arr_svt", "cardiac", "medium", "fieldsetEcg", "SVT", { arrRank: 6, arrCode: "SVT", delaySec: 0 });
            }
            if (hasCpt) {
                pushCand("arr_cpt", "cardiac", "low", "fieldsetEcg", "CPT", { arrRank: 7, arrCode: "CPT", delaySec: 0, noEscalate: true });
            }
            if (hasBgm) {
                pushCand("arr_bgm", "cardiac", "low", "fieldsetEcg", "BGM", { arrRank: 8, arrCode: "BGM", delaySec: 0, noEscalate: true });
            }

            if (!isLethalEcgRhythm && !isNaN(dispHr) && dispHr > 0 && rhythm !== "SVT" && rhythm !== "AIVR" && !isTransientPause) {
                if (dispHr > lim.hrHighHigh) {
                    pushCand("hr_high", "cardiac", "high", "fieldsetEcg", "TACH " + dispHr.toFixed(0), { arrRank: 9, arrCode: "TACH", delaySec: 0 });
                } else if (dispHr > lim.hrHighMed) {
                    pushCand("hr_high", "cardiac", "medium", "fieldsetEcg", "TACH " + dispHr.toFixed(0), { arrRank: 9, arrCode: "TACH", delaySec: valDelay });
                } else if (dispHr < lim.hrLowHigh) {
                    pushCand("hr_low", "cardiac", "high", "fieldsetEcg", "BRADY " + dispHr.toFixed(0), { arrRank: 10, arrCode: "BRADY", delaySec: 0 });
                } else if (dispHr < lim.hrLowMed) {
                    pushCand("hr_low", "cardiac", "medium", "fieldsetEcg", "BRADY " + dispHr.toFixed(0), { arrRank: 10, arrCode: "BRADY", delaySec: valDelay });
                }
            }

            if ((isTransientPause && pauseElapsed >= 1.0) || (arr && arr.pauseActive) || latches.PAUSE > 0) {
                pushCand("arr_pause", "cardiac", "medium", "fieldsetEcg", "PAUSE", { arrRank: 11, arrCode: "PAUSE", delaySec: 0 });
            }
        }

        var hasCautery = Boolean(!isDead && ((arr && arr.artfActive && arr.artfReason === "Electrocautery") || (typeof SimState !== "undefined" && SimState && SimState.neuro && SimState.neuro.cauteryArtifact)));
        var hasArtifact = Boolean(!isDead && ((arr && arr.artfActive) || hasCautery || latches.ARTF > 0));
        if (hasArtifact) {
            pushCand("arr_artf", "cardiac", "low", "fieldsetEcg", hasCautery ? "ECG ARTIFACT (CAUTERY)" : "ECG ARTIFACT", { arrRank: 12, arrCode: "ARTF", delaySec: 0, noEscalate: true });
        }

        if (!isLethalEcgRhythm && !isNaN(dispHr)) {
            if (rhythm === "Afib6") {
                pushCand("arr_afib", "cardiac", "medium", "fieldsetEcg", "ATRIAL FIB", { arrRank: 13, delaySec: 2 });
            } else if ((rhythm === "Trigeminy" || rhythm === "Sinus2" || rhythm === "PVC") && !(latches.RUN > 0 || latches.CPT > 0 || latches.BGM > 0)) {
                pushCand("arr_pvc", "cardiac", "low", "fieldsetEcg", "PVC", { arrRank: 13, delaySec: 0, noEscalate: true });
            }
        }

        var stCannotAnalyze = Boolean(beh.stAlarmEnabled !== false && !isEcgArrest && !isNaN(dispHr) && (hasArtifact || dispHr > 180));
        if (stCannotAnalyze) {
            pushCand("cannot_analyze_st", "cardiac", "low", "fieldsetEcg", "CANNOT ANALYZE ST", { arrRank: 14, delaySec: hasCautery ? 0 : (valDelay + 1), noEscalate: true });
        } else {
            var stII = Math.abs(SimState.case.currentState.stSegII || 0);
            var stV5 = Math.abs(SimState.case.currentState.stSegV5 || 0);
            var stMax = Math.max(stII, stV5);
            var stThreshMed = (typeof lim.stDevMed === "number" && lim.stDevMed > 0) ? lim.stDevMed : 0.5;
            var stThreshHigh = (typeof lim.stDevHigh === "number" && lim.stDevHigh > stThreshMed) ? lim.stDevHigh : 1.5;
            if (beh.stAlarmEnabled !== false && stMax > stThreshMed && !isEcgArrest && !isNaN(dispHr)) {
                var leads = [];
                if (stII > stThreshMed) leads.push("II");
                if (stV5 > stThreshMed) leads.push("V5");
                var leadTag = leads.length ? leads.join("+") : "ST";
                if (stMax >= stThreshHigh) {
                    pushCand("st_dev", "cardiac", "high", "fieldsetEcg", "ST " + leadTag + " " + stMax.toFixed(1) + "mm", { arrRank: 14, delaySec: valDelay + 2 });
                } else {
                    pushCand("st_dev", "cardiac", "medium", "fieldsetEcg", "ST " + leadTag + " " + stMax.toFixed(1) + "mm", { arrRank: 14, delaySec: valDelay + 2 });
                }
            }
        }
    }

    if (SimState.monitor.displayStr === "abp" || (SimState.monitor.displayStr === "nbp" && SimState.monitor.nbpModeStr !== "inflating")) {
        var sdEl = $("txtS-D");
        var mVal = ReadMonitorNum("txtM");
        if (sdEl && sdEl.offsetParent !== null && sdEl.textContent.indexOf("/") > 0 && !isNaN(mVal) && mVal > 0) {
            var sVal = parseFloat(sdEl.textContent.split("/")[0]);
            if (isFinite(sVal) && sVal > 0) {
                al.cachedBpSys = sVal;
                al.cachedBpMean = mVal;
            }
        } else if (SimState.monitor.displayStr === "nbp" && sdEl && sdEl.textContent === "====") {
            al.cachedBpSys = NaN;
            al.cachedBpMean = NaN;
            if (!isMechanicalArrest) {
                pushCand("nbp_unreliable", "cardiac", "low", "fieldsetP1", "NBP CANNOT MEASURE", { delaySec: 0, noEscalate: true });
            }
        } else if (SimState.monitor.displayStr === "abp" && (!sdEl || sdEl.offsetParent === null) && SimState.monitor.insertedArtLineFlag && typeof SimState.hemo.abpS === "number" && SimState.hemo.abpS > 0 && SimState.hemo.abpM > 0) {
            al.cachedBpSys = SimState.hemo.abpS;
            al.cachedBpMean = SimState.hemo.abpM;
        } else if (SimState.monitor.displayStr === "abp" && (!SimState.monitor.insertedArtLineFlag || (sdEl && sdEl.textContent.indexOf("---") >= 0))) {
            al.cachedBpSys = NaN;
            al.cachedBpMean = NaN;
        }
    } else if (SimState.monitor.insertedArtLineFlag && SimState.hemo.abpS > 0 && SimState.hemo.abpM > 0) {
        al.cachedBpSys = SimState.hemo.abpS;
        al.cachedBpMean = SimState.hemo.abpM;
    } else if (!SimState.monitor.insertedArtLineFlag && SimState.monitor.displayStr !== "nbp") {
        al.cachedBpSys = NaN;
        al.cachedBpMean = NaN;
    }

    var p1NoPulse = Boolean(
        isDead ||
        (!SimState.hemo.doingCprFlag && (isPea || isPulselessVt || rhythm === "Asystole1" || rhythm === "Vfib2" || SimState.hemo.abpM < 25 || (SimState.hemo.abpS - SimState.hemo.abpD) < 5))
    );
    var artFlatline = Boolean(SimState.monitor.insertedArtLineFlag && p1NoPulse);
    if (!p1NoPulse) {
        al.abpNoPulseConfirmed = false;
        if (!uiOnly) { al.abpNoPulseSec = 0; }
    } else if (!uiOnly) {
        al.abpNoPulseSec += dtSec;
        al.abpNoPulseConfirmed = Boolean(isDead || al.abpNoPulseSec >= 4);
    } else if (isDead) {
        al.abpNoPulseConfirmed = true;
    }
    if (artFlatline && (isDead || al.abpNoPulseConfirmed)) {
        pushCand("art_nopulse", "cardiac", "high", "fieldsetP1", "ART NO PULSE", { delaySec: 0 });
    } else if (!isMechanicalArrest && !isNaN(al.cachedBpSys) && !isNaN(al.cachedBpMean)) {
        if (al.cachedBpSys < lim.sbpLowHigh || al.cachedBpMean < lim.mapLowHigh) {
            pushCand("bp_low", "cardiac", "high", "fieldsetP1", "BP LOW " + al.cachedBpSys.toFixed(0), { delaySec: 0 });
        } else if (al.cachedBpSys > lim.sbpHighHigh || al.cachedBpMean > lim.mapHighHigh) {
            pushCand("bp_high", "cardiac", "high", "fieldsetP1", "BP HIGH " + al.cachedBpSys.toFixed(0), { delaySec: 0 });
        } else if (al.cachedBpSys < lim.sbpLowMed || al.cachedBpMean < lim.mapLowMed) {
            pushCand("bp_low", "cardiac", "medium", "fieldsetP1", "BP LOW " + al.cachedBpSys.toFixed(0), { delaySec: valDelay });
        } else if (al.cachedBpSys > lim.sbpHighMed || al.cachedBpMean > lim.mapHighMed) {
            pushCand("bp_high", "cardiac", "medium", "fieldsetP1", "BP HIGH " + al.cachedBpSys.toFixed(0), { delaySec: valDelay });
        }
    }

    var noPerfusion = !faultSpo2Off && (isDead || (isMechanicalArrest && !SimState.hemo.doingCprFlag) || (!SimState.hemo.doingCprFlag && SimState.case.currentState.spSignal === 0));
    if (faultSpo2Off) {
        al.spo2NoPerfConfirmed = false;
        if (!uiOnly) { al.noPerfusionSec = 0; }
        pushCand("spo2_sensor_off", "perfusion", "low", "fieldsetSpo2", "SpO2 SENSOR OFF", { delaySec: 0, noEscalate: true });
    } else {
        if (!noPerfusion) {
            al.spo2NoPerfConfirmed = false;
            if (!uiOnly) { al.noPerfusionSec = 0; }
        } else if (!uiOnly && !cuffInflating) {
            al.noPerfusionSec += dtSec;
            al.spo2NoPerfConfirmed = Boolean(isDead || al.noPerfusionSec >= 6);
        } else if (isDead) {
            al.spo2NoPerfConfirmed = true;
        }

        if (noPerfusion && (isDead || al.spo2NoPerfConfirmed)) {
            if ($("txtSpo2Sat"))    { $("txtSpo2Sat").textContent = "---"; }
            if ($("txtSpo2Hr"))     { $("txtSpo2Hr").textContent = "Rate ---"; }
            if ($("txtSpo2signal")) { $("txtSpo2signal").textContent = ""; }
            pushCand("spo2_nopulse", "perfusion", "high", "fieldsetSpo2", "SpO2 NO PULSE", { delaySec: 0 });
        } else if (!isDead && SimState.hemo.doingCprFlag && isMechanicalArrest) {
            if ($("txtSpo2Sat") && typeof SimState.gas.spo2 === "number") { $("txtSpo2Sat").textContent = SimState.gas.spo2.toFixed(0); }
            if ($("txtSpo2Hr"))     { $("txtSpo2Hr").textContent = "Rate 100"; }
            if ($("txtSpo2signal")) { $("txtSpo2signal").textContent = "*"; }
        }

        var spo2El = $("txtSpo2Sat");
        var dispSpo2 = ReadMonitorNum("txtSpo2Sat");
        if (isNaN(dispSpo2) && !noPerfusion && (!spo2El || spo2El.offsetParent === null) && typeof SimState.gas.spo2 === "number" && isFinite(SimState.gas.spo2)) {
            dispSpo2 = SimState.gas.spo2;
        }
        if (!isNaN(dispSpo2) && !cuffInflating) {
            if (dispSpo2 < lim.spo2LowHigh) {
                pushCand("spo2_low", "oxygen", "high", "fieldsetSpo2", "SpO2 LOW " + dispSpo2.toFixed(0) + "%", { delaySec: 0 });
            } else if (dispSpo2 < lim.spo2LowMed) {
                pushCand("spo2_low", "oxygen", "medium", "fieldsetSpo2", "SpO2 LOW " + dispSpo2.toFixed(0) + "%", { delaySec: valDelay + 1 });
            } else if (neoO2Warn && lim.spo2High < 100 && dispSpo2 > lim.spo2High) {
                pushCand("spo2_high", "oxygen", "low", "fieldsetSpo2", "SpO2 HIGH " + dispSpo2.toFixed(0) + "%", { delaySec: valDelay + 3, noEscalate: true });
            }
        }
        if (!noPerfusion && !isDead && SimState.hemo.doingCprFlag && isMechanicalArrest) {
            pushCand("low_perf", "perfusion", "medium", "fieldsetSpo2", "SpO2 LOW PERFUSION", { delaySec: 0 });
        } else if (!noPerfusion && !isMechanicalArrest && !cuffInflating && SimState.case.currentState.spSignal === 1) {
            pushCand("low_perf", "perfusion", "low", "fieldsetSpo2", "SpO2 LOW PERF", { delaySec: valDelay + 2, noEscalate: true });
        }
    }

    var fiO2El = $("txtI-O2");
    var dispFiO2 = ReadMonitorNum("txtI-O2");
    if (isNaN(dispFiO2) && (!fiO2El || fiO2El.offsetParent === null) && typeof SimState.gas.fiO2 === "number" && isFinite(SimState.gas.fiO2)) {
        dispFiO2 = SimState.gas.fiO2;
    }
    if (SimState.monitor.connectedFlag && !faultGasOff && !isNaN(dispFiO2)) {
        if (dispFiO2 < lim.fio2LowHigh) {
            pushCand("fio2_low", "oxygen", "high", "fieldsetAgm", "FiO2 LOW " + dispFiO2.toFixed(0) + "%", { delaySec: 0 });
        } else if (dispFiO2 < lim.fio2LowMed) {
            pushCand("fio2_low", "oxygen", "medium", "fieldsetAgm", "FiO2 LOW " + dispFiO2.toFixed(0) + "%", { delaySec: valDelay });
        }
    }

    var etco2El = $("txtEtCO2");
    var dispEtCO2 = ReadMonitorNum("txtEtCO2");
    if (isNaN(dispEtCO2) && (!etco2El || etco2El.offsetParent === null) && typeof SimState.gas.etCo2 === "number" && isFinite(SimState.gas.etCo2)) {
        dispEtCO2 = SimState.gas.etCo2;
    }
    var apneaThresh = (typeof lim.apneaSec === "number" && lim.apneaSec > 0) ? lim.apneaSec : 13;
    var co2ApneaThresh = (typeof lim.co2ApneaSec === "number" && lim.co2ApneaSec > 0) ? lim.co2ApneaSec : apneaThresh;
    var engNoBreathSec = (typeof SimState !== "undefined" && SimState && SimState.resp && typeof SimState.resp.agmNoBreathSec === "number")
        ? SimState.resp.agmNoBreathSec
        : 0;
    var noVentilation = (!isVentPaused && SimState.monitor.connectedFlag && (
        !(SimState.resp.monRr >= 1) ||
        engNoBreathSec >= apneaThresh
    ));
    var noCo2Detected = (!isVentPaused && SimState.monitor.connectedFlag && !faultGasOff && (
        !(SimState.gas.etCo2 >= 4) ||
        (!isNaN(dispEtCO2) && dispEtCO2 < 4)
    ));
    if (!uiOnly) {
        if (isVentPaused || !SimState.monitor.connectedFlag) {
            al.apneaSec = 0;
            al.co2ApneaSec = 0;
        } else {
            if (engNoBreathSec > 0) {
                al.apneaSec = Math.max(al.apneaSec, engNoBreathSec);
            } else {
                al.apneaSec = noVentilation ? (al.apneaSec + dtSec) : 0;
            }
            al.co2ApneaSec = noCo2Detected ? (al.co2ApneaSec + dtSec) : 0;
        }
    }
    var isApneaAlarm = (!isVentPaused && SimState.monitor.connectedFlag && al.apneaSec >= apneaThresh);
    var isCo2ApneaAlarm = (!isVentPaused && SimState.monitor.connectedFlag && !faultGasOff && al.co2ApneaSec >= co2ApneaThresh);
    if (isApneaAlarm) {
        pushCand("apnea", "ventilation", "high", "fieldsetAgm", "APNEA", { delaySec: 0 });
    } else if (isCo2ApneaAlarm) {
        pushCand("co2_apnea", "ventilation", "high", "fieldsetAgm", "NO CO2 / APNEA", { delaySec: 0 });
    } else if (!isVentPaused && SimState.monitor.connectedFlag && SimState.vent.breathModeStr === "ventilator" && UserVentSubMode === "PSV" && UserApneaBackup && PrpSpontEffort <= 0.08) {
        pushCand("psv_backup", "ventilation", "medium", "fieldsetAwp", "PSV APNEA BACKUP", { delaySec: 0 });
    }

    var pipEl = $("txtPip");
    var dispPip = ReadMonitorNum("txtPip");
    if (isNaN(dispPip) && (!pipEl || pipEl.offsetParent === null) && typeof SimState.resp.monPip === "number" && isFinite(SimState.resp.monPip)) {
        dispPip = SimState.resp.monPip;
    }
    if (SimState.monitor.connectedFlag && !isVentPaused && !isNaN(dispPip)) {
        if (dispPip > lim.pawHighHigh) {
            pushCand("paw_high", "ventilation", "high", "fieldsetAwp", "PAW HIGH " + dispPip.toFixed(0), { delaySec: 0 });
        } else if (dispPip > lim.pawHighMed) {
            pushCand("paw_high", "ventilation", "medium", "fieldsetAwp", "PAW HIGH " + dispPip.toFixed(0), { delaySec: valDelay });
        } else if (isPosPressMode && !isApneaAlarm && lim.pawLow > 0 && dispPip < lim.pawLow && curSec > 15) {
            pushCand("paw_low", "ventilation", "high", "fieldsetAwp", "PAW LOW " + dispPip.toFixed(0), { delaySec: valDelay + 1 });
        }
    }

    var peepEl = $("txtPeep");
    var dispPeep = ReadMonitorNum("txtPeep");
    if (isNaN(dispPeep) && (!peepEl || peepEl.offsetParent === null) && typeof SimState.resp.monPeep === "number" && isFinite(SimState.resp.monPeep)) {
        dispPeep = SimState.resp.monPeep;
    }
    if (SimState.monitor.connectedFlag && !isVentPaused && !isNaN(dispPeep)) {
        if (dispPeep > lim.peepHigh) {
            pushCand("peep_high", "ventilation", "medium", "fieldsetAwp", "PEEP HIGH " + dispPeep.toFixed(0), { delaySec: valDelay + 2 });
        } else if (lim.peepLow > 0 && isPosPressMode && dispPeep < lim.peepLow) {
            pushCand("peep_low", "ventilation", "low", "fieldsetAwp", "PEEP LOW " + dispPeep.toFixed(0), { delaySec: valDelay + 2, noEscalate: true });
        }
    }

    var dispMv = NaN;
    if (typeof SimState.resp.monTv === "number" && isFinite(SimState.resp.monTv) && typeof SimState.resp.monRr === "number" && isFinite(SimState.resp.monRr)) {
        dispMv = (SimState.resp.monTv * SimState.resp.monRr) / 1000.0;
    } else {
        var tvFallback = ReadMonitorNum("txtTv");
        var rrFallback = ReadMonitorNum("txtRr");
        if (!isNaN(tvFallback) && !isNaN(rrFallback)) {
            dispMv = (tvFallback * rrFallback) / 1000.0;
        }
    }
    if (SimState.monitor.connectedFlag && !isVentPaused && !isMechanicalArrest && !isApneaAlarm && !isNaN(dispMv) && al.ventActiveEver) {
        if (lim.mvHigh > 0 && dispMv > lim.mvHigh) {
            pushCand("mv_high", "ventilation", "medium", "fieldsetSpiro", "MV HIGH " + dispMv.toFixed(1), { delaySec: valDelay + 3 });
        } else if (lim.mvLow > 0 && dispMv < lim.mvLow && dispMv >= 0) {
            pushCand("mv_low", "ventilation", "medium", "fieldsetSpiro", "MV LOW " + dispMv.toFixed(1), { delaySec: valDelay + 3 });
        }
    }

    if (SimState.monitor.connectedFlag && !faultGasOff && !isVentPaused && !isNaN(dispEtCO2)) {
        if (dispEtCO2 > lim.etco2HighHigh) {
            pushCand("etco2_high", "ventilation", "high", "fieldsetAgm", "EtCO2 HIGH " + dispEtCO2.toFixed(0), { delaySec: 0 });
        } else if (!isApneaAlarm && !isCo2ApneaAlarm && dispEtCO2 < lim.etco2LowHigh && (dispEtCO2 > 0 || SimState.resp.monRr >= 1)) {
            if (SimState.resp.monRr >= 1 || dispEtCO2 > 4) {
                pushCand("etco2_low", "ventilation", "high", "fieldsetAgm", "EtCO2 LOW " + dispEtCO2.toFixed(0), { delaySec: valDelay });
            }
        } else if (dispEtCO2 > lim.etco2HighMed) {
            pushCand("etco2_high", "ventilation", "medium", "fieldsetAgm", "EtCO2 HIGH " + dispEtCO2.toFixed(0), { delaySec: valDelay + 1 });
        } else if (!isApneaAlarm && !isCo2ApneaAlarm && dispEtCO2 >= lim.etco2LowHigh && dispEtCO2 < lim.etco2LowMed) {
            pushCand("etco2_low", "ventilation", "medium", "fieldsetAgm", "EtCO2 LOW " + dispEtCO2.toFixed(0), { delaySec: valDelay + 1 });
        }
    }

    var fiCo2Val = (typeof SimState !== "undefined" && SimState && SimState.gas && typeof SimState.gas.fiCo2 === "number")
        ? SimState.gas.fiCo2
        : 0;
    if (SimState.monitor.connectedFlag && !faultGasOff && !isVentPaused && fiCo2Val >= 4.0) {
        pushCand("in_co2_high", "ventilation", "medium", "fieldsetAgm", "INSP CO2 HIGH " + fiCo2Val.toFixed(0), { delaySec: valDelay, noEscalate: true });
    }

    if (SimState.monitor.connectedFlag && !faultGasOff && !isVentPaused) {
        var activeAgentCnt = 0;
        if (((SimState.gas.alvDes || 0) + (SimState.gas.fiDes || 0)) >= 0.25) activeAgentCnt += 1;
        if (((SimState.gas.alvIso || 0) + (SimState.gas.fiIso || 0)) >= 0.15) activeAgentCnt += 1;
        if (((SimState.gas.alvSev || 0) + (SimState.gas.fiSev || 0)) >= 0.18) activeAgentCnt += 1;
        if (((SimState.gas.alvEnf || 0) + (SimState.gas.fiEnf || 0)) >= 0.15) activeAgentCnt += 1;
        if (((SimState.gas.alvHal || 0) + (SimState.gas.fiHal || 0)) >= 0.15) activeAgentCnt += 1;
        if (activeAgentCnt >= 2) {
            pushCand("second_agent", "ventilation", "low", "fieldsetAgm", "2ND AGENT DETECTED", { delaySec: 1, noEscalate: true });
        }
    }

    if (SimState.vent.vaporizerAmount > (al.lastXMacDial || 0) + 0.1) {
        al.xMacWashoutAcked = false;
    }
    al.lastXMacDial = SimState.vent.vaporizerAmount;

    var macEl = $("txtMac");
    var dispMac = ReadMonitorNum("txtMac");
    if (isNaN(dispMac) && (!macEl || macEl.offsetParent === null) && typeof SimState.gas.mac === "number" && isFinite(SimState.gas.mac)) {
        dispMac = SimState.gas.mac;
    }
    var isMaintenancePhase = (SimState && SimState.case && SimState.case.surgicalPhase === "operating") || (SimState.case.surgeonModeStr === "operating");
    if (beh.xMacWarn !== false && SimState.monitor.connectedFlag && !faultGasOff && !isVentPaused && !isMechanicalArrest && al.agentActiveEver && isMaintenancePhase && !isNaN(dispMac)) {
        if (lim.xMacLow > 0 && dispMac < lim.xMacLow) {
            var xMacStartedAt = al.conditionStartSec["xmac_low"];
            var xMacActiveSec = (xMacStartedAt !== undefined) ? Math.max(0, curSec - xMacStartedAt) : 0;
            var xMacPrio = (xMacActiveSec >= 60 && !al.xMacWashoutAcked && dispMac < 0.3) ? "medium" : "low";
            pushCand("xmac_low", "ventilation", xMacPrio, "fieldsetAgm", "xMAC LOW " + dispMac.toFixed(1), { delaySec: valDelay + 4, noEscalate: true });
        }
    }

    if (faultTempOff) {
        pushCand("temp_unplugged", "temperature", "low", "fieldsetTemp", "TEMP UNPLUGGED", { delaySec: 0, noEscalate: true });
    } else {
        var tempEl = $("txtTemperature");
        var dispTemp = ReadMonitorNum("txtTemperature");
        if (isNaN(dispTemp) && (!tempEl || tempEl.offsetParent === null) && typeof SimState.hemo.temperature === "number" && isFinite(SimState.hemo.temperature)) {
            dispTemp = SimState.hemo.temperature;
        }
        if (!isNaN(dispTemp)) {
            if (dispTemp >= lim.tempHighHigh) {
                pushCand("temp_high", "temperature", "high", "fieldsetTemp", "TEMP HIGH " + dispTemp.toFixed(1), { delaySec: 0 });
            } else if (dispTemp <= lim.tempLowHigh) {
                pushCand("temp_low", "temperature", "high", "fieldsetTemp", "TEMP LOW " + dispTemp.toFixed(1), { delaySec: 0 });
            } else if (dispTemp >= lim.tempHighMed) {
                pushCand("temp_high", "temperature", "medium", "fieldsetTemp", "TEMP HIGH " + dispTemp.toFixed(1), { delaySec: valDelay + 2 });
            } else if (dispTemp <= lim.tempLowMed) {
                pushCand("temp_low", "temperature", "medium", "fieldsetTemp", "TEMP LOW " + dispTemp.toFixed(1), { delaySec: valDelay + 2 });
            }
        }
    }

    var seenKeys = {};
    for (var ci = 0; ci < candidates.length; ci++) {
        var c = candidates[ci];
        seenKeys[c.key] = true;
        if (al.conditionStartSec[c.key] === undefined) {
            al.conditionStartSec[c.key] = curSec;
        }
        var activeForSec = Math.max(0, curSec - al.conditionStartSec[c.key]);
        if (c.delaySec <= 0 || activeForSec >= c.delaySec) {
            if (beh.escalatePersistent && !c.noEscalate && c.prio === "low" && activeForSec >= 25) {
                c.prio = "medium";
            }
            list.push(c);
        }
    }

    for (var tk in al.conditionStartSec) {
        if (Object.prototype.hasOwnProperty.call(al.conditionStartSec, tk) && !seenKeys[tk]) {
            delete al.conditionStartSec[tk];
            if (al.conditionStartMs && al.conditionStartMs[tk] !== undefined) delete al.conditionStartMs[tk];
            if (al.ackedKeys && al.ackedKeys[tk]) delete al.ackedKeys[tk];
        }
    }

    return list;
}

function ClearAlarmClasses() {
    var boxes = ["fieldsetEcg", "fieldsetP1", "fieldsetSpo2", "fieldsetAgm", "fieldsetAwp", "fieldsetSpiro", "fieldsetTemp"];
    for (var i = 0; i < boxes.length; i++) {
        var el = $(boxes[i]);
        if (el) { el.classList.remove("alarm-high", "alarm-medium", "alarm-low"); }
    }
}

/**
 * Updates the top Drager monitor alarm header banner, cycling tied top-priority messages.
 */
function UpdateAlarmHeaderUi() {
    var bar = $("divDragerAlarmBar");
    var btn = $("btnAudioPause");
    if (!bar || !btn) return;

    var al = EnsureAlarmState();
    var isSimPaused = IsSimPaused();
    var curSec = (typeof SimState.case.timeInSec === "number" && isFinite(SimState.case.timeInSec)) ? SimState.case.timeInSec : 0;

    if (al.pausedUntilSec > curSec) {
        var rem = Math.max(0, Math.ceil(al.pausedUntilSec - curSec));
        var mm = Math.floor(rem / 60);
        var ss = rem % 60;
        btn.textContent = "Ack " + mm + ":" + (ss < 10 ? "0" : "") + ss;
        btn.classList.add("paused");
    } else {
        btn.textContent = "Acknowledge";
        btn.classList.remove("paused");
    }

    if (!SimState.case.running || isSimPaused || al.activeAlarms.length === 0) {
        if (!bar.classList.contains("alarm-idle")) {
            bar.classList.remove("alarm-high", "alarm-medium", "alarm-low");
            bar.classList.add("alarm-idle");
        }
        bar.textContent = !SimState.case.running
            ? "STANDBY"
            : (isSimPaused ? "PAUSED" : "MONITORING");
        return;
    }

    var topPrio = al.activeAlarms[0].prio;
    var pool = [];
    for (var pi = 0; pi < al.activeAlarms.length; pi++) {
        if (al.activeAlarms[pi].prio === topPrio) {
            pool.push(al.activeAlarms[pi]);
        }
    }
    var idx = pool.length > 1 ? ((al.cycleIndex || 0) % pool.length) : 0;
    var shown = pool[idx] || al.activeAlarms[0];
    var extra = al.activeAlarms.length > 1 ? (" (+" + (al.activeAlarms.length - 1) + ")") : "";
    var ackTag = (al.pausedUntilSec > curSec && al.ackedKeys && al.ackedKeys[shown.key]) ? " [ACK]" : "";
    var targetCls = "alarm-" + shown.prio;
    if (!bar.classList.contains(targetCls)) {
        bar.classList.remove("alarm-high", "alarm-medium", "alarm-low", "alarm-idle");
        bar.classList.add(targetCls);
    }
    bar.textContent = shown.msg + extra + ackTag;
}

/**
 * Phase-locks CSS alarm flash animations across the top banner and all monitor fieldsets.
 */
function SyncAlarmFlashAnimations() {
    var ids = ["divDragerAlarmBar", "fieldsetEcg", "fieldsetP1", "fieldsetSpo2", "fieldsetAgm", "fieldsetAwp", "fieldsetSpiro", "fieldsetTemp"];
    for (var i = 0; i < ids.length; i++) {
        var el = $(ids[i]);
        if (!el || typeof el.getAnimations !== "function") continue;
        var anims = el.getAnimations();
        for (var j = 0; j < anims.length; j++) {
            var a = anims[j];
            if (a && (a.animationName === "dragerFlashHigh" || a.animationName === "dragerFlashMedium")) {
                if (a.startTime !== 0) a.startTime = 0;
            }
        }
    }
}

/**
 * Evaluates alarms, updates monitor fieldsets and banner cycling, and rotates IEC audio melodies.
 * @param {boolean} uiOnly True when refreshing visuals without advancing audio playback cadence.
 */
function UpdateAlarms(uiOnly) {
    if (IsSimPaused()) return;

    var al = EnsureAlarmState();
    var curSec = (typeof SimState.case.timeInSec === "number" && isFinite(SimState.case.timeInSec)) ? SimState.case.timeInSec : 0;
    al.activeAlarms = EvaluateAlarms(uiOnly);
    for (var mi = 0; mi < al.activeAlarms.length; mi++) {
        var am = al.activeAlarms[mi];
        var mk = (am.prio === "high") ? "!!!" : ((am.prio === "medium") ? "!!" : "!");
        var txt = String(am.msg || "").replace(/^[!*]+\s*|\s*[!*]+$/g, "");
        am.msg = mk + " " + txt + " " + mk;
    }
    var rank = { high: 3, medium: 2, low: 1 };
    al.activeAlarms.sort(function (a, b) {
        var prioDiff = rank[b.prio] - rank[a.prio];
        if (prioDiff !== 0) return prioDiff;
        var aHasArr = (typeof a.arrRank === "number");
        var bHasArr = (typeof b.arrRank === "number");
        if (aHasArr && bHasArr) return a.arrRank - b.arrRank;
        if (aHasArr !== bHasArr) return aHasArr ? -1 : 1;
        return 0;
    });

    var newActiveMap = {};
    var newlyTriggeredByPrio = {};
    var newlyTriggeredKeyByPrio = {};
    var breakthrough = false;
    for (var hi = 0; hi < al.activeAlarms.length; hi++) {
        var curA = al.activeAlarms[hi];
        newActiveMap[curA.key] = { prio: curA.prio, msg: curA.msg, cat: curA.cat };
        if (!al.prevActiveMap[curA.key] || rank[curA.prio] > rank[al.prevActiveMap[curA.key].prio]) {
            PushAlarmHistoryEntry(al, "ON", curA.prio, curA.msg);
            if (!al.ackedKeys[curA.key] && !newlyTriggeredByPrio[curA.prio]) {
                newlyTriggeredByPrio[curA.prio] = curA.cat;
                newlyTriggeredKeyByPrio[curA.prio] = curA.key;
            }
            if (al.pausedUntilSec > curSec && !al.ackedKeys[curA.key] &&
                (rank[curA.prio] >= 2 || rank[curA.prio] > (al.lastAckPrioRank || 0))) {
                breakthrough = true;
            }
        }
    }
    for (var pk in al.prevActiveMap) {
        if (Object.prototype.hasOwnProperty.call(al.prevActiveMap, pk) && !newActiveMap[pk]) {
            PushAlarmHistoryEntry(al, "CLR", al.prevActiveMap[pk].prio, al.prevActiveMap[pk].msg);
        }
    }
    al.prevActiveMap = newActiveMap;

    if (breakthrough) {
        al.pausedUntilSec = 0;
    }

    if (!uiOnly && al.activeAlarms.length > 0 && curSec - (al.cycleLastCaseSec || 0) >= 2) {
        al.cycleLastCaseSec = curSec;
        al.cycleIndex = ((al.cycleIndex || 0) + 1) % Math.max(1, al.activeAlarms.length);
    } else if (al.activeAlarms.length <= 1) {
        al.cycleIndex = 0;
    }

    var bestEcgArr = null;
    for (var ai = 0; ai < al.activeAlarms.length; ai++) {
        var item = al.activeAlarms[ai];
        if (item.arrCode && item.arrRank >= 1 && item.arrRank <= 12) {
            if (!bestEcgArr || item.arrRank < bestEcgArr.arrRank) {
                bestEcgArr = item;
            }
        }
    }
    if (bestEcgArr) {
        UpdateEcgArrBadge(bestEcgArr.arrCode, bestEcgArr.prio);
    } else {
        UpdateEcgArrBadge("", "");
    }

    var boxTop = {};
    for (var i = 0; i < al.activeAlarms.length; i++) {
        var a = al.activeAlarms[i];
        if (!boxTop[a.box] || rank[a.prio] > rank[boxTop[a.box]]) {
            boxTop[a.box] = a.prio;
        }
    }
    var boxes = ["fieldsetEcg", "fieldsetP1", "fieldsetSpo2", "fieldsetAgm", "fieldsetAwp", "fieldsetSpiro", "fieldsetTemp"];
    for (var bi = 0; bi < boxes.length; bi++) {
        var boxId = boxes[bi];
        var el = $(boxId);
        if (!el) continue;
        var nextCls = boxTop[boxId] ? ("alarm-" + boxTop[boxId]) : "";
        var prioClasses = ["alarm-high", "alarm-medium", "alarm-low"];
        for (var ci = 0; ci < prioClasses.length; ci++) {
            if (prioClasses[ci] !== nextCls) el.classList.remove(prioClasses[ci]);
        }
        if (nextCls && !el.classList.contains(nextCls)) {
            el.classList.add(nextCls);
        }
    }

    UpdateAlarmHeaderUi();
    SyncAlarmFlashAnimations();

    if (al.activeAlarms.length === 0) {
        al.lastPrio = "";
        al.pendingAudioKey = "";
        al.pendingAudioCat = "";
        al.pendingAudioPrio = "";
        return;
    }

    if (curSec < al.pausedUntilSec) {
        al.pendingAudioKey = "";
        al.pendingAudioCat = "";
        al.pendingAudioPrio = "";
        return;
    }

    if (!uiOnly && SimState.case.currentState && SimState.case.currentState.finalState === 0) {
        var top = al.activeAlarms[0];
        var newCat = newlyTriggeredByPrio[top.prio] || "";
        var newKey = newlyTriggeredKeyByPrio[top.prio] || "";
        if (newKey && (!al.pendingAudioPrio || rank[top.prio] >= (rank[al.pendingAudioPrio] || 0))) {
            al.pendingAudioKey = newKey;
            al.pendingAudioCat = newCat;
            al.pendingAudioPrio = top.prio;
        }
        if (al.pendingAudioKey && (al.pendingAudioPrio !== top.prio || !newActiveMap[al.pendingAudioKey])) {
            al.pendingAudioKey = "";
            al.pendingAudioCat = "";
            al.pendingAudioPrio = "";
        }

        var burstActive = Boolean(
            typeof SynthAudioCtx !== "undefined" &&
            SynthAudioCtx &&
            SynthAudioCtx.currentTime < (al.burstEndCtxTime || 0)
        );
        if (burstActive) return;

        var catsAtTopPrio = [];
        for (var ki = 0; ki < al.activeAlarms.length; ki++) {
            var ca = al.activeAlarms[ki];
            if (ca.prio === top.prio && catsAtTopPrio.indexOf(ca.cat) === -1) {
                catsAtTopPrio.push(ca.cat);
            }
        }
        var nowMs = Date.now();
        var intervalMs = (top.prio === "high") ? 4500 : ((top.prio === "medium") ? 7000 : 16000);
        var escalated = rank[top.prio] > (rank[al.lastPrio] || 0);
        var pendingCat = (al.pendingAudioKey && al.pendingAudioPrio === top.prio) ? al.pendingAudioCat : "";
        var newKeyArrived = Boolean(al.pendingAudioKey && al.pendingAudioPrio === top.prio);

        if (escalated || newKeyArrived || (nowMs - al.lastPlayTime >= intervalMs)) {
            var chosenCat = top.cat;
            if (catsAtTopPrio.length > 0) {
                if (pendingCat && catsAtTopPrio.indexOf(pendingCat) !== -1) {
                    chosenCat = pendingCat;
                    al.catAudioIdx = catsAtTopPrio.indexOf(pendingCat);
                } else {
                    al.catAudioIdx = ((al.catAudioIdx || 0) + 1) % catsAtTopPrio.length;
                    chosenCat = catsAtTopPrio[al.catAudioIdx];
                }
            }
            if (PlayIecAlarmBurst(chosenCat, top.prio)) {
                al.lastPlayTime = nowMs;
                al.lastPrio = top.prio;
                al.lastPlayedCatByPrio[top.prio] = chosenCat;
                al.pendingAudioKey = "";
                al.pendingAudioCat = "";
                al.pendingAudioPrio = "";
            }
        }
    }
}

function SyncSimPauseAudio() {
    var isSimPaused = IsSimPaused();
    var al = EnsureAlarmState();

    if (isSimPaused || !SimState.case.running) {
        if (!al.simPausedAtMs) {
            al.simPausedAtMs = Date.now();
        }
        StopActiveAlarmBurst(true);
        if (typeof SynthAudioCtx !== "undefined" && SynthAudioCtx && SynthAudioCtx.state === "running") {
            SynthAudioCtx.suspend();
        }
        UpdateAlarmHeaderUi();
    } else {
        var wasPaused = Boolean(al.simPausedAtMs);
        al.simPausedAtMs = 0;
        if (wasPaused) {
            al.lastPlayTime = 0;
            al.lastPrio = "";
        }
        if (typeof SynthAudioCtx !== "undefined" && SynthAudioCtx && SynthAudioCtx.state === "suspended") {
            if (!_alarmResumePending) {
                _alarmResumePending = true;
                SynthAudioCtx.resume().then(function () {
                    _alarmResumePending = false;
                    UpdateAlarmHeaderUi();
                    if (!IsSimPaused() && SimState.case.running && typeof UpdateAlarms === "function") {
                        UpdateAlarms();
                    }
                }, function () {
                    _alarmResumePending = false;
                });
            }
        } else {
            UpdateAlarmHeaderUi();
            if (wasPaused && typeof UpdateAlarms === "function") {
                UpdateAlarms();
            }
        }
    }
}

function InstallAlarmHooks() {
    if (typeof EnsureAudioCtx === "function" && !EnsureAudioCtx._alarmWrapped) {
        var _origEnsureAudioCtx = EnsureAudioCtx;
        EnsureAudioCtx = function () {
            if (typeof IsSimPaused === "function" && IsSimPaused()) return;
            return _origEnsureAudioCtx.apply(this, arguments);
        };
        EnsureAudioCtx._alarmWrapped = true;
    }

    if (typeof ClickBtnTime === "function" && !ClickBtnTime._alarmWrapped) {
        var _origClickBtnTime = ClickBtnTime;
        ClickBtnTime = function () {
            var res = _origClickBtnTime.apply(this, arguments);
            SyncSimPauseAudio();
            return res;
        };
        ClickBtnTime._alarmWrapped = true;
    }

    if (typeof StopWaveformLoop === "function" && !StopWaveformLoop._alarmWrapped) {
        var _origStopWaveformLoop = StopWaveformLoop;
        StopWaveformLoop = function () {
            var al = EnsureAlarmState();
            al.loopStopped = true;
            var res = _origStopWaveformLoop.apply(this, arguments);
            SyncSimPauseAudio();
            return res;
        };
        StopWaveformLoop._alarmWrapped = true;
    }

    if (typeof StartWaveformLoop === "function" && !StartWaveformLoop._alarmWrapped) {
        var _origStartWaveformLoop = StartWaveformLoop;
        StartWaveformLoop = function () {
            var al = EnsureAlarmState();
            al.loopStopped = false;
            var res = _origStartWaveformLoop.apply(this, arguments);
            SyncSimPauseAudio();
            return res;
        };
        StartWaveformLoop._alarmWrapped = true;
    }

    var mon = (typeof $ === "function") ? $("divMonitor") : null;
    if (mon && !mon._alarmObsAttached && typeof MutationObserver !== "undefined") {
        var obs = new MutationObserver(function () {
            SyncSimPauseAudio();
        });
        obs.observe(mon, { attributes: true, attributeFilter: ["class"] });
        mon._alarmObsAttached = true;
    }

    var bar = (typeof $ === "function") ? $("divDragerAlarmBar") : null;
    if (bar && !bar._cycleHooked) {
        bar.addEventListener("click", function () {
            var alState = EnsureAlarmState();
            if (!alState || !alState.activeAlarms || alState.activeAlarms.length <= 1) return;
            alState.cycleIndex = ((alState.cycleIndex || 0) + 1) % alState.activeAlarms.length;
            UpdateAlarmHeaderUi();
        });
        bar._cycleHooked = true;
    }
}

InstallAlarmHooks();
if (typeof document !== "undefined" && document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", InstallAlarmHooks);
}
if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
    window.addEventListener("load", InstallAlarmHooks);
}