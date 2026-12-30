"use strict";

var SynthRafId = null;
var SynthLastTime = 0;
var SynthHemoAccum = 0;
var SynthRespAccum = 0;
var SynthGeometryReady = false;
var SynthAudioCtx = null;
var SynthFallbackState = null;


// 1. SIMSTATE WAVEFORM SYNTH STATE


function CreateDefaultSynthState() {
    return {
        beatPhase: 0,
        beatTriggeredR: false,
        beatTriggeredPulse: false,
        afibScale: 1.0,
        vfibTime: 0,
        artfTime: 0,
        beatIsPvc: false,
        nextBeatPvc: false,
        beatPulseScale: 1.0,
        wasPrevPvc: false,
        prevBeatWasPvc: false,
        pvcQueue: 0,
        consecPvcCount: 0,
        altPairsCount: 0,
        noQrsSec: 0,
        arrLatches: { RUN: 0, CPT: 0, BGM: 0, PAUSE: 0, ARTF: 0 },
        beatCount: 0,
        respPhase: 0,
        wavePhase: 0,
        inActiveWave: false,
        isInsp: false,
        circuitMode: "spontaneous",
        bellowsLevel: 1.0,
        bagInflation: 0.65,
        respTriggeredSpiro: false,
        respTriggeredEndExp: false,
        waveTriggeredSpiro: false,
        waveTriggeredEndExp: false,
        respBreathCount: 0,
        lastRespRr: 12,
        manualBreathActive: false,
        breathVar: CreateDefaultBreathVar(),
        ecgMorph: BuildPatientEcgMorphology(),
        lastRenderTime: 0
    };
}

/**
 * Generates a correlated per-patient Lead II and V5 ECG morphology profile.
 * Simulates normal OR variation from cardiac axis, habitus, and lead placement.
 * @return {object} Patient ECG morphology parameters for both leads.
 */
function BuildPatientEcgMorphology() {
    var rnd = function (lo, hi) { return lo + Math.random() * (hi - lo); };
    var roll = Math.random();
    var kind = "classic_upright";
    if (roll < 0.22) kind = "classic_upright";
    else if (roll < 0.46) kind = "deep_s_drop";
    else if (roll < 0.64) kind = "italic_forward";
    else if (roll < 0.80) kind = "italic_back";
    else if (roll < 0.90) kind = "prominent_rs_v5";
    else kind = "low_voltage_soft";

    var pCenterII = rnd(0.064, 0.072);
    var pCenterV5 = pCenterII + rnd(0.004, 0.009);
    var tCenterII = rnd(0.382, 0.408);
    var tCenterV5 = tCenterII + rnd(0.010, 0.018);

    var ii = {
        pAmp: -rnd(2.4, 3.6),
        pNegTail: 0,
        pCenter: pCenterII,
        pSigL: rnd(0.016, 0.020),
        pSigR: rnd(0.013, 0.016),
        qAmp: rnd(0.6, 1.8),
        qSigL: rnd(0.0065, 0.0085),
        qSigR: rnd(0.0065, 0.0085),
        rAmp: -rnd(21.5, 25.5),
        rSigL: rnd(0.0085, 0.0105),
        rSigR: rnd(0.0085, 0.0105),
        sAmp: rnd(3.2, 6.2),
        sSigL: rnd(0.0075, 0.0095),
        sSigR: rnd(0.0125, 0.0165),
        tAmp: -rnd(4.4, 6.0),
        tCenter: tCenterII,
        tSigL: rnd(0.044, 0.054),
        tSigR: rnd(0.026, 0.033)
    };

    var v5 = {
        pAmp: -rnd(0.9, 1.9),
        pNegTail: (Math.random() < 0.22) ? rnd(0.4, 0.9) : 0,
        pCenter: pCenterV5,
        pSigL: rnd(0.015, 0.019),
        pSigR: rnd(0.012, 0.015),
        qAmp: rnd(1.5, 3.0),
        qSigL: rnd(0.0065, 0.0085),
        qSigR: rnd(0.0065, 0.0085),
        rAmp: -rnd(23.5, 27.5),
        rSigL: rnd(0.0085, 0.0105),
        rSigR: rnd(0.0085, 0.0105),
        sAmp: rnd(1.2, 3.4),
        sSigL: rnd(0.0075, 0.0095),
        sSigR: rnd(0.0120, 0.0160),
        tAmp: -rnd(3.0, 4.6),
        tCenter: tCenterV5,
        tSigL: rnd(0.044, 0.054),
        tSigR: rnd(0.027, 0.034)
    };

    if (kind === "deep_s_drop") {
        ii.qAmp = rnd(0.3, 1.1);
        ii.rAmp = -rnd(20.5, 24.5);
        ii.sAmp = rnd(9.5, 12.2);
        ii.sSigL = rnd(0.0070, 0.0088);
        ii.sSigR = rnd(0.0145, 0.0195);
        v5.qAmp = rnd(0.8, 1.8);
        v5.rAmp = -rnd(22.0, 26.0);
        v5.sAmp = rnd(6.8, 10.2);
        v5.sSigL = rnd(0.0072, 0.0092);
        v5.sSigR = rnd(0.0140, 0.0190);
    } else if (kind === "italic_forward") {
        ii.rSigL = rnd(0.0112, 0.0135);
        ii.rSigR = rnd(0.0064, 0.0076);
        ii.sAmp = rnd(6.5, 9.8);
        ii.sSigL = rnd(0.0068, 0.0085);
        ii.sSigR = rnd(0.0155, 0.0200);
        v5.rSigL = rnd(0.0110, 0.0132);
        v5.rSigR = rnd(0.0065, 0.0078);
        v5.sAmp = rnd(3.8, 7.2);
        v5.sSigL = rnd(0.0070, 0.0088);
        v5.sSigR = rnd(0.0145, 0.0190);
    } else if (kind === "italic_back") {
        ii.rSigL = rnd(0.0062, 0.0074);
        ii.rSigR = rnd(0.0112, 0.0134);
        ii.sAmp = rnd(6.2, 9.4);
        ii.sSigL = rnd(0.0080, 0.0100);
        ii.sSigR = rnd(0.0155, 0.0200);
        v5.rSigL = rnd(0.0062, 0.0075);
        v5.rSigR = rnd(0.0110, 0.0132);
        v5.sAmp = rnd(3.6, 6.8);
        v5.sSigL = rnd(0.0080, 0.0100);
        v5.sSigR = rnd(0.0145, 0.0185);
    } else if (kind === "prominent_rs_v5") {
        ii.rAmp = -rnd(23.5, 26.5);
        ii.sAmp = rnd(2.2, 4.6);
        ii.tAmp = -rnd(4.8, 6.4);
        v5.pAmp = -rnd(0.6, 1.3);
        v5.rAmp = -rnd(18.0, 22.0);
        v5.sAmp = rnd(7.8, 11.2);
        v5.tAmp = -rnd(2.2, 3.6);
    } else if (kind === "low_voltage_soft") {
        ii.pAmp = -rnd(1.5, 2.3);
        ii.rAmp = -rnd(15.5, 18.8);
        ii.rSigL = rnd(0.0100, 0.0122);
        ii.rSigR = rnd(0.0102, 0.0128);
        ii.sAmp = rnd(3.4, 6.0);
        ii.tAmp = -rnd(2.8, 4.0);
        v5.pAmp = -rnd(0.7, 1.4);
        v5.rAmp = -rnd(16.5, 20.0);
        v5.rSigL = rnd(0.0100, 0.0122);
        v5.rSigR = rnd(0.0102, 0.0128);
        v5.sAmp = rnd(2.6, 5.2);
        v5.tAmp = -rnd(2.0, 3.2);
    }

    ii.qCenter = Math.max(0.136, 0.175 - (ii.rSigL * 1.25 + ii.qSigR * 0.90));
    ii.sCenter = Math.min(0.214, 0.175 + (ii.rSigR * 1.45 + ii.sSigL * 0.72));
    v5.qCenter = Math.max(0.136, 0.175 - (v5.rSigL * 1.25 + v5.qSigR * 0.90));
    v5.sCenter = Math.min(0.214, 0.175 + (v5.rSigR * 1.45 + v5.sSigL * 0.72));

    return { kind: kind, II: ii, V5: v5 };
}

function CreateDefaultBreathVar() {
    return {
        tv: 1.0,
        rr: 1.0,
        dur: 1.0,
        co2Amp: 1.0,
        co2Rise: 0.0,
        co2Tilt: 0.0,
        pawAmp: 1.0,
        pawExpAmp: 1.0,
        pawSkew: 0.45,
        expPeak: 0.20,
        expTail: 0.68,
        flutter: 0.0,
        sigh: 0,
        baseDrift: 0.0,
        doubleDip: 0.0,
        inspShift: 0.0,
        pipAdd: 0.0
    };
}

/**
 * Generates breath-to-breath variability parameters scaled by mode and airway interface.
 * Spontaneous mask breathing exhibits wider sigh, shallow-breath, timing, and leak variation.
 * @param {object} st Active synth state.
 * @param {string} mode Current ventilation mode string.
 */
function RollBreathVariation(st, mode) {
    var idx = st.respBreathCount || 0;
    var rnd = function () { return (Math.random() - 0.5) * 2.0; };
    var drift = Math.sin(idx * 0.85) * 0.35 + rnd() * 0.65;
    var rDrift = Math.sin(idx * 0.63 + 1.1) * 0.35 + rnd() * 0.65;
    var sub = (mode === "ventilator" && typeof UserVentSubMode === "string") ? UserVentSubMode : "";
    var airwayType = (typeof SimState !== "undefined" && SimState && SimState.airway && SimState.airway.airwayStr) ? SimState.airway.airwayStr : "none";

    if (mode === "spontaneous") {
        var isMask = (airwayType === "mask" || airwayType === "none");
        var isLma = (airwayType === "lma");
        var uRoll = Math.random();
        var sighRoll = 0;
        if (isMask) {
            sighRoll = (uRoll < 0.14) ? 1 : (uRoll < 0.32 ? -1 : 0);
        } else if (isLma) {
            sighRoll = (uRoll < 0.09) ? 1 : (uRoll < 0.19 ? -1 : 0);
        } else {
            sighRoll = (uRoll < 0.05) ? 1 : 0;
        }

        var tvMul = 1.0;
        var durMul = 1.0;
        var pawMul = 1.0;
        var expMul = 1.0;
        var tailBase = 0.66;
        if (isMask) {
            if (sighRoll > 0) {
                tvMul = 1.28 + Math.random() * 0.36;
                durMul = 1.08 + Math.random() * 0.18;
                pawMul = 1.38 + Math.random() * 0.45;
                expMul = 1.05 + Math.random() * 0.35;
                tailBase = 0.72 + Math.random() * 0.12;
            } else if (sighRoll < 0) {
                tvMul = 0.56 + Math.random() * 0.22;
                durMul = 0.86 + Math.random() * 0.12;
                pawMul = 0.48 + Math.random() * 0.26;
                expMul = 0.42 + Math.random() * 0.30;
                tailBase = 0.46 + Math.random() * 0.16;
            } else {
                tvMul = 1.0 + drift * 0.12 + rnd() * 0.06;
                durMul = 1.0 + rDrift * 0.11 + rnd() * 0.05;
                pawMul = 1.0 + rnd() * 0.28;
                expMul = 1.0 + rnd() * 0.34;
                tailBase = 0.54 + Math.random() * 0.22;
            }
        } else if (isLma) {
            if (sighRoll > 0) {
                tvMul = 1.18 + Math.random() * 0.22;
                durMul = 1.05 + Math.random() * 0.10;
                pawMul = 1.25 + Math.random() * 0.28;
                expMul = 1.02 + Math.random() * 0.22;
                tailBase = 0.70 + Math.random() * 0.10;
            } else if (sighRoll < 0) {
                tvMul = 0.72 + Math.random() * 0.16;
                durMul = 0.90 + Math.random() * 0.08;
                pawMul = 0.68 + Math.random() * 0.18;
                expMul = 0.62 + Math.random() * 0.24;
                tailBase = 0.52 + Math.random() * 0.12;
            } else {
                tvMul = 1.0 + drift * 0.075;
                durMul = 1.0 + rDrift * 0.075;
                pawMul = 1.0 + rnd() * 0.18;
                expMul = 1.0 + rnd() * 0.22;
                tailBase = 0.58 + Math.random() * 0.18;
            }
        } else {
            if (sighRoll > 0) {
                tvMul = 1.14 + Math.random() * 0.16;
                durMul = 1.04 + Math.random() * 0.08;
                pawMul = 1.18 + Math.random() * 0.20;
                expMul = 1.02 + Math.random() * 0.14;
                tailBase = 0.68 + Math.random() * 0.08;
            } else {
                tvMul = 1.0 + drift * 0.05;
                durMul = 1.0 + rDrift * 0.055;
                pawMul = 1.0 + rnd() * 0.11;
                expMul = 1.0 + rnd() * 0.14;
                tailBase = 0.60 + Math.random() * 0.15;
            }
        }

        st.breathVar = {
            tv:        Math.max(0.45, Math.min(1.85, tvMul)),
            rr:        Math.max(0.75, Math.min(1.25, 1.0 / Math.max(0.75, durMul))),
            dur:       Math.max(0.78, Math.min(1.32, durMul)),
            co2Amp:    Math.max(0.76, Math.min(1.24, 1.0 + rnd() * (isMask ? 0.11 : 0.030) + (sighRoll < 0 ? (isMask ? -0.14 : -0.06) : (sighRoll > 0 ? (isMask ? 0.08 : 0.04) : 0)))),
            co2Rise:   rnd() * (isMask ? 0.048 : 0.015),
            co2Tilt:   rnd() * (isMask ? 4.2 : 1.4),
            pawAmp:    Math.max(0.40, Math.min(1.95, pawMul)),
            pawExpAmp: Math.max(0.35, Math.min(1.65, expMul)),
            pawSkew:   isMask ? (0.35 + Math.random() * 0.22) : (0.39 + Math.random() * 0.14),
            expPeak:   isMask ? (0.14 + Math.random() * 0.14) : (0.16 + Math.random() * 0.10),
            expTail:   Math.max(0.40, Math.min(0.86, tailBase)),
            flutter:   isMask ? (Math.random() < 0.36 ? (0.08 + Math.random() * 0.18) : (Math.random() * 0.06)) : (isLma ? Math.random() * 0.08 : Math.random() * 0.04),
            sigh:      sighRoll,
            baseDrift: rnd() * (isMask ? 0.09 : (isLma ? 0.05 : 0.03)),
            doubleDip: isMask ? (Math.random() < 0.18 ? (0.18 + Math.random() * 0.22) : 0.0) : 0.0,
            inspShift: rnd() * (isMask ? 0.045 : 0.024),
            pipAdd:    rnd() * 0.30
        };
    } else if (mode === "bagControl") {
        st.breathVar = {
            tv:        1.0 + rnd() * 0.035,
            rr:        1.0,
            dur:       1.0 + rnd() * 0.040,
            co2Amp:    1.0 + rnd() * 0.020,
            co2Rise:   rnd() * 0.008,
            co2Tilt:   rnd() * 0.8,
            pawAmp:    1.0 + rnd() * 0.04,
            inspShift: rnd() * 0.010,
            pipAdd:    rnd() * 0.80
        };
    } else if (sub === "PSV") {
        st.breathVar = {
            tv:        1.0 + drift * 0.030,
            rr:        1.0 - drift * 0.035,
            dur:       1.0 + drift * 0.035,
            co2Amp:    1.0 + rnd() * 0.020,
            co2Rise:   rnd() * 0.008,
            co2Tilt:   rnd() * 0.8,
            pawAmp:    1.0 + rnd() * 0.03,
            inspShift: rnd() * 0.010,
            pipAdd:    rnd() * 0.40
        };
    } else {
        st.breathVar = {
            tv:        1.0 + rnd() * 0.012,
            rr:        1.0,
            dur:       1.0 + rnd() * 0.005,
            co2Amp:    1.0 + rnd() * 0.012,
            co2Rise:   rnd() * 0.004,
            co2Tilt:   rnd() * 0.4,
            pawAmp:    1.0 + rnd() * 0.015,
            inspShift: rnd() * 0.004,
            pipAdd:    rnd() * 0.40
        };
    }
}

function EnsureSynthState() {
    if (typeof SimState === "undefined" || !SimState || !SimState.monitor) {
        if (!SynthFallbackState) {
            SynthFallbackState = CreateDefaultSynthState();
        }
        return SynthFallbackState;
    }
    if (!SimState.monitor.synth) {
        SimState.monitor.synth = CreateDefaultSynthState();
    }
    return SimState.monitor.synth;
}


// 2. MONITOR GEOMETRY + MACHINE UI SYNC


function ApplyMonitorChannelGeometry() {
    EcgIIBaseline = 34; EcgIILimit1 = 4;   EcgIILimit2 = 48;
    EcgV5Baseline = 81; EcgV5Limit1 = 50;  EcgV5Limit2 = 96;
    P1Baseline = 166;   P1Limit1 = 104;    P1Limit2 = 179;
    SpO2Baseline = 250; SpO2Limit1 = 188;  SpO2Limit2 = 263;
    CO2Baseline = 338;  CO2Limit1 = 272;   CO2Limit2 = 348;
    APBaseline = 62;    APLimit1 = 4;      APLimit2 = 71;
}

function SyncAnesthesiaMachineUI() {
    if (typeof RefreshVirtualFlowmeters === "function") {
        RefreshVirtualFlowmeters();
    }

    var selVap = document.getElementById("selVaporizer");
    if (selVap) {
        var agent = selVap.value;
        var accent = "#fde047";
        if (agent === "Isoflurane") accent = "#d8b4fe";
        else if (agent === "Desflurane") accent = "#60a5fa";
        else if (agent === "Halothane") accent = "#f87171";
        else if (agent === "Enflurane") accent = "#fb923c";
        if (selVap.getAttribute("data-agent") !== agent) {
            selVap.setAttribute("data-agent", agent);
            selVap.style.color = accent;
            selVap.style.borderColor = accent;
        }
    }

    var txtVap = document.getElementById("txtVap");
    if (txtVap && typeof SimState.vent.vapStr === "string") {
        if (txtVap.innerHTML !== SimState.vent.vapStr) { txtVap.innerHTML = SimState.vent.vapStr; }
    }

    var lblApl = document.getElementById("lblAplBadge");
    var txtApl = document.getElementById("txtAplVal");
    if (lblApl && txtApl && typeof UserBagApl === "number") {
        var aplStr = String(UserBagApl);
        if (txtApl.innerHTML !== aplStr) { txtApl.innerHTML = aplStr; }
        var aplCls = (typeof SimState.vent.breathModeStr === "string" && SimState.vent.breathModeStr === "bagControl")
            ? (UserBagApl >= 40 ? "apl-high" : "apl-bag")
            : "apl-idle";
        if (lblApl.className !== aplCls) { lblApl.className = aplCls; }
    }
}

function GetRhythmDescription(rhythm) {
    var hemo = (typeof SimState !== "undefined" && SimState && SimState.hemo) ? SimState.hemo : null;
    if (hemo && hemo.dead) return "Asystole";
    var baseDesc;
    switch (rhythm) {
        case "Afib6": baseDesc = "Atrial fibrillation"; break;
        case "Asystole1": return "Asystole";
        case "Vfib2": {
            var vfProg = hemo ? Math.min(1.0, Math.max((hemo.arrestSec || 0) / 85.0, (hemo.organDebt || 0) / 72.0)) : 0;
            return (vfProg >= 0.55) ? "Fine ventricular fibrillation" : "Coarse ventricular fibrillation";
        }
        case "Vtach3":
            return (hemo && hemo.pulselessVtach) ? "Pulseless ventricular tachycardia" : "Ventricular tachycardia";
        case "SVT": baseDesc = "Supraventricular tachycardia"; break;
        case "AIVR": baseDesc = "Accelerated idioventricular rhythm"; break;
        case "Bigeminy":
        case "Sinus3": baseDesc = "Sinus rhythm with ventricular bigeminy"; break;
        case "Trigeminy": baseDesc = "Sinus rhythm with ventricular trigeminy"; break;
        case "PVC":
        case "Sinus2": baseDesc = "Sinus rhythm with frequent PVCs"; break;
        case "St1":
        case "St2":
        case "St3": baseDesc = "Sinus rhythm with ST changes"; break;
        default: baseDesc = "Normal sinus rhythm"; break;
    }
    if (hemo && hemo.peaActive) {
        return baseDesc + " (Pulseless / PEA)";
    }
    return baseDesc;
}

function SetNextHemoWave() {
    var desc = GetRhythmDescription(SimState.case.currentState ? SimState.case.currentState.rhythm : "Sinus1");
    SimState.monitor.currentHemoWave = { RhythmDescription: desc };
    SimState.monitor.nextHemoWave = SimState.monitor.currentHemoWave;
}

function SetNextRespWave() {
    SimState.monitor.currentRespWave = { RespDescription: SimState.resp.respWaveStr || "nl" };
    SimState.monitor.nextRespWave = SimState.monitor.currentRespWave;
}

function UpdateHemoDisplay() {}
function UpdateRespDisplayAndImage() {}

function ResetWaveformSynth() {
    ApplyMonitorChannelGeometry();
    MonLastDisplayMode = "";
    SynthGeometryReady = true;
    SetNextHemoWave();
    SetNextRespWave();

    SynthLastTime = performance.now();
    SynthHemoAccum = 0;
    SynthRespAccum = 0;

    if (typeof SimState !== "undefined" && SimState && SimState.monitor) {
        SimState.monitor.synth = CreateDefaultSynthState();
    } else {
        SynthFallbackState = CreateDefaultSynthState();
    }

    SimState.monitor.hemoSweepPosition = 0;
    SimState.monitor.respSweepPosition = 0;
    SimState.monitor.hemoX1 = HemoX0;
    SimState.monitor.hemoX2 = HemoX0;
    SimState.monitor.respX1 = HemoX0;
    SimState.monitor.respX2 = HemoX0;
    SimState.monitor.ecgIIY1 = EcgIIBaseline;
    SimState.monitor.ecgIIY2 = EcgIIBaseline;
    SimState.monitor.ecgV5Y1 = EcgV5Baseline;
    SimState.monitor.ecgV5Y2 = EcgV5Baseline;
    SimState.monitor.p1Y1 = P1Baseline;
    SimState.monitor.p1Y2 = P1Baseline;
    SimState.monitor.spo2Y1 = SpO2Baseline;
    SimState.monitor.spo2Y2 = SpO2Baseline;
    SimState.monitor.co2Y1 = CO2Baseline;
    SimState.monitor.co2Y2 = CO2Baseline;
    SimState.monitor.apY1 = APBaseline - 2;
    SimState.monitor.apY2 = APBaseline - 2;

    if (typeof SimState.canvas.hemoContext !== "undefined" && SimState.canvas.hemoContext) {
        SimState.canvas.hemoContext.clearRect(0, 0, 320, 352);
    }
    if (typeof SimState.canvas.respContext !== "undefined" && SimState.canvas.respContext) {
        SimState.canvas.respContext.clearRect(0, 0, 320, 74);
    }
    var stReset = EnsureSynthState();
    ClearSweepBuffers(stReset);
    if (typeof MonitorGl !== "undefined" && MonitorGl && typeof MonitorGl.Reset === "function") {
        MonitorGl.Reset();
    }
    SyncAnesthesiaMachineUI();
}

/**
 * Ensures preallocated typed-array sweep buffers exist on synth state.
 * @param {object} st Active synth state.
 */
function EnsureSweepBuffers(st) {
    var len = (typeof SweepWidth === "number" && SweepWidth > 0) ? (SweepWidth + 2) : 317;
    if (st.sweepLen === len && st.bufEcgII && st.hrBufX && st.respBufX) return;
    st.sweepLen = len;
    st.bufEcgII = new Float32Array(len);
    st.bufEcgV5 = new Float32Array(len);
    st.bufP1 = new Float32Array(len);
    st.bufSpo2 = new Float32Array(len);
    st.bufHemoValid = new Uint8Array(len);
    st.bufP1Valid = new Uint8Array(len);
    st.bufCo2 = new Float32Array(len);
    st.bufPaw = new Float32Array(len);
    st.bufRespValid = new Uint8Array(len);

    var hrLen = 788;
    st.hrRingLen = hrLen;
    st.hrBufX = new Float32Array(hrLen);
    st.hrBufEcgII = new Float32Array(hrLen);
    st.hrBufEcgV5 = new Float32Array(hrLen);
    st.hrBufP1 = new Float32Array(hrLen);
    st.hrBufSpo2 = new Float32Array(hrLen);
    st.hrBufValid = new Uint8Array(hrLen);
    st.hrBufP1Valid = new Uint8Array(hrLen);
    st.hrWriteIdx = 0;

    var respLen = 1575;
    st.respRingLen = respLen;
    st.respBufX = new Float32Array(respLen);
    st.respBufCo2 = new Float32Array(respLen);
    st.respBufPaw = new Float32Array(respLen);
    st.respBufValid = new Uint8Array(respLen);
    st.respWriteIdx = 0;

    st.lastPawBaseY = APBaseline - 2;
    st.lastPawPxPerCm = 1.6;
    st.lastPawTopVal = 30;
    st.lastPawBotVal = 0;
    st.smoothPeep = null;
    st.trajStartPeep = 0;
    st.zapStepAccum = 0;
    st.cprStepAccum = 0;
    st.coPtAccum = 0;
    st.p1StrokeColor = "#4DA6F0";
}

/**
 * Marks all sweep buffer columns invalid without reallocating memory.
 * @param {object} st Active synth state.
 */
function ClearSweepBuffers(st) {
    EnsureSweepBuffers(st);
    st.bufHemoValid.fill(0);
    st.bufP1Valid.fill(0);
    st.bufRespValid.fill(0);
    st.hrBufValid.fill(0);
    st.hrBufP1Valid.fill(0);
    st.respBufValid.fill(0);
    st.hrWriteIdx = 0;
    st.respWriteIdx = 0;
    st.zapStepAccum = 0;
    st.cprStepAccum = 0;
    st.coPtAccum = 0;
}

/**
 * Strokes contiguous valid runs from a sweep buffer as continuous joined paths.
 * @param {CanvasRenderingContext2D} ctx Target canvas context.
 * @param {Float32Array} bufY Sample Y coordinates indexed by sweep position.
 * @param {Uint8Array} validBuf Nonzero mask for drawn sweep positions.
 * @param {number} maxPos Highest sweep position to render.
 * @param {boolean} smooth Use midpoint quadratic curves for organic waves.
 */
function StrokeSweepBuffer(ctx, bufY, validBuf, maxPos, smooth) {
    var inRun = false;
    var prevX = 0;
    var prevY = 0;
    var runLen = 0;
    ctx.beginPath();
    for (var p = 1; p <= maxPos; p++) {
        if (validBuf[p]) {
            var x = HemoX0 + p;
            var y = bufY[p];
            if (!inRun) {
                ctx.moveTo(x, y);
                inRun = true;
                runLen = 1;
            } else if (smooth) {
                var midX = 0.5 * (prevX + x);
                var midY = 0.5 * (prevY + y);
                ctx.quadraticCurveTo(prevX, prevY, midX, midY);
                runLen++;
            } else {
                ctx.lineTo(x, y);
                runLen++;
            }
            prevX = x;
            prevY = y;
        } else if (inRun) {
            if (smooth && runLen > 1) {
                ctx.lineTo(prevX, prevY);
            }
            inRun = false;
            runLen = 0;
        }
    }
    if (inRun && smooth && runLen > 1) {
        ctx.lineTo(prevX, prevY);
    }
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = 2.05;
    ctx.stroke();
    ctx.globalAlpha = 0.94;
    ctx.lineWidth = 1.15;
    ctx.stroke();
    ctx.globalAlpha = 1.0;
    ctx.lineWidth = 1.25;
}

/**
 * Renders contiguous filled and stroked runs for CO2 or airway pressure traces.
 * @param {CanvasRenderingContext2D} ctx Target canvas context.
 * @param {Float32Array} bufY Sample Y coordinates indexed by sweep position.
 * @param {Uint8Array} validBuf Nonzero mask for drawn sweep positions.
 * @param {number} maxPos Highest sweep position to render.
 * @param {number} baselineY Baseline Y coordinate for filled area closing.
 * @param {string} fillColor Area fill color.
 * @param {string} strokeColor Trace stroke color.
 * @param {boolean} fillBoth True to fill both positive and negative deflections toward baselineY.
 */
function DrawFilledSweepBuffer(ctx, bufY, validBuf, maxPos, baselineY, fillColor, strokeColor, fillBoth) {
    var p = 1;
    while (p <= maxPos) {
        if (!validBuf[p] || (!fillBoth && bufY[p] > baselineY + 0.05)) {
            p++;
            continue;
        }
        var startP = p;
        while (p <= maxPos && validBuf[p] && (fillBoth || bufY[p] <= baselineY + 0.05)) p++;
        var endP = p - 1;
        if (endP < startP) continue;

        ctx.fillStyle = fillColor;
        ctx.beginPath();
        var sx = HemoX0 + startP;
        var sy = fillBoth ? bufY[startP] : Math.min(baselineY, bufY[startP]);
        ctx.moveTo(sx, baselineY);
        ctx.lineTo(sx, sy);
        var px = sx;
        var py = sy;
        for (var k = startP + 1; k <= endP; k++) {
            var kx = HemoX0 + k;
            var ky = fillBoth ? bufY[k] : Math.min(baselineY, bufY[k]);
            ctx.quadraticCurveTo(px, py, 0.5 * (px + kx), 0.5 * (py + ky));
            px = kx;
            py = ky;
        }
        ctx.lineTo(px, py);
        ctx.lineTo(px, baselineY);
        ctx.closePath();
        ctx.fill();
    }
    ctx.strokeStyle = strokeColor;
    if (!fillBoth) {
        var bp = 1;
        ctx.beginPath();
        while (bp <= maxPos) {
            if (!validBuf[bp] || bufY[bp] >= baselineY - 0.15) {
                bp++;
                continue;
            }
            var bStart = bp;
            while (bp <= maxPos && validBuf[bp] && bufY[bp] < baselineY - 0.15) bp++;
            var bEnd = bp - 1;
            if (bEnd > bStart) {
                ctx.moveTo(HemoX0 + bStart, baselineY);
                ctx.lineTo(HemoX0 + bEnd, baselineY);
            }
        }
        ctx.globalAlpha = 0.22;
        ctx.lineWidth = 2.05;
        ctx.stroke();
        ctx.globalAlpha = 0.94;
        ctx.lineWidth = 1.15;
        ctx.stroke();
    }
    ctx.globalAlpha = 1.0;
    ctx.lineWidth = 1.25;
    StrokeSweepBuffer(ctx, bufY, validBuf, maxPos, true);
}

/**
 * Redraws the full upper hemodynamic sweep region as continuous antialiased vectors.
 * @param {object} st Active synth state.
 */
function RenderHemoSweepCanvas(st) {
    if (!SimState.canvas.hemoContext) return;
    SimState.canvas.hemoContext.clearRect(0, 0, 320, 268);
    SimState.canvas.hemoContext.lineCap = "round";
    SimState.canvas.hemoContext.lineJoin = "round";

    SimState.canvas.hemoContext.strokeStyle = "#28E828";
    StrokeSweepBuffer(SimState.canvas.hemoContext, st.bufEcgII, st.bufHemoValid, SweepWidth, false);
    StrokeSweepBuffer(SimState.canvas.hemoContext, st.bufEcgV5, st.bufHemoValid, SweepWidth, false);

    if (SimState.monitor.displayStr !== "nbp") {
        SimState.canvas.hemoContext.strokeStyle = st.p1StrokeColor || "#44CCFF";
        StrokeSweepBuffer(SimState.canvas.hemoContext, st.bufP1, st.bufP1Valid, SweepWidth, true);
    }

    SimState.canvas.hemoContext.strokeStyle = "#FFFFFF";
    StrokeSweepBuffer(SimState.canvas.hemoContext, st.bufSpo2, st.bufHemoValid, SweepWidth, true);
}

/**
 * Redraws CO2 and airway pressure sweep regions as continuous filled and stroked vectors.
 * @param {object} st Active synth state.
 * @param {number} pawBaseY Airway pressure zero baseline Y coordinate.
 */
function RenderRespSweepCanvas(st, pawBaseY) {
    if (SimState.canvas.hemoContext) {
        SimState.canvas.hemoContext.clearRect(0, 268, 320, 84);
        SimState.canvas.hemoContext.lineCap = "round";
        SimState.canvas.hemoContext.lineJoin = "round";
        DrawFilledSweepBuffer(SimState.canvas.hemoContext, st.bufCo2, st.bufRespValid, SweepWidth, CO2Baseline, "rgba(255, 230, 0, 0.78)", "#FFE600", false);
    }
    if (SimState.canvas.respContext) {
        SimState.canvas.respContext.clearRect(0, 0, 320, 74);
        SimState.canvas.respContext.lineCap = "round";
        SimState.canvas.respContext.lineJoin = "round";
        DrawFilledSweepBuffer(SimState.canvas.respContext, st.bufPaw, st.bufRespValid, SweepWidth, pawBaseY, "rgba(124, 232, 255, 0.70)", "#7CE8FF", true);
    }
}


// 3. PULSE OXIMETRY WEB AUDIO + RAF LOOP


var _lastBeepCtxTime = -1;

function GetAudioMasterDest() {
    return SynthAudioCtx ? SynthAudioCtx.destination : null;
}

function EnsureAudioCtx() {
    if (!SynthAudioCtx) {
        var Ctx = window.AudioContext || window.webkitAudioContext;
        if (Ctx) SynthAudioCtx = new Ctx();
    }
    if (SynthAudioCtx && SynthAudioCtx.state === "suspended") {
        var resumeRes = SynthAudioCtx.resume();
        if (resumeRes && typeof resumeRes.catch === "function") {
            resumeRes.catch(function () {});
        }
    }
}

function PlayPulseBeep(spo2, volScale) {
    if (!SimState.ui.soundFlag || !SynthAudioCtx || SynthAudioCtx.state !== "running") return;
    if (SimState.case.currentState && SimState.case.currentState.spSignal === 0) return;

    var now = SynthAudioCtx.currentTime;
    if (now - _lastBeepCtxTime < 0.05) return;
    _lastBeepCtxTime = now;

    var sat = Math.max(40, Math.min(100, Number(spo2) || 98));
    var freq = 660 * Math.pow(0.987, 100 - sat);
    var scale = (volScale !== undefined) ? volScale : 1.0;
    var peakGain = (0.35 + 0.06 * ((100 - sat) / 60)) * scale;

    var startTime = now + 0.025;
    var osc = SynthAudioCtx.createOscillator();
    var gain = SynthAudioCtx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.value = 0;
    gain.gain.setValueAtTime(0, startTime);
    gain.gain.setTargetAtTime(peakGain, startTime, 0.005);
    gain.gain.setTargetAtTime(0, startTime + 0.055, 0.010);

    osc.connect(gain);
    gain.connect(SynthAudioCtx.destination);

    osc.start(startTime);
    osc.stop(startTime + 0.145);
}

function StartWaveformLoop() {
    if (!SynthGeometryReady) {
        ResetWaveformSynth();
    }
    if (SynthRafId !== null) return;
    SynthLastTime = performance.now();
    function tick(now) {
        SynthRafId = requestAnimationFrame(tick);
        if (typeof IsSimPaused === "function" && IsSimPaused()) {
            SynthLastTime = now;
            return;
        }
        var dt = Math.min(0.1, (now - SynthLastTime) / 1000);
        SynthLastTime = now;

        SyncAnesthesiaMachineUI();
        if (!SimState.case.running || !SimState.case.currentState) return;

        if (CO2Baseline !== 338 || EcgIIBaseline !== 34 || P1Baseline !== 166) {
            ApplyMonitorChannelGeometry();
        }

        StepEegSynth(dt);
        RenderEegCanvas();

        SynthHemoAccum += dt * 250;
        var rawHemoSteps = Math.floor(SynthHemoAccum);
        var hemoSteps = Math.min(25, rawHemoSteps);
        if (rawHemoSteps > 0) {
            SynthHemoAccum = Math.max(0, SynthHemoAccum - rawHemoSteps);
            StepHemoSynth(hemoSteps, 0.004);
        }

        SynthRespAccum += dt * 125;
        var rawRespSteps = Math.floor(SynthRespAccum);
        var respSteps = Math.min(20, rawRespSteps);
        if (rawRespSteps > 0) {
            SynthRespAccum = Math.max(0, SynthRespAccum - rawRespSteps);
            StepRespSynth(respSteps, 0.008);
            if (typeof RenderAirwayAndBellows === "function") {
                RenderAirwayAndBellows(now);
            }
            RenderVentLoops();
        }

        if (hemoSteps > 0 || respSteps > 0) {
            var stDraw = EnsureSynthState();
            var renderedGl = false;
            if (typeof MonitorGl !== "undefined" && MonitorGl && typeof MonitorGl.Render === "function") {
                renderedGl = MonitorGl.Render(stDraw, stDraw.lastPawBaseY, stDraw.lastPawPxPerCm, stDraw.lastPawTopVal, stDraw.lastPawBotVal || 0);
            }
            if (!renderedGl) {
                if (hemoSteps > 0) RenderHemoSweepCanvas(stDraw);
                if (respSteps > 0) RenderRespSweepCanvas(stDraw, stDraw.lastPawBaseY);
            }
        }
    }
    SynthRafId = requestAnimationFrame(tick);
}

function StopWaveformLoop() {
    if (SynthRafId !== null) {
        cancelAnimationFrame(SynthRafId);
        SynthRafId = null;
    }
}

document.addEventListener("change", function (e) {
    var id = e.target && e.target.id;
    if (id === "selSetO2" || id === "selTotalFgf" || id === "selVaporizer") {
        SyncAnesthesiaMachineUI();
    }
});


// 4. PROCEDURAL WAVEFORM SYNTHESIS (ECG / ABP / PAP / CVP / SpO2 / CAPNO / PAW)


function gauss(x, mu, sigma) {
    var d = (x - mu) / sigma;
    return Math.exp(-0.5 * d * d);
}

/**
 * Evaluates an asymmetric Gaussian lobe with independent left and right widths.
 * @param {number} x Sample phase.
 * @param {number} mu Peak center phase.
 * @param {number} sigLeft Left-slope standard deviation.
 * @param {number} sigRight Right-slope standard deviation.
 * @return {number} Lobe amplitude in [0, 1].
 */
function asymGauss(x, mu, sigLeft, sigRight) {
    var d = x - mu;
    var s = (d < 0) ? sigLeft : sigRight;
    if (s <= 0) return 0;
    var z = d / s;
    return Math.exp(-0.5 * z * z);
}

function SynthEcgSample(phase, rhythm, stOffset, lead, sampleTime) {
    if (rhythm === "Asystole1" || rhythm === "PauseGap") {
        var tPause = (typeof sampleTime === "number") ? sampleTime : 0;
        return 0.35 * Math.sin(tPause * 1.4);
    }
    if (rhythm === "Vfib2") {
        var t = (typeof sampleTime === "number") ? sampleTime : (performance.now() * 0.001);
        var h = (typeof SimState !== "undefined" && SimState && SimState.hemo) ? SimState.hemo : null;
        var vfProgress = h ? Math.min(1.0, Math.max((h.arrestSec || 0) / 85.0, (h.organDebt || 0) / 72.0)) : 0;
        if (typeof SimState.hemo.doingCprFlag !== "undefined" && SimState.hemo.doingCprFlag) {
            vfProgress *= 0.55;
        }
        var vfAmp = 16.0 - 12.2 * vfProgress;
        var leadOff = (lead === "V5") ? 1.4 : 0.0;
        var env = 0.78 + 0.28 * Math.sin(t * 2.3 + leadOff) + 0.16 * Math.cos(t * 5.7);
        var rawVf =
            0.48 * Math.sin(t * 21.3 + leadOff + 1.1 * Math.sin(t * 4.1)) +
            0.33 * Math.sin(t * 34.7 + 1.2 + leadOff) +
            0.22 * Math.sin(t * 51.9 + 2.5 - leadOff) +
            0.16 * Math.sin(t * 13.7 + 0.4);
        return -vfAmp * env * rawVf;
    }
    if (rhythm === "Vtach3") {
        var vtLeadScale = (lead === "V5") ? 0.92 : 1.0;
        return vtLeadScale * (-18.0 * gauss(phase, 0.22, 0.065) + 9.0 * gauss(phase, 0.34, 0.06));
    }
    if (rhythm === "AIVR") {
        // Broad slow idioventricular complex without P wave + discordant ST-T wave
        if (lead === "V5") {
            return (14.5 * gauss(phase, 0.21, 0.040) - 5.5 * gauss(phase, 0.155, 0.022) - 5.2 * gauss(phase, 0.42, 0.072));
        }
        return (-19.0 * gauss(phase, 0.21, 0.040) + 7.2 * gauss(phase, 0.29, 0.026) + 5.2 * gauss(phase, 0.42, 0.072));
    }

    var pot = (typeof SimState.abg.potassium === "number" && SimState.abg.potassium > 0) ? SimState.abg.potassium : 4.2;
    var caLoad = (typeof PrpCalciumLoad === "number") ? PrpCalciumLoad : 0;
    var temp = (typeof SimState.hemo.temperature === "number" && SimState.hemo.temperature > 20) ? SimState.hemo.temperature : 36.9;
    var lidoCe = (typeof GetDrugCe === "function" && typeof CachedDrugIdx !== "undefined" && CachedDrugIdx.Lidocaine > 0)
        ? GetDrugCe(CachedDrugIdx.Lidocaine)
        : 0;

    var kExcess = Math.max(0, pot - 5.3);
    var effectiveK = Math.max(0, kExcess - caLoad * 1.2);
    var kLow = Math.max(0, 3.4 - pot);
    var hypoT = Math.max(0, 35.2 - temp);
    var lidoTox = Math.max(0, lidoCe - 2.2);

    var pAmpScale = Math.max(0.15, 1.0 - Math.max(0, effectiveK - 1.0) * 0.5 - Math.min(0.6, lidoTox * 0.25));
    var qrsWidthScale = 1.0 + Math.min(0.85, Math.max(0, effectiveK - 1.1) * 0.45) + Math.min(0.35, hypoT * 0.12) + Math.min(0.95, lidoTox * 0.42);
    if (rhythm === "SVT") qrsWidthScale *= 0.86;
    var tAmpScale = 1.0 + Math.min(1.8, effectiveK * 0.65) - Math.min(0.65, kLow * 0.55);
    var tWidthScale = Math.max(0.55, 1.0 - effectiveK * 0.18);
    var tCenter = (rhythm === "SVT") ? 0.34 : (0.39 - Math.min(0.055, caLoad * 0.018));

    var isV5 = (lead === "V5");
    var st = EnsureSynthState();
    if (!st.ecgMorph) st.ecgMorph = BuildPatientEcgMorphology();
    var m = isV5 ? st.ecgMorph.V5 : st.ecgMorph.II;

    var pWave = (rhythm === "Afib6")
        ? -0.6 * Math.sin(phase * 44.0)
        : (rhythm === "SVT"
            ? 1.5 * gauss(phase, 0.23, 0.016)
            : pAmpScale * (
                m.pAmp * asymGauss(phase, m.pCenter, m.pSigL, m.pSigR) +
                (m.pNegTail > 0 ? m.pNegTail * gauss(phase, m.pCenter + 0.022, 0.012) : 0)
            ));

    var qPhase = 0.175 + (phase - 0.175) / qrsWidthScale;
    var qWave = m.qAmp * asymGauss(qPhase, m.qCenter, m.qSigL, m.qSigR);
    var rWave = m.rAmp * asymGauss(qPhase, 0.175, m.rSigL, m.rSigR);
    var sWave = m.sAmp * asymGauss(qPhase, m.sCenter, m.sSigL, m.sSigR);

    var osbornWave = (hypoT > 0.1)
        ? -Math.min(5.0, hypoT * 1.6) * gauss(phase, 0.228, 0.012)
        : 0;

    var stShift = -stOffset * 2.5 * gauss(phase, 0.27, 0.055);
    var leadTCenter = (rhythm === "SVT") ? (isV5 ? 0.352 : 0.340) : Math.max(0.32, m.tCenter - Math.min(0.055, caLoad * 0.018));
    var tWave = tAmpScale * m.tAmp * asymGauss(phase, leadTCenter, m.tSigL * tWidthScale, m.tSigR * tWidthScale);
    var uWave = (kLow > 0.1) ? -Math.min(2.6, kLow * 2.0) * gauss(phase, 0.51, 0.032) : 0;

    return pWave + qWave + rWave + sWave + osbornWave + stShift + tWave + uWave;
}

function SynthAbpSample(phase, rhythm) {
    if (rhythm === "Asystole1" || rhythm === "Vfib2") return 0;
    if (phase < 0.20) {
        return -2.5 * (1.0 - phase / 0.20);
    }
    if (phase < 0.29) {
        var u = (phase - 0.20) / 0.09;
        return -34.0 * Math.sin(u * Math.PI * 0.5);
    }
    if (phase < 0.44) {
        var d = (phase - 0.29) / 0.15;
        return -34.0 + 16.0 * Math.pow(d, 0.85);
    }
    var r = (phase - 0.44) / 0.56;
    var notchBump = -3.8 * gauss(phase, 0.48, 0.032);
    return (-18.0 * Math.exp(-3.2 * r)) + notchBump;
}

function SynthPapSample(phase, rhythm) {
    if (rhythm === "Asystole1" || rhythm === "Vfib2") return 0;
    var sys = -16.0 * gauss(phase, 0.30, 0.065);
    var notch = -6.0 * gauss(phase, 0.49, 0.06);
    return Math.min(0, sys + notch);
}

function SynthCvpSample(phase, rhythm) {
    if (rhythm === "Asystole1" || rhythm === "Vfib2") return 0;
    var a = (rhythm === "Afib6") ? 0 : -5.5 * gauss(phase, 0.10, 0.03);
    var c = -3.0 * gauss(phase, 0.20, 0.025);
    var v = -4.5 * gauss(phase, 0.48, 0.045);
    return a + c + v;
}

function SynthSpo2Sample(phase, rhythm) {
    if (rhythm === "Asystole1" || rhythm === "Vfib2") return 0;
    if (phase < 0.22) {
        var pre = phase / 0.22;
        return -0.85 * (0.5 + 0.5 * Math.cos(Math.PI * pre));
    }
    if (phase < 0.36) {
        var u = (phase - 0.22) / 0.14;
        var rise = 0.5 - 0.5 * Math.cos(Math.PI * u);
        return -28.0 * rise;
    }
    var r = (phase - 0.36) / 0.64;
    var dicrotic = -3.4 * gauss(phase, 0.55, 0.048);
    return (-28.0 * Math.exp(-3.5 * r)) + dicrotic;
}

function SynthPvcEcgSample(phase, lead) {
    var isV5 = (lead === "V5");
    if (isV5) {
        var qs = 15.0 * gauss(phase, 0.19, 0.026) - 6.0 * gauss(phase, 0.15, 0.014);
        var tDisc = -5.5 * gauss(phase, 0.36, 0.060);
        return qs + tDisc;
    } else {
        var rWide = -26.5 * gauss(phase, 0.19, 0.026) + 8.5 * gauss(phase, 0.25, 0.018);
        var tDisc2 = 5.5 * gauss(phase, 0.36, 0.060);
        return rWide + tDisc2;
    }
}

function DecideNextBeatPvc(rhythm, st) {
    if (rhythm === "Asystole1" || rhythm === "Vfib2" || rhythm === "Vtach3" || rhythm === "Afib6" || rhythm === "SVT" || rhythm === "AIVR") {
        st.pvcQueue = 0;
        return false;
    }
    var arr = (typeof DynamicArrhythmia !== "undefined" && DynamicArrhythmia) ? DynamicArrhythmia : null;
    if (arr && arr.runRequestedBeats > 0) {
        st.pvcQueue = arr.runRequestedBeats;
        arr.runRequestedBeats = 0;
    } else if (arr && arr.coupletRequested) {
        st.pvcQueue = Math.max(st.pvcQueue || 0, 2);
        arr.coupletRequested = false;
    }
    if (st.pvcQueue > 0) {
        return true;
    }
    if (st.beatIsPvc) return false;
    if (rhythm === "Bigeminy" || rhythm === "Sinus3") return true;
    if (rhythm === "Trigeminy") return (st.beatCount % 2 === 1);
    if (rhythm === "PVC" || rhythm === "Sinus2") return Math.random() < 0.38;

    var risk = (typeof PddEctopyRisk === "number") ? PddEctopyRisk : 0;
    if (risk >= 0.36 && Math.random() < 0.16) {
        st.pvcQueue = 3 + Math.floor(Math.random() * 4);
        return true;
    }
    if (risk >= 0.22 && Math.random() < 0.20) {
        st.pvcQueue = 2;
        return true;
    }
    return risk > 0.08 && Math.random() < Math.min(0.55, risk * 0.65);
}

function SyncP1HeaderStyle() {
    var txtP1 = $("txtP1");
    var divSingle = $("divP1single");
    var divSdm = $("divP1sdm");
    var btnGo = $("btnGo");
    var selInt = $("selNbpInterval");
    var txtMin = $("txtMin");
    var txtSd = $("txtS-D");
    var txtM = $("txtM");
    var txtSingle = $("txtP1single");
    if (!txtP1) return;

    function setVis(el, show) {
        if (!el) return;
        if (show) el.show();
        else el.hide();
    }
    function setColor(el, col) {
        if (el) el.style.color = col;
    }

    if (SimState.monitor.displayStr === "nbp") {
        txtP1.innerHTML = "NBP";
        setVis(divSingle, false); setVis(divSdm, true);
        setVis(btnGo, true); setVis(selInt, true); setVis(txtMin, true);
        setColor(txtP1, "#EA68D8"); setColor(txtSd, "#EA68D8"); setColor(txtM, "#EA68D8");
    } else if (SimState.monitor.displayStr === "abp") {
        txtP1.innerHTML = "ABP";
        setVis(divSingle, false); setVis(divSdm, true);
        setVis(btnGo, false); setVis(selInt, false); setVis(txtMin, false);
        setColor(txtP1, "#FF3333"); setColor(txtSd, "#FF3333"); setColor(txtM, "#FF3333");
    } else if (SimState.monitor.displayStr === "cvp") {
        txtP1.innerHTML = "CVP";
        setVis(divSdm, false); setVis(divSingle, true);
        setVis(btnGo, false); setVis(selInt, false); setVis(txtMin, false);
        setColor(txtP1, "#44CCFF"); setColor(txtSingle, "#44CCFF");
    } else if (SimState.monitor.displayStr === "pap") {
        txtP1.innerHTML = "PAP";
        setVis(divSingle, false); setVis(divSdm, true);
        setVis(btnGo, false); setVis(selInt, false); setVis(txtMin, false);
        setColor(txtP1, "#FFE600"); setColor(txtSd, "#FFE600"); setColor(txtM, "#FFE600");
    } else if (SimState.monitor.displayStr === "pawp") {
        txtP1.innerHTML = "PAWP";
        setVis(divSdm, false); setVis(divSingle, true);
        setVis(btnGo, false); setVis(selInt, false); setVis(txtMin, false);
        setColor(txtP1, "#44CCFF"); setColor(txtSingle, "#44CCFF");
    } else if (SimState.monitor.displayStr === "co") {
        txtP1.innerHTML = "Cardiac Output";
        setVis(divSdm, false); setVis(divSingle, true);
        setVis(btnGo, false); setVis(selInt, false); setVis(txtMin, false);
        setColor(txtP1, "#FF9900"); setColor(txtSingle, "#FF9900");
    }
}

/**
 * Advances hemodynamic waveform synthesis substeps and ring buffers.
 * @param {number} steps Fixed-timestep substeps to advance.
 * @param {number} dtPerStep Simulated seconds per substep.
 */
function StepHemoSynth(steps, dtPerStep) {
    var st = EnsureSynthState();
    var rawRhythm = SimState.case.currentState.rhythm;
    var hr = (rawRhythm === "Vtach3") ? Math.max(SimState.hemo.hr, 140) : SimState.hemo.hr;
    var hemo = (typeof SimState !== "undefined" && SimState) ? SimState.hemo : null;
    var arr = (typeof DynamicArrhythmia !== "undefined" && DynamicArrhythmia) ? DynamicArrhythmia : null;
    var isDead = Boolean(hemo && hemo.dead);
    var isPea = Boolean(hemo && hemo.peaActive && !isDead && rawRhythm !== "Asystole1" && rawRhythm !== "Vfib2" && rawRhythm !== "Vtach3");
    var isPulselessVt = Boolean(hemo && hemo.pulselessVtach && rawRhythm === "Vtach3" && !isDead);
    var isPauseWindow = Boolean(!isDead && arr && arr.pauseActive && rawRhythm !== "Asystole1" && rawRhythm !== "Vfib2");
    var isArrest = (isDead || rawRhythm === "Asystole1" || rawRhythm === "Vfib2" || (!isPauseWindow && hr < 11));
    var isMechanicalArrest = (isArrest || isPauseWindow || isPea || isPulselessVt);
    var rhythm = (isDead || (hr < 11 && !isPauseWindow && rawRhythm !== "Vfib2"))
        ? "Asystole1"
        : (isPauseWindow ? "PauseGap" : rawRhythm);

    var pulsePressure = Math.max(0, SimState.hemo.abpS - SimState.hemo.abpD);
    var scaleAbp = (isMechanicalArrest || pulsePressure <= 0) ? 0 : Math.min(1.25, Math.max(0.04, pulsePressure / 55));
    var basePat = (typeof SimState.case.currentCase !== "undefined" && SimState.case.currentCase && SimState.case.currentCase.patient) ? SimState.case.currentCase.patient : null;
    var refPp = (basePat && isFinite(basePat.baseAbpS) && isFinite(basePat.baseAbpD) && (basePat.baseAbpS - basePat.baseAbpD) > 10)
        ? (basePat.baseAbpS - basePat.baseAbpD)
        : 35;
    var refCo = Math.max(0.4, (typeof SimState.hemo.baseCo === "number" && isFinite(SimState.hemo.baseCo) && SimState.hemo.baseCo > 0) ? SimState.hemo.baseCo : 3.5);
    var plethPerfScale = (isMechanicalArrest || pulsePressure <= 0 || SimState.hemo.co <= 0 || SimState.case.currentState.spSignal === 0)
        ? 0
        : Math.min(1.0, Math.max(0.05, Math.min(pulsePressure / refPp, SimState.hemo.co / (refCo * 0.85))));
    var scalePap = (isMechanicalArrest || (SimState.hemo.papS - SimState.hemo.papD) <= 0) ? 0 : Math.max(0.2, (SimState.hemo.papS - SimState.hemo.papD) / 10);
    var scaleCo = Math.min(2.8, 6 / Math.max(1.5, SimState.hemo.co));

    var respAmpMod = 1.0;
    if (SimState.resp.monRr > 0 && SimState.resp.monTv > 0) {
        var phaseShift = (SimState.vent.breathModeStr === "spontaneous") ? 0 : Math.PI;
        respAmpMod = 1.0 - 0.06 * Math.sin(st.respPhase * 2 * Math.PI + phaseShift);
    }

    EnsureSweepBuffers(st);
    var modeChanged = (SimState.monitor.displayStr !== MonLastDisplayMode);
    if (modeChanged) {
        MonLastDisplayMode = SimState.monitor.displayStr;
        SyncP1HeaderStyle();
        st.bufP1Valid.fill(0);
        st.hrBufP1Valid.fill(0);
        var nextP1Base = (SimState.monitor.displayStr === "co") ? (P1Baseline + 10) : P1Baseline;
        SimState.monitor.p1Y1 = nextP1Base;
        SimState.monitor.p1Y2 = nextP1Base;
        if (SimState.monitor.displayStr === "co") {
            SimState.monitor.coCurrentPoint = 0;
        }
    }

    var shouldUpdateNums = modeChanged || isMechanicalArrest || (SimState.monitor.displayStr === "co");

    if (!st.arrLatches) {
        st.arrLatches = { RUN: 0, CPT: 0, BGM: 0, PAUSE: 0, ARTF: 0 };
    }
    var latchDt = steps * dtPerStep;
    st.arrLatches.RUN = Math.max(0, st.arrLatches.RUN - latchDt);
    st.arrLatches.CPT = Math.max(0, st.arrLatches.CPT - latchDt);
    st.arrLatches.BGM = Math.max(0, st.arrLatches.BGM - latchDt);
    st.arrLatches.PAUSE = Math.max(0, st.arrLatches.PAUSE - latchDt);
    st.arrLatches.ARTF = Math.max(0, st.arrLatches.ARTF - latchDt);

    var neuroCautery = Boolean(typeof SimState !== "undefined" && SimState && SimState.neuro && SimState.neuro.cauteryArtifact);
    if (!isDead && ((arr && arr.artfActive) || neuroCautery)) {
        st.arrLatches.ARTF = Math.max(st.arrLatches.ARTF, 3.0);
    }
    if (rhythm === "Bigeminy" || rhythm === "Sinus3") {
        st.arrLatches.BGM = Math.max(st.arrLatches.BGM, 1.5);
    }

    for (var i = 0; i < steps; i++) {
        st.vfibTime = (st.vfibTime || 0) + dtPerStep;
        st.artfTime = (st.artfTime || 0) + dtPerStep;

        if (!isArrest && !isPauseWindow) {
            var freq = (hr / 60.0) * (rhythm === "Afib6" ? st.afibScale : 1.0);
            var pace = (st.beatIsPvc && st.pvcQueue > 0) ? 1.55 : (st.beatIsPvc ? (1.0 / 1.38) : 1.0);
            st.beatPhase += dtPerStep * freq * pace;
            st.noQrsSec += dtPerStep;

            if (st.nextBeatPvc && (st.beatIsPvc ? st.beatPhase >= 0.88 : st.beatPhase >= 0.62)) {
                st.beatPhase = 0.12;
                st.beatIsPvc = true;
                st.nextBeatPvc = false;
                if (st.pvcQueue > 0) st.pvcQueue--;
                st.beatPulseScale = 0.48;
                st.beatTriggeredR = false;
                st.beatTriggeredPulse = false;
                st.beatCount++;

                st.consecPvcCount = (st.consecPvcCount || 0) + 1;
                if (st.consecPvcCount >= 3) {
                    st.arrLatches.RUN = 10.0;
                } else if (st.consecPvcCount === 2) {
                    st.arrLatches.CPT = 9.0;
                }
                if (!st.prevBeatWasPvc) {
                    st.altPairsCount = (st.altPairsCount || 0) + 1;
                    if (st.altPairsCount >= 2) st.arrLatches.BGM = 9.0;
                } else {
                    st.altPairsCount = 0;
                }
                st.prevBeatWasPvc = true;
                if (st.pvcQueue > 0) {
                    st.nextBeatPvc = true;
                }
            } else if (st.beatPhase >= 1.0) {
                st.beatPhase -= 1.0;
                st.wasPrevPvc = st.beatIsPvc;
                st.beatIsPvc = false;
                st.beatPulseScale = st.wasPrevPvc ? 1.15 : 1.0;
                st.beatTriggeredR = false;
                st.beatTriggeredPulse = false;
                st.beatCount++;
                st.consecPvcCount = 0;
                if (!st.prevBeatWasPvc) {
                    st.altPairsCount = 0;
                }
                st.prevBeatWasPvc = false;
                if (rhythm === "Afib6") {
                    st.afibScale = 0.72 + Math.random() * 0.65;
                }
                st.nextBeatPvc = DecideNextBeatPvc(rhythm, st);
            }
        } else if (isPauseWindow) {
            st.beatIsPvc = false;
            st.nextBeatPvc = false;
            st.pvcQueue = 0;
            st.beatPulseScale = 1.0;
            st.noQrsSec += dtPerStep;
            st.beatPhase = 0.85;
            if (st.noQrsSec >= 1.8 && st.noQrsSec < 4.5) {
                st.arrLatches.PAUSE = 6.0;
                var hrPauseEl = $("txtHr");
                if (st._lastHrStr !== "---") {
                    st._lastHrStr = "---";
                    if (hrPauseEl) hrPauseEl.innerHTML = "---";
                    if (typeof UpdateAlarms === "function") { UpdateAlarms(true); }
                }
            }
        } else {
            st.beatIsPvc = false;
            st.nextBeatPvc = false;
            st.pvcQueue = 0;
            st.consecPvcCount = 0;
            st.beatPulseScale = 1.0;
            st.noQrsSec += dtPerStep;
            st.arrLatches.PAUSE = 0;
            st.beatPhase = (st.beatPhase + dtPerStep * 0.5) % 1.0;
            var hrZeroEl = $("txtHr");
            if (st._lastHrStr !== "0") {
                st._lastHrStr = "0";
                if (hrZeroEl) hrZeroEl.innerHTML = "0";
                if (typeof UpdateAlarms === "function") { UpdateAlarms(true); }
            }
        }

        if (!isArrest && !isPauseWindow && !st.beatTriggeredR && st.beatPhase >= 0.175) {
            st.beatTriggeredR = true;
            if (st.noQrsSec >= 1.8 && st.noQrsSec < 4.5) {
                st.arrLatches.PAUSE = 6.0;
            }
            st.noQrsSec = 0;
            var faultEcgLead = (typeof HasCircuitFault === "function") && HasCircuitFault("ecgLeadsOff");
            var faultSpo2Lead = (typeof HasCircuitFault === "function") && HasCircuitFault("spo2SensorOff");
            var hrStr = faultEcgLead ? "---" : hr.toFixed(0);
            if (st._lastHrStr !== hrStr) {
                st._lastHrStr = hrStr;
                var hrBeatEl = $("txtHr");
                if (hrBeatEl) hrBeatEl.innerHTML = hrStr;
                if (typeof UpdateAlarms === "function") { UpdateAlarms(true); }
            }
            if (SimState.ui.soundFlag && !isMechanicalArrest && !faultSpo2Lead && SimState.case.currentState.spSignal > 0) {
                PlayPulseBeep(SimState.gas.spo2, st.beatIsPvc ? 0.42 : 1.0);
            }
        }

        if (!isArrest && !isPauseWindow && !st.beatTriggeredPulse && st.beatPhase >= 0.32) {
            st.beatTriggeredPulse = true;
            shouldUpdateNums = true;
        }

        var hrLen = st.hrRingLen || 788;
        var hrStepPx = SweepWidth / hrLen;
        var hrIdx = (st.hrWriteIdx || 0) + 1;
        if (hrIdx >= hrLen) {
            hrIdx = 0;
            SimState.monitor.coCurrentPoint = 0;
        }
        st.hrWriteIdx = hrIdx;
        var hrXSub = HemoX0 + hrIdx * hrStepPx;
        SimState.monitor.hemoSweepPosition = Math.max(1, Math.min(SweepWidth, Math.round(hrIdx * hrStepPx) + 1));

        SimState.monitor.hemoX1 = SimState.monitor.hemoX2;
        SimState.monitor.hemoX2 = hrXSub;
        SimState.monitor.ecgIIY1 = SimState.monitor.ecgIIY2;
        SimState.monitor.ecgV5Y1 = SimState.monitor.ecgV5Y2;

        var zHt = 0;
        if (SimState.monitor.hemoZapCount > 0) {
            SimState.monitor.hemoCprCount = 0;
            if (SimState.monitor.hemoZapCount >= 101 && SimState.monitor.hemoZapCount < 150) zHt = -30;
            else if (SimState.monitor.hemoZapCount >= 150 && SimState.monitor.hemoZapCount < 241) zHt = -(ZapHt[SimState.monitor.hemoZapCount - 149] || 0);
            st.zapStepAccum = (st.zapStepAccum || 0) + dtPerStep * 100;
            while (st.zapStepAccum >= 1.0) {
                st.zapStepAccum -= 1.0;
                SimState.monitor.hemoZapCount += 1;
                if (SimState.monitor.hemoZapCount >= 241) { zHt = 0; SimState.monitor.hemoZapCount = 0; st.zapStepAccum = 0; break; }
            }
        }

        var cHt = 0;
        if (SimState.monitor.hemoCprCount > 0 && !isDead) {
            cHt = -(CprHt[(SimState.monitor.hemoCprCount - 1) % 60] || 0);
            st.cprStepAccum = (st.cprStepAccum || 0) + dtPerStep * 100;
            while (st.cprStepAccum >= 1.0) {
                st.cprStepAccum -= 1.0;
                SimState.monitor.hemoCprCount += 1;
                if (SimState.monitor.hemoCprCount >= 240) SimState.monitor.hemoCprCount = 1;
            }
        }

        var artfNoiseII = 0;
        var artfNoiseV5 = 0;
        if (!isDead && ((arr && arr.artfActive && arr.artfReason !== "CPR Compressions") || neuroCautery)) {
            var aT = st.artfTime;
            var aInt = (arr && arr.artfActive) ? (arr.artfIntensity || 0.7) : 0.95;
            if ((arr && arr.artfReason === "Electrocautery") || neuroCautery) {
                artfNoiseII = aInt * (5.5 * Math.sin(aT * 185.0) + 4.0 * Math.cos(aT * 312.0) + (Math.random() - 0.5) * 9.0);
                artfNoiseV5 = aInt * (5.0 * Math.cos(aT * 204.0) + 3.8 * Math.sin(aT * 289.0) + (Math.random() - 0.5) * 8.5);
            } else {
                artfNoiseII = aInt * (2.8 * Math.sin(aT * 62.0) + 2.1 * Math.cos(aT * 107.0) + 1.5 * Math.sin(aT * 5.2) + (Math.random() - 0.5) * 3.4);
                artfNoiseV5 = aInt * (2.6 * Math.cos(aT * 69.0) + 1.9 * Math.sin(aT * 98.0) - 1.3 * Math.cos(aT * 4.6) + (Math.random() - 0.5) * 3.1);
            }
        }

        var faultEcgWave = (typeof HasCircuitFault === "function") && HasCircuitFault("ecgLeadsOff");
        var faultSpo2Wave = (typeof HasCircuitFault === "function") && HasCircuitFault("spo2SensorOff");
        if (faultEcgWave) {
            SimState.monitor.ecgIIY2 = EcgIIBaseline;
            SimState.monitor.ecgV5Y2 = EcgV5Baseline;
        } else if (SimState.monitor.hemoZapCount > 100) {
            SimState.monitor.ecgIIY2 = EcgIIBaseline + zHt;
            SimState.monitor.ecgV5Y2 = EcgV5Baseline + zHt;
        } else {
            var ecgRespMod = (!isArrest && !isPauseWindow) ? (1.0 + (respAmpMod - 1.0) * 0.65) : 1.0;
            var ecgII = (st.beatIsPvc && !isPauseWindow)
                ? SynthPvcEcgSample(st.beatPhase, "II")
                : SynthEcgSample(st.beatPhase, rhythm, SimState.case.currentState.stSegII, "II", st.vfibTime) * ecgRespMod;
            var ecgV5 = (st.beatIsPvc && !isPauseWindow)
                ? SynthPvcEcgSample(st.beatPhase, "V5")
                : SynthEcgSample(st.beatPhase, rhythm, SimState.case.currentState.stSegV5, "V5", st.vfibTime) * ecgRespMod;
            SimState.monitor.ecgIIY2 = EcgIIBaseline + ecgII + cHt + zHt + artfNoiseII;
            SimState.monitor.ecgV5Y2 = EcgV5Baseline + ecgV5 + cHt + zHt + artfNoiseV5;
        }

        SimState.monitor.spo2Y1 = SimState.monitor.spo2Y2;
        var effSpSignal = (faultSpo2Wave) ? 0 : ((!isDead && SimState.hemo.doingCprFlag) ? Math.max(1, SimState.case.currentState.spSignal) : (isMechanicalArrest ? 0 : SimState.case.currentState.spSignal));
        var plethWave = (isMechanicalArrest || faultSpo2Wave) ? 0 : (SynthSpo2Sample(st.beatPhase, rhythm) * respAmpMod * st.beatPulseScale * plethPerfScale);
        var targetSpO2Y = SpO2Baseline + effSpSignal * 0.33 * (plethWave + (faultSpo2Wave ? 0 : cHt));
        SimState.monitor.spo2Y2 = SimState.monitor.spo2Y1 + 0.22 * (targetSpO2Y - SimState.monitor.spo2Y1);

        var tmpP1Flag = false;
        if (SimState.monitor.displayStr === "nbp") {
            SimState.monitor.p1Y1 = SimState.monitor.p1Y2;
            SimState.monitor.p1Y2 = P1Baseline;
        } else if (SimState.monitor.displayStr === "abp") {
            tmpP1Flag = true;
            SimState.monitor.p1Y1 = SimState.monitor.p1Y2;
            SimState.monitor.p1Y2 = P1Baseline + (isMechanicalArrest ? 0 : scaleAbp * (SynthAbpSample(st.beatPhase, rhythm) * respAmpMod * st.beatPulseScale)) + cHt;
        } else if (SimState.monitor.displayStr === "cvp") {
            tmpP1Flag = true;
            SimState.monitor.p1Y1 = SimState.monitor.p1Y2;
            SimState.monitor.p1Y2 = P1Baseline + ((isMechanicalArrest ? 0 : SynthCvpSample(st.beatPhase, rhythm)) + cHt);
        } else if (SimState.monitor.displayStr === "pap") {
            tmpP1Flag = true;
            SimState.monitor.p1Y1 = SimState.monitor.p1Y2;
            SimState.monitor.p1Y2 = P1Baseline + scalePap * (SynthPapSample(st.beatPhase, rhythm) * respAmpMod * st.beatPulseScale) + 0.5 * cHt;
        } else if (SimState.monitor.displayStr === "pawp") {
            tmpP1Flag = true;
            SimState.monitor.p1Y1 = SimState.monitor.p1Y2;
            SimState.monitor.p1Y2 = P1Baseline + ((isMechanicalArrest ? 0 : SynthCvpSample(st.beatPhase, rhythm)) + cHt);
        } else if (SimState.monitor.displayStr === "co") {
            tmpP1Flag = true;
            SimState.monitor.p1Y1 = SimState.monitor.p1Y2;
            if (isMechanicalArrest) {
                SimState.monitor.coCurrentPoint = 0;
                SimState.monitor.p1Y2 = P1Baseline + 10;
            } else if (SimState.monitor.coCurrentPoint > -1) {
                st.coPtAccum = (st.coPtAccum || 0) + dtPerStep * 100;
                while (st.coPtAccum >= 1.0) {
                    st.coPtAccum -= 1.0;
                    SimState.monitor.coCurrentPoint++;
                    if (SimState.monitor.coCurrentPoint > 340) SimState.monitor.coCurrentPoint = 1;
                }
                SimState.monitor.p1Y2 = (P1Baseline + 10) + scaleCo * (CoHt[Math.max(0, SimState.monitor.coCurrentPoint - 1)] || 0);
            } else {
                SimState.monitor.p1Y2 = P1Baseline + 10;
            }
        }

        SimState.monitor.p1Y2 = SimState.monitor.p1Y1 + 0.22 * (SimState.monitor.p1Y2 - SimState.monitor.p1Y1);

        SimState.monitor.ecgIIY2 = Math.max(EcgIILimit1, Math.min(EcgIILimit2, SimState.monitor.ecgIIY2));
        SimState.monitor.ecgV5Y2 = Math.max(EcgV5Limit1, Math.min(EcgV5Limit2, SimState.monitor.ecgV5Y2));
        SimState.monitor.p1Y1 = Math.max(P1Limit1, Math.min(P1Limit2, SimState.monitor.p1Y1));
        SimState.monitor.p1Y2 = Math.max(P1Limit1, Math.min(P1Limit2, SimState.monitor.p1Y2));
        SimState.monitor.spo2Y2 = Math.max(SpO2Limit1, Math.min(SpO2Limit2, SimState.monitor.spo2Y2));

        st.hrBufX[hrIdx] = hrXSub;
        st.hrBufEcgII[hrIdx] = SimState.monitor.ecgIIY2;
        st.hrBufEcgV5[hrIdx] = SimState.monitor.ecgV5Y2;
        st.hrBufP1[hrIdx] = SimState.monitor.p1Y2;
        st.hrBufSpo2[hrIdx] = SimState.monitor.spo2Y2;
        st.hrBufValid[hrIdx] = 1;
        st.hrBufP1Valid[hrIdx] = tmpP1Flag ? 1 : 0;
        for (var hrg = 1; hrg <= 1; hrg++) {
            var hrGp = hrIdx + hrg;
            if (hrGp >= hrLen) hrGp -= hrLen;
            st.hrBufValid[hrGp] = 0;
            st.hrBufP1Valid[hrGp] = 0;
        }

        st.bufEcgII[SimState.monitor.hemoSweepPosition] = SimState.monitor.ecgIIY2;
        st.bufEcgV5[SimState.monitor.hemoSweepPosition] = SimState.monitor.ecgV5Y2;
        st.bufP1[SimState.monitor.hemoSweepPosition] = SimState.monitor.p1Y2;
        st.bufSpo2[SimState.monitor.hemoSweepPosition] = SimState.monitor.spo2Y2;
        st.bufHemoValid[SimState.monitor.hemoSweepPosition] = 1;
        st.bufP1Valid[SimState.monitor.hemoSweepPosition] = tmpP1Flag ? 1 : 0;
        if (tmpP1Flag) {
            if (SimState.monitor.displayStr === "abp") st.p1StrokeColor = "#FF3333";
            else if (SimState.monitor.displayStr === "pap") st.p1StrokeColor = "#F2DD1C";
            else if (SimState.monitor.displayStr === "co") st.p1StrokeColor = "#E6953E";
            else st.p1StrokeColor = "#4DA6F0";
        }
        for (var hg = 1; hg <= 1; hg++) {
            var gp = SimState.monitor.hemoSweepPosition + hg;
            if (gp > SweepWidth) gp -= SweepWidth;
            st.bufHemoValid[gp] = 0;
            st.bufP1Valid[gp] = 0;
        }
    }

    if (shouldUpdateNums) {
        var p1Al = (typeof SimState !== "undefined" && SimState) ? SimState.alarms : null;
        var p1Confirmed = Boolean(p1Al && p1Al.abpNoPulseConfirmed);
        var p1RawNoPulse = Boolean(
            !SimState.hemo.doingCprFlag && (
                isArrest ||
                isPea ||
                isPulselessVt ||
                SimState.hemo.abpM < 25 ||
                (SimState.hemo.abpS - SimState.hemo.abpD) < 5
            )
        );
        var p1NoPulse = isDead || (p1RawNoPulse && p1Confirmed);

        var elSd = $("txtS-D");
        var elM = $("txtM");
        var elSingle = $("txtP1single");
        if (SimState.monitor.displayStr === "abp") {
            var nextSd = p1NoPulse ? "---/---" : (SimState.hemo.abpS.toFixed(0) + "/" + SimState.hemo.abpD.toFixed(0));
            var nextM = p1NoPulse ? "---" : SimState.hemo.abpM.toFixed(0);
            if (elSd && elSd.innerHTML !== nextSd) { elSd.innerHTML = nextSd; }
            if (elM && elM.innerHTML !== nextM) { elM.innerHTML = nextM; }
        } else if (SimState.monitor.displayStr === "cvp") {
            var nextCvp = p1NoPulse ? "---" : SimState.hemo.cvp.toFixed(0);
            if (elSingle && elSingle.innerHTML !== nextCvp) { elSingle.innerHTML = nextCvp; }
        } else if (SimState.monitor.displayStr === "pap") {
            var nextPapSd = p1NoPulse ? "---/---" : (SimState.hemo.papS.toFixed(0) + "/" + SimState.hemo.papD.toFixed(0));
            var nextPapM = p1NoPulse ? "---" : SimState.hemo.papM.toFixed(0);
            if (elSd && elSd.innerHTML !== nextPapSd) { elSd.innerHTML = nextPapSd; }
            if (elM && elM.innerHTML !== nextPapM) { elM.innerHTML = nextPapM; }
        } else if (SimState.monitor.displayStr === "pawp") {
            var nextPawp = p1NoPulse ? "---" : SimState.hemo.papW.toFixed(0);
            if (elSingle && elSingle.innerHTML !== nextPawp) { elSingle.innerHTML = nextPawp; }
        } else if (SimState.monitor.displayStr === "co") {
            var nextCo = p1NoPulse ? "---" : SimState.hemo.co.toFixed(1);
            if (elSingle && elSingle.innerHTML !== nextCo) { elSingle.innerHTML = nextCo; }
        }
    }
}

function GetRespInspEndPhase(mode) {
    if (mode === "spontaneous") return 0.33;
    var sub = (mode === "ventilator" && typeof UserVentSubMode === "string") ? UserVentSubMode : "VC-CMV";
    if (sub === "PSV") return 0.30;
    var ie = (mode === "ventilator" && typeof UserVentIe === "string") ? UserVentIe : "1:2";
    return (ie === "1:3") ? 0.25 : (ie === "1:1.5" ? 0.40 : (ie === "1:1" ? 0.50 : 0.33));
}

function SynthCo2Sample(phase, waveStr, spontEffort, mode, breathIdx, breathVar) {
    var bv = breathVar || CreateDefaultBreathVar();
    var expStart = Math.max(0.18, Math.min(0.55, GetRespInspEndPhase(mode) + bv.inspShift));
    if (phase < expStart) return 0;

    if (mode === "spontaneous") {
        var co2BaseDrift = Math.max(0, ((bv.baseDrift || 0) * 6.0));
        if (waveStr === "hump") {
            return -(18.0 * bv.co2Amp * gauss(phase, 0.58 + bv.inspShift * 0.8, 0.12 * (1.0 + bv.co2Rise * 3.0)) + co2BaseDrift);
        }
        var riseSpan = Math.max(0.06, Math.min(0.24, 0.11 + bv.co2Rise));
        var riseEnd = Math.min(0.86, expStart + riseSpan);
        var endPeak = Math.max(18.0, Math.min(44.0, 32.5 + bv.co2Tilt));
        var platMod = 1.0;
        if (bv.flutter > 0.005 && phase >= expStart && phase < 0.96) {
            platMod += Math.max(-0.08, Math.min(0.08, bv.flutter * 0.35 * Math.sin(phase * 34.0 + (breathIdx || 0) * 1.7)));
        }
        if (bv.doubleDip > 0.04 && phase >= riseEnd && phase < 0.96) {
            var dipMid = riseEnd + 0.38 * (0.96 - riseEnd);
            platMod -= Math.min(0.22, bv.doubleDip * 0.52) * Math.exp(-Math.pow((phase - dipMid) / 0.055, 2));
        }
        if (phase < riseEnd) {
            var su = (phase - expStart) / Math.max(0.04, riseEnd - expStart);
            var ss = 0.5 - 0.5 * Math.cos(Math.PI * su);
            return -(((waveStr === "slant") ? (18.0 * ss) : (29.5 * ss)) * bv.co2Amp * platMod + co2BaseDrift);
        }
        if (phase < 0.96) {
            var sp = (phase - riseEnd) / Math.max(0.04, 0.96 - riseEnd);
            return -(((waveStr === "slant")
                ? (18.0 + (endPeak - 18.0) * Math.sin(sp * Math.PI * 0.5))
                : (29.5 + (endPeak - 29.5) * Math.sin(sp * Math.PI * 0.5))) * bv.co2Amp * platMod + co2BaseDrift);
        }
        var sd = (phase - 0.96) / 0.04;
        var sFall = 0.5 + 0.5 * Math.cos(Math.PI * sd);
        return -(endPeak * sFall * bv.co2Amp + co2BaseDrift);
    }

    if (waveStr === "hump") {
        return -18.0 * bv.co2Amp * gauss(phase, 0.62 + bv.inspShift * 0.8, 0.14 * (1.0 + bv.co2Rise * 3.0));
    }
    var val;
    var mechRiseSpan = Math.max(0.05, 0.09 + bv.co2Rise);
    var mechRiseEnd = expStart + mechRiseSpan;
    var mechEndPeak = ((waveStr === "slant") ? 33.0 : 32.5) + bv.co2Tilt;
    if (phase < mechRiseEnd) {
        var u = (phase - expStart) / mechRiseSpan;
        var s = u * u * (3 - 2 * u);
        val = (waveStr === "slant") ? (-17.0 * s) : (-29.0 * s);
    } else if (phase < 0.96) {
        var p = (phase - mechRiseEnd) / (0.96 - mechRiseEnd);
        val = (waveStr === "slant") ? (-17.0 - (mechEndPeak - 17.0) * p) : (-29.0 - (mechEndPeak - 29.0) * p);

        var isMandatoryMode = (mode === "bagControl") || (mode === "ventilator" && (typeof UserVentSubMode !== "string" || UserVentSubMode !== "PSV"));
        if (isMandatoryMode && spontEffort > 0.08) {
            var cleftPos = 0.67 + 0.04 * Math.sin((breathIdx || 0) * 1.7);
            var cleftDepth = Math.min(0.78, spontEffort * 0.72) * Math.abs(val);
            val += cleftDepth * gauss(phase, cleftPos, 0.028);
        }
    } else {
        var d = (phase - 0.96) / 0.04;
        val = -mechEndPeak * Math.pow(Math.max(0, 1.0 - d), 1.3);
    }
    return val * bv.co2Amp;
}

/**
 * Evaluates a C1-smooth spontaneous airway pressure offset in cmH2O relative to PEEP/CPAP.
 * Includes asymmetric inspiration, early-peak exponential expiration, and flat end-expiratory rest.
 * @param {number} phase Normalized breath phase [0..1].
 * @param {number} tiEnd End-of-inspiration phase.
 * @param {number} inspDepth Peak negative inspiratory deflection magnitude (cmH2O).
 * @param {number} expHeight Peak positive expiratory deflection magnitude (cmH2O).
 * @param {object} bv Per-breath variability parameters.
 * @return {number} Airway pressure deflection relative to PEEP/CPAP in cmH2O.
 */
function EvalSpontPawCurve(phase, tiEnd, inspDepth, expHeight, bv) {
    var skew = Math.max(0.28, Math.min(0.68, (bv && typeof bv.pawSkew === "number") ? bv.pawSkew : 0.45));
    var expTail = Math.max(0.40, Math.min(0.86, (bv && typeof bv.expTail === "number") ? bv.expTail : 0.68));
    var expPeak = Math.max(0.14, Math.min(0.36, ((bv && typeof bv.expPeak === "number") ? bv.expPeak : 0.20) / expTail));
    var drift = (bv && typeof bv.baseDrift === "number") ? bv.baseDrift : 0;

    if (phase < tiEnd) {
        var u = Math.max(0, Math.min(1, phase / Math.max(0.05, tiEnd)));
        var warpExp = Math.log(0.5) / Math.log(skew);
        var uw = Math.pow(u, warpExp);
        var onset = (u < 0.16) ? (0.5 - 0.5 * Math.cos(Math.PI * (u / 0.16))) : 1.0;
        var baseDip = Math.sin(Math.PI * uw) * onset;
        var dipMod = 1.0;
        if (bv && bv.doubleDip > 0.01) {
            dipMod -= bv.doubleDip * Math.exp(-Math.pow((u - 0.68) / 0.16, 2));
        }
        return drift - inspDepth * baseDip * Math.max(0.35, dipMod);
    }
    if (phase < 0.96) {
        var ue = (phase - tiEnd) / Math.max(0.05, 0.96 - tiEnd);
        if (ue >= expTail) return drift;
        var w = ue / expTail;
        var ratio = w / expPeak;
        var pulse = Math.pow(Math.max(0, ratio), 1.1) * Math.exp(1.1 * (1.0 - ratio));
        var endFade = (w > 0.60) ? (0.5 + 0.5 * Math.cos(Math.PI * ((w - 0.60) / 0.40))) : 1.0;
        return drift + expHeight * pulse * endFade;
    }
    return drift;
}

function SynthPawSample(phase, mode, pip, peep, spontEffort, breathIdx, breathVar) {
    var bv = breathVar || CreateDefaultBreathVar();
    var tiEnd = Math.max(0.18, Math.min(0.55, GetRespInspEndPhase(mode) + bv.inspShift));
    if (mode === "spontaneous") {
        var amp = (0.35 + 0.65 * Math.min(1.0, spontEffort || 0)) * bv.pawAmp;
        var expAmp = amp * ((typeof bv.pawExpAmp === "number") ? bv.pawExpAmp : 1.0);
        return peep + EvalSpontPawCurve(phase, tiEnd, 1.75 * amp, 0.85 * expAmp, bv);
    }

    var delta = Math.max(2, (pip + bv.pipAdd) - peep);
    var sub = (mode === "ventilator" && typeof UserVentSubMode === "string") ? UserVentSubMode : "VC-CMV";
    var expSpan = 0.96 - tiEnd;

    var paw = peep;
    if (sub === "PC-CMV") {
        if (phase < 0.04) paw = peep + delta * (phase / 0.04);
        else if (phase < tiEnd) paw = peep + delta;
        else if (phase < 0.96) paw = peep + delta * Math.pow(1.0 - (phase - tiEnd) / expSpan, 1.6);
    } else if (sub === "PSV") {
        var isBackup = (spontEffort <= 0.08);
        if (isBackup) {
            if (phase < 0.04) paw = peep + delta * (phase / 0.04);
            else if (phase < tiEnd) paw = peep + delta;
            else if (phase < 0.96) paw = peep + delta * Math.pow(1.0 - (phase - tiEnd) / expSpan, 1.6);
        } else {
            if (phase < 0.05) paw = peep - 2.2 * Math.sin(Math.PI * phase / 0.05);
            else if (phase < 0.09) paw = peep + delta * ((phase - 0.05) / 0.04);
            else if (phase < tiEnd) paw = peep + delta;
            else if (phase < 0.96) paw = peep + delta * Math.pow(1.0 - (phase - tiEnd) / expSpan, 1.6);
        }
        return paw;
    } else {
        var rampEnd = tiEnd * 0.72;
        if (phase < rampEnd) paw = peep + delta * Math.pow(phase / rampEnd, 0.85);
        else if (phase < tiEnd) paw = peep + delta * 0.90;
        else if (phase < 0.96) paw = peep + delta * 0.90 * Math.pow(1.0 - (phase - tiEnd) / expSpan, 1.5);
    }

    if (spontEffort > 0.08) {
        var trigDip = (1.0 + 2.2 * spontEffort) * gauss(phase, 0.96, 0.022);
        var cleftPos = 0.67 + 0.04 * Math.sin((breathIdx || 0) * 1.7);
        var midDip = (0.8 + 1.7 * spontEffort) * gauss(phase, cleftPos, 0.026);
        paw -= (trigDip + midDip);
    }
    return paw;
}

function SampleBreathTrajAtPhase(traj, phase) {
    if (!traj || traj.length === 0) return null;
    if (phase <= traj[0].phase) return traj[0];
    var last = traj[traj.length - 1];
    if (phase >= last.phase) return last;
    var lo = 0, hi = traj.length - 1;
    while (hi - lo > 1) {
        var mid = (lo + hi) >> 1;
        if (traj[mid].phase <= phase) lo = mid;
        else hi = mid;
    }
    var a = traj[lo], b = traj[hi];
    var span = b.phase - a.phase;
    var u = (span > 1e-6) ? Math.max(0, Math.min(1, (phase - a.phase) / span)) : 0;
    return {
        phase: phase,
        paw: a.paw + (b.paw - a.paw) * u,
        flow: a.flow + (b.flow - a.flow) * u,
        vol: a.vol + (b.vol - a.vol) * u
    };
}

/**
 * Advances respiratory waveform synthesis substeps, capnography, and spirometry loop sampling.
 * @param {number} steps Fixed-timestep substeps to advance.
 * @param {number} dtPerStep Simulated seconds per substep.
 */
function StepRespSynth(steps, dtPerStep) {
    var st = EnsureSynthState();
    if (!st.breathVar) { st.breathVar = CreateDefaultBreathVar(); }
    var bv = st.breathVar;
    var respSt = (typeof SimState !== "undefined" && SimState) ? SimState.resp : null;
    var dispEtCO2 = (respSt && typeof respSt.pendingEtCO2 === "number" && respSt.pendingEtCO2 > 0) ? respSt.pendingEtCO2 : SimState.gas.etCo2;
    var scaleCO2 = Math.min(1.45, Math.max(0, (Number(dispEtCO2) || 0) / 48.0));
    var spontEffort = (typeof PrpSpontEffort === "number") ? PrpSpontEffort : 0;
    var isPausedHold = (typeof UserVentPausedSec === "number" && UserVentPausedSec > 0);
    var hasCircuit = SimState.monitor.connectedFlag && (SimState.airway.airwayStr !== "none");

    var modeKey = String(SimState.vent.breathModeStr || "spontaneous") + ":" + String(UserVentSubMode || "VC-CMV");
    if (st.lastRespModeKey && st.lastRespModeKey !== modeKey) {
        st.respPhase = 0;
        st.wavePhase = 0;
        st.prevWavePhase = 0;
        st.inActiveWave = false;
        st.activeBreathTraj = null;
        st.waveTriggeredSpiro = false;
        st.waveTriggeredEndExp = false;
        RollBreathVariation(st, SimState.vent.breathModeStr);
        bv = st.breathVar;
    }
    st.lastRespModeKey = modeKey;

    if (typeof UserManualBreathPending !== "undefined" && UserManualBreathPending) {
        UserManualBreathPending = false;
        if (!isPausedHold && hasCircuit) {
            RollBreathVariation(st, SimState.vent.breathModeStr);
            bv = st.breathVar;
            st.respPhase = 0.005;
            st.wavePhase = 0;
            st.prevWavePhase = 0;
            st.activeBreathTraj = null;
            st.respTriggeredSpiro = false;
            st.respTriggeredEndExp = false;
            st.waveTriggeredSpiro = false;
            st.waveTriggeredEndExp = false;
            st.manualBreathActive = true;
        }
    }

    if (isPausedHold || !hasCircuit) {
        st.manualBreathActive = false;
    }

    var liveRr = (respSt && typeof respSt.pendingMonRr === "number") ? respSt.pendingMonRr : SimState.resp.monRr;
    var liveTv = (respSt && typeof respSt.pendingMonTv === "number") ? respSt.pendingMonTv : SimState.resp.monTv;
    var livePip = (respSt && typeof respSt.pendingMonPip === "number") ? respSt.pendingMonPip : SimState.resp.monPip;
    var livePeep = (respSt && typeof respSt.pendingMonPeep === "number") ? respSt.pendingMonPeep : SimState.resp.monPeep;
    var liveActive = (respSt && typeof respSt.breathActive === "boolean") ? respSt.breathActive : (liveRr > 0 && liveTv > 0);

    if (liveActive && liveRr > 0 && liveTv > 0) {
        st.lastRespRr = liveRr;
    }

    var finishingBreath = (!isPausedHold && hasCircuit && st.respPhase > 0.02 && st.respPhase < 1.0 && st.lastRespRr > 0);
    var isBreathing = !isPausedHold && hasCircuit && (liveActive || st.manualBreathActive || finishingBreath);
    var effRr = (liveActive && liveRr > 0 && liveTv > 0) ? liveRr : (st.lastRespRr || 12);
    var freq = isBreathing ? (Math.max(2, effRr) / (60.0 * bv.dur)) : 0;
    var cycleSec = (freq > 0) ? (1.0 / freq) : 5.0;
    var refNormalTv = Math.max(30, 7.0 * ((typeof SimState.case.currentCase !== "undefined" && SimState.case.currentCase && SimState.case.currentCase.leanBodyMass) ? SimState.case.currentCase.leanBodyMass : 70));
    var tvWidthScale = (liveTv > 0) ? Math.max(0.45, Math.min(1.0, (liveTv * bv.tv) / refNormalTv)) : 1.0;
    var maxActiveSec = ((SimState.vent.breathModeStr === "spontaneous") ? 4.2 : 4.8) * tvWidthScale;
    var activeSec = Math.min(cycleSec, maxActiveSec);

    var lp = (respSt && respSt.loops) ? respSt.loops : null;

    EnsureSweepBuffers(st);
    var lastPawBaseY = st.lastPawBaseY || (APBaseline - 2);
    var lastPawPxPerCm = st.lastPawPxPerCm || 1.6;
    var lastPawTopVal = st.lastPawTopVal || 30;
    var lastPawBotVal = (typeof st.lastPawBotVal === "number") ? st.lastPawBotVal : 0;
    for (var i = 0; i < steps; i++) {
        if (hasCircuit && isBreathing) {
            st.respPhase += dtPerStep * freq;
            if (st.respPhase >= 1.0) {
                st.respBreathCount++;
                st.respPhase -= 1.0;
                st.respTriggeredSpiro = false;
                st.respTriggeredEndExp = false;
                st.waveTriggeredSpiro = false;
                st.waveTriggeredEndExp = false;
                st.manualBreathActive = false;
                st.activeBreathTraj = null;
                RollBreathVariation(st, SimState.vent.breathModeStr);
                bv = st.breathVar;
                if (!liveActive) {
                    isBreathing = false;
                    st.respPhase = 0;
                }
            }
        }

        var respLen = st.respRingLen || 1575;
        var respStepPx = SweepWidth / respLen;
        var rIdx = (st.respWriteIdx || 0) + 1;
        if (rIdx >= respLen) rIdx = 0;
        st.respWriteIdx = rIdx;
        var rXSub = HemoX0 + rIdx * respStepPx;
        SimState.monitor.respSweepPosition = Math.max(1, Math.min(SweepWidth, Math.round(rIdx * respStepPx) + 1));

        SimState.monitor.respX1 = SimState.monitor.respX2;
        SimState.monitor.respX2 = rXSub;
        SimState.monitor.co2Y1 = SimState.monitor.co2Y2;
        SimState.monitor.apY1 = SimState.monitor.apY2;

        var targetPeep = hasCircuit ? (Number.isFinite(livePeep) ? livePeep : 0) : 0;
        if (!hasCircuit) {
            st.smoothPeep = 0;
        } else if (typeof st.smoothPeep !== "number" || !Number.isFinite(st.smoothPeep)) {
            st.smoothPeep = targetPeep;
        } else {
            var peepTau = (targetPeep > st.smoothPeep) ? 0.42 : 0.30;
            var peepAlpha = dtPerStep / (peepTau + dtPerStep);
            st.smoothPeep += peepAlpha * (targetPeep - st.smoothPeep);
            if (Math.abs(targetPeep - st.smoothPeep) < 0.01) st.smoothPeep = targetPeep;
        }
        var effPeep = st.smoothPeep;
        var scalePeepRef = Math.max(targetPeep, effPeep);

        var effPip = st.manualBreathActive ? Math.max(18, livePip || 18) : livePip;
        var isSpontMode = (SimState.vent.breathModeStr === "spontaneous");
        var isSpontZero = (isSpontMode && scalePeepRef < 1.5 && effPip < 6);
        var isSpontLow = (isSpontMode && !isSpontZero && Math.max(effPip, scalePeepRef) < 10);
        var pxPerCm;
        var pawTopVal;
        var pawBotVal;
        var pawBaseY;
        if (isSpontZero) {
            pxPerCm = 5.4;
            pawTopVal = 5;
            pawBotVal = -5;
            pawBaseY = 39;
        } else if (isSpontLow) {
            pxPerCm = 3.4;
            pawTopVal = 10;
            pawBotVal = -5;
            pawBaseY = 46;
        } else {
            pxPerCm = Math.min(1.6, 48 / Math.max(20, effPip));
            pawTopVal = Math.min(60, Math.max(20, Math.ceil(Math.max(20, effPip) / 10) * 10));
            pawBotVal = 0;
            pawBaseY = APBaseline - 2;
        }
        if (lastPawPxPerCm > 0 && (Math.abs(lastPawBaseY - pawBaseY) > 0.5 || Math.abs(lastPawPxPerCm - pxPerCm) > 0.05)) {
            var rArr = st.respBufPaw;
            for (var ri = 0; ri < respLen; ri++) {
                if (st.respBufValid[ri]) {
                    var cmVal = (lastPawBaseY - rArr[ri]) / lastPawPxPerCm;
                    rArr[ri] = Math.max(APLimit1, Math.min(APLimit2, pawBaseY - cmVal * pxPerCm));
                }
            }
            var bArr = st.bufPaw;
            for (var bi = 1; bi <= SweepWidth; bi++) {
                if (st.bufRespValid[bi]) {
                    var cmValB = (lastPawBaseY - bArr[bi]) / lastPawPxPerCm;
                    bArr[bi] = Math.max(APLimit1, Math.min(APLimit2, pawBaseY - cmValB * pxPerCm));
                }
            }
            var prevAp1Cm = (lastPawBaseY - SimState.monitor.apY1) / lastPawPxPerCm;
            var prevAp2Cm = (lastPawBaseY - SimState.monitor.apY2) / lastPawPxPerCm;
            SimState.monitor.apY1 = Math.max(APLimit1, Math.min(APLimit2, pawBaseY - prevAp1Cm * pxPerCm));
            SimState.monitor.apY2 = Math.max(APLimit1, Math.min(APLimit2, pawBaseY - prevAp2Cm * pxPerCm));
            lastPawBaseY = pawBaseY;
            lastPawPxPerCm = pxPerCm;
            lastPawTopVal = pawTopVal;
            lastPawBotVal = pawBotVal;
        }
        var inspEnd = Math.max(0.18, Math.min(0.55, GetRespInspEndPhase(SimState.vent.breathModeStr) + bv.inspShift));
        var trajPt = null;

        if (!hasCircuit) {
            st.respPhase = 0;
            st.wavePhase = 0;
            st.prevWavePhase = 0;
            st.inActiveWave = false;
            st.activeBreathTraj = null;
            st.isInsp = false;
            st.circuitMode = "disconnected";
            st.bellowsLevel = 1.0;
            st.bagInflation = 0.20;
            st.respTriggeredSpiro = false;
            st.respTriggeredEndExp = false;
            st.waveTriggeredSpiro = false;
            st.waveTriggeredEndExp = false;
            SimState.monitor.apY2 = pawBaseY;
            SimState.monitor.co2Y2 = CO2Baseline;
        } else if (!isBreathing) {
            st.wavePhase = 0;
            st.prevWavePhase = 0;
            st.inActiveWave = false;
            st.activeBreathTraj = null;
            st.isInsp = false;
            st.circuitMode = isPausedHold ? "pause" : SimState.vent.breathModeStr;
            st.bellowsLevel = 1.0;
            st.bagInflation = (SimState.vent.breathModeStr === "bagControl") ? 0.65 : 0.45;
            SimState.monitor.co2Y2 = CO2Baseline;
            SimState.monitor.apY2 = pawBaseY - pxPerCm * effPeep;
        } else {
            var localT = st.respPhase * cycleSec;
            var inActiveWave = (localT < activeSec);
            var wavePhase = inActiveWave ? (localT / activeSec) : 0;
            var wasInWave = Boolean(st.inActiveWave);

            st.wavePhase = wavePhase;
            st.inActiveWave = inActiveWave;
            st.circuitMode = SimState.vent.breathModeStr;

            var breathTvMl = Math.max(25, (liveTv || (lp && lp.tv) || 400) * bv.tv);

            if (!inActiveWave) {
                st.activeBreathTraj = null;
                st.waveTriggeredSpiro = false;
                st.waveTriggeredEndExp = false;
            } else {
                if (!wasInWave || wavePhase < (st.prevWavePhase || 0) || !st.activeBreathTraj) {
                    var subM = (SimState.vent.breathModeStr === "ventilator" && typeof UserVentSubMode === "string") ? UserVentSubMode : SimState.vent.breathModeStr;
                    st.activeBreathTraj = BuildBreathLoopTrajectory({
                        sub: subM,
                        tvMl: breathTvMl,
                        pipVal: effPip || (lp && lp.pip) || 14,
                        peepVal: effPeep,
                        spontEffort: spontEffort,
                        breathCount: st.respBreathCount,
                        bv: bv,
                        res: lp ? Math.max(0.85, lp.resistanceFactor || 1.0) : 1.0,
                        comp: lp ? Math.max(0.22, lp.complianceScale || 1.0) : 1.0,
                        leak: lp ? Math.max(0, Math.min(0.70, lp.leakFraction || 0)) : 0,
                        activeSec: activeSec,
                        inspEnd: inspEnd,
                        lbm: (lp && lp.lbm) ? lp.lbm : 70,
                        hr: (typeof SimState.hemo.hr === "number" && SimState.hemo.hr > 10) ? SimState.hemo.hr : 72,
                        beatPhase0: st.beatPhase || 0,
                        extra: lp ? {
                            sputumAmount: lp.sputumAmount || 0,
                            bronchospasmFactor: lp.bronchospasmFactor || 0,
                            fixedObstructionFactor: lp.fixedObstructionFactor || 0
                        } : {}
                    });
                    st.trajStartPeep = effPeep;
                }
                if (!st.waveTriggeredSpiro && wavePhase >= 0.35) {
                    st.waveTriggeredSpiro = true;
                    if (liveActive || st.manualBreathActive) {
                        if (typeof LatchBreathSpiro === "function") LatchBreathSpiro();
                        if (typeof RefreshSpiroDisplay === "function") RefreshSpiroDisplay();
                    }
                }
                if (!st.waveTriggeredEndExp && wavePhase >= 0.96) {
                    st.waveTriggeredEndExp = true;
                    if (liveActive || st.manualBreathActive) {
                        if (typeof LatchBreathAgm === "function") LatchBreathAgm();
                        if (typeof RefreshAgmDisplay === "function") RefreshAgmDisplay();
                        if (typeof RefreshSpiroDisplay === "function") RefreshSpiroDisplay();
                        if (typeof UpdateAlarms === "function") UpdateAlarms(true);
                    }
                }
            }
            st.prevWavePhase = wavePhase;

            var hemoRespDeadOrPea = Boolean(typeof SimState !== "undefined" && SimState && SimState.hemo && (SimState.hemo.peaActive || SimState.hemo.pulselessVtach || SimState.hemo.dead));
            var hasPerfusion = !(typeof SimState.case.currentState !== "undefined" && SimState.case.currentState && (SimState.case.currentState.rhythm === "Asystole1" || SimState.case.currentState.rhythm === "Vfib2"))
                && !hemoRespDeadOrPea
                && (typeof SimState.hemo.co !== "number" || SimState.hemo.co > 0.2);
            var coPerfScale = (typeof SimState.hemo.co === "number") ? Math.min(1.0, Math.max(0.0, SimState.hemo.co / 2.5)) : 1.0;
            var effCo2Scale = (st.manualBreathActive && hasPerfusion)
                ? Math.max(scaleCO2, ((SimState.abg.artPco2 || 38) / 40.0) * coPerfScale)
                : scaleCO2;

            var faultGasWave = (typeof HasCircuitFault === "function") && (HasCircuitFault("sampleLineOccluded") || HasCircuitFault("waterTrapFull"));
            SimState.monitor.co2Y2 = (inActiveWave && !faultGasWave)
                ? (CO2Baseline + effCo2Scale * SynthCo2Sample(wavePhase, SimState.resp.respWaveStr, spontEffort, SimState.vent.breathModeStr, st.respBreathCount, bv))
                : CO2Baseline;

            trajPt = (inActiveWave && st.activeBreathTraj) ? SampleBreathTrajAtPhase(st.activeBreathTraj, wavePhase) : null;
            var trajPeepShift = (typeof st.trajStartPeep === "number") ? (effPeep - st.trajStartPeep) : 0;
            var pawTarget = inActiveWave
                ? (trajPt ? (trajPt.paw + trajPeepShift) : SynthPawSample(wavePhase, SimState.vent.breathModeStr, effPip, effPeep, spontEffort, st.respBreathCount, bv))
                : effPeep;
            SimState.monitor.apY2 = pawBaseY - pxPerCm * pawTarget;

            var isInsp = inActiveWave && (wavePhase < inspEnd);
            st.isInsp = isInsp;
            if (inActiveWave) {
                var tvScale = Math.max(0.25, Math.min(1.0, (liveTv || 450) / Math.max(200, refNormalTv)));
                var inspProgress = trajPt
                    ? Math.max(0, Math.min(1.05, trajPt.vol / Math.max(25, breathTvMl)))
                    : (isInsp ? (wavePhase / Math.max(0.05, inspEnd)) : Math.max(0, 1.0 - (wavePhase - inspEnd) / Math.max(0.1, 0.96 - inspEnd)));
                st.bellowsLevel = Math.max(0.12, 1.0 - 0.78 * tvScale * inspProgress);
                st.bagInflation = Math.max(0.25, Math.min(0.95, 0.78 - 0.42 * tvScale * inspProgress));
            } else {
                st.bellowsLevel = 1.0;
                st.bagInflation = 0.78;
            }
        }

        SimState.monitor.co2Y2 = SimState.monitor.co2Y1 + 0.53 * (SimState.monitor.co2Y2 - SimState.monitor.co2Y1);
        SimState.monitor.apY2 = SimState.monitor.apY1 + 0.61 * (SimState.monitor.apY2 - SimState.monitor.apY1);

        SimState.monitor.co2Y2 = Math.max(CO2Limit1, Math.min(CO2Limit2, SimState.monitor.co2Y2));
        SimState.monitor.apY2 = Math.max(APLimit1, Math.min(APLimit2, SimState.monitor.apY2));

        lastPawBaseY = pawBaseY;
        lastPawPxPerCm = pxPerCm;
        lastPawTopVal = pawTopVal;
        lastPawBotVal = pawBotVal;

        st.respBufX[rIdx] = rXSub;
        st.respBufCo2[rIdx] = SimState.monitor.co2Y2;
        st.respBufPaw[rIdx] = SimState.monitor.apY2;
        st.respBufValid[rIdx] = 1;
        for (var rrg = 1; rrg <= 3; rrg++) {
            var rrGp = rIdx + rrg;
            if (rrGp >= respLen) rrGp -= respLen;
            st.respBufValid[rrGp] = 0;
        }

        st.bufCo2[SimState.monitor.respSweepPosition] = SimState.monitor.co2Y2;
        st.bufPaw[SimState.monitor.respSweepPosition] = SimState.monitor.apY2;
        st.bufRespValid[SimState.monitor.respSweepPosition] = 1;
        for (var rg = 1; rg <= 1; rg++) {
            var rGp = SimState.monitor.respSweepPosition + rg;
            if (rGp > SweepWidth) rGp -= SweepWidth;
            st.bufRespValid[rGp] = 0;
        }

        RecordRespLoopSample(st, hasCircuit, isBreathing, isPausedHold, liveTv, effPip, livePeep, spontEffort, inspEnd, bv, trajPt);
    }
    st.lastPawBaseY = lastPawBaseY;
    st.lastPawPxPerCm = lastPawPxPerCm;
    st.lastPawTopVal = lastPawTopVal;
    st.lastPawBotVal = lastPawBotVal;
}


// 5. SPIROMETRY LOOPS (P-V & F-V) + REAL-TIME EEG SYNTHESIS


function EnsureHiDpiCanvas(canvas, cssW, cssH) {
    if (!canvas) return null;
    var uiScale = (typeof CurrentUiScale === "number" && CurrentUiScale > 0) ? CurrentUiScale : 1;
    var baseDpr = (typeof window !== "undefined" && window.devicePixelRatio) ? window.devicePixelRatio : 1;
    var dpr = Math.max(3, Math.min(4, baseDpr * uiScale));
    var targetW = Math.round(cssW * dpr);
    var targetH = Math.round(cssH * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
    }
    var ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
}

function ArchiveCompletedLoop(lp) {
    if (!lp || lp._archivedThisCycle || !lp.livePts || lp.livePts.length < 6) return;
    var snap = lp.livePts.slice();
    lp.lastCyclePts = snap;
    if (!Array.isArray(lp.historyCycles)) lp.historyCycles = [];
    lp.historyCycles.push(snap);
    while (lp.historyCycles.length > 5) {
        lp.historyCycles.shift();
    }
    lp._archivedThisCycle = true;
}

function SolvePcCompliance(tvL, deltaP, rPc, tInspSec, tRise) {
    var tEff = Math.max(0.12, tInspSec - 0.5 * tRise);
    var lo = 0.001;
    var hi = 0.35;
    for (var it = 0; it < 22; it++) {
        var mid = 0.5 * (lo + hi);
        var tau = Math.max(0.03, rPc * mid);
        var vEnd = mid * deltaP * (1.0 - Math.exp(-tEff / tau));
        if (vEnd < tvL) lo = mid;
        else hi = mid;
    }
    return 0.5 * (lo + hi);
}

function BuildBreathLoopTrajectory(bs) {
    var sub = bs.sub;
    var tvMl = bs.tvMl;
    var tvL = tvMl / 1000.0;
    var pipAdd = (bs.bv && bs.bv.pipAdd) ? bs.bv.pipAdd : 0;
    var effPip = bs.pipVal + (sub === "spontaneous" ? 0 : pipAdd);
    var livePeep = bs.peepVal;
    var deltaP = Math.max(3.5, effPip - livePeep);
    var res = Math.max(0.85, bs.res || 1.0);
    var comp = Math.max(0.22, bs.comp || 1.0);
    var leak = Math.max(0, Math.min(0.70, bs.leak || 0));
    var inspEnd = bs.inspEnd;
    var activeSec = Math.max(0.6, bs.activeSec || 4.1);
    var ex = bs.extra || {};
    var sputumAmt = ex.sputumAmount || 0;
    var bronchospasm = ex.bronchospasmFactor || 0;
    var fixedObs = ex.fixedObstructionFactor || 0;
    var lbm = Math.max(2.5, bs.lbm || 70);
    var spontEffort = bs.spontEffort || 0;
    var hrHz = Math.max(0.4, Math.min(3.2, (bs.hr || 72) / 60.0));
    var beatPhase0 = bs.beatPhase0 || 0;

    var isSpont = (sub === "spontaneous");
    var isPc = (sub === "PC-CMV" || sub === "PSV");
    var amp = (0.35 + 0.65 * Math.min(1.0, spontEffort)) * (bs.bv ? bs.bv.pawAmp : 1.0);
    var bSeed = ((bs.breathCount || 1) * 1.6180339) % 100.0;

    var tInspSec = Math.max(0.20, inspEnd * activeSec);
    var tExpSec = Math.max(0.35, (0.96 - inspEnd) * activeSec);

    var rExpBase = (isSpont ? 13.5 : 12.0) * Math.pow(70.0 / lbm, 0.45) * res;
    var cExp = Math.max(0.0025, 0.052 * (lbm / 70.0) * comp);
    var obsAmt = Math.min(1.0, bronchospasm * 0.75 + Math.max(0, res - 1.15) * 0.45);
    var cleftPos = 0.67 + 0.04 * Math.sin((bs.breathCount || 0) * 1.7);

    var pts = [];
    var nInsp = Math.max(70, Math.min(160, Math.round(tInspSec / 0.010)));
    var dtI = tInspSec / nInsp;
    var tauInert = 0.045;

    var capFlow = function (flLsec) {
        if (fixedObs <= 0.38 || flLsec === 0) return flLsec;
        var cap = Math.max(0.10, (tvL / tInspSec) * 1.45) * Math.max(0.34, 1.0 - (fixedObs - 0.32) * 0.58);
        return cap * Math.tanh(flLsec / cap);
    };

    var evalSpontNotch = function (ph) {
        if (isSpont || sub === "PSV" || spontEffort <= 0.08) return 0;
        var trigDip = (0.8 + 1.8 * spontEffort) * gauss(ph, 0.96, 0.022);
        var midDip = (0.6 + 1.4 * spontEffort) * gauss(ph, cleftPos, 0.026);
        return trigDip + midDip;
    };

    var bvTraj = bs.bv || null;
    var leakInspAtten = Math.max(0.55, 1.0 - leak * 0.42);
    var leakExpAtten = Math.max(0.35, 1.0 - leak * 0.65);
    var spontInspDepth = (1.65 + Math.max(0, res - 1.0) * 1.15) * amp * leakInspAtten;
    var spontExpHeight = (0.82 + Math.max(0, res - 1.0) * 0.55) * amp * ((bvTraj && typeof bvTraj.pawExpAmp === "number") ? bvTraj.pawExpAmp : 1.0) * leakExpAtten;
    var spontFlutter = (bvTraj && typeof bvTraj.flutter === "number") ? bvTraj.flutter : 0;

    if (isSpont) {
        var skewSp = Math.max(0.28, Math.min(0.68, (bvTraj && typeof bvTraj.pawSkew === "number") ? bvTraj.pawSkew : 0.45));
        var warpExpSp = Math.log(0.5) / Math.log(skewSp);
        var dipAmpSp = (bvTraj && bvTraj.doubleDip > 0.01) ? bvTraj.doubleDip : 0;
        var vSp = 0;
        var rawSp = [];
        for (var i = 0; i <= nInsp; i++) {
            var t = i * dtI;
            var u = t / tInspSec;
            var uw = Math.pow(Math.max(0, Math.min(1, u)), warpExpSp);
            var onsetSp = (u < 0.16) ? (0.5 - 0.5 * Math.cos(Math.PI * (u / 0.16))) : 1.0;
            var dipModSp = (dipAmpSp > 0.01) ? Math.max(0.35, 1.0 - dipAmpSp * Math.exp(-Math.pow((u - 0.68) / 0.16, 2))) : 1.0;
            var fltShape = (spontFlutter > 0.005) ? (1.0 + Math.max(-0.22, Math.min(0.22, spontFlutter * 0.9 * Math.sin(u * 25.0 + bSeed) * Math.pow(Math.sin(Math.PI * u), 1.2)))) : 1.0;
            var fl = (tvL * Math.PI / (2.0 * tInspSec)) * Math.sin(Math.PI * uw) * onsetSp * dipModSp * fltShape;
            fl = Math.max(0, capFlow(fl));
            if (i > 0) vSp += 0.5 * (rawSp[i - 1].fl + fl) * dtI;
            rawSp.push({ t: t, u: u, fl: fl, v: vSp });
        }
        var scSp = tvL / Math.max(0.005, vSp);
        for (var i2 = 0; i2 < rawSp.length; i2++) {
            var rSp = rawSp[i2];
            var phSp = rSp.u * inspEnd;
            var cardioSp = Math.sin(2.0 * Math.PI * (beatPhase0 + rSp.t * hrHz));
            var texSp = 0.007 * Math.sin(rSp.u * 19.0 + bSeed) * Math.sin(Math.PI * rSp.u);
            var fltWave = (spontFlutter > 0.005) ? (spontFlutter * Math.sin(rSp.u * 25.0 + bSeed) * Math.pow(Math.sin(Math.PI * rSp.u), 1.4)) : 0;
            var pawSp = livePeep + EvalSpontPawCurve(phSp, inspEnd, spontInspDepth, spontExpHeight, bvTraj) + fltWave + 0.055 * cardioSp * Math.sin(Math.PI * rSp.u);
            var flowSp = (rSp.fl * scSp * 60.0) * (1.0 + texSp) + 0.14 * cardioSp * Math.sin(Math.PI * rSp.u);
            pts.push({ phase: phSp, paw: pawSp, flow: flowSp, vol: rSp.v * scSp * 1000.0 });
        }
    } else if (isPc) {
        var tRise = Math.min(0.26, Math.max(0.15, 0.21 * tInspSec));
        var tEff = Math.max(0.12, tInspSec - 0.5 * tRise);
        var rPc = Math.max(12.5 * Math.pow(70.0 / lbm, 0.45) * res, (deltaP * 60.0) / 52.0);
        rPc = Math.min(rPc, (deltaP * tEff * 0.85) / Math.max(0.005, tvL));
        var cPc = SolvePcCompliance(tvL, deltaP, rPc, tInspSec, tRise);
        var trigEnd = (sub === "PSV" && spontEffort > 0.08) ? Math.min(0.10, 0.07 * tInspSec) : 0;

        var evalPcDrive = function (tSec) {
            if (trigEnd > 0 && tSec < trigEnd) return 0;
            var tr = Math.min(1.0, Math.max(0, tSec - trigEnd) / Math.max(0.02, tRise));
            return deltaP * (0.5 - 0.5 * Math.cos(Math.PI * tr));
        };

        var fSim = 0, vSim = 0, rawPc = [];
        for (var j = 0; j <= nInsp; j++) {
            var tj = j * dtI;
            var uj = tj / tInspSec;
            var pDrv = evalPcDrive(tj);
            var fTarget = Math.max(0, (pDrv - vSim / cPc) / Math.max(0.5, rPc));
            fTarget = capFlow(fTarget);
            if (uj > 0.90) {
                var closeU = (uj - 0.90) / 0.10;
                fTarget *= (0.5 + 0.5 * Math.cos(Math.PI * closeU));
            }
            if (j > 0) {
                fSim += (dtI / (tauInert + dtI)) * (fTarget - fSim);
                vSim = Math.max(0, vSim + fSim * dtI);
            }
            rawPc.push({ tj: tj, uj: uj, f: fSim, v: vSim, pDrv: pDrv });
        }
        var scPc = tvL / Math.max(0.005, vSim);
        for (var k = 0; k < rawPc.length; k++) {
            var rp = rawPc[k];
            var phPc = rp.uj * inspEnd;
            var trK = Math.min(1.0, Math.max(0, rp.tj - trigEnd) / Math.max(0.02, tRise));
            var cardioPc = Math.sin(2.0 * Math.PI * (beatPhase0 + rp.tj * hrHz));
            var texPc = 0.006 * Math.sin(rp.uj * 17.0 + bSeed) * Math.sin(Math.PI * rp.uj);
            var pawPc;
            if (trigEnd > 0 && rp.tj < trigEnd) {
                pawPc = livePeep - 1.8 * Math.sin(Math.PI * (rp.tj / trigEnd));
            } else {
                pawPc = livePeep + rp.pDrv + 0.03 * deltaP * Math.sin(Math.PI * trK) * (1.0 - rp.uj) + 0.08 * cardioPc * Math.sin(Math.PI * rp.uj);
            }
            var flowPc = (rp.f * scPc * 60.0) * (1.0 + texPc) + 0.14 * cardioPc * Math.sin(Math.PI * rp.uj);
            pts.push({ phase: phPc, paw: pawPc, flow: flowPc, vol: rp.v * scPc * 1000.0 });
        }
    } else {
        // VC-CMV or BAG: smooth constant-flow trapezoid + closed-almond P-V hysteresis
        var tRampUp = Math.min(0.14, 0.12 * tInspSec);
        var tRampDn = Math.min(0.10, 0.08 * tInspSec);
        var fConst = tvL / Math.max(0.05, tInspSec - 0.5 * tRampUp - 0.5 * tRampDn);
        var pPlatFrac = Math.max(0.55, 0.76 - Math.max(0, res - 1.0) * 0.08);
        var pPlatDelta = deltaP * pPlatFrac;
        var vRaw = 0, rawVc = [];
        for (var m = 0; m <= nInsp; m++) {
            var tm = m * dtI;
            var flVc = fConst;
            if (tm < tRampUp) flVc = fConst * (0.5 - 0.5 * Math.cos(Math.PI * tm / tRampUp));
            else if (tm > tInspSec - tRampDn) flVc = fConst * (0.5 + 0.5 * Math.cos(Math.PI * (tm - (tInspSec - tRampDn)) / tRampDn));
            flVc = capFlow(flVc);
            if (m > 0) vRaw += 0.5 * (rawVc[m - 1].fl + flVc) * dtI;
            rawVc.push({ tm: tm, um: tm / tInspSec, fl: flVc, v: vRaw });
        }
        var scVc = tvL / Math.max(0.005, vRaw);
        for (var m2 = 0; m2 < rawVc.length; m2++) {
            var r2 = rawVc[m2];
            var phVc = r2.um * inspEnd;
            var vNorm = (r2.v * scVc) / Math.max(0.005, tvL);
            var pEl = pPlatDelta * (0.88 * vNorm + 0.12 * Math.pow(vNorm, 1.45));
            var pRes = (deltaP - pPlatDelta) * Math.sin(Math.min(1.0, r2.um / 0.22) * Math.PI * 0.5)
                * (r2.um > 0.85 ? (0.45 + 0.55 * Math.cos(Math.PI * 0.5 * ((r2.um - 0.85) / 0.15))) : 1.0);
            var hyst = (0.13 + Math.min(0.07, Math.max(0, res - 1.0) * 0.04)) * deltaP * Math.sin(Math.PI * Math.pow(vNorm, 0.75));
            var beak = (comp < 0.72 && vNorm > 0.70) ? (0.75 - comp) * 8.5 * Math.pow((vNorm - 0.70) / 0.30, 1.8) : 0;
            var cardioVc = Math.sin(2.0 * Math.PI * (beatPhase0 + r2.tm * hrHz));
            var texVc = 0.007 * Math.sin(r2.um * 18.0 + bSeed) * Math.sin(Math.PI * r2.um);
            var pawVc = Math.max(livePeep, livePeep + pEl + pRes + hyst + beak + 0.09 * cardioVc * Math.sin(Math.PI * r2.um));
            var flowVc = (r2.fl * scVc * 60.0) * (1.0 + texVc) + 0.14 * cardioVc * Math.sin(Math.PI * r2.um);
            pts.push({ phase: phVc, paw: pawVc, flow: flowVc, vol: r2.v * scVc * 1000.0 });
        }
    }

    // 2. PASSIVE EXPIRATORY PHASE: Single-Compartment RC Physics (tau = R * C)
    var vStartExp = tvL;
    var vLeakFloor = vStartExp * leak;
    var tExpRamp = Math.min(0.14, Math.max(0.08, 0.06 * tExpSec));
    var nExp = Math.max(90, Math.min(220, Math.round(tExpSec / 0.010)));
    var dtE = tExpSec / nExp;
    var vExp = vStartExp;
    var fExpSim = 0;
    var pawEndInsp = (pts.length > 0) ? Math.max(0, pts[pts.length - 1].paw - livePeep) : deltaP;

    for (var e = 1; e <= nExp; e++) {
        var te = e * dtE;
        var ue = te / tExpSec;
        var phExp = inspEnd + ue * (0.96 - inspEnd);
        var valveOpen = (te < tExpRamp) ? (0.5 - 0.5 * Math.cos(Math.PI * te / tExpRamp)) : 1.0;
        var vFracRem = Math.max(0, vExp / Math.max(0.005, vStartExp));
        // Obstructive dynamic compression raises R as lung empties -> upward concave scoop
        var rDyn = rExpBase * (1.0 + obsAmt * 1.45 * Math.pow(Math.max(0, 1.0 - vFracRem), 1.15));
        var tauDyn = Math.max(0.04, rDyn * cExp);
        if (isSpont && bvTraj) {
            var expTailSp = Math.max(0.40, Math.min(0.86, typeof bvTraj.expTail === "number" ? bvTraj.expTail : 0.68));
            var expAmpSp = Math.max(0.50, Math.min(1.50, typeof bvTraj.pawExpAmp === "number" ? bvTraj.pawExpAmp : 1.0));
            tauDyn = Math.max(0.04, tauDyn * (0.62 + 0.56 * expTailSp) / Math.sqrt(expAmpSp));
        }
        var fExpTarget = -valveOpen * (Math.max(0, vExp - vLeakFloor) / tauDyn);
        fExpTarget = capFlow(fExpTarget);
        fExpSim += (dtE / (0.036 + dtE)) * (fExpTarget - fExpSim);

        var nextV = vExp + fExpSim * dtE;
        if (nextV < vLeakFloor) {
            fExpSim = (vLeakFloor - vExp) / dtE;
            vExp = vLeakFloor;
        } else {
            vExp = nextV;
        }

        var cardioExp = Math.sin(2.0 * Math.PI * (beatPhase0 + (tInspSec + te) * hrHz));
        var expEnv = Math.sin(Math.PI * ue);
        var expFlt = (isSpont && spontFlutter > 0.005) ? (spontFlutter * 0.75 * Math.sin(ue * 25.0 + bSeed) * expEnv) : 0;
        var expDip = (isSpont && bvTraj && bvTraj.doubleDip > 0.04) ? (bvTraj.doubleDip * 0.35 * Math.exp(-Math.pow((ue - 0.35) / 0.12, 2))) : 0;
        var flowExpLmin = (fExpSim * 60.0) * (1.0 + 0.006 * Math.sin(ue * 15.0 + bSeed) * expEnv + expFlt - expDip) + 0.14 * cardioExp * expEnv;

        if (sputumAmt >= 0.5 && vExp > vLeakFloor + 0.005) {
            var relRem = Math.max(0, Math.min(1, (vExp - vLeakFloor) / Math.max(0.005, vStartExp - vLeakFloor)));
            if (relRem > 0.04 && relRem < 0.94) {
                var saw = 0.65 * Math.sin(2.0 * Math.PI * relRem * 6.2 + bSeed) + 0.35 * Math.sin(2.0 * Math.PI * relRem * 13.7 + bSeed * 1.7);
                var sawEnv = Math.sin(Math.PI * Math.pow(relRem, 0.72));
                var pefRef = (vStartExp / Math.max(0.04, rExpBase * cExp)) * 60.0;
                flowExpLmin += saw * sawEnv * Math.min(1.0, sputumAmt / 2.0) * pefRef * 0.16;
            }
        }

        var notchPaw = evalSpontNotch(phExp);
        if (notchPaw > 0.05) {
            flowExpLmin += notchPaw * 1.15;
        }

        var pawExp;
        if (isSpont) {
            pawExp = livePeep + EvalSpontPawCurve(phExp, inspEnd, spontInspDepth, spontExpHeight, bvTraj) + (0.045 * expEnv + 0.028 * (1.0 - expEnv)) * cardioExp;
        } else if (isPc) {
            var vNormExp = Math.max(0, vExp / Math.max(0.005, vStartExp));
            pawExp = Math.max(livePeep - 2.0, livePeep + pawEndInsp * (0.35 * Math.pow(vNormExp, 1.45) + 0.65 * Math.exp(-te / Math.max(0.08, 0.16 * tExpSec))) - notchPaw + 0.07 * cardioExp * expEnv);
        } else {
            var pElExp = deltaP * 0.72 * Math.max(0, vExp / Math.max(0.005, vStartExp));
            pawExp = Math.max(livePeep - 2.0, livePeep + pElExp * 0.42 * Math.pow(Math.max(0, 1.0 - ue), 0.65) + Math.max(0, pawEndInsp - pElExp * 0.42) * Math.exp(-ue * 11.0) - notchPaw + 0.07 * cardioExp * expEnv);
        }

        if (ue > 0.94 && obsAmt < 0.28) {
            var tailFade = Math.max(0, (1.0 - ue) / 0.06);
            flowExpLmin *= tailFade;
            if (leak < 0.02) vExp *= tailFade;
        }

        pts.push({ phase: phExp, paw: pawExp, flow: flowExpLmin, vol: Math.max(0, vExp * 1000.0) });
    }

    if (pts.length > 0 && Math.abs(pts[pts.length - 1].flow) > 0.2) {
        pts.push({ phase: 0.96, paw: livePeep, flow: 0, vol: Math.max(0, vExp * 1000.0) });
    }

    return pts;
}

function RecordRespLoopSample(st, hasCircuit, isBreathing, isPausedHold, liveTv, effPip, livePeep, spontEffort, inspEnd, bv, trajPt) {
    if (!SimState || !SimState.resp || !SimState.resp.loops) return;
    var lp = SimState.resp.loops;

    var modeKey = String(SimState.vent.breathModeStr || "spontaneous") + ":" + String(UserVentSubMode || "VC-CMV");
    if (lp._lastLoopMode && lp._lastLoopMode !== modeKey) {
        lp.livePts = [];
        lp.liveTipPt = null;
        lp.lastCyclePts = [];
        lp.historyCycles = [];
        lp._scaleState = null;
        lp._breathTraj = null;
        lp._trajIdx = 0;
        lp._awaitNextBreath = false;
        lp._wasInWave = false;
        lp._archivedThisCycle = false;
        lp._prevPhase = 0;
    }
    lp._lastLoopMode = modeKey;

    if (!hasCircuit || lp.disconnected) {
        lp.livePts = [];
        lp.liveTipPt = null;
        lp.lastCyclePts = [];
        lp.historyCycles = [];
        lp._scaleState = null;
        lp._breathTraj = null;
        lp._trajIdx = 0;
        lp._awaitNextBreath = false;
        lp._wasInWave = false;
        lp._archivedThisCycle = false;
        lp._prevPhase = 0;
        return;
    }

    if (isPausedHold) {
        lp.livePts = [];
        lp.liveTipPt = null;
        lp._breathTraj = null;
        lp._trajIdx = 0;
        lp._awaitNextBreath = false;
        lp._wasInWave = false;
        lp._archivedThisCycle = false;
        lp._prevPhase = 0;
        return;
    }

    if (!isBreathing || !st.inActiveWave) {
        if (lp._wasInWave && !lp._awaitNextBreath && lp._breathTraj) {
            while (lp._trajIdx < lp._breathTraj.length) {
                lp.livePts.push(lp._breathTraj[lp._trajIdx++]);
            }
            ArchiveCompletedLoop(lp);
        }
        lp._wasInWave = false;
        lp._awaitNextBreath = false;
        lp._breathTraj = null;
        lp._trajIdx = 0;
        lp.livePts = [];
        lp.liveTipPt = null;
        lp._archivedThisCycle = false;
        lp._prevPhase = 0;
        return;
    }

    var phase = st.wavePhase;
    if (!lp._wasInWave || phase < (lp._prevPhase || 0) || (st.activeBreathTraj && lp._breathTraj !== st.activeBreathTraj)) {
        if (lp._wasInWave && !lp._awaitNextBreath && !lp._archivedThisCycle && lp._breathTraj) {
            while (lp._trajIdx < lp._breathTraj.length) {
                lp.livePts.push(lp._breathTraj[lp._trajIdx++]);
            }
        }
        if (!lp._awaitNextBreath) {
            ArchiveCompletedLoop(lp);
        }
        lp.livePts = [];
        lp.liveTipPt = null;
        lp._archivedThisCycle = false;
        lp._prevPhase = 0;

        if (!st.activeBreathTraj) {
            lp._wasInWave = true;
            lp._awaitNextBreath = true;
            lp._breathTraj = null;
            lp._trajIdx = 0;
            lp._prevPhase = phase;
            return;
        }

        lp._wasInWave = true;
        lp._awaitNextBreath = false;
        lp._breathTraj = st.activeBreathTraj;
        lp._trajIdx = 0;
    }

    if (lp._awaitNextBreath || !lp._breathTraj) {
        lp.liveTipPt = null;
        lp._prevPhase = phase;
        return;
    }

    while (lp._trajIdx < lp._breathTraj.length && lp._breathTraj[lp._trajIdx].phase <= phase) {
        lp.livePts.push(lp._breathTraj[lp._trajIdx]);
        lp._trajIdx++;
    }
    lp.liveTipPt = trajPt || ((lp._breathTraj.length > 0 && phase >= 0.96) ? lp._breathTraj[lp._breathTraj.length - 1] : null);
    lp._prevPhase = phase;

    if (phase >= 0.96) {
        while (lp._trajIdx < lp._breathTraj.length) {
            lp.livePts.push(lp._breathTraj[lp._trajIdx++]);
        }
        if (lp._breathTraj.length > 0) {
            lp.liveTipPt = lp._breathTraj[lp._breathTraj.length - 1];
        }
        ArchiveCompletedLoop(lp);
    }
}

function ToggleVentRefLoop() {
    if (!SimState || !SimState.resp || !SimState.resp.loops) return;
    var lp = SimState.resp.loops;
    if (lp.refPts) {
        lp.refPts = null;
    } else if (lp.lastCyclePts && lp.lastCyclePts.length >= 4) {
        lp.refPts = lp.lastCyclePts.slice();
    }
    RenderVentLoops();
}

function StrokeLoopTrace(ctx, pts, mapX, mapY, tipPt) {
    if ((!pts || pts.length === 0) && !tipPt) return;
    var hasFirst = false;
    ctx.beginPath();
    if (pts && pts.length > 0) {
        ctx.moveTo(mapX(pts[0]), mapY(pts[0]));
        hasFirst = true;
        for (var i = 1; i < pts.length; i++) {
            ctx.lineTo(mapX(pts[i]), mapY(pts[i]));
        }
    }
    if (tipPt) {
        if (hasFirst) ctx.lineTo(mapX(tipPt), mapY(tipPt));
        else ctx.moveTo(mapX(tipPt), mapY(tipPt));
    }
    ctx.stroke();
}

function PickStableTier(rawVal, prevTier, tiers) {
    var chosen = tiers[tiers.length - 1];
    for (var i = 0; i < tiers.length; i++) {
        if (tiers[i] >= rawVal) {
            chosen = tiers[i];
            break;
        }
    }
    if (prevTier && prevTier > chosen && rawVal > prevTier * 0.62) {
        return prevTier;
    }
    return chosen;
}

function RenderVentLoops() {
    var pvCanvas = document.getElementById("canvasLoopPV");
    var fvCanvas = document.getElementById("canvasLoopFV");
    if (!pvCanvas || !fvCanvas) return;

    var w = pvCanvas.clientWidth || 100;
    var h = pvCanvas.clientHeight || 100;
    var pvCtx = EnsureHiDpiCanvas(pvCanvas, w, h);
    var fw = fvCanvas.clientWidth || 100;
    var fh = fvCanvas.clientHeight || 100;
    var fvCtx = EnsureHiDpiCanvas(fvCanvas, fw, fh);
    if (!pvCtx || !fvCtx) return;

    var lp = (typeof SimState !== "undefined" && SimState && SimState.resp && SimState.resp.loops)
        ? SimState.resp.loops
        : null;
    var liveTip = (lp && lp.liveTipPt) ? lp.liveTipPt : null;
    var usingLive = Boolean(lp && lp.livePts && ((lp.livePts.length >= 2) || (lp.livePts.length >= 1 && liveTip)));
    var pts = usingLive
        ? lp.livePts
        : ((lp && lp.lastCyclePts && lp.lastCyclePts.length >= 4) ? lp.lastCyclePts : null);
    var refPts = (lp && lp.refPts && lp.refPts.length >= 4) ? lp.refPts : null;
    var ghosts = (lp && Array.isArray(lp.historyCycles)) ? lp.historyCycles : [];

    var lbm = (lp && lp.lbm) ? lp.lbm : ((typeof SimState.case.currentCase !== "undefined" && SimState.case.currentCase && SimState.case.currentCase.leanBodyMass) ? SimState.case.currentCase.leanBodyMass : 70);
    var hasLoopData = Boolean((pts && pts.length > 0) || (lp && lp._breathTraj && lp._breathTraj.length > 0) || refPts || ghosts.length > 0);
    var peakTvSeen = hasLoopData ? 45 : Math.max(45, (lp && lp.tv) ? lp.tv * 1.12 : 7.2 * lbm);
    var maxPawRaw = hasLoopData ? ((lp && lp.mode === "spontaneous") ? 6 : 15) : ((lp && lp.mode === "spontaneous") ? 6 : 22);
    var minPawSeen = -3;
    var peakFlowSeen = hasLoopData ? 6 : Math.max(8, (lbm < 12) ? 9 : (lbm < 35 ? 16 : 24));

    var scanBounds = function (arr) {
        if (!arr) return;
        for (var i = 0; i < arr.length; i++) {
            if (arr[i].vol > peakTvSeen) peakTvSeen = arr[i].vol;
            if (arr[i].paw < minPawSeen) minPawSeen = arr[i].paw;
            if (arr[i].paw > maxPawRaw) maxPawRaw = arr[i].paw;
            if (Math.abs(arr[i].flow) > peakFlowSeen) peakFlowSeen = Math.abs(arr[i].flow);
        }
    };
    scanBounds(pts);
    if (lp && lp._breathTraj) scanBounds(lp._breathTraj);
    scanBounds(refPts);
    for (var gi = 0; gi < ghosts.length; gi++) scanBounds(ghosts[gi]);

    var volTiers = [60, 100, 150, 200, 250, 300, 400, 500, 600, 750, 1000, 1200];
    var flowTiers = [10, 15, 20, 30, 45, 60, 75, 90, 120];
    var pawTiers = [25, 35, 45, 60, 75];
    var prevScale = (lp && lp._scaleState) ? lp._scaleState : {};

    var maxVol = PickStableTier(peakTvSeen * 1.08, prevScale.maxVol, volTiers);
    var maxFlow = PickStableTier(peakFlowSeen * 1.10, prevScale.maxFlow, flowTiers);
    var minPaw = -5;
    var maxPaw;
    if (maxPawRaw <= 10 && lp && lp.mode === "spontaneous") {
        maxPaw = (maxPawRaw <= 6.5) ? 10 : 15;
    } else {
        maxPaw = PickStableTier(maxPawRaw * 1.12, (prevScale.maxPaw && prevScale.maxPaw >= 25) ? prevScale.maxPaw : null, pawTiers);
    }
    if (minPawSeen < -5) {
        minPaw = -10;
    }
    if (lp) {
        lp._scaleState = { maxVol: maxVol, maxFlow: maxFlow, maxPaw: maxPaw };
    }

    var statusLabel = (lp && lp.disconnected) ? "NO FLOW" : ((lp && lp.paused) ? "PAUSED" : "");
    var snap = function (v) { return Math.round(v) + 0.5; };
    var ghostAlphas = [0.08, 0.13, 0.19, 0.27, 0.37];

    // Identical margins on both square spirometry canvases for aligned baselines
    var padL = 10, padR = 6, padT = 14, padB = 12;

    // 1. P-V Loop (X = Paw [minPaw..maxPaw], Y = Vol [0..maxVol])
    pvCtx.fillStyle = "#000000";
    pvCtx.fillRect(0, 0, w, h);

    var pw = w - padL - padR, ph = h - padT - padB;
    var mapPx = function (paw) { return padL + Math.max(0, Math.min(1, (paw - minPaw) / (maxPaw - minPaw))) * pw; };
    var mapPy = function (vol) { return padT + ph - Math.max(0, Math.min(1, vol / maxVol)) * ph; };

    // Crisp consistent gridlines (4 vertical volume divisions + fixed Paw grid step)
    pvCtx.strokeStyle = "#15212e";
    pvCtx.lineWidth = 1;
    pvCtx.beginPath();
    pvCtx.moveTo(padL, snap(padT + ph * 0.25)); pvCtx.lineTo(padL + pw, snap(padT + ph * 0.25));
    pvCtx.moveTo(padL, snap(padT + ph * 0.50)); pvCtx.lineTo(padL + pw, snap(padT + ph * 0.50));
    pvCtx.moveTo(padL, snap(padT + ph * 0.75)); pvCtx.lineTo(padL + pw, snap(padT + ph * 0.75));
    var pawGridStep = (maxPaw <= 15) ? 5 : 10;
    for (var pg = pawGridStep; pg < maxPaw; pg += pawGridStep) {
        var gx = snap(mapPx(pg));
        pvCtx.moveTo(gx, padT); pvCtx.lineTo(gx, padT + ph);
    }
    pvCtx.stroke();

    // Primary axes: Paw = 0 & Vol = 0
    pvCtx.strokeStyle = "#293b4f";
    pvCtx.beginPath();
    var zeroX = snap(mapPx(0));
    pvCtx.moveTo(zeroX, padT); pvCtx.lineTo(zeroX, snap(padT + ph));
    pvCtx.moveTo(padL, snap(padT + ph)); pvCtx.lineTo(padL + pw, snap(padT + ph));
    pvCtx.stroke();

    if (refPts) {
        pvCtx.save();
        pvCtx.setLineDash([2.5, 2.5]);
        pvCtx.strokeStyle = "#646a73";
        pvCtx.lineWidth = 1.1;
        pvCtx.lineCap = "round";
        pvCtx.lineJoin = "round";
        StrokeLoopTrace(pvCtx, refPts, function (p) { return mapPx(p.paw); }, function (p) { return mapPy(p.vol); });
        pvCtx.restore();
    }

    var pvGhostLimit = usingLive ? ghosts.length : Math.max(0, ghosts.length - 1);
    for (var g1 = 0; g1 < pvGhostLimit; g1++) {
        var gPts1 = ghosts[g1];
        if (!gPts1 || gPts1.length < 4) continue;
        var aIdx1 = Math.max(0, 5 - (pvGhostLimit - g1));
        pvCtx.strokeStyle = "rgba(124, 232, 255, " + ghostAlphas[aIdx1] + ")";
        pvCtx.lineWidth = 1.0;
        pvCtx.lineCap = "round";
        pvCtx.lineJoin = "round";
        StrokeLoopTrace(pvCtx, gPts1, function (p) { return mapPx(p.paw); }, function (p) { return mapPy(p.vol); });
    }

    if (pts) {
        pvCtx.strokeStyle = "#7CE8FF";
        pvCtx.lineWidth = 1.35;
        pvCtx.lineCap = "round";
        pvCtx.lineJoin = "round";
        StrokeLoopTrace(pvCtx, pts, function (p) { return mapPx(p.paw); }, function (p) { return mapPy(p.vol); }, usingLive ? liveTip : null);
        if (usingLive && (liveTip || pts.length > 0)) {
            var tipPv = liveTip || pts[pts.length - 1];
            pvCtx.fillStyle = "#e0f7ff";
            pvCtx.beginPath();
            pvCtx.arc(mapPx(tipPv.paw), mapPy(tipPv.vol), 1.6, 0, Math.PI * 2);
            pvCtx.fill();
        }
    }

    pvCtx.font = "600 8.5px 'IBM Plex Mono', monospace";
    pvCtx.textBaseline = "top";
    pvCtx.fillStyle = "#8fd4f2";
    pvCtx.fillText("P-V", 4, 3);
    pvCtx.fillStyle = "#646a73";
    pvCtx.textAlign = "right";
    pvCtx.fillText(Math.round(maxVol) + "mL", w - 4, 3);
    pvCtx.textBaseline = "bottom";
    pvCtx.fillText(Math.round(maxPaw) + "cm", w - 4, h - 2);
    pvCtx.textAlign = "left";
    if (refPts) {
        pvCtx.fillStyle = "#d9a345";
        pvCtx.fillText("REF", 4, h - 2);
    }
    if (statusLabel) {
        pvCtx.fillStyle = "#868d98";
        pvCtx.textAlign = "center";
        pvCtx.textBaseline = "middle";
        pvCtx.fillText(statusLabel, w * 0.5, h * 0.5);
        pvCtx.textAlign = "left";
    }

    // 2. F-V Loop (X = Vol [0..maxVol], Y = Flow [-maxFlow..+maxFlow])
    fvCtx.fillStyle = "#000000";
    fvCtx.fillRect(0, 0, fw, fh);

    var fpw = fw - padL - padR, fph = fh - padT - padB;
    var midY = padT + fph * 0.5;
    var mapFx = function (vol) { return padL + Math.max(0, Math.min(1, vol / maxVol)) * fpw; };
    var mapFy = function (flow) { return midY - Math.max(-1, Math.min(1, flow / maxFlow)) * (fph * 0.5); };

    fvCtx.strokeStyle = "#15212e";
    fvCtx.lineWidth = 1;
    fvCtx.beginPath();
    fvCtx.moveTo(snap(padL + fpw * 0.25), padT); fvCtx.lineTo(snap(padL + fpw * 0.25), padT + fph);
    fvCtx.moveTo(snap(padL + fpw * 0.50), padT); fvCtx.lineTo(snap(padL + fpw * 0.50), padT + fph);
    fvCtx.moveTo(snap(padL + fpw * 0.75), padT); fvCtx.lineTo(snap(padL + fpw * 0.75), padT + fph);
    fvCtx.moveTo(padL, snap(padT + fph * 0.25)); fvCtx.lineTo(padL + fpw, snap(padT + fph * 0.25));
    fvCtx.moveTo(padL, snap(padT + fph * 0.75)); fvCtx.lineTo(padL + fpw, snap(padT + fph * 0.75));
    fvCtx.stroke();

    // Primary axes: Vol = 0 & Flow = 0
    fvCtx.strokeStyle = "#293b4f";
    fvCtx.beginPath();
    fvCtx.moveTo(snap(padL), padT); fvCtx.lineTo(snap(padL), padT + fph);
    fvCtx.moveTo(padL, snap(midY)); fvCtx.lineTo(padL + fpw, snap(midY));
    fvCtx.stroke();

    if (refPts) {
        fvCtx.save();
        fvCtx.setLineDash([2.5, 2.5]);
        fvCtx.strokeStyle = "#646a73";
        fvCtx.lineWidth = 1.1;
        fvCtx.lineCap = "round";
        fvCtx.lineJoin = "round";
        StrokeLoopTrace(fvCtx, refPts, function (p) { return mapFx(p.vol); }, function (p) { return mapFy(p.flow); });
        fvCtx.restore();
    }

    var fvGhostLimit = usingLive ? ghosts.length : Math.max(0, ghosts.length - 1);
    for (var g2 = 0; g2 < fvGhostLimit; g2++) {
        var gPts2 = ghosts[g2];
        if (!gPts2 || gPts2.length < 4) continue;
        var aIdx2 = Math.max(0, 5 - (fvGhostLimit - g2));
        fvCtx.strokeStyle = "rgba(124, 232, 255, " + ghostAlphas[aIdx2] + ")";
        fvCtx.lineWidth = 1.0;
        fvCtx.lineCap = "round";
        fvCtx.lineJoin = "round";
        StrokeLoopTrace(fvCtx, gPts2, function (p) { return mapFx(p.vol); }, function (p) { return mapFy(p.flow); });
    }

    if (pts) {
        fvCtx.strokeStyle = "#7CE8FF";
        fvCtx.lineWidth = 1.35;
        fvCtx.lineCap = "round";
        fvCtx.lineJoin = "round";
        StrokeLoopTrace(fvCtx, pts, function (p) { return mapFx(p.vol); }, function (p) { return mapFy(p.flow); }, usingLive ? liveTip : null);
        if (usingLive && (liveTip || pts.length > 0)) {
            var tipFv = liveTip || pts[pts.length - 1];
            fvCtx.fillStyle = "#e0f7ff";
            fvCtx.beginPath();
            fvCtx.arc(mapFx(tipFv.vol), mapFy(tipFv.flow), 1.6, 0, Math.PI * 2);
            fvCtx.fill();
        }
    }

    fvCtx.font = "600 8.5px 'IBM Plex Mono', monospace";
    fvCtx.textBaseline = "top";
    fvCtx.fillStyle = "#8fd4f2";
    fvCtx.fillText("F-V", 4, 3);
    fvCtx.fillStyle = "#646a73";
    fvCtx.textAlign = "right";
    fvCtx.fillText(Math.round(maxFlow) + "L/m", fw - 4, 3);
    fvCtx.textBaseline = "bottom";
    fvCtx.fillText(Math.round(maxVol) + "mL", fw - 4, fh - 2);
    fvCtx.textAlign = "left";
    if (refPts) {
        fvCtx.fillStyle = "#d9a345";
        fvCtx.fillText("REF", 4, fh - 2);
    }
    if (statusLabel) {
        fvCtx.fillStyle = "#868d98";
        fvCtx.textAlign = "center";
        fvCtx.textBaseline = "middle";
        fvCtx.fillText(statusLabel, fw * 0.5, fh * 0.5);
        fvCtx.textAlign = "left";
    }
}

function StepEegSynth(dt) {
    if (!SimState || !SimState.neuro) return;
    var neuro = SimState.neuro;
    if (!neuro.electrodesPlaced) return;
    if (!Array.isArray(neuro.eegWaveSamples)) neuro.eegWaveSamples = [];

    neuro.eegPhaseAccum = (neuro.eegPhaseAccum || 0) + dt * 50.0;
    var count = Math.min(6, Math.floor(neuro.eegPhaseAccum));
    if (count <= 0) return;
    neuro.eegPhaseAccum -= count;

    var idx = neuro.eegIndex || 96;
    var sr = neuro.burstSuppressionPct || 0;
    var emg = neuro.emgArtifact || 0;
    var cautery = Boolean(neuro.cauteryArtifact);
    var ket = neuro.ketamineOffset || 0;

    for (var s = 0; s < count; s++) {
        neuro.suppressionPhase = (neuro.suppressionPhase || 0) + 0.02;
        var t = neuro.suppressionPhase;

        // Spectral amplitudes normalized roughly to +/- 1.0 (~ +/- 70 uV full scale)
        var deltaW = (idx < 70 && sr < 92) ? Math.min(0.68, (75 - idx) * 0.014) : 0.08;
        var thetaW = (idx >= 35 && idx < 85) ? 0.20 : 0.06;
        var alphaW = (idx >= 35 && idx < 78) ? (0.28 * Math.exp(-Math.pow((idx - 52) / 20, 2))) : 0.08;
        var betaW  = (idx > 68) ? Math.min(0.45, (idx - 60) * 0.012) : 0.04;
        if (ket > 2) betaW += Math.min(0.45, ket * 0.02);

        // Alpha spindle modulation during surgical maintenance
        var spindleMod = 0.65 + 0.35 * Math.sin(t * 2.1);

        var val =
            deltaW * (0.65 * Math.sin(t * 9.5 + 0.4 * Math.sin(t * 1.7)) + 0.35 * Math.sin(t * 15.2 + 1.1)) +
            thetaW * Math.sin(t * 33.0 + 0.7 * Math.cos(t * 2.9)) +
            alphaW * spindleMod * Math.sin(t * 62.0 + 0.5 * Math.sin(t * 5.0)) +
            betaW  * (0.6 * Math.sin(t * 118.0 + Math.random() * 0.4) + 0.4 * Math.sin(t * 156.0));

        // Burst suppression flat intervals alternating with bursts
        if (sr >= 95 || idx <= 3) {
            val = (Math.random() - 0.5) * 0.03;
        } else if (sr >= 5) {
            var bsCycle = (t * 0.32) % 1.0;
            var suppFrac = Math.min(0.95, sr / 100.0);
            if (bsCycle < suppFrac) {
                // Isoelectric suppressed segment
                val = (Math.random() - 0.5) * 0.035;
            } else {
                // High-amplitude slow burst envelope
                var burstEnv = Math.sin(Math.PI * (bsCycle - suppFrac) / Math.max(0.05, 1.0 - suppFrac));
                val = val * (0.5 + 0.9 * burstEnv);
            }
        }

        // EMG muscle contamination (35-65Hz ragged noise)
        if (emg > 0.05 && sr < 92) {
            val += emg * 0.42 * (Math.random() - 0.5) * 2.0;
        }

        // Electrocautery RF artifact
        if (cautery) {
            val += (Math.random() - 0.5) * 1.8;
        }

        val = Math.max(-1.0, Math.min(1.0, val));
        var eegBuf = neuro.eegWaveSamples;
        if (eegBuf.length < 140) {
            eegBuf.push(val);
        } else {
            for (var ek = 0; ek < 139; ek++) {
                eegBuf[ek] = eegBuf[ek + 1];
            }
            eegBuf[139] = val;
        }
    }
}

function RenderEegCanvas() {
    if (!SimState || !SimState.neuro) return;
    var neuro = SimState.neuro;
    if (!neuro.electrodesPlaced) return;

    var txtIdx = document.getElementById("txtEegIdx");
    var txtSr = document.getElementById("txtEegSr");
    var txtArt = document.getElementById("txtEegArt");
    var idxVal = Math.round(Math.max(0, Math.min(99, neuro.eegIndex || 0)));
    var srVal = Math.round(Math.max(0, Math.min(100, neuro.burstSuppressionPct || 0)));

    if (txtIdx) {
        var idxStr = (idxVal < 10 ? "0" : "") + String(idxVal);
        if (txtIdx.textContent !== idxStr) txtIdx.textContent = idxStr;
        var idxColor = (idxVal >= 40 && idxVal <= 60) ? "#62cf72" : ((idxVal > 65 || idxVal < 25) ? "#e6b83e" : "#8fd4f2");
        if (txtIdx.style.color !== idxColor) txtIdx.style.color = idxColor;
    }
    if (txtSr) {
        var srStr = "SR " + srVal + "%";
        if (txtSr.textContent !== srStr) txtSr.textContent = srStr;
        var srColor = (srVal >= 10) ? "#e6b83e" : "#868d98";
        if (txtSr.style.color !== srColor) txtSr.style.color = srColor;
    }
    if (txtArt) {
        var artStr = neuro.cauteryArtifact ? "CAUT" : (neuro.emgArtifact > 0.18 ? "EMG" : (neuro.ketamineOffset > 4.0 ? "BETA" : ""));
        if (txtArt.textContent !== artStr) txtArt.textContent = artStr;
    }

    var canvas = document.getElementById("canvasEeg");
    if (!canvas) return;
    var w = canvas.clientWidth || 152;
    var h = canvas.clientHeight || 50;
    var ctx = EnsureHiDpiCanvas(canvas, w, h);
    if (!ctx) return;

    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, w, h);

    // Zero baseline & +/- 50uV reference rules (pixel snapped)
    var snapY = function (y) { return Math.round(y) + 0.5; };
    ctx.strokeStyle = "#16202c";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, snapY(h * 0.5)); ctx.lineTo(w, snapY(h * 0.5));
    ctx.moveTo(0, snapY(h * 0.22)); ctx.lineTo(w, snapY(h * 0.22));
    ctx.moveTo(0, snapY(h * 0.78)); ctx.lineTo(w, snapY(h * 0.78));
    ctx.stroke();

    var samples = neuro.eegWaveSamples || [];
    if (samples.length < 2) return;

    ctx.strokeStyle = neuro.cauteryArtifact ? "#e6b83e" : ((srVal >= 92 || idxVal <= 3) ? "#646a73" : "#62cf72");
    ctx.lineWidth = 1.2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    var maxN = 140;
    var xStep = w / (maxN - 1);
    var startOffset = Math.max(0, maxN - samples.length);
    for (var i = 0; i < samples.length; i++) {
        var x = (startOffset + i) * xStep;
        var y = (h * 0.5) - samples[i] * (h * 0.42);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    }
    ctx.stroke();
}
