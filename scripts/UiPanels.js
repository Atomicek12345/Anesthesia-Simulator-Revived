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
    if (scrub) {
        var scrubTimer = setTimeout(function () {
            if (typeof SimState !== "undefined" && SimState && SimState.ui && Array.isArray(SimState.ui.wheelScrubTimers)) {
                var idx = SimState.ui.wheelScrubTimers.indexOf(scrubTimer);
                if (idx >= 0) SimState.ui.wheelScrubTimers.splice(idx, 1);
            }
            if ($(id) && typeof EnableWheelScrub === "function") EnableWheelScrub(id);
        }, 0);
        if (typeof SimState !== "undefined" && SimState && SimState.ui) {
            if (!Array.isArray(SimState.ui.wheelScrubTimers)) SimState.ui.wheelScrubTimers = [];
            SimState.ui.wheelScrubTimers.push(scrubTimer);
        }
    }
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
    SimState.ui.showingWhatNowFlag = false;
    if ($("divDisplayContent")) {
        $("divDisplayContent").innerHTML = "";
        $("divDisplayContent").style.height = "";
    }
    if ($("divCaseLog2")) $("divCaseLog2").hide();
}

function GetPedsScale() {
    var lbm = (typeof SimState.case.currentCase !== "undefined" && SimState.case.currentCase && SimState.case.currentCase.leanBodyMass) ? SimState.case.currentCase.leanBodyMass : 70;
    if (lbm < 12) return 10;
    if (lbm < 25) return 4;
    if (lbm < 45) return 2;
    return 1;
}

/**
 * Returns true only for neonatal or pediatric cases based on category or lean body mass.
 * @return {boolean} Whether the active patient is neonatal or pediatric.
 */
function IsPedsOrNeoPatient() {
    if (typeof SimState.case.currentCase === "undefined" || !SimState.case.currentCase) return false;
    var cat = SimState.case.currentCase.patientCategory || "";
    if (cat === "neonatal" || cat === "pediatric") return true;
    var lbm = Number(SimState.case.currentCase.leanBodyMass);
    return Number.isFinite(lbm) && lbm > 0 && lbm < 12;
}

/**
 * Formats a weight-calculated dose value safely with bounded decimals.
 * @param {number} val Calculated dose value.
 * @param {number} dec Number of decimal places.
 * @return {string} Formatted numeric string.
 */
function FormatPedsDoseNum(val, dec) {
    if (!Number.isFinite(val)) return "0";
    var d = (typeof dec === "number" && dec >= 0) ? dec : 1;
    var num = Math.max(0, val);
    return num.toFixed(d);
}

/**
 * Builds a weight-scaled neonatal or pediatric crisis dose card element.
 * @return {HTMLElement|null} Dose card node, or null for adult/elderly patients.
 */
function BuildPedsDoseCardElement() {
    if (!IsPedsOrNeoPatient()) return null;
    var rawLbm = Number(SimState.case.currentCase && SimState.case.currentCase.leanBodyMass);
    var lbm = (Number.isFinite(rawLbm) && rawLbm > 0) ? rawLbm : 10;
    var isNeo = (SimState.case.currentCase.patientCategory === "neonatal" || lbm < 12);
    var catLabel = isNeo ? "Neonatal" : "Pediatric";

    var rows = [
        { name: "Epinephrine (arrest)", iso: "Epinephrine", rule: "0.01 mg/kg IV (max 1 mg)", dose: FormatPedsDoseNum(Math.min(1, lbm * 0.01), 2) + " mg" },
        { name: "Atropine", iso: "Atropine", rule: "0.02 mg/kg IV (max 0.5 mg)", dose: FormatPedsDoseNum(Math.min(0.5, lbm * 0.02), 2) + " mg" },
        { name: "Succinylcholine", iso: "Succinylcholine", rule: "1 to 2 mg/kg IV (max 150 mg)", dose: FormatPedsDoseNum(Math.min(150, lbm * 1), 1) + " to " + FormatPedsDoseNum(Math.min(150, lbm * 2), 1) + " mg" },
        { name: "Rocuronium", iso: "Rocuronium", rule: "0.6 mg/kg IV (max 100 mg)", dose: FormatPedsDoseNum(Math.min(100, lbm * 0.6), 1) + " mg" },
        { name: "Dantrolene", iso: "Dantrolene", rule: "2.5 mg/kg IV (max 300 mg)", dose: FormatPedsDoseNum(Math.min(300, lbm * 2.5), 0) + " mg" },
        { name: "Amiodarone (arrest)", iso: "Amiodarone", rule: "5 mg/kg IV (max 300 mg)", dose: FormatPedsDoseNum(Math.min(300, lbm * 5), 0) + " mg" },
        { name: "Calcium Chloride", iso: "Calcium", rule: "20 mg/kg IV (max 1000 mg)", dose: FormatPedsDoseNum(Math.min(1000, lbm * 20), 0) + " mg" },
        { name: "Sodium Bicarb", iso: "SodiumBicarb", rule: "1 mEq/kg IV (max 50 mEq)", dose: FormatPedsDoseNum(Math.min(50, lbm * 1), 1) + " mEq" },
        { name: "Dextrose (D50 eq.)", iso: "Dextrose50", rule: "0.5 g/kg IV (max 25 g)", dose: FormatPedsDoseNum(Math.min(25, lbm * 0.5), 1) + " g" },
        { name: "Naloxone", iso: "Naloxone", rule: "0.01 mg/kg IV (max 0.4 mg)", dose: FormatPedsDoseNum(Math.min(0.4, lbm * 0.01), 2) + " mg" },
        { name: "Sugammadex", iso: "Sugammadex", rule: "2 to 4 mg/kg IV (max 200 mg)", dose: FormatPedsDoseNum(Math.min(200, lbm * 2), 0) + " to " + FormatPedsDoseNum(Math.min(200, lbm * 4), 0) + " mg" },
        { name: "Crystalloid Bolus", iso: "", rule: "20 mL/kg IV (max 1000 mL)", dose: FormatPedsDoseNum(Math.min(1000, lbm * 20), 0) + " mL" },
        { name: "Defib (1st / 2nd+)", iso: "", rule: "2 / 4 J/kg (max 200 J)", dose: Math.min(200, Math.max(1, Math.round(lbm * 2))) + " / " + Math.min(200, Math.max(1, Math.round(lbm * 4))) + " J" }
    ];

    var tbody = uiEl("tbody");
    for (var i = 0; i < rows.length; i++) {
        var r = rows[i];
        var nameCell = uiEl("td");
        if (r.iso && typeof ApplyIsoSwatchVisual === "function") {
            var sw = uiEl("span", { cls: "peds-dose-swatch" });
            ApplyIsoSwatchVisual(sw, r.iso);
            nameCell.appendChild(sw);
        }
        nameCell.appendChild(document.createTextNode(r.name));
        tbody.appendChild(uiEl("tr", null, [
            nameCell,
            uiEl("td", { text: r.rule }),
            uiEl("td", { text: r.dose })
        ]));
    }

    return uiEl("div", { cls: "peds-dose-card" }, [
        uiEl("div", { cls: "peds-dose-hdr" }, [
            uiEl("span", { text: catLabel + " Weight-Based Emergency Dose Card" }),
            uiEl("span", { text: FormatPedsDoseNum(lbm, 1) + " kg LBM" })
        ]),
        uiEl("div", { cls: "peds-dose-scroll desktopScroll" }, [
            uiEl("table", { cls: "peds-dose-table" }, [
                uiEl("thead", null, [
                    uiEl("tr", null, [
                        uiEl("th", { text: "Agent" }),
                        uiEl("th", { text: "Rule" }),
                        uiEl("th", { text: "Dose" })
                    ])
                ]),
                tbody
            ])
        ]),
        uiEl("p", { cls: "peds-dose-note", text: "For education only. Verify all doses against local PALS/NRP protocols before clinical use." })
    ]);
}

/**
 * Toggles the neonatal/pediatric emergency dose card inside Drugs and Crisis panels.
 * @param {string} slotId Target container element id.
 * @param {string} btnId Toggle button element id.
 */
function TogglePedsDosePanel(slotId, btnId) {
    if (!SimState || !SimState.ui || !IsPedsOrNeoPatient()) return;
    SimState.ui.pedsDoseOpen = !SimState.ui.pedsDoseOpen;
    var open = Boolean(SimState.ui.pedsDoseOpen);
    var slot = $(slotId);
    if (slot) {
        slot.innerHTML = "";
        if (open) {
            var card = BuildPedsDoseCardElement();
            if (card) slot.appendChild(card);
        }
    }
    var btn = $(btnId);
    if (btn) btn.textContent = open ? "Hide Dose" : "Peds Dose";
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
        if ($("orTabBadge").classList && $("orTabBadge").classList.remove) {
            $("orTabBadge").classList.remove("is-urgent");
        }
    }
    SyncWorkflowTabStyles();

    if (!SimState.case.running || !SimState.case.currentCase) {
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
    SimState.ui.showingWhatNowFlag = false;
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
    var pauseOverlay = $("divPauseOverlay");
    if (pauseOverlay && pauseOverlay.style.display !== "none") return;
    if (typeof CloseQuickEditPopover === "function") CloseQuickEditPopover();

    if (name === "resus" || name === "help" || name === "newcase" || name === "debrief" || name === "druginfo" || name === "alarms" || name === "print") {
        if (!SimState.case.running && name !== "logbook" && name !== "cards" && name !== "settings") return;
    }
    if (name === "debug") {
        if (!SimState || !SimState.debug || !SimState.debug.unlocked) return;
    }

    layer.innerHTML = "";
    layer.style.display = "flex";
    if (SimState && SimState.ui) {
        SimState.ui.activeOverlay = name;
    }
    SimState.ui.showingWhatNowFlag = false;

    if (name === "resus") {
        RenderResusOverlay(layer);
    } else if (name === "help") {
        RenderHelpOverlay(layer);
    } else if (name === "newcase") {
        RenderNewCaseOverlay(layer);
    } else if (name === "logbook") {
        RenderLogbookOverlay(layer);
    } else if (name === "cards") {
        RenderCrisisCardsOverlay(layer);
    } else if (name === "settings") {
        RenderSettingsOverlay(layer);
    } else if (name === "print") {
        RenderPrintRecordOverlay(layer);
    } else if (name === "debrief") {
        RenderDebriefOverlay(layer);
    } else if (name === "druginfo") {
        RenderDrugInfoOverlay(layer);
    } else if (name === "alarms") {
        RenderAlarmsOverlay(layer);
    } else if (name === "debug") {
        if (typeof RenderDebugOverlay === "function") RenderDebugOverlay(layer);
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
    if (typeof SimState.drugs.nmb !== "number" || SimState.drugs.nmb <= 0.12) {
        return { badge: "TOF 4/4", detail: "TOF 4/4 (No fade)" };
    }
    if (typeof IsDepolarizingBlock === "function" && IsDepolarizingBlock()) {
        var pct = Math.round(SimState.drugs.nmb * 100);
        return { badge: "Depol " + pct + "%", detail: "Depolarizing NMB (" + pct + "% block)" };
    }
    if (SimState.drugs.nmb < 0.30) return { badge: "TOF 3/4", detail: "TOF 3/4" };
    if (SimState.drugs.nmb < 0.50) return { badge: "TOF 2/4", detail: "TOF 2/4" };
    if (SimState.drugs.nmb < 0.75) return { badge: "TOF 1/4", detail: "TOF 1/4" };
    return { badge: "TOF 0/4", detail: "TOF 0/4 (Deep block)" };
}

function RefreshAirwayStatusText() {

    var badgeCirc = $("badgeCircStatus");
    if (badgeCirc) {
        var fault = (typeof SimState !== "undefined" && SimState.vent) ? SimState.vent.circuitFault : null;
        if (!SimState.vent.checkedCircuitFlag) {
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
    if (SimState.airway.airwayStr === "mask") parts.push("Mask");
    else if (SimState.airway.airwayStr === "lma") parts.push("LMA (seal ≤24)");
    else if (SimState.airway.airwayStr === "tube") parts.push("ETT " + SimState.airway.depthTubeCurrent + "cm");
    else if (SimState.airway.airwayStr === "crico") parts.push("Crico");

    if (SimState.airway.insertedOralFlag) parts.push("oral AW");
    if (SimState.airway.insertedNasalFlag) parts.push("nasal AW");
    if (SimState.airway.adjustedHeadFlag && SimState.airway.airwayStr !== "tube" && SimState.airway.airwayStr !== "lma") parts.push("head tilt");
    if (SimState.airway.doingCricoidFlag) parts.push("cricoid");
    $("pAirwayComment").textContent = parts.length ? ("Active: " + parts.join(" + ")) : "Native AW.";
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
        SimState.airway.airwayStr = "none"; SimState.monitor.connectedFlag = false;
        SimState.vent.breathModeStr = "spontaneous"; SimState.vent.peep = UserSpontCpap;
        SetAirwayCommentFlash("", false);
        SyncAirwayPhysiology();
        SetAirwayButtons();
        RenderVentControls();
        SimState.ui.caseLogStr2 += "Endotracheal tube removed.\n";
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
        uiSelect("selTubeDepth", depthOpts, SimState.airway.depthTubeCurrent, function () {
            SetAirwayCommentFlash("", false);
            SimState.airway.checkedTubeFlag = true;
            SimState.airway.depthTubeCurrent = parseFloat($("selTubeDepth").value);
            if ($("pAirwayComment")) $("pAirwayComment").textContent = "Tube taped at " + SimState.airway.depthTubeCurrent + " cm.";
            SimState.ui.caseLogStr2 += "Tube taped at " + SimState.airway.depthTubeCurrent + " cm\n";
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
                        SimState.ui.caseLogStr2 += "Quick Nerve Stim Check: " + res.detail + "\n";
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
    var a = SimState.airway.airwayStr;
    if (a === "tube" || a === "lma" || a === "crico") {
        SimState.airway.insertedOralFlag = false;
        SimState.airway.insertedNasalFlag = false;
    }
    var upperFree = (a === "none" || a === "mask");

    $("btnCricoid").innerHTML = SimState.airway.doingCricoidFlag ? "Remove Cricoid" : "Cricoid";
    SetBtnEnabled("btnCricoid", a !== "lma");
    $("btnCricoid").classList.toggle("clsModeActive", Boolean(SimState.airway.doingCricoidFlag && a !== "lma"));

    $("btnMask").innerHTML = (a === "mask") ? "Remove Mask" : "Place Mask";
    SetBtnEnabled("btnMask", upperFree);
    $("btnMask").classList.toggle("clsModeActive", a === "mask");

    $("btnAdjustHead").innerHTML = SimState.airway.adjustedHeadFlag ? "Reset Head" : "Head Tilt";
    SetBtnEnabled("btnAdjustHead", upperFree);
    $("btnAdjustHead").classList.toggle("clsModeActive", Boolean(SimState.airway.adjustedHeadFlag && upperFree));

    $("btnInsertOral").innerHTML = SimState.airway.insertedOralFlag ? "Remove Oral" : "Oral AW";
    SetBtnEnabled("btnInsertOral", upperFree);
    $("btnInsertOral").classList.toggle("clsModeActive", Boolean(SimState.airway.insertedOralFlag && upperFree));

    $("btnInsertNasal").innerHTML = SimState.airway.insertedNasalFlag ? "Remove Nasal" : "Nasal AW";
    SetBtnEnabled("btnInsertNasal", upperFree);
    $("btnInsertNasal").classList.toggle("clsModeActive", Boolean(SimState.airway.insertedNasalFlag && upperFree));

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
    if (a === "tube" && $("selTubeDepth")) $("selTubeDepth").value = SimState.airway.depthTubeCurrent;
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
    SimState.airway.doingCricoidFlag = !SimState.airway.doingCricoidFlag;
    SetAirwayCommentFlash("", false);
    SimState.ui.caseLogStr2 += (SimState.airway.doingCricoidFlag ? "Cricoid pressure placed.\n" : "Cricoid pressure removed.\n");
    if (SimState.airway.doingCricoidFlag && typeof RecordAirwayEvent === "function") RecordAirwayEvent("Cricoid");
    SetAirwayButtons();
    RefreshAirwayStatusText();
}

function ClickBtnMask() {
    SetAirwayCommentFlash("", false);
    if (SimState.airway.airwayStr === "none") {
        SimState.airway.airwayStr = "mask"; SimState.monitor.connectedFlag = true; SimState.monitor.connectedThisCaseFlag = true;
        SimState.ui.caseLogStr2 += "Anesthesia mask placed.\n";
        if (typeof RecordAirwayEvent === "function") RecordAirwayEvent("Place Mask");
    } else if (SimState.airway.airwayStr === "mask") {
        SimState.airway.airwayStr = "none"; SimState.monitor.connectedFlag = false;
        SimState.vent.breathModeStr = "spontaneous"; SimState.vent.peep = UserSpontCpap;
        SimState.ui.caseLogStr2 += "Anesthesia mask removed.\n";
        if (typeof RecordAirwayEvent === "function") RecordAirwayEvent("Remove Mask");
    }
    SyncAirwayPhysiology();
    SetAirwayButtons();
    RenderVentControls();
}

function ClickBtnAdjustHead() {
    SimState.airway.adjustedHeadFlag = !SimState.airway.adjustedHeadFlag;
    SetAirwayCommentFlash("", false);
    SimState.ui.caseLogStr2 += (SimState.airway.adjustedHeadFlag ? "Head position adjusted (chin lift / jaw thrust).\n" : "Head position returned to normal.\n");
    if (typeof RecordAirwayEvent === "function") {
        RecordAirwayEvent(SimState.airway.adjustedHeadFlag ? "Head Tilt" : "Head Normal");
    }
    SetAirwayButtons();
    RefreshAirwayStatusText();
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
    SimState.airway.airwayStr = "none";
    SimState.airway.tubeStatusStr = "noTube";
    SimState.airway.depthTubeCurrent = 0;
    SimState.monitor.connectedFlag = false;
    SimState.vent.breathModeStr = "spontaneous";
    SimState.vent.peep = UserSpontCpap;
    if (typeof PrpLaryngospasm === "number") PrpLaryngospasm = 1.0;
    if (typeof SimState !== "undefined" && SimState && SimState.airway) {
        SimState.airway.prevAirwayStr = "none";
        SimState.airway.awakeStimSec = 18;
    }
    if (typeof RecordComplication === "function") RecordComplication("Laryngospasm");
    if (typeof RecordAirwayEvent === "function") RecordAirwayEvent("Laryngospasm");
    if (SimState.case.currentState) {
        SimState.case.currentState.breathSoundsMsg = "High-pitched inspiratory stridor / silent chest..";
        SimState.case.currentState.whatNextMsg = "CRISIS: " + sourceLabel + " triggered complete laryngospasm! Give Propofol or Succinylcholine/Rocuronium + 100% O2.";
        SimState.case.currentState.recordMsg = "Severe laryngospasm & sympathetic surge from unmedicated " + sourceLabel.toLowerCase() + ".";
    }
    if ((SimState.case.currentState.fullStomach || SimState.case.currentCase.fullStomach) && typeof PrpRegurgCooldown === "number" && PrpRegurgCooldown <= 0) {
        PrpRegurgCooldown = 45;
        PrpAspirated = true;
        if (typeof RecordComplication === "function") RecordComplication("Aspiration");
        SimState.case.currentState.sputumAmount = 2;
        SimState.case.currentState.contPip = Math.max(SimState.case.currentState.contPip || 24, 36);
        SimState.case.currentState.sat20 = Math.min(SimState.case.currentState.sat20, 82);
        SimState.case.currentState.sat40 = Math.min(SimState.case.currentState.sat40, 88);
        SimState.case.currentState.sat100 = Math.min(SimState.case.currentState.sat100, 93);
        SimState.ui.caseLogStr2 += "ASPIRATION ALERT: Patient vomited and aspirated during unmedicated airway instrumentation!\n";
    }
    if (typeof RecordHeader === "function") RecordHeader();
    if (SimState.ui.showingWhatNowFlag && $("pWhatNow")) {
        $("pWhatNow").innerHTML = "What Now:<br /><br />" + SimState.case.currentState.whatNextMsg;
    }
    SimState.ui.caseLogStr2 += "CRISIS: " + sourceLabel + " without Lidocaine/anesthesia/NMB triggered complete laryngospasm & sympathetic surge!\n";
    SyncAirwayPhysiology();
}

function ClickBtnOralAirway() {
    if (!SimState.airway.insertedOralFlag) {
        var lidoReady = IsAirwayBluntedByLidocaine();
        if (!lidoReady && typeof SimState.drugs.doa === "number" && SimState.drugs.doa < 0.50 && (typeof SimState.drugs.nmb !== "number" || SimState.drugs.nmb < 0.50)) {
            if (typeof PrpLaryngospasm === "number") PrpLaryngospasm = Math.max(PrpLaryngospasm, 0.90);
            if (typeof SimState !== "undefined" && SimState && SimState.airway) SimState.airway.awakeStimSec = 12;
            if (typeof RecordComplication === "function") RecordComplication("Laryngospasm");
            SimState.ui.caseLogStr2 += "Attempted oral airway insertion while awake/light - patient gagged / laryngospasm!\n";
            if (typeof RecordAirwayEvent === "function") RecordAirwayEvent("Gag/Spasm");
            SyncAirwayPhysiology();
            SetAirwayButtons();
            SetAirwayCommentFlash("<span style='color:#ff4444;font-weight:bold;'>Gagged and coughing.</span>", true);
            return;
        }
        SimState.airway.insertedOralFlag = true;
        SetAirwayCommentFlash("", false);
        SimState.ui.caseLogStr2 += "Oral airway inserted.\n";
        if (typeof RecordAirwayEvent === "function") RecordAirwayEvent("Oral AW");
    } else {
        SimState.airway.insertedOralFlag = false;
        SetAirwayCommentFlash("", false);
        SimState.ui.caseLogStr2 += "Oral airway removed.\n";
        if (typeof RecordAirwayEvent === "function") RecordAirwayEvent("Oral AW Removed");
    }
    SetAirwayButtons();
    RefreshAirwayStatusText();
    if (typeof RenderVentControls === "function") RenderVentControls();
}

function ClickBtnNasalAirway() {
    SimState.airway.insertedNasalFlag = !SimState.airway.insertedNasalFlag;
    SetAirwayCommentFlash("", false);
    SimState.ui.caseLogStr2 += (SimState.airway.insertedNasalFlag ? "Nasal airway inserted.\n" : "Nasal airway removed.\n");
    if (typeof RecordAirwayEvent === "function") {
        RecordAirwayEvent(SimState.airway.insertedNasalFlag ? "Nasal AW" : "Nasal AW Removed");
    }
    SetAirwayButtons();
    RefreshAirwayStatusText();
    if (typeof RenderVentControls === "function") RenderVentControls();
}

function ClickBtnSuction() {
    var amt = SimState.case.currentState.sputumAmount || 0;
    var msg = amt === 0 ? "Suctioned - minimal secretions."
        : (amt === 1 ? "Suctioned - moderate secretions cleared."
        : "Suctioned - copious secretions cleared.");
    SimState.case.currentState.sputumAmount = 0;
    if ((SimState.airway.airwayStr === "none" || SimState.airway.airwayStr === "mask") && !IsAirwayBluntedByLidocaine() && typeof SimState.drugs.doa === "number" && SimState.drugs.doa < 0.45 && (typeof SimState.drugs.nmb !== "number" || SimState.drugs.nmb < 0.5)) {
        if (typeof PrpLaryngospasm === "number") PrpLaryngospasm = Math.max(PrpLaryngospasm, 0.30);
    }
    SetAirwayCommentFlash(msg, true);
    SimState.ui.caseLogStr2 += msg + "\n";
    if (typeof RecordAirwayEvent === "function") RecordAirwayEvent("Suction");
    SimState.airway.suctionedFlag = true;
    RefreshAirwayStatusText();
}

function ClickBtnCrico() {
    OpenAirwaySubView(
        "lary_1",
        "Emergency cricothyroidotomy performed: air aspirated through a 12-gauge catheter inserted through the cricothyroid membrane.",
        [
            uiBtn("btnCricoVent", "Ventilate through Catheter", true, function () {
                SimState.ui.caseLogStr2 += "Cricothyroidotomy successfully performed.\n";
                if (typeof RecordAirwayEvent === "function") RecordAirwayEvent("Crico");
                SimState.airway.airwayStr = "crico"; SimState.monitor.connectedFlag = true; SimState.monitor.connectedThisCaseFlag = true; SimState.vent.breathModeStr = "spontaneous"; SimState.vent.peep = UserSpontCpap;
                SyncAirwayPhysiology();
                CloseAirwaySubView();
            }),
            uiBtn("btnCricoRemove", "Remove Catheter", true, function () {
                SimState.ui.caseLogStr2 += "Cricothyroidotomy removed.\n";
                SimState.airway.airwayStr = "none"; SimState.monitor.connectedFlag = false; SimState.vent.breathModeStr = "spontaneous"; SimState.vent.peep = UserSpontCpap;
                SyncAirwayPhysiology();
                CloseAirwaySubView();
            })
        ]
    );
}

function ClickBtnLma() {
    SimState.vent.breathModeStr = "spontaneous"; SimState.vent.peep = UserSpontCpap; SimState.monitor.connectedFlag = false;
    SyncAirwayPhysiology();
    if (SimState.airway.airwayStr === "none" || SimState.airway.airwayStr === "mask") {
        SimState.airway.triedLmaFlag = true;
        var lidoReady = IsAirwayBluntedByLidocaine();
        var tooLight = (!lidoReady && typeof SimState.drugs.doa === "number" && SimState.drugs.doa < 0.65 && (typeof SimState.drugs.nmb !== "number" || SimState.drugs.nmb < 0.55));
        var ok = !tooLight && Boolean(SimState.case.currentState.lmaSuccessFlag);
        var viewKey = tooLight ? "lary_2" : (ok ? "fo_lma" : "lary_2");
        var lmaMsg = tooLight
            ? "<span style='color:#ff4444;font-weight:bold;'>The patient gags and coughs!</span>"
            : (ok ? "The LMA seats cleanly over the glottic aperture." : "Anatomical obstruction: the LMA cannot establish a seal.");

        if (tooLight) {
            TriggerAwakeAirwayCrisis("Awake LMA insertion");
        } else {
            SimState.airway.airwayStr = ok ? "lma" : "none";
            SimState.ui.caseLogStr2 += ok ? "LMA inserted.\n" : "Unable to insert LMA.\n";
            if (ok && typeof RecordAirwayEvent === "function") RecordAirwayEvent("LMA");
        }

        var btnLmaOk = uiBtn("btnLmaOkay", "OK", true, function () {
            SimState.airway.doingCricoidFlag = false;
            if (SimState.airway.airwayStr === "lma") { SimState.monitor.connectedFlag = true; SimState.monitor.connectedThisCaseFlag = true; }
            SyncAirwayPhysiology();
            CloseAirwaySubView();
            if (tooLight) {
                SetAirwayCommentFlash("<span style='color:#ff4444;font-weight:bold;'>Airway crisis.</span>", true);
            }
        });
        OpenAirwaySubView(viewKey, lmaMsg, [btnLmaOk]);
    } else {
        SimState.ui.caseLogStr2 += "LMA removed.\n";
        SimState.airway.airwayStr = "none";
        SetAirwayCommentFlash("", false);
        SyncAirwayPhysiology();
        SetAirwayButtons();
        RenderVentControls();
    }
}

function ClickBtnFiberoptic() {
    SimState.vent.breathModeStr = "spontaneous"; SimState.monitor.connectedFlag = false; SimState.airway.doingCricoidFlag = false;
    SyncAirwayPhysiology();
    SimState.airway.triedFoFlag = true; SimState.airway.suctionedFlag = true; SimState.airway.checkedTubeFlag = true;

    var lidoReady = IsAirwayBluntedByLidocaine();
    var awakeUnblunted = (!lidoReady && typeof SimState.drugs.doa === "number" && SimState.drugs.doa < 0.35 && (typeof SimState.drugs.nmb !== "number" || SimState.drugs.nmb < 0.45));
    var awakeWithLido = (lidoReady && typeof SimState.drugs.doa === "number" && SimState.drugs.doa < 0.50 && (typeof SimState.drugs.nmb !== "number" || SimState.drugs.nmb < 0.50));
    var hasSecretions = (SimState.case.currentState.sputumAmount || 0) >= 1;
    var foCrisisMsg = "";
    var viewKey = "fo_carina", msg = "Passed the vocal cords; tracheal rings and carina clearly visualized.", canPlace = true, placeLabel = "Place Tube";

    if (SimState.airway.airwayStr === "lma") {
        if (hasSecretions) {
            viewKey = "fo_secretions"; msg = "Secretions obscure the view beyond the LMA. Suction the airway first."; canPlace = false;
        } else {
            viewKey = "fo_lma"; msg = "The glottic opening is clearly visualized beyond the LMA bars.";
        }
    } else if (SimState.airway.airwayStr === "tube" && SimState.airway.tubeStatusStr === "tubeInTrachea") {
        canPlace = false;
        viewKey = !hasSecretions ? "fo_carina" : "fo_secretions";
        msg = !hasSecretions ? "The carina is clearly visualized beyond the tip of the endotracheal tube." : "Thick secretions are obstructing the distal fiberoptic view.";
    } else if (SimState.airway.airwayStr === "tube" && SimState.airway.tubeStatusStr === "tubeInRightMainstem") {
        canPlace = false;
        viewKey = "fo_rightmainstem"; msg = "The ETT has entered the right mainstem bronchus. Pull back 2-3 cm.";
    } else if (SimState.airway.airwayStr === "tube") {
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
        var stillUnblunted = (!IsAirwayBluntedByLidocaine() && typeof SimState.drugs.doa === "number" && SimState.drugs.doa < 0.35 && (typeof SimState.drugs.nmb !== "number" || SimState.drugs.nmb < 0.45));
        if (stillUnblunted) {
            TriggerAwakeAirwayCrisis("Awake fiberoptic intubation");
            foCrisisMsg = "<span style='color:#ff4444;font-weight:bold;'>Cords slammed shut! Complete laryngospasm triggered.</span>";
            if ($("pScopeMsg")) $("pScopeMsg").innerHTML = foCrisisMsg;
            $("btnFoContinue").hide();
            $("btnFoCancel").innerHTML = "OK";
            return;
        }
        SimState.ui.caseLogStr2 += awakeWithLido
            ? "Awake endotracheal tube placed smoothly via fiberoptic (Lidocaine blunted reflexes).\n"
            : "Endotracheal tube placed with fiberoptic visualization.\n";
        if (typeof RecordAirwayEvent === "function") RecordAirwayEvent("ETT");
        SimState.airway.airwayStr = "tube"; SimState.airway.tubeStatusStr = "tubeInTrachea";
        if (typeof SimState !== "undefined" && SimState && SimState.airway) SimState.airway.prevAirwayStr = "tube";
        SimState.airway.depthTubeCurrent = SimState.case.currentCase.depthTubeInitial;
        SimState.monitor.connectedFlag = true; SimState.monitor.connectedThisCaseFlag = true; SimState.vent.breathModeStr = "spontaneous";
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
            if (SimState.airway.airwayStr === "tube" || SimState.airway.airwayStr === "lma") {
                SimState.monitor.connectedFlag = true; SimState.monitor.connectedThisCaseFlag = true;
                SimState.ui.caseLogStr2 += "Fiberoptic visualization performed through " + (SimState.airway.airwayStr === "tube" ? "endotracheal tube.\n" : "LMA.\n");
            } else {
                SimState.monitor.connectedFlag = false; SimState.airway.airwayStr = "none";
                SimState.ui.caseLogStr2 += "Fiberoptic visualization performed.\n";
            }
            SimState.vent.breathModeStr = "spontaneous";
            SyncAirwayPhysiology();
            CloseAirwaySubView();
            if (foCrisisMsg) {
                SetAirwayCommentFlash("<span style='color:#ff4444;font-weight:bold;'>Airway crisis.</span>", true);
            }
        })
    ]);
}

function ClickBtnLaryngoscopy() {
    SimState.monitor.connectedFlag = false;
    SyncAirwayPhysiology();

    var lidoReady = IsAirwayBluntedByLidocaine();
    var awakeUnblunted = (SimState.airway.airwayStr !== "tube" && !lidoReady && typeof SimState.drugs.doa === "number" && SimState.drugs.doa < 0.50 && (typeof SimState.drugs.nmb !== "number" || SimState.drugs.nmb < 0.50));
    var awakeWithLido = (SimState.airway.airwayStr !== "tube" && lidoReady && typeof SimState.drugs.doa === "number" && SimState.drugs.doa < 0.50 && (typeof SimState.drugs.nmb !== "number" || SimState.drugs.nmb < 0.50));
    var laryCrisisMsg = "";

    var viewKey = "lary_1", msg = "Good Grade 1 view of the glottis and vocal cords.", doLabel = "Place Tube", canIntubate = true;
    if (SimState.airway.airwayStr === "tube" && (SimState.airway.tubeStatusStr === "tubeInEsophagus" || SimState.airway.tubeStatusStr === "tubeAboveCords")) {
        viewKey = "lary_4"; msg = "The ETT IS NOT between the vocal cords (posterior/esophageal path)."; doLabel = "Remove Tube";
    } else if (SimState.airway.airwayStr === "tube") {
        viewKey = "lary_3"; msg = "Confirmed: the endotracheal tube IS passing between the vocal cords."; doLabel = "Remove Tube";
    } else {
        SimState.airway.airwayStr = "none"; SimState.vent.breathModeStr = "spontaneous"; SimState.vent.peep = UserSpontCpap;
        if ((SimState.case.currentState.sputumAmount || 0) >= 2) {
            viewKey = "lary_2";
            msg = "Copious secretions obscure the vocal cords. Suction the airway first.";
            canIntubate = false;
        } else if (SimState.airway.doingCricoidFlag) {
            viewKey = "lary_2";
            msg = "Cricoid pressure is distorting the laryngeal view - release cricoid pressure to pass tube.";
            canIntubate = false;
        } else if (awakeUnblunted) {
            viewKey = "lary_2";
            msg = "Gagging, bucking, and vocal cords clamping shut!";
            doLabel = "Force Tube";
            SimState.airway.triedLaryTubeFlag = true;
            if (typeof SimState !== "undefined" && SimState && SimState.airway) {
                SimState.airway.awakeStimSec = Math.max(SimState.airway.awakeStimSec || 0, 8);
            }
        } else if (SimState.case.currentState.laryTubeSuccess === 1) {
            msg = awakeWithLido
                ? "Awake laryngoscopy tolerated (Lidocaine blunting) - Grade 1 view of the larynx."
                : "Grade 1 view of the larynx. Vocal cords widely abducted.";
        } else if (SimState.case.currentState.laryTubeSuccess === -1) {
            viewKey = "lary_2"; msg = "Cormak-Lehane Grade 4 view (only soft palate / posterior arytenoids visible)."; SimState.airway.triedLaryTubeFlag = true;
        } else if (SimState.case.currentState.laryTubeSuccess === -2) {
            msg = "Good view of the vocal cords."; SimState.airway.triedLaryTubeFlag = true;
        } else if (SimState.case.currentState.laryTubeSuccess === 0) {
            viewKey = "lary_2"; msg = "Poor view - the patient is coughing."; SimState.airway.triedLaryTubeFlag = true;
        }
    }

    var btnConf = uiBtn("btnTempConfirm", "Confirm", true, function () {
        SimState.airway.airwayStr = "none"; SimState.monitor.connectedFlag = false;
        SyncAirwayPhysiology();
        SimState.ui.caseLogStr2 += "Endotracheal tube removed.\n";
        CloseAirwaySubView();
    });
    var btnCanc = uiBtn("btnTempCancel", "Cancel", true, function () {
        SimState.airway.triedLaryTubeFlag = true;
        if (SimState.airway.airwayStr === "tube") { SimState.monitor.connectedFlag = true; SimState.monitor.connectedThisCaseFlag = true; }
        SyncAirwayPhysiology();
        CloseAirwaySubView();
    });
    btnConf.hide(); btnCanc.hide();

    var btnLaryDo = uiBtn("btnLaryDo", doLabel, true, function () {
        if (SimState.airway.airwayStr === "tube") {
            SimState.ui.caseLogStr2 += "Laryngoscopy performed around tube.\n";
            SetBtnEnabled("btnLaryDo", false);
            $("btnLaryDone").hide(); $("btnTempConfirm").show(); $("btnTempCancel").show();
        } else {
            SimState.airway.triedLaryTubeFlag = true;
            var stillUnblunted = (!IsAirwayBluntedByLidocaine() && typeof SimState.drugs.doa === "number" && SimState.drugs.doa < 0.50 && (typeof SimState.drugs.nmb !== "number" || SimState.drugs.nmb < 0.50));
            if (stillUnblunted) {
                TriggerAwakeAirwayCrisis("Awake direct laryngoscopy");
                laryCrisisMsg = "<span style='color:#ff4444;font-weight:bold;'>Patient gagged and vocal cords slammed shut!</span>";
                if ($("pScopeMsg")) $("pScopeMsg").innerHTML = laryCrisisMsg;
                $("btnLaryDo").hide();
                $("btnLaryDone").innerHTML = "OK";
                return;
            }
            SimState.airway.airwayStr = "tube";
            SimState.monitor.connectedFlag = true; SimState.monitor.connectedThisCaseFlag = true;
            SimState.ui.caseLogStr2 += awakeWithLido
                ? "Awake endotracheal tube inserted smoothly via direct laryngoscopy (Lidocaine blunted reflexes).\n"
                : "Endotracheal tube inserted via direct laryngoscopy.\n";
            if (typeof RecordAirwayEvent === "function") RecordAirwayEvent("ETT");
            SimState.airway.tubeStatusStr = (SimState.case.currentState.laryTubeSuccess === 1) ? "tubeInTrachea" : "tubeInEsophagus";
            if (typeof SimState !== "undefined" && SimState && SimState.airway) SimState.airway.prevAirwayStr = "tube";
            SimState.vent.breathModeStr = "spontaneous"; SimState.vent.peep = UserSpontCpap;
            SimState.airway.depthTubeCurrent = SimState.case.currentCase.depthTubeInitial;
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
            if (SimState.airway.airwayStr === "tube") { SimState.monitor.connectedFlag = true; SimState.monitor.connectedThisCaseFlag = true; }
            else { SimState.monitor.connectedFlag = false; SimState.airway.airwayStr = "none"; }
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

    var canBag = (SimState.airway.airwayStr !== "none");
    var canVent = (SimState.airway.airwayStr === "lma" || SimState.airway.airwayStr === "tube");
    if (SimState.vent.breathModeStr === "ventilator" && !canVent) {
        SimState.vent.breathModeStr = "spontaneous";
        SimState.vent.peep = UserSpontCpap;
    }
    if (SimState.vent.breathModeStr === "bagControl" && !canBag) {
        SimState.vent.breathModeStr = "spontaneous";
        SimState.vent.peep = UserSpontCpap;
    }

    var txtMode = $("txtBellowsMode");
    if (txtMode) {
        txtMode.textContent = (UserVentPausedSec > 0)
            ? "PAUSED"
            : (SimState.vent.breathModeStr === "ventilator"
                ? ("VENT: " + UserVentSubMode)
                : (SimState.vent.breathModeStr === "bagControl" ? "BAG" : "SPONT"));
    }

    [
        { id: "btnModeSpont", label: "SPONT", mode: "spontaneous" },
        { id: "btnModeBag",   label: "BAG",   mode: "bagControl" },
        { id: "btnModeVent",  label: "VENT",  mode: "ventilator" },
        { id: "btnModePause", label: "PAUSE", mode: "pause" }
    ].forEach(function (item) {
        var disabled = (item.mode === "bagControl" && !canBag) || (item.mode === "ventilator" && !canVent);
        var isActive = (item.mode === "pause") ? (UserVentPausedSec > 0) : (UserVentPausedSec <= 0 && SimState.vent.breathModeStr === item.mode);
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
    } else if (SimState.vent.breathModeStr === "spontaneous") {
        var cpapOpts = [{ v: 0, t: "Off" }, { v: 2.5, t: "2.5" }, { v: 5, t: "5.0" }, { v: 7.5, t: "7.5" }, { v: 10, t: "10.0" }, { v: 12.5, t: "12.5" }];
        addRow("CPAP:", "selSpontCpap", cpapOpts, UserSpontCpap, "cm H2O", function () {
            UserSpontCpap = parseFloat($("selSpontCpap").value);
            SimState.vent.peep = UserSpontCpap;
            if (typeof StepPhysiologyResp === "function") StepPhysiologyResp(0.05);
            SimState.ui.caseLogStr2 += "Spontaneous CPAP set to " + (UserSpontCpap > 0 ? UserSpontCpap + " cm H2O" : "Off") + ".\n";
            RefreshAirwayStatusText();
        });
        var spontNote = "";
        if (SimState.airway.airwayStr === "none" && (SimState.airway.insertedOralFlag || SimState.airway.insertedNasalFlag)) {
            spontNote = "Oral/Nasal AWs maintain upper patency only.";
        } else if (SimState.airway.airwayStr === "mask") {
            spontNote = "";
        } else if (SimState.airway.airwayStr === "crico") {
            spontNote = "12G crico catheter placed.";
        }
        panel.appendChild(uiEl("p", { cls: "breathNote", text: spontNote }));
    } else if (SimState.vent.breathModeStr === "bagControl") {
        addRow("Tidal Volume:", "selTv", tvOpts, SimState.vent.bagTv, "mL", SetBagAndVent);
        addRow("Resp Rate:", "selRr", rrOpts, SimState.vent.bagRr, "BPM", SetBagAndVent);
        var aplOpts = [0, 10, 20, 30, 40, 50, 60, 70].map(function (v) { return { v: v, t: v }; });
        addRow("APL Valve:", "selBagApl", aplOpts, UserBagApl, "cm H2O", function () {
            UserBagApl = parseFloat($("selBagApl").value);
            if (typeof StepPhysiologyResp === "function") StepPhysiologyResp(0.05);
            RefreshAirwayStatusText();
            SimState.ui.caseLogStr2 += "APL valve set to " + UserBagApl + " cm H2O.\n";
        });
        panel.appendChild(uiBtn("btnDeliverBreath", "Deliver Manual Breath", true, function () {
            if (!SimState.case.running || (SimState.case.currentState && SimState.case.currentState.finalState !== 0) || (typeof IsSimPaused === "function" && IsSimPaused())) return;
            UserManualBreathPending = true;
            SimState.ui.caseLogStr2 += "Manual bag breath delivered.\n";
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
                var estDeltaP = Math.max(8, Math.round((SimState.resp.monPip || 16) - UserVentPeep));
                var maxTv = 1000 / peds, minTv = 10 / peds;
                var snapTv = function (rawTv) {
                    var step = (rawTv * peds <= 100) ? (10 / peds) : (20 / peds);
                    return Math.max(minTv, Math.min(maxTv, Math.round(rawTv / step) * step));
                };
                if (prev === "VC-CMV" && sm === "PC-CMV") UserVentPinsp = Math.max(8, Math.min(35, estDeltaP));
                else if (prev === "VC-CMV" && sm === "PSV") UserVentPs = Math.max(4, Math.min(24, Math.round(estDeltaP / 2) * 2));
                else if ((prev === "PC-CMV" || prev === "PSV") && sm === "VC-CMV") { if (SimState.resp.monTv > 20) SimState.vent.ventTv = snapTv(SimState.resp.monTv); }
                else if (prev === "PC-CMV" && sm === "PSV") UserVentPs = Math.max(4, Math.min(24, Math.round(UserVentPinsp / 2) * 2));
                else if (prev === "PSV" && sm === "PC-CMV") UserVentPinsp = Math.max(8, Math.min(35, UserVentPs));

                UserVentSubMode = sm;
                SimState.ui.caseLogStr2 += "Ventilator mode set to " + sm + ".\n";
                RenderVentControls();
            });
            if (UserVentSubMode === sm) sb.className = "clsButtonEnabled clsModeActive";
            subBar.appendChild(sb);
        });

        var ieOpts = [{ v: "1:3", t: "1:3" }, { v: "1:2", t: "1:2" }, { v: "1:1.5", t: "1:1.5" }, { v: "1:1", t: "1:1" }];
        if (UserVentSubMode === "VC-CMV") {
            addRow("Tidal Volume:", "selTv", tvOpts, SimState.vent.ventTv, "mL", SetBagAndVent);
            addRow("Resp Rate:", "selRr", rrOpts, SimState.vent.ventRr, "BPM", SetBagAndVent);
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
                SimState.ui.caseLogStr2 += MakeTimeStr() + "  Pinsp set to " + UserVentPinsp + " cm H2O.\n";
            });
            addRow("Resp Rate:", "selRr", rrOpts, SimState.vent.ventRr, "BPM", SetBagAndVent);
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
                SimState.ui.caseLogStr2 += MakeTimeStr() + "  Pressure Support set to " + UserVentPs + " cm H2O.\n";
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
                SimState.ui.caseLogStr2 += MakeTimeStr() + "  Checked circuit: reconnected loose breathing circuit.\n";
            } else if (fn === "exhaustedAbsorbent") {
                msgs.push("replaced exhausted CO2 absorbent");
                SimState.ui.caseLogStr2 += MakeTimeStr() + "  Checked circuit: replaced exhausted CO2 absorbent.\n";
            } else if (fn === "vaporizerEmpty") {
                clearedVapEmpty = true;
                msgs.push("refilled and reseated vaporizer");
                SimState.ui.caseLogStr2 += MakeTimeStr() + "  Checked circuit: refilled and reseated vaporizer.\n";
            } else if (fn === "sampleLineOccluded") {
                msgs.push("cleared occluded gas sample line");
                SimState.ui.caseLogStr2 += MakeTimeStr() + "  Checked circuit: cleared occluded gas sample line.\n";
            } else if (fn === "waterTrapFull") {
                msgs.push("emptied gas analyzer water trap");
                SimState.ui.caseLogStr2 += MakeTimeStr() + "  Checked circuit: emptied gas analyzer water trap.\n";
            } else if (fn === "o2SupplyLow") {
                msgs.push("verified pipeline O2 supply");
                SimState.ui.caseLogStr2 += MakeTimeStr() + "  Checked circuit: verified pipeline O2 supply.\n";
            } else if (fn) {
                msgs.push("corrected " + fn);
                SimState.ui.caseLogStr2 += MakeTimeStr() + "  Checked circuit: corrected " + fn + ".\n";
            }
        }
        if (clearedVapEmpty && typeof RenderDarkVaporizerCanister === "function") {
            RenderDarkVaporizerCanister(SimState.vent.vaporizerStr, SimState.vent.vaporizerAmount);
        }
        if (msgs.length > 0) {
            $("pCircleStatus").textContent = "FAULT FIXED: " + msgs.join("; ") + ".";
            $("pCircleStatus").show();
        } else {
            $("pCircleStatus").textContent = "";
            $("pCircleStatus").hide();
        }
        SimState.vent.checkedCircuitFlag = true;
        RefreshAirwayStatusText();
    }));
    footer.appendChild(pChk);

    if (typeof RefreshQuickDock === "function") RefreshQuickDock();
    RefreshAirwayStatusText();
}

function SelectBreathingTab(mode) {
    if (mode === "bagControl" && SimState.airway.airwayStr === "none") return;
    if (mode === "ventilator" && SimState.airway.airwayStr !== "lma" && SimState.airway.airwayStr !== "tube") return;
    if (mode === "pause") {
        UserVentPausedSec = (UserVentPausedSec > 0) ? 0 : 30;
        SimState.ui.caseLogStr2 += (UserVentPausedSec > 0 ? "Ventilation & gas flow paused (30s).\n" : "Ventilation resumed.\n");
    } else {
        UserVentPausedSec = 0; SimState.vent.breathModeStr = mode;
        SimState.vent.peep = (mode === "ventilator") ? UserVentPeep : (mode === "spontaneous" ? UserSpontCpap : 0);
        if (typeof StepPhysiologyResp === "function") StepPhysiologyResp(0.05);
        SimState.ui.caseLogStr2 += (mode === "spontaneous" ? "Breathing mode set to Spontaneous.\n"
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
    if (SimState.vent.breathModeStr === "bagControl") {
        if ($("selTv")) SimState.vent.bagTv = parseFloat($("selTv").value);
        if ($("selRr")) SimState.vent.bagRr = parseFloat($("selRr").value);
        if (typeof StepPhysiologyResp === "function") StepPhysiologyResp(0.05);
        if (uiState && uiState.ventLogTimer != null) clearTimeout(uiState.ventLogTimer);
        var bagTimer = setTimeout(function () {
            if (uiState) uiState.ventLogTimer = null;
            VentLogTimer = null;
            SimState.ui.caseLogStr2 += MakeTimeStr() + "  Bag TV: " + SimState.vent.bagTv + " mL, RR: " + SimState.vent.bagRr + " bpm, APL: " + UserBagApl + " cm H2O\n";
        }, 800);
        VentLogTimer = bagTimer;
        if (uiState) uiState.ventLogTimer = bagTimer;
    } else if (SimState.vent.breathModeStr === "ventilator") {
        if ($("selTv")) SimState.vent.ventTv = parseFloat($("selTv").value);
        if ($("selRr")) SimState.vent.ventRr = parseFloat($("selRr").value);
        if ($("selPeep")) { UserVentPeep = parseFloat($("selPeep").value); SimState.vent.peep = UserVentPeep; }
        if (typeof StepPhysiologyResp === "function") StepPhysiologyResp(0.05);
        if (uiState && uiState.ventLogTimer != null) clearTimeout(uiState.ventLogTimer);
        var ventTimer = setTimeout(function () {
            if (uiState) uiState.ventLogTimer = null;
            VentLogTimer = null;
            var settingStr = (UserVentSubMode === "VC-CMV")
                ? ("TV: " + SimState.vent.ventTv + " mL, RR: " + SimState.vent.ventRr)
                : (UserVentSubMode === "PC-CMV"
                    ? ("Pinsp: " + UserVentPinsp + ", RR: " + SimState.vent.ventRr)
                    : ("PS: " + UserVentPs));
            SimState.ui.caseLogStr2 += MakeTimeStr() + "  Vent (" + UserVentSubMode + ") " + settingStr + ", PEEP: " + UserVentPeep + " cm H2O\n";
        }, 800);
        VentLogTimer = ventTimer;
        if (uiState) uiState.ventLogTimer = ventTimer;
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
        el.style.backgroundColor = "var(--border-hdr-btn-muted)";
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
    var savedIdx = parseInt(SimState.drugs.selectedIndex, 10) || 0;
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
                if (typeof SimState !== "undefined" && SimState && SimState.ui) {
                    if (SimState.ui.drugSearchBlurTimer != null) clearTimeout(SimState.ui.drugSearchBlurTimer);
                    SimState.ui.drugSearchBlurTimer = setTimeout(function () {
                        if (SimState && SimState.ui) SimState.ui.drugSearchBlurTimer = null;
                        if ($("divDrugSearchDropdown")) HideDrugSearchDropdown();
                    }, 140);
                } else if ($("divDrugSearchDropdown")) {
                    HideDrugSearchDropdown();
                }
            }
        }
    });
    txtSearch.value = savedSearch;

    var drugOpts = [];
    for (var di = 0; di < DrugInfo.Drugs.length; di++) {
        var ddItem = DrugInfo.Drugs[di];
        if (di === 0 || IsDrugVisibleForAccess(ddItem)) {
            drugOpts.push({ v: di, t: (typeof FormatDrugDisplayName === "function") ? FormatDrugDisplayName(ddItem.nameStr) : ddItem.nameStr });
        }
    }
    if (savedIdx > 0 && (!DrugInfo.Drugs[savedIdx] || !IsDrugVisibleForAccess(DrugInfo.Drugs[savedIdx]))) {
        savedIdx = 0;
        SimState.drugs.selectedIndex = 0;
        prep.preparedBolus = 0;
        prep.preparedInfusion = null;
    }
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

    var isPedsDrugs = IsPedsOrNeoPatient();
    var pedsBtnDrugs = isPedsDrugs
        ? uiBtn("btnPedsDoseDrugs", (SimState && SimState.ui && SimState.ui.pedsDoseOpen) ? "Hide Dose" : "Peds Dose", true, function () {
            TogglePedsDosePanel("pedsDoseSlotDrugs", "btnPedsDoseDrugs");
        }, "peds-dose-btn")
        : null;
    var hdrRightDrugs = uiEl("div", { style: { display: "flex", alignItems: "center", gap: "8px" } });
    if (pedsBtnDrugs) hdrRightDrugs.appendChild(pedsBtnDrugs);
    hdrRightDrugs.appendChild(pConf);

    var drugsTopCard = uiEl("div", { id: "divDrugs1", cls: "ws-card drugs-top-card" }, [
        uiEl("div", { cls: "aw-col-hdr" }, [
            uiEl("span", { cls: "ws-card-title", text: "Medication Orders", style: { marginBottom: "0" } }),
            hdrRightDrugs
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

    var ceOpen = Boolean(SimState && SimState.drugs && SimState.drugs.ceStripOpen);
    var spanInfTitle = uiEl("span", {
        id: "spanInfusionsCardTitle",
        cls: "ws-card-title",
        text: ceOpen ? "PK Ce/Cp" : "Active Infusions",
        style: { marginBottom: "0" }
    });
    var btnToggleCe = uiBtn("btnToggleCeStrip", ceOpen ? "Infusions" : "PK Ce/Cp", true, function () {
        if (!SimState || !SimState.drugs) return;
        SimState.drugs.ceStripOpen = !SimState.drugs.ceStripOpen;
        var openNow = SimState.drugs.ceStripOpen;
        btnToggleCe.textContent = openNow ? "Infusions" : "PK Ce/Cp";
        var hdrEl = $("spanInfusionsCardTitle");
        if (hdrEl) hdrEl.textContent = openNow ? "PK Ce/Cp" : "Active Infusions";
        var scrollerEl = $("drugInfusionsScroller");
        if (scrollerEl) scrollerEl.style.display = openNow ? "none" : "block";
        var panel = $("divCeCpPanel");
        if (panel) panel.style.display = openNow ? "block" : "none";
        if (openNow) RefreshCeCpStrip();
    }, "pk-toggle-btn");
    var infusionsStrip = uiEl("div", { cls: "ws-card infusions-strip" }, [
        uiEl("div", { cls: "infusions-hdr-row" }, [
            spanInfTitle,
            btnToggleCe
        ]),
        uiEl("div", { id: "drugInfusionsScroller", cls: "desktopScroll", style: { display: ceOpen ? "none" : "block" } }),
        uiEl("div", { id: "divCeCpPanel", cls: "pk-ce-panel desktopScroll", style: { display: ceOpen ? "block" : "none" } })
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
        if (!SimState.case.running || (SimState.case.currentState && SimState.case.currentState.finalState !== 0) || (typeof IsSimPaused === "function" && IsSimPaused())) return;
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
            if (fs === IvFluidStr[1]) SimState.fluids.totalLr += ba;
            else if (fs === IvFluidStr[2]) SimState.fluids.totalNs += ba;
            else if (fs === IvFluidStr[3]) SimState.fluids.totalPl += ba;
            else if (fs === IvFluidStr[4]) SimState.fluids.totalAlb += ba;
            else if (fs === IvFluidStr[5]) SimState.fluids.totalPrbc += ba;
            IvAdmin.Iv[i].bolusAmount = 0;
        }
        SimState.fluids.totalFluid = SimState.fluids.totalLr + SimState.fluids.totalNs + SimState.fluids.totalPl + SimState.fluids.totalAlb + SimState.fluids.totalPrbc;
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

    var pedsSlotDrugs = uiEl("div", { id: "pedsDoseSlotDrugs" });
    if (isPedsDrugs && SimState && SimState.ui && SimState.ui.pedsDoseOpen) {
        var pedsCardDrugs = BuildPedsDoseCardElement();
        if (pedsCardDrugs) pedsSlotDrugs.appendChild(pedsCardDrugs);
    }

    root.appendChild(drugsTopCard);
    root.appendChild(pedsSlotDrugs);
    root.appendChild(infusionsStrip);
    root.appendChild(uiEl("div", { cls: "fluids-split" }, [fluidsLeft, fluidsRight]));

    if (IvAdmin.Iv[0].fluidStr === "None") { pR1.hide(); pB1.hide(); pF2.hide(); pR2.hide(); pB2.hide(); btnConfIv.hide(); }
    else if (IvAdmin.Iv[1].fluidStr === "None") { pR2.hide(); pB2.hide(); }
    if (ceOpen) RefreshCeCpStrip();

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
        SimState.drugs.selectedIndex = 0;
        UpdateDrugIsoBadge(0);
    }

    ClickBtnDisplayInfusions();
    RefreshFluidIoTable();
}

function RefreshFluidIoTable() {
    if ($("tdLr")) $("tdLr").textContent = Math.floor(Number(SimState.fluids.totalLr) || 0) + " mL";
    if ($("tdNs")) $("tdNs").textContent = Math.floor(Number(SimState.fluids.totalNs) || 0) + " mL";
    if ($("tdPl")) $("tdPl").textContent = Math.floor(Number(SimState.fluids.totalPl) || 0) + " mL";
    if ($("tdAlb")) $("tdAlb").textContent = Math.floor(Number(SimState.fluids.totalAlb) || 0) + " mL";
    if ($("tdPrbc")) $("tdPrbc").textContent = Math.floor(Number(SimState.fluids.totalPrbc) || 0) + " mL";
    if ($("tdUo")) $("tdUo").textContent = SimState.ui.insertedFoleyFlag ? (Math.floor(Number(SimState.fluids.totalUo) || 0) + " mL") : "No Foley";
    if ($("tdEbl")) $("tdEbl").textContent = Math.floor(Number(SimState.fluids.totalEbl) || 0) + " mL";
}

function ChangeDrugSelection(isRestore, restoredBolus, restoredInfusion) {
    var prep = GetPreparedDrugState();
    var nextIdx = parseInt($("selDrugList").value, 10) || 0;
    SimState.drugs.selectedIndex = nextIdx;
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
    if (!d || bAmt <= 0 || !isFinite(bAmt)) return;
    if (d.nameStr === "SodiumBicarb") {
        var rawLbm = (SimState.case.currentCase && typeof SimState.case.currentCase.leanBodyMass === "number" && isFinite(SimState.case.currentCase.leanBodyMass))
            ? SimState.case.currentCase.leanBodyMass
            : 70;
        var safeLbm = Math.max(2, rawLbm);
        SimState.abg.addedBicarb += (3.33 * bAmt) / safeLbm;
        SimState.gas.transientEtco2 += Math.min(8, 0.12 * bAmt);
        SimState.abg.deltaPot -= Math.min(0.5, 0.008 * bAmt);
    }
}

function ClickBtnConfirmDrugOrder() {
    if (!SimState.case.running || (SimState.case.currentState && SimState.case.currentState.finalState !== 0) || (typeof IsSimPaused === "function" && IsSimPaused())) return;
    var prep = GetPreparedDrugState();
    var bAmt = parseFloat($("selDrugBolus").value) || 0;
    $("selDrugBolus").value = 0;
    var iAmt = ($("divDrugInfusion").style.display !== "none") ? (parseFloat($("selDrugInfusion").value) || 0) : 0;
    var d = DrugInfo.Drugs[SimState.drugs.selectedIndex];
    if (!d || SimState.drugs.selectedIndex <= 0) return;

    var prevInfActive = Boolean(d.adminInfusionFlag || d.adminInfusionRate > 0);
    var isNeuraxial = (d.route === "spinal" || d.route === "epidural");
    if (isNeuraxial) {
        var nxMsg = "";
        var okInf = true;
        var okBol = true;
        if ($("divDrugInfusion").style.display !== "none" && typeof SetNeuraxialInfusion === "function") {
            var infRes = SetNeuraxialInfusion(SimState.drugs.selectedIndex, iAmt);
            okInf = infRes.ok;
            nxMsg = infRes.msg;
        }
        if (bAmt > 0 && typeof DeliverNeuraxialBolus === "function") {
            var bolRes = DeliverNeuraxialBolus(SimState.drugs.selectedIndex, bAmt);
            okBol = bolRes.ok;
            nxMsg = bolRes.msg;
            if (okBol) {
                d.adminBolusAmount = bAmt;
                d.adminBolusLevel += bAmt;
                d.adminBolusFlag = true;
                d.adminBolusTime = SimState.case.timeInSec;
            }
        }
        if (okBol && okInf) {
            RecordMeds(bAmt, ($("divDrugInfusion").style.display !== "none" ? iAmt : 0), prevInfActive);
        }
        prep.preparedBolus = 0;
        prep.preparedInfusion = ($("divDrugInfusion").style.display !== "none") ? d.adminInfusionRate : null;
        $("pDrugConfirmation").textContent = nxMsg || (d.nameStr + " updated.");
        $("pDrugConfirmation").show();
        SetBtnEnabled("btnConfirmDrugOrder", false);
        SetBtnEnabled("btnDrugInfo", true);
        ClickBtnDisplayInfusions();
        RefreshQuickDockTicker();
        return;
    }

    d.adminInfusionRate = iAmt;
    d.adminInfusionFlag = (iAmt > 0);
    RecordMeds(bAmt, iAmt, prevInfActive);

    if (bAmt > 0) {
        d.adminBolusAmount = bAmt;
        d.adminBolusLevel += bAmt;
        d.adminBolusFlag = true;
        d.adminBolusTime = SimState.case.timeInSec;
        PkDeliverBolus(SimState.drugs.selectedIndex, bAmt);
        ApplyDrugBolusImmediateEffects(d, bAmt);
    }

    prep.preparedBolus = 0;
    prep.preparedInfusion = ($("divDrugInfusion").style.display !== "none") ? iAmt : null;

    $("pDrugConfirmation").textContent = ((typeof FormatDrugDisplayName === "function") ? FormatDrugDisplayName(d.nameStr) : d.nameStr) + " administered.";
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
            var infDispName = (typeof FormatDrugDisplayName === "function") ? FormatDrugDisplayName(drug.nameStr) : drug.nameStr;
            var lbl = uiEl("span", {
                cls: "inf-row-lbl",
                title: "Click to select " + infDispName,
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
                uiEl("span", { html: infDispName + " <strong>" + drug.adminInfusionRate + "</strong> " + drug.infusionUnit })
            ]);
            var stopBtn = uiBtn(null, "Stop", true, function () {
                if (!SimState.case.running || (SimState.case.currentState && SimState.case.currentState.finalState !== 0) || (typeof IsSimPaused === "function" && IsSimPaused())) return;
                if ((drug.route === "epidural" || drug.route === "spinal") && typeof SetNeuraxialInfusion === "function") {
                    SetNeuraxialInfusion(drugIdx, 0);
                } else {
                    drug.adminInfusionRate = 0; drug.adminInfusionFlag = false;
                }
                SimState.ui.caseLogStr2 += MakeTimeStr() + "  " + infDispName + " infusion stopped.\n";
                if (SimState.drugs.selectedIndex == drugIdx) {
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
            cls: "inf-empty-msg",
            text: "No infusions running."
        }));
    }
    if (SimState.drugs.selectedIndex > 0) SetBtnEnabled("btnDrugInfo", true);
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

/**
 * Returns whether a medication should be shown in the Drugs dropdown and search results.
 * Spinal drugs appear only with spinal access; epidural drugs appear only with epidural access.
 * @param {object} drug Entry from DrugInfo.Drugs.
 * @return {boolean} True when visible for the current neuraxial access state.
 */
function IsDrugVisibleForAccess(drug) {
    if (!drug) return false;
    if (drug.nameStr === "Epidural Test Dose") return false;
    var route = drug.route || "iv";
    if (route !== "spinal" && route !== "epidural") return true;
    var nx = (typeof SimState !== "undefined" && SimState && SimState.neuraxial) ? SimState.neuraxial : null;
    return Boolean(nx && nx.placed && nx.type === route);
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
        if (!IsDrugVisibleForAccess(drug)) continue;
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
            uiEl("span", { cls: "drug-dd-name", text: (typeof FormatDrugDisplayName === "function") ? FormatDrugDisplayName(it.nm) : it.nm }),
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
        uiEl("pre", { html: SimState.case.currentCase.preopMsg })
    ]);
    body.appendChild(uiEl("div", { id: "divPreopWrapper", cls: "ws-card" }, [scroller]));
}

function RenderChartExamTemp(body) {
    var bs = SimState.case.currentState.breathSoundsMsg;
    var mv = SimState.resp.monTv * SimState.resp.monRr;
    if (SimState.airway.airwayStr === "tube" && SimState.airway.tubeStatusStr === "tubeInEsophagus" && mv > 8.0 * SimState.case.currentCase.leanBodyMass) {
        bs = "The breath sounds are louder over the stomach than the lungs.";
    } else if (SimState.airway.airwayStr === "tube" && SimState.airway.tubeStatusStr === "tubeInRightMainstem" && mv > 8.0 * SimState.case.currentCase.leanBodyMass) {
        bs = "The breath sounds are louder on the right than the left.";
    } else if (SimState.airway.airwayStr === "tube" && SimState.airway.tubeStatusStr === "tubeAboveCords") {
        bs = "There are noisy glottic sounds.";
    } else if (typeof PrpPneumothorax !== "undefined" && PrpPneumothorax) {
        bs = SimState.case.currentState.breathSoundsMsg;
    } else if (typeof PrpLaryngospasm === "number" && PrpLaryngospasm > 0.25 && SimState.airway.airwayStr !== "tube" && SimState.airway.airwayStr !== "crico") {
        bs = "High-pitched inspiratory stridor (laryngospasm!).";
    } else if (SimState.resp.alvTv < 2.0 * SimState.case.currentCase.leanBodyMass || SimState.resp.alvRr < 2) {
        bs = "The breath sounds are absent.";
    } else if (SimState.resp.alvTv < 5.0 * SimState.case.currentCase.leanBodyMass || SimState.resp.alvRr < 6) {
        bs = "The breath sounds are reduced.";
    }

    var examItems = [
        SimState.case.currentState.mentalStatusMsg, SimState.case.currentState.pupilsMsg, SimState.case.currentState.lidReflexMsg,
        bs, SimState.case.currentState.heartSoundsMsg, SimState.case.currentState.pulseMsg, SimState.case.currentState.skinMsg
    ];
    if (typeof SimState !== "undefined" && SimState && SimState.neuraxial && (SimState.neuraxial.placed || SimState.neuraxial.blockLevel >= 1 || SimState.neuraxial.tinnitusActive || SimState.neuraxial.highSpinalActive)) {
        var nxExam = SimState.neuraxial;
        var dermLbl = (typeof GetDermatomeLabel === "function") ? GetDermatomeLabel(nxExam.blockLevel) : "None";
        var densPct = Math.round((nxExam.blockDensity || 0) * 100);
        var nxParts = [];
        if (nxExam.placed) {
            nxParts.push((nxExam.type === "spinal" ? "Spinal" : "Epidural") + " (" + nxExam.site + ")");
        } else {
            nxParts.push("Neuraxial residual block");
        }
        nxParts.push("level " + dermLbl + " (" + densPct + "% dense)");
        if (nxExam.patchy) nxParts.push("patchy");
        if (nxExam.highSpinalActive) nxParts.push("HIGH BLOCK");
        if (nxExam.tinnitusActive) nxParts.push("tinnitus/CNS symptoms");
        if (nxExam.epiduralInfRateMlHr > 0 && nxExam.epiduralInfDrug) {
            nxParts.push("infusion: " + nxExam.epiduralInfDrug + " " + nxExam.epiduralInfRateMlHr);
        }
        examItems.push("Neuraxial: " + nxParts.join(", ") + ".");
    }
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
        { v: "leftUterine", t: "Left Uterine Displacement" },
        { v: "lithotomy", t: "Lithotomy" },
        { v: "prone", t: "Prone" },
        { v: "lateral", t: "Lateral" },
        { v: "beachChair", t: "Beach Chair" }
    ];
    var selPos = uiSelect("selPosition", posMap, SimState.ui.positionStr, function () {
        SimState.ui.positionStr = $("selPosition").value;
        var label = $("selPosition").options[$("selPosition").selectedIndex].text.toLowerCase();
        SimState.ui.caseLogStr2 += MakeTimeStr() + "  Position changed to " + label + ".\n";
    });
    var cardPos = uiEl("div", { id: "divPatient2", cls: "ws-card" }, [
        uiEl("p", { id: "pPosition", cls: "ws-card-title", text: "Patient Position" }),
        selPos
    ]);

    var tempToggle = function (flagName, cbId, onMsg, offMsg, getter, setter) {
        return uiCheck(cbId, flagName, getter(), function () {
            var on = $(cbId).checked;
            setter(on);
            SimState.ui.caseLogStr2 += MakeTimeStr() + "  " + (on ? onMsg : offMsg) + "\n";
        });
    };
    var cardTemp = uiEl("div", { id: "divPatient3", cls: "ws-card" }, [
        uiEl("p", { id: "pTemp", cls: "ws-card-title", text: "Thermoregulation" }),
        tempToggle("Warm IV", "cbWarmIv", "IV fluid warmer placed.", "IV fluid warmer removed.",
            function () { return SimState.ui.doingWarmIvFlag; }, function (v) { SimState.ui.doingWarmIvFlag = v; }),
        tempToggle("Warm Blanket", "cbWarmBlanket", "Warm blanket in place.", "Warm blanket removed.",
            function () { return SimState.ui.doingWarmBlanketFlag; }, function (v) { SimState.ui.doingWarmBlanketFlag = v; }),
        tempToggle("Iced IV", "cbIcedIv", "IV fluid iced.", "Iced IV fluid removed.",
            function () { return SimState.ui.doingIcedIvFlag; }, function (v) { SimState.ui.doingIcedIvFlag = v; }),
        tempToggle("Ice Pack", "cbIcePack", "Ice pack in place.", "Ice pack removed.",
            function () { return SimState.ui.doingIcePackFlag; }, function (v) { SimState.ui.doingIcePackFlag = v; }),
        tempToggle("Iced Lavage", "cbIcedLavage", "Iced lavage started.", "Iced lavage stopped.",
            function () { return SimState.ui.doingIcedLavageFlag; }, function (v) { SimState.ui.doingIcedLavageFlag = v; })
    ]);

    body.appendChild(uiEl("div", { cls: "exam-split" }, [cardPos, cardTemp]));
    var examUi = (typeof SimState !== "undefined" && SimState && SimState.ui) ? SimState.ui : null;
    if (!examUi || examUi.lastExamLogSec < 0 || (SimState.case.timeInSec - examUi.lastExamLogSec) >= 5) {
        if (examUi) examUi.lastExamLogSec = SimState.case.timeInSec;
        SimState.ui.caseLogStr2 += MakeTimeStr() + "  Assessed the patient.\n";
    }
}

/**
 * Returns age-aware reference ranges for point-of-care OR lab values.
 * @return {object} Map of metric key to lo, hi, critLo, critHi, and label strings.
 */
function GetPocRefRanges() {
    var cat = (typeof SimState.case.currentCase !== "undefined" && SimState.case.currentCase && SimState.case.currentCase.patientCategory) ? SimState.case.currentCase.patientCategory : "adult";
    var isNeo = (cat === "neonatal");
    var isPeds = (cat === "pediatric");
    return {
        ph:      { lbl: "pH",      lo: 7.35, hi: 7.45, critLo: 7.20, critHi: 7.60, ref: "7.35-7.45", dec: 2, unit: "" },
        pco2:    { lbl: "PaCO2",   lo: 35,   hi: 45,   critLo: 22,   critHi: 65,   ref: "35-45",     dec: 0, unit: " mmHg" },
        po2:     { lbl: "PaO2",    lo: 80,   hi: 100,  critLo: 55,   critHi: 999,  ref: "80-100",    dec: 0, unit: " mmHg" },
        hco3:    { lbl: "HCO3-",   lo: 22,   hi: 26,   critLo: 15,   critHi: 36,   ref: "22-26",     dec: 1, unit: " mEq/L" },
        be:      { lbl: "BE",      lo: -2,   hi: 2,    critLo: -8,   critHi: 8,    ref: "-2 to +2",  dec: 1, unit: " mEq/L" },
        lactate: { lbl: "Lactate", lo: 0.5,  hi: 2.0,  critLo: -1,   critHi: 4.0,  ref: "0.5-2.0",   dec: 1, unit: " mmol/L" },
        hct:     isNeo
            ? { lbl: "Hct", lo: 42, hi: 60, critLo: 30, critHi: 70, ref: "42-60", dec: 0, unit: "%" }
            : (isPeds
                ? { lbl: "Hct", lo: 33, hi: 43, critLo: 21, critHi: 55, ref: "33-43", dec: 0, unit: "%" }
                : { lbl: "Hct", lo: 36, hi: 50, critLo: 21, critHi: 58, ref: "36-50", dec: 0, unit: "%" }),
        na:      { lbl: "Na+",     lo: 135,  hi: 145,  critLo: 120,  critHi: 160,  ref: "135-145",   dec: 0, unit: " mEq/L" },
        k:       { lbl: "K+",      lo: 3.5,  hi: 5.1,  critLo: 2.8,  critHi: 6.0,  ref: "3.5-5.1",   dec: 1, unit: " mEq/L" },
        ica:     { lbl: "iCa2+",   lo: 1.12, hi: 1.32, critLo: 0.85, critHi: 1.55, ref: "1.12-1.32", dec: 2, unit: " mmol/L" },
        glucose: isNeo
            ? { lbl: "Glucose", lo: 45, hi: 110, critLo: 35, critHi: 220, ref: "45-110", dec: 0, unit: " mg/dL" }
            : { lbl: "Glucose", lo: 70, hi: 140, critLo: 50, critHi: 250, ref: "70-140", dec: 0, unit: " mg/dL" },
        act:     { lbl: "ACT",     lo: 95,   hi: 140,  critLo: 60,   critHi: 500,  ref: "95-140",    dec: 0, unit: " s" }
    };
}

/**
 * Classifies a POC lab value against reference and critical thresholds.
 * @param {number} val Measured numeric value.
 * @param {object} spec Reference range descriptor.
 * @return {{label: string, cls: string}} Flag text and CSS class.
 */
function EvalPocFlag(val, spec) {
    if (!Number.isFinite(val)) return { label: "--", cls: "poc-delta" };
    if (val <= spec.critLo || val >= spec.critHi) return { label: "CRIT", cls: "poc-flag-crit" };
    if (val < spec.lo) return { label: "LO", cls: "poc-flag-lo" };
    if (val > spec.hi) return { label: "HI", cls: "poc-flag-hi" };
    return { label: "OK", cls: "poc-flag-ok" };
}

/**
 * Finds the most recent prior completed lab snapshot containing a given panel.
 * @param {Array<object>} hist Lab snapshot history array.
 * @param {string} panelKey Panel key to match.
 * @return {object|null} Prior snapshot or null.
 */
function FindPriorPocSnap(hist, panelKey) {
    if (!Array.isArray(hist) || hist.length < 2) return null;
    for (var i = hist.length - 2; i >= 0; i--) {
        if (hist[i] && Array.isArray(hist[i].panels) && hist[i].panels.indexOf(panelKey) !== -1) {
            return hist[i];
        }
    }
    return null;
}

/**
 * Refreshes the POC lab pending banner and structured result table inside Chart > Labs.
 */
function RefreshPocLabsUi() {
    var box = $("divLabs2");
    if (!box) return;
    box.innerHTML = "";
    var abg = (typeof SimState !== "undefined" && SimState && SimState.abg) ? SimState.abg : null;
    var pending = (abg && Array.isArray(abg.pendingLabs)) ? abg.pendingLabs : [];
    var hist = (abg && Array.isArray(abg.labHistory)) ? abg.labHistory : [];

    var hdr = uiEl("span", {
        id: "spanLabResults",
        cls: "ws-card-title",
        text: hist.length > 0
            ? ("Point-of-Care Results (Last: " + hist[hist.length - 1].timeStr + ")")
            : "Point-of-Care Lab Results"
    });
    box.appendChild(hdr);

    if (pending.length > 0) {
        var maxRem = 0;
        for (var p = 0; p < pending.length; p++) {
            if (pending[p].remainingSec > maxRem) maxRem = pending[p].remainingSec;
        }
        var secsLeft = Math.max(1, Math.ceil(maxRem));
        box.appendChild(uiEl("div", {
            cls: "poc-pending-bar",
            text: "STAT POC processing: " + secsLeft + "s remaining (" + pending.length + " pending)"
        }));
    }

    if (hist.length === 0) {
        if (pending.length === 0) {
            box.appendChild(uiEl("p", {
                cls: "poc-delta",
                text: "Select one or more panels and order to run a STAT point-of-care analysis."
            }));
        }
        return;
    }

    var latest = hist[hist.length - 1];
    var refs = GetPocRefRanges();
    var panelMap = {
        abg: ["ph", "pco2", "po2", "hco3", "be", "lactate"],
        hct: ["hct"],
        lytes: ["na", "k", "ica"],
        gluc: ["glucose"],
        act: ["act"]
    };

    var tbody = uiEl("tbody");
    var ordered = Array.isArray(latest.panels) ? latest.panels : [];
    for (var pi = 0; pi < ordered.length; pi++) {
        var pk = ordered[pi];
        var keys = panelMap[pk];
        if (!keys) continue;
        var prior = FindPriorPocSnap(hist, pk);
        for (var ki = 0; ki < keys.length; ki++) {
            var k = keys[ki];
            var spec = refs[k];
            var val = Number(latest[k]);
            var flag = EvalPocFlag(val, spec);
            var valStr = Number.isFinite(val) ? (val.toFixed(spec.dec) + spec.unit) : "--";
            var deltaStr = "--";
            if (prior && Number.isFinite(Number(prior[k])) && Number.isFinite(val)) {
                var diff = val - Number(prior[k]);
                var sign = diff > 0 ? "+" : "";
                deltaStr = sign + diff.toFixed(spec.dec);
            }
            tbody.appendChild(uiEl("tr", null, [
                uiEl("td", { text: spec.lbl }),
                uiEl("td", { text: valStr }),
                uiEl("td", { cls: "poc-delta", text: spec.ref }),
                uiEl("td", { cls: flag.cls, text: flag.label }),
                uiEl("td", { cls: "poc-delta", text: deltaStr })
            ]));
        }
    }

    var scrollWrap = uiEl("div", { cls: "desktopScroll", style: { maxHeight: "185px", overflowY: "auto" } }, [
        uiEl("table", { cls: "poc-table" }, [
            uiEl("thead", null, [
                uiEl("tr", null, [
                    uiEl("th", { text: "Test" }),
                    uiEl("th", { text: "Value" }),
                    uiEl("th", { text: "Ref" }),
                    uiEl("th", { text: "Flag" }),
                    uiEl("th", { text: "Delta" })
                ])
            ]),
            tbody
        ])
    ]);
    box.appendChild(scrollWrap);
    if (hist.length >= 2) {
        RenderPocLabSparklines(box, hist, refs);
    }
}

var CachedUiThemeTokens = null;

/**
 * Reads and caches CSS :root color tokens for canvas drawing with zero raw hex values.
 * @return {object} Token color strings mapped by role.
 */
function GetCanvasThemeTokens() {
    if (CachedUiThemeTokens) return CachedUiThemeTokens;
    var cs = (typeof getComputedStyle === "function" && document && document.documentElement)
        ? getComputedStyle(document.documentElement)
        : null;
    function tok(name) {
        return cs ? (cs.getPropertyValue(name).trim() || "currentColor") : "currentColor";
    }
    CachedUiThemeTokens = {
        bg: tok("--bg-recessed"),
        border: tok("--border-card"),
        text: tok("--text-muted"),
        accent: tok("--accent-sky"),
        warn: tok("--status-badge-warn"),
        fail: tok("--status-fail"),
        pass: tok("--status-pass"),
        cp: tok("--text-main"),
        ce: tok("--accent-sky")
    };
    return CachedUiThemeTokens;
}

/**
 * Renders the collapsible PK Cp/Ce concentration readout and 60s mini-curves for active key IV drugs.
 */
function RefreshCeCpStrip() {
    var host = $("divCeCpPanel");
    if (!host || !SimState || !SimState.drugs || !SimState.drugs.pkRing) return;
    host.innerHTML = "";
    var dr = SimState.drugs;
    var agents = ["Propofol", "Sufentanil", "Fentanyl", "Remifentanil", "Rocuronium", "Epinephrine", "Phenylephrine", "Norepinephrine"];
    var colors = GetCanvasThemeTokens();
    var count = dr.pkRingCount || 0;
    var headIdx = dr.pkRingIdx || 0;

    var grid = uiEl("div", { cls: "pk-ce-grid" });
    var shown = 0;
    for (var i = 0; i < agents.length; i++) {
        var name = agents[i];
        var dIdx = (typeof ConvertDrugKeyToIndex === "function") ? ConvertDrugKeyToIndex(name) : -1;
        var d = (dIdx > 0 && DrugInfo && DrugInfo.Drugs) ? DrugInfo.Drugs[dIdx] : null;
        var cpNow = (d && isFinite(d.pkC1)) ? d.pkC1 : 0;
        var ceNow = (d && isFinite(d.pkCe)) ? d.pkCe : 0;
        if (cpNow < 0.005 && ceNow < 0.005 && !(d && d.adminInfusionRate > 0)) continue;
        shown += 1;
        var slot = dr.pkRing[name];
        var cv = document.createElement("canvas");
        cv.width = 58;
        cv.height = 20;
        cv.className = "pk-mini-canvas";
        if (slot && count >= 2 && cv.getContext) {
            var ctx = cv.getContext("2d");
            if (ctx) {
                var maxV = 0.25;
                for (var k = 0; k < count; k++) {
                    var ri = (headIdx - count + k + 60) % 60;
                    if (slot.cp[ri] > maxV) maxV = slot.cp[ri];
                    if (slot.ce[ri] > maxV) maxV = slot.ce[ri];
                }
                ctx.fillStyle = colors.bg;
                ctx.fillRect(0, 0, cv.width, cv.height);
                ctx.strokeStyle = colors.cp;
                ctx.lineWidth = 1;
                ctx.beginPath();
                for (var k1 = 0; k1 < count; k1++) {
                    var ri1 = (headIdx - count + k1 + 60) % 60;
                    var x1 = (k1 / Math.max(1, count - 1)) * (cv.width - 2) + 1;
                    var y1 = (cv.height - 2) - (slot.cp[ri1] / maxV) * (cv.height - 4);
                    if (k1 === 0) ctx.moveTo(x1, y1); else ctx.lineTo(x1, y1);
                }
                ctx.stroke();
                ctx.strokeStyle = colors.ce;
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                for (var k2 = 0; k2 < count; k2++) {
                    var ri2 = (headIdx - count + k2 + 60) % 60;
                    var x2 = (k2 / Math.max(1, count - 1)) * (cv.width - 2) + 1;
                    var y2 = (cv.height - 2) - (slot.ce[ri2] / maxV) * (cv.height - 4);
                    if (k2 === 0) ctx.moveTo(x2, y2); else ctx.lineTo(x2, y2);
                }
                ctx.stroke();
            }
        }
        grid.appendChild(uiEl("div", { cls: "pk-ce-item" }, [
            uiEl("div", { cls: "pk-ce-meta" }, [
                uiEl("span", { cls: "pk-ce-name", text: name }),
                uiEl("span", { cls: "pk-ce-vals", text: "Cp " + cpNow.toFixed(2) + " Ce " + ceNow.toFixed(2) })
            ]),
            cv
        ]));
    }
    if (shown === 0) {
        host.appendChild(uiEl("p", { cls: "inf-empty-msg", text: "No active IV PK curves yet (Cp thin, Ce bold)." }));
        return;
    }
    host.appendChild(grid);
}

/**
 * Renders compact trend sparklines for core POC lab values when at least two draws exist.
 * @param {HTMLElement} box Target labs container.
 * @param {Array<object>} hist Array of completed lab snapshot objects.
 * @param {object} refs Reference range definitions from GetPocRefRanges().
 */
function RenderPocLabSparklines(box, hist, refs) {
    var keys = ["ph", "pco2", "lactate", "hct", "k", "ica", "act"];
    var labels = { ph: "pH", pco2: "PaCO2", lactate: "Lac", hct: "Hct", k: "K+", ica: "iCa2+", act: "ACT" };
    var colors = GetCanvasThemeTokens();
    var row = uiEl("div", { cls: "poc-spark-row" });

    for (var i = 0; i < keys.length; i++) {
        var key = keys[i];
        var spec = refs[key];
        var vals = [];
        for (var j = 0; j < hist.length; j++) {
            var v = Number(hist[j][key]);
            if (Number.isFinite(v)) vals.push(v);
        }
        if (vals.length < 2) continue;
        var minV = vals[0];
        var maxV = vals[0];
        for (var m = 1; m < vals.length; m++) {
            if (vals[m] < minV) minV = vals[m];
            if (vals[m] > maxV) maxV = vals[m];
        }
        if (spec && Number.isFinite(spec.lo) && spec.lo < minV) minV = spec.lo;
        if (spec && Number.isFinite(spec.hi) && spec.hi > maxV) maxV = spec.hi;
        var span = Math.max(0.01, maxV - minV);

        var cv = document.createElement("canvas");
        cv.width = 58;
        cv.height = 18;
        cv.className = "poc-spark-canvas";
        var ctx = cv.getContext ? cv.getContext("2d") : null;
        if (ctx) {
            ctx.fillStyle = colors.bg;
            ctx.fillRect(0, 0, cv.width, cv.height);
            var lastVal = vals[vals.length - 1];
            var flag = EvalPocFlag(lastVal, spec);
            ctx.strokeStyle = flag.cls.indexOf("crit") !== -1 ? colors.fail : (flag.cls.indexOf("warn") !== -1 ? colors.warn : colors.accent);
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            for (var p = 0; p < vals.length; p++) {
                var px = (p / Math.max(1, vals.length - 1)) * (cv.width - 4) + 2;
                var py = (cv.height - 2) - ((vals[p] - minV) / span) * (cv.height - 4);
                if (p === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            }
            ctx.stroke();
        }
        row.appendChild(uiEl("div", { cls: "poc-spark-chip" }, [
            uiEl("span", { cls: "poc-spark-lbl", text: labels[key] + " " + vals[vals.length - 1].toFixed(spec ? spec.dec : 1) }),
            cv
        ]));
    }
    if (row.children && row.children.length > 0) {
        box.appendChild(row);
    }
}

/**
 * Renders Chart > Labs with player-selected POC panels and 4 s simulated turnaround.
 * @param {HTMLElement} body Chart sub-tab container element.
 */
function RenderChartLabs(body) {
    var cbIds = ["cbAbg", "cbHct", "cbLytes", "cbGluc", "cbAct"];
    var onLabCb = function () {
        var any = false;
        for (var i = 0; i < cbIds.length; i++) {
            if ($(cbIds[i]) && $(cbIds[i]).checked) { any = true; break; }
        }
        SetBtnEnabled("btnOrderLabs", any);
    };
    body.appendChild(uiEl("div", { id: "divLabs1", cls: "ws-card" }, [
        uiEl("p", { id: "pLabStudies", cls: "ws-card-title", text: "Point-of-Care OR Labs" }),
        uiCheck("cbAbg", "ABG + Lactate", false, onLabCb),
        uiCheck("cbHct", "Hematocrit", false, onLabCb),
        uiCheck("cbLytes", "Electrolytes + iCa2+", false, onLabCb),
        uiCheck("cbGluc", "Blood Glucose", false, onLabCb),
        uiCheck("cbAct", "ACT (Coag)", false, onLabCb),
        uiBtn("btnOrderLabs", "Order Selected Labs", false, function () {
            if (!SimState.case.running || (SimState.case.currentState && SimState.case.currentState.finalState !== 0)) return;
            var map = [
                { cb: "cbAbg", key: "abg" },
                { cb: "cbHct", key: "hct" },
                { cb: "cbLytes", key: "lytes" },
                { cb: "cbGluc", key: "gluc" },
                { cb: "cbAct", key: "act" }
            ];
            var selected = [];
            for (var i = 0; i < map.length; i++) {
                var el = $(map[i].cb);
                if (el && el.checked) {
                    selected.push(map[i].key);
                    el.checked = false;
                }
            }
            if (selected.length > 0 && typeof QueuePocLabOrder === "function") {
                QueuePocLabOrder(selected);
            }
            SetBtnEnabled("btnOrderLabs", false);
            RefreshPocLabsUi();
        })
    ]));

    body.appendChild(uiEl("div", { id: "divLabs2", cls: "ws-card" }));
    RefreshPocLabsUi();
}

function RenderChartLog(body) {
    SimState.ui.caseLogStr1 = "Anesthesia " + SimState.case.currentCase.title + "\n"
        + "Grade: " + SimState.case.gradeStr + "\n"
        + "Score: " + SimState.case.score + " / " + SimState.case.currentCase.possiblePoints + "\n\n";

    var scroller = uiEl("div", { id: "caseLogScroller", cls: "desktopScroll" }, [
        uiEl("pre", { html: SimState.ui.caseLogStr1 + SimState.ui.caseLogStr2 + (typeof BuildCaseSummaryFooter === "function" ? BuildCaseSummaryFooter() : "") })
    ]);
    body.appendChild(uiEl("div", { id: "divCaseLogWrapper", cls: "ws-card" }, [scroller]));
    scroller.scrollTop = scroller.scrollHeight;

    if ($("divCaseLog2")) {
        $("divCaseLog2").show();
        SetBtnEnabled("btnSaveCaseLog", true);
        $("btnSaveCaseLog").textContent = "Download Log";
        $("btnSaveCaseLog").show();
        if ($("txtSavedCaseLog")) $("txtSavedCaseLog").hide();
        $("btnSaveCaseLog").onclick = function () {
            DownloadCaseLog();
            $("btnSaveCaseLog").textContent = "Downloaded!";
            if (typeof SimState !== "undefined" && SimState && SimState.ui) {
                if (SimState.ui.saveBtnTimer != null) clearTimeout(SimState.ui.saveBtnTimer);
                SimState.ui.saveBtnTimer = setTimeout(function () {
                    if (SimState && SimState.ui) SimState.ui.saveBtnTimer = null;
                    if ($("btnSaveCaseLog")) $("btnSaveCaseLog").textContent = "Download Log";
                }, 2000);
            } else if ($("btnSaveCaseLog")) {
                $("btnSaveCaseLog").textContent = "Download Log";
            }
        };
        if ($("btnPrintRecord")) {
            SetBtnEnabled("btnPrintRecord", true);
            $("btnPrintRecord").show();
            $("btnPrintRecord").onclick = function () {
                if (typeof OpenOverlay === "function") OpenOverlay("print");
            };
        }
    }
}

function RenderChartTrend(body) {
    var wrapper = uiEl("div", { id: "divCaseLogWrapper", cls: "ws-card" });
    var c = uiEl("canvas", { id: "canvasTrendChart", style: { display: "block", borderRadius: "2px" } });
    wrapper.appendChild(c);
    body.appendChild(wrapper);
    if (typeof SimState !== "undefined" && SimState && SimState.ui) {
        if (SimState.ui.trendDrawTimer != null) clearTimeout(SimState.ui.trendDrawTimer);
        SimState.ui.trendDrawTimer = setTimeout(function () {
            if (SimState && SimState.ui) SimState.ui.trendDrawTimer = null;
            if ($("canvasTrendChart") && typeof RenderTrendChart === "function") {
                RenderTrendChart($("canvasTrendChart"));
            }
        }, 0);
    } else if ($("canvasTrendChart") && typeof RenderTrendChart === "function") {
        RenderTrendChart($("canvasTrendChart"));
    }
}

// 7. TAB 4: OR & SETUP (Surgeon + Invasive Monitors + Nerve Stimulator)

function SetSurgeonMode(mode) {
    SimState.case.surgeonModeStr = mode;
    if (typeof SimState !== "undefined" && SimState && SimState.case) {
        SimState.case.surgicalPhase = mode;
    }
    if (typeof UpdateEhrHeader === "function") UpdateEhrHeader();
}

function ShowOrSetupTab() {
    ResetCenterScreen();
    var root = $("divDisplayContent");
    if (!root) return;

    var m = SimState.case.surgeonModeStr;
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
        uiEl("div", { id: "surgeonReqBox", cls: "surgeon-req-box", style: { display: "none" } }),
        uiEl("div", { cls: "or-btn-grid" }, [
            uiBtn("btnPrep", "Start prep", cfg[2], function () {
                SetSurgeonMode("prepping"); SimState.case.surgeonStartTime = SimState.case.timeInSec;
                SimState.ui.caseLogStr2 += MakeTimeStr() + "  Prep started.\n";
                ShowOrSetupTab();
            }),
            uiBtn("btnMakeIncision", "Begin", cfg[3], function () {
                SetSurgeonMode("makingIncision"); SimState.case.makeIncisionFlag = true; SimState.case.surgeonStartTime = SimState.case.timeInSec;
                SimState.ui.caseLogStr2 += MakeTimeStr() + "  Procedure started.\n";
                ShowOrSetupTab();
            }),
            uiBtn("btnStopNow", "Stop!", cfg[4], ClickBtnStopNow),
            uiBtn("btnResumeSurgery", "Resume", cfg[5], function () {
                SetSurgeonMode("operating"); SimState.case.surgeonStartTime += (SimState.case.timeInSec - SimState.case.surgeonStopTime);
                SimState.ui.caseLogStr2 += MakeTimeStr() + "  Surgery resumed.\n";
                ShowOrSetupTab();
            }),
            uiBtn("btnCompleteCaseNow", "End Case + Debrief", m === "done", function () {
                if (typeof CompleteCareerCaseNow === "function") CompleteCareerCaseNow();
                else if (typeof ShowDebriefOverlay === "function") ShowDebriefOverlay();
            }, m === "done" ? "clsModeActive" : "")
        ])
    ]);

    var maneuversCard = uiEl("div", { id: "divSurgeon2", cls: "ws-card" }, [
        uiEl("p", { id: "pSurgicalManeuvers", cls: "ws-card-title", text: "Surgical Maneuvers" }),
        uiBtn("btnFloodField", "Flood Field", cfg[6], function () {
            SimState.ui.caseLogStr2 += MakeTimeStr() + "  Surgeon flooded the field.\n";
            SimState.ui.floodedFieldFlag = true;
            var active = (SimState.case.surgeonModeStr === "operating" || SimState.case.surgeonModeStr === "makingIncision");
            if (active) ClickBtnStopNow();
            if ($("surgeonMsg3")) $("surgeonMsg3").innerHTML = active ? "Surgical field flooded. Resume?" : "Surgical field flooded.";
        }),
        uiBtn("btnInsertChestTube", "Insert Chest Tube", !SimState.airway.insertedChestTubeFlag, function () {
            SimState.ui.caseLogStr2 += MakeTimeStr() + "  Chest tube inserted.\n";
            SimState.airway.insertedChestTubeFlag = true;
            var active = (SimState.case.surgeonModeStr === "operating" || SimState.case.surgeonModeStr === "makingIncision");
            if (active) ClickBtnStopNow();
            if ($("surgeonMsg3")) $("surgeonMsg3").innerHTML = active ? "Chest tube inserted. Resume?" : "Chest tube inserted.";
        }),
        uiEl("p", { id: "surgeonMsg3", style: { color: "#fde68a" } })
    ]);

    var alarmCard = uiEl("div", { id: "divAlarmSetup", cls: "ws-card" }, [
        uiEl("p", { cls: "ws-card-title", text: "Alarms + Sensors" }),
        uiEl("div", { cls: "mon-btn-list" }, [
            uiBtn("btnAlarmLimits", "Alarm Limits...", true, function () {
                OpenOverlay("alarms");
            }),
            uiBtn("btnCheckSensors", "Check Leads + Sensors", true, function () {
                var sensorFaults = [
                    ["ecgLeadsOff", "ECG leads"],
                    ["spo2SensorOff", "SpO2 sensor"],
                    ["tempProbeUnplugged", "Temp probe"],
                    ["sampleLineOccluded", "Gas sample line"],
                    ["waterTrapFull", "Water trap"]
                ];
                var clearedNames = [];
                for (var si = 0; si < sensorFaults.length; si++) {
                    var sfKey = sensorFaults[si][0];
                    var sfLabel = sensorFaults[si][1];
                    if (typeof HasCircuitFault === "function" && HasCircuitFault(sfKey)) {
                        if (typeof ClearCircuitFault === "function") ClearCircuitFault(sfKey);
                        clearedNames.push(sfLabel);
                    }
                }
                var tickerMsg = (clearedNames.length > 0)
                    ? ("Reconnected: " + clearedNames.join(", ") + ".")
                    : "All leads + sensors OK.";
                if (clearedNames.length > 0) {
                    SimState.ui.caseLogStr2 += MakeTimeStr() + "  Reconnected monitor sensors/lines (" + clearedNames.join(", ") + ").\n";
                } else {
                    SimState.ui.caseLogStr2 += MakeTimeStr() + "  Checked monitor leads and gas sample line (OK).\n";
                }
                if (typeof RecordEvent === "function") RecordEvent(tickerMsg, "event");
                if (typeof RefreshQuickDockTicker === "function") RefreshQuickDockTicker();
                if (typeof UpdateNumberDisplay === "function") UpdateNumberDisplay();
                if (typeof UpdateAlarms === "function") UpdateAlarms(true);
            })
        ])
    ]);

    var topRightCol = uiEl("div", { cls: "or-top-right" }, [maneuversCard, alarmCard]);

    var catCard = uiEl("div", { id: "divMonitors1", cls: "ws-card" }, [
        uiEl("p", { id: "pCatheters", cls: "ws-card-title", text: "Invasive Lines" }),
        uiEl("div", { cls: "mon-btn-list" }, [
            uiBtn("btnInsertArtLine", "Insert Art-Line", !SimState.monitor.insertedArtLineFlag, function () {
                SimState.monitor.insertedArtLineFlag = true; SimState.monitor.displayStr = "abp"; SetMonitorButtons();
                SimState.ui.caseLogStr2 += MakeTimeStr() + "  Arterial line inserted.\n";
            }),
            uiBtn("btnInsertCvp", "Insert CVP", !SimState.monitor.insertedCvpFlag, function () {
                SimState.monitor.insertedCvpFlag = true; SimState.monitor.displayStr = "cvp"; SetMonitorButtons();
                SimState.ui.caseLogStr2 += MakeTimeStr() + "  Central venous line inserted.\n";
            }),
            uiBtn("btnInsertPaCath", "Insert PA Cath", !SimState.monitor.insertedPaCathFlag, function () {
                SimState.monitor.insertedCvpFlag = true; SimState.monitor.insertedPaCathFlag = true; SimState.monitor.displayStr = "pap"; SetMonitorButtons();
                SimState.ui.caseLogStr2 += MakeTimeStr() + "  Pulmonary artery catheter inserted.\n";
            }),
            uiBtn("btnInsertFoley", "Insert Foley", !SimState.ui.insertedFoleyFlag, function () {
                SimState.ui.insertedFoleyFlag = true; SetMonitorButtons();
                SimState.ui.caseLogStr2 += MakeTimeStr() + "  Foley catheter inserted (initial output: " + Math.floor(Number(SimState.fluids.totalUo) || 0) + " mL).\n";
            })
        ])
    ]);

    var p1Card = uiEl("div", { id: "divMonitors2", cls: "ws-card" }, [
        uiEl("p", { id: "pMonDisplay", cls: "ws-card-title", text: "P1 Channel" }),
        uiEl("div", { cls: "mon-btn-list" }, [
            uiBtn("btnMeasureNbp", "Measure NBP", true, function () {
                SimState.monitor.displayStr = "nbp"; SetMonitorButtons();
                $("txtM").innerHTML = ""; SimState.monitor.nbpTimer = SimState.monitor.nbpInterval * 60 - 1; SimState.monitor.nbpModeStr = "inflating"; SimState.monitor.nbpM = 0;
            }),
            uiBtn("btnDisplayAbp", "Display ABP", false, function () { SimState.monitor.displayStr = "abp"; SetMonitorButtons(); }),
            uiBtn("btnDisplayCvp", "Display CVP", false, function () { SimState.monitor.displayStr = "cvp"; SetMonitorButtons(); }),
            uiBtn("btnDisplayPap", "Display PAP", false, function () { SimState.monitor.displayStr = "pap"; SetMonitorButtons(); }),
            uiBtn("btnDisplayPawp", "Display PAWP", false, function () {
                SimState.monitor.displayStr = "pawp"; SetMonitorButtons();
                SimState.ui.caseLogStr2 += MakeTimeStr() + "  PAWP: " + SimState.hemo.papW.toFixed(0) + " mmHg\n";
            }),
            uiBtn("btnMeasureCo", "Cardiac Output", false, function () {
                SimState.monitor.displayStr = "co"; SimState.monitor.coCurrentPoint = -1; SimState.monitor.p1Y2 = P1Baseline + 20; SetMonitorButtons();
                SimState.ui.caseLogStr2 += MakeTimeStr() + "  Cardiac output: " + SimState.hemo.co.toFixed(1) + " L/min\n";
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
            uiEl("canvas", { id: "canvasEeg", width: 152, height: 42 })
        ])
        : uiBtn("btnPlaceEeg", "Place EEG", true, function () {
            if (typeof SimState !== "undefined" && SimState && SimState.neuro) {
                SimState.neuro.electrodesPlaced = true;
                SimState.neuro.eegWaveSamples = [];
            }
            SimState.ui.caseLogStr2 += MakeTimeStr() + "  Frontal EEG electrodes applied.\n";
            if (typeof RecordEvent === "function") RecordEvent("EEG Sensor", "event");
            ShowOrSetupTab();
        });

    var nerveCard = uiEl("div", { id: "divMonitors3", cls: "ws-card" }, [
        uiEl("p", { id: "pNerveStim", cls: "ws-card-title", text: "Nerve + EEG" }),
        uiEl("div", { cls: "nerve-btn-row" }, [
            uiBtn("btnToF", "Train of Four", true, DisplayToF),
            uiBtn("btnTetanus", "Tetanus", true, DisplayTetanus)
        ]),
        uiEl("p", { id: "pNerveStimResults", text: "Select TOF or Tetanus." }),
        eegSection
    ]);

    var nxState = (typeof SimState !== "undefined" && SimState && SimState.neuraxial) ? SimState.neuraxial : { placed: false, site: "lumbar" };
    var regBody = [];
    if (!nxState.placed) {
        var siteSel = uiSelect("selRegSite", [
            { v: "lumbar", t: "Lumbar" },
            { v: "thoracic", t: "Thoracic" }
        ], nxState.site || "lumbar", function () {
            var chosenSite = $("selRegSite").value;
            if (typeof SimState !== "undefined" && SimState && SimState.neuraxial) {
                SimState.neuraxial.site = chosenSite;
            }
            var spBtn = $("btnPlaceSpinal");
            if (spBtn) spBtn.disabled = (chosenSite === "thoracic");
        });
        var btnSpinal = uiBtn("btnPlaceSpinal", "Place Spinal", (nxState.site || "lumbar") !== "thoracic", function () {
            if (!SimState.case.running || (SimState.case.currentState && SimState.case.currentState.finalState !== 0) || (typeof IsSimPaused === "function" && IsSimPaused())) return;
            var res = (typeof PlaceNeuraxialBlock === "function")
                ? PlaceNeuraxialBlock("spinal", ($("selRegSite") ? $("selRegSite").value : "lumbar"), SimState.case.currentCase && SimState.case.currentCase.ctx)
                : { ok: false, msg: "Unavailable." };
            if (res.ok) {
                SimState.ui.caseLogStr2 += MakeTimeStr() + "  " + res.msg + "\n";
                if (typeof RecordEvent === "function") RecordEvent("Spinal placed", "event");
            }
            ShowOrSetupTab();
        });
        var btnEpidural = uiBtn("btnPlaceEpidural", "Place Epidural", true, function () {
            if (!SimState.case.running || (SimState.case.currentState && SimState.case.currentState.finalState !== 0) || (typeof IsSimPaused === "function" && IsSimPaused())) return;
            var res = (typeof PlaceNeuraxialBlock === "function")
                ? PlaceNeuraxialBlock("epidural", ($("selRegSite") ? $("selRegSite").value : "lumbar"), SimState.case.currentCase && SimState.case.currentCase.ctx)
                : { ok: false, msg: "Unavailable." };
            if (res.ok) {
                SimState.ui.caseLogStr2 += MakeTimeStr() + "  " + res.msg + "\n";
                if (typeof RecordEvent === "function") RecordEvent("Epidural placed", "event");
            }
            ShowOrSetupTab();
        });
        regBody.push(siteSel);
        regBody.push(uiEl("div", { cls: "mon-btn-list" }, [btnSpinal, btnEpidural]));
        regBody.push(uiEl("p", { cls: "reg-hint", text: "Dose in Drugs tab" }));
    } else {
        var regDerm = (typeof GetDermatomeLabel === "function") ? GetDermatomeLabel(nxState.blockLevel) : "None";
        var regDens = Math.round((nxState.blockDensity || 0) * 100);
        var regTitle = (nxState.type === "spinal" ? "Spinal" : "Epidural") + " (" + nxState.site + ")";
        var regTestLbl = (nxState.type === "epidural")
            ? (nxState.testDoseDone ? "Test: given" : "Test: pending")
            : "Single-shot IT";
        var regInfLbl = (nxState.epiduralInfRateMlHr > 0 && nxState.epiduralInfDrug)
            ? (nxState.epiduralInfDrug + " @ " + nxState.epiduralInfRateMlHr)
            : "Dose via Drugs tab";
        regBody.push(uiEl("p", { cls: "reg-status-main", text: regTitle }));
        regBody.push(uiEl("p", { cls: "reg-status-meta", text: "Level: " + regDerm + " (" + regDens + "%)" }));
        regBody.push(uiEl("p", { cls: "reg-status-meta", text: regTestLbl }));
        regBody.push(uiEl("p", { cls: "reg-hint", text: regInfLbl }));
        if (nxState.type === "epidural") {
            var testBtnLbl = nxState.testDoseDone ? "Repeat Test Dose" : "Test Dose (3 mL)";
            regBody.push(uiBtn("btnRegTestDose", testBtnLbl, true, function () {
                if (!SimState.case.running || (SimState.case.currentState && SimState.case.currentState.finalState !== 0) || (typeof IsSimPaused === "function" && IsSimPaused())) return;
                var tdIdx = -1;
                try { tdIdx = ConvertDrugKeyToIndex("Epidural Test Dose"); } catch (e) { tdIdx = -1; }
                if (tdIdx <= 0 || typeof DeliverNeuraxialBolus !== "function") return;
                var tdAmt = Math.max(0.5, Math.round((3 / Math.max(1, GetPedsScale())) * 10) / 10);
                var tdRes = DeliverNeuraxialBolus(tdIdx, tdAmt);
                if (tdRes.ok) {
                    var tdDrug = DrugInfo.Drugs[tdIdx];
                    var prevIdx = SimState.drugs.selectedIndex;
                    SimState.drugs.selectedIndex = tdIdx;
                    RecordMeds(tdAmt, 0);
                    SimState.drugs.selectedIndex = prevIdx;
                    tdDrug.adminBolusAmount = tdAmt;
                    tdDrug.adminBolusLevel += tdAmt;
                    tdDrug.adminBolusFlag = true;
                    tdDrug.adminBolusTime = SimState.case.timeInSec;
                    if (typeof RecordEvent === "function") RecordEvent("Epidural test dose", "event");
                    if (typeof StepPhysiologyDrugs === "function") StepPhysiologyDrugs(0.05);
                    if (typeof UpdateNumberDisplay === "function") UpdateNumberDisplay();
                    RefreshQuickDockTicker();
                }
                ShowOrSetupTab();
            }));
        }
        regBody.push(uiBtn("btnRemoveReg", "Remove", true, function () {
            if (!SimState.case.running || (SimState.case.currentState && SimState.case.currentState.finalState !== 0) || (typeof IsSimPaused === "function" && IsSimPaused())) return;
            var prevType = nxState.type || "neuraxial";
            if (typeof RemoveNeuraxialBlock === "function") RemoveNeuraxialBlock();
            var curD = (SimState.drugs.selectedIndex > 0 && DrugInfo.Drugs[SimState.drugs.selectedIndex]) ? DrugInfo.Drugs[SimState.drugs.selectedIndex] : null;
            if (curD && (curD.route === "spinal" || curD.route === "epidural")) {
                SimState.drugs.selectedIndex = 0;
                var prepClr = GetPreparedDrugState();
                prepClr.preparedBolus = 0;
                prepClr.preparedInfusion = null;
            }
            SimState.ui.caseLogStr2 += MakeTimeStr() + "  Removed " + prevType + " access.\n";
            if (typeof RecordEvent === "function") RecordEvent("Neuraxial removed", "event");
            ShowOrSetupTab();
        }));
    }
    var regCard = uiEl("div", { id: "divMonitorsReg", cls: "ws-card" }, [
        uiEl("p", { cls: "ws-card-title", text: "Regional" })
    ].concat(regBody));

    root.appendChild(uiEl("div", { cls: "or-top-split" }, [surgCard, topRightCol]));
    root.appendChild(uiEl("div", { cls: "or-bottom-split" }, [catCard, regCard, p1Card, nerveCard]));

    SetMonitorButtons();
    UpdateSurgeonReqUi();
    if (eegPlaced && typeof RenderEegCanvas === "function") RenderEegCanvas();
}

/**
 * Updates the live surgeon request status box inside OR and Setup > Surgeon Status.
 */
function UpdateSurgeonReqUi() {
    var box = $("surgeonReqBox");
    if (!box) return;
    var req = (typeof SimState !== "undefined" && SimState && SimState.case) ? SimState.case.surgeonReq : null;
    if (!req) {
        box.style.display = "none";
        box.innerHTML = "";
        box.className = "surgeon-req-box";
        return;
    }
    var stateCls = "is-warn";
    if (req.status === "resolved") stateCls = "is-ok";
    else if (req.attempt >= 3) stateCls = "is-urgent";

    var rightMeta = (req.status === "resolved")
        ? "ok"
        : ((req.attempt || 1) + "/3");

    box.className = "surgeon-req-box " + stateCls;
    box.innerHTML = "";
    box.appendChild(uiEl("div", { cls: "surgeon-req-meta" }, [
        uiEl("span", { text: req.label || "Surgeon Request" }),
        uiEl("span", { text: rightMeta })
    ]));
    box.appendChild(uiEl("div", { text: req.message || "" }));
    box.style.display = "block";
}

function ClickBtnStopNow() {
    SetSurgeonMode("stopped"); SimState.case.surgeonStopTime = SimState.case.timeInSec;
    SimState.ui.caseLogStr2 += MakeTimeStr() + "  Surgery paused.\n";
    ShowOrSetupTab();
}

function SetMonitorButtons() {
    SetBtnEnabled("btnInsertArtLine", !SimState.monitor.insertedArtLineFlag);
    SetBtnEnabled("btnDisplayAbp", SimState.monitor.insertedArtLineFlag && SimState.monitor.displayStr !== "abp");
    SetBtnEnabled("btnInsertCvp", !SimState.monitor.insertedCvpFlag);
    SetBtnEnabled("btnDisplayCvp", SimState.monitor.insertedCvpFlag && SimState.monitor.displayStr !== "cvp");
    SetBtnEnabled("btnInsertPaCath", !SimState.monitor.insertedPaCathFlag);
    SetBtnEnabled("btnDisplayPap", SimState.monitor.insertedPaCathFlag && SimState.monitor.displayStr !== "pap");
    SetBtnEnabled("btnDisplayPawp", SimState.monitor.insertedPaCathFlag && SimState.monitor.displayStr !== "pawp");
    SetBtnEnabled("btnMeasureCo", SimState.monitor.insertedPaCathFlag);
    SetBtnEnabled("btnInsertFoley", !SimState.ui.insertedFoleyFlag);
}

function IsDepolarizingBlock() {
    try {
        var iSucc = ConvertDrugKeyToIndex("Succinylcholine");
        var d = DrugInfo.Drugs[iSucc];
        var succLvl = Math.max(d.pkCe || 0, d.adminBolusLevel * d.effectMagnitude / (d.bolusE100 * SimState.case.currentCase.leanBodyMass));
        return (SimState.drugs.nmb > 0 && (succLvl / SimState.drugs.nmb) > 0.45);
    } catch (e) { return false; }
}

/**
 * Computes quantitative Train-of-Four twitch count and T4/T1 ratio percentage.
 * Models fade for non-depolarizing block and uniform twitch depression for depolarizing block.
 * @param {number} nmb Normalized neuromuscular blockade (0 to 1).
 * @param {boolean} depol True when depolarizing block (succinylcholine) predominates.
 * @return {object} Object with count (0-4), ratioPct (0-100), and depol flag.
 */
function ComputeQuantTof(nmb, depol) {
    const n = Math.max(0, Math.min(1, Number.isFinite(nmb) ? nmb : 0));
    const isDepol = Boolean(depol);
    if (isDepol) {
        const count = (n >= 0.80) ? 0 : 4;
        const ratioPct = (count === 0) ? 0 : Math.max(92, Math.min(100, Math.round(100 - n * 6)));
        return { count: count, ratioPct: ratioPct, depol: true };
    }
    const count = (n >= 0.80) ? 0 : (n >= 0.70 ? 1 : (n >= 0.60 ? 2 : (n >= 0.50 ? 3 : 4)));
    const ratioPct = (count < 4) ? 0 : Math.max(0, Math.min(100, Math.round(100 * (1 - Math.pow(n / 0.50, 1.8)))));
    return { count: count, ratioPct: ratioPct, depol: false };
}

/**
 * Displays Train-of-Four count, quantitative ratio, and individual twitch grades.
 * @return {void}
 */
function DisplayToF() {
    var depol = IsDepolarizingBlock();
    var q = ComputeQuantTof(SimState.drugs.nmb, depol);
    var grade = function (v, t1, t2, t3) { return v < t1 ? "Strong" : (v < t2 ? "Mod" : (v < t3 ? "Weak" : "Abs")); };
    var t1 = grade(SimState.drugs.nmb, 0.4, 0.6, 0.8);
    var t2 = depol ? t1 : grade(SimState.drugs.nmb, 0.3, 0.5, 0.7);
    var t3 = depol ? t1 : grade(SimState.drugs.nmb, 0.2, 0.4, 0.6);
    var t4 = depol ? t1 : grade(SimState.drugs.nmb, 0.1, 0.3, 0.5);
    var summary = "TOF " + q.count + "/4 (" + q.ratioPct + "%" + (depol ? " depol" : (q.count < 4 && q.count > 0 ? " fade" : "")) + ")";
    if ($("pNerveStimResults")) {
        $("pNerveStimResults").innerHTML =
            "<span class='tof-summary'>" + summary + "</span>" +
            "<span>T1: " + t1 + "</span><span>T2: " + t2 + "</span>" +
            "<span>T3: " + t3 + "</span><span>T4: " + t4 + "</span>";
    }
    SimState.ui.caseLogStr2 += MakeTimeStr() + "  Train of Four: " + summary + " | " + t1 + ", " + t2 + ", " + t3 + ", " + t4 + "\n";
}

function DisplayTetanus() {
    var depol = IsDepolarizingBlock();
    var suffix = depol ? "." : " with fade.";
    var res = SimState.drugs.nmb < 0.2 ? "Strong response without fade."
        : (SimState.drugs.nmb < 0.4 ? ("Moderate response" + suffix)
        : (SimState.drugs.nmb < 0.8 ? ("Weak response" + suffix) : "No response."));
    if ($("pNerveStimResults")) $("pNerveStimResults").innerHTML = res;
    SimState.ui.caseLogStr2 += MakeTimeStr() + "  Tetanus: " + res + "\n";
}

// 8. NON-DESTRUCTIVE OVERLAYS (CRISIS, HELP, DRUG INFO, LOGBOOK, DEBRIEF)

function RenderResusOverlay(layer) {
    var isPedsResus = IsPedsOrNeoPatient();
    var resusHdr = BuildOverlayHeader("CRISIS - Resuscitation + Defibrillator");
    if (isPedsResus) {
        var pedsBtnResus = uiBtn("btnPedsDoseResus", (SimState && SimState.ui && SimState.ui.pedsDoseOpen) ? "Hide Dose" : "Peds Dose", true, function () {
            TogglePedsDosePanel("pedsDoseSlotResus", "btnPedsDoseResus");
        }, "peds-dose-btn");
        var closeBtn = resusHdr.querySelector ? resusHdr.querySelector(".overlay-close-btn") : null;
        if (closeBtn) {
            var btnGroup = uiEl("div", { style: { display: "flex", alignItems: "center", gap: "6px" } }, [pedsBtnResus, closeBtn]);
            resusHdr.appendChild(btnGroup);
        } else {
            resusHdr.appendChild(pedsBtnResus);
        }
    }
    layer.appendChild(resusHdr);
    var pedsSlotResus = uiEl("div", { id: "pedsDoseSlotResus" });
    if (isPedsResus && SimState && SimState.ui && SimState.ui.pedsDoseOpen) {
        var pedsCardResus = BuildPedsDoseCardElement();
        if (pedsCardResus) pedsSlotResus.appendChild(pedsCardResus);
    }
    layer.appendChild(pedsSlotResus);
    var hemo = (typeof SimState !== "undefined" && SimState) ? SimState.hemo : null;
    var rhythm = SimState.case.currentState ? (SimState.case.currentState.rhythm || "Sinus1") : "Sinus1";
    var isDead = Boolean(hemo && hemo.dead);
    var isPea = Boolean(hemo && hemo.peaActive && !isDead);
    var isPulselessVt = Boolean(hemo && hemo.pulselessVtach && rhythm === "Vtach3" && !isDead);
    var isArrest = (isDead || isPea || isPulselessVt || rhythm === "Asystole1" || rhythm === "Vfib2" || SimState.hemo.hr < 11);

    if (isArrest) {
        var alertTitle = isDead
            ? ("PATIENT EXPIRED: " + (hemo.deathReason || "Irreversible hypoxic-ischemic arrest"))
            : (isPea
                ? "CODE BLUE: Pulseless Electrical Activity (PEA)"
                : (isPulselessVt
                    ? "CODE BLUE: Pulseless Ventricular Tachycardia"
                    : (rhythm === "Vfib2"
                        ? "CODE BLUE: Ventricular Fibrillation"
                        : "CODE BLUE: Asystole")));
        var alertSub = isDead
            ? "Resuscitation unsuccessful."
            : (SimState.hemo.doingCprFlag
                ? "CPR in progress."
                : "No spontaneous circulation.");
        layer.appendChild(uiEl("div", { cls: "debrief-banner debrief-fail", style: { flexDirection: "column", alignItems: "flex-start", gap: "4px" } }, [
            uiEl("strong", { text: alertTitle }),
            uiEl("span", { text: alertSub, style: { fontSize: "12px", opacity: "0.92" } })
        ]));
    }

    var pMsg = uiEl("p", { id: "pResusMsg", text: "Called for help. Trained assistants have arrived." });
    if (!SimState.ui.calledForHelpFlag) pMsg.hide();

    var canResus = !isDead && (!SimState.case.currentState || SimState.case.currentState.finalState === 0);
    var resusCard = uiEl("div", { id: "divResus1", cls: "ws-card" }, [
        uiEl("span", { cls: "ws-card-title", text: "ACLS / Resuscitation Team" }),
        uiEl("div", { cls: "resus-btn-row" }, [
            uiBtn("btnCallForHelp", "Call For Help", canResus && !SimState.ui.calledForHelpFlag, function () {
                SetBtnEnabled("btnCallForHelp", false);
                $("pResusMsg").textContent = "Called for help. Assistants have arrived.";
                $("pResusMsg").show();
                SimState.ui.caseLogStr2 += MakeTimeStr() + "  Called for help.\n";
                SimState.ui.calledForHelpFlag = true;
            }),
            uiBtn("btnAspirateCvp", "Aspirate CVP", canResus && SimState.monitor.insertedCvpFlag, function () {
                $("pResusMsg").textContent = SimState.case.currentState.aspirateCvpMsg;
                $("pResusMsg").show();
                SimState.ui.caseLogStr2 += MakeTimeStr() + "  " + SimState.case.currentState.aspirateCvpMsg + "\n";
                SimState.ui.aspiratedCvpFlag = true;
            }),
            uiBtn("btnStartCpr", "Start CPR", canResus && !SimState.hemo.doingCprFlag, function () {
                SetBtnEnabled("btnStartCpr", false); SetBtnEnabled("btnStopCpr", true);
                SimState.ui.caseLogStr2 += MakeTimeStr() + "  Started CPR.\n";
                SimState.hemo.doingCprFlag = true; SimState.monitor.hemoCprCount = 1;
                if (typeof RecordEvent === "function") RecordEvent("CPR", "event");
                if (typeof RefreshQuickDock === "function") RefreshQuickDock();
            }),
            uiBtn("btnStopCpr", "Stop CPR", canResus && SimState.hemo.doingCprFlag, function () {
                SetBtnEnabled("btnStartCpr", true); SetBtnEnabled("btnStopCpr", false);
                SimState.ui.caseLogStr2 += MakeTimeStr() + "  Stopped CPR.\n";
                SimState.hemo.doingCprFlag = false; SimState.monitor.hemoCprCount = 0;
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
            SimState.hemo.defibedEnergy = parseFloat($("selEnergy").value);
            SimState.hemo.syncedFlag = $("cbSync").checked;
            SimState.ui.caseLogStr2 += MakeTimeStr() + "  " + (SimState.hemo.syncedFlag ? "Sync:" : "Defib:") + SimState.hemo.defibedEnergy + " Joules\n";
            if (typeof RecordEvent === "function") RecordEvent((SimState.hemo.syncedFlag ? "Sync " : "Defib ") + SimState.hemo.defibedEnergy + "J", "event");
            SimState.monitor.hemoZapCount = 1;
            SetBtnEnabled("btnStartCpr", true); SetBtnEnabled("btnStopCpr", false);
            SimState.hemo.doingCprFlag = false; SimState.monitor.hemoCprCount = 0;
        })
    ]);

    layer.appendChild(resusCard);
    layer.appendChild(defibCard);
}

function RenderHelpOverlay(layer) {
    layer.appendChild(BuildOverlayHeader("Clinical Guidance and Reference"));
    layer.appendChild(uiEl("div", { cls: "help-tab-row" }, [
        uiBtn("btnWhatNow", "What Now?", false, ShowWhatNow),
        uiBtn("btnLearningObj", "Objectives", true, ShowLearningObj),
        uiBtn("btnShortcuts", "Shortcuts", true, ShowShortcutsHelp),
        uiBtn("btnAbout", "About", true, ShowAbout)
    ]));
    layer.appendChild(uiEl("div", { id: "divInfo", cls: "ws-card desktopScroll" }));
    ShowWhatNow();
}

function SetHelpTabState(activeId) {
    var tabs = ["btnWhatNow", "btnLearningObj", "btnShortcuts", "btnAbout"];
    for (var i = 0; i < tabs.length; i++) SetBtnEnabled(tabs[i], tabs[i] !== activeId);
}

/**
 * Builds the reusable table element listing workstation keyboard shortcuts.
 * @return {HTMLTableElement} Formatted shortcut reference table.
 */
function BuildShortcutsTable() {
    var rows = [
        ["Space", "Pause or resume simulation"],
        ["Q / W / E / R", "Open Airway, Drugs, Chart, OR tabs"],
        ["A", "Acknowledge alarms (silence 120 s)"],
        ["B", "Cycle NIBP cuff measurement"],
        ["1 - 5", "Administer quick-syringe slot 1 to 5"],
        ["H or ?", "Toggle Clinical Guidance and Help"],
        ["Shift + C", "Toggle Crisis Reference Cards"],
        ["Shift + R", "Toggle Resuscitation and Defibrillator"],
        ["Esc", "Close active overlay or popover"]
    ];
    var tbl = uiEl("table", { cls: "shortcut-table" });
    var tbody = uiEl("tbody");
    for (var i = 0; i < rows.length; i++) {
        tbody.appendChild(uiEl("tr", {}, [
            uiEl("td", { cls: "shortcut-key" }, [uiEl("kbd", { text: rows[i][0] })]),
            uiEl("td", { text: rows[i][1] })
        ]));
    }
    tbl.appendChild(tbody);
    return tbl;
}

/**
 * Displays keyboard shortcuts for common OR actions inside the Help overlay.
 */
function ShowShortcutsHelp() {
    SimState.ui.showingWhatNowFlag = false;
    SetHelpTabState("btnShortcuts");
    var host = $("divInfo");
    if (!host) return;
    host.innerHTML = "";
    host.appendChild(uiEl("p", { cls: "ws-card-title", text: "Workstation Keyboard Shortcuts" }));
    host.appendChild(BuildShortcutsTable());
    host.appendChild(uiEl("p", { cls: "shortcut-note", text: "Shortcuts ignore key presses while editing text inputs or dropdowns. Toggle them in Menu > Settings." }));
}

/**
 * Renders the flat workstation Settings overlay with shortcut controls and quick actions.
 * @param {HTMLElement} layer Overlay host element.
 */
function RenderSettingsOverlay(layer) {
    layer.appendChild(BuildOverlayHeader("Workstation Settings"));
    var body = uiEl("div", { cls: "ws-card desktopScroll settings-body" });

    var chk = document.createElement("input");
    chk.type = "checkbox";
    chk.id = "chkShortcutsEnabled";
    chk.checked = !(SimState && SimState.ui && SimState.ui.shortcutsEnabled === false);
    chk.addEventListener("change", function () {
        if (SimState && SimState.ui) SimState.ui.shortcutsEnabled = Boolean(chk.checked);
        if (typeof SaveWorkstationSettings === "function") SaveWorkstationSettings();
    });
    body.appendChild(uiEl("div", { cls: "settings-row" }, [
        uiEl("label", { cls: "settings-check" }, [
            chk,
            uiEl("span", { text: "Enable keyboard shortcuts" })
        ]),
        uiEl("span", { cls: "pk-ce-empty", text: "Esc always closes overlays" })
    ]));

    var toneBtn = uiBtn("btnSettingsTone", "SpO2 Tone: " + (SimState.ui.soundFlag ? "On" : "Off"), true, function () {
        if (typeof PlaySound === "function") PlaySound();
        toneBtn.textContent = "SpO2 Tone: " + (SimState.ui.soundFlag ? "On" : "Off");
    });
    var examBtn = uiBtn("btnSettingsExam", "Exam Mode: " + (SimState.ui.examMode ? "On" : "Off"), true, function () {
        if (SimState && SimState.ui) {
            SimState.ui.examMode = !SimState.ui.examMode;
            if (typeof SyncExamModeVisibility === "function") SyncExamModeVisibility();
            examBtn.textContent = "Exam Mode: " + (SimState.ui.examMode ? "On" : "Off");
        }
    });
    var alarmBtn = uiBtn("btnSettingsAlarms", "Alarm Limits", Boolean(SimState.case.running), function () {
        OpenOverlay("alarms");
    });
    var cardsBtn = uiBtn("btnSettingsCards", "Crisis Cards", true, function () {
        OpenOverlay("cards");
    });
    body.appendChild(uiEl("div", { cls: "settings-actions" }, [toneBtn, examBtn, alarmBtn, cardsBtn]));

    body.appendChild(uiEl("p", { cls: "ws-card-title", text: "Keyboard Shortcuts" }));
    body.appendChild(BuildShortcutsTable());
    body.appendChild(uiEl("p", { cls: "shortcut-note", text: "Shortcuts ignore key presses while editing text inputs or dropdowns." }));

    layer.appendChild(body);
}

var CRISIS_REFERENCE_CARDS = [
    {
        id: "acls",
        title: "ACLS",
        subtitle: "Intraoperative Cardiac Arrest",
        steps: [
            "Call for help, announce arrest, switch to 100% O2, turn off volatile agents.",
            "Start continuous chest compressions (100-120/min, depth 5-6 cm, minimize pauses).",
            "VF / pVT: Defibrillate 200 J biphasic, resume CPR 2 min, Epinephrine 1 mg IV q3-5 min, Amiodarone 300 mg then 150 mg IV.",
            "ASY / PEA: Resume CPR 2 min, Epinephrine 1 mg IV ASAP and q3-5 min. Do not shock.",
            "Evaluate reversible H's and T's: Hypovolemia, Hypoxia, H+ acidosis, Hypo/Hyperkalemia, Hypothermia, Tension PTX, Tamponade, Toxins, Thrombosis."
        ]
    },
    {
        id: "mh",
        title: "MH",
        subtitle: "Malignant Hyperthermia",
        steps: [
            "Stop all volatile agents and succinylcholine immediately; switch to 100% O2 at >= 10 L/min.",
            "Hyperventilate (2-3x minute ventilation) to clear escalating CO2.",
            "Administer Dantrolene 2.5 mg/kg IV rapid bolus; repeat up to 10+ mg/kg until EtCO2, HR, and rigidity improve.",
            "Cool actively for Temp >= 39 C (iced IV fluids, ice packs, iced lavage); stop cooling at 38 C.",
            "Check ABG, K+, and lactate. Treat hyperkalemia (Calcium, Insulin + Dextrose50, SodiumBicarb) and maintain urine output."
        ]
    },
    {
        id: "last",
        title: "LAST",
        subtitle: "Local Anesthetic Systemic Toxicity",
        steps: [
            "Stop local anesthetic injection immediately and call for help.",
            "Manage airway with 100% O2 ventilation; avoid hypoxia, hypercapnia, and acidosis.",
            "Give 20% Lipid Emulsion 1.5 mL/kg IV bolus over 1 min (approx 100 mL for 70 kg), then 0.25 mL/kg/min infusion.",
            "Repeat Lipid Emulsion bolus once or twice for persistent cardiovascular collapse.",
            "Use reduced-dose Epinephrine (< 1 mcg/kg). Avoid Vasopressin, calcium channel blockers, beta-blockers, and Lidocaine."
        ]
    },
    {
        id: "anaphylaxis",
        title: "Anaphylaxis",
        subtitle: "Perioperative Anaphylaxis",
        steps: [
            "Stop suspected trigger (antibiotics, NMB, latex, chlorhexidine) and call for help.",
            "Deliver 100% O2 and secure airway early if angioedema or bronchospasm progresses.",
            "Administer IV Epinephrine early: 10-100 mcg boluses escalating as needed, followed by infusion (0.01-0.3 mcg/kg/min).",
            "Infuse rapid crystalloid bolus (LR or NS 20-30 mL/kg) for severe capillary leak and vasoplegia.",
            "Give adjuncts: Albuterol for bronchospasm, Hydrocortisone, and Diphenhydramine after hemodynamic stabilization."
        ]
    }
];

/**
 * Renders the toggleable flat workstation Crisis Reference Cards overlay.
 * @param {HTMLElement} layer Overlay host element.
 */
function RenderCrisisCardsOverlay(layer) {
    layer.appendChild(BuildOverlayHeader("Crisis Reference Cards"));
    var activeCardId = (SimState && SimState.ui && SimState.ui.activeCrisisCard) ? SimState.ui.activeCrisisCard : "acls";
    var tabBar = uiEl("div", { cls: "crisis-card-tabs" });
    var bodyHost = uiEl("div", { cls: "ws-card desktopScroll crisis-card-body" });

    function renderActiveCard() {
        bodyHost.innerHTML = "";
        var found = CRISIS_REFERENCE_CARDS[0];
        for (var i = 0; i < CRISIS_REFERENCE_CARDS.length; i++) {
            if (CRISIS_REFERENCE_CARDS[i].id === activeCardId) {
                found = CRISIS_REFERENCE_CARDS[i];
                break;
            }
        }
        var btns = tabBar.querySelectorAll("button");
        for (var b = 0; b < btns.length; b++) {
            var isSel = btns[b].getAttribute("data-card-id") === found.id;
            btns[b].className = "clsButtonEnabled" + (isSel ? " clsModeActive" : "");
        }
        bodyHost.appendChild(uiEl("div", { cls: "crisis-card-head" }, [
            uiEl("strong", { text: found.title + ": " + found.subtitle }),
            uiEl("span", { cls: "crisis-card-tag", text: "CHECKLIST" })
        ]));
        var list = uiEl("ol", { cls: "crisis-card-list" });
        for (var s = 0; s < found.steps.length; s++) {
            list.appendChild(uiEl("li", { text: found.steps[s] }));
        }
        bodyHost.appendChild(list);
        bodyHost.appendChild(uiEl("p", { cls: "crisis-card-disc", text: "For education only. Not for clinical use." }));
    }

    for (var c = 0; c < CRISIS_REFERENCE_CARDS.length; c++) {
        (function (card) {
            var btn = uiBtn(null, card.title, true, function () {
                activeCardId = card.id;
                if (SimState && SimState.ui) SimState.ui.activeCrisisCard = card.id;
                renderActiveCard();
            });
            btn.setAttribute("data-card-id", card.id);
            tabBar.appendChild(btn);
        })(CRISIS_REFERENCE_CARDS[c]);
    }

    layer.appendChild(tabBar);
    layer.appendChild(bodyHost);
    renderActiveCard();
}

/**
 * Renders an in-page printable anesthetic record preview with Print and Save HTML controls.
 * @param {HTMLElement} layer Overlay host element.
 */
function RenderPrintRecordOverlay(layer) {
    layer.appendChild(BuildOverlayHeader("Printable Anesthetic Record"));
    var includeDiag = Boolean(SimState && SimState.case && SimState.case.currentState && SimState.case.currentState.finalState !== 0);
    var c = (SimState && SimState.case && SimState.case.currentCase) ? SimState.case.currentCase : null;
    var title = (c && c.title) ? c.title : "Case";
    var scoreVal = (SimState && SimState.case && typeof SimState.case.score === "number") ? SimState.case.score : 0;
    var possibleVal = (c && c.possiblePoints) ? c.possiblePoints : 1000;
    var events = (typeof GetFilteredTimelineEvents === "function") ? GetFilteredTimelineEvents("all", includeDiag) : [];

    var sheet = uiEl("div", { id: "divPrintableRecord", cls: "print-record-sheet desktopScroll" });
    sheet.appendChild(uiEl("h3", { cls: "print-record-title", text: "Anesthetic Record - " + title }));
    sheet.appendChild(uiEl("div", { cls: "print-record-meta" }, [
        uiEl("span", { text: "Duration: " + (typeof FormatTimeStr === "function" ? FormatTimeStr() : "00:00:00") }),
        uiEl("span", { text: "LBM: " + ((c && c.leanBodyMass) ? c.leanBodyMass : 70) + " kg" }),
        uiEl("span", { text: "Score: " + scoreVal + " / " + possibleVal }),
        uiEl("span", { text: "Events: " + events.length })
    ]));
    if (typeof BuildPrintableTrendSvg === "function") {
        sheet.appendChild(uiEl("div", { cls: "print-record-svg", html: BuildPrintableTrendSvg() }));
    }
    if (typeof BuildCaseSummaryFooter === "function") {
        sheet.appendChild(uiEl("pre", { cls: "print-record-summary", text: BuildCaseSummaryFooter(includeDiag).trim() }));
    }
    var tbl = uiEl("table", { cls: "print-record-table" });
    tbl.appendChild(uiEl("thead", {}, [
        uiEl("tr", {}, [
            uiEl("th", { text: "Time" }),
            uiEl("th", { text: "Type" }),
            uiEl("th", { text: "Event" }),
            uiEl("th", { text: "Detail" })
        ])
    ]));
    var tbody = uiEl("tbody");
    for (var i = 0; i < events.length; i++) {
        var ev = events[i];
        tbody.appendChild(uiEl("tr", {}, [
            uiEl("td", { text: ev.timeStr || "00:00" }),
            uiEl("td", { text: String(ev.kind || "event").toUpperCase() }),
            uiEl("td", { text: ev.label || "" }),
            uiEl("td", { text: ev.detail || "" })
        ]));
    }
    if (events.length === 0) {
        tbody.appendChild(uiEl("tr", {}, [uiEl("td", { text: "No timeline events recorded yet.", colSpan: 4 })]));
    }
    tbl.appendChild(tbody);
    sheet.appendChild(tbl);
    sheet.appendChild(uiEl("p", { cls: "print-record-disc", text: "For education only. Not for clinical use." }));

    layer.appendChild(sheet);
    layer.appendChild(uiEl("div", { cls: "debrief-actions print-record-actions" }, [
        uiBtn("btnTriggerPrint", "Print", true, function () {
            if (typeof window.print === "function") window.print();
        }, "clsModeActive"),
        uiBtn("btnSaveRecordHtml", "Save HTML", true, function () {
            if (typeof DownloadPrintableRecord === "function") DownloadPrintableRecord();
        }),
        uiBtn(null, "Close", true, CloseOverlay)
    ]));
}

function ShowWhatNow() {
    SimState.ui.showingWhatNowFlag = true;
    SetHelpTabState("btnWhatNow");
    if (!$("divInfo") || !SimState.case.currentState) return;
    $("divInfo").innerHTML = "";
    $("divInfo").appendChild(uiEl("p", {
        id: "pWhatNow",
        html: "<strong style='color:var(--accent-sky)'>Current Guidance:</strong><br /><br />" + SimState.case.currentState.whatNextMsg
    }));
}

function ShowLearningObj() {
    SimState.ui.showingWhatNowFlag = false;
    SetHelpTabState("btnLearningObj");
    if (!$("divInfo") || !SimState.case.currentCase) return;
    $("divInfo").innerHTML = "";
    $("divInfo").appendChild(uiEl("pre", { html: SimState.case.currentCase.learningObj || "No objectives listed." }));
}

function ShowAbout() {
    SimState.ui.showingWhatNowFlag = false;
    SetHelpTabState("btnAbout");
    if (!$("divInfo")) return;
    $("divInfo").innerHTML = "";
    $("divInfo").appendChild(uiEl("pre", { html: (typeof AboutAnesthSim !== "undefined") ? AboutAnesthSim.aboutinfo : "" }));
}

function RenderDrugInfoOverlay(layer) {
    var d = (SimState.drugs.selectedIndex > 0 && DrugInfo.Drugs[SimState.drugs.selectedIndex]) ? DrugInfo.Drugs[SimState.drugs.selectedIndex] : null;
    if (!d) {
        CloseOverlay();
        return;
    }
    var iso = (typeof GetDrugIsoStyle === "function") ? GetDrugIsoStyle(d.nameStr) : { color: "var(--border-hdr-btn-muted)", label: "Medication" };
    layer.appendChild(BuildOverlayHeader(((typeof FormatDrugDisplayName === "function") ? FormatDrugDisplayName(d.nameStr) : d.nameStr) + " - " + iso.label));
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
    layer.appendChild(BuildOverlayHeader("Career Mode Logbook + Complication Compendium"));
    var stats = (typeof LoadCareerStats === "function") ? LoadCareerStats() : { played: 0, passed: 0, failed: 0, encountered: {}, resolved: {}, bySpecialty: {} };
    var totalKnown = (typeof ComplicationCatalog !== "undefined" && ComplicationCatalog.length) ? ComplicationCatalog.length : 0;
    var encCount = Object.keys(stats.encountered || {}).length;
    var resCount = Object.keys(stats.resolved || {}).length;
    var pct = totalKnown > 0 ? Math.round((encCount / totalKnown) * 100) : 0;

    var specSummaryLines = [];
    if (stats.bySpecialty && typeof stats.bySpecialty === "object") {
        var spKeys = Object.keys(stats.bySpecialty);
        for (var spI = 0; spI < spKeys.length; spI++) {
            var spKey = spKeys[spI];
            var spRec = stats.bySpecialty[spKey];
            if (!spRec || !spRec.played) continue;
            var spLbl = (typeof CAREER_SPECIALTY_LABELS !== "undefined" && CAREER_SPECIALTY_LABELS[spKey]) ? CAREER_SPECIALTY_LABELS[spKey] : spKey;
            specSummaryLines.push(spLbl + ": " + (spRec.passed || 0) + "/" + spRec.played);
        }
    }

    layer.appendChild(uiEl("div", { cls: "ws-card career-card" }, [
        uiEl("div", { cls: "career-metrics" }, [
            uiEl("div", { cls: "career-stat" }, [uiEl("span", { cls: "career-stat-val " + (stats.played > 0 ? "stat-active" : "stat-zero"), text: String(stats.played) }), uiEl("span", { cls: "career-stat-lbl", text: "Cases Played" })]),
            uiEl("div", { cls: "career-stat" }, [uiEl("span", { cls: "career-stat-val " + (stats.passed > 0 ? "stat-pass" : "stat-zero"), text: String(stats.passed) }), uiEl("span", { cls: "career-stat-lbl", text: "Survived" })]),
            uiEl("div", { cls: "career-stat" }, [uiEl("span", { cls: "career-stat-val " + (stats.failed > 0 ? "stat-fail" : "stat-zero"), text: String(stats.failed) }), uiEl("span", { cls: "career-stat-lbl", text: "Failed" })])
        ]),
        uiEl("div", { cls: "career-comp-bar" }, [uiEl("div", { cls: "career-comp-fill", style: { width: pct + "%" } })]),
        uiEl("p", { cls: "career-comp-txt", text: "Compendium: " + encCount + " / " + totalKnown + " complications encountered (" + resCount + " resolved)" }),
        specSummaryLines.length > 0 ? uiEl("p", { cls: "career-comp-txt", text: "By Specialty: " + specSummaryLines.join(" | ") }) : uiEl("span", { style: { display: "none" } })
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

/**
 * Renders the post-case debriefing overlay with Summary and filterable Timeline views.
 * Blinds diagnostic complication entries while finalState is 0 and supports JSON/CSV export.
 * @param {HTMLElement} layer Overlay host element.
 */
function RenderDebriefOverlay(layer) {
    layer.appendChild(BuildOverlayHeader("Post-Case Clinical Debriefing"));

    var fs = SimState.case.currentState ? SimState.case.currentState.finalState : 0;
    var includeDiag = (fs !== 0);
    var hemo = (typeof SimState !== "undefined" && SimState) ? SimState.hemo : null;
    var isDead = Boolean(hemo && hemo.dead);
    var bannerCls = (fs === 1) ? "debrief-banner debrief-pass" : (fs === -1 ? "debrief-banner debrief-fail" : "debrief-banner debrief-inc");
    var outcomeTitle = (fs === 1)
        ? "OUTCOME: PASS (STABLE RECOVERY)"
        : (fs === -1
            ? (isDead ? ("OUTCOME: PATIENT EXPIRED - " + (hemo.deathReason || "Irreversible arrest")) : "OUTCOME: CRITICAL FAILURE")
            : "CASE REVIEW (IN PROGRESS)");
    var scoreText = "Score: " + SimState.case.score + " / " + (SimState.case.currentCase ? SimState.case.currentCase.possiblePoints : 1000);

    layer.appendChild(uiEl("div", { cls: bannerCls }, [
        uiEl("strong", { text: outcomeTitle }),
        uiEl("span", { text: scoreText, style: { fontWeight: "700", fontVariantNumeric: "tabular-nums" } })
    ]));

    var activeView = "summary";
    var filterKind = (SimState && SimState.ui && SimState.ui.timelineFilter) ? SimState.ui.timelineFilter : "all";
    var tabRow = uiEl("div", { cls: "help-tab-row" });
    var btnSum = uiBtn("btnDebriefSummary", "Summary", true, function () { activeView = "summary"; renderView(); });
    var btnTl = uiBtn("btnDebriefTimeline", "Timeline", true, function () { activeView = "timeline"; renderView(); });
    tabRow.appendChild(btnSum);
    tabRow.appendChild(btnTl);
    layer.appendChild(tabRow);

    var scroller = uiEl("div", { cls: "ws-card desktopScroll debrief-scroller" });
    layer.appendChild(scroller);

    var bodyTxt = "";
    if (SimState.case.currentCase && typeof SimState.case.currentCase.debrief === "function") {
        bodyTxt = SimState.case.currentCase.debrief(fs === 0);
    } else if (SimState.case.currentCase && typeof SimState.case.currentCase.debrief === "string") {
        bodyTxt = SimState.case.currentCase.debrief;
    } else if (SimState.case.currentCase) {
        bodyTxt = SimState.case.currentCase.debriefMsg || "";
        if (isDead) {
            bodyTxt = "CAUSE OF MORTALITY: " + (hemo.deathReason || "Irreversible hypoxic-ischemic cardiac arrest") + "\n\n" + bodyTxt;
        }
    }
    if (typeof BuildCaseSummaryFooter === "function") {
        bodyTxt += "\n" + BuildCaseSummaryFooter(includeDiag);
    }

    function renderView() {
        btnSum.className = "clsButtonEnabled" + (activeView === "summary" ? " clsModeActive" : "");
        btnTl.className = "clsButtonEnabled" + (activeView === "timeline" ? " clsModeActive" : "");
        scroller.innerHTML = "";
        if (activeView === "summary") {
            scroller.appendChild(uiEl("pre", { text: bodyTxt }));
            return;
        }
        var filterDefs = [
            ["all", "All"],
            ["drug", "Drugs"],
            ["alarm", "Alarms"],
            ["lab", "Labs"],
            ["event", "Events"]
        ];
        var filterRow = uiEl("div", { cls: "tl-filter-row" });
        for (var i = 0; i < filterDefs.length; i++) {
            (function (key, lbl) {
                var fBtn = uiBtn(null, lbl, true, function () {
                    filterKind = key;
                    if (SimState && SimState.ui) SimState.ui.timelineFilter = key;
                    renderView();
                }, filterKind === key ? "clsModeActive" : "");
                filterRow.appendChild(fBtn);
            })(filterDefs[i][0], filterDefs[i][1]);
        }
        scroller.appendChild(filterRow);

        var items = (typeof GetFilteredTimelineEvents === "function")
            ? GetFilteredTimelineEvents(filterKind, includeDiag)
            : [];
        if (items.length === 0) {
            scroller.appendChild(uiEl("p", { cls: "ws-muted", text: "No recorded entries for this filter." }));
            return;
        }
        var tbl = uiEl("table", { cls: "tl-table" });
        var thead = uiEl("thead", {}, [
            uiEl("tr", {}, [
                uiEl("th", { text: "Time" }),
                uiEl("th", { text: "Type" }),
                uiEl("th", { text: "Event" }),
                uiEl("th", { text: "Detail" })
            ])
        ]);
        tbl.appendChild(thead);
        var tbody = uiEl("tbody");
        for (var j = 0; j < items.length; j++) {
            var ev = items[j];
            tbody.appendChild(uiEl("tr", { cls: "tl-row tl-kind-" + ev.kind }, [
                uiEl("td", { cls: "tl-time", text: ev.timeStr || "00:00" }),
                uiEl("td", { cls: "tl-kind", text: String(ev.kind || "event").toUpperCase() }),
                uiEl("td", { text: ev.label || "" }),
                uiEl("td", { cls: "tl-detail", text: ev.detail || "" })
            ]));
        }
        tbl.appendChild(tbody);
        scroller.appendChild(tbl);
    }

    renderView();

    layer.appendChild(uiEl("div", { cls: "debrief-actions" }, [
        uiBtn(null, "AIMS Trend Chart", true, function () { SwitchWorkspaceTab("chart", "trend"); }),
        uiBtn(null, "Download Log", true, DownloadCaseLog),
        uiBtn(null, "Print Record", true, function () { OpenOverlay("print"); }),
        uiBtn(null, "Export JSON", true, function () { if (typeof DownloadTimelineFile === "function") DownloadTimelineFile("json"); }),
        uiBtn(null, "Export CSV", true, function () { if (typeof DownloadTimelineFile === "function") DownloadTimelineFile("csv"); }),
        uiBtn(null, "Retry Case", true, function () { CloseOverlay(); if (typeof SetCurrentCase === "function") SetCurrentCase(SimState.case.currentCaseIndex); }),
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
            lowKey ? makeNumInput(lowKey, lim[lowKey], step, minV, maxV) : uiEl("span", { cls: "alarms-dash", text: "-" }),
            highKey ? makeNumInput(highKey, lim[highKey], step, minV, maxV) : uiEl("span", { cls: "alarms-dash", text: "-" }),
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
            addToggle("Escalate Unspecified Low Alarms to Medium (25s)", Boolean(beh.escalatePersistent), function (v) {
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
    if (typeof SimState.case.running !== "undefined" && SimState.case.running && typeof SimState.case.currentCase !== "undefined" && SimState.case.currentCase) {
        var lbm = Number(SimState.case.currentCase.leanBodyMass || (SimState.case.currentCase.patient && SimState.case.currentCase.patient.leanBodyMass)) || 70;
        var imgSet = Number(SimState.case.currentCase.imageSet) || 0;
        var cat = String(SimState.case.currentCase.patientCategory || (SimState.case.currentCase.ctx && SimState.case.currentCase.ctx.demo && SimState.case.currentCase.ctx.demo.cat) || "").toLowerCase();
        var titleLow = String(SimState.case.currentCase.title || "").toLowerCase();
        var demoLabelLow = String((SimState.case.currentCase.ctx && SimState.case.currentCase.ctx.demo && SimState.case.currentCase.ctx.demo.label) || "").toLowerCase();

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

    if (!isCustom && SimState.case.running && SimState.case.currentState) {
        var rhythm = SimState.case.currentState.rhythm || "Sinus1";
        var isPea = Boolean(typeof SimState !== "undefined" && SimState && SimState.hemo && (SimState.hemo.peaActive || SimState.hemo.pulselessVtach));
        var isArrest = (isPea || rhythm === "Asystole1" || rhythm === "Vfib2" || rhythm === "Vtach3" || SimState.hemo.hr < 11 || SimState.hemo.doingCprFlag);
        var isBrady = (!isArrest && SimState.hemo.hr >= 11 && SimState.hemo.hr < 40);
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
    if (!SimState.case.running || !SimState.ui.mgmtEnabledFlag || (SimState.case.currentState && SimState.case.currentState.finalState !== 0)) return;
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

    var prevIdx = SimState.drugs.selectedIndex;
    SimState.drugs.selectedIndex = idx;

    if ((d.route === "spinal" || d.route === "epidural") && typeof DeliverNeuraxialBolus === "function") {
        var qNxRes = DeliverNeuraxialBolus(idx, dose);
        if (qNxRes.ok) {
            RecordMeds(dose, 0);
            d.adminBolusAmount = dose;
            d.adminBolusLevel += dose;
            d.adminBolusFlag = true;
            d.adminBolusTime = SimState.case.timeInSec;
        }
        SimState.drugs.selectedIndex = prevIdx;
        if (SimState && SimState.ui && SimState.ui.activeTab === "drugs" && $("pDrugConfirmation")) {
            $("pDrugConfirmation").textContent = qNxRes.msg;
            $("pDrugConfirmation").show();
        }
        RefreshQuickDock();
        return;
    }

    RecordMeds(dose, 0);
    SimState.drugs.selectedIndex = prevIdx;

    d.adminBolusAmount = dose;
    d.adminBolusLevel += dose;
    d.adminBolusFlag = true;
    d.adminBolusTime = SimState.case.timeInSec;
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

    if (logBtn) logBtn.disabled = !SimState.case.running;

    if (!SimState.case.running || !SimState.case.currentCase) {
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
        } else if (SimState.case.currentState && SimState.case.currentState.recordMsg) {
            evEl.textContent = SimState.case.currentState.recordMsg;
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
                var iso = (typeof GetDrugIsoStyle === "function") ? GetDrugIsoStyle(d.nameStr) : { color: "var(--accent-sky)" };
                var col = iso.color || "var(--accent-sky)";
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
                                    if (!SimState.case.running || !SimState.case.currentCase) return;
                                    if ($("tabDrugs") && $("tabDrugs").disabled) return;
                                    var prep = GetPreparedDrugState();
                                    prep.searchText = "";
                                    prep.preparedBolus = 0;
                                    prep.preparedInfusion = null;
                                    SimState.drugs.selectedIndex = item.idx;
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
    var canAct = Boolean(SimState.case.running && SimState.ui.mgmtEnabledFlag && (!SimState.case.currentState || SimState.case.currentState.finalState === 0));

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
        var canBag = canAct && (SimState.airway.airwayStr !== "none");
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
            var drugOpts = bolusDrugs.map(function (d) { return { v: d.nameStr, t: (typeof FormatDrugDisplayName === "function") ? FormatDrugDisplayName(d.nameStr) : d.nameStr }; });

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
    clearTimeout(SimState.case.timeoutId);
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
    if (typeof SimState.canvas.hemoContext !== "undefined" && SimState.canvas.hemoContext) SimState.canvas.hemoContext.clearRect(0, 0, 320, 352);
    if (typeof SimState.canvas.respContext !== "undefined" && SimState.canvas.respContext) SimState.canvas.respContext.clearRect(0, 0, 320, 74);
    ShowNewCaseScreen();
}

function ShowNewCaseScreen() {
    ResetCenterScreen();
    SimState.case.running = false;
    if ($("divMonitor")) $("divMonitor").classList.remove("sim-paused");
    if (typeof UpdateAlarmHeaderUi === "function") UpdateAlarmHeaderUi();
    if (typeof UpdateEhrHeader === "function") UpdateEhrHeader();
    if (typeof SyncExamModeVisibility === "function") SyncExamModeVisibility();
    if ($("tableAgm")) $("tableAgm").style.display = "none";
    ["lblPip", "lblPeep", "lblTv", "lblRr", "txtTemperature"].forEach(function (id) { if ($(id)) $(id).hide(); });

    SimState.vent.vaporizerAmount = 0;
    if ($("selVapAmount")) $("selVapAmount").value = 0;
    if (typeof RenderDarkVaporizerCanister === "function") RenderDarkVaporizerCanister(SimState.vent.vaporizerStr, 0);
    if (typeof ResetA500GasMixer === "function") ResetA500GasMixer(true);
    if (typeof DisableSideMenu === "function") DisableSideMenu();
    if (typeof RefreshQuickDock === "function") RefreshQuickDock();

    var caseOpts = [{ v: "defaultCase", t: "Select a Case to Start..." }];
    for (var i = 1; i < CaseData.length; i++) {
        var c = CaseData[i];
        var title = (c && (c.title || c.caseTitle)) || ("Case " + i);
        caseOpts.push({ v: i, t: title });
    }
    var careerPrefs = (typeof LoadCareerPrefs === "function")
        ? LoadCareerPrefs()
        : { difficulty: "attending", specialty: "any" };
    var diffOpts = [];
    if (typeof CAREER_DIFFICULTIES !== "undefined" && CAREER_DIFFICULTIES) {
        var diffKeys = Object.keys(CAREER_DIFFICULTIES);
        for (var dk = 0; dk < diffKeys.length; dk++) {
            diffOpts.push({ v: diffKeys[dk], t: CAREER_DIFFICULTIES[diffKeys[dk]].label });
        }
    } else {
        diffOpts = [
            { v: "trainee", t: "Trainee" },
            { v: "attending", t: "Attending" },
            { v: "boards", t: "Boards" }
        ];
    }
    var specOpts = [];
    if (typeof CAREER_SPECIALTY_LABELS !== "undefined" && CAREER_SPECIALTY_LABELS) {
        var specKeys = Object.keys(CAREER_SPECIALTY_LABELS);
        for (var sk = 0; sk < specKeys.length; sk++) {
            specOpts.push({ v: specKeys[sk], t: CAREER_SPECIALTY_LABELS[specKeys[sk]] });
        }
    } else {
        specOpts = [{ v: "any", t: "Any Specialty" }];
    }

    var syncCareerLaunch = function () {
        var seedEl = $("inpCareerSeed");
        var diffEl = $("selCareerDiff");
        var specEl = $("selCareerSpec");
        var seedVal = seedEl ? seedEl.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8) : "";
        if (seedEl && seedEl.value !== seedVal) seedEl.value = seedVal;
        var diffVal = diffEl ? diffEl.value : (careerPrefs.difficulty || "attending");
        var specVal = specEl ? specEl.value : (careerPrefs.specialty || "any");
        if (typeof SaveCareerPrefs === "function") {
            SaveCareerPrefs({ difficulty: diffVal, specialty: specVal });
        }
        if (typeof SimState !== "undefined" && SimState && SimState.case) {
            SimState.case.careerLaunchOpts = {
                seed: seedVal,
                difficulty: diffVal,
                specialty: specVal
            };
        }
    };

    var selCase = uiSelect("caseList", caseOpts, "defaultCase", function () {
        syncCareerLaunch();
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

    var inpSeed = uiEl("input", {
        type: "text",
        id: "inpCareerSeed",
        placeholder: "RANDOM",
        maxLength: 8,
        value: "",
        on: { input: syncCareerLaunch, change: syncCareerLaunch }
    });
    var btnRandSeed = uiBtn("btnCareerRandSeed", "New", true, function () {
        if ($("inpCareerSeed")) {
            $("inpCareerSeed").value = (typeof GenerateSeedCode === "function") ? GenerateSeedCode() : "";
            syncCareerLaunch();
        }
    }, "overlay-close-btn");
    var btnDailySeed = uiBtn("btnCareerDailySeed", "Daily", true, function () {
        if ($("inpCareerSeed") && typeof GetDailyCareerSeed === "function") {
            $("inpCareerSeed").value = GetDailyCareerSeed();
            syncCareerLaunch();
        }
    }, "overlay-close-btn");
    var selDiff = uiSelect("selCareerDiff", diffOpts, careerPrefs.difficulty || "attending", syncCareerLaunch, true);
    var selSpec = uiSelect("selCareerSpec", specOpts, careerPrefs.specialty || "any", syncCareerLaunch, true);

    var careerLaunchRow = uiEl("div", { cls: "career-launch-row" }, [
        uiEl("div", { cls: "career-launch-field" }, [uiEl("span", { text: "Seed" }), inpSeed, btnRandSeed, btnDailySeed]),
        uiEl("div", { cls: "career-launch-field" }, [uiEl("span", { text: "Level" }), selDiff]),
        uiEl("div", { cls: "career-launch-field" }, [uiEl("span", { text: "Specialty" }), selSpec])
    ]);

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
                uiEl("span", { cls: "ws-card-title", text: "Career Logbook + Compendium", style: { marginBottom: "0" } }),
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
            }),
            careerLaunchRow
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
