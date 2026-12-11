// ================== 独立解耦的使用教程数据中心（新手零门槛大白话版） ==================
// 若后台（Google Apps Script）下发了自定义教程内容，则优先渲染远程版本
window.guideJumpTab = function (tabId) {
    const btn = document.getElementById('tabBtn-' + tabId);
    if (btn) btn.click();
    const scroller = document.querySelector('.container');
    if (scroller && scroller.scrollTop > 0) scroller.scrollTo({ top: 0, behavior: 'smooth' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
};

const guideTemplateHTML = `
    <div class="guide-friendly-wrap">
        <div class="guide-hero-banner">
            <div class="guide-hero-title">👋 欢迎使用！一句话看懂这个网站是干嘛的</div>
            <p class="guide-hero-desc">
                不用记任何复杂的电脑词！这个网站就是帮大家<strong>给工作手机连上国外网络（换 IP）、检查网络干不干净、再把手机和 IP 登记到飞书表格里</strong>的工具箱。所有操作都在你自己的浏览器里完成，放心用就行。
            </p>
        </div>

        <h3 class="guide-sec-heading">🚀 拿到一台工作手机，按顺序只做这 4 步</h3>
        <div class="guide-steps-4">
            <div class="guide-step-card" onclick="guideJumpTab('wifi')">
                <div class="guide-step-head"><span class="guide-step-num">第 1 步</span><span class="guide-step-go">去操作 →</span></div>
                <div class="guide-step-title">先连 WiFi + 扫「前置代理」</div>
                <p>在【📶 代理 &amp; WiFi】页，先让手机连上公司 WiFi，再扫一下你们组的<strong>前置代理二维码</strong>（相当于先接通去国外的总大门）。</p>
            </div>
            <div class="guide-step-card" onclick="guideJumpTab('quick')">
                <div class="guide-step-head"><span class="guide-step-num">第 2 步</span><span class="guide-step-go">去操作 →</span></div>
                <div class="guide-step-title">把分给你的 IP 转成二维码</div>
                <p>在【⚡ IP 生成】页，把组长发给你的那串 IP 粘贴进去，点按钮生成二维码，拿手机扫进去（给这台手机换上专属国外地址）。</p>
            </div>
            <div class="guide-step-card" onclick="guideJumpTab('quick')">
                <div class="guide-step-head"><span class="guide-step-num">第 3 步</span><span class="guide-step-go">去测网 →</span></div>
                <div class="guide-step-title">测一下网通不通、干不干净</div>
                <p>打开手机里的连接开关后，滑到【⚡ IP 生成】页最底下的<strong>网络测试</strong>扫一下，确认变成新 IP 且<strong>纯净度 ≥ 90%</strong> 再开海外软件。</p>
            </div>
            <div class="guide-step-card" onclick="guideJumpTab('batch')">
                <div class="guide-step-head"><span class="guide-step-num">第 4 步</span><span class="guide-step-go">去填表 →</span></div>
                <div class="guide-step-title">一键复制，贴进飞书表格</div>
                <p>在【📋 填写 IP 报表】页，点一下生成和复制，自动查好国家与州省，打开飞书《填写 IP 表》按 <code>Ctrl+V</code> 粘贴就收工！</p>
            </div>
        </div>

        <h3 class="guide-sec-heading">💬 先把 3 个常见词翻译成「大白话」</h3>
        <div class="guide-dict-3">
            <div class="guide-dict-item">
                <div class="guide-dict-term">📱 Egern / Shadowrocket / v2rayNG 是啥？</div>
                <p>它们都是装在手机里、用来连国外网的<strong>连接软件（App）</strong>：<br>
                • 苹果手机常用 <strong>Egern</strong> 或 <strong>Shadowrocket（大家常叫它“小火箭”）</strong>；<br>
                • 安卓手机常用 <strong>v2rayNG / NekoBox</strong>，电脑常用 <strong>v2rayN</strong>。<br>
                <strong>记住一点：你手机上装的是哪个软件，就扫对应名字的二维码！</strong></p>
            </div>
            <div class="guide-dict-item">
                <div class="guide-dict-term">🚪 什么是「前置代理」？为什么要扫它？</div>
                <p>因为国内网络没法直接连上我们买的国外独立 IP，必须先走一条公司搭好的“中转通道”跳出去，这条中转通道就叫<strong>前置代理</strong>。<br>
                <strong>大白话记法：不加前置代理，后面买的国外 IP 是连不上网的。</strong></p>
            </div>
            <div class="guide-dict-item">
                <div class="guide-dict-term">🔢 那串带冒号的「IP 信息」是什么？</div>
                <p>组长或服务商发给你的通常长这样：<br>
                <code>104.234.12.34:8000:zhanghao:mima</code><br>
                其实就是用冒号隔开的 4 段信息：<strong>国外地址 : 门牌号(端口) : 账号 : 密码</strong>。你不用自己拆开，整串复制粘贴进网站就行。</p>
            </div>
        </div>

        <h3 class="guide-sec-heading">📖 每个页面手把手详细说明</h3>

        <div class="guide-mod-block">
            <div class="guide-mod-header">
                <h4>1️⃣ 【📶 代理 &amp; WiFi】页 —— 连公司 WiFi、扫本组的前置代理</h4>
                <button type="button" class="guide-jump-pill" onclick="guideJumpTab('wifi')">前往此页 →</button>
            </div>
            <ul>
                <li><strong>怎么连 WiFi / 复制密码：</strong> 页面最上方和最下方是公司的 WiFi 卡片。<strong>点卡片空白处</strong>会弹出大二维码，用手机自带的相机扫一扫就能连；如果想手动输密码，直接<strong>点卡片上的密码小圆条</strong>，密码就已经复制好了。</li>
                <li><strong>怎么看哪张前置代理能用：</strong> 找到写着<strong>你们组名字</strong>的那张二维码卡片，看名字左边的小圆点：<span class="guide-dot is-green"></span><strong>绿灯</strong>代表畅通好用；<span class="guide-dot is-yellow"></span><strong>黄灯</strong>代表稍微有点慢但能用；<span class="guide-dot is-red"></span><strong>红灯或蒙上一层灰框</strong>代表线路正在维修，先别扫，找组长问一下。</li>
                <li><strong>🔥 重点：怎么切换 Egern 和 Shadowrocket（小火箭）二维码？</strong>
                    <br>卡片默认展示的是 <strong>Egern</strong> 二维码。如果你手机用的是<strong>小火箭（Shadowrocket）</strong>，看卡片<strong>右下角</strong>有没有一个微微翘起来、写着 <code>Shadowrocket</code> 的小纸角：
                    <br>👉 <strong>点一下右下角那个折角</strong>，就像把上面那张白纸掀开一样，底下就会露出淡蓝色的 <strong>Shadowrocket 专属二维码</strong>！
                    <br>👉 想换回 Egern？再点一下卡片<strong>左上角</strong>折过来的 <code>Egern</code> 小角就盖回去了。（如果右下角没有折角，说明这张卡还没上传小火箭专属码）。</li>
            </ul>
        </div>

        <div class="guide-mod-block">
            <div class="guide-mod-header">
                <h4>2️⃣ 【⚡ IP 生成】页 —— 把一串 IP 文字变成手机能扫的二维码 + 测网</h4>
                <button type="button" class="guide-jump-pill" onclick="guideJumpTab('quick')">前往此页 →</button>
            </div>
            <ul>
                <li><strong>第 1 空【🏷️ 代理名称前缀】：</strong> 默认填好了 <code>Socks:USiOS</code>，只是给手机里的线路起个好认的备注名，<strong>组长没特别要求就不用改</strong>。</li>
                <li><strong>第 2 空【📱 手机编码】：</strong> 填你手里这台工作手机贴的编号（比如 <code>257</code>），以后在手机里一眼就能分清这是几号机的线路。</li>
                <li><strong>第 3 空【🌐 智能提取 IP 信息】：</strong> 把分给你的那串 IP 直接整段粘贴进来。<strong>哪怕里面混了空格、中文冒号、或者换行乱了都不用管</strong>，网站会自动帮你整理干净。</li>
                <li><strong>点哪个按钮生成二维码？</strong>
                    <br>• 苹果手机用 <strong>Egern</strong> 👉 点蓝色按钮「<strong>🚀 生成 Egern 二维码</strong>」，扫右边<strong>上面</strong>那个码；
                    <br>• 苹果手机用 <strong>Shadowrocket（小火箭）</strong>，或安卓/电脑用 <strong>v2rayNG / v2rayN / NekoBox</strong> 👉 点绿色按钮「<strong>🚀 生成 v2rayN丨Shadowrocket 二维码</strong>」，扫右边<strong>下面</strong>那个码（点二维码图片可以全屏放大，更好扫）。</li>
                <li><strong>✅ 扫完必做【🌐 网络测试】（就在这一页最底下）：</strong>
                    <br>在手机软件里打开连接开关后，用工作手机扫本页底部的检测二维码打开测试网站，确认两件事：<strong>① 显示的 IP 确实变成了刚分给你的新 IP；② 纯净度 ≥ 90%（风险极低）</strong>，确认没问题再去打开 TikTok / Instagram / Facebook，避免账号被风控！</li>
            </ul>
        </div>

        <div class="guide-mod-block">
            <div class="guide-mod-header">
                <h4>3️⃣ 【📋 填写 IP 报表】页 —— 10 秒钟自动查好国家州省，贴进飞书表格</h4>
                <button type="button" class="guide-jump-pill" onclick="guideJumpTab('batch')">前往此页 →</button>
            </div>
            <p style="margin-top:0;">不用再去百度一个个查这个 IP 是美国哪个州，也不用怕往飞书表格里抄错格子，只需 3 步：</p>
            <ul>
                <li><strong>第 1 步（粘贴 IP）：</strong> 把一个或多个 IP（一行一条，多少条都行）贴进大输入框里，下面顺手填上你的<strong>手机编号</strong>和<strong>使用人姓名</strong>（如果你刚在上一页生成过二维码，这里已经自动帮你填好了！）。</li>
                <li><strong>第 2 步（自动查归属地）：</strong> 点蓝色按钮「<strong>⚡ 生成并并发测绘</strong>」，等 1～2 秒，下方表格就会自动查出每条 IP 对应的<strong>国家/地区</strong>和<strong>州/省</strong>，整整齐齐排好 5 列。</li>
                <li><strong>第 3 步（贴进飞书）：</strong> 点绿色按钮「<strong>📋 点此复制 (Excel直贴对齐)</strong>」，再点旁边的「<strong>填写 IP 表</strong>」打开飞书表格，鼠标点一下要填的<strong>第一格（手机编号那一格）</strong>，按键盘 <code>Ctrl + V</code>（苹果电脑按 <code>Command + V</code>），5 列内容就会自动一格不差地填进去！</li>
                <li><strong>💡 页面底部还能下软件：</strong> 这一页往下拉还有【📱 手机 App 下载】和【💻 电脑软件】，点一下就能扫码下 TikTok、IG、FB、Egern、小火箭等常用工具。</li>
            </ul>
        </div>

        <div class="guide-mod-block">
            <div class="guide-mod-header">
                <h4>4️⃣ 【🔍 IP 提取】页 —— 只有一串看不懂的乱码链接？一键还原出真实 IP 和密码</h4>
                <button type="button" class="guide-jump-pill" onclick="guideJumpTab('single')">前往此页 →</button>
            </div>
            <ul>
                <li>有时候别人只发来一串像乱码一样的长链接（比如 <code>socks://...</code> 或 <code>egern:...</code>），你想知道它里面的真实 IP、端口、账号、密码到底是多少：</li>
                <li>直接把那串长链接粘贴进去，点粉色按钮「<strong>📋 启动链路还原与检测</strong>」，下面就会立刻把它“翻译”成谁都看得懂的明文（还会顺带测出它是哪个国家/城市的 IP），点「<strong>复制明文</strong>」就能直接拿去用了。</li>
            </ul>
        </div>

        <div class="warning-box guide-faq-box">
            <strong>⚠️ 新手最容易踩的 3 个坑 &amp; 团队保密提醒</strong>
            <div class="guide-qa-list">
                <div class="guide-qa-item">
                    <strong>❓ 坑 1：为什么我拿微信或者手机相机扫代理二维码，提示扫不出来 / 没反应？</strong>
                    <span><strong>答：</strong> 只有连公司 WiFi 才用手机系统相机扫！扫「前置代理」和「IP 二维码」时，<strong>必须先打开手机里的 Egern、Shadowrocket（小火箭）或 v2rayNG 软件，点软件里面的“扫一扫”图标</strong>去扫，千万别用微信扫！</span>
                </div>
                <div class="guide-qa-item">
                    <strong>❓ 坑 2：二维码扫进去了，开关也打开了，为什么手机还是打不开国外网页？</strong>
                    <span><strong>答：</strong> 按这 3 件事挨个看一眼：① 手机是不是连错到没权限的外部 WiFi 了；② 【代理 &amp; WiFi】页里的<strong>本组前置代理</strong>加了没有、是不是绿灯正常状态；③ 分给你的那条独立 IP 是不是填错了或者到期失效了。</span>
                </div>
                <div class="guide-qa-item">
                    <strong>❓ 坑 3：网页上有卡片打不开、用着不顺手，或者想找维护人员怎么办？</strong>
                    <span><strong>答：</strong> 直接点网页最右上角的「<strong>💡 建议</strong>」按钮写下来提交，或者点网页右下角悬浮圆条里的<strong>微信 / Telegram</strong> 图标找负责人处理。</span>
                </div>
                <div class="guide-qa-item is-security">
                    <strong>🔒 保密红线：</strong>
                    <span>网站里的所有前置代理二维码、公司 WiFi 和分配的工作 IP 都是团队核心资产，<strong>严禁截图发给公司外部人员，也不要在自己的私人手机上乱扫乱用</strong>，否则会导致整组线路被封、影响全组账号安全！</span>
                </div>
            </div>
        </div>
    </div>
`;

document.addEventListener('DOMContentLoaded', () => {
    const container = document.getElementById('guideContentContainer');
    const render = (html) => { if (container) container.innerHTML = html; };

    const ready = window.siteContentReady || Promise.resolve();
    ready.then(() => {
        const remote = window.SiteContent && window.SiteContent.data && window.SiteContent.data.guideHtml;
        const content = remote || guideTemplateHTML;
        render(window.renderGuideContent ? window.renderGuideContent(content) : content);
    });
});
