// ================== 独立解耦的使用教程数据中心 ==================
// 若后台（Google Apps Script）下发了自定义教程内容，则优先渲染远程版本
const guideTemplateHTML = `
    <div class="guide-section help-content">
        <h3>🎯 矩阵系统概述与安全定调</h3>
        <p>MatrixNode 中枢系统是为高强度跨境账号矩阵运营量身定制的节点分发引擎。系统采用<strong>全本地沙盒解析架构</strong>，所有节点格式化、协议编码与二维码生成均在当前浏览器内存中本地完成，安全透明，帮助团队大幅缩短起号、配网与台账录入耗时。</p>

        <div class="success-box">
            <strong>💡 自动化台账直通车 (Data Pipeline)</strong><br>
            在「📋 填写 IP 报表」模块中，系统已打通剪贴板底层制表符对齐格式。只需粘贴源数据并点击「⚡ 生成并并发测绘」，系统会自动清洗凌乱格式并在后台并发查询物理归属地；完成后点击「📋 点此复制 (Excel直贴对齐)」，前往飞书表格或 Excel 按 <code>Ctrl+V</code>，<strong>5 列台账数据（手机编号 / 使用人 / ip地址 / 国家/地区 / 州/省）</strong>即刻严丝合缝填入。
        </div>

        <h3>📶 代理 &amp; WiFi：一卡双码撕页切换</h3>
        <ul>
            <li><strong>基础网络与公司 WiFi：</strong> 点击顶部基础网络卡片可直接弹出连接二维码；点击卡片上的密码胶囊可直接复制 WiFi 密码。</li>
            <li><strong>前置代理双协议撕页：</strong> 前置代理卡片默认展示 <code>Egern</code> 二维码；若该卡片右下角带有<strong>卷页折角（Shadowrocket）</strong>，点击折角即可物理撕页切换为 <code>Shadowrocket</code> 专属二维码（卡片自动变为冰川淡蓝色），再次点击折角即可切回。</li>
        </ul>

        <h3>⚡ IP 生成：单机极速配网（支持四端通用扫码）</h3>
        <ul>
            <li><strong>规范资产命名：</strong> 在【🏷️ 代理名称前缀】输入业务环境（如 <code>Socks:USiOS</code>），在【📱 手机编码】选填机身资产盘点号（如 <code>257</code>）。</li>
            <li><strong>智能清洗生码：</strong> 在【🌐 智能提取 IP 信息】粘贴四段式源数据 <code>IP:端口:账号:密码</code>（自动兼容中文冒号、空格或错乱换行），按需点击生成 <strong>Egern 二维码</strong> 或 <strong>v2rayN丨Shadowrocket 二维码</strong>（同时兼容 v2rayNG / NekoBox）。</li>
            <li><strong>无缝流转：</strong> 生成成功后点击右侧二维码可全屏放大扫码，且节点会自动同步到「📋 填写 IP 报表」与「🔍 IP 提取」模块，免去重复粘贴。</li>
        </ul>

        <h3>📋 填写 IP 报表：多流并发清洗与打表 SOP</h3>
        <ul>
            <li><strong>Step 1 (整包灌入)：</strong> 在【批量灌入节点数据】输入框一次性粘贴多条节点明文或 <code>socks://</code> 链接，按需选填底部的【手机编号】与【使用人姓名】。</li>
            <li><strong>Step 2 (并发测绘)：</strong> 点击「⚡ 生成并并发测绘」，下方预览表会立即生成并自动补齐国家/地区与州/省信息。</li>
            <li><strong>Step 3 (一键入表)：</strong> 点击绿色的「📋 点此复制 (Excel直贴对齐)」，再点击右侧「填写 IP 表」直达飞书云文档粘贴即可。</li>
        </ul>

        <div class="warning-box">
            <strong>⚠️ 风控红线与运维支持</strong>
            <ul style="margin-top: 8px;">
                <li><strong>资产隔离：</strong> 代理节点与内部网络配置属于核心业务资产，严禁外传或在非工作环境中使用。</li>
                <li><strong>异常反馈：</strong> 遇到节点异常、解析报错或功能建议，请点击页面右上角「💡 建议」按钮提交反馈，或通过右下角悬浮栏的微信 / Telegram 联系运维排查。</li>
            </ul>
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
