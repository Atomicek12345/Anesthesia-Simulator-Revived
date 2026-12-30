"use strict";


// 1. SIMSTATE MONITOR CACHE + LEGACY BRIDGE


function EnsureMonitorDisplayState() {
    if (typeof SimState === "undefined" || !SimState || !SimState.monitor) return null;
    var m = SimState.monitor;
    if (m.nextSpo2Time === undefined)  m.nextSpo2Time = 0;
    if (m.nextAgmTime === undefined)   m.nextAgmTime = 0;
    if (m.nextSpiroTime === undefined) m.nextSpiroTime = 0;
    if (m.nextStTime === undefined)    m.nextStTime = 0;
    if (m.nextTempTime === undefined)  m.nextTempTime = 0;
    if (m.lastDisplayMode === undefined) m.lastDisplayMode = "";
    if (m.lastConnected === undefined)   m.lastConnected = null;
    return m;
}

(function bindMonitorCacheGlobals() {
    var aliases = [
        ["MonNextSpo2Time",  "nextSpo2Time",    0],
        ["MonNextAgmTime",   "nextAgmTime",     0],
        ["MonNextSpiroTime", "nextSpiroTime",   0],
        ["MonNextStTime",    "nextStTime",      0],
        ["MonNextTempTime",  "nextTempTime",    0],
        ["MonLastDisplayMode", "lastDisplayMode", ""],
        ["MonLastConnected", "lastConnected",   null]
    ];

    for (var i = 0; i < aliases.length; i++) {
        (function (globalName, prop, fallback) {
            Object.defineProperty(window, globalName, {
                enumerable: true,
                configurable: true,
                get: function () {
                    var m = EnsureMonitorDisplayState();
                    return m ? m[prop] : fallback;
                },
                set: function (val) {
                    var m = EnsureMonitorDisplayState();
                    if (m) m[prop] = val;
                }
            });
        })(aliases[i][0], aliases[i][1], aliases[i][2]);
    }
})();


// 2. STATIC WAVEFORM LUT INITIALIZATION


function InitializeHemoWaveforms() {
    ZapHt = [];
    for (var z = 0; z < 96; z++) {
        ZapHt.push(z < 71 ? Math.round(29 * Math.exp(-z / 26)) : 0);
    }

    CprHt = [];
    for (var c = 0; c < 62; c++) {
        if (c < 31) {
            CprHt.push(Math.round(50 * Math.sin(Math.PI * (c / 31))));
        } else {
            CprHt.push(Math.round(-35 * Math.sin(Math.PI * ((c - 31) / 30))));
        }
    }

    CoHt = [];
    for (var i = 0; i < 360; i++) {
        if (i < 58 || i > 250) {
            CoHt.push(0);
        } else {
            var tau = (i - 58) / 56;
            CoHt.push(-25 * tau * tau * Math.exp(2 * (1 - tau)));
        }
    }
}

function MakeTimeStr() {
    var sec = Math.max(0, Math.floor(SimState.case.timeInSec || 0));
    var hh = Math.floor(sec / 3600);
    var mm = Math.floor((sec % 3600) / 60);
    var ss = sec % 60;
    return (hh < 10 ? "0" : "") + hh + ":" + (mm < 10 ? "0" : "") + mm + ":" + (ss < 10 ? "0" : "") + ss;
}


// 3. NUMERIC MONITOR + HEADER REFRESH


function IsBreathDataValid() {
    return !(SimState.monitor.connectedFlag && SimState && SimState.resp && SimState.resp.agmExpiredValid === false);
}

function RefreshAgmDisplay() {
    $("tableAgm").show();
    var faultGasOff = (typeof HasCircuitFault === "function") && (HasCircuitFault("sampleLineOccluded") || HasCircuitFault("waterTrapFull"));
    var expValid = IsBreathDataValid() && !faultGasOff;
    $("txtEtCO2").innerHTML = expValid ? SimState.gas.etCo2.toFixed(0) : "--";
    var fiCo2Val = (typeof SimState !== "undefined" && SimState && SimState.gas && typeof SimState.gas.fiCo2 === "number") ? SimState.gas.fiCo2 : 0;
    $("txtEtCO2").title = expValid ? ("EtCO2 " + SimState.gas.etCo2.toFixed(0) + " / FiCO2 " + fiCo2Val.toFixed(0) + " mmHg") : "";
    $("txtI-O2").innerHTML = (SimState.monitor.connectedFlag && !faultGasOff && typeof SimState.gas.fiO2 === "number") ? SimState.gas.fiO2.toFixed(0) : "--";
    $("txtI-Vap").innerHTML = (SimState.monitor.connectedFlag && !faultGasOff && typeof SimState.gas.fiAgt === "number") ? SimState.gas.fiAgt.toFixed(1) : "--";
    $("txtE-O2").innerHTML = expValid ? SimState.gas.feO2.toFixed(0) : "--";
    $("txtE-Vap").innerHTML = expValid ? SimState.gas.feAgt.toFixed(1) : "--";

    var tmpMacAgent = SimState.gas.alvDes / 8.0 + SimState.gas.alvIso / 1.1 + SimState.gas.alvSev / 2.0 +
                      (SimState.gas.alvEnf || 0) / 1.68 + (SimState.gas.alvHal || 0) / 0.75;
    $("txtMac").innerHTML = expValid ? SimState.gas.mac.toFixed(2) : "--";
    $("txtMac").title = expValid ? ("Agent only: " + tmpMacAgent.toFixed(2)) : "";

    var macColor = "#FFFFFF";
    if (expValid) {
        if (SimState.gas.alvSev > 0.05 || (SimState.vent.vaporizerStr == "Sevoflurane" && SimState.vent.vaporizerAmount > 0)) { macColor = "#FFE600"; }
        else if (SimState.gas.alvDes > 0.1 || (SimState.vent.vaporizerStr == "Desflurane" && SimState.vent.vaporizerAmount > 0)) { macColor = "#38BDF8"; }
        else if (SimState.gas.alvIso > 0.05 || (SimState.vent.vaporizerStr == "Isoflurane" && SimState.vent.vaporizerAmount > 0)) { macColor = "#C084FC"; }
        else if (SimState.gas.alvEnf > 0.05 || (SimState.vent.vaporizerStr == "Enflurane" && SimState.vent.vaporizerAmount > 0)) { macColor = "#FB923C"; }
        else if (SimState.gas.alvHal > 0.05 || (SimState.vent.vaporizerStr == "Halothane" && SimState.vent.vaporizerAmount > 0)) { macColor = "#F87171"; }
        else if (SimState.gas.alvN2O > 5) { macColor = "#60A5FA"; }
    }
    $("txtMac").style.color = macColor;
}

function RefreshSpiroDisplay() {
    var expValid = IsBreathDataValid();
    $("lblPip").show();
    $("lblPeep").show();
    $("txtPip").innerHTML = expValid ? SimState.resp.monPip.toFixed(0) : "--";
    $("txtPeep").innerHTML = expValid ? SimState.resp.monPeep.toFixed(0) : "--";
    $("lblTv").show();
    $("lblRr").show();
    $("txtTv").innerHTML = expValid ? SimState.resp.monTv.toFixed(0) : "--";
    $("txtRr").innerHTML = expValid ? SimState.resp.monRr.toFixed(0) : "--";
}

function SyncExamModeVisibility() {
    var scoreEl = $("txtScore");
    var menuExam = $("menuExamMode");
    var examOn = Boolean(SimState && SimState.ui && SimState.ui.examMode);
    if (scoreEl) {
        scoreEl.style.display = (examOn && SimState.case.running) ? "inline-block" : "none";
        if (SimState.case.currentCase) {
            scoreEl.textContent = "Score: " + SimState.case.score + " / " + SimState.case.currentCase.possiblePoints;
        }
    }
    if (menuExam) {
        menuExam.textContent = examOn ? "Exam Mode: On" : "Exam Mode: Off";
    }
}

function UpdateNumberDisplay() {
    if (!SimState.case.currentCase || !SimState.case.currentState) return;
    var monState = EnsureMonitorDisplayState();

    var forceAll = (
        SimState.case.timeInSec === 0 ||
        SimState.case.timeInSec < MonNextSpo2Time - 5 ||
        (monState && (monState.lastNumberTime === undefined || SimState.case.timeInSec < monState.lastNumberTime))
    );
    if (monState) { monState.lastNumberTime = SimState.case.timeInSec; }

    if (forceAll) {
        MonNextSpo2Time = 0;
        MonNextAgmTime = 0;
        MonNextSpiroTime = 0;
        MonNextStTime = 0;
        MonNextTempTime = 0;
        MonLastConnected = null;
    }

    var isPaused = (typeof IsSimPaused === "function" && IsSimPaused());
    if (typeof UpdateTimeBtnDisplay === "function") {
        UpdateTimeBtnDisplay(MakeTimeStr(), isPaused);
    }
    SyncExamModeVisibility();

    var pauseEl = $("pBreathPauseMsg");
    if (pauseEl) {
        if (typeof UserVentPausedSec === "number" && UserVentPausedSec > 0) {
            pauseEl.textContent = "Ventilation & fresh-gas flow paused (" + Math.ceil(UserVentPausedSec) + "s remaining).";
        } else if (pauseEl.getClientRects().length > 0 && typeof ShowBreathingScreen === "function") {
            ShowBreathingScreen();
        }
    }

    var hemo = (typeof SimState !== "undefined" && SimState) ? SimState.hemo : null;
    var arr = (typeof DynamicArrhythmia !== "undefined" && DynamicArrhythmia) ? DynamicArrhythmia : null;
    var curRhythm = SimState.case.currentState.rhythm || "Sinus1";
    var isPea = Boolean(hemo && hemo.peaActive && !hemo.dead);
    var isPulselessVt = Boolean(hemo && hemo.pulselessVtach && curRhythm === "Vtach3" && !hemo.dead);
    var isDead = Boolean(hemo && hemo.dead);
    var isPauseWindow = Boolean(!isDead && ((arr && arr.pauseActive) || (hemo && hemo.adenosinePauseSec > 0 && hemo.adenosinePauseSec < 4.5)) && curRhythm !== "Asystole1" && curRhythm !== "Vfib2");

    var faultEcgOff = (typeof HasCircuitFault === "function") && HasCircuitFault("ecgLeadsOff");
    var faultSpo2Off = (typeof HasCircuitFault === "function") && HasCircuitFault("spo2SensorOff");
    var faultTempOff = (typeof HasCircuitFault === "function") && HasCircuitFault("tempProbeUnplugged");
    var faultGasOff = (typeof HasCircuitFault === "function") && (HasCircuitFault("sampleLineOccluded") || HasCircuitFault("waterTrapFull"));

    if (faultEcgOff) {
        $("txtHr").innerHTML = "---";
        $("txtII").innerHTML = "II --";
        $("txtV5").innerHTML = "V5 --";
    } else {
        if (isDead || curRhythm === "Asystole1" || curRhythm === "Vfib2") {
            $("txtHr").innerHTML = "0";
        } else if (isPauseWindow) {
            $("txtHr").innerHTML = "---";
        } else if (forceAll || SimState.hemo.hr < 15) {
            $("txtHr").innerHTML = SimState.hemo.hr.toFixed(0);
        }
        if (forceAll || SimState.case.timeInSec >= MonNextStTime) {
            $("txtII").innerHTML = "II " + SimState.case.currentState.stSegII.toFixed(1);
            $("txtV5").innerHTML = "V5 " + SimState.case.currentState.stSegV5.toFixed(1);
            MonNextStTime = SimState.case.timeInSec + 5;
        }
    }
    $("btnPlaySound").hide();

    if (SimState.monitor.displayStr == "nbp") {
        if (SimState.monitor.nbpInterval === 0 || SimState.monitor.nbpModeStr != "waiting") {
            $("txtMin").innerHTML = "";
        } else if (SimState.monitor.nbpTimer < 2) {
            SimState.monitor.nbpTimer = Math.round(SimState.monitor.nbpInterval * 60);
            SimState.monitor.nbpModeStr = "inflating";
            $("txtMin").innerHTML = "";
            SimState.monitor.nbpM = 0;
        } else {
            SimState.monitor.nbpTimer -= 1;
            var nbpMin = Math.floor(SimState.monitor.nbpTimer / 60);
            var nbpSec = Math.floor(SimState.monitor.nbpTimer % 60);
            $("txtMin").innerHTML = nbpMin + ":" + (nbpSec < 10 ? "0" : "") + nbpSec;
        }

        if (SimState.monitor.nbpModeStr == "inflating") {
            if (SimState.monitor.nbpM > 0) { SimState.monitor.nbpM = 0; }
            SimState.monitor.nbpM -= 16;
            $("txtM").innerHTML = "Cuff  " + (-SimState.monitor.nbpM);
            if (-SimState.monitor.nbpM > Math.max(100, SimState.hemo.abpS + 20)) { SimState.monitor.nbpModeStr = "deflating"; }
        } else if (SimState.monitor.nbpModeStr == "deflating") {
            SimState.monitor.nbpM += 8;
            if (-SimState.monitor.nbpM < Math.max(24, SimState.hemo.abpD - 20)) {
                SimState.monitor.nbpModeStr = "waiting";
                SimState.monitor.nbpS = Math.round(SimState.hemo.abpS + (8 * Math.random() - 4));
                SimState.monitor.nbpD = Math.round(SimState.hemo.abpD + (4 * Math.random() - 2));
                SimState.monitor.nbpD = Math.max(0, Math.min(SimState.monitor.nbpD, SimState.monitor.nbpS));
                SimState.monitor.nbpM = Math.max(0, Math.round((SimState.monitor.nbpS + 2 * SimState.monitor.nbpD) / 3));
                if (isDead || ((isPea || isPulselessVt) && !SimState.hemo.doingCprFlag) || SimState.monitor.nbpS < 28 || (SimState.monitor.nbpS - SimState.monitor.nbpD) < 5) {
                    $("txtS-D").innerHTML = "====";
                    $("txtM").innerHTML = "";
                } else {
                    $("txtS-D").innerHTML = SimState.monitor.nbpS.toFixed(0) + " / " + SimState.monitor.nbpD.toFixed(0);
                    $("txtM").innerHTML = SimState.monitor.nbpM.toFixed(0);
                    if (typeof RecordBpPoint === "function") { RecordBpPoint(SimState.monitor.nbpS, SimState.monitor.nbpD); }
                }
            } else {
                $("txtM").innerHTML = "Cuff  " + (-SimState.monitor.nbpM);
            }
        }
        $("txtS-D").show();
        $("txtM").show();
        $("txtMin").show();
    } else if (SimState.monitor.displayStr == "abp") {
        var abpAl = (typeof SimState !== "undefined" && SimState) ? SimState.alarms : null;
        var abpConfirmed = Boolean(abpAl && abpAl.abpNoPulseConfirmed);
        var abpRawNoPulse = Boolean(
            !SimState.hemo.doingCprFlag && (
                isPea ||
                isPulselessVt ||
                curRhythm === "Asystole1" ||
                curRhythm === "Vfib2" ||
                SimState.hemo.abpM < 25 ||
                (SimState.hemo.abpS - SimState.hemo.abpD) < 5
            )
        );
        if (isDead || (abpRawNoPulse && abpConfirmed)) {
            $("txtS-D").innerHTML = "---/---";
            $("txtM").innerHTML = "---";
        }
    }

    if (faultSpo2Off) {
        $("txtSpo2Sat").innerHTML = "---";
        $("txtSpo2Hr").innerHTML = "Rate ---";
        $("txtSpo2signal").innerHTML = "";
    } else if (forceAll || SimState.case.timeInSec >= MonNextSpo2Time) {
        var rhythm = SimState.case.currentState.rhythm || "Sinus1";
        var isArrest = (isDead || isPea || isPulselessVt || rhythm === "Asystole1" || rhythm === "Vfib2" || SimState.hemo.hr < 11);
        var spAl = (typeof SimState !== "undefined" && SimState) ? SimState.alarms : null;
        var spo2Confirmed = Boolean(spAl && spAl.spo2NoPerfConfirmed);
        var spo2Empty = (!$("txtSpo2Sat") || $("txtSpo2Sat").textContent.trim() === "");
        if (isDead) {
            $("txtSpo2Sat").innerHTML = "---";
            $("txtSpo2Hr").innerHTML = "Rate ---";
            $("txtSpo2signal").innerHTML = "";
        } else if (isArrest && SimState.hemo.doingCprFlag) {
            $("txtSpo2Sat").innerHTML = SimState.gas.spo2.toFixed(0);
            $("txtSpo2Hr").innerHTML = "Rate 100";
            $("txtSpo2signal").innerHTML = "*";
        } else if (SimState.case.currentState.spSignal > 0 && !isArrest) {
            $("txtSpo2Sat").innerHTML = SimState.gas.spo2.toFixed(0);
            $("txtSpo2Hr").innerHTML = "Rate " + SimState.hemo.spRate.toFixed(0);
            $("txtSpo2signal").innerHTML = "*".repeat(Math.max(1, Math.min(3, SimState.case.currentState.spSignal)));
        } else if (spo2Confirmed || spo2Empty) {
            $("txtSpo2Sat").innerHTML = "---";
            $("txtSpo2Hr").innerHTML = "Rate ---";
            $("txtSpo2signal").innerHTML = "";
        }
        MonNextSpo2Time = SimState.case.timeInSec + 2 + Math.floor(Math.random() * 2);
    }

    var connChanged = (SimState.monitor.connectedFlag !== MonLastConnected);
    var isBreathing = (SimState.monitor.connectedFlag && SimState.resp.monRr > 0 && SimState.resp.monTv > 0);
    var curExpValid = IsBreathDataValid();
    var expValidChanged = (monState && (monState.lastExpValid !== curExpValid || monState.lastFaultGasOff !== faultGasOff));
    if (monState) {
        monState.lastExpValid = curExpValid;
        monState.lastFaultGasOff = faultGasOff;
    }

    if (forceAll || connChanged || expValidChanged || (!isBreathing && SimState.case.timeInSec >= MonNextAgmTime)) {
        RefreshAgmDisplay();
        MonNextAgmTime = SimState.case.timeInSec + 4;
    }
    if (forceAll || connChanged || expValidChanged || (!isBreathing && SimState.case.timeInSec >= MonNextSpiroTime)) {
        RefreshSpiroDisplay();
        MonNextSpiroTime = SimState.case.timeInSec + 3;
    }
    MonLastConnected = SimState.monitor.connectedFlag;

    var lastShownTemp = parseFloat($("txtTemperature").innerHTML);
    if (faultTempOff) {
        $("txtTemperature").show();
        $("txtTemperature").innerHTML = "--.-";
    } else if (forceAll || SimState.case.timeInSec >= MonNextTempTime || isNaN(lastShownTemp) || Math.abs(SimState.hemo.temperature - lastShownTemp) >= 0.2) {
        $("txtTemperature").show();
        $("txtTemperature").innerHTML = SimState.hemo.temperature.toFixed(1);
        MonNextTempTime = SimState.case.timeInSec + 12;
    }
    if (typeof RefreshCeCpStrip === "function" && SimState && SimState.ui && SimState.ui.activeTab === "drugs" && SimState.drugs && SimState.drugs.ceStripOpen) {
        RefreshCeCpStrip();
    }
}


// 4. CANVAS SCALING, SCROLLING + CUSTOM SELECT WIDGETS


function MakeSharpContext(id) {
    var c = $(id);
    var uiScale = (typeof CurrentUiScale === "number" && CurrentUiScale > 0) ? CurrentUiScale : 1;
    var dpr = Math.min(4, Math.max(2, (window.devicePixelRatio || 1) * uiScale));
    var w = c.width;
    var h = c.height;
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
    var ctx = c.getContext("2d");
    ctx.scale(dpr, dpr);
    return ctx;
}

function CreateScroller(wrapper) {
    var el = $(wrapper);
    if (el) { el.classList.add("desktopScroll"); }
}
function RefreshScroller() {}

function FitSimulatorToViewport() {
    var el = $("divFullScreen");
    if (!el) return;
    var vw = window.innerWidth || document.documentElement.clientWidth || 1024;
    var vh = window.innerHeight || document.documentElement.clientHeight || 580;
    var sx = (vw - 24) / 1024;
    var sy = (vh - 24) / 580;
    CurrentUiScale = Math.max(0.65, Math.min(2.2, Math.min(sx, sy)));
    el.style.transformOrigin = "center center";
    el.style.transform = "scale(" + CurrentUiScale.toFixed(4) + ")";
    if (typeof MonitorGl !== "undefined" && MonitorGl && typeof MonitorGl.SyncSize === "function") {
        MonitorGl.SyncSize();
    }
}

function EnableWheelScrub(selId) {
    var el = $(selId);
    if (!el) return;
    var target = (el.parentElement && el.parentElement.id && el.parentElement.id.indexOf("div") === 0) ? el.parentElement : el;
    target.addEventListener("wheel", function (e) {
        if (el.disabled) return;
        e.preventDefault();
        e.stopPropagation();
        if (e.deltaY === 0) return;
        var dir = (e.deltaY < 0) ? 1 : -1;
        var nextIdx = el.selectedIndex + dir;
        while (nextIdx >= 0 && nextIdx < el.options.length && el.options[nextIdx].disabled) {
            nextIdx += dir;
        }
        if (nextIdx >= 0 && nextIdx < el.options.length) {
            el.selectedIndex = nextIdx;
            el.dispatchEvent(new Event("change", { bubbles: true }));
        }
        if (window.scrollY !== 0 || window.scrollX !== 0) {
            window.scrollTo(0, 0);
        }
    }, { passive: false });
}

function InitCustomSelects() {
    var activeSelect = null;
    var activeAnchor = null;
    var popup = null;

    function closePopup() {
        if (popup && popup.parentNode) { popup.parentNode.removeChild(popup); }
        if (activeAnchor && activeAnchor.classList) activeAnchor.classList.remove("open");
        popup = null;
        activeSelect = null;
        activeAnchor = null;
    }

    function openPopup(sel, anchorEl) {
        closePopup();
        if (!sel || !sel.options || sel.options.length === 0) return;
        activeSelect = sel;
        activeAnchor = anchorEl || sel;
        if (anchorEl && anchorEl.classList) anchorEl.classList.add("open");

        popup = document.createElement("div");
        popup.id = "customSelectPopup";

        var showDrugIso = (sel.id === "selDrugList" || sel.classList.contains("qe-drug-sel"));

        for (var i = 0; i < sel.options.length; i++) {
            (function (idx) {
                var isDisabled = !!sel.options[idx].disabled;
                var isPlaceholder = (sel.id === "selDrugList" && (sel.options[idx].value === "0" || idx === 0));
                var hasIso = (showDrugIso && !isPlaceholder && typeof BuildIsoStyleInfo === "function");
                var opt = document.createElement("div");
                opt.className = "csp-opt" + (idx === sel.selectedIndex ? " selected" : "") + (isDisabled ? " disabled" : "") + (hasIso ? " csp-opt-iso" : "");
                if (isDisabled) {
                    opt.style.opacity = "0.45";
                    opt.style.cursor = "default";
                }
                if (hasIso) {
                    var isoKey = sel.options[idx].value;
                    if (sel.id === "selDrugList") {
                        var dIdx = parseInt(sel.options[idx].value, 10);
                        isoKey = (typeof DrugInfo !== "undefined" && DrugInfo.Drugs && DrugInfo.Drugs[dIdx])
                            ? DrugInfo.Drugs[dIdx].nameStr
                            : sel.options[idx].text;
                    }
                    var isoInfo = BuildIsoStyleInfo(isoKey);
                    var sw = document.createElement("span");
                    sw.className = "csp-iso-swatch";
                    sw.style.backgroundColor = isoInfo.swatchBgColor;
                    sw.style.backgroundImage = isoInfo.swatchBgImage;
                    var txtSpan = document.createElement("span");
                    txtSpan.className = "csp-opt-txt";
                    txtSpan.textContent = sel.options[idx].text;
                    opt.appendChild(sw);
                    opt.appendChild(txtSpan);
                } else {
                    opt.textContent = sel.options[idx].text;
                }
                opt.addEventListener("mouseenter", function () {
                    if (isDisabled) return;
                    var prev = popup.querySelector(".csp-opt.selected");
                    if (prev) prev.classList.remove("selected");
                    opt.classList.add("selected");
                });
                opt.addEventListener("mousedown", function (e) {
                    e.preventDefault();
                    e.stopPropagation();
                    if (isDisabled) return;
                    var changed = (sel.selectedIndex !== idx);
                    var targetAnchor = activeAnchor;
                    sel.selectedIndex = idx;
                    if (targetAnchor && targetAnchor.querySelector) {
                        var lbl = targetAnchor.querySelector(".cst-label");
                        if (lbl) lbl.textContent = sel.options[idx].text;
                    }
                    closePopup();
                    if (changed) {
                        sel.dispatchEvent(new Event("change", { bubbles: true }));
                    }
                });
                popup.appendChild(opt);
            })(i);
        }

        var typoSrc = (activeAnchor && activeAnchor.querySelector && activeAnchor.querySelector(".cst-label")) || activeAnchor || sel;
        if (window.getComputedStyle && typoSrc) {
            var cs = window.getComputedStyle(typoSrc);
            if (cs) {
                popup.style.fontSize = cs.fontSize;
                popup.style.fontFamily = cs.fontFamily;
                popup.style.fontWeight = cs.fontWeight;
            }
        }
        popup.style.width = "max-content";
        document.body.appendChild(popup);

        var rect = activeAnchor.getBoundingClientRect();
        var s = CurrentUiScale || 1;
        var baseW = rect.width / s;
        var maxAllowW = Math.max(baseW, (window.innerWidth - 16) / s);
        var popW = (sel.id === "caseList" || sel.id === "selDrugList" || sel.classList.contains("qe-drug-sel"))
            ? Math.max(baseW, Math.ceil(popup.scrollWidth) + 8)
            : baseW;
        popW = Math.min(popW, maxAllowW);
        popup.style.width = popW + "px";

        var spaceBelow = (window.innerHeight - rect.bottom - 8) / s;
        var spaceAbove = (rect.top - 8) / s;
        var maxH = 380;

        if (spaceBelow < 200 && spaceAbove > spaceBelow) {
            popup.style.transformOrigin = "bottom left";
            popup.style.maxHeight = Math.min(maxH, spaceAbove) + "px";
            popup.style.bottom = (window.innerHeight - rect.top + 1) + "px";
            popup.style.top = "auto";
        } else {
            popup.style.transformOrigin = "top left";
            popup.style.maxHeight = Math.min(maxH, Math.max(120, spaceBelow)) + "px";
            popup.style.top = (rect.bottom + 1) + "px";
            popup.style.bottom = "auto";
        }

        popup.style.transform = "scale(" + s.toFixed(4) + ")";
        var left = Math.min(rect.left, window.innerWidth - popW * s - 8);
        popup.style.left = Math.max(8, left) + "px";

        var selEl = popup.querySelector(".csp-opt.selected");
        if (selEl) {
            popup.scrollTop = Math.max(0, selEl.offsetTop - popup.clientHeight / 2 + selEl.offsetHeight / 2);
        }
    }

    document.addEventListener("mousedown", function (e) {
        if (popup && (e.target === popup || popup.contains(e.target))) return;
        var trig = (e.target && e.target.closest) ? e.target.closest(".custom-select-trigger") : null;
        if (trig && e.button === 0 && !trig.disabled) {
            var targetId = trig.getAttribute("data-for");
            var targetSel = targetId ? document.getElementById(targetId) : null;
            if (targetSel && !targetSel.disabled) {
                e.preventDefault();
                if (activeSelect === targetSel) closePopup();
                else openPopup(targetSel, trig);
                return;
            }
        }
        var sel = e.target && e.target.tagName === "SELECT" ? e.target : null;
        if (sel && e.button === 0 && !sel.disabled && !sel.multiple && sel.size <= 1) {
            e.preventDefault();
            if (activeSelect === sel) closePopup();
            else openPopup(sel, sel);
            return;
        }
        closePopup();
    }, true);

    document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && popup) closePopup();
    });
    window.addEventListener("blur", closePopup);
    window.addEventListener("resize", closePopup);
}


// 5. BOOTSTRAP + WORKSTATION EVENT WIRING


function CloseOverflowMenu() {
    var m = $("divOverflowMenu");
    if (m) m.style.display = "none";
}

/**
 * Initializes the workstation DOM, canvases, machine controls, and WebGL monitor overlay.
 */
function BootAnesthSim() {
    $("divErrorScreen").hide();
    $("divFullScreen").show();
    InitializeHemoWaveforms();
    FitSimulatorToViewport();

    SimState.canvas.hemoContext = MakeSharpContext("canvasHemo");
    SimState.canvas.hemoContext.lineWidth = 1.25;
    SimState.canvas.hemoContext.lineCap = "round";
    SimState.canvas.hemoContext.lineJoin = "round";

    SimState.canvas.respContext = MakeSharpContext("canvasResp");
    SimState.canvas.respContext.strokeStyle = "#7CE8FF";
    SimState.canvas.respContext.lineWidth = 1.25;
    SimState.canvas.respContext.lineCap = "round";
    SimState.canvas.respContext.lineJoin = "round";

    // Header actions
    $("btnTime").observe("click", ClickBtnTime);
    $("btnCaseHelp").observe("click", function () {
        if (typeof ToggleOverlay === "function") ToggleOverlay("help");
    });
    $("btnResuscitate").observe("click", function () {
        if (typeof ToggleOverlay === "function") ToggleOverlay("resus");
    });

    // Overflow Menu
    var btnOverflow = $("btnOverflowMenu");
    var overflowMenu = $("divOverflowMenu");
    if (btnOverflow && overflowMenu) {
        btnOverflow.observe("click", function (e) {
            if (e) e.stopPropagation();
            var isOpen = (overflowMenu.style.display === "none");
            if (isOpen) {
                var po = $("divPauseOverlay");
                var pausedNow = Boolean(po && po.style.display !== "none");
                if ($("menuNewCase")) $("menuNewCase").disabled = pausedNow;
                if ($("menuCareerLogbook")) $("menuCareerLogbook").disabled = pausedNow;
                if ($("menuDebriefCase")) $("menuDebriefCase").disabled = pausedNow;
            }
            overflowMenu.style.display = isOpen ? "flex" : "none";
        });
        document.addEventListener("click", function (e) {
            if (overflowMenu.style.display !== "none" && !overflowMenu.contains(e.target) && e.target !== btnOverflow) {
                overflowMenu.style.display = "none";
            }
        });
    }

    if ($("menuNewCase")) {
        $("menuNewCase").observe("click", function () {
            var po = $("divPauseOverlay");
            if (po && po.style.display !== "none") {
                CloseOverflowMenu();
                return;
            }
            CloseOverflowMenu();
            if (SimState.case.running && (!SimState.case.currentState || SimState.case.currentState.finalState === 0)) {
                if (typeof OpenOverlay === "function") OpenOverlay("newcase");
            } else {
                ClickBtnStartNewCase();
            }
        });
    }
    if ($("menuExamMode")) {
        $("menuExamMode").observe("click", function () {
            CloseOverflowMenu();
            if (SimState && SimState.ui) {
                SimState.ui.examMode = !SimState.ui.examMode;
                SyncExamModeVisibility();
            }
        });
    }
    if ($("menuSpo2Tone")) {
        $("menuSpo2Tone").observe("click", function () {
            CloseOverflowMenu();
            PlaySound();
        });
    }
    if ($("menuCareerLogbook")) {
        $("menuCareerLogbook").observe("click", function () {
            var po = $("divPauseOverlay");
            if (po && po.style.display !== "none") {
                CloseOverflowMenu();
                return;
            }
            CloseOverflowMenu();
            if (typeof OpenOverlay === "function") OpenOverlay("logbook");
        });
    }
    if ($("menuCrisisCards")) {
        $("menuCrisisCards").observe("click", function () {
            var po = $("divPauseOverlay");
            if (po && po.style.display !== "none") {
                CloseOverflowMenu();
                return;
            }
            CloseOverflowMenu();
            if (typeof ToggleOverlay === "function") ToggleOverlay("cards");
        });
    }
    if ($("menuSettings")) {
        $("menuSettings").observe("click", function () {
            var po = $("divPauseOverlay");
            if (po && po.style.display !== "none") {
                CloseOverflowMenu();
                return;
            }
            CloseOverflowMenu();
            if (typeof ToggleOverlay === "function") ToggleOverlay("settings");
        });
    }
    if ($("menuDebriefCase")) {
        $("menuDebriefCase").observe("click", function () {
            var po = $("divPauseOverlay");
            if (po && po.style.display !== "none") {
                CloseOverflowMenu();
                return;
            }
            CloseOverflowMenu();
            if (SimState.case.running && typeof ShowDebriefOverlay === "function") {
                ShowDebriefOverlay();
            }
        });
    }

    // 4 Workflow Tabs
    [["tabAirway", "airway"], ["tabDrugs", "drugs"], ["tabChart", "chart"], ["tabOr", "or"]].forEach(function (pair) {
        var btn = $(pair[0]);
        if (btn) {
            btn.observe("click", function () {
                if (btn.disabled) return;
                if (typeof SwitchWorkspaceTab === "function") SwitchWorkspaceTab(pair[1]);
            });
        }
    });

    // Quick Dock View Log + Bag button
    if ($("btnDockViewLog")) {
        $("btnDockViewLog").observe("click", function () {
            if (!SimState.case.running) return;
            if (typeof CloseOverlay === "function") CloseOverlay();
            if (typeof SwitchWorkspaceTab === "function") SwitchWorkspaceTab("chart", "log");
        });
    }
    if ($("btnQuickBag")) {
        $("btnQuickBag").observe("click", function () {
            if (!SimState.case.running || SimState.vent.breathModeStr !== "bagControl") return;
            UserManualBreathPending = true;
            SimState.ui.caseLogStr2 += "Manual bag breath delivered.\n";
            if (typeof RecordEvent === "function") RecordEvent("Bag Breath", "vent");
        });
    }
    if ($("btnEditQuickMeds")) {
        $("btnEditQuickMeds").observe("click", function () {
            if (typeof ToggleQuickEditPopover === "function") ToggleQuickEditPopover();
        });
    }

    // Monitor + Gas Controls
    $("btnGo").observe("click", GoNbp);
    $("selNbpInterval").observe("change", SetNbpInterval);
    SimState.monitor.nbpInterval = parseFloat($("selNbpInterval").value) || 0;
    SimState.monitor.nbpTimer = Math.round(SimState.monitor.nbpInterval * 60);

    $("btnPlaySound").observe("click", PlaySound);
    if ($("btnHeaderTone")) { $("btnHeaderTone").observe("click", PlaySound); }
    if ($("btnAudioPause")) { $("btnAudioPause").observe("click", AcknowledgeAlarms); }
    SyncToneUiLabels();

    InitA500GasMixer();

    CreateDropListVapAmount($("divVaporizer"));
    $("selVapAmount").observe("change", SetVapAmount);
    $("selVaporizer").observe("change", ChangeVaporizer);
    ChangeVaporizer();

    EnableWheelScrub("selSetO2");
    EnableWheelScrub("selTotalFgf");
    EnableWheelScrub("selVapAmount");
    InitCustomSelects();

    $("btnPlaySound").hide();
    ["pointerdown", "pointerup", "click", "keydown"].forEach(function (evtName) {
        document.addEventListener(evtName, function () {
            if (typeof IsSimPaused === "function" && IsSimPaused()) return;
            if (typeof EnsureAudioCtx === "function" && (!SynthAudioCtx || SynthAudioCtx.state === "suspended")) {
                EnsureAudioCtx();
            }
        }, true);
    });
    LoadWorkstationSettings();
    document.addEventListener("keydown", HandleWorkstationShortcut);

    $("btnGo").hide();
    $("selNbpInterval").hide();
    $("btnGo").className = "clsButtonEnabled";

    FitSimulatorToViewport();
    if (typeof MonitorGl !== "undefined" && MonitorGl && typeof MonitorGl.Init === "function") {
        MonitorGl.Init();
    }
    if (typeof SyncAnesthesiaMachineUI === "function") {
        SyncAnesthesiaMachineUI();
    }
    ShowNewCaseScreen();
}

var WORKSTATION_SETTINGS_KEY = "anesthSimSettings_v1";

/**
 * Loads persisted workstation settings such as keyboard shortcut enablement.
 */
function LoadWorkstationSettings() {
    if (!SimState || !SimState.ui) return;
    try {
        var raw = localStorage.getItem(WORKSTATION_SETTINGS_KEY);
        if (!raw) return;
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed.shortcutsEnabled === "boolean") {
            SimState.ui.shortcutsEnabled = parsed.shortcutsEnabled;
        }
    } catch (e) { }
}

/**
 * Persists workstation settings under a dedicated versioned localStorage key.
 */
function SaveWorkstationSettings() {
    if (!SimState || !SimState.ui) return;
    try {
        localStorage.setItem(WORKSTATION_SETTINGS_KEY, JSON.stringify({
            shortcutsEnabled: SimState.ui.shortcutsEnabled !== false
        }));
    } catch (e) { }
}

/**
 * Handles OR workstation keyboard shortcuts when focus is outside form fields.
 * @param {KeyboardEvent} e Keydown event from document listener.
 */
function HandleWorkstationShortcut(e) {
    if (!e || e.ctrlKey || e.metaKey || e.altKey) return;
    if (SimState && SimState.ui && SimState.ui.shortcutsEnabled === false) return;
    var t = e.target;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;

    var key = e.key || "";
    var lower = key.toLowerCase();
    var running = Boolean(SimState && SimState.case && SimState.case.running);
    var po = $("divPauseOverlay");
    var pausedOverlayOpen = Boolean(po && po.style.display !== "none");

    if (e.code === "Space" && running) {
        e.preventDefault();
        if (typeof ClickBtnTime === "function") ClickBtnTime();
        return;
    }
    if (pausedOverlayOpen) return;

    if (lower === "a" && running) {
        e.preventDefault();
        if (typeof AcknowledgeAlarms === "function") AcknowledgeAlarms();
        return;
    }
    if (lower === "b" && running) {
        var btnGo = $("btnGo");
        if (btnGo && !btnGo.disabled && btnGo.style.display !== "none" && typeof GoNbp === "function") {
            e.preventDefault();
            GoNbp();
        }
        return;
    }
    if ((key === "?" || lower === "h") && running) {
        e.preventDefault();
        if (typeof ToggleOverlay === "function") ToggleOverlay("help");
        return;
    }
    if (e.shiftKey && lower === "c") {
        e.preventDefault();
        if (typeof ToggleOverlay === "function") ToggleOverlay("cards");
        return;
    }
    if (e.shiftKey && lower === "r" && running) {
        e.preventDefault();
        if (typeof ToggleOverlay === "function") ToggleOverlay("resus");
        return;
    }
    if (running && !e.shiftKey && (lower === "q" || lower === "w" || lower === "e" || lower === "r")) {
        e.preventDefault();
        var tabMap = { q: "airway", w: "drugs", e: "chart", r: "or" };
        if (typeof SwitchWorkspaceTab === "function") SwitchWorkspaceTab(tabMap[lower]);
        return;
    }
    if (running && !e.shiftKey && key >= "1" && key <= "5") {
        var slotIdx = parseInt(key, 10) - 1;
        var slotBtn = $("btnQuickDrug" + slotIdx);
        if (slotBtn && !slotBtn.disabled) {
            e.preventDefault();
            slotBtn.click();
        }
    }
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", BootAnesthSim);
} else {
    BootAnesthSim();
}

window.addEventListener("load", FitSimulatorToViewport);
window.addEventListener("resize", FitSimulatorToViewport);
