"use strict";

var SynthRafId = null;
var SynthLastTime = 0;
var SynthHemoAccum = 0;
var SynthRespAccum = 0;
var SynthGeometryReady = false;
var SynthAudioCtx = null;
var SynthFallbackState = null;

// ============================================================================
// 1. SIMSTATE WAVEFORM SYNTH STATE
// ============================================================================

function CreateDefaultSynthState() {
    return {
        beatPhase: 0,
        beatTriggeredR: false,
        beatTriggeredPulse: false,
        afibScale: 1.0,
        vfibTime: 0,
        beatIsPvc: false,
        nextBeatPvc: false,
        beatPulseScale: 1.0,
        wasPrevPvc: false,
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
        lastRenderTime: 0
    };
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

// ============================================================================
// 2. MONITOR GEOMETRY & MACHINE UI SYNC
// ============================================================================

function ApplyMonitorChannelGeometry() {
    EcgIIBaseline = 35; EcgIILimit1 = 6;   EcgIILimit2 = 48;
    EcgV5Baseline = 82; EcgV5Limit1 = 52;  EcgV5Limit2 = 96;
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
    if (txtVap && typeof UserVapStr === "string") {
        if (txtVap.innerHTML !== UserVapStr) { txtVap.innerHTML = UserVapStr; }
    }

    var lblApl = document.getElementById("lblAplBadge");
    var txtApl = document.getElementById("txtAplVal");
    if (lblApl && txtApl && typeof UserBagApl === "number") {
        var aplStr = String(UserBagApl);
        if (txtApl.innerHTML !== aplStr) { txtApl.innerHTML = aplStr; }
        var aplCls = (typeof UserBreathModeStr === "string" && UserBreathModeStr === "bagControl")
            ? (UserBagApl >= 40 ? "apl-high" : "apl-bag")
            : "apl-idle";
        if (lblApl.className !== aplCls) { lblApl.className = aplCls; }
    }
}

function GetRhythmDescription(rhythm) {
    switch (rhythm) {
        case "Afib6": return "Atrial fibrillation";
        case "Asystole1": return "Asystole";
        case "Vfib2": return "Ventricular fibrillation";
        case "Vtach3": return "Ventricular tachycardia";
        case "Bigeminy":
        case "Sinus3": return "Sinus rhythm with ventricular bigeminy";
        case "Trigeminy": return "Sinus rhythm with ventricular trigeminy";
        case "PVC":
        case "Sinus2": return "Sinus rhythm with frequent PVCs";
        case "St1":
        case "St2":
        case "St3": return "Sinus rhythm with ST changes";
        default: return "Normal sinus rhythm";
    }
}

function SetNextHemoWave() {
    var desc = GetRhythmDescription(CurrentState ? CurrentState.rhythm : "Sinus1");
    CurrentHemoWave = { RhythmDescription: desc };
    NextHemoWave = CurrentHemoWave;
}

function SetNextRespWave() {
    CurrentRespWave = { RespDescription: PrpRespWaveStr || "nl" };
    NextRespWave = CurrentRespWave;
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

    HemoSweepPosition = 0;
    RespSweepPosition = 0;
    HemoX1 = HemoX0;
    HemoX2 = HemoX0;
    RespX1 = HemoX0;
    RespX2 = HemoX0;
    EcgIIY1 = EcgIIBaseline;
    EcgIIY2 = EcgIIBaseline;
    EcgV5Y1 = EcgV5Baseline;
    EcgV5Y2 = EcgV5Baseline;
    P1Y1 = P1Baseline;
    P1Y2 = P1Baseline;
    SpO2Y1 = SpO2Baseline;
    SpO2Y2 = SpO2Baseline;
    CO2Y1 = CO2Baseline;
    CO2Y2 = CO2Baseline;
    APY1 = APBaseline - 2;
    APY2 = APBaseline - 2;

    if (typeof HemoContext !== "undefined" && HemoContext) {
        HemoContext.clearRect(0, 0, 320, 352);
    }
    if (typeof RespContext !== "undefined" && RespContext) {
        RespContext.clearRect(0, 0, 320, 74);
    }
    SyncAnesthesiaMachineUI();
}

// ============================================================================
// 3. PULSE OXIMETRY WEB AUDIO & RAF LOOP
// ============================================================================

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
        SynthAudioCtx.resume();
    }
}

function PlayPulseBeep(spo2, volScale) {
    if (!UserSoundFlag || !SynthAudioCtx || SynthAudioCtx.state !== "running") return;
    if (CurrentState && CurrentState.spSignal === 0) return;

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
        var dt = Math.min(0.1, (now - SynthLastTime) / 1000);
        SynthLastTime = now;

        SyncAnesthesiaMachineUI();
        if (!UserCaseRunning || !CurrentState) return;

        if (CO2Baseline !== 338 || EcgIIBaseline !== 35 || P1Baseline !== 166) {
            ApplyMonitorChannelGeometry();
        }

        SynthHemoAccum += dt * 100;
        var hemoSteps = Math.floor(SynthHemoAccum);
        if (hemoSteps > 0) {
            SynthHemoAccum -= hemoSteps;
            StepHemoSynth(hemoSteps, 0.01);
        }

        SynthRespAccum += dt * 25;
        var respSteps = Math.floor(SynthRespAccum);
        if (respSteps > 0) {
            SynthRespAccum -= respSteps;
            StepRespSynth(respSteps, 0.04);
            if (typeof RenderAirwayAndBellows === "function") {
                RenderAirwayAndBellows(now);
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

// ============================================================================
// 4. PROCEDURAL WAVEFORM SYNTHESIS (ECG / ABP / PAP / CVP / SpO2 / CAPNO / PAW)
// ============================================================================

function gauss(x, mu, sigma) {
    var d = (x - mu) / sigma;
    return Math.exp(-0.5 * d * d);
}

function SynthEcgSample(phase, rhythm, stOffset, lead, sampleTime) {
    if (rhythm === "Asystole1") {
        return 0.4 * Math.sin(phase * 6.283);
    }
    if (rhythm === "Vfib2") {
        var t = (typeof sampleTime === "number") ? sampleTime : (performance.now() * 0.001);
        return -7.0 * (
            0.55 * Math.sin(t * 23.0 + phase * 6.283) +
            0.35 * Math.sin(t * 37.0 + 1.2) +
            0.25 * Math.sin(t * 53.0 + 2.5)
        );
    }
    if (rhythm === "Vtach3") {
        return -18.0 * gauss(phase, 0.22, 0.065) + 9.0 * gauss(phase, 0.34, 0.06);
    }

    var pot = (typeof PrpPotassium === "number" && PrpPotassium > 0) ? PrpPotassium : 4.2;
    var caLoad = (typeof PrpCalciumLoad === "number") ? PrpCalciumLoad : 0;
    var temp = (typeof PrpTemperature === "number" && PrpTemperature > 20) ? PrpTemperature : 36.9;

    var kExcess = Math.max(0, pot - 5.3);
    var effectiveK = Math.max(0, kExcess - caLoad * 1.2);
    var kLow = Math.max(0, 3.4 - pot);
    var hypoT = Math.max(0, 35.2 - temp);

    var pAmpScale = Math.max(0.15, 1.0 - Math.max(0, effectiveK - 1.0) * 0.5);
    var qrsWidthScale = 1.0 + Math.min(0.85, Math.max(0, effectiveK - 1.1) * 0.45) + Math.min(0.35, hypoT * 0.12);
    var tAmpScale = 1.0 + Math.min(1.8, effectiveK * 0.65) - Math.min(0.65, kLow * 0.55);
    var tWidthScale = Math.max(0.55, 1.0 - effectiveK * 0.18);
    var tCenter = 0.39 - Math.min(0.055, caLoad * 0.018);

    var isV5 = (lead === "V5");
    var pWave = (rhythm === "Afib6")
        ? -0.6 * Math.sin(phase * 44.0)
        : pAmpScale * (isV5 ? -1.6 : -3.2) * gauss(phase, 0.08, 0.024);

    var qPhase = 0.175 + (phase - 0.175) / qrsWidthScale;
    var qWave = (isV5 ? 1.8 : 1.2) * gauss(qPhase, 0.145, 0.008);
    var rWave = (isV5 ? -23.5 : -19.5) * gauss(qPhase, 0.175, 0.0105);
    var sWave = (isV5 ? 1.2 : 4.2) * gauss(qPhase, 0.205, 0.011);

    var osbornWave = (hypoT > 0.1)
        ? -Math.min(5.0, hypoT * 1.6) * gauss(phase, 0.228, 0.012)
        : 0;

    var stShift = -stOffset * 2.5 * gauss(phase, 0.27, 0.055);
    var tSigma = ((phase < tCenter) ? 0.052 : 0.036) * tWidthScale;
    var tWave = tAmpScale * (isV5 ? -4.2 : -4.6) * gauss(phase, tCenter, tSigma);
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
        return -1.5 * (1.0 - phase / 0.22);
    }
    if (phase < 0.36) {
        var u = (phase - 0.22) / 0.14;
        return -28.0 * Math.pow(Math.sin(u * Math.PI * 0.5), 1.2);
    }
    var r = (phase - 0.36) / 0.64;
    var dicrotic = -3.5 * gauss(phase, 0.55, 0.045);
    return (-28.0 * Math.exp(-3.6 * r)) + dicrotic;
}

function SynthPvcEcgSample(phase, lead) {
    var isV5 = (lead === "V5");
    if (isV5) {
        var qs = 15.0 * gauss(phase, 0.19, 0.026) - 6.0 * gauss(phase, 0.15, 0.014);
        var tDisc = -5.5 * gauss(phase, 0.36, 0.060);
        return qs + tDisc;
    } else {
        var rWide = -21.0 * gauss(phase, 0.19, 0.026) + 8.0 * gauss(phase, 0.25, 0.018);
        var tDisc2 = 5.5 * gauss(phase, 0.36, 0.060);
        return rWide + tDisc2;
    }
}

function DecideNextBeatPvc(rhythm, st) {
    if (rhythm === "Asystole1" || rhythm === "Vfib2" || rhythm === "Vtach3" || rhythm === "Afib6") return false;
    if (st.beatIsPvc) return false;
    if (rhythm === "Bigeminy" || rhythm === "Sinus3") return true;
    if (rhythm === "Trigeminy") return (st.beatCount % 2 === 1);
    if (rhythm === "PVC" || rhythm === "Sinus2") return Math.random() < 0.38;
    var risk = (typeof PddEctopyRisk === "number") ? PddEctopyRisk : 0;
    return risk > 0.08 && Math.random() < Math.min(0.55, risk * 0.65);
}

function SyncP1HeaderStyle() {
    if (UserMonitorDisplayStr === "nbp") {
        $("txtP1").innerHTML = "NBP";
        $("divP1single").hide(); $("divP1sdm").show();
        $("btnGo").show(); $("selNbpInterval").show(); $("txtMin").show();
        $("txtP1").style.color = "#EA68D8"; $("txtS-D").style.color = "#EA68D8"; $("txtM").style.color = "#EA68D8";
    } else if (UserMonitorDisplayStr === "abp") {
        $("txtP1").innerHTML = "ABP";
        $("divP1single").hide(); $("divP1sdm").show();
        $("btnGo").hide(); $("selNbpInterval").hide(); $("txtMin").hide();
        $("txtP1").style.color = "#FF3333"; $("txtS-D").style.color = "#FF3333"; $("txtM").style.color = "#FF3333";
    } else if (UserMonitorDisplayStr === "cvp") {
        $("txtP1").innerHTML = "CVP";
        $("divP1sdm").hide(); $("divP1single").show();
        $("btnGo").hide(); $("selNbpInterval").hide(); $("txtMin").hide();
        $("txtP1").style.color = "#44CCFF"; $("txtP1single").style.color = "#44CCFF";
    } else if (UserMonitorDisplayStr === "pap") {
        $("txtP1").innerHTML = "PAP";
        $("divP1single").hide(); $("divP1sdm").show();
        $("btnGo").hide(); $("selNbpInterval").hide(); $("txtMin").hide();
        $("txtP1").style.color = "#FFE600"; $("txtS-D").style.color = "#FFE600"; $("txtM").style.color = "#FFE600";
    } else if (UserMonitorDisplayStr === "pawp") {
        $("txtP1").innerHTML = "PAWP";
        $("divP1sdm").hide(); $("divP1single").show();
        $("btnGo").hide(); $("selNbpInterval").hide(); $("txtMin").hide();
        $("txtP1").style.color = "#44CCFF"; $("txtP1single").style.color = "#44CCFF";
    } else if (UserMonitorDisplayStr === "co") {
        $("txtP1").innerHTML = "Cardiac Output";
        $("divP1sdm").hide(); $("divP1single").show();
        $("btnGo").hide(); $("selNbpInterval").hide(); $("txtMin").hide();
        $("txtP1").style.color = "#FF9900"; $("txtP1single").style.color = "#FF9900";
    }
}

function StepHemoSynth(steps, dtPerStep) {
    var st = EnsureSynthState();
    var rawRhythm = CurrentState.rhythm;
    var hr = (rawRhythm === "Vtach3") ? Math.max(PddHr, 140) : PddHr;
    var isArrest = (rawRhythm === "Asystole1" || rawRhythm === "Vfib2" || hr < 11);
    var rhythm = (hr < 11 && rawRhythm !== "Vfib2") ? "Asystole1" : rawRhythm;

    var pulsePressure = Math.max(0, PddAbpS - PddAbpD);
    var scaleAbp = (isArrest || pulsePressure <= 0) ? 0 : Math.min(1.25, Math.max(0.04, pulsePressure / 55));
    var plethPerfScale = (isArrest || pulsePressure <= 0 || PddCo <= 0)
        ? 0
        : Math.min(1.0, Math.max(0.05, Math.min(pulsePressure / 35, PddCo / 3.5)));
    var scalePap = (isArrest || (PddPapS - PddPapD) <= 0) ? 0 : Math.max(0.2, (PddPapS - PddPapD) / 10);
    var scaleCo = 6 / Math.max(0.5, PddCo);

    var respAmpMod = 1.0;
    if (PrpMonRr > 0 && PrpMonTv > 0) {
        var phaseShift = (UserBreathModeStr === "spontaneous") ? 0 : Math.PI;
        respAmpMod = 1.0 - 0.06 * Math.sin(st.respPhase * 2 * Math.PI + phaseShift);
    }

    var modeChanged = (UserMonitorDisplayStr !== MonLastDisplayMode);
    if (modeChanged) {
        MonLastDisplayMode = UserMonitorDisplayStr;
        SyncP1HeaderStyle();
    }

    var shouldUpdateNums = modeChanged || isArrest || (UserMonitorDisplayStr === "co");

    for (var i = 0; i < steps; i++) {
        st.vfibTime = (st.vfibTime || 0) + dtPerStep;

        if (!isArrest) {
            var freq = (hr / 60.0) * (rhythm === "Afib6" ? st.afibScale : 1.0);
            var pace = st.beatIsPvc ? (1.0 / 1.38) : 1.0;
            st.beatPhase += dtPerStep * freq * pace;

            if (st.nextBeatPvc && st.beatPhase >= 0.62) {
                st.beatPhase = 0.12;
                st.beatIsPvc = true;
                st.nextBeatPvc = false;
                st.beatPulseScale = 0.48;
                st.beatTriggeredR = false;
                st.beatTriggeredPulse = false;
                st.beatCount++;
            } else if (st.beatPhase >= 1.0) {
                st.beatPhase -= 1.0;
                st.wasPrevPvc = st.beatIsPvc;
                st.beatIsPvc = false;
                st.beatPulseScale = st.wasPrevPvc ? 1.15 : 1.0;
                st.beatTriggeredR = false;
                st.beatTriggeredPulse = false;
                st.beatCount++;
                if (rhythm === "Afib6") {
                    st.afibScale = 0.72 + Math.random() * 0.65;
                }
                st.nextBeatPvc = DecideNextBeatPvc(rhythm, st);
            }
        } else {
            st.beatIsPvc = false;
            st.nextBeatPvc = false;
            st.beatPulseScale = 1.0;
            st.beatPhase = (st.beatPhase + dtPerStep * 0.5) % 1.0;
            if ($("txtHr").innerHTML !== "0") {
                $("txtHr").innerHTML = "0";
                if (typeof UpdateAlarms === "function") { UpdateAlarms(true); }
            }
        }

        if (!isArrest && !st.beatTriggeredR && st.beatPhase >= 0.175) {
            st.beatTriggeredR = true;
            $("txtHr").innerHTML = hr.toFixed(0);
            if (typeof UpdateAlarms === "function") { UpdateAlarms(true); }
            if (UserSoundFlag) {
                PlayPulseBeep(PrpSpO2, st.beatIsPvc ? 0.42 : 1.0);
            }
        }

        if (!isArrest && !st.beatTriggeredPulse && st.beatPhase >= 0.32) {
            st.beatTriggeredPulse = true;
            shouldUpdateNums = true;
        }

        HemoSweepPosition++;
        if (HemoSweepPosition > SweepWidth) {
            HemoSweepPosition = 1;
            CoCurrentPoint = 0;
            HemoContext.clearRect(HemoX0 - 2, 1, 4, 266);
        }

        HemoX1 = HemoX0 + HemoSweepPosition - 1;
        HemoX2 = HemoX0 + HemoSweepPosition;
        EcgIIY1 = EcgIIY2;
        EcgV5Y1 = EcgV5Y2;

        var zHt = 0;
        if (HemoZapCount > 0) {
            HemoCprCount = 0;
            if (HemoZapCount >= 101 && HemoZapCount < 150) zHt = -30;
            else if (HemoZapCount >= 150 && HemoZapCount < 241) zHt = -(ZapHt[HemoZapCount - 149] || 0);
            HemoZapCount += 1;
            if (HemoZapCount >= 241) { zHt = 0; HemoZapCount = 0; }
        }

        var cHt = 0;
        if (HemoCprCount > 0) {
            cHt = -(CprHt[(HemoCprCount - 1) % 60] || 0);
            HemoCprCount += 1;
            if (HemoCprCount >= 240) HemoCprCount = 1;
        }

        if (HemoZapCount > 100) {
            EcgIIY2 = EcgIIBaseline + zHt;
            EcgV5Y2 = EcgV5Baseline + zHt;
        } else {
            var ecgII = st.beatIsPvc
                ? SynthPvcEcgSample(st.beatPhase, "II")
                : SynthEcgSample(st.beatPhase, rhythm, CurrentState.stSegII, "II", st.vfibTime);
            var ecgV5 = st.beatIsPvc
                ? SynthPvcEcgSample(st.beatPhase, "V5")
                : SynthEcgSample(st.beatPhase, rhythm, CurrentState.stSegV5, "V5", st.vfibTime);
            EcgIIY2 = EcgIIBaseline + ecgII + cHt + zHt;
            EcgV5Y2 = EcgV5Baseline + ecgV5 + cHt + zHt;
        }

        SpO2Y1 = SpO2Y2;
        var effSpSignal = UserDoingCprFlag ? Math.max(1, CurrentState.spSignal) : (isArrest ? 0 : CurrentState.spSignal);
        var plethWave = isArrest ? 0 : (SynthSpo2Sample(st.beatPhase, rhythm) * respAmpMod * st.beatPulseScale * plethPerfScale);
        var targetSpO2Y = SpO2Baseline + effSpSignal * 0.33 * (plethWave + cHt);
        SpO2Y2 = SpO2Y1 + 0.45 * (targetSpO2Y - SpO2Y1);

        var tmpP1Flag = false;
        if (UserMonitorDisplayStr === "nbp") {
            P1Y1 = P1Y2;
            P1Y2 = P1Baseline;
        } else if (UserMonitorDisplayStr === "abp") {
            tmpP1Flag = true;
            P1Y1 = P1Y2;
            P1Y2 = P1Baseline + scaleAbp * (SynthAbpSample(st.beatPhase, rhythm) * respAmpMod * st.beatPulseScale) + cHt;
        } else if (UserMonitorDisplayStr === "cvp") {
            tmpP1Flag = true;
            P1Y1 = P1Y2;
            P1Y2 = P1Baseline + (SynthCvpSample(st.beatPhase, rhythm) + cHt);
        } else if (UserMonitorDisplayStr === "pap") {
            tmpP1Flag = true;
            P1Y1 = P1Y2;
            P1Y2 = P1Baseline + scalePap * (SynthPapSample(st.beatPhase, rhythm) * respAmpMod * st.beatPulseScale) + 0.5 * cHt;
        } else if (UserMonitorDisplayStr === "pawp") {
            tmpP1Flag = true;
            P1Y1 = P1Y2;
            P1Y2 = P1Baseline + (SynthCvpSample(st.beatPhase, rhythm) + cHt);
        } else if (UserMonitorDisplayStr === "co") {
            if (CoCurrentPoint > -1) {
                tmpP1Flag = true;
                CoCurrentPoint++;
                P1Y1 = P1Y2;
                P1Y2 = (P1Baseline + 10) + scaleCo * (CoHt[CoCurrentPoint - 1] || 0);
                if (CoCurrentPoint > 340) CoCurrentPoint = 1;
            }
        }

        P1Y2 = P1Y1 + 0.45 * (P1Y2 - P1Y1);

        EcgIIY2 = Math.max(EcgIILimit1, Math.min(EcgIILimit2, EcgIIY2));
        EcgV5Y2 = Math.max(EcgV5Limit1, Math.min(EcgV5Limit2, EcgV5Y2));
        P1Y2 = Math.max(P1Limit1, Math.min(P1Limit2, P1Y2));
        SpO2Y2 = Math.max(SpO2Limit1, Math.min(SpO2Limit2, SpO2Y2));

        HemoContext.strokeStyle = "#28E828";
        HemoContext.clearRect(HemoX1, 1, 3, 266);
        HemoContext.beginPath();
        HemoContext.moveTo(HemoX1, EcgIIY1);
        HemoContext.lineTo(HemoX2, EcgIIY2);
        HemoContext.stroke();

        HemoContext.beginPath();
        HemoContext.moveTo(HemoX1, EcgV5Y1);
        HemoContext.lineTo(HemoX2, EcgV5Y2);
        HemoContext.stroke();

        if (tmpP1Flag) {
            if (UserMonitorDisplayStr === "abp") HemoContext.strokeStyle = "#FF3333";
            else if (UserMonitorDisplayStr === "pap") HemoContext.strokeStyle = "#FFE600";
            else if (UserMonitorDisplayStr === "co") HemoContext.strokeStyle = "#FF9900";
            else HemoContext.strokeStyle = "#44CCFF";
            HemoContext.beginPath();
            HemoContext.moveTo(HemoX1, P1Y1);
            HemoContext.lineTo(HemoX2, P1Y2);
            HemoContext.stroke();
        }

        HemoContext.strokeStyle = "#FFFFFF";
        HemoContext.beginPath();
        HemoContext.moveTo(HemoX1, SpO2Y1);
        HemoContext.lineTo(HemoX2, SpO2Y2);
        HemoContext.stroke();
    }

    if (shouldUpdateNums) {
        if (UserMonitorDisplayStr === "abp") {
            $("txtS-D").innerHTML = PddAbpS.toFixed(0) + "/" + PddAbpD.toFixed(0);
            $("txtM").innerHTML = PddAbpM.toFixed(0);
        } else if (UserMonitorDisplayStr === "cvp") {
            $("txtP1single").innerHTML = PddCvp.toFixed(0);
        } else if (UserMonitorDisplayStr === "pap") {
            $("txtS-D").innerHTML = PddPapS.toFixed(0) + "/" + PddPapD.toFixed(0);
            $("txtM").innerHTML = PddPapM.toFixed(0);
        } else if (UserMonitorDisplayStr === "pawp") {
            $("txtP1single").innerHTML = PddPapW.toFixed(0);
        } else if (UserMonitorDisplayStr === "co") {
            $("txtP1single").innerHTML = PddCo.toFixed(1);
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

function SynthCo2Sample(phase, waveStr, spontEffort, mode, breathIdx) {
    var expStart = GetRespInspEndPhase(mode);
    if (phase < expStart) return 0;

    if (mode === "spontaneous") {
        if (waveStr === "hump") {
            return -18.0 * gauss(phase, 0.58, 0.12);
        }
        var riseEnd = expStart + 0.11;
        if (phase < riseEnd) {
            var su = (phase - expStart) / 0.11;
            var ss = 0.5 - 0.5 * Math.cos(Math.PI * su);
            return (waveStr === "slant") ? (-18.0 * ss) : (-29.5 * ss);
        }
        if (phase < 0.96) {
            var sp = (phase - riseEnd) / (0.96 - riseEnd);
            return (waveStr === "slant")
                ? (-18.0 - 14.5 * Math.sin(sp * Math.PI * 0.5))
                : (-29.5 - 3.0 * Math.sin(sp * Math.PI * 0.5));
        }
        var sd = (phase - 0.96) / 0.04;
        var sFall = 0.5 + 0.5 * Math.cos(Math.PI * sd);
        return -32.5 * sFall;
    }

    if (waveStr === "hump") {
        return -18.0 * gauss(phase, 0.62, 0.14);
    }
    var val;
    var mechRiseEnd = expStart + 0.09;
    if (phase < mechRiseEnd) {
        var u = (phase - expStart) / 0.09;
        var s = u * u * (3 - 2 * u);
        val = (waveStr === "slant") ? (-17.0 * s) : (-29.0 * s);
    } else if (phase < 0.96) {
        var p = (phase - mechRiseEnd) / (0.96 - mechRiseEnd);
        val = (waveStr === "slant") ? (-17.0 - 16.0 * p) : (-29.0 - 3.5 * p);

        var isMandatoryMode = (mode === "bagControl") || (mode === "ventilator" && (typeof UserVentSubMode !== "string" || UserVentSubMode !== "PSV"));
        if (isMandatoryMode && spontEffort > 0.08) {
            var cleftPos = 0.67 + 0.04 * Math.sin((breathIdx || 0) * 1.7);
            var cleftDepth = Math.min(0.78, spontEffort * 0.72) * Math.abs(val);
            val += cleftDepth * gauss(phase, cleftPos, 0.028);
        }
    } else {
        var d = (phase - 0.96) / 0.04;
        var endVal = (waveStr === "slant") ? -33.0 : -32.5;
        val = endVal * Math.pow(Math.max(0, 1.0 - d), 1.3);
    }
    return val;
}

function SynthPawSample(phase, mode, pip, peep, spontEffort, breathIdx) {
    var tiEnd = GetRespInspEndPhase(mode);
    if (mode === "spontaneous") {
        var amp = 0.35 + 0.65 * Math.min(1.0, spontEffort || 0);
        if (phase < tiEnd) return peep - (2.6 * amp) * Math.sin(Math.PI * phase / tiEnd);
        if (phase < 0.96) {
            var expU = (phase - tiEnd) / (0.96 - tiEnd);
            return peep + (1.6 * amp) * Math.sin(Math.PI * Math.pow(expU, 0.75));
        }
        return peep;
    }

    var delta = Math.max(2, pip - peep);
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

function StepRespSynth(steps, dtPerStep) {
    var st = EnsureSynthState();
    var respSt = (typeof SimState !== "undefined" && SimState) ? SimState.resp : null;
    var dispEtCO2 = (respSt && typeof respSt.pendingEtCO2 === "number" && respSt.pendingEtCO2 > 0) ? respSt.pendingEtCO2 : PrpEtCO2;
    var scaleCO2 = Math.min(1.45, Math.max(0, (Number(dispEtCO2) || 0) / 48.0));
    var spontEffort = (typeof PrpSpontEffort === "number") ? PrpSpontEffort : 0;
    var isPausedHold = (typeof UserVentPausedSec === "number" && UserVentPausedSec > 0);
    var hasCircuit = UserConnectedFlag && (UserAirwayStr !== "none");

    if (typeof UserManualBreathPending !== "undefined" && UserManualBreathPending) {
        UserManualBreathPending = false;
        if (!isPausedHold && hasCircuit) {
            st.respPhase = 0.01;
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

    var liveRr = (respSt && typeof respSt.pendingMonRr === "number") ? respSt.pendingMonRr : PrpMonRr;
    var liveTv = (respSt && typeof respSt.pendingMonTv === "number") ? respSt.pendingMonTv : PrpMonTv;
    var livePip = (respSt && typeof respSt.pendingMonPip === "number") ? respSt.pendingMonPip : PrpMonPip;
    var livePeep = (respSt && typeof respSt.pendingMonPeep === "number") ? respSt.pendingMonPeep : PrpMonPeep;

    if (liveRr > 0 && liveTv > 0) {
        st.lastRespRr = liveRr;
    }

    var finishingBreath = (!isPausedHold && hasCircuit && st.respPhase > 0.02 && st.respPhase < 0.98 && st.lastRespRr > 0);
    var isBreathing = !isPausedHold && hasCircuit && ((liveRr > 0 && liveTv > 0) || st.manualBreathActive || finishingBreath);
    var effRr = (liveRr > 0 && liveTv > 0) ? liveRr : (st.lastRespRr || 12);
    var freq = isBreathing ? (Math.max(2, effRr) / 60.0) : 0;
    var cycleSec = (freq > 0) ? (1.0 / freq) : 5.0;
    var refNormalTv = Math.max(30, 7.0 * ((typeof CurrentCase !== "undefined" && CurrentCase && CurrentCase.leanBodyMass) ? CurrentCase.leanBodyMass : 70));
    var tvWidthScale = (liveTv > 0) ? Math.max(0.45, Math.min(1.0, liveTv / refNormalTv)) : 1.0;
    var maxActiveSec = ((UserBreathModeStr === "spontaneous") ? 4.2 : 4.8) * tvWidthScale;
    var activeSec = Math.min(cycleSec, maxActiveSec);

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
                if (liveRr <= 0 || liveTv <= 0) {
                    isBreathing = false;
                    st.respPhase = 0;
                }
            }
        }

        RespSweepPosition++;
        if (RespSweepPosition > SweepWidth) {
            RespSweepPosition = 1;
            HemoContext.clearRect(HemoX0 - 2, 269, 4, 82);
            RespContext.clearRect(HemoX0 - 2, 0, 4, 73);
        }

        RespX1 = HemoX0 + RespSweepPosition - 1;
        RespX2 = HemoX0 + RespSweepPosition;
        CO2Y1 = CO2Y2;
        APY1 = APY2;

        var effPip = st.manualBreathActive ? Math.max(18, livePip || 18) : livePip;
        var pxPerCm = Math.min(1.6, 48 / Math.max(20, effPip));
        var pawBaseY = APBaseline - 2;
        var inspEnd = GetRespInspEndPhase(UserBreathModeStr);

        if (!hasCircuit) {
            st.respPhase = 0;
            st.wavePhase = 0;
            st.inActiveWave = false;
            st.isInsp = false;
            st.circuitMode = "disconnected";
            st.bellowsLevel = 1.0;
            st.bagInflation = 0.20;
            st.respTriggeredSpiro = false;
            st.respTriggeredEndExp = false;
            st.waveTriggeredSpiro = false;
            st.waveTriggeredEndExp = false;
            APY2 = pawBaseY;
            CO2Y2 = CO2Baseline;
        } else if (!isBreathing) {
            st.wavePhase = 0;
            st.inActiveWave = false;
            st.isInsp = false;
            st.circuitMode = isPausedHold ? "pause" : UserBreathModeStr;
            st.bellowsLevel = 1.0;
            st.bagInflation = (UserBreathModeStr === "bagControl") ? 0.65 : 0.45;
            CO2Y2 = CO2Baseline;
            APY2 = pawBaseY - pxPerCm * livePeep;
        } else {
            var localT = st.respPhase * cycleSec;
            var inActiveWave = (localT < activeSec);
            var wavePhase = inActiveWave ? (localT / activeSec) : 0;

            st.wavePhase = wavePhase;
            st.inActiveWave = inActiveWave;
            st.circuitMode = UserBreathModeStr;

            if (!inActiveWave) {
                st.waveTriggeredSpiro = false;
                st.waveTriggeredEndExp = false;
            } else {
                if (!st.waveTriggeredSpiro && wavePhase >= 0.35) {
                    st.waveTriggeredSpiro = true;
                    if (typeof LatchBreathSpiro === "function") LatchBreathSpiro();
                    if (typeof RefreshSpiroDisplay === "function") RefreshSpiroDisplay();
                }
                if (!st.waveTriggeredEndExp && wavePhase >= 0.96) {
                    st.waveTriggeredEndExp = true;
                    if (typeof LatchBreathAgm === "function") LatchBreathAgm();
                    if (typeof RefreshAgmDisplay === "function") RefreshAgmDisplay();
                    if (typeof RefreshSpiroDisplay === "function") RefreshSpiroDisplay();
                    if (typeof UpdateAlarms === "function") UpdateAlarms(true);
                }
            }

            var hasPerfusion = !(typeof CurrentState !== "undefined" && CurrentState && (CurrentState.rhythm === "Asystole1" || CurrentState.rhythm === "Vfib2"))
                && (typeof PddCo !== "number" || PddCo > 0.2);
            var effCo2Scale = (st.manualBreathActive && hasPerfusion)
                ? Math.max(scaleCO2, (PrpArtPco2 || 38) / 40.0)
                : scaleCO2;

            CO2Y2 = inActiveWave
                ? (CO2Baseline + effCo2Scale * SynthCo2Sample(wavePhase, PrpRespWaveStr, spontEffort, UserBreathModeStr, st.respBreathCount))
                : CO2Baseline;
            APY2 = inActiveWave
                ? (pawBaseY - pxPerCm * SynthPawSample(wavePhase, UserBreathModeStr, effPip, livePeep, spontEffort, st.respBreathCount))
                : (pawBaseY - pxPerCm * livePeep);

            var isInsp = inActiveWave && (wavePhase < inspEnd);
            st.isInsp = isInsp;
            if (inActiveWave) {
                var tvScale = Math.max(0.25, Math.min(1.0, (liveTv || 450) / Math.max(200, refNormalTv)));
                var inspProgress = isInsp ? (wavePhase / Math.max(0.05, inspEnd)) : Math.max(0, 1.0 - (wavePhase - inspEnd) / Math.max(0.1, 0.96 - inspEnd));
                // Ascending bellows drops during inspiration, rises during expiration
                st.bellowsLevel = Math.max(0.12, 1.0 - 0.78 * tvScale * inspProgress);
                // Reservoir bag collapses slightly during squeeze/inspiration, fills on expiration
                st.bagInflation = Math.max(0.25, Math.min(0.95, 0.78 - 0.42 * tvScale * inspProgress));
            } else {
                st.bellowsLevel = 1.0;
                st.bagInflation = 0.78;
            }
        }

        CO2Y2 = CO2Y1 + 0.50 * (CO2Y2 - CO2Y1);
        APY2 = APY1 + 0.50 * (APY2 - APY1);

        CO2Y2 = Math.max(CO2Limit1, Math.min(CO2Limit2, CO2Y2));
        APY2 = Math.max(APLimit1, Math.min(APLimit2, APY2));

        var clearW = Math.min(4, 320 - RespX1);
        if (clearW > 0) HemoContext.clearRect(RespX1, 269, clearW, 82);
        if (CO2Y2 < CO2Baseline) {
            HemoContext.fillStyle = "rgba(255, 230, 0, 0.78)";
            HemoContext.fillRect(RespX1, CO2Y2, 2, (CO2Baseline - CO2Y2) + 0.5);
        }
        HemoContext.strokeStyle = "#FFE600";
        HemoContext.beginPath();
        HemoContext.moveTo(RespX1, CO2Y1);
        HemoContext.lineTo(RespX2, CO2Y2);
        HemoContext.stroke();

        if (clearW > 0) RespContext.clearRect(RespX1, 0, clearW, 73);
        if (APY2 < pawBaseY) {
            RespContext.fillStyle = "rgba(124, 232, 255, 0.72)";
            RespContext.fillRect(RespX1, APY2, 2, (pawBaseY - APY2) + 0.5);
        }
        RespContext.strokeStyle = "#7CE8FF";
        RespContext.beginPath();
        RespContext.moveTo(RespX1, APY1);
        RespContext.lineTo(RespX2, APY2);
        RespContext.stroke();
    }
}
