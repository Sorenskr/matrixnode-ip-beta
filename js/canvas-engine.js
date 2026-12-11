// ================== 2.5D 混合现实渲染引擎 (流光极光背景 + 电影运镜 + 动态VFX) ==================

let canvas, ctx, canvasWidth, canvasHeight;
let activeParticles = [];
let clickParticles = [];
let currentVisualMode = 'day';
let animationId = null;
let bgOverlayDiv = null;
let bgLoadSeq = 0;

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

// ================== 核心：电影运镜 (Cinematic Pan) 与自定义背景拉取 ==================
function loadRealisticBackground() {
    if (!document.getElementById('cinematic-pan-style')) {
        const style = document.createElement('style');
        style.id = 'cinematic-pan-style';
        style.innerHTML = `
            @keyframes cinematicPan {
                0% { transform: scale(1.0) translate(0px, 0px); }
                100% { transform: scale(1.12) translate(-1.2%, 1.2%); }
            }
        `;
        document.head.appendChild(style);
    }

    const seq = ++bgLoadSeq;

    // 仅在后台显式配置了自定义背景图时才发起网络图片请求，杜绝第三方图源 ORB 拦截报错与首屏阻塞
    let customUrl = '';
    if (window.BG_CONFIG && window.BG_CONFIG.mode === 'custom') {
        customUrl = currentVisualMode === 'night'
            ? (window.BG_CONFIG.nightUrl || window.BG_CONFIG.dayUrl || '')
            : (window.BG_CONFIG.dayUrl || window.BG_CONFIG.nightUrl || '');
        if (customUrl && typeof window.normalizeCloudImageUrl === 'function') {
            customUrl = window.normalizeCloudImageUrl(customUrl);
        }
    }

    if (!customUrl) {
        // 使用纯 CSS 极光漫游背景层（零外部请求、零 ORB/CORS 报错、毫秒级响应昼夜切换）
        let auroraBg = document.createElement('div');
        auroraBg.className = 'mn-cinematic-bg';
        auroraBg.style.position = 'fixed';
        auroraBg.style.top = '0';
        auroraBg.style.left = '0';
        auroraBg.style.width = '100vw';
        auroraBg.style.height = '100vh';
        auroraBg.style.zIndex = '-2';
        auroraBg.style.pointerEvents = 'none';
        auroraBg.style.background = currentVisualMode === 'night'
            ? 'radial-gradient(85% 75% at 18% 16%, rgba(30, 64, 175, 0.42) 0%, transparent 62%), radial-gradient(80% 75% at 86% 82%, rgba(88, 28, 135, 0.34) 0%, transparent 62%), radial-gradient(60% 55% at 52% 45%, rgba(14, 116, 144, 0.18) 0%, transparent 65%), linear-gradient(135deg, #070b14 0%, #0f172a 55%, #111827 100%)'
            : 'radial-gradient(90% 80% at 12% 12%, rgba(125, 211, 252, 0.62) 0%, transparent 60%), radial-gradient(80% 80% at 88% 88%, rgba(196, 181, 253, 0.58) 0%, transparent 60%), radial-gradient(65% 60% at 55% 32%, rgba(165, 243, 252, 0.42) 0%, transparent 64%), linear-gradient(135deg, #e0e7ff 0%, #dbeafe 50%, #bae6fd 100%)';
        auroraBg.style.opacity = '0';
        auroraBg.style.transition = 'opacity 0.75s cubic-bezier(0.4, 0, 0.2, 1)';
        auroraBg.style.animation = 'cinematicPan 42s linear infinite alternate';

        document.body.appendChild(auroraBg);
        requestAnimationFrame(() => {
            if (seq !== bgLoadSeq) {
                if (auroraBg.parentNode) auroraBg.parentNode.removeChild(auroraBg);
                return;
            }
            auroraBg.style.opacity = '1';
            document.body.style.background = 'transparent';
            bgOverlayDiv = auroraBg;
            setTimeout(() => {
                if (seq === bgLoadSeq) removeStaleBackgroundDivs(auroraBg);
            }, 800);
        });
        return;
    }

    let newBg = document.createElement('div');
    newBg.className = 'mn-cinematic-bg';
    newBg.style.position = 'fixed';
    newBg.style.top = '0';
    newBg.style.left = '0';
    newBg.style.width = '100vw';
    newBg.style.height = '100vh';
    newBg.style.zIndex = '-2';
    newBg.style.pointerEvents = 'none';
    newBg.style.background = `url("${customUrl}") center/cover no-repeat`;
    newBg.style.opacity = '0';
    newBg.style.transition = 'opacity 1.2s cubic-bezier(0.4, 0, 0.2, 1)';
    newBg.style.animation = 'cinematicPan 45s linear infinite alternate';

    const overlayColor = currentVisualMode === 'night' ? 'rgba(5, 10, 20, 0.65)' : 'rgba(245, 248, 255, 0.25)';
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
        }, 1250);
    };
    img.onerror = () => {
        if (newBg && newBg.parentNode) newBg.parentNode.removeChild(newBg);
    };
    img.src = customUrl;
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
};

window.animate = function() {
    if (!ctx) return;
    if (!document.hidden) {
        ctx.clearRect(0, 0, canvasWidth, canvasHeight);
        activeParticles.forEach(p => { p.update(); p.draw(); });
        for (let i = clickParticles.length - 1; i >= 0; i--) {
            let cp = clickParticles[i]; cp.update(); cp.draw();
            if (cp.life <= 0) clickParticles.splice(i, 1);
        }
    }
    if (animationId) cancelAnimationFrame(animationId);
    animationId = requestAnimationFrame(window.animate);
};

window.addEventListener('click', (e) => {
    if (e.target.closest('.modal-content') || e.target.closest('.feedback-modal-content') || e.target.closest('.contact-float') || e.target.closest('.container')) return;
    let mode = currentVisualMode === 'night' ? 'night' : 'day';
    for (let i = 0; i < 16; i++) { clickParticles.push(new ClickParticle(e.clientX, e.clientY, mode)); }
});
