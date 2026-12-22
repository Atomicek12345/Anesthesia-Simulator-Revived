"use strict";

var _dbgGateBound = false;
var _dbgClickTimes = [];
var _dbgExpandedCrisisId = "";
var _dbgUiRefs = { footer: null, status: null, clock: null, liveVals: null };

var DEBUG_PATIENT_PRESETS = [
    {
        key: "neonatal",
        label: "Neo 4 kg",
        title: "Debug Sandbox: Neonatal (4 kg)",
        patientCategory: "neonatal",
        leanBodyMass: 4,
        depthCords: 8,
        depthCarina: 10,
        depthTubeInitial: 9,
        volAnDsp: 12,
        coMin: 0.35,
        initialSat: 97,
        patient: {
            baseHr: 142, spRate: 142,
            baseAbpS: 68, baseAbpD: 40, baseAbpM: 49,
            spontRr: 36, spontTv: 28,
            cardiacOutput: 0.85, cvp: 4,
            papS: 26, papD: 12, papM: 17, papW: 6,
            hct: 44, basePot: 4.5, glucose: 82, temperature: 36.8,
            laryTubeSuccess: 1, lmaSuccessFlag: true, contPip: 16,
            sat20: 93, sat40: 97, sat100: 99
        }
    },
    {
        key: "pediatric",
        label: "Ped 18 kg",
        title: "Debug Sandbox: Pediatric (18 kg)",
        patientCategory: "pediatric",
        leanBodyMass: 18,
        depthCords: 12,
        depthCarina: 16,
        depthTubeInitial: 14,
        volAnDsp: 32,
        coMin: 0.8,
        initialSat: 98,
        patient: {
            baseHr: 104, spRate: 104,
            baseAbpS: 96, baseAbpD: 58, baseAbpM: 71,
            spontRr: 22, spontTv: 140,
            cardiacOutput: 2.6, cvp: 5,
            papS: 22, papD: 9, papM: 13, papW: 7,
            hct: 38, basePot: 4.2, glucose: 94, temperature: 36.9,
            laryTubeSuccess: 1, lmaSuccessFlag: true, contPip: 18,
            sat20: 94, sat40: 98, sat100: 100
        }
    },
    {
        key: "adult",
        label: "Adult 70 kg",
        title: "Debug Sandbox: Adult (70 kg)",
        patientCategory: "adult",
        leanBodyMass: 70,
        depthCords: 18,
        depthCarina: 25,
        depthTubeInitial: 22,
        volAnDsp: 80,
        coMin: 1.2,
        initialSat: 99,
        patient: {
            baseHr: 72, spRate: 72,
            baseAbpS: 120, baseAbpD: 76, baseAbpM: 91,
            spontRr: 14, spontTv: 500,
            cardiacOutput: 5.4, cvp: 6,
            papS: 24, papD: 10, papM: 15, papW: 8,
            hct: 42, basePot: 4.1, glucose: 98, temperature: 36.9,
            laryTubeSuccess: 1, lmaSuccessFlag: true, contPip: 20,
            sat20: 95, sat40: 99, sat100: 100
        }
    },
    {
        key: "elderly",
        label: "Elderly 62 kg",
        title: "Debug Sandbox: Elderly (62 kg)",
        patientCategory: "elderly",
        leanBodyMass: 62,
        depthCords: 18,
        depthCarina: 25,
        depthTubeInitial: 22,
        volAnDsp: 75,
        coMin: 1.1,
        initialSat: 96,
        patient: {
            baseHr: 66, spRate: 66,
            baseAbpS: 138, baseAbpD: 74, baseAbpM: 95,
            spontRr: 14, spontTv: 440,
            cardiacOutput: 4.2, cvp: 8,
            papS: 30, papD: 13, papM: 19, papW: 10,
            hct: 37, basePot: 4.4, glucose: 112, temperature: 36.5,
            laryTubeSuccess: 1, lmaSuccessFlag: true, contPip: 22,
            sat20: 92, sat40: 96, sat100: 99
        }
    }
];

var DEBUG_RHYTHMS = [
    "Sinus1", "Afib6", "SVT", "AIVR",
    "Bigeminy", "Trigeminy", "PVC", "Sinus2",
    "Sinus3", "St1", "St2", "St3",
    "Vtach3", "Vfib2", "Asystole1"
];

var DEBUG_SURG_PHASES = [
    "waitingForPrep", "prepping", "readyToMakeIncision",
    "makingIncision", "operating", "closing", "done"
];

/**
 * Ensures SimState.debug exists with safe defaults.
 * @return {object|null} Debug state object or null if SimState is unavailable.
 */
function EnsureDebugState() {
    if (typeof SimState === "undefined" || !SimState) return null;
    if (!SimState.debug) {
        SimState.debug = {
            unlocked: false,
            activeSubTab: "state",
            stateRoot: "SimState",
            stateFilter: "",
            stateExpanded: { "SimState": true, "CurrentState": true },
            liveRefresh: true,
            crisisFilter: "",
            crisisCat: "all",
            drugFilter: "",
            drugMode: "all",
            physioWriteMode: "target",
            activeIncidents: [],
            pinnedCe: {},
            lastActionMsg: ""
        };
    }
    var dbg = SimState.debug;
    if (!Array.isArray(dbg.activeIncidents)) dbg.activeIncidents = [];
    if (!dbg.pinnedCe || typeof dbg.pinnedCe !== "object") dbg.pinnedCe = {};
    if (!dbg.stateExpanded || typeof dbg.stateExpanded !== "object") dbg.stateExpanded = { "SimState": true, "CurrentState": true };
    return dbg;
}

/**
 * Updates the brief inline status message inside the debug overlay header.
 * @param {string} msg Short plain-text feedback string.
 */
function SetDebugStatusMsg(msg) {
    var dbg = EnsureDebugState();
    if (dbg) dbg.lastActionMsg = String(msg || "");
    if (_dbgUiRefs.status) {
        _dbgUiRefs.status.textContent = String(msg || "");
    }
}

/**
 * Safely formats a finite numeric value or returns a fallback string.
 * @param {number} val Numeric input.
 * @param {number} dec Decimal precision.
 * @return {string} Formatted text.
 */
function DebugFmtNum(val, dec) {
    if (typeof val !== "number" || !Number.isFinite(val)) return "--";
    return val.toFixed(dec !== undefined ? dec : 1);
}

/**
 * Unlocks the hidden debug suite in memory only and toggles its overlay.
 */
function UnlockAndToggleDebugSuite() {
    var dbg = EnsureDebugState();
    if (!dbg) return;
    dbg.unlocked = true;
    if (typeof ToggleOverlay === "function") {
        ToggleOverlay("debug");
    } else if (typeof OpenOverlay === "function") {
        OpenOverlay("debug");
    }
}

/**
 * Binds the non-obvious unlock listeners once (Ctrl+Shift+Alt+D and 5 rapid clicks on #txtCaseTitle).
 */
function InitDebugSuiteGate() {
    if (_dbgGateBound) return;
    _dbgGateBound = true;

    document.addEventListener("keydown", function (e) {
        var key = e.key ? String(e.key).toLowerCase() : "";
        var isD = (key === "d" || e.code === "KeyD");
        if (e.ctrlKey && e.shiftKey && e.altKey && !e.metaKey && isD) {
            e.preventDefault();
            e.stopPropagation();
            UnlockAndToggleDebugSuite();
        }
    });

    document.addEventListener("click", function (e) {
        var titleEl = (typeof $ === "function") ? $("txtCaseTitle") : document.getElementById("txtCaseTitle");
        if (!titleEl || (e.target !== titleEl && !titleEl.contains(e.target))) return;
        var now = Date.now();
        var recent = [];
        for (var i = 0; i < _dbgClickTimes.length; i++) {
            if (now - _dbgClickTimes[i] <= 1500) recent.push(_dbgClickTimes[i]);
        }
        recent.push(now);
        _dbgClickTimes = recent;
        if (_dbgClickTimes.length >= 5) {
            _dbgClickTimes = [];
            UnlockAndToggleDebugSuite();
        }
    });
}

/**
 * Finds the CaseData index for the Sandbox case if registered.
 * @return {number} Case index or 0 if not found.
 */
function DebugFindSandboxIndex() {
    if (typeof CaseData === "undefined" || !Array.isArray(CaseData)) return 0;
    for (var i = 1; i < CaseData.length; i++) {
        var c = CaseData[i];
        if (c && c.title && String(c.title).indexOf("Sandbox") !== -1) return i;
    }
    return 0;
}

/**
 * Launches or swaps directly into an age-scaled sandbox patient without using the Case Library.
 * @param {string} presetKey One of neonatal, pediatric, adult, elderly.
 */
function DebugLaunchPresetPatient(presetKey) {
    var preset = null;
    for (var i = 0; i < DEBUG_PATIENT_PRESETS.length; i++) {
        if (DEBUG_PATIENT_PRESETS[i].key === presetKey) {
            preset = DEBUG_PATIENT_PRESETS[i];
            break;
        }
    }
    if (!preset) return;

    var dbg = EnsureDebugState();
    if (dbg) dbg.unlocked = true;

    var sbIdx = DebugFindSandboxIndex();
    var baseDef = (sbIdx > 0 && CaseData[sbIdx]) ? CaseData[sbIdx] : {};
    var cloned = Object.assign({}, (typeof CaseDefault !== "undefined" ? CaseDefault : {}), baseDef, {
        title: preset.title,
        format: "modern",
        autoDebrief: false,
        patientCategory: preset.patientCategory,
        leanBodyMass: preset.leanBodyMass,
        depthCords: preset.depthCords,
        depthCarina: preset.depthCarina,
        depthTubeInitial: preset.depthTubeInitial,
        volAnDsp: preset.volAnDsp,
        coMin: preset.coMin,
        initialSat: preset.initialSat,
        durationPrep: 20,
        durationSurgery: 600,
        durationClosing: 60,
        possiblePoints: 1000,
        events: [],
        preopMsg: "DEBUG SANDBOX (" + preset.label + ")\nUnscripted test patient launched from the debug suite.",
        learningObj: "Debug session for testing physiology, pharmacology, crises, and alarms.",
        initialWhatNext: "Debug patient active: " + preset.label + ".",
        initialRecordMsg: "Debug patient ready (" + preset.label + ").",
        debriefMsg: "Debug session debrief for " + preset.label + ". Review the timeline, trends, and exports.",
        patient: Object.assign({}, preset.patient)
    });

    if (typeof MyTimeout !== "undefined" && MyTimeout) {
        clearTimeout(MyTimeout);
    }

    CurrentCaseIndex = sbIdx > 0 ? sbIdx : 1;
    CurrentCase = cloned;
    InitializeCaseParams();
    CaseTimeInSec = 0;
    UpdateOneSecCount = 0;
    var nowMs = new Date().getTime();
    LastOneSecUpdate = nowMs;
    LastTenSecUpdate = nowMs;
    CurrentStateIndex = 0;
    UserConnectedThisCaseFlag = false;
    if (typeof ResetWaveformSynth === "function") ResetWaveformSynth();
    SetCurrentState();
    NbpM = 0;
    UserCaseRunning = true;

    if (SimState && SimState.ui) {
        SimState.ui.orNotification = false;
        SimState.ui.activeTab = "airway";
        SimState.ui.activeOverlay = "debug";
    }
    if (typeof ClearOrTabBadge === "function") ClearOrTabBadge();
    if (typeof EnableSideMenu === "function") EnableSideMenu();
    if (typeof UpdateEhrHeader === "function") UpdateEhrHeader();
    if (typeof ShowAirwayAndVentTab === "function") ShowAirwayAndVentTab();

    var btnGo = $("btnGo");
    var selNbp = $("selNbpInterval");
    if (btnGo) { btnGo.disabled = false; btnGo.className = "clsButtonEnabled"; }
    if (selNbp) selNbp.disabled = false;
    if (typeof ResetA500GasMixer === "function") ResetA500GasMixer(false);
    UserNbpModeStr = "deflating";
    NbpM = -16;
    UserNbpInterval = selNbp ? (parseFloat(selNbp.value) || 2) : 2;
    NbpTimer = Math.round(UserNbpInterval * 60);
    if (typeof UpdateNumberDisplay === "function") UpdateNumberDisplay();
    if (typeof RefreshQuickDock === "function") RefreshQuickDock();
    if (typeof EnsureAudioCtx === "function") EnsureAudioCtx();
    if (typeof StartWaveformLoop === "function") StartWaveformLoop();
    MyTimeout = setTimeout(Update, TimeoutInterval);

    SetDebugStatusMsg("Launched " + preset.label);
    if (SimState && SimState.ui && SimState.ui.activeOverlay === "debug") {
        var layer = $("divOverlayLayer");
        if (layer) RenderDebugOverlay(layer);
    }
}

/**
 * Ensures a patient is active before running actions that require CurrentCase and CurrentState.
 * @return {boolean} True when a case is ready.
 */
function DebugEnsureActivePatient() {
    if (UserCaseRunning && CurrentCase && CurrentState) return true;
    DebugLaunchPresetPatient("adult");
    return Boolean(UserCaseRunning && CurrentCase && CurrentState);
}

/**
 * Applies any pinned drug effect-site concentrations during each simulation step.
 */
function ApplyDebugPinnedCe() {
    var dbg = EnsureDebugState();
    if (!dbg || !dbg.pinnedCe || typeof DrugInfo === "undefined" || !Array.isArray(DrugInfo.Drugs)) return;
    var keys = Object.keys(dbg.pinnedCe);
    for (var i = 0; i < keys.length; i++) {
        var name = keys[i];
        var target = Number(dbg.pinnedCe[name]);
        if (!Number.isFinite(target) || target < 0) continue;
        try {
            var idx = ConvertDrugKeyToIndex(name);
            var d = DrugInfo.Drugs[idx];
            if (d) {
                d.pkCe = target;
                d.pkC1 = Math.max(d.pkC1 || 0, target);
                d.effectSiteLevel = target;
            }
        } catch (e) {}
    }
}

/**
 * Finds a complication definition in ComplicationCatalog by id.
 * @param {string} id Complication identifier.
 * @return {object|null} Matching definition or null.
 */
function DebugFindComplicationDef(id) {
    if (typeof ComplicationCatalog === "undefined" || !Array.isArray(ComplicationCatalog)) return null;
    for (var i = 0; i < ComplicationCatalog.length; i++) {
        if (ComplicationCatalog[i] && ComplicationCatalog[i].id === id) {
            return ComplicationCatalog[i];
        }
    }
    return null;
}

/**
 * Forces a complication from ComplicationCatalog to start immediately on the active patient.
 * @param {string} id Complication identifier.
 */
function DebugForceComplication(id) {
    if (!DebugEnsureActivePatient()) return;
    var dbg = EnsureDebugState();
    var def = DebugFindComplicationDef(id);
    if (!dbg || !def) {
        SetDebugStatusMsg("Complication not found: " + id);
        return;
    }
    for (var i = 0; i < dbg.activeIncidents.length; i++) {
        if (dbg.activeIncidents[i].def.id === id && dbg.activeIncidents[i].status === "active") {
            SetDebugStatusMsg("Already active: " + def.name);
            return;
        }
    }
    var inst = {
        ctx: null,
        def: def,
        iatrogenic: true,
        debugForced: true,
        status: "active",
        startTimeSec: CaseTimeInSec,
        startTimeStr: (typeof MakeTimeStr === "function") ? MakeTimeStr() : (CaseTimeInSec + "s"),
        resolvedTimeStr: "",
        hint: def.hint || "",
        deltas: {},
        saved: {},
        badAction: ""
    };
    dbg.activeIncidents.push(inst);
    if (typeof RecordComplication === "function") RecordComplication(def.name);
    try {
        if (typeof def.onStart === "function") def.onStart(inst);
    } catch (e) {
        SetDebugStatusMsg("onStart error: " + e.message);
        return;
    }
    if (inst.hint && CurrentState) {
        CurrentState.whatNextMsg = inst.hint;
        if (UserShowingWhatNowFlag && typeof ShowWhatNow === "function") ShowWhatNow();
    }
    if (typeof CaseLogStr2 === "string") {
        CaseLogStr2 += (inst.startTimeStr || "") + "  [DEBUG] Forced event: " + def.name + ".\n";
    }
    if (typeof PushTimelineEvent === "function") {
        PushTimelineEvent("complication", "Complication onset: " + def.name, "Forced via debug", true);
    }
    SetDebugStatusMsg("Forced " + def.id);
}

/**
 * Ticks all active debug-forced complications and auto-resolves ones whose isResolved returns true.
 * @param {number} dt Elapsed simulated seconds.
 */
function StepDebugComplications(dt) {
    var dbg = EnsureDebugState();
    if (!dbg || dbg.activeIncidents.length === 0 || !CurrentState) return;
    var step = (typeof dt === "number" && Number.isFinite(dt) && dt > 0) ? dt : 1;
    for (var i = 0; i < dbg.activeIncidents.length; i++) {
        var inst = dbg.activeIncidents[i];
        if (!inst || inst.status !== "active" || !inst.def) continue;
        try {
            if (typeof inst.def.onTick === "function") inst.def.onTick(inst, step);
            if (typeof inst.def.isResolved === "function" && inst.def.isResolved(inst)) {
                DebugResolveComplication(inst.def.id, true);
            }
        } catch (e) {}
    }
}

/**
 * Resolves a single active debug-forced complication and restores its saved CurrentState keys.
 * @param {string} id Complication identifier.
 * @param {boolean} autoFlag True when resolved automatically by isResolved.
 */
function DebugResolveComplication(id, autoFlag) {
    var dbg = EnsureDebugState();
    if (!dbg) return;
    for (var i = 0; i < dbg.activeIncidents.length; i++) {
        var inst = dbg.activeIncidents[i];
        if (!inst || inst.status !== "active" || !inst.def || inst.def.id !== id) continue;
        inst.status = "resolved";
        inst.resolvedTimeStr = (typeof MakeTimeStr === "function") ? MakeTimeStr() : (CaseTimeInSec + "s");
        try {
            if (typeof inst.def.onResolve === "function") inst.def.onResolve(inst);
        } catch (e) {}
        if (typeof CaseLogStr2 === "string") {
            CaseLogStr2 += inst.resolvedTimeStr + "  [DEBUG] Resolved: " + inst.def.name + (autoFlag ? " (auto).\n" : " (manual).\n");
        }
        if (typeof PushTimelineEvent === "function") {
            PushTimelineEvent("complication", "Complication resolved: " + inst.def.name, autoFlag ? "Auto" : "Manual debug resolve", true);
        }
        SetDebugStatusMsg("Resolved " + id);
        return;
    }
}

/**
 * Resolves all active debug-forced complications.
 */
function DebugResolveAllComplications() {
    var dbg = EnsureDebugState();
    if (!dbg) return;
    var count = 0;
    for (var i = 0; i < dbg.activeIncidents.length; i++) {
        var inst = dbg.activeIncidents[i];
        if (inst && inst.status === "active" && inst.def) {
            DebugResolveComplication(inst.def.id, false);
            count += 1;
        }
    }
    SetDebugStatusMsg("Resolved " + count + " incident(s)");
}

/**
 * Advances the simulation synchronously by N simulated seconds (capped at 300 s per call).
 * Runs even while the live timer is paused.
 * @param {number} seconds Simulated seconds to advance.
 */
function DebugFastForward(seconds) {
    if (!DebugEnsureActivePatient()) return;
    var steps = Math.max(1, Math.min(300, Math.round(Number(seconds) || 1)));
    for (var i = 0; i < steps; i++) {
        if (CurrentState && CurrentState.finalState !== 0) break;
        ApplyDebugPinnedCe();
        PredictDrugDeltas();
        ApplyDebugPinnedCe();
        PredictRespParams();
        UpdateSurgeon();
        if (CurrentState && CurrentState.finalState === 0) {
            ProcessModernEvents();
            StepDebugComplications(1.0);
        }
        if (CurrentState && CurrentState.finalState === 0) {
            CaseTimeInSec += 1;
            StepPocLabs(1);
            RecordSample(false);
        }
    }
    if (typeof UpdateNumberDisplay === "function") UpdateNumberDisplay();
    if (typeof UpdateEhrHeader === "function") UpdateEhrHeader();
    if (typeof RefreshQuickDock === "function") RefreshQuickDock();
    if (typeof UpdateAlarms === "function") UpdateAlarms();
    SetDebugStatusMsg("Stepped +" + steps + " s (sim time)");
    RefreshDebugSuiteLive();
}

/**
 * Populates realistic trend samples, timeline entries, labs, alarms, and log text for debrief/export testing.
 */
function DebugSeedPopulatedSession() {
    if (!DebugEnsureActivePatient()) return;
    if (CaseTimeInSec < 900) CaseTimeInSec = 900;

    if (typeof EnsureRecorderState === "function") {
        var rec = EnsureRecorderState();
        rec.samples = [];
        rec.bpPoints = [];
        rec.events = [];
        rec.lastSampleSec = -999;
        rec.lastArtBpSec = -999;
    }

    var baseHr = (CurrentState && Number.isFinite(CurrentState.baseHr)) ? CurrentState.baseHr : 72;
    var baseS = (CurrentState && Number.isFinite(CurrentState.baseAbpS)) ? CurrentState.baseAbpS : 120;
    var baseD = (CurrentState && Number.isFinite(CurrentState.baseAbpD)) ? CurrentState.baseAbpD : 76;
    var savedT = CaseTimeInSec;

    for (var t = 0; t <= 900; t += 15) {
        var dip = (t >= 240 && t <= 420) ? -24 : ((t > 420 && t <= 540) ? -8 : 0);
        var hrWave = Math.round(baseHr + (t >= 240 && t <= 420 ? 28 : 0) + Math.sin(t / 90) * 4);
        var sbpVal = Math.max(55, Math.round(baseS + dip + Math.cos(t / 110) * 5));
        var dbpVal = Math.max(35, Math.round(baseD + dip * 0.55));
        var mapVal = Math.round((sbpVal + 2 * dbpVal) / 3);
        var spo2Val = (t >= 270 && t <= 360) ? 88 : 99;
        var etco2Val = (t >= 180 && t <= 240) ? 46 : 36;
        var macVal = (t < 60) ? 0.0 : (t < 150 ? 0.7 : 1.05);
        AimsSamples.push({
            t: t, hr: hrWave, sbp: sbpVal, dbp: dbpVal, map: mapVal,
            spo2: spo2Val, etco2: etco2Val, mac: macVal, temp: 36.7
        });
        if (t % 120 === 0) {
            AimsBpPoints.push({ t: t, sbp: sbpVal, dbp: dbpVal });
        }
    }
    LastAimsSampleSec = 900;

    AimsEvents = [
        { t: 60, label: "Propofol 150 mg", cat: "drug" },
        { t: 90, label: "Rocuronium 50 mg", cat: "drug" },
        { t: 135, label: "ETT placed", cat: "event" },
        { t: 255, label: "Cefazolin 2 g", cat: "drug" },
        { t: 315, label: "Epinephrine 20 mcg", cat: "drug" },
        { t: 480, label: "Incision", cat: "event" }
    ];

    if (SimState && SimState.ui) {
        SimState.ui.timelineEvents = [
            { timeSec: 60, timeStr: "01:00", kind: "drug", label: "Propofol 150 mg IV bolus", detail: "Induction", diagOnly: false },
            { timeSec: 90, timeStr: "01:30", kind: "drug", label: "Rocuronium 50 mg IV bolus", detail: "Intubation NMB", diagOnly: false },
            { timeSec: 135, timeStr: "02:15", kind: "event", label: "Tracheal tube secured", detail: "Depth 22 cm, bilateral breath sounds", diagOnly: false },
            { timeSec: 210, timeStr: "03:30", kind: "surgeon", label: "Surgical prep started", detail: "Phase: prepping", diagOnly: false },
            { timeSec: 255, timeStr: "04:15", kind: "drug", label: "Cefazolin 2 gm IV bolus", detail: "Prophylaxis", diagOnly: false },
            { timeSec: 270, timeStr: "04:30", kind: "complication", label: "Complication onset: Cefazolin Anaphylaxis", detail: "Forced test sample", diagOnly: true },
            { timeSec: 278, timeStr: "04:38", kind: "alarm", label: "HIGH: *** BP LOW 72/44 ***", detail: "MAP 53 mmHg", diagOnly: false },
            { timeSec: 292, timeStr: "04:52", kind: "alarm", label: "HIGH: *** SpO2 LOW 88 ***", detail: "Desaturation", diagOnly: false },
            { timeSec: 315, timeStr: "05:15", kind: "drug", label: "Epinephrine 20 mcg IV bolus", detail: "Crisis treatment", diagOnly: false },
            { timeSec: 360, timeStr: "06:00", kind: "lab", label: "POC Lab Result", detail: "ABG pH 7.36 PaCO2 42 PaO2 168 BE -1.4 Lac 2.1 | Hct 39%", diagOnly: false },
            { timeSec: 405, timeStr: "06:45", kind: "complication", label: "Complication resolved: Cefazolin Anaphylaxis", detail: "+150 pts", diagOnly: true },
            { timeSec: 480, timeStr: "08:00", kind: "surgeon", label: "Surgical incision", detail: "Phase: operating", diagOnly: false },
            { timeSec: 720, timeStr: "12:00", kind: "lab", label: "POC Lab Result", detail: "ABG pH 7.40 PaCO2 38 PaO2 210 BE -0.2 Lac 1.3 | K+ 4.1", diagOnly: false },
            { timeSec: 880, timeStr: "14:40", kind: "event", label: "Patient stable", detail: "Ready for emergence check", diagOnly: false }
        ];
    }

    if (SimState && SimState.abg) {
        SimState.abg.labHistory = [
            { timeSec: 360, timeStr: "06:00", panels: ["abg", "hct"], ph: 7.36, pco2: 42, po2: 168, hco3: 23.2, be: -1.4, lactate: 2.1, hct: 39, na: 141, k: 4.3, ica: 1.18, glucose: 108, act: 122 },
            { timeSec: 720, timeStr: "12:00", panels: ["abg", "lytes", "gluc"], ph: 7.40, pco2: 38, po2: 210, hco3: 23.8, be: -0.2, lactate: 1.3, hct: 40, na: 140, k: 4.1, ica: 1.20, glucose: 104, act: 120 }
        ];
    }

    if (SimState && SimState.alarms) {
        SimState.alarms.alarmHistory = [
            { timeStr: "06:30", event: "OFF", prio: "high", msg: "BP LOW 72/44" },
            { timeStr: "05:00", event: "ACK", prio: "high", msg: "SpO2 LOW 88" },
            { timeStr: "04:52", event: "ON", prio: "high", msg: "SpO2 LOW 88" },
            { timeStr: "04:38", event: "ON", prio: "high", msg: "BP LOW 72/44" }
        ];
    }

    if (SimState && SimState.case) {
        SimState.case.triggeredComplications = ["Cefazolin Anaphylaxis"];
    }

    CaseLogStr2 =
        "00:01:00  Propofol 150 mg IV bolus given.\n" +
        "00:01:30  Rocuronium 50 mg IV bolus given.\n" +
        "00:02:15  Endotracheal tube placed at 22 cm; clear bilateral breath sounds.\n" +
        "00:04:15  Cefazolin 2 gm IV bolus given.\n" +
        "00:04:30  [EVENT] Sudden hypotension and wheezing noted (PIP 38 cmH2O).\n" +
        "00:05:15  Epinephrine 20 mcg IV bolus given; BP and SpO2 improving.\n" +
        "00:06:00  POC Result: ABG pH 7.36 PaCO2 42 PaO2 168 BE -1.4 Lac 2.1 | Hct 39%\n" +
        "00:06:45  Clinical event stabilized (+150 points).\n" +
        "00:12:00  POC Result: ABG pH 7.40 PaCO2 38 PaO2 210 BE -0.2 Lac 1.3 | K+ 4.1\n";

    Score = 840;
    CaseTimeInSec = savedT;
    if (CurrentCase && !CurrentCase.debriefMsg) {
        CurrentCase.debriefMsg = "Populated debug debrief scenario showing crisis management, alarms, labs, and trend recovery.";
    }
    if (typeof UpdateEhrHeader === "function") UpdateEhrHeader();
    if (typeof RefreshQuickDock === "function") RefreshQuickDock();
    SetDebugStatusMsg("Seeded 15 min timeline, labs, alarms, and log");
}

/**
 * Sets finalState optionally and opens the real debrief overlay for inspection.
 * @param {number|null} finalStateOverride 1 (pass), -1 (fail), 0 (in progress), or null to keep current.
 */
function DebugPreviewDebrief(finalStateOverride) {
    if (!DebugEnsureActivePatient()) return;
    if (SimState && SimState.case) SimState.case._finalizedOutcome = false;
    if (finalStateOverride === 1) {
        CurrentState.finalState = 1;
        Score = Math.max(Score || 0, Math.round((CurrentCase.possiblePoints || 1000) * 0.85));
        GradeStr = "Pass";
    } else if (finalStateOverride === -1) {
        CurrentState.finalState = -1;
        GradeStr = "Fail";
    } else if (finalStateOverride === 0) {
        CurrentState.finalState = 0;
        GradeStr = "Incomplete";
    }
    if (typeof OpenOverlay === "function") OpenOverlay("debrief");
}

/**
 * Returns the live root object selected in the State Inspector tab.
 * @param {string} rootKey Root name.
 * @return {object|null} Root object reference.
 */
function DebugGetStateRoot(rootKey) {
    if (rootKey === "CurrentState") return (typeof CurrentState !== "undefined") ? CurrentState : null;
    if (rootKey === "CurrentCase") return (typeof CurrentCase !== "undefined") ? CurrentCase : null;
    if (rootKey === "DrugInfo") return (typeof DrugInfo !== "undefined") ? DrugInfo : null;
    if (rootKey === "CaseData") return (typeof CaseData !== "undefined") ? CaseData : null;
    return (typeof SimState !== "undefined") ? SimState : null;
}

/**
 * Guards keys that hold DOM/canvas handles or large internal buffers from inline mutation.
 * @param {string} key Object property name.
 * @param {*} val Property value.
 * @return {boolean} True if read-only in the inspector.
 */
function DebugIsReadOnlyValue(key, val) {
    if (key === "hemoContext" || key === "respContext" || key === "synth") return true;
    if (typeof val === "function") return true;
    if (val && typeof ArrayBuffer !== "undefined" && ArrayBuffer.isView && ArrayBuffer.isView(val)) return true;
    return false;
}

/**
 * Builds the State Inspector sub-tab with recursive collapsible tree and inline editors.
 * @param {HTMLElement} host Body container.
 */
function RenderDebugStateTab(host) {
    var dbg = EnsureDebugState();
    var bar = uiEl("div", { cls: "dbg-toolbar" });

    var rootSel = uiSelect("dbgStateRoot", [
        { v: "SimState", t: "SimState" },
        { v: "CurrentState", t: "CurrentState" },
        { v: "CurrentCase", t: "CurrentCase" },
        { v: "DrugInfo", t: "DrugInfo" },
        { v: "CaseData", t: "CaseData" }
    ], dbg.stateRoot || "SimState", function () {
        dbg.stateRoot = rootSel.value;
        renderTree();
    });
    var filterIn = uiEl("input", {
        type: "text",
        id: "dbgStateFilter",
        cls: "dbg-input",
        placeholder: "Filter key or value..."
    });
    filterIn.value = dbg.stateFilter || "";
    filterIn.addEventListener("input", function () {
        dbg.stateFilter = filterIn.value || "";
        renderTree();
    });

    var btnRef = uiBtn(null, "Refresh", true, renderTree, "dbg-btn");
    var chkLive = uiCheck("dbgLiveRef", "Live 1 Hz", dbg.liveRefresh !== false, function () {
        dbg.liveRefresh = chkLive.querySelector("input").checked;
    });

    bar.appendChild(rootSel);
    bar.appendChild(filterIn);
    bar.appendChild(btnRef);
    bar.appendChild(chkLive);
    host.appendChild(bar);

    var addBar = uiEl("div", { cls: "dbg-toolbar dbg-toolbar-tight" });
    var addPath = uiEl("input", { type: "text", cls: "dbg-input dbg-grow", placeholder: "Custom key on root (e.g. testFlag)" });
    var addVal = uiEl("input", { type: "text", cls: "dbg-input", placeholder: "JSON value (e.g. true, 42, \"hi\")" });
    addBar.appendChild(addPath);
    addBar.appendChild(addVal);
    addBar.appendChild(uiBtn(null, "Set Key", true, function () {
        var rootObj = DebugGetStateRoot(dbg.stateRoot);
        var key = (addPath.value || "").trim();
        if (!rootObj || !key) {
            SetDebugStatusMsg("Root or key missing");
            return;
        }
        try {
            var parsed = JSON.parse(addVal.value);
            if (typeof parsed === "number" && !Number.isFinite(parsed)) {
                SetDebugStatusMsg("Number must be finite");
                return;
            }
            rootObj[key] = parsed;
            SetDebugStatusMsg("Set " + dbg.stateRoot + "." + key);
            renderTree();
        } catch (e) {
            rootObj[key] = addVal.value;
            SetDebugStatusMsg("Set string " + dbg.stateRoot + "." + key);
            renderTree();
        }
    }, "dbg-btn"));
    host.appendChild(addBar);

    var treeBox = uiEl("div", { cls: "dbg-scroll desktopScroll" });
    host.appendChild(treeBox);

    function makeValueEditor(parentObj, key, val, fullPath) {
        if (DebugIsReadOnlyValue(key, val)) {
            var summary = (typeof val === "function") ? "[fn]" : (ArrayBuffer.isView && ArrayBuffer.isView(val) ? ("[TypedArray len=" + val.length + "]") : "[object]");
            return uiEl("span", { cls: "dbg-ro", text: summary });
        }
        if (typeof val === "boolean") {
            var cb = uiEl("input", { type: "checkbox", checked: val });
            cb.addEventListener("change", function () {
                parentObj[key] = cb.checked;
                SetDebugStatusMsg(fullPath + " = " + cb.checked);
            });
            return cb;
        }
        if (typeof val === "number") {
            var numIn = uiEl("input", { type: "number", cls: "dbg-input dbg-num-in" });
            numIn.step = "any";
            numIn.value = Number.isFinite(val) ? String(Math.round(val * 10000) / 10000) : "0";
            numIn.addEventListener("change", function () {
                var n = parseFloat(numIn.value);
                if (!Number.isFinite(n)) {
                    numIn.classList.add("dbg-invalid");
                    SetDebugStatusMsg("Invalid number for " + fullPath);
                    return;
                }
                numIn.classList.remove("dbg-invalid");
                parentObj[key] = n;
                SetDebugStatusMsg(fullPath + " = " + n);
            });
            return numIn;
        }
        if (typeof val === "string" || val === null || val === undefined) {
            var strIn = uiEl("input", { type: "text", cls: "dbg-input dbg-str-in" });
            strIn.value = (val === null || val === undefined) ? String(val) : val;
            strIn.addEventListener("change", function () {
                if (strIn.value === "null") parentObj[key] = null;
                else parentObj[key] = strIn.value;
                SetDebugStatusMsg(fullPath + " updated");
            });
            return strIn;
        }
        return uiEl("span", { cls: "dbg-ro", text: String(val) });
    }

    function matchesFilter(path, val, f) {
        if (!f) return true;
        if (path.toLowerCase().indexOf(f) !== -1) return true;
        if (val !== null && typeof val !== "object" && typeof val !== "function") {
            return String(val).toLowerCase().indexOf(f) !== -1;
        }
        return false;
    }

    function renderNode(obj, path, depth, f, out, seen) {
        if (!obj || typeof obj !== "object" || depth > 4) return;
        if (seen.indexOf(obj) !== -1) {
            out.appendChild(uiEl("div", { cls: "dbg-tree-row", style: { paddingLeft: (depth * 12) + "px" } }, [
                uiEl("span", { cls: "dbg-ro", text: path + ": [circular]" })
            ]));
            return;
        }
        seen.push(obj);

        var isArr = Array.isArray(obj);
        var keys = isArr ? [] : Object.keys(obj);
        if (isArr) {
            var lim = Math.min(obj.length, 80);
            for (var ai = 0; ai < lim; ai++) keys.push(String(ai));
        }

        for (var i = 0; i < keys.length; i++) {
            var k = keys[i];
            var val;
            try { val = obj[k]; } catch (e) { continue; }
            var fullPath = path + "." + k;
            var isObj = val !== null && typeof val === "object" && !DebugIsReadOnlyValue(k, val);
            if (!isObj) {
                if (!matchesFilter(fullPath, val, f)) continue;
                var row = uiEl("div", { cls: "dbg-tree-row", style: { paddingLeft: (depth * 12 + 10) + "px" } });
                row.appendChild(uiEl("span", { cls: "dbg-key", text: k }));
                row.appendChild(makeValueEditor(obj, k, val, fullPath));
                out.appendChild(row);
            } else {
                var childKeys = Object.keys(val);
                var showChild = !f || matchesFilter(fullPath, "", f) || JSON.stringify(childKeys).toLowerCase().indexOf(f) !== -1;
                var expanded = Boolean(dbg.stateExpanded[fullPath] || f);
                if (!showChild && depth >= 1) continue;
                (function (p, vObj, keyLabel, expNow, dLevel) {
                    var hdr = uiEl("div", {
                        cls: "dbg-tree-branch",
                        style: { paddingLeft: (dLevel * 12) + "px" },
                        on: {
                            click: function () {
                                dbg.stateExpanded[p] = !dbg.stateExpanded[p];
                                renderTree();
                            }
                        }
                    }, [
                        uiEl("span", { cls: "dbg-caret", text: expNow ? "[-]" : "[+]" }),
                        uiEl("span", { cls: "dbg-key dbg-key-obj", text: keyLabel }),
                        uiEl("span", { cls: "dbg-ro", text: Array.isArray(vObj) ? ("Array(" + vObj.length + ")") : ("{" + Object.keys(vObj).length + "}") })
                    ]);
                    out.appendChild(hdr);
                    if (expNow) {
                        renderNode(vObj, p, dLevel + 1, f, out, seen);
                    }
                })(fullPath, val, k, expanded, depth);
            }
        }
    }

    function renderTree() {
        treeBox.innerHTML = "";
        var rootObj = DebugGetStateRoot(dbg.stateRoot);
        if (!rootObj) {
            treeBox.appendChild(uiEl("p", { cls: "ws-muted", text: dbg.stateRoot + " is null. Launch a preset patient above." }));
            return;
        }
        var f = (dbg.stateFilter || "").trim().toLowerCase();
        renderNode(rootObj, dbg.stateRoot, 0, f, treeBox, []);
    }

    renderTree();
}

/**
 * Builds the Complications sub-tab auto-populated from ComplicationCatalog.
 * @param {HTMLElement} host Body container.
 */
function RenderDebugCrisesTab(host) {
    var dbg = EnsureDebugState();
    var catalog = (typeof ComplicationCatalog !== "undefined" && Array.isArray(ComplicationCatalog)) ? ComplicationCatalog : [];

    var cats = ["all"];
    for (var ci = 0; ci < catalog.length; ci++) {
        var cItem = catalog[ci];
        if (cItem && cItem.cat && cats.indexOf(cItem.cat) === -1) cats.push(cItem.cat);
    }

    var bar = uiEl("div", { cls: "dbg-toolbar" });
    var searchIn = uiEl("input", { type: "text", cls: "dbg-input dbg-grow", placeholder: "Search complication name or id..." });
    searchIn.value = dbg.crisisFilter || "";
    searchIn.addEventListener("input", function () {
        dbg.crisisFilter = searchIn.value || "";
        renderList();
    });
    var catSel = uiSelect("dbgCrisisCat", cats.map(function (c) { return { v: c, t: c === "all" ? "All Categories" : c }; }), dbg.crisisCat || "all", function () {
        dbg.crisisCat = catSel.value;
        renderList();
    });
    bar.appendChild(searchIn);
    bar.appendChild(catSel);
    bar.appendChild(uiBtn(null, "Resolve All", true, function () {
        DebugResolveAllComplications();
        renderActive();
        renderList();
    }, "dbg-btn"));
    host.appendChild(bar);

    var activeBox = uiEl("div", { cls: "dbg-active-box" });
    host.appendChild(activeBox);

    var listBox = uiEl("div", { cls: "dbg-scroll desktopScroll" });
    host.appendChild(listBox);

    function renderActive() {
        activeBox.innerHTML = "";
        var active = [];
        for (var i = 0; i < dbg.activeIncidents.length; i++) {
            if (dbg.activeIncidents[i] && dbg.activeIncidents[i].status === "active") {
                active.push(dbg.activeIncidents[i]);
            }
        }
        if (active.length === 0) {
            activeBox.appendChild(uiEl("span", { cls: "dbg-ro", text: "No active debug-forced complications." }));
            return;
        }
        for (var j = 0; j < active.length; j++) {
            (function (inst) {
                var elapsed = Math.max(0, Math.round((typeof CaseTimeInSec === "number" ? CaseTimeInSec : 0) - inst.startTimeSec));
                var row = uiEl("div", { cls: "dbg-active-row" }, [
                    uiEl("span", { cls: "dbg-tag dbg-tag-fail", text: "ACTIVE" }),
                    uiEl("span", { cls: "dbg-key", text: inst.def.name + " (" + elapsed + "s)" }),
                    uiBtn(null, "Tick +1s", true, function () {
                        if (typeof inst.def.onTick === "function") inst.def.onTick(inst, 1.0);
                        SetDebugStatusMsg("Ticked " + inst.def.id);
                        renderActive();
                    }, "dbg-btn"),
                    uiBtn(null, "Resolve", true, function () {
                        DebugResolveComplication(inst.def.id, false);
                        renderActive();
                        renderList();
                    }, "dbg-btn")
                ]);
                activeBox.appendChild(row);
            })(active[j]);
        }
    }

    function renderList() {
        listBox.innerHTML = "";
        var f = (dbg.crisisFilter || "").trim().toLowerCase();
        var tbl = uiEl("table", { cls: "dbg-table" });
        tbl.appendChild(uiEl("thead", {}, [
            uiEl("tr", {}, [
                uiEl("th", { text: "Name / ID" }),
                uiEl("th", { text: "Category" }),
                uiEl("th", { text: "Phases" }),
                uiEl("th", { text: "Actions" })
            ])
        ]));
        var tbody = uiEl("tbody");
        for (var i = 0; i < catalog.length; i++) {
            var def = catalog[i];
            if (!def) continue;
            if (dbg.crisisCat !== "all" && def.cat !== dbg.crisisCat) continue;
            if (f && String(def.name || "").toLowerCase().indexOf(f) === -1 && String(def.id || "").toLowerCase().indexOf(f) === -1) continue;
            (function (d) {
                var phases = Array.isArray(d.phases) ? d.phases.join(", ") : "-";
                var trigState = "-";
                if (typeof d.trigger === "function" && UserCaseRunning && CurrentState) {
                    try { trigState = d.trigger() ? "TRUE" : "false"; } catch (e) { trigState = "err"; }
                }
                var tr = uiEl("tr", {}, [
                    uiEl("td", {}, [
                        uiEl("div", { cls: "dbg-cell-main", text: d.name }),
                        uiEl("div", { cls: "dbg-cell-sub", text: d.id + " | trig: " + trigState })
                    ]),
                    uiEl("td", { text: d.cat || "-" }),
                    uiEl("td", { cls: "dbg-mono", text: phases }),
                    uiEl("td", {}, [
                        uiEl("div", { cls: "dbg-actions-cell" }, [
                            uiBtn(null, "Force", true, function () {
                                DebugForceComplication(d.id);
                                renderActive();
                            }, "dbg-btn dbg-btn-warn"),
                            uiBtn(null, "Info", true, function () {
                                _dbgExpandedCrisisId = (_dbgExpandedCrisisId === d.id) ? "" : d.id;
                                renderList();
                            }, "dbg-btn")
                        ])
                    ])
                ]);
                tbody.appendChild(tr);
                if (_dbgExpandedCrisisId === d.id) {
                    tbody.appendChild(uiEl("tr", { cls: "dbg-info-row" }, [
                        uiEl("td", { text: "" }),
                        uiEl("td", { text: "Explain: " + (d.explain || "-") }),
                        uiEl("td", { text: "Fix: " + (d.fixSummary || "-") }),
                        uiEl("td", { text: d.hint ? ("Hint: " + d.hint) : "" })
                    ]));
                }
            })(def);
        }
        tbl.appendChild(tbody);
        listBox.appendChild(tbl);
    }

    renderActive();
    renderList();
}

/**
 * Builds the Drugs and PK/PD sub-tab auto-populated from DrugInfo.Drugs and PkProfiles.
 * @param {HTMLElement} host Body container.
 */
function RenderDebugDrugsTab(host) {
    var dbg = EnsureDebugState();
    var drugs = (typeof DrugInfo !== "undefined" && Array.isArray(DrugInfo.Drugs)) ? DrugInfo.Drugs : [];

    var bar = uiEl("div", { cls: "dbg-toolbar" });
    var searchIn = uiEl("input", { type: "text", cls: "dbg-input dbg-grow", placeholder: "Search drug name or category..." });
    searchIn.value = dbg.drugFilter || "";
    searchIn.addEventListener("input", function () {
        dbg.drugFilter = searchIn.value || "";
        renderDrugs();
    });
    var modeSel = uiSelect("dbgDrugMode", [
        { v: "all", t: "All Drugs" },
        { v: "active", t: "Active Only" },
        { v: "pk", t: "Has PkProfile" },
        { v: "nopk", t: "No PkProfile" }
    ], dbg.drugMode || "all", function () {
        dbg.drugMode = modeSel.value;
        renderDrugs();
    });
    bar.appendChild(searchIn);
    bar.appendChild(modeSel);
    bar.appendChild(uiBtn(null, "Clear All", true, function () {
        if (typeof resetDrugPkCompounds === "function") resetDrugPkCompounds();
        dbg.pinnedCe = {};
        SetDebugStatusMsg("Cleared all drugs and pinned Ce");
        renderDrugs();
    }, "dbg-btn"));
    bar.appendChild(uiBtn(null, "Unpin All", true, function () {
        dbg.pinnedCe = {};
        SetDebugStatusMsg("Cleared all pinned Ce values");
        renderDrugs();
    }, "dbg-btn"));
    host.appendChild(bar);

    var box = uiEl("div", { cls: "dbg-scroll desktopScroll" });
    host.appendChild(box);

    function renderDrugs() {
        box.innerHTML = "";
        var f = (dbg.drugFilter || "").trim().toLowerCase();
        var tbl = uiEl("table", { cls: "dbg-table" });
        tbl.appendChild(uiEl("thead", {}, [
            uiEl("tr", {}, [
                uiEl("th", { text: "Drug" }),
                uiEl("th", { text: "C1 / Ce" }),
                uiEl("th", { text: "Bolus / Inf" }),
                uiEl("th", { text: "Ce Override" })
            ])
        ]));
        var tbody = uiEl("tbody");
        for (var i = 1; i < drugs.length; i++) {
            var d = drugs[i];
            if (!d) continue;
            var hasPk = Boolean(typeof PkProfiles !== "undefined" && PkProfiles && PkProfiles[d.nameStr]);
            var isAct = Boolean((d.pkCe || 0) > 0.001 || (d.pkC1 || 0) > 0.001 || d.adminInfusionFlag || dbg.pinnedCe[d.nameStr] !== undefined);
            if (dbg.drugMode === "active" && !isAct) continue;
            if (dbg.drugMode === "pk" && !hasPk) continue;
            if (dbg.drugMode === "nopk" && hasPk) continue;
            if (f && String(d.nameStr || "").toLowerCase().indexOf(f) === -1 && String(d.category || "").toLowerCase().indexOf(f) === -1) continue;

            (function (drugIdx, drugObj, pkFlag) {
                var defBolus = (drugObj.bolusDoses && drugObj.bolusDoses.length > 1) ? drugObj.bolusDoses[Math.min(2, drugObj.bolusDoses.length - 1)] : 1;
                var bIn = uiEl("input", { type: "number", cls: "dbg-input dbg-num-sm" });
                bIn.step = "any";
                bIn.value = String(defBolus);

                var hasInf = Boolean(drugObj.infusionUnit && drugObj.infusionUnit !== "none");
                var iIn = hasInf ? uiEl("input", { type: "number", cls: "dbg-input dbg-num-sm" }) : null;
                if (iIn) {
                    iIn.step = "any";
                    iIn.title = "Infusion (" + drugObj.infusionUnit + ")";
                    iIn.value = String(drugObj.adminInfusionRate || 0);
                }

                var ceIn = uiEl("input", { type: "number", cls: "dbg-input dbg-num-sm" });
                ceIn.step = "any";
                ceIn.value = String(dbg.pinnedCe[drugObj.nameStr] !== undefined ? dbg.pinnedCe[drugObj.nameStr] : Math.round((drugObj.pkCe || 0) * 100) / 100);

                var pinCb = uiEl("input", { type: "checkbox", checked: dbg.pinnedCe[drugObj.nameStr] !== undefined, title: "Pin Ce every tick" });
                pinCb.addEventListener("change", function () {
                    var n = parseFloat(ceIn.value);
                    if (pinCb.checked && Number.isFinite(n) && n >= 0) {
                        dbg.pinnedCe[drugObj.nameStr] = n;
                        drugObj.pkCe = n;
                        drugObj.pkC1 = Math.max(drugObj.pkC1 || 0, n);
                        SetDebugStatusMsg("Pinned Ce(" + drugObj.nameStr + ") = " + n);
                    } else {
                        delete dbg.pinnedCe[drugObj.nameStr];
                        SetDebugStatusMsg("Unpinned " + drugObj.nameStr);
                    }
                });

                var actionChildren = [
                    bIn,
                    uiBtn(null, "Push", true, function () {
                        if (!DebugEnsureActivePatient()) return;
                        var amt = parseFloat(bIn.value);
                        if (!Number.isFinite(amt) || amt <= 0) return;
                        drugObj.adminBolusAmount = amt;
                        drugObj.adminBolusLevel = (drugObj.adminBolusLevel || 0) + amt;
                        drugObj.adminBolusFlag = true;
                        drugObj.adminBolusTime = CaseTimeInSec;
                        if (typeof PkDeliverBolus === "function") PkDeliverBolus(drugIdx, amt);
                        if (typeof ApplyDrugBolusImmediateEffects === "function") ApplyDrugBolusImmediateEffects(drugObj, amt);
                        SetDebugStatusMsg("Pushed " + drugObj.nameStr + " " + amt);
                        renderDrugs();
                    }, "dbg-btn")
                ];
                if (iIn) {
                    actionChildren.push(iIn);
                    actionChildren.push(uiBtn(null, "Inf", true, function () {
                        if (!DebugEnsureActivePatient()) return;
                        var rate = parseFloat(iIn.value);
                        if (!Number.isFinite(rate) || rate < 0) return;
                        drugObj.adminInfusionRate = rate;
                        drugObj.adminInfusionFlag = (rate > 0);
                        SetDebugStatusMsg("Inf " + drugObj.nameStr + " = " + rate + " " + drugObj.infusionUnit);
                        renderDrugs();
                    }, "dbg-btn"));
                }
                actionChildren.push(uiBtn(null, "Zero", true, function () {
                    drugObj.pkC1 = 0; drugObj.pkC2 = 0; drugObj.pkC3 = 0; drugObj.pkCe = 0;
                    drugObj.adminBolusFlag = false; drugObj.adminBolusAmount = 0; drugObj.adminBolusLevel = 0;
                    drugObj.adminInfusionFlag = false; drugObj.adminInfusionRate = 0;
                    delete dbg.pinnedCe[drugObj.nameStr];
                    SetDebugStatusMsg("Zeroed " + drugObj.nameStr);
                    renderDrugs();
                }, "dbg-btn"));

                var tr = uiEl("tr", {}, [
                    uiEl("td", {}, [
                        uiEl("div", { cls: "dbg-cell-main", text: drugObj.nameStr }),
                        uiEl("div", { cls: "dbg-cell-sub", text: (drugObj.category || "General") + " | " + (pkFlag ? "PK" : "NO PK") + (drugObj.adminInfusionFlag ? " | INF " + drugObj.adminInfusionRate : "") })
                    ]),
                    uiEl("td", { cls: "dbg-mono", text: DebugFmtNum(drugObj.pkC1 || 0, 2) + " / " + DebugFmtNum(drugObj.pkCe || 0, 2) }),
                    uiEl("td", {}, [uiEl("div", { cls: "dbg-actions-cell" }, actionChildren)]),
                    uiEl("td", {}, [
                        uiEl("div", { cls: "dbg-actions-cell" }, [
                            ceIn,
                            uiBtn(null, "Set", true, function () {
                                if (!DebugEnsureActivePatient()) return;
                                var n = parseFloat(ceIn.value);
                                if (!Number.isFinite(n) || n < 0) return;
                                drugObj.pkCe = n;
                                drugObj.pkC1 = n;
                                drugObj.effectSiteLevel = n;
                                if (pinCb.checked) dbg.pinnedCe[drugObj.nameStr] = n;
                                SetDebugStatusMsg("Ce(" + drugObj.nameStr + ") = " + n);
                                renderDrugs();
                            }, "dbg-btn"),
                            pinCb
                        ])
                    ])
                ]);
                tbody.appendChild(tr);
            })(i, drugs[i], hasPk);
        }
        tbl.appendChild(tbody);
        box.appendChild(tbl);
    }

    renderDrugs();
}

/**
 * Helper to write a vital target or transient value safely.
 * @param {string} stateKey CurrentState property name.
 * @param {string} pddKey Legacy/SimState hemo property name.
 * @param {number} val Numeric value.
 */
function DebugApplyVital(stateKey, pddKey, val) {
    if (!Number.isFinite(val)) return;
    var dbg = EnsureDebugState();
    var mode = dbg ? dbg.physioWriteMode : "target";
    if (mode === "target" && CurrentState && stateKey) {
        CurrentState[stateKey] = val;
    }
    if (pddKey && typeof window !== "undefined") {
        window[pddKey] = val;
    }
}

/**
 * Builds the Physiology, ABG, Arrhythmia, and Airway overrides sub-tab.
 * @param {HTMLElement} host Body container.
 */
function RenderDebugPhysioTab(host) {
    var dbg = EnsureDebugState();
    var bar = uiEl("div", { cls: "dbg-toolbar" });
    var modeSel = uiSelect("dbgPhysMode", [
        { v: "target", t: "Mode: Target + Instant (CurrentState + PddBase)" },
        { v: "impulse", t: "Mode: Transient Impulse (Pdd only)" }
    ], dbg.physioWriteMode || "target", function () {
        dbg.physioWriteMode = modeSel.value;
    });
    bar.appendChild(modeSel);
    bar.appendChild(uiBtn(null, "ROSC / Sinus", true, function () {
        if (!DebugEnsureActivePatient()) return;
        SimState.hemo.dead = false;
        SimState.hemo.peaActive = false;
        SimState.hemo.pulselessVtach = false;
        SimState.hemo.arrestSec = 0;
        SimState.hemo.organDebt = 0;
        CurrentState.rhythm = "Sinus1";
        CurrentState.baseHr = 78;
        CurrentState.spRate = 78;
        CurrentState.baseAbpS = 118;
        CurrentState.baseAbpD = 72;
        CurrentState.baseAbpM = Math.round((118 + 2 * 72) / 3);
        PddHr = 78; PddBaseHr = 78; PddBaseSpRate = 78;
        PddAbpS = 118; PddAbpD = 72; PddAbpM = CurrentState.baseAbpM;
        PddBaseAbpS = 118; PddBaseAbpD = 72; PddBaseAbpM = CurrentState.baseAbpM;
        UserDoingCprFlag = false;
        SetDebugStatusMsg("Restored Sinus1 with perfusing BP");
    }, "dbg-btn"));
    host.appendChild(bar);

    var scroller = uiEl("div", { cls: "dbg-scroll desktopScroll" });
    host.appendChild(scroller);

    function makeNumControl(label, initVal, onSet) {
        var inp = uiEl("input", { type: "number", cls: "dbg-input dbg-num-sm" });
        inp.step = "any";
        inp.value = Number.isFinite(initVal) ? String(Math.round(initVal * 100) / 100) : "0";
        return uiEl("div", { cls: "dbg-field" }, [
            uiEl("span", { cls: "dbg-field-lbl", text: label }),
            inp,
            uiBtn(null, "Set", true, function () {
                if (!DebugEnsureActivePatient()) return;
                var n = parseFloat(inp.value);
                if (!Number.isFinite(n)) return;
                onSet(n);
                if (typeof UpdateNumberDisplay === "function") UpdateNumberDisplay();
                SetDebugStatusMsg("Set " + label + " = " + n);
            }, "dbg-btn")
        ]);
    }

    var hemoCard = uiEl("div", { cls: "dbg-group" }, [uiEl("div", { cls: "dbg-group-hdr", text: "Hemodynamics (MAP auto-calculated from S and D)" })]);
    var hemoGrid = uiEl("div", { cls: "dbg-grid" });
    hemoGrid.appendChild(makeNumControl("HR (bpm)", PddHr, function (n) {
        DebugApplyVital("baseHr", "PddBaseHr", Math.max(0, Math.min(250, n)));
        if (dbg.physioWriteMode === "target" && CurrentState) CurrentState.spRate = n;
        PddHr = Math.max(0, Math.min(250, n));
    }));
    hemoGrid.appendChild(makeNumControl("SBP (mmHg)", PddAbpS, function (n) {
        var s = Math.max(20, Math.min(280, Math.round(n)));
        var d = Math.round(CurrentState ? CurrentState.baseAbpD : PddAbpD);
        var m = Math.round((s + 2 * d) / 3);
        DebugApplyVital("baseAbpS", "PddBaseAbpS", s);
        DebugApplyVital("baseAbpM", "PddBaseAbpM", m);
        PddAbpS = s; PddAbpM = m;
    }));
    hemoGrid.appendChild(makeNumControl("DBP (mmHg)", PddAbpD, function (n) {
        var d = Math.max(10, Math.min(180, Math.round(n)));
        var s = Math.round(CurrentState ? CurrentState.baseAbpS : PddAbpS);
        var m = Math.round((s + 2 * d) / 3);
        DebugApplyVital("baseAbpD", "PddBaseAbpD", d);
        DebugApplyVital("baseAbpM", "PddBaseAbpM", m);
        PddAbpD = d; PddAbpM = m;
    }));
    hemoGrid.appendChild(makeNumControl("CVP (mmHg)", PddCvp, function (n) {
        DebugApplyVital("cvp", "PddBaseCvp", n);
        PddCvp = n;
    }));
    hemoGrid.appendChild(makeNumControl("CO (L/min)", PddCo, function (n) {
        DebugApplyVital("cardiacOutput", "PddBaseCo", Math.max(0, n));
        PddCo = Math.max(0, n);
    }));
    hemoGrid.appendChild(makeNumControl("Temp (C)", PrpTemperature, function (n) {
        DebugApplyVital("temperature", "PrpTemperature", Math.max(25, Math.min(44, n)));
    }));
    hemoCard.appendChild(hemoGrid);
    scroller.appendChild(hemoCard);

    var rCard = uiEl("div", { cls: "dbg-group" }, [uiEl("div", { cls: "dbg-group-hdr", text: "ECG Rhythm and Arrest Flags" })]);
    var rRow = uiEl("div", { cls: "dbg-toolbar dbg-toolbar-tight" });
    var rSel = uiSelect("dbgRhythmSel", DEBUG_RHYTHMS, (CurrentState && CurrentState.rhythm) || "Sinus1", function () {
        if (!DebugEnsureActivePatient()) return;
        CurrentState.rhythm = rSel.value;
        SetDebugStatusMsg("Rhythm = " + rSel.value);
    });
    rRow.appendChild(rSel);
    rRow.appendChild(uiCheck("dbgPea", "PEA", SimState.hemo.peaActive, function (e) {
        if (!DebugEnsureActivePatient()) return;
        SimState.hemo.peaActive = e.target.checked;
        SetDebugStatusMsg("PEA = " + e.target.checked);
    }));
    rRow.appendChild(uiCheck("dbgPvt", "Pulseless VT", SimState.hemo.pulselessVtach, function (e) {
        if (!DebugEnsureActivePatient()) return;
        SimState.hemo.pulselessVtach = e.target.checked;
        if (e.target.checked) CurrentState.rhythm = "Vtach3";
        SetDebugStatusMsg("Pulseless VT = " + e.target.checked);
    }));
    rRow.appendChild(uiCheck("dbgDead", "Dead", SimState.hemo.dead, function (e) {
        if (!DebugEnsureActivePatient()) return;
        SimState.hemo.dead = e.target.checked;
        SetDebugStatusMsg("Dead = " + e.target.checked);
    }));
    rRow.appendChild(uiCheck("dbgCpr", "CPR", UserDoingCprFlag, function (e) {
        if (!DebugEnsureActivePatient()) return;
        UserDoingCprFlag = e.target.checked;
        SetDebugStatusMsg("CPR = " + e.target.checked);
    }));
    rCard.appendChild(rRow);
    scroller.appendChild(rCard);

    var abgCard = uiEl("div", { cls: "dbg-group" }, [uiEl("div", { cls: "dbg-group-hdr", text: "ABG and Labs" })]);
    var abgGrid = uiEl("div", { cls: "dbg-grid" });
    abgGrid.appendChild(makeNumControl("pH", PrpArtPh, function (n) { PrpArtPh = n; }));
    abgGrid.appendChild(makeNumControl("PaCO2", PrpArtPco2, function (n) { PrpArtPco2 = n; }));
    abgGrid.appendChild(makeNumControl("PaO2", PrpArtPo2, function (n) { PrpArtPo2 = n; }));
    abgGrid.appendChild(makeNumControl("HCO3", PrpArtBicarb, function (n) { PrpArtBicarb = n; if (CurrentState) CurrentState.baseBicarb = n; }));
    abgGrid.appendChild(makeNumControl("K+", PrpPotassium, function (n) { PrpPotassium = n; if (CurrentState) CurrentState.basePot = n; }));
    abgGrid.appendChild(makeNumControl("Hct (%)", PrpHct, function (n) { PrpHct = n; if (CurrentState) CurrentState.hct = n; }));
    abgGrid.appendChild(makeNumControl("Lactate", SimState.abg.lactate, function (n) { SimState.abg.lactate = n; }));
    abgGrid.appendChild(makeNumControl("BE", SimState.abg.baseExcess, function (n) { SimState.abg.baseExcess = n; }));
    abgGrid.appendChild(makeNumControl("Glucose", PrpGlucose, function (n) { PrpGlucose = n; if (CurrentState) CurrentState.glucose = n; }));
    abgCard.appendChild(abgGrid);
    scroller.appendChild(abgCard);

    var awCard = uiEl("div", { cls: "dbg-group" }, [uiEl("div", { cls: "dbg-group-hdr", text: "Airway and Gas" })]);
    var awRow = uiEl("div", { cls: "dbg-toolbar dbg-toolbar-tight" });
    var awSel = uiSelect("dbgAwSel", ["none", "lma", "tube", "crico"], UserAirwayStr || "none", function () {
        if (!DebugEnsureActivePatient()) return;
        UserAirwayStr = awSel.value;
        SetDebugStatusMsg("Airway = " + awSel.value);
    });
    var tubeSel = uiSelect("dbgTubeSel", ["noTube", "tubeInTrachea", "tubeAboveCords", "tubeInEsophagus", "tubeInRightMainstem"], PrpTubeStatusStr || "noTube", function () {
        if (!DebugEnsureActivePatient()) return;
        PrpTubeStatusStr = tubeSel.value;
        SetDebugStatusMsg("Tube = " + tubeSel.value);
    });
    awRow.appendChild(awSel);
    awRow.appendChild(tubeSel);
    awRow.appendChild(uiCheck("dbgPneumo", "Pneumothorax", Boolean(SimState.resp.pneumothorax), function (e) {
        if (!DebugEnsureActivePatient()) return;
        SimState.resp.pneumothorax = e.target.checked;
        SetDebugStatusMsg("Pneumothorax = " + e.target.checked);
    }));
    awRow.appendChild(uiCheck("dbgAspir", "Aspirated", Boolean(SimState.airway.aspirated), function (e) {
        if (!DebugEnsureActivePatient()) return;
        SimState.airway.aspirated = e.target.checked;
        SetDebugStatusMsg("Aspirated = " + e.target.checked);
    }));
    awCard.appendChild(awRow);
    var awGrid = uiEl("div", { cls: "dbg-grid" });
    awGrid.appendChild(makeNumControl("SpO2 (%)", PrpSpO2, function (n) { PrpSpO2 = Math.max(0, Math.min(100, n)); }));
    awGrid.appendChild(makeNumControl("EtCO2", PrpEtCO2, function (n) { PrpEtCO2 = Math.max(0, n); }));
    awGrid.appendChild(makeNumControl("Laryngospasm", SimState.airway.laryngospasm || 0, function (n) { SimState.airway.laryngospasm = Math.max(0, Math.min(1, n)); }));
    awGrid.appendChild(makeNumControl("Spont Effort", SimState.resp.spontEffort || 0, function (n) { SimState.resp.spontEffort = Math.max(0, Math.min(1, n)); }));
    awGrid.appendChild(makeNumControl("PAP S", PddPapS, function (n) { DebugApplyVital("papS", "PddBasePapS", Math.max(0, n)); PddPapS = Math.max(0, n); }));
    awGrid.appendChild(makeNumControl("PAP D", PddPapD, function (n) { DebugApplyVital("papD", "PddBasePapD", Math.max(0, n)); PddPapD = Math.max(0, n); }));
    awGrid.appendChild(makeNumControl("PAP M", PddPapM, function (n) { DebugApplyVital("papM", "PddBasePapM", Math.max(0, n)); PddPapM = Math.max(0, n); }));
    awGrid.appendChild(makeNumControl("PCWP", PddPapW, function (n) { DebugApplyVital("papW", "PddBasePapW", Math.max(0, n)); PddPapW = Math.max(0, n); }));
    awGrid.appendChild(makeNumControl("ST II (mm)", (CurrentState && CurrentState.stSegII) || 0, function (n) { if (CurrentState) CurrentState.stSegII = n; }));
    awCard.appendChild(awGrid);
    scroller.appendChild(awCard);

    var rawKeys = (typeof StateDefault !== "undefined" && StateDefault) ? Object.keys(StateDefault) : [];
    if (rawKeys.length > 0) {
        var rawCard = uiEl("div", { cls: "dbg-group" }, [uiEl("div", { cls: "dbg-group-hdr", text: "Raw CurrentState Key (Auto-Discovered from StateDefault)" })]);
        var rawRow = uiEl("div", { cls: "dbg-toolbar dbg-toolbar-tight" });
        var rawSel = uiSelect("dbgRawStateKey", rawKeys, rawKeys[0], function () {
            if (CurrentState && CurrentState[rawSel.value] !== undefined) {
                rawValIn.value = JSON.stringify(CurrentState[rawSel.value]);
            }
        });
        var rawValIn = uiEl("input", { type: "text", cls: "dbg-input dbg-grow", placeholder: "JSON or string value" });
        if (CurrentState && CurrentState[rawKeys[0]] !== undefined) {
            rawValIn.value = JSON.stringify(CurrentState[rawKeys[0]]);
        }
        rawRow.appendChild(rawSel);
        rawRow.appendChild(rawValIn);
        rawRow.appendChild(uiBtn(null, "Apply", true, function () {
            if (!DebugEnsureActivePatient()) return;
            var k = rawSel.value;
            try {
                var pv = JSON.parse(rawValIn.value);
                if (typeof pv === "number" && !Number.isFinite(pv)) return;
                CurrentState[k] = pv;
            } catch (e) {
                CurrentState[k] = rawValIn.value;
            }
            SetDebugStatusMsg("CurrentState." + k + " updated");
        }, "dbg-btn"));
        rawCard.appendChild(rawRow);
        scroller.appendChild(rawCard);
    }
}

/**
 * Builds the Time, Surgical Phase, Populated Debrief, Timeline, and Export testing sub-tab.
 * @param {HTMLElement} host Body container.
 */
function RenderDebugTimeTab(host) {
    var scroller = uiEl("div", { cls: "dbg-scroll desktopScroll" });
    host.appendChild(scroller);

    var infoCard = uiEl("div", { cls: "dbg-group" }, [
        uiEl("div", { cls: "dbg-group-hdr", text: "Simulation Clock and Fast-Forward (Sim Time)" }),
        uiEl("div", { cls: "dbg-mono dbg-meta-line", text: "Clock: " + (typeof MakeTimeStr === "function" ? MakeTimeStr() : (CaseTimeInSec + "s")) + " | PkTimeScale: " + PkTimeScale + " | GasTimeScale: " + GasTimeScale + " | Phase: " + (UserSurgeonModeStr || "waitingForPrep") })
    ]);
    var stepRow = uiEl("div", { cls: "dbg-toolbar dbg-toolbar-tight" });
    var steps = [1, 10, 30, 60, 300];
    for (var i = 0; i < steps.length; i++) {
        (function (s) {
            stepRow.appendChild(uiBtn(null, s >= 60 ? ("+" + (s / 60) + " min") : ("+" + s + " s"), true, function () {
                DebugFastForward(s);
            }, "dbg-btn"));
        })(steps[i]);
    }
    infoCard.appendChild(stepRow);
    scroller.appendChild(infoCard);

    var phaseCard = uiEl("div", { cls: "dbg-group" }, [uiEl("div", { cls: "dbg-group-hdr", text: "Surgical Phase Jump" })]);
    var phaseRow = uiEl("div", { cls: "dbg-toolbar dbg-toolbar-tight dbg-wrap" });
    for (var p = 0; p < DEBUG_SURG_PHASES.length; p++) {
        (function (ph) {
            phaseRow.appendChild(uiBtn(null, ph, true, function () {
                if (!DebugEnsureActivePatient()) return;
                UserSurgeonModeStr = ph;
                if (SimState && SimState.case) SimState.case.surgicalPhase = ph;
                SurgeonStartTime = CaseTimeInSec;
                if (typeof UpdateEhrHeader === "function") UpdateEhrHeader();
                SetDebugStatusMsg("Phase = " + ph);
            }, "dbg-btn"));
        })(DEBUG_SURG_PHASES[p]);
    }
    phaseCard.appendChild(phaseRow);
    scroller.appendChild(phaseCard);

    var debCard = uiEl("div", { cls: "dbg-group" }, [uiEl("div", { cls: "dbg-group-hdr", text: "Debrief, Timeline, and Download Testing" })]);
    var debRow1 = uiEl("div", { cls: "dbg-toolbar dbg-toolbar-tight dbg-wrap" });
    debRow1.appendChild(uiBtn(null, "Seed Populated Case Data", true, DebugSeedPopulatedSession, "dbg-btn dbg-btn-warn"));
    debRow1.appendChild(uiBtn(null, "Preview Debrief (Current)", true, function () { DebugPreviewDebrief(0); }, "dbg-btn"));
    debRow1.appendChild(uiBtn(null, "Preview Debrief (Pass)", true, function () { DebugPreviewDebrief(1); }, "dbg-btn"));
    debRow1.appendChild(uiBtn(null, "Preview Debrief (Fail)", true, function () { DebugPreviewDebrief(-1); }, "dbg-btn"));
    debCard.appendChild(debRow1);

    var debRow2 = uiEl("div", { cls: "dbg-toolbar dbg-toolbar-tight dbg-wrap" });
    debRow2.appendChild(uiBtn(null, "Download Log (.txt)", true, function () {
        if (!DebugEnsureActivePatient()) return;
        if (typeof DownloadCaseLog === "function") DownloadCaseLog();
        SetDebugStatusMsg("Triggered DownloadCaseLog()");
    }, "dbg-btn"));
    debRow2.appendChild(uiBtn(null, "Export Timeline (.json)", true, function () {
        if (!DebugEnsureActivePatient()) return;
        if (typeof DownloadTimelineFile === "function") DownloadTimelineFile("json");
        SetDebugStatusMsg("Triggered timeline JSON download");
    }, "dbg-btn"));
    debRow2.appendChild(uiBtn(null, "Export Timeline (.csv)", true, function () {
        if (!DebugEnsureActivePatient()) return;
        if (typeof DownloadTimelineFile === "function") DownloadTimelineFile("csv");
        SetDebugStatusMsg("Triggered timeline CSV download");
    }, "dbg-btn"));
    debCard.appendChild(debRow2);

    var debRow3 = uiEl("div", { cls: "dbg-toolbar dbg-toolbar-tight dbg-wrap" });
    debRow3.appendChild(uiBtn(null, "Open Trend Chart", true, function () {
        if (!DebugEnsureActivePatient()) return;
        if (typeof CloseOverlay === "function") CloseOverlay();
        if (typeof SwitchWorkspaceTab === "function") SwitchWorkspaceTab("chart", "trend");
    }, "dbg-btn"));
    debRow3.appendChild(uiBtn(null, "Open Case Log", true, function () {
        if (!DebugEnsureActivePatient()) return;
        if (typeof CloseOverlay === "function") CloseOverlay();
        if (typeof SwitchWorkspaceTab === "function") SwitchWorkspaceTab("chart", "log");
    }, "dbg-btn"));
    debRow3.appendChild(uiBtn(null, "Open POC Labs", true, function () {
        if (!DebugEnsureActivePatient()) return;
        if (typeof CloseOverlay === "function") CloseOverlay();
        if (typeof SwitchWorkspaceTab === "function") SwitchWorkspaceTab("chart", "labs");
    }, "dbg-btn"));
    debCard.appendChild(debRow3);
    scroller.appendChild(debCard);
}

/**
 * Builds the Circuit Faults, Equipment, and IEC 60601-1-8 Alarm Testing sub-tab.
 * @param {HTMLElement} host Body container.
 */
function RenderDebugFaultsTab(host) {
    var scroller = uiEl("div", { cls: "dbg-scroll desktopScroll" });
    host.appendChild(scroller);

    var faultCard = uiEl("div", { cls: "dbg-group" }, [uiEl("div", { cls: "dbg-group-hdr", text: "Circuit and Vaporizer Faults" })]);
    var knownFaults = [
        "disconnect",
        "exhaustedAbsorbent",
        "vaporizerEmpty",
        "o2SupplyLow",
        "sampleLineOccluded",
        "waterTrapFull",
        "ecgLeadsOff",
        "spo2SensorOff",
        "tempProbeUnplugged"
    ];
    var existingMap = (SimState && SimState.vent && SimState.vent.circuitFaults) ? SimState.vent.circuitFaults : {};
    var exKeys = Object.keys(existingMap);
    for (var ek = 0; ek < exKeys.length; ek++) {
        if (knownFaults.indexOf(exKeys[ek]) === -1) knownFaults.push(exKeys[ek]);
    }

    var fRow = uiEl("div", { cls: "dbg-toolbar dbg-toolbar-tight dbg-wrap" });
    for (var fi = 0; fi < knownFaults.length; fi++) {
        (function (fk) {
            var activeNow = (typeof HasCircuitFault === "function") ? HasCircuitFault(fk) : Boolean(existingMap[fk]);
            fRow.appendChild(uiCheck("dbgFault_" + fk, fk, activeNow, function (e) {
                if (!DebugEnsureActivePatient()) return;
                if (e.target.checked) {
                    if (typeof AddCircuitFault === "function") AddCircuitFault(fk);
                } else {
                    if (typeof ClearCircuitFault === "function") ClearCircuitFault(fk);
                }
                SetDebugStatusMsg("Fault " + fk + " = " + e.target.checked);
            }));
        })(knownFaults[fi]);
    }
    fRow.appendChild(uiBtn(null, "Clear All Faults", true, function () {
        if (typeof ClearAllCircuitFaults === "function") ClearAllCircuitFaults();
        SetDebugStatusMsg("Cleared all circuit faults");
        var layer = $("divOverlayLayer");
        if (layer) RenderDebugOverlay(layer);
    }, "dbg-btn"));
    faultCard.appendChild(fRow);

    var customRow = uiEl("div", { cls: "dbg-toolbar dbg-toolbar-tight" });
    var customFaultIn = uiEl("input", { type: "text", cls: "dbg-input dbg-grow", placeholder: "Custom fault key (future)" });
    customRow.appendChild(customFaultIn);
    customRow.appendChild(uiBtn(null, "Add Fault", true, function () {
        var k = (customFaultIn.value || "").trim();
        if (!k || !DebugEnsureActivePatient()) return;
        if (typeof AddCircuitFault === "function") AddCircuitFault(k);
        SetDebugStatusMsg("Added fault: " + k);
        var layer = $("divOverlayLayer");
        if (layer) RenderDebugOverlay(layer);
    }, "dbg-btn"));
    faultCard.appendChild(customRow);
    scroller.appendChild(faultCard);

    var eqCard = uiEl("div", { cls: "dbg-group" }, [uiEl("div", { cls: "dbg-group-hdr", text: "Monitors and Equipment" })]);
    var eqRow = uiEl("div", { cls: "dbg-toolbar dbg-toolbar-tight dbg-wrap" });
    eqRow.appendChild(uiCheck("dbgConn", "Monitor", UserConnectedFlag, function (e) { UserConnectedFlag = e.target.checked; }));
    eqRow.appendChild(uiCheck("dbgArt", "Art-Line", UserInsertedArtLineFlag, function (e) { UserInsertedArtLineFlag = e.target.checked; }));
    eqRow.appendChild(uiCheck("dbgCvp", "CVP", UserInsertedCvpFlag, function (e) { UserInsertedCvpFlag = e.target.checked; }));
    eqRow.appendChild(uiCheck("dbgPa", "PA Cath", UserInsertedPaCathFlag, function (e) { UserInsertedPaCathFlag = e.target.checked; }));
    eqRow.appendChild(uiCheck("dbgFoley", "Foley", UserInsertedFoleyFlag, function (e) { UserInsertedFoleyFlag = e.target.checked; }));
    eqRow.appendChild(uiCheck("dbgChest", "Chest Tube", UserInsertedChestTubeFlag, function (e) { UserInsertedChestTubeFlag = e.target.checked; }));
    eqRow.appendChild(uiCheck("dbgEeg", "EEG Leads", Boolean(SimState.neuro && SimState.neuro.electrodesPlaced), function (e) { if (SimState.neuro) SimState.neuro.electrodesPlaced = e.target.checked; }));
    eqRow.appendChild(uiBtn(null, "O2 Flush 2s", true, function () {
        if (!DebugEnsureActivePatient()) return;
        UserO2FlushSec = 2;
        SetDebugStatusMsg("O2 flush set to 2 s");
    }, "dbg-btn"));
    eqCard.appendChild(eqRow);
    scroller.appendChild(eqCard);

    var alCard = uiEl("div", { cls: "dbg-group" }, [uiEl("div", { cls: "dbg-group-hdr", text: "IEC 60601-1-8 Alarm Audio, Triggers, and Active List" })]);
    var alRow = uiEl("div", { cls: "dbg-toolbar dbg-toolbar-tight dbg-wrap" });
    var alCats = (typeof IEC_MELODIES !== "undefined") ? Object.keys(IEC_MELODIES) : ["general", "oxygen", "cardiac", "ventilation", "temperature", "perfusion"];
    var alCatSel = uiSelect("dbgAlCat", alCats, "cardiac");
    alRow.appendChild(alCatSel);
    alRow.appendChild(uiBtn(null, "Play High", true, function () {
        if (typeof PlayIecAlarmBurst === "function") PlayIecAlarmBurst(alCatSel.value, "high");
        SetDebugStatusMsg("Played high " + alCatSel.value);
    }, "dbg-btn dbg-btn-warn"));
    alRow.appendChild(uiBtn(null, "Play Med", true, function () {
        if (typeof PlayIecAlarmBurst === "function") PlayIecAlarmBurst(alCatSel.value, "medium");
        SetDebugStatusMsg("Played medium " + alCatSel.value);
    }, "dbg-btn"));
    alRow.appendChild(uiBtn(null, "Play Low", true, function () {
        if (typeof PlayIecAlarmBurst === "function") PlayIecAlarmBurst(alCatSel.value, "low");
        SetDebugStatusMsg("Played low " + alCatSel.value);
    }, "dbg-btn"));
    alRow.appendChild(uiBtn(null, "Clear Acks", true, function () {
        if (SimState && SimState.alarms) {
            SimState.alarms.ackedKeys = {};
            SimState.alarms.pausedUntilSec = 0;
        }
        if (typeof UpdateAlarms === "function") UpdateAlarms();
        SetDebugStatusMsg("Cleared alarm acks and silence");
    }, "dbg-btn"));
    alRow.appendChild(uiBtn(null, "Eval Alarms", true, function () {
        if (typeof UpdateAlarms === "function") UpdateAlarms();
        SetDebugStatusMsg("Evaluated alarms");
        renderAlarmList();
    }, "dbg-btn"));
    alCard.appendChild(alRow);

    var trigRow = uiEl("div", { cls: "dbg-toolbar dbg-toolbar-tight dbg-wrap" });
    trigRow.appendChild(uiBtn(null, "Trig Hypoxia 82%", true, function () {
        if (!DebugEnsureActivePatient()) return;
        PrpSpO2 = 82;
        if (typeof UpdateNumberDisplay === "function") UpdateNumberDisplay();
        if (typeof UpdateAlarms === "function") UpdateAlarms();
        renderAlarmList();
        SetDebugStatusMsg("Triggered SpO2 82%");
    }, "dbg-btn dbg-btn-warn"));
    trigRow.appendChild(uiBtn(null, "Trig MAP 48", true, function () {
        if (!DebugEnsureActivePatient()) return;
        CurrentState.baseAbpS = 68; CurrentState.baseAbpD = 38; CurrentState.baseAbpM = 48;
        PddAbpS = 68; PddAbpD = 38; PddAbpM = 48;
        PddBaseAbpS = 68; PddBaseAbpD = 38; PddBaseAbpM = 48;
        if (typeof UpdateNumberDisplay === "function") UpdateNumberDisplay();
        if (typeof UpdateAlarms === "function") UpdateAlarms();
        renderAlarmList();
        SetDebugStatusMsg("Triggered MAP 48 mmHg");
    }, "dbg-btn dbg-btn-warn"));
    trigRow.appendChild(uiBtn(null, "Trig Apnea", true, function () {
        if (!DebugEnsureActivePatient()) return;
        PrpMonRr = 0; PrpEtCO2 = 0;
        if (SimState && SimState.alarms) { SimState.alarms.apneaSec = 30; SimState.alarms.co2ApneaSec = 30; }
        if (typeof UpdateAlarms === "function") UpdateAlarms();
        renderAlarmList();
        SetDebugStatusMsg("Triggered Apnea (30 s)");
    }, "dbg-btn dbg-btn-warn"));
    trigRow.appendChild(uiBtn(null, "Trig ST +2.5", true, function () {
        if (!DebugEnsureActivePatient()) return;
        CurrentState.stSegII = 2.5;
        if (typeof UpdateAlarms === "function") UpdateAlarms();
        renderAlarmList();
        SetDebugStatusMsg("Triggered ST II +2.5 mm");
    }, "dbg-btn dbg-btn-warn"));
    trigRow.appendChild(uiBtn(null, "Trig K+ 6.8", true, function () {
        if (!DebugEnsureActivePatient()) return;
        PrpPotassium = 6.8;
        CurrentState.basePot = 6.8;
        SetDebugStatusMsg("Triggered K+ 6.8");
    }, "dbg-btn dbg-btn-warn"));
    trigRow.appendChild(uiBtn(null, "Trig Cyan Low", true, function () {
        if (!DebugEnsureActivePatient()) return;
        CurrentState.spSignal = 1;
        CurrentState.rhythm = "Bigeminy";
        if (typeof AddCircuitFault === "function") AddCircuitFault("waterTrapFull");
        if (typeof UpdateNumberDisplay === "function") UpdateNumberDisplay();
        if (typeof UpdateAlarms === "function") UpdateAlarms();
        renderAlarmList();
        SetDebugStatusMsg("Triggered cyan low-priority advisories");
    }, "dbg-btn"));
    trigRow.appendChild(uiBtn(null, "Trig Multi-Cat", true, function () {
        if (!DebugEnsureActivePatient()) return;
        CurrentState.baseHr = 128; PddBaseHr = 128; PddHr = 128;
        CurrentState.temperature = 35.1; PrpTemperature = 35.1;
        if (SimState && SimState.gas) SimState.gas.fiCo2 = 8;
        UserConnectedFlag = true;
        if (typeof UpdateNumberDisplay === "function") UpdateNumberDisplay();
        if (typeof UpdateAlarms === "function") UpdateAlarms();
        renderAlarmList();
        SetDebugStatusMsg("Triggered cardiac + temp + ventilation medium alarms");
    }, "dbg-btn"));
    trigRow.appendChild(uiBtn(null, "Trig Cautery (4s)", true, function () {
        if (!DebugEnsureActivePatient()) return;
        if (typeof EnsurePhysState === "function") EnsurePhysState();
        if (SimState && SimState.hemo && SimState.hemo.arrhythmia) {
            SimState.hemo.arrhythmia.cauteryManualSec = 4;
            SimState.hemo.arrhythmia.artfActive = true;
            SimState.hemo.arrhythmia.artfIntensity = 0.95;
            SimState.hemo.arrhythmia.artfReason = "Electrocautery";
        }
        if (SimState && SimState.neuro) SimState.neuro.cauteryArtifact = true;
        if (typeof UpdateAlarms === "function") UpdateAlarms();
        renderAlarmList();
        SetDebugStatusMsg("Triggered surgical electrocautery artifact (4 s)");
    }, "dbg-btn"));
    alCard.appendChild(trigRow);

    var alList = uiEl("div", { cls: "dbg-active-box" });
    alCard.appendChild(alList);
    scroller.appendChild(alCard);

    function renderAlarmList() {
        alList.innerHTML = "";
        var list = (typeof ActiveAlarms !== "undefined" && Array.isArray(ActiveAlarms)) ? ActiveAlarms : [];
        if (list.length === 0) {
            alList.appendChild(uiEl("span", { cls: "dbg-ro", text: "No active alarms." }));
            return;
        }
        for (var i = 0; i < list.length; i++) {
            var a = list[i];
            if (!a) continue;
            var tagCls = a.prio === "high" ? "dbg-tag-fail" : (a.prio === "medium" ? "dbg-tag-warn" : "dbg-tag-low");
            alList.appendChild(uiEl("div", { cls: "dbg-active-row" }, [
                uiEl("span", { cls: "dbg-tag " + tagCls, text: String(a.prio || "low").toUpperCase() }),
                uiEl("span", { cls: "dbg-mono", text: (a.arrCode ? "[" + a.arrCode + " r" + a.arrRank + "] " : "") + (a.msg || a.key || "") })
            ]));
        }
    }

    renderAlarmList();
}

/**
 * Updates the pinned live mini telemetry bar inside the debug overlay during the 1 Hz tick.
 */
function RefreshDebugSuiteLive() {
    if (!_dbgUiRefs.liveVals) return;
    var cat = (typeof GetPatientAgeCategory === "function" && CurrentCase) ? GetPatientAgeCategory(CurrentCase.leanBodyMass || 70) : "none";
    var wt = (CurrentCase && CurrentCase.leanBodyMass) ? (CurrentCase.leanBodyMass + " kg") : "--";
    var dbg = EnsureDebugState();
    var actCrises = 0;
    if (dbg && Array.isArray(dbg.activeIncidents)) {
        for (var i = 0; i < dbg.activeIncidents.length; i++) {
            if (dbg.activeIncidents[i] && dbg.activeIncidents[i].status === "active") actCrises += 1;
        }
    }
    var pausedTxt = (typeof IsSimPaused === "function" && IsSimPaused()) ? " | PAUSED" : "";
    var clockTxt = (typeof MakeTimeStr === "function") ? MakeTimeStr() : (Math.floor(CaseTimeInSec || 0) + "s");
    _dbgUiRefs.liveVals.textContent =
        cat.toUpperCase() + " " + wt +
        " | HR " + DebugFmtNum(PddHr, 0) +
        " | MAP " + DebugFmtNum(PddAbpM, 0) +
        " | SpO2 " + DebugFmtNum(PrpSpO2, 0) +
        " | EtCO2 " + DebugFmtNum(PrpEtCO2, 0) +
        " | xMAC " + DebugFmtNum(PrpMac, 2) +
        " | Crises " + actCrises +
        " | " + clockTxt + pausedTxt;
}

/**
 * Renders the hidden Debug Suite overlay into the shared overlay host.
 * @param {HTMLElement} layer Overlay host element (#divOverlayLayer).
 */
function RenderDebugOverlay(layer) {
    var dbg = EnsureDebugState();
    if (!layer || !dbg || !dbg.unlocked) return;

    layer.innerHTML = "";
    var panel = uiEl("div", { cls: "dbg-panel" });

    var statusSpan = uiEl("span", { cls: "dbg-status", text: dbg.lastActionMsg || "" });
    _dbgUiRefs.status = statusSpan;

    var hdr = uiEl("div", { cls: "overlay-hdr dbg-hdr" }, [
        uiEl("span", { cls: "overlay-title", text: "Debug Suite (Session Only)" }),
        statusSpan,
        uiBtn(null, "Close", true, CloseOverlay, "overlay-close-btn")
    ]);
    panel.appendChild(hdr);

    var presetRow = uiEl("div", { cls: "dbg-preset-row" }, [
        uiEl("span", { cls: "dbg-preset-lbl", text: "Launch Patient:" })
    ]);
    for (var pi = 0; pi < DEBUG_PATIENT_PRESETS.length; pi++) {
        (function (pr) {
            presetRow.appendChild(uiBtn(null, pr.label, true, function () {
                DebugLaunchPresetPatient(pr.key);
            }, "dbg-btn"));
        })(DEBUG_PATIENT_PRESETS[pi]);
    }
    panel.appendChild(presetRow);

    var subTabs = [
        ["state", "State"],
        ["crises", "Crises"],
        ["drugs", "Drugs"],
        ["physio", "Physio"],
        ["time", "Time + Debrief"],
        ["faults", "Faults + Alarms"]
    ];
    var tabBar = uiEl("div", { cls: "dbg-tab-bar" });
    var body = uiEl("div", { cls: "dbg-body" });

    function renderActiveSubTab() {
        body.innerHTML = "";
        var cur = dbg.activeSubTab || "state";
        var btns = tabBar.querySelectorAll("button");
        for (var bi = 0; bi < btns.length; bi++) {
            var k = btns[bi].getAttribute("data-dbg-tab");
            btns[bi].className = "dbg-tab-btn" + (k === cur ? " is-active" : "");
        }
        if (cur === "state") RenderDebugStateTab(body);
        else if (cur === "crises") RenderDebugCrisesTab(body);
        else if (cur === "drugs") RenderDebugDrugsTab(body);
        else if (cur === "physio") RenderDebugPhysioTab(body);
        else if (cur === "time") RenderDebugTimeTab(body);
        else if (cur === "faults") RenderDebugFaultsTab(body);
        RefreshDebugSuiteLive();
    }

    for (var ti = 0; ti < subTabs.length; ti++) {
        (function (key, lbl) {
            var b = uiEl("button", {
                type: "button",
                cls: "dbg-tab-btn",
                text: lbl,
                on: {
                    click: function () {
                        dbg.activeSubTab = key;
                        renderActiveSubTab();
                    }
                }
            });
            b.setAttribute("data-dbg-tab", key);
            tabBar.appendChild(b);
        })(subTabs[ti][0], subTabs[ti][1]);
    }
    panel.appendChild(tabBar);
    panel.appendChild(body);

    var liveVals = uiEl("span", { cls: "dbg-mono", text: "" });
    _dbgUiRefs.liveVals = liveVals;
    var footer = uiEl("div", { cls: "dbg-footer" }, [liveVals]);
    _dbgUiRefs.footer = footer;
    panel.appendChild(footer);

    layer.appendChild(panel);
    renderActiveSubTab();
}

if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", InitDebugSuiteGate);
    } else {
        InitDebugSuiteGate();
    }
}
