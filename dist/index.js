var __esm = (fn, res, err) => () => {
  if (fn)
    try {
      res = fn(fn = 0);
    } catch (e) {
      err = [e];
    }
  if (err)
    throw err[0];
  return res;
};

// node_modules/harfbuzzjs/dist/harfbuzz.js
async function createHarfBuzz(moduleArg = {}) {
  var moduleRtn;
  var Module = moduleArg;
  var ENVIRONMENT_IS_WEB = typeof window == "object";
  var ENVIRONMENT_IS_WORKER = typeof WorkerGlobalScope != "undefined";
  var ENVIRONMENT_IS_NODE = typeof process == "object" && process.versions?.node && process.type != "renderer";
  if (ENVIRONMENT_IS_NODE) {
    const { createRequire } = await import("module");
    var require2 = createRequire(import.meta.url);
  }
  var arguments_ = [];
  var thisProgram = "./this.program";
  var quit_ = (status, toThrow) => {
    throw toThrow;
  };
  var _scriptName = import.meta.url;
  var scriptDirectory = "";
  function locateFile(path) {
    if (Module["locateFile"]) {
      return Module["locateFile"](path, scriptDirectory);
    }
    return scriptDirectory + path;
  }
  var readAsync, readBinary;
  if (ENVIRONMENT_IS_NODE) {
    var fs = require2("fs");
    if (_scriptName.startsWith("file:")) {
      scriptDirectory = require2("path").dirname(require2("url").fileURLToPath(_scriptName)) + "/";
    }
    readBinary = (filename) => {
      filename = isFileURI(filename) ? new URL(filename) : filename;
      var ret = fs.readFileSync(filename);
      return ret;
    };
    readAsync = async (filename, binary = true) => {
      filename = isFileURI(filename) ? new URL(filename) : filename;
      var ret = fs.readFileSync(filename, binary ? undefined : "utf8");
      return ret;
    };
    if (process.argv.length > 1) {
      thisProgram = process.argv[1].replace(/\\/g, "/");
    }
    arguments_ = process.argv.slice(2);
    quit_ = (status, toThrow) => {
      process.exitCode = status;
      throw toThrow;
    };
  } else if (ENVIRONMENT_IS_WEB || ENVIRONMENT_IS_WORKER) {
    try {
      scriptDirectory = new URL(".", _scriptName).href;
    } catch {}
    {
      if (ENVIRONMENT_IS_WORKER) {
        readBinary = (url) => {
          var xhr = new XMLHttpRequest;
          xhr.open("GET", url, false);
          xhr.responseType = "arraybuffer";
          xhr.send(null);
          return new Uint8Array(xhr.response);
        };
      }
      readAsync = async (url) => {
        if (isFileURI(url)) {
          return new Promise((resolve, reject) => {
            var xhr = new XMLHttpRequest;
            xhr.open("GET", url, true);
            xhr.responseType = "arraybuffer";
            xhr.onload = () => {
              if (xhr.status == 200 || xhr.status == 0 && xhr.response) {
                resolve(xhr.response);
                return;
              }
              reject(xhr.status);
            };
            xhr.onerror = reject;
            xhr.send(null);
          });
        }
        var response = await fetch(url, { credentials: "same-origin" });
        if (response.ok) {
          return response.arrayBuffer();
        }
        throw new Error(response.status + " : " + response.url);
      };
    }
  }
  var out = console.log.bind(console);
  var err = console.error.bind(console);
  var wasmBinary;
  var ABORT = false;
  var EXITSTATUS;
  var isFileURI = (filename) => filename.startsWith("file://");
  var readyPromiseResolve, readyPromiseReject;
  var wasmMemory;
  var HEAP8, HEAPU8, HEAP16, HEAPU16, HEAP32, HEAPU32, HEAPF32, HEAPF64;
  var HEAP64, HEAPU64;
  var runtimeInitialized = false;
  function updateMemoryViews() {
    var b = wasmMemory.buffer;
    Module["HEAP8"] = HEAP8 = new Int8Array(b);
    HEAP16 = new Int16Array(b);
    Module["HEAPU8"] = HEAPU8 = new Uint8Array(b);
    Module["HEAPU16"] = HEAPU16 = new Uint16Array(b);
    Module["HEAP32"] = HEAP32 = new Int32Array(b);
    Module["HEAPU32"] = HEAPU32 = new Uint32Array(b);
    Module["HEAPF32"] = HEAPF32 = new Float32Array(b);
    HEAPF64 = new Float64Array(b);
    HEAP64 = new BigInt64Array(b);
    HEAPU64 = new BigUint64Array(b);
  }
  function preRun() {
    if (Module["preRun"]) {
      if (typeof Module["preRun"] == "function")
        Module["preRun"] = [Module["preRun"]];
      while (Module["preRun"].length) {
        addOnPreRun(Module["preRun"].shift());
      }
    }
    callRuntimeCallbacks(onPreRuns);
  }
  function initRuntime() {
    runtimeInitialized = true;
    wasmExports["__wasm_call_ctors"]();
  }
  function postRun() {
    if (Module["postRun"]) {
      if (typeof Module["postRun"] == "function")
        Module["postRun"] = [Module["postRun"]];
      while (Module["postRun"].length) {
        addOnPostRun(Module["postRun"].shift());
      }
    }
    callRuntimeCallbacks(onPostRuns);
  }
  var runDependencies = 0;
  var dependenciesFulfilled = null;
  function addRunDependency(id) {
    runDependencies++;
    Module["monitorRunDependencies"]?.(runDependencies);
  }
  function removeRunDependency(id) {
    runDependencies--;
    Module["monitorRunDependencies"]?.(runDependencies);
    if (runDependencies == 0) {
      if (dependenciesFulfilled) {
        var callback = dependenciesFulfilled;
        dependenciesFulfilled = null;
        callback();
      }
    }
  }
  function abort(what) {
    Module["onAbort"]?.(what);
    what = "Aborted(" + what + ")";
    err(what);
    ABORT = true;
    what += ". Build with -sASSERTIONS for more info.";
    var e = new WebAssembly.RuntimeError(what);
    readyPromiseReject?.(e);
    throw e;
  }
  var wasmBinaryFile;
  function findWasmBinary() {
    if (Module["locateFile"]) {
      return locateFile("harfbuzz.wasm");
    }
    return new URL("harfbuzz.wasm", import.meta.url).href;
  }
  function getBinarySync(file) {
    if (file == wasmBinaryFile && wasmBinary) {
      return new Uint8Array(wasmBinary);
    }
    if (readBinary) {
      return readBinary(file);
    }
    throw "both async and sync fetching of the wasm failed";
  }
  async function getWasmBinary(binaryFile) {
    if (!wasmBinary) {
      try {
        var response = await readAsync(binaryFile);
        return new Uint8Array(response);
      } catch {}
    }
    return getBinarySync(binaryFile);
  }
  async function instantiateArrayBuffer(binaryFile, imports) {
    try {
      var binary = await getWasmBinary(binaryFile);
      var instance = await WebAssembly.instantiate(binary, imports);
      return instance;
    } catch (reason) {
      err(`failed to asynchronously prepare wasm: ${reason}`);
      abort(reason);
    }
  }
  async function instantiateAsync(binary, binaryFile, imports) {
    if (!binary && !isFileURI(binaryFile) && !ENVIRONMENT_IS_NODE) {
      try {
        var response = fetch(binaryFile, { credentials: "same-origin" });
        var instantiationResult = await WebAssembly.instantiateStreaming(response, imports);
        return instantiationResult;
      } catch (reason) {
        err(`wasm streaming compile failed: ${reason}`);
        err("falling back to ArrayBuffer instantiation");
      }
    }
    return instantiateArrayBuffer(binaryFile, imports);
  }
  function getWasmImports() {
    return { env: wasmImports, wasi_snapshot_preview1: wasmImports };
  }
  async function createWasm() {
    function receiveInstance(instance, module) {
      wasmExports = instance.exports;
      Module["wasmExports"] = wasmExports;
      wasmMemory = wasmExports["memory"];
      updateMemoryViews();
      wasmTable = wasmExports["__indirect_function_table"];
      assignWasmExports(wasmExports);
      removeRunDependency("wasm-instantiate");
      return wasmExports;
    }
    addRunDependency("wasm-instantiate");
    function receiveInstantiationResult(result) {
      return receiveInstance(result["instance"]);
    }
    var info = getWasmImports();
    if (Module["instantiateWasm"]) {
      return new Promise((resolve, reject) => {
        Module["instantiateWasm"](info, (mod, inst) => {
          resolve(receiveInstance(mod, inst));
        });
      });
    }
    wasmBinaryFile ??= findWasmBinary();
    var result = await instantiateAsync(wasmBinary, wasmBinaryFile, info);
    var exports = receiveInstantiationResult(result);
    return exports;
  }

  class ExitStatus {
    name = "ExitStatus";
    constructor(status) {
      this.message = `Program terminated with exit(${status})`;
      this.status = status;
    }
  }
  var callRuntimeCallbacks = (callbacks) => {
    while (callbacks.length > 0) {
      callbacks.shift()(Module);
    }
  };
  var onPostRuns = [];
  var addOnPostRun = (cb) => onPostRuns.push(cb);
  var onPreRuns = [];
  var addOnPreRun = (cb) => onPreRuns.push(cb);
  var noExitRuntime = true;
  var stackRestore = (val) => __emscripten_stack_restore(val);
  var stackSave = () => _emscripten_stack_get_current();
  var __abort_js = () => abort("");
  var runtimeKeepaliveCounter = 0;
  var __emscripten_runtime_keepalive_clear = () => {
    noExitRuntime = false;
    runtimeKeepaliveCounter = 0;
  };
  var timers = {};
  var handleException = (e) => {
    if (e instanceof ExitStatus || e == "unwind") {
      return EXITSTATUS;
    }
    quit_(1, e);
  };
  var keepRuntimeAlive = () => noExitRuntime || runtimeKeepaliveCounter > 0;
  var _proc_exit = (code) => {
    EXITSTATUS = code;
    if (!keepRuntimeAlive()) {
      Module["onExit"]?.(code);
      ABORT = true;
    }
    quit_(code, new ExitStatus(code));
  };
  var exitJS = (status, implicit) => {
    EXITSTATUS = status;
    _proc_exit(status);
  };
  var _exit = exitJS;
  var maybeExit = () => {
    if (!keepRuntimeAlive()) {
      try {
        _exit(EXITSTATUS);
      } catch (e) {
        handleException(e);
      }
    }
  };
  var callUserCallback = (func) => {
    if (ABORT) {
      return;
    }
    try {
      func();
      maybeExit();
    } catch (e) {
      handleException(e);
    }
  };
  var _emscripten_get_now = () => performance.now();
  var __setitimer_js = (which, timeout_ms) => {
    if (timers[which]) {
      clearTimeout(timers[which].id);
      delete timers[which];
    }
    if (!timeout_ms)
      return 0;
    var id = setTimeout(() => {
      delete timers[which];
      callUserCallback(() => __emscripten_timeout(which, _emscripten_get_now()));
    }, timeout_ms);
    timers[which] = { id, timeout_ms };
    return 0;
  };
  var getHeapMax = () => 2147483648;
  var alignMemory = (size, alignment) => Math.ceil(size / alignment) * alignment;
  var growMemory = (size) => {
    var oldHeapSize = wasmMemory.buffer.byteLength;
    var pages = (size - oldHeapSize + 65535) / 65536 | 0;
    try {
      wasmMemory.grow(pages);
      updateMemoryViews();
      return 1;
    } catch (e) {}
  };
  var _emscripten_resize_heap = (requestedSize) => {
    var oldSize = HEAPU8.length;
    requestedSize >>>= 0;
    var maxHeapSize = getHeapMax();
    if (requestedSize > maxHeapSize) {
      return false;
    }
    for (var cutDown = 1;cutDown <= 4; cutDown *= 2) {
      var overGrownHeapSize = oldSize * (1 + 0.2 / cutDown);
      overGrownHeapSize = Math.min(overGrownHeapSize, requestedSize + 100663296);
      var newSize = Math.min(maxHeapSize, alignMemory(Math.max(requestedSize, overGrownHeapSize), 65536));
      var replacement = growMemory(newSize);
      if (replacement) {
        return true;
      }
    }
    return false;
  };
  var uleb128EncodeWithLen = (arr) => {
    const n = arr.length;
    return [n % 128 | 128, n >> 7, ...arr];
  };
  var wasmTypeCodes = { i: 127, p: 127, j: 126, f: 125, d: 124, e: 111 };
  var generateTypePack = (types) => uleb128EncodeWithLen(Array.from(types, (type) => {
    var code = wasmTypeCodes[type];
    return code;
  }));
  var convertJsFunctionToWasm = (func, sig) => {
    var bytes = Uint8Array.of(0, 97, 115, 109, 1, 0, 0, 0, 1, ...uleb128EncodeWithLen([1, 96, ...generateTypePack(sig.slice(1)), ...generateTypePack(sig[0] === "v" ? "" : sig[0])]), 2, 7, 1, 1, 101, 1, 102, 0, 0, 7, 5, 1, 1, 102, 0, 0);
    var module = new WebAssembly.Module(bytes);
    var instance = new WebAssembly.Instance(module, { e: { f: func } });
    var wrappedFunc = instance.exports["f"];
    return wrappedFunc;
  };
  var wasmTable;
  var getWasmTableEntry = (funcPtr) => wasmTable.get(funcPtr);
  var updateTableMap = (offset, count) => {
    if (functionsInTableMap) {
      for (var i = offset;i < offset + count; i++) {
        var item = getWasmTableEntry(i);
        if (item) {
          functionsInTableMap.set(item, i);
        }
      }
    }
  };
  var functionsInTableMap;
  var getFunctionAddress = (func) => {
    if (!functionsInTableMap) {
      functionsInTableMap = new WeakMap;
      updateTableMap(0, wasmTable.length);
    }
    return functionsInTableMap.get(func) || 0;
  };
  var freeTableIndexes = [];
  var getEmptyTableSlot = () => {
    if (freeTableIndexes.length) {
      return freeTableIndexes.pop();
    }
    return wasmTable["grow"](1);
  };
  var setWasmTableEntry = (idx, func) => wasmTable.set(idx, func);
  var addFunction = (func, sig) => {
    var rtn = getFunctionAddress(func);
    if (rtn) {
      return rtn;
    }
    var ret = getEmptyTableSlot();
    try {
      setWasmTableEntry(ret, func);
    } catch (err) {
      if (!(err instanceof TypeError)) {
        throw err;
      }
      var wrapped = convertJsFunctionToWasm(func, sig);
      setWasmTableEntry(ret, wrapped);
    }
    functionsInTableMap.set(func, ret);
    return ret;
  };
  var removeFunction = (index) => {
    functionsInTableMap.delete(getWasmTableEntry(index));
    setWasmTableEntry(index, null);
    freeTableIndexes.push(index);
  };
  var stackAlloc = (sz) => __emscripten_stack_alloc(sz);
  {
    if (Module["noExitRuntime"])
      noExitRuntime = Module["noExitRuntime"];
    if (Module["print"])
      out = Module["print"];
    if (Module["printErr"])
      err = Module["printErr"];
    if (Module["wasmBinary"])
      wasmBinary = Module["wasmBinary"];
    if (Module["arguments"])
      arguments_ = Module["arguments"];
    if (Module["thisProgram"])
      thisProgram = Module["thisProgram"];
  }
  Module["wasmExports"] = wasmExports;
  Module["stackSave"] = stackSave;
  Module["stackRestore"] = stackRestore;
  Module["stackAlloc"] = stackAlloc;
  Module["addFunction"] = addFunction;
  Module["removeFunction"] = removeFunction;
  var _hb_blob_create, _hb_blob_destroy, _hb_blob_get_length, _hb_blob_get_data, _hb_buffer_serialize, _hb_buffer_create, _hb_buffer_reset, _hb_buffer_reference, _hb_buffer_destroy, _hb_buffer_get_content_type, _hb_buffer_set_direction, _hb_buffer_set_script, _hb_buffer_set_language, _hb_buffer_set_flags, _hb_buffer_set_cluster_level, _hb_buffer_clear_contents, _hb_buffer_add, _hb_buffer_get_length, _hb_buffer_get_glyph_infos, _hb_buffer_get_glyph_positions, _hb_glyph_info_get_glyph_flags, _hb_buffer_guess_segment_properties, _hb_buffer_add_utf8, _hb_buffer_add_utf16, _hb_buffer_add_codepoints, _hb_buffer_set_message_func, _hb_language_from_string, _hb_language_to_string, _hb_script_from_string, _hb_version, _hb_version_string, _hb_feature_from_string, _hb_feature_to_string, _hb_variation_from_string, _hb_variation_to_string, _malloc, _free, _hb_draw_funcs_set_move_to_func, _hb_draw_funcs_set_line_to_func, _hb_draw_funcs_set_quadratic_to_func, _hb_draw_funcs_set_cubic_to_func, _hb_draw_funcs_set_close_path_func, _hb_draw_funcs_create, _hb_draw_funcs_destroy, _hb_face_create, _hb_face_reference, _hb_face_destroy, _hb_face_reference_table, _hb_face_get_upem, _hb_face_collect_unicodes, _hb_font_funcs_create, _hb_font_funcs_destroy, _hb_font_funcs_set_font_h_extents_func, _hb_font_funcs_set_font_v_extents_func, _hb_font_funcs_set_nominal_glyph_func, _hb_font_funcs_set_nominal_glyphs_func, _hb_font_funcs_set_variation_glyph_func, _hb_font_funcs_set_glyph_h_advance_func, _hb_font_funcs_set_glyph_v_advance_func, _hb_font_funcs_set_glyph_h_advances_func, _hb_font_funcs_set_glyph_v_advances_func, _hb_font_funcs_set_glyph_h_origin_func, _hb_font_funcs_set_glyph_v_origin_func, _hb_font_funcs_set_glyph_h_kerning_func, _hb_font_funcs_set_glyph_extents_func, _hb_font_funcs_set_glyph_name_func, _hb_font_funcs_set_glyph_from_name_func, _hb_font_get_h_extents, _hb_font_get_v_extents, _hb_font_get_glyph, _hb_font_get_nominal_glyph, _hb_font_get_variation_glyph, _hb_font_get_glyph_h_advance, _hb_font_get_glyph_v_advance, _hb_font_get_glyph_h_origin, _hb_font_get_glyph_v_origin, _hb_font_get_glyph_extents, _hb_font_get_glyph_from_name, _hb_font_draw_glyph_or_fail, _hb_font_paint_glyph_or_fail, _hb_font_draw_glyph, _hb_font_paint_glyph, _hb_font_glyph_to_string, _hb_font_create, _hb_font_set_variations, _hb_font_create_sub_font, _hb_font_reference, _hb_font_destroy, _hb_font_get_face, _hb_font_set_funcs, _hb_font_set_scale, _hb_ot_color_has_palettes, _hb_ot_color_palette_get_count, _hb_ot_color_palette_get_name_id, _hb_ot_color_palette_color_get_name_id, _hb_ot_color_palette_get_flags, _hb_ot_color_palette_get_colors, _hb_ot_color_has_layers, _hb_ot_color_has_paint, _hb_ot_color_glyph_has_paint, _hb_ot_color_glyph_get_layers, _hb_ot_color_has_png, _hb_ot_color_glyph_reference_png, _hb_ot_layout_get_glyph_class, _hb_ot_layout_get_ligature_carets, _hb_ot_layout_table_get_script_tags, _hb_ot_layout_table_get_feature_tags, _hb_ot_layout_script_get_language_tags, _hb_ot_layout_language_get_feature_tags, _hb_ot_layout_feature_get_lookups, _hb_ot_layout_feature_get_name_ids, _hb_ot_metrics_get_position_with_fallback, _hb_ot_layout_lookup_get_optical_bound, _hb_ot_tags_from_script_and_language, _hb_ot_metrics_get_position, _hb_ot_metrics_get_variation, _hb_ot_metrics_get_x_variation, _hb_ot_metrics_get_y_variation, _hb_ot_name_list_names, _hb_ot_name_get_utf16, _hb_set_create, _hb_set_destroy, _hb_ot_tag_to_script, _hb_ot_tag_to_language, _hb_ot_tags_to_script_and_language, _hb_ot_var_get_axis_infos, _hb_paint_funcs_set_push_transform_func, _hb_paint_funcs_set_pop_transform_func, _hb_paint_funcs_set_color_glyph_func, _hb_paint_funcs_set_push_clip_glyph_func, _hb_paint_funcs_set_push_clip_rectangle_func, _hb_paint_funcs_set_pop_clip_func, _hb_paint_funcs_set_color_func, _hb_paint_funcs_set_image_func, _hb_paint_funcs_set_linear_gradient_func, _hb_paint_funcs_set_radial_gradient_func, _hb_paint_funcs_set_sweep_gradient_func, _hb_paint_funcs_set_push_group_func, _hb_paint_funcs_set_pop_group_func, _hb_paint_funcs_set_custom_palette_color_func, _hb_paint_funcs_create, _hb_paint_funcs_destroy, _hb_color_line_get_color_stops, _hb_color_line_get_extend, _hb_set_get_population, _hb_set_next_many, _hb_shape, __emscripten_timeout, __emscripten_stack_restore, __emscripten_stack_alloc, _emscripten_stack_get_current;
  function assignWasmExports(wasmExports) {
    Module["_hb_blob_create"] = _hb_blob_create = wasmExports["hb_blob_create"];
    Module["_hb_blob_destroy"] = _hb_blob_destroy = wasmExports["hb_blob_destroy"];
    Module["_hb_blob_get_length"] = _hb_blob_get_length = wasmExports["hb_blob_get_length"];
    Module["_hb_blob_get_data"] = _hb_blob_get_data = wasmExports["hb_blob_get_data"];
    Module["_hb_buffer_serialize"] = _hb_buffer_serialize = wasmExports["hb_buffer_serialize"];
    Module["_hb_buffer_create"] = _hb_buffer_create = wasmExports["hb_buffer_create"];
    Module["_hb_buffer_reset"] = _hb_buffer_reset = wasmExports["hb_buffer_reset"];
    Module["_hb_buffer_reference"] = _hb_buffer_reference = wasmExports["hb_buffer_reference"];
    Module["_hb_buffer_destroy"] = _hb_buffer_destroy = wasmExports["hb_buffer_destroy"];
    Module["_hb_buffer_get_content_type"] = _hb_buffer_get_content_type = wasmExports["hb_buffer_get_content_type"];
    Module["_hb_buffer_set_direction"] = _hb_buffer_set_direction = wasmExports["hb_buffer_set_direction"];
    Module["_hb_buffer_set_script"] = _hb_buffer_set_script = wasmExports["hb_buffer_set_script"];
    Module["_hb_buffer_set_language"] = _hb_buffer_set_language = wasmExports["hb_buffer_set_language"];
    Module["_hb_buffer_set_flags"] = _hb_buffer_set_flags = wasmExports["hb_buffer_set_flags"];
    Module["_hb_buffer_set_cluster_level"] = _hb_buffer_set_cluster_level = wasmExports["hb_buffer_set_cluster_level"];
    Module["_hb_buffer_clear_contents"] = _hb_buffer_clear_contents = wasmExports["hb_buffer_clear_contents"];
    Module["_hb_buffer_add"] = _hb_buffer_add = wasmExports["hb_buffer_add"];
    Module["_hb_buffer_get_length"] = _hb_buffer_get_length = wasmExports["hb_buffer_get_length"];
    Module["_hb_buffer_get_glyph_infos"] = _hb_buffer_get_glyph_infos = wasmExports["hb_buffer_get_glyph_infos"];
    Module["_hb_buffer_get_glyph_positions"] = _hb_buffer_get_glyph_positions = wasmExports["hb_buffer_get_glyph_positions"];
    Module["_hb_glyph_info_get_glyph_flags"] = _hb_glyph_info_get_glyph_flags = wasmExports["hb_glyph_info_get_glyph_flags"];
    Module["_hb_buffer_guess_segment_properties"] = _hb_buffer_guess_segment_properties = wasmExports["hb_buffer_guess_segment_properties"];
    Module["_hb_buffer_add_utf8"] = _hb_buffer_add_utf8 = wasmExports["hb_buffer_add_utf8"];
    Module["_hb_buffer_add_utf16"] = _hb_buffer_add_utf16 = wasmExports["hb_buffer_add_utf16"];
    Module["_hb_buffer_add_codepoints"] = _hb_buffer_add_codepoints = wasmExports["hb_buffer_add_codepoints"];
    Module["_hb_buffer_set_message_func"] = _hb_buffer_set_message_func = wasmExports["hb_buffer_set_message_func"];
    Module["_hb_language_from_string"] = _hb_language_from_string = wasmExports["hb_language_from_string"];
    Module["_hb_language_to_string"] = _hb_language_to_string = wasmExports["hb_language_to_string"];
    Module["_hb_script_from_string"] = _hb_script_from_string = wasmExports["hb_script_from_string"];
    Module["_hb_version"] = _hb_version = wasmExports["hb_version"];
    Module["_hb_version_string"] = _hb_version_string = wasmExports["hb_version_string"];
    Module["_hb_feature_from_string"] = _hb_feature_from_string = wasmExports["hb_feature_from_string"];
    Module["_hb_feature_to_string"] = _hb_feature_to_string = wasmExports["hb_feature_to_string"];
    Module["_hb_variation_from_string"] = _hb_variation_from_string = wasmExports["hb_variation_from_string"];
    Module["_hb_variation_to_string"] = _hb_variation_to_string = wasmExports["hb_variation_to_string"];
    Module["_malloc"] = _malloc = wasmExports["malloc"];
    Module["_free"] = _free = wasmExports["free"];
    Module["_hb_draw_funcs_set_move_to_func"] = _hb_draw_funcs_set_move_to_func = wasmExports["hb_draw_funcs_set_move_to_func"];
    Module["_hb_draw_funcs_set_line_to_func"] = _hb_draw_funcs_set_line_to_func = wasmExports["hb_draw_funcs_set_line_to_func"];
    Module["_hb_draw_funcs_set_quadratic_to_func"] = _hb_draw_funcs_set_quadratic_to_func = wasmExports["hb_draw_funcs_set_quadratic_to_func"];
    Module["_hb_draw_funcs_set_cubic_to_func"] = _hb_draw_funcs_set_cubic_to_func = wasmExports["hb_draw_funcs_set_cubic_to_func"];
    Module["_hb_draw_funcs_set_close_path_func"] = _hb_draw_funcs_set_close_path_func = wasmExports["hb_draw_funcs_set_close_path_func"];
    Module["_hb_draw_funcs_create"] = _hb_draw_funcs_create = wasmExports["hb_draw_funcs_create"];
    Module["_hb_draw_funcs_destroy"] = _hb_draw_funcs_destroy = wasmExports["hb_draw_funcs_destroy"];
    Module["_hb_face_create"] = _hb_face_create = wasmExports["hb_face_create"];
    Module["_hb_face_reference"] = _hb_face_reference = wasmExports["hb_face_reference"];
    Module["_hb_face_destroy"] = _hb_face_destroy = wasmExports["hb_face_destroy"];
    Module["_hb_face_reference_table"] = _hb_face_reference_table = wasmExports["hb_face_reference_table"];
    Module["_hb_face_get_upem"] = _hb_face_get_upem = wasmExports["hb_face_get_upem"];
    Module["_hb_face_collect_unicodes"] = _hb_face_collect_unicodes = wasmExports["hb_face_collect_unicodes"];
    Module["_hb_font_funcs_create"] = _hb_font_funcs_create = wasmExports["hb_font_funcs_create"];
    Module["_hb_font_funcs_destroy"] = _hb_font_funcs_destroy = wasmExports["hb_font_funcs_destroy"];
    Module["_hb_font_funcs_set_font_h_extents_func"] = _hb_font_funcs_set_font_h_extents_func = wasmExports["hb_font_funcs_set_font_h_extents_func"];
    Module["_hb_font_funcs_set_font_v_extents_func"] = _hb_font_funcs_set_font_v_extents_func = wasmExports["hb_font_funcs_set_font_v_extents_func"];
    Module["_hb_font_funcs_set_nominal_glyph_func"] = _hb_font_funcs_set_nominal_glyph_func = wasmExports["hb_font_funcs_set_nominal_glyph_func"];
    Module["_hb_font_funcs_set_nominal_glyphs_func"] = _hb_font_funcs_set_nominal_glyphs_func = wasmExports["hb_font_funcs_set_nominal_glyphs_func"];
    Module["_hb_font_funcs_set_variation_glyph_func"] = _hb_font_funcs_set_variation_glyph_func = wasmExports["hb_font_funcs_set_variation_glyph_func"];
    Module["_hb_font_funcs_set_glyph_h_advance_func"] = _hb_font_funcs_set_glyph_h_advance_func = wasmExports["hb_font_funcs_set_glyph_h_advance_func"];
    Module["_hb_font_funcs_set_glyph_v_advance_func"] = _hb_font_funcs_set_glyph_v_advance_func = wasmExports["hb_font_funcs_set_glyph_v_advance_func"];
    Module["_hb_font_funcs_set_glyph_h_advances_func"] = _hb_font_funcs_set_glyph_h_advances_func = wasmExports["hb_font_funcs_set_glyph_h_advances_func"];
    Module["_hb_font_funcs_set_glyph_v_advances_func"] = _hb_font_funcs_set_glyph_v_advances_func = wasmExports["hb_font_funcs_set_glyph_v_advances_func"];
    Module["_hb_font_funcs_set_glyph_h_origin_func"] = _hb_font_funcs_set_glyph_h_origin_func = wasmExports["hb_font_funcs_set_glyph_h_origin_func"];
    Module["_hb_font_funcs_set_glyph_v_origin_func"] = _hb_font_funcs_set_glyph_v_origin_func = wasmExports["hb_font_funcs_set_glyph_v_origin_func"];
    Module["_hb_font_funcs_set_glyph_h_kerning_func"] = _hb_font_funcs_set_glyph_h_kerning_func = wasmExports["hb_font_funcs_set_glyph_h_kerning_func"];
    Module["_hb_font_funcs_set_glyph_extents_func"] = _hb_font_funcs_set_glyph_extents_func = wasmExports["hb_font_funcs_set_glyph_extents_func"];
    Module["_hb_font_funcs_set_glyph_name_func"] = _hb_font_funcs_set_glyph_name_func = wasmExports["hb_font_funcs_set_glyph_name_func"];
    Module["_hb_font_funcs_set_glyph_from_name_func"] = _hb_font_funcs_set_glyph_from_name_func = wasmExports["hb_font_funcs_set_glyph_from_name_func"];
    Module["_hb_font_get_h_extents"] = _hb_font_get_h_extents = wasmExports["hb_font_get_h_extents"];
    Module["_hb_font_get_v_extents"] = _hb_font_get_v_extents = wasmExports["hb_font_get_v_extents"];
    Module["_hb_font_get_glyph"] = _hb_font_get_glyph = wasmExports["hb_font_get_glyph"];
    Module["_hb_font_get_nominal_glyph"] = _hb_font_get_nominal_glyph = wasmExports["hb_font_get_nominal_glyph"];
    Module["_hb_font_get_variation_glyph"] = _hb_font_get_variation_glyph = wasmExports["hb_font_get_variation_glyph"];
    Module["_hb_font_get_glyph_h_advance"] = _hb_font_get_glyph_h_advance = wasmExports["hb_font_get_glyph_h_advance"];
    Module["_hb_font_get_glyph_v_advance"] = _hb_font_get_glyph_v_advance = wasmExports["hb_font_get_glyph_v_advance"];
    Module["_hb_font_get_glyph_h_origin"] = _hb_font_get_glyph_h_origin = wasmExports["hb_font_get_glyph_h_origin"];
    Module["_hb_font_get_glyph_v_origin"] = _hb_font_get_glyph_v_origin = wasmExports["hb_font_get_glyph_v_origin"];
    Module["_hb_font_get_glyph_extents"] = _hb_font_get_glyph_extents = wasmExports["hb_font_get_glyph_extents"];
    Module["_hb_font_get_glyph_from_name"] = _hb_font_get_glyph_from_name = wasmExports["hb_font_get_glyph_from_name"];
    Module["_hb_font_draw_glyph_or_fail"] = _hb_font_draw_glyph_or_fail = wasmExports["hb_font_draw_glyph_or_fail"];
    Module["_hb_font_paint_glyph_or_fail"] = _hb_font_paint_glyph_or_fail = wasmExports["hb_font_paint_glyph_or_fail"];
    Module["_hb_font_draw_glyph"] = _hb_font_draw_glyph = wasmExports["hb_font_draw_glyph"];
    Module["_hb_font_paint_glyph"] = _hb_font_paint_glyph = wasmExports["hb_font_paint_glyph"];
    Module["_hb_font_glyph_to_string"] = _hb_font_glyph_to_string = wasmExports["hb_font_glyph_to_string"];
    Module["_hb_font_create"] = _hb_font_create = wasmExports["hb_font_create"];
    Module["_hb_font_set_variations"] = _hb_font_set_variations = wasmExports["hb_font_set_variations"];
    Module["_hb_font_create_sub_font"] = _hb_font_create_sub_font = wasmExports["hb_font_create_sub_font"];
    Module["_hb_font_reference"] = _hb_font_reference = wasmExports["hb_font_reference"];
    Module["_hb_font_destroy"] = _hb_font_destroy = wasmExports["hb_font_destroy"];
    Module["_hb_font_get_face"] = _hb_font_get_face = wasmExports["hb_font_get_face"];
    Module["_hb_font_set_funcs"] = _hb_font_set_funcs = wasmExports["hb_font_set_funcs"];
    Module["_hb_font_set_scale"] = _hb_font_set_scale = wasmExports["hb_font_set_scale"];
    Module["_hb_ot_color_has_palettes"] = _hb_ot_color_has_palettes = wasmExports["hb_ot_color_has_palettes"];
    Module["_hb_ot_color_palette_get_count"] = _hb_ot_color_palette_get_count = wasmExports["hb_ot_color_palette_get_count"];
    Module["_hb_ot_color_palette_get_name_id"] = _hb_ot_color_palette_get_name_id = wasmExports["hb_ot_color_palette_get_name_id"];
    Module["_hb_ot_color_palette_color_get_name_id"] = _hb_ot_color_palette_color_get_name_id = wasmExports["hb_ot_color_palette_color_get_name_id"];
    Module["_hb_ot_color_palette_get_flags"] = _hb_ot_color_palette_get_flags = wasmExports["hb_ot_color_palette_get_flags"];
    Module["_hb_ot_color_palette_get_colors"] = _hb_ot_color_palette_get_colors = wasmExports["hb_ot_color_palette_get_colors"];
    Module["_hb_ot_color_has_layers"] = _hb_ot_color_has_layers = wasmExports["hb_ot_color_has_layers"];
    Module["_hb_ot_color_has_paint"] = _hb_ot_color_has_paint = wasmExports["hb_ot_color_has_paint"];
    Module["_hb_ot_color_glyph_has_paint"] = _hb_ot_color_glyph_has_paint = wasmExports["hb_ot_color_glyph_has_paint"];
    Module["_hb_ot_color_glyph_get_layers"] = _hb_ot_color_glyph_get_layers = wasmExports["hb_ot_color_glyph_get_layers"];
    Module["_hb_ot_color_has_png"] = _hb_ot_color_has_png = wasmExports["hb_ot_color_has_png"];
    Module["_hb_ot_color_glyph_reference_png"] = _hb_ot_color_glyph_reference_png = wasmExports["hb_ot_color_glyph_reference_png"];
    Module["_hb_ot_layout_get_glyph_class"] = _hb_ot_layout_get_glyph_class = wasmExports["hb_ot_layout_get_glyph_class"];
    Module["_hb_ot_layout_get_ligature_carets"] = _hb_ot_layout_get_ligature_carets = wasmExports["hb_ot_layout_get_ligature_carets"];
    Module["_hb_ot_layout_table_get_script_tags"] = _hb_ot_layout_table_get_script_tags = wasmExports["hb_ot_layout_table_get_script_tags"];
    Module["_hb_ot_layout_table_get_feature_tags"] = _hb_ot_layout_table_get_feature_tags = wasmExports["hb_ot_layout_table_get_feature_tags"];
    Module["_hb_ot_layout_script_get_language_tags"] = _hb_ot_layout_script_get_language_tags = wasmExports["hb_ot_layout_script_get_language_tags"];
    Module["_hb_ot_layout_language_get_feature_tags"] = _hb_ot_layout_language_get_feature_tags = wasmExports["hb_ot_layout_language_get_feature_tags"];
    Module["_hb_ot_layout_feature_get_lookups"] = _hb_ot_layout_feature_get_lookups = wasmExports["hb_ot_layout_feature_get_lookups"];
    Module["_hb_ot_layout_feature_get_name_ids"] = _hb_ot_layout_feature_get_name_ids = wasmExports["hb_ot_layout_feature_get_name_ids"];
    Module["_hb_ot_metrics_get_position_with_fallback"] = _hb_ot_metrics_get_position_with_fallback = wasmExports["hb_ot_metrics_get_position_with_fallback"];
    Module["_hb_ot_layout_lookup_get_optical_bound"] = _hb_ot_layout_lookup_get_optical_bound = wasmExports["hb_ot_layout_lookup_get_optical_bound"];
    Module["_hb_ot_tags_from_script_and_language"] = _hb_ot_tags_from_script_and_language = wasmExports["hb_ot_tags_from_script_and_language"];
    Module["_hb_ot_metrics_get_position"] = _hb_ot_metrics_get_position = wasmExports["hb_ot_metrics_get_position"];
    Module["_hb_ot_metrics_get_variation"] = _hb_ot_metrics_get_variation = wasmExports["hb_ot_metrics_get_variation"];
    Module["_hb_ot_metrics_get_x_variation"] = _hb_ot_metrics_get_x_variation = wasmExports["hb_ot_metrics_get_x_variation"];
    Module["_hb_ot_metrics_get_y_variation"] = _hb_ot_metrics_get_y_variation = wasmExports["hb_ot_metrics_get_y_variation"];
    Module["_hb_ot_name_list_names"] = _hb_ot_name_list_names = wasmExports["hb_ot_name_list_names"];
    Module["_hb_ot_name_get_utf16"] = _hb_ot_name_get_utf16 = wasmExports["hb_ot_name_get_utf16"];
    Module["_hb_set_create"] = _hb_set_create = wasmExports["hb_set_create"];
    Module["_hb_set_destroy"] = _hb_set_destroy = wasmExports["hb_set_destroy"];
    Module["_hb_ot_tag_to_script"] = _hb_ot_tag_to_script = wasmExports["hb_ot_tag_to_script"];
    Module["_hb_ot_tag_to_language"] = _hb_ot_tag_to_language = wasmExports["hb_ot_tag_to_language"];
    Module["_hb_ot_tags_to_script_and_language"] = _hb_ot_tags_to_script_and_language = wasmExports["hb_ot_tags_to_script_and_language"];
    Module["_hb_ot_var_get_axis_infos"] = _hb_ot_var_get_axis_infos = wasmExports["hb_ot_var_get_axis_infos"];
    Module["_hb_paint_funcs_set_push_transform_func"] = _hb_paint_funcs_set_push_transform_func = wasmExports["hb_paint_funcs_set_push_transform_func"];
    Module["_hb_paint_funcs_set_pop_transform_func"] = _hb_paint_funcs_set_pop_transform_func = wasmExports["hb_paint_funcs_set_pop_transform_func"];
    Module["_hb_paint_funcs_set_color_glyph_func"] = _hb_paint_funcs_set_color_glyph_func = wasmExports["hb_paint_funcs_set_color_glyph_func"];
    Module["_hb_paint_funcs_set_push_clip_glyph_func"] = _hb_paint_funcs_set_push_clip_glyph_func = wasmExports["hb_paint_funcs_set_push_clip_glyph_func"];
    Module["_hb_paint_funcs_set_push_clip_rectangle_func"] = _hb_paint_funcs_set_push_clip_rectangle_func = wasmExports["hb_paint_funcs_set_push_clip_rectangle_func"];
    Module["_hb_paint_funcs_set_pop_clip_func"] = _hb_paint_funcs_set_pop_clip_func = wasmExports["hb_paint_funcs_set_pop_clip_func"];
    Module["_hb_paint_funcs_set_color_func"] = _hb_paint_funcs_set_color_func = wasmExports["hb_paint_funcs_set_color_func"];
    Module["_hb_paint_funcs_set_image_func"] = _hb_paint_funcs_set_image_func = wasmExports["hb_paint_funcs_set_image_func"];
    Module["_hb_paint_funcs_set_linear_gradient_func"] = _hb_paint_funcs_set_linear_gradient_func = wasmExports["hb_paint_funcs_set_linear_gradient_func"];
    Module["_hb_paint_funcs_set_radial_gradient_func"] = _hb_paint_funcs_set_radial_gradient_func = wasmExports["hb_paint_funcs_set_radial_gradient_func"];
    Module["_hb_paint_funcs_set_sweep_gradient_func"] = _hb_paint_funcs_set_sweep_gradient_func = wasmExports["hb_paint_funcs_set_sweep_gradient_func"];
    Module["_hb_paint_funcs_set_push_group_func"] = _hb_paint_funcs_set_push_group_func = wasmExports["hb_paint_funcs_set_push_group_func"];
    Module["_hb_paint_funcs_set_pop_group_func"] = _hb_paint_funcs_set_pop_group_func = wasmExports["hb_paint_funcs_set_pop_group_func"];
    Module["_hb_paint_funcs_set_custom_palette_color_func"] = _hb_paint_funcs_set_custom_palette_color_func = wasmExports["hb_paint_funcs_set_custom_palette_color_func"];
    Module["_hb_paint_funcs_create"] = _hb_paint_funcs_create = wasmExports["hb_paint_funcs_create"];
    Module["_hb_paint_funcs_destroy"] = _hb_paint_funcs_destroy = wasmExports["hb_paint_funcs_destroy"];
    Module["_hb_color_line_get_color_stops"] = _hb_color_line_get_color_stops = wasmExports["hb_color_line_get_color_stops"];
    Module["_hb_color_line_get_extend"] = _hb_color_line_get_extend = wasmExports["hb_color_line_get_extend"];
    Module["_hb_set_get_population"] = _hb_set_get_population = wasmExports["hb_set_get_population"];
    Module["_hb_set_next_many"] = _hb_set_next_many = wasmExports["hb_set_next_many"];
    Module["_hb_shape"] = _hb_shape = wasmExports["hb_shape"];
    __emscripten_timeout = wasmExports["_emscripten_timeout"];
    __emscripten_stack_restore = wasmExports["_emscripten_stack_restore"];
    __emscripten_stack_alloc = wasmExports["_emscripten_stack_alloc"];
    _emscripten_stack_get_current = wasmExports["emscripten_stack_get_current"];
  }
  var wasmImports = { _abort_js: __abort_js, _emscripten_runtime_keepalive_clear: __emscripten_runtime_keepalive_clear, _setitimer_js: __setitimer_js, emscripten_resize_heap: _emscripten_resize_heap, proc_exit: _proc_exit };
  var wasmExports = await createWasm();
  function run() {
    if (runDependencies > 0) {
      dependenciesFulfilled = run;
      return;
    }
    preRun();
    if (runDependencies > 0) {
      dependenciesFulfilled = run;
      return;
    }
    function doRun() {
      Module["calledRun"] = true;
      if (ABORT)
        return;
      initRuntime();
      readyPromiseResolve?.(Module);
      Module["onRuntimeInitialized"]?.();
      postRun();
    }
    if (Module["setStatus"]) {
      Module["setStatus"]("Running...");
      setTimeout(() => {
        setTimeout(() => Module["setStatus"](""), 1);
        doRun();
      }, 1);
    } else {
      doRun();
    }
  }
  function preInit() {
    if (Module["preInit"]) {
      if (typeof Module["preInit"] == "function")
        Module["preInit"] = [Module["preInit"]];
      while (Module["preInit"].length > 0) {
        Module["preInit"].shift()();
      }
    }
  }
  preInit();
  run();
  if (runtimeInitialized) {
    moduleRtn = Module;
  } else {
    moduleRtn = new Promise((resolve, reject) => {
      readyPromiseResolve = resolve;
      readyPromiseReject = reject;
    });
  }
  return moduleRtn;
}
var harfbuzz_default;
var init_harfbuzz = __esm(() => {
  harfbuzz_default = createHarfBuzz;
});

// node_modules/harfbuzzjs/dist/index.mjs
function track(obj, destroy) {
  const ptr = obj.ptr;
  registry.register(obj, () => destroy(ptr));
}
function init(module) {
  Module = module;
  exports = Module.wasmExports;
  freeFuncPtr = Module.addFunction((ptr) => {
    exports.free(ptr);
  }, "vi");
}
function hb_tag(s) {
  return (s.charCodeAt(0) & 255) << 24 | (s.charCodeAt(1) & 255) << 16 | (s.charCodeAt(2) & 255) << 8 | (s.charCodeAt(3) & 255) << 0;
}
function hb_untag(tag) {
  return String.fromCharCode(tag >> 24 & 255, tag >> 16 & 255, tag >> 8 & 255, tag >> 0 & 255);
}
function utf8_ptr_to_string(ptr, length) {
  let end;
  if (length == undefined)
    end = Module.HEAPU8.indexOf(0, ptr);
  else
    end = ptr + length;
  return utf8Decoder.decode(Module.HEAPU8.subarray(ptr, end));
}
function utf16_ptr_to_string(ptr, length) {
  const end = ptr / 2 + length;
  return String.fromCharCode(...Module.HEAPU16.subarray(ptr / 2, end));
}
function string_to_ascii_ptr(text) {
  const ptr = exports.malloc(text.length + 1);
  for (let i = 0;i < text.length; ++i) {
    const char = text.charCodeAt(i);
    if (char > 127)
      throw new Error("Expected ASCII text");
    Module.HEAPU8[ptr + i] = char;
  }
  Module.HEAPU8[ptr + text.length] = 0;
  return {
    ptr,
    length: text.length,
    free: function() {
      exports.free(ptr);
    }
  };
}
function language_to_string(language) {
  return utf8_ptr_to_string(exports.hb_language_to_string(language));
}
function language_from_string(str) {
  const languageStr = string_to_ascii_ptr(str);
  const languagePtr = exports.hb_language_from_string(languageStr.ptr, -1);
  languageStr.free();
  return languagePtr;
}
function typed_array_from_set(setPtr) {
  const setCount = exports.hb_set_get_population(setPtr);
  const arrayPtr = exports.malloc(setCount << 2);
  const arrayOffset = arrayPtr >> 2;
  exports.hb_set_next_many(setPtr, -1, arrayPtr, setCount);
  return Module.HEAPU32.subarray(arrayOffset, arrayOffset + setCount);
}
function color_from_int(color) {
  return {
    red: color >> 8 & 255,
    green: color >> 16 & 255,
    blue: color >> 24 & 255,
    alpha: color & 255
  };
}
var Module, exports, freeFuncPtr, utf8Decoder, utf8Encoder, registry, Blob = class {
  constructor(data) {
    const array = data instanceof Uint8Array ? data : new Uint8Array(data);
    const blobPtr = exports.malloc(array.byteLength);
    Module.HEAPU8.set(array, blobPtr);
    this.ptr = exports.hb_blob_create(blobPtr, array.byteLength, 2, blobPtr, freeFuncPtr);
    track(this, exports.hb_blob_destroy);
  }
}, HB_OT_NAME_ID_INVALID = 65535, Face = class {
  constructor(arg, index = 0) {
    if (typeof arg === "number")
      this.ptr = exports.hb_face_reference(arg);
    else
      this.ptr = exports.hb_face_create(arg.ptr, index);
    this.upem = exports.hb_face_get_upem(this.ptr);
    track(this, exports.hb_face_destroy);
  }
  referenceTable(table) {
    const blob = exports.hb_face_reference_table(this.ptr, hb_tag(table));
    const length = exports.hb_blob_get_length(blob);
    if (!length)
      return;
    const blobptr = exports.hb_blob_get_data(blob, 0);
    return Module.HEAPU8.subarray(blobptr, blobptr + length);
  }
  getAxisInfos() {
    const sp = Module.stackSave();
    const axis = Module.stackAlloc(2048);
    const c = Module.stackAlloc(4);
    Module.HEAPU32[c / 4] = 64;
    exports.hb_ot_var_get_axis_infos(this.ptr, 0, c, axis);
    const result = {};
    Array.from({ length: Module.HEAPU32[c / 4] }).forEach((_, i) => {
      const info = {
        axisIndex: Module.HEAPU32[axis / 4 + i * 8],
        tag: hb_untag(Module.HEAPU32[axis / 4 + i * 8 + 1]),
        nameId: Module.HEAPU32[axis / 4 + i * 8 + 2],
        flags: Module.HEAPU32[axis / 4 + i * 8 + 3],
        min: Module.HEAPF32[axis / 4 + i * 8 + 4],
        default: Module.HEAPF32[axis / 4 + i * 8 + 5],
        max: Module.HEAPF32[axis / 4 + i * 8 + 6]
      };
      result[info.tag] = info;
    });
    Module.stackRestore(sp);
    return result;
  }
  collectUnicodes() {
    const unicodeSetPtr = exports.hb_set_create();
    exports.hb_face_collect_unicodes(this.ptr, unicodeSetPtr);
    const result = typed_array_from_set(unicodeSetPtr);
    exports.hb_set_destroy(unicodeSetPtr);
    return result;
  }
  getTableScriptTags(table) {
    const sp = Module.stackSave();
    const tableTag = hb_tag(table);
    let startOffset = 0;
    let scriptCount = 128;
    const scriptCountPtr = Module.stackAlloc(4);
    const scriptTagsPtr = Module.stackAlloc(512);
    const tags = [];
    while (scriptCount == 128) {
      Module.HEAPU32[scriptCountPtr / 4] = scriptCount;
      exports.hb_ot_layout_table_get_script_tags(this.ptr, tableTag, startOffset, scriptCountPtr, scriptTagsPtr);
      scriptCount = Module.HEAPU32[scriptCountPtr / 4];
      const scriptTags = Module.HEAPU32.subarray(scriptTagsPtr / 4, scriptTagsPtr / 4 + scriptCount);
      tags.push(...Array.from(scriptTags).map(hb_untag));
      startOffset += scriptCount;
    }
    Module.stackRestore(sp);
    return tags;
  }
  getTableFeatureTags(table) {
    const sp = Module.stackSave();
    const tableTag = hb_tag(table);
    let startOffset = 0;
    let featureCount = 128;
    const featureCountPtr = Module.stackAlloc(4);
    const featureTagsPtr = Module.stackAlloc(512);
    const tags = [];
    while (featureCount == 128) {
      Module.HEAPU32[featureCountPtr / 4] = featureCount;
      exports.hb_ot_layout_table_get_feature_tags(this.ptr, tableTag, startOffset, featureCountPtr, featureTagsPtr);
      featureCount = Module.HEAPU32[featureCountPtr / 4];
      const featureTags = Module.HEAPU32.subarray(featureTagsPtr / 4, featureTagsPtr / 4 + featureCount);
      tags.push(...Array.from(featureTags).map(hb_untag));
      startOffset += featureCount;
    }
    Module.stackRestore(sp);
    return tags;
  }
  getScriptLanguageTags(table, scriptIndex) {
    const sp = Module.stackSave();
    const tableTag = hb_tag(table);
    let startOffset = 0;
    let languageCount = 128;
    const languageCountPtr = Module.stackAlloc(4);
    const languageTagsPtr = Module.stackAlloc(512);
    const tags = [];
    while (languageCount == 128) {
      Module.HEAPU32[languageCountPtr / 4] = languageCount;
      exports.hb_ot_layout_script_get_language_tags(this.ptr, tableTag, scriptIndex, startOffset, languageCountPtr, languageTagsPtr);
      languageCount = Module.HEAPU32[languageCountPtr / 4];
      const languageTags = Module.HEAPU32.subarray(languageTagsPtr / 4, languageTagsPtr / 4 + languageCount);
      tags.push(...Array.from(languageTags).map(hb_untag));
      startOffset += languageCount;
    }
    Module.stackRestore(sp);
    return tags;
  }
  getLanguageFeatureTags(table, scriptIndex, languageIndex) {
    const sp = Module.stackSave();
    const tableTag = hb_tag(table);
    let startOffset = 0;
    let featureCount = 128;
    const featureCountPtr = Module.stackAlloc(4);
    const featureTagsPtr = Module.stackAlloc(512);
    const tags = [];
    while (featureCount == 128) {
      Module.HEAPU32[featureCountPtr / 4] = featureCount;
      exports.hb_ot_layout_language_get_feature_tags(this.ptr, tableTag, scriptIndex, languageIndex, startOffset, featureCountPtr, featureTagsPtr);
      featureCount = Module.HEAPU32[featureCountPtr / 4];
      const featureTags = Module.HEAPU32.subarray(featureTagsPtr / 4, featureTagsPtr / 4 + featureCount);
      tags.push(...Array.from(featureTags).map(hb_untag));
      startOffset += featureCount;
    }
    Module.stackRestore(sp);
    return tags;
  }
  getFeatureLookups(table, featureIndex) {
    const sp = Module.stackSave();
    const tableTag = hb_tag(table);
    let startOffset = 0;
    let lookupCount = 128;
    const lookupCountPtr = Module.stackAlloc(4);
    const lookupIndexesPtr = Module.stackAlloc(512);
    const lookups = [];
    while (lookupCount == 128) {
      Module.HEAPU32[lookupCountPtr / 4] = lookupCount;
      exports.hb_ot_layout_feature_get_lookups(this.ptr, tableTag, featureIndex, startOffset, lookupCountPtr, lookupIndexesPtr);
      lookupCount = Module.HEAPU32[lookupCountPtr / 4];
      const lookupIndexes = Module.HEAPU32.subarray(lookupIndexesPtr / 4, lookupIndexesPtr / 4 + lookupCount);
      lookups.push(...Array.from(lookupIndexes));
      startOffset += lookupCount;
    }
    Module.stackRestore(sp);
    return lookups;
  }
  getGlyphClass(glyph) {
    return exports.hb_ot_layout_get_glyph_class(this.ptr, glyph);
  }
  listNames() {
    const sp = Module.stackSave();
    const numEntriesPtr = Module.stackAlloc(4);
    const entriesPtr = exports.hb_ot_name_list_names(this.ptr, numEntriesPtr);
    const numEntries = Module.HEAPU32[numEntriesPtr / 4];
    const entries = [];
    for (let i = 0;i < numEntries; i++)
      entries.push({
        nameId: Module.HEAPU32[entriesPtr / 4 + i * 3],
        language: language_to_string(Module.HEAPU32[entriesPtr / 4 + i * 3 + 2])
      });
    Module.stackRestore(sp);
    return entries;
  }
  getName(nameId, language) {
    const sp = Module.stackSave();
    const languagePtr = language_from_string(language);
    const nameLen = exports.hb_ot_name_get_utf16(this.ptr, nameId, languagePtr, 0, 0) + 1;
    const textSizePtr = Module.stackAlloc(4);
    const textPtr = exports.malloc(nameLen * 2);
    Module.HEAPU32[textSizePtr / 4] = nameLen;
    exports.hb_ot_name_get_utf16(this.ptr, nameId, languagePtr, textSizePtr, textPtr);
    const name = utf16_ptr_to_string(textPtr, nameLen - 1);
    exports.free(textPtr);
    Module.stackRestore(sp);
    return name;
  }
  getFeatureNameIds(table, featureIndex) {
    const sp = Module.stackSave();
    const tableTag = hb_tag(table);
    const labelIdPtr = Module.stackAlloc(4);
    const tooltipIdPtr = Module.stackAlloc(4);
    const sampleIdPtr = Module.stackAlloc(4);
    const numNamedParametersPtr = Module.stackAlloc(4);
    const firstParameterIdPtr = Module.stackAlloc(4);
    const found = exports.hb_ot_layout_feature_get_name_ids(this.ptr, tableTag, featureIndex, labelIdPtr, tooltipIdPtr, sampleIdPtr, numNamedParametersPtr, firstParameterIdPtr);
    let names;
    if (found) {
      const uiLabelNameId = Module.HEAPU32[labelIdPtr / 4];
      const uiTooltipTextNameId = Module.HEAPU32[tooltipIdPtr / 4];
      const sampleTextNameId = Module.HEAPU32[sampleIdPtr / 4];
      const numNamedParameters = Module.HEAPU32[numNamedParametersPtr / 4];
      const firstParameterId = Module.HEAPU32[firstParameterIdPtr / 4];
      names = { paramUiLabelNameIds: Array.from({ length: numNamedParameters }, (_, i) => firstParameterId + i) };
      if (uiLabelNameId != HB_OT_NAME_ID_INVALID)
        names.uiLabelNameId = uiLabelNameId;
      if (uiTooltipTextNameId != HB_OT_NAME_ID_INVALID)
        names.uiTooltipTextNameId = uiTooltipTextNameId;
      if (sampleTextNameId != HB_OT_NAME_ID_INVALID)
        names.sampleTextNameId = sampleTextNameId;
    }
    Module.stackRestore(sp);
    return names;
  }
  hasColorPalettes() {
    return !!exports.hb_ot_color_has_palettes(this.ptr);
  }
  getColorPalettes() {
    const count = exports.hb_ot_color_palette_get_count(this.ptr);
    const palettes = [];
    const sp = Module.stackSave();
    const countPtr = Module.stackAlloc(4);
    const colorsPtr = Module.stackAlloc(512);
    for (let i = 0;i < count; i++) {
      const colors = [];
      let startOffset = 0;
      let colorCount = 128;
      while (colorCount === 128) {
        Module.HEAPU32[countPtr / 4] = colorCount;
        exports.hb_ot_color_palette_get_colors(this.ptr, i, startOffset, countPtr, colorsPtr);
        colorCount = Module.HEAPU32[countPtr / 4];
        for (let j = 0;j < colorCount; j++) {
          const color = color_from_int(Module.HEAPU32[colorsPtr / 4 + j]);
          const nameId = exports.hb_ot_color_palette_color_get_name_id(this.ptr, startOffset + j);
          if (nameId != HB_OT_NAME_ID_INVALID)
            color.nameId = nameId;
          colors.push(color);
        }
        startOffset += colorCount;
      }
      const palette = {
        colors,
        flags: exports.hb_ot_color_palette_get_flags(this.ptr, i)
      };
      const nameId = exports.hb_ot_color_palette_get_name_id(this.ptr, i);
      if (nameId != HB_OT_NAME_ID_INVALID)
        palette.nameId = nameId;
      palettes.push(palette);
    }
    Module.stackRestore(sp);
    return palettes;
  }
  hasColorLayers() {
    return !!exports.hb_ot_color_has_layers(this.ptr);
  }
  getGlyphColorLayers(glyph) {
    const layers = [];
    const sp = Module.stackSave();
    const countPtr = Module.stackAlloc(4);
    const layersPtr = Module.stackAlloc(1024);
    let startOffset = 0;
    let layerCount = 128;
    while (layerCount === 128) {
      Module.HEAPU32[countPtr / 4] = layerCount;
      exports.hb_ot_color_glyph_get_layers(this.ptr, glyph, startOffset, countPtr, layersPtr);
      layerCount = Module.HEAPU32[countPtr / 4];
      for (let i = 0;i < layerCount; i++) {
        const o = layersPtr / 4 + i * 2;
        const layer = { glyph: Module.HEAPU32[o] };
        const colorIndex = Module.HEAPU32[o + 1];
        if (colorIndex != 65535)
          layer.colorIndex = colorIndex;
        layers.push(layer);
      }
      startOffset += layerCount;
    }
    Module.stackRestore(sp);
    return layers;
  }
  hasColorPaint() {
    return !!exports.hb_ot_color_has_paint(this.ptr);
  }
  glyphHasColorPaint(glyph) {
    return !!exports.hb_ot_color_glyph_has_paint(this.ptr, glyph);
  }
  hasColorPng() {
    return !!exports.hb_ot_color_has_png(this.ptr);
  }
}, MetricsTag, BufferSerializeFormat, Feature;
var init_dist = __esm(async () => {
  init_harfbuzz();
  utf8Decoder = new TextDecoder("utf8");
  utf8Encoder = new TextEncoder;
  registry = new FinalizationRegistry((cleanup) => {
    cleanup();
  });
  MetricsTag = {
    HORIZONTAL_ASCENDER: hb_tag("hasc"),
    HORIZONTAL_DESCENDER: hb_tag("hdsc"),
    HORIZONTAL_LINE_GAP: hb_tag("hlgp"),
    HORIZONTAL_CLIPPING_ASCENT: hb_tag("hcla"),
    HORIZONTAL_CLIPPING_DESCENT: hb_tag("hcld"),
    VERTICAL_ASCENDER: hb_tag("vasc"),
    VERTICAL_DESCENDER: hb_tag("vdsc"),
    VERTICAL_LINE_GAP: hb_tag("vlgp"),
    HORIZONTAL_CARET_RISE: hb_tag("hcrs"),
    HORIZONTAL_CARET_RUN: hb_tag("hcrn"),
    HORIZONTAL_CARET_OFFSET: hb_tag("hcof"),
    VERTICAL_CARET_RISE: hb_tag("vcrs"),
    VERTICAL_CARET_RUN: hb_tag("vcrn"),
    VERTICAL_CARET_OFFSET: hb_tag("vcof"),
    X_HEIGHT: hb_tag("xhgt"),
    CAP_HEIGHT: hb_tag("cpht"),
    SUBSCRIPT_EM_X_SIZE: hb_tag("sbxs"),
    SUBSCRIPT_EM_Y_SIZE: hb_tag("sbys"),
    SUBSCRIPT_EM_X_OFFSET: hb_tag("sbxo"),
    SUBSCRIPT_EM_Y_OFFSET: hb_tag("sbyo"),
    SUPERSCRIPT_EM_X_SIZE: hb_tag("spxs"),
    SUPERSCRIPT_EM_Y_SIZE: hb_tag("spys"),
    SUPERSCRIPT_EM_X_OFFSET: hb_tag("spxo"),
    SUPERSCRIPT_EM_Y_OFFSET: hb_tag("spyo"),
    STRIKEOUT_SIZE: hb_tag("strs"),
    STRIKEOUT_OFFSET: hb_tag("stro"),
    UNDERLINE_SIZE: hb_tag("unds"),
    UNDERLINE_OFFSET: hb_tag("undo")
  };
  BufferSerializeFormat = {
    INVALID: 0,
    TEXT: hb_tag("TEXT"),
    JSON: hb_tag("JSON")
  };
  Feature = class Feature {
    static {
      this.GLOBAL_START = 0;
    }
    static {
      this.GLOBAL_END = 4294967295;
    }
    constructor(tag, value = 1, start = Feature.GLOBAL_START, end = Feature.GLOBAL_END) {
      this.tag = tag;
      this.value = value;
      this.start = start;
      this.end = end;
    }
    static fromString(str) {
      const sp = Module.stackSave();
      const featurePtr = Module.stackAlloc(16);
      const strPtr = string_to_ascii_ptr(str);
      let feature;
      if (exports.hb_feature_from_string(strPtr.ptr, -1, featurePtr))
        feature = new Feature(hb_untag(Module.HEAPU32[featurePtr / 4]), Module.HEAPU32[featurePtr / 4 + 1], Module.HEAPU32[featurePtr / 4 + 2], Module.HEAPU32[featurePtr / 4 + 3]);
      strPtr.free();
      Module.stackRestore(sp);
      return feature;
    }
    toString() {
      const sp = Module.stackSave();
      const featurePtr = Module.stackAlloc(16);
      this.writeTo(featurePtr);
      const bufLen = 128;
      const bufPtr = Module.stackAlloc(bufLen);
      exports.hb_feature_to_string(featurePtr, bufPtr, bufLen);
      const result = utf8_ptr_to_string(bufPtr);
      Module.stackRestore(sp);
      return result;
    }
    writeTo(ptr) {
      Module.HEAPU32[ptr / 4] = hb_tag(this.tag);
      Module.HEAPU32[ptr / 4 + 1] = this.value;
      Module.HEAPU32[ptr / 4 + 2] = this.start;
      Module.HEAPU32[ptr / 4 + 3] = this.end;
    }
  };
  init(await harfbuzz_default());
});

// src/main.ts
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
var fontsDir = new URL("./fonts/", import.meta.url);
async function selfCheck() {
  const font = fileURLToPath(new URL("Inter-Medium.ttf", fontsDir));
  if (!existsSync(font))
    throw new Error(`missing bundled font: ${font}`);
  const hb = await init_dist().then(() => ({}));
  const { readFileSync } = await import("node:fs");
  const data = readFileSync(font);
  const face = new Face(new Blob(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength)));
  if (face.upem <= 0)
    throw new Error("harfbuzz failed to load the font");
  console.log("touchmark self-check ok");
}
if (process.argv.includes("--self-check")) {
  await selfCheck();
}
export {
  fontsDir
};
