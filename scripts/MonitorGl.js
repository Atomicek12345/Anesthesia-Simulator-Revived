"use strict";

var MonitorGl = (function () {
    var LOGICAL_W = 320;
    var FULL_W = 470;
    var LOGICAL_H = 426;
    var HEMO_H = 352;
    var MAX_SEGS = 1600;
    var MAX_LINE_VERTS = MAX_SEGS * 6;
    var MAX_FILL_VERTS = MAX_SEGS * 6;
    var MAX_GRID_VERTS = 64 * 6;

    var LINE_VS =
        "attribute vec2 a_pos;" +
        "attribute vec2 a_p0;" +
        "attribute vec2 a_p1;" +
        "uniform vec2 u_res;" +
        "varying vec2 v_pos;" +
        "varying vec2 v_p0;" +
        "varying vec2 v_p1;" +
        "void main() {" +
        "    v_pos = a_pos;" +
        "    v_p0 = a_p0;" +
        "    v_p1 = a_p1;" +
        "    vec2 ndc = (a_pos / u_res) * 2.0 - 1.0;" +
        "    gl_Position = vec4(ndc.x, -ndc.y, 0.0, 1.0);" +
        "}";

    var LINE_FS =
        "precision highp float;" +
        "uniform float u_pxScale;" +
        "uniform float u_halfWidthPx;" +
        "uniform vec4 u_color;" +
        "uniform vec2 u_gapA;" +
        "uniform vec2 u_gapB;" +
        "varying vec2 v_pos;" +
        "varying vec2 v_p0;" +
        "varying vec2 v_p1;" +
        "void main() {" +
        "    if ((u_gapA.y > u_gapA.x && v_pos.x >= u_gapA.x && v_pos.x < u_gapA.y) ||" +
        "        (u_gapB.y > u_gapB.x && v_pos.x >= u_gapB.x && v_pos.x < u_gapB.y)) discard;" +
        "    vec2 pa = v_pos - v_p0;" +
        "    vec2 ba = v_p1 - v_p0;" +
        "    float d2 = dot(ba, ba);" +
        "    float h = d2 > 0.00001 ? clamp(dot(pa, ba) / d2, 0.0, 1.0) : 0.0;" +
        "    vec2 diff = pa - ba * h;" +
        "    float distPx = length(diff) * u_pxScale;" +
        "    float cov = 1.0 - smoothstep(u_halfWidthPx - 0.52, u_halfWidthPx + 0.52, distPx);" +
        "    if (cov <= 0.002) discard;" +
        "    float a = cov * u_color.a;" +
        "    gl_FragColor = vec4(u_color.rgb * a, a);" +
        "}";

    var FLAT_VS =
        "attribute vec2 a_pos;" +
        "uniform vec2 u_res;" +
        "void main() {" +
        "    vec2 ndc = (a_pos / u_res) * 2.0 - 1.0;" +
        "    gl_Position = vec4(ndc.x, -ndc.y, 0.0, 1.0);" +
        "}";

    var FLAT_FS =
        "precision mediump float;" +
        "uniform vec4 u_color;" +
        "void main() {" +
        "    gl_FragColor = vec4(u_color.rgb * u_color.a, u_color.a);" +
        "}";

    var state = {
        ready: false,
        failed: false,
        contextLost: false,
        host: null,
        glCanvas: null,
        scaleCanvas: null,
        scaleCtx: null,
        gl: null,
        lineProg: null,
        flatProg: null,
        lineBuf: null,
        fillBuf: null,
        gridBuf: null,
        divBuf: null,
        lineData: new Float32Array(MAX_LINE_VERTS * 6),
        fillData: new Float32Array(MAX_FILL_VERTS * 2),
        gridData: new Float32Array(MAX_GRID_VERTS * 2),
        divData: new Float32Array(12 * 12),
        uLineRes: null,
        uLinePxScale: null,
        uLineHalfW: null,
        uLineColor: null,
        uLineGapA: null,
        uLineGapB: null,
        aLinePos: -1,
        aLineP0: -1,
        aLineP1: -1,
        uFlatRes: null,
        uFlatColor: null,
        aFlatPos: -1,
        pxScale: 1,
        pxScaleY: 1,
        uiScale: 1,
        dpr: 1,
        physW: 0,
        physH: 0,
        scalePhysW: 0,
        lastScaleKey: "",
        colors: null,
        gridVertCount: 0,
        divVertCount: 0,
        divRespVertCount: 0,
        lastGridKey: "",
        lastDivKey: "",
        lastSt: null,
        lastPawBaseY: 67,
        lastPawPxPerCm: 1.5,
        lastPawTopVal: 20,
        lastPawBotVal: 0,
        gapAx0: 0,
        gapAx1: 0,
        gapBx0: 0,
        gapBx1: 0
    };

    /**
     * Parses a CSS hex or rgb color string into normalized RGBA floats.
     * @param {string} raw CSS color value.
     * @param {Array<number>} fallback Fallback RGBA tuple.
     * @param {number} alpha Override alpha channel.
     * @return {Array<number>} Normalized [r, g, b, a] tuple in 0..1.
     */
    function ParseCssColor(raw, fallback, alpha) {
        var s = (raw || "").trim();
        var a = (typeof alpha === "number") ? alpha : 1.0;
        if (s.charAt(0) === "#") {
            var hex = s.slice(1);
            if (hex.length === 3) {
                hex = hex.charAt(0) + hex.charAt(0) + hex.charAt(1) + hex.charAt(1) + hex.charAt(2) + hex.charAt(2);
            }
            if (hex.length === 6) {
                var r = parseInt(hex.slice(0, 2), 16) / 255;
                var g = parseInt(hex.slice(2, 4), 16) / 255;
                var b = parseInt(hex.slice(4, 6), 16) / 255;
                if (isFinite(r) && isFinite(g) && isFinite(b)) return [r, g, b, a];
            }
        }
        var m = s.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
        if (m) {
            return [parseInt(m[1], 10) / 255, parseInt(m[2], 10) / 255, parseInt(m[3], 10) / 255, a];
        }
        return [fallback[0], fallback[1], fallback[2], a];
    }

    /**
     * Reads calibrated Drager-style parameter colors from CSS tokens once at init.
     * Defaults match Infinity M540 VG9.0 QRG pages 13, 15, 18, 22, 23, and 24.
     * @return {object} Map of normalized RGBA tuples for traces and gridlines.
     */
    function BuildColorCache() {
        var cs = (typeof getComputedStyle === "function" && document.documentElement)
            ? getComputedStyle(document.documentElement)
            : null;
        var read = function (name) { return cs ? cs.getPropertyValue(name) : ""; };
        return {
            ecg: ParseCssColor(read("--sig-ecg"), [0.37, 0.88, 0.22], 0.96),
            spo2: ParseCssColor(read("--sig-spo2"), [0.92, 0.93, 0.94], 0.95),
            abp: [1.0, 0.2, 0.2, 1.0],
            pap: ParseCssColor(read("--sig-agm"), [0.95, 0.87, 0.11], 0.96),
            cvp: [0.30, 0.65, 0.94, 0.96],
            co: [0.90, 0.58, 0.24, 0.96],
            co2Stroke: ParseCssColor(read("--sig-agm"), [0.95, 0.87, 0.11], 0.96),
            co2Fill: ParseCssColor(read("--sig-agm"), [0.95, 0.87, 0.11], 0.78),
            pawStroke: ParseCssColor(read("--sig-awp"), [0.56, 0.83, 0.95], 0.96),
            pawFill: ParseCssColor(read("--sig-awp"), [0.56, 0.83, 0.95], 0.70),
            divider: ParseCssColor(read("--border-monitor"), [0.15, 0.16, 0.17], 1.0),
            dividerResp: ParseCssColor(read("--border-monitor-resp"), [0.20, 0.21, 0.22], 1.0),
            grid: [0.54, 0.58, 0.63, 0.075],
            label: "rgba(188, 196, 205, 0.92)",
            labelBg: "rgba(0, 0, 0, 0.88)"
        };
    }

    /**
     * Compiles a single WebGL shader and returns it or null on error.
     * @param {WebGLRenderingContext} gl Active WebGL context.
     * @param {number} type Shader stage constant.
     * @param {string} src GLSL source code.
     * @return {WebGLShader|null} Compiled shader handle.
     */
    function CompileShader(gl, type, src) {
        var sh = gl.createShader(type);
        if (!sh) return null;
        gl.shaderSource(sh, src);
        gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
            gl.deleteShader(sh);
            return null;
        }
        return sh;
    }

    /**
     * Links a vertex and fragment shader pair into a WebGL program.
     * @param {WebGLRenderingContext} gl Active WebGL context.
     * @param {string} vsSrc Vertex shader source.
     * @param {string} fsSrc Fragment shader source.
     * @return {WebGLProgram|null} Linked program handle.
     */
    function CreateProgram(gl, vsSrc, fsSrc) {
        var vs = CompileShader(gl, gl.VERTEX_SHADER, vsSrc);
        var fs = CompileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
        if (!vs || !fs) {
            if (vs) gl.deleteShader(vs);
            if (fs) gl.deleteShader(fs);
            return null;
        }
        var prog = gl.createProgram();
        gl.attachShader(prog, vs);
        gl.attachShader(prog, fs);
        gl.linkProgram(prog);
        gl.deleteShader(vs);
        gl.deleteShader(fs);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
            gl.deleteProgram(prog);
            return null;
        }
        return prog;
    }

    /**
     * Initializes WebGL shaders, buffers, and overlaid native-pixel canvases.
     * Falls back silently to Canvas2D when WebGL is unavailable.
     * @return {boolean} True when WebGL SDF rendering is active.
     */
    function Init() {
        if (state.ready && !state.contextLost) return true;
        if (state.failed) return false;

        var host = document.getElementById("divHemo");
        if (!host) return false;
        state.host = host;

        if (!state.glCanvas) {
            var glC = document.createElement("canvas");
            glC.id = "canvasMonitorGl";
            glC.style.position = "absolute";
            glC.style.left = "0px";
            glC.style.top = "0px";
            glC.style.pointerEvents = "none";
            glC.style.zIndex = "2";
            glC.style.transformOrigin = "0 0";
            glC.style.borderRadius = "0px";
            host.appendChild(glC);
            state.glCanvas = glC;

            glC.addEventListener("webglcontextlost", function (ev) {
                ev.preventDefault();
                state.contextLost = true;
                state.ready = false;
                if (state.glCanvas) state.glCanvas.style.display = "none";
                if (state.scaleCanvas) state.scaleCanvas.style.display = "none";
                SetFallbackCssDividers(false);
            }, false);

            glC.addEventListener("webglcontextrestored", function () {
                state.contextLost = false;
                state.lastScaleKey = "";
                state.lastGridKey = "";
                state.lastDivKey = "";
                if (SetupGlResources()) {
                    state.ready = true;
                    if (state.glCanvas) state.glCanvas.style.display = "block";
                    if (state.scaleCanvas) state.scaleCanvas.style.display = "block";
                    SetFallbackCssDividers(true);
                    SyncSize(true);
                    if (state.lastSt) {
                        RenderFrame(state.lastSt, state.lastPawBaseY, state.lastPawPxPerCm, state.lastPawTopVal, state.lastPawBotVal);
                    } else {
                        DrawDividersOnly();
                    }
                }
            }, false);
        }

        if (!state.scaleCanvas) {
            var scC = document.createElement("canvas");
            scC.id = "canvasMonitorScales";
            scC.style.position = "absolute";
            scC.style.left = "0px";
            scC.style.top = "0px";
            scC.style.pointerEvents = "none";
            scC.style.zIndex = "3";
            scC.style.transformOrigin = "0 0";
            scC.style.borderRadius = "0px";
            host.appendChild(scC);
            state.scaleCanvas = scC;
            state.scaleCtx = scC.getContext("2d");
        }

        if (!state.colors) state.colors = BuildColorCache();

        if (!SetupGlResources()) {
            state.failed = true;
            state.ready = false;
            state.glCanvas.style.display = "none";
            state.scaleCanvas.style.display = "none";
            SetFallbackCssDividers(false);
            return false;
        }

        state.ready = true;
        state.glCanvas.style.display = "block";
        state.scaleCanvas.style.display = "block";
        SetFallbackCssDividers(true);
        ClearFallbackCanvases();
        SyncSize(true);
        DrawDividersOnly();
        return true;
    }

    /**
     * Creates or recreates WebGL context, programs, and vertex buffers.
     * @return {boolean} True when all WebGL objects compiled cleanly.
     */
    function SetupGlResources() {
        var gl = null;
        try {
            var opts = { alpha: true, antialias: false, depth: false, stencil: false, premultipliedAlpha: true, preserveDrawingBuffer: false };
            gl = state.glCanvas.getContext("webgl", opts) || state.glCanvas.getContext("experimental-webgl", opts);
        } catch (err) {
            gl = null;
        }
        if (!gl) return false;

        var lineProg = CreateProgram(gl, LINE_VS, LINE_FS);
        var flatProg = CreateProgram(gl, FLAT_VS, FLAT_FS);
        if (!lineProg || !flatProg) return false;

        state.gl = gl;
        state.lineProg = lineProg;
        state.flatProg = flatProg;

        state.uLineRes = gl.getUniformLocation(lineProg, "u_res");
        state.uLinePxScale = gl.getUniformLocation(lineProg, "u_pxScale");
        state.uLineHalfW = gl.getUniformLocation(lineProg, "u_halfWidthPx");
        state.uLineColor = gl.getUniformLocation(lineProg, "u_color");
        state.uLineGapA = gl.getUniformLocation(lineProg, "u_gapA");
        state.uLineGapB = gl.getUniformLocation(lineProg, "u_gapB");
        state.aLinePos = gl.getAttribLocation(lineProg, "a_pos");
        state.aLineP0 = gl.getAttribLocation(lineProg, "a_p0");
        state.aLineP1 = gl.getAttribLocation(lineProg, "a_p1");

        state.uFlatRes = gl.getUniformLocation(flatProg, "u_res");
        state.uFlatColor = gl.getUniformLocation(flatProg, "u_color");
        state.aFlatPos = gl.getAttribLocation(flatProg, "a_pos");

        state.lineBuf = gl.createBuffer();
        state.fillBuf = gl.createBuffer();
        state.gridBuf = gl.createBuffer();
        state.divBuf = gl.createBuffer();

        gl.bindBuffer(gl.ARRAY_BUFFER, state.lineBuf);
        gl.bufferData(gl.ARRAY_BUFFER, state.lineData.byteLength, gl.DYNAMIC_DRAW);

        gl.bindBuffer(gl.ARRAY_BUFFER, state.fillBuf);
        gl.bufferData(gl.ARRAY_BUFFER, state.fillData.byteLength, gl.DYNAMIC_DRAW);

        gl.bindBuffer(gl.ARRAY_BUFFER, state.gridBuf);
        gl.bufferData(gl.ARRAY_BUFFER, state.gridData.byteLength, gl.DYNAMIC_DRAW);

        gl.bindBuffer(gl.ARRAY_BUFFER, state.divBuf);
        gl.bufferData(gl.ARRAY_BUFFER, state.divData.byteLength, gl.DYNAMIC_DRAW);

        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.disable(gl.DEPTH_TEST);
        gl.clearColor(0, 0, 0, 0);
        return true;
    }

    /**
     * Toggles CSS fallback dividers on canvases and readout tiles when WebGL draws 1px dividers.
     * @param {boolean} glActive True when WebGL overlay handles divider rendering.
     */
    function SetFallbackCssDividers(glActive) {
        var active = Boolean(glActive);
        var hc = document.getElementById("canvasHemo");
        var rc = document.getElementById("canvasResp");
        var hf = document.getElementById("divHemoFieldsets");
        var rf = document.getElementById("divRespFieldset");
        if (hc && hc.classList) hc.classList.toggle("gl-active", active);
        if (rc && rc.classList) rc.classList.toggle("gl-active", active);
        if (hf && hf.classList) hf.classList.toggle("gl-active", active);
        if (rf && rf.classList) rf.classList.toggle("gl-active", active);
    }

    /**
     * Clears underlying Canvas2D fallback canvases when WebGL takes over.
     */
    function ClearFallbackCanvases() {
        if (typeof SimState.canvas.hemoContext !== "undefined" && SimState.canvas.hemoContext) {
            SimState.canvas.hemoContext.clearRect(0, 0, 320, 352);
        }
        if (typeof SimState.canvas.respContext !== "undefined" && SimState.canvas.respContext) {
            SimState.canvas.respContext.clearRect(0, 0, 320, 74);
        }
    }

    /**
     * Counter-scales overlay canvases to match exact native physical screen pixels.
     * @param {boolean} skipRedraw True when called right before RenderFrame.
     */
    function SyncSize(skipRedraw) {
        if (!state.glCanvas || !state.scaleCanvas) return;
        var uiScale = (typeof CurrentUiScale === "number" && CurrentUiScale > 0) ? CurrentUiScale : 1;
        var dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
        var cssW = Math.round(FULL_W * uiScale);
        var cssH = Math.round(LOGICAL_H * uiScale);
        var physW = Math.max(1, Math.round(cssW * dpr));
        var physH = Math.max(1, Math.round(cssH * dpr));
        var scaleCssW = Math.round(LOGICAL_W * uiScale);
        var scalePhysW = Math.max(1, Math.round(scaleCssW * dpr));

        if (physW === state.physW && physH === state.physH && Math.abs(uiScale - state.uiScale) < 0.0005 && dpr === state.dpr) {
            return;
        }
        state.uiScale = uiScale;
        state.dpr = dpr;
        state.physW = physW;
        state.physH = physH;
        state.scalePhysW = scalePhysW;
        state.pxScale = physW / FULL_W;
        state.pxScaleY = physH / LOGICAL_H;
        state.lastScaleKey = "";
        state.lastGridKey = "";
        state.lastDivKey = "";

        var invScale = 1 / uiScale;
        var tx = "scale(" + invScale.toFixed(6) + ")";

        state.glCanvas.style.width = cssW + "px";
        state.glCanvas.style.height = cssH + "px";
        state.glCanvas.style.transform = tx;
        state.glCanvas.width = physW;
        state.glCanvas.height = physH;

        state.scaleCanvas.style.width = scaleCssW + "px";
        state.scaleCanvas.style.height = cssH + "px";
        state.scaleCanvas.style.transform = tx;
        state.scaleCanvas.width = scalePhysW;
        state.scaleCanvas.height = physH;

        if (state.gl) {
            state.gl.viewport(0, 0, physW, physH);
            if (!skipRedraw && state.ready && !state.contextLost) {
                if (state.lastSt) {
                    RenderFrame(state.lastSt, state.lastPawBaseY, state.lastPawPxPerCm, state.lastPawTopVal, state.lastPawBotVal);
                } else {
                    DrawDividersOnly();
                }
            }
        }
    }

    /**
     * Computes live vertical scale reference lines for calibrated lanes only.
     * @param {string} p1Mode Active P1 display mode.
     * @param {number} pawBaseY Logical Paw baseline Y within the Resp lane.
     * @param {number} pawPxPerCm Pixels per cmH2O for active Paw trace.
     * @param {number} pawTopVal Top Paw scale division value in cmH2O.
     * @return {object} Array descriptor of faint hairline rows and margin labels.
     */
    function ComputeScaleSpec(p1Mode, pawBaseY, pawPxPerCm, pawTopVal, pawBotVal) {
        var ecgBaseII = (typeof EcgIIBaseline === "number") ? EcgIIBaseline : 34;
        var ecgBaseV5 = (typeof EcgV5Baseline === "number") ? EcgV5Baseline : 81;
        var p1Base = (typeof P1Baseline === "number") ? P1Baseline : 166;
        var co2Base = (typeof CO2Baseline === "number") ? CO2Baseline : 338;
        var pawBase = HEMO_H + pawBaseY;
        var botVal = (typeof pawBotVal === "number") ? pawBotVal : 0;

        var co2TopY = co2Base - (50 * (32.5 / 48.0));
        var pawTopY = pawBase - pawPxPerCm * pawTopVal;
        var pawBotY = pawBase - pawPxPerCm * botVal;

        var p1TopLabel = "";
        var p1MidLabel = "";
        var p1TopY = 108;
        if (p1Mode === "abp") {
            p1TopLabel = "160";
            p1MidLabel = "80";
            p1TopY = 108;
        } else if (p1Mode === "pap") {
            p1TopLabel = "30";
            p1MidLabel = "15";
            p1TopY = 112;
        } else if (p1Mode === "cvp" || p1Mode === "pawp") {
            p1TopLabel = "15";
            p1MidLabel = "";
            p1TopY = 118;
        }

        return {
            ecgBaseII: ecgBaseII,
            ecgBaseV5: ecgBaseV5,
            p1Mode: p1Mode,
            p1Base: p1Base,
            p1TopY: p1TopY,
            p1TopLabel: p1TopLabel,
            p1MidLabel: p1MidLabel,
            co2Base: co2Base,
            co2TopY: co2TopY,
            pawBase: pawBase,
            pawTopY: pawTopY,
            pawTopVal: pawTopVal,
            pawBotY: pawBotY,
            pawBotVal: botVal
        };
    }

    /**
     * Appends one 1-physical-pixel horizontal hairline quad snapped to pixel center.
     * @param {Float32Array} out Destination vertex buffer.
     * @param {number} idx Current float write index.
     * @param {number} x0 Left logical X.
     * @param {number} x1 Right logical X.
     * @param {number} y Logical Y coordinate.
     * @param {number} pxScale Physical pixels per logical pixel.
     * @return {number} Updated float write index.
     */
    function PushHairlineQuad(out, idx, x0, x1, y, pxScale) {
        var halfLogical = 0.5 / pxScale;
        var yCenter = (Math.floor(y * pxScale) + 0.5) / pxScale;
        var y0 = yCenter - halfLogical;
        var y1 = yCenter + halfLogical;
        out[idx] = x0; out[idx + 1] = y0;
        out[idx + 2] = x1; out[idx + 3] = y0;
        out[idx + 4] = x0; out[idx + 5] = y1;
        out[idx + 6] = x1; out[idx + 7] = y0;
        out[idx + 8] = x1; out[idx + 9] = y1;
        out[idx + 10] = x0; out[idx + 11] = y1;
        return idx + 12;
    }

    /**
     * Rebuilds 1-physical-pixel lane divider lines snapped across the full monitor width.
     */
    function UpdateLaneDividers() {
        var psY = state.pxScaleY || state.pxScale;
        var key = "phys1|" + state.physW + "|" + state.physH;
        if (key === state.lastDivKey) return;
        state.lastDivKey = key;

        var out = state.divData;
        var idx = 0;
        idx = PushHairlineQuad(out, idx, 0, FULL_W, 99.5, psY);
        idx = PushHairlineQuad(out, idx, 0, FULL_W, 183.5, psY);
        idx = PushHairlineQuad(out, idx, 0, FULL_W, 267.5, psY);
        idx = PushHairlineQuad(out, idx, 0, FULL_W, 351.5, psY);
        state.divVertCount = idx / 2;

        idx = PushHairlineQuad(out, idx, 0, FULL_W, 425.5, psY);
        state.divRespVertCount = (idx / 2) - state.divVertCount;

        var gl = state.gl;
        gl.bindBuffer(gl.ARRAY_BUFFER, state.divBuf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, out.subarray(0, idx));
    }

    /**
     * Clears the WebGL canvas and renders only the 1-physical-pixel lane dividers.
     */
    function DrawDividersOnly() {
        const gl = state.gl;
        if (!state.ready || state.contextLost || !gl) return;
        UpdateLaneDividers();
        gl.disable(gl.SCISSOR_TEST);
        gl.clear(gl.COLOR_BUFFER_BIT);
        if (state.divVertCount <= 0) return;
        gl.useProgram(state.flatProg);
        gl.uniform2f(state.uFlatRes, FULL_W, LOGICAL_H);
        gl.enableVertexAttribArray(state.aFlatPos);
        gl.bindBuffer(gl.ARRAY_BUFFER, state.divBuf);
        gl.vertexAttribPointer(state.aFlatPos, 2, gl.FLOAT, false, 8, 0);
        const dc = state.colors.divider;
        gl.uniform4f(state.uFlatColor, dc[0], dc[1], dc[2], dc[3]);
        gl.drawArrays(gl.TRIANGLES, 0, state.divVertCount);
        if (state.divRespVertCount > 0) {
            const dr = state.colors.dividerResp;
            gl.uniform4f(state.uFlatColor, dr[0], dr[1], dr[2], dr[3]);
            gl.drawArrays(gl.TRIANGLES, state.divVertCount, state.divRespVertCount);
        }
        gl.disableVertexAttribArray(state.aFlatPos);
    }

    /**
     * Rebuilds whisper-faint solid hairline scale lines for P1, CO2, and Paw lanes only.
     * @param {object} spec Scale division specification.
     */
    function UpdateGridGeometry(spec) {
        var ps = state.pxScaleY || state.pxScale;
        var key = spec.p1Mode + "|" + Math.round(spec.pawBase * 10) + "|" + Math.round(spec.pawTopY * 10) + "|" + Math.round(spec.pawBotY * 10) + "|" + state.physH;
        if (key === state.lastGridKey) return;
        state.lastGridKey = key;

        var out = state.gridData;
        var idx = 0;
        var leftX = 0.5;
        var rightX = LOGICAL_W - 2;

        if (spec.p1Mode === "abp" || spec.p1Mode === "pap" || spec.p1Mode === "cvp" || spec.p1Mode === "pawp") {
            idx = PushHairlineQuad(out, idx, leftX, rightX, spec.p1Base, ps);
            idx = PushHairlineQuad(out, idx, leftX, rightX, spec.p1TopY, ps);
            if (spec.p1MidLabel) {
                idx = PushHairlineQuad(out, idx, leftX, rightX, 0.5 * (spec.p1Base + spec.p1TopY), ps);
            }
        }

        idx = PushHairlineQuad(out, idx, leftX, rightX, spec.co2Base, ps);
        idx = PushHairlineQuad(out, idx, leftX, rightX, spec.co2TopY, ps);

        idx = PushHairlineQuad(out, idx, leftX, rightX, spec.pawBase, ps);
        if (spec.pawTopY >= HEMO_H + 3) {
            idx = PushHairlineQuad(out, idx, leftX, rightX, spec.pawTopY, ps);
        }
        if (spec.pawBotVal < 0 && spec.pawBotY <= LOGICAL_H - 3) {
            idx = PushHairlineQuad(out, idx, leftX, rightX, spec.pawBotY, ps);
        }

        state.gridVertCount = idx / 2;
        var gl = state.gl;
        gl.bindBuffer(gl.ARRAY_BUFFER, state.gridBuf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, out.subarray(0, idx));
    }

    /**
     * Draws crisp scale labels with dark cutout backing above filled CO2, Paw, and P1 traces.
     * @param {object} spec Scale division specification.
     */
    function UpdateScaleLabels(spec) {
        var ctx = state.scaleCtx;
        if (!ctx) return;
        var key = spec.p1Mode + "|" + spec.pawTopVal + "|" + spec.pawBotVal + "|" + Math.round(spec.pawBase * 10) + "|" + Math.round(spec.pawTopY * 10) + "|" + Math.round(spec.pawBotY * 10) + "|" + state.scalePhysW + "|" + state.physH;
        if (key === state.lastScaleKey) return;
        state.lastScaleKey = key;

        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, state.scalePhysW || state.physW, state.physH);
        var psX = (state.scalePhysW || state.physW) / LOGICAL_W;
        var psY = state.pxScaleY || state.pxScale;
        ctx.scale(psX, psY);

        ctx.font = "500 7.5px 'IBM Plex Mono', monospace";
        ctx.textBaseline = "middle";
        ctx.textAlign = "left";

        var lblCol = state.colors.label;
        var bgCol = state.colors.labelBg;

        var drawScaleLabel = function (text, labelY) {
            var tw = ctx.measureText(text).width;
            ctx.fillStyle = bgCol;
            ctx.fillRect(4.5, labelY - 4.2, tw + 2.5, 8.4);
            ctx.fillStyle = lblCol;
            ctx.fillText(text, 5.5, labelY);
        };

        if (spec.p1Mode === "abp" || spec.p1Mode === "pap" || spec.p1Mode === "cvp" || spec.p1Mode === "pawp") {
            drawScaleLabel(spec.p1TopLabel, spec.p1TopY);
            drawScaleLabel("0", spec.p1Base);
        }

        drawScaleLabel("50", spec.co2TopY);
        drawScaleLabel("0", spec.co2Base);

        if (spec.pawTopY >= HEMO_H + 3) {
            drawScaleLabel(String(spec.pawTopVal), Math.max(HEMO_H + 7, spec.pawTopY));
        }
        drawScaleLabel("0", spec.pawBase);
        if (spec.pawBotVal < 0 && spec.pawBotY <= LOGICAL_H - 3) {
            drawScaleLabel(String(spec.pawBotVal), Math.min(LOGICAL_H - 6, spec.pawBotY));
        }
    }

    /**
     * Emits one capsule quad into the preallocated line vertex array.
     * @param {Float32Array} out Destination vertex buffer.
     * @param {number} idx Current float write index.
     * @param {number} x0 Segment start X.
     * @param {number} y0 Segment start Y.
     * @param {number} x1 Segment end X.
     * @param {number} y1 Segment end Y.
     * @param {number} pad Bounding box expansion in logical units.
     * @return {number} Updated float write index.
     */
    function PushLineSeg(out, idx, x0, y0, x1, y1, pad) {
        var minX = (x0 < x1 ? x0 : x1) - pad;
        var maxX = (x0 > x1 ? x0 : x1) + pad;
        var minY = (y0 < y1 ? y0 : y1) - pad;
        var maxY = (y0 > y1 ? y0 : y1) + pad;

        out[idx] = minX; out[idx + 1] = minY; out[idx + 2] = x0; out[idx + 3] = y0; out[idx + 4] = x1; out[idx + 5] = y1;
        out[idx + 6] = maxX; out[idx + 7] = minY; out[idx + 8] = x0; out[idx + 9] = y0; out[idx + 10] = x1; out[idx + 11] = y1;
        out[idx + 12] = minX; out[idx + 13] = maxY; out[idx + 14] = x0; out[idx + 15] = y0; out[idx + 16] = x1; out[idx + 17] = y1;

        out[idx + 18] = maxX; out[idx + 19] = minY; out[idx + 20] = x0; out[idx + 21] = y0; out[idx + 22] = x1; out[idx + 23] = y1;
        out[idx + 24] = maxX; out[idx + 25] = maxY; out[idx + 26] = x0; out[idx + 27] = y0; out[idx + 28] = x1; out[idx + 29] = y1;
        out[idx + 30] = minX; out[idx + 31] = maxY; out[idx + 32] = x0; out[idx + 33] = y0; out[idx + 34] = x1; out[idx + 35] = y1;
        return idx + 36;
    }

    /**
     * Uploads and renders a contiguous sub-pixel sweep trace using the SDF line shader.
     * @param {Float32Array} bufX Logical X buffer.
     * @param {Float32Array} bufY Logical Y buffer.
     * @param {Uint8Array} validBuf Validity mask.
     * @param {number} count Number of ring slots.
     * @param {number} yOffset Vertical lane offset in logical units.
     * @param {Array<number>} rgba Normalized RGBA color tuple.
     * @param {number} halfWidthPx Capsule half-width in physical pixels.
     */
    function DrawSdfTrace(bufX, bufY, validBuf, count, yOffset, rgba, halfWidthPx) {
        var out = state.lineData;
        var idx = 0;
        var pad = (halfWidthPx + 1.2) / state.pxScale;
        var maxIdx = (MAX_LINE_VERTS - 6) * 6;
        for (var i = 0; i < count - 1; i++) {
            if (!validBuf[i] || !validBuf[i + 1]) continue;
            var x0 = bufX[i];
            var x1 = bufX[i + 1];
            if (x1 < x0 || (x1 - x0) > 6.0) continue;
            idx = PushLineSeg(out, idx, x0, bufY[i] + yOffset, x1, bufY[i + 1] + yOffset, pad);
            if (idx > maxIdx) break;
        }
        if (idx === 0) return;

        var gl = state.gl;
        gl.bindBuffer(gl.ARRAY_BUFFER, state.lineBuf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, out.subarray(0, idx));
        gl.uniform4f(state.uLineColor, rgba[0], rgba[1], rgba[2], rgba[3]);
        gl.uniform1f(state.uLineHalfW, halfWidthPx);
        gl.drawArrays(gl.TRIANGLES, 0, idx / 6);
    }

    /**
     * Computes sweep-erase gap intervals in logical X without allocating objects.
     * @param {Float32Array} bufX Logical X buffer.
     * @param {Uint8Array} validBuf Validity mask.
     * @param {number} count Ring buffer length.
     * @param {number} writeIdx Most recently written ring index.
     */
    function ComputeSweepGap(bufX, validBuf, count, writeIdx) {
        state.gapAx0 = 0;
        state.gapAx1 = 0;
        state.gapBx0 = 0;
        state.gapBx1 = 0;
        if (!bufX || !validBuf || count <= 1 || writeIdx < 0 || writeIdx >= count || !validBuf[writeIdx]) {
            return;
        }
        const x0 = bufX[writeIdx];
        const scanMax = Math.min(16, count - 1);
        let nextValid = -1;
        for (let step = 1; step <= scanMax; step++) {
            let idx = writeIdx + step;
            if (idx >= count) idx -= count;
            if (validBuf[idx]) {
                nextValid = idx;
                break;
            }
        }
        if (nextValid < 0) {
            state.gapAx0 = x0;
            state.gapAx1 = LOGICAL_W + 10;
            return;
        }
        if (nextValid > writeIdx) {
            state.gapAx0 = x0;
            state.gapAx1 = Math.min(bufX[nextValid], x0 + 1.0);
            return;
        }
        state.gapAx0 = x0;
        state.gapAx1 = LOGICAL_W + 10;
        state.gapBx0 = -10;
        state.gapBx1 = bufX[nextValid];
    }

    /**
     * Renders filled CO2/Paw spans and matching square-cut SDF stroke.
     * Supports bowtie-free bidirectional fill across zero baseline when fillBoth is true.
     */
    function DrawFilledSdfTrace(bufX, bufY, validBuf, count, yOffset, baselineY, fillRgba, strokeRgba, halfWidthPx, fillBoth) {
        var fOut = state.fillData;
        var fIdx = 0;
        var baseAbs = baselineY + yOffset;
        var maxF = (MAX_FILL_VERTS - 6) * 2;

        for (var i = 0; i < count - 1; i++) {
            if (!validBuf[i] || !validBuf[i + 1]) continue;
            var x0 = bufX[i];
            var x1 = bufX[i + 1];
            if (x1 < x0 || (x1 - x0) > 6.0) continue;
            var raw0 = bufY[i];
            var raw1 = bufY[i + 1];
            if (!fillBoth) {
                if (raw0 > baselineY + 0.05 && raw1 > baselineY + 0.05) continue;
                var y0 = (raw0 < baselineY ? raw0 : baselineY) + yOffset;
                var y1 = (raw1 < baselineY ? raw1 : baselineY) + yOffset;
                fOut[fIdx] = x0; fOut[fIdx + 1] = y0;
                fOut[fIdx + 2] = x1; fOut[fIdx + 3] = y1;
                fOut[fIdx + 4] = x0; fOut[fIdx + 5] = baseAbs;
                fOut[fIdx + 6] = x1; fOut[fIdx + 7] = y1;
                fOut[fIdx + 8] = x1; fOut[fIdx + 9] = baseAbs;
                fOut[fIdx + 10] = x0; fOut[fIdx + 11] = baseAbs;
                fIdx += 12;
            } else {
                var d0 = raw0 - baselineY;
                var d1 = raw1 - baselineY;
                if (Math.abs(d0) < 0.05 && Math.abs(d1) < 0.05) continue;
                var ya = raw0 + yOffset;
                var yb = raw1 + yOffset;
                if (d0 * d1 < 0 && Math.abs(raw1 - raw0) > 0.0001) {
                    var tx = x0 + (x1 - x0) * ((baselineY - raw0) / (raw1 - raw0));
                    fOut[fIdx] = x0; fOut[fIdx + 1] = ya;
                    fOut[fIdx + 2] = tx; fOut[fIdx + 3] = baseAbs;
                    fOut[fIdx + 4] = x0; fOut[fIdx + 5] = baseAbs;
                    fOut[fIdx + 6] = tx; fOut[fIdx + 7] = baseAbs;
                    fOut[fIdx + 8] = x1; fOut[fIdx + 9] = yb;
                    fOut[fIdx + 10] = x1; fOut[fIdx + 11] = baseAbs;
                    fIdx += 12;
                } else {
                    fOut[fIdx] = x0; fOut[fIdx + 1] = ya;
                    fOut[fIdx + 2] = x1; fOut[fIdx + 3] = yb;
                    fOut[fIdx + 4] = x0; fOut[fIdx + 5] = baseAbs;
                    fOut[fIdx + 6] = x1; fOut[fIdx + 7] = yb;
                    fOut[fIdx + 8] = x1; fOut[fIdx + 9] = baseAbs;
                    fOut[fIdx + 10] = x0; fOut[fIdx + 11] = baseAbs;
                    fIdx += 12;
                }
            }
            if (fIdx > maxF) break;
        }

        var gl = state.gl;
        if (fIdx > 0) {
            gl.useProgram(state.flatProg);
            gl.uniform2f(state.uFlatRes, FULL_W, LOGICAL_H);
            gl.uniform4f(state.uFlatColor, fillRgba[0], fillRgba[1], fillRgba[2], fillRgba[3]);
            gl.bindBuffer(gl.ARRAY_BUFFER, state.fillBuf);
            gl.bufferSubData(gl.ARRAY_BUFFER, 0, fOut.subarray(0, fIdx));
            gl.enableVertexAttribArray(state.aFlatPos);
            gl.vertexAttribPointer(state.aFlatPos, 2, gl.FLOAT, false, 8, 0);
            gl.drawArrays(gl.TRIANGLES, 0, fIdx / 2);
            gl.disableVertexAttribArray(state.aFlatPos);
        }

        gl.useProgram(state.lineProg);
        gl.uniform2f(state.uLineRes, FULL_W, LOGICAL_H);
        gl.uniform1f(state.uLinePxScale, state.pxScale);
        gl.bindBuffer(gl.ARRAY_BUFFER, state.lineBuf);
        gl.enableVertexAttribArray(state.aLinePos);
        gl.enableVertexAttribArray(state.aLineP0);
        gl.enableVertexAttribArray(state.aLineP1);
        gl.vertexAttribPointer(state.aLinePos, 2, gl.FLOAT, false, 24, 0);
        gl.vertexAttribPointer(state.aLineP0, 2, gl.FLOAT, false, 24, 8);
        gl.vertexAttribPointer(state.aLineP1, 2, gl.FLOAT, false, 24, 16);

        if (!fillBoth) {
            var lOut = state.lineData;
            var lIdx = 0;
            var pad = (halfWidthPx + 1.2) / state.pxScale;
            var maxL = (MAX_LINE_VERTS - 6) * 6;
            var bp = 0;
            while (bp < count - 1) {
                if (!validBuf[bp] || bufY[bp] >= baselineY - 0.15) {
                    bp++;
                    continue;
                }
                var bs = bp;
                var be = bp;
                while (bp < count && validBuf[bp] && bufY[bp] < baselineY - 0.15) {
                    if (bp > bs && bufX[bp] < bufX[be]) break;
                    be = bp;
                    bp++;
                }
                if (be > bs && bufX[be] > bufX[bs]) {
                    lIdx = PushLineSeg(lOut, lIdx, bufX[bs], baseAbs, bufX[be], baseAbs, pad);
                    if (lIdx > maxL) break;
                }
                if (bp === be) bp++;
            }
            if (lIdx > 0) {
                gl.bufferSubData(gl.ARRAY_BUFFER, 0, lOut.subarray(0, lIdx));
                gl.uniform4f(state.uLineColor, strokeRgba[0], strokeRgba[1], strokeRgba[2], strokeRgba[3]);
                gl.uniform1f(state.uLineHalfW, halfWidthPx);
                gl.drawArrays(gl.TRIANGLES, 0, lIdx / 6);
            }
        }

        DrawSdfTrace(bufX, bufY, validBuf, count, yOffset, strokeRgba, halfWidthPx);

        gl.disableVertexAttribArray(state.aLinePos);
        gl.disableVertexAttribArray(state.aLineP0);
        gl.disableVertexAttribArray(state.aLineP1);
    }

    /**
     * Draws lane dividers, scissored gridlines, and all 6 waveform traces for the current state.
     * @param {object} st Active synth state with sub-pixel ring buffers.
     * @return {boolean} True if rendered via WebGL, false to trigger Canvas2D fallback.
     */
    function RenderFrame(st, pawBaseY, pawPxPerCm, pawTopVal, pawBotVal) {
        const gl = state.gl;
        if (!gl || !st || !st.hrBufX || !st.respBufX) return false;
        const botVal = (typeof pawBotVal === "number") ? pawBotVal : 0;

        state.lastSt = st;
        state.lastPawBaseY = pawBaseY;
        state.lastPawPxPerCm = pawPxPerCm;
        state.lastPawTopVal = pawTopVal;
        state.lastPawBotVal = botVal;

        const p1Mode = (typeof SimState.monitor.displayStr === "string") ? SimState.monitor.displayStr : "nbp";
        const spec = ComputeScaleSpec(p1Mode, pawBaseY, pawPxPerCm, pawTopVal, botVal);
        UpdateLaneDividers();
        UpdateGridGeometry(spec);
        UpdateScaleLabels(spec);

        gl.disable(gl.SCISSOR_TEST);
        gl.clear(gl.COLOR_BUFFER_BIT);

        const waveClipW = state.scalePhysW || Math.round(LOGICAL_W * state.pxScale);

        if (state.divVertCount > 0 || state.gridVertCount > 0) {
            gl.useProgram(state.flatProg);
            gl.uniform2f(state.uFlatRes, FULL_W, LOGICAL_H);
            gl.enableVertexAttribArray(state.aFlatPos);

            if (state.divVertCount > 0) {
                gl.bindBuffer(gl.ARRAY_BUFFER, state.divBuf);
                gl.vertexAttribPointer(state.aFlatPos, 2, gl.FLOAT, false, 8, 0);
                const dc = state.colors.divider;
                gl.uniform4f(state.uFlatColor, dc[0], dc[1], dc[2], dc[3]);
                gl.drawArrays(gl.TRIANGLES, 0, state.divVertCount);
                if (state.divRespVertCount > 0) {
                    const dr = state.colors.dividerResp;
                    gl.uniform4f(state.uFlatColor, dr[0], dr[1], dr[2], dr[3]);
                    gl.drawArrays(gl.TRIANGLES, state.divVertCount, state.divRespVertCount);
                }
            }

            if (state.gridVertCount > 0) {
                gl.enable(gl.SCISSOR_TEST);
                gl.scissor(0, 0, waveClipW, state.physH);
                const gc = state.colors.grid;
                gl.uniform4f(state.uFlatColor, gc[0], gc[1], gc[2], gc[3]);
                gl.bindBuffer(gl.ARRAY_BUFFER, state.gridBuf);
                gl.vertexAttribPointer(state.aFlatPos, 2, gl.FLOAT, false, 8, 0);
                gl.drawArrays(gl.TRIANGLES, 0, state.gridVertCount);
                gl.disable(gl.SCISSOR_TEST);
            }

            gl.disableVertexAttribArray(state.aFlatPos);
        }

        const halfW = Math.max(0.52, Math.min(1.05, 0.36 + 0.18 * state.pxScale));

        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(0, 0, waveClipW, state.physH);

        gl.useProgram(state.lineProg);
        gl.uniform2f(state.uLineRes, FULL_W, LOGICAL_H);
        gl.uniform1f(state.uLinePxScale, state.pxScale);
        ComputeSweepGap(st.hrBufX, st.hrBufValid, st.hrRingLen, st.hrWriteIdx);
        gl.uniform2f(state.uLineGapA, state.gapAx0, state.gapAx1);
        gl.uniform2f(state.uLineGapB, state.gapBx0, state.gapBx1);
        gl.bindBuffer(gl.ARRAY_BUFFER, state.lineBuf);
        gl.enableVertexAttribArray(state.aLinePos);
        gl.enableVertexAttribArray(state.aLineP0);
        gl.enableVertexAttribArray(state.aLineP1);
        gl.vertexAttribPointer(state.aLinePos, 2, gl.FLOAT, false, 24, 0);
        gl.vertexAttribPointer(state.aLineP0, 2, gl.FLOAT, false, 24, 8);
        gl.vertexAttribPointer(state.aLineP1, 2, gl.FLOAT, false, 24, 16);

        DrawSdfTrace(st.hrBufX, st.hrBufEcgII, st.hrBufValid, st.hrRingLen, 0, state.colors.ecg, halfW);
        DrawSdfTrace(st.hrBufX, st.hrBufEcgV5, st.hrBufValid, st.hrRingLen, 0, state.colors.ecg, halfW);

        if (p1Mode !== "nbp") {
            let p1Col = state.colors.cvp;
            if (p1Mode === "abp") p1Col = state.colors.abp;
            else if (p1Mode === "pap") p1Col = state.colors.pap;
            else if (p1Mode === "co") p1Col = state.colors.co;
            DrawSdfTrace(st.hrBufX, st.hrBufP1, st.hrBufP1Valid, st.hrRingLen, 0, p1Col, halfW);
        }

        DrawSdfTrace(st.hrBufX, st.hrBufSpo2, st.hrBufValid, st.hrRingLen, 0, state.colors.spo2, halfW);

        gl.disableVertexAttribArray(state.aLinePos);
        gl.disableVertexAttribArray(state.aLineP0);
        gl.disableVertexAttribArray(state.aLineP1);

        ComputeSweepGap(st.respBufX, st.respBufValid, st.respRingLen, st.respWriteIdx);
        gl.useProgram(state.lineProg);
        gl.uniform2f(state.uLineGapA, state.gapAx0, state.gapAx1);
        gl.uniform2f(state.uLineGapB, state.gapBx0, state.gapBx1);

        DrawFilledSdfTrace(st.respBufX, st.respBufCo2, st.respBufValid, st.respRingLen, 0, spec.co2Base, state.colors.co2Fill, state.colors.co2Stroke, halfW, false);
        DrawFilledSdfTrace(st.respBufX, st.respBufPaw, st.respBufValid, st.respRingLen, HEMO_H, pawBaseY, state.colors.pawFill, state.colors.pawStroke, halfW, true);

        gl.disable(gl.SCISSOR_TEST);
        return true;
    }

    /**
     * Renders the complete frame of all 6 waveform traces and faint scale references.
     * @param {object} st Active synth state with sub-pixel ring buffers.
     * @param {number} pawBaseY Logical Paw zero baseline Y inside the Resp lane.
     * @param {number} pawPxPerCm Current Paw vertical scale in logical px per cmH2O.
     * @param {number} pawTopVal Top Paw scale division label in cmH2O.
     * @param {number} pawBotVal Bottom Paw scale division label in cmH2O.
     * @return {boolean} True if rendered via WebGL, false to trigger Canvas2D fallback.
     */
    function Render(st, pawBaseY, pawPxPerCm, pawTopVal, pawBotVal) {
        if (!state.ready || state.contextLost) {
            if (!Init()) return false;
        }
        SyncSize(true);
        return RenderFrame(st, pawBaseY, pawPxPerCm, pawTopVal, pawBotVal);
    }

    /**
     * Marks cached gridlines and scale labels dirty after a case reset.
     */
    function Reset() {
        state.lastScaleKey = "";
        state.lastGridKey = "";
        state.lastDivKey = "";
        state.lastSt = null;
        if (state.scaleCtx) {
            state.scaleCtx.setTransform(1, 0, 0, 1, 0, 0);
            state.scaleCtx.clearRect(0, 0, state.scalePhysW || state.physW, state.physH);
        }
        if (state.ready && state.gl && !state.contextLost) {
            DrawDividersOnly();
        }
    }

    /**
     * Returns whether WebGL SDF rendering is currently active.
     * @return {boolean} True when active.
     */
    function IsActive() {
        return Boolean(state.ready && !state.contextLost);
    }

    return {
        Init: Init,
        SyncSize: SyncSize,
        Render: Render,
        Reset: Reset,
        IsActive: IsActive
    };
})();
