import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const htmlPath = path.join(__dirname, 'sales_proposal_catalog.html');
const pdfPath = path.join(__dirname, 'VONE_WhatsApp_CRM_Client_Proposal_And_Sales_Guide.pdf');

const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>VONE WhatsApp CRM - Official Client Proposal, Master Catalog & Sales Playbook</title>
<style>
  @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800;900&display=swap');

  @page {
    size: A4 portrait;
    margin: 10mm 12mm 10mm 12mm;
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
    line-height: 1.4;
  }

  /* Page Break Rule */
  .page {
    page-break-after: always;
    break-after: page;
    display: block;
    width: 100%;
    position: relative;
    padding-bottom: 2mm;
  }
  .page:last-child {
    page-break-after: avoid;
    break-after: avoid;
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
    font-size: 7pt;
    color: #059669;
    font-weight: 700;
    margin: 1px 0 0 0;
  }
  .header-meta {
    text-align: right;
    font-size: 7pt;
    color: #64748b;
    line-height: 1.25;
  }
  .header-meta strong {
    color: #0f172a;
    font-size: 7.8pt;
  }

  /* Footer Bar */
  .footer-bar {
    border-top: 1px solid #e2e8f0;
    padding-top: 5px;
    margin-top: 10px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 7pt;
    color: #94a3b8;
  }
  .footer-badge {
    color: #059669;
    font-weight: 800;
    background: #ecfdf5;
    padding: 1px 6px;
    border-radius: 4px;
    border: 1px solid #a7f3d0;
  }

  /* Headings & Badges */
  .pill-tag {
    display: inline-block;
    background: #ecfdf5;
    color: #047857;
    border: 1px solid #a7f3d0;
    padding: 2px 7px;
    border-radius: 9999px;
    font-size: 7pt;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    margin-bottom: 4px;
  }
  .hero-h1 {
    font-size: 15pt;
    font-weight: 900;
    color: #0f172a;
    margin: 0 0 4px 0;
    line-height: 1.2;
    letter-spacing: -0.4px;
  }
  .hero-lead {
    font-size: 8pt;
    color: #475569;
    margin: 0 0 10px 0;
    line-height: 1.35;
  }

  /* Stat Banner */
  .stat-banner {
    background: linear-gradient(135deg, #022c22 0%, #064e3b 50%, #047857 100%);
    color: white;
    border-radius: 8px;
    padding: 10px 12px;
    margin-bottom: 10px;
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 8px;
    text-align: center;
    box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1);
  }
  .stat-card h3 {
    margin: 0;
    font-size: 17pt;
    font-weight: 900;
    color: #34d399;
    line-height: 1;
    letter-spacing: -0.5px;
  }
  .stat-card p {
    margin: 2px 0 0 0;
    font-size: 6.8pt;
    color: #e2e8f0;
    font-weight: 600;
  }

  /* Tables */
  .comp-table {
    width: 100%;
    border-collapse: collapse;
    margin: 6px 0;
    font-size: 7.6pt;
  }
  .comp-table th {
    background: #0f172a;
    color: #ffffff;
    padding: 5.5px 8px;
    text-align: left;
    font-weight: 700;
    font-size: 7.2pt;
    text-transform: uppercase;
  }
  .comp-table th:first-child { border-top-left-radius: 5px; }
  .comp-table th:last-child { border-top-right-radius: 5px; }
  .comp-table td {
    padding: 5px 8px;
    border-bottom: 1px solid #e2e8f0;
    color: #334155;
    vertical-align: top;
  }
  .comp-table tr:nth-child(even) td {
    background: #f8fafc;
  }
  .cross { color: #dc2626; font-weight: bold; margin-right: 3px; }
  .check { color: #059669; font-weight: bold; margin-right: 3px; }

  /* Feature Grid */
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

  .feat-box {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 7px;
    padding: 8px 10px;
    break-inside: avoid;
    box-shadow: 0 1px 3px rgba(0,0,0,0.03);
  }
  .feat-box.highlight {
    background: #f0fdf4;
    border-color: #86efac;
  }
  .feat-header {
    display: flex;
    align-items: center;
    gap: 5px;
    margin-bottom: 3px;
  }
  .feat-icon {
    font-size: 10pt;
  }
  .feat-title {
    font-size: 8.5pt;
    font-weight: 800;
    color: #0f172a;
    margin: 0;
  }
  .feat-desc {
    font-size: 7.2pt;
    color: #475569;
    margin: 0 0 5px 0;
    line-height: 1.3;
  }
  .feat-list {
    margin: 0;
    padding-left: 12px;
    font-size: 7.2pt;
    color: #334155;
  }
  .feat-list li {
    margin-bottom: 2px;
  }
  .feat-list strong {
    color: #0f172a;
  }

  /* Pricing Cards */
  .price-card {
    border: 1.5px solid #cbd5e1;
    border-radius: 8px;
    padding: 10px 8px;
    background: #ffffff;
    position: relative;
    break-inside: avoid;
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
    font-size: 6pt;
    font-weight: 900;
    padding: 2px 6px;
    border-radius: 9999px;
    text-transform: uppercase;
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
    margin: 1px 0 5px 0;
    min-height: 18px;
    line-height: 1.2;
  }
  .price-num {
    font-size: 15pt;
    font-weight: 900;
    color: #0f172a;
    margin: 0;
    line-height: 1;
  }
  .price-num span {
    font-size: 7pt;
    color: #64748b;
    font-weight: normal;
  }
  .price-yr {
    font-size: 6.8pt;
    color: #059669;
    font-weight: 700;
    margin-top: 1px;
  }
  .price-items {
    list-style: none;
    padding: 0;
    margin: 6px 0;
    font-size: 7.2pt;
  }
  .price-items li {
    padding: 2px 0;
    color: #334155;
  }
  .price-items li span {
    color: #059669;
    font-weight: 800;
    margin-right: 3px;
  }

  /* Callouts & Scripts */
  .script-card {
    background: #eff6ff;
    border-left: 3.5px solid #2563eb;
    border-radius: 0 6px 6px 0;
    padding: 7px 10px;
    margin: 5px 0 8px 0;
    font-size: 7.3pt;
    line-height: 1.35;
    color: #1e3a8a;
  }
  .demo-trick {
    background: #f0fdf4;
    border: 1px solid #86efac;
    border-radius: 6px;
    padding: 7px 10px;
    margin: 5px 0 8px 0;
    font-size: 7.3pt;
    line-height: 1.35;
    color: #166534;
  }

  .obj-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 6px;
    padding: 6px 8px;
    margin-bottom: 5px;
    break-inside: avoid;
  }
  .obj-q {
    font-weight: 800;
    color: #dc2626;
    font-size: 7.6pt;
    margin-bottom: 2px;
  }
  .obj-a {
    color: #334155;
    font-size: 7pt;
    line-height: 1.3;
  }

  /* Roadmap Timeline */
  .timeline-row {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 5px;
    margin: 6px 0 10px 0;
  }
  .timeline-step {
    background: #f8fafc;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    padding: 6px 4px;
    text-align: center;
  }
  .t-num {
    display: inline-block;
    width: 17px;
    height: 17px;
    line-height: 17px;
    border-radius: 50%;
    background: #0f172a;
    color: white;
    font-size: 6.8pt;
    font-weight: bold;
    margin-bottom: 2px;
  }
  .t-title {
    font-size: 7.2pt;
    font-weight: 700;
    color: #0f172a;
    margin-bottom: 1px;
  }
  .t-desc {
    font-size: 6.2pt;
    color: #64748b;
    line-height: 1.2;
  }

  /* Sign-off box */
  .sign-grid {
    border: 1.5px dashed #94a3b8;
    border-radius: 7px;
    padding: 8px 12px;
    background: #f8fafc;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 14px;
    margin-top: 6px;
  }
  .sign-line {
    border-bottom: 1px solid #64748b;
    margin-top: 18px;
    padding-bottom: 2px;
    font-size: 6.8pt;
    color: #64748b;
  }

  /* WHATSAPP VISUAL CHAT MOCKUP */
  .wa-mockup {
    background: #efeae2;
    border: 1px solid #cbd5e1;
    border-radius: 8px;
    overflow: hidden;
    margin: 6px 0 8px 0;
    box-shadow: 0 2px 6px rgba(0,0,0,0.06);
  }
  .wa-mockup-header {
    background: #075e54;
    color: white;
    padding: 6px 10px;
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .wa-mockup-avatar {
    width: 22px;
    height: 22px;
    border-radius: 50%;
    background: #25d366;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 10px;
    font-weight: bold;
    color: white;
  }
  .wa-mockup-name {
    font-size: 8pt;
    font-weight: 700;
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .wa-verified-badge {
    background: #25d366;
    color: white;
    border-radius: 50%;
    width: 11px;
    height: 11px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 7px;
  }
  .wa-chat-body {
    padding: 8px 10px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .wa-msg {
    max-width: 80%;
    padding: 5px 8px;
    border-radius: 6px;
    font-size: 7.2pt;
    line-height: 1.3;
    position: relative;
  }
  .wa-msg.in {
    background: #ffffff;
    align-self: flex-start;
    border-bottom-left-radius: 1px;
  }
  .wa-msg.out {
    background: #dcf8c6;
    align-self: flex-end;
    border-bottom-right-radius: 1px;
  }
  .wa-btn-group {
    display: flex;
    flex-direction: column;
    gap: 3px;
    margin-top: 4px;
  }
  .wa-btn {
    background: #ffffff;
    border: 1px solid #128c7e;
    color: #128c7e;
    font-weight: 700;
    text-align: center;
    padding: 3px 6px;
    border-radius: 4px;
    font-size: 6.8pt;
  }

  /* Industry Use Case Cards */
  .industry-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-left: 3.5px solid #059669;
    border-radius: 0 6px 6px 0;
    padding: 6px 8px;
    break-inside: avoid;
  }
  .ind-title {
    font-size: 8pt;
    font-weight: 800;
    color: #0f172a;
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .ind-hook {
    font-size: 6.8pt;
    color: #059669;
    font-weight: 700;
    margin: 1px 0 2px 0;
  }
  .ind-desc {
    font-size: 6.8pt;
    color: #475569;
    line-height: 1.25;
    margin: 0;
  }
</style>
</head>
<body>

<!-- ================= PAGE 1 ================= -->
<div class="page">
  <div class="header-bar">
    <div class="brand-group">
      <div class="logo-box">VONE CRM</div>
      <div>
        <h2 class="brand-title">VONE DIGITALS WHATSAPP CRM</h2>
        <p class="brand-sub">Official Meta Cloud API Business Growth Platform</p>
      </div>
    </div>
    <div class="header-meta">
      <strong>Commercial Proposal & Master Sales Catalog</strong><br>
      Live Platform • https://vonecrm.vonedigitals.com
    </div>
  </div>

  <div>
    <span class="pill-tag">Executive Client Proposal & Commercial Overview</span>
    <h1 class="hero-h1">Turn WhatsApp Into Your Business's #1 Revenue, Sales & 24/7 Support Engine</h1>
    <p class="hero-lead">
      Empower your business with Official Meta Cloud API verification, multi-agent shared live chat, autonomous AI customer support, interactive chatbot visual flows, and personalized bulk broadcast campaigns that deliver 98% open rates.
    </p>
  </div>

  <div class="stat-banner">
    <div class="stat-card">
      <h3>98%</h3>
      <p>Message Open Rate (vs 15% Email / 10% SMS)</p>
    </div>
    <div class="stat-card">
      <h3>45% - 60%</h3>
      <p>Direct Click-Through & Response Rate</p>
    </div>
    <div class="stat-card">
      <h3>3.9x</h3>
      <p>Faster Lead-to-Deal Conversion Speed</p>
    </div>
    <div class="stat-card">
      <h3>24 / 7</h3>
      <p>Zero-Latency Autonomous AI Support</p>
    </div>
  </div>

  <h3 style="font-size: 9pt; font-weight: 800; color: #0f172a; margin: 8px 0 3px 0;">Why Businesses Cannot Rely on Standard WhatsApp Anymore</h3>
  <table class="comp-table">
    <thead>
      <tr>
        <th style="width: 24%;">Operational Area</th>
        <th style="width: 38%;">Regular WhatsApp Business App</th>
        <th style="width: 38%;">VONE WhatsApp CRM (Official Meta Cloud API)</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>Device & Team Lock</strong></td>
        <td><span class="cross">✕</span> Locked to 1-4 phones. Agents miss chats, overlap, and delete leads.</td>
        <td><span class="check">✓</span> <strong>Unlimited Agents & 1 Official Number</strong>. Central shared inbox with auto-assignment.</td>
      </tr>
      <tr>
        <td><strong>Ban & Security Risk</strong></td>
        <td><span class="cross">✕</span> Permanent number bans when sending marketing broadcasts.</td>
        <td><span class="check">✓</span> <strong>100% Meta Compliant</strong>. Official verified templates with zero phone ban risk.</td>
      </tr>
      <tr>
        <td><strong>24/7 Automation</strong></td>
        <td><span class="cross">✕</span> Basic away messages only. No AI intelligence or menu trees.</td>
        <td><span class="check">✓</span> <strong>Smart AI Assistant + Drag & Drop Bot Builder</strong>. Answers FAQs, qualifies leads 24/7.</td>
      </tr>
      <tr>
        <td><strong>Broadcast Limits</strong></td>
        <td><span class="cross">✕</span> Capped at 256 contacts who must save your number in contacts.</td>
        <td><span class="check">✓</span> <strong>Broadcast to 100,000+ Contacts</strong>. No number saving needed. Real-time read analytics.</td>
      </tr>
      <tr>
        <td><strong>Sales & Payments</strong></td>
        <td><span class="cross">✕</span> Manual UPI copy-paste, zero order tracking, disconnected from CRM.</td>
        <td><span class="check">✓</span> <strong>Catalog checkout & automated payment links</strong> (UPI, Razorpay, Cashfree, Stripe).</td>
      </tr>
    </tbody>
  </table>

  <!-- Live interactive visual preview -->
  <div class="wa-mockup">
    <div class="wa-mockup-header">
      <div class="wa-mockup-avatar">V</div>
      <div class="wa-mockup-name">Your Brand Name <span class="wa-verified-badge">✓</span></div>
      <div style="margin-left: auto; font-size: 6.5pt; opacity: 0.85;">Official Meta Cloud API</div>
    </div>
    <div class="wa-chat-body">
      <div class="wa-msg in">
        Hi, I saw your Ad on Instagram! What are your plans and pricing?
      </div>
      <div class="wa-msg out">
        <strong>Hello Rahul! 👋 Welcome to our Official Store.</strong><br>
        We have customized packages for your business with 24/7 AI Automation and Multi-Agent Team support. How can we assist you today?
        <div class="wa-btn-group">
          <div class="wa-btn">📄 Download PDF Brochure</div>
          <div class="wa-btn">🛒 Browse Products & Pricing</div>
          <div class="wa-btn">👤 Talk to Live Agent</div>
        </div>
      </div>
    </div>
  </div>

  <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 6px 10px; font-size: 7.2pt; color: #475569;">
    <strong style="color: #0f172a;">Who Needs This Software Immediately?</strong>
    E-Commerce Brands, Real Estate Developers & Brokers, Coaching & EdTech Institutes, Doctors & Clinics, Tour & Travel Operators, Financial & Insurance Advisors, Salons, Car Dealerships, and High-Ticket B2B Lead Gen Companies.
  </div>

  <div class="footer-bar">
    <span>VONE DIGITALS CRM • Enterprise WhatsApp Solutions</span>
    <span class="footer-badge">OFFICIAL CLIENT PROPOSAL</span>
    <span>Page 1 of 6</span>
  </div>
</div>

<!-- ================= PAGE 2 ================= -->
<div class="page">
  <div class="header-bar">
    <div class="brand-group">
      <div class="logo-box">VONE CRM</div>
      <div>
        <h2 class="brand-title">FEATURE ARCHITECTURE • PART 1</h2>
        <p class="brand-sub">Multi-Agent Live Chat, Official API, Green Tick & Team Permissions</p>
      </div>
    </div>
    <div class="header-meta">
      <strong>Platform Modules 01 – 04</strong><br>
      Live Production Suite
    </div>
  </div>

  <div>
    <span class="pill-tag">Enterprise Functionality</span>
    <h1 class="hero-h1">Core Customer Communication & Automation Engine</h1>
    <p class="hero-lead">Built directly on top of Meta's global infrastructure for maximum speed, security, and unlimited scalability.</p>
  </div>

  <div class="grid-2">
    <!-- Module 1 -->
    <div class="feat-box highlight">
      <div class="feat-header">
        <span class="feat-icon">💬</span>
        <h3 class="feat-title">01. Multi-Agent Shared Team Inbox</h3>
      </div>
      <p class="feat-desc">Run your entire sales & customer service department through <strong>a single official WhatsApp number</strong>.</p>
      <ul class="feat-list">
        <li><strong>Role-Based Access:</strong> Admin, Manager, and Agent permission levels.</li>
        <li><strong>Smart Auto-Assignment:</strong> Round-robin or manual conversation dispatch.</li>
        <li><strong>Collision Detection:</strong> See who is typing in real time to prevent double replies.</li>
        <li><strong>Internal Notes & Mentions:</strong> Private notes on chats visible only to your team.</li>
        <li><strong>Labels & Tags:</strong> Mark chats as "High Priority", "Lead Qualified", or "Payment Pending".</li>
        <li><strong>Rich Media Support:</strong> Send & receive voice notes, PDFs, images, videos, and locations.</li>
      </ul>
    </div>

    <!-- Module 2 -->
    <div class="feat-box">
      <div class="feat-header">
        <span class="feat-icon">🛡️</span>
        <h3 class="feat-title">02. Official Meta Cloud API & Green Tick Ready</h3>
      </div>
      <p class="feat-desc">Direct partnership-grade integration with Meta without third-party scrapers or ban vulnerabilities.</p>
      <ul class="feat-list">
        <li><strong>100% Anti-Ban Guarantee:</strong> Strict compliance with Meta Business terms.</li>
        <li><strong>Green Tick Assistance:</strong> Full guidance for official Meta Business verification.</li>
        <li><strong>Business Profile Sync:</strong> Update verified name, display photo, about bio & website.</li>
        <li><strong>Quality Rating Guard:</strong> Live monitoring of Green / Yellow / Red account health.</li>
        <li><strong>Messaging Tiers:</strong> Scale from Tier-1 (1,000/day) to Tier-Unlimited (100,000+/day).</li>
        <li><strong>Embedded Signup:</strong> Quick 2-minute onboarding via Facebook Business Manager.</li>
      </ul>
    </div>

    <!-- Module 3 -->
    <div class="feat-box">
      <div class="feat-header">
        <span class="feat-icon">🤖</span>
        <h3 class="feat-title">03. 24/7 Smart AI Auto-Support Agent</h3>
      </div>
      <p class="feat-desc">Trained on your business context and FAQs to answer customer questions autonomously 24 hours a day.</p>
      <ul class="feat-list">
        <li><strong>Powered by Groq / LLaMA-3.3:</strong> Sub-second, ultra-intelligent natural replies.</li>
        <li><strong>Custom Business Knowledge Base:</strong> Understands your products, pricing, and refund policies.</li>
        <li><strong>Intelligent Lead Qualification:</strong> Captures name, budget, requirement before handover.</li>
        <li><strong>Seamless Human Handoff:</strong> Transfers to human agents when user asks "Talk to Agent".</li>
        <li><strong>Zero Response Lag:</strong> Replies in 1-2 seconds even at 3:00 AM on Sunday.</li>
        <li><strong>Multi-Lingual:</strong> Automatically understands and answers in English, Hindi & regional languages.</li>
      </ul>
    </div>

    <!-- Module 4 -->
    <div class="feat-box highlight">
      <div class="feat-header">
        <span class="feat-icon">⚡</span>
        <h3 class="feat-title">04. Visual Drag & Drop Chatbot Flow Builder</h3>
      </div>
      <p class="feat-desc">Design rich interactive conversational funnels and automated menus without writing a single line of code.</p>
      <ul class="feat-list">
        <li><strong>Interactive Quick Reply Buttons:</strong> 3-button prompts for fast user selections.</li>
        <li><strong>List Menus (Up to 10 Options):</strong> Categorized services, product departments, catalogs.</li>
        <li><strong>Conditional Branching:</strong> If customer chooses "Buy", route to Sales; if "Query", route to Support.</li>
        <li><strong>Keyword Auto-Responders:</strong> Trigger automated brochures when customer types "PRICE" or "PDF".</li>
        <li><strong>After-Hours Away Responder:</strong> Informs users of office timings and logs pending callbacks.</li>
      </ul>
    </div>
  </div>

  <!-- Deep Dive Banner on Green Tick & Safety -->
  <div style="background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 7px; padding: 7px 10px; margin-top: 8px;">
    <h4 style="margin: 0 0 2px 0; font-size: 8pt; color: #0f172a; font-weight: 800;">🔒 Why Official Cloud API is 100% Ban-Proof (The Meta Guarantee)</h4>
    <p style="margin: 0; font-size: 7pt; color: #475569; line-height: 1.3;">
      Unofficial tools (Chrome extensions, QR code web-scrapers) violate WhatsApp terms of service and result in sudden permanent bans. VONE CRM connects directly to <strong>Meta's Official Cloud API Gateway</strong> located on Meta's verified servers. Every message uses pre-approved official templates, giving your business verified status, uninterrupted deliverability, and priority network throughput.
    </p>
  </div>

  <div class="footer-bar">
    <span>VONE DIGITALS CRM • Enterprise WhatsApp Solutions</span>
    <span class="footer-badge">OFFICIAL CLIENT PROPOSAL</span>
    <span>Page 2 of 6</span>
  </div>
</div>

<!-- ================= PAGE 3 ================= -->
<div class="page">
  <div class="header-bar">
    <div class="brand-group">
      <div class="logo-box">VONE CRM</div>
      <div>
        <h2 class="brand-title">FEATURE ARCHITECTURE • PART 2</h2>
        <p class="brand-sub">Mass Broadcasts, Template Manager, CRM Contacts, Payments & APIs</p>
      </div>
    </div>
    <div class="header-meta">
      <strong>Platform Modules 05 – 10</strong><br>
      Live Production Suite
    </div>
  </div>

  <div>
    <span class="pill-tag">Sales Acceleration & Integrations</span>
    <h1 class="hero-h1">Broadcast Campaigns, Catalog Sales & Enterprise Connectivity</h1>
    <p class="hero-lead">Tools engineered to generate immediate revenue, automate repeat orders, and integrate with your existing tech stack.</p>
  </div>

  <div class="grid-2">
    <!-- Module 5 -->
    <div class="feat-box highlight">
      <div class="feat-header">
        <span class="feat-icon">📢</span>
        <h3 class="feat-title">05. High-Impact Broadcast Campaigns</h3>
      </div>
      <p class="feat-desc">Send targeted bulk announcements and promotional offers to thousands of customers simultaneously.</p>
      <ul class="feat-list">
        <li><strong>Personalized Variables:</strong> Dynamic <code>{{1}}=Name</code>, <code>{{2}}=Offer Code</code> insertion.</li>
        <li><strong>Audience Segmentation:</strong> Filter by tags (e.g., "VIP Buyers", "Leads Oct 2026").</li>
        <li><strong>Scheduled Broadcasts:</strong> Plan festival launches or Monday morning marketing in advance.</li>
        <li><strong>Comprehensive Funnel Analytics:</strong> Real-time Sent, Delivered, Read, Clicked, and Failed rates.</li>
        <li><strong>Opt-Out Compliance:</strong> Automated "STOP" keyword unsubscribe management.</li>
      </ul>
    </div>

    <!-- Module 6 -->
    <div class="feat-box">
      <div class="feat-header">
        <span class="feat-icon">📝</span>
        <h3 class="feat-title">06. Meta Approved Template Manager</h3>
      </div>
      <p class="feat-desc">Create, preview, and submit official WhatsApp message templates with instant approval status syncing.</p>
      <ul class="feat-list">
        <li><strong>Template Categories:</strong> Marketing, Utility (shipping/order updates), and OTP/Authentication.</li>
        <li><strong>Rich Media Headers:</strong> Attach video teasers, product photos, or downloadable PDF invoices.</li>
        <li><strong>Call-To-Action (CTA) Buttons:</strong> Direct link to your website or "Call Phone Number" button.</li>
        <li><strong>Live Preview Mockup:</strong> See exactly how your message appears on Android and iOS phones.</li>
      </ul>
    </div>

    <!-- Module 7 -->
    <div class="feat-box">
      <div class="feat-header">
        <span class="feat-icon">👥</span>
        <h3 class="feat-title">07. Full Contact CRM & Audience Manager</h3>
      </div>
      <p class="feat-desc">A centralized database of all your leads and customers with detailed behavioral interaction timelines.</p>
      <ul class="feat-list">
        <li><strong>Bulk Excel / CSV Import & Export:</strong> Upload 50,000+ customer records in 10 seconds.</li>
        <li><strong>Custom Fields:</strong> Store city, anniversary, order value, CRM ID, or student course.</li>
        <li><strong>Complete Interaction History:</strong> Full audit log of all previous chats, purchases, and agents.</li>
      </ul>
    </div>

    <!-- Module 8 -->
    <div class="feat-box highlight">
      <div class="feat-header">
        <span class="feat-icon">💳</span>
        <h3 class="feat-title">08. E-Commerce Catalog & Payment Links</h3>
      </div>
      <p class="feat-desc">Showcase products inside WhatsApp chat and collect payments directly without customer drop-off.</p>
      <ul class="feat-list">
        <li><strong>WhatsApp Product Showcase:</strong> Send single-product or multi-product catalog cards.</li>
        <li><strong>In-Chat Cart & Order Receiving:</strong> Customer adds to cart and submits order in WhatsApp.</li>
        <li><strong>Payment Gateway Integrations:</strong> One-click pay via UPI, Razorpay, Cashfree, and Stripe.</li>
      </ul>
    </div>
  </div>

  <div class="grid-2" style="margin-top: 8px;">
    <div class="feat-box" style="padding: 6px 9px;">
      <h4 style="margin: 0 0 2px 0; font-size: 7.8pt; color: #0f172a; font-weight: 700;">📊 09. Analytics & Team KPI Dashboard</h4>
      <p style="font-size: 6.8pt; color: #475569; margin: 0;">Track First Response Time (FRT), average resolution time, agent productivity scores, daily incoming lead volume, and campaign ROI in real time.</p>
    </div>
    <div class="feat-box" style="padding: 6px 9px;">
      <h4 style="margin: 0 0 2px 0; font-size: 7.8pt; color: #0f172a; font-weight: 700;">🔌 10. Developer REST APIs & Webhooks</h4>
      <p style="font-size: 6.8pt; color: #475569; margin: 0;">Connect your CRM, Shopify store, WooCommerce, WordPress, Zoho, or Zapier to automatically trigger order confirmations, OTPs, and abandoned cart alerts.</p>
    </div>
  </div>

  <div class="footer-bar">
    <span>VONE DIGITALS CRM • Enterprise WhatsApp Solutions</span>
    <span class="footer-badge">OFFICIAL CLIENT PROPOSAL</span>
    <span>Page 3 of 6</span>
  </div>
</div>

<!-- ================= PAGE 4: INDUSTRY SOLUTIONS & ROI ================= -->
<div class="page">
  <div class="header-bar">
    <div class="brand-group">
      <div class="logo-box">VONE CRM</div>
      <div>
        <h2 class="brand-title">PROVEN INDUSTRY PLAYBOOKS & ROI MATH</h2>
        <p class="brand-sub">How Leading Sectors Generate 5x - 10x ROI With WhatsApp Automation</p>
      </div>
    </div>
    <div class="header-meta">
      <strong>Business Case & ROI Model</strong><br>
      High-Impact Applications
    </div>
  </div>

  <div>
    <span class="pill-tag">Market Applications</span>
    <h1 class="hero-h1">Real-World Industry Solutions & Financial Justification</h1>
    <p class="hero-lead">See how your specific sector turns customer chats into recurring automated profits.</p>
  </div>

  <div class="grid-3" style="gap: 7px;">
    <div class="industry-card">
      <div class="ind-title">🏢 Real Estate</div>
      <div class="ind-hook">Instant Brochure & Site Visits</div>
      <p class="ind-desc">Send automated floor plans, price sheets, and location pins via buttons. Auto-qualify budget and route serious buyers to property managers in 10 seconds.</p>
    </div>

    <div class="industry-card">
      <div class="ind-title">🛍️ E-Commerce & D2C</div>
      <div class="ind-hook">35% Abandoned Cart Recovery</div>
      <p class="ind-desc">Send automated WhatsApp cart reminders with a 10% coupon link. Convert COD orders to Prepaid with instant UPI links to slash RTO return losses.</p>
    </div>

    <div class="industry-card">
      <div class="ind-title">🎓 Education & EdTech</div>
      <div class="ind-hook">85% Webinar & Demo Attendance</div>
      <p class="ind-desc">Replace ignored emails with WhatsApp demo reminders, syllabus PDF downloads, and fee payment links with instant receipts sent on chat.</p>
    </div>

    <div class="industry-card">
      <div class="ind-title">🏥 Clinics & Healthcare</div>
      <div class="ind-hook">Zero No-Show Appointments</div>
      <p class="ind-desc">Automated appointment booking, pre-consultation reminders, digital prescription delivery, and feedback collection after every visit.</p>
    </div>

    <div class="industry-card">
      <div class="ind-title">🚗 Car Dealerships & Auto</div>
      <div class="ind-hook">Test Drive Booking in 3 Taps</div>
      <p class="ind-desc">Allow customers to pick their favorite car model, select a test drive date, and receive an instant booking confirmation with dealer map location.</p>
    </div>

    <div class="industry-card">
      <div class="ind-title">💼 B2B & Agencies</div>
      <div class="ind-hook">High-Ticket Lead Qualification</div>
      <p class="ind-desc">Qualify incoming ad leads with automated questionnaire buttons. Never let high-value enterprise leads wait more than 3 seconds for a response.</p>
    </div>
  </div>

  <!-- THE ROI FINANCIAL MATH TABLE -->
  <h3 style="font-size: 8.5pt; font-weight: 800; color: #0f172a; margin: 10px 0 4px 0;">The ROI Equation: Why This Software Pays For Itself In Week 1</h3>
  <table class="comp-table">
    <thead>
      <tr>
        <th>Metric</th>
        <th>Without WhatsApp CRM (Traditional Phone/Email)</th>
        <th>With VONE WhatsApp CRM Platform</th>
        <th>Net Financial Impact</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>Lead Response Time</strong></td>
        <td>15 mins to 4 hours (85% customer drop-off)</td>
        <td><strong>2 seconds (Instant 24/7 AI Bot)</strong></td>
        <td><span class="check">✓</span> <strong>391% increase</strong> in lead engagement</td>
      </tr>
      <tr>
        <td><strong>Lead Conversion Rate</strong></td>
        <td>Average 2% - 3% from web forms/emails</td>
        <td><strong>8% - 14% via interactive WhatsApp buttons</strong></td>
        <td><span class="check">✓</span> <strong>3x to 4x more closed sales</strong></td>
      </tr>
      <tr>
        <td><strong>Monthly Revenue Example</strong></td>
        <td>500 leads @ 2.5% = 12 sales @ ₹10,000 = ₹1,20,000</td>
        <td>500 leads @ 8.0% = 40 sales @ ₹10,000 = ₹4,00,000</td>
        <td><span class="check">✓</span> <strong>+₹2,80,000 Extra Monthly Profit</strong></td>
      </tr>
      <tr>
        <td><strong>Monthly Software Cost</strong></td>
        <td>High staff payroll for manual replies</td>
        <td><strong>Flexible / Based on Plan (Low Monthly SaaS)</strong></td>
        <td><span class="check">✓</span> <strong>Over 100x ROI</strong> on investment</td>
      </tr>
    </tbody>
  </table>

  <div class="footer-bar">
    <span>VONE DIGITALS CRM • Enterprise WhatsApp Solutions</span>
    <span class="footer-badge">OFFICIAL CLIENT PROPOSAL</span>
    <span>Page 4 of 6</span>
  </div>
</div>

<!-- ================= PAGE 5 ================= -->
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
    <span class="pill-tag">Setup & Connection Packages</span>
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
      <div style="font-size: 6.5pt; color: #64748b; text-align: center; border-top: 1px solid #e2e8f0; padding-top: 4px;">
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
      <div style="font-size: 6.5pt; color: #047857; font-weight: 700; text-align: center; border-top: 1px solid #a7f3d0; padding-top: 4px;">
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
      <div style="font-size: 6.5pt; color: #64748b; text-align: center; border-top: 1px solid #e2e8f0; padding-top: 4px;">
        Best for: Complete 5-Funnel Automated Business
      </div>
    </div>
  </div>

  <!-- Commercial Notes: CRM Subscription Based on Plan + Meta Charges -->
  <div class="grid-2" style="margin-top: 8px;">
    <div style="background: #f8fafc; border: 1.5px solid #059669; border-radius: 6px; padding: 7px 9px;">
      <h4 style="margin: 0 0 2px 0; font-size: 7.8pt; color: #065f46; font-weight: 800;">📋 CRM Monthly Subscription: Based on Plan</h4>
      <p style="font-size: 6.8pt; color: #475569; margin: 0 0 3px 0;">Ongoing CRM software access tailored to your team size & message volume:</p>
      <ul style="margin: 0; padding-left: 11px; font-size: 6.8pt; color: #334155; line-height: 1.3;">
        <li><strong>Subscription Pricing:</strong> Based on selected plan tier (Starter, Pro, Enterprise). Monthly prices tailored per business.</li>
        <li><strong>Multi-Agent Seats:</strong> Scalable agent logins with role-based permissions (Admin / Manager / Agent).</li>
        <li><strong>High-Throughput Routing:</strong> Unlimited inbound message handling with zero downtime.</li>
        <li><em>Contact our sales representative to finalize your monthly CRM plan.</em></li>
      </ul>
    </div>

    <div style="background: #f8fafc; border: 1.5px solid #cbd5e1; border-radius: 6px; padding: 7px 9px;">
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
    <span>Page 5 of 6</span>
  </div>
</div>

<!-- ================= PAGE 6 ================= -->
<div class="page">
  <div class="header-bar">
    <div class="brand-group">
      <div class="logo-box">VONE CRM</div>
      <div>
        <h2 class="brand-title">THE SALES PLAYBOOK • CLOSING GUIDE</h2>
        <p class="brand-sub">Target Niches, Pitch Scripts, Objection Handling & 5-Day Launch Roadmap</p>
      </div>
    </div>
    <div class="header-meta">
      <strong>Agency & Reseller Playbook</strong><br>
      High-Conversion Framework
    </div>
  </div>

  <div>
    <span class="pill-tag">Sales Execution Guide</span>
    <h1 class="hero-h1">How to Pitch, Demo & Close Clients For This Software</h1>
    <p class="hero-lead">Proven script and step-by-step objection handling to close deals from ₹3,000 to ₹6,000 setup + plan subscription.</p>
  </div>

  <!-- Pitch script -->
  <div class="script-card">
    <strong>📞 The 3-Minute Elevator Pitch Script (Use in Cold Calls / Meetings):</strong><br>
    <em>"Hi [Business Owner Name], did you know that 85% of customer inquiries drop off because staff take more than 15 minutes to reply on WhatsApp? Right now, your team is probably juggling multiple phones or using normal WhatsApp which risks getting your business number banned permanently.<br>
    We provide the <strong>Official Meta Cloud API WhatsApp CRM</strong> where your entire team uses <strong>one official verified number</strong>, an <strong>AI bot replies in 2 seconds 24/7</strong>, and you can broadcast offers to <strong>10,000+ customers with a 98% open rate</strong>. Can I send a quick interactive demo to your WhatsApp right now?"</em>
  </div>

  <!-- 60s demo trick -->
  <div class="demo-trick">
    <strong style="color: #065f46;">🔥 The "60-Second WhatsApp Test" That Closes 8 Out of 10 Deals:</strong><br>
    During your call or meeting, ask the client: <em>"Pick up your phone and WhatsApp the word 'DEMO' to our official number right now."</em> When they message, the AI immediately replies with their name, triggers a 3-button interactive menu, and shows a product catalog. The client experiences the speed firsthand and immediately understands the value.
  </div>

  <h3 style="font-size: 8.2pt; font-weight: 800; color: #0f172a; margin: 5px 0 2px 0;">Battle-Tested Objection Handling</h3>
  <div class="grid-2">
    <div class="obj-card">
      <div class="obj-q">❌ "Why not use normal WhatsApp Business app for free?"</div>
      <div class="obj-a">
        <strong>The Answer:</strong> <em>"Normal WhatsApp is built for single individuals. If 3 agents reply from different devices, you have no chat history, no analytics, and if you send 300 bulk messages, Meta will permanently ban your number. With our Official API, your number is 100% ban-proof, all 5 of your agents share one number, and you get complete management tracking."</em>
      </div>
    </div>

    <div class="obj-card">
      <div class="obj-q">❌ "Is it difficult to set up and train my staff?"</div>
      <div class="obj-a">
        <strong>The Answer:</strong> <em>"Not at all. We handle the entire Meta verification, template submission, and number linking for you. The dashboard looks just like WhatsApp Web, so your team already knows how to use it. They will be up and running in under 20 minutes."</em>
      </div>
    </div>
  </div>

  <!-- Roadmap Timeline -->
  <h3 style="font-size: 8.2pt; font-weight: 800; color: #0f172a; margin: 6px 0 2px 0;">Fast 5-Day Client Onboarding & Launch Roadmap</h3>
  <div class="timeline-row">
    <div class="timeline-step">
      <div class="t-num">1</div>
      <div class="t-title">Day 1: Discovery</div>
      <div class="t-desc">Collect business documents & select official phone number.</div>
    </div>
    <div class="timeline-step">
      <div class="t-num">2</div>
      <div class="t-title">Day 2: Meta Setup</div>
      <div class="t-desc">Business Manager verification & WABA API connection.</div>
    </div>
    <div class="timeline-step">
      <div class="t-num">3</div>
      <div class="t-title">Day 3: Bot & AI</div>
      <div class="t-desc">Train AI with business FAQs and build chatbot flow.</div>
    </div>
    <div class="timeline-step">
      <div class="t-num">4</div>
      <div class="t-title">Day 4: Team Invite</div>
      <div class="t-desc">Add team agents, test live routing, assign roles.</div>
    </div>
    <div class="timeline-step">
      <div class="t-num">5</div>
      <div class="t-title">Day 5: Go Live!</div>
      <div class="t-desc">Launch first broadcast campaign and track live sales.</div>
    </div>
  </div>

  <!-- Proposal Sign-off -->
  <div class="sign-grid">
    <div>
      <strong style="font-size: 7.8pt; color: #0f172a;">Prepared For Client:</strong><br>
      <span style="font-size: 6.8pt; color: #64748b;">Client Name / Business Name: _________________________</span><br>
      <span style="font-size: 6.8pt; color: #64748b;">Phone / WhatsApp: __________________________________</span><br>
      <div class="sign-line">Client Authorized Signature & Stamp</div>
    </div>
    <div>
      <strong style="font-size: 7.8pt; color: #0f172a;">Solution Provider:</strong><br>
      <span style="font-size: 7.8pt; color: #0f172a; font-weight: 700;">VONE DIGITALS WhatsApp CRM Team</span><br>
      <span style="font-size: 6.8pt; color: #64748b;">Platform URL: https://vonecrm.vonedigitals.com</span><br>
      <div class="sign-line">Authorized Solution Partner Signature</div>
    </div>
  </div>

  <div class="footer-bar">
    <span>VONE DIGITALS CRM • Enterprise WhatsApp Solutions</span>
    <span class="footer-badge">OFFICIAL CLIENT PROPOSAL</span>
    <span>Page 6 of 6</span>
  </div>
</div>

</body>
</html>
`;

fs.writeFileSync(htmlPath, htmlContent, 'utf8');
console.log('✓ Created enhanced sales_proposal_catalog.html');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
console.log('Generating PDF via Chrome Headless...');

try {
  execSync(`"${chromePath}" --headless=new --no-sandbox --disable-gpu --run-all-compositor-stages-before-draw --print-to-pdf="${pdfPath}" --no-pdf-header-footer "${htmlPath}"`, { stdio: 'inherit' });
  const stats = fs.statSync(pdfPath);
  console.log(`✓ Successfully generated PDF: ${pdfPath}`);
  console.log(`✓ PDF Size: ${(stats.size / 1024).toFixed(1)} KB`);

  // Also copy to Desktop
  const desktopPdf = path.join(process.env.USERPROFILE, 'Desktop', 'VONE_WhatsApp_CRM_Client_Proposal_And_Sales_Guide.pdf');
  fs.copyFileSync(pdfPath, desktopPdf);
  console.log(`✓ Synced to Desktop: ${desktopPdf}`);
} catch (err) {
  console.error('Error generating PDF:', err.message);
  process.exit(1);
}
