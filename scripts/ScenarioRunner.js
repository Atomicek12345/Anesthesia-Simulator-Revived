"use strict";

var ModernEventState = {
    fired: {},
    times: {}
};

function RegisterCase(caseObj) {
    if (CaseData.length === 0) { CaseData[0] = null; }
    CaseData.push(caseObj);
}

function ConvertDrugKeyToIndex(tmpKeyStr) {
    for (var iDrug = 1; iDrug < DrugInfo.Drugs.length; iDrug++) {
        if (DrugInfo.Drugs[iDrug].nameStr == tmpKeyStr) { return iDrug; }
    }
    throw new Error(tmpKeyStr + " is not a Drugname.");
}

function ResetAllDrugAdminFlags() {
    if (!DrugInfo || !Array.isArray(DrugInfo.Drugs)) { return; }
    for (var i = 1; i < DrugInfo.Drugs.length; i++) {
        var d = DrugInfo.Drugs[i];
        if (!d) { continue; }
        d.adminBolusAmount = 0;
        d.adminBolusFlag = false;
        d.adminBolusLevel = 0;
        d.adminBolusTime = 0;
        d.effectSiteLevel = 0;
        d.adminInfusionFlag = false;
        d.adminInfusionRate = 0;
    }
    if (typeof ResetNeuraxialState === "function") {
        ResetNeuraxialState();
    }
}

function InitializeCaseParams() {
    var keepExam = (SimState && SimState.ui) ? Boolean(SimState.ui.examMode) : false;
    resetSimState({ preserveCase: true });
    if (SimState && SimState.ui) {
        SimState.ui.examMode = keepExam;
    }
    ModernEventState = { fired: {}, times: {} };

    ResetAllDrugAdminFlags();
    InitPhysiologyEngine();
    ResetRecorder();
    if (typeof ResetAlarms === "function") { ResetAlarms(); }

    PddHr = -99;
    PddBaseHr = -99;

    var lbm = (CurrentCase && (CurrentCase.leanBodyMass || (CurrentCase.patient && CurrentCase.patient.leanBodyMass))) || 54;
    if (lbm < 11) {
        UserBagRr = 20; UserBagTv = 10; UserVentRr = 20; UserVentTv = 10;
    } else if (lbm < 21) {
        UserBagRr = 16; UserBagTv = 100; UserVentRr = 16; UserVentTv = 100;
    } else if (lbm < 101) {
        UserBagRr = 12; UserBagTv = 200; UserVentRr = 10; UserVentTv = 20 * Math.floor((6 * lbm) / 20);
    } else {
        UserBagRr = 10; UserBagTv = 400; UserVentRr = 8; UserVentTv = 600;
    }
}

function PredictDrugDeltas() {
    StepPhysiologyDrugs(1.0);
    SetNextHemoWave();
}

function PredictRespParams() {
    StepPhysiologyResp(1.0);
    SetNextRespWave();
}

function CompareOp(val1, val2, op) {
    if (op == "GT") return val1 > val2;
    if (op == "LT") return val1 < val2;
    if (op == "EQ") return val1 == val2;
    throw new Error("invalid operator: " + op);
}

function EvaluateCondition(condition) {
    switch (condition.type) {
        case "time":
        case "timeSinceCaseStart":
            return CompareOp(CaseTimeInSec, condition.value, condition.op);
        case "timeSinceEvent":
            var evTime = ModernEventState.times[condition.event];
            if (evTime === undefined) return false;
            return CompareOp(CaseTimeInSec - evTime, condition.value, condition.op);
        case "eventFired":
            return Boolean(ModernEventState.fired[condition.event]) === condition.value;
        case "surgicalPhase":
            return (UserSurgeonModeStr == condition.value);
        case "tryLaryTube": return UserTriedLaryTubeFlag == condition.value;
        case "tryFo": return UserTriedFoFlag == condition.value;
        case "tryLma": return UserTriedLmaFlag == condition.value;
        case "checkTube": return UserCheckedTubeFlag == condition.value;
        case "adjustHead": return UserAdjustedHeadFlag == condition.value;
        case "nasalAirway": return UserInsertedNasalFlag == condition.value;
        case "oralAirway": return UserInsertedOralFlag == condition.value;
        case "doingCricoid": return UserDoingCricoidFlag == condition.value;
        case "suction": return UserSuctionedFlag == condition.value;
        case "airwayLma": return (UserAirwayStr == "lma") == condition.value;
        case "airwayTube": return (UserAirwayStr == "tube") == condition.value;
        case "airwayCrico": return (UserAirwayStr == "crico") == condition.value;
        case "tubeAbove": return (PrpTubeStatusStr == "tubeAboveCords") == condition.value;
        case "tubeEsoph": return (PrpTubeStatusStr == "tubeInEsophagus") == condition.value;
        case "tubeMainstem": return (PrpTubeStatusStr == "tubeInRightMainstem") == condition.value;
        case "tubeTrachea": return (PrpTubeStatusStr == "tubeInTrachea") == condition.value;
        case "doa": return CompareOp(PddDoa, condition.value, condition.op);
        case "mac": return CompareOp(PrpMac, condition.value, condition.op);
        case "mic": return CompareOp(PddMic, condition.value, condition.op);
        case "nmb": return CompareOp(PddNmb, condition.value, condition.op);
        case "nitrousOxide": return CompareOp(PrpAlvN2O, condition.value, condition.op);
        case "tFluid": return CompareOp(PddTfluid, condition.value, condition.op);
        case "aspirateCvp": return UserAspiratedCvpFlag == condition.value;
        case "level": return (UserPositionStr == "supine") == condition.value;
        case "revTrend": return (UserPositionStr == "reverseTrend") == condition.value;
        case "trend": return (UserPositionStr == "trend") == condition.value;
        case "makeIncision": return UserMakeIncisionFlag == condition.value;
        case "doingSurgery": return (UserSurgeonModeStr == "operating") == condition.value;
        case "chestTube": return UserInsertedChestTubeFlag == condition.value;
        case "defib": return (UserDefibedEnergy > 0) && !UserSyncedFlag && CompareOp(UserDefibedEnergy, condition.value, condition.op);
        case "sync": return (UserDefibedEnergy > 0) && UserSyncedFlag && CompareOp(UserDefibedEnergy, condition.value, condition.op);
        case "doingCpr": return UserDoingCprFlag == condition.value;
        case "floodField": return UserFloodedFieldFlag == condition.value;
        case "icedIv": return UserDoingIcedIvFlag == condition.value;
        case "icedLavage": return UserDoingIcedLavageFlag == condition.value;
        case "icePack": return UserDoingIcePackFlag == condition.value;
        case "warmBlanket": return UserDoingWarmBlanketFlag == condition.value;
        case "warmIv": return UserDoingWarmIvFlag == condition.value;
        case "checkCircuit": return UserCheckedCircuitFlag == condition.value;
        case "o2Sat": return CompareOp(PrpSpO2, condition.value, condition.op);
        case "pCO2": return CompareOp(PrpArtPco2, condition.value, condition.op);
        case "etco2": return CompareOp(PrpEtCO2, condition.value, condition.op);
        case "spontRr": return CompareOp(PrpAlvRr, condition.value, condition.op);
        case "spontTv": return CompareOp(PrpAlvTv, condition.value, condition.op);
        case "peep": return CompareOp(UserPeep, condition.value, condition.op);
        case "pip": return CompareOp(PrpMonPip, condition.value, condition.op);
        case "hr": return CompareOp(PddHr, condition.value, condition.op);
        case "sbp": return CompareOp(PddAbpS, condition.value, condition.op);
        case "map": return CompareOp(PddAbpM, condition.value, condition.op);
        case "cvp": return CompareOp(PddCvp, condition.value, condition.op);
        case "co": return CompareOp(PddCo, condition.value, condition.op);
        case "temp": return CompareOp(PrpTemperature, condition.value, condition.op);
        case "ebl": return CompareOp(PddTebl, condition.value, condition.op);
        case "pot": return CompareOp(PrpPotassium, condition.value, condition.op);
        case "hct": return CompareOp(PrpHct, condition.value, condition.op);
        case "lactate": return CompareOp(window.PrpLactate || 0, condition.value, condition.op);
        case "baseExcess": return CompareOp(window.PrpBaseExcess || 0, condition.value, condition.op);
        case "ph": return CompareOp(PrpArtPh, condition.value, condition.op);
        case "pneumothorax": return Boolean(window.PrpPneumothorax) === condition.value;
        case "spontEffort": return CompareOp(window.PrpSpontEffort || 0, condition.value, condition.op);
        case "laryngospasm": return ((window.PrpLaryngospasm || 0) > 0.25) === condition.value;
        case "aspirated": return Boolean(window.PrpAspirated) === condition.value;
        case "drugCe":
            var idxCe = ConvertDrugKeyToIndex(condition.drug);
            return CompareOp(DrugInfo.Drugs[idxCe].pkCe || 0, condition.value, condition.op);
        case "bDrug":
            var idxB = ConvertDrugKeyToIndex(condition.drug);
            return DrugInfo.Drugs[idxB].adminBolusFlag == true && CompareOp(DrugInfo.Drugs[idxB].adminBolusAmount, condition.value, condition.op);
        case "iDrug":
            var idxI = ConvertDrugKeyToIndex(condition.drug);
            return DrugInfo.Drugs[idxI].adminInfusionFlag == true && CompareOp(DrugInfo.Drugs[idxI].adminInfusionRate, condition.value, condition.op);
        case "drugGiven":
            var idxG = ConvertDrugKeyToIndex(condition.drug);
            var dObj = DrugInfo.Drugs[idxG];
            var wasGiven = Boolean(dObj.adminBolusFlag || dObj.adminInfusionFlag || (dObj.pkC1 || 0) > 0.001 || (dObj.pkCe || 0) > 0.001);
            return wasGiven === (condition.value !== false);
        default:
            throw new Error("invalid condition type: " + condition.type);
    }
}

function ConsumeBolusConditions(conditions) {
    for (var i = 0; i < conditions.length; i++) {
        if (conditions[i].type == "bDrug") {
            var idx = ConvertDrugKeyToIndex(conditions[i].drug);
            DrugInfo.Drugs[idx].adminBolusAmount = 0.0;
            DrugInfo.Drugs[idx].adminBolusFlag = false;
        }
    }
}

function UpdateModernExam() {
    if (!CurrentCase || !CurrentState) return;
    var hemo = (typeof SimState !== "undefined" && SimState) ? SimState.hemo : null;
    var rhythm = CurrentState.rhythm || "Sinus1";
    var isDead = Boolean(hemo && hemo.dead);
    var isPea = Boolean(hemo && hemo.peaActive && !isDead);
    var isPulselessVt = Boolean(hemo && hemo.pulselessVtach && rhythm === "Vtach3" && !isDead);
    var isArrest = (isDead || isPea || isPulselessVt || rhythm === "Asystole1" || rhythm === "Vfib2" || PddHr < 11);

    if (isDead) {
        CurrentState.mentalStatusMsg = "Patient expired - unresponsive, no spontaneous movement or respiration.";
        CurrentState.lidReflexMsg = "The lid reflex is absent.";
        CurrentState.pupilsMsg = "The pupils are fixed and dilated.";
        CurrentState.heartSoundsMsg = "Heart sounds are absent.";
        CurrentState.pulseMsg = "No palpable central or peripheral pulse.";
        CurrentState.skinMsg = "Skin is cold, pale, and cyanotic.";
        return;
    }

    if (isArrest) {
        if (!CurrentState._customMental) {
            CurrentState.mentalStatusMsg = "The patient is unconscious and unresponsive.";
            CurrentState.lidReflexMsg = "The lid reflex is absent.";
            CurrentState.pupilsMsg = "The pupils are dilated and sluggish/fixed.";
        }
        CurrentState.heartSoundsMsg = "Heart sounds are absent (cardiac arrest!).";
        CurrentState.pulseMsg = UserDoingCprFlag
            ? "Weak femoral/carotid pulse felt only with chest compressions."
            : "No palpable pulse (cardiac arrest!).";
        var skinArrest = String(CurrentState.skinMsg || "");
        if (skinArrest.indexOf("rash") === -1 && skinArrest.indexOf("urticaria") === -1 && skinArrest.indexOf("erythema") === -1) {
            CurrentState.skinMsg = "Skin is mottled, pale, and cyanotic.";
        }
        return;
    }

    if (!CurrentState._customMental) {
        if (PddDoa >= 0.9) {
            CurrentState.mentalStatusMsg = "The patient is unconscious and unresponsive.";
            CurrentState.lidReflexMsg = "The lid reflex is absent.";
            CurrentState.pupilsMsg = "The pupils are small and non-reactive.";
        } else if (PddDoa >= 0.3) {
            CurrentState.mentalStatusMsg = "The patient is sedated with slowed response to voice.";
            CurrentState.lidReflexMsg = "There is mild ptosis; lid reflex is sluggish.";
            CurrentState.pupilsMsg = "The pupils are equal and reactive.";
        } else if (PddNmb > 0.7) {
            CurrentState.mentalStatusMsg = "The patient is unable to move but appears awake and distressed!";
            CurrentState.lidReflexMsg = "The lid reflex is abolished by neuromuscular blockade.";
            CurrentState.pupilsMsg = "The pupils are dilated and reactive.";
        } else {
            CurrentState.mentalStatusMsg = "The patient is awake and alert.";
            CurrentState.lidReflexMsg = "The lid reflex is present.";
            CurrentState.pupilsMsg = "The pupils are equal, round, and reactive to light.";
        }
    }

    var skinNow = String(CurrentState.skinMsg || "");
    if (PddAbpM < 45 || CurrentState.spSignal === 0) {
        CurrentState.pulseMsg = "Peripheral pulses absent; central pulse weak and thready.";
        CurrentState.heartSoundsMsg = "Heart sounds are distant and muffled.";
        if (skinNow.indexOf("rash") === -1 && skinNow.indexOf("urticaria") === -1 && skinNow.indexOf("erythema") === -1) {
            CurrentState.skinMsg = (PrpSpO2 < 85)
                ? "Skin is pale, cool, and cyanotic with delayed capillary refill."
                : "Skin is pale, cool, and clammy with delayed capillary refill.";
        }
    } else if (PddAbpM < 60) {
        CurrentState.pulseMsg = "Pulses are weak and thready.";
        CurrentState.heartSoundsMsg = StateDefault.heartSoundsMsg;
    } else {
        CurrentState.pulseMsg = StateDefault.pulseMsg;
        CurrentState.heartSoundsMsg = StateDefault.heartSoundsMsg;
        if (skinNow.indexOf("rash") === -1 && skinNow.indexOf("urticaria") === -1 && skinNow.indexOf("erythema") === -1) {
            CurrentState.skinMsg = StateDefault.skinMsg;
        }
    }
}

function ProcessFsm() {
    ProcessModernEvents();
}

function UpdateEhrHeader() {
    var titleEl = $("txtCaseTitle");
    var phaseEl = $("ehrPhasePill");
    var resusBtn = $("btnResuscitate");
    var menuDebrief = $("menuDebriefCase");

    if (!UserCaseRunning || !CurrentCase) {
        if (titleEl) {
            titleEl.textContent = "No Active Case - Select Scenario below";
            titleEl.title = "";
        }
        if (phaseEl) {
            phaseEl.textContent = "STANDBY";
            phaseEl.className = "phase-pill phase-idle";
        }
        if (resusBtn) resusBtn.classList.remove("crisis-pulse");
        if (menuDebrief) menuDebrief.style.display = "none";
        return;
    }

    var summaryText = CurrentCase.title || "Active Case";
    if (CurrentCase.ctx) {
        var ctx = CurrentCase.ctx;
        var sexChar = (ctx.demo && ctx.demo.sex) ? ctx.demo.sex : "";
        summaryText = ctx.ageStr + (sexChar ? " " + sexChar : "") + " • " + ctx.lbm + " kg • " + ctx.surgery;
    } else if (CurrentCase.leanBodyMass) {
        summaryText = CurrentCase.title + " • " + CurrentCase.leanBodyMass + " kg";
    }
    if (titleEl) {
        titleEl.textContent = summaryText;
        titleEl.title = CurrentCase.title || summaryText;
    }

    if (phaseEl) {
        var phaseMap = {
            waitingForPrep:      { t: "PRE-PREP",       c: "phase-preop" },
            prepping:            { t: "PREPPING",       c: "phase-prep" },
            readyToMakeIncision: { t: "READY",          c: "phase-ready" },
            makingIncision:      { t: "INCISION",       c: "phase-operating" },
            operating:           { t: "OPERATING",      c: "phase-operating" },
            closing:             { t: "CLOSING",        c: "phase-closing" },
            done:                { t: "CLOSED",         c: "phase-done" },
            stopped:             { t: "SURG STOPPED",   c: "phase-stopped" }
        };
        var isDeadHdr = Boolean(typeof SimState !== "undefined" && SimState && SimState.hemo && SimState.hemo.dead);
        var pInfo = isDeadHdr
            ? { t: "EXPIRED", c: "phase-stopped" }
            : (phaseMap[UserSurgeonModeStr] || { t: "PREOP", c: "phase-preop" });
        phaseEl.textContent = pInfo.t;
        phaseEl.className = "phase-pill " + pInfo.c;
    }

    if (resusBtn) {
        var rhythm = CurrentState ? CurrentState.rhythm : "Sinus1";
        var isPea = Boolean(typeof SimState !== "undefined" && SimState && SimState.hemo && SimState.hemo.peaActive);
        var isCrisis = (isPea || rhythm === "Asystole1" || rhythm === "Vfib2" || rhythm === "Vtach3" || (typeof PddHr === "number" && PddHr < 11));
        resusBtn.classList.toggle("crisis-pulse", Boolean(isCrisis && (!CurrentState || CurrentState.finalState === 0)));
    }

    if (menuDebrief) menuDebrief.style.display = "block";
}

/**
 * Finalizes the pass/fail outcome, opens APL valve to 0, and triggers debriefing if configured.
 */
function FinalizeCaseOutcome() {
    if (!CurrentCase || !CurrentState) return;
    if (typeof SimState !== "undefined" && SimState && SimState.case) {
        if (SimState.case._finalizedOutcome) return;
        SimState.case._finalizedOutcome = true;
    }
    if (CurrentState.finalState === 1 && Score >= CurrentCase.possiblePoints * 0.7) {
        GradeStr = "Pass";
    } else if (CurrentState.finalState === -1) {
        GradeStr = "Fail";
    }
    if (typeof UserBagApl === "number") {
        UserBagApl = 0;
        var selApl = (typeof $ === "function") ? $("selBagApl") : null;
        if (selApl) selApl.value = "0";
        if (typeof SyncAnesthesiaMachineUI === "function") {
            SyncAnesthesiaMachineUI();
        }
    }
    UpdateEhrHeader();
    if (typeof RefreshQuickDock === "function") RefreshQuickDock();
    if (CurrentCase.autoDebrief || CurrentState.finalState === -1) {
        if (typeof DisableMgmtOptions === "function") DisableMgmtOptions();
        if (typeof SwitchWorkspaceTab === "function") {
            SwitchWorkspaceTab("chart", "trend");
        }
        if (typeof ShowDebriefOverlay === "function") {
            ShowDebriefOverlay();
        } else if (typeof ShowCaseLogScreen === "function") {
            ShowCaseLogScreen();
        }
    }
}

function ProcessModernEvents() {
    if (!CurrentCase || !CurrentState) return;
    UpdateModernExam();
    var events = CurrentCase.events || [];
    var pendingBolusConds = [];
    var usedDefibThisTick = false;
    for (var i = 0; i < events.length; i++) {
        var ev = events[i];
        var evId = (ev.id !== undefined && ev.id !== null) ? ev.id : ("__idx_" + i);
        if (ev.once !== false && ModernEventState.fired[evId]) continue;
        if (ev.cooldown && ModernEventState.times[evId] !== undefined && (CaseTimeInSec - ModernEventState.times[evId]) < ev.cooldown) continue;

        var allMet = true;
        var conds = ev.when || [];
        for (var c = 0; c < conds.length; c++) {
            if (!EvaluateCondition(conds[c])) {
                allMet = false;
                break;
            }
        }
        if (!allMet) continue;

        ModernEventState.fired[evId] = true;
        ModernEventState.times[evId] = CaseTimeInSec;
        for (var bc = 0; bc < conds.length; bc++) {
            if (conds[bc].type == "bDrug") pendingBolusConds.push(conds[bc]);
            if (conds[bc].type == "defib" || conds[bc].type == "sync") usedDefibThisTick = true;
        }

        if (ev.points) { Score += ev.points; }
        if (ev.log) { CaseLogStr2 = CaseLogStr2.concat(ev.log + (ev.points ? " (" + (ev.points > 0 ? "+" : "") + ev.points + " points)" : "") + "\n"); }

        if (ev.effects) {
            for (var key in ev.effects) {
                if (Object.prototype.hasOwnProperty.call(ev.effects, key)) {
                    CurrentState[key] = ev.effects[key];
                    if (key === "mentalStatusMsg") CurrentState._customMental = true;
                }
            }
        }
        if (ev.whatNext) { CurrentState.whatNextMsg = ev.whatNext; }
        if (ev.recordMsg) {
            CurrentState.recordMsg = ev.recordMsg;
            RecordHeader();
        }
        if (ev.finalState !== undefined) {
            CurrentState.finalState = ev.finalState;
        }
        if (UserShowingWhatNowFlag && typeof ShowWhatNow === "function") { ShowWhatNow(); }
        if (CurrentState.finalState !== 0) {
            FinalizeCaseOutcome();
            break;
        }
    }

    if (pendingBolusConds.length > 0) {
        ConsumeBolusConditions(pendingBolusConds);
    }
    if (usedDefibThisTick) {
        UserDefibedEnergy = 0;
    }

    if (CurrentCase && typeof CurrentCase.onTick === "function" && CurrentState.finalState === 0) {
        CurrentCase.onTick(1.0);
        if (CurrentState.finalState !== 0) {
            FinalizeCaseOutcome();
        }
    }
}

function InstantiateCaseDefinition(rawCase) {
    var resolved = rawCase;
    if (typeof rawCase === "function") {
        resolved = rawCase();
    } else if (rawCase && typeof rawCase.generate === "function") {
        var genOpts = (typeof SimState !== "undefined" && SimState && SimState.case && SimState.case.careerLaunchOpts)
            ? SimState.case.careerLaunchOpts
            : null;
        resolved = rawCase.generate(genOpts);
    }

    var source = resolved || {};
    var cloned = Object.assign({}, CaseDefault, source);
    var p = cloned.patient || {};
    for (var prop in CaseDefault) {
        if (Object.prototype.hasOwnProperty.call(CaseDefault, prop) && source[prop] === undefined) {
            cloned[prop] = (p[prop] !== undefined) ? p[prop] : CaseDefault[prop];
        }
    }
    return cloned;
}

function SetCurrentCase(optIndex) {
    var caseSel = $("caseList");
    var tmpIndex = (typeof optIndex === "number" && optIndex >= 1)
        ? optIndex
        : (caseSel ? parseInt(caseSel.value, 10) : CurrentCaseIndex);
    if (!(tmpIndex >= 1) || !CaseData[tmpIndex]) { return; }

    CurrentCaseIndex = tmpIndex;
    CurrentCase = InstantiateCaseDefinition(CaseData[CurrentCaseIndex]);
    if (CurrentCase && typeof CurrentCase.resetForRetry === "function") {
        CurrentCase.resetForRetry();
    }

    InitializeCaseParams();
    CaseTimeInSec = 0;
    UpdateOneSecCount = 0;
    var currentTime = new Date().getTime();
    LastOneSecUpdate = currentTime;
    LastTenSecUpdate = currentTime;
    CurrentStateIndex = 0;
    UserConnectedThisCaseFlag = false;
    ResetWaveformSynth();
    SetCurrentState();
    NbpM = 0;

    UserCaseRunning = true;
    if (SimState && SimState.ui) {
        SimState.ui.activeOverlay = null;
        SimState.ui.orNotification = false;
        SimState.ui.chartSubTab = "preop";
        SimState.ui.activeTab = "chart";
    }
    if (typeof ClearOrTabBadge === "function") ClearOrTabBadge();
    if ($("divOverlayLayer")) { $("divOverlayLayer").innerHTML = ""; $("divOverlayLayer").hide(); }
    if ($("divPauseOverlay")) { $("divPauseOverlay").innerHTML = ""; $("divPauseOverlay").hide(); }

    if (typeof EnableSideMenu === "function") EnableSideMenu();
    UpdateEhrHeader();

    if (typeof SwitchWorkspaceTab === "function") {
        SwitchWorkspaceTab("chart", "preop");
    } else if (typeof ShowPreopScreen === "function") {
        ShowPreopScreen();
    }

    if (MyTimeout) { clearTimeout(MyTimeout); }
    $("btnGo").disabled = false;
    $("selNbpInterval").disabled = false;
    $("btnGo").className = "clsButtonEnabled";
    ResetA500GasMixer(false);
    UserNbpModeStr = "deflating";
    NbpM = -16;
    UserNbpInterval = parseFloat($("selNbpInterval").value);
    NbpTimer = Math.round(UserNbpInterval * 60);
    UpdateNumberDisplay();
    if (typeof RefreshQuickDock === "function") RefreshQuickDock();
    if (typeof EnsureAudioCtx === "function") { EnsureAudioCtx(); }
    StartWaveformLoop();
    MyTimeout = setTimeout(Update, TimeoutInterval);
}

function SetCurrentState() {
    CurrentState = Object.assign({}, StateDefault, CurrentCase.patient || {}, {
        finalState: 0,
        whatNextMsg: CurrentCase.initialWhatNext || "Establish IV access and monitor the patient.",
        recordMsg: CurrentCase.initialRecordMsg || "Patient in OR awaiting induction.",
        _customMental: false
    });

    StateStartTime = CaseTimeInSec;

    if (PddHr == -99) {
        PddHr = CurrentState.baseHr;
        PddBaseHr = CurrentState.baseHr;
        PddBaseSpRate = CurrentState.spRate;
        PddAbpS = CurrentState.baseAbpS;
        PddAbpD = CurrentState.baseAbpD;
        PddAbpM = CurrentState.baseAbpM;
        PddBaseAbpS = CurrentState.baseAbpS;
        PddBaseAbpD = CurrentState.baseAbpD;
        PddBaseAbpM = CurrentState.baseAbpM;
        PddCvp = CurrentState.cvp;
        PddBaseCvp = CurrentState.cvp;
        PddPapS = CurrentState.papS;
        PddPapD = CurrentState.papD;
        PddPapM = CurrentState.papM;
        PddPapW = CurrentState.papW;
        PddBasePapS = CurrentState.papS;
        PddBasePapD = CurrentState.papD;
        PddBasePapM = CurrentState.papM;
        PddBasePapW = CurrentState.papW;
        PddCo = CurrentState.cardiacOutput;
        PddBaseCo = CurrentState.cardiacOutput;
        PrpMonRr = CurrentState.spontRr;
        PrpGlucose = CurrentState.glucose;
        PrpTemperature = CurrentState.temperature;
        PrpHct = CurrentState.hct;
        PrpPotassium = CurrentState.basePot;
        PrpArtBicarb = CurrentState.baseBicarb;
        PrpMv = CurrentState.spontRr * CurrentState.spontTv;
        PrpSpO2 = (CurrentCase.initialSat !== undefined)
            ? CurrentCase.initialSat
            : ((typeof CaseDefault !== "undefined" && CaseDefault.initialSat !== undefined) ? CaseDefault.initialSat : 96);
    }

    PredictDrugDeltas();
    PredictRespParams();
    HemoCurrentPoint = 0;
    RespCurrentPoint = 1;

    UserAdjustedHeadFlag = false;
    UserCheckedTubeFlag = false;
    UserDefibedEnergy = 0;
    UserInsertedNasalFlag = false;
    UserInsertedOralFlag = false;
    UserMakeIncisionFlag = false;
    UserSuctionedFlag = false;
    UserTriedFoFlag = false;
    UserTriedLaryTubeFlag = false;
    UserTriedLmaFlag = false;

    RecordHeader();
    if (UserShowingWhatNowFlag && typeof ShowWhatNow === "function") { ShowWhatNow(); }
}

function Update() {
    var currentTime = new Date().getTime();
    if (typeof IsSimPaused === "function" && IsSimPaused()) {
        LastOneSecUpdate = currentTime;
        LastTenSecUpdate = currentTime;
        MyTimeout = setTimeout(Update, TimeoutInterval);
        return;
    }
    var caseActive = (!CurrentState || CurrentState.finalState == 0);
    if (currentTime - LastOneSecUpdate >= 200) {
        LastOneSecUpdate = currentTime;
        if (caseActive) {
            if (UpdateOneSecCount == 0) {
                if (typeof ApplyDebugPinnedCe === "function") { ApplyDebugPinnedCe(); }
                PredictDrugDeltas();
                if (typeof ApplyDebugPinnedCe === "function") { ApplyDebugPinnedCe(); }
            }
            else if (UpdateOneSecCount == 1) { PredictRespParams(); }
            else if (UpdateOneSecCount == 2) { UpdateSurgeon(); }
            else if (UpdateOneSecCount == 3) {
                if (CurrentState.finalState == 0) {
                    ProcessModernEvents();
                    if (typeof StepDebugComplications === "function") { StepDebugComplications(1.0); }
                }
            }
            else if (UpdateOneSecCount == 4) {
                if (CurrentState.finalState == 0) {
                    CaseTimeInSec += 1;
                    StepPocLabs(1);
                    RecordSample(false);
                }
                UpdateNumberDisplay();
                UpdateEhrHeader();
                if (typeof RefreshQuickDock === "function") { RefreshQuickDock(); }
                if (typeof UpdateAlarms === "function") { UpdateAlarms(); }
                if (SimState && SimState.ui && SimState.ui.activeOverlay === "debug" && typeof RefreshDebugSuiteLive === "function") {
                    RefreshDebugSuiteLive();
                }
                UpdateOneSecCount = -1;
            }
            UpdateOneSecCount += 1;
        } else {
            UpdateNumberDisplay();
            UpdateEhrHeader();
            if (typeof RefreshQuickDock === "function") { RefreshQuickDock(); }
            if (SimState && SimState.ui && SimState.ui.activeOverlay === "debug" && typeof RefreshDebugSuiteLive === "function") {
                RefreshDebugSuiteLive();
            }
            UpdateOneSecCount = 0;
        }
    }
    if (currentTime - LastTenSecUpdate >= 10000) { LastTenSecUpdate = currentTime; }
    MyTimeout = setTimeout(Update, TimeoutInterval);
}

/**
 * Queues selected point-of-care OR lab panels with a 4 s simulated turnaround.
 * @param {Array<string>} panels Panel keys to order (abg, hct, lytes, gluc, act).
 * @return {boolean} True when at least one panel was queued.
 */
function QueuePocLabOrder(panels) {
    if (!SimState || !SimState.abg || !Array.isArray(panels) || panels.length === 0) return false;
    var abg = SimState.abg;
    if (!Array.isArray(abg.pendingLabs)) abg.pendingLabs = [];
    var order = {
        id: "lab_" + CaseTimeInSec + "_" + abg.pendingLabs.length,
        panels: panels.slice(),
        remainingSec: 4,
        totalSec: 4,
        orderedAtSec: CaseTimeInSec,
        orderedAtStr: (typeof MakeTimeStr === "function") ? MakeTimeStr() : (CaseTimeInSec + "s")
    };
    abg.pendingLabs.push(order);
    CaseLogStr2 += order.orderedAtStr + "  STAT POC lab drawn: " + panels.join(", ").toUpperCase() + ".\n";
    return true;
}

/**
 * Advances pending POC lab timers by dt simulated seconds and records completed snapshots.
 * @param {number} dt Simulated elapsed seconds.
 */
function StepPocLabs(dt) {
    if (!SimState || !SimState.abg || !Array.isArray(SimState.abg.pendingLabs)) return;
    var abg = SimState.abg;
    if (abg.pendingLabs.length === 0) return;
    var step = (typeof dt === "number" && isFinite(dt) && dt > 0) ? dt : 1;
    var completed = [];
    var remaining = [];
    for (var i = 0; i < abg.pendingLabs.length; i++) {
        var o = abg.pendingLabs[i];
        o.remainingSec -= step;
        if (o.remainingSec <= 0) {
            completed.push(o);
        } else {
            remaining.push(o);
        }
    }
    abg.pendingLabs = remaining;

    if (completed.length > 0) {
        if (!Array.isArray(abg.labHistory)) abg.labHistory = [];
        for (var c = 0; c < completed.length; c++) {
            var item = completed[c];
            var snap = {
                timeSec: CaseTimeInSec,
                timeStr: (typeof MakeTimeStr === "function") ? MakeTimeStr() : (CaseTimeInSec + "s"),
                panels: item.panels,
                ph: Number.isFinite(PrpArtPh) ? +PrpArtPh.toFixed(2) : 7.40,
                pco2: Number.isFinite(PrpArtPco2) ? Math.round(PrpArtPco2) : 40,
                po2: Number.isFinite(PrpArtPo2) ? Math.round(PrpArtPo2) : 95,
                hco3: Number.isFinite(PrpArtBicarb) ? +PrpArtBicarb.toFixed(1) : 24.0,
                be: Number.isFinite(PrpBaseExcess) ? +PrpBaseExcess.toFixed(1) : 0.0,
                lactate: Number.isFinite(PrpLactate) ? +PrpLactate.toFixed(1) : 1.0,
                hct: Number.isFinite(PrpHct) ? Math.round(PrpHct) : 40,
                na: Number.isFinite(Number(CurrentState && CurrentState.sodium)) ? Math.round(Number(CurrentState.sodium)) : 140,
                k: Number.isFinite(PrpPotassium) ? +PrpPotassium.toFixed(1) : 4.1,
                ica: Number.isFinite(abg.ionizedCa) ? +abg.ionizedCa.toFixed(2) : 1.20,
                glucose: Number.isFinite(PrpGlucose) ? Math.round(PrpGlucose) : 100,
                act: Number.isFinite(abg.actSec) ? Math.round(abg.actSec) : 120
            };
            abg.labHistory.push(snap);
            if (abg.labHistory.length > 12) abg.labHistory.shift();
            abg.lastLabDrawSec = CaseTimeInSec;

            var parts = [];
            if (item.panels.indexOf("abg") !== -1) {
                parts.push("ABG pH " + snap.ph.toFixed(2) + " PaCO2 " + snap.pco2 + " PaO2 " + snap.po2 + " BE " + snap.be.toFixed(1) + " Lac " + snap.lactate.toFixed(1));
            }
            if (item.panels.indexOf("hct") !== -1) parts.push("Hct " + snap.hct + "%");
            if (item.panels.indexOf("lytes") !== -1) parts.push("Na " + snap.na + " K+ " + snap.k.toFixed(1) + " iCa " + snap.ica.toFixed(2));
            if (item.panels.indexOf("gluc") !== -1) parts.push("Gluc " + snap.glucose);
            if (item.panels.indexOf("act") !== -1) parts.push("ACT " + snap.act + "s");
            CaseLogStr2 += snap.timeStr + "  POC Result: " + parts.join(" | ") + "\n";
            if (typeof PushTimelineEvent === "function") {
                PushTimelineEvent("lab", "POC Lab Result", parts.join(" | "), false);
            }
        }
    }

    if (SimState.ui && SimState.ui.activeTab === "chart" && SimState.ui.chartSubTab === "labs" && !SimState.ui.activeOverlay && typeof RefreshPocLabsUi === "function") {
        RefreshPocLabsUi();
    }
}

function UpdateSurgeon() {
    if (!CurrentCase || !UserCaseRunning || (CurrentState && CurrentState.finalState !== 0)) { return; }
    var closingDur = (CurrentCase.durationClosing !== undefined && CurrentCase.durationClosing !== null) ? CurrentCase.durationClosing : 180;
    var changed = false;

    if ((UserSurgeonModeStr == "prepping") && (CaseTimeInSec - SurgeonStartTime >= CurrentCase.durationPrep)) {
        UserSurgeonModeStr = "readyToMakeIncision";
        SimState.case.surgicalPhase = "readyToMakeIncision";
        changed = true;
    } else if ((UserSurgeonModeStr == "makingIncision") && (CaseTimeInSec - SurgeonStartTime >= 10)) {
        UserSurgeonModeStr = "operating";
        SimState.case.surgicalPhase = "operating";
        SurgeonStartTime = CaseTimeInSec;
        ModernEventState.times["incision"] = CaseTimeInSec;
        changed = true;
    } else if ((UserSurgeonModeStr == "operating") && (CaseTimeInSec - SurgeonStartTime >= CurrentCase.durationSurgery)) {
        UserSurgeonModeStr = "closing";
        SimState.case.surgicalPhase = "closing";
        SurgeonStartTime = CaseTimeInSec;
        changed = true;
    } else if ((UserSurgeonModeStr == "closing") && (CaseTimeInSec - SurgeonStartTime >= closingDur)) {
        UserSurgeonModeStr = "done";
        SimState.case.surgicalPhase = "done";
        changed = true;
    }

    if (!changed) return;

    UpdateEhrHeader();
    var activeTab = (SimState && SimState.ui) ? SimState.ui.activeTab : "airway";
    var activeOverlay = (SimState && SimState.ui) ? SimState.ui.activeOverlay : null;

    if (activeTab === "or" && !activeOverlay && typeof ShowSurgeonScreen === "function") {
        ShowSurgeonScreen();
    } else if (SimState && SimState.ui) {
        SimState.ui.orNotification = true;
        var badge = $("orTabBadge");
        if (badge) {
            badge.style.display = "inline-block";
            var activeReq = (SimState.case && SimState.case.surgeonReq) ? SimState.case.surgeonReq : null;
            var isUrg = Boolean(activeReq && activeReq.status === "active" && activeReq.attempt >= 3);
            if (badge.classList && badge.classList.toggle) badge.classList.toggle("is-urgent", isUrg);
        }
    }
}

document.addEventListener("visibilitychange", function () {
    if (document.hidden && UserCaseRunning && typeof ClickBtnTime === "function") {
        var alreadyPaused = (typeof IsSimPaused === "function") ? IsSimPaused() : !MyTimeout;
        if (!alreadyPaused) {
            ClickBtnTime();
        }
    }
});
