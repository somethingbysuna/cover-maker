"use strict";

const get = (id) => document.getElementById(id);
const formats = [
  { id: "back", name: "Contracapa", width: 242, height: 344, suffix: "COV2" },
  { id: "spine", name: "Lateral", width: 18, height: 240, suffix: "LAB", template: "faixa-lombada.png", band: 756 / 2160 },
  { id: "front", name: "Capa", width: 140, height: 200, suffix: "COV", template: "faixa-capa.png", band: 271 / 2160 },
  { id: "disc", name: "Disco", width: 128, height: 128, suffix: "ICO", template: "modelo-disco.png" },
];
const defaults = { fit: "fill", zoom: 100, x: 0, y: 0, angle: 0 };
const spineFormat = formats[1];
const coverFormat = formats[2];
const modelDefaults = { color: "#10131e", template: false, hole: true, title: "", titleBackground: "white", brazilFlag: false };
const boxModel = { title: "", titleBackground: "white", template: true };
const controls = [...Object.keys(defaults), ...Object.keys(modelDefaults)];
const titlePlateColor = "#f5f3f7";
let selected = coverFormat;
let individualView = null;
let boxMode = false;
const boxTextures = new Map();
const textureSettings = ["image", ...Object.keys(defaults), "color", "template", "title", "titleBackground", "brazilFlag"];
let cachedWrap;
let pendingBoxFrame = null;
const pickerToggle = get("piece-picker-toggle");
const pickerOptions = get("formats");

const platformTabs = get("platform-tabs");
const platformLogo = get("platform-logo");
function syncPlatformLogo() {
  const source = platformTabs.querySelector('[role="tab"][aria-selected="true"]')?.dataset.logo;
  if (source && platformLogo.getAttribute("src") !== source) {
    platformLogo.src = source;
    playEntrance(platformLogo, "fade-enter");
  }
  platformLogo.hidden = !source;
}
new MutationObserver(syncPlatformLogo).observe(platformTabs, {
  subtree: true, childList: true, attributes: true, attributeFilter: ["aria-selected", "data-logo"],
});

function drawBrazilFlag(ctx, width, height) {
  const scale = width * .24 / 20;
  const margin = width * .05;
  ctx.save();
  ctx.translate(width - margin - 20 * scale, height - margin - 14 * scale);
  ctx.scale(scale, scale);
  ctx.fillStyle = "#009739";
  ctx.fillRect(0, 0, 20, 14);
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = .35;
  ctx.strokeRect(0, 0, 20, 14);
  ctx.fillStyle = "#ffdf00";
  ctx.beginPath();
  ctx.moveTo(1.7, 7);
  ctx.lineTo(10, 1.7);
  ctx.lineTo(18.3, 7);
  ctx.lineTo(10, 12.3);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(10, 7, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = "#002776";
  ctx.fill();
  ctx.clip();
  ctx.beginPath();
  ctx.moveTo(6.3, 5.7);
  ctx.quadraticCurveTo(10.2, 5.1, 13.7, 8.1);
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = .88;
  ctx.stroke();
  for (const [x, y, radius] of [
    [11.6, 5.7, .17], [7.6, 7.2, .2], [8.5, 7.7, .12], [9.3, 8.7, .19],
    [10.1, 7.5, .14], [10.8, 8.2, .22], [11.3, 9.2, .12], [12.2, 8.7, .17],
  ]) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = "#fff";
    ctx.fill();
  }
  ctx.restore();
}

function drawArtwork(ctx, state, width, height, bandHeight) {
  const { naturalWidth, naturalHeight } = state.image;
  const artHeight = height - bandHeight;
  const fit = state.fit === "fill" ? Math.max : Math.min;
  const scale = fit(width / naturalWidth, artHeight / naturalHeight) * state.zoom / 100;
  ctx.save();
  ctx.translate(width * (.5 + state.x / 100), bandHeight + artHeight / 2 + height * state.y / 100);
  ctx.rotate(state.angle * Math.PI / 180);
  const imageWidth = naturalWidth * scale;
  const imageHeight = naturalHeight * scale;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(state.image, -imageWidth / 2, -imageHeight / 2, imageWidth, imageHeight);
  ctx.restore();
}

function bandFor(format, height) {
  const model = format.headerModel || coverFormat.state || format.state;
  return model.template ? height * (format.band || 0) : 0;
}

function render(format, canvas, preview = false, wrapSlice = null) {
  const { width, height } = canvas;
  const ctx = canvas.getContext("2d");
  const state = format.state;
  const disc = format.id === "disc";
  const spine = format.id === "spine";
  const radius = width * (state.template ? 294 / 600 : .49);
  const bandHeight = bandFor(format, height);
  const artHeight = height - bandHeight;

  ctx.clearRect(0, 0, width, height);
  ctx.save();
  if (disc) {
    ctx.beginPath();
    ctx.arc(width / 2, height / 2, radius, 0, Math.PI * 2);
    ctx.clip();
  }
  ctx.fillStyle = state.color;
  ctx.fillRect(0, 0, width, height);
  if (state.image || wrapSlice) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, bandHeight, width, artHeight);
    ctx.clip();
    if (wrapSlice) {
      const source = wrapSlice.canvas;
      ctx.drawImage(source, wrapSlice.x, 0, wrapSlice.width, source.height, 0, 0, width, height);
    } else {
      drawArtwork(ctx, state, width, height, bandHeight);
    }
    ctx.restore();
  } else if (preview) {
    const gradient = ctx.createLinearGradient(0, bandHeight, width, height);
    gradient.addColorStop(0, "#30324a");
    gradient.addColorStop(1, state.color);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, bandHeight, width, artHeight);
    if (!spine) {
      ctx.fillStyle = "#ddcffb";
      ctx.font = `600 ${width * .085}px Segoe UI, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("+ Imagem", width / 2, bandHeight + artHeight * (disc ? .29 : .5));
    }
  }
  if (bandHeight) {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, width, bandHeight);
  }
  if ((bandHeight || (disc && state.template)) && format.overlay) {
    if (disc) {
      ctx.restore();
      ctx.save();
    }
    ctx.drawImage(format.overlay, 0, 0, width, bandHeight || height);
  }
  if (format.id === "front" && state.brazilFlag) drawBrazilFlag(ctx, width, height);
  if (spine && state.title.trim()) {
    const plateWidth = width * .78;
    const plateHeight = artHeight * .9;
    const whiteBackground = state.titleBackground === "white";
    const title = state.title.trim();
    const maxTitleWidth = plateHeight * .94;
    ctx.translate(width / 2, bandHeight + artHeight / 2);
    ctx.rotate(Math.PI / 2);
    if (whiteBackground) {
      ctx.fillStyle = titlePlateColor;
      ctx.fillRect(-plateHeight / 2, -plateWidth / 2, plateHeight, plateWidth);
    }
    ctx.font = `bold ${width * .53}px Segoe UI, sans-serif`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    if (!whiteBackground) {
      ctx.strokeStyle = "#191622";
      ctx.lineWidth = width * .085;
      ctx.lineJoin = "round";
      ctx.strokeText(title, 0, 0, maxTitleWidth);
    }
    ctx.fillStyle = whiteBackground ? "#191622" : "#fff";
    ctx.fillText(title, 0, 0, maxTitleWidth);
  }
  ctx.restore();
  if (disc && state.hole) {
    ctx.save();
    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath();
    ctx.arc(width / 2, height / 2, width * .06, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function paintBoxFace(ctx, texture, left, right) {
  const overlap = 1 / ctx.getTransform().a;
  const steps = Math.max(1, Math.min(texture.width, Math.ceil((right.x - left.x) / overlap), 240));
  for (let i = 0; i < steps; i++) {
    const part = i / steps;
    const slice = (right.x - left.x) / steps;
    const x = left.x + (right.x - left.x) * part;
    const top = left.top + (right.top - left.top) * part;
    const bottom = left.bottom + (right.bottom - left.bottom) * part;
    ctx.save();
    ctx.transform(1, (right.top - left.top) / (right.x - left.x), 0, 1, x, top);
    ctx.drawImage(texture, texture.width * part, 0, texture.width / steps, texture.height,
      0, 0, slice + (i + 1 < steps ? overlap : 0), bottom - top);
    ctx.restore();
  }
}

function wrapArtwork(frontWidth, sideWidth, height, preview) {
  const state = coverFormat.state;
  if (!state.image) {
    if (preview) cachedWrap = null;
    return null;
  }
  const bandHeight = bandFor({ ...coverFormat, headerModel: boxModel }, height);
  const key = [frontWidth, sideWidth, height, state.image, bandHeight, ...Object.keys(defaults).map((setting) => state[setting])];
  if (preview && cachedWrap?.key.every((value, index) => value === key[index])) return cachedWrap.canvas;
  const canvas = document.createElement("canvas");
  canvas.width = frontWidth + sideWidth;
  canvas.height = height;
  drawArtwork(canvas.getContext("2d"), state, canvas.width, height, bandHeight);
  if (preview) cachedWrap = { key, canvas };
  return canvas;
}

function boxTexture(format, width, height, preview, state = format.state, wrapSlice = null) {
  width = Math.max(1, Math.round(width));
  height = Math.max(1, Math.round(height));
  const key = [width, height, format.overlay, boxModel.template, wrapSlice?.canvas,
    ...textureSettings.map((setting) => state[setting])];
  const cached = preview && boxTextures.get(format.id);
  if (cached && cached.key.every((value, index) => value === key[index])) return cached.canvas;
  const canvas = cached ? cached.canvas : document.createElement("canvas");
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  render({ ...format, state, headerModel: boxModel }, canvas, preview && format === coverFormat, wrapSlice);
  if (preview) boxTextures.set(format.id, { key, canvas });
  return canvas;
}

function renderBox(canvas, preview = false) {
  const { width, height } = canvas;
  const ctx = canvas.getContext("2d");
  const modelWidth = 688;
  const modelHeight = 1075;
  const scale = Math.min(width / modelWidth, height / modelHeight);
  ctx.clearRect(0, 0, width, height);
  ctx.save();
  ctx.translate((width - modelWidth * scale) / 2, (height - modelHeight * scale) / 2);
  ctx.scale(scale, scale);
  // Fixed outline and insert edges measured from the reference case.
  ctx.beginPath();
  ctx.moveTo(8, 23);
  ctx.lineTo(48, 8);
  ctx.lineTo(682, 67);
  ctx.lineTo(686, 1035);
  ctx.lineTo(48, 1071);
  ctx.lineTo(8, 1055);
  ctx.closePath();
  ctx.fillStyle = "#41444c";
  ctx.fill();

  const frontPixels = Math.max(1, Math.round(607 * scale));
  const sidePixels = Math.max(1, Math.round(39 * scale));
  const artPixels = Math.max(1, Math.round(frontPixels * coverFormat.height / coverFormat.width));
  const wrap = wrapArtwork(frontPixels, sidePixels, artPixels, preview);
  const frontSlice = wrap && { canvas: wrap, x: sidePixels, width: frontPixels };
  const artwork = boxTexture(coverFormat, frontPixels, artPixels, preview, coverFormat.state, frontSlice);
  paintBoxFace(ctx, artwork,
    { x: 57, top: 33, bottom: 1055 },
    { x: 664, top: 89, bottom: 1021 });
  const white = boxModel.titleBackground === "white";
  const sideSlice = !white && wrap ? { canvas: wrap, x: 0, width: sidePixels } : null;
  const lateral = boxTexture(spineFormat, sidePixels, artPixels, preview, {
    ...spineFormat.state,
    title: boxModel.title,
    titleBackground: boxModel.titleBackground,
    color: white ? titlePlateColor : coverFormat.state.color,
    image: null,
  }, sideSlice);
  paintBoxFace(ctx, lateral,
    { x: 8, top: 52, bottom: 1043 },
    { x: 47, top: 33, bottom: 1055 });
  ctx.restore();
}

function refreshPreview(format) {
  if (format !== coverFormat || !boxMode) render(format, format.canvas, true);
  if (!boxMode || (format !== coverFormat && format !== spineFormat) || pendingBoxFrame !== null) return;
  pendingBoxFrame = requestAnimationFrame(() => {
    pendingBoxFrame = null;
    if (boxMode) renderBox(coverFormat.canvas, true);
  });
}

function playEntrance(element, animation = "pane-enter") {
  element.classList.remove(animation);
  // Commit the removal so the next class change restarts the fade.
  void element.offsetWidth;
  element.classList.add(animation);
}

function controlState(control) {
  if (selected === coverFormat && boxMode && Object.hasOwn(boxModel, control)) return boxModel;
  if ((selected === coverFormat || selected === spineFormat) && control === "template") return coverFormat.state;
  return selected.state;
}

function syncResetButtons() {
  const { state } = selected;
  const changed = (values) => Object.entries(values).some(([key, value]) => controlState(key)[key] !== value);
  get("reset").disabled = !state.image || !changed(defaults);
  get("reset-model").disabled = !changed(selected.modelDefaults);
}

function sync() {
  for (const format of formats) {
    const active = format === selected;
    format.tab.setAttribute("aria-pressed", format === individualView);
    format.tab.hidden = boxMode && format !== coverFormat && format.id !== "disc";
    format.surface.setAttribute("aria-pressed", active);
    format.surface.classList.toggle("has-image", Boolean(format.state.image));
  }
  const { id, name, width, height, state } = selected;
  get("piece-name").textContent = name;
  get("size").textContent = `${width} × ${height} px`;
  get("filename").textContent = state.filename || "PNG, JPEG, WebP e outros formatos do navegador";
  get("filename").title = state.filename || "";
  get("framing").disabled = !state.image;
  syncResetButtons();
  get("remove").disabled = !state.image && !state.pending;
  const boxCover = boxMode && selected === coverFormat;
  get("template-row").hidden = !selected.template;
  get("hole-row").hidden = id !== "disc";
  get("cover-options").hidden = selected !== coverFormat;
  get("title-row").hidden = id !== "spine" && !boxCover;
  get("title-background-label").textContent = boxCover ? "Fundo da lateral" : "Fundo do título";
  for (const control of controls) {
    const input = get(control);
    const value = controlState(control)[control];
    if (input.type === "checkbox") input.checked = value;
    else input.value = value;
  }
  get("zoom-value").textContent = `${state.zoom}%`;
  get("angle-value").textContent = `${state.angle}°`;
}

function choose(format) {
  const changed = selected !== format;
  selected = format;
  get("status").textContent = "";
  sync();
  if (changed) playEntrance(get("inspector").querySelector(".inspector-title"), "fade-enter");
}

function showPieces(format) {
  if (individualView === format) return;
  individualView = format;
  if (format) choose(format);
  else sync();
  updateView();
}

function updateView() {
  const pieces = get("pieces");
  pieces.dataset.mode = boxMode ? "box" : "flat";
  pieces.dataset.view = individualView?.id || (boxMode ? "box-all" : "all");
  get("show-all").setAttribute("aria-pressed", !individualView);
  get("stage-hint").textContent = individualView
    ? "Arraste uma imagem para a prévia."
    : "Arraste uma imagem para a peça que deseja editar.";
  for (const piece of formats) {
    piece.preview.hidden = Boolean((individualView && piece !== individualView) || (boxMode && piece !== coverFormat && piece.id !== "disc"));
  }
  playEntrance(pieces);
}

function setPieceOptions(expanded) {
  pickerOptions.hidden = !expanded;
  pickerToggle.setAttribute("aria-expanded", expanded);
  pickerToggle.setAttribute("aria-label", expanded ? "Recolher peças individuais e mostrar todas" : "Mostrar peças individuais");
  if (expanded) playEntrance(pickerOptions, "fade-enter");
  else showPieces(null);
}

function notify(format, message) {
  if (format === selected) get("status").textContent = message;
}

function loadImage(source) {
  const image = new Image();
  image.src = source;
  return image.decode().then(() => image);
}

async function importImage(format, file) {
  if (!file) return;
  const request = Symbol();
  format.state.pending = request;
  sync();
  notify(format, "Carregando imagem…");
  const source = URL.createObjectURL(file);
  try {
    const image = await loadImage(source);
    if (format.state.pending !== request) return;
    Object.assign(format.state, defaults, { image, filename: file.name });
    refreshPreview(format);
    notify(format, "Imagem importada.");
  } catch {
    if (format.state.pending === request) notify(format, "O navegador não conseguiu abrir esta imagem.");
  } finally {
    URL.revokeObjectURL(source);
    if (format.state.pending === request) format.state.pending = null;
    sync();
  }
}

function enableDrag(format) {
  const { surface, state } = format;
  let drag;
  surface.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0 || !state.image) return;
    choose(format);
    surface.setPointerCapture(event.pointerId);
    surface.classList.add("dragging");
    drag = { pointer: event.pointerId, x: event.clientX, y: event.clientY, offsetX: state.x, offsetY: state.y };
  });
  surface.addEventListener("pointermove", (event) => {
    if (drag?.pointer !== event.pointerId) return;
    const rect = surface.getBoundingClientRect();
    const limit = (value) => Math.max(-150, Math.min(150, Math.round(value)));
    state.x = limit(drag.offsetX + (event.clientX - drag.x) / rect.width * 100);
    state.y = limit(drag.offsetY + (event.clientY - drag.y) / rect.height * 100);
    refreshPreview(format);
    sync();
  });
  surface.addEventListener("lostpointercapture", () => {
    drag = null;
    surface.classList.remove("dragging");
  });
  surface.addEventListener("dragover", (event) => {
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    surface.classList.add("over");
  });
  surface.addEventListener("dragleave", () => surface.classList.remove("over"));
  surface.addEventListener("drop", (event) => {
    event.preventDefault();
    surface.classList.remove("over");
    const file = event.dataTransfer.files[0];
    if (!file) return;
    choose(format);
    importImage(format, file);
  });
}

for (const format of formats) {
  format.modelDefaults = { ...modelDefaults, template: Boolean(format.template) };
  format.state = { ...defaults, ...format.modelDefaults };
  format.tab = document.createElement("button");
  format.tab.type = "button";
  format.tab.textContent = format.name;
  format.tab.addEventListener("click", () => showPieces(format));
  format.surface = document.createElement("button");
  format.surface.type = "button";
  format.surface.setAttribute("aria-label", `Editar ${format.name.toLowerCase()}`);
  format.surface.addEventListener("click", () => choose(format));
  format.canvas = document.createElement("canvas");
  format.canvas.width = format.width * 3;
  format.canvas.height = format.height * 3;
  format.surface.append(format.canvas);
  const label = document.createElement("span");
  label.textContent = format.name;
  const piece = document.createElement("div");
  piece.className = "piece";
  piece.dataset.id = format.id;
  format.preview = piece;
  piece.append(format.surface, label);
  get("pieces").append(piece);
  enableDrag(format);
  refreshPreview(format);
  if (format.template) {
    format.ready = loadImage(templates[format.template]).then((overlay) => {
      format.overlay = overlay;
      refreshPreview(format);
    }).catch(() => {
      format.modelDefaults.template = false;
      format.state.template = false;
      sync();
      refreshPreview(format);
      notify(format, "O arquivo do modelo não pôde ser carregado.");
    });
  }
}

for (const format of [formats[2], formats[1], formats[3], formats[0]]) pickerOptions.append(format.tab);
sync();
get("show-all").addEventListener("click", () => showPieces(null));
get("view-mode").addEventListener("click", (event) => {
  boxMode = !boxMode;
  individualView = null;
  event.currentTarget.setAttribute("aria-pressed", boxMode);
  if (boxMode && selected !== coverFormat && selected.id !== "disc") {
    choose(coverFormat);
  } else {
    sync();
  }
  refreshPreview(coverFormat);
  updateView();
});
pickerToggle.addEventListener("click", () => setPieceOptions(pickerOptions.hidden));
pickerToggle.closest("nav").addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || pickerOptions.hidden) return;
  setPieceOptions(false);
  pickerToggle.focus();
});

for (const control of controls) {
  const input = get(control);
  input.addEventListener("input", () => {
    let value = input.value;
    if (input.type === "checkbox") value = input.checked;
    if (input.type === "range") value = input.valueAsNumber;
    controlState(control)[control] = value;
    refreshPreview(selected);
    if (control === "template" && !boxMode && (selected === coverFormat || selected === spineFormat)) {
      refreshPreview(selected === coverFormat ? spineFormat : coverFormat);
    }
    syncResetButtons();
    get("zoom-value").textContent = `${selected.state.zoom}%`;
    get("angle-value").textContent = `${selected.state.angle}°`;
  });
}

const picker = get("file");
let pickerFormat;
get("import").addEventListener("click", () => {
  pickerFormat = selected;
  picker.click();
});
picker.addEventListener("change", () => {
  importImage(pickerFormat, picker.files[0]);
  picker.value = "";
});
get("stage").addEventListener("dragover", (event) => {
  if (event.dataTransfer.types.includes("Files")) event.preventDefault();
});
get("stage").addEventListener("drop", (event) => {
  event.preventDefault();
  if (!event.target.closest(".piece button")) importImage(selected, event.dataTransfer.files[0]);
});
get("reset").addEventListener("click", () => {
  Object.assign(selected.state, defaults);
  refreshPreview(selected);
  sync();
  notify(selected, "Enquadramento restaurado.");
});
get("reset-model").addEventListener("click", () => {
  for (const [control, value] of Object.entries(selected.modelDefaults)) {
    controlState(control)[control] = value;
  }
  refreshPreview(selected);
  if (!boxMode && (selected === coverFormat || selected === spineFormat)) {
    refreshPreview(selected === coverFormat ? spineFormat : coverFormat);
  }
  sync();
  notify(selected, "Modelo restaurado.");
});
get("remove").addEventListener("click", () => {
  Object.assign(selected.state, defaults, { pending: null, image: null, filename: "" });
  refreshPreview(selected);
  sync();
  notify(selected, "Imagem removida.");
});
const exportDialog = get("export-dialog");
const exportMode = get("export-mode");
const exportWidth = get("export-width");
const exportHeight = get("export-height");
const exportStyle = get("export-style");
const exportType = get("export-type");
const lockRatio = get("lock-ratio");
const maxExportSize = Number(exportWidth.max);
let exportFormat;
let lastDimension = exportWidth;

function matchExportRatio(input) {
  if (!lockRatio.checked || !input.validity.valid) return;
  const ratio = exportFormat.width / exportFormat.height;
  const other = input === exportWidth ? exportHeight : exportWidth;
  const scale = input === exportWidth ? 1 / ratio : ratio;
  other.value = Math.max(1, Math.round(input.valueAsNumber * scale));
}

function syncRatioLimits() {
  const ratio = exportFormat.width / exportFormat.height;
  exportWidth.max = lockRatio.checked ? Math.min(maxExportSize, Math.floor(maxExportSize * ratio)) : maxExportSize;
  exportHeight.max = lockRatio.checked ? Math.min(maxExportSize, Math.floor(maxExportSize / ratio)) : maxExportSize;
  if (lockRatio.checked && lastDimension.validity.rangeOverflow) lastDimension.value = lastDimension.max;
  matchExportRatio(lastDimension);
}

function syncExportMode() {
  const custom = exportMode.value === "custom";
  get("export-dimensions").hidden = !custom;
  get("export-dimensions").disabled = !custom;
  get("export-note").hidden = !custom;
}

function syncExportType() {
  const jpeg = exportType.value === "jpeg";
  get("jpeg-note").hidden = !jpeg;
  get("download").textContent = jpeg ? "Baixar JPEG" : "Baixar PNG";
}

get("export").addEventListener("click", () => {
  exportFormat = selected;
  const exportBox = boxMode && exportFormat === coverFormat;
  get("export-style-row").hidden = !exportBox;
  exportStyle.value = exportBox ? "box" : "flat";
  const { name, width, height } = exportFormat;
  get("export-piece").textContent = `${name} · Modelo OPL · ${width} × ${height} px`;
  exportMode.value = "preset";
  exportWidth.value = width;
  exportHeight.value = height;
  lastDimension = exportWidth;
  lockRatio.checked = false;
  syncRatioLimits();
  syncExportMode();
  syncExportType();
  exportDialog.showModal();
});
exportMode.addEventListener("change", syncExportMode);
exportType.addEventListener("change", syncExportType);
lockRatio.addEventListener("change", syncRatioLimits);
for (const input of [exportWidth, exportHeight]) {
  input.addEventListener("input", () => {
    lastDimension = input;
    matchExportRatio(input);
  });
}
get("export-cancel").addEventListener("click", () => exportDialog.close());
get("export-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const format = exportFormat;
  const exportBox = format === coverFormat && exportStyle.value === "box";
  const jpeg = exportType.value === "jpeg";
  const mimeType = jpeg ? "image/jpeg" : "image/png";
  const custom = exportMode.value === "custom";
  const width = custom ? exportWidth.valueAsNumber : format.width;
  const height = custom ? exportHeight.valueAsNumber : format.height;
  exportDialog.close();
  await format.ready;
  if (exportBox) await spineFormat.ready;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  if (exportBox) {
    renderBox(canvas);
  } else if (width * format.height === height * format.width) {
    render(format, canvas);
  } else {
    const artwork = document.createElement("canvas");
    const scale = Math.min(width / format.width, height / format.height);
    artwork.width = Math.max(1, Math.round(format.width * scale));
    artwork.height = Math.max(1, Math.round(format.height * scale));
    render(format, artwork);
    canvas.getContext("2d").drawImage(artwork, Math.floor((width - artwork.width) / 2), Math.floor((height - artwork.height) / 2));
  }
  if (jpeg) {
    const ctx = canvas.getContext("2d");
    ctx.globalCompositeOperation = "destination-over";
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, width, height);
  }
  canvas.toBlob((blob) => {
    if (!blob || blob.type !== mimeType) {
      notify(format, "Não foi possível gerar o arquivo.");
      return;
    }
    const filename = `PS2_${format.suffix}${exportBox ? "_3D" : ""}.${jpeg ? "jpg" : "png"}`;
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    notify(format, `${filename} gerado em ${width} × ${height} px.`);
  }, mimeType, jpeg ? .92 : undefined);
});
