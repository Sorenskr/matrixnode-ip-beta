// ================== 1. 数据资产运行时容器（严格以后台 SITE_CONTENT 为准，禁止硬编码兜底） ==================
let proxyList = [];
let companyWifiList = [];
let baseWifiCards = [];

window.SiteConfig = window.SiteConfig || {
    cfgDataMode: 'real',
    cfgTotalMode: 'offset',
    cfgTotalOffset: '0',
    cfgTotalFixed: '0',
    cfgOnlineFixed: '1',
    cfgShowSoftRouter: 'false',
    cfgShowWifiCards: '',
    probeIntervalMin: 15
};

const REPORT_API_URL = String((typeof window.MATRIXNODE_API_URL !== 'undefined' ? window.MATRIXNODE_API_URL : '') || '').trim();
const SITE_ENV_TAG = String((typeof window.MATRIXNODE_SITE_ENV !== 'undefined' ? window.MATRIXNODE_SITE_ENV : 'prod') || 'prod').trim();

// 软路由全局密钥：由脚本注入 DOM，避免明文写死在 HTML 源码中
const SOFT_ROUTER_KEY = 'jd66666666';

// 统一的图片降级处理（支持 Google Drive 多级兜底与云端 ?action=media 拉取，最终再隐藏并展示占位图标）
window.imgFallback = function(img) {
    if (!img) return;
    const rawOrigin = String(img.getAttribute('data-origin-src') || img.getAttribute('src') || img.src || '').trim();
    if (!img.getAttribute('data-origin-src') && rawOrigin) {
        img.setAttribute('data-origin-src', rawOrigin);
    }

    const hideToFallback = () => {
        img.style.display = 'none';
        const fallback = img.nextElementSibling;
        if (fallback && fallback.classList.contains('emoji-fallback')) fallback.style.display = 'block';
    };

    const driveId = (typeof window.extractDriveFileId === 'function') ? window.extractDriveFileId(rawOrigin) : '';
    if (!driveId) {
        hideToFallback();
        return;
    }

    let step = parseInt(img.getAttribute('data-fallback-step') || '0', 10);
    const curSrc = String(img.getAttribute('src') || img.src || '').trim();
    const lh3Url = 'https://lh3.googleusercontent.com/d/' + driveId;

    if (step === 0) {
        const cache = window.__uploadedImagePreviewCache || {};
        const cachedData = cache[rawOrigin] || cache[lh3Url] || cache[driveId];
        if (cachedData && curSrc !== cachedData) {
            img.setAttribute('data-fallback-step', '1');
            img.style.display = '';
            img.src = cachedData;
            return;
        }
        if (curSrc.indexOf('lh3.googleusercontent.com/d/' + driveId) === -1) {
            img.setAttribute('data-fallback-step', '1');
            img.style.display = '';
            img.src = lh3Url;
            return;
        }
        step = 1;
    }

    if (step === 1) {
        img.setAttribute('data-fallback-step', '2');
        img.style.display = '';
        img.src = 'https://drive.google.com/thumbnail?id=' + driveId + '&sz=w1600';
        return;
    }

    if (step === 2) {
        img.setAttribute('data-fallback-step', '3');
        img.style.display = '';
        img.src = 'https://drive.google.com/uc?export=view&id=' + driveId;
        return;
    }

    if (step === 3) {
        img.setAttribute('data-fallback-step', '4');
        const mediaUrl = (typeof window.getCmsApiUrl === 'function')
            ? window.getCmsApiUrl('?action=media&id=' + encodeURIComponent(driveId))
            : '';
        if (mediaUrl) {
            fetch(mediaUrl, { cache: 'no-store' })
                .then(r => (r.ok ? r.json() : null))
                .then(j => {
                    if (j && j.ok && j.base64) {
                        const dataUrl = 'data:' + (j.mimeType || 'image/png') + ';base64,' + j.base64;
                        window.__uploadedImagePreviewCache = window.__uploadedImagePreviewCache || {};
                        window.__uploadedImagePreviewCache[driveId] = dataUrl;
                        window.__uploadedImagePreviewCache[lh3Url] = dataUrl;
                        img.style.display = '';
                        img.src = dataUrl;
                    } else {
                        hideToFallback();
                    }
                })
                .catch(hideToFallback);
            return;
        }
    }

    hideToFallback();
};

let myTrafficChart = null; 
window.isNightMode = localStorage.getItem('theme') === 'night';
window.lastCalculatedRealOnline = 0;
window.operatorIp = "未知 IP"; 
window.operatorGeo = "未知地区";
window.currentVisitCounted = false; 

window.getChinaTime = function() { return new Date().toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', hour12: false }); };

// 超级智能解析引擎 (兼容中文冒号、空格、换行、多余符号)
function encodeUrlSafeBase64Utf8(str) {
    const bytes = encodeURIComponent(String(str || '')).replace(/%([0-9A-F]{2})/g, (_, p1) => String.fromCharCode(parseInt(p1, 16)));
    return btoa(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeBase64Utf8Safe(b64) {
    try {
        let norm = decodeURIComponent(String(b64 || '').trim()).replace(/-/g, '+').replace(/_/g, '/');
        while (norm.length % 4 !== 0) norm += '=';
        const bin = atob(norm);
        const pct = Array.prototype.map.call(bin, c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)).join('');
        return decodeURIComponent(pct);
    } catch (e) {
        return '';
    }
}

function parseProxyString(raw) {
    if (!raw) return null;
    const trimmed = String(raw).trim();

    // 兼容逆向解析 v2rayN / v2rayNG / Shadowrocket 标准 socks:// 或 socks5:// 链接（支持 Base64 凭证与明文凭证）
    const socksMatch = /^socks5?:\/\/([^#\s]+)(?:#.*)?$/i.exec(trimmed);
    if (socksMatch) {
        let body = socksMatch[1];
        if (body.indexOf('@') < 0) {
            const fullDecoded = decodeBase64Utf8Safe(body);
            if (fullDecoded && fullDecoded.indexOf('@') > 0) body = fullDecoded;
        }
        const atIdx = body.lastIndexOf('@');
        if (atIdx > 0) {
            const rawAuth = body.slice(0, atIdx);
            const hostPort = body.slice(atIdx + 1);
            const hpColon = hostPort.lastIndexOf(':');
            if (hpColon > 0) {
                const ip = hostPort.slice(0, hpColon).trim();
                const port = hostPort.slice(hpColon + 1).trim();
                let user = '', pass = '';
                if (rawAuth.indexOf(':') >= 0) {
                    const cIdx = rawAuth.indexOf(':');
                    user = decodeURIComponent(rawAuth.slice(0, cIdx));
                    pass = decodeURIComponent(rawAuth.slice(cIdx + 1));
                } else {
                    const decodedAuth = decodeBase64Utf8Safe(rawAuth);
                    const cIdx = decodedAuth.indexOf(':');
                    if (cIdx >= 0) {
                        user = decodedAuth.slice(0, cIdx);
                        pass = decodedAuth.slice(cIdx + 1);
                    }
                }
                if (ip && port) {
                    return {
                        ip, port, user, pass,
                        standardUrl: `${ip}:${port}:${user}:${pass}`
                    };
                }
            }
        }
    }

    let s = trimmed.replace(/：/g, ':').replace(/[\s\r\n]+/g, ':');
    s = s.replace(/:+/g, ':').trim();
    if (s.endsWith(':')) s = s.slice(0, -1);
    if (s.startsWith(':')) s = s.substring(1);
    
    let arr = s.split(':');
    if (arr.length >= 4) {
        return {
            ip: arr[0], port: arr[1], user: arr[2], pass: arr[3],
            standardUrl: `${arr[0]}:${arr[1]}:${arr[2]}:${arr[3]}`
        };
    }
    return null;
}

// ================== 2. 系统进程初始化 ==================
document.addEventListener('DOMContentLoaded', () => {
    if (window.__IS_INBOX_MOBILE_PAGE__) return;
    if (typeof window.resizeCanvas === 'function') window.resizeCanvas();
    window.syncTabGlider = function (opts) {
        const nav = document.getElementById('tabsNav') || document.querySelector('.tabs-nav');
        const glider = document.getElementById('tabGlider');
        if (!nav || !glider) return;
        const activeBtn = nav.querySelector('.tab-btn.active');
        if (!activeBtn || activeBtn.offsetParent === null) {
            glider.style.opacity = '0';
            return;
        }
        if (opts && opts.scrollIntoView && nav.scrollWidth > nav.clientWidth + 4) {
            try {
                activeBtn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
            } catch (e) {}
        }
        glider.style.width = activeBtn.offsetWidth + 'px';
        glider.style.height = activeBtn.offsetHeight + 'px';
        glider.style.top = activeBtn.offsetTop + 'px';
        glider.style.transform = `translate3d(${activeBtn.offsetLeft}px, 0, 0)`;
        glider.style.opacity = '1';
    };

    const tabsNavEl = document.getElementById('tabsNav');
    if (tabsNavEl && typeof ResizeObserver === 'function') {
        const navRo = new ResizeObserver(() => {
            if (typeof window.syncTabGlider === 'function') window.syncTabGlider();
        });
        navRo.observe(tabsNavEl);
    }

    window.addEventListener('resize', () => {
        if (typeof window.resizeCanvas === 'function') window.resizeCanvas();
        if (typeof window.syncTabGlider === 'function') window.syncTabGlider();
    });

    // 卡片 3D 物理微倾斜透视 + 鼠标跟随镜面流光（Spotlight & 3D Tilt）
    const mainWrap = document.getElementById('mainWrapper');
    const canHover3D = typeof window.matchMedia === 'function' && window.matchMedia('(hover: hover)').matches;
    if (mainWrap) {
        let rafPending = false;
        let lastEvt = null;
        let activeTiltCard = null;

        const resetTiltCard = (c) => {
            if (!c) return;
            c.classList.remove('is-tilting');
            c.style.setProperty('--rx', '0deg');
            c.style.setProperty('--ry', '0deg');
        };

        mainWrap.addEventListener('mousemove', (ev) => {
            lastEvt = ev;
            if (rafPending) return;
            rafPending = true;
            requestAnimationFrame(() => {
                rafPending = false;
                if (!lastEvt || !(lastEvt.target instanceof Element)) return;
                const card = lastEvt.target.closest('.compact-card, .wifi-card, .net-test-card');
                if (activeTiltCard && activeTiltCard !== card) {
                    resetTiltCard(activeTiltCard);
                    activeTiltCard = null;
                }
                if (!card || card.classList.contains('skeleton-card') || card.classList.contains('is-unavailable')) return;
                const rect = card.getBoundingClientRect();
                if (!rect.width || !rect.height) return;
                const lx = lastEvt.clientX - rect.left;
                const ly = lastEvt.clientY - rect.top;
                card.style.setProperty('--mx', lx + 'px');
                card.style.setProperty('--my', ly + 'px');
                if (canHover3D && !document.body.classList.contains('no-card-hover')) {
                    const nx = (lx / rect.width) - 0.5;
                    const ny = (ly / rect.height) - 0.5;
                    card.style.setProperty('--rx', (-ny * 8.5).toFixed(2) + 'deg');
                    card.style.setProperty('--ry', (nx * 8.5).toFixed(2) + 'deg');
                    card.classList.add('is-tilting');
                    activeTiltCard = card;
                }
            });
        }, { passive: true });

        mainWrap.addEventListener('mouseleave', () => {
            if (activeTiltCard) {
                resetTiltCard(activeTiltCard);
                activeTiltCard = null;
            }
        }, { passive: true });
    }

    // 全局点击水波光环涟漪反馈（Tactile Click Ripple）
    document.addEventListener('pointerdown', (ev) => {
        if (ev.button && ev.button !== 0) return;
        if (!(ev.target instanceof Element)) return;
        if (ev.target.closest('input, textarea, select, .proxy-sr-corner, .proxy-corner-hit, .card-pwd')) return;
        const host = ev.target.closest('.btn-primary, .btn-green, .btn-pink, .btn-ghost, .tab-btn, .text-link, .modal-action-btn, .theme-toggle, .feedback-btn, .wifi-card');
        if (!host || host.classList.contains('skeleton-card') || host.classList.contains('is-unavailable')) return;
        const rect = host.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const ripple = document.createElement('span');
        const size = Math.min(Math.max(rect.width, rect.height) * 1.15, 260);
        ripple.className = 'ui-click-ripple';
        ripple.style.width = ripple.style.height = size + 'px';
        ripple.style.left = (ev.clientX - rect.left - size / 2) + 'px';
        ripple.style.top = (ev.clientY - rect.top - size / 2) + 'px';
        host.appendChild(ripple);
        setTimeout(() => { if (ripple.parentNode) ripple.remove(); }, 580);
    }, { passive: true });

    const allTabBtns = Array.from(document.querySelectorAll('.tab-btn'));
    let currentTabIdx = Math.max(0, allTabBtns.findIndex(b => b.classList.contains('active')));

    allTabBtns.forEach((btn, nextIdx) => {
        btn.onclick = () => {
            const dirCls = nextIdx >= currentTabIdx ? 'tab-slide-right' : 'tab-slide-left';
            currentTabIdx = nextIdx;
            allTabBtns.forEach(b => { b.classList.remove('active'); b.setAttribute('aria-selected', 'false'); });
            document.querySelectorAll('.tab-content').forEach(c => {
                c.classList.remove('active', 'tab-slide-right', 'tab-slide-left');
            });
            btn.classList.add('active');
            btn.setAttribute('aria-selected', 'true');
            const targetSec = document.getElementById(btn.dataset.tab);
            if (targetSec) {
                void targetSec.offsetWidth;
                targetSec.classList.add('active', dirCls);
            }
            document.getElementById('mainWrapper').scrollTop = 0; 
            window.syncTabGlider({ scrollIntoView: true });
            requestAnimationFrame(() => window.syncTabGlider());
            setTimeout(() => window.syncTabGlider(), 140);
            if(btn.dataset.tab === 'adminPanel') { 
                injectAdminControls();
                if(myTrafficChart) setTimeout(() => myTrafficChart.resize(), 100); 
            }
        };
    });
    requestAnimationFrame(() => window.syncTabGlider());
    setTimeout(() => window.syncTabGlider(), 180);

    // 顶栏协议徽章点击快速跳往「⚡ IP 生成」并高亮输入框
    window.jumpToQuickGen = function (mode) {
        const quickBtn = document.getElementById('tabBtn-quick');
        if (quickBtn) quickBtn.click();
        setTimeout(() => {
            const inp = document.getElementById('quickIp');
            if (inp) {
                inp.focus();
                inp.classList.remove('input-pulse-focus');
                void inp.offsetWidth;
                inp.classList.add('input-pulse-focus');
            }
            showToast(mode === 'sr' ? '🚀 粘贴节点数据即可生成 v2rayN丨Shadowrocket 二维码' : '📡 粘贴节点数据即可生成 Egern 二维码');
        }, 120);
    };

    const wifiModal = document.getElementById('wifiModal');
    if(wifiModal) wifiModal.addEventListener('click', (e) => { if (e.target === wifiModal) closeWifiModal(); });
    const feedbackModal = document.getElementById('feedbackModal');
    if(feedbackModal) feedbackModal.addEventListener('click', (e) => { if (e.target === feedbackModal) closeFeedbackModal(); });
    const wifiGuideModal = document.getElementById('wifiGuideModal');
    if(wifiGuideModal) wifiGuideModal.addEventListener('click', (e) => { if (e.target === wifiGuideModal) closeWifiGuideModal(); });
    const cardHelpModal = document.getElementById('cardHelpModal');
    if(cardHelpModal) cardHelpModal.addEventListener('click', (e) => { if (e.target === cardHelpModal) closeCardHelp(); });
    // 让 role="button" 的元素（如唱片封面）支持键盘激活
    document.addEventListener('keydown', (e) => {
        if ((e.key === 'Enter' || e.key === ' ') && e.target instanceof Element && e.target.matches('[role="button"]')) { e.preventDefault(); e.target.click(); }
    });
    document.onkeydown = (e) => {
        if (e.key === 'Escape') {
            const anyModalOpen = ['wifiModal', 'feedbackModal', 'wifiGuideModal', 'cardHelpModal', 'cmsShortcutModal', 'inboxQrModal', 'inboxImgPreviewModal']
                .some(id => {
                    const el = document.getElementById(id);
                    return el && el.style.display && el.style.display !== 'none';
                });
            if (anyModalOpen) {
                closeWifiModal();
                closeFeedbackModal();
                closeWifiGuideModal();
                closeCardHelp();
                if (typeof closeShortcutModal === 'function') closeShortcutModal();
            } else if (typeof window.resetAllPeeledProxyCards === 'function') {
                // 页面无弹窗打开时，按 Esc 键顺滑将所有已掀上去的卡片翻回默认纸面
                window.resetAllPeeledProxyCards();
            }
        }
    };

    applyTheme();
    // 卡片与配置严格等待 content.js 从后台拉取最新数据后再渲染，不在本地预先渲染硬编码旧卡片
    
    if (typeof window.createParticles === 'function') {
        window.createParticles();
        if (typeof window.animate === 'function') window.animate();
    }
    
    if (localStorage.getItem('keepAdminOpen') === 'true') {
        document.getElementById('adminTabBtn').style.display = "block";
        injectAdminControls();
        setTimeout(() => { document.getElementById('adminTabBtn').click(); }, 50);
    }
    
    silentTrackAccess();
    startOnlineHeartbeat(); 
    refreshAdminLogs(); 
    initMusicPlayer();
});

// ================== 3. UI 渲染与功能杂项 ==================
function toggleTheme() {
    window.isNightMode = !window.isNightMode;
    localStorage.setItem('theme', window.isNightMode ? 'night' : 'day');
    applyTheme();
    if (typeof window.createParticles === 'function') window.createParticles();
    if (typeof window.applyBgVideo === 'function') window.applyBgVideo();
    refreshAdminLogs(); 
    showToast(window.isNightMode ? '🌙 切换至深空星系视效' : '☀️ 切换至自然白昼视效');
}

function applyTheme() {
    const btn = document.getElementById('themeBtn');
    if(btn) btn.innerHTML = window.isNightMode ? '☀️ 日间模式' : '🌙 夜间模式';
    if(window.isNightMode) { document.body.classList.remove('light-mode'); document.body.classList.add('dark-mode'); } 
    else { document.body.classList.remove('dark-mode'); document.body.classList.add('light-mode'); }
    if (window.OrigamiPeelEngine && typeof window.OrigamiPeelEngine.refreshAll === 'function') {
        window.OrigamiPeelEngine.refreshAll();
    }
}

function renderStaticCards() {
    const proxyGrid = document.getElementById('proxyGrid'); const companyGrid = document.getElementById('companyGrid');
    if(proxyGrid) proxyGrid.innerHTML = ''; if(companyGrid) companyGrid.innerHTML = '';
    proxyList.forEach(item => { if(proxyGrid) proxyGrid.innerHTML += `<div class="wifi-card" onclick="openModalWithImage('${item.name}', '${item.imgPath}')"><div class="wifi-qr-box"><img src="${item.imgPath}" class="qr-img" onerror="imgFallback(this)"></div><div class="wifi-card-title">${item.name}</div></div>`; });
    companyWifiList.forEach(item => { if(companyGrid) companyGrid.innerHTML += `<div class="wifi-card" onclick="openModalWithImage('${item.name}', '${item.imgPath}')"><div class="wifi-qr-box"><img src="${item.imgPath}" class="qr-img" onerror="imgFallback(this)"></div><div class="wifi-card-title">${item.name}</div></div>`; });
}

// 动态渲染基础网络卡片与软路由显隐（严格以后台 SITE_CONTENT 的 visible 为准，绝不回退硬编码或 localStorage）
function applyWifiLayoutConfig() {
    const cfg = window.SiteConfig || {};
    const softRouterEl = document.getElementById('softRouterSection');
    const showSoftRouter = String(cfg.cfgShowSoftRouter || 'false') === 'true';
    if (softRouterEl) { softRouterEl.style.display = showSoftRouter ? 'block' : 'none'; }
    const softRouterKeyEl = document.getElementById('softRouterKey');
    if (softRouterKeyEl) softRouterKeyEl.textContent = showSoftRouter ? SOFT_ROUTER_KEY : '';

    const container = document.getElementById('baseWifiContainer');
    if (!container) return;
    if (!window.SiteContent || !window.SiteContent.loaded) return;
    container.innerHTML = '';

    const contentData = (window.SiteContent && window.SiteContent.data) ? window.SiteContent.data : null;
    const list = (contentData && Array.isArray(contentData.baseWifiCards)) ? contentData.baseWifiCards : [];
    const firstEntrance = !container.dataset.enteredOnce;
    container.dataset.enteredOnce = '1';

    let visIdx = 0;
    list.forEach((card, idx) => {
        const isVis = typeof window.isCardVisible === 'function' ? window.isCardVisible(card) : (card && card.visible !== false);
        if (!isVis) return;
        const cardEl = document.createElement('div');
        cardEl.className = `compact-card ${card.danger ? 'danger-card' : ''} ${card.fx && card.fx !== 'default' ? 'fx-' + card.fx : ''}${firstEntrance ? ' card-fade-in' : ''}`;
        if (firstEntrance) {
            cardEl.style.setProperty('--stagger-delay', Math.min(visIdx * 45, 360) + 'ms');
        }
        visIdx++;
        
        cardEl.onclick = () => {
            const useLink = card.qrMode === 'link' || (card.qrMode !== 'image' && card.wifiString);
            if (useLink) {
                const targetWifiStr = card.wifiString || `WIFI:T:WPA;S:${card.name || ''};P:${card.pwd || ''};;`;
                openModalWithWifiQr(card.name, targetWifiStr, card.pwd);
            } else {
                openModalWithImage(card.name, card.img, {
                    badge: '📶 基础网络配置',
                    copyText: card.pwd || '',
                    copyLabel: '复制 WiFi 密码'
                });
            }
        };
        
        let tagHtml = card.tag ? `<div class="card-tag">${card.tag}</div>` : '';
        let nameClass = card.large ? 'card-name card-name-large' : 'card-name';
        let pwdClass = card.danger ? 'card-pwd pulse-blue' : 'card-pwd';
        const hasPwd = Boolean(String(card.pwd || '').trim());

        cardEl.innerHTML = `
            <div class="${nameClass}">${card.name}</div>
            ${hasPwd ? `<button type="button" class="${pwdClass} is-copyable-pwd" title="点击直接复制密码">${card.pwd}</button>` : '<div class="card-pwd is-empty-pwd">免密直连</div>'}
            <span class="compact-hover-hint" aria-hidden="true">点击扫码 ↗</span>${tagHtml}
            ${(card.helpType === 'image' && card.helpImg) || (card.helpType === 'text' && card.helpText)
                ? `<button type="button" class="card-help-btn" title="查看使用说明" aria-label="查看使用说明" onclick="event.stopPropagation(); if(typeof openAnyCardHelp==='function'){openAnyCardHelp('baseWifiCards', ${idx});}else{openCardHelp('${card.id}');}">?</button>`
                : ''}
        `;
        const pwdBtn = cardEl.querySelector('.is-copyable-pwd');
        if (pwdBtn && hasPwd) {
            pwdBtn.addEventListener('click', (ev) => {
                ev.stopPropagation();
                window.copyRawTextWithToast(String(card.pwd).trim(), '✅ 已复制 WiFi 密码');
                const origTxt = card.pwd;
                pwdBtn.classList.add('is-copied');
                pwdBtn.textContent = '✓ 已复制';
                setTimeout(() => {
                    pwdBtn.classList.remove('is-copied');
                    pwdBtn.textContent = origTxt;
                }, 1300);
            });
        }
        container.appendChild(cardEl);
    });
}

window.copyRawTextWithToast = function (str, toastMsg) {
    const text = String(str || '').trim();
    if (!text) return showToast('⚠️ 无可复制内容');
    const fallback = () => {
        try {
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.setAttribute('readonly', 'readonly');
            ta.style.position = 'fixed';
            ta.style.top = '-9999px';
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
        } catch (e) {}
        showToast(toastMsg || '✅ 复制成功');
    };
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(text).then(() => showToast(toastMsg || '✅ 复制成功')).catch(fallback);
    } else {
        fallback();
    }
};

/**
 * ============================================================================
 * 真实双层纸张 2D 刚体折纸物理引擎 (OrigamiPeelEngine)
 * 物理模型：
 *  - 底层固定是一张完整的 Shadowrocket 页面；上面贴着一张完整的 Egern 白色纸张。
 *  - 状态 A (s = 0，Egern 在上)：仅右下角静止微卷（无任何呼吸晃动），露出底层一角 Shadowrocket，左上角平整无角。
 *  - 点击右下角 (s: 0 -> 1)：把上面这张 Egern 纸张从右下角真实对折掀上去（含 180° 镜像反射纸背、圆柱弧面高光与悬空长阴影），
 *    翻过左上角边缘到卡片背面；翻完后底下完整的 Shadowrocket 页面露出，右下角平整无角，角停在【左上角】（显示 Egern）。
 *  - 点击左上角 (s: 0.85 -> 0)：把卡片后面的 Egern 纸张从左上角拉回来，一路往右下角重新铺满整张卡片，角回到右下角。
 * ============================================================================
 */
window.OrigamiPeelEngine = (function () {
    const mountedCards = new Set();

    /** Sutherland-Hodgman 半平面裁剪：保留 x*cosT + y*sinT - D <= 0 (keepLE=true) 或 >= 0 (keepLE=false) */
    function clipRectHalfPlane(w, h, cosT, sinT, D, keepLE) {
        const poly = [[0, 0], [w, 0], [w, h], [0, h]];
        const out = [];
        const foldPts = [];
        const eps = 1e-5;

        const isInside = (val) => keepLE ? (val <= eps) : (val >= -eps);
        const pushUniqueFoldPt = (pt) => {
            for (let i = 0; i < foldPts.length; i++) {
                if (Math.hypot(foldPts[i][0] - pt[0], foldPts[i][1] - pt[1]) < 0.5) return;
            }
            foldPts.push(pt);
        };

        for (let i = 0; i < poly.length; i++) {
            const A = poly[i];
            const B = poly[(i + 1) % poly.length];
            const vA = A[0] * cosT + A[1] * sinT - D;
            const vB = B[0] * cosT + B[1] * sinT - D;
            const inA = isInside(vA);
            const inB = isInside(vB);

            if (Math.abs(vA) <= 0.05) pushUniqueFoldPt(A);

            if (inA && inB) {
                out.push(B);
            } else if (inA && !inB) {
                const denom = vA - vB;
                const u = Math.abs(denom) > eps ? (vA / denom) : 0;
                const I = [A[0] + u * (B[0] - A[0]), A[1] + u * (B[1] - A[1])];
                out.push(I);
                pushUniqueFoldPt(I);
            } else if (!inA && inB) {
                const denom = vA - vB;
                const u = Math.abs(denom) > eps ? (vA / denom) : 0;
                const I = [A[0] + u * (B[0] - A[0]), A[1] + u * (B[1] - A[1])];
                out.push(I);
                pushUniqueFoldPt(I);
                out.push(B);
            }
        }
        return { poly: out, foldPts };
    }

    function polyToClipPath(pts) {
        if (!pts || pts.length < 3) return 'polygon(0px 0px, 0px 0px, 0px 0px)';
        return 'polygon(' + pts.map(p => `${p[0].toFixed(1)}px ${p[1].toFixed(1)}px`).join(', ') + ')';
    }

    function roundRectPath(ctx, x, y, w, h, r) {
        const rr = Math.min(r, w / 2, h / 2);
        ctx.beginPath();
        ctx.moveTo(x + rr, y);
        ctx.arcTo(x + w, y, x + w, y + h, rr);
        ctx.arcTo(x + w, y + h, x, y + h, rr);
        ctx.arcTo(x, y + h, x, y, rr);
        ctx.arcTo(x, y, x + w, y, rr);
        ctx.closePath();
    }

    /**
     * 生成顶层 Egern 纸面的离屏快照贴图（包含卡片上的真实 Egern 二维码图像、胶囊与标题轮廓），
     * 用于在纸张卷起翻面时，通过 2D 镜像反射矩阵在白色纸背上印出真实的正面二维码微透墨印影
     */
    function ensureTopSheetSnapshot(state, w, h) {
        const qrImg = state.topSheet ? state.topSheet.querySelector('img.qr-img-primary') : null;
        const imgReady = Boolean(qrImg && qrImg.complete && qrImg.naturalWidth > 0);
        const snapKey = `${w}x${h}_${imgReady ? (qrImg.src || '').slice(-24) : 'pending'}_${document.body.classList.contains('dark-mode') ? 'd' : 'l'}`;
        if (state.snapCanvas && state.snapKey === snapKey) {
            return state.snapCanvas;
        }

        const c = state.snapCanvas || document.createElement('canvas');
        c.width = Math.max(1, Math.round(w));
        c.height = Math.max(1, Math.round(h));
        const ctx = c.getContext('2d');
        ctx.clearRect(0, 0, w, h);

        const isDark = document.body.classList.contains('dark-mode') || !!window.isNightMode;
        ctx.fillStyle = isDark ? '#18202c' : '#ffffff';
        ctx.fillRect(0, 0, w, h);

        // 按真实布局比例将正面二维码与标题绘制到离屏纸面，确保纸背镜像透墨位置 1:1 真实对应
        const pad = 13;
        const topBarY = 12;
        ctx.fillStyle = isDark ? 'rgba(148,163,184,0.35)' : 'rgba(51,65,85,0.45)';
        roundRectPath(ctx, pad, topBarY, 66, 19, 10);
        ctx.fill();

        const qrSize = Math.min(204, Math.max(60, Math.round(w * 0.80)));
        const qrX = Math.round((w - qrSize) * 0.5);
        const qrY = 40;
        if (imgReady) {
            try {
                ctx.drawImage(qrImg, qrX + 8, qrY + 8, qrSize - 16, qrSize - 16);
            } catch (e) {}
        }

        // 标题与底部状态墨迹条（背面透光模糊感）
        const titleY = qrY + qrSize + 10;
        ctx.fillStyle = isDark ? 'rgba(226,232,240,0.55)' : 'rgba(15,23,42,0.65)';
        roundRectPath(ctx, w * 0.18, titleY, w * 0.64, 10, 5);
        ctx.fill();
        ctx.fillStyle = isDark ? 'rgba(148,163,184,0.35)' : 'rgba(100,116,139,0.42)';
        roundRectPath(ctx, w * 0.28, titleY + 18, w * 0.44, 13, 6);
        ctx.fill();

        state.snapCanvas = c;
        state.snapKey = snapKey;
        return c;
    }

    /**
     * 在 Canvas 2D 上构建被掀起的折页纸背路径（小角阶段带自然柔润的卷曲弧腰与圆筒拱背，大角掀起时平滑舒展为整张纸背）
     */
    function traceReflectedBackPathOnCanvas(ctx, foldedPoly, cosT, sinT, D, curlCurve) {
        if (!foldedPoly || foldedPoly.length < 3) return false;
        const reflected = foldedPoly.map(p => {
            const delta = p[0] * cosT + p[1] * sinT - D;
            const d = delta > 0 ? delta : 0;
            return {
                x: p[0] - 2 * d * cosT,
                y: p[1] - 2 * d * sinT,
                onFold: Math.abs(delta) < 0.9
            };
        });

        ctx.beginPath();
        if (reflected.length === 3 && curlCurve > 0.01) {
            const tipIdx = reflected.findIndex(pt => !pt.onFold);
            if (tipIdx >= 0) {
                const tip = reflected[tipIdx];
                const f1 = reflected[(tipIdx + 1) % 3];
                const f2 = reflected[(tipIdx + 2) % 3];
                const mx = (f1.x + f2.x) * 0.5;
                const my = (f1.y + f2.y) * 0.5;
                // 更柔润自然的真纸卷曲弧腰与微拱圆筒背
                const pull = 0.25 * curlCurve;
                const c1x = (f1.x + tip.x) * 0.5 + (mx - (f1.x + tip.x) * 0.5) * pull;
                const c1y = (f1.y + tip.y) * 0.5 + (my - (f1.y + tip.y) * 0.5) * pull;
                const c2x = (f2.x + tip.x) * 0.5 + (mx - (f2.x + tip.x) * 0.5) * pull;
                const c2y = (f2.y + tip.y) * 0.5 + (my - (f2.y + tip.y) * 0.5) * pull;
                const archX = mx - cosT * (4.8 * curlCurve);
                const archY = my - sinT * (4.8 * curlCurve);
                ctx.moveTo(f1.x, f1.y);
                ctx.quadraticCurveTo(c1x, c1y, tip.x, tip.y);
                ctx.quadraticCurveTo(c2x, c2y, f2.x, f2.y);
                ctx.quadraticCurveTo(archX, archY, f1.x, f1.y);
                ctx.closePath();
                return true;
            }
        }
        // 大面积掀页途中：对折线边赋予柔和微弧圆柱拱度，消除生硬直尺折线感
        if (reflected.length >= 3) {
            ctx.moveTo(reflected[0].x, reflected[0].y);
            for (let i = 1; i < reflected.length; i++) {
                const prev = reflected[i - 1];
                const curr = reflected[i];
                if (prev.onFold && curr.onFold) {
                    const midX = (prev.x + curr.x) * 0.5 - cosT * 5.5;
                    const midY = (prev.y + curr.y) * 0.5 - sinT * 5.5;
                    ctx.quadraticCurveTo(midX, midY, curr.x, curr.y);
                } else {
                    ctx.lineTo(curr.x, curr.y);
                }
            }
            const last = reflected[reflected.length - 1];
            const first = reflected[0];
            if (last.onFold && first.onFold) {
                const midX = (last.x + first.x) * 0.5 - cosT * 5.5;
                const midY = (last.y + first.y) * 0.5 - sinT * 5.5;
                ctx.quadraticCurveTo(midX, midY, first.x, first.y);
            }
            ctx.closePath();
            return true;
        }
    }

    function drawShadowBand(ctx, foldPts, nx, ny, dist, alpha0, alphaMid) {
        if (!foldPts || foldPts.length < 2 || dist <= 0.5) return;
        const A = foldPts[0];
        const B = foldPts[1];
        const tx = B[0] - A[0];
        const ty = B[1] - A[1];
        const len = Math.hypot(tx, ty) || 1;
        const ux = (tx / len) * 28;
        const uy = (ty / len) * 28;

        const p1x = A[0] - ux, p1y = A[1] - uy;
        const p2x = B[0] + ux, p2y = B[1] + uy;
        const p3x = p2x + nx * dist, p3y = p2y + ny * dist;
        const p4x = p1x + nx * dist, p4y = p1y + ny * dist;

        const grad = ctx.createLinearGradient(A[0], A[1], A[0] + nx * dist, A[1] + ny * dist);
        grad.addColorStop(0, `rgba(15, 23, 42, ${alpha0.toFixed(3)})`);
        grad.addColorStop(0.42, `rgba(15, 23, 42, ${alphaMid.toFixed(3)})`);
        grad.addColorStop(1, 'rgba(15, 23, 42, 0)');

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(p1x, p1y);
        ctx.lineTo(p2x, p2y);
        ctx.lineTo(p3x, p3y);
        ctx.lineTo(p4x, p4y);
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.restore();
    }

    /**
     * 当 Egern 纸已经被掀上去 (s >= 1) 时，在【左上角边框外侧】绘制真实突出边框一点点的 3D 圆筒卷纸与高斯柔和阴影
     */
    const CANVAS_BLEED = 18;

    function drawTopLeftDockedCorner(ctx, state, w, h, isDark) {
        const boost = state.tlHoverBoost || 0;
        const d = (w < 235 ? 48 : 54) + boost * 5;
        // 真实探出左上角卡片边框外侧的距离（约 9.5px，悬停微翘至 12px）
        const out = 9.5 + boost * 2.5;

        // 1. 两侧纸翼绕回卡片背面的微小立体咬合折影（让人眼一眼确认纸张是从左上边框绕到了卡片背面）
        ctx.save();
        ctx.fillStyle = isDark ? 'rgba(15, 23, 42, 0.72)' : 'rgba(148, 163, 184, 0.58)';
        ctx.beginPath();
        ctx.moveTo(d - 8, 0);
        ctx.lineTo(d + 3.5, -3.4);
        ctx.lineTo(d + 1, 0.5);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(0, d - 8);
        ctx.lineTo(-3.4, d + 3.5);
        ctx.lineTo(0.5, d + 1);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // 2. 突破左上角边框向外突出的立体圆筒卷纸主体 + 真实高斯模糊双层悬空投影
        const traceProtrudingRoll = () => {
            ctx.beginPath();
            ctx.moveTo(d + 3.5, -3.4);
            // 饱满自然的圆筒外弧脊，绕过左上角边框外 (-out, -out)
            ctx.bezierCurveTo(d * 0.34, -out * 1.02, -out * 0.42, -out * 1.05, -out * 0.88, -out * 0.88);
            ctx.bezierCurveTo(-out * 1.05, -out * 0.42, -out * 1.02, d * 0.34, -3.4, d + 3.5);
            // 搭在卡片左上角的柔和内凹微卷纸边（中间微拱、两端柔滑收拢）
            ctx.bezierCurveTo(d * 0.14, d * 0.62, d * 0.62, d * 0.14, d + 3.5, -3.4);
            ctx.closePath();
        };

        ctx.save();
        traceProtrudingRoll();
        ctx.shadowColor = isDark ? 'rgba(0, 0, 0, 0.54)' : 'rgba(15, 23, 42, 0.23)';
        ctx.shadowBlur = 11 + boost * 3;
        ctx.shadowOffsetX = 3.2;
        ctx.shadowOffsetY = 4.2;

        const rollGrad = ctx.createLinearGradient(-out * 0.9, -out * 0.9, d * 0.44, d * 0.44);
        if (isDark) {
            rollGrad.addColorStop(0, '#1e293b');
            rollGrad.addColorStop(0.20, '#475569');
            rollGrad.addColorStop(0.50, '#29374d');
            rollGrad.addColorStop(0.82, '#1e293b');
            rollGrad.addColorStop(0.94, '#475569');
            rollGrad.addColorStop(1, '#0f172a');
        } else {
            rollGrad.addColorStop(0, '#d5e0ee');
            rollGrad.addColorStop(0.18, '#ffffff');
            rollGrad.addColorStop(0.50, '#fcfdff');
            rollGrad.addColorStop(0.78, '#e8f0f8');
            rollGrad.addColorStop(0.93, '#ffffff');
            rollGrad.addColorStop(1, '#cbd5e1');
        }
        ctx.fillStyle = rollGrad;
        ctx.fill();
        ctx.restore();

        // 3. 卷纸内口微翘立体卷唇与细腻纸张厚度切线
        ctx.save();
        traceProtrudingRoll();
        ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.38)' : 'rgba(148, 163, 184, 0.46)';
        ctx.lineWidth = 0.85;
        ctx.stroke();

        // 内弧高光亮脊，强化圆润卷曲厚度感
        ctx.beginPath();
        ctx.moveTo(-2.2, d + 1.8);
        ctx.bezierCurveTo(d * 0.13, d * 0.60, d * 0.60, d * 0.13, d + 1.8, -2.2);
        ctx.strokeStyle = isDark ? 'rgba(226, 232, 240, 0.24)' : 'rgba(255, 255, 255, 0.92)';
        ctx.lineWidth = 1.25;
        ctx.stroke();
        ctx.restore();
    }

    function ensureCanvasSize(canvasEl, w, h) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const tw = Math.max(1, Math.round(w * dpr));
        const th = Math.max(1, Math.round(h * dpr));
        if (canvasEl.width !== tw || canvasEl.height !== th) {
            canvasEl.width = tw;
            canvasEl.height = th;
        }
        const ctx = canvasEl.getContext('2d');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);
        return ctx;
    }

    /**
     * 按当前卷页进度 s ∈ [0, 1] 绘制卡片真纸卷曲、正面二维码镜像透墨与圆筒光影
     */
    function renderCardFrame(state) {
        const cardEl = state.cardEl;
        if (!cardEl || !cardEl.isConnected) return;
        const w = cardEl.clientWidth || 276;
        const h = cardEl.clientHeight || 448;
        if (w < 20 || h < 20) return;

        const ctx = ensureCanvasSize(state.canvasEl, w + CANVAS_BLEED * 2, h + CANVAS_BLEED * 2);
        ctx.save();
        ctx.translate(CANVAS_BLEED, CANVAS_BLEED);

        const isDark = document.body.classList.contains('dark-mode') || !!window.isNightMode;
        const s = Math.max(0, Math.min(1, state.s));
        const baseCorner = w < 235 ? 52 : 59;
        const dEff = baseCorner + (state.hoverBoost || 0) * (1 - Math.min(1, s * 4));
        const isMasked = cardEl.classList.contains('is-unavailable');

        // 同步控制底下右下角【↘】一键翻回按钮的丝滑渐显渐隐
        if (state.unpeelBtn) {
            if (isMasked || s < 0.72) {
                state.unpeelBtn.style.opacity = '0';
                state.unpeelBtn.style.pointerEvents = 'none';
                state.unpeelBtn.style.transform = 'scale(0.65)';
            } else {
                const uOp = Math.min(1, (s - 0.72) / 0.28);
                state.unpeelBtn.style.opacity = uOp.toFixed(3);
                state.unpeelBtn.style.pointerEvents = s >= 0.98 ? 'auto' : 'none';
                state.unpeelBtn.style.transform = `scale(${(0.72 + 0.28 * uOp).toFixed(3)})`;
            }
        }

        // 终态 B：Egern 纸张已完全掀上去并在左上角边框外卷起（底下清透 Shadowrocket 页面完整露出，右下角浮现 ↘ 快捷翻回图标）
        if (s >= 0.999) {
            state.topSheet.style.visibility = 'hidden';
            state.topSheet.style.pointerEvents = 'none';
            state.topSheet.style.clipPath = 'polygon(0px 0px, 0px 0px, 0px 0px)';
            if (state.underPeek) state.underPeek.style.opacity = '0';
            drawTopLeftDockedCorner(ctx, state, w, h, isDark);
            if (state.tlDock) {
                state.tlDock.style.opacity = '1';
                const tlShift = (state.tlHoverBoost || 0) * -1.8;
                state.tlDock.style.transform = `translate(${tlShift.toFixed(2)}px, ${tlShift.toFixed(2)}px) scale(${(1 + (state.tlHoverBoost || 0) * 0.05).toFixed(3)})`;
            }
            ctx.restore();
            return;
        }

        state.topSheet.style.visibility = 'visible';
        state.topSheet.style.pointerEvents = s < 0.05 ? 'auto' : 'none';

        // 模拟右手捏住右下角往左上提拉时的柔和手腕弧度，静态两端严格 45°
        const theta = (Math.PI / 4) + 0.115 * Math.sin(Math.PI * s);
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);

        const dStart = w * cosT + h * sinT - (dEff / Math.SQRT2);
        const dEnd = -38;
        const D = dStart + (dEnd - dStart) * s;

        const frontRes = clipRectHalfPlane(w, h, cosT, sinT, D, true);
        const backRes = clipRectHalfPlane(w, h, cosT, sinT, D, false);

        state.topSheet.style.clipPath = frontRes.poly.length >= 3
            ? polyToClipPath(frontRes.poly)
            : 'polygon(0px 0px, 0px 0px, 0px 0px)';

        // 右下角底层露出的清雅浅冰蓝微标：仅在 Egern 贴在上面时显示，一掀开立即平滑淡出，保证露出的 Shadowrocket 右下角平整无角
        if (state.underPeek) {
            const peekOp = Math.max(0, 1 - s / 0.22);
            state.underPeek.style.opacity = peekOp.toFixed(3);
        }

        // 左上角回折纸角：当整张 Egern 纸翻过左上角边缘 (s > 0.80) 时从左上角自然折入
        if (state.tlDock) {
            if (s <= 0.80) {
                state.tlDock.style.opacity = '0';
                state.tlDock.style.transform = 'scale(0.2)';
            } else {
                const k = Math.min(1, (s - 0.80) / 0.20);
                const easeK = 1 - Math.pow(1 - k, 2.2);
                ctx.save();
                ctx.globalAlpha = easeK;
                drawTopLeftDockedCorner(ctx, state, w, h, isDark);
                ctx.restore();
                state.tlDock.style.opacity = easeK.toFixed(3);
                state.tlDock.style.transform = `scale(${(0.3 + 0.7 * easeK).toFixed(3)})`;
            }
        }

        const foldPts = frontRes.foldPts.length >= 2 ? frontRes.foldPts : backRes.foldPts;
        const liftArc = Math.sin(Math.PI * Math.min(1, s * 1.06));
        const curlCurve = Math.max(0, 1 - s / 0.34);

        if (foldPts && foldPts.length >= 2 && backRes.poly.length >= 3) {
            // 1. 投在底层卡片页面内的悬空柔和长阴影（仅裁切在卡片 17px 圆角内）
            ctx.save();
            roundRectPath(ctx, 0, 0, w, h, 17);
            ctx.clip();
            const castDist = 7 + 36 * liftArc;
            drawShadowBand(ctx, foldPts, cosT, sinT, castDist, (isDark ? 0.34 : 0.16) + 0.10 * liftArc, 0.06 + 0.05 * liftArc);
            // 正面纸张靠近卷筒处的柔和弯曲压暗过渡
            const aoDist = 9 + 13 * liftArc;
            drawShadowBand(ctx, foldPts, -cosT, -sinT, aoDist, isDark ? 0.22 : 0.10, isDark ? 0.07 : 0.035);
            ctx.restore();

            // 2. 纸背真实高斯模糊浮空投影（允许自然探出卡片边框外，带来真实悬浮纸张立体感）
            ctx.save();
            if (traceReflectedBackPathOnCanvas(ctx, backRes.poly, cosT, sinT, D, curlCurve)) {
                ctx.shadowColor = isDark ? 'rgba(0, 0, 0, 0.46)' : 'rgba(15, 23, 42, 0.19)';
                ctx.shadowBlur = 7 + 15 * liftArc;
                ctx.shadowOffsetX = 1.8 + 4 * liftArc;
                ctx.shadowOffsetY = 2.4 + 5 * liftArc;
                ctx.fillStyle = isDark ? '#243042' : '#f9fbfd';
                ctx.fill();
            }
            ctx.restore();

            // 3. 180° 镜像翻转过来的真实纸张背面（含正面二维码 10% 真实镜像透墨 + 3D 圆柱高光弧面，支持自然超出边框出血区）
            const snapCanvas = ensureTopSheetSnapshot(state, w, h);
            ctx.save();
            if (traceReflectedBackPathOnCanvas(ctx, backRes.poly, cosT, sinT, D, curlCurve)) {
                ctx.clip();

                // 3a. 温润铜版纸背面基色
                ctx.fillStyle = isDark ? '#243042' : '#fafcff';
                ctx.fillRect(-CANVAS_BLEED, -CANVAS_BLEED, w + CANVAS_BLEED * 2, h + CANVAS_BLEED * 2);

                // 3b. 正面二维码与文字的 2D 刚体镜像透墨印影
                if (snapCanvas) {
                    ctx.save();
                    ctx.transform(
                        1 - 2 * cosT * cosT,
                        -2 * cosT * sinT,
                        -2 * cosT * sinT,
                        1 - 2 * sinT * sinT,
                        2 * D * cosT,
                        2 * D * sinT
                    );
                    ctx.globalAlpha = isDark ? 0.13 : 0.095;
                    ctx.drawImage(snapCanvas, 0, 0, w, h);
                    ctx.restore();
                }

                // 3c. 垂直于卷轴的 3D 圆柱弧面高光与体积明暗渐变
                const anchor = foldPts[0];
                const gradSpan = 24 + 76 * liftArc;
                const cylGrad = ctx.createLinearGradient(
                    anchor[0], anchor[1],
                    anchor[0] - cosT * gradSpan, anchor[1] - sinT * gradSpan
                );
                if (isDark) {
                    cylGrad.addColorStop(0, 'rgba(15, 23, 42, 0.52)');
                    cylGrad.addColorStop(0.16, 'rgba(148, 163, 184, 0.44)');
                    cylGrad.addColorStop(0.46, 'rgba(51, 65, 85, 0.14)');
                    cylGrad.addColorStop(1, 'rgba(15, 23, 42, 0.42)');
                } else {
                    cylGrad.addColorStop(0, 'rgba(148, 163, 184, 0.30)');
                    cylGrad.addColorStop(0.15, 'rgba(255, 255, 255, 0.96)');
                    cylGrad.addColorStop(0.44, 'rgba(255, 255, 255, 0.34)');
                    cylGrad.addColorStop(0.84, 'rgba(203, 213, 225, 0.22)');
                    cylGrad.addColorStop(1, 'rgba(148, 163, 184, 0.34)');
                }
                ctx.fillStyle = cylGrad;
                ctx.fillRect(-CANVAS_BLEED, -CANVAS_BLEED, w + CANVAS_BLEED * 2, h + CANVAS_BLEED * 2);
            }
            ctx.restore();

            // 3d. 纸背裁切边缘细腻厚度线
            ctx.save();
            if (traceReflectedBackPathOnCanvas(ctx, backRes.poly, cosT, sinT, D, curlCurve)) {
                ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.34)' : 'rgba(148, 163, 184, 0.45)';
                ctx.lineWidth = 0.85;
                ctx.lineJoin = 'round';
                ctx.stroke();
            }
            ctx.restore();
        }
        ctx.restore();
    }

    function easePaperMotion(t) {
        return t < 0.5
            ? 4 * t * t * t
            : 1 - Math.pow(-2 * t + 2, 3) / 2;
    }

    function animateHoverValue(state, prop, targetVal) {
        const rafKey = prop + '_raf';
        if (state[rafKey]) cancelAnimationFrame(state[rafKey]);
        const step = () => {
            if (state.animRaf) { state[rafKey] = null; return; }
            const cur = state[prop] || 0;
            const diff = targetVal - cur;
            if (Math.abs(diff) < 0.2) {
                state[prop] = targetVal;
                state[rafKey] = null;
                renderCardFrame(state);
                return;
            }
            state[prop] = cur + diff * 0.26;
            renderCardFrame(state);
            state[rafKey] = requestAnimationFrame(step);
        };
        state[rafKey] = requestAnimationFrame(step);
    }

    function mountCard(cardEl, initialSrActive) {
        if (!cardEl) return;
        const topSheet = cardEl.querySelector('.proxy-sheet-top');
        const canvasEl = cardEl.querySelector('canvas.proxy-peel-canvas');
        if (!topSheet || !canvasEl) return;

        const underPeek = cardEl.querySelector('.under-br-peek');
        const tlDock = cardEl.querySelector('.proxy-tl-dock');
        const hitBr = cardEl.querySelector('.proxy-corner-hit.is-br');
        const hitTl = cardEl.querySelector('.proxy-corner-hit.is-tl');
        const unpeelBtn = cardEl.querySelector('.proxy-br-unpeel-btn');

        const state = {
            cardEl,
            topSheet,
            canvasEl,
            underPeek,
            tlDock,
            hitBr,
            hitTl,
            unpeelBtn,
            s: initialSrActive ? 1 : 0,
            hoverBoost: 0,
            tlHoverBoost: 0,
            animRaf: null,
            snapCanvas: null,
            snapKey: ''
        };
        cardEl._origamiState = state;
        mountedCards.add(state);

        if (hitBr) {
            hitBr.addEventListener('mouseenter', () => {
                if (state.s === 0 && !state.animRaf) animateHoverValue(state, 'hoverBoost', 9);
            });
            hitBr.addEventListener('mouseleave', () => {
                if (!state.animRaf) animateHoverValue(state, 'hoverBoost', 0);
            });
        }
        if (hitTl) {
            hitTl.addEventListener('mouseenter', () => {
                if (state.s >= 0.999 && !state.animRaf) animateHoverValue(state, 'tlHoverBoost', 1);
            });
            hitTl.addEventListener('mouseleave', () => {
                if (!state.animRaf) animateHoverValue(state, 'tlHoverBoost', 0);
            });
        }
        // 悬停在右下角 ↘ 翻回按钮上时，左上角突出的纸卷也联动微微呼吸舒展呼应
        if (unpeelBtn) {
            unpeelBtn.addEventListener('mouseenter', () => {
                if (state.s >= 0.999 && !state.animRaf) animateHoverValue(state, 'tlHoverBoost', 1);
            });
            unpeelBtn.addEventListener('mouseleave', () => {
                if (!state.animRaf) animateHoverValue(state, 'tlHoverBoost', 0);
            });
        }

        if (typeof ResizeObserver === 'function') {
            const ro = new ResizeObserver(() => {
                if (!cardEl.isConnected) {
                    ro.disconnect();
                    mountedCards.delete(state);
                    return;
                }
                state.snapKey = '';
                renderCardFrame(state);
            });
            ro.observe(cardEl);
            state.ro = ro;
        }

        requestAnimationFrame(() => renderCardFrame(state));
    }

    function invalidateCardSnapshot(cardEl) {
        const st = cardEl && cardEl._origamiState;
        if (st) {
            st.snapKey = '';
            renderCardFrame(st);
        }
    }

    function animateCardTo(cardEl, toSrActive, onDone) {
        const state = cardEl && cardEl._origamiState;
        if (!state) {
            if (typeof onDone === 'function') onDone();
            return;
        }
        if (state.animRaf) {
            cancelAnimationFrame(state.animRaf);
            state.animRaf = null;
        }
        state.hoverBoost = 0;
        state.tlHoverBoost = 0;
        state.snapKey = '';

        const isMasked = cardEl.classList.contains('is-unavailable');
        if (state.hitBr) state.hitBr.style.display = (isMasked || toSrActive) ? 'none' : '';
        if (state.hitTl) state.hitTl.style.display = (isMasked || !toSrActive) ? 'none' : '';

        const fromS = (!toSrActive && state.s > 0.88) ? 0.87 : state.s;
        const targetS = toSrActive ? 1 : 0;
        const duration = 610;
        const t0 = performance.now();

        const tick = (now) => {
            const elapsed = Math.min(1, Math.max(0, (now - t0) / duration));
            const eased = easePaperMotion(elapsed);
            state.s = fromS + (targetS - fromS) * eased;
            renderCardFrame(state);
            if (elapsed < 1) {
                state.animRaf = requestAnimationFrame(tick);
            } else {
                state.s = targetS;
                state.animRaf = null;
                renderCardFrame(state);
                if (typeof onDone === 'function') onDone();
            }
        };
        state.animRaf = requestAnimationFrame(tick);
    }

    /**
     * 海报大图弹窗 (#modalQrBox) 同步支持带真实二维码镜像透墨与圆筒光影的双向真纸卷页
     */
    function animateModalBox(boxEl, prevImgEl, newImgEl, toSr) {
        if (!boxEl || !prevImgEl || !newImgEl) return;
        if (boxEl._modalOrigamiRaf) {
            cancelAnimationFrame(boxEl._modalOrigamiRaf);
            boxEl._modalOrigamiRaf = null;
        }
        const oldCanvas = boxEl.querySelector('canvas.modal-peel-canvas');
        if (oldCanvas) oldCanvas.remove();

        const w = boxEl.clientWidth || 310;
        const h = boxEl.clientHeight || 310;
        const pad = 16;

        // topImg 是上面那张可掀开/拉回的 Egern 二维码，underImg 是底下的 Shadowrocket 二维码
        const topImg = toSr ? prevImgEl : newImgEl;
        if (toSr) {
            boxEl.insertBefore(newImgEl, prevImgEl);
            prevImgEl.remove();
        }

        const peelCanvas = document.createElement('canvas');
        peelCanvas.className = 'modal-peel-canvas';
        peelCanvas.setAttribute('aria-hidden', 'true');
        boxEl.appendChild(peelCanvas);

        const snap = document.createElement('canvas');
        snap.width = w;
        snap.height = h;
        const sctx = snap.getContext('2d');
        sctx.fillStyle = '#ffffff';
        sctx.fillRect(0, 0, w, h);
        try {
            sctx.drawImage(topImg, pad, pad, w - pad * 2, h - pad * 2);
        } catch (e) {}

        const fromS = toSr ? 0.03 : 0.90;
        const targetS = toSr ? 1 : -0.03;
        const duration = 560;
        const t0 = performance.now();

        const step = (now) => {
            const p = Math.min(1, Math.max(0, (now - t0) / duration));
            const eased = easePaperMotion(p);
            const s = fromS + (targetS - fromS) * eased;
            const clampedS = Math.max(0, Math.min(1, s));

            const ctx = ensureCanvasSize(peelCanvas, w, h);
            const theta = (Math.PI / 4) + 0.10 * Math.sin(Math.PI * clampedS);
            const cosT = Math.cos(theta);
            const sinT = Math.sin(theta);
            const dMax = w * cosT + h * sinT;
            const D = s < 0 ? (dMax + 24) : (dMax - (dMax + 34) * clampedS);

            const frontRes = clipRectHalfPlane(w, h, cosT, sinT, D, true);
            const backRes = clipRectHalfPlane(w, h, cosT, sinT, D, false);
            const foldPts = frontRes.foldPts.length >= 2 ? frontRes.foldPts : backRes.foldPts;
            const liftArc = Math.sin(Math.PI * Math.min(1, clampedS * 1.05));

            if (foldPts && foldPts.length >= 2) {
                drawShadowBand(ctx, foldPts, cosT, sinT, 8 + 28 * liftArc, 0.22, 0.08);
            }

            if (frontRes.poly.length >= 3) {
                ctx.save();
                ctx.beginPath();
                ctx.moveTo(frontRes.poly[0][0], frontRes.poly[0][1]);
                for (let i = 1; i < frontRes.poly.length; i++) {
                    ctx.lineTo(frontRes.poly[i][0], frontRes.poly[i][1]);
                }
                ctx.closePath();
                ctx.clip();
                ctx.drawImage(snap, 0, 0, w, h);
                if (foldPts && foldPts.length >= 2) {
                    drawShadowBand(ctx, foldPts, -cosT, -sinT, 12 + 8 * liftArc, 0.11, 0.04);
                }
                ctx.restore();
            }

            if (foldPts && foldPts.length >= 2 && backRes.poly.length >= 3) {
                ctx.save();
                if (traceReflectedBackPathOnCanvas(ctx, backRes.poly, cosT, sinT, D, 0)) {
                    ctx.clip();
                    ctx.fillStyle = '#f9fbfd';
                    ctx.fillRect(0, 0, w, h);
                    ctx.save();
                    ctx.transform(
                        1 - 2 * cosT * cosT, -2 * cosT * sinT,
                        -2 * cosT * sinT, 1 - 2 * sinT * sinT,
                        2 * D * cosT, 2 * D * sinT
                    );
                    ctx.globalAlpha = 0.105;
                    ctx.drawImage(snap, 0, 0, w, h);
                    ctx.restore();

                    const anchor = foldPts[0];
                    const span = 24 + 56 * liftArc;
                    const cg = ctx.createLinearGradient(anchor[0], anchor[1], anchor[0] - cosT * span, anchor[1] - sinT * span);
                    cg.addColorStop(0, 'rgba(148, 163, 184, 0.34)');
                    cg.addColorStop(0.15, 'rgba(255, 255, 255, 0.95)');
                    cg.addColorStop(0.45, 'rgba(255, 255, 255, 0.28)');
                    cg.addColorStop(1, 'rgba(148, 163, 184, 0.34)');
                    ctx.fillStyle = cg;
                    ctx.fillRect(0, 0, w, h);
                }
                ctx.restore();

                ctx.save();
                if (traceReflectedBackPathOnCanvas(ctx, backRes.poly, cosT, sinT, D, 0)) {
                    ctx.strokeStyle = 'rgba(148, 163, 184, 0.42)';
                    ctx.lineWidth = 0.8;
                    ctx.stroke();
                }
                ctx.restore();
            }

            if (p < 1) {
                boxEl._modalOrigamiRaf = requestAnimationFrame(step);
            } else {
                boxEl._modalOrigamiRaf = null;
                if (!toSr) {
                    boxEl.insertBefore(newImgEl, prevImgEl);
                    if (prevImgEl.parentNode) prevImgEl.remove();
                }
                if (peelCanvas.parentNode) peelCanvas.remove();
            }
        };
        boxEl._modalOrigamiRaf = requestAnimationFrame(step);
    }

    function refreshAll() {
        mountedCards.forEach(st => {
            if (!st.cardEl || !st.cardEl.isConnected) {
                mountedCards.delete(st);
                return;
            }
            st.snapKey = '';
            renderCardFrame(st);
        });
    }

    return {
        mountCard,
        invalidateCardSnapshot,
        animateCardTo,
        animateModalBox,
        refreshAll
    };
})();

window.downloadModalQrImage = function () {
    const boxEl = document.getElementById('modalQrBox');
    const titleEl = document.getElementById('modalTitle');
    const img = boxEl ? boxEl.querySelector('img') : null;
    if (!img || !img.src) return showToast('⚠️ 当前没有可保存的二维码');
    const rawTitle = (titleEl ? titleEl.innerText : 'MatrixNode_QR').split('\n')[0].trim().replace(/[\\/:*?"<>|]+/g, '_') || 'MatrixNode_QR';

    const triggerDownload = (href) => {
        const a = document.createElement('a');
        a.href = href;
        a.download = rawTitle + '.png';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        showToast('💾 已保存高清二维码图片');
    };

    if (img.src.startsWith('data:image/')) {
        triggerDownload(img.src);
        return;
    }

    const exportImg = new Image();
    exportImg.crossOrigin = 'anonymous';
    exportImg.onload = function () {
        try {
            const size = Math.max(exportImg.naturalWidth || 360, 360);
            const pad = Math.round(size * 0.08);
            const canvas = document.createElement('canvas');
            canvas.width = size + pad * 2;
            canvas.height = size + pad * 2;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(exportImg, pad, pad, size, size);
            const pngUrl = canvas.toDataURL('image/png');
            triggerDownload(pngUrl);
        } catch (err) {
            window.open(img.src, '_blank', 'noopener,noreferrer');
            showToast('📷 已在新标签页打开二维码原图，可右键/长按保存');
        }
    };
    exportImg.onerror = function () {
        window.open(img.src, '_blank', 'noopener,noreferrer');
        showToast('📷 已在新标签页打开二维码原图，可右键/长按保存');
    };
    exportImg.src = img.src;
};

function renderModalPosterMeta(opts) {
    const options = opts || {};
    const cardEl = document.getElementById('wifiModalCard');
    const badgeEl = document.getElementById('modalPosterBadge');
    const actionsEl = document.getElementById('modalActions');
    const boxEl = document.getElementById('modalQrBox');

    if (cardEl) {
        cardEl.classList.toggle('is-sr-theme', options.cardTheme === 'sr');
    }
    if (badgeEl) {
        badgeEl.innerHTML = '';
        if (options.badgeIcon) {
            const ic = document.createElement('img');
            ic.src = options.badgeIcon;
            ic.alt = '';
            ic.className = 'pill-app-icon';
            ic.width = 16;
            ic.height = 16;
            badgeEl.appendChild(ic);
        }
        const txt = document.createElement('span');
        txt.textContent = options.badge || '📱 扫码一键配置';
        badgeEl.appendChild(txt);
        badgeEl.className = 'modal-poster-badge' + (options.cardTheme === 'sr' ? ' is-sr' : '');
    }
    if (boxEl) {
        const oldCornerBtn = boxEl.querySelector('.modal-br-unpeel-btn');
        if (oldCornerBtn) oldCornerBtn.remove();
        if (options.showUnpeelCornerBtn && typeof options.onSwitchMode === 'function') {
            const cBtn = document.createElement('button');
            cBtn.type = 'button';
            cBtn.className = 'proxy-br-unpeel-btn modal-br-unpeel-btn';
            cBtn.title = '点击顺滑翻回上一层二维码';
            cBtn.setAttribute('aria-label', '顺滑翻回上一层二维码');
            cBtn.innerHTML = `<svg class="unpeel-arrow-svg" viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M6.2 4.6L16.4 14.8V8.2H19.4V19.4H8.2V16.4H14.8L4.6 6.2L6.2 6.2Z" fill="none"/><path d="M6.2 4.6L16.4 14.8V8.2H19.4V19.4H8.2V16.4H14.8L4.6 6.2L6.2 4.6Z" fill="currentColor"/></svg>`;
            cBtn.onclick = (ev) => { ev.stopPropagation(); options.onSwitchMode(); };
            boxEl.appendChild(cBtn);
        }
    }
    if (actionsEl) {
        actionsEl.innerHTML = '';
        if (typeof options.onSwitchMode === 'function' && options.switchBtnLabel) {
            const swBtn = document.createElement('button');
            swBtn.type = 'button';
            swBtn.className = 'modal-action-btn is-switch' + (options.cardTheme === 'sr' ? ' is-sr' : '');
            swBtn.textContent = options.switchBtnLabel;
            swBtn.onclick = () => options.onSwitchMode();
            actionsEl.appendChild(swBtn);
        }
        if (options.copyText) {
            const cpBtn = document.createElement('button');
            cpBtn.type = 'button';
            cpBtn.className = 'modal-action-btn is-copy';
            cpBtn.textContent = '📋 ' + (options.copyLabel || '复制链接');
            cpBtn.onclick = () => window.copyRawTextWithToast(options.copyText, '✅ ' + (options.copyToast || '已复制到剪贴板'));
            actionsEl.appendChild(cpBtn);
        }
        const dlBtn = document.createElement('button');
        dlBtn.type = 'button';
        dlBtn.className = 'modal-action-btn is-save';
        dlBtn.textContent = '💾 保存二维码';
        dlBtn.onclick = () => window.downloadModalQrImage();
        actionsEl.appendChild(dlBtn);
    }
}

function showWifiModalAnimated(modal) {
    if (!modal) return;
    modal.style.display = 'flex';
    requestAnimationFrame(() => modal.classList.add('is-open'));
}

// 动态生成原生 WiFi 连接二维码
function openModalWithWifiQr(title, wifiString, pwd) {
    const modal = document.getElementById('wifiModal'); 
    if(!modal) return;
    const safeTitle = String(title || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const safePwd = String(pwd || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    document.getElementById('modalTitle').innerHTML = `
        <div class="modal-main-name">${safeTitle}</div>
        ${safePwd ? `<div class="modal-sub-pwd">🔑 WiFi 密码：<span>${safePwd}</span></div>` : '<div class="modal-sub-pwd">📶 扫码免密直连</div>'}
    `;
    renderModalPosterMeta({
        badge: '📶 WiFi 扫码自动连接',
        copyText: pwd || '',
        copyLabel: '复制密码',
        copyToast: '已复制 WiFi 密码'
    });
    waitForQRCode(() => {
        QRCode.toDataURL(wifiString, { width: 320, margin: 2 }, (err, url) => {
            if (err) {
                document.getElementById('modalQrBox').innerHTML = '<div style="padding:40px; color:#999;">二维码生成失败</div>';
            } else {
                document.getElementById('modalQrBox').innerHTML = `<img src="${url}" alt="${safeTitle}" style="width:100%;height:100%;object-fit:contain;">`;
            }
            showWifiModalAnimated(modal);
        });
    });
}

function openWifiGuideModal() {
    const modal = document.getElementById('wifiGuideModal');
    if(modal) modal.style.display = 'flex';
}
function closeWifiGuideModal() {
    const modal = document.getElementById('wifiGuideModal');
    if(modal) modal.style.display = 'none';
}

// 卡片「?」帮助弹窗：支持图片教程 / 文字教程（文字支持 Markdown）
window.openCardHelp = function (cardId) {
    const card = (baseWifiCards || []).find(c => c.id === cardId);
    if (!card) return;
    if (card.helpType === 'image' && card.helpImg) {
        const modal = document.getElementById('wifiGuideModal');
        const img = document.getElementById('wifiGuideImg');
        if (img) img.src = card.helpImg;
        if (modal) modal.style.display = 'flex';
    } else if (card.helpType === 'text' && card.helpText) {
        const modal = document.getElementById('cardHelpModal');
        const body = document.getElementById('modalTextBody');
        if (body) body.innerHTML = window.renderGuideContent ? window.renderGuideContent(card.helpText) : card.helpText;
        if (modal) modal.style.display = 'flex';
    }
};
window.closeCardHelp = function () {
    const modal = document.getElementById('cardHelpModal');
    if (modal) modal.style.display = 'none';
};

function copyToClipboard(elementId) {
    const el = document.getElementById(elementId);
    const rawText = el ? String(el.innerText || '').trim() : '';
    if (!rawText || rawText.includes('等待') || rawText.includes('点击上方生成按钮') || rawText.includes('暂无')) {
        return showToast('⚠️ 请先生成或解析出有效链接后再复制');
    }
    window.copyRawTextWithToast(rawText, '✅ 复制成功');
}
function showToast(message, durationMs) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    const msgStr = String(message || '');
    const waitMs = (typeof durationMs === 'number' && durationMs > 0)
        ? durationMs
        : ((msgStr.includes('❌') || msgStr.includes('⚠️')) ? 4000 : 2200);
    if (window.__toastTimer) clearTimeout(window.__toastTimer);
    toast.innerText = msgStr;
    toast.classList.add('show');
    window.__toastTimer = setTimeout(() => {
        toast.classList.remove('show');
    }, waitMs);
}
function openModalWithImage(title, imgSrc, opts) {
    const modal = document.getElementById('wifiModal');
    if (!modal) return;
    const options = opts || {};
    const titleEl = document.getElementById('modalTitle');
    const boxEl = document.getElementById('modalQrBox');
    const prevImgEl = boxEl ? boxEl.querySelector(':scope > img') : null;
    const shouldPeel = Boolean(options.peelFromPrev && prevImgEl && prevImgEl.src);

    const applyHeaderAndMeta = () => {
        if (titleEl) {
            titleEl.innerHTML = '';
            const nameDiv = document.createElement('div');
            nameDiv.className = 'modal-main-name';
            nameDiv.textContent = String(title || '');
            titleEl.appendChild(nameDiv);
            if (options.subtitle) {
                const subDiv = document.createElement('div');
                subDiv.className = 'modal-sub-pwd';
                subDiv.textContent = options.subtitle;
                titleEl.appendChild(subDiv);
            }
        }
        renderModalPosterMeta(options);
    };

    if (!boxEl) {
        applyHeaderAndMeta();
        showWifiModalAnimated(modal);
        return;
    }

    const rawStr = String(imgSrc || '').trim();
    const cleanSrc = (!rawStr.startsWith('data:image/') && typeof window.normalizeCloudImageUrl === 'function')
        ? window.normalizeCloudImageUrl(rawStr)
        : rawStr;

    if (!cleanSrc) {
        applyHeaderAndMeta();
        boxEl.innerHTML = '<div style="padding:40px; color:#999;">暂无二维码图片</div>';
        showWifiModalAnimated(modal);
        return;
    }

    const cache = window.__uploadedImagePreviewCache || {};
    const img = document.createElement('img');
    img.alt = String(title || '');
    img.setAttribute('data-origin-src', cleanSrc);
    img.onerror = function () { window.imgFallback(this); };
    img.src = cache[cleanSrc] || cleanSrc;

    if (shouldPeel) {
        // 零闪屏双向真实折纸：先在内存中解码新二维码，就绪后执行「从右下掀到左上」或「从左上拉回右下」
        let committed = false;
        const toSr = options.cardTheme === 'sr';
        const commitModalPeel = () => {
            if (committed) return;
            committed = true;
            applyHeaderAndMeta();
            if (window.OrigamiPeelEngine && typeof window.OrigamiPeelEngine.animateModalBox === 'function') {
                window.OrigamiPeelEngine.animateModalBox(boxEl, prevImgEl, img, toSr);
            } else {
                boxEl.innerHTML = '';
                boxEl.appendChild(img);
            }
        };
        if (typeof img.decode === 'function') {
            const fallbackTimer = setTimeout(commitModalPeel, 120);
            img.decode().then(() => {
                clearTimeout(fallbackTimer);
                commitModalPeel();
            }).catch(() => {
                clearTimeout(fallbackTimer);
                commitModalPeel();
            });
        } else {
            commitModalPeel();
        }
        showWifiModalAnimated(modal);
        return;
    }

    applyHeaderAndMeta();
    boxEl.innerHTML = '';
    boxEl.appendChild(img);
    showWifiModalAnimated(modal);
}
function closeWifiModal() {
    const m = document.getElementById('wifiModal');
    if (!m) return;
    m.classList.remove('is-open');
    setTimeout(() => {
        if (!m.classList.contains('is-open')) m.style.display = 'none';
    }, 200);
}
function openFeedbackModal() { const m = document.getElementById('feedbackModal'); if(m) m.style.display = 'flex'; }
function closeFeedbackModal() { const m = document.getElementById('feedbackModal'); if(m) m.style.display = 'none'; }
function waitForQRCode(callback) { if (window.QRCode) return callback(); setTimeout(() => waitForQRCode(callback), 50); }

function startOnlineHeartbeat() {
    const onlineEl = document.getElementById('onlineCount'); if(!onlineEl) return;
    const runHeartbeat = () => {
        const cfg = window.SiteConfig || {};
        const mode = cfg.cfgDataMode || 'real';
        if (mode === 'custom') { let fixed = parseInt(cfg.cfgOnlineFixed || '25', 10); onlineEl.innerText = fixed + Math.floor(Math.random() * 3); } 
        else { onlineEl.innerText = window.lastCalculatedRealOnline; }
    };
    runHeartbeat();
    if (window.__onlineHeartbeatTimer) clearInterval(window.__onlineHeartbeatTimer);
    window.__onlineHeartbeatTimer = setInterval(runHeartbeat, 6000);
}

function animateValue(obj, start, end, duration) {
    if (!obj) return; let startTimestamp = null; if (isNaN(start)) start = 0;
    const step = (timestamp) => {
        if (!startTimestamp) startTimestamp = timestamp; const progress = Math.min((timestamp - startTimestamp) / duration, 1);
        obj.innerHTML = Math.floor(progress * (end - start) + start);
        if (progress < 1) { window.requestAnimationFrame(step); } else { obj.innerHTML = end; }
    };
    window.requestAnimationFrame(step);
}

// ================== 5. 音乐引擎与快捷键 ==================
let musicFiles = [ "小瀬村晶 - Summer Ghost.mp3" ];
window.musicFiles = musicFiles;

/**
 * 从网易云音乐各种链接/外链代码/纯数字中提取歌曲 ID
 */
function extractNeteaseSongId(raw) {
    if (!raw) return '';
    const s = String(raw).trim();
    if (!s) return '';
    if (/^\d{5,15}$/.test(s)) return s;
    const m1 = /music\.163\.com\/(?:#\/|m\/)?song\?(?:[^#]*&)?id=(\d+)/i.exec(s);
    if (m1 && m1[1]) return m1[1];
    const m2 = /music\.163\.com\/song\/media\/outer\/url\?id=(\d+)/i.exec(s);
    if (m2 && m2[1]) return m2[1];
    const m3 = /music\.163\.com\/outchain\/player\?[^"']*?\bid=(\d+)/i.exec(s);
    if (m3 && m3[1]) return m3[1];
    return '';
}
window.extractNeteaseSongId = extractNeteaseSongId;

/**
 * 智能转换与校验音乐地址：
 * 1. 网易云音乐分享链接 / iframe 代码 / 纯数字 ID -> 自动转为 https://music.163.com/song/media/outer/url?id=xxx.mp3
 * 2. Google Drive 分享链接 -> 自动转为 https://drive.google.com/uc?export=download&id=FILE_ID
 * 3. 直链 mp3/m4a 或本地相对路径 / DataURL / local-audio:// -> 原样保留
 */
function normalizeMusicTrackUrl(raw) {
    if (!raw) return '';
    const s = String(raw).trim();
    if (!s) return '';

    const neteaseId = extractNeteaseSongId(s);
    if (neteaseId) {
        return `https://music.163.com/song/media/outer/url?id=${neteaseId}.mp3`;
    }

    const gd = /drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]{10,})/i.exec(s);
    if (gd && gd[1]) {
        return `https://drive.google.com/uc?export=download&id=${gd[1]}`;
    }

    return s;
}
window.normalizeMusicTrackUrl = normalizeMusicTrackUrl;

/**
 * 自动从音乐链接（如网易云音乐分享链接/外链）抓取封面图与歌曲信息
 */
const MUSIC_META_CACHE_KEY = 'mnMusicMetaCache_v1';
function getMusicMetaCacheMap() {
    try {
        const raw = localStorage.getItem(MUSIC_META_CACHE_KEY);
        return raw ? (JSON.parse(raw) || {}) : {};
    } catch (e) { return {}; }
}
function saveMusicMetaCacheItem(songId, meta) {
    if (!songId || !meta) return;
    try {
        const map = getMusicMetaCacheMap();
        map[songId] = meta;
        localStorage.setItem(MUSIC_META_CACHE_KEY, JSON.stringify(map));
    } catch (e) {}
}

window.fetchMusicLinkMeta = async function (rawUrl) {
    const songId = extractNeteaseSongId(rawUrl);
    if (!songId) return null;

    const cached = getMusicMetaCacheMap()[songId];
    if (cached && cached.cover) return cached;

    const endpoints = [
        `https://api.injahow.cn/meting/?type=song&id=${songId}`,
        `https://api.i-meto.com/meting/api?server=netease&type=song&id=${songId}`
    ];

    for (let i = 0; i < endpoints.length; i++) {
        try {
            const res = await fetch(endpoints[i]);
            if (!res.ok) continue;
            const data = await res.json();
            const item = Array.isArray(data) ? data[0] : data;
            if (item && (item.pic || item.cover || item.name || item.title)) {
                const rawPic = String(item.pic || item.cover || '').trim();
                const cover = rawPic ? rawPic.replace(/^http:\/\//i, 'https://') : '';
                const name = String(item.name || item.title || '').trim();
                const artist = String(item.artist || item.author || '').trim();
                const fullTitle = (artist && name && !name.includes(artist)) ? `${artist} - ${name}` : (name || artist);
                if (cover || fullTitle) {
                    const meta = { songId, title: fullTitle, name, artist, cover };
                    if (cover) saveMusicMetaCacheItem(songId, meta);
                    return meta;
                }
            }
        } catch (e) {}
    }

    // 备用：通过 allorigins 抓取网易云官方 song/detail 接口封面
    try {
        const detailUrl = `https://music.163.com/api/song/detail/?id=${songId}&ids=%5B${songId}%5D`;
        const proxyRes = await fetch(`https://api.allorigins.win/get?url=${encodeURIComponent(detailUrl)}`);
        if (proxyRes.ok) {
            const wrapper = await proxyRes.json();
            const parsed = JSON.parse(wrapper.contents || '{}');
            const song = parsed && Array.isArray(parsed.songs) && parsed.songs[0];
            if (song) {
                const rawPic = String((song.album && song.album.picUrl) || '').trim();
                const cover = rawPic ? rawPic.replace(/^http:\/\//i, 'https://') : '';
                const name = String(song.name || '').trim();
                const artist = Array.isArray(song.artists) ? song.artists.map(a => a.name).filter(Boolean).join(' / ') : '';
                const fullTitle = (artist && name) ? `${artist} - ${name}` : (name || artist);
                const meta = { songId, title: fullTitle, name, artist, cover };
                if (cover) saveMusicMetaCacheItem(songId, meta);
                return meta;
            }
        }
    } catch (e) {}

    return null;
};

/**
 * 本地浏览器 IndexedDB 音频缓存池：
 * 解决本机上传音频后立刻免跨域播放，以及 Google Drive 303 重定向 CORP 拦截问题
 */
const AUDIO_IDB_NAME = 'mnAudioCacheDB';
const AUDIO_IDB_STORE = 'audioBlobs';
const memoryAudioBlobUrls = {};

function openAudioIdb() {
    return new Promise((resolve, reject) => {
        if (typeof indexedDB === 'undefined') return reject(new Error('No IndexedDB'));
        const req = indexedDB.open(AUDIO_IDB_NAME, 1);
        req.onupgradeneeded = (e) => {
            const db = e.target.result;
            if (!db.objectStoreNames.contains(AUDIO_IDB_STORE)) {
                db.createObjectStore(AUDIO_IDB_STORE);
            }
        };
        req.onsuccess = (e) => resolve(e.target.result);
        req.onerror = (e) => reject(e.target.error);
    });
}

window.saveLocalAudioBlob = function (key, blob) {
    if (!key || !blob) return Promise.resolve();
    try {
        if (memoryAudioBlobUrls[key]) URL.revokeObjectURL(memoryAudioBlobUrls[key]);
        memoryAudioBlobUrls[key] = URL.createObjectURL(blob);
    } catch (e) {}
    return openAudioIdb().then(db => new Promise((resolve) => {
        const tx = db.transaction(AUDIO_IDB_STORE, 'readwrite');
        tx.objectStore(AUDIO_IDB_STORE).put(blob, String(key).trim());
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
    })).catch(() => false);
};

window.getLocalAudioBlobUrl = function (key) {
    const k = String(key || '').trim();
    if (!k) return Promise.resolve('');
    if (memoryAudioBlobUrls[k]) return Promise.resolve(memoryAudioBlobUrls[k]);
    return openAudioIdb().then(db => new Promise((resolve) => {
        const tx = db.transaction(AUDIO_IDB_STORE, 'readonly');
        const req = tx.objectStore(AUDIO_IDB_STORE).get(k);
        req.onsuccess = () => {
            if (req.result instanceof Blob) {
                const u = URL.createObjectURL(req.result);
                memoryAudioBlobUrls[k] = u;
                resolve(u);
            } else {
                resolve('');
            }
        };
        req.onerror = () => resolve('');
    })).catch(() => '');
};

// 播放列表：云端已返回配置时严格以云端歌单为准，未连接云端时才回退本地默认曲目
function getMusicTracks() {
    if (window.SiteContent && window.SiteContent.remote && window.SiteContent.data && Array.isArray(window.SiteContent.data.music)) {
        return typeof window.normalizeMusicTracks === 'function'
            ? window.normalizeMusicTracks(window.SiteContent.data.music)
            : window.SiteContent.data.music;
    }
    const remote = window.SiteContent && window.SiteContent.data && window.SiteContent.data.music;
    if (Array.isArray(remote) && remote.length) {
        return typeof window.normalizeMusicTracks === 'function' ? window.normalizeMusicTracks(remote) : remote;
    }
    return (musicFiles || []).map(n => ({
        name: String(n).replace(/\.[^/.]+$/, ''),
        sourceMode: 'link',
        url: 'music/' + n,
        linkUrl: 'music/' + n,
        uploadUrl: '',
        cover: ''
    }));
}
window.getMusicTracks = getMusicTracks;

function getEffectiveTrackRawUrl(track) {
    if (!track || typeof track !== 'object') return '';
    if (track.sourceMode === 'upload') {
        return String(track.uploadUrl || track.url || '').trim();
    }
    return String(track.linkUrl || track.url || '').trim();
}

let currentTrackIndex = 0; let audioEl = null; let isPlaying = false; let playMode = 'sequence';
let fallbackTryingUrl = '';
const pendingDriveAudioPromises = {};
let lastLoadedTrackSignature = '';

/**
 * 提取 Google Drive 文件 ID（支持 drive.google.com/uc?id=...、/file/d/...、lh3.googleusercontent.com/d/...）
 */
function extractDriveAudioId(url) {
    const s = String(url || '').trim();
    if (!s) return '';
    if (!/drive\.google\.com|googleusercontent\.com/i.test(s)) return '';
    const m = /[?&]id=([a-zA-Z0-9_-]{10,})/i.exec(s)
        || /\/file\/d\/([a-zA-Z0-9_-]{10,})/i.exec(s)
        || /googleusercontent\.com\/d\/([a-zA-Z0-9_-]{10,})/i.exec(s);
    return (m && m[1]) ? m[1] : '';
}

/**
 * 跨电脑云端音频加载器（带并发去重与 IndexedDB 持久化缓存）：
 * 当曲目是上传到 Google Drive 的音频时，自动通过后端 ?action=media&id=FILE_ID 拉取音频字节流并缓存为本地 Blob URL，
 * 彻底绕过 Chrome 303 CORP 跨域拦截，确保任何电脑打开都能直接播放后台上传的音乐。
 */
async function ensureCloudAudioBlobUrl(rawUrl, showLoadingToast) {
    const raw = String(rawUrl || '').trim();
    if (!raw) return '';
    const cleanUrl = normalizeMusicTrackUrl(raw);

    // 1. 优先命中本机内存或 IndexedDB 缓存
    const cached = await window.getLocalAudioBlobUrl(raw) || (cleanUrl !== raw ? await window.getLocalAudioBlobUrl(cleanUrl) : '');
    if (cached) return cached;

    // 2. 若是 Google Drive 云端音频文件，通过 Apps Script ?action=media&id=FILE_ID 拉取（并发复用同一个 Promise）
    const driveId = extractDriveAudioId(cleanUrl) || extractDriveAudioId(raw);
    const mediaBaseUrl = (typeof window.getCmsApiUrl === 'function' && window.getCmsApiUrl(''))
        ? window.getCmsApiUrl('')
        : (typeof REPORT_API_URL !== 'undefined' ? String(REPORT_API_URL).trim() : '');
    if (driveId && mediaBaseUrl) {
        if (!pendingDriveAudioPromises[driveId]) {
            if (showLoadingToast && typeof showToast === 'function') {
                showToast('⏳ 正在从云端同步音乐音频流...');
            }
            const mediaApi = `${mediaBaseUrl}?action=media&id=${encodeURIComponent(driveId)}`;
            pendingDriveAudioPromises[driveId] = fetch(mediaApi, { cache: 'no-store' })
                .then(r => (r.ok ? r.json() : null))
                .then(async (j) => {
                    if (j && j.ok && j.base64) {
                        const blob = base64ToBlob(j.base64, j.mimeType || 'audio/mpeg');
                        await window.saveLocalAudioBlob(raw, blob);
                        if (cleanUrl && cleanUrl !== raw) {
                            await window.saveLocalAudioBlob(cleanUrl, blob);
                        }
                        return await window.getLocalAudioBlobUrl(raw) || URL.createObjectURL(blob);
                    }
                    return '';
                })
                .catch(() => '')
                .finally(() => {
                    delete pendingDriveAudioPromises[driveId];
                });
        }
        return pendingDriveAudioPromises[driveId];
    }

    return '';
}
window.ensureCloudAudioBlobUrl = ensureCloudAudioBlobUrl;

/**
 * 在悬浮音乐控件上显示/清除非静默错误提示（如“⚠️ 该链接无法直接播放”）
 */
function setMusicWidgetError(msg) {
    const widget = document.getElementById('musicPlayerWidget') || document.querySelector('.music-player-widget');
    const tipEl = document.getElementById('musicErrorTip');
    if (tipEl) {
        tipEl.textContent = msg || '⚠️ 该链接无法直接播放';
        tipEl.style.display = 'block';
    }
    if (widget) {
        widget.classList.add('has-error');
    }
}
window.setMusicWidgetError = setMusicWidgetError;

function clearMusicWidgetError() {
    const widget = document.getElementById('musicPlayerWidget') || document.querySelector('.music-player-widget');
    const tipEl = document.getElementById('musicErrorTip');
    if (tipEl) {
        tipEl.style.display = 'none';
    }
    if (widget) {
        widget.classList.remove('has-error');
    }
}
window.clearMusicWidgetError = clearMusicWidgetError;

// 全局快捷键监听 (规避输入框)
document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (e.code === 'Space') { e.preventDefault(); toggleMusic(); } 
    else if (e.ctrlKey && e.code === 'ArrowRight') { e.preventDefault(); nextTrack(); } 
    else if (e.ctrlKey && e.code === 'ArrowLeft') { e.preventDefault(); prevTrack(); }
});

function initMusicPlayer() {
    audioEl = document.getElementById('bgAudio'); if(!audioEl) return;
    const widgetEl = document.getElementById('musicPlayerWidget');
    if (widgetEl && !widgetEl.dataset.touchBound) {
        widgetEl.dataset.touchBound = '1';
        widgetEl.addEventListener('click', (ev) => {
            if ((window.matchMedia && window.matchMedia('(hover: none)').matches) || window.innerWidth <= 768) {
                widgetEl.classList.add('is-touch-open');
                ev.stopPropagation();
            }
        });
        document.addEventListener('click', (ev) => {
            if (!widgetEl.classList.contains('is-touch-open')) return;
            if (ev.target instanceof Element && ev.target.closest('#musicPlayerWidget')) return;
            widgetEl.classList.remove('is-touch-open');
        });
    }
    audioEl.addEventListener('timeupdate', updateProgress);
    audioEl.addEventListener('ended', nextTrack); 
    audioEl.addEventListener('loadedmetadata', () => {
        clearMusicWidgetError();
        const totalEl = document.getElementById('totalTime');
        if (totalEl) totalEl.innerText = formatTime(audioEl.duration);
    });
    audioEl.addEventListener('playing', () => {
        clearMusicWidgetError();
    });
    audioEl.addEventListener('error', () => {
        if (!audioEl || !audioEl.getAttribute('src')) return;
        const tracks = getMusicTracks();
        const track = tracks[currentTrackIndex] || tracks[0];
        const rawUrl = getEffectiveTrackRawUrl(track);
        // 若正在播放或用户主动触发播放失败，尝试代理拉流或直接提示“该链接无法直接播放”
        if (isPlaying || audioEl.dataset.userTriggered === '1') {
            tryFallbackAudioAndPlay(rawUrl);
        }
    });
    loadTrack(currentTrackIndex); 
}

function buildTrackAvatarUrl(trackName) {
    const coverName = String(trackName || 'MN').split('-').pop().trim() || 'MN';
    return `https://ui-avatars.com/api/?name=${encodeURIComponent(coverName)}&background=random&color=fff&size=128&rounded=true&bold=true`;
}

function applyTrackCover(track, index) {
    const coverEl = document.getElementById('musicDisc');
    if (!coverEl || coverEl.tagName !== 'IMG') return;
    const avatarUrl = buildTrackAvatarUrl(track && track.name);
    coverEl.onerror = () => {
        coverEl.onerror = null;
        coverEl.src = avatarUrl;
    };

    const customCover = String((track && track.cover) || '').trim();
    if (customCover) {
        coverEl.src = customCover;
        return;
    }

    // 未手动上传封面时：优先尝试从音乐链接（如网易云音乐外链）自动抓取专辑封面
    coverEl.src = avatarUrl;
    const rawLink = String((track && (track.linkUrl || track.url)) || '').trim();
    if (extractNeteaseSongId(rawLink)) {
        window.fetchMusicLinkMeta(rawLink).then(meta => {
            if (!meta || !meta.cover) return;
            track.cover = meta.cover;
            if (currentTrackIndex === index && coverEl) {
                coverEl.src = meta.cover;
            }
        }).catch(() => {});
    }
}

function loadTrack(index, preserveIfSamePlaying) {
    if (!audioEl) audioEl = document.getElementById('bgAudio');
    if (!audioEl) return;
    const tracks = getMusicTracks();
    if (tracks.length === 0) {
        const titleEl = document.getElementById('musicTitle');
        if (titleEl) titleEl.innerText = '暂无曲目';
        audioEl.removeAttribute('src');
        lastLoadedTrackSignature = '';
        return;
    }
    if (index < 0 || index >= tracks.length) index = 0;
    currentTrackIndex = index;
    const track = tracks[index] || tracks[0];
    const rawUrl = getEffectiveTrackRawUrl(track);
    const normalizedUrl = normalizeMusicTrackUrl(rawUrl);
    const sig = `${index}|${track.name || ''}|${rawUrl}|${track.cover || ''}`;

    if (preserveIfSamePlaying && isPlaying && sig === lastLoadedTrackSignature && audioEl.getAttribute('src')) {
        return;
    }
    lastLoadedTrackSignature = sig;
    fallbackTryingUrl = '';
    clearMusicWidgetError();

    const isDriveAudio = Boolean(extractDriveAudioId(normalizedUrl) || extractDriveAudioId(rawUrl));
    const isLocalAudioKey = /^local-audio:\/\//i.test(normalizedUrl);
    const backupLinkUrl = (isLocalAudioKey && track.linkUrl && !/^local-audio:\/\//i.test(String(track.linkUrl).trim()))
        ? normalizeMusicTrackUrl(track.linkUrl)
        : '';

    // 优先检查本地 IndexedDB 是否已缓存该音频 Blob，若为 Google Drive 云端上传音频则在后台预拉取字节流
    ensureCloudAudioBlobUrl(rawUrl, false).then(blobUrl => {
        if (currentTrackIndex !== index) return;
        const targetSrc = blobUrl || (!isDriveAudio && !isLocalAudioKey ? normalizedUrl : backupLinkUrl);
        if (targetSrc) {
            if (audioEl.src !== targetSrc) audioEl.src = targetSrc;
        } else if (!isDriveAudio) {
            audioEl.removeAttribute('src');
        }
    });

    // 非 Google Drive 且非 local-audio:// 的常规直链可立即赋给 audioEl.src（Drive 音频走上方 Blob 流规避 303 CORP 报错）
    if (normalizedUrl && !isDriveAudio && !/^local-audio:\/\//i.test(normalizedUrl)) {
        audioEl.src = normalizedUrl;
    }

    const titleEl = document.getElementById('musicTitle');
    if (titleEl) titleEl.innerText = track.name || '未知曲目';
    applyTrackCover(track, index);

    const progEl = document.getElementById('musicProgress'); if(progEl) progEl.style.width = '0%';
    const curEl = document.getElementById('currentTime'); if(curEl) curEl.innerText = '0:00';
    const totalEl = document.getElementById('totalTime'); if(totalEl) totalEl.innerText = '0:00';
}

function base64ToBlob(b64, mimeType) {
    const binStr = atob(b64);
    const len = binStr.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = binStr.charCodeAt(i);
    return new Blob([bytes], { type: mimeType || 'audio/mpeg' });
}

/**
 * 当 Google Drive 直链或外部音频被浏览器 CORP/CORS 拦截时：
 * 1. 优先通过 ensureCloudAudioBlobUrl（含 IndexedDB 缓存 + ?action=media&id=FILE_ID 云端音频流）加载并播放
 * 2. 再尝试 CORS 代理拉取音频流转为本地 Blob URL 播放
 * 3. 若仍失败，绝不静默失败：在音乐控件上直接显示“⚠️ 该链接无法直接播放”并弹出 Toast 提示
 */
let fallbackInFlightPromise = null;
async function tryFallbackAudioAndPlay(rawUrl) {
    if (!audioEl || !rawUrl) {
        notifyMusicPlayFailed();
        return;
    }
    if (fallbackInFlightPromise) {
        return fallbackInFlightPromise;
    }
    const cleanUrl = normalizeMusicTrackUrl(rawUrl);
    if (fallbackTryingUrl === cleanUrl) {
        notifyMusicPlayFailed();
        return;
    }
    fallbackTryingUrl = cleanUrl;

    fallbackInFlightPromise = (async () => {
        try {
            const cloudOrLocalBlobUrl = await ensureCloudAudioBlobUrl(rawUrl, true);
            if (cloudOrLocalBlobUrl) {
                if (audioEl.src !== cloudOrLocalBlobUrl) {
                    audioEl.src = cloudOrLocalBlobUrl;
                }
                await audioEl.play();
                isPlaying = true;
                fallbackTryingUrl = '';
                clearMusicWidgetError();
                updateUIState();
                return;
            }
        } catch (e) {}

        // 尝试通过公共 CORS 代理拉取音频流（排除已知会跳 404 HTML 的受限地址与 Google Drive）
        if (/^https?:\/\//i.test(cleanUrl) && !extractDriveAudioId(cleanUrl)) {
            try {
                const proxyUrl = `https://api.allorigins.win/raw?url=${encodeURIComponent(cleanUrl)}`;
                const res = await fetch(proxyUrl);
                const ctype = (res.headers && res.headers.get('content-type')) || '';
                if (res.ok && !ctype.includes('text/html')) {
                    const blob = await res.blob();
                    if (blob && blob.size > 1024 && !String(blob.type).includes('text/html')) {
                        await window.saveLocalAudioBlob(rawUrl, blob);
                        const blobUrl = URL.createObjectURL(blob);
                        audioEl.src = blobUrl;
                        await audioEl.play();
                        isPlaying = true;
                        fallbackTryingUrl = '';
                        clearMusicWidgetError();
                        updateUIState();
                        return;
                    }
                }
            } catch (e) {}
        }

        notifyMusicPlayFailed();
    })().finally(() => {
        fallbackInFlightPromise = null;
    });

    return fallbackInFlightPromise;
}

function notifyMusicPlayFailed() {
    isPlaying = false;
    if (audioEl) audioEl.dataset.userTriggered = '0';
    updateUIState();
    setMusicWidgetError('⚠️ 该链接无法直接播放');
    if (typeof showToast === 'function') {
        showToast('⚠️ 该链接无法直接播放（受防盗链/VIP限制），请改填直链 mp3 或在后台上传音频文件');
    }
}

function toggleMusic() { if(!audioEl) return; if(isPlaying) pauseAudio(); else playAudio(); }
function playAudio() {
    if (!audioEl) audioEl = document.getElementById('bgAudio');
    if (!audioEl) return;
    const tracks = getMusicTracks();
    if (!tracks.length) {
        setMusicWidgetError('⚠️ 歌单为空');
        if (typeof showToast === 'function') showToast('⚠️ 当前歌单为空，请先在后台添加音乐');
        return;
    }
    const track = tracks[currentTrackIndex] || tracks[0];
    const rawUrl = getEffectiveTrackRawUrl(track);
    if (!rawUrl) {
        setMusicWidgetError('⚠️ 该链接无法直接播放');
        if (typeof showToast === 'function') showToast('⚠️ 当前曲目未设置音频地址或未上传文件');
        return;
    }
    const normalizedUrl = normalizeMusicTrackUrl(rawUrl);
    const isDriveAudio = Boolean(extractDriveAudioId(normalizedUrl) || extractDriveAudioId(rawUrl));
    const isLocalAudioKey = /^local-audio:\/\//i.test(normalizedUrl);
    const backupLinkUrl = (isLocalAudioKey && track.linkUrl && !/^local-audio:\/\//i.test(String(track.linkUrl).trim()))
        ? normalizeMusicTrackUrl(track.linkUrl)
        : '';

    audioEl.dataset.userTriggered = '1';
    ensureCloudAudioBlobUrl(rawUrl, isDriveAudio).then(blobUrl => {
        if (blobUrl) {
            if (audioEl.src !== blobUrl) audioEl.src = blobUrl;
        } else if (!audioEl.getAttribute('src') && normalizedUrl && !isDriveAudio && !isLocalAudioKey) {
            audioEl.src = normalizedUrl;
        } else if (!audioEl.getAttribute('src') && backupLinkUrl) {
            audioEl.src = backupLinkUrl;
        }
        if (!audioEl.getAttribute('src')) {
            tryFallbackAudioAndPlay(backupLinkUrl || rawUrl);
            return;
        }
        const p = audioEl.play();
        if (p && typeof p.then === 'function') {
            p.then(() => {
                isPlaying = true;
                clearMusicWidgetError();
                updateUIState();
            }).catch((err) => {
                if (err && err.name === 'NotAllowedError') {
                    isPlaying = false;
                    updateUIState();
                    if (typeof showToast === 'function') showToast('💡 请点击音乐图标开启播放');
                    return;
                }
                tryFallbackAudioAndPlay(backupLinkUrl || rawUrl);
            });
        }
    });
}
function pauseAudio() {
    if (!audioEl) return;
    audioEl.dataset.userTriggered = '0';
    audioEl.pause();
    isPlaying = false;
    updateUIState();
}

window.previewMusicTrackAt = function (index) {
    const tracks = getMusicTracks();
    if (!tracks[index]) return;
    currentTrackIndex = index;
    loadTrack(index);
    playAudio();
};
function updateUIState() {
    const disc = document.getElementById('musicDisc'); const playBtn = document.getElementById('playPauseBtn');
    if (isPlaying) { if(disc) disc.classList.add('playing'); if(playBtn) playBtn.innerText = '⏸'; } 
    else { if(disc) disc.classList.remove('playing'); if(playBtn) playBtn.innerText = '▶'; }
}
function togglePlayMode() {
    const btn = document.getElementById('playModeBtn');
    if (playMode === 'sequence') { playMode = 'shuffle'; if(btn) { btn.innerText = '🔀'; btn.title = '随机播放'; } showToast('🔀 随机播放'); } 
    else { playMode = 'sequence'; if(btn) { btn.innerText = '🔁'; btn.title = '顺序播放'; } showToast('🔁 顺序播放'); }
}
function nextTrack() {
    const total = getMusicTracks().length; if (total === 0) return;
    if (playMode === 'shuffle') { let nextIdx = currentTrackIndex; if(total > 1) { while(nextIdx === currentTrackIndex) nextIdx = Math.floor(Math.random() * total); } currentTrackIndex = nextIdx; } 
    else { currentTrackIndex = (currentTrackIndex + 1) % total; }
    loadTrack(currentTrackIndex); if (isPlaying) playAudio();
}
function prevTrack() {
    const total = getMusicTracks().length; if (total === 0) return;
    if (playMode === 'shuffle') { let nextIdx = currentTrackIndex; if(total > 1) { while(nextIdx === currentTrackIndex) nextIdx = Math.floor(Math.random() * total); } currentTrackIndex = nextIdx; } 
    else { currentTrackIndex = (currentTrackIndex - 1 + total) % total; }
    loadTrack(currentTrackIndex); if (isPlaying) playAudio();
}
function updateProgress() {
    if(!audioEl || isNaN(audioEl.duration)) return; const percent = (audioEl.currentTime / audioEl.duration) * 100;
    const progEl = document.getElementById('musicProgress'); if(progEl) progEl.style.width = `${percent}%`;
    const curEl = document.getElementById('currentTime'); if(curEl) curEl.innerText = formatTime(audioEl.currentTime);
}
function seekMusic(e) { if(!audioEl || isNaN(audioEl.duration)) return; const rect = e.currentTarget.getBoundingClientRect(); const percent = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)); audioEl.currentTime = percent * audioEl.duration; }
function formatTime(seconds) { if(isNaN(seconds)) return "0:00"; const min = Math.floor(seconds / 60); const sec = Math.floor(seconds % 60); return `${min}:${sec < 10 ? '0' : ''}${sec}`; }

function submitFeedback() {
    const name = document.getElementById('fbName').value.trim(); const contact = document.getElementById('fbContact').value.trim(); const content = document.getElementById('fbContent').value.trim();
    if(!name || !content) return showToast('⚠️ 请填写您的花名及具体的反馈内容！');
    const feedbackData = { dataType: 'FEEDBACK', site: SITE_ENV_TAG, time: window.getChinaTime(), user: name, contact: contact || '未留名', content: content };
    showToast('🚀 正在递交总线...');
    if(REPORT_API_URL) {
        fetch(REPORT_API_URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(feedbackData) }).then(() => { showToast('✅ 提交成功！'); closeFeedbackModal(); document.getElementById('fbContent').value = ''; }).catch(() => showToast('❌ 链路阻断'));
    }
}

// ================== 6. IP生成 / 报表清洗 / 联动与定位引擎 ==================

function silentTrackSingleGen(platform, rawIp) {
    try { const logData = { dataType: 'SINGLE_GEN', site: SITE_ENV_TAG, time: window.getChinaTime(), operatorIp: window.operatorIp, operatorGeo: window.operatorGeo, action: `⚡ 快捷生成 (${platform})`, rawContent: rawIp };
        if (REPORT_API_URL) fetch(REPORT_API_URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(logData) }).catch(()=>{});
    } catch(e) {}
}

function flashGeneratedQrSuccess(qrBoxEl, resultEl) {
    if (qrBoxEl) {
        qrBoxEl.classList.remove('is-pop-success');
        void qrBoxEl.offsetWidth;
        qrBoxEl.classList.add('is-pop-success');
    }
    const wrap = resultEl ? resultEl.closest('.result-box-wrap') : null;
    if (wrap) {
        wrap.classList.remove('is-flash-highlight');
        void wrap.offsetWidth;
        wrap.classList.add('is-flash-highlight');
    }
}

function quickGenerateEgern() {
    const prefix = document.getElementById('namePrefix').value.trim(); const code = document.getElementById('quickCode').value.trim(); const ipStr = document.getElementById('quickIp').value.trim();
    if(!prefix || !ipStr) return showToast('⚠️ 参数不完整'); 
    
    const parsed = parseProxyString(ipStr);
    if(!parsed) return showToast('❌ 节点源受损或格式错误');
    
    const name = code ? `${prefix}${code}` : prefix; 
    const jsonStr = JSON.stringify({ socks5: { server: parsed.ip, port: Number(parsed.port), username: parsed.user, password: parsed.pass, name } });
    const link = `https://egernapp.com/proxies/new?json=${encodeURIComponent(jsonStr)}`;
    const linkEl = document.getElementById('quickEgernLink');
    linkEl.innerText = link;
    waitForQRCode(() => { QRCode.toDataURL(link, { width: 240, margin: 2 }, (err, url) => {
        const box = document.getElementById('quickEgernQr');
        box.innerHTML = `<img src="${url}" alt="Egern 二维码" style="width:100%;height:100%;object-fit:contain;border-radius:6px;"><span class="qr-hover-cta" aria-hidden="true">🔍 点击放大扫码</span>`;
        box.onclick = () => openModalWithImage('Egern 二维码 (iPhone)', url, {
            badge: '📡 Egern (iOS) 扫码一键添加',
            subtitle: `节点名称：${name}`,
            copyText: link,
            copyLabel: '复制 Egern 链接',
            copyToast: '已复制 Egern 节点链接'
        });
        flashGeneratedQrSuccess(box, linkEl);
        showToast('✨ Egern 二维码已生成（点击二维码可全屏放大）');
    });});
    silentTrackSingleGen("Egern", parsed.standardUrl);
    
    const batchInput = document.getElementById('batchInput'); 
    if(batchInput && !batchInput.value.includes(parsed.standardUrl)) { 
        batchInput.value = batchInput.value ? batchInput.value + '\n' + parsed.standardUrl : parsed.standardUrl; 
    }
    
    const singleLink = document.getElementById('singleLink');
    if(singleLink) { singleLink.value = parsed.standardUrl; generateIPInfo(true); }
}

function quickGenerateV2ray() {
    const prefix = document.getElementById('namePrefix').value.trim(); const code = document.getElementById('quickCode').value.trim(); const ipStr = document.getElementById('quickIp').value.trim();
    if(!prefix || !ipStr) return showToast('⚠️ 参数不完整'); 
    
    const parsed = parseProxyString(ipStr);
    if(!parsed) return showToast('❌ 节点源受损或格式错误');
    
    const name = code ? `${prefix}${code}` : prefix;
    // SIP002 / v2rayN / v2rayNG / Shadowrocket 四端通用 URL-safe Base64 凭证格式：socks://BASE64(user:pass)@ip:port#remark
    const b64Auth = encodeUrlSafeBase64Utf8(`${parsed.user}:${parsed.pass}`);
    const link = `socks://${b64Auth}@${parsed.ip}:${parsed.port}#${encodeURIComponent(name)}`;
    const linkEl = document.getElementById('quickV2rayLink');
    linkEl.innerText = link;
    waitForQRCode(() => { QRCode.toDataURL(link, { width: 240, margin: 2 }, (err, url) => {
        const box = document.getElementById('quickV2rayQr');
        box.innerHTML = `<img src="${url}" alt="v2rayN丨Shadowrocket 二维码" style="width:100%;height:100%;object-fit:contain;border-radius:6px;"><span class="qr-hover-cta" aria-hidden="true">🔍 点击放大扫码</span>`;
        box.onclick = () => openModalWithImage('v2rayN丨Shadowrocket 二维码', url, {
            badge: '🚀 v2rayN丨Shadowrocket 通用扫码',
            cardTheme: 'sr',
            subtitle: `节点名称：${name}`,
            copyText: link,
            copyLabel: '复制通用节点链接',
            copyToast: '已复制 v2rayN丨Shadowrocket 链接'
        });
        flashGeneratedQrSuccess(box, linkEl);
        showToast('🚀 v2rayN丨Shadowrocket 二维码已生成');
    });});
    silentTrackSingleGen("v2rayN|Shadowrocket", parsed.standardUrl);
    
    const batchInput = document.getElementById('batchInput'); 
    if(batchInput && !batchInput.value.includes(parsed.standardUrl)) { 
        batchInput.value = batchInput.value ? batchInput.value + '\n' + parsed.standardUrl : parsed.standardUrl; 
    }

    const singleLink = document.getElementById('singleLink');
    if(singleLink) { singleLink.value = parsed.standardUrl; generateIPInfo(true); }
}

// 纯中文翻译与智能去重字典（结合浏览器原生 Intl.DisplayNames 覆盖全球国家/地区 + 美国全境 50 州 + 常见海外城市）
const zhRegionDisplayNames = (typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function')
    ? new Intl.DisplayNames(['zh-CN'], { type: 'region' })
    : null;

const geoTranslationDict = {
    'United States': '美国', 'United States of America': '美国', 'USA': '美国',
    'Taiwan': '台湾', 'China': '中国', 'Hong Kong': '香港', 'Macao': '澳门', 'Macau': '澳门',
    'Japan': '日本', 'Singapore': '新加坡', 'United Kingdom': '英国', 'UK': '英国',
    'South Korea': '韩国', 'Republic of Korea': '韩国', 'Korea': '韩国',
    'Germany': '德国', 'Australia': '澳大利亚', 'Canada': '加拿大', 'France': '法国',
    'Malaysia': '马来西亚', 'Thailand': '泰国', 'Vietnam': '越南', 'Indonesia': '印度尼西亚',
    'Philippines': '菲律宾', 'India': '印度', 'Russia': '俄罗斯', 'Brazil': '巴西',
    'Mexico': '墨西哥', 'Netherlands': '荷兰', 'Italy': '意大利', 'Spain': '西班牙',
    'Switzerland': '瑞士', 'Sweden': '瑞典', 'Turkey': '土耳其', 'United Arab Emirates': '阿联酋',
    // 美国 50 州 + 华盛顿特区
    'Alabama': '亚拉巴马州', 'Alaska': '阿拉斯加州', 'Arizona': '亚利桑那州', 'Arkansas': '阿肯色州',
    'California': '加利福尼亚州', 'Colorado': '科罗拉多州', 'Connecticut': '康涅狄格州', 'Delaware': '特拉华州',
    'District of Columbia': '华盛顿特区', 'Florida': '佛罗里达州', 'Georgia': '佐治亚州', 'Hawaii': '夏威夷州',
    'Idaho': '爱达荷州', 'Illinois': '伊利诺伊州', 'Indiana': '印第安纳州', 'Iowa': '艾奥瓦州',
    'Kansas': '堪萨斯州', 'Kentucky': '肯塔基州', 'Louisiana': '路易斯安那州', 'Maine': '缅因州',
    'Maryland': '马里兰州', 'Massachusetts': '马萨诸塞州', 'Michigan': '密歇根州', 'Minnesota': '明尼苏达州',
    'Mississippi': '密西西比州', 'Missouri': '密苏里州', 'Montana': '蒙大拿州', 'Nebraska': '内布拉斯加州',
    'Nevada': '内华达州', 'New Hampshire': '新罕布什尔州', 'New Jersey': '新泽西州', 'New Mexico': '新墨西哥州',
    'New York': '纽约州', 'North Carolina': '北卡罗来纳州', 'North Dakota': '北达科他州', 'Ohio': '俄亥俄州',
    'Oklahoma': '俄克拉荷马州', 'Oregon': '俄勒冈州', 'Pennsylvania': '宾夕法尼亚州', 'Rhode Island': '罗得岛州',
    'South Carolina': '南卡罗来纳州', 'South Dakota': '南达科他州', 'Tennessee': '田纳西州', 'Texas': '德克萨斯州',
    'Utah': '犹他州', 'Vermont': '佛蒙特州', 'Virginia': '弗吉尼亚州', 'Washington': '华盛顿州',
    'West Virginia': '西弗吉尼亚州', 'Wisconsin': '威斯康星州', 'Wyoming': '怀俄明州',
    // 海外常见州/省/都府县与核心节点城市
    'England': '英格兰', 'Scotland': '苏格兰', 'Ontario': '安大略省', 'British Columbia': '不列颠哥伦比亚省',
    'Quebec': '魁北克省', 'New South Wales': '新南威尔士州', 'Victoria': '维多利亚州', 'Hesse': '黑森州',
    'Tokyo': '东京', 'Osaka': '大阪', 'Seoul': '首尔', 'Busan': '釜山', 'Taipei': '台北', 'Taipei City': '台北市',
    'New Taipei': '新北市', 'Taichung': '台中', 'Kaohsiung': '高雄', 'Kuala Lumpur': '吉隆坡', 'Bangkok': '曼谷',
    'Ho Chi Minh City': '胡志明市', 'Hanoi': '河内', 'Jakarta': '雅加达', 'Manila': '马尼拉',
    'Los Angeles': '洛杉矶', 'San Jose': '圣何塞', 'San Francisco': '旧金山', 'Seattle': '西雅图',
    'Dallas': '达拉斯', 'Chicago': '芝加哥', 'Miami': '迈阿密', 'New York City': '纽约市',
    'Ashburn': '阿什本', 'Phoenix': '菲尼克斯', 'Atlanta': '亚特兰大', 'Denver': '丹佛',
    'Boston': '波士顿', 'Portland': '波特兰', 'Las Vegas': '拉斯维加斯', 'Buffalo': '布法罗',
    'London': '伦敦', 'Frankfurt': '法兰克福', 'Frankfurt am Main': '法兰克福', 'Amsterdam': '阿姆斯特丹',
    'Paris': '巴黎', 'Sydney': '悉尼', 'Melbourne': '墨尔本', 'Toronto': '多伦多', 'Vancouver': '温哥华'
};

function translateGeoTerm(term, isoCountryCode) {
    const raw = String(term || '').trim();
    if (isoCountryCode && /^[A-Z]{2}$/i.test(isoCountryCode)) {
        const code = isoCountryCode.toUpperCase();
        if (code === 'TW') return '台湾';
        if (code === 'HK') return '香港';
        if (code === 'MO') return '澳门';
        if (zhRegionDisplayNames) {
            try {
                const zhName = zhRegionDisplayNames.of(code);
                if (zhName && zhName !== code) return zhName.replace(/^中国/, '') || zhName;
            } catch (e) {}
        }
    }
    if (!raw) return '';
    return geoTranslationDict[raw] || raw;
}

const geoDetailMemoryCache = new Map();

async function fetchJsonWithTimeout(url, timeoutMs) {
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs || 4500) : null;
    try {
        const res = await fetch(url, ctrl ? { signal: ctrl.signal } : undefined);
        if (!res.ok) return null;
        return await res.json();
    } catch (e) {
        return null;
    } finally {
        if (timer) clearTimeout(timer);
    }
}

async function fetchGeoDetail(ip) {
    const cleanIp = String(ip || '').trim();
    if (!cleanIp) {
        return { success: false, country: '', region: '', city: '', lat: '', lon: '', timezone: '', org: '' };
    }
    if (geoDetailMemoryCache.has(cleanIp)) {
        return geoDetailMemoryCache.get(cleanIp);
    }

    const processGeo = (country, countryCode, region, city, lat, lon, timezone, org) => {
        let c = translateGeoTerm(country, countryCode);
        let r = translateGeoTerm(region);
        let ct = translateGeoTerm(city);

        if (c && r && (c === r || c.includes(r) || r.includes(c))) { r = ''; }

        return {
            success: true,
            country: c,
            region: r,
            city: ct || '—',
            lat: lat || '—',
            lon: lon || '—',
            timezone: timezone || '—',
            org: org || '—'
        };
    };

    // 主通道：GeoJS HTTPS 接口（原生 Access-Control-Allow-Origin: *，零 CORS 报错，含完整省州/城市/经纬度/时区/ASN）
    const d1 = await fetchJsonWithTimeout(`https://get.geojs.io/v1/ip/geo/${encodeURIComponent(cleanIp)}.json`, 4500);
    if (d1 && (d1.country || d1.country_code)) {
        const orgText = d1.organization_name
            ? (d1.asn ? `${d1.organization_name} (AS${d1.asn})` : d1.organization_name)
            : (d1.organization || '');
        const out = processGeo(d1.country, d1.country_code, d1.region, d1.city, d1.latitude, d1.longitude, d1.timezone, orgText);
        geoDetailMemoryCache.set(cleanIp, out);
        return out;
    }

    // 备用通道：Country.is HTTPS 接口（原生 Access-Control-Allow-Origin: *）
    const d2 = await fetchJsonWithTimeout(`https://api.country.is/${encodeURIComponent(cleanIp)}`, 4000);
    if (d2 && d2.country) {
        const out = processGeo('', d2.country, '', '', '', '', '', '');
        geoDetailMemoryCache.set(cleanIp, out);
        return out;
    }

    return { success: false, country: '', region: '', city: '', lat: '', lon: '', timezone: '', org: '' };
}

let excelDataArray = []; let excelDataStr = "";
let latestBatchGenSeq = 0;

function escapeHtmlSafe(str) {
    return String(str === undefined || str === null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

async function batchGenerate() {
    const phoneInput = document.getElementById('batchPhoneInput').value.trim(); 
    const nameInput = document.getElementById('batchNameInput').value.trim(); 
    const batchInputEl = document.getElementById('batchInput');
    const rawText = batchInputEl ? batchInputEl.value.trim() : '';
    const lines = rawText.split(/\r?\n/).map(s => s.trim()).filter(Boolean); 
    const tbody = document.querySelector('#batchTable tbody');
    
    if (lines.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:40px">资产缓冲池为空，请先在上方输入框粘贴节点数据</td></tr>';
        if (batchInputEl) batchInputEl.focus();
        showToast('⚠️ 请先粘贴需要清洗测绘的节点数据');
        return;
    }
    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:40px">中枢引擎同步并发清洗并校对物理位置中...</td></tr>';
    
    let rowsData = [];
    let ignoredCount = 0;
    lines.forEach((line) => { 
        let parsed = parseProxyString(line);
        if (parsed) rowsData.push(parsed);
        else ignoredCount++;
    });
    
    if (rowsData.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:40px; color:#FF2D55;">灌入失败：未识别到有效节点（支持 IP:端口:账号:密码 或 socks:// 链接）</td></tr>';
        showToast('❌ 未识别到有效节点，请检查格式（如 IP:端口:账号:密码）');
        return;
    }

    const batchSeq = ++latestBatchGenSeq;
    
    try { 
        const usageLog = { dataType: 'PROXY_USAGE', site: SITE_ENV_TAG, time: window.getChinaTime(), operatorIp: window.operatorIp, operatorGeo: window.operatorGeo, action: `📋 报表清洗 (${rowsData.length}条)`, rawContent: `使用人: ${nameInput || '未填'}, 编号: ${phoneInput || '未填'} \n${rawText}` };
        if (REPORT_API_URL) fetch(REPORT_API_URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(usageLog) }).catch(()=>{});
    } catch(e) {}

    tbody.innerHTML = ''; excelDataArray = new Array(rowsData.length).fill("");
    const safePhone = escapeHtmlSafe(phoneInput);
    const safeName = escapeHtmlSafe(nameInput);
    
    for (let i = 0; i < rowsData.length; i++) {
        let row = rowsData[i]; const tr = document.createElement('tr');
        tr.innerHTML = `<td>${safePhone}</td><td>${safeName}</td><td style="font-family:Consolas; font-weight:bold; color:#007AFF;">${escapeHtmlSafe(row.ip)}</td><td id="country_${i}"><span class="detecting-text">代理位置检测中...<span class="search-icon">🔎</span></span></td><td id="region_${i}"></td>`;
        tbody.appendChild(tr); 
        excelDataArray[i] = `${phoneInput}\t${nameInput}\t${row.ip}\t\t\n`;
    }
    excelDataStr = excelDataArray.join("");
    if (ignoredCount > 0) {
        showToast(`✅ 已清洗 ${rowsData.length} 条有效节点（忽略 ${ignoredCount} 条无效文本），正在测绘归属地...`);
    } else {
        showToast(`✅ 已清洗 ${rowsData.length} 条节点，地理位置后台并发测绘中...`);
    }

    (async () => {
        for (let i = 0; i < rowsData.length; i++) {
            if (batchSeq !== latestBatchGenSeq) return;
            let row = rowsData[i]; 
            let geo = await fetchGeoDetail(row.ip);
            if (batchSeq !== latestBatchGenSeq) return;
            const countryTd = document.getElementById(`country_${i}`);
            const regionTd = document.getElementById(`region_${i}`);
            
            if (countryTd && regionTd) { 
                if (geo.success) { 
                    countryTd.innerHTML = `<span style="color:#34C759; font-weight:bold;">${escapeHtmlSafe(geo.country)}</span>`; 
                    regionTd.innerHTML = `<span style="color:#34C759; font-weight:bold;">${escapeHtmlSafe(geo.region)}</span>`; 
                } else { 
                    countryTd.innerHTML = `<span style="color:var(--text-muted);">未检出</span>`;
                    regionTd.innerHTML = ``; 
                } 
            }
            excelDataArray[i] = `${phoneInput}\t${nameInput}\t${row.ip}\t${geo.country}\t${geo.region}\n`;
            excelDataStr = excelDataArray.join(""); 
            if (i < rowsData.length - 1) {
                await new Promise(resolve => setTimeout(resolve, 180));
            }
        }
    })();
}

function copyForExcel() { if (!excelDataStr) return showToast('⚠️ 缓冲池为空，请先点击「⚡ 生成并并发测绘」！'); window.copyRawTextWithToast(excelDataStr, '✅ 已提取 5 列对齐数据，可直接粘贴至飞书/Excel'); }

// ================== 7. 独立逆向链路提取 ==================
let latestProxyTestSeq = 0;

function generateIPInfo(isAutoSync) {
    const singleLinkEl = document.getElementById('singleLink');
    const link = singleLinkEl ? singleLinkEl.value.trim() : '';
    if (!link) {
        if (!isAutoSync) {
            if (singleLinkEl) singleLinkEl.focus();
            showToast('⚠️ 请先粘贴需要还原的 Egern / Socks 链接或异常 IP 文本');
        }
        return;
    }
    let proxyInfo = null;
    
    if (link.includes('egernapp.com') && link.includes('json=')) {
        try {
            const rawJsonParam = link.split('json=')[1].split('&')[0];
            const data = JSON.parse(decodeURIComponent(rawJsonParam)); let s = data.socks5 || data.hysteria2;
            if(s) proxyInfo = { ip: s.server, port: s.port, user: s.username||'', pass: s.password||s.auth||'', standardUrl: `${s.server}:${s.port}:${s.username||''}:${s.password||s.auth||''}` };
        } catch(e) {}
    } else {
        proxyInfo = parseProxyString(link);
    }
    
    if (proxyInfo && proxyInfo.ip) {
        document.getElementById('singleIpResult').innerText = proxyInfo.standardUrl;
        
        waitForQRCode(() => { QRCode.toDataURL(proxyInfo.standardUrl, { width: 220, margin: 2 }, (err, url) => {
            const box = document.getElementById('singleQr');
            box.innerHTML = `<img src="${url}" alt="反查链路明文二维码" style="width:100%;height:100%;object-fit:contain;border-radius:6px;"><span class="qr-hover-cta" aria-hidden="true">🔍 点击放大扫码</span>`;
            box.onclick = () => openModalWithImage('反查链路明文镜像', url, {
                badge: '🔍 逆向提取明文二维码',
                copyText: proxyInfo.standardUrl,
                copyLabel: '复制明文结果',
                copyToast: '已复制明文节点信息'
            });
        });});
        
        runAdvancedProxyTest(proxyInfo.ip, proxyInfo.standardUrl);
        if (!isAutoSync) showToast('✅ 链路还原成功，正在校对 IP 物理归属地...');
    } else {
        showToast('❌ 逆向解析失败，无法识别该链接或节点格式');
    }
}

function copyIPInfo() { copyToClipboard('singleIpResult'); }

function clearSingleInfo() {
    latestProxyTestSeq++;
    const singleLink = document.getElementById('singleLink');
    if(singleLink) singleLink.value = '';
    
    const singleIpResult = document.getElementById('singleIpResult');
    if(singleIpResult) singleIpResult.innerText = '等待逆向解析...';
    
    const singleQr = document.getElementById('singleQr');
    if(singleQr) {
        singleQr.innerHTML = '<div class="qr-placeholder">解析成功后镜像显示</div>';
        singleQr.onclick = null;
    }
    
    const proxyTestResult = document.getElementById('proxyTestResult');
    if(proxyTestResult) {
        proxyTestResult.style.display = 'none';
        proxyTestResult.innerHTML = '';
    }
    showToast('✅ 链路信息已清空');
}

async function runAdvancedProxyTest(ip, fullUrl) {
    const reqSeq = ++latestProxyTestSeq;
    const resultBox = document.getElementById('proxyTestResult');
    if (!resultBox) return;
    resultBox.style.display = 'block';
    resultBox.innerHTML = `<div style="text-align:center; padding: 25px;"><span class="detecting-text">IP 物理位置测绘中...<span class="search-icon" style="font-size:18px;">🔎</span></span></div>`;
    
    const geo = await fetchGeoDetail(ip);
    // 若期间发起了更新的检测或点击了清空，丢弃过期的异步响应，防止竞态覆盖
    if (reqSeq !== latestProxyTestSeq) return;
    let testStatus = '';
    
    if (geo.success) {
        testStatus = '定位解析成功';
        resultBox.innerHTML = `
            <div class="test-result-header">
                <span class="test-btn-outline">📍 IP 物理测绘结果</span>
                <button type="button" class="copy-btn-small" onclick="copyToClipboard('singleIpResult')" title="复制提取出的明文结果">📋 复制明文</button>
            </div>
            <div class="test-success-text">
                <span class="label-grey">目标 IP：</span> <strong style="font-size:15px; color:#34C759;">${escapeHtmlSafe(ip)}</strong><br>
                <span class="label-grey">国家/地区：</span> ${escapeHtmlSafe(geo.country || '—')}<br>
                <span class="label-grey">州 / 省：</span> ${escapeHtmlSafe(geo.region || '—')}<br>
                <span class="label-grey">城市：</span> ${escapeHtmlSafe(geo.city || '—')}<br>
                <span class="label-grey">经度 / 纬度：</span> ${escapeHtmlSafe(geo.lon)} / ${escapeHtmlSafe(geo.lat)}<br>
                <span class="label-grey">时区：</span> ${escapeHtmlSafe(geo.timezone || '—')}<br>
                <span class="label-grey">网络运营商：</span> ${escapeHtmlSafe(geo.org || '—')}<br>
            </div>
        `;
    } else {
        testStatus = '解析失败';
        resultBox.innerHTML = `
            <div class="test-result-header">
                <span class="test-btn-outline">📍 IP 物理测绘结果</span>
                <button type="button" class="copy-btn-small" onclick="copyToClipboard('singleIpResult')" title="复制提取出的明文结果">📋 复制明文</button>
            </div>
            <div class="test-fail-text">
                ⚠️ 暂未查询到该 IP 的公开地理归属信息（明文链路已正常提取，不影响客户端扫码连接）。
            </div>
        `;
    }
    
    try { 
        const logData = { dataType: 'PROXY_TEST', site: SITE_ENV_TAG, time: window.getChinaTime(), operatorIp: window.operatorIp, operatorGeo: window.operatorGeo, action: `🔍 物理定位 (${testStatus})`, rawContent: `目标IP: ${ip} | 节点: ${fullUrl} | 状态: ${testStatus}` };
        if (REPORT_API_URL) fetch(REPORT_API_URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(logData) }).catch(()=>{});
    } catch(e) {}
}

// ================== 8. 审计大屏 (修复控制台未及时挂载问题) ==================
let clickCount = 0; let logoTimer = null;
function triggerAdminCount() {
    clickCount++; clearTimeout(logoTimer); logoTimer = setTimeout(() => { clickCount = 0; }, 2000);
    if (clickCount >= 5) { 
        clickCount = 0; 
        const adminKey = prompt("🔒 [Admin Access] 请输入指令密钥:");
        if (adminKey === "Qq112233") {
            localStorage.setItem('mnAdminToken', adminKey);
            document.getElementById('adminTabBtn').style.display = "block"; 
            if (typeof window.syncTabGlider === 'function') window.syncTabGlider();
            showToast("🔓 系统已挂载，开启上帝视角"); 
            injectAdminControls(); 
            refreshAdminLogs(); 
        } else { showToast("❌ 密码错误"); } 
    }
}

window.toggleAdminPersist = function(checkbox) { localStorage.setItem('keepAdminOpen', checkbox.checked ? 'true' : 'false'); showToast(checkbox.checked ? "📌 大屏已锁定，刷新不再消失" : "🔓 已解除锁定，刷新将隐藏"); };

window.__adminControlCollapsed = true;

window.toggleAdminBlock = function(blockId) {
    const el = document.getElementById(blockId);
    if (!el) return;
    const nextCollapsed = !el.classList.contains('is-collapsed');
    el.classList.toggle('is-collapsed', nextCollapsed);
    if (blockId === 'adminControlBox') {
        window.__adminControlCollapsed = nextCollapsed;
    }
    const btn = el.querySelector(':scope > .cms-sec-head .cms-collapse-btn') || el.querySelector('.cms-collapse-btn');
    if (btn) {
        btn.setAttribute('aria-expanded', nextCollapsed ? 'false' : 'true');
        btn.innerHTML = nextCollapsed ? '展开 ▾' : '折叠 ▴';
    }
    if (!nextCollapsed) {
        if (blockId === 'adminChartSection' && typeof myTrafficChart !== 'undefined' && myTrafficChart) {
            setTimeout(() => { try { myTrafficChart.resize(); } catch (e) {} }, 60);
        }
        if (blockId === 'adminInboxSection' && typeof window.refreshAdminInbox === 'function') {
            window.refreshAdminInbox(true);
        }
    }
};

function injectAdminControls() {
    const container = document.getElementById('adminControlContainer'); 
    if (!container) return; // 移除之前的 return 拦截，确保无论何时调用都能强制挂载最新 HTML

    const cfg = window.SiteConfig || {};
    const mode = cfg.cfgDataMode || 'real'; 
    const totalMode = cfg.cfgTotalMode || 'offset'; 
    const offset = cfg.cfgTotalOffset || '0'; 
    const totalFixed = cfg.cfgTotalFixed || '0'; 
    const onlineFixed = cfg.cfgOnlineFixed || '1'; 
    const isLocked = localStorage.getItem('keepAdminOpen') === 'true' ? 'checked' : '';
    
    const showSoftRouter = String(cfg.cfgShowSoftRouter || 'false') === 'true' ? 'checked' : '';
    
    const curSiteContent = (window.SiteContent && window.SiteContent.data) ? window.SiteContent.data : null;
    const wifiCardsList = (curSiteContent && Array.isArray(curSiteContent.baseWifiCards))
        ? curSiteContent.baseWifiCards
        : (Array.isArray(baseWifiCards) ? baseWifiCards : []);

    let wifiCheckboxesHtml = wifiCardsList.map(c => {
        const isVis = typeof window.isCardVisible === 'function' ? window.isCardVisible(c) : (c && c.visible !== false);
        return `
        <label class="admin-radio-label" style="font-size:12px;">
            <input type="checkbox" name="cfgWifiCardItem" value="${c.id}" ${isVis ? 'checked' : ''}> ${c.name}
        </label>
        `;
    }).join('');

    const isCtrlCollapsed = window.__adminControlCollapsed !== false;
    const wifiBlockCfg = (curSiteContent && curSiteContent.sectionBlocks && curSiteContent.sectionBlocks.wifi) || { helpEnabled: true, helpType: 'image' };
    const showWifiHelpBtn = (wifiBlockCfg.helpEnabled !== false && (wifiBlockCfg.helpType === 'image' || wifiBlockCfg.helpType === 'text')) ? 'checked' : '';

    container.innerHTML = `
        <div id="adminControlBox" class="cms-card cms-section ${isCtrlCollapsed ? 'is-collapsed' : ''}" style="border-color:rgba(230,162,60,0.55); background:rgba(230,162,60,0.05);">
            <div class="cms-sec-head" onclick="toggleAdminBlock('adminControlBox')">
                <div class="cms-sec-title-wrap">
                    <h4 style="color:#e6a23c;">🎛️ 数据看板与前台展示策略控制台</h4>
                    <label onclick="event.stopPropagation()" style="font-size:12.5px; font-weight:normal; color:var(--text-color); cursor:pointer; display:inline-flex; align-items:center; gap:5px; background:var(--glass-bg); padding:3px 10px; border-radius:6px; border:1px solid var(--glass-border);"><input type="checkbox" ${isLocked} onchange="toggleAdminPersist(this)"> 📌 锁定大屏</label>
                </div>
                <button type="button" class="cms-collapse-btn" aria-expanded="${isCtrlCollapsed ? 'false' : 'true'}" onclick="event.stopPropagation(); toggleAdminBlock('adminControlBox')">${isCtrlCollapsed ? '展开 ▾' : '折叠 ▴'}</button>
            </div>
            <div class="cms-sec-body">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:15px; flex-wrap:wrap; gap:10px;">
                    <span style="font-size:13px; color:var(--text-muted);">选择前台顶栏「当前在线」与「累计服务」的展示模式：</span>
                    <div class="admin-switch-group" style="margin:0;"><label class="admin-radio-label"><input type="radio" name="cfgDataMode" value="real" ${mode === 'real' ? 'checked' : ''} onchange="toggleAdminInputs()"> 🟢 实时真实数据</label><label class="admin-radio-label"><input type="radio" name="cfgDataMode" value="custom" ${mode === 'custom' ? 'checked' : ''} onchange="toggleAdminInputs()"> 🛠️ 自定义修正数据</label></div>
                </div>

                <!-- 前台网络模块显示管理区域 -->
                <div style="margin-bottom:15px; padding:15px; background:var(--glass-card); border-radius:10px; border: 1px dashed var(--glass-border);">
                    <h5 style="margin-bottom:12px; color:var(--text-color); font-size:13.5px;">📶 前台【代理 & WiFi】页面模块开关 (云端全员同步)</h5>
                    <div style="display:flex; gap:25px; flex-wrap:wrap; align-items:center;">
                        <label class="admin-radio-label" style="font-weight:bold; color:#007AFF;">
                            <input type="checkbox" id="cfgShowSoftRouterInput" ${showSoftRouter}> 开启【软路由分流通道】展示 (未勾选则完全折叠隐藏)
                        </label>
                        <div style="display:inline-flex; align-items:center; gap:8px; flex-wrap:wrap; padding:4px 10px; border-radius:8px; background:rgba(0,122,255,0.08); border:1px solid rgba(0,122,255,0.25);">
                            <label class="admin-radio-label" style="font-weight:bold; color:#007AFF; margin:0;">
                                <input type="checkbox" id="cfgShowWifiHelpBtnInput" ${showWifiHelpBtn} onchange="if(typeof cmsToggleSectionHelp==='function') cmsToggleSectionHelp('wifi', this.checked)"> ❓ 显示【📶 代理 &amp; WiFi】右上角问号 (?) 按钮
                            </label>
                            <button type="button" class="btn-ghost" style="padding:3px 10px; font-size:12px;" onclick="if(typeof cmsJumpToSection==='function') cmsJumpToSection(8)">⚙️ 编辑问号点击弹出内容 / 管理全部问号</button>
                        </div>
                        <div style="display:flex; align-items:center; gap:12px; flex-wrap:wrap;">
                            <span style="font-size:13px; font-weight:bold; color:var(--text-muted);">基础网络卡片展示 (勾选即显示，自动向左对齐补位)：</span>
                            ${wifiCheckboxesHtml}
                        </div>
                    </div>
                </div>

                <div id="customDataInputs" style="display:${mode === 'custom' ? 'flex' : 'none'}; gap:20px; flex-wrap:wrap; margin-bottom:15px; padding:15px; background:var(--glass-card); border-radius:10px; border: 1px dashed var(--glass-border);">
                    <div style="flex:1; min-width:200px; padding-right:15px; border-right:1px dashed var(--glass-border);"><h5 style="margin-bottom:10px; color:var(--text-color);">👥 当前在线人数控制</h5><div class="form-group" style="margin-bottom:0;"><label>固定基准数值 (会自动波动)：</label><input type="number" id="cfgOnlineFixed" value="${onlineFixed}"></div></div>
                    <div style="flex:1; min-width:200px;"><h5 style="margin-bottom:10px; color:var(--text-color);">🚀 累计服务人数控制</h5><div style="display:flex; gap:10px;"><div class="form-group" style="flex:1; margin-bottom:0;"><label>模式：</label><select id="cfgTotalMode" onchange="document.getElementById('cfgTotalFixedWrap').style.display = this.value === 'fixed' ? 'block' : 'none'; document.getElementById('cfgTotalOffsetWrap').style.display = this.value === 'offset' ? 'block' : 'none';" style="width:100%; padding:12px 14px; border-radius:10px; border:1px solid var(--glass-border); background:transparent; color:var(--text-color);"><option value="offset" ${totalMode === 'offset' ? 'selected' : ''}>真实台账数 + 加成</option><option value="fixed" ${totalMode === 'fixed' ? 'selected' : ''}>锁定为固定</option></select></div><div class="form-group" id="cfgTotalOffsetWrap" style="flex:1; margin-bottom:0; display:${totalMode === 'offset' ? 'block' : 'none'};"><label>加成数值：</label><input type="number" id="cfgTotalOffset" value="${offset}"></div><div class="form-group" id="cfgTotalFixedWrap" style="flex:1; margin-bottom:0; display:${totalMode === 'fixed' ? 'block' : 'none'};"><label>固定数值：</label><input type="number" id="cfgTotalFixed" value="${totalFixed}"></div></div></div>
                </div>
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-top:15px; padding-top:15px; border-top:1px dashed var(--glass-border);"><button class="btn-primary" onclick="saveAdminConfig()">🚀 保存并全局下发配置</button><div style="font-size:12px; color:var(--text-muted); font-weight:600;">📊 物理真实数据 —— 总条数: <span id="realTotalRow" style="color:#007AFF;">--</span> | 活跃终端: <span id="realOnlineIp" style="color:#34C759;">--</span> 个</div></div>
            </div>
        </div>`;

    // 挂载「站点内容管理台」（admin-cms.js）
    if (typeof renderCmsPanel === 'function') renderCmsPanel();
}

window.toggleAdminInputs = function() { const mode = document.querySelector('input[name="cfgDataMode"]:checked').value; document.getElementById('customDataInputs').style.display = mode === 'custom' ? 'flex' : 'none'; };

window.saveAdminConfig = function() {
    const mode = document.querySelector('input[name="cfgDataMode"]:checked').value; 
    const tMode = document.getElementById('cfgTotalMode').value; 
    const tOffset = document.getElementById('cfgTotalOffset').value.trim() || '0'; 
    const tFixed = document.getElementById('cfgTotalFixed').value.trim() || '0'; 
    const oFixed = document.getElementById('cfgOnlineFixed').value.trim() || '1'; 
    
    const showSoftRouter = document.getElementById('cfgShowSoftRouterInput') ? (document.getElementById('cfgShowSoftRouterInput').checked ? 'true' : 'false') : 'false';
    const checkedIdList = Array.from(document.querySelectorAll('input[name="cfgWifiCardItem"]:checked')).map(el => el.value);
    const checkedCards = checkedIdList.join(',');

    window.SiteConfig = Object.assign({}, window.SiteConfig || {}, {
        cfgDataMode: mode,
        cfgTotalMode: tMode,
        cfgTotalOffset: tOffset,
        cfgTotalFixed: tFixed,
        cfgOnlineFixed: oFixed,
        cfgShowSoftRouter: showSoftRouter,
        cfgShowWifiCards: checkedCards
    });

    // 同步基础网络卡片显隐状态到 SiteContent 与 cmsState
    if (window.SiteContent && window.SiteContent.data && Array.isArray(window.SiteContent.data.baseWifiCards)) {
        window.SiteContent.data.baseWifiCards.forEach(c => {
            if (c) c.visible = checkedIdList.includes(c.id);
        });
        baseWifiCards = window.SiteContent.data.baseWifiCards;
    }
    if (typeof cmsState !== 'undefined' && cmsState && Array.isArray(cmsState.baseWifiCards)) {
        cmsState.baseWifiCards.forEach(c => {
            if (c) c.visible = checkedIdList.includes(c.id);
        });
        if (typeof renderCmsPanel === 'function') renderCmsPanel();
    }

    applyWifiLayoutConfig(); 
    showToast("🔄 正在向云端下发全局指令..."); 
    
    if (REPORT_API_URL) {
        let adminToken = localStorage.getItem('mnAdminToken') || '';
        if (!adminToken) {
            adminToken = (prompt('🔑 请输入后台管理密钥以下发配置:') || '').trim();
            if (adminToken) localStorage.setItem('mnAdminToken', adminToken);
        }
        const configData = { 
            action: 'UPDATE_CONFIG',
            token: adminToken,
            cfgDataMode: mode, 
            cfgTotalMode: tMode, 
            cfgTotalOffset: tOffset, 
            cfgTotalFixed: tFixed, 
            cfgOnlineFixed: oFixed,
            cfgShowSoftRouter: showSoftRouter,
            cfgShowWifiCards: checkedCards
        };
        const pCfg = window.postToApi(configData, true);
        let pContent = Promise.resolve({ ok: true });
        if (window.SiteContent && window.SiteContent.data) {
            const payload = typeof window.compactSiteContentForSave === 'function'
                ? window.compactSiteContentForSave(window.SiteContent.data)
                : window.SiteContent.data;
            pContent = window.postToApi({ action: 'SAVE_CONTENT', token: adminToken, content: payload }, true).catch(() => ({ ok: false }));
        }
        Promise.all([pCfg, pContent]).then(([j]) => {
            if (j && j.ok) { setTimeout(() => showToast("✅ 全局指令下发成功！全员前台已同步"), 600); refreshAdminLogs(); } 
            else { showToast("❌ " + ((j && j.error) || "下发失败，请检查密钥")); localStorage.removeItem('mnAdminToken'); }
        }).catch(()=>{ showToast("❌ 网络异常"); });
    }
};

async function silentTrackAccess() {
    try {
        let ip = "未知", geo = "未知";
        const d = await fetchJsonWithTimeout('https://get.geojs.io/v1/ip/geo.json', 4500);
        if (d && d.ip) {
            ip = d.ip;
            const cnCountry = translateGeoTerm(d.country, d.country_code);
            const cnCity = translateGeoTerm(d.city);
            geo = `${cnCountry || ''} ${cnCity || ''}`.trim() || '未知';
        }
        window.operatorIp = ip; window.operatorGeo = geo;
        const logData = { dataType: 'ACCESS_LOG', site: SITE_ENV_TAG, time: window.getChinaTime(), ip: ip, geo: geo, ua: navigator.userAgent.split(" (")[0] };
        if (REPORT_API_URL) fetch(REPORT_API_URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(logData) }).catch(()=>{});
    } catch(e) {}
}

function refreshAdminLogs() {
    const tbody = document.querySelector('#adminLogTable tbody'); if(!tbody) return;
    const cfg = window.SiteConfig || {};
    const totalEl = document.getElementById('totalServedCount');

    if (!REPORT_API_URL) {
        if (totalEl) totalEl.innerText = '0';
        const oEl = document.getElementById('onlineCount');
        if (oEl) oEl.innerText = '0';
        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:40px">尚未配置云端 Google 表格接口（访问量从 0 开始）</td></tr>';
        return;
    }

    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:40px">正在建立安全信道，拉取云端数据总线...</td></tr>';
    
    if (REPORT_API_URL) {
        const noCacheUrl = REPORT_API_URL + "?t=" + new Date().getTime();
        fetch(noCacheUrl, { cache: 'no-store' }).then(res => res.json()).then(data => { 
            let logs = Array.isArray(data) ? data : (data.logs || []); let baseTotal = Array.isArray(data) ? data.length : (typeof data.accessTotal === 'number' ? data.accessTotal : (data.total || 0)); window.lastCalculatedRealOnline = 0;
            
            // 云端展示配置存入内存 window.SiteConfig（不使用 localStorage 旧缓存）
            if (data.config && typeof data.config === 'object') {
                ['cfgDataMode', 'cfgTotalMode', 'cfgTotalOffset', 'cfgTotalFixed', 'cfgOnlineFixed', 'cfgShowSoftRouter', 'cfgShowWifiCards'].forEach(k => {
                    const v = data.config[k];
                    if (v !== undefined && v !== null && v !== '') cfg[k] = String(v);
                });
                window.SiteConfig = cfg;
                applyWifiLayoutConfig();
            }
            
            let mode = cfg.cfgDataMode || 'real'; let finalDisplay = baseTotal;
            if (mode === 'custom') { const tMode = cfg.cfgTotalMode || 'offset'; if (tMode === 'fixed') { finalDisplay = parseInt(cfg.cfgTotalFixed || '0', 10); } else { finalDisplay = baseTotal + parseInt(cfg.cfgTotalOffset || '0', 10); } }
            if(totalEl) { let startVal = parseInt(totalEl.innerText, 10); if (isNaN(startVal)) startVal = 0; animateValue(totalEl, startVal, finalDisplay, 800); }
            const realTotalRowEl = document.getElementById('realTotalRow'); if(realTotalRowEl) realTotalRowEl.innerText = baseTotal;
            if(logs.length > 0) { renderLogTable(logs); renderTrafficChart(logs); } else { tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:40px">暂无流水记录，累计访问 0 次</td></tr>'; }
            startOnlineHeartbeat();
        }).catch((err) => { tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; color:#FF2D55; font-weight:bold; padding:40px">❌ 链路断开：无法连接云端</td></tr>'; });
    }
}

function renderLogTable(logs) {
    const tbody = document.querySelector('#adminLogTable tbody'); tbody.innerHTML = '';
    const now = new Date(window.getChinaTime()); const activeIps = new Set();
    logs.forEach(log => {
        const tr = document.createElement('tr'); let typeColor = '#57606a'; let actionName = '未知流水'; let detailInfo = ''; let userOrIp = ''; let locationOrProxy = '';
        if (log.dataType === 'FEEDBACK') { typeColor = '#FF2D55'; actionName = '💡 提交建议'; userOrIp = `[署名] ${log.user}`; locationOrProxy = `[联系] ${log.contact}`; detailInfo = log.content;
        } else if (log.dataType === 'PROXY_USAGE' || log.dataType === 'BATCH_CLEAN') { typeColor = '#34C759'; actionName = log.action || `⚡ 批量清洗`; userOrIp = `[操作] ${log.user || log.operatorIp || '系统'}`; locationOrProxy = `[信标] ${log.operatorGeo || '未知'}`; detailInfo = log.rawContent;
        } else if (log.dataType === 'SINGLE_GEN') { typeColor = '#e6a23c'; actionName = log.action || '⚡ 快捷生成'; userOrIp = `[IP] ${log.operatorIp}`; locationOrProxy = `[定位] ${log.operatorGeo}`; detailInfo = log.rawContent;
        } else if (log.dataType === 'PROXY_TEST') { typeColor = log.action.includes('Success') || log.action.includes('成功') ? '#34C759' : '#FF2D55'; actionName = log.action; userOrIp = `[IP] ${log.operatorIp}`; locationOrProxy = `[定位] ${log.operatorGeo}`; detailInfo = log.rawContent;
        } else {
            typeColor = '#007AFF'; actionName = '🌐 系统页面访问';
            if(log.dataType && (log.dataType.includes('/') || log.dataType.includes('-'))) { log.ua = log.geo; log.geo = log.ip; log.ip = log.time; log.time = log.dataType; }
            userOrIp = log.ip; locationOrProxy = log.geo; detailInfo = log.ua;
            try { const logTime = new Date(log.time.replace(/-/g, '/')); if ((now - logTime) / 60000 <= 5) activeIps.add(log.ip); } catch(err){}
        }
        tr.innerHTML = `<td><strong style="color:${typeColor};">${log.time || '-'}</strong></td><td style="font-weight:600;">${userOrIp || '-'}</td><td style="font-family:Consolas; color:var(--text-muted);">${locationOrProxy || '-'}</td><td style="font-weight:bold; color:${typeColor};">${actionName}</td><td style="font-size:12px; color:var(--text-muted); max-width: 250px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${detailInfo || '-'}">${detailInfo || '-'}</td>`;
        tbody.appendChild(tr);
    });
    
    window.lastCalculatedRealOnline = activeIps.size > 0 ? activeIps.size : 1;
    const realOnlineIpEl = document.getElementById('realOnlineIp'); if(realOnlineIpEl) realOnlineIpEl.innerText = window.lastCalculatedRealOnline;
    if (((window.SiteConfig && window.SiteConfig.cfgDataMode) || 'real') === 'real') { const oEl = document.getElementById('onlineCount'); if(oEl) oEl.innerText = window.lastCalculatedRealOnline; }
}

function renderTrafficChart(logs) {
    if (typeof echarts === 'undefined') return; const chartDom = document.getElementById('trafficChart'); if(!chartDom) return;
    if (myTrafficChart) myTrafficChart.dispose(); myTrafficChart = echarts.init(chartDom, window.isNightMode ? 'dark' : null);
    
    let dateCountMap = {}; const accessLogs = logs.filter(log => log.dataType !== 'PROXY_USAGE' && log.dataType !== 'BATCH_CLEAN' && log.dataType !== 'FEEDBACK' && log.dataType !== 'SINGLE_GEN' && log.dataType !== 'PROXY_TEST' && log.time !== 'PROXY_USAGE');
    accessLogs.forEach(log => {
        let actualTime = log.time; if (log.dataType && (log.dataType.includes('/') || log.dataType.includes('-'))) actualTime = log.dataType;
        if(!actualTime) return; 
        let d = new Date(actualTime); let dateStr = "";
        if (!isNaN(d.getTime())) { dateStr = `${(d.getMonth() + 1).toString().padStart(2, '0')}-${d.getDate().toString().padStart(2, '0')}`; } else { dateStr = actualTime.split('T')[0].split(' ')[0]; }
        if(!dateCountMap[dateStr]) dateCountMap[dateStr] = 0; dateCountMap[dateStr]++;
    });
    let dates = Object.keys(dateCountMap).reverse(); let counts = dates.map(date => dateCountMap[date]);
    
    const option = {
        backgroundColor: 'transparent', tooltip: { trigger: 'axis', axisPointer: { type: 'cross', label: { backgroundColor: '#6a7985' } } }, 
        grid: { left: '3%', right: '4%', bottom: '15%', top: '10%', containLabel: true },
        dataZoom: [ { type: 'slider', show: true, xAxisIndex: [0], start: 0, end: 100, bottom: 0, borderColor: 'transparent', textStyle: { color: window.isNightMode ? '#c9d1d9' : '#57606a' } }, { type: 'inside', xAxisIndex: [0], start: 0, end: 100 } ],
        xAxis: [{ type: 'category', boundaryGap: false, data: dates, axisLine: { lineStyle: { color: window.isNightMode ? '#57606a' : '#cdd1d9' } }, axisLabel: { color: window.isNightMode ? '#c9d1d9' : '#57606a' } }],
        yAxis: [{ type: 'value', minInterval: 1, splitLine: { lineStyle: { color: window.isNightMode ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)' } }, axisLabel: { color: window.isNightMode ? '#c9d1d9' : '#57606a' } }],
        series: [{ name: '真实曝光频次', type: 'line', smooth: true, lineStyle: { width: 3, color: '#007AFF' }, showSymbol: true, symbolSize: 8, itemStyle: { color: '#007AFF' }, areaStyle: { opacity: 0.8, color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: 'rgba(0, 122, 255, 0.4)' }, { offset: 1, color: 'rgba(0, 122, 255, 0.01)' }]) }, data: counts }]
    };
    myTrafficChart.setOption(option);
}
