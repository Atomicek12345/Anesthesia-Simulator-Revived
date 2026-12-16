"use strict";

// ============================================================================
// 1. SIMSTATE ALARM STATE & LEGACY BRIDGE
// ============================================================================

var _fallbackAlarmState = null;
var _activeAlarmBurst = null;
var _alarmResumePending = false;

function CreateDefaultAlarmState() {
    return {
        pausedUntilSec: 0,
        apneaSec: 0,
        lastPlayTime: 0,
        lastPrio: "",
        activeAlarms: [],
        cachedBpSys: NaN,
        cachedBpMean: NaN,
        noPerfusionSec: 0,
        simPausedAtMs: 0,
        loopStopped: false,
        burstEndCtxTime: 0,
        lastEvalCaseSec: NaN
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
    return SimState.alarms;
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

// ============================================================================
// 2. IEC 60601-1-8 MELODIC ALARM AUDIO SYNTHESIZER
// ============================================================================

var IEC_NOTES = {
    C4: 261.63, D4: 293.67, E4: 329.63, F4: 349.23,
    Fs4: 369.99, G4: 392.00, A4: 440.00, B4: 493.88, C5: 523.25
};

var IEC_MELODIES = {
    general:     { med: ["C4", "C4", "C4"], high: ["C4", "C4", "C4", "C4", "C4"] },
    oxygen:      { med: ["C5", "B4", "A4"], high: ["C5", "B4", "A4", "G4", "F4"] },
    cardiac:     { med: ["C4", "E4", "G4"], high: ["C4", "E4", "G4", "G4", "C5"] },
    ventilation: { med: ["C4", "A4", "F4"], high: ["C4", "A4", "F4", "A4", "F4"] },
    temperature: { med: ["C4", "D4", "E4"], high: ["C4", "D4", "E4", "F4", "G4"] },
    perfusion:   { med: ["C4", "Fs4", "C4"], high: ["C4", "Fs4", "C4", "C4", "Fs4"] }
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
    ClearAlarmClasses();
    UpdateAlarmHeaderUi();
}

function ToggleAlarmPause() {
    if (!UserCaseRunning || IsSimPaused()) return;
    if (typeof EnsureAudioCtx === "function") { EnsureAudioCtx(); }
    var al = EnsureAlarmState();
    if (al.pausedUntilSec > CaseTimeInSec) {
        al.pausedUntilSec = 0;
    } else {
        al.pausedUntilSec = CaseTimeInSec + 120; // 2-minute Dräger Audio Pause
        StopActiveAlarmBurst(false);
    }
    UpdateAlarmHeaderUi();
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

    var mel = IEC_MELODIES[category] || IEC_MELODIES.general;
    var now = SynthAudioCtx.currentTime + 0.02;
    var dest = (typeof GetAudioMasterDest === "function" ? GetAudioMasterDest() : null) || SynthAudioCtx.destination;
    var burstGain = SynthAudioCtx.createGain();
    burstGain.gain.setValueAtTime(1.0, now);
    burstGain.connect(dest);

    var oscs = [];
    _activeAlarmBurst = { gain: burstGain, oscs: oscs };

    var al = EnsureAlarmState();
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
    }
    return false;
}

// ============================================================================
// 3. ALARM THRESHOLDS & EVALUATION ENGINE
// ============================================================================

function GetAlarmLimits() {
    var lbm = (CurrentCase && CurrentCase.leanBodyMass) ? CurrentCase.leanBodyMass : 70;
    var cat = (CurrentCase && CurrentCase.patientCategory) ? CurrentCase.patientCategory : "";
    if (!cat) {
        if (lbm < 12) cat = "neonatal";
        else if (lbm < 40) cat = "pediatric";
        else cat = "adult";
    }

    var defaults;
    if (cat === "neonatal") {
        defaults = {
            hrLowHigh: 75,  hrLowMed: 90,  hrHighMed: 175, hrHighHigh: 195,
            sbpLowHigh: 48, sbpLowMed: 58, sbpHighMed: 100, sbpHighHigh: 115,
            mapLowHigh: 35, mapLowMed: 42, mapHighMed: 75,  mapHighHigh: 85,
            pawHighMed: 28, pawHighHigh: 35,
            spo2LowHigh: 85, spo2LowMed: 90,
            etco2LowHigh: 18, etco2LowMed: 25, etco2HighMed: 48, etco2HighHigh: 55,
            apneaSec: 5,
            tempLowHigh: 34.0, tempLowMed: 35.4, tempHighMed: 38.0, tempHighHigh: 39.0
        };
    } else if (cat === "pediatric") {
        defaults = {
            hrLowHigh: 55,  hrLowMed: 65,  hrHighMed: 135, hrHighHigh: 155,
            sbpLowHigh: 68, sbpLowMed: 78, sbpHighMed: 130, sbpHighHigh: 145,
            mapLowHigh: 45, mapLowMed: 52, mapHighMed: 95,  mapHighHigh: 105,
            pawHighMed: 30, pawHighHigh: 38,
            spo2LowHigh: 88, spo2LowMed: 92,
            etco2LowHigh: 18, etco2LowMed: 25, etco2HighMed: 48, etco2HighHigh: 55,
            apneaSec: 5,
            tempLowHigh: 34.0, tempLowMed: 35.4, tempHighMed: 38.0, tempHighHigh: 39.0
        };
    } else {
        defaults = {
            hrLowHigh: 45,  hrLowMed: 52,  hrHighMed: 115, hrHighHigh: 140,
            sbpLowHigh: 75, sbpLowMed: 88, sbpHighMed: 165, sbpHighHigh: 190,
            mapLowHigh: 55, mapLowMed: 62, mapHighMed: 115, mapHighHigh: 130,
            pawHighMed: 34, pawHighHigh: 40,
            spo2LowHigh: 88, spo2LowMed: 92,
            etco2LowHigh: 18, etco2LowMed: 25, etco2HighMed: 48, etco2HighHigh: 55,
            apneaSec: 10,
            tempLowHigh: 34.0, tempLowMed: 35.4, tempHighMed: 38.0, tempHighHigh: 39.0
        };
    }

    if (CurrentCase && CurrentCase.alarmLimits) {
        for (var k in CurrentCase.alarmLimits) {
            if (Object.prototype.hasOwnProperty.call(CurrentCase.alarmLimits, k)) {
                defaults[k] = CurrentCase.alarmLimits[k];
            }
        }
    }
    return defaults;
}

function EvaluateAlarms(uiOnly) {
    var list = [];
    if (!UserCaseRunning || !CurrentState || IsSimPaused()) {
        return list;
    }

    var al = EnsureAlarmState();
    var rhythm = CurrentState.rhythm || "Sinus1";
    var dispHr = ReadMonitorNum("txtHr");
    var isArrest = (rhythm === "Asystole1" || rhythm === "Vfib2" || dispHr === 0 || PddHr < 11);
    var lim = GetAlarmLimits();
    var isVentPaused = (typeof UserVentPausedSec === "number" && UserVentPausedSec > 0);

    var dtSec = 0;
    if (!uiOnly) {
        dtSec = 1;
        if (typeof CaseTimeInSec === "number" && isFinite(CaseTimeInSec)) {
            if (typeof al.lastEvalCaseSec === "number" && isFinite(al.lastEvalCaseSec)) {
                dtSec = (CaseTimeInSec >= al.lastEvalCaseSec)
                    ? Math.min(CaseTimeInSec - al.lastEvalCaseSec, 5)
                    : 1;
            }
            al.lastEvalCaseSec = CaseTimeInSec;
        }
    }

    // 1. GENERAL
    if (!isVentPaused && !UserConnectedFlag && CaseTimeInSec > 45 && PddDoa > 0.8) {
        list.push({ cat: "general", prio: "medium", box: "fieldsetAgm", msg: "CIRCUIT DISCONNECTED" });
    }

    // 2. CARDIAC
    var isLethalRhythm = (rhythm === "Asystole1" || rhythm === "Vfib2" || rhythm === "Vtach3" || dispHr === 0);
    if (rhythm === "Asystole1") {
        list.push({ cat: "cardiac", prio: "high", box: "fieldsetEcg", msg: "*** ASYSTOLE ***" });
    } else if (rhythm === "Vfib2") {
        list.push({ cat: "cardiac", prio: "high", box: "fieldsetEcg", msg: "*** VENT FIB ***" });
    } else if (rhythm === "Vtach3") {
        list.push({ cat: "cardiac", prio: "high", box: "fieldsetEcg", msg: "*** VENT TACH ***" });
    } else if (dispHr === 0) {
        list.push({ cat: "cardiac", prio: "high", box: "fieldsetEcg", msg: "*** ASYSTOLE ***" });
    } else if (!isNaN(dispHr)) {
        if (dispHr > lim.hrHighHigh) {
            list.push({ cat: "cardiac", prio: "high", box: "fieldsetEcg", msg: "*** HR HIGH " + dispHr.toFixed(0) + " ***" });
        } else if (dispHr < lim.hrLowHigh) {
            list.push({ cat: "cardiac", prio: "high", box: "fieldsetEcg", msg: "*** HR LOW " + dispHr.toFixed(0) + " ***" });
        } else if (dispHr > lim.hrHighMed) {
            list.push({ cat: "cardiac", prio: "medium", box: "fieldsetEcg", msg: "HR HIGH " + dispHr.toFixed(0) });
        } else if (dispHr < lim.hrLowMed) {
            list.push({ cat: "cardiac", prio: "medium", box: "fieldsetEcg", msg: "HR LOW " + dispHr.toFixed(0) });
        }
    }

    if (!isLethalRhythm && !isNaN(dispHr)) {
        if (rhythm === "Afib6") {
            list.push({ cat: "cardiac", prio: "medium", box: "fieldsetEcg", msg: "ATRIAL FIB" });
        } else if (rhythm === "Bigeminy" || rhythm === "Trigeminy" || rhythm === "Sinus3" || rhythm === "Sinus2" || rhythm === "PVC") {
            list.push({ cat: "cardiac", prio: "medium", box: "fieldsetEcg", msg: "PVC / ECTOPY" });
        }
    }

    var stMax = Math.max(Math.abs(CurrentState.stSegII || 0), Math.abs(CurrentState.stSegV5 || 0));
    if (stMax >= 1.5 && !isArrest && !isNaN(dispHr)) {
        list.push({ cat: "cardiac", prio: "medium", box: "fieldsetEcg", msg: "ST DEVIATION" });
    }

    if (UserMonitorDisplayStr === "abp" || (UserMonitorDisplayStr === "nbp" && UserNbpModeStr !== "inflating")) {
        var sdEl = $("txtS-D");
        var mVal = ReadMonitorNum("txtM");
        if (sdEl && sdEl.offsetParent !== null && sdEl.textContent.indexOf("/") > 0 && !isNaN(mVal) && mVal > 0) {
            var sVal = parseFloat(sdEl.textContent.split("/")[0]);
            if (isFinite(sVal) && sVal > 0) {
                al.cachedBpSys = sVal;
                al.cachedBpMean = mVal;
            }
        } else if (UserMonitorDisplayStr === "abp" && !UserInsertedArtLineFlag) {
            al.cachedBpSys = NaN;
            al.cachedBpMean = NaN;
        }
    } else if (UserInsertedArtLineFlag && PddAbpS > 0 && PddAbpM > 0) {
        al.cachedBpSys = PddAbpS;
        al.cachedBpMean = PddAbpM;
    } else if (!UserInsertedArtLineFlag && UserMonitorDisplayStr !== "nbp") {
        al.cachedBpSys = NaN;
        al.cachedBpMean = NaN;
    }

    if (!isArrest && !isNaN(al.cachedBpSys) && !isNaN(al.cachedBpMean)) {
        if (al.cachedBpSys < lim.sbpLowHigh || al.cachedBpMean < lim.mapLowHigh) {
            list.push({ cat: "cardiac", prio: "high", box: "fieldsetP1", msg: "*** BP LOW " + al.cachedBpSys.toFixed(0) + " ***" });
        } else if (al.cachedBpSys > lim.sbpHighHigh || al.cachedBpMean > lim.mapHighHigh) {
            list.push({ cat: "cardiac", prio: "high", box: "fieldsetP1", msg: "*** BP HIGH " + al.cachedBpSys.toFixed(0) + " ***" });
        } else if (al.cachedBpSys < lim.sbpLowMed || al.cachedBpMean < lim.mapLowMed) {
            list.push({ cat: "cardiac", prio: "medium", box: "fieldsetP1", msg: "BP LOW " + al.cachedBpSys.toFixed(0) });
        } else if (al.cachedBpSys > lim.sbpHighMed || al.cachedBpMean > lim.mapHighMed) {
            list.push({ cat: "cardiac", prio: "medium", box: "fieldsetP1", msg: "BP HIGH " + al.cachedBpSys.toFixed(0) });
        }
    }

    // 3. OXYGEN & NO-PERFUSION SpO2 BLANKING (--- after 7s)
    var noPerfusion = (isArrest && !UserDoingCprFlag) || (!UserDoingCprFlag && CurrentState.spSignal === 0);
    if (!uiOnly) {
        al.noPerfusionSec = noPerfusion ? (al.noPerfusionSec + dtSec) : 0;
    }

    if (noPerfusion && al.noPerfusionSec >= 7) {
        if ($("txtSpo2Sat"))    { $("txtSpo2Sat").innerHTML = "---"; }
        if ($("txtSpo2Hr"))     { $("txtSpo2Hr").innerHTML = "Rate ---"; }
        if ($("txtSpo2signal")) { $("txtSpo2signal").innerHTML = ""; }
    } else if (UserDoingCprFlag && isArrest) {
        if ($("txtSpo2Sat") && typeof PrpSpO2 === "number") { $("txtSpo2Sat").innerHTML = PrpSpO2.toFixed(0); }
        if ($("txtSpo2Hr"))     { $("txtSpo2Hr").innerHTML = "Rate 100"; }
        if ($("txtSpo2signal")) { $("txtSpo2signal").innerHTML = "*"; }
    }

    var dispSpo2 = ReadMonitorNum("txtSpo2Sat");
    if (!isNaN(dispSpo2)) {
        if (dispSpo2 < lim.spo2LowHigh) {
            list.push({ cat: "oxygen", prio: "high", box: "fieldsetSpo2", msg: "*** SpO2 LOW " + dispSpo2.toFixed(0) + "% ***" });
        } else if (dispSpo2 < lim.spo2LowMed) {
            list.push({ cat: "oxygen", prio: "medium", box: "fieldsetSpo2", msg: "SpO2 LOW " + dispSpo2.toFixed(0) + "%" });
        }
    }

    var dispFiO2 = ReadMonitorNum("txtI-O2");
    if (UserConnectedFlag && !isNaN(dispFiO2)) {
        if (dispFiO2 < 19) {
            list.push({ cat: "oxygen", prio: "high", box: "fieldsetAgm", msg: "*** FiO2 LOW " + dispFiO2.toFixed(0) + "% ***" });
        } else if (dispFiO2 < 21) {
            list.push({ cat: "oxygen", prio: "medium", box: "fieldsetAgm", msg: "FiO2 LOW " + dispFiO2.toFixed(0) + "%" });
        }
    }

    // 4. VENTILATION
    var dispEtCO2 = ReadMonitorNum("txtEtCO2");
    var apneaThresh = (typeof lim.apneaSec === "number" && lim.apneaSec > 0) ? lim.apneaSec : 10;
    var engNoBreathSec = (typeof SimState !== "undefined" && SimState && SimState.resp && typeof SimState.resp.agmNoBreathSec === "number")
        ? SimState.resp.agmNoBreathSec
        : 0;
    var noVentilation = (!isVentPaused && UserConnectedFlag && (
        !(PrpMonRr >= 1) ||
        !(PrpEtCO2 >= 4) ||
        (!isNaN(dispEtCO2) && dispEtCO2 < 4) ||
        engNoBreathSec >= apneaThresh
    ));
    if (!uiOnly) {
        if (isVentPaused || !UserConnectedFlag) {
            al.apneaSec = 0;
        } else if (engNoBreathSec > 0) {
            al.apneaSec = Math.max(al.apneaSec, engNoBreathSec);
        } else {
            al.apneaSec = noVentilation ? (al.apneaSec + dtSec) : 0;
        }
    }
    var isApneaAlarm = (!isVentPaused && UserConnectedFlag && al.apneaSec >= apneaThresh);
    if (isApneaAlarm) {
        list.push({ cat: "ventilation", prio: "high", box: "fieldsetAgm", msg: "*** APNEA ***" });
    } else if (!isVentPaused && UserConnectedFlag && UserBreathModeStr === "ventilator" && UserVentSubMode === "PSV" && UserApneaBackup && PrpSpontEffort <= 0.08) {
        list.push({ cat: "ventilation", prio: "medium", box: "fieldsetAwp", msg: "PSV APNEA BACKUP" });
    }

    var dispPip = ReadMonitorNum("txtPip");
    if (UserConnectedFlag && !isNaN(dispPip)) {
        if (dispPip > lim.pawHighHigh) {
            list.push({ cat: "ventilation", prio: "high", box: "fieldsetAwp", msg: "*** PAW HIGH " + dispPip.toFixed(0) + " ***" });
        } else if (dispPip > lim.pawHighMed) {
            list.push({ cat: "ventilation", prio: "medium", box: "fieldsetAwp", msg: "PAW HIGH " + dispPip.toFixed(0) });
        }
    }

    if (UserConnectedFlag && !isNaN(dispEtCO2)) {
        if (dispEtCO2 > lim.etco2HighHigh) {
            list.push({ cat: "ventilation", prio: "high", box: "fieldsetAgm", msg: "*** EtCO2 HIGH " + dispEtCO2.toFixed(0) + " ***" });
        } else if (!isApneaAlarm && dispEtCO2 < lim.etco2LowHigh && (dispEtCO2 > 0 || PrpMonRr >= 1)) {
            if (PrpMonRr >= 1 || dispEtCO2 > 4) {
                list.push({ cat: "ventilation", prio: "high", box: "fieldsetAgm", msg: "*** EtCO2 LOW " + dispEtCO2.toFixed(0) + " ***" });
            }
        } else if (dispEtCO2 > lim.etco2HighMed) {
            list.push({ cat: "ventilation", prio: "medium", box: "fieldsetAgm", msg: "EtCO2 HIGH " + dispEtCO2.toFixed(0) });
        } else if (!isApneaAlarm && dispEtCO2 >= lim.etco2LowHigh && dispEtCO2 < lim.etco2LowMed) {
            list.push({ cat: "ventilation", prio: "medium", box: "fieldsetAgm", msg: "EtCO2 LOW " + dispEtCO2.toFixed(0) });
        }
    }

    // 5. TEMPERATURE
    var dispTemp = ReadMonitorNum("txtTemperature");
    if (!isNaN(dispTemp)) {
        if (dispTemp >= lim.tempHighHigh) {
            list.push({ cat: "temperature", prio: "high", box: "fieldsetTemp", msg: "*** TEMP HIGH " + dispTemp.toFixed(1) + " ***" });
        } else if (dispTemp <= lim.tempLowHigh) {
            list.push({ cat: "temperature", prio: "high", box: "fieldsetTemp", msg: "*** TEMP LOW " + dispTemp.toFixed(1) + " ***" });
        } else if (dispTemp >= lim.tempHighMed) {
            list.push({ cat: "temperature", prio: "medium", box: "fieldsetTemp", msg: "TEMP HIGH " + dispTemp.toFixed(1) });
        } else if (dispTemp <= lim.tempLowMed) {
            list.push({ cat: "temperature", prio: "medium", box: "fieldsetTemp", msg: "TEMP LOW " + dispTemp.toFixed(1) });
        }
    }

    // 6. PERFUSION
    if (noPerfusion && al.noPerfusionSec >= 7) {
        list.push({ cat: "perfusion", prio: "medium", box: "fieldsetSpo2", msg: "SpO2 NO PULSE" });
    } else if (UserDoingCprFlag && isArrest) {
        list.push({ cat: "perfusion", prio: "medium", box: "fieldsetSpo2", msg: "SpO2 LOW PERFUSION" });
    } else if (!isArrest && CurrentState.spSignal === 1) {
        list.push({ cat: "perfusion", prio: "medium", box: "fieldsetSpo2", msg: "LOW PERFUSION" });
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

function UpdateAlarmHeaderUi() {
    var bar = $("divDragerAlarmBar");
    var btn = $("btnAudioPause");
    if (!bar || !btn) return;

    var al = EnsureAlarmState();
    var isSimPaused = IsSimPaused();

    if (al.pausedUntilSec > CaseTimeInSec) {
        var rem = Math.max(0, Math.ceil(al.pausedUntilSec - CaseTimeInSec));
        var mm = Math.floor(rem / 60);
        var ss = rem % 60;
        btn.innerHTML = "Paused " + mm + ":" + (ss < 10 ? "0" : "") + ss;
        btn.classList.add("paused");
    } else {
        btn.innerHTML = "Audio Pause";
        btn.classList.remove("paused");
    }

    bar.classList.remove("alarm-high", "alarm-medium", "alarm-low", "alarm-idle");
    if (!UserCaseRunning || isSimPaused || al.activeAlarms.length === 0) {
        bar.classList.add("alarm-idle");
        bar.innerHTML = !UserCaseRunning
            ? "STANDBY"
            : (isSimPaused
                ? "PAUSED"
                : (typeof UserVentPausedSec === "number" && UserVentPausedSec > 0
                    ? ("VENT PAUSED " + Math.ceil(UserVentPausedSec) + "s")
                    : "MONITORING"));
        return;
    }

    var top = al.activeAlarms[0];
    var extra = al.activeAlarms.length > 1 ? (" (+" + (al.activeAlarms.length - 1) + ")") : "";
    bar.classList.add("alarm-" + top.prio);
    bar.innerHTML = top.msg + extra;
}

function UpdateAlarms(uiOnly) {
    if (IsSimPaused()) return;

    var al = EnsureAlarmState();
    al.activeAlarms = EvaluateAlarms(uiOnly);
    var rank = { high: 3, medium: 2, low: 1 };
    al.activeAlarms.sort(function (a, b) { return rank[b.prio] - rank[a.prio]; });

    ClearAlarmClasses();
    var boxTop = {};
    for (var i = 0; i < al.activeAlarms.length; i++) {
        var a = al.activeAlarms[i];
        if (!boxTop[a.box] || rank[a.prio] > rank[boxTop[a.box]]) {
            boxTop[a.box] = a.prio;
        }
    }
    for (var boxId in boxTop) {
        if (Object.prototype.hasOwnProperty.call(boxTop, boxId)) {
            var el = $(boxId);
            if (el) { el.classList.add("alarm-" + boxTop[boxId]); }
        }
    }

    UpdateAlarmHeaderUi();

    if (al.activeAlarms.length === 0) {
        al.lastPrio = "";
        return;
    }

    if (!uiOnly && CaseTimeInSec >= al.pausedUntilSec) {
        var burstActive = Boolean(
            typeof SynthAudioCtx !== "undefined" &&
            SynthAudioCtx &&
            SynthAudioCtx.currentTime < (al.burstEndCtxTime || 0)
        );
        if (burstActive) return;

        var top = al.activeAlarms[0];
        var nowMs = Date.now();
        var intervalMs = (top.prio === "high") ? 5600 : 12000;
        var escalated = rank[top.prio] > (rank[al.lastPrio] || 0);

        if (escalated || (nowMs - al.lastPlayTime >= intervalMs)) {
            if (PlayIecAlarmBurst(top.cat, top.prio)) {
                al.lastPlayTime = nowMs;
                al.lastPrio = top.prio;
            }
        }
    }
}

function SyncSimPauseAudio() {
    var isSimPaused = IsSimPaused();
    var al = EnsureAlarmState();

    if (isSimPaused || !UserCaseRunning) {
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
                    if (!IsSimPaused() && UserCaseRunning && typeof UpdateAlarms === "function") {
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
}

InstallAlarmHooks();
if (typeof document !== "undefined" && document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", InstallAlarmHooks);
}
if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
    window.addEventListener("load", InstallAlarmHooks);
}