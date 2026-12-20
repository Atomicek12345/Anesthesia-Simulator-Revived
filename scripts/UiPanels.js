"use strict";

// 1. DOM & CONTROL BUILDERS

function uiEl(tag, opts, children) {
    var node = document.createElement(tag);
    if (opts) {
        if (opts.id) node.id = opts.id;
        if (opts.cls) node.className = opts.cls;
        if (opts.text !== undefined) node.textContent = opts.text;
        if (opts.html !== undefined) node.innerHTML = opts.html;
        if (opts.type) node.type = opts.type;
        if (opts.name) node.name = opts.name;
        if (opts.src) node.src = opts.src;
        if (opts.htmlFor) node.htmlFor = opts.htmlFor;
        if (opts.placeholder) node.placeholder = opts.placeholder;
        if (opts.autocomplete) node.autocomplete = opts.autocomplete;
        if (opts.title) node.title = opts.title;
        if (opts.width !== undefined) node.width = opts.width;
        if (opts.height !== undefined) node.height = opts.height;
        if (opts.disabled !== undefined) node.disabled = opts.disabled;
        if (opts.checked !== undefined) node.checked = opts.checked;
        if (opts.style) {
            for (var sk in opts.style) {
                if (Object.prototype.hasOwnProperty.call(opts.style, sk)) node.style[sk] = opts.style[sk];
            }
        }
        if (opts.on) {
            for (var ev in opts.on) {
                if (Object.prototype.hasOwnProperty.call(opts.on, ev) && opts.on[ev]) {
                    node.addEventListener(ev, opts.on[ev]);
                }
            }
        }
    }
    if (children) {
        for (var i = 0; i < children.length; i++) {
            if (children[i]) node.appendChild(children[i]);
        }
    }
    return node;
}

function uiBtn(id, label, enabled, onClick, extraCls) {
    var cls = enabled ? "clsButtonEnabled" : "clsButtonDisabled";
    if (extraCls) cls = extraCls + " " + cls;
    return uiEl("button", {
        type: "button",
        id: id,
        html: label,
        disabled: !enabled,
        cls: cls,
        on: onClick ? { click: onClick } : null
    });
}

function uiSelect(id, options, value, onChange, scrub) {
    var sel = uiEl("select", { id: id, name: id });
    for (var i = 0; i < options.length; i++) {
        var o = options[i];
        var val = (o !== null && typeof o === "object") ? o.v : o;
        var txt = (o !== null && typeof o === "object") ? o.t : o;
        var opt = uiEl("option", { html: String(txt) });
        opt.value = val;
        sel.appendChild(opt);
    }
    if (value !== undefined) sel.value = value;
    if (onChange) sel.addEventListener("change", onChange);
    if (scrub) setTimeout(function () { if ($(id) && typeof EnableWheelScrub === "function") EnableWheelScrub(id); }, 0);
    return sel;
}

function uiCheck(id, labelText, checked, onClick) {
    var cb = uiEl("input", {
        type: "checkbox",
        id: id,
        checked: Boolean(checked),
        on: onClick ? { click: onClick } : null
    });
    var lbl = uiEl("label", { htmlFor: id, text: labelText, style: { marginLeft: "5px", cursor: "pointer" } });
    return uiEl("div", { style: { display: "flex", alignItems: "center" } }, [cb, lbl]);
}

function ResetCenterScreen() {
    UserShowingWhatNowFlag = false;
    if ($("divDisplayContent")) {
        $("divDisplayContent").innerHTML = "";
        $("divDisplayContent").style.height = "";
    }
    if ($("divCaseLog2")) $("divCaseLog2").hide();
}

function GetPedsScale() {
    var lbm = (typeof CurrentCase !== "undefined" && CurrentCase && CurrentCase.leanBodyMass) ? CurrentCase.leanBodyMass : 70;
    if (lbm < 12) return 10;
    if (lbm < 25) return 4;
    if (lbm < 45) return 2;
    return 1;
}

// 2. WORKSPACE TAB & OVERLAY ROUTER

function SyncWorkflowTabStyles() {
    var active = (SimState && SimState.ui) ? SimState.ui.activeTab : "airway";
    var map = [
        ["tabAirway", "airway"],
        ["tabDrugs", "drugs"],
        ["tabChart", "chart"],
        ["tabOr", "or"]
    ];
    for (var i = 0; i < map.length; i++) {
        var el = $(map[i][0]);
        if (el) el.classList.toggle("active", active === map[i][1]);
    }
}

function SwitchWorkspaceTab(tabName, subTab) {
    var valid = (tabName === "airway" || tabName === "drugs" || tabName === "chart" || tabName === "or") ? tabName : "airway";
    if (typeof CloseQuickEditPopover === "function") CloseQuickEditPopover();
    CloseOverlay(true);

    if (SimState && SimState.ui) {
        SimState.ui.activeTab = valid;
        if (subTab && valid === "chart") {
            SimState.ui.chartSubTab = subTab;
        }
        if (valid === "or") {
            SimState.ui.orNotification = false;
        }
    }
    if (valid === "or" && $("orTabBadge")) {
        $("orTabBadge").style.display = "none";
    }
    SyncWorkflowTabStyles();

    if (!UserCaseRunning || !CurrentCase) {
        ShowNewCaseScreen();
        return;
    }

    if (valid === "airway") {
        ShowAirwayAndVentTab();
    } else if (valid === "drugs") {
        ShowDrugsAndIvsTab();
    } else if (valid === "chart") {
        ShowChartTab(subTab || (SimState && SimState.ui ? SimState.ui.chartSubTab : "preop"));
    } else {
        ShowOrSetupTab();
    }
}

function CloseOverlay() {
    UserShowingWhatNowFlag = false;
    var layer = $("divOverlayLayer");
    if (layer) {
        layer.innerHTML = "";
        layer.style.display = "none";
    }
    if (SimState && SimState.ui) {
        SimState.ui.activeOverlay = null;
    }
}

function ToggleOverlay(name) {
    var active = (SimState && SimState.ui) ? SimState.ui.activeOverlay : null;
    if (active === name) {
        CloseOverlay();
    } else {
        OpenOverlay(name);
    }
}

function BuildOverlayHeader(titleText, closeLabel) {
    return uiEl("div", { cls: "overlay-hdr" }, [
        uiEl("span", { cls: "overlay-title", text: titleText }),
        uiBtn(null, closeLabel || "Close", true, CloseOverlay, "overlay-close-btn")
    ]);
}

function OpenOverlay(name) {
    var layer = $("divOverlayLayer");
    if (!layer) return;
    if (typeof CloseQuickEditPopover === "function") CloseQuickEditPopover();

    if (name === "resus" || name === "help" || name === "newcase" || name === "debrief" || name === "druginfo" || name === "alarms") {
        if (!UserCaseRunning && name !== "logbook") return;
    }

    layer.innerHTML = "";
    layer.style.display = "flex";
    if (SimState && SimState.ui) {
        SimState.ui.activeOverlay = name;
    }
    UserShowingWhatNowFlag = false;

    if (name === "resus") {
        RenderResusOverlay(layer);
    } else if (name === "help") {
        RenderHelpOverlay(layer);
    } else if (name === "newcase") {
        RenderNewCaseOverlay(layer);
    } else if (name === "logbook") {
        RenderLogbookOverlay(layer);
    } else if (name === "debrief") {
        RenderDebriefOverlay(layer);
    } else if (name === "druginfo") {
        RenderDrugInfoOverlay(layer);
    } else if (name === "alarms") {
        RenderAlarmsOverlay(layer);
    }
}

document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
        if ($("divQuickEditPopover") && typeof CloseQuickEditPopover === "function") {
            CloseQuickEditPopover();
        }
        if (SimState && SimState.ui && SimState.ui.activeOverlay) {
            CloseOverlay();
        }
    }
});

// Legacy route bridges so any external callers remain compatible
function ShowAirwayScreen() {
    if (SimState && SimState.ui && SimState.ui.activeTab !== "airway") {
        SwitchWorkspaceTab("airway");
    } else {
        ShowAirwayAndVentTab();
    }
}
function ShowBreathingScreen() {
    if (SimState && SimState.ui && SimState.ui.activeTab === "airway" && $("divBreathModeBar")) {
        RenderVentControls();
    } else {
        SwitchWorkspaceTab("airway");
    }
}
function ShowDrugsScreen() { SwitchWorkspaceTab("drugs"); }
function ShowFluidsScreen() { SwitchWorkspaceTab("drugs"); }
function ShowPreopScreen() { SwitchWorkspaceTab("chart", "preop"); }
function ShowPatientScreen() { SwitchWorkspaceTab("chart", "exam"); }
function ShowLabsScreen() { SwitchWorkspaceTab("chart", "labs"); }
function ShowCaseLogScreen() { SwitchWorkspaceTab("chart", "log"); }
function ShowSurgeonScreen() { SwitchWorkspaceTab("or"); }
function ShowMonitorsScreen() { SwitchWorkspaceTab("or"); }
function ShowResuscitateScreen() { OpenOverlay("resus"); }
function ShowCaseHelpScreen() { OpenOverlay("help"); }
function ClickBtnNewCase() { OpenOverlay("newcase"); }
function ShowDebriefOverlay() { OpenOverlay("debrief"); }

// 3. TAB 1: AIRWAY & VENT (2-Column Unified Layout + Canvas Views)

function GetAirwayTofAssessment() {
    if (typeof PddNmb !== "number" || PddNmb <= 0.12) {
        return { badge: "TOF 4/4", detail: "TOF 4/4 (No fade)" };
    }
    if (typeof IsDepolarizingBlock === "function" && IsDepolarizingBlock()) {
        var pct = Math.round(PddNmb * 100);
        return { badge: "Depol " + pct + "%", detail: "Depolarizing NMB (" + pct + "% block)" };
    }
    if (PddNmb < 0.30) return { badge: "TOF 3/4", detail: "TOF 3/4" };
    if (PddNmb < 0.50) return { badge: "TOF 2/4", detail: "TOF 2/4" };
    if (PddNmb < 0.75) return { badge: "TOF 1/4", detail: "TOF 1/4" };
    return { badge: "TOF 0/4", detail: "TOF 0/4 (Deep block)" };
}

function UpdatePatientAirwayImage() {
    RefreshAirwayStatusText();
}

function RefreshAirwayStatusText() {

    var badgeCirc = $("badgeCircStatus");
    if (badgeCirc) {
        var fault = (typeof SimState !== "undefined" && SimState.vent) ? SimState.vent.circuitFault : null;
        if (!UserCheckedCircuitFlag) {
            badgeCirc.textContent = "Unchecked";
            badgeCirc.className = "circ-badge-idle";
        } else {
            badgeCirc.textContent = fault ? "Circ FAULT" : "Circ OK";
            badgeCirc.className = fault ? "circ-badge-warn" : "circ-badge-ok";
        }
    }

    if (!$("pAirwayComment")) return;
    if ($("pAirwayComment").dataset && $("pAirwayComment").dataset.locked === "1") return;

    var parts = [];
    if (UserAirwayStr === "mask") parts.push("Mask");
    else if (UserAirwayStr === "lma") parts.push("LMA (seal ≤24)");
    else if (UserAirwayStr === "tube") parts.push("ETT " + UserDepthTubeCurrent + "cm");
    else if (UserAirwayStr === "crico") parts.push("Crico");

    if (UserInsertedOralFlag) parts.push("oral AW");
    if (UserInsertedNasalFlag) parts.push("nasal AW");
    if (UserAdjustedHeadFlag && UserAirwayStr !== "tube" && UserAirwayStr !== "lma") parts.push("head tilt");
    if (UserDoingCricoidFlag) parts.push("cricoid");
    $("pAirwayComment").innerHTML = parts.length ? ("Active: " + parts.join(" + ")) : "Native AW.";
}

function SetAirwayCommentFlash(htmlMsg, lock) {
    var p = $("pAirwayComment");
    if (!p) return;
    p.dataset.locked = lock ? "1" : "0";
    p.innerHTML = htmlMsg;
}

function SyncAirwayPhysiology() {
    if (typeof SimState !== "undefined" && SimState) {
        if (SimState.resp) {
            SimState.resp.agmHasValidBreath = false;
            SimState.resp.agmExpiredValid = false;
            SimState.resp.agmNoBreathSec = 0;
        }
        if (SimState.monitor && SimState.monitor.synth) {
            SimState.monitor.synth.respPhase = 0;
            SimState.monitor.synth.respTriggeredSpiro = false;
            SimState.monitor.synth.respTriggeredEndExp = false;
        }
    }
    if (typeof StepPhysiologyResp === "function") StepPhysiologyResp(0.05);
    if (typeof RefreshAgmDisplay === "function") RefreshAgmDisplay();
    if (typeof RefreshSpiroDisplay === "function") RefreshSpiroDisplay();
    if (typeof UpdateAlarms === "function") UpdateAlarms(true);
    else if (typeof UpdateAlarmHeaderUi === "function") UpdateAlarmHeaderUi();
    if (typeof RefreshQuickDock === "function") RefreshQuickDock();
}

function ShowAirwayAndVentTab() {
    ResetCenterScreen();
    var root = $("divDisplayContent");
    if (!root) return;

    var depthOpts = [];
    for (var d = 7; d <= 30; d++) depthOpts.push({ v: d, t: String(d) });

    var setExtubateConfirmMode = function (confirming) {
        if ($("pTubeDepth")) $("pTubeDepth").style.display = confirming ? "none" : "";
        if ($("selTubeDepth")) $("selTubeDepth").style.display = confirming ? "none" : "";
        if ($("spanEttCm")) $("spanEttCm").style.display = confirming ? "none" : "";
        if ($("btnRemoveTube")) $("btnRemoveTube").style.display = confirming ? "none" : "";
        if ($("pExtubatePrompt")) $("pExtubatePrompt").style.display = confirming ? "" : "none";
        if ($("btnConfirmRemoveTube")) $("btnConfirmRemoveTube").style.display = confirming ? "" : "none";
        if ($("btnCancelRemoveTube")) $("btnCancelRemoveTube").style.display = confirming ? "" : "none";
    };

    var btnConfRm = uiBtn("btnConfirmRemoveTube", "Confirm", true, function () {
        setExtubateConfirmMode(false);
        SetBtnEnabled("btnRemoveTube", true);
        UserAirwayStr = "none"; UserConnectedFlag = false;
        UserBreathModeStr = "spontaneous"; UserPeep = UserSpontCpap;
        SetAirwayCommentFlash("", false);
        SyncAirwayPhysiology();
        SetAirwayButtons();
        RenderVentControls();
        CaseLogStr2 += "Endotracheal tube removed.\n";
    });
    var btnCancRm = uiBtn("btnCancelRemoveTube", "Cancel", true, function () {
        setExtubateConfirmMode(false);
        SetBtnEnabled("btnRemoveTube", true);
    });
    btnConfRm.hide(); btnCancRm.hide();

    var promptExtubate = uiEl("span", { id: "pExtubatePrompt", text: "Extubate ETT?" });
    promptExtubate.hide();

    var ettStrip = uiEl("div", { id: "divEttStrip", cls: "ett-strip" }, [
        uiEl("span", { id: "pTubeDepth", text: "ETT:" }),
        uiSelect("selTubeDepth", depthOpts, UserDepthTubeCurrent, function () {
            SetAirwayCommentFlash("", false);
            UserCheckedTubeFlag = true;
            UserDepthTubeCurrent = parseFloat($("selTubeDepth").value);
            if ($("pAirwayComment")) $("pAirwayComment").textContent = "Tube taped at " + UserDepthTubeCurrent + " cm.";
            CaseLogStr2 += "Tube taped at " + UserDepthTubeCurrent + " cm\n";
        }),
        uiEl("span", { id: "spanEttCm", text: "cm" }),
        uiBtn("btnRemoveTube", "Extubate", true, function () {
            setExtubateConfirmMode(true);
        }),
        promptExtubate,
        btnConfRm,
        btnCancRm
    ]);

    var btnSuction = uiBtn("btnSuction", "Suction", true, ClickBtnSuction, "aw-btn-wide");

    var airwayCol = uiEl("div", { id: "divAirwayCol", cls: "ws-card airway-col" }, [
        uiEl("div", { cls: "aw-col-hdr" }, [
            uiEl("span", { cls: "ws-card-title", text: "Airway Maneuvers", style: { marginBottom: "0" } }),
            uiEl("button", {
                type: "button",
                id: "badgeAirwayTof",
                cls: "tof-mini-badge",
                text: window._lastCheckedAirwayTof || "Check TOF",
                title: "Click to assess quick Train-of-Four blockade",
                on: {
                    click: function () {
                        var res = GetAirwayTofAssessment();
                        window._lastCheckedAirwayTof = res.badge;
                        this.textContent = res.badge;
                        SetAirwayCommentFlash("NMB: " + res.detail, true);
                        CaseLogStr2 += "Quick Nerve Stim Check: " + res.detail + "\n";
                    }
                }
            })
        ]),
        uiEl("div", { cls: "aw-btn-grid" }, [
            uiBtn("btnMask", "Place Mask", true, ClickBtnMask),
            uiBtn("btnAdjustHead", "Head Tilt", true, ClickBtnAdjustHead),
            uiBtn("btnInsertOral", "Oral AW", true, ClickBtnOralAirway),
            uiBtn("btnInsertNasal", "Nasal AW", true, ClickBtnNasalAirway),
            uiBtn("btnLma", "Place LMA", true, ClickBtnLma),
            uiBtn("btnCricoid", "Cricoid Pressure", true, ClickBtnCricoid),
            btnSuction
        ]),
        uiEl("div", { cls: "aw-intub-row" }, [
            uiBtn("btnLaryngoscopy", "Laryngoscopy", true, ClickBtnLaryngoscopy),
            uiBtn("btnFiberoptic", "Fiberoptic", true, ClickBtnFiberoptic),
            uiBtn("btnCrico", "Crico", true, ClickBtnCrico)
        ]),
        ettStrip,
        uiEl("p", { id: "pAirwayComment" })
    ]);

    var ventCol = uiEl("div", { id: "divVentCol", cls: "ws-card vent-col" }, [
        uiEl("div", { cls: "aw-col-hdr" }, [
            uiEl("span", { cls: "ws-card-title", text: "Ventilator & Circuit", style: { marginBottom: "0" } }),
            uiEl("span", { id: "badgeCircStatus", cls: "circ-badge-idle", text: "Unchecked" })
        ]),
        uiEl("div", { id: "divBreathModeBar" }),
        uiEl("div", { id: "divBreathPanel" }),
        uiEl("div", { id: "divBreathFooter" })
    ]);

    root.appendChild(uiEl("div", { cls: "airway-lower-deck" }, [airwayCol, ventCol]));

    SetAirwayButtons();
    RenderVentControls();
}

function SetAirwayButtons() {
    if (!$("btnMask")) return;
    var a = UserAirwayStr;
    if (a === "tube" || a === "lma" || a === "crico") {
        UserInsertedOralFlag = false;
        UserInsertedNasalFlag = false;
    }
    var upperFree = (a === "none" || a === "mask");

    $("btnCricoid").innerHTML = UserDoingCricoidFlag ? "Remove Cricoid" : "Cricoid";
    SetBtnEnabled("btnCricoid", a !== "lma");
    $("btnCricoid").classList.toggle("clsModeActive", Boolean(UserDoingCricoidFlag && a !== "lma"));

    $("btnMask").innerHTML = (a === "mask") ? "Remove Mask" : "Place Mask";
    SetBtnEnabled("btnMask", upperFree);
    $("btnMask").classList.toggle("clsModeActive", a === "mask");

    $("btnAdjustHead").innerHTML = UserAdjustedHeadFlag ? "Reset Head" : "Head Tilt";
    SetBtnEnabled("btnAdjustHead", upperFree);
    $("btnAdjustHead").classList.toggle("clsModeActive", Boolean(UserAdjustedHeadFlag && upperFree));

    $("btnInsertOral").innerHTML = UserInsertedOralFlag ? "Remove Oral" : "Oral AW";
    SetBtnEnabled("btnInsertOral", upperFree);
    $("btnInsertOral").classList.toggle("clsModeActive", Boolean(UserInsertedOralFlag && upperFree));

    $("btnInsertNasal").innerHTML = UserInsertedNasalFlag ? "Remove Nasal" : "Nasal AW";
    SetBtnEnabled("btnInsertNasal", upperFree);
    $("btnInsertNasal").classList.toggle("clsModeActive", Boolean(UserInsertedNasalFlag && upperFree));

    $("btnLma").innerHTML = (a === "lma") ? "Remove LMA" : "Place LMA";
    SetBtnEnabled("btnLma", upperFree || a === "lma");
    $("btnLma").classList.toggle("clsModeActive", a === "lma");

    SetBtnEnabled("btnLaryngoscopy", a !== "lma");
    SetBtnEnabled("btnFiberoptic", true);
    SetBtnEnabled("btnCrico", a !== "tube" && a !== "crico");

    var ettStrip = $("divEttStrip");
    if (ettStrip) {
        ettStrip.style.display = (a === "tube") ? "flex" : "none";
    }
    if ($("pTubeDepth")) $("pTubeDepth").show();
    if ($("selTubeDepth")) $("selTubeDepth").show();
    if ($("spanEttCm")) $("spanEttCm").show();
    if ($("btnRemoveTube")) $("btnRemoveTube").show();
    SetBtnEnabled("btnRemoveTube", true);
    if ($("pExtubatePrompt")) $("pExtubatePrompt").hide();
    if ($("btnConfirmRemoveTube")) $("btnConfirmRemoveTube").hide();
    if ($("btnCancelRemoveTube")) $("btnCancelRemoveTube").hide();
    if (a === "tube" && $("selTubeDepth")) $("selTubeDepth").value = UserDepthTubeCurrent;
    RefreshAirwayStatusText();
}

function OpenAirwaySubView(viewKey, msgHtml, actionNodes) {
    SetAirwayCommentFlash("", false);
    DisableSideMenu();
    if ($("divTempAirway")) $("divTempAirway").remove();

    var infoCol = uiEl("div", { cls: "scope-info-col" }, [
        uiEl("p", { id: "pScopeMsg", cls: "scope-msg", html: msgHtml }),
        uiEl("div", { cls: "scope-btn-row" }, actionNodes)
    ]);

    var div = uiEl("div", { id: "divTempAirway" }, [infoCol]);
    var root = $("divDisplayContent");
    if (root && root.firstChild) {
        root.insertBefore(div, root.firstChild);
    } else if (root) {
        root.appendChild(div);
    }
    return div;
}

function CloseAirwaySubView() {
    EnableSideMenu();
    if ($("divTempAirway")) $("divTempAirway").remove();
    SetAirwayButtons();
    RenderVentControls();
}

function ClickBtnCricoid() {
    UserDoingCricoidFlag = !UserDoingCricoidFlag;
    SetAirwayCommentFlash("", false);
    CaseLogStr2 += (UserDoingCricoidFlag ? "Cricoid pressure placed.\n" : "Cricoid pressure removed.\n");
    if (UserDoingCricoidFlag && typeof RecordAirwayEvent === "function") RecordAirwayEvent("Cricoid");
    SetAirwayButtons();
    UpdatePatientAirwayImage();
}

function ClickBtnMask() {
    SetAirwayCommentFlash("", false);
    if (UserAirwayStr === "none") {
        UserAirwayStr = "mask"; UserConnectedFlag = true; UserConnectedThisCaseFlag = true;
        CaseLogStr2 += "Anesthesia mask placed.\n";
        if (typeof RecordAirwayEvent === "function") RecordAirwayEvent("Place Mask");
    } else if (UserAirwayStr === "mask") {
        UserAirwayStr = "none"; UserConnectedFlag = false;
        UserBreathModeStr = "spontaneous"; UserPeep = UserSpontCpap;
        CaseLogStr2 += "Anesthesia mask removed.\n";
        if (typeof RecordAirwayEvent === "function") RecordAirwayEvent("Remove Mask");
    }
    SyncAirwayPhysiology();
    SetAirwayButtons();
    RenderVentControls();
}

function ClickBtnAdjustHead() {
    UserAdjustedHeadFlag = !UserAdjustedHeadFlag;
    SetAirwayCommentFlash("", false);
    CaseLogStr2 += (UserAdjustedHeadFlag ? "Head position adjusted (chin lift / jaw thrust).\n" : "Head position returned to normal.\n");
    if (typeof RecordAirwayEvent === "function") {
        RecordAirwayEvent(UserAdjustedHeadFlag ? "Head Tilt" : "Head Normal");
    }
    SetAirwayButtons();
    UpdatePatientAirwayImage();
}

function IsAirwayBluntedByLidocaine() {
    try {
        var idx = ConvertDrugKeyToIndex("Lidocaine");
        var d = DrugInfo.Drugs[idx];
        return Boolean(d && ((d.pkCe || 0) >= 0.35 || (d.pkC1 || 0) >= 0.60));
    } catch (e) {
        return false;
    }
}

function TriggerAwakeAirwayCrisis(sourceLabel) {
    UserAirwayStr = "none";
    PrpTubeStatusStr = "noTube";
    UserDepthTubeCurrent = 0;
    UserConnectedFlag = false;
    UserBreathModeStr = "spontaneous";
    UserPeep = UserSpontCpap;
    if (typeof PrpLaryngospasm === "number") PrpLaryngospasm = 1.0;
    if (typeof SimState !== "undefined" && SimState && SimState.airway) {
        SimState.airway.prevAirwayStr = "none";
        SimState.airway.awakeStimSec = 18;
    }
    if (typeof RecordComplication === "function") RecordComplication("Laryngospasm");
    if (typeof RecordAirwayEvent === "function") RecordAirwayEvent("Laryngospasm");
    if (CurrentState) {
        CurrentState.breathSoundsMsg = "High-pitched inspiratory stridor / silent chest..";
        CurrentState.whatNextMsg = "CRISIS: " + sourceLabel + " triggered complete laryngospasm! Give Propofol or Succinylcholine/Rocuronium + 100% O2.";
        CurrentState.recordMsg = "Severe laryngospasm & sympathetic surge from unmedicated " + sourceLabel.toLowerCase() + ".";
    }
    if ((CurrentState.fullStomach || CurrentCase.fullStomach) && typeof PrpRegurgCooldown === "number" && PrpRegurgCooldown <= 0) {
        PrpRegurgCooldown = 45;
        PrpAspirated = true;
        if (typeof RecordComplication === "function") RecordComplication("Aspiration");
        CurrentState.sputumAmount = 2;
        CurrentState.contPip = Math.max(CurrentState.contPip || 24, 36);
        CurrentState.sat20 = Math.min(CurrentState.sat20, 82);
        CurrentState.sat40 = Math.min(CurrentState.sat40, 88);
        CurrentState.sat100 = Math.min(CurrentState.sat100, 93);
        CaseLogStr2 += "ASPIRATION ALERT: Patient vomited and aspirated during unmedicated airway instrumentation!\n";
    }
    if (typeof RecordHeader === "function") RecordHeader();
    if (UserShowingWhatNowFlag && $("pWhatNow")) {
        $("pWhatNow").innerHTML = "What Now:<br /><br />" + CurrentState.whatNextMsg;
    }
    CaseLogStr2 += "CRISIS: " + sourceLabel + " without Lidocaine/anesthesia/NMB triggered complete laryngospasm & sympathetic surge!\n";
    SyncAirwayPhysiology();
}

function ClickBtnOralAirway() {
    if (!UserInsertedOralFlag) {
        var lidoReady = IsAirwayBluntedByLidocaine();
        if (!lidoReady && typeof PddDoa === "number" && PddDoa < 0.50 && (typeof PddNmb !== "number" || PddNmb < 0.50)) {
            if (typeof PrpLaryngospasm === "number") PrpLaryngospasm = Math.max(PrpLaryngospasm, 0.90);
            if (typeof SimState !== "undefined" && SimState && SimState.airway) SimState.airway.awakeStimSec = 12;
            if (typeof RecordComplication === "function") RecordComplication("Laryngospasm");
            CaseLogStr2 += "Attempted oral airway insertion while awake/light - patient gagged / laryngospasm!\n";
            if (typeof RecordAirwayEvent === "function") RecordAirwayEvent("Gag/Spasm");
            SyncAirwayPhysiology();
            SetAirwayButtons();
            SetAirwayCommentFlash("<span style='color:#ff4444;font-weight:bold;'>Gagged and coughing.</span>", true);
            return;
        }
        UserInsertedOralFlag = true;
        SetAirwayCommentFlash("", false);
        CaseLogStr2 += "Oral airway inserted.\n";
        if (typeof RecordAirwayEvent === "function") RecordAirwayEvent("Oral AW");
    } else {
        UserInsertedOralFlag = false;
        SetAirwayCommentFlash("", false);
        CaseLogStr2 += "Oral airway removed.\n";
        if (typeof RecordAirwayEvent === "function") RecordAirwayEvent("Oral AW Removed");
    }
    SetAirwayButtons();
    UpdatePatientAirwayImage();
    if (typeof RenderVentControls === "function") RenderVentControls();
}

function ClickBtnNasalAirway() {
    UserInsertedNasalFlag = !UserInsertedNasalFlag;
    SetAirwayCommentFlash("", false);
    CaseLogStr2 += (UserInsertedNasalFlag ? "Nasal airway inserted.\n" : "Nasal airway removed.\n");
    if (typeof RecordAirwayEvent === "function") {
        RecordAirwayEvent(UserInsertedNasalFlag ? "Nasal AW" : "Nasal AW Removed");
    }
    SetAirwayButtons();
    UpdatePatientAirwayImage();
    if (typeof RenderVentControls === "function") RenderVentControls();
}

function ClickBtnSuction() {
    var amt = CurrentState.sputumAmount || 0;
    var msg = amt === 0 ? "Suctioned - minimal secretions."
        : (amt === 1 ? "Suctioned - moderate secretions cleared."
        : "Suctioned - copious secretions cleared.");
    CurrentState.sputumAmount = 0;
    if ((UserAirwayStr === "none" || UserAirwayStr === "mask") && !IsAirwayBluntedByLidocaine() && typeof PddDoa === "number" && PddDoa < 0.45 && (typeof PddNmb !== "number" || PddNmb < 0.5)) {
        if (typeof PrpLaryngospasm === "number") PrpLaryngospasm = Math.max(PrpLaryngospasm, 0.30);
    }
    SetAirwayCommentFlash(msg, true);
    CaseLogStr2 += msg + "\n";
    if (typeof RecordAirwayEvent === "function") RecordAirwayEvent("Suction");
    UserSuctionedFlag = true;
    UpdatePatientAirwayImage();
}

function ClickBtnCrico() {
    OpenAirwaySubView(
        "lary_1",
        "Emergency cricothyroidotomy performed: air aspirated through a 12-gauge catheter inserted through the cricothyroid membrane.",
        [
            uiBtn("btnCricoVent", "Ventilate through Catheter", true, function () {
                CaseLogStr2 += "Cricothyroidotomy successfully performed.\n";
                if (typeof RecordAirwayEvent === "function") RecordAirwayEvent("Crico");
                UserAirwayStr = "crico"; UserConnectedFlag = true; UserConnectedThisCaseFlag = true; UserBreathModeStr = "spontaneous"; UserPeep = UserSpontCpap;
                SyncAirwayPhysiology();
                CloseAirwaySubView();
            }),
            uiBtn("btnCricoRemove", "Remove Catheter", true, function () {
                CaseLogStr2 += "Cricothyroidotomy removed.\n";
                UserAirwayStr = "none"; UserConnectedFlag = false; UserBreathModeStr = "spontaneous"; UserPeep = UserSpontCpap;
                SyncAirwayPhysiology();
                CloseAirwaySubView();
            })
        ]
    );
}

function ClickBtnLma() {
    UserBreathModeStr = "spontaneous"; UserPeep = UserSpontCpap; UserConnectedFlag = false;
    SyncAirwayPhysiology();
    if (UserAirwayStr === "none" || UserAirwayStr === "mask") {
        UserTriedLmaFlag = true;
        var lidoReady = IsAirwayBluntedByLidocaine();
        var tooLight = (!lidoReady && typeof PddDoa === "number" && PddDoa < 0.65 && (typeof PddNmb !== "number" || PddNmb < 0.55));
        var ok = !tooLight && Boolean(CurrentState.lmaSuccessFlag);
        var viewKey = tooLight ? "lary_2" : (ok ? "fo_lma" : "lary_2");
        var lmaMsg = tooLight
            ? "<span style='color:#ff4444;font-weight:bold;'>The patient gags and coughs!</span>"
            : (ok ? "The LMA seats cleanly over the glottic aperture." : "Anatomical obstruction: the LMA cannot establish a seal.");

        if (tooLight) {
            TriggerAwakeAirwayCrisis("Awake LMA insertion");
        } else {
            UserAirwayStr = ok ? "lma" : "none";
            CaseLogStr2 += ok ? "LMA inserted.\n" : "Unable to insert LMA.\n";
            if (ok && typeof RecordAirwayEvent === "function") RecordAirwayEvent("LMA");
        }

        var btnLmaOk = uiBtn("btnLmaOkay", "OK", true, function () {
            UserDoingCricoidFlag = false;
            if (UserAirwayStr === "lma") { UserConnectedFlag = true; UserConnectedThisCaseFlag = true; }
            SyncAirwayPhysiology();
            CloseAirwaySubView();
            if (tooLight) {
                SetAirwayCommentFlash("<span style='color:#ff4444;font-weight:bold;'>Airway crisis.</span>", true);
            }
        });
        OpenAirwaySubView(viewKey, lmaMsg, [btnLmaOk]);
    } else {
        CaseLogStr2 += "LMA removed.\n";
        UserAirwayStr = "none";
        SetAirwayCommentFlash("", false);
        SyncAirwayPhysiology();
        SetAirwayButtons();
        RenderVentControls();
    }
}

function ClickBtnFiberoptic() {
    UserBreathModeStr = "spontaneous"; UserConnectedFlag = false; UserDoingCricoidFlag = false;
    SyncAirwayPhysiology();
    UserTriedFoFlag = true; UserSuctionedFlag = true; UserCheckedTubeFlag = true;

    var lidoReady = IsAirwayBluntedByLidocaine();
    var awakeUnblunted = (!lidoReady && typeof PddDoa === "number" && PddDoa < 0.35 && (typeof PddNmb !== "number" || PddNmb < 0.45));
    var awakeWithLido = (lidoReady && typeof PddDoa === "number" && PddDoa < 0.50 && (typeof PddNmb !== "number" || PddNmb < 0.50));
    var hasSecretions = (CurrentState.sputumAmount || 0) >= 1;
    var foCrisisMsg = "";
    var viewKey = "fo_carina", msg = "Passed the vocal cords; tracheal rings and carina clearly visualized.", canPlace = true, placeLabel = "Place Tube";

    if (UserAirwayStr === "lma") {
        if (hasSecretions) {
            viewKey = "fo_secretions"; msg = "Secretions obscure the view beyond the LMA. Suction the airway first."; canPlace = false;
        } else {
            viewKey = "fo_lma"; msg = "The glottic opening is clearly visualized beyond the LMA bars.";
        }
    } else if (UserAirwayStr === "tube" && PrpTubeStatusStr === "tubeInTrachea") {
        canPlace = false;
        viewKey = !hasSecretions ? "fo_carina" : "fo_secretions";
        msg = !hasSecretions ? "The carina is clearly visualized beyond the tip of the endotracheal tube." : "Thick secretions are obstructing the distal fiberoptic view.";
    } else if (UserAirwayStr === "tube" && PrpTubeStatusStr === "tubeInRightMainstem") {
        canPlace = false;
        viewKey = "fo_rightmainstem"; msg = "The ETT has entered the right mainstem bronchus. Pull back 2-3 cm.";
    } else if (UserAirwayStr === "tube") {
        canPlace = false;
        viewKey = "fo_esophagus"; msg = "Collapsed mucosal folds - the tube is NOT in the trachea (esophageal placement)!";
    } else {
        if (hasSecretions) {
            viewKey = "fo_secretions"; msg = "Copious secretions obscure the fiberoptic view. Suction the airway first."; canPlace = false;
        } else if (awakeUnblunted) {
            viewKey = "fo_secretions";
            msg = "Patient coughing violently; vocal cords are clamping shut.";
            placeLabel = "Force Tube";
            if (typeof SimState !== "undefined" && SimState && SimState.airway) SimState.airway.awakeStimSec = 8;
        } else if (awakeWithLido) {
            msg = "Awake fiberoptic view (Lidocaine topicalized): vocal cords relaxed, carina clearly seen.";
        }
    }

    var btnPlace = uiBtn("btnFoContinue", placeLabel, true, function () {
        var stillUnblunted = (!IsAirwayBluntedByLidocaine() && typeof PddDoa === "number" && PddDoa < 0.35 && (typeof PddNmb !== "number" || PddNmb < 0.45));
        if (stillUnblunted) {
            TriggerAwakeAirwayCrisis("Awake fiberoptic intubation");
            foCrisisMsg = "<span style='color:#ff4444;font-weight:bold;'>Cords slammed shut! Complete laryngospasm triggered.</span>";
            if ($("pScopeMsg")) $("pScopeMsg").innerHTML = foCrisisMsg;
            $("btnFoContinue").hide();
            $("btnFoCancel").innerHTML = "OK";
            return;
        }
        CaseLogStr2 += awakeWithLido
            ? "Awake endotracheal tube placed smoothly via fiberoptic (Lidocaine blunted reflexes).\n"
            : "Endotracheal tube placed with fiberoptic visualization.\n";
        if (typeof RecordAirwayEvent === "function") RecordAirwayEvent("ETT");
        UserAirwayStr = "tube"; PrpTubeStatusStr = "tubeInTrachea";
        if (typeof SimState !== "undefined" && SimState && SimState.airway) SimState.airway.prevAirwayStr = "tube";
        UserDepthTubeCurrent = CurrentCase.depthTubeInitial;
        UserConnectedFlag = true; UserConnectedThisCaseFlag = true; UserBreathModeStr = "spontaneous";
        SyncAirwayPhysiology();
        CloseAirwaySubView();
        if (awakeWithLido) {
            SetAirwayCommentFlash("Active: ETT (awake intubation tolerated with Lidocaine)", true);
        }
    });
    if (!canPlace) btnPlace.hide();

    OpenAirwaySubView(viewKey, msg, [
        btnPlace,
        uiBtn("btnFoCancel", canPlace ? "Do NOT Place Tube" : "OK", true, function () {
            if (UserAirwayStr === "tube" || UserAirwayStr === "lma") {
                UserConnectedFlag = true; UserConnectedThisCaseFlag = true;
                CaseLogStr2 += "Fiberoptic visualization performed through " + (UserAirwayStr === "tube" ? "endotracheal tube.\n" : "LMA.\n");
            } else {
                UserConnectedFlag = false; UserAirwayStr = "none";
                CaseLogStr2 += "Fiberoptic visualization performed.\n";
            }
            UserBreathModeStr = "spontaneous";
            SyncAirwayPhysiology();
            CloseAirwaySubView();
            if (foCrisisMsg) {
                SetAirwayCommentFlash("<span style='color:#ff4444;font-weight:bold;'>Airway crisis.</span>", true);
            }
        })
    ]);
}

function ClickBtnLaryngoscopy() {
    UserConnectedFlag = false;
    SyncAirwayPhysiology();

    var lidoReady = IsAirwayBluntedByLidocaine();
    var awakeUnblunted = (UserAirwayStr !== "tube" && !lidoReady && typeof PddDoa === "number" && PddDoa < 0.50 && (typeof PddNmb !== "number" || PddNmb < 0.50));
    var awakeWithLido = (UserAirwayStr !== "tube" && lidoReady && typeof PddDoa === "number" && PddDoa < 0.50 && (typeof PddNmb !== "number" || PddNmb < 0.50));
    var laryCrisisMsg = "";

    var viewKey = "lary_1", msg = "Good Grade 1 view of the glottis and vocal cords.", doLabel = "Place Tube", canIntubate = true;
    if (UserAirwayStr === "tube" && (PrpTubeStatusStr === "tubeInEsophagus" || PrpTubeStatusStr === "tubeAboveCords")) {
        viewKey = "lary_4"; msg = "The ETT IS NOT between the vocal cords (posterior/esophageal path)."; doLabel = "Remove Tube";
    } else if (UserAirwayStr === "tube") {
        viewKey = "lary_3"; msg = "Confirmed: the endotracheal tube IS passing between the vocal cords."; doLabel = "Remove Tube";
    } else {
        UserAirwayStr = "none"; UserBreathModeStr = "spontaneous"; UserPeep = UserSpontCpap;
        if ((CurrentState.sputumAmount || 0) >= 2) {
            viewKey = "lary_2";
            msg = "Copious secretions obscure the vocal cords. Suction the airway first.";
            canIntubate = false;
        } else if (UserDoingCricoidFlag) {
            viewKey = "lary_2";
            msg = "Cricoid pressure is distorting the laryngeal view - release cricoid pressure to pass tube.";
            canIntubate = false;
        } else if (awakeUnblunted) {
            viewKey = "lary_2";
            msg = "Gagging, bucking, and vocal cords clamping shut!";
            doLabel = "Force Tube";
            UserTriedLaryTubeFlag = true;
            if (typeof SimState !== "undefined" && SimState && SimState.airway) {
                SimState.airway.awakeStimSec = Math.max(SimState.airway.awakeStimSec || 0, 8);
            }
        } else if (CurrentState.laryTubeSuccess === 1) {
            msg = awakeWithLido
                ? "Awake laryngoscopy tolerated (Lidocaine blunting) - Grade 1 view of the larynx."
                : "Grade 1 view of the larynx. Vocal cords widely abducted.";
        } else if (CurrentState.laryTubeSuccess === -1) {
            viewKey = "lary_2"; msg = "Cormak-Lehane Grade 4 view (only soft palate / posterior arytenoids visible)."; UserTriedLaryTubeFlag = true;
        } else if (CurrentState.laryTubeSuccess === -2) {
            msg = "Good view of the vocal cords."; UserTriedLaryTubeFlag = true;
        } else if (CurrentState.laryTubeSuccess === 0) {
            viewKey = "lary_2"; msg = "Poor view - the patient is coughing."; UserTriedLaryTubeFlag = true;
        }
    }

    var btnConf = uiBtn("btnTempConfirm", "Confirm", true, function () {
        UserAirwayStr = "none"; UserConnectedFlag = false;
        SyncAirwayPhysiology();
        CaseLogStr2 += "Endotracheal tube removed.\n";
        CloseAirwaySubView();
    });
    var btnCanc = uiBtn("btnTempCancel", "Cancel", true, function () {
        UserTriedLaryTubeFlag = true;
        if (UserAirwayStr === "tube") { UserConnectedFlag = true; UserConnectedThisCaseFlag = true; }
        SyncAirwayPhysiology();
        CloseAirwaySubView();
    });
    btnConf.hide(); btnCanc.hide();

    var btnLaryDo = uiBtn("btnLaryDo", doLabel, true, function () {
        if (UserAirwayStr === "tube") {
            CaseLogStr2 += "Laryngoscopy performed around tube.\n";
            SetBtnEnabled("btnLaryDo", false);
            $("btnLaryDone").hide(); $("btnTempConfirm").show(); $("btnTempCancel").show();
        } else {
            UserTriedLaryTubeFlag = true;
            var stillUnblunted = (!IsAirwayBluntedByLidocaine() && typeof PddDoa === "number" && PddDoa < 0.50 && (typeof PddNmb !== "number" || PddNmb < 0.50));
            if (stillUnblunted) {
                TriggerAwakeAirwayCrisis("Awake direct laryngoscopy");
                laryCrisisMsg = "<span style='color:#ff4444;font-weight:bold;'>Patient gagged &amp; vocal cords slammed shut!</span>";
                if ($("pScopeMsg")) $("pScopeMsg").innerHTML = laryCrisisMsg;
                $("btnLaryDo").hide();
                $("btnLaryDone").innerHTML = "OK";
                return;
            }
            UserAirwayStr = "tube";
            UserConnectedFlag = true; UserConnectedThisCaseFlag = true;
            CaseLogStr2 += awakeWithLido
                ? "Awake endotracheal tube inserted smoothly via direct laryngoscopy (Lidocaine blunted reflexes).\n"
                : "Endotracheal tube inserted via direct laryngoscopy.\n";
            if (typeof RecordAirwayEvent === "function") RecordAirwayEvent("ETT");
            PrpTubeStatusStr = (CurrentState.laryTubeSuccess === 1) ? "tubeInTrachea" : "tubeInEsophagus";
            if (typeof SimState !== "undefined" && SimState && SimState.airway) SimState.airway.prevAirwayStr = "tube";
            UserBreathModeStr = "spontaneous"; UserPeep = UserSpontCpap;
            UserDepthTubeCurrent = CurrentCase.depthTubeInitial;
            SyncAirwayPhysiology();
            CloseAirwaySubView();
            if (awakeWithLido) {
                SetAirwayCommentFlash("Active: ETT (awake intubation tolerated with Lidocaine)", true);
            }
        }
    });
    if (!canIntubate) btnLaryDo.hide();

    OpenAirwaySubView(viewKey, msg, [
        btnLaryDo,
        uiBtn("btnLaryDone", "Done", true, function () {
            if (UserAirwayStr === "tube") { UserConnectedFlag = true; UserConnectedThisCaseFlag = true; }
            else { UserConnectedFlag = false; UserAirwayStr = "none"; }
            SyncAirwayPhysiology();
            CloseAirwaySubView();
            if (laryCrisisMsg) {
                SetAirwayCommentFlash("<span style='color:#ff4444;font-weight:bold;'>Airway crisis.</span>", true);
            }
        }),
        btnConf,
        btnCanc
    ]);
}

// 4. VENTILATOR CONTROLS INSIDE TAB 1

function RenderVentControls() {
    var modeBar = $("divBreathModeBar");
    var panel = $("divBreathPanel");
    var footer = $("divBreathFooter");
    if (!modeBar || !panel || !footer) return;

    modeBar.innerHTML = "";
    panel.innerHTML = "";
    footer.innerHTML = "";

    var canBag = (UserAirwayStr !== "none");
    var canVent = (UserAirwayStr === "lma" || UserAirwayStr === "tube");
    if (UserBreathModeStr === "ventilator" && !canVent) {
        UserBreathModeStr = "spontaneous";
        UserPeep = UserSpontCpap;
    }
    if (UserBreathModeStr === "bagControl" && !canBag) {
        UserBreathModeStr = "spontaneous";
        UserPeep = UserSpontCpap;
    }

    var txtMode = $("txtBellowsMode");
    if (txtMode) {
        txtMode.textContent = (UserVentPausedSec > 0)
            ? "PAUSED"
            : (UserBreathModeStr === "ventilator"
                ? ("VENT: " + UserVentSubMode)
                : (UserBreathModeStr === "bagControl" ? "BAG" : "SPONT"));
    }

    [
        { id: "btnModeSpont", label: "SPONT", mode: "spontaneous" },
        { id: "btnModeBag",   label: "BAG",   mode: "bagControl" },
        { id: "btnModeVent",  label: "VENT",  mode: "ventilator" },
        { id: "btnModePause", label: "PAUSE", mode: "pause" }
    ].forEach(function (item) {
        var disabled = (item.mode === "bagControl" && !canBag) || (item.mode === "ventilator" && !canVent);
        var isActive = (item.mode === "pause") ? (UserVentPausedSec > 0) : (UserVentPausedSec <= 0 && UserBreathModeStr === item.mode);
        var b = uiBtn(item.id, item.label, !disabled, function () { SelectBreathingTab(item.mode); });
        if (item.mode === "bagControl" && disabled) {
            b.title = "Place Mask, LMA, ETT, or Crico before manual bagging";
        } else if (item.mode === "ventilator" && disabled) {
            b.title = "Mechanical VENT requires LMA or ETT (not available on OA, NA, Mask, or Crico)";
        }
        if (!disabled && isActive) b.className = "clsButtonEnabled clsModeActive";
        modeBar.appendChild(b);
    });

    var peds = GetPedsScale();
    function addRow(labelText, selId, opts, val, unitText, onChange) {
        var s = uiSelect(selId, opts, val, onChange, true);
        s.className = "breathSel";
        panel.appendChild(uiEl("div", { cls: "breathRow" }, [
            uiEl("span", { cls: "breathLbl", text: labelText }),
            s,
            unitText ? uiEl("span", { cls: "breathUnit", text: unitText }) : null
        ]));
    }

    var tvOpts = [];
    for (var i = 0; i <= 55; i++) {
        var tv = (i === 0) ? 0 : ((i < 11 ? i * 10 : i * 20 - 100) / peds);
        tvOpts.push({ v: tv, t: tv });
    }
    var rrOpts = [];
    for (var j = 0; j <= 23; j++) {
        var rr = (j === 0) ? 0 : (j < 14 ? j + 3 : j * 2 - 10);
        rrOpts.push({ v: rr, t: rr });
    }
    var peepOpts = [];
    for (var k = 0; k <= 6; k++) peepOpts.push({ v: k * 2.5, t: k * 2.5 });

    if (UserVentPausedSec > 0) {
        panel.appendChild(uiEl("p", {
            id: "pBreathPauseMsg",
            cls: "breathPauseMsg",
            text: "Ventilation & fresh-gas flow paused (" + Math.ceil(UserVentPausedSec) + "s remaining)."
        }));
    } else if (UserBreathModeStr === "spontaneous") {
        var cpapOpts = [{ v: 0, t: "Off" }, { v: 2.5, t: "2.5" }, { v: 5, t: "5.0" }, { v: 7.5, t: "7.5" }, { v: 10, t: "10.0" }, { v: 12.5, t: "12.5" }];
        addRow("CPAP:", "selSpontCpap", cpapOpts, UserSpontCpap, "cm H2O", function () {
            UserSpontCpap = parseFloat($("selSpontCpap").value);
            UserPeep = UserSpontCpap;
            if (typeof StepPhysiologyResp === "function") StepPhysiologyResp(0.05);
            CaseLogStr2 += "Spontaneous CPAP set to " + (UserSpontCpap > 0 ? UserSpontCpap + " cm H2O" : "Off") + ".\n";
            RefreshAirwayStatusText();
        });
        var spontNote = "";
        if (UserAirwayStr === "none" && (UserInsertedOralFlag || UserInsertedNasalFlag)) {
            spontNote = "Oral/Nasal AWs maintain upper patency only.";
        } else if (UserAirwayStr === "mask") {
            spontNote = "";
        } else if (UserAirwayStr === "crico") {
            spontNote = "12G crico catheter placed.";
        }
        panel.appendChild(uiEl("p", { cls: "breathNote", text: spontNote }));
    } else if (UserBreathModeStr === "bagControl") {
        addRow("Tidal Volume:", "selTv", tvOpts, UserBagTv, "mL", SetBagAndVent);
        addRow("Resp Rate:", "selRr", rrOpts, UserBagRr, "BPM", SetBagAndVent);
        var aplOpts = [0, 10, 20, 30, 40, 50, 60, 70].map(function (v) { return { v: v, t: v }; });
        addRow("APL Valve:", "selBagApl", aplOpts, UserBagApl, "cm H2O", function () {
            UserBagApl = parseFloat($("selBagApl").value);
            if (typeof StepPhysiologyResp === "function") StepPhysiologyResp(0.05);
            RefreshAirwayStatusText();
            CaseLogStr2 += "APL valve set to " + UserBagApl + " cm H2O.\n";
        });
        panel.appendChild(uiBtn("btnDeliverBreath", "Deliver Manual Breath", true, function () {
            if (!UserCaseRunning || (CurrentState && CurrentState.finalState !== 0) || (typeof IsSimPaused === "function" && IsSimPaused())) return;
            UserManualBreathPending = true;
            CaseLogStr2 += "Manual bag breath delivered.\n";
            if (typeof RecordEvent === "function") RecordEvent("Bag Breath", "vent");
        }));
    } else {
        var subBar = uiEl("div", { id: "divVentSubBar" });
        panel.appendChild(subBar);
        ["VC-CMV", "PC-CMV", "PSV"].forEach(function (sm) {
            var sb = uiBtn(null, sm, true, function () {
                var prev = UserVentSubMode;
                if (prev === sm) return;
                if (typeof StepPhysiologyResp === "function") StepPhysiologyResp(0.05);
                var estDeltaP = Math.max(8, Math.round((PrpMonPip || 16) - UserVentPeep));
                var maxTv = 1000 / peds, minTv = 10 / peds;
                var snapTv = function (rawTv) {
                    var step = (rawTv * peds <= 100) ? (10 / peds) : (20 / peds);
                    return Math.max(minTv, Math.min(maxTv, Math.round(rawTv / step) * step));
                };
                if (prev === "VC-CMV" && sm === "PC-CMV") UserVentPinsp = Math.max(8, Math.min(35, estDeltaP));
                else if (prev === "VC-CMV" && sm === "PSV") UserVentPs = Math.max(4, Math.min(24, Math.round(estDeltaP / 2) * 2));
                else if ((prev === "PC-CMV" || prev === "PSV") && sm === "VC-CMV") { if (PrpMonTv > 20) UserVentTv = snapTv(PrpMonTv); }
                else if (prev === "PC-CMV" && sm === "PSV") UserVentPs = Math.max(4, Math.min(24, Math.round(UserVentPinsp / 2) * 2));
                else if (prev === "PSV" && sm === "PC-CMV") UserVentPinsp = Math.max(8, Math.min(35, UserVentPs));

                UserVentSubMode = sm;
                CaseLogStr2 += "Ventilator mode set to " + sm + ".\n";
                RenderVentControls();
            });
            if (UserVentSubMode === sm) sb.className = "clsButtonEnabled clsModeActive";
            subBar.appendChild(sb);
        });

        var ieOpts = [{ v: "1:3", t: "1:3" }, { v: "1:2", t: "1:2" }, { v: "1:1.5", t: "1:1.5" }, { v: "1:1", t: "1:1" }];
        if (UserVentSubMode === "VC-CMV") {
            addRow("Tidal Volume:", "selTv", tvOpts, UserVentTv, "mL", SetBagAndVent);
            addRow("Resp Rate:", "selRr", rrOpts, UserVentRr, "BPM", SetBagAndVent);
            addRow("PEEP:", "selPeep", peepOpts, UserVentPeep, "cm H2O", SetBagAndVent);
            addRow("I:E Ratio:", "selIe", ieOpts, UserVentIe, "", function () {
                UserVentIe = $("selIe").value;
                if (typeof StepPhysiologyResp === "function") StepPhysiologyResp(0.05);
            });
        } else if (UserVentSubMode === "PC-CMV") {
            var pinspOpts = [];
            for (var p = 8; p <= 35; p++) pinspOpts.push({ v: p, t: p });
            addRow("Pinsp:", "selPinsp", pinspOpts, UserVentPinsp, "cm H2O", function () {
                UserVentPinsp = parseFloat($("selPinsp").value);
                if (typeof StepPhysiologyResp === "function") StepPhysiologyResp(0.05);
                RefreshAirwayStatusText();
                CaseLogStr2 += MakeTimeStr() + "  Pinsp set to " + UserVentPinsp + " cm H2O.\n";
            });
            addRow("Resp Rate:", "selRr", rrOpts, UserVentRr, "BPM", SetBagAndVent);
            addRow("PEEP:", "selPeep", peepOpts, UserVentPeep, "cm H2O", SetBagAndVent);
            addRow("I:E Ratio:", "selIe", ieOpts, UserVentIe, "", function () {
                UserVentIe = $("selIe").value;
                if (typeof StepPhysiologyResp === "function") StepPhysiologyResp(0.05);
            });
        } else {
            var psOpts = [];
            for (var ps = 4; ps <= 24; ps += 2) psOpts.push({ v: ps, t: ps });
            addRow("Pressure Sup:", "selPs", psOpts, UserVentPs, "cm H2O", function () {
                UserVentPs = parseFloat($("selPs").value);
                if (typeof StepPhysiologyResp === "function") StepPhysiologyResp(0.05);
                RefreshAirwayStatusText();
                CaseLogStr2 += MakeTimeStr() + "  Pressure Support set to " + UserVentPs + " cm H2O.\n";
            });
            addRow("PEEP:", "selPeep", peepOpts, UserVentPeep, "cm H2O", SetBagAndVent);
            addRow("Apnea Bkup:", "selApneaBk", [{ v: "1", t: "On" }, { v: "0", t: "Off" }], UserApneaBackup ? "1" : "0", "", function () {
                UserApneaBackup = ($("selApneaBk").value === "1");
            });
        }
    }

    var loopsWrap = uiEl("div", {
        id: "divVentLoops",
        title: "P-V and F-V Spirometry Loops (click to freeze/clear reference trace)"
    }, [
        uiEl("div", { cls: "vent-loop-box" }, [
            uiEl("canvas", { id: "canvasLoopPV", width: 100, height: 100 })
        ]),
        uiEl("div", { cls: "vent-loop-box" }, [
            uiEl("canvas", { id: "canvasLoopFV", width: 100, height: 100 })
        ])
    ]);
    loopsWrap.addEventListener("click", function () {
        if (typeof ToggleVentRefLoop === "function") ToggleVentRefLoop();
    });
    panel.appendChild(loopsWrap);
    if (typeof RenderVentLoops === "function") RenderVentLoops();

    var pChk = uiEl("p", { id: "pCircleStatus", text: "" });
    pChk.hide();
    footer.appendChild(uiBtn("btnCheckCircuit", "Check Circuit", true, function () {
        var fixed = [];
        var clearedVapEmpty = false;
        if (typeof ClearAllCircuitFaults === "function") {
            fixed = ClearAllCircuitFaults();
        } else if (typeof SimState !== "undefined" && SimState.vent && SimState.vent.circuitFault) {
            fixed = [SimState.vent.circuitFault];
            SimState.vent.circuitFault = null;
            if (SimState.vent.circuitFaults) SimState.vent.circuitFaults = {};
        }
        var msgs = [];
        for (var fi = 0; fi < fixed.length; fi++) {
            var fn = fixed[fi];
            if (fn === "disconnect") {
                msgs.push("reconnected loose circuit elbow");
                CaseLogStr2 += MakeTimeStr() + "  Checked circuit: reconnected loose breathing circuit.\n";
            } else if (fn === "exhaustedAbsorbent") {
                msgs.push("replaced exhausted CO2 absorbent");
                CaseLogStr2 += MakeTimeStr() + "  Checked circuit: replaced exhausted CO2 absorbent.\n";
            } else if (fn === "vaporizerEmpty") {
                clearedVapEmpty = true;
                msgs.push("refilled and reseated vaporizer");
                CaseLogStr2 += MakeTimeStr() + "  Checked circuit: refilled and reseated vaporizer.\n";
            } else if (fn) {
                msgs.push("corrected " + fn);
                CaseLogStr2 += MakeTimeStr() + "  Checked circuit: corrected " + fn + ".\n";
            }
        }
        if (clearedVapEmpty && typeof RenderDarkVaporizerCanister === "function") {
            RenderDarkVaporizerCanister(UserVaporizerStr, UserVaporizerAmount);
        }
        if (msgs.length > 0) {
            $("pCircleStatus").textContent = "FAULT FIXED: " + msgs.join("; ") + ".";
            $("pCircleStatus").show();
        } else {
            $("pCircleStatus").textContent = "";
            $("pCircleStatus").hide();
        }
        UserCheckedCircuitFlag = true;
        RefreshAirwayStatusText();
    }));
    footer.appendChild(pChk);

    if (typeof RefreshQuickDock === "function") RefreshQuickDock();
    RefreshAirwayStatusText();
}

function SelectBreathingTab(mode) {
    if (mode === "bagControl" && UserAirwayStr === "none") return;
    if (mode === "ventilator" && UserAirwayStr !== "lma" && UserAirwayStr !== "tube") return;
    if (mode === "pause") {
        UserVentPausedSec = (UserVentPausedSec > 0) ? 0 : 30;
        CaseLogStr2 += (UserVentPausedSec > 0 ? "Ventilation & gas flow paused (30s).\n" : "Ventilation resumed.\n");
    } else {
        UserVentPausedSec = 0; UserBreathModeStr = mode;
        UserPeep = (mode === "ventilator") ? UserVentPeep : (mode === "spontaneous" ? UserSpontCpap : 0);
        if (typeof StepPhysiologyResp === "function") StepPhysiologyResp(0.05);
        CaseLogStr2 += (mode === "spontaneous" ? "Breathing mode set to Spontaneous.\n"
            : (mode === "bagControl" ? "Breathing mode set to Manual Bag (APL " + UserBagApl + " cm H2O).\n"
            : "Ventilator set to " + UserVentSubMode + ".\n"));
    }
    if (typeof UpdateAlarmHeaderUi === "function") UpdateAlarmHeaderUi();
    RenderVentControls();
}

function SetBreathMode() {}

var VentLogTimer = null;
function SetBagAndVent() {
    var uiState = (typeof SimState !== "undefined" && SimState && SimState.ui) ? SimState.ui : null;
    if (UserBreathModeStr === "bagControl") {
        if ($("selTv")) UserBagTv = parseFloat($("selTv").value);
        if ($("selRr")) UserBagRr = parseFloat($("selRr").value);
        if (typeof StepPhysiologyResp === "function") StepPhysiologyResp(0.05);
        clearTimeout(VentLogTimer);
        if (uiState && uiState.ventLogTimer) clearTimeout(uiState.ventLogTimer);
        VentLogTimer = setTimeout(function () {
            if (uiState) uiState.ventLogTimer = null;
            CaseLogStr2 += MakeTimeStr() + "  Bag TV: " + UserBagTv + " mL, RR: " + UserBagRr + " bpm, APL: " + UserBagApl + " cm H2O\n";
        }, 800);
        if (uiState) uiState.ventLogTimer = VentLogTimer;
    } else if (UserBreathModeStr === "ventilator") {
        if ($("selTv")) UserVentTv = parseFloat($("selTv").value);
        if ($("selRr")) UserVentRr = parseFloat($("selRr").value);
        if ($("selPeep")) { UserVentPeep = parseFloat($("selPeep").value); UserPeep = UserVentPeep; }
        if (typeof StepPhysiologyResp === "function") StepPhysiologyResp(0.05);
        clearTimeout(VentLogTimer);
        if (uiState && uiState.ventLogTimer) clearTimeout(uiState.ventLogTimer);
        VentLogTimer = setTimeout(function () {
            if (uiState) uiState.ventLogTimer = null;
            var settingStr = (UserVentSubMode === "VC-CMV")
                ? ("TV: " + UserVentTv + " mL, RR: " + UserVentRr)
                : (UserVentSubMode === "PC-CMV"
                    ? ("Pinsp: " + UserVentPinsp + ", RR: " + UserVentRr)
                    : ("PS: " + UserVentPs));
            CaseLogStr2 += MakeTimeStr() + "  Vent (" + UserVentSubMode + ") " + settingStr + ", PEEP: " + UserVentPeep + " cm H2O\n";
        }, 800);
        if (uiState) uiState.ventLogTimer = VentLogTimer;
    }
    RefreshAirwayStatusText();
}

// 5. TAB 2: DRUGS & IVs (ISO 26825 + Always-Visible Infusions + IVs/I&O)

function GetPreparedDrugState() {
    if (typeof SimState !== "undefined" && SimState && SimState.drugs) {
        if (SimState.drugs.preparedBolus === undefined) SimState.drugs.preparedBolus = 0;
        if (SimState.drugs.preparedInfusion === undefined) SimState.drugs.preparedInfusion = null;
        if (SimState.drugs.searchText === undefined) SimState.drugs.searchText = "";
        return SimState.drugs;
    }
    if (!window._fallbackDrugPrep) {
        window._fallbackDrugPrep = { selectedIndex: 0, preparedBolus: 0, preparedInfusion: null, searchText: "" };
    }
    return window._fallbackDrugPrep;
}

function IsDefaultIsoStyle(info) {
    if (!info) return true;
    if (info.stripe || info.safetyBlack) return false;
    var lbl = String(info.label || "").toLowerCase();
    if (lbl === "medication" || lbl === "other" || lbl === "unclassified") return true;

    var raw = String(info.labelBg || info.color || "").trim();
    if (!raw) return true;

    var r = -1, g = -1, b = -1;
    var hex = raw.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (hex) {
        var h = hex[1];
        if (h.length === 3) {
            r = parseInt(h[0] + h[0], 16);
            g = parseInt(h[1] + h[1], 16);
            b = parseInt(h[2] + h[2], 16);
        } else {
            r = parseInt(h.slice(0, 2), 16);
            g = parseInt(h.slice(2, 4), 16);
            b = parseInt(h.slice(4, 6), 16);
        }
    } else {
        var rgb = raw.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
        if (rgb) {
            r = parseInt(rgb[1], 10);
            g = parseInt(rgb[2], 10);
            b = parseInt(rgb[3], 10);
        }
    }
    if (r >= 0 && g >= 0 && b >= 0) {
        return (r >= 225 && g >= 225 && b >= 225);
    }
    return false;
}

function ApplyIsoSwatchVisual(el, nameStr) {
    if (!el) return;
    var info = (typeof BuildIsoStyleInfo === "function")
        ? BuildIsoStyleInfo(nameStr)
        : ((typeof GetDrugIsoStyle === "function") ? GetDrugIsoStyle(nameStr) : { color: "#F8FAFC", label: "Medication", stripe: false });

    if (IsDefaultIsoStyle(info)) {
        el.style.backgroundColor = "#475569";
        el.style.backgroundImage = "none";
        return info;
    }
    el.style.backgroundColor = info.swatchBgColor || info.color;
    el.style.backgroundImage = info.swatchBgImage || (info.stripe
        ? ("repeating-linear-gradient(-45deg, " + info.color + ", " + info.color + " 4px, #ffffff 4px, #ffffff 8px)")
        : (info.safetyBlack ? ("linear-gradient(to bottom, #0a0c10 0%, #0a0c10 50%, " + info.color + " 50%, " + info.color + " 100%)") : "none"));
    return info;
}

function GetIsoSolidBorder(info) {
    return "#364154";
}
function UpdateDrugIsoBadge(idx) {
    var badge = $("drugIsoBadge");
    var selSwatch = $("selDrugIsoSwatch");
    var selWrap = $("divDrugSelWrap");
    var selList = $("selDrugList");
    var d = (idx > 0 && DrugInfo.Drugs[idx]) ? DrugInfo.Drugs[idx] : null;
    var targetH = ($("txtDrugSearch") && $("txtDrugSearch").offsetHeight) || 28;

    if (selSwatch) selSwatch.style.display = "none";
    if (selWrap) {
        selWrap.classList.remove("has-iso", "iso-syringe-label", "iso-syringe-striped", "iso-syringe-safety");
        selWrap.style.display = "inline-flex";
        selWrap.style.alignItems = "center";
        selWrap.style.boxSizing = "border-box";
        selWrap.style.height = targetH + "px";
        selWrap.style.padding = "0";
        selWrap.style.backgroundColor = "transparent";
        selWrap.style.backgroundImage = "none";
        selWrap.style.border = "none";
        selWrap.style.boxShadow = "none";
        selWrap.style.borderRadius = "";
    }
    if (selList) {
        selList.classList.remove("iso-chevron-dark", "iso-chevron-light");
        selList.style.boxSizing = "border-box";
        selList.style.backgroundColor = "";
        selList.style.border = "";
        selList.style.borderTop = "";
        selList.style.borderColor = "";
        selList.style.color = "";
        selList.style.fontWeight = "";
        selList.style.height = targetH + "px";
        selList.style.minHeight = "0";
        selList.style.paddingTop = "0";
        selList.style.paddingBottom = "0";
        selList.style.lineHeight = Math.max(16, targetH - 2) + "px";
    }

    if (!d) {
        if (badge) {
            badge.style.display = "none";
            badge.innerHTML = "";
        }
        return;
    }

    var info = (typeof BuildIsoStyleInfo === "function")
        ? BuildIsoStyleInfo(d.nameStr)
        : { color: "#F8FAFC", label: "Medication", stripe: false, labelBg: "#F8FAFC", labelBorder: "#0a0c10", labelText: "#000000" };
    var isDefault = IsDefaultIsoStyle(info);
    var solidBorder = GetIsoSolidBorder(info);

    if (selWrap && selList) {
        selWrap.classList.add("iso-syringe-label");

        if (isDefault) {
            selList.style.backgroundColor = "#222936";
            selList.style.border = "1px solid #364154";
            selList.style.color = "#f1f5f9";
            selList.style.fontWeight = "600";
            selList.classList.add("iso-chevron-light");
        } else if (info.stripe) {
            selWrap.classList.add("iso-syringe-striped");
            selWrap.style.padding = "3px";
            selWrap.style.backgroundColor = info.color;
            selWrap.style.backgroundImage = info.swatchBgImage;
            selWrap.style.border = "1px solid #364154";

            var innerH = Math.max(16, targetH - 8);
            selList.style.backgroundColor = "#ffffff";
            selList.style.border = "1px solid #0a0c10";
            selList.style.color = "#000000";
            selList.style.fontWeight = "600";
            selList.style.height = innerH + "px";
            selList.style.lineHeight = Math.max(14, innerH - 2) + "px";
            selList.classList.add("iso-chevron-dark");
        } else {
            selList.style.backgroundColor = info.labelBg || info.color;
            selList.style.border = "1px solid " + solidBorder;
            selList.style.color = info.labelText || "#000000";
            selList.style.fontWeight = "600";
            selList.classList.add("iso-chevron-dark");
        }
    }

    if (!badge) return;
    badge.style.display = "inline-flex";
    badge.style.alignItems = "center";
    badge.style.justifyContent = "center";
    badge.style.boxSizing = "border-box";
    badge.style.height = targetH + "px";
    badge.innerHTML = "";
    badge.style.backgroundImage = "none";
    badge.style.padding = "0";
    badge.style.borderTop = "";

    if (isDefault) {
        badge.style.border = "1px solid #364154";
        badge.style.backgroundColor = "#222936";
        badge.style.color = "#f1f5f9";
        badge.appendChild(uiEl("span", {
            cls: "iso-badge-txt",
            text: info.label || "Medication",
            style: { color: "#f1f5f9", display: "inline-flex", alignItems: "center", height: "100%", lineHeight: "1" }
        }));
    } else if (info.stripe) {
        badge.style.padding = "3px";
        badge.style.border = "1px solid #364154";
        badge.style.backgroundImage = info.swatchBgImage;
        badge.style.backgroundColor = info.color;
        badge.appendChild(uiEl("span", {
            cls: "iso-badge-pill-txt",
            text: info.label,
            style: { display: "inline-flex", alignItems: "center", height: "100%", padding: "0 7px", lineHeight: "1" }
        }));
    } else {
        badge.style.border = "1px solid " + solidBorder;
        badge.style.backgroundColor = info.labelBg || info.color;
        badge.style.color = info.labelText || "#000000";
        badge.appendChild(uiEl("span", {
            cls: "iso-badge-txt",
            text: info.label,
            style: { color: info.labelText || "#000000", display: "inline-flex", alignItems: "center", height: "100%", lineHeight: "1" }
        }));
    }
}

function ShowDrugsAndIvsTab() {
    ResetCenterScreen();
    var root = $("divDisplayContent");
    if (!root) return;

    var prep = GetPreparedDrugState();
    var savedIdx = parseInt(UserDrugIndex, 10) || 0;
    var savedBolus = prep.preparedBolus || 0;
    var savedInfusion = prep.preparedInfusion;
    var savedSearch = prep.searchText || "";

    var txtSearch = uiEl("input", {
        type: "text", id: "txtDrugSearch", placeholder: "Search...", autocomplete: "off",
        on: {
            focus: function () {
                this.select();
                if (this.value.trim() !== "") FilterDrugList(this.value, false);
            },
            click: function () {
                this.select();
                if (this.value.trim() !== "") FilterDrugList(this.value, false);
            },
            mouseup: function (e) {
                if (this.value.length > 0 && this.selectionStart === 0 && this.selectionEnd === this.value.length) e.preventDefault();
            },
            input: function () {
                GetPreparedDrugState().searchText = this.value;
                FilterDrugList(this.value, false);
            },
            keydown: function (e) {
                var dd = $("divDrugSearchDropdown");
                var matches = window._drugSearchMatches || [];
                var isOpen = dd && dd.style.display !== "none";
                if (e.key === "Escape") {
                    HideDrugSearchDropdown();
                } else if (e.key === "ArrowDown" && isOpen && matches.length > 0) {
                    e.preventDefault();
                    window._drugSearchActiveIdx = (window._drugSearchActiveIdx + 1) % matches.length;
                    HighlightDrugDropdownItem();
                } else if (e.key === "ArrowUp" && isOpen && matches.length > 0) {
                    e.preventDefault();
                    window._drugSearchActiveIdx = (window._drugSearchActiveIdx - 1 + matches.length) % matches.length;
                    HighlightDrugDropdownItem();
                } else if (e.key === "Enter" && isOpen && matches.length > 0) {
                    e.preventDefault();
                    var pick = matches[window._drugSearchActiveIdx] || matches[0];
                    if (pick) SelectDrugFromSearch(pick.i);
                }
            },
            blur: function () {
                setTimeout(function () {
                    if ($("divDrugSearchDropdown")) HideDrugSearchDropdown();
                }, 140);
            }
        }
    });
    txtSearch.value = savedSearch;

    var drugOpts = DrugInfo.Drugs.map(function (d, idx) { return { v: idx, t: d.nameStr }; });
    var selList = uiSelect("selDrugList", drugOpts, savedIdx, function () {
        HideDrugSearchDropdown();
        ChangeDrugSelection(false);
    }, true);
    selList.size = 1;

    var onDoseChange = function () {
        var p = GetPreparedDrugState();
        p.preparedBolus = parseFloat($("selDrugBolus").value) || 0;
        p.preparedInfusion = ($("divDrugInfusion").style.display !== "none")
            ? (parseFloat($("selDrugInfusion").value) || 0)
            : null;
        $("pDrugConfirmation").hide();
        SetBtnEnabled("btnConfirmDrugOrder", true);
    };

    var divBol = uiEl("div", { id: "divDrugBolus" }, [
        uiEl("span", { id: "spanDrugBolus", text: "Bolus:" }, [
            uiSelect("selDrugBolus", [{ v: 0, t: "0" }], 0, onDoseChange, true),
            uiEl("label", { id: "lblBolusUnits", htmlFor: "selDrugBolus", text: "mg" })
        ])
    ]);
    divBol.hide();

    var divInf = uiEl("div", { id: "divDrugInfusion" }, [
        uiEl("span", { id: "spanDrugInfusion", text: "Infusion:" }, [
            uiSelect("selDrugInfusion", [{ v: 0, t: "0" }], 0, onDoseChange, true),
            uiEl("label", { id: "lblInfusionUnits", htmlFor: "selDrugInfusion", text: "mcg/kg/min" })
        ])
    ]);
    divInf.hide();

    var btnConf = uiBtn("btnConfirmDrugOrder", "Administer", true, ClickBtnConfirmDrugOrder);
    btnConf.hide();
    var btnInfo = uiBtn("btnDrugInfo", "Drug Info", false, function () { OpenOverlay("druginfo"); });
    var pConf = uiEl("p", { id: "pDrugConfirmation", text: "Administered!" });
    pConf.hide();

    var drugsTopCard = uiEl("div", { id: "divDrugs1", cls: "ws-card drugs-top-card" }, [
        uiEl("div", { cls: "aw-col-hdr" }, [
            uiEl("span", { cls: "ws-card-title", text: "Medication Orders", style: { marginBottom: "0" } }),
            pConf
        ]),
        uiEl("div", { cls: "drug-search-row" }, [
            txtSearch,
            uiEl("div", { id: "divDrugSelWrap", cls: "drug-sel-wrap" }, [
                uiEl("span", { id: "selDrugIsoSwatch", cls: "drug-sel-iso", style: { display: "none" } }),
                selList
            ]),
            uiEl("span", { id: "drugIsoBadge", style: { display: "none" } }),
            uiEl("div", { id: "divDrugSearchDropdown", style: { display: "none" } })
        ]),
        uiEl("div", { cls: "drug-order-row" }, [
            divBol, divInf, btnConf, btnInfo
        ])
    ]);

    var infusionsStrip = uiEl("div", { cls: "ws-card infusions-strip" }, [
        uiEl("span", { cls: "ws-card-title", text: "Active Infusions", style: { marginBottom: "0" } }),
        uiEl("div", { id: "drugInfusionsScroller", cls: "desktopScroll" })
    ]);

    var peds = GetPedsScale();
    var rateOpts = [], bolusOpts = [];
    for (var r = 0; r < 20; r++) {
        var rv = (r < 11 ? r * 50 : (r < 16 ? (r - 5) * 100 : (r - 14) * 1000)) / peds;
        rateOpts.push({ v: rv, t: rv });
    }
    for (var b = 0; b < 10; b++) {
        var bv = (b < 6 ? b * 50 : (b < 9 ? (b - 3) * 100 : 1000)) / peds;
        bolusOpts.push({ v: bv, t: bv });
    }
    var fluidOpts = IvFluidStr.map(function (f) { return { v: f, t: f }; });
    var onRateChange = function () {
        $("pFluidConfirmation").hide();
        SetBtnEnabled("btnConfirmIv", true);
    };

    var pF1 = uiEl("div", { id: "pIvFluid1", cls: "iv-row" }, [
        uiEl("span", { text: "IV #1:" }),
        uiSelect("selIvFluid1", fluidOpts, IvAdmin.Iv[0].fluidStr, function () {
            $("pFluidConfirmation").hide();
            IvAdmin.Iv[0].fluidStr = $("selIvFluid1").value;
            var none = (IvAdmin.Iv[0].fluidStr === "None");
            ["pIvRate1", "pIvBolus1", "pIvFluid2"].forEach(function (id) { if (none) $(id).hide(); else $(id).show(); });
            if (none || IvAdmin.Iv[1].fluidStr === "None") {
                $("pIvRate2").hide(); $("pIvBolus2").hide();
            } else {
                $("pIvRate2").show(); $("pIvBolus2").show();
            }
            SetBtnEnabled("btnConfirmIv", true); $("btnConfirmIv").show();
        }, true)
    ]);
    var pR1 = uiEl("div", { id: "pIvRate1", cls: "iv-row" }, [
        uiEl("span", { text: "IV #1 Rate (mL/hr):" }),
        uiSelect("selIvRate1", rateOpts, IvAdmin.Iv[0].infusionRate, onRateChange, true)
    ]);
    var pB1 = uiEl("div", { id: "pIvBolus1", cls: "iv-row" }, [
        uiEl("span", { text: "IV #1 Bolus (mL):" }),
        uiSelect("selIvBolus1", bolusOpts, 0, onRateChange, true)
    ]);

    var pF2 = uiEl("div", { id: "pIvFluid2", cls: "iv-row" }, [
        uiEl("span", { text: "IV #2:" }),
        uiSelect("selIvFluid2", fluidOpts, IvAdmin.Iv[1].fluidStr, function () {
            $("pFluidConfirmation").hide();
            IvAdmin.Iv[1].fluidStr = $("selIvFluid2").value;
            var none = (IvAdmin.Iv[1].fluidStr === "None");
            ["pIvRate2", "pIvBolus2"].forEach(function (id) { if (none) $(id).hide(); else $(id).show(); });
            SetBtnEnabled("btnConfirmIv", true); $("btnConfirmIv").show();
        }, true)
    ]);
    var pR2 = uiEl("div", { id: "pIvRate2", cls: "iv-row" }, [
        uiEl("span", { text: "IV #2 Rate (mL/hr):" }),
        uiSelect("selIvRate2", rateOpts, IvAdmin.Iv[1].infusionRate, onRateChange, true)
    ]);
    var pB2 = uiEl("div", { id: "pIvBolus2", cls: "iv-row" }, [
        uiEl("span", { text: "IV #2 Bolus (mL):" }),
        uiSelect("selIvBolus2", bolusOpts, 0, onRateChange, true)
    ]);

    var btnConfIv = uiBtn("btnConfirmIv", "Confirm IV Order", false, function () {
        if (!UserCaseRunning || (CurrentState && CurrentState.finalState !== 0) || (typeof IsSimPaused === "function" && IsSimPaused())) return;
        if (IvAdmin.Iv[0].fluidStr === "None") {
            $("selIvRate1").value = 0; $("selIvBolus1").value = 0;
        }
        if (IvAdmin.Iv[1].fluidStr === "None") {
            $("selIvRate2").value = 0; $("selIvBolus2").value = 0;
        }
        IvAdmin.Iv[0].infusionRate = parseFloat($("selIvRate1").value) || 0;
        IvAdmin.Iv[0].bolusAmount = parseFloat($("selIvBolus1").value) || 0;
        IvAdmin.Iv[1].infusionRate = parseFloat($("selIvRate2").value) || 0;
        IvAdmin.Iv[1].bolusAmount = parseFloat($("selIvBolus2").value) || 0;
        RecordFluids();
        for (var i = 0; i <= 1; i++) {
            var fs = IvAdmin.Iv[i].fluidStr, ba = IvAdmin.Iv[i].bolusAmount;
            if (fs === IvFluidStr[1]) PddTlr += ba;
            else if (fs === IvFluidStr[2]) PddTns += ba;
            else if (fs === IvFluidStr[3]) PddTpl += ba;
            else if (fs === IvFluidStr[4]) PddTalb += ba;
            else if (fs === IvFluidStr[5]) PddTprbc += ba;
            IvAdmin.Iv[i].bolusAmount = 0;
        }
        PddTfluid = PddTlr + PddTns + PddTpl + PddTalb + PddTprbc;
        $("selIvBolus1").value = 0; $("selIvBolus2").value = 0;
        RefreshFluidIoTable();
        SetBtnEnabled("btnConfirmIv", false);
        $("pFluidConfirmation").show();
        RefreshQuickDockTicker();
    });
    var pFluidConf = uiEl("p", { id: "pFluidConfirmation", text: "Fluid order confirmed." });
    pFluidConf.hide();

    var fluidsLeft = uiEl("div", { id: "divFluids1", cls: "ws-card" }, [
        uiEl("span", { cls: "ws-card-title", text: "IV Fluids & Blood" }),
        pF1, pR1, pB1, pF2, pR2, pB2,
        uiEl("div", { style: { display: "flex", alignItems: "center", gap: "8px", marginTop: "auto" } }, [btnConfIv, pFluidConf])
    ]);

    var ioTable = uiEl("table", { cls: "io-table" }, [
        uiEl("tbody", null, [
            uiEl("tr", null, [uiEl("td", { text: "LR" }), uiEl("td", { id: "tdLr", text: "0 mL" })]),
            uiEl("tr", null, [uiEl("td", { text: "NS" }), uiEl("td", { id: "tdNs", text: "0 mL" })]),
            uiEl("tr", null, [uiEl("td", { text: "Plasma-Lyte" }), uiEl("td", { id: "tdPl", text: "0 mL" })]),
            uiEl("tr", null, [uiEl("td", { text: "Albumin" }), uiEl("td", { id: "tdAlb", text: "0 mL" })]),
            uiEl("tr", null, [uiEl("td", { text: "PRBC" }), uiEl("td", { id: "tdPrbc", text: "0 mL" })]),
            uiEl("tr", null, [uiEl("td", { text: "Urine Out" }), uiEl("td", { id: "tdUo", text: "0 mL" })]),
            uiEl("tr", null, [uiEl("td", { text: "Blood Loss" }), uiEl("td", { id: "tdEbl", text: "0 mL" })])
        ])
    ]);

    var fluidsRight = uiEl("div", { id: "divFluids2", cls: "ws-card" }, [
        uiEl("span", { cls: "ws-card-title", text: "Intake & Output" }),
        ioTable
    ]);

    root.appendChild(drugsTopCard);
    root.appendChild(infusionsStrip);
    root.appendChild(uiEl("div", { cls: "fluids-split" }, [fluidsLeft, fluidsRight]));

    if (IvAdmin.Iv[0].fluidStr === "None") { pR1.hide(); pB1.hide(); pF2.hide(); pR2.hide(); pB2.hide(); btnConfIv.hide(); }
    else if (IvAdmin.Iv[1].fluidStr === "None") { pR2.hide(); pB2.hide(); }

    if (savedSearch !== "") FilterDrugList(savedSearch, true);

    if (savedIdx > 0 && DrugInfo.Drugs[savedIdx]) {
        $("selDrugList").value = savedIdx;
        if (parseInt($("selDrugList").value, 10) !== savedIdx) {
            txtSearch.value = "";
            prep.searchText = "";
            FilterDrugList("", true);
            $("selDrugList").value = savedIdx;
        }
        ChangeDrugSelection(true, savedBolus, savedInfusion);
    } else {
        UserDrugIndex = 0;
        UpdateDrugIsoBadge(0);
    }

    ClickBtnDisplayInfusions();
    RefreshFluidIoTable();
}

function RefreshFluidIoTable() {
    if ($("tdLr")) $("tdLr").textContent = Math.floor(Number(PddTlr) || 0) + " mL";
    if ($("tdNs")) $("tdNs").textContent = Math.floor(Number(PddTns) || 0) + " mL";
    if ($("tdPl")) $("tdPl").textContent = Math.floor(Number(PddTpl) || 0) + " mL";
    if ($("tdAlb")) $("tdAlb").textContent = Math.floor(Number(PddTalb) || 0) + " mL";
    if ($("tdPrbc")) $("tdPrbc").textContent = Math.floor(Number(PddTprbc) || 0) + " mL";
    if ($("tdUo")) $("tdUo").textContent = UserInsertedFoleyFlag ? (Math.floor(Number(PddTuo) || 0) + " mL") : "No Foley";
    if ($("tdEbl")) $("tdEbl").textContent = Math.floor(Number(PddTebl) || 0) + " mL";
}

function ChangeDrugSelection(isRestore, restoredBolus, restoredInfusion) {
    var prep = GetPreparedDrugState();
    var nextIdx = parseInt($("selDrugList").value, 10) || 0;
    UserDrugIndex = nextIdx;
    UpdateDrugIsoBadge(nextIdx);

    if (nextIdx <= 0) {
        prep.preparedBolus = 0;
        prep.preparedInfusion = null;
        SetBtnEnabled("btnDrugInfo", false);
        $("divDrugBolus").hide();
        $("divDrugInfusion").hide();
        $("btnConfirmDrugOrder").hide();
        $("pDrugConfirmation").hide();
        return;
    }

    var d = DrugInfo.Drugs[nextIdx];
    SetBtnEnabled("btnDrugInfo", true);
    $("pDrugConfirmation").hide();

    var peds = GetPedsScale();
    var hasBolus = (d.bolusUnit !== "none" && d.bolusDoses.length);
    if (hasBolus) {
        $("selDrugBolus").length = 0;
        d.bolusDoses.forEach(function (v) {
            var val = Math.round((v / peds) * 10000) / 10000;
            $("selDrugBolus").appendChild(uiEl("option", { text: String(val) })).value = val;
        });
        $("lblBolusUnits").innerHTML = d.bolusUnit;
        $("divDrugBolus").show();
    } else {
        $("divDrugBolus").hide();
    }

    var hasInfusion = (d.infusionUnit !== "none" && d.infusionDoses.length);
    if (hasInfusion) {
        $("selDrugInfusion").length = 0;
        var scaleInf = String(d.infusionUnit || "").indexOf("/kg") === -1;
        d.infusionDoses.forEach(function (v) {
            var infVal = scaleInf ? (Math.round((v / peds) * 10000) / 10000) : v;
            $("selDrugInfusion").appendChild(uiEl("option", { text: String(infVal) })).value = infVal;
        });
        $("lblInfusionUnits").innerHTML = d.infusionUnit;
        $("divDrugInfusion").show();
    } else {
        $("divDrugInfusion").hide();
    }

    if (isRestore) {
        var targetBolus = hasBolus ? (restoredBolus || 0) : 0;
        var targetInfusion = hasInfusion
            ? ((restoredInfusion !== null && restoredInfusion !== undefined) ? restoredInfusion : d.adminInfusionRate)
            : d.adminInfusionRate;

        if (hasBolus) $("selDrugBolus").value = targetBolus;
        if (hasInfusion) $("selDrugInfusion").value = targetInfusion;

        prep.preparedBolus = targetBolus;
        prep.preparedInfusion = hasInfusion ? targetInfusion : null;

        var hasPending = (targetBolus > 0) || (hasInfusion && targetInfusion !== d.adminInfusionRate);
        SetBtnEnabled("btnConfirmDrugOrder", hasPending);
    } else {
        $("selDrugBolus").value = 0;
        $("selDrugInfusion").value = d.adminInfusionRate;
        prep.preparedBolus = 0;
        prep.preparedInfusion = hasInfusion ? d.adminInfusionRate : null;
        SetBtnEnabled("btnConfirmDrugOrder", false);
    }

    $("btnConfirmDrugOrder").show();
}

function ApplyDrugBolusImmediateEffects(d, bAmt) {
    if (!d || bAmt <= 0) return;
    if (d.nameStr === "SodiumBicarb") {
        PddAddedBicarb += 5 * bAmt / CurrentCase.leanBodyMass;
        PddTransientEtco2 += Math.min(8, 0.12 * bAmt);
        PddDeltaPot -= Math.min(0.5, 0.008 * bAmt);
    }
}

function ClickBtnConfirmDrugOrder() {
    if (!UserCaseRunning || (CurrentState && CurrentState.finalState !== 0) || (typeof IsSimPaused === "function" && IsSimPaused())) return;
    var prep = GetPreparedDrugState();
    var bAmt = parseFloat($("selDrugBolus").value) || 0;
    $("selDrugBolus").value = 0;
    var iAmt = ($("divDrugInfusion").style.display !== "none") ? (parseFloat($("selDrugInfusion").value) || 0) : 0;
    var d = DrugInfo.Drugs[UserDrugIndex];
    if (!d || UserDrugIndex <= 0) return;

    var prevInfActive = Boolean(d.adminInfusionFlag || d.adminInfusionRate > 0);
    d.adminInfusionRate = iAmt;
    d.adminInfusionFlag = (iAmt > 0);
    RecordMeds(bAmt, iAmt, prevInfActive);

    if (bAmt > 0) {
        d.adminBolusAmount = bAmt;
        d.adminBolusLevel += bAmt;
        d.adminBolusFlag = true;
        d.adminBolusTime = CaseTimeInSec;
        PkDeliverBolus(UserDrugIndex, bAmt);
        ApplyDrugBolusImmediateEffects(d, bAmt);
    }

    prep.preparedBolus = 0;
    prep.preparedInfusion = ($("divDrugInfusion").style.display !== "none") ? iAmt : null;

    $("pDrugConfirmation").innerHTML = d.nameStr + " administered.";
    $("pDrugConfirmation").show();
    SetBtnEnabled("btnConfirmDrugOrder", false);
    SetBtnEnabled("btnDrugInfo", true);
    ClickBtnDisplayInfusions();
    RefreshQuickDockTicker();
}

function ClickBtnDrugInfo() {
    OpenOverlay("druginfo");
}

function ClickBtnDisplayInfusions() {
    var scroller = $("drugInfusionsScroller");
    if (!scroller) return;
    scroller.innerHTML = "";

    var anyRunning = false;
    for (var idx = 1; idx < DrugInfo.Drugs.length; idx++) {
        var d = DrugInfo.Drugs[idx];
        if (d.adminInfusionRate <= 0) continue;
        anyRunning = true;
        (function (drugIdx, drug) {
            var infSwatch = uiEl("span", { cls: "inf-iso-strip" });
            ApplyIsoSwatchVisual(infSwatch, drug.nameStr);
            var lbl = uiEl("span", {
                cls: "inf-row-lbl",
                title: "Click to select " + drug.nameStr,
                on: {
                    click: function () {
                        GetPreparedDrugState().searchText = "";
                        if ($("txtDrugSearch")) { $("txtDrugSearch").value = ""; FilterDrugList("", true); }
                        $("selDrugList").value = drugIdx;
                        $("selDrugList").size = 1;
                        ChangeDrugSelection(false);
                    }
                }
            }, [
                infSwatch,
                uiEl("span", { html: drug.nameStr + " <strong>" + drug.adminInfusionRate + "</strong> " + drug.infusionUnit })
            ]);
            var stopBtn = uiBtn(null, "Stop", true, function () {
                if (!UserCaseRunning || (CurrentState && CurrentState.finalState !== 0) || (typeof IsSimPaused === "function" && IsSimPaused())) return;
                drug.adminInfusionRate = 0; drug.adminInfusionFlag = false;
                CaseLogStr2 += MakeTimeStr() + "  " + drug.nameStr + " infusion stopped.\n";
                if (UserDrugIndex == drugIdx) {
                    GetPreparedDrugState().preparedInfusion = 0;
                    if ($("selDrugInfusion")) $("selDrugInfusion").value = 0;
                    if (!($("selDrugBolus") && (parseFloat($("selDrugBolus").value) || 0) > 0)) {
                        SetBtnEnabled("btnConfirmDrugOrder", false);
                    }
                }
                ClickBtnDisplayInfusions();
                RefreshQuickDockTicker();
            });
            stopBtn.style.padding = "2px 8px";
            stopBtn.style.fontSize = "11px";
            scroller.appendChild(uiEl("div", { cls: "infusion-row" }, [lbl, stopBtn]));
        })(idx, d);
    }

    if (!anyRunning) {
        scroller.appendChild(uiEl("p", {
            text: "No infusions running.",
            style: { color: "#9aa4b2", fontSize: "11.5px", padding: "6px 4px" }
        }));
    }
    if (UserDrugIndex > 0) SetBtnEnabled("btnDrugInfo", true);
}

function HideDrugSearchDropdown() {
    var dd = $("divDrugSearchDropdown");
    if (dd) {
        dd.style.display = "none";
        dd.innerHTML = "";
    }
    window._drugSearchMatches = [];
    window._drugSearchActiveIdx = 0;
}

function HighlightDrugDropdownItem() {
    var dd = $("divDrugSearchDropdown");
    if (!dd) return;
    var items = dd.querySelectorAll(".drug-dd-item");
    for (var i = 0; i < items.length; i++) {
        items[i].classList.toggle("active", i === window._drugSearchActiveIdx);
    }
    if (items[window._drugSearchActiveIdx]) {
        items[window._drugSearchActiveIdx].scrollIntoView({ block: "nearest" });
    }
}

function SelectDrugFromSearch(drugIdx) {
    GetPreparedDrugState().searchText = "";
    if ($("txtDrugSearch")) $("txtDrugSearch").value = "";
    HideDrugSearchDropdown();
    if ($("selDrugList")) {
        $("selDrugList").size = 1;
        $("selDrugList").value = drugIdx;
    }
    ChangeDrugSelection(false);
}

function FilterDrugList(text, keepClosed) {
    var sel = $("selDrugList");
    var dd = $("divDrugSearchDropdown");
    if (sel) sel.size = 1;
    if (!dd) return;

    var q = String(text || "").toLowerCase().replace(/\s/g, "");
    if (q === "" || keepClosed) {
        HideDrugSearchDropdown();
        return;
    }

    var starts = [], contains = [];
    for (var i = 1; i < DrugInfo.Drugs.length; i++) {
        var drug = DrugInfo.Drugs[i];
        var nm = drug.nameStr;
        var low = nm.toLowerCase().replace(/\s/g, "");
        if (low.indexOf(q) === 0) starts.push({ i: i, nm: nm, cat: drug.category || "" });
        else if (low.indexOf(q) > 0) contains.push({ i: i, nm: nm, cat: drug.category || "" });
    }
    var byName = function (a, b) {
        var al = a.nm.toLowerCase(), bl = b.nm.toLowerCase();
        return al < bl ? -1 : (al > bl ? 1 : 0);
    };
    starts.sort(byName);
    contains.sort(byName);
    var all = starts.concat(contains);

    window._drugSearchMatches = all;
    window._drugSearchActiveIdx = 0;
    dd.innerHTML = "";

    if (all.length === 0) {
        dd.appendChild(uiEl("div", { cls: "drug-dd-empty", text: "No matching medications" }));
        dd.style.display = "block";
        return;
    }

    all.forEach(function (it, pos) {
        var strip = uiEl("span", { cls: "dd-iso-strip" });
        ApplyIsoSwatchVisual(strip, it.nm);
        var row = uiEl("div", {
            cls: "drug-dd-item" + (pos === 0 ? " active" : ""),
            on: {
                mousedown: function (e) {
                    e.preventDefault();
                    SelectDrugFromSearch(it.i);
                },
                mouseenter: function () {
                    window._drugSearchActiveIdx = pos;
                    HighlightDrugDropdownItem();
                }
            }
        }, [
            strip,
            uiEl("span", { cls: "drug-dd-name", text: it.nm }),
            uiEl("span", { cls: "drug-dd-cat", text: it.cat })
        ]);
        dd.appendChild(row);
    });
    dd.style.display = "block";
}

// 6. TAB 3: CHART & LABS (5 Sub-Pills: PreOp, Exam & Temp, Labs, Log, Trend)

function ShowChartTab(subTab) {
    ResetCenterScreen();
    var root = $("divDisplayContent");
    if (!root) return;

    var chosen = subTab || (SimState && SimState.ui ? SimState.ui.chartSubTab : "preop") || "preop";
    if (SimState && SimState.ui) SimState.ui.chartSubTab = chosen;

    var pills = [
        { k: "preop", t: "PreOp H&P" },
        { k: "exam",  t: "Exam & Temp" },
        { k: "labs",  t: "Labs" },
        { k: "log",   t: "Event Log" },
        { k: "trend", t: "AIMS Trend" }
    ];

    var pillBar = uiEl("div", { cls: "subpill-bar" });
    pills.forEach(function (p) {
        var b = uiBtn("subChart_" + p.k, p.t, true, function () {
            SwitchWorkspaceTab("chart", p.k);
        }, "subpill-btn");
        if (chosen === p.k) b.classList.add("clsModeActive");
        pillBar.appendChild(b);
    });

    var body = uiEl("div", { id: "divChartBody", cls: "chart-body" });
    root.appendChild(pillBar);
    root.appendChild(body);

    if (chosen === "preop") {
        RenderChartPreop(body);
    } else if (chosen === "exam") {
        RenderChartExamTemp(body);
    } else if (chosen === "labs") {
        RenderChartLabs(body);
    } else if (chosen === "log") {
        RenderChartLog(body);
    } else {
        RenderChartTrend(body);
    }
}

function RenderChartPreop(body) {
    var scroller = uiEl("div", { id: "preopScroller", cls: "desktopScroll" }, [
        uiEl("pre", { html: CurrentCase.preopMsg })
    ]);
    body.appendChild(uiEl("div", { id: "divPreopWrapper", cls: "ws-card" }, [scroller]));
}

function RenderChartExamTemp(body) {
    var bs = CurrentState.breathSoundsMsg;
    var mv = PrpMonTv * PrpMonRr;
    if (UserAirwayStr === "tube" && PrpTubeStatusStr === "tubeInEsophagus" && mv > 8.0 * CurrentCase.leanBodyMass) {
        bs = "The breath sounds are louder over the stomach than the lungs.";
    } else if (UserAirwayStr === "tube" && PrpTubeStatusStr === "tubeInRightMainstem" && mv > 8.0 * CurrentCase.leanBodyMass) {
        bs = "The breath sounds are louder on the right than the left.";
    } else if (UserAirwayStr === "tube" && PrpTubeStatusStr === "tubeAboveCords") {
        bs = "There are noisy glottic sounds.";
    } else if (typeof PrpPneumothorax !== "undefined" && PrpPneumothorax) {
        bs = CurrentState.breathSoundsMsg;
    } else if (typeof PrpLaryngospasm === "number" && PrpLaryngospasm > 0.25 && UserAirwayStr !== "tube" && UserAirwayStr !== "crico") {
        bs = "High-pitched inspiratory stridor (laryngospasm!).";
    } else if (PrpAlvTv < 2.0 * CurrentCase.leanBodyMass || PrpAlvRr < 2) {
        bs = "The breath sounds are absent.";
    } else if (PrpAlvTv < 5.0 * CurrentCase.leanBodyMass || PrpAlvRr < 6) {
        bs = "The breath sounds are reduced.";
    }

    var examItems = [
        CurrentState.mentalStatusMsg, CurrentState.pupilsMsg, CurrentState.lidReflexMsg,
        bs, CurrentState.heartSoundsMsg, CurrentState.pulseMsg, CurrentState.skinMsg
    ];
    var ul = uiEl("ul", null, examItems.map(function (t) { return uiEl("li", { html: t }); }));
    body.appendChild(uiEl("div", { id: "divPatient1", cls: "ws-card" }, [
        uiEl("p", { id: "pTime", cls: "ws-card-title", html: "Focused Physical Exam (" + MakeTimeStr() + ")" }),
        ul
    ]));

    var posMap = [
        { v: "supine", t: "Supine" },
        { v: "trend", t: "Trendelenburg" },
        { v: "reverseTrend", t: "Reverse Trendelenburg" },
        { v: "sitting", t: "Sitting" },
        { v: "leftUterine", t: "Left Uterine Displacement" }
    ];
    var selPos = uiSelect("selPosition", posMap, UserPositionStr, function () {
        UserPositionStr = $("selPosition").value;
        var label = $("selPosition").options[$("selPosition").selectedIndex].text.toLowerCase();
        CaseLogStr2 += MakeTimeStr() + "  Position changed to " + label + ".\n";
    });
    var cardPos = uiEl("div", { id: "divPatient2", cls: "ws-card" }, [
        uiEl("p", { id: "pPosition", cls: "ws-card-title", text: "Patient Position" }),
        selPos
    ]);

    var tempToggle = function (flagName, cbId, onMsg, offMsg, getter, setter) {
        return uiCheck(cbId, flagName, getter(), function () {
            var on = $(cbId).checked;
            setter(on);
            CaseLogStr2 += MakeTimeStr() + "  " + (on ? onMsg : offMsg) + "\n";
        });
    };
    var cardTemp = uiEl("div", { id: "divPatient3", cls: "ws-card" }, [
        uiEl("p", { id: "pTemp", cls: "ws-card-title", text: "Thermoregulation" }),
        tempToggle("Warm IV", "cbWarmIv", "IV fluid warmer placed.", "IV fluid warmer removed.",
            function () { return UserDoingWarmIvFlag; }, function (v) { UserDoingWarmIvFlag = v; }),
        tempToggle("Warm Blanket", "cbWarmBlanket", "Warm blanket in place.", "Warm blanket removed.",
            function () { return UserDoingWarmBlanketFlag; }, function (v) { UserDoingWarmBlanketFlag = v; }),
        tempToggle("Iced IV", "cbIcedIv", "IV fluid iced.", "Iced IV fluid removed.",
            function () { return UserDoingIcedIvFlag; }, function (v) { UserDoingIcedIvFlag = v; }),
        tempToggle("Ice Pack", "cbIcePack", "Ice pack in place.", "Ice pack removed.",
            function () { return UserDoingIcePackFlag; }, function (v) { UserDoingIcePackFlag = v; }),
        tempToggle("Iced Lavage", "cbIcedLavage", "Iced lavage started.", "Iced lavage stopped.",
            function () { return UserDoingIcedLavageFlag; }, function (v) { UserDoingIcedLavageFlag = v; })
    ]);

    body.appendChild(uiEl("div", { cls: "exam-split" }, [cardPos, cardTemp]));
    var examUi = (typeof SimState !== "undefined" && SimState && SimState.ui) ? SimState.ui : null;
    if (!examUi || examUi.lastExamLogSec < 0 || (CaseTimeInSec - examUi.lastExamLogSec) >= 5) {
        if (examUi) examUi.lastExamLogSec = CaseTimeInSec;
        CaseLogStr2 += MakeTimeStr() + "  Assessed the patient.\n";
    }
}

function RenderChartLabs(body) {
    var onLabCb = function () {
        SetBtnEnabled("btnOrderLabs", $("cbAbg").checked || $("cbHct").checked || $("cbLytes").checked || $("cbGluc").checked);
    };
    body.appendChild(uiEl("div", { id: "divLabs1", cls: "ws-card" }, [
        uiEl("p", { id: "pLabStudies", cls: "ws-card-title", text: "Available Lab Studies" }),
        uiCheck("cbAbg", "Arterial Blood Gas", false, onLabCb),
        uiCheck("cbHct", "Hematocrit", false, onLabCb),
        uiCheck("cbLytes", "Electrolytes (Na / K)", false, onLabCb),
        uiCheck("cbGluc", "Blood Glucose", false, onLabCb),
        uiBtn("btnOrderLabs", "Order Selected Labs", false, function () {
            $("spanLabResults").innerHTML = "Lab Results at " + MakeTimeStr() + ":";
            $("spanLabResults").show();
            var abgStr = "ABG: pH " + PrpArtPh.toFixed(2) + " | PaCO2 " + Math.floor(Number(PrpArtPco2) || 0) + " | PaO2 " + Math.floor(Number(PrpArtPo2) || 0) + " | HCO3 " + PrpArtBicarb.toFixed(1) + " | BE " + PrpBaseExcess.toFixed(1) + " | Lac " + PrpLactate.toFixed(1);
            var hctStr = "Hematocrit: " + Math.round(PrpHct) + "%";
            var lytStr = "Electrolytes: Na " + Math.floor(Number(CurrentState.sodium) || 140) + " mEq/L | K+ " + PrpPotassium.toFixed(1) + " mEq/L";
            var gluStr = "Blood Glucose: " + Math.floor(Number(PrpGlucose) || 100) + " mg/dL";
            [
                { cb: "cbAbg", p: "pAbg", txt: abgStr },
                { cb: "cbHct", p: "pHct", txt: hctStr },
                { cb: "cbLytes", p: "pLytes", txt: lytStr },
                { cb: "cbGluc", p: "pGluc", txt: gluStr }
            ].forEach(function (item) {
                if ($(item.cb).checked) {
                    $(item.p).innerHTML = item.txt; $(item.p).show();
                    CaseLogStr2 += MakeTimeStr() + "  " + item.txt + "\n";
                } else {
                    $(item.p).innerHTML = ""; $(item.p).hide();
                }
                $(item.cb).checked = false;
            });
            SetBtnEnabled("btnOrderLabs", false);
        })
    ]));

    var spanRes = uiEl("span", { id: "spanLabResults", cls: "ws-card-title", text: "Select panels above." });
    var pAbg = uiEl("p", { id: "pAbg" }), pHct = uiEl("p", { id: "pHct" }), pLytes = uiEl("p", { id: "pLytes" }), pGluc = uiEl("p", { id: "pGluc" });
    [pAbg, pHct, pLytes, pGluc].forEach(function (n) { n.hide(); });
    body.appendChild(uiEl("div", { id: "divLabs2", cls: "ws-card" }, [spanRes, pAbg, pHct, pLytes, pGluc]));
}

function RenderChartLog(body) {
    CaseLogStr1 = "Anesthesia " + CurrentCase.title + "\n"
        + "Grade: " + GradeStr + "\n"
        + "Score: " + Score + " / " + CurrentCase.possiblePoints + "\n\n";

    var scroller = uiEl("div", { id: "caseLogScroller", cls: "desktopScroll" }, [
        uiEl("pre", { html: CaseLogStr1 + CaseLogStr2 + (typeof BuildCaseSummaryFooter === "function" ? BuildCaseSummaryFooter() : "") })
    ]);
    body.appendChild(uiEl("div", { id: "divCaseLogWrapper", cls: "ws-card" }, [scroller]));
    scroller.scrollTop = scroller.scrollHeight;

    if ($("divCaseLog2")) {
        $("divCaseLog2").show();
        SetBtnEnabled("btnSaveCaseLog", true);
        $("btnSaveCaseLog").innerHTML = "Download Log";
        $("btnSaveCaseLog").show();
        if ($("txtSavedCaseLog")) $("txtSavedCaseLog").hide();
        $("btnSaveCaseLog").onclick = function () {
            DownloadCaseLog();
            $("btnSaveCaseLog").innerHTML = "Downloaded!";
            setTimeout(function () { if ($("btnSaveCaseLog")) $("btnSaveCaseLog").innerHTML = "Download Log"; }, 2000);
        };
    }
}

function RenderChartTrend(body) {
    var wrapper = uiEl("div", { id: "divCaseLogWrapper", cls: "ws-card" });
    var c = uiEl("canvas", { id: "canvasTrendChart", style: { display: "block", borderRadius: "2px" } });
    wrapper.appendChild(c);
    body.appendChild(wrapper);
    setTimeout(function () {
        if ($("canvasTrendChart") && typeof RenderTrendChart === "function") {
            RenderTrendChart($("canvasTrendChart"));
        }
    }, 0);
}

// 7. TAB 4: OR & SETUP (Surgeon + Invasive Monitors + Nerve Stimulator)

function SetSurgeonMode(mode) {
    UserSurgeonModeStr = mode;
    if (typeof SimState !== "undefined" && SimState && SimState.case) {
        SimState.case.surgicalPhase = mode;
    }
    if (typeof UpdateEhrHeader === "function") UpdateEhrHeader();
}

function ShowOrSetupTab() {
    ResetCenterScreen();
    var root = $("divDisplayContent");
    if (!root) return;

    var m = UserSurgeonModeStr;
    var cfg = {
        waitingForPrep:      ["I am ready to prep.", "Is the patient ready?", true, false, false, false, false],
        prepping:            ["I am prepping and draping the patient now.", "I will be ready to make the incision soon.", false, false, false, false, false],
        readyToMakeIncision: ["I am done prepping and draping the patient.", "Is the patient ready for incision?", false, true, false, false, false],
        makingIncision:      ["I am making the incision.", "Procedure beginning...", false, false, true, false, true],
        operating:           ["Operating...", "Surgical stimulation active.", false, false, true, false, true],
        closing:             ["I am closing.", "Wound closure in progress.", false, false, true, false, true],
        done:                ["Procedure complete. Bandages are on.", "Patient ready for emergence / recovery?", false, false, false, false, false],
        stopped:             ["Surgery paused at your request.", "Can I resume now?", false, false, false, true, true],
        floodingField:       ["I am flooding the field.", "", false, false, false, false, false],
        insertingChestTube:  ["I am inserting the chest tube.", "", false, false, false, false, false]
    }[m] || ["", "", false, false, false, false, false];

    var surgCard = uiEl("div", { id: "divSurgeon1", cls: "ws-card" }, [
        uiEl("p", { id: "pSurgeon", cls: "ws-card-title", text: "Surgeon Status" }),
        uiEl("p", { id: "surgeonMsg1", text: cfg[0] }),
        uiEl("p", { id: "surgeonMsg2", text: cfg[1], style: { color: "#9aa4b2" } }),
        uiEl("div", { cls: "or-btn-grid" }, [
            uiBtn("btnPrep", "Start prep", cfg[2], function () {
                SetSurgeonMode("prepping"); SurgeonStartTime = CaseTimeInSec;
                CaseLogStr2 += MakeTimeStr() + "  Prep started.\n";
                ShowOrSetupTab();
            }),
            uiBtn("btnMakeIncision", "Begin", cfg[3], function () {
                SetSurgeonMode("makingIncision"); UserMakeIncisionFlag = true; SurgeonStartTime = CaseTimeInSec;
                CaseLogStr2 += MakeTimeStr() + "  Procedure started.\n";
                ShowOrSetupTab();
            }),
            uiBtn("btnStopNow", "Stop!", cfg[4], ClickBtnStopNow),
            uiBtn("btnResumeSurgery", "Resume", cfg[5], function () {
                SetSurgeonMode("operating"); SurgeonStartTime += (CaseTimeInSec - SurgeonStopTime);
                CaseLogStr2 += MakeTimeStr() + "  Surgery resumed.\n";
                ShowOrSetupTab();
            })
        ])
    ]);

    var maneuversCard = uiEl("div", { id: "divSurgeon2", cls: "ws-card" }, [
        uiEl("p", { id: "pSurgicalManeuvers", cls: "ws-card-title", text: "Surgical Maneuvers" }),
        uiBtn("btnFloodField", "Flood Field", cfg[6], function () {
            CaseLogStr2 += MakeTimeStr() + "  Surgeon flooded the field.\n";
            UserFloodedFieldFlag = true;
            var active = (UserSurgeonModeStr === "operating" || UserSurgeonModeStr === "makingIncision");
            if (active) ClickBtnStopNow();
            if ($("surgeonMsg3")) $("surgeonMsg3").innerHTML = active ? "Surgical field flooded. Resume?" : "Surgical field flooded.";
        }),
        uiBtn("btnInsertChestTube", "Insert Chest Tube", !UserInsertedChestTubeFlag, function () {
            CaseLogStr2 += MakeTimeStr() + "  Chest tube inserted.\n";
            UserInsertedChestTubeFlag = true;
            var active = (UserSurgeonModeStr === "operating" || UserSurgeonModeStr === "makingIncision");
            if (active) ClickBtnStopNow();
            if ($("surgeonMsg3")) $("surgeonMsg3").innerHTML = active ? "Chest tube inserted. Resume?" : "Chest tube inserted.";
        }),
        uiEl("p", { id: "surgeonMsg3", style: { color: "#fde68a" } })
    ]);

    var alarmCard = uiEl("div", { id: "divAlarmSetup", cls: "ws-card" }, [
        uiEl("p", { cls: "ws-card-title", text: "Monitor Alarms" }),
        uiBtn("btnAlarmLimits", "Alarm Limits...", true, function () {
            OpenOverlay("alarms");
        })
    ]);

    var topRightCol = uiEl("div", { cls: "or-top-right" }, [maneuversCard, alarmCard]);

    var catCard = uiEl("div", { id: "divMonitors1", cls: "ws-card" }, [
        uiEl("p", { id: "pCatheters", cls: "ws-card-title", text: "Invasive Lines" }),
        uiEl("div", { cls: "mon-btn-list" }, [
            uiBtn("btnInsertArtLine", "Insert Art-Line", !UserInsertedArtLineFlag, function () {
                UserInsertedArtLineFlag = true; UserMonitorDisplayStr = "abp"; SetMonitorButtons();
                CaseLogStr2 += MakeTimeStr() + "  Arterial line inserted.\n";
            }),
            uiBtn("btnInsertCvp", "Insert CVP", !UserInsertedCvpFlag, function () {
                UserInsertedCvpFlag = true; UserMonitorDisplayStr = "cvp"; SetMonitorButtons();
                CaseLogStr2 += MakeTimeStr() + "  Central venous line inserted.\n";
            }),
            uiBtn("btnInsertPaCath", "Insert PA Cath", !UserInsertedPaCathFlag, function () {
                UserInsertedCvpFlag = true; UserInsertedPaCathFlag = true; UserMonitorDisplayStr = "pap"; SetMonitorButtons();
                CaseLogStr2 += MakeTimeStr() + "  Pulmonary artery catheter inserted.\n";
            }),
            uiBtn("btnInsertFoley", "Insert Foley", !UserInsertedFoleyFlag, function () {
                UserInsertedFoleyFlag = true; SetMonitorButtons();
                CaseLogStr2 += MakeTimeStr() + "  Foley catheter inserted (initial output: " + Math.floor(Number(PddTuo) || 0) + " mL).\n";
            })
        ])
    ]);

    var p1Card = uiEl("div", { id: "divMonitors2", cls: "ws-card" }, [
        uiEl("p", { id: "pMonDisplay", cls: "ws-card-title", text: "Monitor P1 Channel" }),
        uiEl("div", { cls: "mon-btn-list" }, [
            uiBtn("btnMeasureNbp", "Measure NBP", true, function () {
                UserMonitorDisplayStr = "nbp"; SetMonitorButtons();
                $("txtM").innerHTML = ""; NbpTimer = UserNbpInterval * 60 - 1; UserNbpModeStr = "inflating"; NbpM = 0;
            }),
            uiBtn("btnDisplayAbp", "Display ABP", false, function () { UserMonitorDisplayStr = "abp"; SetMonitorButtons(); }),
            uiBtn("btnDisplayCvp", "Display CVP", false, function () { UserMonitorDisplayStr = "cvp"; SetMonitorButtons(); }),
            uiBtn("btnDisplayPap", "Display PAP", false, function () { UserMonitorDisplayStr = "pap"; SetMonitorButtons(); }),
            uiBtn("btnDisplayPawp", "Display PAWP", false, function () {
                UserMonitorDisplayStr = "pawp"; SetMonitorButtons();
                CaseLogStr2 += MakeTimeStr() + "  PAWP: " + PddPapW.toFixed(0) + " mmHg\n";
            }),
            uiBtn("btnMeasureCo", "Cardiac Output", false, function () {
                UserMonitorDisplayStr = "co"; CoCurrentPoint = -1; P1Y2 = P1Baseline + 20; SetMonitorButtons();
                CaseLogStr2 += MakeTimeStr() + "  Cardiac output: " + PddCo.toFixed(1) + " L/min\n";
            })
        ])
    ]);

    var eegPlaced = Boolean(typeof SimState !== "undefined" && SimState && SimState.neuro && SimState.neuro.electrodesPlaced);
    var eegSection = eegPlaced
        ? uiEl("div", {
            id: "divEegBox",
            title: "Frontal EEG Monitor (0-100 Index & Burst Suppression %. Sensitive to EMG, Ketamine & Cautery)"
        }, [
            uiEl("div", { cls: "eeg-hdr" }, [
                uiEl("span", { cls: "eeg-lbl", text: "EEG" }),
                uiEl("span", { cls: "eeg-idx-wrap" }, [
                    uiEl("small", { text: "IDX " }),
                    uiEl("strong", { id: "txtEegIdx", text: "96" })
                ]),
                uiEl("span", { id: "txtEegSr", cls: "eeg-sr", text: "SR 0%" }),
                uiEl("span", { id: "txtEegArt", cls: "eeg-art", text: "" })
            ]),
            uiEl("canvas", { id: "canvasEeg", width: 152, height: 50 })
        ])
        : uiBtn("btnPlaceEeg", "Place EEG Electrodes", true, function () {
            if (typeof SimState !== "undefined" && SimState && SimState.neuro) {
                SimState.neuro.electrodesPlaced = true;
                SimState.neuro.eegWaveSamples = [];
            }
            CaseLogStr2 += MakeTimeStr() + "  Frontal EEG electrodes applied.\n";
            if (typeof RecordEvent === "function") RecordEvent("EEG Sensor", "event");
            ShowOrSetupTab();
        });

    var nerveCard = uiEl("div", { id: "divMonitors3", cls: "ws-card" }, [
        uiEl("p", { id: "pNerveStim", cls: "ws-card-title", text: "Nerve Stimulator & EEG" }),
        uiEl("div", { cls: "nerve-btn-row" }, [
            uiBtn("btnToF", "Train of Four", true, DisplayToF),
            uiBtn("btnTetanus", "Tetanus", true, DisplayTetanus)
        ]),
        uiEl("p", { id: "pNerveStimResults", text: "Select TOF or Tetanus." }),
        eegSection
    ]);

    root.appendChild(uiEl("div", { cls: "or-top-split" }, [surgCard, topRightCol]));
    root.appendChild(uiEl("div", { cls: "or-bottom-split" }, [catCard, p1Card, nerveCard]));

    SetMonitorButtons();
    if (eegPlaced && typeof RenderEegCanvas === "function") RenderEegCanvas();
}

function ClickBtnStopNow() {
    SetSurgeonMode("stopped"); SurgeonStopTime = CaseTimeInSec;
    CaseLogStr2 += MakeTimeStr() + "  Surgery paused.\n";
    ShowOrSetupTab();
}

function SetMonitorButtons() {
    SetBtnEnabled("btnInsertArtLine", !UserInsertedArtLineFlag);
    SetBtnEnabled("btnDisplayAbp", UserInsertedArtLineFlag && UserMonitorDisplayStr !== "abp");
    SetBtnEnabled("btnInsertCvp", !UserInsertedCvpFlag);
    SetBtnEnabled("btnDisplayCvp", UserInsertedCvpFlag && UserMonitorDisplayStr !== "cvp");
    SetBtnEnabled("btnInsertPaCath", !UserInsertedPaCathFlag);
    SetBtnEnabled("btnDisplayPap", UserInsertedPaCathFlag && UserMonitorDisplayStr !== "pap");
    SetBtnEnabled("btnDisplayPawp", UserInsertedPaCathFlag && UserMonitorDisplayStr !== "pawp");
    SetBtnEnabled("btnMeasureCo", UserInsertedPaCathFlag);
    SetBtnEnabled("btnInsertFoley", !UserInsertedFoleyFlag);
}

function IsDepolarizingBlock() {
    try {
        var iSucc = ConvertDrugKeyToIndex("Succinylcholine");
        var d = DrugInfo.Drugs[iSucc];
        var succLvl = Math.max(d.pkCe || 0, d.adminBolusLevel * d.effectMagnitude / (d.bolusE100 * CurrentCase.leanBodyMass));
        return (PddNmb > 0 && (succLvl / PddNmb) > 0.45);
    } catch (e) { return false; }
}

function DisplayToF() {
    var depol = IsDepolarizingBlock();
    var grade = function (v, t1, t2, t3) { return v < t1 ? "Strong" : (v < t2 ? "Mod" : (v < t3 ? "Weak" : "Abs")); };
    var t1 = grade(PddNmb, 0.4, 0.6, 0.8);
    var t2 = depol ? t1 : grade(PddNmb, 0.3, 0.5, 0.7);
    var t3 = depol ? t1 : grade(PddNmb, 0.2, 0.4, 0.6);
    var t4 = depol ? t1 : grade(PddNmb, 0.1, 0.3, 0.5);
    if ($("pNerveStimResults")) {
        $("pNerveStimResults").innerHTML =
            "<span>T1: " + t1 + "</span><span>T2: " + t2 + "</span>" +
            "<span>T3: " + t3 + "</span><span>T4: " + t4 + "</span>";
    }
    CaseLogStr2 += MakeTimeStr() + "  Train of Four: " + t1 + ", " + t2 + ", " + t3 + ", " + t4 + "\n";
}

function DisplayTetanus() {
    var depol = IsDepolarizingBlock();
    var suffix = depol ? "." : " with fade.";
    var res = PddNmb < 0.2 ? "Strong response without fade."
        : (PddNmb < 0.4 ? ("Moderate response" + suffix)
        : (PddNmb < 0.8 ? ("Weak response" + suffix) : "No response."));
    if ($("pNerveStimResults")) $("pNerveStimResults").innerHTML = res;
    CaseLogStr2 += MakeTimeStr() + "  Tetanus: " + res + "\n";
}

// 8. NON-DESTRUCTIVE OVERLAYS (CRISIS, HELP, DRUG INFO, LOGBOOK, DEBRIEF)

function RenderResusOverlay(layer) {
    layer.appendChild(BuildOverlayHeader("CRISIS - Resuscitation & Defibrillator"));
    var hemo = (typeof SimState !== "undefined" && SimState) ? SimState.hemo : null;
    var rhythm = CurrentState ? (CurrentState.rhythm || "Sinus1") : "Sinus1";
    var isDead = Boolean(hemo && hemo.dead);
    var isPea = Boolean(hemo && hemo.peaActive && !isDead);
    var isPulselessVt = Boolean(hemo && hemo.pulselessVtach && rhythm === "Vtach3" && !isDead);
    var isArrest = (isDead || isPea || isPulselessVt || rhythm === "Asystole1" || rhythm === "Vfib2" || PddHr < 11);

    if (isArrest) {
        var alertTitle = isDead
            ? ("PATIENT EXPIRED: " + (hemo.deathReason || "Irreversible hypoxic-ischemic arrest"))
            : (isPea
                ? ("CODE BLUE: Pulseless Electrical Activity (PEA)" + (hemo.arrestCause ? (" - " + hemo.arrestCause) : ""))
                : (isPulselessVt
                    ? ("CODE BLUE: Pulseless Ventricular Tachycardia" + (hemo && hemo.arrestCause ? (" - " + hemo.arrestCause) : ""))
                    : (rhythm === "Vfib2"
                        ? ("CODE BLUE: Ventricular Fibrillation" + (hemo && hemo.arrestCause ? (" - " + hemo.arrestCause) : ""))
                        : ("CODE BLUE: Asystole" + (hemo && hemo.arrestCause ? (" - " + hemo.arrestCause) : "")))));
        var alertSub = isDead
            ? "Resuscitation efforts have failed due to prolonged irreversible organ injury."
            : (UserDoingCprFlag
                ? "CPR in progress - treat reversible cause, titrate Epinephrine, and defibrillate shockable rhythms."
                : "NO PERFUSION - Start CPR immediately, administer Epinephrine, and reverse underlying cause!");
        layer.appendChild(uiEl("div", { cls: "debrief-banner debrief-fail", style: { flexDirection: "column", alignItems: "flex-start", gap: "4px" } }, [
            uiEl("strong", { text: alertTitle }),
            uiEl("span", { text: alertSub, style: { fontSize: "12px", opacity: "0.92" } })
        ]));
    }

    var pMsg = uiEl("p", { id: "pResusMsg", text: "Called for help. Trained assistants have arrived." });
    if (!UserCalledForHelpFlag) pMsg.hide();

    var canResus = !isDead && (!CurrentState || CurrentState.finalState === 0);
    var resusCard = uiEl("div", { id: "divResus1", cls: "ws-card" }, [
        uiEl("span", { cls: "ws-card-title", text: "ACLS / Resuscitation Team" }),
        uiEl("div", { cls: "resus-btn-row" }, [
            uiBtn("btnCallForHelp", "Call For Help", canResus && !UserCalledForHelpFlag, function () {
                SetBtnEnabled("btnCallForHelp", false);
                $("pResusMsg").innerHTML = "Called for help. Assistants have arrived.";
                $("pResusMsg").show();
                CaseLogStr2 += MakeTimeStr() + "  Called for help.\n";
                UserCalledForHelpFlag = true;
            }),
            uiBtn("btnAspirateCvp", "Aspirate CVP", canResus && UserInsertedCvpFlag, function () {
                $("pResusMsg").innerHTML = CurrentState.aspirateCvpMsg;
                $("pResusMsg").show();
                CaseLogStr2 += MakeTimeStr() + "  " + CurrentState.aspirateCvpMsg + "\n";
                UserAspiratedCvpFlag = true;
            }),
            uiBtn("btnStartCpr", "Start CPR", canResus && !UserDoingCprFlag, function () {
                SetBtnEnabled("btnStartCpr", false); SetBtnEnabled("btnStopCpr", true);
                CaseLogStr2 += MakeTimeStr() + "  Started CPR.\n";
                UserDoingCprFlag = true; HemoCprCount = 1;
                if (typeof RecordEvent === "function") RecordEvent("CPR", "event");
                if (typeof RefreshQuickDock === "function") RefreshQuickDock();
            }),
            uiBtn("btnStopCpr", "Stop CPR", canResus && UserDoingCprFlag, function () {
                SetBtnEnabled("btnStartCpr", true); SetBtnEnabled("btnStopCpr", false);
                CaseLogStr2 += MakeTimeStr() + "  Stopped CPR.\n";
                UserDoingCprFlag = false; HemoCprCount = 0;
                if (typeof RefreshQuickDock === "function") RefreshQuickDock();
            })
        ]),
        pMsg
    ]);

    var eOpts = [10, 20, 30, 50, 100, 200, 300, 360].map(function (v) { return { v: v, t: String(v) }; });
    var defibCard = uiEl("div", { id: "divResus2", cls: "ws-card" }, [
        uiEl("span", { cls: "ws-card-title", text: "Biphasic Defibrillator / Cardioversion" }),
        uiEl("div", { style: { display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" } }, [
            uiEl("span", { text: "Energy:" }),
            uiSelect("selEnergy", eOpts, 200, null, true),
            uiEl("span", { text: "Joules", style: { color: "#9aa4b2" } }),
            uiCheck("cbSync", "Synchronize (Cardiovert)", false, null)
        ]),
        uiBtn("btnDischarge", "All Clear! Discharge Shock", canResus, function () {
            UserDefibedEnergy = parseFloat($("selEnergy").value);
            UserSyncedFlag = $("cbSync").checked;
            CaseLogStr2 += MakeTimeStr() + "  " + (UserSyncedFlag ? "Sync:" : "Defib:") + UserDefibedEnergy + " Joules\n";
            if (typeof RecordEvent === "function") RecordEvent((UserSyncedFlag ? "Sync " : "Defib ") + UserDefibedEnergy + "J", "event");
            HemoZapCount = 1;
            SetBtnEnabled("btnStartCpr", true); SetBtnEnabled("btnStopCpr", false);
            UserDoingCprFlag = false; HemoCprCount = 0;
        })
    ]);

    layer.appendChild(resusCard);
    layer.appendChild(defibCard);
}

function RenderHelpOverlay(layer) {
    layer.appendChild(BuildOverlayHeader("Clinical Guidance & Reference"));
    layer.appendChild(uiEl("div", { cls: "help-tab-row" }, [
        uiBtn("btnWhatNow", "What Now?", false, ShowWhatNow),
        uiBtn("btnLearningObj", "Objectives", true, ShowLearningObj),
        uiBtn("btnAbout", "About", true, ShowAbout)
    ]));
    layer.appendChild(uiEl("div", { id: "divInfo", cls: "ws-card desktopScroll" }));
    ShowWhatNow();
}

function SetHelpTabState(activeId) {
    var tabs = ["btnWhatNow", "btnLearningObj", "btnAbout"];
    for (var i = 0; i < tabs.length; i++) SetBtnEnabled(tabs[i], tabs[i] !== activeId);
}

function ShowWhatNow() {
    UserShowingWhatNowFlag = true;
    SetHelpTabState("btnWhatNow");
    if (!$("divInfo") || !CurrentState) return;
    $("divInfo").innerHTML = "";
    $("divInfo").appendChild(uiEl("p", {
        id: "pWhatNow",
        html: "<strong style='color:#8ab4f8'>Current Guidance:</strong><br /><br />" + CurrentState.whatNextMsg
    }));
}

function ShowLearningObj() {
    UserShowingWhatNowFlag = false;
    SetHelpTabState("btnLearningObj");
    if (!$("divInfo") || !CurrentCase) return;
    $("divInfo").innerHTML = "";
    $("divInfo").appendChild(uiEl("pre", { html: CurrentCase.learningObj || "No objectives listed." }));
}

function ShowAbout() {
    UserShowingWhatNowFlag = false;
    SetHelpTabState("btnAbout");
    if (!$("divInfo")) return;
    $("divInfo").innerHTML = "";
    $("divInfo").appendChild(uiEl("pre", { html: (typeof AboutAnesthSim6 !== "undefined") ? AboutAnesthSim6.aboutinfo : "" }));
}

function RenderDrugInfoOverlay(layer) {
    var d = (UserDrugIndex > 0 && DrugInfo.Drugs[UserDrugIndex]) ? DrugInfo.Drugs[UserDrugIndex] : null;
    if (!d) {
        CloseOverlay();
        return;
    }
    var iso = (typeof GetDrugIsoStyle === "function") ? GetDrugIsoStyle(d.nameStr) : { color: "#64748b", label: "Medication" };
    layer.appendChild(BuildOverlayHeader(d.nameStr + " - " + iso.label));
    var bodyText = d.actionStr + "\n\n" + d.useStr + "\n\n" + d.doseStr + "\n\n" + d.complicationStr;
    layer.appendChild(uiEl("div", { cls: "ws-card desktopScroll", style: { flex: "1", padding: "10px 12px" } }, [
        uiEl("pre", { html: bodyText, style: { fontSize: "12.5px", lineHeight: "1.45" } })
    ]));
}

function RenderNewCaseOverlay(layer) {
    layer.appendChild(BuildOverlayHeader("End or Switch Active Case"));
    layer.appendChild(uiEl("div", { cls: "ws-card", style: { padding: "14px", display: "flex", flexDirection: "column", gap: "10px", margin: "auto 0" } }, [
        uiEl("p", { text: "Would you like to review/export the current case debriefing first, or discard and return to the Case Library?", style: { lineHeight: "1.4" } }),
        uiEl("div", { cls: "debrief-actions" }, [
            uiBtn("btnSaveAndStart", "Review Debrief & Log", true, function () { OpenOverlay("debrief"); }),
            uiBtn("btnStartNewCase", "Return to Case Library", true, ClickBtnStartNewCase)
        ])
    ]));
}

function RenderLogbookOverlay(layer) {
    layer.appendChild(BuildOverlayHeader("Career Mode Logbook & Complication Compendium"));
    var stats = (typeof LoadCareerStats === "function") ? LoadCareerStats() : { played: 0, passed: 0, failed: 0, encountered: {}, resolved: {} };
    var totalKnown = (typeof ComplicationCatalog !== "undefined" && ComplicationCatalog.length) ? ComplicationCatalog.length : 0;
    var encCount = Object.keys(stats.encountered || {}).length;
    var resCount = Object.keys(stats.resolved || {}).length;
    var pct = totalKnown > 0 ? Math.round((encCount / totalKnown) * 100) : 0;

    layer.appendChild(uiEl("div", { cls: "ws-card career-card" }, [
        uiEl("div", { cls: "career-metrics" }, [
            uiEl("div", { cls: "career-stat" }, [uiEl("span", { cls: "career-stat-val " + (stats.played > 0 ? "stat-active" : "stat-zero"), text: String(stats.played) }), uiEl("span", { cls: "career-stat-lbl", text: "Cases Played" })]),
            uiEl("div", { cls: "career-stat" }, [uiEl("span", { cls: "career-stat-val " + (stats.passed > 0 ? "stat-pass" : "stat-zero"), text: String(stats.passed) }), uiEl("span", { cls: "career-stat-lbl", text: "Survived" })]),
            uiEl("div", { cls: "career-stat" }, [uiEl("span", { cls: "career-stat-val " + (stats.failed > 0 ? "stat-fail" : "stat-zero"), text: String(stats.failed) }), uiEl("span", { cls: "career-stat-lbl", text: "Failed" })])
        ]),
        uiEl("div", { cls: "career-comp-bar" }, [uiEl("div", { cls: "career-comp-fill", style: { width: pct + "%" } })]),
        uiEl("p", { cls: "career-comp-txt", text: "Compendium: " + encCount + " / " + totalKnown + " complications encountered (" + resCount + " resolved)" })
    ]));

    var listCard = uiEl("div", { cls: "ws-card desktopScroll", style: { flex: "1", padding: "8px 10px" } });
    if (typeof ComplicationCatalog !== "undefined" && ComplicationCatalog.length) {
        var lines = [];
        for (var i = 0; i < ComplicationCatalog.length; i++) {
            var c = ComplicationCatalog[i];
            var seen = stats.encountered[c.id] || 0;
            var fixed = stats.resolved[c.id] || 0;
            var status = fixed > 0 ? "[MASTERED x" + fixed + "]" : (seen > 0 ? "[SEEN x" + seen + "]" : "[UNSEEN]");
            lines.push(status + "  " + c.name + " (" + c.cat + ")");
        }
        listCard.appendChild(uiEl("pre", { text: lines.join("\n"), style: { fontSize: "11.5px", lineHeight: "1.42" } }));
    } else {
        listCard.appendChild(uiEl("p", { text: "No complications catalog loaded." }));
    }
    layer.appendChild(listCard);
}

function RenderDebriefOverlay(layer) {
    layer.appendChild(BuildOverlayHeader("Post-Case Clinical Debriefing"));

    var fs = CurrentState ? CurrentState.finalState : 0;
    var hemo = (typeof SimState !== "undefined" && SimState) ? SimState.hemo : null;
    var isDead = Boolean(hemo && hemo.dead);
    var bannerCls = (fs === 1) ? "debrief-banner debrief-pass" : (fs === -1 ? "debrief-banner debrief-fail" : "debrief-banner debrief-inc");
    var outcomeTitle = (fs === 1)
        ? "OUTCOME: PASS (STABLE RECOVERY)"
        : (fs === -1
            ? (isDead ? ("OUTCOME: PATIENT EXPIRED - " + (hemo.deathReason || "Irreversible arrest")) : "OUTCOME: CRITICAL FAILURE")
            : "CASE REVIEW (IN PROGRESS)");
    var scoreText = "Score: " + Score + " / " + (CurrentCase ? CurrentCase.possiblePoints : 1000);

    layer.appendChild(uiEl("div", { cls: bannerCls }, [
        uiEl("strong", { text: outcomeTitle }),
        uiEl("span", { text: scoreText, style: { fontWeight: "700", fontVariantNumeric: "tabular-nums" } })
    ]));

    var bodyTxt = "";
    if (CurrentCase && typeof CurrentCase.debrief === "function") {
        bodyTxt = CurrentCase.debrief(fs === 0);
    } else if (CurrentCase && typeof CurrentCase.debrief === "string") {
        bodyTxt = CurrentCase.debrief;
    } else if (CurrentCase) {
        bodyTxt = CurrentCase.debriefMsg || "";
        if (isDead) {
            bodyTxt = "CAUSE OF MORTALITY: " + (hemo.deathReason || "Irreversible hypoxic-ischemic cardiac arrest") + "\n\n" + bodyTxt;
        }
    }
    if (typeof BuildCaseSummaryFooter === "function") {
        bodyTxt += "\n" + BuildCaseSummaryFooter();
    }

    layer.appendChild(uiEl("div", { cls: "ws-card desktopScroll debrief-scroller" }, [
        uiEl("pre", { text: bodyTxt })
    ]));

    layer.appendChild(uiEl("div", { cls: "debrief-actions" }, [
        uiBtn(null, "AIMS Trend Chart", true, function () { SwitchWorkspaceTab("chart", "trend"); }),
        uiBtn(null, "Download Log", true, DownloadCaseLog),
        uiBtn(null, "Retry Case", true, function () { CloseOverlay(); if (typeof SetCurrentCase === "function") SetCurrentCase(CurrentCaseIndex); }),
        uiBtn(null, "Case Library", true, ClickBtnStartNewCase)
    ]));
}

function RenderAlarmsOverlay(layer) {
    var cat = (typeof GetCurrentPatientAgeCategory === "function") ? GetCurrentPatientAgeCategory() : "adult";
    var catLabel = cat.charAt(0).toUpperCase() + cat.slice(1);
    layer.appendChild(BuildOverlayHeader("Alarm Limits & Audio Configuration (" + catLabel + " Baseline)"));

    var activeSub = "limits";
    var tabBar = uiEl("div", { cls: "help-tab-row" });
    var bodyHost = uiEl("div", { id: "divAlarmBody", cls: "ws-card desktopScroll alarms-scroll-card" });

    var btnTabLimits = uiBtn("btnAlarmTabLimits", "Limits", true, function () { activeSub = "limits"; renderBody(); });
    var btnTabBeh = uiBtn("btnAlarmTabBeh", "Behavior & Audio", true, function () { activeSub = "behavior"; renderBody(); });
    var btnTabHist = uiBtn("btnAlarmTabHist", "Alarm History", true, function () { activeSub = "history"; renderBody(); });
    tabBar.appendChild(btnTabLimits);
    tabBar.appendChild(btnTabBeh);
    tabBar.appendChild(btnTabHist);
    layer.appendChild(tabBar);
    layer.appendChild(bodyHost);

    var footer = uiEl("div", { cls: "alarms-footer-row" }, [
        uiBtn("btnAlarmAutoSet", "Auto-Set Current Vitals", true, function () {
            if (typeof AutoSetAlarmLimits === "function") AutoSetAlarmLimits();
            renderBody();
        }),
        uiBtn("btnAlarmReset", "Reset " + catLabel + " Defaults", true, function () {
            if (typeof ResetAlarmLimitsToDefault === "function") ResetAlarmLimitsToDefault();
            renderBody();
        }),
        uiBtn(null, "Done", true, CloseOverlay, "clsModeActive")
    ]);
    layer.appendChild(footer);

    function syncTabButtons() {
        btnTabLimits.className = "clsButtonEnabled" + (activeSub === "limits" ? " clsModeActive" : "");
        btnTabBeh.className = "clsButtonEnabled" + (activeSub === "behavior" ? " clsModeActive" : "");
        btnTabHist.className = "clsButtonEnabled" + (activeSub === "history" ? " clsModeActive" : "");
    }

    function makeNumInput(key, val, step, minV, maxV) {
        var inp = document.createElement("input");
        inp.type = "number";
        inp.className = "alarm-num-inp";
        inp.step = String(step || 1);
        inp.min = String(minV !== undefined ? minV : 0);
        inp.max = String(maxV !== undefined ? maxV : 999);
        inp.value = String(val);
        inp.addEventListener("change", function () {
            var n = parseFloat(inp.value);
            if (!isFinite(n)) return;
            n = Math.max(parseFloat(inp.min), Math.min(parseFloat(inp.max), n));
            inp.value = String(n);
            if (typeof SetUserAlarmLimit === "function") SetUserAlarmLimit(key, n);
            if (typeof UpdateAlarms === "function") UpdateAlarms(true);
        });
        return inp;
    }

    function addSectionTitle(title) {
        bodyHost.appendChild(uiEl("div", { cls: "alarms-sec-hdr", text: title }));
    }

    function addDualRow(label, unit, lowKey, highKey, lim, step, minV, maxV) {
        var row = uiEl("div", { cls: "alarms-row" }, [
            uiEl("span", { cls: "alarms-row-lbl", text: label }),
            lowKey ? makeNumInput(lowKey, lim[lowKey], step, minV, maxV) : uiEl("span", { cls: "alarms-dash", text: "—" }),
            highKey ? makeNumInput(highKey, lim[highKey], step, minV, maxV) : uiEl("span", { cls: "alarms-dash", text: "—" }),
            uiEl("span", { cls: "alarms-row-unit", text: unit || "" })
        ]);
        bodyHost.appendChild(row);
    }

    function renderBody() {
        syncTabButtons();
        bodyHost.innerHTML = "";
        var al = (typeof EnsureAlarmState === "function") ? EnsureAlarmState() : {};
        var beh = al.behavior || {};
        var lim = (typeof GetAlarmLimits === "function") ? GetAlarmLimits() : {};

        if (activeSub === "limits") {
            bodyHost.appendChild(uiEl("div", { cls: "alarms-col-hdr" }, [
                uiEl("span", { text: "Parameter" }),
                uiEl("span", { text: "Low" }),
                uiEl("span", { text: "High" }),
                uiEl("span", { text: "Unit" })
            ]));

            addSectionTitle("Ventilation");
            addDualRow("PIP (Peak Pressure)", "cmH2O", "pawLow", "pawHighMed", lim, 1, 0, 80);
            addDualRow("PIP Critical High", "cmH2O", null, "pawHighHigh", lim, 1, 10, 90);
            addDualRow("PEEP (0 = Low Off)", "cmH2O", "peepLow", "peepHigh", lim, 1, 0, 30);
            addDualRow("Minute Volume (MV)", "L/min", "mvLow", "mvHigh", lim, 0.2, 0, 30);
            addDualRow("Vent Apnea Delay", "sec", null, "apneaSec", lim, 1, 3, 60);

            addSectionTitle("Oxygen & Gases");
            addDualRow("FiO2 Low Warning", "%", "fio2LowMed", null, lim, 1, 15, 99);
            addDualRow("FiO2 Critical Low", "%", "fio2LowHigh", null, lim, 1, 10, 21);
            addDualRow("xMAC Low (Maint.)", "MAC", "xMacLow", null, lim, 0.1, 0, 2.0);

            addSectionTitle("CO2");
            addDualRow("EtCO2 Warning", "mmHg", "etco2LowMed", "etco2HighMed", lim, 1, 5, 90);
            addDualRow("EtCO2 Critical", "mmHg", "etco2LowHigh", "etco2HighHigh", lim, 1, 5, 100);
            addDualRow("CO2 Apnea Delay", "sec", null, "co2ApneaSec", lim, 1, 3, 60);

            addSectionTitle("Vitals & ST Segment");
            addDualRow("Heart Rate (HR)", "bpm", "hrLowMed", "hrHighMed", lim, 1, 20, 240);
            addDualRow("HR Critical", "bpm", "hrLowHigh", "hrHighHigh", lim, 1, 15, 250);
            addDualRow("Systolic BP (SBP)", "mmHg", "sbpLowMed", "sbpHighMed", lim, 2, 25, 260);
            addDualRow("Mean BP (MAP)", "mmHg", "mapLowMed", "mapHighMed", lim, 2, 20, 200);
            addDualRow("SpO2 (100 = High Off)", "%", "spo2LowMed", "spo2High", lim, 1, 50, 100);
            addDualRow("SpO2 Critical Low", "%", "spo2LowHigh", null, lim, 1, 40, 95);
            addDualRow("ST II + V5 Dev (±)", "mm", null, "stDevMed", lim, 0.1, 0.1, 4.0);
            addDualRow("Temperature", "°C", "tempLowMed", "tempHighMed", lim, 0.1, 28, 43);

            bodyHost.appendChild(uiEl("p", {
                cls: "alarms-note",
                text: "Active profile: " + catLabel + ". Custom limits and preferences save locally per age group (Neonatal, Pediatric, Adult, Elderly)."
            }));
        } else if (activeSub === "behavior") {
            addSectionTitle("Alarm Audio Volume");
            var volPct = Math.round((typeof al.alarmVolume === "number" ? al.alarmVolume : 0.8) * 100);
            var volLbl = uiEl("span", { cls: "alarms-vol-val", text: volPct + "%" });
            var slider = document.createElement("input");
            slider.type = "range";
            slider.min = "10";
            slider.max = "100";
            slider.step = "5";
            slider.value = String(volPct);
            slider.className = "alarms-vol-slider";
            slider.addEventListener("input", function () {
                var pct = parseInt(slider.value, 10) || 80;
                al.alarmVolume = pct / 100.0;
                volLbl.textContent = pct + "%";
                if (typeof SaveAlarmSettings === "function") SaveAlarmSettings();
            });
            bodyHost.appendChild(uiEl("div", { cls: "alarms-beh-row" }, [
                uiEl("span", { text: "Master Volume" }),
                slider,
                volLbl,
                uiBtn(null, "Test", true, function () {
                    if (typeof EnsureAudioCtx === "function") EnsureAudioCtx();
                    if (typeof PlayIecAlarmBurst === "function") PlayIecAlarmBurst("cardiac", "medium");
                })
            ]));

            addSectionTitle("Priorities, Validation & Mode Rules");
            var neoEffective = (beh.neonatalO2Warn !== false);

            var addToggle = function (label, currentVal, onToggle) {
                var chk = document.createElement("input");
                chk.type = "checkbox";
                chk.checked = Boolean(currentVal);
                chk.addEventListener("change", function () {
                    onToggle(chk.checked);
                    if (typeof SaveAlarmSettings === "function") SaveAlarmSettings();
                    if (typeof UpdateAlarms === "function") UpdateAlarms(true);
                });
                bodyHost.appendChild(uiEl("label", { cls: "alarms-chk-row" }, [
                    chk,
                    uiEl("span", { text: label })
                ]));
            };

            addToggle("Neonatal Hyperoxia Warning (SpO2 > 96%, neonates)", neoEffective, function (v) {
                beh.neonatalO2Warn = v;
            });
            addToggle("ECG Lead II + V5 ST Deviation Alarm (±" + (lim.stDevMed || 0.5) + " mm)", beh.stAlarmEnabled !== false, function (v) {
                beh.stAlarmEnabled = v;
            });
            addToggle("Low xMAC Warning During Maintenance", beh.xMacWarn !== false, function (v) {
                beh.xMacWarn = v;
            });
            addToggle("Escalate Persistent Low Alarms to Medium (25s)", beh.escalatePersistent !== false, function (v) {
                beh.escalatePersistent = v;
            });

            var delaySel = uiSelect("selAlarmValDelay", [
                { v: 0, t: "0 s (Instant)" },
                { v: 2, t: "2 s (Default)" },
                { v: 4, t: "4 s (Filtered)" },
                { v: 6, t: "6 s (Strict)" }
            ], (typeof beh.validationDelaySec === "number" ? beh.validationDelaySec : 2), function () {
                beh.validationDelaySec = parseFloat(delaySel.value) || 0;
                if (typeof SaveAlarmSettings === "function") SaveAlarmSettings();
            }, true);
            delaySel.className = "breathSel";
            bodyHost.appendChild(uiEl("div", { cls: "alarms-beh-row" }, [
                uiEl("span", { text: "Validation Delay (Medium/Low Alarms)" }),
                delaySel
            ]));

            bodyHost.appendChild(uiEl("p", {
                cls: "alarms-note",
                text: "Drager Mode Gating: PIP Low & PEEP Low are active in mechanical/bag positive-pressure modes and suppressed in SPONT or PAUSE. Acknowledge silences active alarms for 120s and automatically breaks through on new high/medium alarms."
            }));
        } else {
            var hist = Array.isArray(al.alarmHistory) ? al.alarmHistory : [];
            var histHdr = uiEl("div", { cls: "alarms-hist-top" }, [
                uiEl("span", { text: hist.length + " recorded events (newest first)" }),
                uiBtn(null, "Clear Log", hist.length > 0, function () {
                    al.alarmHistory = [];
                    renderBody();
                })
            ]);
            bodyHost.appendChild(histHdr);

            if (hist.length === 0) {
                bodyHost.appendChild(uiEl("p", { cls: "alarms-note", text: "No alarm transitions or acknowledgments recorded yet this case." }));
            } else {
                var tbl = uiEl("table", { cls: "alarms-hist-tbl" }, [
                    uiEl("thead", {}, [
                        uiEl("tr", {}, [
                            uiEl("th", { text: "Time" }),
                            uiEl("th", { text: "Event" }),
                            uiEl("th", { text: "Prio" }),
                            uiEl("th", { text: "Message" })
                        ])
                    ])
                ]);
                var tb = uiEl("tbody");
                for (var i = 0; i < hist.length; i++) {
                    var h = hist[i];
                    tb.appendChild(uiEl("tr", { cls: "hist-prio-" + (h.prio || "low") }, [
                        uiEl("td", { text: h.timeStr || "--:--" }),
                        uiEl("td", { text: h.event || "ON" }),
                        uiEl("td", { text: (h.prio || "").toUpperCase() }),
                        uiEl("td", { text: h.msg || "" })
                    ]));
                }
                tbl.appendChild(tb);
                bodyHost.appendChild(tbl);
            }
        }
    }

    renderBody();
}

// 9. PERSISTENT QUICK-ACTION DOCK & ADJUSTABLE QUICK MEDS

var QUICK_MEDS_STORAGE_KEY = "anesthSimQuickMeds_v3";
var QUICK_MED_AGE_GROUPS = [
    { key: "adult",  label: "Adult",    defaultLbm: 70, pedsScale: 1 },
    { key: "teen",   label: "Teenager", defaultLbm: 58, pedsScale: 1 },
    { key: "child",  label: "Child",    defaultLbm: 18, pedsScale: 4 },
    { key: "infant", label: "Infant",   defaultLbm: 8,  pedsScale: 10 }
];
var QUICK_SHORT_NAMES = {
    "Acetaminophen": "Acetam",
    "Amiodarone": "Amio",
    "Cisatracurium": "Cisatrac",
    "Dexamethasone": "Dex",
    "Dexmedetomidine": "Dexmed",
    "Diphenhydramine": "Diphen",
    "Epinephrine": "Epi",
    "Ephedrine": "Ephed",
    "Glycopyrrolate": "Glyco",
    "Hydrocortisone": "Hydrocort",
    "Hydromorphone": "Hydrom",
    "Neostigmine": "Neostig",
    "Nicardipine": "Nicard",
    "Nitroglycerin": "NTG",
    "Norepinephrine": "Norepi",
    "Ondansetron": "Ondan",
    "Phenylephrine": "Phenyl",
    "Remifentanil": "Remi",
    "Rocuronium": "Roc",
    "SodiumBicarb": "Bicarb",
    "Succinylcholine": "Succ",
    "Sufentanil": "Sufenta",
    "Sugammadex": "Sugam",
    "TranexamicAcid": "TXA",
    "Vasopressin": "Vaso"
};

function GetQuickShortName(drugName) {
    return QUICK_SHORT_NAMES[drugName] || (drugName.length > 9 ? drugName.slice(0, 8) : drugName);
}

function GetPatientAgeGroupInfo(overrideGroup) {
    if (overrideGroup) {
        for (var k = 0; k < QUICK_MED_AGE_GROUPS.length; k++) {
            if (QUICK_MED_AGE_GROUPS[k].key === overrideGroup) {
                var g = QUICK_MED_AGE_GROUPS[k];
                return { key: g.key, label: g.label, lbm: g.defaultLbm, pedsScale: g.pedsScale, fromActiveCase: false };
            }
        }
    }
    if (typeof UserCaseRunning !== "undefined" && UserCaseRunning && typeof CurrentCase !== "undefined" && CurrentCase) {
        var lbm = Number(CurrentCase.leanBodyMass || (CurrentCase.patient && CurrentCase.patient.leanBodyMass)) || 70;
        var imgSet = Number(CurrentCase.imageSet) || 0;
        var cat = String(CurrentCase.patientCategory || (CurrentCase.ctx && CurrentCase.ctx.demo && CurrentCase.ctx.demo.cat) || "").toLowerCase();
        var titleLow = String(CurrentCase.title || "").toLowerCase();
        var demoLabelLow = String((CurrentCase.ctx && CurrentCase.ctx.demo && CurrentCase.ctx.demo.label) || "").toLowerCase();

        var key = "adult", label = "Adult";
        if (cat === "neonatal" || imgSet === 8 || lbm < 12) {
            key = "infant"; label = "Infant";
        } else if (cat === "pediatric" || imgSet === 1 || lbm < 35) {
            key = "child"; label = "Child";
        } else if (imgSet === 2 || demoLabelLow.indexOf("teen") >= 0 || titleLow.indexOf("teen") >= 0 || (imgSet === 0 && lbm >= 35 && lbm < 52)) {
            key = "teen"; label = "Teenager";
        }
        return { key: key, label: label, lbm: lbm, pedsScale: GetPedsScale(), fromActiveCase: true };
    }
    return { key: "adult", label: "Adult", lbm: 70, pedsScale: 1, fromActiveCase: false };
}

function GetDefaultQuickMeds(groupKey) {
    if (groupKey === "infant") {
        return [
            { drug: "Propofol",    dose: 20 },
            { drug: "Sufentanil",  dose: 0.5 },
            { drug: "Rocuronium",  dose: 5 },
            { drug: "Atropine",    dose: 0.1 },
            { drug: "Ephedrine",   dose: 1.0 }
        ];
    }
    if (groupKey === "child") {
        return [
            { drug: "Propofol",    dose: 40 },
            { drug: "Sufentanil",  dose: 1 },
            { drug: "Rocuronium",  dose: 12.5 },
            { drug: "Atropine",    dose: 0.2 },
            { drug: "Ephedrine",   dose: 1.25 }
        ];
    }
    if (groupKey === "teen") {
        return [
            { drug: "Propofol",      dose: 100 },
            { drug: "Sufentanil",    dose: 2.5 },
            { drug: "Rocuronium",    dose: 40 },
            { drug: "Phenylephrine", dose: 80 },
            { drug: "Ephedrine",     dose: 5 }
        ];
    }
    return [
        { drug: "Propofol",      dose: 50 },
        { drug: "Sufentanil",    dose: 2.5 },
        { drug: "Rocuronium",    dose: 10 },
        { drug: "Phenylephrine", dose: 40 },
        { drug: "Ephedrine",     dose: 2.5 }
    ];
}

function GetAclsQuickMeds(groupKey) {
    var scale = (groupKey === "infant") ? 10 : (groupKey === "child" ? 4 : 1);
    function r(v) { return Math.round((v / scale) * 10000) / 10000; }
    var atropineDose = (groupKey === "infant") ? 0.15 : r(0.5);
    return [
        { drug: "Epinephrine",   dose: r(1000) },
        { drug: "Amiodarone",    dose: r(300) },
        { drug: "Atropine",      dose: atropineDose },
        { drug: "Lidocaine",     dose: r(70) },
        { drug: "Vasopressin",   dose: r(40) }
    ];
}

function CloneQuickSlots(arr) {
    return arr.map(function (s) { return { drug: s.drug, dose: Number(s.dose) || 0 }; });
}

function LoadQuickMedsConfig() {
    var cfg = { groups: {}, customized: {} };
    for (var i = 0; i < QUICK_MED_AGE_GROUPS.length; i++) {
        var gk = QUICK_MED_AGE_GROUPS[i].key;
        cfg.groups[gk] = GetDefaultQuickMeds(gk);
        cfg.customized[gk] = false;
    }
    try {
        var raw = localStorage.getItem(QUICK_MEDS_STORAGE_KEY);
        if (raw) {
            var parsed = JSON.parse(raw);
            if (parsed && parsed.groups) {
                for (var j = 0; j < QUICK_MED_AGE_GROUPS.length; j++) {
                    var k = QUICK_MED_AGE_GROUPS[j].key;
                    var isCustom = Boolean(parsed.customized && parsed.customized[k]);
                    var arr = parsed.groups[k];
                    if (isCustom && Array.isArray(arr) && arr.length === 5) {
                        var valid = [];
                        for (var m = 0; m < 5; m++) {
                            var item = arr[m];
                            if (item && item.drug && DrugInfo.find(item.drug) && Number(item.dose) > 0) {
                                valid.push({ drug: item.drug, dose: Number(item.dose) });
                            }
                        }
                        if (valid.length === 5) {
                            cfg.groups[k] = valid;
                            cfg.customized[k] = true;
                        }
                    }
                }
            }
        }
    } catch (e) {}
    return cfg;
}

function SaveQuickMedsConfig(cfg) {
    try {
        localStorage.setItem(QUICK_MEDS_STORAGE_KEY, JSON.stringify(cfg));
    } catch (e) {}
}

function GetQuickSyringeSlots() {
    var info = GetPatientAgeGroupInfo();
    var cfg = LoadQuickMedsConfig();
    var isCustom = Boolean(cfg.customized && cfg.customized[info.key]);

    if (!isCustom && UserCaseRunning && CurrentState) {
        var rhythm = CurrentState.rhythm || "Sinus1";
        var isPea = Boolean(typeof SimState !== "undefined" && SimState && SimState.hemo && (SimState.hemo.peaActive || SimState.hemo.pulselessVtach));
        var isArrest = (isPea || rhythm === "Asystole1" || rhythm === "Vfib2" || rhythm === "Vtach3" || PddHr < 11 || UserDoingCprFlag);
        var isBrady = (!isArrest && PddHr >= 11 && PddHr < 40);
        var peds = info.pedsScale || 1;
        function sc(v) { return Math.round((v / peds) * 10000) / 10000; }

        if (isArrest) {
            return GetAclsQuickMeds(info.key).map(function (s) {
                return { drug: s.drug, shortName: GetQuickShortName(s.drug), dose: s.dose };
            });
        }
        if (isBrady) {
            var base = cfg.groups[info.key] || GetDefaultQuickMeds(info.key);
            return base.map(function (s, idx) {
                if (idx === 2 && s.drug !== "Atropine") {
                    return { drug: "Atropine", shortName: "Atropine", dose: sc(0.5) };
                }
                return { drug: s.drug, shortName: GetQuickShortName(s.drug), dose: s.dose };
            });
        }
    }

    var slots = cfg.groups[info.key] || GetDefaultQuickMeds(info.key);
    return slots.map(function (s) {
        return { drug: s.drug, shortName: GetQuickShortName(s.drug), dose: s.dose };
    });
}

function TriggerQuickSyringe(drugName, exactDose) {
    if (!UserCaseRunning || !UserMgmtEnabledFlag || (CurrentState && CurrentState.finalState !== 0)) return;
    if (typeof IsSimPaused === "function" && IsSimPaused()) return;

    var idx = 0;
    try {
        idx = ConvertDrugKeyToIndex(drugName);
    } catch (e) {
        return;
    }
    var d = DrugInfo.Drugs[idx];
    if (!d) return;

    var dose = Math.round((Number(exactDose) || 0) * 10000) / 10000;
    if (dose <= 0) return;

    var prevIdx = UserDrugIndex;
    UserDrugIndex = idx;
    RecordMeds(dose, 0);
    UserDrugIndex = prevIdx;

    d.adminBolusAmount = dose;
    d.adminBolusLevel += dose;
    d.adminBolusFlag = true;
    d.adminBolusTime = CaseTimeInSec;
    PkDeliverBolus(idx, dose);
    ApplyDrugBolusImmediateEffects(d, dose);

    if (typeof StepPhysiologyDrugs === "function") StepPhysiologyDrugs(0.05);
    if (typeof ProcessModernEvents === "function") ProcessModernEvents();
    if (typeof UpdateNumberDisplay === "function") UpdateNumberDisplay();
    if (SimState && SimState.ui && SimState.ui.activeTab === "drugs" && $("pDrugConfirmation")) {
        var lastDrugEv = (typeof AimsEvents !== "undefined" && AimsEvents.length > 0) ? AimsEvents[AimsEvents.length - 1] : null;
        var rep = (lastDrugEv && lastDrugEv.cat === "drug" && lastDrugEv.count > 1) ? (" (x" + lastDrugEv.count + ")") : "";
        $("pDrugConfirmation").textContent = d.nameStr + " " + dose + " " + d.bolusUnit + " given" + rep + ".";
        $("pDrugConfirmation").show();
    }
    RefreshQuickDock();
}

function RefreshQuickDockTicker() {
    var evEl = $("txtDockEvent");
    var infEl = $("txtDockInfusions");
    var logBtn = $("btnDockViewLog");

    if (logBtn) logBtn.disabled = !UserCaseRunning;

    if (!UserCaseRunning || !CurrentCase) {
        if (evEl) evEl.textContent = "Select a case from the library to begin";
        if (infEl) {
            infEl._lastSig = "";
            infEl.innerHTML = "";
            infEl.title = "";
        }
        return;
    }

    if (evEl) {
        if (typeof AimsEvents !== "undefined" && AimsEvents.length > 0) {
            var last = AimsEvents[AimsEvents.length - 1];
            var m = Math.floor(last.t / 60);
            var s = last.t % 60;
            var ts = (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s;
            var repSuffix = (last.count && last.count > 1) ? (" (x" + last.count + ")") : "";
            evEl.textContent = ts + "  " + last.label + repSuffix;
        } else if (CurrentState && CurrentState.recordMsg) {
            evEl.textContent = CurrentState.recordMsg;
        } else {
            evEl.textContent = "Case running";
        }
    }

    if (infEl && typeof DrugInfo !== "undefined" && Array.isArray(DrugInfo.Drugs)) {
        var activeInfs = [];
        var sigParts = [];
        var infTitles = [];
        for (var i = 1; i < DrugInfo.Drugs.length; i++) {
            var d = DrugInfo.Drugs[i];
            if (d && d.adminInfusionRate > 0) {
                var iso = (typeof GetDrugIsoStyle === "function") ? GetDrugIsoStyle(d.nameStr) : { color: "#38bdf8" };
                var col = iso.color || "#38bdf8";
                activeInfs.push({
                    idx: i,
                    nameStr: d.nameStr,
                    shortName: d.nameStr.slice(0, 5),
                    rate: d.adminInfusionRate,
                    color: col
                });
                sigParts.push(i + ":" + d.adminInfusionRate + ":" + col);
                infTitles.push(d.nameStr + " " + d.adminInfusionRate + " " + (d.infusionUnit || ""));
            }
        }
        var nextSig = sigParts.join("|");
        if (infEl._lastSig !== nextSig) {
            infEl._lastSig = nextSig;
            infEl.innerHTML = "";
            if (activeInfs.length > 0) {
                infEl.appendChild(uiEl("span", { cls: "dock-inf-prefix", text: "Inf: " }));
                for (var j = 0; j < activeInfs.length; j++) {
                    if (j > 0) {
                        infEl.appendChild(uiEl("span", { cls: "dock-inf-sep", text: " | " }));
                    }
                    (function (item) {
                        var itemEl = uiEl("span", {
                            cls: "dock-inf-item",
                            title: "Click to adjust " + item.nameStr + " infusion",
                            on: {
                                click: function () {
                                    if (!UserCaseRunning || !CurrentCase) return;
                                    if ($("tabDrugs") && $("tabDrugs").disabled) return;
                                    var prep = GetPreparedDrugState();
                                    prep.searchText = "";
                                    prep.preparedBolus = 0;
                                    prep.preparedInfusion = null;
                                    UserDrugIndex = item.idx;
                                    SwitchWorkspaceTab("drugs");
                                }
                            }
                        }, [
                            uiEl("span", { cls: "dock-inf-name", text: item.shortName + " ", style: { color: item.color } }),
                            uiEl("span", { cls: "dock-inf-dose", text: String(item.rate) })
                        ]);
                        infEl.appendChild(itemEl);
                    })(activeInfs[j]);
                }
                infEl.title = "Active infusions: " + infTitles.join(" | ");
            } else {
                infEl.title = "";
            }
        }
    }
}

function RefreshQuickDock() {
    var row = $("divDockSyringes");
    if (!row) return;

    var slots = GetQuickSyringeSlots();
    var canAct = Boolean(UserCaseRunning && UserMgmtEnabledFlag && (!CurrentState || CurrentState.finalState === 0));

    for (var i = 0; i < 5; i++) {
        var btn = $("btnQuickDrug" + i);
        var slot = slots[i];
        if (!btn || !slot) continue;

        var d = DrugInfo.find(slot.drug);
        var unit = d ? d.bolusUnit : "";
        var info = (typeof BuildIsoStyleInfo === "function")
            ? BuildIsoStyleInfo(slot.drug)
            : { color: "#F8FAFC", stripe: false, safetyBlack: false, labelBg: "#F8FAFC", labelText: "#000000" };
        var isDefault = IsDefaultIsoStyle(info);

        btn.innerHTML = "";
        btn.style.backgroundImage = "none";
        btn.style.padding = info.safetyBlack ? "4px 6px 2px 6px" : "2px 6px";

        if (isDefault) {
            btn.style.backgroundColor = "#222936";
            btn.style.borderColor = "#364154";
            btn.style.color = "#f1f5f9";
            btn.appendChild(uiEl("span", { cls: "qs-name", text: slot.shortName }));
            btn.appendChild(uiEl("span", { cls: "qs-dose", text: slot.dose + " " + unit }));
        } else if (info.stripe) {
            btn.style.backgroundColor = info.color;
            btn.style.backgroundImage = info.swatchBgImage;
            btn.style.borderColor = "#0a0c10";
            btn.style.color = "#000000";
            btn.appendChild(uiEl("span", { cls: "qs-pill" }, [
                uiEl("span", { cls: "qs-name", text: slot.shortName }),
                uiEl("span", { cls: "qs-dose", text: slot.dose + " " + unit })
            ]));
        } else {
            btn.style.backgroundColor = info.labelBg || info.color;
            btn.style.borderColor = "#0a0c10";
            btn.style.color = info.labelText || "#000000";
            if (info.safetyBlack) {
                btn.appendChild(uiEl("span", {
                    style: {
                        position: "absolute", top: "0", left: "0", right: "0", height: "3px",
                        backgroundColor: "#0a0c10", pointerEvents: "none"
                    }
                }));
            }
            btn.appendChild(uiEl("span", { cls: "qs-name", text: slot.shortName }));
            btn.appendChild(uiEl("span", { cls: "qs-dose", text: slot.dose + " " + unit }));
        }

        btn.title = slot.drug + " " + slot.dose + " " + unit + " IV bolus";
        btn.onclick = (function (drugName, doseVal) {
            return function () { TriggerQuickSyringe(drugName, doseVal); };
        })(slot.drug, slot.dose);

        SetBtnEnabled("btnQuickDrug" + i, canAct);
    }

    var bagBtn = $("btnQuickBag");
    if (bagBtn) {
        var canBag = canAct && (UserAirwayStr !== "none");
        SetBtnEnabled("btnQuickBag", canBag);
    }

    if (typeof RefreshQuickDockTicker === "function") {
        RefreshQuickDockTicker();
    }
}

function GetBolusDrugOptionsForEditor() {
    var list = [];
    for (var i = 1; i < DrugInfo.Drugs.length; i++) {
        var d = DrugInfo.Drugs[i];
        if (d && d.bolusUnit !== "none" && Array.isArray(d.bolusDoses) && d.bolusDoses.length > 1) {
            list.push(d);
        }
    }
    list.sort(function (a, b) {
        var al = a.nameStr.toLowerCase(), bl = b.nameStr.toLowerCase();
        return al < bl ? -1 : (al > bl ? 1 : 0);
    });
    return list;
}

function GetScaledBolusDosesForGroup(drugObj, pedsScale, includeDose) {
    var vals = [];
    var seen = {};
    var scale = pedsScale || 1;
    for (var i = 0; i < drugObj.bolusDoses.length; i++) {
        var raw = drugObj.bolusDoses[i];
        if (raw <= 0) continue;
        var scaled = Math.round((raw / scale) * 10000) / 10000;
        if (!seen[scaled]) {
            seen[scaled] = true;
            vals.push(scaled);
        }
    }
    if (includeDose && includeDose > 0 && !seen[includeDose]) {
        vals.push(includeDose);
        vals.sort(function (a, b) { return a - b; });
    }
    return vals;
}

function FormatQuickPerKg(dose, unit, lbm) {
    if (!dose || !lbm || !unit || unit === "none") return "";
    if (unit === "puff") return dose + " puffs";
    var perKg = dose / lbm;
    var formatted = perKg >= 10 ? perKg.toFixed(0)
        : (perKg >= 1 ? perKg.toFixed(1)
        : (perKg >= 0.1 ? perKg.toFixed(2) : perKg.toFixed(3)));
    formatted = formatted.replace(/\.0+$/, "").replace(/(\.\d*?)0+$/, "$1");
    return formatted + " " + unit + "/kg";
}

function CloseQuickEditPopover() {
    var pop = $("divQuickEditPopover");
    if (pop) pop.remove();
    var editBtn = $("btnEditQuickMeds");
    if (editBtn) editBtn.classList.remove("clsModeActive");
}

function ToggleQuickEditPopover() {
    if ($("divQuickEditPopover")) {
        CloseQuickEditPopover();
        return;
    }
    RenderQuickEditPopover();
}

function RenderQuickEditPopover(groupOverride) {
    var host = $("divWorkspaceBody");
    if (!host) return;
    CloseQuickEditPopover();

    var info = GetPatientAgeGroupInfo(groupOverride);
    var cfg = LoadQuickMedsConfig();
    var activeSlots = CloneQuickSlots(cfg.groups[info.key] || GetDefaultQuickMeds(info.key));
    var bolusDrugs = GetBolusDrugOptionsForEditor();

    var editBtn = $("btnEditQuickMeds");
    if (editBtn) editBtn.classList.add("clsModeActive");

    var pop = uiEl("div", { id: "divQuickEditPopover" });

    var hdr = uiEl("div", { cls: "qe-header" }, [
        uiEl("span", { cls: "qe-title", text: "Customize Quick Meds" }),
        uiEl("span", {
            cls: "qe-sub",
            text: info.label + " (" + Math.round(info.lbm) + " kg)"
        })
    ]);
    pop.appendChild(hdr);

    if (!info.fromActiveCase) {
        var groupBar = uiEl("div", { cls: "qe-group-bar" });
        QUICK_MED_AGE_GROUPS.forEach(function (g) {
            var gb = uiBtn(null, g.label, true, function () {
                RenderQuickEditPopover(g.key);
            }, "qe-group-btn" + (g.key === info.key ? " clsModeActive" : ""));
            groupBar.appendChild(gb);
        });
        pop.appendChild(groupBar);
    }

    var rowsBox = uiEl("div", { cls: "qe-rows" });

    function commitGroupSlots(markCustom) {
        var latest = LoadQuickMedsConfig();
        latest.groups[info.key] = CloneQuickSlots(activeSlots);
        latest.customized[info.key] = markCustom;
        SaveQuickMedsConfig(latest);
        RefreshQuickDock();
    }

    for (var sIdx = 0; sIdx < 5; sIdx++) {
        (function (slotIndex) {
            var cur = activeSlots[slotIndex];
            var curDrug = DrugInfo.find(cur.drug) || bolusDrugs[0];
            var drugOpts = bolusDrugs.map(function (d) { return { v: d.nameStr, t: d.nameStr }; });

            var selDrug = uiSelect(null, drugOpts, curDrug.nameStr, null, false);
            selDrug.className = "qe-drug-sel";

            var doseVals = GetScaledBolusDosesForGroup(curDrug, info.pedsScale, cur.dose);
            var doseOpts = doseVals.map(function (v) { return { v: v, t: v + " " + curDrug.bolusUnit }; });
            var selDose = uiSelect(null, doseOpts, cur.dose, null, false);
            selDose.className = "qe-dose-sel";

            var perKgEl = uiEl("span", {
                cls: "qe-perkg",
                text: FormatQuickPerKg(cur.dose, curDrug.bolusUnit, info.lbm)
            });

            var qeSwatch = uiEl("span", { cls: "qe-iso-swatch" });
            ApplyIsoSwatchVisual(qeSwatch, curDrug.nameStr);

            selDrug.addEventListener("change", function () {
                var nextDrug = DrugInfo.find(selDrug.value) || bolusDrugs[0];
                var nextDoses = GetScaledBolusDosesForGroup(nextDrug, info.pedsScale, 0);
                var defIdx = Math.min(Math.floor(nextDoses.length / 2), nextDoses.length - 1);
                var pickedDose = nextDoses[Math.max(0, defIdx)] || 1;

                selDose.length = 0;
                nextDoses.forEach(function (v) {
                    var opt = uiEl("option", { text: v + " " + nextDrug.bolusUnit });
                    opt.value = v;
                    selDose.appendChild(opt);
                });
                selDose.value = pickedDose;
                activeSlots[slotIndex] = { drug: nextDrug.nameStr, dose: pickedDose };
                ApplyIsoSwatchVisual(qeSwatch, nextDrug.nameStr);
                perKgEl.textContent = FormatQuickPerKg(pickedDose, nextDrug.bolusUnit, info.lbm);
                commitGroupSlots(true);
            });

            selDose.addEventListener("change", function () {
                var dObj = DrugInfo.find(selDrug.value) || bolusDrugs[0];
                var chosen = parseFloat(selDose.value) || activeSlots[slotIndex].dose;
                activeSlots[slotIndex] = { drug: dObj.nameStr, dose: chosen };
                perKgEl.textContent = FormatQuickPerKg(chosen, dObj.bolusUnit, info.lbm);
                commitGroupSlots(true);
            });

            rowsBox.appendChild(uiEl("div", { cls: "qe-row" }, [
                uiEl("span", { cls: "qe-slot-lbl", text: String(slotIndex + 1) }),
                qeSwatch,
                selDrug,
                selDose,
                perKgEl
            ]));
        })(sIdx);
    }

    pop.appendChild(rowsBox);

    var footer = uiEl("div", { cls: "qe-footer" }, [
        uiEl("div", { cls: "qe-footer-left" }, [
            uiBtn(null, "ACLS Kit", true, function () {
                var latest = LoadQuickMedsConfig();
                latest.groups[info.key] = GetAclsQuickMeds(info.key);
                latest.customized[info.key] = true;
                SaveQuickMedsConfig(latest);
                RefreshQuickDock();
                RenderQuickEditPopover(info.fromActiveCase ? null : info.key);
            }),
            uiBtn(null, "Reset", true, function () {
                var latest = LoadQuickMedsConfig();
                latest.groups[info.key] = GetDefaultQuickMeds(info.key);
                latest.customized[info.key] = false;
                SaveQuickMedsConfig(latest);
                RefreshQuickDock();
                RenderQuickEditPopover(info.fromActiveCase ? null : info.key);
            })
        ]),
        uiEl("div", { cls: "qe-footer-right" }, [
            uiBtn(null, "Done", true, CloseQuickEditPopover, "clsModeActive")
        ])
    ]);
    pop.appendChild(footer);
    host.appendChild(pop);
}

// 10. CASE LIBRARY SPLASH & RESET WORKFLOW

/**
 * Resets the active simulation, clears monitor waveforms, and returns to the Case Library.
 */
function ClickBtnStartNewCase() {
    clearTimeout(MyTimeout);
    clearTimeout(VentLogTimer);
    if (typeof SimState !== "undefined" && SimState && SimState.ui && SimState.ui.ventLogTimer) {
        clearTimeout(SimState.ui.ventLogTimer);
        SimState.ui.ventLogTimer = null;
    }
    StopWaveformLoop();
    CloseQuickEditPopover();
    CloseOverlay();
    if ($("divPauseOverlay")) {
        $("divPauseOverlay").innerHTML = "";
        $("divPauseOverlay").style.display = "none";
    }
    if ($("divMonitor")) $("divMonitor").classList.remove("sim-paused");
    if (typeof ResetAlarms === "function") ResetAlarms();
    if (typeof ResetRecorder === "function") ResetRecorder();
    if (typeof resetSimState === "function") resetSimState({ clearLoop: true });
    window._fallbackDrugPrep = null;
    window._lastCheckedAirwayTof = null;

    if (typeof UpdateTimeBtnDisplay === "function") UpdateTimeBtnDisplay("00:00:00", false);
    if ($("txtHr")) $("txtHr").innerHTML = "";
    if ($("txtII")) $("txtII").innerHTML = "   ";
    if ($("txtV5")) $("txtV5").innerHTML = "   ";
    if ($("btnPlaySound")) $("btnPlaySound").hide();
    if ($("txtP1")) {
        $("txtP1").style.color = "#EA68D8";
        $("txtP1").innerHTML = "NBP";
    }
    if ($("divP1sdm")) $("divP1sdm").hide();
    if ($("divP1single")) $("divP1single").hide();
    if ($("btnGo")) $("btnGo").hide();
    if ($("selNbpInterval")) $("selNbpInterval").hide();
    if ($("txtMin")) $("txtMin").hide();
    if ($("txtSpo2Sat")) $("txtSpo2Sat").innerHTML = "";
    if ($("txtSpo2Hr")) $("txtSpo2Hr").innerHTML = "";
    if ($("txtSpo2signal")) $("txtSpo2signal").innerHTML = "";
    if ($("txtPip")) $("txtPip").innerHTML = "";
    if ($("txtPeep")) $("txtPeep").innerHTML = "";
    if ($("txtTv")) $("txtTv").innerHTML = "";
    if ($("txtRr")) $("txtRr").innerHTML = "";
    if (typeof ResetWaveformSynth === "function") ResetWaveformSynth();
    if (typeof HemoContext !== "undefined" && HemoContext) HemoContext.clearRect(0, 0, 320, 352);
    if (typeof RespContext !== "undefined" && RespContext) RespContext.clearRect(0, 0, 320, 74);
    ShowNewCaseScreen();
}

function ShowNewCaseScreen() {
    ResetCenterScreen();
    UserCaseRunning = false;
    if ($("divMonitor")) $("divMonitor").classList.remove("sim-paused");
    if (typeof UpdateAlarmHeaderUi === "function") UpdateAlarmHeaderUi();
    if (typeof UpdateEhrHeader === "function") UpdateEhrHeader();
    if (typeof SyncExamModeVisibility === "function") SyncExamModeVisibility();
    if ($("tableAgm")) $("tableAgm").style.display = "none";
    ["lblPip", "lblPeep", "lblTv", "lblRr", "txtTemperature"].forEach(function (id) { if ($(id)) $(id).hide(); });

    UserVaporizerAmount = 0;
    if ($("selVapAmount")) $("selVapAmount").value = 0;
    if (typeof RenderDarkVaporizerCanister === "function") RenderDarkVaporizerCanister(UserVaporizerStr, 0);
    if (typeof ResetA500GasMixer === "function") ResetA500GasMixer(true);
    if (typeof DisableSideMenu === "function") DisableSideMenu();
    if (typeof RefreshQuickDock === "function") RefreshQuickDock();

    var caseOpts = [{ v: "defaultCase", t: "Select a Case to Start..." }];
    for (var i = 1; i < CaseData.length; i++) {
        var c = CaseData[i];
        var title = (c && (c.title || c.caseTitle)) || ("Case " + i);
        caseOpts.push({ v: i, t: title });
    }
    var selCase = uiSelect("caseList", caseOpts, "defaultCase", function () {
        var lblEl = $("txtCaseTrigger");
        if (lblEl && selCase.options && selCase.selectedIndex >= 0) {
            lblEl.textContent = selCase.options[selCase.selectedIndex].text;
        }
        SetCurrentCase();
    }, false);
    selCase.className = "sr-only-select";
    selCase.tabIndex = -1;

    var caseTrigger = uiEl("button", { type: "button", id: "btnCaseTrigger", cls: "custom-select-trigger" }, [
        uiEl("span", { id: "txtCaseTrigger", cls: "cst-label", text: "Select a Case to Start..." }),
        uiEl("span", {
            cls: "cst-chevron",
            html: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4 6 8 10 12 6"/></svg>'
        })
    ]);
    if (caseTrigger.setAttribute) caseTrigger.setAttribute("data-for", "caseList");

    var stats = (typeof LoadCareerStats === "function") ? LoadCareerStats() : { played: 0, passed: 0, failed: 0, encountered: {}, resolved: {} };
    var totalKnown = (typeof ComplicationCatalog !== "undefined" && ComplicationCatalog.length) ? ComplicationCatalog.length : 100;
    var encCount = Object.keys(stats.encountered || {}).length;
    var resCount = Object.keys(stats.resolved || {}).length;
    var compPct = totalKnown > 0 ? Math.round((encCount / totalKnown) * 100) : 0;

    var splashGrid = uiEl("div", { cls: "splash-grid" }, [
        uiEl("div", { cls: "ws-card standby-card", style: { textAlign: "center", justifyContent: "center", alignItems: "center" } }, [
            uiEl("span", { cls: "ws-card-title", text: "Clinical Workstation Standby", style: { marginBottom: "4px", textAlign: "center" } }),
            uiEl("p", {
                cls: "standby-desc",
                text: "Select a patient scenario from the Case Library above.",
                style: { textAlign: "center" }
            })
        ]),
        uiEl("div", { cls: "ws-card career-card" }, [
            uiEl("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center" } }, [
                uiEl("span", { cls: "ws-card-title", text: "Career Logbook & Compendium", style: { marginBottom: "0" } }),
                uiBtn(null, "Open Compendium", true, function () { OpenOverlay("logbook"); }, "overlay-close-btn")
            ]),
            uiEl("div", { cls: "career-metrics" }, [
                uiEl("div", { cls: "career-stat" }, [
                    uiEl("span", { cls: "career-stat-val " + (stats.played > 0 ? "stat-active" : "stat-zero"), text: String(stats.played) }),
                    uiEl("span", { cls: "career-stat-lbl", text: "Cases Played" })
                ]),
                uiEl("div", { cls: "career-stat" }, [
                    uiEl("span", { cls: "career-stat-val " + (stats.passed > 0 ? "stat-pass" : "stat-zero"), text: String(stats.passed) }),
                    uiEl("span", { cls: "career-stat-lbl", text: "Survived" })
                ]),
                uiEl("div", { cls: "career-stat" }, [
                    uiEl("span", { cls: "career-stat-val " + (stats.failed > 0 ? "stat-fail" : "stat-zero"), text: String(stats.failed) }),
                    uiEl("span", { cls: "career-stat-lbl", text: "Failed" })
                ])
            ]),
            uiEl("div", { cls: "career-comp-bar" }, [
                uiEl("div", { cls: "career-comp-fill", style: { width: compPct + "%" } })
            ]),
            uiEl("p", {
                cls: "career-comp-txt",
                text: "Complications Discovered: " + encCount + " / " + totalKnown + " (" + resCount + " mastered)"
            })
        ])
    ]);

    var root = $("divDisplayContent");
    if (!root) return;
    root.appendChild(uiEl("div", { id: "selectcase" }, [
        uiEl("fieldset", { id: "fieldsetCase" }, [
            uiEl("legend", { id: "legendCase", text: "Case Library" }),
            uiEl("div", { cls: "custom-select-wrap" }, [selCase, caseTrigger])
        ])
    ]));
    root.appendChild(splashGrid);
}
