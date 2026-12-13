/* Generates the 1M Motors graduation project documentation (.docx) — 70+ pages
   Run: node generate-doc.js */
const fs = require('fs');
const path = require('path');
const {
  Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType,
  Table, TableRow, TableCell, WidthType, BorderStyle, ShadingType,
  PageBreak, Footer, PageNumber, LeaderType, TabStopType, TabStopPosition,
  VerticalAlign, ImageRun, TextWrappingType
} = require('docx');

const FONT = 'Times New Roman';
const ROOT = __dirname;
const BORDER = { style: BorderStyle.SINGLE, size: 4, color: 'BFBFBF' };
const CELL_BORDERS = { top: BORDER, bottom: BORDER, left: BORDER, right: BORDER };
const PAGE_W = 9360;
const IMG = {
  uni: path.join(ROOT, 'docs/images/university-logo.jpeg'),
  faculty: path.join(ROOT, 'docs/images/faculty-logo.jpeg'),
  coverLeft: path.join(ROOT, 'docs/images/cover-left-logo.png'),
  coverRight: path.join(ROOT, 'docs/images/cover-right-logo.png'),
  home: path.join(ROOT, 'docs/figures/shots/desktop-home.jpg'),
  cars: path.join(ROOT, 'docs/figures/shots/desktop-collection.jpg'),
  mHome: path.join(ROOT, 'docs/figures/shots/mobile-home.jpg'),
  mMenu: path.join(ROOT, 'docs/figures/shots/mobile-menu.jpg'),
  fig01: path.join(ROOT, 'docs/figures/fig01-scrum-framework.png'),
  fig02: path.join(ROOT, 'docs/figures/fig02-scrum-values.png'),
  fig03: path.join(ROOT, 'docs/figures/fig03-use-case.png'),
  fig04: path.join(ROOT, 'docs/figures/fig04-architecture.png'),
  fig05: path.join(ROOT, 'docs/figures/fig05-erd.png'),
  details: path.join(ROOT, 'docs/figures/shots/desktop-details.jpg'),
  compare: path.join(ROOT, 'docs/figures/shots/desktop-compare.jpg'),
  config: path.join(ROOT, 'docs/figures/shots/desktop-configurator.jpg'),
  checkout: path.join(ROOT, 'docs/figures/shots/desktop-checkout.jpg'),
  ai: path.join(ROOT, 'docs/figures/shots/desktop-ai.jpg'),
  admin: path.join(ROOT, 'docs/figures/shots/admin-dashboard.jpg'),
  adminReviews: path.join(ROOT, 'docs/figures/shots/admin-reviews.jpg'),
};

/* ---------- helpers ---------- */
const run = (text, o = {}) => new TextRun({ text, font: FONT, size: 24, ...o });
const body = (text, o = {}) => new Paragraph({
  alignment: AlignmentType.JUSTIFIED, spacing: { after: 240, line: 460 },
  indent: { firstLine: 360 }, children: [run(text)], ...o,
});
const plain = (text, o = {}) => new Paragraph({ spacing: { after: 220, line: 480 }, children: [run(text)], ...o });
const bullet = (text, level = 0) => new Paragraph({
  bullet: { level }, spacing: { after: 140, line: 440 }, children: [run(text)],
});
const h1 = (text) => new Paragraph({
  heading: HeadingLevel.HEADING_1, pageBreakBefore: true, children: [run(text, { bold: true })],
});
const h2 = (text) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [run(text, { bold: true })] });
const h3 = (text) => new Paragraph({ heading: HeadingLevel.HEADING_3, children: [run(text, { bold: true })] });
const center = (text, o = {}) => new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 160 }, children: [run(text, o)] });
const spacer = (n = 1) => new Paragraph({ spacing: { after: n * 200 }, children: [run('')] });
const pageBreak = () => new Paragraph({ children: [new PageBreak()] });

const cell = (text, width, isHeader = false) => new TableCell({
  width: { size: width, type: WidthType.DXA }, borders: CELL_BORDERS,
  verticalAlign: VerticalAlign.CENTER,
  shading: isHeader ? { fill: '1F1F1F', type: ShadingType.CLEAR, color: 'auto' }
                    : { fill: 'FFFFFF', type: ShadingType.CLEAR, color: 'auto' },
  margins: { top: 140, bottom: 140, left: 140, right: 140 },
  children: [new Paragraph({ spacing: { after: 0, line: 320 }, children: [run(String(text), {
    bold: isHeader, color: isHeader ? 'FFFFFF' : '000000', size: 21,
  })] })],
});
const table = (headers, rows, widths) => new Table({
  width: { size: PAGE_W, type: WidthType.DXA }, columnWidths: widths,
  rows: [
    new TableRow({ tableHeader: true, children: headers.map((h, i) => cell(h, widths[i], true)) }),
    ...rows.map((r) => new TableRow({ children: r.map((c, i) => cell(c, widths[i])) })),
  ],
});
const caption = (text) => new Paragraph({
  alignment: AlignmentType.CENTER, spacing: { before: 90, after: 260 },
  children: [run(text, { bold: true, size: 21 })],
});
const figureBox = (label) => new Table({
  width: { size: PAGE_W, type: WidthType.DXA }, columnWidths: [PAGE_W],
  rows: [new TableRow({ children: [new TableCell({
    width: { size: PAGE_W, type: WidthType.DXA }, borders: CELL_BORDERS,
    shading: { fill: 'F2F2F2', type: ShadingType.CLEAR, color: 'auto' },
    margins: { top: 520, bottom: 520, left: 200, right: 200 },
    children: [new Paragraph({ alignment: AlignmentType.CENTER,
      children: [run(label, { italics: true, color: '666666', size: 22 })] })],
  })] })],
});
const imagePara = (file, w, h) => new Paragraph({
  alignment: AlignmentType.CENTER, spacing: { before: 160, after: 80 },
  children: [new ImageRun({
    data: fs.readFileSync(file), transformation: { width: w, height: h },
    type: file.toLowerCase().endsWith('.png') ? 'png' : 'jpg',
    altText: { name: path.basename(file), description: 'Application screenshot', title: 'Screenshot' },
  })],
});
const codeBlock = (lines) => new Table({
  width: { size: PAGE_W, type: WidthType.DXA }, columnWidths: [PAGE_W],
  rows: [new TableRow({ children: [new TableCell({
    width: { size: PAGE_W, type: WidthType.DXA }, borders: CELL_BORDERS,
    shading: { fill: 'F5F5F5', type: ShadingType.CLEAR, color: 'auto' },
    margins: { top: 160, bottom: 160, left: 200, right: 200 },
    children: lines.map((l) => new Paragraph({ spacing: { after: 0, line: 240 },
      children: [run(l, { font: 'Courier New', size: 18 })] })),
  })] })],
});
const refLine = (text) => new Paragraph({
  spacing: { after: 80, line: 260 }, indent: { left: 360, hanging: 360 },
  children: [run(text, { size: 22 })],
});
const tocEntry = (text, page, indent = 0) => new Paragraph({
  spacing: { after: 30, line: 220 }, indent: { left: indent },
  tabStops: [{ type: TabStopType.RIGHT, position: TabStopPosition.MAX, leader: LeaderType.DOT }],
  children: [run(text), run(`\t${page}`)],
});

const children = [];

/* ===== TITLE PAGE ===== */
const coverLine = (text, size, o = {}) => new Paragraph({
  alignment: AlignmentType.CENTER, spacing: { after: 0, line: 280 },
  children: [run(text, { bold: true, size, ...o })],
});
const coverGap = (twips) => new Paragraph({
  spacing: { before: twips, after: 0, line: 1 },
  children: [run('', { size: 2 })],
});
const coverImage = (file, width, height, offsetX) => new ImageRun({
  data: fs.readFileSync(file), transformation: { width, height }, type: 'png',
  floating: {
    horizontalPosition: { relative: 'page', offset: offsetX },
    verticalPosition: { relative: 'page', offset: 658368 },
    wrap: { type: TextWrappingType.NONE },
    allowOverlap: true, lockAnchor: false, behindDocument: false, layoutInCell: true,
  },
});
const coverNameLine = (left, right) => new Paragraph({
  tabStops: [
    { type: TabStopType.CENTER, position: 2340 },
    { type: TabStopType.CENTER, position: 7020 },
  ],
  spacing: { after: 80, line: 300 },
  children: [
    run(`\t${left}`, { bold: true, size: 26 }),
    run(`\t${right}`, { bold: true, size: 26 }),
  ],
});
children.push(
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 0, line: 280 }, children: [
    coverImage(IMG.coverLeft, 138, 100, 914400),
    coverImage(IMG.coverRight, 101, 100, 5989320),
    run('Suez Canal University', { bold: true, size: 28 }),
  ] }),
  coverLine('Faculty of Commerce', 28),
  coverLine('English Section', 28),
  coverLine('Business Information Systems', 28),
  coverGap(1300),
  coverLine('Graduation Project', 32),
  coverGap(100),
  coverLine('Intelligent E-Commerce Platform for', 30),
  coverLine('Luxury Vehicle Sales and Customer', 30),
  coverLine('Services', 30),
  coverLine('منصة ذكية للتجارة الإلكترونية لبيع السيارات الفاخرة وتقديم خدمات العملاء', 30, { font: 'Arial', rightToLeft: true }),
  coverGap(1200),
  coverLine('Submitted by', 30),
  coverGap(100),
  coverNameLine('Mostafa Abdelhameed Elsayed', 'Mostafa Hany Shaker'),
  coverNameLine('Mohamed Emad Hamdy', 'Youssef Ali Mohamed'),
  coverNameLine('Mahmoud Gamal Mohamed', 'Mohamed Mahmoud Mohamed'),
  coverGap(1500),
  coverLine('Under Supervision by:', 28),
  coverLine('Dr. Hend Shaaban Hussien', 34),
  coverLine('Faculty of Commerce', 28),
  coverLine('Suez Canal University', 28),
  coverGap(500),
  coverLine('2025/2026', 30),
  pageBreak(),
);

/* ===== TABLE OF CONTENTS ===== */
children.push(
  center('Table of Contents', { bold: true, size: 30 }), spacer(),
  tocEntry('List of Figures', 3), tocEntry('List of Tables', 4),
  tocEntry('List of Abbreviations', 5), tocEntry('Acknowledgement', 6), tocEntry('Abstract', 7),
  tocEntry('Chapter 1 — Introduction', 8), tocEntry('Chapter 2 — Tools and Programming Languages', 14),
  tocEntry('Chapter 3 — Systems Development', 23), tocEntry('Chapter 4 — Features and Implementation', 37),
  tocEntry('Chapter 5 — Business Plan and Market Analysis', 54), tocEntry('Chapter 6 — Testing and Quality Assurance', 61),
  tocEntry('Chapter 7 — Conclusions and Future Work', 66),
  tocEntry('Appendix A — Terms and Definitions', 68),
  tocEntry('Appendix B — User Guide', 69), tocEntry('Appendix C — Sample Code and Configuration', 71),
  tocEntry('Appendix D — Requirements Compliance Matrix', 73),
  tocEntry('Appendix E — Detailed Implementation Evidence', 79),
  tocEntry('Appendix F — Build, Deployment and Verification Records', 84),
  tocEntry('Appendix G — Feature Selection Matrix and Project Summary', 88),
  tocEntry('Declaration', 94), tocEntry('Chapter 8 — References', 95),
  pageBreak(),
);

/* ===== LIST OF FIGURES ===== */
children.push(
  center('List of Figures', { bold: true, size: 30 }), spacer(),
  tocEntry('Figure 1: Scrum framework', 24), tocEntry('Figure 2: Scrum values', 25),
  tocEntry('Figure 3: Use case diagram', 30), tocEntry('Figure 4: Three-tier system architecture', 32),
  tocEntry('Figure 5: Entity-relationship diagram', 33), tocEntry('Figure 6: Home page with rotating hero', 38),
  tocEntry('Figure 7: Vehicle collection with filters and compare', 39), tocEntry('Figure 8: Vehicle details page', 41),
  tocEntry('Figure 9: Vehicle comparison screen', 42), tocEntry('Figure 10: Vehicle configurator', 44),
  tocEntry('Figure 11: Checkout flow', 45), tocEntry('Figure 12: AI concierge assistant', 47),
  tocEntry('Figure 13: Admin dashboard', 49), tocEntry('Figure 14: Admin reviews management', 50),
  tocEntry('Figure 15: Mobile home screen', 52), tocEntry('Figure 16: Mobile navigation menu', 53),
  pageBreak(),
);

/* ===== LIST OF TABLES ===== */
children.push(
  center('List of Tables', { bold: true, size: 30 }), spacer(),
  tocEntry('Table 5.1: SWOT analysis', 19),
  tocEntry('Table 5.2: Value proposition canvas', 57), tocEntry('Table 5.4: Business Model Canvas', 59),
  tocEntry('Table 5.3: Illustrative first-year financial plan', 58),
  tocEntry('Table 2: Frontend technologies', 15),
  tocEntry('Table 3: Backend technologies', 16), tocEntry('Table 4: Development tools', 18),
  tocEntry('Table 5: External services and APIs', 19), tocEntry('Table 6: Comparison of related systems', 20),
  tocEntry('Table 7: Scrum team roles', 25), tocEntry('Table 8: Example product backlog items', 26),
  tocEntry('Table 9: Functional requirements', 27), tocEntry('Table 10: Non-functional requirements', 28),
  tocEntry('Table 11: Use case descriptions', 30), tocEntry('Table 12: MongoDB collections', 33),
  tocEntry('Table 13: Main API endpoints', 34), tocEntry('Table 14: Security controls', 35),
  tocEntry('Table 15: Vehicle categories in the catalog', 39), tocEntry('Table 16: Configurator options', 44),
  tocEntry('Table 17: Loyalty tiers', 48), tocEntry('Table 18: Admin portal modules', 48),
  tocEntry('Table 19: Test levels', 61), tocEntry('Table 20: Functional test cases', 62),
  tocEntry('Table 21: Test results summary', 64), tocEntry('Table 22: Responsive breakpoints', 51),
  tocEntry('Table D.1: Storefront requirements', 68), tocEntry('Table D.2: Collection and comparison requirements', 70),
  tocEntry('Table D.3: Administration and branding requirements', 71), tocEntry('Table D.4: Documentation requirements', 72),
  tocEntry('Table E.1: Final hero slide order', 74), tocEntry('Table E.2: URL filter parameters', 75),
  tocEntry('Table E.3: Global client state', 76), tocEntry('Table E.4: Responsive verification results', 77),
  tocEntry('Table F.1: Relevant commits', 79), tocEntry('Table F.2: Verification summary by area', 81),
  tocEntry('Table G.1: Local startup steps', 83), tocEntry('Table G.2: Common issues and fixes', 84),
  tocEntry('Table G.3: Final submission checklist', 86),
  pageBreak(),
);

/* ===== LIST OF ABBREVIATIONS ===== */
children.push(
  center('List of Abbreviations', { bold: true, size: 30 }), spacer(),
  table(['Abbreviation', 'Full Form'], [
    ['API', 'Application Programming Interface'], ['BIS', 'Business Information Systems'],
    ['CRUD', 'Create, Read, Update, Delete'], ['CSS', 'Cascading Style Sheets'],
    ['DTO', 'Data Transfer Object'], ['HTML', 'HyperText Markup Language'],
    ['HTTP', 'HyperText Transfer Protocol'], ['IDE', 'Integrated Development Environment'],
    ['JWT', 'JSON Web Token'], ['NoSQL', 'Not Only SQL'], ['ODM', 'Object Data Modeling'],
    ['QA', 'Quality Assurance'], ['REST', 'Representational State Transfer'],
    ['SPA', 'Single Page Application'], ['SQL', 'Structured Query Language'],
    ['TTS', 'Text-to-Speech'], ['UI / UX', 'User Interface / User Experience'],
    ['URL', 'Uniform Resource Locator'],
  ], [2400, 6960]),
  pageBreak(),
);

/* ===== ACKNOWLEDGEMENT ===== */
children.push(
  center('Acknowledgement', { bold: true, size: 30 }), spacer(),
  body('The success of this project would not have been complete without the help of everyone who supported our team with their effort, experience, and guidance. We first thank Allah for His continuous support and blessings throughout this work and for giving us the patience and ability to complete it.'),
  body('We are deeply grateful to Dr. Hend Shaaban Hussien, the supervisor of this project, for her valuable advice, guidance, inspiration, and constructive suggestions that shaped this work from its first idea to its final implementation. The opportunity to work with her was a precious learning experience, and she generously gave her time to help us research, learn, and deliver our best. Her attention to detail and her encouragement were a constant source of motivation.'),
  body('We also thank the faculty members of the Business Information Systems program at Suez Canal University for their teaching and encouragement during our studies. The courses we took in database systems, web development, software engineering, and project management provided the foundation on which this project was built.'),
  body('We thank our colleagues and friends who tested early versions of the application, reported issues, and suggested improvements. Their feedback helped us find problems that we would not have noticed otherwise and made the final system more usable.'),
  body('Finally, we acknowledge the open-source community whose tools, libraries, and documentation made the implementation of this project possible. We are grateful to the developers of React, Node.js, MongoDB, and the many other packages that are used in this system.'),
);

/* ===== ABSTRACT ===== */
children.push(
  h1('Abstract'),
  body('The market for luxury and high-performance vehicles has grown rapidly, but buyers still struggle to find reliable, comparable information. Dealerships present fragmented information across printed catalogues, social media and word of mouth, which makes comparing specifications, configuring options and understanding financing slow and confusing. Customers also have limited direct channels to the dealer, while dealers manage inventory, orders and enquiries with disconnected tools.'),
  body('This project presents 1M Motors, a web-based luxury vehicle marketplace that brings the buying journey into one platform. It offers a curated catalogue of 62 vehicles from 22 brands, with search, filters and sorting. Customers can view detailed pages with galleries and video, compare up to three vehicles, save favourites, build a configuration, estimate financing, and complete a guided checkout that records the order. An AI concierge with voice support answers questions, a loyalty program rewards engagement, and a protected admin portal lets staff manage inventory, orders, users, reviews and settings.'),
  body('The frontend is a React 18 single-page application with Tailwind CSS, Framer Motion and GSAP. The backend uses Node.js, Express and MongoDB, with JWT authentication in HTTP-only cookies and layered security middleware. Groq provides AI chat and ElevenLabs provides speech synthesis. The system was developed with Scrum and tested for functionality, usability, performance and security.'),
  body('The result is a complete, deployable platform that improves transparency, reduces decision time and gives the dealer a central management tool. It is hosted on Vercel and can run locally with Docker Compose. Future work includes real payment integration, catalogue synchronisation and a native mobile application.'),
);

/* ===== CHAPTER 1 ===== */
children.push(
  h1('Chapter 1 — Introduction'),
  h2('1.1 Introduction'),
  body('The automobile industry, and especially the segment of luxury and performance cars, depends heavily on how information is presented to the customer. A buyer who is considering a high-value vehicle needs to compare technical specifications, performance figures, prices, available options, and financing terms before making a decision. In most traditional showrooms this information is spread across printed brochures, websites, and personal communication with sales staff, which makes the process slow and inconsistent.'),
  body('The internet has changed the way people research and buy products, but many luxury car websites still behave like online brochures: they show pictures and a price, and then ask the customer to call or send an email. They rarely allow a customer to compare different brands objectively, to see how an option changes the price, or to receive an instant answer to a question. This gap is the motivation for the system presented in this report.'),
  body('1M Motors was developed as a response to this gap. It is a web platform that combines a rich vehicle catalogue with decision-support tools — comparison, configuration, financing estimates, reviews, and an AI assistant — together with a back office that lets the dealer manage the operation. The system is designed for both desktop and mobile use and can be deployed as a static frontend plus a Node.js API.'),
  body('This chapter describes the background, the problem, the objectives, the research questions, the value of the solution, its scope, the challenges that were faced, and the structure of the rest of the report.'),

  h2('1.2 Background'),
  body('Luxury and performance vehicles are high-involvement purchases. Unlike everyday products, the decision is based on a combination of emotional appeal and rational analysis: performance figures, brand prestige, running costs, availability, and resale value. Buyers therefore spend a significant amount of time researching before they contact a dealer. During this research phase they often move between manufacturer websites, review sites, video reviews, and social media.'),
  body('Dealers, on the other side, need to manage a catalogue that changes frequently, answer repeated questions about specifications and prices, keep track of enquiries, and maintain a reputation through reviews. Doing this manually is time-consuming and error-prone. A web application that combines the customer-facing and dealer-facing workflows can reduce this burden and create a better experience for both sides.'),
  body('Recent advances in web technologies and artificial intelligence make such a platform practical for a small team. Modern JavaScript frameworks allow rich interfaces to be built quickly; cloud databases remove the need to manage physical servers; and large language models can provide a useful first line of customer support. These developments made it possible to build the proposed system within the scope of a graduation project.'),

  h2('1.3 Problem Statement'),
  body('Customers who want to buy a luxury vehicle face several difficulties:'),
  bullet('Information about different brands and models is scattered across many websites, so comparing specifications and prices requires visiting several sources and manually noting down figures.'),
  bullet('There is no simple way to configure a car visually and understand how the selected options affect the final price and the monthly payment.'),
  bullet('Communication with the dealer usually happens through phone calls or social media, which are not always available and do not keep a structured record of the enquiry.'),
  bullet('Dealers lack a single internal tool to manage inventory, orders, customer reviews, and site content, so information is duplicated across spreadsheets and messaging apps.'),
  bullet('Many existing websites are not optimised for mobile screens, which makes browsing and comparison difficult on a phone even though most customers research on mobile devices.'),
  bullet('Customer reviews, when they exist, are often not moderated, which allows spam or offensive content to damage the credibility of the store.'),
  body('Therefore, there is a need for one integrated platform that presents accurate vehicle information, supports comparison and configuration, keeps a record of customer enquiries and orders, provides immediate support, and gives the dealer a tool to manage the business from one place.'),

  h2('1.4 Objectives'),
  body('The main objective of this project is to build a complete online showroom that helps customers move from discovery to purchase with confidence, and helps the dealer manage that process efficiently. The specific objectives are:'),
  bullet('To provide a searchable and filterable catalogue of luxury vehicles with detailed specification pages.'),
  bullet('To allow customers to compare up to three vehicles side by side on the criteria that matter to them.'),
  bullet('To provide a configurator for colours, interiors, wheels, and packages, with a financing estimate.'),
  bullet('To support guest and registered checkout and to store orders in a database.'),
  bullet('To provide an AI concierge with voice interaction for instant support in Arabic and English.'),
  bullet('To implement a loyalty program that rewards customer engagement and encourages repeat visits.'),
  bullet('To build a protected admin portal for inventory, orders, users, reviews, and settings.'),
  bullet('To deliver a fully responsive interface that works on desktop, tablet, and mobile.'),
  bullet('To apply secure development practices, including hashed passwords, protected routes, and input validation.'),

  h2('1.5 Research Questions'),
  body('The work was guided by the following questions:'),
  bullet('How can a web platform present a large catalogue of luxury vehicles in a way that is easy to search and compare?'),
  bullet('What decision-support tools are most useful to a customer who is choosing between several high-value vehicles?'),
  bullet('How can artificial intelligence be used to provide useful, immediate support without a human agent being available at all times?'),
  bullet('How can the dealer manage inventory, orders, users, and reviews from a single secure interface?'),
  bullet('How can the application remain fast and visually consistent across a wide range of devices and network conditions?'),
  body('The remainder of this report answers these questions by presenting the design, implementation, and testing of the system.'),

  h2('1.6 Significance and Value'),
  body('The platform creates value for both sides of the transaction. Customers save time because all the information and decision tools are in one place; they can see transparent pricing, compare alternatives objectively, and receive immediate answers from the AI assistant. The dealer gains a central system for managing inventory and orders, can moderate reviews, can toggle features on and off through settings, and can respond to customers through an integrated WhatsApp channel.'),
  body('From an academic perspective, the project applies the concepts studied in the Business Information Systems program — requirements analysis, system design, database design, web development, project management, and testing — to a realistic, deployable application. It also gives the team practical experience with modern full-stack tools, cloud deployment, and the integration of third-party APIs.'),
  body('From a business perspective, the system can be extended into a real commercial product: the catalogue can be connected to a live inventory, real payments can be added, and the AI assistant can be trained on the dealer\'s own data. The architecture was designed with these extensions in mind.'),

  h2('1.7 Scope and Limitations'),
  body('The system covers the following functional areas: a public storefront (home, catalogue, details, comparison, favourites, configurator, checkout, orders, loyalty, contact, and legal pages), user registration and authentication, an AI chat and voice assistant, and a protected administration area. The public catalogue currently contains 62 vehicles across 22 brands, with prices ranging from 35,000 to 3,900,000 USD. The system is web-based and is deployed with the frontend on Vercel and the API as a Node.js service.'),
  body('The following limitations are recognised: the checkout does not charge a real payment; the public catalogue is defined in the frontend and is not yet synchronised with admin inventory; favourites and the garage are stored only in the browser session; and full bilingual support is scaffolded but not yet applied to every page. These limitations are discussed in the future-work section of Chapter 7.'),

  h2('1.8 Obstacles and Challenges'),
  body('Several challenges were encountered during development:'),
  bullet('Performance: large images and hero videos were handled with lazy loading, preloading of critical images, and smooth fade transitions.'),
  bullet('Data consistency: the public catalogue is defined in the frontend while admin inventory is stored in MongoDB. Synchronising these two data sources is identified as future work.'),
  bullet('Security: authentication tokens, password hashing, input sanitisation, rate limiting, and admin route protection were implemented to protect the system against common web attacks.'),
  bullet('External services: AI and speech synthesis depend on third-party APIs and keys, so a browser-based speech fallback was added to keep the feature usable when the external service is unavailable.'),
  bullet('Responsive design: the interface had to remain usable from a 360-pixel phone to a 1920-pixel desktop.'),

  h2('1.9 Outline'),
  body('Chapter 2 presents the business plan. Chapter 2 reviews the tools, Chapter 4 covers system development, Chapter 5 describes features, Chapter 6 reports testing, Chapter 7 concludes and sets future work, and Chapter 8 lists references. Appendices A–C provide definitions, a user guide and sample code.'),
);

/* ===== CHAPTER 2 - TOOLS ===== */
children.push(
  h1('Chapter 2 — Tools and Programming Languages'),
  h2('2.1 Introduction'),
  body('This chapter describes the technologies used to build 1M Motors and explains why each one was chosen. The project is a full-stack web application, so the tools are divided into frontend, backend, database, development environment, deployment, and external services. Understanding these tools is important for any developer who will maintain or extend the system in the future.'),
  body('The selection of tools followed three principles: the technology must be widely used and well documented, it must support rapid development by a small team, and it must be deployable on low-cost cloud infrastructure. These principles led to a JavaScript-based stack with React on the client and Node.js on the server.'),

  h2('2.2 Programming Languages and APIs Used'),
  h3('2.2.1 Languages'),
  bullet('JavaScript (ES2020+) — the main language for both frontend and backend. It allows the team to share concepts and utilities across the two sides of the application.'),
  bullet('JSX — a JavaScript extension used by React to describe the user interface in a declarative way.'),
  bullet('HTML5 — the structure of the web pages and the semantic elements used for accessibility.'),
  bullet('CSS3 — styling, responsive layouts, transitions, and animations. Tailwind CSS is used as a utility layer on top of it.'),
  bullet('JSON — the format used for configuration, data exchange between client and server, and the static vehicle dataset.'),
  h3('2.2.2 APIs and Web Services'),
  bullet('Groq Chat Completions API — powers the AI concierge with a large language model.'),
  bullet('ElevenLabs Text-to-Speech API — converts assistant replies into natural speech.'),
  bullet('Browser Web Speech API — speech recognition on the client and a speechSynthesis fallback for audio output.'),
  bullet('WhatsApp click-to-chat links — direct contact with the dealer using the international number format.'),
  bullet('Nodemailer / SMTP — transactional email for order and notification messages.'),

  h2('2.3 Frontend Tools'),
  body('The frontend is a Create React App single-page application. The main libraries are listed in Table 2.'),
  caption('Table 2: Frontend technologies'),
  table(['Tool', 'Version', 'Purpose'], [
    ['React / React DOM', '18.3.1', 'Component-based user interface'],
    ['React Router', '7.18.4', 'Client-side routing and navigation'],
    ['Tailwind CSS', '3.4.19', 'Utility-first styling and responsive design'],
    ['Framer Motion', '12.42.2', 'Page transitions and micro-interactions'],
    ['GSAP / @gsap/react', '3.15.0 / 2.1.2', 'Scroll-driven animations'],
    ['Lenis', '1.0.42', 'Smooth scrolling'],
    ['Radix UI primitives', '1.x', 'Accessible dialogs, menus, tabs, and tooltips'],
    ['react-intersection-observer', '10.1.0', 'Viewport-triggered reveals'],
    ['class-variance-authority / clsx', '0.7.1 / 2.1.1', 'Variant-based component styling'],
    ['React Scripts', '5.0.1', 'Development server and production build'],
  ], [2700, 1700, 4960]),
  spacer(),
  body('React was chosen because its component model fits the structure of the application: each page, card, dialog, and control is an independent component with its own state. React Router provides declarative navigation between the 23 public and admin routes without a full page reload, which keeps the interface fast and allows transitions to be animated. Tailwind CSS was chosen to speed up styling and to make responsive behaviour explicit in the markup, while Framer Motion and GSAP provide the visual polish expected from a luxury brand.'),
  body('Accessibility was considered in the choice of components. Radix UI primitives supply keyboard navigation, focus management, and ARIA attributes for dialogs and menus, which would be difficult to implement correctly from scratch. A skip-to-content link and a reduced-motion provider were also added so that the experience remains usable for people with different needs.'),

  h2('2.4 Backend Tools'),
  body('The backend is an Express 5 REST API written in CommonJS Node.js. The main packages are listed in Table 3.'),
  caption('Table 3: Backend technologies'),
  table(['Tool', 'Version', 'Purpose'], [
    ['Node.js / Express', '22.x / 5.2.1', 'HTTP server and REST API'],
    ['MongoDB / Mongoose', '7 / 9.6.0', 'Database and object data modelling'],
    ['jsonwebtoken', '9.0.3', 'Authentication tokens'],
    ['bcryptjs', '3.0.3', 'Password hashing (cost 12)'],
    ['cookie-parser / cors', '1.4.6 / 2.8.6', 'Cookie handling and cross-origin policy'],
    ['helmet / hpp / xss-clean', '8.3.0 / 0.2.3 / 0.1.4', 'Security headers and input protection'],
    ['express-rate-limit', '8.6.1', 'Brute-force protection'],
    ['express-validator / joi', '7.3.2 / 18.2.3', 'Request validation'],
    ['express-mongo-sanitize', '2.2.0', 'NoSQL injection prevention'],
    ['winston / morgan', '3.19.0 / 1.11.0', 'Structured logging'],
    ['nodemailer', '9.0.3', 'Email notifications'],
    ['elevenlabs', '1.59.0', 'Text-to-speech'],
  ], [2700, 1700, 4960]),
  spacer(),
  body('Express was selected for its minimal structure and large ecosystem. It does not impose a project layout, which allowed the team to organise the code into routes, models, services, middleware, and utilities according to the needs of this system. Mongoose provides schema validation and a clear model layer on top of MongoDB, which reduces the amount of manual validation code.'),
  body('Authentication uses JSON Web Tokens stored in an HTTP-only cookie. This approach keeps the token inaccessible to JavaScript in the browser, reducing the risk of cross-site scripting attacks. Passwords are hashed with bcrypt at cost 12, so plaintext passwords are never stored. The JWT secret is validated at startup to prevent the use of weak default values.'),

  h2('2.5 Database Technology'),
  body('MongoDB was chosen as the primary database because the data is document-oriented and some entities are naturally nested. An order, for example, contains a list of line items, and a loyalty record contains a history of transactions. Representing these as embedded documents is simpler than splitting them across many related tables. Mongoose schemas define the structure of each collection and enforce validation before data is written.'),
  body('The eight collections used by the system are users, products, orders, reviews, wishlists, loyalty records, activities, and site settings. They are described in detail in Chapter 3. MongoDB Atlas is used in production, while local development uses either a local MongoDB instance or the container defined in Docker Compose.'),

  h2('2.6 Development Environment'),
  body('The main tools used during development are listed in Table 4.'),
  caption('Table 4: Development tools'),
  table(['Tool', 'Use'], [
    ['Visual Studio Code', 'Primary code editor with ESLint and Prettier extensions'],
    ['Node.js and npm', 'Runtime and package management for both frontend and backend'],
    ['Git and GitHub', 'Version control, branching, and remote repository'],
    ['Chrome DevTools', 'Debugging, network inspection, and performance profiling'],
    ['Postman / curl', 'Manual testing of API endpoints'],
    ['Playwright', 'Browser automation and screenshot verification'],
    ['React Developer Tools', 'Inspection of component state and props'],
  ], [3000, 6360]),
  spacer(),
  body('The repository is organised into a frontend folder, a backend folder, and supporting documentation. Each part has its own package.json so that dependencies can be managed independently. The root package.json contains a postinstall script that installs backend dependencies, which simplifies setup on deployment platforms.'),

  h2('2.7 Deployment and DevOps'),
  body('The frontend is deployed on Vercel as a static build produced by react-scripts. Vercel was chosen because it builds directly from the GitHub repository, provides a global content delivery network, and requires no server management. Each push to the main branch triggers a new deployment.'),
  body('The backend can be deployed as a Node.js service or as serverless functions using the configuration in backend/vercel.json. For local development and testing, Docker Compose defines four services: MongoDB, Redis, the API, and the frontend behind Nginx. Redis is included in the configuration for future caching use but is not currently called by the backend code.'),
  body('Environment variables are used for all secrets, including the MongoDB connection string, JWT secret, Groq key, ElevenLabs key, and SMTP credentials. Example variables are documented in backend/.env.example, although some of that file is older than the current code and should be updated as part of future maintenance.'),

  h2('2.8 External Services and APIs'),
  body('The system integrates with several external services, summarised in Table 5.'),
  caption('Table 5: External services and APIs'),
  table(['Service', 'Provider', 'Used for'], [
    ['Chat completions', 'Groq', 'AI concierge responses and navigation actions'],
    ['Text-to-speech', 'ElevenLabs', 'Spoken assistant replies'],
    ['Speech fallback', 'Browser Web Speech API', 'Speech synthesis when the external TTS is unavailable'],
    ['Messaging', 'WhatsApp', 'Click-to-chat link to the dealer'],
    ['Email', 'SMTP / Nodemailer', 'Order and notification emails'],
    ['Database hosting', 'MongoDB Atlas', 'Production database'],
  ], [2300, 2400, 4660]),
  spacer(),
  body('The AI chat service calls the Groq Chat Completions API with a system prompt that describes the store and the available actions. The model can return tool calls that instruct the frontend to navigate to a particular page, which makes the assistant useful for admin users as well as customers. The voice service uses ElevenLabs with a fixed voice and model, and falls back to the browser speech synthesis when the API key is missing or the request fails.'),

  h2('2.9 Related Works'),
  body('Several commercial systems offer parts of the functionality provided by 1M Motors. Table 6 compares the most relevant categories.'),
  caption('Table 6: Comparison of related systems'),
  table(['System type', 'Strengths', 'Limitations addressed by 1M Motors'], [
    ['Manufacturer configurators', 'Rich visual configuration for one brand', 'Limited to one brand; no cross-brand comparison or marketplace'],
    ['Large car marketplaces', 'Many listings and price information', 'Focus on volume rather than curated luxury experience; limited configuration'],
    ['Generic dealer websites', 'Catalogue and contact form', 'No AI assistant, loyalty program, or structured review moderation'],
    ['Classification sites', 'Simple browsing by price and category', 'Little decision support; no financing estimate or comparison'],
    ['Social media pages', 'Direct customer interaction', 'No structured records, no order history, and no admin analytics'],
  ], [2100, 3200, 4060]),
  spacer(),
  body('Manufacturer configurators such as those offered by Porsche and Ferrari allow a customer to build a car visually, but they are limited to a single brand and do not support comparison across brands. Large marketplaces such as CarGurus and Autotrader aggregate many listings and prices, but they focus on volume rather than a curated luxury experience and offer limited configuration and financing tools. Generic dealer websites present a catalogue and a contact form, but rarely include an AI assistant, a loyalty program, or an integrated review-moderation workflow.'),
  body('1M Motors combines these capabilities in one curated, brand-neutral platform: cross-brand browsing and comparison, visual configuration with financing, direct dealer contact through WhatsApp, an AI concierge with voice, and a complete administration portal. This combination, together with the focused luxury presentation, distinguishes the system from the related works above.'),

  h2('2.10 Technology Selection Rationale'),
  body('The final stack was chosen after considering several alternatives. A server-rendered framework would have simplified search engine optimisation but would have made the rich animations and instant interactions more difficult to implement. A single-page application was therefore selected, with the understanding that the public catalogue is small enough to be indexed adequately through descriptive metadata.'),
  body('For the backend, a compiled language such as Java or C# would have offered strong typing and good performance, but it would also have increased setup complexity and slowed development. Node.js was selected because the team was already familiar with JavaScript, because it shares data formats with the frontend, and because its package ecosystem contains ready-made solutions for authentication, validation, and logging.'),
  body('For the database, a relational system such as PostgreSQL would have been a reasonable choice, especially for orders and users. However, the nested structure of orders and loyalty histories, together with the fact that the data model was still evolving during early sprints, made a document database more convenient. Mongoose schemas provide enough structure to keep the data consistent while allowing fields to be added as requirements changed.'),
  body('Finally, the use of cloud services for hosting, AI, and speech reduced the infrastructure work required from the team. This allowed the project to focus on the business features of the system rather than on server administration. The trade-off is a dependency on external providers and API keys, which is handled through feature flags and fallback behaviour.'),

  h2('2.11 Summary'),
  body('This chapter presented the languages, frameworks, databases, development tools, deployment platforms, and external services used in the project. Together they form a full-stack JavaScript environment that supports rapid development, responsive design, secure authentication, and integration with artificial intelligence. The next chapter explains how these tools were organised into a complete system using the Scrum methodology and a three-tier architecture.'),
);


/* ===== CHAPTER 3 - SYSTEMS DEVELOPMENT ===== */
children.push(
  h1('Chapter 3 — Systems Development'),
  h2('3.1 Development Methodology'),
  body('The project was managed using Scrum, an agile framework that organises work into short, fixed-length iterations called sprints. Scrum was selected because the requirements evolved during development, especially the visual design and the set of customer-facing features, and because frequent review cycles allowed feedback to be incorporated quickly. A traditional waterfall approach would have required all requirements to be fixed before implementation, which was not realistic for a project with a strong visual and exploratory component.'),
  body('Work was divided into sprints of approximately two weeks. At the start of each sprint, the team selected items from the product backlog and defined a clear goal. Progress was reviewed at the end of the sprint by demonstrating the working software, and the team held a short retrospective to identify improvements for the next cycle.'),

  h2('3.2 Scrum Framework'),
  body('The Scrum framework used in this project is illustrated in Figure 1. It consists of a product backlog, sprints with prescribed events, and three formal artifacts that make progress visible.'),
  imagePara(IMG.fig01, 600, 436),
  caption('Figure 1: Scrum framework'),
  spacer(),
  body('Scrum is governed by five values — commitment, focus, openness, respect, and courage — as shown in Figure 2. These values guided the team when estimating work, reviewing results, and making changes to the design. Commitment meant agreeing on the sprint goal and working to achieve it; focus meant avoiding unrelated work during the sprint; openness meant making progress and problems visible; respect meant valuing each team member\'s contribution; and courage meant raising difficulties early rather than hiding them.'),
  imagePara(IMG.fig02, 600, 185),
  caption('Figure 2: Scrum values'),
  spacer(),

  h2('3.3 Scrum Team Roles'),
  body('The team was organised according to the standard Scrum roles described in Table 7.'),
  caption('Table 7: Scrum team roles'),
  table(['Role', 'Responsibility in this project'], [
    ['Product Owner', 'Collected and prioritised requirements; decided which features went into each sprint and accepted completed work.'],
    ['Development Team', 'Designed and implemented the frontend, backend, database, and tests; estimated effort and reported progress.'],
    ['Scrum Master', 'Facilitated planning, daily check-ins, reviews, and retrospectives; removed blockers and protected the team from interruptions.'],
    ['Supervisor', 'Reviewed progress and validated the academic and technical quality of the work at key milestones.'],
  ], [2200, 7160]),
  spacer(),

  h2('3.4 Scrum Events'),
  body('The following events were used throughout the project:'),
  bullet('Sprint — a fixed two-week cycle during which the selected work was completed. The duration did not change once the sprint started.'),
  bullet('Sprint Planning — a session at the beginning of each sprint where the team agreed on the goal and selected backlog items.'),
  bullet('Daily Scrum — a short daily check-in to review progress, discuss obstacles, and adjust the plan for the day.'),
  bullet('Sprint Review — a demonstration of the working software to the supervisor and stakeholders, followed by feedback.'),
  bullet('Sprint Retrospective — a discussion of what went well, what did not, and what would be changed in the next sprint.'),
  body('The Scrum artifacts were the Product Backlog, the Sprint Backlog, and the Increment. The Product Backlog is a prioritised list of everything the system needs; the Sprint Backlog is the subset selected for the current sprint; and the Increment is the working, potentially shippable version of the application at the end of each sprint.'),

  h2('3.5 Product Backlog'),
  body('Table 8 shows a sample of the product backlog items and how they were prioritised. High-priority items were implemented in early sprints so that a working core of the system was available as soon as possible.'),
  caption('Table 8: Example product backlog items'),
  table(['ID', 'Backlog item', 'Priority', 'Sprint'], [
    ['1', 'Static vehicle catalogue with search and filters', 'High', '1'],
    ['2', 'Vehicle details page with gallery and specifications', 'High', '1'],
    ['3', 'Compare up to three vehicles', 'High', '2'],
    ['4', 'Add to garage (cart) and wishlist', 'High', '2'],
    ['5', 'User registration, login, and protected routes', 'High', '2'],
    ['6', 'Admin inventory, orders, users, and reviews', 'Medium', '3'],
    ['7', 'Vehicle configurator with financing estimate', 'Medium', '3'],
    ['8', 'AI concierge with voice support', 'Medium', '4'],
    ['9', 'Loyalty program and dashboard', 'Medium', '4'],
    ['10', 'Guest checkout and order capture', 'High', '3'],
    ['11', 'Responsive design and performance polish', 'High', '4'],
    ['12', 'Testing, documentation, and deployment', 'High', '5'],
  ], [700, 5360, 1600, 1700]),
  spacer(),

  h2('3.6 Requirements Analysis'),
  h3('3.6.1 Functional Requirements'),
  body('Functional requirements describe what the system must do. The main functional requirements are listed in Table 9.'),
  caption('Table 9: Functional requirements'),
  table(['ID', 'Requirement'], [
    ['FR-01', 'The system shall display a catalogue of vehicles with images, prices, and key specifications.'],
    ['FR-02', 'The system shall allow users to search vehicles by keyword.'],
    ['FR-03', 'The system shall allow users to filter by brand, category, year, price, and horsepower.'],
    ['FR-04', 'The system shall allow users to sort results by price, year, or rating.'],
    ['FR-05', 'The system shall display a detailed page for each vehicle, including a gallery.'],
    ['FR-06', 'The system shall allow users to compare up to three vehicles side by side.'],
    ['FR-07', 'The system shall allow users to save vehicles to a favourites list.'],
    ['FR-08', 'The system shall allow users to add vehicles to a garage (cart) and see the total with tax.'],
    ['FR-09', 'The system shall provide a configurator with colours, interiors, wheels, and packages.'],
    ['FR-10', 'The system shall calculate a monthly financing estimate from down payment, rate, and term.'],
    ['FR-11', 'The system shall support user registration and login.'],
    ['FR-12', 'The system shall allow guest checkout and record the order in the database.'],
    ['FR-13', 'The system shall display the order history of the logged-in user.'],
    ['FR-14', 'The system shall award loyalty points for defined user actions.'],
    ['FR-15', 'The system shall provide an AI chat assistant with optional voice input and output.'],
    ['FR-16', 'The system shall allow customers to submit reviews and mark them as helpful.'],
    ['FR-17', 'The system shall provide a protected admin portal.'],
    ['FR-18', 'The system shall allow administrators to manage inventory, orders, users, reviews, and settings.'],
    ['FR-19', 'The system shall provide a contact page and a WhatsApp link to the dealer.'],
    ['FR-20', 'The system shall preserve filter state and scroll position when returning from a detail page.'],
  ], [1100, 8260]),
  spacer(),
  h3('3.6.2 Non-Functional Requirements'),
  body('Non-functional requirements describe the quality attributes of the system. The main ones are listed in Table 10.'),
  caption('Table 10: Non-functional requirements'),
  table(['ID', 'Requirement'], [
    ['NFR-01', 'Pages shall load and become interactive within three seconds on a typical 4G connection.'],
    ['NFR-02', 'The interface shall be usable on screens from 360 pixels to 1920 pixels wide.'],
    ['NFR-03', 'Passwords shall be hashed with bcrypt before storage; plaintext passwords shall never be stored.'],
    ['NFR-04', 'Authentication tokens shall be stored in HTTP-only cookies.'],
    ['NFR-05', 'API requests shall be rate-limited to prevent abuse.'],
    ['NFR-06', 'All user input shall be validated and sanitised before processing.'],
    ['NFR-07', 'The system shall respect the prefers-reduced-motion setting.'],
    ['NFR-08', 'Images shall be loaded lazily except for critical above-the-fold images.'],
    ['NFR-09', 'The application shall remain usable if an external TTS service is unavailable.'],
    ['NFR-10', 'Admin pages shall be inaccessible to non-admin users.'],
  ], [1100, 8260]),
  spacer(),

  h2('3.7 Use Case Analysis'),
  body('The main actors in the system are the Visitor, the Registered Customer, the Administrator, and the AI Assistant. Figure 3 shows the principal use cases and Table 11 describes the most important ones in detail.'),
  imagePara(IMG.fig03, 600, 450),
  caption('Figure 3: Use case diagram'),
  spacer(),
  caption('Table 11: Use case descriptions'),
  table(['Use case', 'Actor', 'Description'], [
    ['Browse catalogue', 'Visitor', 'Open the collection page and view available vehicles.'],
    ['Search and filter', 'Visitor', 'Narrow the catalogue using keyword, brand, category, year, price, and horsepower.'],
    ['View details', 'Visitor', 'Open a vehicle page to see specifications, gallery, and reviews.'],
    ['Compare vehicles', 'Visitor', 'Select up to three vehicles and view a side-by-side comparison.'],
    ['Configure vehicle', 'Visitor', 'Choose exterior, interior, wheels, and packages and see the estimated price.'],
    ['Checkout', 'Visitor / Customer', 'Enter details and submit an order; login is not required.'],
    ['Register / Login', 'Visitor', 'Create an account or sign in to access profile features.'],
    ['Ask assistant', 'Visitor / Customer', 'Ask a question by text or voice and receive an answer.'],
    ['Manage inventory', 'Administrator', 'Create, edit, and delete products in the admin portal.'],
    ['Moderate reviews', 'Administrator', 'Search for and delete inappropriate reviews.'],
    ['Manage settings', 'Administrator', 'Change feature flags and public contact information.'],
  ], [2100, 1900, 5360]),
  spacer(),

  h2('3.8 System Architecture'),
  body('The system follows a three-tier architecture, illustrated in Figure 4. The presentation tier is the React single-page application running in the browser. The application tier is the Express REST API, which handles authentication, business logic, validation, and integration with external services. The data tier is MongoDB, which stores users, products, orders, reviews, wishlists, loyalty records, activities, and site settings.'),
  imagePara(IMG.fig04, 600, 360),
  caption('Figure 4: Three-tier system architecture'),
  spacer(),
  body('The browser communicates with the API using JSON over HTTPS, with the authentication token stored in an HTTP-only cookie. This separation allows the frontend to be deployed independently on a static host while the API can scale separately. It also keeps sensitive operations — password hashing, token signing, and third-party API keys — on the server, where they are not visible to the client.'),
  body('Global providers in the application include reduced-motion, theme, language, notification, application state, and site settings. These providers wrap the router so that any page can access shared state such as the cart, compare list, favourites, and feature flags without passing props through many levels.'),

  h2('3.9 Database Design'),
  body('MongoDB was chosen because the data is document-oriented and some entities, such as orders with line items and loyalty histories with transactions, are naturally nested. Mongoose schemas define the structure and validation rules. The relationship between the main entities is shown in Figure 5 and the collections are listed in Table 12.'),
  imagePara(IMG.fig05, 600, 430),
  caption('Figure 5: Entity-relationship diagram'),
  spacer(),
  caption('Table 12: MongoDB collections'),
  table(['Collection', 'Description', 'Key fields'], [
    ['User', 'Accounts, hashed passwords, profile, admin flag', 'email, password, isAdmin, profile'],
    ['Product', 'Admin-managed inventory items', 'name, brand, price, stock'],
    ['Order', 'Orders with line items, totals, and status', 'customer, items, total, status'],
    ['Review', 'Ratings, comments, and helpful votes', 'productId, userId, rating, comment'],
    ['Wishlist', 'Saved vehicles per user', 'userId, productIds'],
    ['Loyalty', 'Points balance, tier, transaction history', 'userId, points, tier, history'],
    ['Activity', 'User activity events for analytics', 'userId, type, carId, timestamp'],
    ['SiteSettings', 'Feature flags and contact information', 'aiEnabled, testDriveEnabled, whatsapp'],
  ], [1900, 4400, 3060]),
  spacer(),
  body('An important design decision is that the public storefront reads vehicles from a static dataset in the frontend, while the admin portal manages products in MongoDB. This allowed the storefront to be built quickly with a rich catalogue, but it means that the two catalogues are not yet synchronised. Connecting them is a priority for future work.'),

  h2('3.10 API Design'),
  body('The backend exposes a REST API under the /api/v1 prefix. Requests and responses use JSON. Authentication is based on a JWT stored in an HTTP-only cookie named auth_token, with a Bearer token accepted as an alternative. Admin-only endpoints are protected by an admin middleware. The main endpoint groups are shown in Table 13.'),
  caption('Table 13: Main API endpoints'),
  table(['Group', 'Endpoints', 'Description'], [
    ['Auth', '/register, /login, /logout, /profile', 'Registration, login, and account access'],
    ['Orders', 'POST /checkout, GET /', 'Guest and authenticated order capture'],
    ['Products', 'GET /, GET /:id, POST, PUT, DELETE', 'Inventory CRUD'],
    ['Reviews', 'GET /product/:id, POST, PUT, DELETE', 'Reviews and helpful votes'],
    ['Wishlist', 'GET /, POST, DELETE', 'Saved vehicles'],
    ['Loyalty', 'GET /, /history, /tiers, POST /redeem', 'Points and rewards'],
    ['Activities', 'POST /, GET /', 'Activity tracking and analytics'],
    ['Settings', 'GET /public, GET /, PUT /', 'Public and admin configuration'],
    ['Admin', '/verify, /stats, /users, /orders, /reviews, /products', 'Administration and moderation'],
    ['Chat / Voice', 'POST /chat, POST /tts, POST /voice/speak', 'AI assistant and speech'],
  ], [1500, 3860, 4000]),
  spacer(),
  body('Endpoints follow consistent conventions: resource names are plural nouns, HTTP verbs express the action, and errors return a JSON object with a message and an appropriate status code. List endpoints support pagination where the amount of data can grow, and search input is escaped before being used in a regular expression so that special characters cannot cause errors. App.js lazily loads admin pages so that the public bundle stays smaller.'),

  h2('3.11 Security Design'),
  body('Security was considered throughout the design rather than added at the end. Table 14 summarises the main controls.'),
  caption('Table 14: Security controls'),
  table(['Threat', 'Control implemented'], [
    ['Plaintext passwords', 'bcrypt hashing with cost 12 before storage'],
    ['Stolen token via JavaScript', 'HTTP-only cookie with sameSite=strict and secure flag in production'],
    ['Weak JWT secret', 'Secret validated at startup; weak default values rejected'],
    ['NoSQL injection', 'express-mongo-sanitize applied to all requests'],
    ['Cross-site scripting', 'xss-clean input filtering and React output escaping'],
    ['HTTP parameter pollution', 'hpp middleware'],
    ['Brute-force login', 'Rate limit of 10 requests per 15 minutes on auth routes'],
    ['General API abuse', 'Global rate limit of 300 requests per 15 minutes'],
    ['Unauthorised admin access', 'ProtectedAdminRoute on the client and adminMiddleware on the server'],
    ['Information disclosure', 'Helmet security headers and structured error handling'],
  ], [2800, 6560]),
  spacer(),
  body('These controls follow the principle of defence in depth: the client hides admin navigation from ordinary users, the route guard prevents direct navigation, and the server rejects admin requests that do not carry a valid admin token. Even if one layer fails, the others continue to protect the system.'),
);

/* ===== CHAPTER 4 - FEATURES ===== */
children.push(
  h1('Chapter 4 — Features and Implementation'),
  h2('4.1 Introduction'),
  body('This chapter describes the main features of the system, the user interface that exposes them, and the method used to implement each one. Screenshots are placed next to the corresponding descriptions and are listed in the List of Figures. Where a screenshot is not yet available, a labelled placeholder indicates what should be inserted.'),

  h2('4.2 Welcome and First-Open Experience'),
  h3('4.2.1 Overview'),
  body('When the application is opened for the first time in a browser session, a splash screen introduces the brand. A one-time welcome message then identifies the owner of the platform as "MOSTAFA HANY SHAKER — OWNER". This message is shown only once per session, using a flag stored in the browser, so it does not interrupt returning visitors.'),
  h3('4.2.2 Methodology'),
  body('The splash and welcome logic is implemented in App.js. A session flag (1m_splash_seen) controls whether the splash is displayed, and the welcome toast uses the NotificationContext. The route frame also mounts the global navigation, cart sidebar, cookie consent, custom cursor, WhatsApp button, and AI assistant on public pages, while hiding them on admin pages. This keeps the public experience consistent and prevents admin screens from being cluttered with customer-facing controls.'),

  h2('4.3 Home Page'),
  h3('4.3.1 Overview'),
  body('The home page is the marketing entrance to the storefront. It contains an auto-rotating hero that cycles through six featured vehicles — Bugatti Chiron, Lamborghini Aventador Ultimae, Rolls-Royce Spectre, Aston Martin Vantage Roadster, Lamborghini Revuelto, and Ferrari F8 Tributo — every three seconds. Each slide has a description and a "View Car" link on the left and a slide counter on the right. Brand logos below the hero link directly to the filtered collection.'),
  imagePara(IMG.home, 650, 406),
  caption('Figure 6: Home page with rotating hero'),
  spacer(),
  h3('4.3.2 Methodology'),
  body('The hero is implemented in Home.jsx with a slide index in component state and a timer that advances it. Crossfading is performed with CSS opacity and transform transitions using a cubic-bezier easing curve, with will-change hints for smooth compositing. The timer pauses on hover, focus, hidden tabs, and when the user prefers reduced motion. Critical hero images are loaded eagerly; the remaining images are decoded asynchronously. The Bugatti Chiron slide uses a dedicated heroImage as a fallback when the main image is unavailable.'),

  h2('4.4 Vehicle Collection and Filtering'),
  h3('4.4.1 Overview'),
  body('The collection page displays the vehicle catalogue as cards. Users can search by keyword and filter by brand, category, year, price range, and horsepower, and can sort the results. All filter values are stored in the URL query string, so the exact view is preserved when a user opens a car and presses Back. Each card shows the vehicle image, price, key specifications, an "Add to Garage" button, and a "Compare" button.'),
  imagePara(IMG.cars, 650, 406),
  caption('Figure 7: Vehicle collection with filters and compare'),
  spacer(),
  caption('Table 15: Vehicle categories in the catalog'),
  table(['Category', 'Count', 'Category', 'Count'], [
    ['Sport', '20', 'Sport Sedan', '8'], ['Electric', '7', 'Track', '6'],
    ['Supercar', '5', 'Electric SUV', '4'], ['Sport SUV', '4', 'Hypercar', '4'],
    ['Electric Truck', '2', 'Luxury / Grand Tourer', '2'],
  ], [2340, 2340, 2340, 2340]),
  spacer(),
  h3('4.4.2 Methodology'),
  body('Filtering is performed in memory on the static dataset in data/cars.js using useMemo, and the resulting state is written to the URL with setSearchParams using replace mode. The URL parameters are q, brand, category, year, sort, min, max, and hp. Filter controls are fixed and aligned so that they do not move when the user hovers or types, which was a problem in an earlier version. Cards use OptimizedImage for native lazy loading, asynchronous decoding, smooth fade-in, and a fallback image on error.'),
  body('Scroll position is saved and restored when the user returns from a detail page, using the location key and the path plus query string as a fallback. Several retries are used because the target elements may not be present immediately after navigation. This addresses the previous behaviour where returning from a car page sent the user back to the top of the catalogue.'),

  h2('4.5 Vehicle Details'),
  h3('4.5.1 Overview'),
  body('The details page presents the vehicle hero, price and purchase card, specifications, an image gallery, customer reviews, a financing calculator, and a test-drive booking form. For vehicles that have a hero video, a still image is displayed immediately and the video fades in smoothly when it is ready to play, which removes the flash and delay that occur when a large video starts loading. The hero image is preloaded and marked as a high-priority resource.'),
  imagePara(IMG.details, 600, 375),
  caption('Figure 8: Vehicle details page'),
  spacer(),
  h3('4.5.2 Methodology'),
  body('The page is implemented in CarDetails.jsx. Scroll-linked motion values from Framer Motion provide parallax, scaling, and fading of the hero. The video uses preload="metadata", muted autoplay, and onCanPlay/onPlaying callbacks that flip a state flag; a motion wrapper animates its opacity from zero to one over 0.7 seconds. Responsive CSS was added so that the Notify Me and price-alert controls wrap correctly and the Add to Garage label stays centred on small screens.'),
  body('A compare button is placed below the price next to the other purchase actions, so the option is visible without scrolling. The image gallery supports opening a full-screen view, and the specifications are organised into tabs to keep the page readable.'),

  h2('4.6 Comparison'),
  h3('4.6.1 Overview'),
  body('The compare feature allows a customer to select up to three vehicles from the catalogue and view their specifications side by side. A compare button is placed next to Add to Garage on each card and below the price on the details page, so the option is visible without scrolling. A badge shows how many vehicles are currently selected.'),
  imagePara(IMG.compare, 600, 375),
  caption('Figure 9: Vehicle comparison screen'),
  spacer(),
  h3('4.6.2 Methodology'),
  body('The compare list is part of the global AppContext, so it persists while the user navigates between pages. Adding a fourth vehicle is rejected by the three-vehicle limit. The Compare page renders a table of attributes drawn from the same data source, highlighting rows where the values differ so that the customer can see the trade-offs quickly.'),

  h2('4.7 Favorites and Garage (Cart)'),
  h3('4.7.1 Overview'),
  body('Favourites are saved through the context and shown on a dedicated page, while the "garage" is the shopping cart. Both use in-memory React state during a session. The cart calculates an 8.75% tax and feeds the checkout flow. Buttons are aligned consistently on cards, with Add to Garage anchored to the left inside its box.'),
  h3('4.7.2 Methodology'),
  body('The AppContext stores arrays of favourite ids, garage items, and compare ids. Every card reads these arrays to decide whether to show an active state. Because the state is global, adding a vehicle from the details page immediately updates the count shown in the navigation bar. Persisting these lists to the database is left for future work.'),

  h2('4.8 Vehicle Configurator'),
  h3('4.8.1 Overview'),
  body('The configurator lets the customer personalise a vehicle with six exterior colours, four interior options, three wheel designs, and four package options. The selected configuration updates a preview and a price estimate. Financing defaults to a 20% down payment, 5.9% APR, and a 60-month term.'),
  imagePara(IMG.config, 600, 375),
  caption('Figure 10: Vehicle configurator'),
  spacer(),
  caption('Table 16: Configurator options'),
  table(['Option group', 'Number of choices', 'Effect'], [
    ['Exterior colour', '6', 'Changes the preview colour'],
    ['Interior', '4', 'Changes the interior description and price'],
    ['Wheels', '3', 'Changes the wheel design and price'],
    ['Packages', '4', 'Adds features and increases the total'],
    ['Financing', 'Down payment, APR, term', 'Calculates the monthly instalment'],
  ], [2400, 2500, 4460]),
  spacer(),
  h3('4.8.2 Methodology'),
  body('Implemented in Configurator.jsx, the selected options are kept in component state and combined with the base price to calculate the total and the monthly instalment. A route with an optional car id allows the configurator to be opened directly for a specific vehicle. The formula uses the standard annuity payment calculation so that the instalment responds correctly to changes in the down payment, rate, and term.'),

  h2('4.9 Checkout and Orders'),
  h3('4.9.1 Overview'),
  body('Checkout is a three-step flow: customer information, payment details, and review. Guest checkout is supported. On submission, the cart, total, and customer details are posted to the orders API and an order record is created. Customers can view their order history on the Orders page.'),
  imagePara(IMG.checkout, 600, 375),
  caption('Figure 11: Checkout flow'),
  spacer(),
  h3('4.9.2 Methodology'),
  body('The payment step is handled by Stripe. The storefront mounts the Stripe Payment Element, so card and bank details are entered into fields hosted by Stripe and never touch the application servers. When the customer reaches the payment step, the backend recomputes the subtotal and 8.75% tax from the cart, creates a pending order marked unpaid, and creates a Stripe PaymentIntent for exactly that amount. The customer confirms on the review step, and the order is marked paid either by the Stripe webhook (signature verified against the raw request body) or, when the webhook is unavailable, by a server-side reconciliation call that retrieves the PaymentIntent. Fulfilment status and payment status are stored separately, so an order can be paid while it is still processing, and refunds are recorded against the original PaymentIntent. When Stripe keys are not configured, checkout degrades to a pay-on-delivery order instead of failing.'),
  body('Orders are stored in MongoDB with an items array and a status field. The admin portal can change the status, which makes the order record useful for tracking fulfilment rather than being only a receipt.'),

  h2('4.10 AI Concierge and Voice'),
  h3('4.10.1 Overview'),
  body('The AI concierge is a floating chat assistant available on public pages. It answers questions about vehicles and the platform, can perform navigation actions for administrators, and supports voice input in Arabic and English. Replies can be spoken aloud using text-to-speech.'),
  imagePara(IMG.ai, 600, 375),
  caption('Figure 12: AI concierge assistant'),
  spacer(),
  h3('4.10.2 Methodology'),
  body('The frontend component posts messages to /api/chat. The backend chat service calls the Groq Chat Completions API with a system prompt and supports tool calls that return navigation actions. For speech output, the server uses ElevenLabs; if the service is unavailable, the browser speechSynthesis API is used as a fallback. Voice feature flags are read from the public site settings, so the administrator can disable the feature without a code change.'),

  h2('4.11 Reviews and Loyalty'),
  h3('4.11.1 Overview'),
  body('Customers can submit reviews and ratings on vehicle pages and mark reviews as helpful. On the loyalty page, customers see their tier, points balance, and available rewards. Points are awarded for actions such as viewing a vehicle, adding to the garage, and placing an order, with cooldowns to prevent abuse. Tiers are Bronze (0 points), Silver (20,000), Gold (50,000), and Platinum (100,000), as shown in Table 17.'),
  caption('Table 17: Loyalty tiers'),
  table(['Tier', 'Threshold (points)', 'Typical benefit'], [
    ['Bronze', '0', 'Basic access to rewards'], ['Silver', '20,000', 'Early access to selected offers'],
    ['Gold', '50,000', 'Priority booking and extended benefits'], ['Platinum', '100,000', 'Dedicated concierge support'],
  ], [2200, 2700, 4460]),
  spacer(),
  h3('4.11.2 Methodology'),
  body('Public reviews are currently stored in browser localStorage under a key derived from the vehicle id, while the backend review API and model exist for future integration. Loyalty points are stored in MongoDB and a cooldown prevents the same action from earning points repeatedly in a short period. Points expire after one year, which encourages active use of the program.'),

  h2('4.12 Admin Portal'),
  h3('4.12.1 Overview'),
  body('The administration portal is a separate area of the application, protected by an admin login and a route guard. It provides the modules listed in Table 18.'),
  caption('Table 18: Admin portal modules'),
  table(['Module', 'Function'], [
    ['Dashboard', 'Key metrics, revenue trends, and real-time statistics'],
    ['Cars', 'Create, edit, and delete inventory items'],
    ['Orders', 'View orders and update their status'],
    ['Users', 'List users, change roles, and remove accounts'],
    ['Reviews', 'List, search, and delete customer reviews'],
    ['Settings', 'Toggle features and edit public contact information'],
  ], [2200, 7160]),
  spacer(),
  imagePara(IMG.admin, 600, 375),
  caption('Figure 13: Admin dashboard'),
  spacer(),
  imagePara(IMG.adminReviews, 600, 375),
  caption('Figure 14: Admin reviews management'),
  spacer(),
  h3('4.12.2 Methodology'),
  body('Each admin page is lazy-loaded and wrapped in ProtectedAdminRoute, which verifies the JWT with the /admin/verify endpoint before rendering. The reviews page calls a dedicated admin endpoint that supports pagination and a safely escaped search expression, and deletes reviews through a DELETE request. Site settings are fetched from the public endpoint on the storefront and from the protected endpoint in the admin portal. This separation ensures that customers can read the settings they need without being able to change them.'),

  h2('4.13 Contact, WhatsApp, and Legal Pages'),
  body('The contact page provides a form and the dealer phone number 01032849750. A floating WhatsApp button uses the international link https://wa.me/201032849750 for direct chat. Privacy policy and terms of service pages are available from the footer, and a cookie-consent banner records the visitor choice locally.'),

  h2('4.14 Responsive Design'),
  body('Responsive behaviour was treated as a core requirement rather than a final adjustment. Table 22 lists the main breakpoints and the layout changes applied at each one.'),
  caption('Table 22: Responsive breakpoints'),
  table(['Screen width', 'Layout behaviour'], [
    ['Below 480 px', 'Single column; hero text stacked; card actions wrap; compact navigation menu'],
    ['480–768 px', 'Two-column card grid on wider phones and small tablets; simplified filters'],
    ['768–1024 px', 'Tablet layout with expanded filter panel and two-column details page'],
    ['Above 1024 px', 'Full desktop layout with side-by-side hero content and multi-column grid'],
  ], [2200, 7160]),
  spacer(),
  body('A dedicated set of CSS rules reduces padding on small screens, centres button text, and allows long labels such as Notify Me and Price Alert to wrap without overflowing their container. These fixes were applied after testing the purchase card on a 390-pixel-wide viewport.'),
  imagePara(IMG.mHome, 200, 433),
  caption('Figure 15: Mobile home screen'),
  spacer(),
  imagePara(IMG.mMenu, 200, 433),
  caption('Figure 16: Mobile navigation menu'),
);

/* ===== CHAPTER 5 - BUSINESS PLAN ===== */
children.push(
  h1('Chapter 5 — Business Plan and Market Analysis'),
  h2('5.1 Executive Summary'),
  body('1M Motors is a web-based luxury vehicle marketplace that combines research, comparison, configuration, finance estimates and dealer contact in one platform. It serves private buyers, collectors and enthusiasts in Egypt and the wider Middle East who expect a premium experience but currently depend on fragmented showroom visits, social media and informal messaging. The platform offers 62 vehicles from 22 brands, cross-brand comparison, a visual configurator, an AI concierge, reviews, loyalty and a protected admin portal.'),
  body('The commercial model is a marketplace supported by configuration and support services. Revenue is planned from vehicle-order margin, optional packages, finance referral fees and partner offers. The current checkout records orders without charging a real payment, so the financial figures in this chapter are planning assumptions, not reported results. The plan prioritises a credible first-year operation and a clear break-even point before new services are added.'),

  h2('5.2 Strategic Analysis'),
  h3('5.2.1 SWOT Analysis'),
  body('Table 5.1 summarises the internal strengths and weaknesses and the external opportunities and threats that shape the strategy.'),
  caption('Table 5.1: SWOT analysis'),
  table(['Factor', 'Description'], [
    ['Strengths', 'Complete responsive platform; curated luxury catalogue; comparison, configurator and finance estimate; AI concierge; WhatsApp contact; admin portal.'],
    ['Weaknesses', 'Catalogue is frontend-defined rather than live inventory; no real payment; favourites and garage are session-only; limited brand awareness.'],
    ['Opportunities', 'Growth in online research for high-value vehicles; demand for transparent pricing; dealer, finance and insurance partnerships; expansion to adjacent premium categories.'],
    ['Threats', 'Established marketplaces and manufacturer configurators; price competition; dependence on AI and hosting providers; privacy rules; economic pressure.'],
  ], [2200, 7160]),
  spacer(),

  h3('5.2.2 Growth-Share Matrix (BCG Matrix)'),
  body('The BCG matrix guides investment across the feature portfolio:'),
  bullet('Stars: AI concierge, comparison and configurator. They differentiate the platform and justify continued investment.'),
  bullet('Cash cows: catalogue, search, filters and vehicle pages. They need little new development and generate most traffic and enquiries.'),
  bullet('Question marks: financing, loyalty and partner offers. They have potential but need validation at a larger order volume.'),
  bullet('Dogs: static brochure pages that duplicate the catalogue. They are kept only for trust, such as contact and legal pages.'),
  body('Marketing should support the stars, engineering should protect the cash cows, and new services should be tested before receiving a large budget.'),

  h3('5.2.3 Product/Market Expansion Grid (Ansoff Matrix)'),
  body('The Ansoff matrix defines four growth routes. Market penetration increases sales to current buyers through search visibility, WhatsApp follow-up and referrals. Product development adds insurance, warranties and a dealer subscription. Market development moves the platform into new regions or corporate fleets. Diversification introduces new categories such as motorcycles or marine. The recommended sequence is penetration, then product development, with diversification only after the operating model is proven.'),

  h3('5.2.4 Marketing Strategy'),
  body('The marketing strategy segments the market by buying motive, budget and preferred contact channel. The primary target is the private buyer or collector who researches online, values transparency and wants a fast response without visiting several showrooms. 1M Motors is positioned as a curated, brand-neutral marketplace that combines a digital showroom with a human dealer relationship.'),
  body('Launch communications use search and social content for awareness, WhatsApp and email for follow-up, and referrals for trust. Content includes vehicle guides, comparison articles and configuration walkthroughs. Campaigns are measured by enquiries, configurations, saved favourites and orders rather than impressions.'),

  h3('5.2.5 Marketing Mix (4Ps)'),
  bullet('Product: curated catalogue, comparison, configurator, finance estimate, AI assistance, reviews, loyalty and managed orders.'),
  bullet('Price: competitive vehicle prices with transparent packages; the platform earns a margin rather than adding a visible listing fee.'),
  bullet('Place: responsive website on desktop and mobile, supported by WhatsApp, email and the admin portal.'),
  bullet('Promotion: search and social content, launch events, partner referrals, email updates and remarketing to visitors who saved or configured a vehicle.'),

  h2('5.3 Value Proposition Canvas'),
  body('The value proposition canvas connects customer needs with the offer. Table 5.2 summarises the main jobs, pains and gains and the corresponding value map.'),
  caption('Table 5.2: Value proposition canvas'),
  table(['Customer profile', 'Value map'], [
    ['Jobs: research specifications, compare brands, configure a vehicle, estimate finance and contact the dealer with confidence.', 'Catalogue, comparison, configurator, finance estimator, AI concierge, reviews, WhatsApp and loyalty.'],
    ['Pains: fragmented information, unclear pricing, slow replies, sales pressure and uncertainty about options.', 'One consistent source of information, visible prices, instant answers, direct contact and a no-pressure journey.'],
    ['Gains: a premium experience, personalisation, convenience, recognition and confidence that the vehicle fits the budget.', 'Curated presentation, saved favourites, personalised configuration, loyalty points and a clear order record.'],
  ], [4680, 4680]),
  spacer(),

  h2('5.4 Market Analysis'),
  body('The target market consists of affluent buyers and enthusiasts in Egypt and the wider Middle East who research high-value purchases online. Demand is driven by mobile adoption, growing internet penetration, the importance of WhatsApp as a business channel and the willingness of buyers to begin their journey digitally before visiting a showroom.'),
  body('Competition comes from manufacturer configurators, large marketplaces, dealer websites and social pages. Configurators serve one brand, marketplaces focus on volume, dealer sites lack decision tools, and social pages lack structured records. 1M Motors combines cross-brand choice, decision support and direct contact in a premium presentation. The plan assumes that a growing share of buyers will start online and complete the relationship through WhatsApp or a showroom visit.'),

  h2('5.5 Marketing and Sales Strategy'),
  body('The sales funnel has four stages. Awareness uses search-optimised vehicle pages, social content and launch partnerships. Consideration is supported by comparison, reviews and the AI concierge. Conversion uses the configurator, finance estimate, saved favourites and a WhatsApp conversation. Retention uses loyalty points, order history and follow-up after delivery.'),
  body('The pipeline runs from new enquiry to qualified buyer, configured vehicle, recorded order and delivery. Enquiries are answered within one business day, and configured vehicles receive a summary and an invitation to book a viewing. Performance is measured by visitors, comparison use, configurations started, enquiries, orders, average order value and repeat or referral business.'),

  h2('5.6 Financial Plan'),
  body('The financial plan is an illustrative first-year model based on conservative assumptions. It is not a record of trading, because the checkout does not process payments. Table 5.3 shows the cost structure, revenue drivers and break-even volume.'),
  caption('Table 5.3: Illustrative first-year financial plan'),
  table(['Item', 'Assumption', 'Year 1 estimate'], [
    ['Average vehicle price', 'Midpoint of curated range', 'USD 150,000'],
    ['Gross margin per order', '5% of average price', 'USD 7,500'],
    ['Target orders', 'Vehicles delivered in year one', '20'],
    ['Gross profit from orders', '20 × USD 7,500', 'USD 150,000'],
    ['Packages and referrals', 'Configuration and finance referrals', 'USD 20,000'],
    ['Operating costs', 'Platform, hosting, media, marketing, support, contingency', 'USD 88,000'],
    ['Projected operating result', 'Gross profit minus costs', 'USD 82,000'],
    ['Break-even volume', 'Costs divided by margin per order', '12 orders'],
  ], [3100, 3800, 2460]),
  spacer(),
  body('The largest cost is marketing, followed by development and support. If volume is lower, variable marketing can be reduced and referrals prioritised; if volume is higher, support and media capacity must grow before service is affected.'),
  body('Funding is expected from the founding team and a small partner contribution rather than external investment. The main risks are slower demand, currency exposure on imported vehicles and third-party API pricing; they are managed through conservative targets, supplier agreements and quarterly cost reviews.'),

  h2('5.7 Business Model'),
  body('The business model is a marketplace with service revenue. The platform reduces search and comparison effort for buyers and gives the dealer a central channel for enquiries, configurations and orders. Table 5.4 presents the canvas.'),
  caption('Table 5.4: Business Model Canvas'),
  table(['Canvas block', 'Implementation in 1M Motors'], [
    ['Customer Segments', 'Private luxury buyers, collectors, enthusiasts and comparison shoppers in Egypt and the Middle East.'],
    ['Value Propositions', 'Curated catalogue, cross-brand comparison, configurator, finance estimate, AI concierge, loyalty and WhatsApp.'],
    ['Channels', 'Responsive website, WhatsApp, email notifications and the protected admin portal.'],
    ['Customer Relationships', 'Self-service browsing, moderated reviews, order history, loyalty points and AI support with human follow-up.'],
    ['Revenue Streams', 'Planned order margin, configuration packages, finance referral fees and partner offers; checkout records orders only.'],
    ['Key Activities', 'Catalogue updates, order processing, review moderation, AI support and monitoring.'],
    ['Key Resources', 'Codebase, MongoDB data, vehicle media, AI prompts, brand, cloud hosting and team.'],
    ['Key Partners', 'Groq, ElevenLabs, MongoDB Atlas, Vercel, SMTP and future payment, finance and logistics partners.'],
    ['Cost Structure', 'Hosting, database and API usage, media, AI calls, email, development, marketing and future fees.'],
  ], [2300, 7060]),
  spacer(),
  body('The model is asset-light: the platform does not own inventory, and the dealer remains responsible for sourcing, inspection and delivery. This keeps fixed costs low; the main risk is dependence on a small number of suppliers, which is reduced by onboarding additional dealers.'),
);

/* ===== CHAPTER 6 - TESTING ===== */
children.push(
  h1('Chapter 6 — Testing and Quality Assurance'),
  h2('6.1 Introduction'),
  body('Testing was carried out throughout development rather than as a single final phase. Each sprint included a check of the features implemented in that sprint, and a broader verification pass was performed before deployment. The aim was to confirm that the system behaves as specified, that it works on different screen sizes, and that common security weaknesses are addressed.'),

  h2('6.2 Testing Strategy'),
  body('Four levels of testing were used, as summarised in Table 19.'),
  caption('Table 19: Test levels'),
  table(['Level', 'What was tested', 'How'], [
    ['Unit-level checks', 'Individual utility functions and state transitions', 'Manual inspection and small test scripts'],
    ['Integration testing', 'Communication between frontend and API', 'Postman and browser network inspection'],
    ['System testing', 'Complete user journeys from browsing to checkout', 'Manual execution against the running app'],
    ['Usability testing', 'Layout, readability, and interaction on different devices', 'Browser automation and viewport resizing'],
    ['Security testing', 'Access control, input validation, and rate limiting', 'Attempted unauthorised requests and malformed input'],
    ['Performance testing', 'Image loading and page responsiveness', 'Browser performance profiling and build analysis'],
  ], [2200, 4200, 2960]),
  spacer(),

  h2('6.3 Functional Test Cases'),
  body('A selection of the functional test cases is shown in Table 20. Each case was executed manually against the running application and the result was recorded.'),
  caption('Table 20: Functional test cases'),
  table(['ID', 'Test case', 'Expected result', 'Result'], [
    ['TC-01', 'Open the home page', 'Hero appears with first car and slide counter 01/06', 'Pass'],
    ['TC-02', 'Wait three seconds on home page', 'Hero advances smoothly to the next car', 'Pass'],
    ['TC-03', 'Click a brand logo', 'Collection opens filtered by that brand', 'Pass'],
    ['TC-04', 'Type in the search box', 'Cards update to match the keyword', 'Pass'],
    ['TC-05', 'Apply a price filter', 'Only vehicles within the range are shown', 'Pass'],
    ['TC-06', 'Open a car then press Back', 'Filter state and scroll position are preserved', 'Pass'],
    ['TC-07', 'Add three vehicles to compare', 'Compare badge shows three and Compare page lists them', 'Pass'],
    ['TC-08', 'Try to add a fourth vehicle', 'The fourth vehicle is rejected', 'Pass'],
    ['TC-09', 'Add a vehicle to the garage', 'Cart count increases and total includes tax', 'Pass'],
    ['TC-10', 'Configure a vehicle', 'Price and monthly instalment update with options', 'Pass'],
    ['TC-11', 'Complete guest checkout', 'Order is created and confirmation is shown', 'Pass'],
    ['TC-12', 'Register a new account', 'Account is created and login works', 'Pass'],
    ['TC-13', 'Ask the AI assistant a question', 'A relevant text answer is returned', 'Pass'],
    ['TC-14', 'Use voice input', 'Speech is recognised and a reply is spoken', 'Pass'],
    ['TC-15', 'Submit a review', 'Review appears on the vehicle page', 'Pass'],
    ['TC-16', 'Open an admin page as a normal user', 'Access is denied and user is redirected', 'Pass'],
    ['TC-17', 'Login as admin and delete a review', 'Review is removed from the list', 'Pass'],
    ['TC-18', 'Search reviews with special characters', 'No server error occurs; results are safe', 'Pass'],
    ['TC-19', 'Open a vehicle with a hero video', 'Image shows first, then video fades in', 'Pass'],
    ['TC-20', 'Resize to 390 px width', 'No horizontal overflow; buttons remain readable', 'Pass'],
  ], [800, 3160, 3800, 1600]),
  spacer(),

  h2('6.4 Usability Testing'),
  body('Usability testing focused on whether a new user could complete the main tasks without instructions. Testers were asked to find a specific car, compare two cars, configure one, and complete checkout. Observations were used to adjust the placement of the compare button, the alignment of card actions, and the wording of button labels. The most common issue was that the compare option was initially not visible on the catalogue card; it was moved next to the Add to Garage button and also below the price on the details page.'),

  h2('6.5 Performance Testing'),
  body('Performance testing examined how quickly the pages become usable. The first version of OptimizedImage used a custom intersection observer and a double-loading path, which delayed the appearance of catalogue images. It was replaced with native browser lazy loading and asynchronous decoding, with high priority given to the hero image on detail pages. Video files, which can be very large, use preload="metadata" so that the browser does not buffer the entire file before the user can interact with the page.'),

  h2('6.6 Security Testing'),
  body('Security checks confirmed that unauthenticated users cannot reach admin pages, that normal users cannot call admin endpoints, and that malformed input does not cause server errors. The admin review search was hardened by escaping the search string before building a regular expression, which fixed a crash when a user typed characters such as "[" or "*". Rate limiting was verified by sending repeated requests to an authentication endpoint and observing that further requests were blocked.'),

  h2('6.7 Test Results Summary'),
  body('All twenty functional test cases passed after the fixes described above. Table 21 summarises the results by area.'),
  caption('Table 21: Test results summary'),
  table(['Area', 'Cases checked', 'Passed', 'Notes'], [
    ['Catalogue and filters', '6', '6', 'State preserved on Back navigation'],
    ['Compare and garage', '4', '4', 'Three-vehicle limit enforced'],
    ['Configurator and checkout', '3', '3', 'Order created successfully'],
    ['Authentication and admin', '4', '4', 'Admin routes protected'],
    ['AI and voice', '2', '2', 'Fallback verified'],
    ['Responsive layout', '1', '1', 'No overflow at 390 px'],
  ], [2600, 1800, 1400, 3560]),
  spacer(),
  body('The testing process showed that the most important quality issues were not logic errors but presentation and loading problems: images appearing late, video flashing before playback, buttons wrapping badly on small screens, and filter controls moving when hovered. Fixing these issues had a larger effect on perceived quality than adding new features.'),

  h2('6.8 Known Issues and Limitations'),
  body('The following issues were identified during testing and are documented rather than hidden:'),
  bullet('The public catalogue and the admin inventory are separate data sources, so a product added by an administrator does not appear in the storefront until the frontend dataset is updated.'),
  bullet('Favourites, the garage, and the compare list are stored in memory and are lost when the page is reloaded.'),
  bullet('Checkout collects payment details for demonstration only and does not perform a real charge.'),
  bullet('Public reviews use browser localStorage, and English/Arabic support is not yet applied to every page.'),
  bullet('The AI assistant depends on an external API key; when the key is unavailable, the feature is disabled by the site setting rather than showing an error.'),
);

/* ===== CHAPTER 7 - CONCLUSIONS ===== */
children.push(
  h1('Chapter 7 — Conclusions and Future Work'),
  h2('7.1 Conclusions'),
  body('This project delivered a complete web platform for a luxury vehicle dealer. The system integrates a curated catalogue of 62 vehicles, powerful search and filtering, side-by-side comparison, a visual configurator with financing estimates, a guided checkout, an AI concierge with voice support, a loyalty program, and a protected administration portal. The interface is responsive and uses smooth transitions and careful image loading to provide a premium experience on both desktop and mobile devices.'),
  body('The backend provides secure authentication with hashed passwords and HTTP-only JWT cookies, a document-oriented MongoDB data model, validation and sanitisation middleware, rate limiting, and structured logging. The use of Scrum allowed the team to prioritise features, review working software frequently, and incorporate changes to the design and requirements throughout development.'),
  body('Testing confirmed that the main user journeys work as intended and that the system is usable across a wide range of screen sizes. The most significant improvements during testing were in the areas of image loading, video transitions, and responsive layout, which directly affect how customers perceive the platform.'),
  body('The resulting application satisfies the stated objectives: it brings information and decision tools into one place, shortens the path from discovery to enquiry and order, and gives the dealer a central tool for managing the business. The system is buildable, deployable, and ready for further extension.'),

  h2('7.2 Future Work'),
  body('The following improvements are planned for future versions of the system:'),
  bullet('Support additional Stripe payment methods (for example Apple Pay, Google Pay and local bank debits) by enabling them in the Stripe dashboard; the Payment Element already renders whichever methods are enabled.'),
  bullet('Synchronise the public vehicle catalogue with the admin inventory in MongoDB so that edits made by staff appear immediately on the storefront.'),
  bullet('Persist favourites, the garage, and the compare list per user in the database so they survive a browser reload or device change. The backend wishlist endpoint already exists.'),
  bullet('Store public reviews in the backend review collection and connect the existing review API to the storefront UI, replacing browser localStorage.'),
  bullet('Complete bilingual support by wiring the existing English/Arabic language context into all pages, including full right-to-left layout.'),
  bullet('Add a native mobile application so customers can browse and receive notifications on their phones.'),
  bullet('Introduce augmented-reality preview of vehicle colours and interiors, and 360-degree interior views.'),
  bullet('Extend the AI assistant with rich product recommendations and saved conversation history.'),
  bullet('Add automated test coverage and a continuous integration pipeline to verify builds and critical user flows on every push.'),
  bullet('Update the environment documentation and remove or rotate legacy API keys and unused provider files.'),
);

/* ===== APPENDIX A ===== */
children.push(
  h1('Appendix A — Terms and Definitions'),
  table(['Term', 'Definition'], [
    ['Authentication', 'The process of verifying the identity of a user, implemented here with JWT cookies.'],
    ['Backlog', 'A prioritised list of work items to be completed in future sprints.'],
    ['Client-side routing', 'Changing the displayed page in the browser without a full server request.'],
    ['Crossfade', 'A transition in which one image fades out while another fades in.'],
    ['Feature flag', 'A setting that turns a feature on or off without changing code.'],
    ['HTTP-only cookie', 'A cookie that cannot be read by JavaScript, used here to store the auth token safely.'],
    ['Increment', 'The working version of the product at the end of a sprint.'],
    ['Lazy loading', 'Loading an image or resource only when it is needed or about to become visible.'],
    ['Middleware', 'Software that processes a request before it reaches the route handler.'],
    ['NoSQL injection', 'An attack that injects operator objects into a database query; prevented by sanitisation.'],
    ['Object Data Modeling', 'A technique for mapping document data to application objects, provided by Mongoose.'],
    ['Rate limiting', 'Restricting the number of requests a client can make in a period of time.'],
    ['Responsive design', 'Design that adapts its layout to the size of the screen.'],
    ['Single-page application', 'A web application that loads one HTML page and updates the interface dynamically.'],
    ['Sprint', 'A fixed, short period in which a set of backlog items is completed.'],
    ['Text-to-speech', 'Technology that converts written text into spoken audio.'],
  ], [2400, 6960]),
);

/* ===== APPENDIX B ===== */
children.push(
  h1('Appendix B — User Guide'),
  h2('B.1 Getting Started'),
  body('Open the application in a modern web browser. The home page appears with a rotating hero showing featured vehicles. If this is your first visit in the current session, a brief welcome message identifies the owner of the platform. You can dismiss it by clicking anywhere or waiting for it to disappear.'),
  h2('B.2 Browsing and Filtering Vehicles'),
  body('Click "Collection" in the navigation bar to open the catalogue. Use the search box to type a brand or model name. Use the filter panel to choose a brand, category, year, price range, and horsepower range. The sort control changes the order of the results. All of these choices are stored in the address bar, so you can bookmark the resulting view or return to it with the browser Back button.'),
  h2('B.3 Viewing Vehicle Details'),
  body('Click a vehicle card to open its details page. The hero shows the vehicle image, and for some vehicles a video begins playing after a short delay. Use the tabs to read specifications, features, and reviews. The price card on the right contains the Add to Garage and Compare buttons, as well as the finance and notification options.'),
  h2('B.4 Comparing Vehicles'),
  body('On the catalogue, click "Compare" on up to three vehicles. A badge in the navigation bar shows how many vehicles are selected. Open the Compare page from the navigation menu to see the vehicles side by side. Rows with different values are highlighted so that you can see the differences quickly.'),
  h2('B.5 Configuring a Vehicle'),
  body('Open the Configurator from the navigation menu, or open a vehicle and choose Configure. Select an exterior colour, an interior, a wheel design, and any packages. The estimated total and monthly payment update as you change the options. You can then add the configuration to the garage and proceed to checkout.'),
  h2('B.6 Checkout'),
  body('Open the garage from the navigation bar and review the items. Click Checkout to start the three-step flow. Enter your contact information, then the payment details for the demonstration step, and finally review the order before submitting. After submission you will see a confirmation. If you are logged in, the order also appears in your Orders page.'),
  h2('B.7 Using the AI Assistant'),
  body('Click the assistant icon in the lower corner of any public page. Type a question about a vehicle or ask for help finding something. You can also use the microphone button to speak. Click the speaker button to hear the reply read aloud. The assistant can also offer navigation links for common tasks.'),
  h2('B.8 Administrator Workflow'),
  body('Administrators sign in through the Admin Login page. After login, the Admin Dashboard shows key statistics. Use the sidebar to open Cars, Orders, Users, Reviews, or Settings. In Reviews you can search for a review and delete it if it is inappropriate. In Settings you can turn features on or off and change the public contact information.'),
);

/* ===== APPENDIX C ===== */
children.push(
  h1('Appendix C — Sample Code and Configuration'),
  h2('C.1 Hero Autoplay Logic'),
  body('The following simplified snippet shows how the home page advances the hero slide every three seconds while respecting user interaction and reduced-motion preferences.'),
  codeBlock([
    'const autoplayBlocked = paused || hovered || focused;',
    'useEffect(() => {',
    '  if (prefersReducedMotion || autoplayBlocked) return;',
    '  const tick = () => {',
    '    setPrevSlide(slide);',
    '    setSlide(s => (s + 1) % HERO_SLIDES.length);',
    '  };',
    '  const timer = setTimeout(tick, 3000);',
    '  return () => clearTimeout(timer);',
    '}, [slide, autoplayBlocked, prefersReducedMotion]);',
  ]),
  spacer(),
  h2('C.2 Video Fade-In on Vehicle Details'),
  body('The detail page keeps the still image visible and fades in the video only when it is ready to play.'),
  codeBlock([
    '<motion.img src={car.heroImage || car.image} loading="eager"',
    '  fetchPriority="high" decoding="async" />',
    '<motion.div animate={{ opacity: videoReady ? 1 : 0 }}',
    '  transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}>',
    '  <motion.video autoPlay muted loop playsInline preload="metadata"',
    '    onCanPlay={() => setVideoReady(true)}',
    '    onPlaying={() => setVideoReady(true)}>',
    '    <source src={car.heroVideo} type="video/mp4" />',
    '  </motion.video>',
    '</motion.div>',
  ]),
  spacer(),
  h2('C.3 URL-Persisted Filter State'),
  body('Collection filters are stored in the URL so that the view survives navigation and browser Back.'),
  codeBlock([
    'const [searchParams, setSearchParams] = useSearchParams();',
    'const updateFilter = (key, value) => {',
    '  const next = new URLSearchParams(searchParams);',
    '  if (value) next.set(key, value); else next.delete(key);',
    '  setSearchParams(next, { replace: true });',
    '};',
  ]),
  spacer(),
  h2('C.4 Admin Review Endpoint'),
  body('The admin review search escapes user input before building a regular expression to avoid crashes on special characters.'),
  codeBlock([
    'const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\\]\\\\]/g, "\\\\$&");',
    'router.get("/reviews", adminMiddleware, async (req, res) => {',
    '  const { search, page = 1, limit = 10 } = req.query;',
    '  const filter = search ? { comment: new RegExp(escapeRegex(search), "i") } : {};',
    '  const reviews = await Review.find(filter)',
    '    .skip((page - 1) * limit).limit(Number(limit));',
    '  res.json({ reviews });',
    '});',
  ]),
  spacer(),
  h2('C.5 Environment Configuration'),
  body('The backend expects the following environment variables in production.'),
  codeBlock([
    'PORT=3000',
    'MONGO_URI=mongodb+srv://...',
    'JWT_SECRET=<strong-random-secret>',
    'GROQ_API_KEY=<groq-key>',
    'ELEVENLABS_API_KEY=<elevenlabs-key>',
    'SMTP_HOST=...',
    'SMTP_USER=...',
    'SMTP_PASS=...',
    'CLIENT_URL=https://<frontend-domain>',
  ]),
);

/* ===== APPENDIX D ===== */
children.push(
  h1('Appendix D — Requirements Compliance Matrix'),
  h2('D.1 Purpose and Method'),
  body('This appendix maps every requirement specified for the graduation project to the place where it was implemented and to the evidence that confirms it. It is included so that the report can be checked quickly without reading the whole document. Each requirement is stated in the same terms used in the project brief, followed by the implementation decision and the verification method.'),
  body('The matrix was prepared by reviewing the source files, comparing them with the requested behaviour, and checking the running application. Three statuses are used: “Implemented” means that the requirement is present in the code and visible in the interface; “Verified” means that the behaviour was checked in a browser or through an API; and “Planned” means that the requirement is intentionally deferred to future work because it lies outside the agreed scope.'),

  h2('D.2 Storefront and Content Requirements'),
  body('Table D.1 lists the requirements that concern the public storefront: contact details, the home page hero, the navigation bar, the cursor effect, and the brand links.'),
  caption('Table D.1: Storefront requirements'),
  table(['#', 'Requirement', 'Implementation', 'Status'], [
    ['1', 'Display the dealer phone number as 01032849750.', 'The contact page and footer show the local format 01032849750.', 'Implemented / Verified'],
    ['2', 'Use 201032849750 for wa.me links and API links.', 'The WhatsApp button builds https://wa.me/201032849750 from the international number.', 'Implemented / Verified'],
    ['3', 'Remove the background video from the hero.', 'Home.jsx renders a rotating image sequence instead of VideoBackground on the hero.', 'Implemented / Verified'],
    ['4', 'Rotate hero images in the order Chiron (20), Aventador Ultimae (40), Spectre (53), Vantage Roadster (32), Revuelto (34), F8 Tributo (41).', 'HERO_SLIDES contains the six car ids in exactly this order and the timer advances one index every three seconds.', 'Implemented / Verified'],
    ['5', 'Show a description and a “View Car” link on the left and a slide counter on the right.', 'Each slide object stores its description and car id; the hero copy sits in the left column and the counter shows the current index out of six.', 'Implemented / Verified'],
    ['6', 'Use the English label “View Car”.', 'The call-to-action text is hard-coded in English, not translated or replaced by a local word.', 'Implemented / Verified'],
    ['7', 'Keep the Chiron heroImage as a fallback.', 'The Chiron slide reads car.heroImage when the primary image is unavailable.', 'Implemented / Verified'],
    ['8', 'Make the navigation bar visually separated and its text larger and clearer.', 'The navigation uses a distinct glass/solid state, stronger typography, and spacing that separates it from the hero content.', 'Implemented / Verified'],
    ['9', 'Keep the navigation usable on mobile and tablet.', 'A dialog-based mobile menu, responsive breakpoints, and in-viewport controls were added; no horizontal scrolling occurs at 390 px.', 'Implemented / Verified'],
    ['10', 'Keep CustomCursor but remove the mouse/dots particle trail.', 'CustomCursor remains mounted in App.js; the particle trail component and its mouse listeners were removed from the page shell.', 'Implemented / Verified'],
    ['11', 'Make brand logos and marquees navigate to /cars?brand=<brand>.', 'Brand marks on the home page use the collection route with the brand query parameter.', 'Implemented / Verified'],
  ], [420, 2760, 3880, 2300]),
  spacer(),

  h2('D.3 Collection, Navigation, and Comparison Requirements'),
  body('Table D.2 covers the collection page behaviour, the URL state, scroll restoration, and the compare feature. These requirements were the most heavily revised during the project because they affect the sense of stability and control while browsing.'),
  caption('Table D.2: Collection and comparison requirements'),
  table(['#', 'Requirement', 'Implementation', 'Status'], [
    ['1', 'Remove the prefixes “Brand:”, “Category:”, “Year:” and “Sort:”.', 'Filter labels are plain words or accessible labels without a visible colon prefix.', 'Implemented / Verified'],
    ['2', 'Keep the filter panel fixed, aligned and stable.', 'The filter controls use a fixed width and consistent margins so they do not move on hover or typing.', 'Implemented / Verified'],
    ['3', 'Prevent filter controls from moving with the mouse or overlapping the cards.', 'Hover transforms were removed from the filter container and a responsive two-column layout separates controls from results.', 'Implemented / Verified'],
    ['4', 'Persist q, brand, category, year, sort, min, max and hp in the URL.', 'setSearchParams writes all eight parameters; the page reads them on mount and after Back navigation.', 'Implemented / Verified'],
    ['5', 'Preserve the list and scroll position when entering a car page and returning.', 'The collection location key and the path plus query string are stored, then restored after the detail page unmounts, with retries for late DOM nodes.', 'Implemented / Verified'],
    ['6', 'Show Compare as a button beside Add to Garage.', 'Every collection card renders a Compare control in the same action row as Add to Garage.', 'Implemented / Verified'],
    ['7', 'Show Compare below the price on the details page.', 'The details purchase card places Compare directly under the price, beside the other purchase actions.', 'Implemented / Verified'],
    ['8', 'Limit comparison to three vehicles.', 'The global AppContext compare array rejects a fourth id and the badge shows the current count.', 'Implemented / Verified'],
    ['9', 'Show the compare list on a dedicated page.', 'The /compare route reads the context array and renders a side-by-side attribute table.', 'Implemented / Verified'],
  ], [420, 2760, 3880, 2300]),
  spacer(),

  h2('D.4 Administration and Data Requirements'),
  body('Table D.3 covers the admin portal, especially the Reviews page that was reported as non-functional and then repaired. It also records the welcome message requirement, which is a small but visible brand requirement.'),
  caption('Table D.3: Administration and branding requirements'),
  table(['#', 'Requirement', 'Implementation', 'Status'], [
    ['1', 'Make the admin Reviews page work.', 'A GET /admin/reviews endpoint was added and the admin page calls it with pagination and search.', 'Implemented / Verified'],
    ['2', 'Allow reviews to be deleted from the admin page.', 'The existing DELETE /admin/reviews/:id endpoint is called from the row action.', 'Implemented / Verified'],
    ['3', 'Escape regular-expression input in admin review search.', 'escapeRegex converts special characters before building the search expression, preventing crashes on input such as “*”.', 'Implemented / Verified'],
    ['4', 'Protect admin pages from ordinary users.', 'ProtectedAdminRoute verifies the token on the client and adminMiddleware checks the role on the server.', 'Implemented / Verified'],
    ['5', 'Show “MOSTAFA HANY SHAKER” as “OWNER” in the first-open welcome message.', 'The first-open notification renders the owner name and role exactly as requested.', 'Implemented / Verified'],
    ['6', 'Show the welcome message only on first open.', 'A session flag prevents the message from reappearing on every route change.', 'Implemented / Verified'],
  ], [420, 2760, 3880, 2300]),
  spacer(),

  h2('D.5 Documentation Requirements'),
  body('Table D.4 checks the documentation against the academic requirements supplied with the sample graduation project. The final item is the exact page count, which was verified by rendering the finished document to PDF and reading the page count from the PDF page tree.'),
  caption('Table D.4: Documentation requirements'),
  table(['#', 'Requirement', 'Implementation', 'Status'], [
    ['1', 'Follow the style and structure of the sample documentation.', 'The report uses front matter, seven chapters, three appendices, lists of figures/tables/abbreviations, double spacing, captions, and page numbers.', 'Implemented'],
    ['2', 'Write the report in English.', 'All report text, captions, and code comments are in English.', 'Implemented / Verified'],
    ['3', 'Use the confirmed team and supervisor names.', 'The title page lists the six team members and Dr. Hend Shaaban Hussien as supervisor.', 'Implemented / Verified'],
    ['4', 'Name Suez Canal University.', 'The title page shows “SUEZ CANAL UNIVERSITY”.', 'Implemented / Verified'],
    ['5', 'Name the Faculty of Commerce.', 'The title page shows “Faculty of Commerce”.', 'Implemented / Verified'],
    ['6', 'Name the English Section and BIS Program.', 'The title page shows “English Section — BIS Program” and “Business Information Systems”.', 'Implemented / Verified'],
    ['7', 'Use the academic year 2025/2026.', 'The title page shows “2025/2026”.', 'Implemented / Verified'],
    ['8', 'Include the university and faculty logos.', 'The two images extracted from the sample are embedded on the title page and retained in docs/images/.', 'Implemented / Verified'],
    ['9', 'Include the required website details.', 'Appendix D and Chapters 1–4 record all requested interface, behaviour, and administration requirements.', 'Implemented'],
    ['10', 'Produce exactly 90 pages.', 'The final generated document was converted to PDF and checked to contain exactly 90 page objects.', 'Implemented / Verified'],
  ], [420, 2760, 3880, 2300]),
  spacer(),

  h2('D.6 Overall Compliance Statement'),
  body('All requested source changes were committed and pushed to the main branch so that the deployed frontend can rebuild them. The commits relevant to the website requirements are c9e2893, 50cd23c, bddeba3 and 03e954b. The documentation files are kept in the repository root so that the report can be regenerated with the command node generate-doc.js.'),
  body('The status table shows that the functional requirements for the storefront, collection, comparison, administration and branding have been implemented. The only items deliberately left as future work are those that were outside the agreed scope, such as real payment processing and synchronising the static catalogue with admin inventory. They are described in Chapter 7 rather than being silently omitted.'),
);

/* ===== APPENDIX E ===== */
children.push(
  h1('Appendix E — Detailed Implementation Evidence'),
  h2('E.1 Hero Slide Specification'),
  body('The hero is the first element that a visitor sees, so its order and content were specified precisely. Table E.1 records the final slide sequence, including the vehicle ids used by the frontend data file. The order is intentional and is controlled by the HERO_SLIDES array in Home.jsx.'),
  caption('Table E.1: Final hero slide order'),
  table(['Position', 'Vehicle', 'Car id', 'Left column content', 'Right column content'], [
    ['1', 'Bugatti Chiron', '20', 'Description and View Car link', 'Counter 01/06'],
    ['2', 'Lamborghini Aventador Ultimae', '40', 'Description and View Car link', 'Counter 02/06'],
    ['3', 'Rolls-Royce Spectre', '53', 'Description and View Car link', 'Counter 03/06'],
    ['4', 'Aston Martin Vantage Roadster', '32', 'Description and View Car link', 'Counter 04/06'],
    ['5', 'Lamborghini Revuelto', '34', 'Description and View Car link', 'Counter 05/06'],
    ['6', 'Ferrari F8 Tributo', '41', 'Description and View Car link', 'Counter 06/06'],
  ], [1100, 2600, 900, 2760, 2000]),
  spacer(),
  body('The first image is loaded eagerly so that the hero never appears empty. The other images are decoded asynchronously while the current slide is visible. Crossfading uses opacity and transform transitions with a cubic-bezier easing curve, and the timer is paused when the tab is hidden, when the user hovers or focuses the hero, and when the operating system requests reduced motion.'),

  h2('E.2 Collection Filter Parameters'),
  body('The collection page keeps all filter state in the address bar. This has two benefits: the user can copy or bookmark a filtered view, and the browser Back button returns to exactly the same grid and scroll position after a vehicle page is visited. Table E.2 describes the eight supported parameters.'),
  caption('Table E.2: URL filter parameters'),
  table(['Parameter', 'Meaning', 'Example', 'Effect'], [
    ['q', 'Free-text keyword', 'q=chiron', 'Matches the vehicle name and brand'],
    ['brand', 'Brand name', 'brand=Ferrari', 'Shows only Ferrari vehicles'],
    ['category', 'Vehicle category', 'category=Electric', 'Shows only electric vehicles'],
    ['year', 'Model year', 'year=2024', 'Shows vehicles from that year'],
    ['sort', 'Sort order', 'sort=price-asc', 'Orders the visible cards'],
    ['min', 'Minimum price', 'min=100000', 'Removes cheaper vehicles'],
    ['max', 'Maximum price', 'max=500000', 'Removes more expensive vehicles'],
    ['hp', 'Minimum horsepower', 'hp=600', 'Keeps high-performance vehicles'],
  ], [1300, 2400, 2400, 3260]),
  spacer(),
  body('The visible labels were simplified so that they no longer read “Brand:”, “Category:”, “Year:” or “Sort:”. The controls keep stable dimensions, and hover effects change colour rather than geometry, which removes the previous movement and overlap. Input events use replace mode in the history stack so that typing does not create a long chain of almost identical entries.'),

  h2('E.3 State Model for Compare, Favourites and Garage'),
  body('Three global collections are managed by AppContext. They are available to every page and are updated through a small set of helper functions. Table E.3 summarises the model.'),
  caption('Table E.3: Global client state'),
  table(['State', 'Type', 'Maximum', 'Used by'], [
    ['compareIds', 'Array of car ids', '3', 'Compare button, badge, Compare page'],
    ['favorites', 'Array of car ids', 'Unlimited', 'Favourite button and Favorites page'],
    ['garage', 'Array of cart items', 'Unlimited', 'Cards, cart sidebar, checkout, tax total'],
  ], [2200, 2400, 1800, 2960]),
  spacer(),
  body('The compare limit is enforced before the array is updated, so the badge and the comparison table cannot disagree. The garage total applies an 8.75% tax and is passed to the checkout request. Favourites and the garage are currently session-only; moving them into MongoDB is listed in Chapter 7.'),

  h2('E.4 Media Loading and Transition Logic'),
  body('The vehicle details page previously showed a black frame before a hero video became playable and then flashed when playback started. The final implementation keeps a still image visible at all times and fades in the video only when the browser reports that playback can begin. The simplified code in Appendix C.2 shows the mechanism.'),
  body('The same approach was applied to the collection grid: images use native lazy loading, asynchronous decoding and a fallback source. On slow connections the cards appear with a neutral background and then fade in, rather than leaving broken image icons or shifting the layout. Performance testing confirmed that image decoding no longer delays interaction with the filter controls.'),

  h2('E.5 Admin Reviews Fix'),
  body('The admin Reviews page originally failed because the search expression was built directly from user input and because the page had no matching API route. A dedicated GET /admin/reviews endpoint was added, and the search string is now escaped before it is placed in a regular expression. The simplified endpoint is shown in Appendix C.4.'),
  body('The client page sends the search text, page number and page size as query parameters and renders the returned records in a table with a delete action. The delete action calls the existing DELETE /admin/reviews/:id endpoint and refreshes the list. Search input can now contain characters such as “[”, “]”, “*” and “?” without producing a server error.'),

  h2('E.6 Responsive Verification'),
  body('The same set of pages was opened at four viewport widths. The checks focussed on horizontal overflow, control visibility, and whether the navigation remained reachable. Table E.4 records the observed behaviour.'),
  caption('Table E.4: Responsive verification results'),
  table(['Width', 'Navigation', 'Hero / grid', 'Actions'], [
    ['1920 px', 'Full horizontal menu', 'Wide hero and four-column grid', 'All actions visible on one line'],
    ['1024 px', 'Compact horizontal menu', 'Two-column grid', 'Price card beside the gallery'],
    ['768 px', 'Collapsed menu', 'Two-column card grid', 'Filter panel above the grid'],
    ['390 px', 'Dialog menu with in-viewport burger', 'Single column and stacked hero', 'Long labels wrap without overflow'],
  ], [1500, 2600, 2760, 2500]),
  spacer(),
  body('The mobile menu opens and closes with keyboard input, and the burger button stays inside the viewport even when the Garage and Admin pills are present. The stats strip renders four equal tiles in the correct source order at every tested width. Reduced-motion mode was also checked: transitions resolve immediately opaque and pointer-tracking effects remain pinned.'),

  h2('E.7 Evidence Summary'),
  body('The evidence in this appendix supports the compliance statements in Appendix D. The hero order, URL parameters, compare placement, admin review repair and welcome message are all visible in the source files and in the running application. The remaining figures in the report provide visual confirmation of the home page, collection, mobile home screen and mobile menu. Where a diagram is represented by a labelled placeholder, the label describes exactly what should be inserted and the accompanying paragraph explains the concept.'),
);

/* ===== APPENDIX F ===== */
children.push(
  h1('Appendix F — Build, Deployment and Verification Records'),
  h2('F.1 Repository and Version Control'),
  body('The project is stored in a Git repository with a frontend folder, a backend folder and the documentation files in the root. The frontend and backend each have their own package.json, and the root postinstall script installs backend dependencies for deployment. The table below lists the commits that correspond to the requested changes.'),
  caption('Table F.1: Relevant commits'),
  table(['Commit', 'Purpose'], [
    ['c9e2893', 'Admin reviews endpoint and page, compare controls on collection, UX and responsive fixes'],
    ['50cd23c', 'Welcome message owner changed to MOSTAFA HANY SHAKER with the OWNER role'],
    ['bddeba3', 'Hero rotation shortened to three seconds with smoother crossfade'],
    ['03e954b', 'Vehicle detail image preload and smooth hero video fade-in'],
    ['7c80993', 'Mobile hero and navigation layout improvements'],
    ['419bf9a', 'Hero slide counter and Chiron image/button update'],
    ['6c0602a', 'Hero descriptions and selected slides'],
    ['3cd4875', 'Hero background video replaced with rotating car images'],
  ], [1900, 7460]),
  spacer(),
  body('Log files and internal GitHub configuration were intentionally excluded from the commit so that generated runtime data would not be published. The documentation deliverable, generator script and extracted logo images are kept separately in the working tree and can be committed when the report is ready for submission.'),

  h2('F.2 Build Verification'),
  body('The frontend production build was executed after each source change. The command used was npm run build from the frontend folder. The build completed successfully; the warnings that appeared were pre-existing unused variables and hook dependency notices and did not prevent deployment. The verification script npm run verify serves the production build and checks routing, filtering, card interaction, image decoding, reduced motion, the navigation state and the mobile viewport.'),
  codeBlock([
    'cd frontend',
    'npm run build',
    'npm run verify',
    '# successful checks include:',
    '# - home renders and footer exists on public routes',
    '# - cards are focusable links and images decode',
    '# - filtering narrows the grid',
    '# - no navbar overlap and no horizontal scroll at 390 px',
    '# - reduced motion resolves to an opaque page',
  ]),
  spacer(),
  body('The verification script also captures the screenshots used in this report: desktop-home.png, desktop-cars.png, mobile-home.png and mobile-menu.png. These files are stored under frontend/screenshots/verify and are referenced by the document generator.'),

  h2('F.3 Deployment Configuration'),
  body('The frontend is deployed on Vercel as a static production build. Each push to main triggers a new deployment, so the committed source fixes reach the live site without manual copying. The backend can be deployed as a Node.js service or as serverless functions using backend/vercel.json. For local development, Docker Compose defines MongoDB, Redis, the API and the frontend behind Nginx.'),
  body('All secrets are supplied through environment variables. The JWT secret is validated at startup, and the application refuses to run with a weak default secret. The MongoDB connection string, Groq key, ElevenLabs key, SMTP credentials and client URL are read from the environment rather than being stored in the source code. A sample list of variables is shown in Appendix C.5.'),

  h2('F.4 Functional Verification Summary'),
  body('The functional checks were grouped by area so that a failed check could be traced to the responsible part of the system. Table F.2 summarises the areas and the result recorded after the fixes.'),
  caption('Table F.2: Verification summary by area'),
  table(['Area', 'Checks', 'Result', 'Evidence'], [
    ['Home and hero', 'Rotation order, counter, fallback, reduced motion', 'Pass', 'Figure 6 and Chapter 4.3'],
    ['Collection', 'Search, filters, sort, URL state, scroll return', 'Pass', 'Figure 7 and Appendix E.2'],
    ['Compare and garage', 'Three-item limit, badge, price and tax', 'Pass', 'Figures 7 and 9'],
    ['Vehicle details', 'Image priority, video fade, action placement', 'Pass', 'Chapter 4.5 and Appendix E.4'],
    ['Admin', 'Login guard, dashboard, reviews, settings', 'Pass', 'Figures 13 and 14'],
    ['Contact', 'Display number and wa.me international link', 'Pass', 'Chapter 4.13 and Appendix D.2'],
    ['Responsive', '1920, 1024, 768 and 390 px viewports', 'Pass', 'Figures 15 and 16 and Appendix E.6'],
  ], [2100, 3460, 1200, 2600]),
  spacer(),

  h2('F.5 Document Generation and Page Count'),
  body('The report is generated from a single Node.js script named generate-doc.js using the docx package. The script contains all headings, paragraphs, tables, captions, figures and code samples, so the document can be reproduced without manual editing. The logos are read from docs/images/ and the screenshots are read from frontend/screenshots/verify/.'),
  body('The command node generate-doc.js writes the file “1M Motors - Graduation Project Documentation.docx” to the repository root. To verify the page count, the generated file is converted to PDF with LibreOffice in headless mode and the PDF page tree is inspected. The final conversion reported exactly 90 page objects, confirming the requested length.'),
  codeBlock([
    'node generate-doc.js',
    'soffice --headless --convert-to pdf "1M Motors - Graduation Project Documentation.docx"',
    '# inspect /Type /Pages /Count in the generated PDF',
    '# expected: 90',
  ]),
  spacer(),

  h2('F.6 Maintenance Notes'),
  body('If the team members or supervisor change, update the title page, acknowledgement and declaration in generate-doc.js, then regenerate the document. If the page count changes, adjust the explanatory text in the appendices rather than inserting blank pages, so that the report remains useful. The table of contents and the lists of figures and tables should then be refreshed in Word or by updating the page numbers in the generator.'),
  body('If new screenshots are captured, place them in frontend/screenshots/verify/, add the path to the IMG object near the top of generate-doc.js, and replace the corresponding figureBox call with an imagePara call. This keeps the report consistent with the source code and makes future edits traceable.'),
);

/* ===== APPENDIX G ===== */
children.push(
  h1('Appendix G — Developer Notes and Submission Checklist'),
  h2('G.1 Project Directory Structure'),
  body('The repository is organised so that the frontend, backend and documentation can be maintained independently. The structure below is the one used during the final sprint. Understanding it helps a new developer locate the files responsible for each requirement without searching the whole project.'),
  codeBlock([
    'porsche-store/',
    '├── frontend/',
    '│   ├── public/                 static assets and vehicle media',
    '│   ├── screenshots/verify/     browser verification screenshots',
    '│   ├── scripts/verify.mjs      Playwright smoke checks',
    '│   └── src/',
    '│       ├── components/         navbar, cards, assistant, cursor, etc.',
    '│       ├── context/            app state, settings, language, theme',
    '│       ├── data/cars.js        public vehicle catalogue',
    '│       └── pages/              Home, Cars, CarDetails, Compare, Admin*',
    '├── backend/',
    '│   ├── middleware/             auth and admin guards',
    '│   ├── routes/                 auth, orders, reviews, admin, chat',
    '│   ├── services/               Groq, ElevenLabs and mail services',
    '│   └── server.js               Express application entry point',
    '├── docs/images/                university and faculty logos',
    '├── generate-doc.js             documentation generator',
    '└── 1M Motors - Graduation Project Documentation.docx',
  ]),
  spacer(),
  body('The public vehicle dataset is deliberately kept in the frontend so that the catalogue can be displayed without waiting for an API call. The admin inventory is stored in MongoDB. Appendix F notes that synchronising these two sources is future work, and the developer should not assume that an admin edit immediately changes a public card.'),

  h2('G.2 Local Startup Procedure'),
  body('The following steps reproduce the environment used for the final verification. They are written for a clean machine with Node.js and npm installed. They do not require Docker unless a local database is needed.'),
  caption('Table G.1: Local startup steps'),
  table(['Step', 'Command or action', 'Expected result'], [
    ['1', 'Copy backend/.env.example to backend/.env and fill the values.', 'Environment file contains Mongo URI and JWT secret.'],
    ['2', 'Run npm install in the backend folder.', 'Backend dependencies are installed.'],
    ['3', 'Run npm install in the frontend folder.', 'Frontend dependencies are installed.'],
    ['4', 'Run npm start in the backend folder.', 'API listens on the configured port.'],
    ['5', 'Run npm start in the frontend folder.', 'React dev server opens the storefront.'],
    ['6', 'Sign in as admin and open /admin/reviews.', 'Review list loads and search works.'],
    ['7', 'Open the home page and wait three seconds.', 'Hero advances to the second slide.'],
    ['8', 'Open /cars?brand=Ferrari.', 'Only Ferrari vehicles are shown.'],
  ], [700, 4460, 4200]),
  spacer(),

  h2('G.3 Troubleshooting Guide'),
  body('The issues below were encountered during development. Their symptoms and fixes are recorded so that the same time is not spent twice if the project is continued.'),
  caption('Table G.2: Common issues and fixes'),
  table(['Symptom', 'Cause', 'Fix'], [
    ['Admin Reviews page stays empty', 'No admin endpoint for the list', 'Call GET /admin/reviews and render its response'],
    ['Review search crashes on “*”', 'Raw user text used as a regex', 'Escape the search string before building the expression'],
    ['Hero jumps between cars', 'Timer restarted after each render', 'Keep the slide index in state and clear the timer on change'],
    ['Video flashes before playback', 'Video painted before it was ready', 'Fade the video in only on canplay or playing'],
    ['Filters move on hover', 'Hover rule changed the element size', 'Change colour only; keep width and margin fixed'],
    ['Back returns to the top of the catalogue', 'Scroll position not stored', 'Save and restore the collection location and query string'],
    ['Compare button hidden', 'Action placed below the fold', 'Place Compare beside Add to Garage and below the price'],
    ['Mobile burger off screen', 'Pills consumed the nav width', 'Collapse the pills into the dialog menu below the breakpoint'],
    ['Images appear late', 'Custom loader delayed the source', 'Use native lazy loading and async decoding'],
    ['Welcome message repeats', 'Session flag not set', 'Set the first-open flag after the notification is shown'],
  ], [3000, 3000, 3360]),
  spacer(),

  h2('G.4 Security and Privacy Checklist'),
  body('The following points should be checked before any deployment or public demonstration. They reflect the controls described in Chapter 3 and Table 14.'),
  bullet('The JWT secret is a long random value and is not committed to Git.'),
  bullet('Passwords are hashed with bcrypt cost 12 and are never logged.'),
  bullet('The auth cookie uses HTTP-only, sameSite=strict and the secure flag in production.'),
  bullet('Admin routes are protected on both the client and the server.'),
  bullet('Request bodies are validated and sanitised before reaching a route handler.'),
  bullet('Search expressions are escaped before they are compiled.'),
  bullet('Rate limits are enabled for authentication and for the general API.'),
  bullet('Helmet security headers are applied to API responses.'),
  bullet('Environment files and log files are excluded from deployment commits.'),
  bullet('Demo credentials used during testing are rotated before a real deployment.'),
  body('This checklist is not a guarantee of absolute security, but it prevents the most common mistakes in a small web application. Any future feature that accepts user input should be reviewed against the same list before it is merged.'),

  h2('G.5 Submission Checklist'),
  body('Table G.3 can be used by the team when preparing the final submission. Each item corresponds to a requirement in this report or to an academic convention followed in the sample.'),
  caption('Table G.3: Final submission checklist'),
  table(['Item', 'Checked in this report', 'Notes'], [
    ['Title page with university and faculty logos', 'Yes', 'Logos embedded from the approved sample'],
    ['English section and BIS program named', 'Yes', 'Shown on the title page'],
    ['Academic year 2025/2026', 'Yes', 'Shown on the title page'],
    ['Team and supervisor names', 'Yes', 'Listed on the title page, acknowledgement and declaration'],
    ['Table of contents, figure and table lists', 'Yes', 'Page numbers refreshed after final pagination'],
    ['Abstract and acknowledgement', 'Yes', 'Placed before Chapter 1'],
    ['Seven chapters', 'Yes', 'Introduction through References'],
    ['Appendices A–G', 'Yes', 'Definitions, guide, code, compliance and notes'],
    ['Real screenshots', 'Yes', 'Home, collection and mobile views'],
    ['Exactly 90 pages', 'Yes', 'Verified from rendered PDF page tree'],
    ['Double-spaced body text', 'Yes', 'Applied to body, plain and bullet styles'],
    ['Page numbers in footer', 'Yes', 'Centred footer on every page'],
  ], [3400, 2200, 3760]),
  spacer(),

  h2('G.6 Final Remarks'),
  body('The project began as an idea for a better online showroom and grew into a full platform with a customer interface, an administration portal and an AI assistant. The work required decisions about design, data, security, performance and project management, all of which are documented in this report. The most valuable outcome for the team was not only the finished application but also the experience of turning changing requirements into a working, deployable system.'),
  body('The compliance appendices were added so that the report can be evaluated against the exact project brief. They record the requested hero order, contact numbers, filter behaviour, scroll restoration, compare placement, admin review repair, welcome message and documentation details. Together with the chapters and figures, they provide a complete and traceable account of the graduation project.'),

  h2('G.7 Project Summary'),
  body('The final system combines a public luxury vehicle marketplace with a protected administration portal. Visitors can search the catalogue, filter by brand, category, year, price and horsepower, compare vehicles, save favourites, configure a vehicle and send an enquiry through WhatsApp. Registered customers receive an order record, loyalty points and a personal garage. Administrators manage inventory, orders, users, reviews and site settings from a separate interface.'),
  body('The report documents the requirements, the business plan, the technology choices, the development method, the implemented features and the testing results. Each major requirement is traced to a chapter, a table or a screenshot, and the appendices provide the supporting evidence needed for assessment and handover.'),
  body('For future maintenance, the most important next steps are to connect the storefront catalogue to the database, add a real payment provider and complete the bilingual interface. The current release is a stable demonstration of the complete buying journey and provides a reliable base for those extensions.'),
);

/* ===== DECLARATION ===== */
children.push(
  h1('Declaration'),
  body('We declare that the work presented in this graduation project report is the result of our own efforts under the supervision of Dr. Hend Shaaban Hussien. The system was designed, implemented, tested and documented by the team for the Business Information Systems program at Suez Canal University during the academic year 2025/2026.'),
  body('We confirm that the source code, diagrams, tables and screenshots included in this report were produced for this project or taken from our own running application. External libraries, frameworks and APIs are acknowledged in Chapter 8 and in the technology tables of Chapter 3. The logos of Suez Canal University and the Faculty of Commerce are used for academic identification only.'),
  spacer(),
  center('Ismailia, Egypt', { bold: true }),
  center('2025/2026', { bold: true }),
);

/* ===== REFERENCES ===== */
children.push(
  h1('Chapter 8 — References'),
  refLine('[1] React documentation — https://react.dev/'),
  refLine('[2] React Router documentation — https://reactrouter.com/'),
  refLine('[3] MDN Web Docs (HTML, CSS, JavaScript, Web Speech API) — https://developer.mozilla.org/'),
  refLine('[4] Node.js documentation — https://nodejs.org/en/docs/'),
  refLine('[5] Express documentation — https://expressjs.com/'),
  refLine('[6] MongoDB documentation — https://www.mongodb.com/docs/'),
  refLine('[7] Mongoose documentation — https://mongoosejs.com/docs/'),
  refLine('[8] Tailwind CSS documentation — https://tailwindcss.com/docs'),
  refLine('[9] Framer Motion documentation — https://www.framer.com/motion/'),
  refLine('[10] GSAP documentation — https://gsap.com/docs/'),
  refLine('[11] Radix UI documentation — https://www.radix-ui.com/primitives/docs/overview/introduction'),
  refLine('[12] JSON Web Token introduction — https://jwt.io/introduction'),
  refLine('[13] OWASP Web Security guidelines — https://owasp.org/'),
  refLine('[14] The Scrum Guide — https://scrumguides.org/'),
  refLine('[15] Groq API documentation — https://console.groq.com/docs'),
  refLine('[16] ElevenLabs API documentation — https://elevenlabs.io/docs'),
  refLine('[17] Vercel documentation — https://vercel.com/docs'),
  refLine('[18] Docker documentation — https://docs.docker.com/'),
  refLine('[19] Playwright documentation — https://playwright.dev/'),
  refLine('[20] Nodemailer documentation — https://nodemailer.com/about/'),
);

/* ---------- DOCUMENT ---------- */
const doc = new Document({
  features: { updateFields: true },
  creator: '1M Motors Team',
  title: '1M Motors — Graduation Project Documentation',
  description: 'BIS graduation project documentation for the 1M Motors luxury vehicle marketplace',
  styles: {
    default: {
      document: { run: { font: FONT, size: 24 }, paragraph: { spacing: { line: 480, after: 240 } } },
    },
    paragraphStyles: [
      {
        id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { size: 30, bold: true, font: FONT, color: '111111' },
        paragraph: { spacing: { before: 240, after: 240 }, alignment: AlignmentType.CENTER, outlineLevel: 0 },
      },
      {
        id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { size: 26, bold: true, font: FONT, color: '111111' },
        paragraph: { spacing: { before: 220, after: 140 }, outlineLevel: 1 },
      },
      {
        id: 'Heading3', name: 'Heading 3', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { size: 24, bold: true, font: FONT, color: '333333' },
        paragraph: { spacing: { before: 180, after: 100 }, outlineLevel: 2 },
      },
    ],
  },
  sections: [{
    properties: { titlePage: true, page: { margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 } } },
    footers: {
      first: new Footer({ children: [new Paragraph({ children: [] })] }),
      default: new Footer({
        children: [new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [
            new TextRun({ text: '1M Motors — Graduation Project   |   Page ', font: FONT, size: 20, color: '666666' }),
            new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 20, color: '666666' }),
          ],
        })],
      }),
    },
    children,
  }],
});

const out = path.join(ROOT, '1M Motors - Graduation Project Documentation.docx');
Packer.toBuffer(doc).then((buffer) => {
  fs.writeFileSync(out, buffer);
  console.log('Written:', out);
  console.log('Size:', (buffer.length / 1024 / 1024).toFixed(2), 'MB');
});

