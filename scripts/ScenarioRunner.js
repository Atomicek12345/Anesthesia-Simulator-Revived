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

    SimState.hemo.hr = -99;
    SimState.hemo.baseHr = -99;

    var lbm = (SimState.case.currentCase && (SimState.case.currentCase.leanBodyMass || (SimState.case.currentCase.patient && SimState.case.currentCase.patient.leanBodyMass))) || 54;
    if (lbm < 11) {
        SimState.vent.bagRr = 20; SimState.vent.bagTv = 10; SimState.vent.ventRr = 20; SimState.vent.ventTv = 10;
    } else if (lbm < 21) {
        SimState.vent.bagRr = 16; SimState.vent.bagTv = 100; SimState.vent.ventRr = 16; SimState.vent.ventTv = 100;
    } else if (lbm < 101) {
        SimState.vent.bagRr = 12; SimState.vent.bagTv = 200; SimState.vent.ventRr = 10; SimState.vent.ventTv = 20 * Math.floor((6 * lbm) / 20);
    } else {
        SimState.vent.bagRr = 10; SimState.vent.bagTv = 400; SimState.vent.ventRr = 8; SimState.vent.ventTv = 600;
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
            return CompareOp(SimState.case.timeInSec, condition.value, condition.op);
        case "timeSinceEvent":
            var evTime = ModernEventState.times[condition.event];
            if (evTime === undefined) return false;
            return CompareOp(SimState.case.timeInSec - evTime, condition.value, condition.op);
        case "eventFired":
            return Boolean(ModernEventState.fired[condition.event]) === condition.value;
        case "surgicalPhase":
            return (SimState.case.surgeonModeStr == condition.value);
        case "tryLaryTube": return SimState.airway.triedLaryTubeFlag == condition.value;
        case "tryFo": return SimState.airway.triedFoFlag == condition.value;
        case "tryLma": return SimState.airway.triedLmaFlag == condition.value;
        case "checkTube": return SimState.airway.checkedTubeFlag == condition.value;
        case "adjustHead": return SimState.airway.adjustedHeadFlag == condition.value;
        case "nasalAirway": return SimState.airway.insertedNasalFlag == condition.value;
        case "oralAirway": return SimState.airway.insertedOralFlag == condition.value;
        case "doingCricoid": return SimState.airway.doingCricoidFlag == condition.value;
        case "suction": return SimState.airway.suctionedFlag == condition.value;
        case "airwayLma": return (SimState.airway.airwayStr == "lma") == condition.value;
        case "airwayTube": return (SimState.airway.airwayStr == "tube") == condition.value;
        case "airwayCrico": return (SimState.airway.airwayStr == "crico") == condition.value;
        case "tubeAbove": return (SimState.airway.tubeStatusStr == "tubeAboveCords") == condition.value;
        case "tubeEsoph": return (SimState.airway.tubeStatusStr == "tubeInEsophagus") == condition.value;
        case "tubeMainstem": return (SimState.airway.tubeStatusStr == "tubeInRightMainstem") == condition.value;
        case "tubeTrachea": return (SimState.airway.tubeStatusStr == "tubeInTrachea") == condition.value;
        case "doa": return CompareOp(SimState.drugs.doa, condition.value, condition.op);
        case "mac": return CompareOp(SimState.gas.mac, condition.value, condition.op);
        case "mic": return CompareOp(SimState.drugs.mic, condition.value, condition.op);
        case "nmb": return CompareOp(SimState.drugs.nmb, condition.value, condition.op);
        case "nitrousOxide": return CompareOp(SimState.gas.alvN2O, condition.value, condition.op);
        case "tFluid": return CompareOp(SimState.fluids.totalFluid, condition.value, condition.op);
        case "aspirateCvp": return SimState.ui.aspiratedCvpFlag == condition.value;
        case "level": return (SimState.ui.positionStr == "supine") == condition.value;
        case "revTrend": return (SimState.ui.positionStr == "reverseTrend") == condition.value;
        case "trend": return (SimState.ui.positionStr == "trend") == condition.value;
        case "makeIncision": return SimState.case.makeIncisionFlag == condition.value;
        case "doingSurgery": return (SimState.case.surgeonModeStr == "operating") == condition.value;
        case "chestTube": return SimState.airway.insertedChestTubeFlag == condition.value;
        case "defib": return (SimState.hemo.defibedEnergy > 0) && !SimState.hemo.syncedFlag && CompareOp(SimState.hemo.defibedEnergy, condition.value, condition.op);
        case "sync": return (SimState.hemo.defibedEnergy > 0) && SimState.hemo.syncedFlag && CompareOp(SimState.hemo.defibedEnergy, condition.value, condition.op);
        case "doingCpr": return SimState.hemo.doingCprFlag == condition.value;
        case "floodField": return SimState.ui.floodedFieldFlag == condition.value;
        case "icedIv": return SimState.ui.doingIcedIvFlag == condition.value;
        case "icedLavage": return SimState.ui.doingIcedLavageFlag == condition.value;
        case "icePack": return SimState.ui.doingIcePackFlag == condition.value;
        case "warmBlanket": return SimState.ui.doingWarmBlanketFlag == condition.value;
        case "warmIv": return SimState.ui.doingWarmIvFlag == condition.value;
        case "checkCircuit": return SimState.vent.checkedCircuitFlag == condition.value;
        case "o2Sat": return CompareOp(SimState.gas.spo2, condition.value, condition.op);
        case "pCO2": return CompareOp(SimState.abg.artPco2, condition.value, condition.op);
        case "etco2": return CompareOp(SimState.gas.etCo2, condition.value, condition.op);
        case "spontRr": return CompareOp(SimState.resp.alvRr, condition.value, condition.op);
        case "spontTv": return CompareOp(SimState.resp.alvTv, condition.value, condition.op);
        case "peep": return CompareOp(SimState.vent.peep, condition.value, condition.op);
        case "pip": return CompareOp(SimState.resp.monPip, condition.value, condition.op);
        case "hr": return CompareOp(SimState.hemo.hr, condition.value, condition.op);
        case "sbp": return CompareOp(SimState.hemo.abpS, condition.value, condition.op);
        case "map": return CompareOp(SimState.hemo.abpM, condition.value, condition.op);
        case "cvp": return CompareOp(SimState.hemo.cvp, condition.value, condition.op);
        case "co": return CompareOp(SimState.hemo.co, condition.value, condition.op);
        case "temp": return CompareOp(SimState.hemo.temperature, condition.value, condition.op);
        case "ebl": return CompareOp(SimState.fluids.totalEbl, condition.value, condition.op);
        case "pot": return CompareOp(SimState.abg.potassium, condition.value, condition.op);
        case "hct": return CompareOp(SimState.abg.hct, condition.value, condition.op);
        case "lactate": return CompareOp(window.PrpLactate || 0, condition.value, condition.op);
        case "baseExcess": return CompareOp(window.PrpBaseExcess || 0, condition.value, condition.op);
        case "ph": return CompareOp(SimState.abg.artPh, condition.value, condition.op);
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
    if (!SimState.case.currentCase || !SimState.case.currentState) return;
    var hemo = (typeof SimState !== "undefined" && SimState) ? SimState.hemo : null;
    var rhythm = SimState.case.currentState.rhythm || "Sinus1";
    var isDead = Boolean(hemo && hemo.dead);
    var isPea = Boolean(hemo && hemo.peaActive && !isDead);
    var isPulselessVt = Boolean(hemo && hemo.pulselessVtach && rhythm === "Vtach3" && !isDead);
    var isArrest = (isDead || isPea || isPulselessVt || rhythm === "Asystole1" || rhythm === "Vfib2" || SimState.hemo.hr < 11);

    if (isDead) {
        SimState.case.currentState.mentalStatusMsg = "Patient expired - unresponsive, no spontaneous movement or respiration.";
        SimState.case.currentState.lidReflexMsg = "The lid reflex is absent.";
        SimState.case.currentState.pupilsMsg = "The pupils are fixed and dilated.";
        SimState.case.currentState.heartSoundsMsg = "Heart sounds are absent.";
        SimState.case.currentState.pulseMsg = "No palpable central or peripheral pulse.";
        SimState.case.currentState.skinMsg = "Skin is cold, pale, and cyanotic.";
        return;
    }

    if (isArrest) {
        if (!SimState.case.currentState._customMental) {
            SimState.case.currentState.mentalStatusMsg = "The patient is unconscious and unresponsive.";
            SimState.case.currentState.lidReflexMsg = "The lid reflex is absent.";
            SimState.case.currentState.pupilsMsg = "The pupils are dilated and sluggish/fixed.";
        }
        SimState.case.currentState.heartSoundsMsg = "Heart sounds are absent (cardiac arrest!).";
        SimState.case.currentState.pulseMsg = SimState.hemo.doingCprFlag
            ? "Weak femoral/carotid pulse felt only with chest compressions."
            : "No palpable pulse (cardiac arrest!).";
        var skinArrest = String(SimState.case.currentState.skinMsg || "");
        if (skinArrest.indexOf("rash") === -1 && skinArrest.indexOf("urticaria") === -1 && skinArrest.indexOf("erythema") === -1) {
            SimState.case.currentState.skinMsg = "Skin is mottled, pale, and cyanotic.";
        }
        return;
    }

    if (!SimState.case.currentState._customMental) {
        if (SimState.drugs.doa >= 0.9) {
            SimState.case.currentState.mentalStatusMsg = "The patient is unconscious and unresponsive.";
            SimState.case.currentState.lidReflexMsg = "The lid reflex is absent.";
            SimState.case.currentState.pupilsMsg = "The pupils are small and non-reactive.";
        } else if (SimState.drugs.doa >= 0.3) {
            SimState.case.currentState.mentalStatusMsg = "The patient is sedated with slowed response to voice.";
            SimState.case.currentState.lidReflexMsg = "There is mild ptosis; lid reflex is sluggish.";
            SimState.case.currentState.pupilsMsg = "The pupils are equal and reactive.";
        } else if (SimState.drugs.nmb > 0.7) {
            SimState.case.currentState.mentalStatusMsg = "The patient is unable to move but appears awake and distressed!";
            SimState.case.currentState.lidReflexMsg = "The lid reflex is abolished by neuromuscular blockade.";
            SimState.case.currentState.pupilsMsg = "The pupils are dilated and reactive.";
        } else {
            SimState.case.currentState.mentalStatusMsg = "The patient is awake and alert.";
            SimState.case.currentState.lidReflexMsg = "The lid reflex is present.";
            SimState.case.currentState.pupilsMsg = "The pupils are equal, round, and reactive to light.";
        }
    }

    var skinNow = String(SimState.case.currentState.skinMsg || "");
    if (SimState.hemo.abpM < 45 || SimState.case.currentState.spSignal === 0) {
        SimState.case.currentState.pulseMsg = "Peripheral pulses absent; central pulse weak and thready.";
        SimState.case.currentState.heartSoundsMsg = "Heart sounds are distant and muffled.";
        if (skinNow.indexOf("rash") === -1 && skinNow.indexOf("urticaria") === -1 && skinNow.indexOf("erythema") === -1) {
            SimState.case.currentState.skinMsg = (SimState.gas.spo2 < 85)
                ? "Skin is pale, cool, and cyanotic with delayed capillary refill."
                : "Skin is pale, cool, and clammy with delayed capillary refill.";
        }
    } else if (SimState.hemo.abpM < 60) {
        SimState.case.currentState.pulseMsg = "Pulses are weak and thready.";
        SimState.case.currentState.heartSoundsMsg = StateDefault.heartSoundsMsg;
    } else {
        SimState.case.currentState.pulseMsg = StateDefault.pulseMsg;
        SimState.case.currentState.heartSoundsMsg = StateDefault.heartSoundsMsg;
        if (skinNow.indexOf("rash") === -1 && skinNow.indexOf("urticaria") === -1 && skinNow.indexOf("erythema") === -1) {
            SimState.case.currentState.skinMsg = StateDefault.skinMsg;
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

    if (!SimState.case.running || !SimState.case.currentCase) {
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

    var summaryText = SimState.case.currentCase.title || "Active Case";
    if (SimState.case.currentCase.ctx) {
        var ctx = SimState.case.currentCase.ctx;
        var sexChar = (ctx.demo && ctx.demo.sex) ? ctx.demo.sex : "";
        summaryText = ctx.ageStr + (sexChar ? " " + sexChar : "") + " • " + ctx.lbm + " kg • " + ctx.surgery;
    } else if (SimState.case.currentCase.leanBodyMass) {
        summaryText = SimState.case.currentCase.title + " • " + SimState.case.currentCase.leanBodyMass + " kg";
    }
    if (titleEl) {
        titleEl.textContent = summaryText;
        titleEl.title = SimState.case.currentCase.title || summaryText;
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
            : (phaseMap[SimState.case.surgeonModeStr] || { t: "PREOP", c: "phase-preop" });
        phaseEl.textContent = pInfo.t;
        phaseEl.className = "phase-pill " + pInfo.c;
    }

    if (resusBtn) {
        var rhythm = SimState.case.currentState ? SimState.case.currentState.rhythm : "Sinus1";
        var isPea = Boolean(typeof SimState !== "undefined" && SimState && SimState.hemo && SimState.hemo.peaActive);
        var isCrisis = (isPea || rhythm === "Asystole1" || rhythm === "Vfib2" || rhythm === "Vtach3" || (typeof SimState.hemo.hr === "number" && SimState.hemo.hr < 11));
        resusBtn.classList.toggle("crisis-pulse", Boolean(isCrisis && (!SimState.case.currentState || SimState.case.currentState.finalState === 0)));
    }

    if (menuDebrief) menuDebrief.style.display = "block";
}

/**
 * Finalizes the pass/fail outcome, opens APL valve to 0, and triggers debriefing if configured.
 */
function FinalizeCaseOutcome() {
    if (!SimState.case.currentCase || !SimState.case.currentState) return;
    if (typeof SimState !== "undefined" && SimState && SimState.case) {
        if (SimState.case._finalizedOutcome) return;
        SimState.case._finalizedOutcome = true;
    }
    if (SimState.case.currentState.finalState === 1 && SimState.case.score >= SimState.case.currentCase.possiblePoints * 0.7) {
        SimState.case.gradeStr = "Pass";
    } else if (SimState.case.currentState.finalState === -1) {
        SimState.case.gradeStr = "Fail";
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
    if (SimState.case.currentCase.autoDebrief || SimState.case.currentState.finalState === -1) {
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
    if (!SimState.case.currentCase || !SimState.case.currentState) return;
    UpdateModernExam();
    var events = SimState.case.currentCase.events || [];
    var pendingBolusConds = [];
    var usedDefibThisTick = false;
    for (var i = 0; i < events.length; i++) {
        var ev = events[i];
        var evId = (ev.id !== undefined && ev.id !== null) ? ev.id : ("__idx_" + i);
        if (ev.once !== false && ModernEventState.fired[evId]) continue;
        if (ev.cooldown && ModernEventState.times[evId] !== undefined && (SimState.case.timeInSec - ModernEventState.times[evId]) < ev.cooldown) continue;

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
        ModernEventState.times[evId] = SimState.case.timeInSec;
        for (var bc = 0; bc < conds.length; bc++) {
            if (conds[bc].type == "bDrug") pendingBolusConds.push(conds[bc]);
            if (conds[bc].type == "defib" || conds[bc].type == "sync") usedDefibThisTick = true;
        }

        if (ev.points) { SimState.case.score += ev.points; }
        if (ev.log) { SimState.ui.caseLogStr2 = SimState.ui.caseLogStr2.concat(ev.log + (ev.points ? " (" + (ev.points > 0 ? "+" : "") + ev.points + " points)" : "") + "\n"); }

        if (ev.effects) {
            for (var key in ev.effects) {
                if (Object.prototype.hasOwnProperty.call(ev.effects, key)) {
                    SimState.case.currentState[key] = ev.effects[key];
                    if (key === "mentalStatusMsg") SimState.case.currentState._customMental = true;
                }
            }
        }
        if (ev.whatNext) { SimState.case.currentState.whatNextMsg = ev.whatNext; }
        if (ev.recordMsg) {
            SimState.case.currentState.recordMsg = ev.recordMsg;
            RecordHeader();
        }
        if (ev.finalState !== undefined) {
            SimState.case.currentState.finalState = ev.finalState;
        }
        if (SimState.ui.showingWhatNowFlag && typeof ShowWhatNow === "function") { ShowWhatNow(); }
        if (SimState.case.currentState.finalState !== 0) {
            FinalizeCaseOutcome();
            break;
        }
    }

    if (pendingBolusConds.length > 0) {
        ConsumeBolusConditions(pendingBolusConds);
    }
    if (usedDefibThisTick) {
        SimState.hemo.defibedEnergy = 0;
    }

    if (SimState.case.currentCase && typeof SimState.case.currentCase.onTick === "function" && SimState.case.currentState.finalState === 0) {
        SimState.case.currentCase.onTick(1.0);
        if (SimState.case.currentState.finalState !== 0) {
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
        : (caseSel ? parseInt(caseSel.value, 10) : SimState.case.currentCaseIndex);
    if (!(tmpIndex >= 1) || !CaseData[tmpIndex]) { return; }

    SimState.case.currentCaseIndex = tmpIndex;
    SimState.case.currentCase = InstantiateCaseDefinition(CaseData[SimState.case.currentCaseIndex]);
    if (SimState.case.currentCase && typeof SimState.case.currentCase.resetForRetry === "function") {
        SimState.case.currentCase.resetForRetry();
    }

    InitializeCaseParams();
    SimState.case.timeInSec = 0;
    SimState.case.updateOneSecCount = 0;
    var currentTime = new Date().getTime();
    SimState.case.lastOneSecUpdate = currentTime;
    SimState.case.lastTenSecUpdate = currentTime;
    SimState.case.currentStateIndex = 0;
    SimState.monitor.connectedThisCaseFlag = false;
    ResetWaveformSynth();
    SetCurrentState();
    SimState.monitor.nbpM = 0;

    SimState.case.running = true;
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

    if (SimState.case.timeoutId) { clearTimeout(SimState.case.timeoutId); }
    $("btnGo").disabled = false;
    $("selNbpInterval").disabled = false;
    $("btnGo").className = "clsButtonEnabled";
    ResetA500GasMixer(false);
    SimState.monitor.nbpModeStr = "deflating";
    SimState.monitor.nbpM = -16;
    SimState.monitor.nbpInterval = parseFloat($("selNbpInterval").value);
    SimState.monitor.nbpTimer = Math.round(SimState.monitor.nbpInterval * 60);
    UpdateNumberDisplay();
    if (typeof RefreshQuickDock === "function") RefreshQuickDock();
    if (typeof EnsureAudioCtx === "function") { EnsureAudioCtx(); }
    StartWaveformLoop();
    SimState.case.timeoutId = setTimeout(Update, TimeoutInterval);
}

function SetCurrentState() {
    SimState.case.currentState = Object.assign({}, StateDefault, SimState.case.currentCase.patient || {}, {
        finalState: 0,
        whatNextMsg: SimState.case.currentCase.initialWhatNext || "Establish IV access and monitor the patient.",
        recordMsg: SimState.case.currentCase.initialRecordMsg || "Patient in OR awaiting induction.",
        _customMental: false
    });

    SimState.case.stateStartTime = SimState.case.timeInSec;

    if (SimState.hemo.hr == -99) {
        SimState.hemo.hr = SimState.case.currentState.baseHr;
        SimState.hemo.baseHr = SimState.case.currentState.baseHr;
        SimState.hemo.baseSpRate = SimState.case.currentState.spRate;
        SimState.hemo.abpS = SimState.case.currentState.baseAbpS;
        SimState.hemo.abpD = SimState.case.currentState.baseAbpD;
        SimState.hemo.abpM = SimState.case.currentState.baseAbpM;
        SimState.hemo.baseAbpS = SimState.case.currentState.baseAbpS;
        SimState.hemo.baseAbpD = SimState.case.currentState.baseAbpD;
        SimState.hemo.baseAbpM = SimState.case.currentState.baseAbpM;
        SimState.hemo.cvp = SimState.case.currentState.cvp;
        SimState.hemo.baseCvp = SimState.case.currentState.cvp;
        SimState.hemo.papS = SimState.case.currentState.papS;
        SimState.hemo.papD = SimState.case.currentState.papD;
        SimState.hemo.papM = SimState.case.currentState.papM;
        SimState.hemo.papW = SimState.case.currentState.papW;
        SimState.hemo.basePapS = SimState.case.currentState.papS;
        SimState.hemo.basePapD = SimState.case.currentState.papD;
        SimState.hemo.basePapM = SimState.case.currentState.papM;
        SimState.hemo.basePapW = SimState.case.currentState.papW;
        SimState.hemo.co = SimState.case.currentState.cardiacOutput;
        SimState.hemo.baseCo = SimState.case.currentState.cardiacOutput;
        SimState.resp.monRr = SimState.case.currentState.spontRr;
        SimState.abg.glucose = SimState.case.currentState.glucose;
        SimState.hemo.temperature = SimState.case.currentState.temperature;
        SimState.abg.hct = SimState.case.currentState.hct;
        SimState.abg.potassium = SimState.case.currentState.basePot;
        SimState.abg.artBicarb = SimState.case.currentState.baseBicarb;
        SimState.resp.mv = SimState.case.currentState.spontRr * SimState.case.currentState.spontTv;
        SimState.gas.spo2 = (SimState.case.currentCase.initialSat !== undefined)
            ? SimState.case.currentCase.initialSat
            : ((typeof CaseDefault !== "undefined" && CaseDefault.initialSat !== undefined) ? CaseDefault.initialSat : 96);
    }

    PredictDrugDeltas();
    PredictRespParams();
    SimState.monitor.hemoCurrentPoint = 0;
    SimState.monitor.respCurrentPoint = 1;

    SimState.airway.adjustedHeadFlag = false;
    SimState.airway.checkedTubeFlag = false;
    SimState.hemo.defibedEnergy = 0;
    SimState.airway.insertedNasalFlag = false;
    SimState.airway.insertedOralFlag = false;
    SimState.case.makeIncisionFlag = false;
    SimState.airway.suctionedFlag = false;
    SimState.airway.triedFoFlag = false;
    SimState.airway.triedLaryTubeFlag = false;
    SimState.airway.triedLmaFlag = false;

    RecordHeader();
    if (SimState.ui.showingWhatNowFlag && typeof ShowWhatNow === "function") { ShowWhatNow(); }
}

function Update() {
    var currentTime = new Date().getTime();
    if (typeof IsSimPaused === "function" && IsSimPaused()) {
        SimState.case.lastOneSecUpdate = currentTime;
        SimState.case.lastTenSecUpdate = currentTime;
        SimState.case.timeoutId = setTimeout(Update, TimeoutInterval);
        return;
    }
    var caseActive = (!SimState.case.currentState || SimState.case.currentState.finalState == 0);
    if (currentTime - SimState.case.lastOneSecUpdate >= 200) {
        SimState.case.lastOneSecUpdate = currentTime;
        if (caseActive) {
            if (SimState.case.updateOneSecCount == 0) {
                if (typeof ApplyDebugPinnedCe === "function") { ApplyDebugPinnedCe(); }
                PredictDrugDeltas();
                if (typeof ApplyDebugPinnedCe === "function") { ApplyDebugPinnedCe(); }
            }
            else if (SimState.case.updateOneSecCount == 1) { PredictRespParams(); }
            else if (SimState.case.updateOneSecCount == 2) { UpdateSurgeon(); }
            else if (SimState.case.updateOneSecCount == 3) {
                if (SimState.case.currentState.finalState == 0) {
                    ProcessModernEvents();
                    if (typeof StepDebugComplications === "function") { StepDebugComplications(1.0); }
                }
            }
            else if (SimState.case.updateOneSecCount == 4) {
                if (SimState.case.currentState.finalState == 0) {
                    SimState.case.timeInSec += 1;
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
                SimState.case.updateOneSecCount = -1;
            }
            SimState.case.updateOneSecCount += 1;
        } else {
            UpdateNumberDisplay();
            UpdateEhrHeader();
            if (typeof RefreshQuickDock === "function") { RefreshQuickDock(); }
            if (SimState && SimState.ui && SimState.ui.activeOverlay === "debug" && typeof RefreshDebugSuiteLive === "function") {
                RefreshDebugSuiteLive();
            }
            SimState.case.updateOneSecCount = 0;
        }
    }
    if (currentTime - SimState.case.lastTenSecUpdate >= 10000) { SimState.case.lastTenSecUpdate = currentTime; }
    SimState.case.timeoutId = setTimeout(Update, TimeoutInterval);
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
        id: "lab_" + SimState.case.timeInSec + "_" + abg.pendingLabs.length,
        panels: panels.slice(),
        remainingSec: 4,
        totalSec: 4,
        orderedAtSec: SimState.case.timeInSec,
        orderedAtStr: (typeof MakeTimeStr === "function") ? MakeTimeStr() : (SimState.case.timeInSec + "s")
    };
    abg.pendingLabs.push(order);
    SimState.ui.caseLogStr2 += order.orderedAtStr + "  STAT POC lab drawn: " + panels.join(", ").toUpperCase() + ".\n";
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
                timeSec: SimState.case.timeInSec,
                timeStr: (typeof MakeTimeStr === "function") ? MakeTimeStr() : (SimState.case.timeInSec + "s"),
                panels: item.panels,
                ph: Number.isFinite(SimState.abg.artPh) ? +SimState.abg.artPh.toFixed(2) : 7.40,
                pco2: Number.isFinite(SimState.abg.artPco2) ? Math.round(SimState.abg.artPco2) : 40,
                po2: Number.isFinite(SimState.abg.artPo2) ? Math.round(SimState.abg.artPo2) : 95,
                hco3: Number.isFinite(SimState.abg.artBicarb) ? +SimState.abg.artBicarb.toFixed(1) : 24.0,
                be: Number.isFinite(PrpBaseExcess) ? +PrpBaseExcess.toFixed(1) : 0.0,
                lactate: Number.isFinite(PrpLactate) ? +PrpLactate.toFixed(1) : 1.0,
                hct: Number.isFinite(SimState.abg.hct) ? Math.round(SimState.abg.hct) : 40,
                na: Number.isFinite(Number(SimState.case.currentState && SimState.case.currentState.sodium)) ? Math.round(Number(SimState.case.currentState.sodium)) : 140,
                k: Number.isFinite(SimState.abg.potassium) ? +SimState.abg.potassium.toFixed(1) : 4.1,
                ica: Number.isFinite(abg.ionizedCa) ? +abg.ionizedCa.toFixed(2) : 1.20,
                glucose: Number.isFinite(SimState.abg.glucose) ? Math.round(SimState.abg.glucose) : 100,
                act: Number.isFinite(abg.actSec) ? Math.round(abg.actSec) : 120
            };
            abg.labHistory.push(snap);
            if (abg.labHistory.length > 12) abg.labHistory.shift();
            abg.lastLabDrawSec = SimState.case.timeInSec;

            var parts = [];
            if (item.panels.indexOf("abg") !== -1) {
                parts.push("ABG pH " + snap.ph.toFixed(2) + " PaCO2 " + snap.pco2 + " PaO2 " + snap.po2 + " BE " + snap.be.toFixed(1) + " Lac " + snap.lactate.toFixed(1));
            }
            if (item.panels.indexOf("hct") !== -1) parts.push("Hct " + snap.hct + "%");
            if (item.panels.indexOf("lytes") !== -1) parts.push("Na " + snap.na + " K+ " + snap.k.toFixed(1) + " iCa " + snap.ica.toFixed(2));
            if (item.panels.indexOf("gluc") !== -1) parts.push("Gluc " + snap.glucose);
            if (item.panels.indexOf("act") !== -1) parts.push("ACT " + snap.act + "s");
            SimState.ui.caseLogStr2 += snap.timeStr + "  POC Result: " + parts.join(" | ") + "\n";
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
    if (!SimState.case.currentCase || !SimState.case.running || (SimState.case.currentState && SimState.case.currentState.finalState !== 0)) { return; }
    var closingDur = (SimState.case.currentCase.durationClosing !== undefined && SimState.case.currentCase.durationClosing !== null) ? SimState.case.currentCase.durationClosing : 180;
    var changed = false;

    if ((SimState.case.surgeonModeStr == "prepping") && (SimState.case.timeInSec - SimState.case.surgeonStartTime >= SimState.case.currentCase.durationPrep)) {
        SimState.case.surgeonModeStr = "readyToMakeIncision";
        SimState.case.surgicalPhase = "readyToMakeIncision";
        changed = true;
    } else if ((SimState.case.surgeonModeStr == "makingIncision") && (SimState.case.timeInSec - SimState.case.surgeonStartTime >= 10)) {
        SimState.case.surgeonModeStr = "operating";
        SimState.case.surgicalPhase = "operating";
        SimState.case.surgeonStartTime = SimState.case.timeInSec;
        ModernEventState.times["incision"] = SimState.case.timeInSec;
        changed = true;
    } else if ((SimState.case.surgeonModeStr == "operating") && (SimState.case.timeInSec - SimState.case.surgeonStartTime >= SimState.case.currentCase.durationSurgery)) {
        SimState.case.surgeonModeStr = "closing";
        SimState.case.surgicalPhase = "closing";
        SimState.case.surgeonStartTime = SimState.case.timeInSec;
        changed = true;
    } else if ((SimState.case.surgeonModeStr == "closing") && (SimState.case.timeInSec - SimState.case.surgeonStartTime >= closingDur)) {
        SimState.case.surgeonModeStr = "done";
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
    if (document.hidden && SimState.case.running && typeof ClickBtnTime === "function") {
        var alreadyPaused = (typeof IsSimPaused === "function") ? IsSimPaused() : !SimState.case.timeoutId;
        if (!alreadyPaused) {
            ClickBtnTime();
        }
    }
});
