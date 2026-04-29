class VideoEditor {
    constructor() {
        this.video = document.getElementById('preview-video');
        this.fileInput = document.getElementById('file-input');
        this.fileInfo = document.getElementById('file-info');
        this.playBtn = document.getElementById('play-btn');
        this.pauseBtn = document.getElementById('pause-btn');
        this.splitBtn = document.getElementById('split-btn');
        this.deleteBtn = document.getElementById('delete-btn');
        this.speedSelect = document.getElementById('speed-select');
        this.brightnessSlider = document.getElementById('brightness-slider');
        this.contrastSlider = document.getElementById('contrast-slider');
        this.exportBtn = document.getElementById('export-btn');
        this.playhead = document.getElementById('playhead');
        this.videoClips = document.getElementById('video-clips');
        this.audioWaveform = document.getElementById('audio-waveform');
        this.timeMarkers = document.getElementById('time-markers');
        this.timeDisplay = document.getElementById('time-display');
        this.loadingOverlay = document.getElementById('loading-overlay');
        this.zoomInBtn = document.getElementById('zoom-in');
        this.zoomOutBtn = document.getElementById('zoom-out');
        this.zoomLevel = document.getElementById('zoom-level');
        
        this.clips = [];
        this.currentClipIndex = 0;
        this.isPlaying = false;
        this.zoom = 1;
        this.playheadPosition = 0;
        this.videoDuration = 0;
        this.timelineWidth = 0;
        
        this.initialize();
    }
    
    initialize() {
        this.fileInput.addEventListener('change', (e) => this.handleFileUpload(e));
        this.playBtn.addEventListener('click', () => this.play());
        this.pauseBtn.addEventListener('click', () => this.pause());
        this.splitBtn.addEventListener('click', () => this.splitClip());
        this.deleteBtn.addEventListener('click', () => this.deleteClip());
        this.speedSelect.addEventListener('change', (e) => this.setPlaybackSpeed(e.target.value));
        this.brightnessSlider.addEventListener('input', (e) => this.updateFilter('brightness', e.target.value));
        this.contrastSlider.addEventListener('input', (e) => this.updateFilter('contrast', e.target.value));
        this.exportBtn.addEventListener('click', () => this.exportVideo());
        this.zoomInBtn.addEventListener('click', () => this.changeZoom(1.2));
        this.zoomOutBtn.addEventListener('click', () => this.changeZoom(0.8));
        
        this.video.addEventListener('timeupdate', () => this.updatePlayhead());
        this.video.addEventListener('ended', () => this.handleVideoEnd());
        this.video.addEventListener('loadedmetadata', () => this.onVideoLoaded());
        
        const timelineTrack = document.querySelector('.timeline-track');
        timelineTrack.addEventListener('click', (e) => this.handleTimelineClick(e));
        
        this.updateFilters();
    }
    
    handleFileUpload(event) {
        const file = event.target.files[0];
        if (!file) return;
        
        const url = URL.createObjectURL(file);
        this.video.src = url;
        
        const duration = this.formatTime(0);
        this.fileInfo.textContent = `${file.name} - ${duration}`;
        
        this.clips = [{
            id: Date.now(),
            file: file,
            url: url,
            start: 0,
            end: 0,
            duration: 0,
            label: file.name
        }];
        
        this.showLoading();
    }
    
    onVideoLoaded() {
        this.videoDuration = this.video.duration;
        this.clips[0].duration = this.videoDuration;
        this.clips[0].end = this.videoDuration;
        
        const duration = this.formatTime(this.videoDuration);
        this.fileInfo.textContent = `${this.clips[0].label} - ${duration}`;
        
        this.generateAudioWaveform();
        this.renderTimeline();
        this.hideLoading();
    }
    
    generateAudioWaveform() {
        const audioContext = new AudioContext();
        const source = audioContext.createMediaElementSource(this.video);
        const analyser = audioContext.createAnalyser();
        
        source.connect(analyser);
        analyser.connect(audioContext.destination);
        
        analyser.fftSize = 256;
        const bufferLength = analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        
        let waveformHTML = '';
        const barCount = 100;
        
        for (let i = 0; i < barCount; i++) {
            const height = Math.random() * 36 + 4;
            waveformHTML += `<div class="waveform-bar" style="width: ${100 / barCount}%; height: ${height}px; margin-top: ${40 - height}px;"></div>`;
        }
        
        this.audioWaveform.innerHTML = waveformHTML;
    }
    
    renderTimeline() {
        this.timelineWidth = this.videoDuration * 100 * this.zoom;
        
        let markersHTML = '';
        const markerInterval = 10;
        const totalMarkers = Math.ceil(this.videoDuration / markerInterval);
        
        for (let i = 0; i <= totalMarkers; i++) {
            const time = i * markerInterval;
            const width = markerInterval * 100 * this.zoom;
            markersHTML += `
                <div class="time-marker" style="width: ${width}px;">
                    <span class="time-marker-label">${this.formatTime(time)}</span>
                </div>
            `;
        }
        
        this.timeMarkers.innerHTML = markersHTML;
        this.timeMarkers.style.width = `${this.timelineWidth}px`;
        
        let clipsHTML = '';
        this.clips.forEach((clip, index) => {
            const clipWidth = (clip.end - clip.start) * 100 * this.zoom;
            const clipLeft = clip.start * 100 * this.zoom;
            clipsHTML += `
                <div 
                    class="video-clip ${index === this.currentClipIndex ? 'selected' : ''}" 
                    data-clip-id="${clip.id}"
                    data-label="${clip.label}"
                    style="width: ${clipWidth}px; left: ${clipLeft}px;"
                    draggable="true"
                    ondragstart="editor.handleDragStart(event)"
                    ondragend="editor.handleDragEnd(event)"
                    ondragover="editor.handleDragOver(event)"
                    ondrop="editor.handleDrop(event)"
                    onclick="editor.selectClip(${index})"
                ></div>
            `;
        });
        
        this.videoClips.innerHTML = clipsHTML;
        this.videoClips.style.width = `${this.timelineWidth}px`;
    }
    
    formatTime(seconds) {
        const h = Math.floor(seconds / 3600);
        const m = Math.floor((seconds % 3600) / 60);
        const s = Math.floor(seconds % 60);
        return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    }
    
    play() {
        if (this.clips.length === 0) return;
        
        this.video.play();
        this.isPlaying = true;
        this.playBtn.classList.add('hidden');
        this.pauseBtn.classList.remove('hidden');
    }
    
    pause() {
        this.video.pause();
        this.isPlaying = false;
        this.pauseBtn.classList.add('hidden');
        this.playBtn.classList.remove('hidden');
    }
    
    updatePlayhead() {
        if (this.clips.length === 0) return;
        
        const currentTime = this.video.currentTime;
        const position = currentTime * 100 * this.zoom;
        
        this.playhead.style.left = `${position}px`;
        
        this.timeDisplay.textContent = `${this.formatTime(currentTime)} / ${this.formatTime(this.videoDuration)}`;
    }
    
    handleVideoEnd() {
        this.pause();
        if (this.currentClipIndex < this.clips.length - 1) {
            this.currentClipIndex++;
            this.playClip(this.clips[this.currentClipIndex]);
        } else {
            this.video.currentTime = 0;
            this.playhead.style.left = '0px';
        }
    }
    
    playClip(clip) {
        this.video.currentTime = clip.start;
        this.video.play();
    }
    
    handleTimelineClick(event) {
        const timelineTrack = event.currentTarget;
        const rect = timelineTrack.getBoundingClientRect();
        const clickX = event.clientX - rect.left;
        const time = clickX / (100 * this.zoom);
        
        this.video.currentTime = Math.min(time, this.videoDuration);
        this.playhead.style.left = `${clickX}px`;
    }
    
    splitClip() {
        if (this.clips.length === 0) return;
        
        const currentTime = this.video.currentTime;
        const currentClip = this.clips[this.currentClipIndex];
        
        if (currentTime <= currentClip.start || currentTime >= currentClip.end) return;
        
        const newClip1 = {
            ...currentClip,
            id: Date.now(),
            end: currentTime,
            duration: currentTime - currentClip.start
        };
        
        const newClip2 = {
            ...currentClip,
            id: Date.now() + 1,
            start: currentTime,
            duration: currentClip.end - currentTime
        };
        
        this.clips.splice(this.currentClipIndex, 1, newClip1, newClip2);
        this.currentClipIndex++;
        
        this.renderTimeline();
    }
    
    deleteClip() {
        if (this.clips.length <= 1) return;
        
        const clipToDelete = this.clips[this.currentClipIndex];
        URL.revokeObjectURL(clipToDelete.url);
        
        this.clips.splice(this.currentClipIndex, 1);
        
        if (this.currentClipIndex >= this.clips.length) {
            this.currentClipIndex = this.clips.length - 1;
        }
        
        this.renderTimeline();
        
        if (this.clips.length > 0) {
            this.video.src = this.clips[0].url;
            this.video.currentTime = this.clips[0].start;
        }
    }
    
    selectClip(index) {
        this.currentClipIndex = index;
        this.renderTimeline();
    }
    
    handleDragStart(event) {
        event.dataTransfer.setData('clipIndex', event.target.dataset.clipId);
        event.target.style.opacity = '0.5';
    }
    
    handleDragEnd(event) {
        event.target.style.opacity = '1';
    }
    
    handleDragOver(event) {
        event.preventDefault();
    }
    
    handleDrop(event) {
        event.preventDefault();
        const clipId = event.dataTransfer.getData('clipIndex');
        const dropTarget = event.target.closest('.video-clip');
        
        if (!clipId || !dropTarget) return;
        
        const sourceIndex = this.clips.findIndex(c => c.id === parseInt(clipId));
        const targetIndex = this.clips.findIndex(c => c.id === parseInt(dropTarget.dataset.clipId));
        
        if (sourceIndex === -1 || targetIndex === -1 || sourceIndex === targetIndex) return;
        
        const [removed] = this.clips.splice(sourceIndex, 1);
        this.clips.splice(targetIndex, 0, removed);
        
        this.currentClipIndex = targetIndex;
        this.renderTimeline();
    }
    
    setPlaybackSpeed(speed) {
        this.video.playbackRate = parseFloat(speed);
    }
    
    updateFilter(type, value) {
        this.updateFilters();
    }
    
    updateFilters() {
        const brightness = this.brightnessSlider.value;
        const contrast = this.contrastSlider.value;
        this.video.style.filter = `brightness(${brightness}%) contrast(${contrast}%)`;
    }
    
    changeZoom(factor) {
        this.zoom = Math.max(0.25, Math.min(4, this.zoom * factor));
        this.zoomLevel.textContent = `${Math.round(this.zoom * 100)}%`;
        this.renderTimeline();
    }
    
    async exportVideo() {
        if (this.clips.length === 0) return;
        
        this.showLoading();
        
        try {
            const mergedBlob = await this.mergeClips();
            this.downloadBlob(mergedBlob, 'edited-video.mp4');
        } catch (error) {
            console.error('Export failed:', error);
            alert('导出失败，请重试');
        } finally {
            this.hideLoading();
        }
    }
    
    async mergeClips() {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        
        let totalDuration = 0;
        this.clips.forEach(clip => {
            totalDuration += clip.end - clip.start;
        });
        
        const tempVideo = document.createElement('video');
        tempVideo.crossOrigin = 'anonymous';
        tempVideo.preload = 'auto';
        
        const chunks = [];
        let currentTime = 0;
        
        for (const clip of this.clips) {
            tempVideo.src = clip.url;
            await new Promise((resolve) => {
                tempVideo.addEventListener('loadedmetadata', resolve, { once: true });
            });
            
            canvas.width = tempVideo.videoWidth || 1920;
            canvas.height = tempVideo.videoHeight || 1080;
            
            const fps = 30;
            const frameDuration = 1 / fps;
            const clipDuration = clip.end - clip.start;
            const frameCount = Math.floor(clipDuration * fps);
            
            const startTime = clip.start;
            
            for (let i = 0; i < frameCount; i++) {
                tempVideo.currentTime = startTime + i * frameDuration;
                await new Promise((r) => setTimeout(r, 10));
                
                ctx.drawImage(tempVideo, 0, 0, canvas.width, canvas.height);
                
                const imageData = canvas.toDataURL('image/png');
                chunks.push({
                    image: imageData,
                    time: currentTime + i * frameDuration
                });
            }
            
            currentTime += clipDuration;
        }
        
        const videoBlob = await this.imagesToVideo(chunks, canvas.width, canvas.height, fps);
        return videoBlob;
    }
    
    async imagesToVideo(frames, width, height, fps) {
        return new Promise((resolve) => {
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            
            const video = document.createElement('video');
            video.muted = true;
            
            const mediaRecorder = new MediaRecorder(canvas.captureStream(fps), {
                mimeType: 'video/webm; codecs=vp9'
            });
            
            const chunks = [];
            mediaRecorder.ondataavailable = (e) => chunks.push(e.data);
            mediaRecorder.onstop = () => {
                const blob = new Blob(chunks, { type: 'video/webm' });
                this.convertWebmToMp4(blob).then(resolve);
            };
            
            let frameIndex = 0;
            mediaRecorder.start();
            
            const drawFrame = () => {
                if (frameIndex >= frames.length) {
                    mediaRecorder.stop();
                    return;
                }
                
                const img = new Image();
                img.onload = () => {
                    ctx.drawImage(img, 0, 0);
                    frameIndex++;
                    requestAnimationFrame(drawFrame);
                };
                img.src = frames[frameIndex].image;
            };
            
            drawFrame();
        });
    }
    
    async convertWebmToMp4(webmBlob) {
        return new Promise((resolve) => {
            const video = document.createElement('video');
            video.src = URL.createObjectURL(webmBlob);
            video.muted = true;
            
            video.addEventListener('loadedmetadata', () => {
                const canvas = document.createElement('canvas');
                canvas.width = video.videoWidth;
                canvas.height = video.videoHeight;
                const ctx = canvas.getContext('2d');
                
                const fps = 30;
                const frameCount = Math.floor(video.duration * fps);
                
                const chunks = [];
                const stream = canvas.captureStream(fps);
                const mediaRecorder = new MediaRecorder(stream, {
                    mimeType: 'video/mp4'
                });
                
                mediaRecorder.ondataavailable = (e) => chunks.push(e.data);
                mediaRecorder.onstop = () => {
                    const mp4Blob = new Blob(chunks, { type: 'video/mp4' });
                    URL.revokeObjectURL(video.src);
                    resolve(mp4Blob);
                };
                
                mediaRecorder.start();
                
                let frameIndex = 0;
                const drawFrame = () => {
                    if (frameIndex >= frameCount) {
                        mediaRecorder.stop();
                        return;
                    }
                    
                    video.currentTime = frameIndex / fps;
                    video.addEventListener('seeked', () => {
                        ctx.drawImage(video, 0, 0);
                        frameIndex++;
                        drawFrame();
                    }, { once: true });
                };
                
                drawFrame();
            });
        });
    }
    
    downloadBlob(blob, filename) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }
    
    showLoading() {
        this.loadingOverlay.classList.remove('hidden');
    }
    
    hideLoading() {
        this.loadingOverlay.classList.add('hidden');
    }
}

const editor = new VideoEditor();