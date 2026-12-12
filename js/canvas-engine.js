// ================== 2.5D 混合现实渲染引擎 (42款图影混合壁纸画廊 + 电影运镜 + 动态VFX) ==================

let canvas, ctx, canvasWidth, canvasHeight;
let activeParticles = [];
let clickParticles = [];
let currentVisualMode = 'day';
let animationId = null;
let bgOverlayDiv = null;
let bgLoadSeq = 0;

// ================== 42 款顶级壁纸画廊（20 支 1080p 动态视频 + 22 张原版及精选高清摄影大图） ==================
const DAY_WALLPAPER_POOL = [
    { id: 'v_day_coast',   type: 'video', title: '晴空碧海沙滩', video: 'images/bg-day.mp4', poster: 'images/bg-day.jpg' },
    { id: 'p_day_01',      type: 'image', title: '高山云海雪峰', img: 'images/bg/p-day-01.jpg' },
    { id: 'v_day_7418',    type: 'video', title: '远山层峦云景', video: 'https://archive.org/download/pixabay-7418/video-7418_large.mp4', poster: 'images/bg/v-7418.jpg' },
    { id: 'p_day_02',      type: 'image', title: '翠谷晴空山峦', img: 'images/bg/p-day-02.jpg' },
    { id: 'v_day_9825',    type: 'video', title: '湛蓝晴空流云', video: 'https://archive.org/download/pixabay-9825/video-9825_large.mp4', poster: 'images/bg/v-9825.jpg' },
    { id: 'p_day_03',      type: 'image', title: '静谧冰川湖泊', img: 'images/bg/p-day-03.jpg' },
    { id: 'v_day_21758',   type: 'video', title: '洛索亚翠绿山谷', video: 'https://archive.org/download/pixabay-21758/video-21758_large.mp4', poster: 'images/bg/v-21758.jpg' },
    { id: 'p_day_04',      type: 'image', title: '苍穹雄伟山脉', img: 'images/bg/p-day-04.jpg' },
    { id: 'v_day_2119',    type: 'video', title: '海岛晨曦日出', video: 'https://archive.org/download/pixabay-2119/video-2119_source.mp4', poster: 'images/bg/v-2119.jpg' },
    { id: 'p_day_05',      type: 'image', title: '林海晨雾原野', img: 'images/bg/p-day-05.jpg' },
    { id: 'v_day_21774',   type: 'video', title: '海天晚霞余晖', video: 'https://archive.org/download/pixabay-21774/video-21774_large.mp4', poster: 'images/bg/v-21774.jpg' },
    { id: 'p_day_06',      type: 'image', title: '碧水青山峡湾', img: 'images/bg/p-day-06.jpg' },
    { id: 'v_day_22247',   type: 'video', title: '礁石海浪清风', video: 'https://archive.org/download/pixabay-22247/video-22247_large.mp4', poster: 'images/bg/v-22247.jpg' },
    { id: 'p_day_07',      type: 'image', title: '日照金山云顶', img: 'images/bg/p-day-07.jpg' },
    { id: 'v_day_22252',   type: 'video', title: '阳光海岸浪花', video: 'https://archive.org/download/pixabay-22252/video-22252_large.mp4', poster: 'images/bg/v-22252.jpg' },
    { id: 'p_day_08',      type: 'image', title: '优胜美地镜湖', img: 'images/bg/p-day-08.jpg' },
    { id: 'v_day_19731',   type: 'video', title: '梦幻森林林荫', video: 'https://archive.org/download/pixabay-19731/video-19731_large.mp4', poster: 'images/bg/v-19731.jpg' },
    { id: 'p_day_09',      type: 'image', title: '晨光绿茵山谷', img: 'images/bg/p-day-09.jpg' },
    { id: 'v_day_17903',   type: 'video', title: '清晨林间小径', video: 'https://archive.org/download/pixabay-17903/video-17903_large.mp4', poster: 'images/bg/v-17903.jpg' },
    { id: 'p_day_10',      type: 'image', title: '云雾翠岭日出', img: 'images/bg/p-day-10.jpg' },
    { id: 'v_day_21551',   type: 'video', title: '湖畔落日金辉', video: 'https://archive.org/download/pixabay-21551/video-21551_large.mp4', poster: 'images/bg/v-21551.jpg' },
    { id: 'p_day_11',      type: 'image', title: '阿尔卑斯碧湖', img: 'images/bg/p-day-11.jpg' },
    { id: 'v_day_22129',   type: 'video', title: '微风舒卷云海', video: 'https://archive.org/download/pixabay-22129/video-22129_large.mp4', poster: 'images/bg/v-22129.jpg' },
    { id: 'p_day_12',      type: 'image', title: '旷野草甸晴风', img: 'images/bg/p-day-12.jpg' },
    { id: 'v_day_17479',   type: 'video', title: '清泉雨滴自然', video: 'https://archive.org/download/pixabay-17479/video-17479_source.mp4', poster: 'images/bg/v-17479.jpg' }
];

const NIGHT_WALLPAPER_POOL = [
    { id: 'v_night_earth', type: 'video', title: '深空蔚蓝地球', video: 'images/bg-night.mp4', poster: 'images/bg-night.jpg' },
    { id: 'p_night_01',    type: 'image', title: '深空蔚蓝星轨', img: 'images/bg/p-night-01.jpg' },
    { id: 'v_night_21554', type: 'video', title: '迷雾雪山松林', video: 'https://archive.org/download/pixabay-21554/video-21554_source.mp4', poster: 'images/bg/v-21554.jpg' },
    { id: 'p_night_09',    type: 'image', title: '冰岛梦幻北极光', img: 'images/bg/p-night-09.jpg' },
    { id: 'v_night_6044',  type: 'video', title: '流光绚丽星云', video: 'https://archive.org/download/pixabay-6044/video-6044_large.mp4', poster: 'images/bg/v-6044.jpg' },
    { id: 'p_night_02',    type: 'image', title: '璀璨星云宇宙', img: 'images/bg/p-night-02.jpg' },
    { id: 'v_night_21899', type: 'video', title: '浩瀚银河星海', video: 'https://archive.org/download/pixabay-21899/video-21899_large.mp4', poster: 'images/bg/v-21899.jpg' },
    { id: 'p_night_03',    type: 'image', title: '夜空地球灯火', img: 'images/bg/p-night-03.jpg' },
    { id: 'v_night_21494', type: 'video', title: '创世宇宙星璇', video: 'https://archive.org/download/pixabay-21494/video-21494_large.mp4', poster: 'images/bg/v-21494.jpg' },
    { id: 'p_night_04',    type: 'image', title: '银河璀璨苍穹', img: 'images/bg/p-night-04.jpg' },
    { id: 'v_night_5194',  type: 'video', title: '环球蓝色星球', video: 'https://archive.org/download/pixabay-5194/video-5194_source.mp4', poster: 'images/bg/v-5194.jpg' },
    { id: 'p_night_05',    type: 'image', title: '静谧星夜云海', img: 'images/bg/p-night-05.jpg' },
    { id: 'v_night_21542', type: 'video', title: '星际时空穿梭', video: 'https://archive.org/download/pixabay-21542/video-21542_large.mp4', poster: 'images/bg/v-21542.jpg' },
    { id: 'p_night_06',    type: 'image', title: '极夜繁星山影', img: 'images/bg/p-night-06.jpg' },
    { id: 'p_night_07',    type: 'image', title: '深蓝星空旷野', img: 'images/bg/p-night-07.jpg' },
    { id: 'p_night_08',    type: 'image', title: '星河万里天际', img: 'images/bg/p-night-08.jpg' },
    { id: 'p_night_10',    type: 'image', title: '星空皓月雪山', img: 'images/bg/p-night-10.jpg' }
];

// 洗牌队列与当前选中壁纸状态（保证随机不重样，且同一页面会话内不乱跳，支持一键手动换下一款）
const galleryState = {
    day:   { current: null, deck: [], stepCount: 0 },
    night: { current: null, deck: [], stepCount: 0 }
};

function getActiveSceneKey() {
    const bgCfg = window.BG_CONFIG || {};
    if (bgCfg.mode === 'day') return 'day';
    if (bgCfg.mode === 'night') return 'night';
    return (document.body.classList.contains('dark-mode') || !!window.isNightMode) ? 'night' : 'day';
}

function getPoolByScene(sceneKey) {
    const bgCfg = window.BG_CONFIG || {};
    const basePool = sceneKey === 'night' ? NIGHT_WALLPAPER_POOL : DAY_WALLPAPER_POOL;
    // 若后台显式关闭了动态视频开关 (videoDisabled === true)，则仅从 22 张高清摄影图片中随机/切换
    if (bgCfg.videoDisabled === true) {
        return basePool.filter(item => item.type === 'image');
    }
    return basePool;
}

function buildShuffledIndices(len, avoidIdx) {
    const arr = [];
    for (let i = 0; i < len; i++) arr.push(i);
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    }
    if (arr.length > 1 && arr[0] === avoidIdx) {
        const swapWith = 1 + Math.floor(Math.random() * (arr.length - 1));
        const tmp = arr[0]; arr[0] = arr[swapWith]; arr[swapWith] = tmp;
    }
    return arr;
}

function pickNextWallpaperFromPool(sceneKey, forceAdvance) {
    const pool = getPoolByScene(sceneKey);
    if (!pool.length) return null;
    const st = galleryState[sceneKey];

    // 若当前已有选中项且并非主动切换（且仍在有效池中），保持稳定不乱跳
    if (!forceAdvance && st.current && pool.some(x => x.id === st.current.id)) {
        return st.current;
    }

    let lastId = st.current ? st.current.id : '';
    if (!lastId) {
        try { lastId = sessionStorage.getItem('mnLastBg_' + sceneKey) || ''; } catch (e) {}
    }
    const avoidIdx = pool.findIndex(x => x.id === lastId);

    // 过滤掉超出当前池长度的旧索引，空了就重新洗牌一轮
    st.deck = st.deck.filter(idx => idx >= 0 && idx < pool.length);
    if (st.deck.length === 0) {
        st.deck = buildShuffledIndices(pool.length, avoidIdx);
    }
    let nextIdx = st.deck.shift();
    if (pool[nextIdx] && pool[nextIdx].id === lastId && st.deck.length > 0) {
        const secondIdx = st.deck.shift();
        st.deck.push(nextIdx);
        nextIdx = secondIdx;
    }

    const chosen = pool[nextIdx] || pool[0];
    st.current = chosen;
    st.stepCount = (st.stepCount % pool.length) + 1;
    try { sessionStorage.setItem('mnLastBg_' + sceneKey, chosen.id); } catch (e) {}
    return chosen;
}

window.WallpaperGallery = {
    getCurrent(forceAdvance) {
        const sceneKey = getActiveSceneKey();
        return pickNextWallpaperFromPool(sceneKey, Boolean(forceAdvance));
    },
    getPoolSize() {
        return getPoolByScene(getActiveSceneKey()).length;
    },
    getIndexInPool(item) {
        if (!item) return 1;
        const pool = getPoolByScene(getActiveSceneKey());
        const idx = pool.findIndex(x => x.id === item.id);
        return idx >= 0 ? (idx + 1) : 1;
    }
};

/** 顶栏「🎨 换背景」按钮：一键丝滑随机切换下一款高清动态视频或原版摄影图片 */
window.switchNextWallpaper = function () {
    const btn = document.getElementById('bgSwitchBtn');
    if (btn) {
        btn.classList.remove('is-spinning');
        void btn.offsetWidth;
        btn.classList.add('is-spinning');
    }

    // 若后台之前处于固定自定义图模式，用户主动点“换背景”时临时切入内置 42 款画廊轮换
    if (window.BG_CONFIG && window.BG_CONFIG.mode === 'custom') {
        window.__manualGalleryOverride = true;
    }

    const nextItem = window.WallpaperGallery.getCurrent(true);
    loadRealisticBackground(nextItem);
    if (typeof window.applyBgVideo === 'function') {
        window.applyBgVideo(nextItem);
    }

    if (nextItem && typeof window.showToast === 'function') {
        const total = window.WallpaperGallery.getPoolSize();
        const pos = window.WallpaperGallery.getIndexInPool(nextItem);
        const badge = nextItem.type === 'video' ? '🎬 动态视频' : '🖼️ 摄影壁纸';
        window.showToast(`${badge}：${nextItem.title} (${pos}/${total})`);
    }
};

window.resizeCanvas = function() {
    if (!canvas) return;
    canvasWidth = canvas.width = window.innerWidth;
    canvasHeight = canvas.height = window.innerHeight;
};

function getEnvironmentMode() {
    return window.isNightMode ? 'night' : 'day';
}

function removeStaleBackgroundDivs(keepEl) {
    document.querySelectorAll('.mn-cinematic-bg').forEach(el => {
        if (el !== keepEl && el.parentNode) {
            el.parentNode.removeChild(el);
        }
    });
}

// ================== 核心：电影运镜 (Cinematic Pan) 与高清壁纸底图渲染 ==================
function loadRealisticBackground(explicitWallpaper) {
    if (!document.getElementById('cinematic-pan-style')) {
        const style = document.createElement('style');
        style.id = 'cinematic-pan-style';
        style.innerHTML = `
            @keyframes cinematicPan {
                0% { transform: scale(1.0) translate(0px, 0px); }
                100% { transform: scale(1.13) translate(-1.3%, 1.3%); }
            }
        `;
        document.head.appendChild(style);
    }

    const seq = ++bgLoadSeq;
    currentVisualMode = getEnvironmentMode();

    let targetImgUrl = '';
    const bgCfg = window.BG_CONFIG || {};
    if (bgCfg.mode === 'custom' && !window.__manualGalleryOverride) {
        targetImgUrl = currentVisualMode === 'night'
            ? (bgCfg.nightUrl || bgCfg.dayUrl || '')
            : (bgCfg.dayUrl || bgCfg.nightUrl || '');
        if (targetImgUrl && typeof window.normalizeCloudImageUrl === 'function') {
            targetImgUrl = window.normalizeCloudImageUrl(targetImgUrl);
        }
    }

    if (!targetImgUrl) {
        const wp = explicitWallpaper || window.WallpaperGallery.getCurrent(false);
        if (wp) {
            targetImgUrl = wp.type === 'video' ? wp.poster : wp.img;
        } else {
            targetImgUrl = currentVisualMode === 'night' ? 'images/bg-night.jpg' : 'images/bg-day.jpg';
        }
    }

    let newBg = document.createElement('div');
    newBg.className = 'mn-cinematic-bg';
    newBg.style.position = 'fixed';
    newBg.style.top = '0';
    newBg.style.left = '0';
    newBg.style.width = '100vw';
    newBg.style.height = '100vh';
    newBg.style.zIndex = '-3';
    newBg.style.pointerEvents = 'none';
    newBg.style.background = `url("${targetImgUrl}") center/cover no-repeat`;
    newBg.style.opacity = '0';
    newBg.style.transition = 'opacity 0.85s cubic-bezier(0.4, 0, 0.2, 1)';
    newBg.style.animation = 'cinematicPan 45s linear infinite alternate';

    const overlayColor = currentVisualMode === 'night' ? 'rgba(5, 10, 20, 0.44)' : 'rgba(245, 250, 255, 0.12)';
    newBg.style.boxShadow = `inset 0 0 0 3000px ${overlayColor}`;

    document.body.appendChild(newBg);

    const img = new Image();
    img.onload = () => {
        if (seq !== bgLoadSeq) {
            if (newBg.parentNode) newBg.parentNode.removeChild(newBg);
            return;
        }
        newBg.style.opacity = '1';
        document.body.style.background = 'transparent';
        bgOverlayDiv = newBg;
        setTimeout(() => {
            if (seq === bgLoadSeq) removeStaleBackgroundDivs(newBg);
        }, 950);
    };
    img.onerror = () => {
        if (newBg && newBg.parentNode) newBg.parentNode.removeChild(newBg);
    };
    img.src = targetImgUrl;
}

// ================== 前景 Canvas 动态视觉生态 (VFX) ==================
class VFXEntity {
    constructor(type) {
        this.type = type;
        this.reset(true);
    }
    reset(init = false) {
        if (this.type === 'star') {
            this.x = Math.random() * canvasWidth; this.y = Math.random() * canvasHeight;
            this.size = Math.random() * 1.5 + 0.2; this.alpha = Math.random(); this.speedAlpha = (Math.random() - 0.5) * 0.02;
        } else if (this.type === 'shooting_star') {
            this.x = Math.random() * canvasWidth * 1.5; this.y = Math.random() * -canvasHeight;
            this.length = Math.random() * 120 + 40; this.speedX = -(Math.random() * 25 + 15); this.speedY = Math.random() * 25 + 15;
            this.thickness = Math.random() * 1.5 + 0.5; this.active = Math.random() > 0.94;
        } else if (this.type === 'bird') {
            this.x = init ? Math.random() * canvasWidth : -60; this.y = Math.random() * (canvasHeight * 0.5);
            this.wingSpan = Math.random() * 5 + 2; this.flapSpeed = Math.random() * 0.12 + 0.06;
            this.flightPath = Math.random() * 0.02 + 0.01; this.speedX = Math.random() * 1.0 + 0.5; this.flap = Math.random() * Math.PI;
        } else if (this.type === 'fog') {
            this.x = Math.random() * canvasWidth; this.y = Math.random() * canvasHeight;
            this.size = Math.random() * 250 + 100; this.speedX = (Math.random() - 0.5) * 0.6; this.opacity = Math.random() * 0.04 + 0.01;
        } else if (this.type === 'dust') {
            this.x = Math.random() * canvasWidth; this.y = init ? Math.random() * canvasHeight : canvasHeight + 10;
            this.size = Math.random() * 2 + 0.5; this.speedY = -(Math.random() * 0.5 + 0.2);
            this.speedX = (Math.random() - 0.5) * 0.5; this.opacity = Math.random() * 0.6 + 0.1;
        } else if (this.type === 'stardust') {
            this.x = Math.random() * canvasWidth; this.y = Math.random() * canvasHeight;
            this.size = Math.random() * 3 + 1; this.speedY = (Math.random() - 0.5) * 0.3;
            this.speedX = (Math.random() - 0.5) * 0.3; this.opacity = Math.random() * 0.5 + 0.1;
            this.hue = Math.random() > 0.5 ? 200 : 280;
        }
    }
    update() {
        if (this.type === 'star') { this.alpha += this.speedAlpha; if (this.alpha > 1 || this.alpha < 0) this.speedAlpha *= -1; }
        else if (this.type === 'shooting_star' && this.active) { this.x += this.speedX; this.y += this.speedY; if (this.x < -200 || this.y > canvasHeight + 200) this.reset(); }
        else if (this.type === 'bird') { this.x += this.speedX; this.y += Math.sin(this.x * this.flightPath) * 0.5; this.flap += this.flapSpeed; if (this.x > canvasWidth + 60) this.reset(); }
        else if (this.type === 'fog') { this.x += this.speedX; if (this.x > canvasWidth + 250 || this.x < -250) this.speedX *= -1; }
        else if (this.type === 'dust') { this.y += this.speedY; this.x += this.speedX + Math.sin(this.y * 0.01) * 0.2; if (this.y < -10 || this.x > canvasWidth || this.x < 0) this.reset(); }
        else if (this.type === 'stardust') { this.y += this.speedY; this.x += this.speedX; if (this.y < -10 || this.y > canvasHeight + 10 || this.x > canvasWidth + 10 || this.x < -10) this.reset(); }
    }
    draw() {
        if (!ctx) return;
        if (this.type === 'star') {
            ctx.fillStyle = `rgba(255,255,255,${this.alpha})`; ctx.beginPath(); ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2); ctx.fill();
        }
        else if (this.type === 'shooting_star' && this.active) {
            let grad = ctx.createLinearGradient(this.x, this.y, this.x - this.speedX * 2, this.y - this.speedY * 2);
            grad.addColorStop(0, 'rgba(255,255,255, 0.9)'); grad.addColorStop(1, 'rgba(255,255,255, 0)');
            ctx.strokeStyle = grad; ctx.lineWidth = this.thickness; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(this.x, this.y); ctx.lineTo(this.x - this.speedX * 2, this.y - this.speedY * 2); ctx.stroke();
        }
        else if (this.type === 'bird') {
            ctx.strokeStyle = `rgba(30, 40, 50, ${0.4 + this.flapSpeed})`; ctx.lineWidth = 1.2;
            let wingY = Math.sin(this.flap) * this.wingSpan;
            ctx.beginPath(); ctx.moveTo(this.x - this.wingSpan, this.y - wingY);
            ctx.quadraticCurveTo(this.x, this.y, this.x + this.wingSpan, this.y - wingY); ctx.stroke();
        }
        else if (this.type === 'fog') {
            let grad = ctx.createRadialGradient(this.x, this.y, 0, this.x, this.y, this.size);
            grad.addColorStop(0, `rgba(255,255,255,${this.opacity})`); grad.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2); ctx.fill();
        }
        else if (this.type === 'dust') {
            ctx.fillStyle = `rgba(255, 230, 150, ${this.opacity})`; ctx.shadowBlur = 4; ctx.shadowColor = 'rgba(255,230,150,0.5)';
            ctx.beginPath(); ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
        }
        else if (this.type === 'stardust') {
            let grad = ctx.createRadialGradient(this.x, this.y, 0, this.x, this.y, this.size * 2);
            grad.addColorStop(0, `hsla(${this.hue}, 100%, 70%, ${this.opacity})`);
            grad.addColorStop(1, `hsla(${this.hue}, 100%, 70%, 0)`);
            ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(this.x, this.y, this.size * 2, 0, Math.PI * 2); ctx.fill();
        }
    }
}

class ClickParticle {
    constructor(x, y, mode) {
        this.x = x; this.y = y; this.mode = mode; this.size = Math.random() * 3 + 1.5;
        this.speedX = (Math.random() - 0.5) * 5; this.speedY = (Math.random() - 0.5) * 5 - 1;
        this.gravity = mode === 'night' ? 0 : 0.08; this.life = 1.0; this.decay = Math.random() * 0.02 + 0.015;
        this.color = mode === 'night' ? `hsl(${Math.random() * 60 + 180}, 100%, 80%)` : `hsl(${Math.random() * 40 + 320}, 85%, 70%)`;
        this.rot = 0; this.rotSpeed = (Math.random() - 0.5) * 0.3;
    }
    update() { this.speedY += this.gravity; this.x += this.speedX; this.y += this.speedY; this.rot += this.rotSpeed; this.life -= this.decay; }
    draw() {
        if (this.life <= 0 || !ctx) return;
        ctx.save(); ctx.translate(this.x, this.y); ctx.rotate(this.rot); ctx.globalAlpha = this.life;
        if (this.mode === 'night') {
            ctx.fillStyle = this.color; ctx.beginPath();
            ctx.moveTo(0, -this.size); ctx.quadraticCurveTo(this.size * 0.2, -this.size * 0.2, this.size, 0);
            ctx.quadraticCurveTo(this.size * 0.2, this.size * 0.2, 0, this.size); ctx.quadraticCurveTo(-this.size * 0.2, this.size * 0.2, -this.size, 0);
            ctx.quadraticCurveTo(-this.size * 0.2, -this.size * 0.2, 0, -this.size); ctx.fill();
        } else {
            ctx.fillStyle = this.color; ctx.beginPath(); ctx.ellipse(0, 0, this.size, this.size * 0.5, 0, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
    }
}

// ================== 全局引擎调度 ==================
window.createParticles = function() {
    canvas = document.getElementById('bgCanvas'); if (!canvas) return;
    ctx = canvas.getContext('2d'); window.resizeCanvas();
    activeParticles = []; clickParticles = [];
    currentVisualMode = getEnvironmentMode();

    loadRealisticBackground();

    if (window.BG_CONFIG && window.BG_CONFIG.particles === false) {
        activeParticles = []; clickParticles = [];
        if (ctx) ctx.clearRect(0, 0, canvasWidth, canvasHeight);
        return;
    }

    if (currentVisualMode === 'night') {
        for (let i = 0; i < 160; i++) activeParticles.push(new VFXEntity('star'));
        for (let i = 0; i < 5; i++) activeParticles.push(new VFXEntity('shooting_star'));
        for (let i = 0; i < 32; i++) activeParticles.push(new VFXEntity('stardust'));
    } else {
        for (let i = 0; i < 14; i++) activeParticles.push(new VFXEntity('fog'));
        const birdCount = Math.floor(Math.random() * 5) + 4;
        for (let i = 0; i < birdCount; i++) activeParticles.push(new VFXEntity('bird'));
        for (let i = 0; i < 45; i++) activeParticles.push(new VFXEntity('dust'));
    }
    if (!animationId) window.animate();
};

window.animate = function() {
    if (animationId) cancelAnimationFrame(animationId);
    function loop() {
        if (ctx) {
            ctx.clearRect(0, 0, canvasWidth, canvasHeight);
            activeParticles.forEach(p => { p.update(); p.draw(); });
            for (let i = clickParticles.length - 1; i >= 0; i--) {
                let cp = clickParticles[i]; cp.update(); cp.draw();
                if (cp.life <= 0) clickParticles.splice(i, 1);
            }
        }
        animationId = requestAnimationFrame(loop);
    }
    loop();
};

window.addEventListener('resize', window.resizeCanvas);
window.addEventListener('click', (e) => {
    if (window.BG_CONFIG && window.BG_CONFIG.particles === false) return;
    let mode = getEnvironmentMode();
    for (let i = 0; i < 12; i++) clickParticles.push(new ClickParticle(e.clientX, e.clientY, mode));
});
