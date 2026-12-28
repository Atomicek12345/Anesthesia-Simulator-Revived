"use strict";


// 1. GLOBAL REGISTRIES + STATIC REFERENCE TABLES


var CaseData = [];
var DrugInfo = { Drugs: [] };

var IvFluidStr = [
    "None",
    "Lactated Ringers",
    "Normal saline",
    "Plasma-Lyte",
    "Albumin",
    "Packed red blood cells"
];

var DSF = [0.0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0, 5.5, 6.0, 6.5, 7.0, 8.0, 9.0, 10, 11, 12];
var ISF = [0.0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0, 1.1, 1.2, 1.3, 1.4, 1.5, 2.0, 2.5, 3.0, 4.0, 5.0];
var SEV = [0.0, 0.2, 0.4, 0.6, 0.8, 1.0, 1.2, 1.4, 1.6, 1.8, 2.0, 2.2, 2.4, 2.6, 2.8, 3.0, 4.0, 5.0, 6.0, 8.0];
var ENF = [0.0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0, 1.1, 1.2, 1.3, 1.4, 1.5, 2.0, 3.0, 4.0, 5.0];
var HAL = [0.0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0, 1.1, 1.2, 1.3, 1.4, 1.5, 2.0, 3.0, 4.0, 5.0];

var CaseDefault = {
    title: "Case X",
    format: "classic",
    badDrugs: [],
    badDrugScore: 50,
    coMin: 1.2,
    debriefMsg: "Case debriefing.",
    depthCarina: 25,
    depthCords: 18,
    depthTubeInitial: 22,
    durationPrep: 36,
    durationSurgery: 1224,
    helpFlag: true,
    imageSet: 5,
    initialSat: 96,
    leanBodyMass: 54,
    learningObj: "Case learning objectives.",
    possiblePoints: 1000,
    preopMsg: "Preoperative evaluation.",
    volAnDsp: 80,
    // Optional modifiers for dynamic / Career cases
    allergies: [],
    mhSusceptible: false,
    vo2Factor: 1.0,
    macFactor: 1.0,
    airwayReactivity: 1.0,
    technique: "general",
    requireTiva: false,
    debrief: null
};

var StateDefault = {
    name: "BASELINE",
    whatNextMsg: "Establish IV access and monitor the patient.",
    airwayStr: "nl",
    aspirateCvpMsg: "10 mL blood was aspirated from the CVP catheter.",
    baseAbpD: 80,
    baseAbpM: 92,
    baseAbpS: 140,
    baseBicarb: 23.8,
    baseHr: 92,
    basePot: 4.8,
    breathSoundsMsg: "The breath sounds are clear bilaterally.",
    cardiacOutput: 5.2,
    contPip: 28,
    cvp: 14,
    finalState: 1,
    glucose: 120,
    hct: 39,
    heartSoundsMsg: "Regular rate and rhythm, without murmurs.",
    hiCo2ProdFlag: false,
    laryTubeSuccess: 0,
    lidReflexMsg: "The lid reflex is present.",
    lmaSuccessFlag: false,
    mentalStatusMsg: "The patient is awake and responds to voice commands.",
    overdoseFlag: true,
    papD: 12,
    papM: 16,
    papS: 28,
    papW: 12,
    pulseMsg: "The pulse is strong and regular.",
    pupilsMsg: "The pupils are equal, round, and react to light.",
    rateEbl: 0,
    rateUo: 1.5,
    recordMsg: "Awake, alert, and awaiting induction.",
    rhythm: "Sinus1",
    skinMsg: "The skin is warm and dry with normal capillary refill.",
    sodium: 144,
    sat20: 95,
    sat40: 98,
    sat100: 99,
    spRate: 92,
    spSignal: 3,
    spontRr: 16,
    spontTv: 640,
    sputumAmount: 0,
    stSegII: 0.0,
    stSegV5: 0.0,
    temperature: 36.9
};

// Monitor geometry + runtime configuration constants
var HemoX0 = 3;
var SweepWidth = 315;
var TimeoutInterval = 10;
var CurrentUiScale = 1;
var MyContentHeight = 376;
var VersionStr = "modern";

var APBaseline = 62,  APLimit1 = 4,   APLimit2 = 71;
var CO2Baseline = 338, CO2Limit1 = 272, CO2Limit2 = 348;
var EcgIIBaseline = 34, EcgIILimit1 = 4, EcgIILimit2 = 48;
var EcgV5Baseline = 81, EcgV5Limit1 = 50, EcgV5Limit2 = 96;
var P1Baseline = 166,  P1Limit1 = 104, P1Limit2 = 179;
var SpO2Baseline = 250, SpO2Limit1 = 188, SpO2Limit2 = 263;

var CoHt = [], CprHt = [], ZapHt = [];


// 2. UNIFIED SIMULATION STATE TREE + DETERMINISTIC RESET FACTORY


function createDefaultSimState() {
    return {
        canvas: {
            hemoContext: null,
            respContext: null
        },
        case: {
            currentCase: null,
            currentCaseIndex: 0,
            currentState: null,
            currentStateIndex: 0,
            timeInSec: 0,
            stateStartTime: 0,
            lastOneSecUpdate: 0,
            lastTenSecUpdate: 0,
            updateOneSecCount: 0,
            timeoutId: null,
            surgeonStartTime: 0,
            surgeonStopTime: 0,
            surgeonModeStr: "waitingForPrep",
            makeIncisionFlag: false,
            running: false,
            score: 0,
            gradeStr: "Incomplete",
            surgicalPhase: "preop",
            triggeredComplications: [],
            exposedAllergens: [],
            seed: "",
            difficulty: "attending",
            templateId: "",
            specialty: "",
            surgeonTemperament: "standard",
            surgeonReq: null,
            surgeonHistory: [],
            careerLaunchOpts: null
        },
        hemo: {
            hr: 0,
            spRate: 0,
            abpS: 120,
            abpD: 80,
            abpM: 93,
            co: 5.0,
            cvp: 6,
            papS: 22,
            papD: 9,
            papM: 14,
            papW: 8,
            baseHr: 75,
            baseSpRate: 75,
            baseAbpS: 120,
            baseAbpD: 80,
            baseAbpM: 93,
            baseCvp: 6,
            basePapS: 22,
            basePapD: 9,
            basePapM: 14,
            basePapW: 8,
            baseCo: 5.0,
            deltaHr: 0,
            deltaBp: 0,
            volBp: 0,
            volHr: 0,
            volCvp: 0,
            physPhase: 0,
            hrNoise: 0,
            bpNoise: 0,
            temperature: 36.9,
            deltaTemp: 0,
            doingCprFlag: false,
            syncedFlag: false,
            defibedEnergy: 0,
            dead: false,
            peaActive: false,
            pulselessVtach: false,
            arrestCause: "",
            arrestSec: 0,
            roscSec: 0,
            organDebt: 0.0,
            deathReason: "",
            adenosinePauseSec: 0,
            cprPerfFactor: 0.0,
            postRoscGraceSec: 0
        },
        resp: {
            alvRr: 0,
            alvTv: 0,
            monPeep: 0,
            monPip: 0,
            monRr: 0,
            monTv: 0,
            mv: 0,
            respWaveStr: "nl",
            agmExpiredValid: false,
            agmNoBreathSec: 0,
            agmHoldFeN2O: 0,
            agmHoldFeDes: 0,
            agmHoldFeIso: 0,
            agmHoldFeSev: 0,
            agmHoldFeEnf: 0,
            agmHoldFeHal: 0,
            pendingFeN2O: 0,
            pendingFeDes: 0,
            pendingFeIso: 0,
            pendingFeSev: 0,
            pendingFeEnf: 0,
            pendingFeHal: 0,
            loops: {
                livePts: [],
                lastCyclePts: [],
                historyCycles: [],
                refPts: null,
                complianceScale: 1.0,
                resistanceFactor: 1.0,
                leakFraction: 0.0,
                sputumAmount: 0,
                bronchospasmFactor: 0,
                fixedObstructionFactor: 0,
                disconnected: false,
                paused: false,
                mode: "spontaneous",
                subMode: "VC-CMV",
                pip: 0,
                peep: 0,
                tv: 0,
                rr: 0,
                ieFactor: 1.0,
                spontEffort: 0,
                lbm: 70
            }
        },
        gas: {
            alvAgt: 0,
            alvDes: 0,
            alvEnf: 0,
            alvHal: 0,
            alvIso: 0,
            alvN2O: 0,
            alvO2: 16,
            alvSev: 0,
            feAgt: 0,
            feDes: 0,
            feEnf: 0,
            feHal: 0,
            feIso: 0,
            feN2O: 0,
            feO2: 16,
            feSev: 0,
            fiAgt: 0,
            fiDes: 0,
            fiEnf: 0,
            fiHal: 0,
            fiIso: 0,
            fiN2O: 0,
            fiO2: 21,
            fiSev: 0,
            fiCo2: 0,
            etCo2: 0,
            transientEtco2: 0,
            mac: 0,
            spo2: 98
        },
        abg: {
            artBicarb: 24,
            addedBicarb: 0,
            artPco2: 40,
            artPh: 7.4,
            artPo2: 95,
            glucose: 100,
            deltaGlucose: 0,
            hct: 40,
            potassium: 4.1,
            deltaPot: 0,
            deltaPotDrug: 0,
            calciumLoad: 0,
            ionizedCa: 1.2,
            actSec: 120,
            lactate: 1.0,
            baseExcess: 0.0,
            labHistory: [],
            pendingLabs: [],
            lastLabDrawSec: -1
        },
        drugs: {
            doa: 0,
            mic: 0,
            nmb: 0,
            selectedIndex: 0,
            preparedBolus: 0,
            preparedInfusion: null,
            searchText: "",
            overdosedFlag: false,
            ceStripOpen: false,
            pkRingIdx: 0,
            pkRingCount: 0,
            pkLastSampleSec: -1,
            pkRing: {
                "Propofol":       { cp: new Float32Array(60), ce: new Float32Array(60) },
                "Sufentanil":     { cp: new Float32Array(60), ce: new Float32Array(60) },
                "Fentanyl":       { cp: new Float32Array(60), ce: new Float32Array(60) },
                "Remifentanil":   { cp: new Float32Array(60), ce: new Float32Array(60) },
                "Rocuronium":     { cp: new Float32Array(60), ce: new Float32Array(60) },
                "Epinephrine":    { cp: new Float32Array(60), ce: new Float32Array(60) },
                "Phenylephrine":  { cp: new Float32Array(60), ce: new Float32Array(60) },
                "Norepinephrine": { cp: new Float32Array(60), ce: new Float32Array(60) }
            }
        },
        neuro: {
            electrodesPlaced: false,
            eegIndex: 96,
            rawTargetIndex: 96,
            burstSuppressionPct: 0,
            spectralState: "awake",
            emgArtifact: 0,
            cauteryArtifact: false,
            ketamineOffset: 0,
            n2oOpioidSparing: 0,
            subjectDrift: 0,
            suppressionPhase: 0,
            eegWaveSamples: [],
            eegPhaseAccum: 0
        },
        alarms: {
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
            lastEvalCaseSec: NaN,
            alarmVolume: 0.8,
            userLimits: null,
            behavior: {
                validationDelaySec: 2,
                escalatePersistent: false,
                neonatalO2Warn: null,
                xMacWarn: true,
                stAlarmEnabled: true
            },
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
            abpNoPulseConfirmed: false,
            spo2NoPerfConfirmed: false,
            cycleIndex: 0,
            cycleLastCaseSec: 0,
            catAudioIdx: 0,
            lastPlayedCatByPrio: {},
            xMacWashoutAcked: false,
            lastXMacDial: 0,
            arrRelearnUntilSec: 10,
            lastArrRhythm: "Sinus1",
            scioWarmupDone: false,
            scioWarmupUntilSec: -1,
            scioLastZeroSec: -1,
            scioZeroUntilSec: -1,
            prevConnected: false
        },
        fluids: {
            iv: [
                { fluidStr: "None", infusionRate: 0, bolusAmount: 0 },
                { fluidStr: "None", infusionRate: 0, bolusAmount: 0 }
            ],
            totalFluid: 0,
            totalLr: 0,
            totalNs: 0,
            totalPl: 0,
            totalAlb: 0,
            totalPrbc: 0,
            totalUo: 0,
            totalEbl: 0
        },
        airway: {
            airwayStr: "none",
            tubeStatusStr: "noTube",
            depthTubeCurrent: 0,
            adjustedHeadFlag: false,
            checkedTubeFlag: false,
            doingCricoidFlag: false,
            insertedChestTubeFlag: false,
            insertedNasalFlag: false,
            insertedOralFlag: false,
            suctionedFlag: false,
            triedFoFlag: false,
            triedLaryTubeFlag: false,
            triedLmaFlag: false
        },
        vent: {
            vaporizerStr: "Sevoflurane",
            vapStr: "SEV",
            vaporizerAmount: 0,
            carrierStr: "AIR",
            setO2Pct: 100,
            setTotalFlow: 5.0,
            o2FlushSec: 0,
            airFlow: 0,
            n2oFlow: 0,
            o2Flow: 5,
            totalFlow: 5,
            breathModeStr: "spontaneous",
            bagRr: 12,
            bagTv: 400,
            ventRr: 10,
            ventTv: 420,
            peep: 0,
            bagApl: 0,
            checkedCircuitFlag: false,
            circuitFault: null,
            circuitFaults: {},
            freshGasDeficitSec: 0,
            lastPrimaryVap: ""
        },
        monitor: {
            currentHemoWave: null,
            nextHemoWave: null,
            currentRespWave: null,
            nextRespWave: null,
            hemoSweepPosition: 0,
            respSweepPosition: 0,
            hemoCurrentPoint: 0,
            respCurrentPoint: 1,
            coCurrentPoint: -2,
            hemoCprCount: 0,
            hemoZapCount: 0,
            hemoX1: 3,
            hemoX2: 3,
            respX1: 3,
            respX2: 3,
            ecgIIY1: 35,
            ecgIIY2: 35,
            ecgV5Y1: 82,
            ecgV5Y2: 82,
            p1Y1: 166,
            p1Y2: 166,
            spo2Y1: 250,
            spo2Y2: 250,
            co2Y1: 338,
            co2Y2: 338,
            apY1: 60,
            apY2: 60,
            nbpTimer: 179,
            nbpS: 0,
            nbpD: 0,
            nbpM: 0,
            nbpInterval: 2,
            displayStr: "nbp",
            nbpModeStr: "waiting",
            connectedFlag: false,
            connectedThisCaseFlag: false,
            insertedArtLineFlag: false,
            insertedCvpFlag: false,
            insertedPaCathFlag: false,
            ecgArrCode: "",
            ecgArrPrio: "",
            synth: null
        },
        ui: {
            scroll: null,
            soundFlag: true,
            positionStr: "supine",
            aspiratedCvpFlag: false,
            calledForHelpFlag: false,
            doingIcedIvFlag: false,
            doingIcePackFlag: false,
            doingIcedLavageFlag: false,
            doingWarmBlanketFlag: false,
            doingWarmIvFlag: false,
            floodedFieldFlag: false,
            insertedFoleyFlag: false,
            mgmtEnabledFlag: false,
            showingWhatNowFlag: false,
            caseLogStr1: "",
            caseLogStr2: "",
            activeTab: "airway",
            chartSubTab: "preop",
            activeOverlay: null,
            examMode: false,
            orNotification: false,
            pause: false,
            ventLogTimer: null,
            a500FlushTimer: null,
            downloadRevokeTimer: null,
            saveBtnTimer: null,
            drugSearchBlurTimer: null,
            trendDrawTimer: null,
            wheelScrubTimers: [],
            pedsDoseOpen: false,
            lastExamLogSec: -1,
            timelineEvents: [],
            timelineFilter: "all"
        },
        debug: {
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
        },
        neuraxial: {
            placed: false,
            type: "",
            site: "lumbar",
            placement: "normal",
            testDoseDone: false,
            testDoseResult: "",
            lastTestDoseAtSec: -999,
            blockLevel: 0,
            targetBlockLevel: 0,
            blockDensity: 0,
            patchy: false,
            unilateral: false,
            durationLeftSec: 0,
            totalLocalMg: 0,
            localLoad: 0,
            opioidLoad: 0,
            opioidSystemicCe: 0,
            onsetRate: 0.08,
            epiduralInfRateMlHr: 0,
            epiduralInfDrug: "",
            highSpinalActive: false,
            tinnitusActive: false,
            epiTestSurgeSec: 0,
            convertedToGa: false,
            gaConversionRequired: false,
            gaConversionReason: "",
            tivaViolationWarned: false,
            tivaViolationPenalized: false,
            pendingIntrathecalSec: 0,
            pendingIntrathecalLevel: 0,
            lastDrugName: "",
            doseCount: 0
        }
    };
}

var SimState = createDefaultSimState();
var IvAdmin = {};
Object.defineProperty(IvAdmin, "Iv", {
    enumerable: true,
    configurable: true,
    get: function () {
        return SimState.fluids.iv;
    },
    set: function (val) {
        SimState.fluids.iv = val;
    }
});

function resetDrugPkCompounds() {
    if (typeof DrugInfo === "undefined" || !DrugInfo || !Array.isArray(DrugInfo.Drugs)) {
        return;
    }
    for (var i = 0; i < DrugInfo.Drugs.length; i++) {
        var d = DrugInfo.Drugs[i];
        if (!d) continue;
        d.pkC1 = 0;
        d.pkC2 = 0;
        d.pkC3 = 0;
        d.pkCe = 0;
        d.adminBolusLevel = 0;
        d.adminBolusTime = 0;
        d.adminBolusFlag = false;
        d.adminBolusAmount = 0;
        d.adminInfusionFlag = false;
        d.adminInfusionRate = 0;
        d.effectSiteLevel = 0;
        if (typeof d.infusionRate === "number") d.infusionRate = 0;
        if (typeof d.bolusAmount === "number") d.bolusAmount = 0;
    }
}

function resetSimState(options) {
    var opts = options || {};
    var preservedHemoCtx = SimState.canvas ? SimState.canvas.hemoContext : null;
    var preservedRespCtx = SimState.canvas ? SimState.canvas.respContext : null;
    var preservedScroll = SimState.ui ? SimState.ui.scroll : null;
    var preservedAlarmVol = (SimState.alarms && typeof SimState.alarms.alarmVolume === "number")
        ? SimState.alarms.alarmVolume
        : 0.8;
    var preservedCase = (opts.preserveCase && SimState.case) ? SimState.case.currentCase : null;
    var preservedCaseIndex = (opts.preserveCase && SimState.case) ? SimState.case.currentCaseIndex : 0;
    var preservedCareerSeed = (opts.preserveCase && SimState.case) ? (SimState.case.seed || "") : "";
    var preservedCareerDiff = (opts.preserveCase && SimState.case) ? (SimState.case.difficulty || "attending") : "attending";
    var preservedCareerTpl = (opts.preserveCase && SimState.case) ? (SimState.case.templateId || "") : "";
    var preservedCareerSpec = (opts.preserveCase && SimState.case) ? (SimState.case.specialty || "") : "";
    var preservedCareerTemp = (opts.preserveCase && SimState.case) ? (SimState.case.surgeonTemperament || "standard") : "standard";
    var preservedCareerLaunch = (opts.preserveCase && SimState.case) ? (SimState.case.careerLaunchOpts || null) : null;
    var preservedDebug = (SimState.debug) ? {
        unlocked: Boolean(SimState.debug.unlocked),
        activeSubTab: SimState.debug.activeSubTab || "state",
        stateRoot: SimState.debug.stateRoot || "SimState",
        stateFilter: SimState.debug.stateFilter || "",
        stateExpanded: SimState.debug.stateExpanded || { "SimState": true, "CurrentState": true },
        liveRefresh: SimState.debug.liveRefresh !== false,
        crisisFilter: SimState.debug.crisisFilter || "",
        crisisCat: SimState.debug.crisisCat || "all",
        drugFilter: SimState.debug.drugFilter || "",
        drugMode: SimState.debug.drugMode || "all",
        physioWriteMode: SimState.debug.physioWriteMode || "target"
    } : null;

    if (opts.clearLoop && SimState.case && SimState.case.timeoutId != null) {
        clearTimeout(SimState.case.timeoutId);
    }
    if (SimState.ui && SimState.ui.ventLogTimer != null) {
        clearTimeout(SimState.ui.ventLogTimer);
        SimState.ui.ventLogTimer = null;
    }
    if (SimState.ui && SimState.ui.a500FlushTimer != null) {
        clearInterval(SimState.ui.a500FlushTimer);
        SimState.ui.a500FlushTimer = null;
    }
    if (SimState.ui && SimState.ui.downloadRevokeTimer != null) {
        clearTimeout(SimState.ui.downloadRevokeTimer);
        SimState.ui.downloadRevokeTimer = null;
    }
    if (SimState.ui && SimState.ui.saveBtnTimer != null) {
        clearTimeout(SimState.ui.saveBtnTimer);
        SimState.ui.saveBtnTimer = null;
    }
    if (SimState.ui && SimState.ui.drugSearchBlurTimer != null) {
        clearTimeout(SimState.ui.drugSearchBlurTimer);
        SimState.ui.drugSearchBlurTimer = null;
    }
    if (SimState.ui && SimState.ui.trendDrawTimer != null) {
        clearTimeout(SimState.ui.trendDrawTimer);
        SimState.ui.trendDrawTimer = null;
    }
    if (SimState.ui && Array.isArray(SimState.ui.wheelScrubTimers)) {
        for (var wt = 0; wt < SimState.ui.wheelScrubTimers.length; wt++) {
            clearTimeout(SimState.ui.wheelScrubTimers[wt]);
        }
        SimState.ui.wheelScrubTimers.length = 0;
    }

    var fresh = createDefaultSimState();
    var domains = Object.keys(fresh);
    for (var i = 0; i < domains.length; i++) {
        var key = domains[i];
        SimState[key] = fresh[key];
    }

    SimState.canvas.hemoContext = preservedHemoCtx;
    SimState.canvas.respContext = preservedRespCtx;
    SimState.ui.scroll = preservedScroll;
    if (SimState.alarms) {
        SimState.alarms.alarmVolume = preservedAlarmVol;
    }

    if (opts.preserveCase) {
        SimState.case.currentCase = preservedCase;
        SimState.case.currentCaseIndex = preservedCaseIndex;
        SimState.case.seed = preservedCareerSeed;
        SimState.case.difficulty = preservedCareerDiff;
        SimState.case.templateId = preservedCareerTpl;
        SimState.case.specialty = preservedCareerSpec;
        SimState.case.surgeonTemperament = preservedCareerTemp;
        SimState.case.careerLaunchOpts = preservedCareerLaunch;
    }

    if (preservedDebug && SimState.debug) {
        SimState.debug.unlocked = preservedDebug.unlocked;
        SimState.debug.activeSubTab = preservedDebug.activeSubTab;
        SimState.debug.stateRoot = preservedDebug.stateRoot;
        SimState.debug.stateFilter = preservedDebug.stateFilter;
        SimState.debug.stateExpanded = preservedDebug.stateExpanded;
        SimState.debug.liveRefresh = preservedDebug.liveRefresh;
        SimState.debug.crisisFilter = preservedDebug.crisisFilter;
        SimState.debug.crisisCat = preservedDebug.crisisCat;
        SimState.debug.drugFilter = preservedDebug.drugFilter;
        SimState.debug.drugMode = preservedDebug.drugMode;
        SimState.debug.physioWriteMode = preservedDebug.physioWriteMode;
    }

    resetDrugPkCompounds();
    return SimState;
}


// 3. BACKWARD-COMPATIBLE GLOBAL ALIASES (ZERO-BREAKAGE BRIDGE)


(function bindLegacyGlobals() {
    var globalRoot = typeof window !== "undefined"
        ? window
        : (typeof globalThis !== "undefined" ? globalThis : self);

    var aliases = [
        // Canvas + UI handles
        ["HemoContext", ["canvas", "hemoContext"]],
        ["RespContext", ["canvas", "respContext"]],
        ["MyScroll", ["ui", "scroll"]],

        // Case + loop state
        ["CurrentCase", ["case", "currentCase"]],
        ["CurrentCaseIndex", ["case", "currentCaseIndex"]],
        ["CurrentState", ["case", "currentState"]],
        ["CurrentStateIndex", ["case", "currentStateIndex"]],
        ["CaseTimeInSec", ["case", "timeInSec"]],
        ["StateStartTime", ["case", "stateStartTime"]],
        ["LastOneSecUpdate", ["case", "lastOneSecUpdate"]],
        ["LastTenSecUpdate", ["case", "lastTenSecUpdate"]],
        ["UpdateOneSecCount", ["case", "updateOneSecCount"]],
        ["MyTimeout", ["case", "timeoutId"]],
        ["SurgeonStartTime", ["case", "surgeonStartTime"]],
        ["SurgeonStopTime", ["case", "surgeonStopTime"]],
        ["Score", ["case", "score"]],
        ["GradeStr", ["case", "gradeStr"]],
        ["CaseLogStr1", ["ui", "caseLogStr1"]],
        ["CaseLogStr2", ["ui", "caseLogStr2"]],

        // Monitor + waveform sweep state
        ["CurrentHemoWave", ["monitor", "currentHemoWave"]],
        ["NextHemoWave", ["monitor", "nextHemoWave"]],
        ["CurrentRespWave", ["monitor", "currentRespWave"]],
        ["NextRespWave", ["monitor", "nextRespWave"]],
        ["HemoSweepPosition", ["monitor", "hemoSweepPosition"]],
        ["RespSweepPosition", ["monitor", "respSweepPosition"]],
        ["HemoCurrentPoint", ["monitor", "hemoCurrentPoint"]],
        ["RespCurrentPoint", ["monitor", "respCurrentPoint"]],
        ["CoCurrentPoint", ["monitor", "coCurrentPoint"]],
        ["HemoCprCount", ["monitor", "hemoCprCount"]],
        ["HemoZapCount", ["monitor", "hemoZapCount"]],
        ["HemoX1", ["monitor", "hemoX1"]],
        ["HemoX2", ["monitor", "hemoX2"]],
        ["RespX1", ["monitor", "respX1"]],
        ["RespX2", ["monitor", "respX2"]],
        ["EcgIIY1", ["monitor", "ecgIIY1"]],
        ["EcgIIY2", ["monitor", "ecgIIY2"]],
        ["EcgV5Y1", ["monitor", "ecgV5Y1"]],
        ["EcgV5Y2", ["monitor", "ecgV5Y2"]],
        ["P1Y1", ["monitor", "p1Y1"]],
        ["P1Y2", ["monitor", "p1Y2"]],
        ["SpO2Y1", ["monitor", "spo2Y1"]],
        ["SpO2Y2", ["monitor", "spo2Y2"]],
        ["CO2Y1", ["monitor", "co2Y1"]],
        ["CO2Y2", ["monitor", "co2Y2"]],
        ["APY1", ["monitor", "apY1"]],
        ["APY2", ["monitor", "apY2"]],
        ["NbpTimer", ["monitor", "nbpTimer"]],
        ["NbpS", ["monitor", "nbpS"]],
        ["NbpD", ["monitor", "nbpD"]],
        ["NbpM", ["monitor", "nbpM"]],

        // Physiology + PD (Pdd*)
        ["PddAddedBicarb", ["abg", "addedBicarb"]],
        ["PddDeltaGlucose", ["abg", "deltaGlucose"]],
        ["PddDeltaPot", ["abg", "deltaPot"]],
        ["PddDeltaTemp", ["hemo", "deltaTemp"]],
        ["PddTransientEtco2", ["gas", "transientEtco2"]],
        ["PddVolBp", ["hemo", "volBp"]],
        ["PddVolHr", ["hemo", "volHr"]],
        ["PddVolCvp", ["hemo", "volCvp"]],
        ["PddDeltaHr", ["hemo", "deltaHr"]],
        ["PddDeltaBp", ["hemo", "deltaBp"]],
        ["PddHr", ["hemo", "hr"]],
        ["PddSpRate", ["hemo", "spRate"]],
        ["PddAbpS", ["hemo", "abpS"]],
        ["PddAbpD", ["hemo", "abpD"]],
        ["PddAbpM", ["hemo", "abpM"]],
        ["PddCo", ["hemo", "co"]],
        ["PddCvp", ["hemo", "cvp"]],
        ["PddDoa", ["drugs", "doa"]],
        ["PddMic", ["drugs", "mic"]],
        ["PddNmb", ["drugs", "nmb"]],
        ["PddBaseHr", ["hemo", "baseHr"]],
        ["PddBaseSpRate", ["hemo", "baseSpRate"]],
        ["PddBaseAbpS", ["hemo", "baseAbpS"]],
        ["PddBaseAbpD", ["hemo", "baseAbpD"]],
        ["PddBaseAbpM", ["hemo", "baseAbpM"]],
        ["PddBaseCvp", ["hemo", "baseCvp"]],
        ["PddBasePapS", ["hemo", "basePapS"]],
        ["PddBasePapD", ["hemo", "basePapD"]],
        ["PddBasePapM", ["hemo", "basePapM"]],
        ["PddBasePapW", ["hemo", "basePapW"]],
        ["PddBaseCo", ["hemo", "baseCo"]],
        ["PddPapS", ["hemo", "papS"]],
        ["PddPapD", ["hemo", "papD"]],
        ["PddPapM", ["hemo", "papM"]],
        ["PddPapW", ["hemo", "papW"]],
        ["PddPhysPhase", ["hemo", "physPhase"]],
        ["PddHrNoise", ["hemo", "hrNoise"]],
        ["PddBpNoise", ["hemo", "bpNoise"]],
        ["PddTfluid", ["fluids", "totalFluid"]],
        ["PddTlr", ["fluids", "totalLr"]],
        ["PddTns", ["fluids", "totalNs"]],
        ["PddTpl", ["fluids", "totalPl"]],
        ["PddTalb", ["fluids", "totalAlb"]],
        ["PddTprbc", ["fluids", "totalPrbc"]],
        ["PddTuo", ["fluids", "totalUo"]],
        ["PddTebl", ["fluids", "totalEbl"]],

        // Respiratory, Gas + ABG (Prp*)
        ["PrpGlucose", ["abg", "glucose"]],
        ["PrpTemperature", ["hemo", "temperature"]],
        ["PrpHct", ["abg", "hct"]],
        ["PrpPotassium", ["abg", "potassium"]],
        ["PrpAlvAgt", ["gas", "alvAgt"]],
        ["PrpAlvDes", ["gas", "alvDes"]],
        ["PrpAlvEnf", ["gas", "alvEnf"]],
        ["PrpAlvHal", ["gas", "alvHal"]],
        ["PrpAlvIso", ["gas", "alvIso"]],
        ["PrpAlvN2O", ["gas", "alvN2O"]],
        ["PrpAlvO2", ["gas", "alvO2"]],
        ["PrpAlvRr", ["resp", "alvRr"]],
        ["PrpAlvSev", ["gas", "alvSev"]],
        ["PrpAlvTv", ["resp", "alvTv"]],
        ["PrpFeAgt", ["gas", "feAgt"]],
        ["PrpFeDes", ["gas", "feDes"]],
        ["PrpFeEnf", ["gas", "feEnf"]],
        ["PrpFeHal", ["gas", "feHal"]],
        ["PrpFeIso", ["gas", "feIso"]],
        ["PrpFeN2O", ["gas", "feN2O"]],
        ["PrpFeO2", ["gas", "feO2"]],
        ["PrpFeSev", ["gas", "feSev"]],
        ["PrpFiAgt", ["gas", "fiAgt"]],
        ["PrpFiDes", ["gas", "fiDes"]],
        ["PrpFiEnf", ["gas", "fiEnf"]],
        ["PrpFiHal", ["gas", "fiHal"]],
        ["PrpFiIso", ["gas", "fiIso"]],
        ["PrpFiN2O", ["gas", "fiN2O"]],
        ["PrpFiO2", ["gas", "fiO2"]],
        ["PrpFiSev", ["gas", "fiSev"]],
        ["PrpArtBicarb", ["abg", "artBicarb"]],
        ["PrpArtPco2", ["abg", "artPco2"]],
        ["PrpArtPh", ["abg", "artPh"]],
        ["PrpArtPo2", ["abg", "artPo2"]],
        ["PrpEtCO2", ["gas", "etCo2"]],
        ["PrpMac", ["gas", "mac"]],
        ["PrpMonPeep", ["resp", "monPeep"]],
        ["PrpMonPip", ["resp", "monPip"]],
        ["PrpMonRr", ["resp", "monRr"]],
        ["PrpMonTv", ["resp", "monTv"]],
        ["PrpMv", ["resp", "mv"]],
        ["PrpRespWaveStr", ["resp", "respWaveStr"]],
        ["PrpSpO2", ["gas", "spo2"]],
        ["PrpTotalFlow", ["vent", "totalFlow"]],
        ["PrpTubeStatusStr", ["airway", "tubeStatusStr"]],

        // User inputs + flags (User*)
        ["UserNbpInterval", ["monitor", "nbpInterval"]],
        ["UserSoundFlag", ["ui", "soundFlag"]],
        ["UserVaporizerStr", ["vent", "vaporizerStr"]],
        ["UserVapStr", ["vent", "vapStr"]],
        ["UserVaporizerAmount", ["vent", "vaporizerAmount"]],
        ["UserAirFlow", ["vent", "airFlow"]],
        ["UserN2OFlow", ["vent", "n2oFlow"]],
        ["UserO2Flow", ["vent", "o2Flow"]],
        ["UserAirwayStr", ["airway", "airwayStr"]],
        ["UserBreathModeStr", ["vent", "breathModeStr"]],
        ["UserMonitorDisplayStr", ["monitor", "displayStr"]],
        ["UserNbpModeStr", ["monitor", "nbpModeStr"]],
        ["UserPositionStr", ["ui", "positionStr"]],
        ["UserSurgeonModeStr", ["case", "surgeonModeStr"]],
        ["UserBagRr", ["vent", "bagRr"]],
        ["UserBagTv", ["vent", "bagTv"]],
        ["UserVentRr", ["vent", "ventRr"]],
        ["UserVentTv", ["vent", "ventTv"]],
        ["UserPeep", ["vent", "peep"]],
        ["UserDepthTubeCurrent", ["airway", "depthTubeCurrent"]],
        ["UserDefibedEnergy", ["hemo", "defibedEnergy"]],
        ["UserDrugIndex", ["drugs", "selectedIndex"]],
        ["UserAdjustedHeadFlag", ["airway", "adjustedHeadFlag"]],
        ["UserAspiratedCvpFlag", ["ui", "aspiratedCvpFlag"]],
        ["UserCalledForHelpFlag", ["ui", "calledForHelpFlag"]],
        ["UserCaseRunning", ["case", "running"]],
        ["UserCheckedCircuitFlag", ["vent", "checkedCircuitFlag"]],
        ["UserCheckedTubeFlag", ["airway", "checkedTubeFlag"]],
        ["UserConnectedFlag", ["monitor", "connectedFlag"]],
        ["UserConnectedThisCaseFlag", ["monitor", "connectedThisCaseFlag"]],
        ["UserDoingCricoidFlag", ["airway", "doingCricoidFlag"]],
        ["UserDoingCprFlag", ["hemo", "doingCprFlag"]],
        ["UserDoingIcedIvFlag", ["ui", "doingIcedIvFlag"]],
        ["UserDoingIcePackFlag", ["ui", "doingIcePackFlag"]],
        ["UserDoingIcedLavageFlag", ["ui", "doingIcedLavageFlag"]],
        ["UserDoingWarmBlanketFlag", ["ui", "doingWarmBlanketFlag"]],
        ["UserDoingWarmIvFlag", ["ui", "doingWarmIvFlag"]],
        ["UserFloodedFieldFlag", ["ui", "floodedFieldFlag"]],
        ["UserInsertedChestTubeFlag", ["airway", "insertedChestTubeFlag"]],
        ["UserInsertedFoleyFlag", ["ui", "insertedFoleyFlag"]],
        ["UserInsertedArtLineFlag", ["monitor", "insertedArtLineFlag"]],
        ["UserInsertedCvpFlag", ["monitor", "insertedCvpFlag"]],
        ["UserInsertedPaCathFlag", ["monitor", "insertedPaCathFlag"]],
        ["UserInsertedNasalFlag", ["airway", "insertedNasalFlag"]],
        ["UserInsertedOralFlag", ["airway", "insertedOralFlag"]],
        ["UserMakeIncisionFlag", ["case", "makeIncisionFlag"]],
        ["UserMgmtEnabledFlag", ["ui", "mgmtEnabledFlag"]],
        ["UserOverdosedFlag", ["drugs", "overdosedFlag"]],
        ["UserShowingWhatNowFlag", ["ui", "showingWhatNowFlag"]],
        ["UserSuctionedFlag", ["airway", "suctionedFlag"]],
        ["UserSyncedFlag", ["hemo", "syncedFlag"]],
        ["UserTriedFoFlag", ["airway", "triedFoFlag"]],
        ["UserTriedLaryTubeFlag", ["airway", "triedLaryTubeFlag"]],
        ["UserTriedLmaFlag", ["airway", "triedLmaFlag"]],
        ["UserCarrierStr",   ["vent", "carrierStr"]],
        ["UserSetO2Pct",     ["vent", "setO2Pct"]],
        ["UserSetTotalFlow", ["vent", "setTotalFlow"]],
        ["UserO2FlushSec",   ["vent", "o2FlushSec"]]
    ];

    for (var i = 0; i < aliases.length; i++) {
        (function (globalName, path) {
            var existingDesc = Object.getOwnPropertyDescriptor(globalRoot, globalName);
            if (existingDesc && !existingDesc.configurable) {
                return;
            }
            var domain = path[0];
            var prop = path[1];
            Object.defineProperty(globalRoot, globalName, {
                enumerable: true,
                configurable: true,
                get: function () {
                    return SimState[domain][prop];
                },
                set: function (val) {
                    SimState[domain][prop] = val;
                }
            });
        })(aliases[i][0], aliases[i][1]);
    }
})();