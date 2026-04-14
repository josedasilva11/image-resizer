/* ============================================
   Image Resizer - App Logic
   Client-side image processing with Canvas API
   ============================================ */

(function () {
    'use strict';

    // ---- State ----
    const state = {
        images: [],       // { id, file, originalUrl, originalWidth, originalHeight, resizedBlob, resizedUrl, resizedWidth, resizedHeight }
        activeIndex: -1,
    };

    let idCounter = 0;

    // ---- DOM refs ----
    const $ = (sel) => document.querySelector(sel);
    const $$ = (sel) => document.querySelectorAll(sel);

    const dropZone = $('#drop-zone');
    const fileInput = $('#file-input');
    const queueSection = $('#queue-section');
    const queueCount = $('#queue-count');
    const queueList = $('#queue-list');
    const btnClearAll = $('#btn-clear-all');
    const btnResizeAll = $('#btn-resize-all');
    const btnDownloadAll = $('#btn-download-all');
    const settingsSection = $('#settings-section');
    const previewSection = $('#preview-section');
    const previewOriginal = $('#preview-original');
    const previewResized = $('#preview-resized');
    const originalInfo = $('#original-info');
    const resizedInfo = $('#resized-info');
    const sizeComparison = $('#size-comparison');

    // Settings
    const percentageSettings = $('#percentage-settings');
    const dimensionsSettings = $('#dimensions-settings');
    const presetSettings = $('#preset-settings');
    const percentageSlider = $('#percentage-slider');
    const percentageInput = $('#percentage-input');
    const widthInput = $('#width-input');
    const heightInput = $('#height-input');
    const aspectRatio = $('#aspect-ratio');
    const presetSelect = $('#preset-select');
    const formatSelect = $('#format-select');
    const qualitySlider = $('#quality-slider');
    const qualityInput = $('#quality-input');

    // ---- Helpers ----
    function formatBytes(bytes) {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
    }

    function getMimeType(file, format) {
        if (format !== 'original') return format;
        const ext = file.name.split('.').pop().toLowerCase();
        const map = {
            png: 'image/png',
            jpg: 'image/jpeg',
            jpeg: 'image/jpeg',
            webp: 'image/webp',
            gif: 'image/gif',
            bmp: 'image/bmp',
            svg: 'image/png',  // convert SVG to PNG
        };
        return map[ext] || 'image/png';
    }

    function getExtension(mime) {
        const map = {
            'image/png': 'png',
            'image/jpeg': 'jpg',
            'image/webp': 'webp',
            'image/gif': 'gif',
            'image/bmp': 'bmp',
        };
        return map[mime] || 'png';
    }

    // ---- File Handling ----
    function handleFiles(files) {
        const imageFiles = Array.from(files).filter(f => f.type.startsWith('image/'));
        if (!imageFiles.length) return;

        imageFiles.forEach(file => {
            const id = ++idCounter;
            const url = URL.createObjectURL(file);
            const img = new Image();
            img.onload = () => {
                state.images.push({
                    id,
                    file,
                    originalUrl: url,
                    originalWidth: img.naturalWidth,
                    originalHeight: img.naturalHeight,
                    resizedBlob: null,
                    resizedUrl: null,
                    resizedWidth: null,
                    resizedHeight: null,
                });
                renderQueue();
                if (state.activeIndex === -1) {
                    selectImage(state.images.length - 1);
                }
            };
            img.src = url;
        });
    }

    // ---- Drop Zone Events ----
    dropZone.addEventListener('click', () => fileInput.click());
    dropZone.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            fileInput.click();
        }
    });

    fileInput.addEventListener('change', (e) => {
        handleFiles(e.target.files);
        fileInput.value = '';
    });

    ['dragenter', 'dragover'].forEach(evt => {
        dropZone.addEventListener(evt, (e) => {
            e.preventDefault();
            dropZone.classList.add('drag-over');
        });
    });

    ['dragleave', 'drop'].forEach(evt => {
        dropZone.addEventListener(evt, (e) => {
            e.preventDefault();
            dropZone.classList.remove('drag-over');
        });
    });

    dropZone.addEventListener('drop', (e) => {
        handleFiles(e.dataTransfer.files);
    });

    // ---- Queue Rendering ----
    function renderQueue() {
        if (state.images.length === 0) {
            queueSection.classList.add('hidden');
            settingsSection.classList.add('hidden');
            previewSection.classList.add('hidden');
            state.activeIndex = -1;
            return;
        }

        queueSection.classList.remove('hidden');
        settingsSection.classList.remove('hidden');
        queueCount.textContent = state.images.length;

        const anyProcessed = state.images.some(img => img.resizedBlob);
        btnDownloadAll.classList.toggle('hidden', !anyProcessed);

        queueList.innerHTML = '';
        state.images.forEach((img, idx) => {
            const item = document.createElement('div');
            item.className = 'queue-item' + (idx === state.activeIndex ? ' active' : '') + (img.resizedBlob ? ' processed' : '');
            item.innerHTML = `
                <img class="queue-thumb" src="${img.originalUrl}" alt="${img.file.name}">
                <div class="queue-info">
                    <div class="queue-name">${img.file.name}</div>
                    <div class="queue-meta">${img.originalWidth}x${img.originalHeight} &middot; ${formatBytes(img.file.size)}</div>
                </div>
                <span class="queue-status ${img.resizedBlob ? 'done' : 'pending'}">${img.resizedBlob ? 'Done' : 'Pending'}</span>
                <div class="queue-item-actions">
                    ${img.resizedBlob ? `<button class="btn btn-success btn-sm" data-action="download" data-idx="${idx}" title="Download">&#11015;</button>` : ''}
                    <button class="btn btn-danger btn-sm" data-action="remove" data-idx="${idx}" title="Remove">&#10005;</button>
                </div>
            `;
            item.addEventListener('click', (e) => {
                if (!e.target.closest('button')) selectImage(idx);
            });
            queueList.appendChild(item);
        });
    }

    // Queue actions (delegated)
    queueList.addEventListener('click', (e) => {
        const btn = e.target.closest('button');
        if (!btn) return;
        const idx = parseInt(btn.dataset.idx);
        if (btn.dataset.action === 'remove') removeImage(idx);
        if (btn.dataset.action === 'download') downloadSingle(idx);
    });

    function selectImage(idx) {
        state.activeIndex = idx;
        renderQueue();
        updatePreview();
    }

    function removeImage(idx) {
        const img = state.images[idx];
        if (img.originalUrl) URL.revokeObjectURL(img.originalUrl);
        if (img.resizedUrl) URL.revokeObjectURL(img.resizedUrl);
        state.images.splice(idx, 1);
        if (state.activeIndex >= state.images.length) state.activeIndex = state.images.length - 1;
        renderQueue();
        updatePreview();
    }

    btnClearAll.addEventListener('click', () => {
        state.images.forEach(img => {
            if (img.originalUrl) URL.revokeObjectURL(img.originalUrl);
            if (img.resizedUrl) URL.revokeObjectURL(img.resizedUrl);
        });
        state.images = [];
        state.activeIndex = -1;
        renderQueue();
        previewSection.classList.add('hidden');
    });

    // ---- Preview ----
    function updatePreview() {
        if (state.activeIndex < 0 || state.activeIndex >= state.images.length) {
            previewSection.classList.add('hidden');
            return;
        }

        const img = state.images[state.activeIndex];
        previewSection.classList.remove('hidden');
        previewOriginal.src = img.originalUrl;
        originalInfo.innerHTML = `${img.originalWidth} x ${img.originalHeight}<br>${formatBytes(img.file.size)} &middot; ${img.file.type || 'unknown'}`;

        if (img.resizedUrl) {
            previewResized.src = img.resizedUrl;
            previewResized.style.display = '';
            resizedInfo.innerHTML = `${img.resizedWidth} x ${img.resizedHeight}<br>${formatBytes(img.resizedBlob.size)} &middot; ${img.resizedBlob.type}`;
            showSizeComparison(img.file.size, img.resizedBlob.size);
        } else {
            previewResized.src = '';
            previewResized.style.display = 'none';
            resizedInfo.innerHTML = '<span style="color:var(--text-muted)">Not yet resized</span>';
            sizeComparison.classList.add('hidden');
        }
    }

    function showSizeComparison(originalSize, resizedSize) {
        sizeComparison.classList.remove('hidden');
        const total = originalSize + resizedSize;
        const origPct = Math.round((originalSize / total) * 100);
        const resizedPct = 100 - origPct;

        const origBar = sizeComparison.querySelector('.comparison-original');
        const resizedBar = sizeComparison.querySelector('.comparison-resized');
        origBar.style.width = origPct + '%';
        resizedBar.style.width = resizedPct + '%';

        $('#original-size-label').textContent = `Original: ${formatBytes(originalSize)}`;
        $('#resized-size-label').textContent = `Resized: ${formatBytes(resizedSize)}`;

        const savings = originalSize - resizedSize;
        const savingsPct = Math.round((savings / originalSize) * 100);
        const savingsText = $('#savings-text');
        if (savings > 0) {
            savingsText.style.color = 'var(--success)';
            savingsText.textContent = `${savingsPct}% smaller (saved ${formatBytes(savings)})`;
        } else if (savings < 0) {
            savingsText.style.color = 'var(--warning)';
            savingsText.textContent = `${Math.abs(savingsPct)}% larger (+${formatBytes(Math.abs(savings))})`;
        } else {
            savingsText.style.color = 'var(--text-secondary)';
            savingsText.textContent = 'Same size';
        }
    }

    // ---- Resize Settings UI ----
    $$('input[name="resize-mode"]').forEach(radio => {
        radio.addEventListener('change', () => {
            const mode = radio.value;
            percentageSettings.classList.toggle('hidden', mode !== 'percentage');
            dimensionsSettings.classList.toggle('hidden', mode !== 'dimensions');
            presetSettings.classList.toggle('hidden', mode !== 'preset');
        });
    });

    // Sync sliders
    percentageSlider.addEventListener('input', () => { percentageInput.value = percentageSlider.value; });
    percentageInput.addEventListener('input', () => { percentageSlider.value = percentageInput.value; });
    qualitySlider.addEventListener('input', () => { qualityInput.value = qualitySlider.value; });
    qualityInput.addEventListener('input', () => { qualitySlider.value = qualityInput.value; });

    // Aspect ratio lock
    let lockedRatio = null;
    widthInput.addEventListener('input', () => {
        if (aspectRatio.checked && state.activeIndex >= 0) {
            const img = state.images[state.activeIndex];
            const ratio = img.originalHeight / img.originalWidth;
            heightInput.value = Math.round(widthInput.value * ratio);
        }
    });
    heightInput.addEventListener('input', () => {
        if (aspectRatio.checked && state.activeIndex >= 0) {
            const img = state.images[state.activeIndex];
            const ratio = img.originalWidth / img.originalHeight;
            widthInput.value = Math.round(heightInput.value * ratio);
        }
    });

    // ---- Resize Logic ----
    function getResizeParams(img) {
        const mode = document.querySelector('input[name="resize-mode"]:checked').value;
        let w, h;

        if (mode === 'percentage') {
            const pct = parseInt(percentageInput.value) || 50;
            w = Math.round(img.originalWidth * pct / 100);
            h = Math.round(img.originalHeight * pct / 100);
        } else if (mode === 'dimensions') {
            w = parseInt(widthInput.value) || img.originalWidth;
            h = parseInt(heightInput.value) || img.originalHeight;
            if (!widthInput.value && !heightInput.value) {
                w = img.originalWidth;
                h = img.originalHeight;
            }
        } else if (mode === 'preset') {
            const parts = presetSelect.value.split('x');
            w = parseInt(parts[0]);
            h = parseInt(parts[1]);
        }

        w = Math.max(1, Math.min(w, 10000));
        h = Math.max(1, Math.min(h, 10000));

        const format = formatSelect.value;
        const mime = getMimeType(img.file, format);
        const quality = (parseInt(qualityInput.value) || 85) / 100;

        return { w, h, mime, quality };
    }

    function resizeImage(imgData) {
        return new Promise((resolve) => {
            const { w, h, mime, quality } = getResizeParams(imgData);
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');

            // Use high-quality rendering
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';

            const image = new Image();
            image.onload = () => {
                ctx.drawImage(image, 0, 0, w, h);
                canvas.toBlob((blob) => {
                    imgData.resizedBlob = blob;
                    if (imgData.resizedUrl) URL.revokeObjectURL(imgData.resizedUrl);
                    imgData.resizedUrl = URL.createObjectURL(blob);
                    imgData.resizedWidth = w;
                    imgData.resizedHeight = h;
                    resolve();
                }, mime, quality);
            };
            image.src = imgData.originalUrl;
        });
    }

    // Resize all
    btnResizeAll.addEventListener('click', async () => {
        btnResizeAll.disabled = true;
        btnResizeAll.textContent = 'Resizing...';

        for (let i = 0; i < state.images.length; i++) {
            await resizeImage(state.images[i]);
        }

        btnResizeAll.disabled = false;
        btnResizeAll.textContent = 'Resize All';
        renderQueue();
        updatePreview();
    });

    // ---- Download ----
    function downloadBlob(blob, filename) {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }

    function downloadSingle(idx) {
        const img = state.images[idx];
        if (!img.resizedBlob) return;
        const ext = getExtension(img.resizedBlob.type);
        const baseName = img.file.name.replace(/\.[^.]+$/, '');
        downloadBlob(img.resizedBlob, `${baseName}_resized.${ext}`);
    }

    btnDownloadAll.addEventListener('click', () => {
        state.images.forEach((img, idx) => {
            if (img.resizedBlob) {
                setTimeout(() => downloadSingle(idx), idx * 200);
            }
        });
    });

})();
