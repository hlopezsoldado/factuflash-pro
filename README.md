<div align="center">
  <img src="./logo-factuflash.png" alt="FactuFlash PRO Logo" width="380" />
  <h3>Full-Stack Invoicing & Quoting PWA</h3>
  <p>
    <a href="https://factuflash-pro.onrender.com" target="_blank">
      <img src="https://img.shields.io/badge/Live_Demo-Render-46E3B7?style=for-the-badge&logo=render&logoColor=0d1117" alt="Live Demo" />
    </a>
    <a href="https://github.com/hlopezsoldado/factuflash-pro" target="_blank">
      <img src="https://img.shields.io/badge/Source_Code-GitHub-181717?style=for-the-badge&logo=github&logoColor=white" alt="GitHub Repo" />
    </a>
    <a href="https://www.linkedin.com/in/hugo-l%C3%B3pez-soldado-398405450" target="_blank">
      <img src="https://img.shields.io/badge/LinkedIn-0A66C2?style=for-the-badge&logo=linkedin&logoColor=white" alt="LinkedIn" />
    </a>
  </p>
</div>

<br/>

---

## 📋 Project Overview

**FactuFlash PRO v2.0** is an autonomous full-stack web application and **Progressive Web App (PWA)** designed for freelancers and SMEs to create, manage, and export professional invoices and quotes in real time.

Built with a **fault-tolerant hybrid persistence engine**, it automatically connects to **MySQL** when available or seamlessly falls back to an **atomic JSON storage engine**, ensuring zero-friction deployment across local environments and cloud platforms.

---

## 🚀 Key Features

<table>
  <tr>
    <td width="50%" valign="top">
      <h4>🧾 Invoicing & Real-Time A4 Preview</h4>
      <ul>
        <li><b>Live Document Builder:</b> Instant A4 preview with automatic calculation of taxable base, global discounts, VAT (IVA), IRPF tax withholdings, and IBAN details.</li>
        <li><b>1-Click Quote-to-Invoice:</b> Convert approved quotes into formal invoices with automatic numbering suggestions.</li>
        <li><b>High-Resolution PDF Export:</b> Client-side A4 PDF rendering via <code>html2pdf.js</code>.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h4>📊 Financial Dashboard & Persistence</h4>
      <ul>
        <li><b>Hybrid Storage Engine:</b> Dual support for <b>MySQL</b> and crash-safe atomic JSON writes (<code>.tmp</code> + rename).</li>
        <li><b>Real-Time Metrics:</b> Live tracking of collected revenue, pending payments, and quoted amounts with instant search & filtering.</li>
        <li><b>Client Directory & Backups:</b> Auto-saved client profiles, continuous draft autosave, and 1-click JSON database backups.</li>
      </ul>
    </td>
  </tr>
</table>

---

## 🛠️ Tech Stack

<div align="center">
  <img src="https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/Express.js-000000?style=for-the-badge&logo=express&logoColor=white" alt="Express" />
  <img src="https://img.shields.io/badge/MySQL-4479A1?style=for-the-badge&logo=mysql&logoColor=white" alt="MySQL" />
  <img src="https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black" alt="JavaScript" />
  <img src="https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white" alt="HTML5" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/PWA-5A0FC8?style=for-the-badge&logo=pwa&logoColor=white" alt="PWA" />
</div>

---

## 🔒 Security & Engineering Highlights

- **Authentication & Hashing:** User registration and login protected with `bcryptjs` password hashing.
- **XSS & Header Hardening:** Strict HTML escaping on dynamic user inputs alongside `X-Content-Type-Options` and `X-Frame-Options` security headers.
- **Offline-First PWA:** Custom Service Worker caching static assets for uninterrupted offline usage and automatic API pass-through.

---

## 💻 Local Installation & Quick Start

<ol>
  <li>
    <b>Clone the repository:</b>
    <pre><code>git clone https://github.com/hlopezsoldado/factuflash-pro.git
cd factuflash-pro</code></pre>
  </li>
  <li>
    <b>Install dependencies and run:</b>
    <pre><code>npm install
npm start</code></pre>
    <i>(On Windows, you can also double-click <code>INICIAR_FACTUFLASH.bat</code> for automated setup and browser launch).</i>
  </li>
  <li>
    <b>Open in browser:</b> Navigate to <code>http://localhost:3000</code>.
  </li>
</ol>

---

## 👨‍💻 Author

Developed by **[Hugo López Soldado](https://github.com/hlopezsoldado)** — Multiplatform Application Development (DAM) @ Institut Nicolau Copèrnic (Terrassa, Spain).

<div align="center">
  <img src="https://capsule-render.vercel.app/api?type=waving&color=0:818cf8,50:4f46e5,100:0d1117&height=110&section=footer" width="100%" />
</div>
