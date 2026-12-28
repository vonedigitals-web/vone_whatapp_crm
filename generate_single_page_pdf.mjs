import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const htmlPath = path.join(__dirname, 'sales_pricing_single_page.html');
const pdfPath = path.join(__dirname, 'Meta_Setup_And_CRM_Pricing_Proposal.pdf');

const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>VONE WhatsApp CRM - Meta Setup & Onboarding Pricing</title>
<style>
  @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800;900&display=swap');

  @page {
    size: A4 portrait;
    margin: 8mm 10mm 8mm 10mm;
  }

  *, *:before, *:after {
    box-sizing: border-box;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }

  body {
    margin: 0;
    padding: 0;
    font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    color: #1e293b;
    background: #ffffff;
    font-size: 8.5pt;
    line-height: 1.35;
  }

  .page {
    display: block;
    width: 100%;
    position: relative;
    padding-bottom: 0;
  }

  /* Header Bar */
  .header-bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-bottom: 2px solid #059669;
    padding-bottom: 6px;
    margin-bottom: 10px;
  }
  .brand-group {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .logo-box {
    background: linear-gradient(135deg, #059669 0%, #10b981 100%);
    color: #ffffff;
    font-weight: 900;
    font-size: 11pt;
    padding: 3px 8px;
    border-radius: 6px;
    letter-spacing: 0.5px;
    box-shadow: 0 2px 4px rgba(5,150,105,0.2);
  }
  .brand-title {
    font-size: 11pt;
    font-weight: 800;
    color: #0f172a;
    margin: 0;
    line-height: 1.1;
    letter-spacing: -0.2px;
  }
  .brand-sub {
    font-size: 7.2pt;
    color: #059669;
    font-weight: 700;
    margin: 2px 0 0 0;
  }
  .header-meta {
    text-align: right;
    font-size: 7.2pt;
    color: #64748b;
    line-height: 1.25;
  }
  .header-meta strong {
    color: #0f172a;
    font-size: 8pt;
  }

  /* Headings & Badges */
  .pill-tag {
    display: inline-block;
    background: #ecfdf5;
    color: #047857;
    border: 1px solid #a7f3d0;
    padding: 2.5px 8px;
    border-radius: 9999px;
    font-size: 7.2pt;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    margin-bottom: 4px;
  }
  .hero-h1 {
    font-size: 15.5pt;
    font-weight: 900;
    color: #0f172a;
    margin: 0 0 4px 0;
    line-height: 1.2;
    letter-spacing: -0.4px;
  }
  .hero-lead {
    font-size: 8.2pt;
    color: #475569;
    margin: 0 0 11px 0;
    line-height: 1.35;
  }

  /* Grid Layouts */
  .grid-2 {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }
  .grid-3 {
    display: grid;
    grid-template-columns: 1fr 1fr 1fr;
    gap: 8px;
  }

  /* Pricing Cards */
  .price-card {
    border: 1.5px solid #cbd5e1;
    border-radius: 8px;
    padding: 10px 9px;
    background: #ffffff;
    position: relative;
  }
  .price-card.featured {
    border-color: #059669;
    background: #f0fdf4;
    border-width: 2px;
    box-shadow: 0 4px 10px rgba(5,150,105,0.12);
  }
  .badge-pop {
    position: absolute;
    top: -8px;
    right: 8px;
    background: #059669;
    color: white;
    font-size: 6.2pt;
    font-weight: 900;
    padding: 2px 7px;
    border-radius: 9999px;
    text-transform: uppercase;
    letter-spacing: 0.3px;
  }
  .plan-h {
    font-size: 10.5pt;
    font-weight: 800;
    color: #0f172a;
    margin: 0;
  }
  .plan-sub {
    font-size: 6.8pt;
    color: #64748b;
    margin: 2px 0 6px 0;
    min-height: 20px;
    line-height: 1.25;
  }
  .price-num {
    font-size: 16pt;
    font-weight: 900;
    color: #0f172a;
    margin: 0;
    line-height: 1;
  }
  .price-num span {
    font-size: 7.2pt;
    color: #64748b;
    font-weight: normal;
  }
  .price-yr {
    font-size: 6.8pt;
    color: #059669;
    font-weight: 700;
    margin-top: 2px;
  }
  .price-items {
    list-style: none;
    padding: 0;
    margin: 7px 0;
    font-size: 7.2pt;
  }
  .price-items li {
    padding: 2.2px 0;
    color: #334155;
    line-height: 1.25;
  }
  .price-items li span {
    color: #059669;
    font-weight: 800;
    margin-right: 4px;
  }

  /* Footer Bar */
  .footer-bar {
    border-top: 1px solid #e2e8f0;
    padding-top: 6px;
    margin-top: 11px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 7.2pt;
    color: #94a3b8;
  }
  .footer-badge {
    color: #059669;
    font-weight: 800;
    background: #ecfdf5;
    padding: 1.5px 7px;
    border-radius: 4px;
    border: 1px solid #a7f3d0;
  }
</style>
</head>
<body>

<div class="page">
  <div class="header-bar">
    <div class="brand-group">
      <div class="logo-box">VONE CRM</div>
      <div>
        <h2 class="brand-title">META SETUP & ONBOARDING PACKAGES</h2>
        <p class="brand-sub">Official Meta Developer App Setup, CRM Connection & Automation Tiers</p>
      </div>
    </div>
    <div class="header-meta">
      <strong>Transparent Onboarding Pricing</strong><br>
      CRM Subscription: Based on Plan
    </div>
  </div>

  <div>
    <span class="pill-tag">SETUP & CONNECTION PACKAGES</span>
    <h1 class="hero-h1">Done-For-You Meta Setup & CRM Integration Plans</h1>
    <p class="hero-lead">Choose your setup tier to get your official Meta Cloud API connected, templates approved, and AI automations configured.</p>
  </div>

  <div class="grid-3" style="margin-top: 4px;">
    <!-- Plan 1: 3k -->
    <div class="price-card">
      <h3 class="plan-h">Basic Setup Plan</h3>
      <p class="plan-sub">Meta Developer App creation & direct WhatsApp CRM connection.</p>
      <div class="price-num">₹3,000 <span>/ one-time</span></div>
      <div class="price-yr" style="color: #64748b;">CRM Platform: Based on Plan</div>
      <ul class="price-items">
        <li><span>✓</span> <strong>Meta Developer App Creation</strong></li>
        <li><span>✓</span> <strong>Connect App to WhatsApp CRM</strong></li>
        <li><span>✓</span> Official WABA & Phone Registration</li>
        <li><span>✓</span> Permanent System User Access Token</li>
        <li><span>✓</span> Live Webhook & Event Subscriptions</li>
        <li><span>✓</span> WhatsApp Business Profile Setup (Bio/Logo)</li>
        <li><span>✓</span> Shared Multi-Agent Live Chat Inbox</li>
        <li><span>✓</span> Standard Technical Onboarding Support</li>
      </ul>
      <div style="font-size: 6.6pt; color: #64748b; text-align: center; border-top: 1px solid #e2e8f0; padding-top: 5px;">
        Best for: Fast Official Meta Cloud API Linking
      </div>
    </div>

    <!-- Plan 2: 4500 (Featured) -->
    <div class="price-card featured">
      <div class="badge-pop">MOST POPULAR</div>
      <h3 class="plan-h" style="color: #047857;">Pro AI Setup Plan</h3>
      <p class="plan-sub">Meta App setup + Template creation + 1 AI Agent automation.</p>
      <div class="price-num" style="color: #047857;">₹4,500 <span>/ one-time</span></div>
      <div class="price-yr">CRM Platform: Based on Plan</div>
      <ul class="price-items">
        <li><span>✓</span> <strong>Complete Meta Developer App Setup</strong></li>
        <li><span>✓</span> <strong>Connect App Directly to CRM</strong></li>
        <li><span>✓</span> <strong>Official Meta Template Creation</strong> (Based on plan)</li>
        <li><span>✓</span> <strong>1 Dedicated AI Agent Setup & Training</strong></li>
        <li><span>✓</span> <strong>AI Automated Smart Replies</strong> connected to CRM</li>
        <li><span>✓</span> Multi-Agent Team Access & Shared Inbox</li>
        <li><span>✓</span> Rich Media & CTA Button Templates</li>
        <li><span>✓</span> Priority Setup & 1-on-1 Onboarding Call</li>
      </ul>
      <div style="font-size: 6.6pt; color: #047857; font-weight: 700; text-align: center; border-top: 1px solid #a7f3d0; padding-top: 5px;">
        Best for: 24/7 AI Lead Qualification & Support
      </div>
    </div>

    <!-- Plan 3: 6k -->
    <div class="price-card">
      <h3 class="plan-h">Automation VIP Plan</h3>
      <p class="plan-sub">Full setup + Templates + 5 Automations + AI Template replies.</p>
      <div class="price-num">₹6,000 <span>/ one-time</span></div>
      <div class="price-yr" style="color: #64748b;">CRM Platform: Based on Plan</div>
      <ul class="price-items">
        <li><span>✓</span> <strong>Full Meta Setup & Enterprise CRM Integration</strong></li>
        <li><span>✓</span> <strong>Custom Meta Templates Creation</strong> (Based on plan)</li>
        <li><span>✓</span> <strong>5 Custom Automated Workflows</strong> (Interactive Flows)</li>
        <li><span>✓</span> <strong>Advanced AI Agent Trained on Templates</strong></li>
        <li><span>✓</span> Contextual AI Auto-Replies for All Templates</li>
        <li><span>✓</span> Interactive Quick-Reply & Menu Funnel Flows</li>
        <li><span>✓</span> Full Contact CRM Segmentation & Tags</li>
        <li><span>✓</span> Dedicated VIP Setup & Staff Training</li>
      </ul>
      <div style="font-size: 6.6pt; color: #64748b; text-align: center; border-top: 1px solid #e2e8f0; padding-top: 5px;">
        Best for: Complete 5-Funnel Automated Business
      </div>
    </div>
  </div>

  <!-- Commercial Notes: CRM Subscription Based on Plan + Meta Charges -->
  <div class="grid-2" style="margin-top: 8px;">
    <div style="background: #f8fafc; border: 1.5px solid #059669; border-radius: 6px; padding: 7px 10px;">
      <h4 style="margin: 0 0 2px 0; font-size: 7.8pt; color: #065f46; font-weight: 800;">📋 CRM Monthly Subscription: Based on Plan</h4>
      <p style="font-size: 6.8pt; color: #475569; margin: 0 0 3px 0;">Ongoing CRM software access tailored to your team size & message volume:</p>
      <ul style="margin: 0; padding-left: 11px; font-size: 6.8pt; color: #334155; line-height: 1.3;">
        <li><strong>Subscription Pricing:</strong> Based on selected plan tier (Starter, Pro, Enterprise). Monthly prices tailored per business.</li>
        <li><strong>Multi-Agent Seats:</strong> Scalable agent logins with role-based permissions (Admin / Manager / Agent).</li>
        <li><strong>High-Throughput Routing:</strong> Unlimited inbound message handling with zero downtime.</li>
        <li><em>Contact our sales representative to finalize your monthly CRM plan.</em></li>
      </ul>
    </div>

    <div style="background: #f8fafc; border: 1.5px solid #cbd5e1; border-radius: 6px; padding: 7px 10px;">
      <h4 style="margin: 0 0 2px 0; font-size: 7.8pt; color: #0f172a; font-weight: 800;">🏷️ Meta Official Conversation Charges (Direct Pass-Through)</h4>
      <p style="font-size: 6.8pt; color: #475569; margin: 0 0 3px 0;">Meta charges per 24-hr session (billed directly to client's debit/credit card on Meta):</p>
      <ul style="margin: 0; padding-left: 11px; font-size: 6.8pt; color: #334155; line-height: 1.3;">
        <li><strong>Service (Customer Care Inbound):</strong> 1,000 FREE / mo, then ~₹0.35/conv.</li>
        <li><strong>Utility / Order & Delivery Alerts:</strong> ~₹0.12 - ₹0.15 / conversation.</li>
        <li><strong>Marketing Broadcast Offers:</strong> ~₹0.78 - ₹0.82 / conversation.</li>
        <li><strong>Authentication (OTP / Login):</strong> ~₹0.12 / conversation.</li>
        <li><em>Zero markup on Meta charges — 100% transparent direct billing by Meta.</em></li>
      </ul>
    </div>
  </div>

  <div class="footer-bar">
    <span>VONE DIGITALS CRM • Enterprise WhatsApp Solutions</span>
    <span class="footer-badge">OFFICIAL CLIENT PROPOSAL</span>
    <span>Official Onboarding Quotation</span>
  </div>
</div>

</body>
</html>
`;

fs.writeFileSync(htmlPath, htmlContent, 'utf8');
console.log('✓ Created sales_pricing_single_page.html');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
console.log('Generating Single-Page PDF via Chrome Headless...');

try {
  execSync(`"${chromePath}" --headless=new --no-sandbox --disable-gpu --run-all-compositor-stages-before-draw --print-to-pdf="${pdfPath}" --no-pdf-header-footer "${htmlPath}"`, { stdio: 'inherit' });
  const stats = fs.statSync(pdfPath);
  console.log(`✓ Successfully generated Single-Page PDF: ${pdfPath}`);
  console.log(`✓ PDF Size: ${(stats.size / 1024).toFixed(1)} KB`);

  // Also copy to Desktop
  const desktopPdf = path.join(process.env.USERPROFILE, 'Desktop', 'Meta_Setup_And_CRM_Pricing_Proposal.pdf');
  fs.copyFileSync(pdfPath, desktopPdf);
  console.log(`✓ Synced to Desktop: ${desktopPdf}`);
} catch (err) {
  console.error('Error generating PDF:', err.message);
  process.exit(1);
}
