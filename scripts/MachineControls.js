"use strict";

var HEADER_ACTION_IDS = ["btnTime", "btnCaseHelp", "btnResuscitate"];
var WORKFLOW_TAB_IDS = ["tabAirway", "tabDrugs", "tabChart", "tabOr"];
var QUICK_SYRINGE_IDS = ["btnQuickDrug0", "btnQuickDrug1", "btnQuickDrug2", "btnQuickDrug3", "btnQuickDrug4", "btnQuickBag"];

var A500_FGF_STEPS = [0.0, 0.2, 0.3, 0.4, 0.5, 0.6, 0.8, 1.0, 1.5, 2.0, 3.0, 4.0, 5.0, 6.0, 8.0, 10.0, 12.0, 15.0];
var A500_O2_STEPS_AIR = [21, 22, 24, 25, 26, 28, 30, 32, 34, 36, 38, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100];
var A500_O2_STEPS_N2O = [25, 26, 28, 30, 32, 34, 36, 38, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100];

var _a500CleanupFlush = null;


// 1. SIMSTATE PAUSE SNAPSHOT


function EnsurePauseState() {
    if (typeof SimState === "undefined" || !SimState || !SimState.ui) return null;
    if (!SimState.ui.pause) {
        SimState.ui.pause = {
            whatNowFlag: false,
            sideMenuDisabled: false
        };
    }
    return SimState.ui.pause;
}


// 2. MENU, TAB + MACHINE CONTROL STATE HELPERS


function SetBtnEnabled(id, enabled) {
    var el = $(id);
    if (!el) return;
    el.disabled = !enabled;
    if (el.classList.contains("wf-tab")) return;
    var baseClasses = [];
    if (el.classList.contains("quick-syringe")) baseClasses.push("quick-syringe");
    if (el.classList.contains("quick-bag-btn")) baseClasses.push("quick-bag-btn");
    if (el.classList.contains("subpill-btn")) baseClasses.push("subpill-btn");
    if (el.classList.contains("overlay-close-btn")) baseClasses.push("overlay-close-btn");
    var wasActive = el.classList.contains("clsModeActive");
    var wasPulse = el.classList.contains("crisis-pulse");
    baseClasses.push(enabled ? "clsButtonEnabled" : "clsButtonDisabled");
    if (enabled && wasActive) baseClasses.push("clsModeActive");
    if (enabled && wasPulse) baseClasses.push("crisis-pulse");
    el.className = baseClasses.join(" ");
}

function SetWorkflowTabsDisabled(disabled, allowChartReviewOnly) {
    for (var i = 0; i < WORKFLOW_TAB_IDS.length; i++) {
        var id = WORKFLOW_TAB_IDS[i];
        var el = $(id);
        if (!el) continue;
        if (allowChartReviewOnly) {
            el.disabled = (id !== "tabChart");
        } else {
            el.disabled = Boolean(disabled);
        }
    }
    for (var q = 0; q < QUICK_SYRINGE_IDS.length; q++) {
        SetBtnEnabled(QUICK_SYRINGE_IDS[q], !disabled && !allowChartReviewOnly);
    }
    var dockLog = $("btnDockViewLog");
    if (dockLog) dockLog.disabled = !SimState.case.running;
}

function SetMachineControlsDisabled(disabled) {
    var ids = ["selTotalFgf", "selSetO2", "selVaporizer", "selVapAmount", "selNbpInterval"];
    for (var i = 0; i < ids.length; i++) {
        var el = $(ids[i]);
        if (el) el.disabled = disabled;
    }
    if (disabled) SimState.vent.o2FlushSec = 0;
    ["btnCarrierAir", "btnCarrierN2O", "btnO2Flush"].forEach(function (bid) {
        var b = $(bid);
        if (b) b.disabled = disabled;
    });
    if (!disabled && $("selVaporizer")) {
        $("selVaporizer").disabled = (SimState.vent.vaporizerAmount !== 0);
    }
    SetBtnEnabled("btnGo", !disabled);
    SetBtnEnabled("btnPlaySound", !disabled);
    if (typeof ApplyGasMixerSettings === "function") ApplyGasMixerSettings();
}

function DisableMgmtOptions() {
    SimState.ui.mgmtEnabledFlag = false;
    SetBtnEnabled("btnTime", false);
    SetBtnEnabled("btnResuscitate", false);
    SetBtnEnabled("btnCaseHelp", Boolean(SimState.case.running));
    SetWorkflowTabsDisabled(true, Boolean(SimState.case.running));
    SetMachineControlsDisabled(true);
}

function DisableSideMenu() {
    SimState.ui.mgmtEnabledFlag = false;
    var pauseOverlay = $("divPauseOverlay");
    var isPausedOverlay = Boolean(pauseOverlay && pauseOverlay.style.display !== "none");
    var keepTime = Boolean(SimState.case.running && !isPausedOverlay && (!SimState.case.currentState || SimState.case.currentState.finalState === 0));
    SetBtnEnabled("btnTime", keepTime);
    SetBtnEnabled("btnResuscitate", false);
    SetBtnEnabled("btnCaseHelp", false);
    SetWorkflowTabsDisabled(true, false);
}

function EnableSideMenu() {
    SimState.ui.mgmtEnabledFlag = true;
    for (var i = 0; i < HEADER_ACTION_IDS.length; i++) {
        SetBtnEnabled(HEADER_ACTION_IDS[i], true);
    }
    SetWorkflowTabsDisabled(false, false);
}


// 3. MONITOR NBP + AUDIO CONTROLS


function GoNbp() {
    if ($("txtM")) $("txtM").innerHTML = "";
    SimState.monitor.nbpTimer = (SimState.monitor.nbpInterval > 0) ? Math.round(SimState.monitor.nbpInterval * 60 - 1) : 0;
    SimState.monitor.nbpModeStr = "inflating";
    SimState.monitor.nbpM = 0;
}

function SetNbpInterval() {
    var sel = $("selNbpInterval");
    if (!sel) return;
    var val = parseFloat(sel.value);
    if (!isFinite(val)) return;
    SimState.monitor.nbpInterval = val;
    if (SimState.monitor.nbpInterval === 0) {
        SimState.monitor.nbpTimer = 0;
        if (SimState.monitor.nbpModeStr === "waiting" && $("txtMin")) { $("txtMin").innerHTML = ""; }
    } else if (SimState.monitor.nbpModeStr === "waiting") {
        SimState.monitor.nbpTimer = Math.min(SimState.monitor.nbpTimer, Math.round(SimState.monitor.nbpInterval * 60));
        if (SimState.monitor.nbpTimer < 2) { SimState.monitor.nbpTimer = Math.round(SimState.monitor.nbpInterval * 60); }
    }
}

function SyncToneUiLabels() {
    var on = Boolean(SimState.ui.soundFlag);
    if ($("btnPlaySound")) $("btnPlaySound").innerHTML = on ? "Sound: On" : "Sound: Off";
    if ($("btnHeaderTone")) {
        $("btnHeaderTone").textContent = on ? "Tone: On" : "Tone: Off";
        $("btnHeaderTone").classList.toggle("muted", !on);
    }
    if ($("menuSpo2Tone")) {
        $("menuSpo2Tone").textContent = on ? "SpO2 Tone: On" : "SpO2 Tone: Off";
    }
}

function PlaySound() {
    if (!SimState.ui.soundFlag) {
        if (typeof EnsureAudioCtx === "function") EnsureAudioCtx();
        SimState.ui.soundFlag = true;
    } else {
        SimState.ui.soundFlag = false;
    }
    SyncToneUiLabels();
}


// 4. DRAGER PERSEUS A500 ELECTRONIC GAS MIXER + VIRTUAL FLOWMETERS


function InjectA500MixerStyles() {
    if ($("a500MixerStyles")) return;
    var st = document.createElement("style");
    st.id = "a500MixerStyles";
    st.textContent =
        ".a500-carrier-row { display:flex; align-items:center; gap:5px; width:100%; }" +
        "#divN2O .a500-btn { box-sizing:border-box; position:static; width:auto; min-width:44px; height:24px; padding:0 8px; border:1px solid var(--border-control); border-radius:2px; font-family:var(--ui-font); font-size:11.5px; font-weight:600; line-height:22px; text-align:center; }" +
        "#divN2O .a500-flush { margin-left:auto; min-width:34px; height:24px; padding:0 6px; border:1px solid var(--border-control); border-radius:2px; display:inline-flex; align-items:center; justify-content:center; font-family:var(--ui-font); font-size:10.5px; line-height:1; }" +
        "#selSetO2, #selTotalFgf { -webkit-appearance:none; appearance:none; width:auto; min-width:0; margin-right:6px; background-color:var(--bg-monitor-input); color:var(--text-monitor-btn); border:1px solid var(--border-monitor-input); border-radius:2px; padding:2px 16px 2px 5px; font-family:var(--ui-font); font-variant-numeric:tabular-nums; font-size:12px; cursor:pointer; background-repeat:no-repeat; background-position:right 6px center, right 3px center; background-size:4px 4px, 4px 4px; background-image:linear-gradient(45deg, transparent 50%, var(--text-monitor-btn) 50%), linear-gradient(135deg, var(--text-monitor-btn) 50%, transparent 50%); }" +
        "#divVirtualFlowTubes { position:absolute; top:5px; left:2px; width:27px; height:102px; background:var(--bg-backdrop); border:1px solid var(--border-monitor-resp); border-radius:2px; display:flex; flex-direction:column; box-sizing:border-box; z-index:3; overflow:hidden; font-family:var(--ui-font); }" +
        ".vf-tubes { flex:1; display:flex; gap:1px; padding:2px 1px 1px 1px; box-sizing:border-box; }" +
        ".vf-track { flex:1; height:100%; background:var(--bg-recessed); border:1px solid var(--border-monitor); box-sizing:border-box; position:relative; overflow:hidden; }" +
        ".vf-fill { position:absolute; left:0; right:0; bottom:0; height:0%; z-index:1; box-sizing:border-box; }" +
        ".vf-fill.is-zero { border-top-color:transparent !important; }" +
        ".vf-fill-n2o { background:var(--gas-n2o-fill); border-top:1px solid var(--gas-n2o-edge); }" +
        ".vf-fill-air { background:var(--gas-air-fill); border-top:1px solid var(--gas-air-edge); }" +
        ".vf-fill-o2  { background:var(--gas-o2-fill); border-top:1px solid var(--gas-o2-edge); }" +
        ".vf-labels { height:14px; display:flex; align-items:center; gap:1px; padding:0 1px; background:var(--bg-header); border-top:1px solid var(--border-monitor-resp); box-sizing:border-box; }" +
        ".vf-lbl { flex:1; text-align:center; font-family:var(--ui-font); font-size:8.5px; line-height:1; font-weight:700; }" +
        ".vf-lbl-n2o { color:var(--gas-n2o-text); }" +
        ".vf-lbl-air { color:var(--gas-air-text); }" +
        ".vf-lbl-o2  { color:var(--gas-o2-text); }" +
        "#divVaporizer, #selVaporizer, #selVapAmount { border-radius:2px; font-family:var(--ui-font); font-variant-numeric:tabular-nums; }" +
        "#vapIsoFooter, #vapPctText { font-family:var(--ui-font); font-variant-numeric:tabular-nums; }";
    document.head.appendChild(st);
}

function FindNearestStep(steps, value) {
    var best = steps[0];
    var bestDiff = Math.abs(value - best);
    for (var i = 1; i < steps.length; i++) {
        var diff = Math.abs(value - steps[i]);
        if (diff < bestDiff) {
            bestDiff = diff;
            best = steps[i];
        }
    }
    return best;
}

function CanRunO2Flush() {
    return Boolean(SimState.case.running) && !(SimState.case.currentState && SimState.case.currentState.finalState !== 0);
}

function RebuildSetO2Options() {
    var sel = $("selSetO2");
    if (!sel) return;
    var steps = (SimState.vent.carrierStr === "N2O") ? A500_O2_STEPS_N2O : A500_O2_STEPS_AIR;
    var minO2 = (SimState.vent.carrierStr === "N2O") ? 25 : 21;
    var o2Pct = Number(SimState.vent.setO2Pct);
    if (!isFinite(o2Pct)) o2Pct = 100;
    SimState.vent.setO2Pct = Math.max(minO2, Math.min(100, o2Pct));

    sel.innerHTML = "";
    for (var i = 0; i < steps.length; i++) {
        var opt = document.createElement("option");
        opt.value = steps[i];
        opt.textContent = steps[i] + "%";
        sel.appendChild(opt);
    }
    sel.value = String(SimState.vent.setO2Pct);
    if (sel.selectedIndex === -1 && steps.length > 0) {
        SimState.vent.setO2Pct = FindNearestStep(steps, SimState.vent.setO2Pct);
        sel.value = String(SimState.vent.setO2Pct);
    }
}

function InitA500GasMixer() {
    InjectA500MixerStyles();

    if (_a500CleanupFlush) {
        _a500CleanupFlush();
        _a500CleanupFlush = null;
    }

    var divTop = $("divN2O");
    if (divTop) {
        divTop.innerHTML = "";
        var row = document.createElement("div");
        row.className = "a500-carrier-row";

        var btnAir = document.createElement("button");
        btnAir.id = "btnCarrierAir";
        btnAir.type = "button";
        btnAir.className = "a500-btn clsButtonEnabled clsModeActive";
        btnAir.textContent = "AIR";
        btnAir.addEventListener("click", function () { SetGasMixerCarrier("AIR"); });

        var btnN2O = document.createElement("button");
        btnN2O.id = "btnCarrierN2O";
        btnN2O.type = "button";
        btnN2O.className = "a500-btn clsButtonEnabled";
        btnN2O.textContent = "N2O";
        btnN2O.addEventListener("click", function () { SetGasMixerCarrier("N2O"); });

        var btnFlush = document.createElement("button");
        btnFlush.id = "btnO2Flush";
        btnFlush.type = "button";
        btnFlush.className = "a500-btn a500-flush clsButtonEnabled";
        btnFlush.title = "O2+ Flush (30 L/min 100% O2)";
        btnFlush.textContent = "O2+";
        var holdTimer = null;
        var flushPressAt = 0;

        function startFlushHold(e) {
            if (e && e.button !== undefined && e.button !== 0) return;
            if (btnFlush.disabled || !CanRunO2Flush()) return;
            if (holdTimer) { clearInterval(holdTimer); holdTimer = null; }
            if (typeof SimState !== "undefined" && SimState && SimState.ui && SimState.ui.a500FlushTimer) {
                clearInterval(SimState.ui.a500FlushTimer);
                SimState.ui.a500FlushTimer = null;
            }
            flushPressAt = Date.now();
            TriggerO2Flush(1.5);
            holdTimer = setInterval(function () {
                if (btnFlush.disabled || !CanRunO2Flush()) {
                    stopFlushHold();
                    return;
                }
                TriggerO2Flush(1.5);
            }, 100);
            if (typeof SimState !== "undefined" && SimState && SimState.ui) {
                SimState.ui.a500FlushTimer = holdTimer;
            }
        }

        function stopFlushHold() {
            if (!holdTimer) return;
            clearInterval(holdTimer);
            holdTimer = null;
            if (typeof SimState !== "undefined" && SimState && SimState.ui) {
                SimState.ui.a500FlushTimer = null;
            }
            var heldMs = Date.now() - flushPressAt;
            if (heldMs < 250 && !btnFlush.disabled && CanRunO2Flush()) {
                SimState.vent.o2FlushSec = 1.0;
            } else {
                SimState.vent.o2FlushSec = 0;
            }
            RefreshVirtualFlowmeters();
        }

        function onFlushTouchStart(e) {
            if (e) e.preventDefault();
            startFlushHold();
        }

        function onFlushKeyClick(e) {
            if (e && e.detail === 0 && !btnFlush.disabled) {
                TriggerO2Flush(1.0);
            }
        }

        btnFlush.addEventListener("mousedown", startFlushHold);
        btnFlush.addEventListener("touchstart", onFlushTouchStart, { passive: false });
        btnFlush.addEventListener("touchend", stopFlushHold);
        btnFlush.addEventListener("touchcancel", stopFlushHold);
        btnFlush.addEventListener("click", onFlushKeyClick);
        window.addEventListener("mouseup", stopFlushHold);
        window.addEventListener("blur", stopFlushHold);

        _a500CleanupFlush = function () {
            if (holdTimer) {
                clearInterval(holdTimer);
                holdTimer = null;
            }
            if (typeof SimState !== "undefined" && SimState && SimState.ui) {
                if (SimState.ui.a500FlushTimer) {
                    clearInterval(SimState.ui.a500FlushTimer);
                    SimState.ui.a500FlushTimer = null;
                }
            }
            window.removeEventListener("mouseup", stopFlushHold);
            window.removeEventListener("blur", stopFlushHold);
        };

        row.appendChild(btnAir);
        row.appendChild(btnN2O);
        row.appendChild(btnFlush);
        divTop.appendChild(row);
    }

    var divMid = $("divAir");
    if (divMid) {
        divMid.innerHTML = "";
        var selO2 = document.createElement("select");
        selO2.id = "selSetO2";
        divMid.appendChild(selO2);
        var lblO2 = document.createElement("label");
        lblO2.htmlFor = "selSetO2";
        lblO2.textContent = "FiO2";
        divMid.appendChild(lblO2);
        RebuildSetO2Options();
        selO2.addEventListener("change", function () {
            var val = parseFloat(selO2.value);
            var minO2 = (SimState.vent.carrierStr === "N2O") ? 25 : 21;
            SimState.vent.setO2Pct = isFinite(val) ? val : minO2;
            ApplyGasMixerSettings();
        });
    }

    var divBot = $("divO2");
    if (divBot) {
        divBot.innerHTML = "";
        var selFgf = document.createElement("select");
        selFgf.id = "selTotalFgf";
        for (var i = 0; i < A500_FGF_STEPS.length; i++) {
            var v = A500_FGF_STEPS[i];
            var opt = document.createElement("option");
            opt.value = v;
            opt.textContent = (v === 0) ? "Off" : v.toFixed(1);
            selFgf.appendChild(opt);
        }
        var rawFgf = (SimState.vent.setTotalFlow !== undefined && SimState.vent.setTotalFlow !== null && SimState.vent.setTotalFlow !== "")
            ? Number(SimState.vent.setTotalFlow)
            : NaN;
        var initFgf = (isFinite(rawFgf) && rawFgf >= 0) ? rawFgf : 5.0;
        SimState.vent.setTotalFlow = initFgf;
        selFgf.value = String(initFgf);
        if (selFgf.selectedIndex === -1) {
            SimState.vent.setTotalFlow = FindNearestStep(A500_FGF_STEPS, initFgf);
            selFgf.value = String(SimState.vent.setTotalFlow);
        }
        divBot.appendChild(selFgf);

        var lblFgf = document.createElement("label");
        lblFgf.htmlFor = "selTotalFgf";
        lblFgf.textContent = "L/min FGF";
        divBot.appendChild(lblFgf);

        selFgf.addEventListener("change", function () {
            var val = parseFloat(selFgf.value);
            SimState.vent.setTotalFlow = isFinite(val) ? val : 0;
            ApplyGasMixerSettings();
        });
    }

    var flowDiv = $("divFlowmeter");
    if (flowDiv && !$("divVirtualFlowTubes")) {
        var tubes = document.createElement("div");
        tubes.id = "divVirtualFlowTubes";
        tubes.innerHTML =
            '<div class="vf-tubes">' +
                '<div class="vf-track"><div class="vf-fill vf-fill-n2o is-zero" id="vfBarN2O"></div></div>' +
                '<div class="vf-track"><div class="vf-fill vf-fill-air is-zero" id="vfBarAir"></div></div>' +
                '<div class="vf-track"><div class="vf-fill vf-fill-o2 is-zero" id="vfBarO2"></div></div>' +
            '</div>' +
            '<div class="vf-labels">' +
                '<span class="vf-lbl vf-lbl-n2o">N</span>' +
                '<span class="vf-lbl vf-lbl-air">A</span>' +
                '<span class="vf-lbl vf-lbl-o2">O</span>' +
            '</div>';
        flowDiv.appendChild(tubes);
    }

    ApplyGasMixerSettings();
}

function SetGasMixerCarrier(carrier) {
    SimState.vent.carrierStr = (carrier === "N2O") ? "N2O" : "AIR";
    RebuildSetO2Options();
    ApplyGasMixerSettings();
}

function TriggerO2Flush(durationSec) {
    if (!CanRunO2Flush()) return;
    SimState.vent.o2FlushSec = Math.max(SimState.vent.o2FlushSec || 0, durationSec || 2.0);
    RefreshVirtualFlowmeters();
}

function ApplyGasMixerSettings() {
    var rawFgf = Number(SimState.vent.setTotalFlow);
    var fgf = (isFinite(rawFgf) && rawFgf > 0) ? rawFgf : 0;
    var carrier = (SimState.vent.carrierStr === "N2O") ? "N2O" : "AIR";
    var minO2 = (carrier === "N2O") ? 25 : 21;
    var rawO2 = Number(SimState.vent.setO2Pct);
    if (!isFinite(rawO2)) rawO2 = 100;
    var o2Pct = Math.max(minO2, Math.min(100, rawO2));
    SimState.vent.setO2Pct = o2Pct;

    var selO2 = $("selSetO2");
    if (selO2 && selO2.value !== String(o2Pct)) {
        selO2.value = String(o2Pct);
    }

    if (fgf <= 0) {
        SimState.vent.o2Flow = 0;
        SimState.vent.airFlow = 0;
        SimState.vent.n2oFlow = 0;
    } else if (carrier === "N2O") {
        SimState.vent.o2Flow = +(fgf * (o2Pct / 100)).toFixed(2);
        SimState.vent.n2oFlow = +(fgf - SimState.vent.o2Flow).toFixed(2);
        SimState.vent.airFlow = 0;
    } else {
        SimState.vent.o2Flow = +(fgf * ((o2Pct - 21) / 79)).toFixed(2);
        SimState.vent.airFlow = +(fgf - SimState.vent.o2Flow).toFixed(2);
        SimState.vent.n2oFlow = 0;
    }
    SimState.vent.totalFlow = fgf;

    var btnAir = $("btnCarrierAir");
    var btnN2O = $("btnCarrierN2O");
    if (btnAir) {
        btnAir.className = "a500-btn " + (btnAir.disabled ? "clsButtonDisabled" : ("clsButtonEnabled" + (carrier === "AIR" ? " clsModeActive" : "")));
    }
    if (btnN2O) {
        btnN2O.className = "a500-btn " + (btnN2O.disabled ? "clsButtonDisabled" : ("clsButtonEnabled" + (carrier === "N2O" ? " clsModeActive" : "")));
    }

    RefreshVirtualFlowmeters();
}

function ResetA500GasMixer(disabled) {
    SimState.vent.carrierStr = "AIR";
    SimState.vent.setO2Pct = 100;
    SimState.vent.setTotalFlow = 5.0;
    SimState.vent.o2FlushSec = 0;
    RebuildSetO2Options();
    if ($("selTotalFgf")) $("selTotalFgf").value = "5";
    SetMachineControlsDisabled(Boolean(disabled));
}

var A500_FLOW_SCALE = [
    [0.0, 0],
    [0.5, 15],
    [1.0, 25],
    [2.0, 42],
    [4.0, 62],
    [6.0, 76],
    [8.0, 86],
    [10.0, 94],
    [15.0, 100]
];

function A500FlowToPct(flow) {
    var v = Math.max(0, Math.min(15, Number(flow) || 0));
    if (v <= 0) return "0.0%";
    for (var i = 1; i < A500_FLOW_SCALE.length; i++) {
        var x0 = A500_FLOW_SCALE[i - 1][0], y0 = A500_FLOW_SCALE[i - 1][1];
        var x1 = A500_FLOW_SCALE[i][0],     y1 = A500_FLOW_SCALE[i][1];
        if (v <= x1) {
            var pct = y0 + ((v - x0) / (x1 - x0)) * (y1 - y0);
            return pct.toFixed(1) + "%";
        }
    }
    return "100.0%";
}

function RefreshVirtualFlowmeters() {
    var flushing = (typeof SimState.vent.o2FlushSec === "number" && SimState.vent.o2FlushSec > 0);
    var o2Disp = flushing ? 15.0 : (Number(SimState.vent.o2Flow) || 0);
    var airDisp = Number(SimState.vent.airFlow) || 0;
    var n2oDisp = Number(SimState.vent.n2oFlow) || 0;

    var setBar = function (id, val) {
        var el = $(id);
        if (!el) return;
        var h = A500FlowToPct(val);
        if (el.style.height !== h) el.style.height = h;
        var isZero = (val <= 0.001);
        if (el.classList.contains("is-zero") !== isZero) {
            el.classList.toggle("is-zero", isZero);
        }
    };

    setBar("vfBarN2O", n2oDisp);
    setBar("vfBarAir", airDisp);
    setBar("vfBarO2", o2Disp);

    var tubes = $("divVirtualFlowTubes");
    if (tubes) {
        var nextTitle = "N2O: " + n2oDisp.toFixed(1) + " | Air: " + airDisp.toFixed(1) + " | O2: " + (flushing ? "FLUSH" : o2Disp.toFixed(1)) + " L/min";
        if (tubes.title !== nextTitle) tubes.title = nextTitle;
    }

    var btnFlush = $("btnO2Flush");
    if (btnFlush) {
        var nextFlushCls = "a500-btn a500-flush " + (btnFlush.disabled ? "clsButtonDisabled" : ("clsButtonEnabled" + (flushing ? " clsModeActive" : "")));
        if (btnFlush.className !== nextFlushCls) {
            btnFlush.className = nextFlushCls;
        }
    }
}

function RefreshBobbin() {
    RefreshVirtualFlowmeters();
}


// 5. DARK-MODE ISO-26825 VAPORIZER CANISTER RENDERER


var VAPORIZER_CODES = {
    Desflurane: "DSF",
    Enflurane: "ENF",
    Halothane: "HAL",
    Isoflurane: "ISF",
    Sevoflurane: "SEV"
};

var VAPORIZER_SCALES = {
    Desflurane: DSF,
    Enflurane: ENF,
    Halothane: HAL,
    Isoflurane: ISF,
    Sevoflurane: SEV
};

var VAPORIZER_ISO_COLORS = {
    Sevoflurane: { accent: "#FCE300", collar: "#9A8700", glow: "rgba(252,227,0,0.22)" },
    Desflurane:  { accent: "#62B5E5", collar: "#256D99", glow: "rgba(98,181,229,0.22)" },
    Isoflurane:  { accent: "#B980D0", collar: "#6B3880", glow: "rgba(185,128,208,0.22)" },
    Enflurane:   { accent: "#FF7900", collar: "#A84E00", glow: "rgba(255,121,0,0.22)" },
    Halothane:   { accent: "#F04E37", collar: "#992616", glow: "rgba(240,78,55,0.22)" }
};

function RenderDarkVaporizerCanister(agentStr, amountVal) {
    var box = $("divVaporizer");
    if (!box) return;

    var pal = VAPORIZER_ISO_COLORS[agentStr] || VAPORIZER_ISO_COLORS.Sevoflurane;
    var code = VAPORIZER_CODES[agentStr] || "SEV";
    var amt = Number(amountVal) || 0;
    var isOn = amt > 0;
    var isFaultEmpty = (typeof HasCircuitFault === "function")
        ? HasCircuitFault("vaporizerEmpty")
        : Boolean(typeof SimState !== "undefined" && SimState.vent && SimState.vent.circuitFault === "vaporizerEmpty");

    box.style.backgroundColor = "#14171d";
    box.style.borderWidth = "1px";
    box.style.borderStyle = "solid";
    box.style.borderRadius = "2px";
    box.style.borderColor = isFaultEmpty ? "#F04E37" : (isOn ? pal.collar : "#262c38");
    box.style.boxShadow = "none";

    var oldGraphic = $("vapCanisterGraphic");
    if (oldGraphic) oldGraphic.remove();

    var topBand = $("vapTopBand");
    if (!topBand) {
        topBand = document.createElement("div");
        topBand.id = "vapTopBand";
        box.insertBefore(topBand, box.firstChild);
    }
    topBand.style.backgroundColor = isFaultEmpty ? "#F04E37" : pal.accent;

    var statusRow = $("vapStatusRow");
    if (!statusRow) {
        statusRow = document.createElement("div");
        statusRow.id = "vapStatusRow";
        box.appendChild(statusRow);
    }

    var footer = $("vapIsoFooter");
    if (!footer) {
        footer = document.createElement("span");
        footer.id = "vapIsoFooter";
        statusRow.appendChild(footer);
    } else if (footer.parentNode !== statusRow) {
        statusRow.appendChild(footer);
    }
    footer.textContent = isFaultEmpty ? (code + " LOW") : code;
    footer.style.color = isFaultEmpty ? "#F04E37" : pal.accent;

    var pctText = $("vapPctText");
    if (!pctText) {
        pctText = document.createElement("span");
        pctText.id = "vapPctText";
        statusRow.appendChild(pctText);
    }
    pctText.textContent = isFaultEmpty ? "EMPTY" : (isOn ? "ON" : "OFF");
    pctText.style.color = isFaultEmpty ? "#F04E37" : (isOn ? "#e6ebf2" : "#7c8594");
}

function CreateDropListVapAmount(inputBox) {
    var sel = document.createElement("select");
    sel.id = "selVapAmount";
    inputBox.appendChild(sel);
    SetVaporizerValues();
}

function ChangeVaporizer() {
    var selVap = $("selVaporizer");
    if (!selVap) return;
    SimState.vent.vaporizerStr = selVap.value;
    SimState.vent.vapStr = VAPORIZER_CODES[SimState.vent.vaporizerStr] || "SEV";
    if ($("txtVap")) $("txtVap").innerHTML = SimState.vent.vapStr;
    SetVaporizerValues();
    if ($("selVapAmount")) {
        var amt = parseFloat($("selVapAmount").value);
        SimState.vent.vaporizerAmount = isFinite(amt) ? amt : 0;
        selVap.disabled = (SimState.vent.vaporizerAmount !== 0);
    }
    RenderDarkVaporizerCanister(SimState.vent.vaporizerStr, SimState.vent.vaporizerAmount);
    if (typeof SyncAnesthesiaMachineUI === "function") SyncAnesthesiaMachineUI();
}

function SetVapAmount() {
    var selAmt = $("selVapAmount");
    if (!selAmt) return;
    var val = parseFloat(selAmt.value);
    SimState.vent.vaporizerAmount = isFinite(val) ? val : 0;
    if ($("selVaporizer")) $("selVaporizer").disabled = (SimState.vent.vaporizerAmount !== 0);
    RenderDarkVaporizerCanister(SimState.vent.vaporizerStr, SimState.vent.vaporizerAmount);
    if (typeof SyncAnesthesiaMachineUI === "function") SyncAnesthesiaMachineUI();
}

function SetVaporizerValues() {
    var vals = VAPORIZER_SCALES[SimState.vent.vaporizerStr];
    if (!vals) throw new Error("invalid UserVaporizerStr: " + SimState.vent.vaporizerStr);

    var sel = $("selVapAmount");
    if (!sel) return;
    sel.innerHTML = "";
    for (var i = 0; i < vals.length; i++) {
        var opt = document.createElement("option");
        opt.value = vals[i];
        opt.textContent = vals[i].toFixed(1) + "%";
        sel.appendChild(opt);
    }
}


// 6. NON-DESTRUCTIVE SIMULATION PAUSE + RESUME OVERLAY


function SuspendSimulation(msg, logNote) {
    if (!SimState.case.running) return;
    var ps = EnsurePauseState();
    var pauseOverlay = $("divPauseOverlay");
    if (!pauseOverlay) return;

    var alreadyPaused = (pauseOverlay.style.display !== "none");
    if (!alreadyPaused && ps) {
        ps.whatNowFlag = SimState.ui.showingWhatNowFlag;
        ps.sideMenuDisabled = !SimState.ui.mgmtEnabledFlag;
    }

    pauseOverlay.innerHTML = "";
    var card = document.createElement("div");
    card.className = "pause-card";

    var p = document.createElement("p");
    p.id = "pPause";
    p.textContent = msg || "The simulation was suspended.";

    var btn = document.createElement("button");
    btn.id = "btnResume";
    btn.type = "button";
    btn.className = "clsButtonEnabled";
    btn.textContent = "Resume Simulation";
    btn.addEventListener("click", ClickBtnResume);

    card.appendChild(p);
    card.appendChild(btn);
    pauseOverlay.appendChild(card);
    pauseOverlay.style.display = "flex";

    DisableSideMenu();
    SetMachineControlsDisabled(true);
    UpdateTimeBtnDisplay((typeof MakeTimeStr === "function" ? MakeTimeStr() : "00:00:00"), true);
    if (logNote) { SimState.ui.caseLogStr2 = SimState.ui.caseLogStr2.concat(logNote + "\n"); }
    if ($("divMonitor")) { $("divMonitor").classList.add("sim-paused"); }
    if (typeof UpdateAlarmHeaderUi === "function") { UpdateAlarmHeaderUi(); }
    StopWaveformLoop();
    if (SimState.case.timeoutId !== null) {
        clearTimeout(SimState.case.timeoutId);
        SimState.case.timeoutId = null;
    }
}

function ClickBtnTime() {
    var pauseOverlay = $("divPauseOverlay");
    if (pauseOverlay && pauseOverlay.style.display !== "none") {
        ClickBtnResume();
    } else {
        SuspendSimulation("Simulation paused. Click Resume to continue.", "The simulation was suspended.");
    }
}

function ShowScreenResized() {
    if (SimState.case.running) {
        SuspendSimulation("You changed the size of the screen. The simulation was suspended.");
    } else {
        ShowNewCaseScreen();
    }
}

function ClickBtnResume() {
    var ps = EnsurePauseState();
    var pauseOverlay = $("divPauseOverlay");
    if (pauseOverlay) {
        pauseOverlay.innerHTML = "";
        pauseOverlay.style.display = "none";
    }

    var wasSubViewLocked = Boolean(ps && ps.sideMenuDisabled);
    if (ps) {
        SimState.ui.showingWhatNowFlag = Boolean(ps.whatNowFlag);
        ps.sideMenuDisabled = false;
    }

    if (SimState.case.currentState && SimState.case.currentState.finalState !== 0) {
        DisableMgmtOptions();
    } else if (wasSubViewLocked) {
        DisableSideMenu();
        SetMachineControlsDisabled(false);
    } else {
        EnableSideMenu();
        SetMachineControlsDisabled(false);
    }

    if (SimState.ui.showingWhatNowFlag && typeof ShowWhatNow === "function") { ShowWhatNow(); }
    if ($("divMonitor")) { $("divMonitor").classList.remove("sim-paused"); }
    if (typeof MakeTimeStr === "function") {
        UpdateTimeBtnDisplay(MakeTimeStr(), false);
    }
    if (typeof UpdateAlarmHeaderUi === "function") { UpdateAlarmHeaderUi(); }

    SimState.case.lastOneSecUpdate = Date.now();
    StartWaveformLoop();
    if (SimState.case.timeoutId !== null) {
        clearTimeout(SimState.case.timeoutId);
        SimState.case.timeoutId = null;
    }
    SimState.case.timeoutId = setTimeout(Update, TimeoutInterval);
}

function UpdateTimeBtnDisplay(timeStr, isPaused) {
    var btn = $("btnTime");
    if (!btn) return;
    var targetMode = isPaused ? "play" : "pause";
    var txtSpan = btn.querySelector ? btn.querySelector(".time-digits") : null;
    var lastMode = btn.getAttribute ? btn.getAttribute("data-mode") : "";
    if (txtSpan && lastMode === targetMode) {
        if (txtSpan.textContent !== timeStr) txtSpan.textContent = timeStr;
        return;
    }
    var sym = isPaused
        ? '<svg class="time-sym" width="9" height="9" viewBox="0 0 10 10" fill="currentColor" aria-hidden="true"><polygon points="2,1.2 8.8,5 2,8.8"/></svg>'
        : '<svg class="time-sym" width="9" height="9" viewBox="0 0 10 10" fill="currentColor" aria-hidden="true"><rect x="1.75" y="1.4" width="2.25" height="7.2" rx="0.4"/><rect x="6" y="1.4" width="2.25" height="7.2" rx="0.4"/></svg>';
    if (btn.setAttribute) btn.setAttribute("data-mode", targetMode);
    btn.innerHTML = '<span class="time-digits">' + timeStr + '</span>' + sym;
}