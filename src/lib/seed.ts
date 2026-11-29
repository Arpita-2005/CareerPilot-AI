import { one, run, tx, uid, nowIso } from "./db";
import { hashPassword } from "./password";
import { ROLE_PROJECTS } from "./project-catalog";

/**
 * Curated reference data for CareerPilot AI.
 *
 * Everything the platform recommends is grounded in this taxonomy: roles, the
 * skills each role needs (with importance and required level), prerequisite
 * edges used to sequence roadmaps, free learning resources, projects and the
 * assessment / interview banks. Generated advice never invents a skill, role,
 * project or link outside these rows.
 */
const SEED_VERSION = "2026-11-29.2";

type SkillSeed = [id: string, name: string, category: string, description: string];

const SKILLS: SkillSeed[] = [
  ["python", "Python", "Programming", "General-purpose language that dominates data, AI and scripting work."],
  ["javascript", "JavaScript", "Programming", "Language of the web, also used for Node.js backends and tooling."],
  ["typescript", "TypeScript", "Programming", "Typed superset of JavaScript that catches errors before runtime."],
  ["java", "Java", "Programming", "Enterprise language used in large backend systems and Android."],
  ["cpp", "C++", "Programming", "Systems language used where performance and memory control matter."],
  ["sql", "SQL", "Programming", "Query language for relational databases: joins, aggregation, indexes."],
  ["git", "Git & GitHub", "Programming", "Version control and pull-request workflow used by every team."],
  ["linux", "Linux & Shell", "Programming", "Command line, processes, permissions and scripting on Linux servers."],
  ["html_css", "HTML & CSS", "Frontend", "Page structure, layout, responsive design and the box model."],
  ["react", "React", "Frontend", "Component-based UI library: state, props, effects and composition."],
  ["nextjs", "Next.js", "Frontend", "React framework with routing, server rendering and API routes."],
  ["tailwind", "Tailwind CSS", "Frontend", "Utility-first CSS for fast, consistent interface work."],
  ["accessibility", "Web Accessibility", "Frontend", "Building interfaces usable by keyboard and screen reader (WCAG)."],
  ["state_management", "State Management", "Frontend", "Managing shared client state and server data in larger UIs."],
  ["nodejs", "Node.js", "Backend", "JavaScript runtime for servers, APIs and command-line tools."],
  ["express", "Express", "Backend", "Minimal Node.js web framework for building HTTP APIs."],
  ["rest_api", "REST API Design", "Backend", "Designing predictable, validated, versioned HTTP interfaces."],
  ["auth_patterns", "Auth & Sessions", "Backend", "Password hashing, sessions, tokens and permission checks."],
  ["caching", "Caching", "Backend", "Reducing latency and load with caches and correct invalidation."],
  ["numpy", "NumPy", "Data", "Array computing foundation for Python data work."],
  ["pandas", "Pandas", "Data", "Tabular data loading, cleaning, joining and aggregation."],
  ["data_cleaning", "Data Cleaning", "Data", "Handling missing values, duplicates, types and outliers."],
  ["statistics", "Statistics", "Data", "Distributions, sampling, hypothesis testing and uncertainty."],
  ["visualization", "Data Visualisation", "Data", "Choosing and building charts that communicate a finding."],
  ["excel", "Spreadsheets", "Data", "Fast analysis and modelling in Excel or Google Sheets."],
  ["ml_fundamentals", "ML Fundamentals", "AI/ML", "Supervised vs unsupervised learning, features, bias and variance."],
  ["supervised_learning", "Supervised Learning", "AI/ML", "Training and tuning classification and regression models."],
  ["model_evaluation", "Model Evaluation", "AI/ML", "Cross-validation, metrics, leakage and error analysis."],
  ["deep_learning", "Deep Learning", "AI/ML", "Neural networks, backpropagation and training dynamics."],
  ["pytorch", "PyTorch", "AI/ML", "Framework for building and training neural networks."],
  ["nlp", "NLP", "AI/ML", "Text processing, embeddings and language tasks."],
  ["llm_apps", "LLM Applications", "AI/ML", "Building products on language models: prompting, RAG and tools."],
  ["prompt_engineering", "Prompt Engineering", "AI/ML", "Designing reliable prompts and structured model outputs."],
  ["mlops", "MLOps", "AI/ML", "Deploying, versioning and monitoring models in production."],
  ["docker", "Docker", "Cloud/DevOps", "Packaging applications into reproducible containers."],
  ["ci_cd", "CI/CD", "Cloud/DevOps", "Automated testing and deployment pipelines."],
  ["cloud_basics", "Cloud Fundamentals", "Cloud/DevOps", "Compute, storage, networking and IAM basics."],
  ["monitoring", "Monitoring & Logging", "Cloud/DevOps", "Metrics, logs and alerts for running systems."],
  ["dsa", "Data Structures & Algorithms", "Core CS", "Complexity analysis and core problem-solving patterns."],
  ["oop", "OOP & Design", "Core CS", "Object modelling, interfaces and common design patterns."],
  ["dbms", "Databases & Modelling", "Core CS", "Schema design, normalisation, indexes and transactions."],
  ["operating_systems", "Operating Systems", "Core CS", "Processes, memory, scheduling and file systems."],
  ["networks", "Computer Networks", "Core CS", "HTTP, TCP/IP, DNS and how requests actually travel."],
  ["system_design", "System Design", "Core CS", "Designing scalable, reliable services and their trade-offs."],
  ["security_basics", "Security Fundamentals", "Security", "Threat models, common attacks and defence in depth."],
  ["appsec", "Application Security", "Security", "OWASP Top 10, input validation, secrets and access control."],
  ["testing", "Testing", "Quality", "Unit, integration and end-to-end testing."],
  ["debugging", "Debugging", "Quality", "Systematically isolating and fixing defects."],
  ["communication", "Communication", "Quality", "Explaining technical work clearly to different audiences."],
  ["problem_solving", "Problem Solving", "Quality", "Breaking ambiguous problems into testable steps."],
  ["teamwork", "Teamwork", "Quality", "Collaboration, code review and giving/receiving feedback."],
  ["agile", "Agile & Scrum", "Quality", "Iterative delivery, tickets and estimation."],
  ["documentation", "Documentation", "Quality", "READMEs, design docs and clear technical writing."],
];

const PREREQS: Array<[string, string]> = [
  ["react", "html_css"],
  ["react", "javascript"],
  ["nextjs", "react"],
  ["typescript", "javascript"],
  ["tailwind", "html_css"],
  ["accessibility", "html_css"],
  ["state_management", "react"],
  ["nodejs", "javascript"],
  ["express", "nodejs"],
  ["rest_api", "nodejs"],
  ["auth_patterns", "rest_api"],
  ["auth_patterns", "sql"],
  ["caching", "rest_api"],
  ["dbms", "sql"],
  ["numpy", "python"],
  ["pandas", "python"],
  ["data_cleaning", "pandas"],
  ["visualization", "pandas"],
  ["ml_fundamentals", "statistics"],
  ["supervised_learning", "ml_fundamentals"],
  ["supervised_learning", "python"],
  ["model_evaluation", "supervised_learning"],
  ["model_evaluation", "statistics"],
  ["deep_learning", "supervised_learning"],
  ["pytorch", "deep_learning"],
  ["pytorch", "python"],
  ["nlp", "deep_learning"],
  ["llm_apps", "prompt_engineering"],
  ["llm_apps", "python"],
  ["mlops", "docker"],
  ["mlops", "ml_fundamentals"],
  ["docker", "linux"],
  ["ci_cd", "git"],
  ["ci_cd", "docker"],
  ["cloud_basics", "linux"],
  ["monitoring", "cloud_basics"],
  ["system_design", "dbms"],
  ["system_design", "networks"],
  ["appsec", "security_basics"],
  ["appsec", "rest_api"],
  ["testing", "javascript"],
];

export const INTERESTS: Array<{ id: string; label: string }> = [
  { id: "ai", label: "Artificial Intelligence" },
  { id: "ml", label: "Machine Learning" },
  { id: "data", label: "Data & Analytics" },
  { id: "web", label: "Web Development" },
  { id: "mobile", label: "Mobile Apps" },
  { id: "cloud", label: "Cloud & Infrastructure" },
  { id: "security", label: "Cybersecurity" },
  { id: "systems", label: "Systems & Backends" },
  { id: "automation", label: "Automation & Testing" },
  { id: "design", label: "Design & User Experience" },
  { id: "product", label: "Product Thinking" },
  { id: "math", label: "Mathematics" },
  { id: "research", label: "Research" },
  { id: "problem_solving", label: "Problem Solving" },
];

type RoleSeed = {
  id: string;
  title: string;
  summary: string;
  day: string;
  salary: string;
  demand: string;
  interests: string;
  entry: string;
  skills: Array<[string, number, number, 0 | 1]>;
};

const ROLES: RoleSeed[] = [
  {
    id: "ai_ml_engineer",
    title: "AI / ML Engineer",
    summary: "Builds and ships machine-learning models and the systems that serve them.",
    day: "Cleans datasets, trains and evaluates models, then packages them behind an API and monitors quality after release.",
    salary: "₹6–16 LPA entry (India, varies by company)",
    demand: "High and rising — teams need people who can take a model from notebook to production.",
    interests: "ai,ml,math,research,problem_solving",
    entry: "Strongest fit if you enjoy maths and experimentation. One deployed model with an honest evaluation beats five certificates.",
    skills: [
      ["python", 5, 4, 1],
      ["ml_fundamentals", 5, 4, 1],
      ["supervised_learning", 5, 4, 1],
      ["model_evaluation", 4, 3, 1],
      ["statistics", 4, 3, 1],
      ["pytorch", 4, 3, 0],
      ["data_cleaning", 3, 3, 0],
      ["dsa", 3, 3, 0],
      ["llm_apps", 3, 2, 0],
      ["docker", 2, 2, 0],
      ["git", 3, 2, 0],
    ],
  },
  {
    id: "data_scientist",
    title: "Data Scientist",
    summary: "Turns messy data into decisions using statistics and machine learning.",
    day: "Frames a business question, explores data, builds models, then explains the finding to people who will act on it.",
    salary: "₹6–18 LPA entry",
    demand: "Steady demand, concentrated in product and analytics-heavy companies.",
    interests: "data,ml,math,research,problem_solving",
    entry: "Two or three end-to-end analyses with clear conclusions matter more than a long tool list.",
    skills: [
      ["python", 5, 4, 1],
      ["statistics", 5, 4, 1],
      ["data_cleaning", 5, 4, 1],
      ["pandas", 4, 3, 1],
      ["ml_fundamentals", 4, 3, 1],
      ["model_evaluation", 4, 3, 0],
      ["sql", 4, 3, 1],
      ["visualization", 3, 3, 0],
      ["communication", 3, 3, 0],
    ],
  },
  {
    id: "data_analyst",
    title: "Data Analyst",
    summary: "Answers business questions with SQL, dashboards and clear reporting.",
    day: "Writes queries, validates numbers, builds dashboards and explains what changed and why.",
    salary: "₹4–9 LPA entry",
    demand: "Very high volume of entry-level roles — the most accessible data career.",
    interests: "data,product,problem_solving",
    entry: "SQL fluency plus one dashboard that led to a real decision is usually enough for interviews.",
    skills: [
      ["sql", 5, 4, 1],
      ["visualization", 4, 3, 1],
      ["statistics", 4, 3, 1],
      ["data_cleaning", 3, 3, 1],
      ["excel", 3, 3, 0],
      ["python", 3, 2, 0],
      ["communication", 4, 3, 1],
      ["documentation", 3, 2, 0],
    ],
  },
  {
    id: "frontend_developer",
    title: "Frontend Developer",
    summary: "Builds the interfaces users actually see and interact with.",
    day: "Turns designs into accessible components, wires them to APIs, and fixes layout and performance issues.",
    salary: "₹4–12 LPA entry",
    demand: "High — every product needs a web interface.",
    interests: "web,design,product,problem_solving",
    entry: "Two polished, responsive projects that call a real API and handle loading/error states.",
    skills: [
      ["html_css", 5, 4, 1],
      ["javascript", 5, 4, 1],
      ["react", 5, 4, 1],
      ["typescript", 3, 3, 0],
      ["tailwind", 3, 2, 0],
      ["accessibility", 3, 2, 0],
      ["rest_api", 3, 3, 0],
      ["git", 3, 2, 0],
      ["testing", 2, 2, 0],
    ],
  },
  {
    id: "backend_developer",
    title: "Backend Developer",
    summary: "Builds the APIs, data models and business logic behind a product.",
    day: "Designs schemas and endpoints, handles authentication, writes tests and debugs production incidents.",
    salary: "₹5–14 LPA entry",
    demand: "High — core to every non-trivial system.",
    interests: "systems,web,data,problem_solving",
    entry: "A deployed API with authentication, validation and tests shows you understand production concerns.",
    skills: [
      ["nodejs", 5, 4, 1],
      ["rest_api", 5, 4, 1],
      ["sql", 4, 3, 1],
      ["dbms", 4, 3, 1],
      ["auth_patterns", 4, 3, 1],
      ["express", 3, 3, 0],
      ["docker", 3, 2, 0],
      ["caching", 3, 2, 0],
      ["testing", 3, 2, 0],
      ["git", 3, 2, 0],
    ],
  },
  {
    id: "full_stack_developer",
    title: "Full Stack Developer",
    summary: "Ships complete features across UI, API and database.",
    day: "Moves between frontend components, backend endpoints and schema changes to deliver a feature end to end.",
    salary: "₹5–15 LPA entry",
    demand: "Very high, especially in startups and small teams.",
    interests: "web,product,systems,problem_solving",
    entry: "One complete product you built and deployed yourself is the strongest possible signal.",
    skills: [
      ["javascript", 5, 4, 1],
      ["html_css", 4, 3, 1],
      ["react", 4, 3, 1],
      ["nodejs", 4, 3, 1],
      ["rest_api", 4, 3, 1],
      ["sql", 4, 3, 1],
      ["dbms", 3, 3, 0],
      ["nextjs", 3, 2, 0],
      ["auth_patterns", 3, 2, 0],
      ["git", 3, 2, 0],
    ],
  },
  {
    id: "devops_cloud_engineer",
    title: "DevOps / Cloud Engineer",
    summary: "Automates building, deploying and running software reliably.",
    day: "Maintains pipelines, container images and infrastructure, and responds when deployments or alerts break.",
    salary: "₹5–14 LPA entry",
    demand: "High — reliability and cloud cost work never stops.",
    interests: "cloud,systems,automation,problem_solving",
    entry: "One reproducible deployment pipeline you can explain end to end, including what happens when it fails.",
    skills: [
      ["linux", 5, 4, 1],
      ["docker", 5, 4, 1],
      ["ci_cd", 5, 4, 1],
      ["cloud_basics", 4, 3, 1],
      ["monitoring", 4, 3, 1],
      ["git", 3, 3, 0],
      ["networks", 3, 3, 0],
      ["python", 3, 2, 0],
      ["security_basics", 3, 3, 0],
    ],
  },
  {
    id: "cybersecurity_analyst",
    title: "Cybersecurity Analyst",
    summary: "Finds and closes security weaknesses before attackers do.",
    day: "Reviews configurations and code, triages alerts, tests inputs and documents findings with fixes.",
    salary: "₹4–12 LPA entry",
    demand: "Growing, with strong demand in fintech and enterprise.",
    interests: "security,systems,research,problem_solving",
    entry: "Hands-on lab reports plus one application you hardened yourself.",
    skills: [
      ["security_basics", 5, 4, 1],
      ["networks", 5, 4, 1],
      ["linux", 4, 3, 1],
      ["appsec", 4, 3, 1],
      ["operating_systems", 3, 3, 0],
      ["python", 3, 2, 0],
      ["documentation", 3, 2, 0],
      ["communication", 3, 2, 0],
    ],
  },
  {
    id: "mlops_engineer",
    title: "MLOps Engineer",
    summary: "Keeps machine-learning systems reproducible, deployed and monitored.",
    day: "Packages training pipelines, versions data and models, automates deployment and watches for drift.",
    salary: "₹7–18 LPA entry",
    demand: "Niche but rising fast as companies move models into production.",
    interests: "ml,cloud,automation,systems",
    entry: "Often entered from backend or data engineering. Show one automated ML pipeline with monitoring.",
    skills: [
      ["mlops", 5, 4, 1],
      ["python", 4, 3, 1],
      ["ml_fundamentals", 4, 3, 1],
      ["docker", 4, 3, 1],
      ["ci_cd", 4, 3, 1],
      ["cloud_basics", 3, 3, 0],
      ["monitoring", 3, 3, 0],
      ["linux", 3, 3, 0],
      ["sql", 3, 2, 0],
    ],
  },
  {
    id: "qa_automation_engineer",
    title: "QA Automation Engineer",
    summary: "Builds automated tests that keep releases safe and fast.",
    day: "Writes test suites, reproduces bugs, wires tests into CI and reports quality risk before release.",
    salary: "₹4–10 LPA entry",
    demand: "Stable demand, strongest in product companies.",
    interests: "automation,problem_solving,web,systems",
    entry: "A CI-connected test suite for a real application is the clearest proof of ability.",
    skills: [
      ["testing", 5, 4, 1],
      ["javascript", 4, 3, 1],
      ["debugging", 4, 3, 1],
      ["rest_api", 3, 3, 0],
      ["python", 3, 3, 0],
      ["ci_cd", 3, 2, 0],
      ["sql", 3, 2, 0],
      ["communication", 3, 2, 0],
    ],
  },
];

type ProjectSeed = {
  id: string;
  title: string;
  brief: string;
  level: number;
  skills: string[];
  deliverables: string[];
  rubric: string[];
  hours: number;
  blurb: string;
  role?: string;
  checklist?: string[];
  judging?: string;
  fallback?: string;
};

const PROJECTS: ProjectSeed[] = [
  {
    id: "grade_tracker",
    title: "Student Grade Tracker (CLI → Web)",
    brief: "Store subjects and marks, compute GPA, and surface the weakest subject with a clear report.",
    level: 1,
    skills: ["python", "sql"],
    deliverables: ["Working CLI or small web form", "SQLite schema with a migration note", "README with usage examples"],
    rubric: ["Data persists between runs", "GPA maths is correct and tested", "Edge cases (empty/duplicate entries) handled"],
    hours: 8,
    blurb: "A small tool that shows you can model data and ship something usable.",
  },
  {
    id: "portfolio_site",
    title: "Responsive Portfolio Site",
    brief: "Build a personal site with projects, contact and a case study per project. Must work at 390px and 1440px.",
    level: 1,
    skills: ["html_css", "tailwind", "accessibility"],
    deliverables: ["Deployed URL", "Responsive layout at 3 breakpoints", "Lighthouse accessibility score noted in README"],
    rubric: ["No horizontal scroll on mobile", "Keyboard navigable", "Semantic HTML with alt text"],
    hours: 12,
    blurb: "The single highest-leverage portfolio piece for a frontend application.",
  },
  {
    id: "bookstore_api",
    title: "Bookstore REST API",
    brief: "CRUD API for books and authors with validation, pagination and meaningful status codes.",
    level: 2,
    skills: ["nodejs", "express", "rest_api", "sql"],
    deliverables: ["OpenAPI-style endpoint table in README", "Seeded database", "Postman/curl examples"],
    rubric: ["Validation rejects bad input with 400", "404 vs 500 distinguished", "Pagination implemented"],
    hours: 14,
    blurb: "Proves you can design an API another developer could actually consume.",
  },
  {
    id: "auth_dashboard",
    title: "Authenticated Dashboard",
    brief: "Sign-up/sign-in with hashed passwords and sessions, then a dashboard showing the user's own data only.",
    level: 2,
    skills: ["auth_patterns", "nodejs", "react", "sql"],
    deliverables: ["Auth flow with logout", "Per-user data isolation", "Security notes in README"],
    rubric: ["Passwords hashed, never stored plain", "Unauthenticated requests blocked server-side", "No user can read another user's rows"],
    hours: 16,
    blurb: "Auth is where juniors get filtered out — doing it correctly is a strong differentiator.",
  },
  {
    id: "sales_dashboard",
    title: "Sales Data Dashboard",
    brief: "Clean a messy CSV, answer five business questions, and present findings in charts with commentary.",
    level: 2,
    skills: ["pandas", "data_cleaning", "visualization"],
    deliverables: ["Notebook or script with cleaning steps", "Five charts with one-sentence insights", "Data quality summary"],
    rubric: ["Missing values handled explicitly", "Charts labelled with units", "Each insight states the 'so what'"],
    hours: 12,
    blurb: "Shows you can turn raw data into a decision someone could act on.",
  },
  {
    id: "churn_model",
    title: "Customer Churn Prediction",
    brief: "Train a classifier on a public churn dataset, compare two models, and report honest metrics.",
    level: 3,
    skills: ["supervised_learning", "model_evaluation", "pandas", "statistics"],
    deliverables: ["Baseline vs improved model", "Confusion matrix and precision/recall discussion", "Leakage check"],
    rubric: ["Proper train/validation split", "Metric choice justified", "Limitations stated honestly"],
    hours: 18,
    blurb: "The classic portfolio ML project — done properly it demonstrates evaluation judgement.",
  },
  {
    id: "image_classifier",
    title: "Image Classifier with PyTorch",
    brief: "Fine-tune or train a CNN on a small dataset and expose predictions through a simple UI.",
    level: 3,
    skills: ["pytorch", "deep_learning", "python"],
    deliverables: ["Training script with reproducible seeds", "Accuracy/loss curves", "Inference demo"],
    rubric: ["Validation split respected", "Overfitting discussed", "Inference works on unseen images"],
    hours: 22,
    blurb: "Demonstrates deep learning beyond copying a tutorial.",
  },
  {
    id: "rag_study_assistant",
    title: "RAG Study Assistant",
    brief: "Answer questions over your own course notes with citations, and refuse when the notes don't cover it.",
    level: 3,
    skills: ["llm_apps", "prompt_engineering", "python", "rest_api"],
    deliverables: ["Ingestion + retrieval pipeline", "Answers with source citations", "Refusal behaviour demo"],
    rubric: ["Citations point to real chunks", "Out-of-scope questions refused", "Prompt and model documented"],
    hours: 20,
    blurb: "The most relevant 2026 portfolio project for AI application roles.",
  },
  {
    id: "resume_parser",
    title: "Resume Skill Extractor",
    brief: "Extract skills from PDF resumes and match them against a job description with a gap report.",
    level: 3,
    skills: ["nlp", "python", "data_cleaning"],
    deliverables: ["Parser handling 5 sample resumes", "Skill taxonomy mapping", "Gap report output"],
    rubric: ["Handles varied formatting", "Unknown skills flagged, not invented", "Precision discussed with examples"],
    hours: 16,
    blurb: "Directly useful to recruiters and a natural conversation starter.",
  },
  {
    id: "dockerized_api",
    title: "Dockerised API Deployment",
    brief: "Containerise an existing API, add a multi-stage build, and document running it with one command.",
    level: 2,
    skills: ["docker", "linux", "ci_cd"],
    deliverables: ["Dockerfile with small final image", "docker run/compose instructions", "Image size comparison"],
    rubric: ["No secrets baked into image", "Runs as non-root", "Documented restart/healthcheck behaviour"],
    hours: 10,
    blurb: "Shows deployment competence that most student projects skip.",
  },
  {
    id: "ci_pipeline",
    title: "CI/CD Pipeline with GitHub Actions",
    brief: "Add automated tests, linting and a deploy step to a real repository with status checks.",
    level: 2,
    skills: ["ci_cd", "git", "testing"],
    deliverables: ["Workflow YAML", "Failing-test screenshot proving the gate works", "Deploy step documented"],
    rubric: ["Pipeline fails on broken tests", "Caching or matrix strategy used", "Secrets via repository secrets"],
    hours: 10,
    blurb: "Proves you can automate quality rather than just claim it.",
  },
  {
    id: "monitoring_stack",
    title: "Service Monitoring & Alerts",
    brief: "Instrument a small service with metrics and logs, then trigger and document a real alert.",
    level: 3,
    skills: ["monitoring", "cloud_basics", "linux"],
    deliverables: ["Dashboard screenshot", "Alert rule + fired alert evidence", "Runbook for the alert"],
    rubric: ["Metrics meaningful (latency, errors, saturation)", "Alert has a threshold and owner", "Runbook lists first three actions"],
    hours: 14,
    blurb: "Operations maturity is rare in student portfolios.",
  },
  {
    id: "security_audit",
    title: "Security Audit of Your Own App",
    brief: "Audit an app you built against the OWASP Top 10 and fix at least three real findings.",
    level: 3,
    skills: ["security_basics", "appsec", "networks"],
    deliverables: ["Findings table with severity", "Before/after evidence per fix", "Residual risk section"],
    rubric: ["Findings are real, not theoretical", "Fixes verified by retest", "No secrets in repo history"],
    hours: 16,
    blurb: "Security roles hire on demonstrated findings, not certifications alone.",
  },
  {
    id: "sql_case_study",
    title: "SQL Analytics Case Study",
    brief: "Answer ten business questions on a public dataset using joins, window functions and CTEs.",
    level: 2,
    skills: ["sql", "dbms", "statistics"],
    deliverables: ["Schema diagram", "Ten documented queries", "Index added with before/after timing"],
    rubric: ["Window functions used correctly", "Queries readable and commented", "Index effect measured"],
    hours: 12,
    blurb: "The fastest way to prove analyst-grade SQL.",
  },
  {
    id: "dsa_notebook",
    title: "DSA Pattern Notebook",
    brief: "Implement 40 problems across 8 patterns with complexity notes and a personal mistake log.",
    level: 2,
    skills: ["dsa", "problem_solving", "python"],
    deliverables: ["40 solutions grouped by pattern", "Complexity table", "Mistake log with fixes"],
    rubric: ["Patterns named correctly", "Complexity justified", "Mistake log shows reflection"],
    hours: 24,
    blurb: "Interview-ready proof of consistent practice, not just problem counts.",
  },
  {
    id: "system_design_doc",
    title: "System Design Document",
    brief: "Design a URL shortener or notification service: requirements, API, schema, scaling and trade-offs.",
    level: 3,
    skills: ["system_design", "dbms", "networks", "documentation"],
    deliverables: ["Design doc with diagrams", "Capacity estimate", "Failure-mode section"],
    rubric: ["Requirements scoped explicitly", "Trade-offs argued, not listed", "Bottlenecks identified"],
    hours: 12,
    blurb: "A written design doc is the clearest evidence of engineering maturity.",
  },
  {
    id: "accessible_forms",
    title: "Accessible Form Component Library",
    brief: "Build 5 form components that work with keyboard and screen readers, with tests.",
    level: 2,
    skills: ["accessibility", "html_css", "testing", "react"],
    deliverables: ["Component library", "Keyboard-only demo recording", "ARIA decisions explained"],
    rubric: ["Focus management correct", "Labels and errors announced", "Tested with a screen reader"],
    hours: 14,
    blurb: "Accessibility skill is scarce and immediately visible to reviewers.",
  },
  {
    id: "e2e_suite",
    title: "End-to-End Test Suite",
    brief: "Write E2E tests for a real web app covering the critical signup → core action → logout path.",
    level: 2,
    skills: ["testing", "javascript", "ci_cd"],
    deliverables: ["Test suite with page objects", "CI run on every PR", "Flake analysis"],
    rubric: ["Tests assert behaviour, not implementation", "Selectors are stable", "Failures produce useful output"],
    hours: 12,
    blurb: "QA roles hire on exactly this artefact.",
  },
  {
    id: "ml_pipeline",
    title: "Automated ML Pipeline",
    brief: "Turn a notebook model into a reproducible pipeline: data versioning, training, evaluation and deployment.",
    level: 3,
    skills: ["mlops", "docker", "python", "ci_cd"],
    deliverables: ["One-command training run", "Model artefact + metrics log", "Serving endpoint"],
    rubric: ["Runs reproducibly from scratch", "Metrics tracked per run", "Rollback path documented"],
    hours: 22,
    blurb: "The defining MLOps portfolio piece.",
  },
  {
    id: "interview_bank_app",
    title: "Interview Question Bank App",
    brief: "Full-stack app where users add questions by role, practise answers and track weak topics.",
    level: 2,
    skills: ["react", "nodejs", "rest_api", "sql"],
    deliverables: ["Deployed app", "Per-user data isolation", "Progress view"],
    rubric: ["CRUD complete", "Validation on both sides", "State handling on slow networks"],
    hours: 18,
    blurb: "A genuinely useful tool that doubles as your own interview prep.",
  },
];

/** Legacy generic briefs stay as a fallback; role-specific projects come first. */
const ALL_PROJECTS: ProjectSeed[] = [...PROJECTS, ...ROLE_PROJECTS];

type ResourceSeed = { title: string; provider: string; url: string; type: string; skill: string; level: number };

const RESOURCES: ResourceSeed[] = [
  { title: "The Python Tutorial", provider: "Python.org", url: "https://docs.python.org/3/tutorial/", type: "docs", skill: "python", level: 1 },
  { title: "Automate the Boring Stuff with Python", provider: "Al Sweigart", url: "https://automatetheboringstuff.com/", type: "book", skill: "python", level: 1 },
  { title: "MDN JavaScript Guide", provider: "MDN", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide", type: "docs", skill: "javascript", level: 1 },
  { title: "JavaScript30", provider: "Wes Bos", url: "https://javascript30.com/", type: "practice", skill: "javascript", level: 2 },
  { title: "TypeScript Handbook", provider: "Microsoft", url: "https://www.typescriptlang.org/docs/handbook/intro.html", type: "docs", skill: "typescript", level: 2 },
  { title: "SQLBolt Interactive SQL", provider: "SQLBolt", url: "https://sqlbolt.com/", type: "practice", skill: "sql", level: 1 },
  { title: "PostgreSQL Tutorial", provider: "PostgreSQL", url: "https://www.postgresql.org/docs/current/tutorial.html", type: "docs", skill: "sql", level: 2 },
  { title: "Pro Git (free book)", provider: "git-scm.com", url: "https://git-scm.com/book/en/v2", type: "book", skill: "git", level: 1 },
  { title: "Linux Journey", provider: "Linux Journey", url: "https://linuxjourney.com/", type: "course", skill: "linux", level: 1 },
  { title: "Responsive Web Design", provider: "freeCodeCamp", url: "https://www.freecodecamp.org/learn/2022/responsive-web-design/", type: "course", skill: "html_css", level: 1 },
  { title: "React Learn (official)", provider: "react.dev", url: "https://react.dev/learn", type: "docs", skill: "react", level: 2 },
  { title: "Next.js Learn Course", provider: "Vercel", url: "https://nextjs.org/learn", type: "course", skill: "nextjs", level: 2 },
  { title: "Tailwind CSS Docs", provider: "Tailwind Labs", url: "https://tailwindcss.com/docs", type: "docs", skill: "tailwind", level: 1 },
  { title: "Web Accessibility Initiative Tutorials", provider: "W3C", url: "https://www.w3.org/WAI/tutorials/", type: "docs", skill: "accessibility", level: 2 },
  { title: "Managing State in React", provider: "react.dev", url: "https://react.dev/learn/managing-state", type: "docs", skill: "state_management", level: 2 },
  { title: "Node.js Learn", provider: "Node.js", url: "https://nodejs.org/en/learn", type: "docs", skill: "nodejs", level: 2 },
  { title: "Express Getting Started", provider: "Express", url: "https://expressjs.com/en/starter/installing.html", type: "docs", skill: "express", level: 2 },
  { title: "HTTP Semantics (RFC 9110 overview)", provider: "MDN", url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview", type: "docs", skill: "rest_api", level: 2 },
  { title: "OWASP Authentication Cheat Sheet", provider: "OWASP", url: "https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html", type: "docs", skill: "auth_patterns", level: 3 },
  { title: "Caching Best Practices", provider: "AWS", url: "https://aws.amazon.com/caching/best-practices/", type: "article", skill: "caching", level: 3 },
  { title: "NumPy Absolute Beginners", provider: "NumPy", url: "https://numpy.org/doc/stable/user/absolute_beginners.html", type: "docs", skill: "numpy", level: 1 },
  { title: "Pandas 10 Minutes to pandas", provider: "pandas", url: "https://pandas.pydata.org/docs/user_guide/10min.html", type: "docs", skill: "pandas", level: 1 },
  { title: "Kaggle Data Cleaning", provider: "Kaggle Learn", url: "https://www.kaggle.com/learn/data-cleaning", type: "course", skill: "data_cleaning", level: 2 },
  { title: "Seeing Theory (visual statistics)", provider: "Brown University", url: "https://seeing-theory.brown.edu/", type: "course", skill: "statistics", level: 1 },
  { title: "Kaggle Data Visualization", provider: "Kaggle Learn", url: "https://www.kaggle.com/learn/data-visualization", type: "course", skill: "visualization", level: 2 },
  { title: "Google Sheets Training", provider: "Google", url: "https://support.google.com/a/users/answer/9282959", type: "course", skill: "excel", level: 1 },
  { title: "Machine Learning Crash Course", provider: "Google", url: "https://developers.google.com/machine-learning/crash-course", type: "course", skill: "ml_fundamentals", level: 2 },
  { title: "scikit-learn User Guide", provider: "scikit-learn", url: "https://scikit-learn.org/stable/user_guide.html", type: "docs", skill: "supervised_learning", level: 2 },
  { title: "Model Evaluation Guide", provider: "scikit-learn", url: "https://scikit-learn.org/stable/modules/model_evaluation.html", type: "docs", skill: "model_evaluation", level: 3 },
  { title: "Deep Learning Specialization", provider: "DeepLearning.AI", url: "https://www.coursera.org/specializations/deep-learning", type: "course", skill: "deep_learning", level: 3 },
  { title: "PyTorch 60 Minute Blitz", provider: "PyTorch", url: "https://pytorch.org/tutorials/beginner/deep_learning_60min_blitz.html", type: "course", skill: "pytorch", level: 2 },
  { title: "Hugging Face NLP Course", provider: "Hugging Face", url: "https://huggingface.co/learn/nlp-course", type: "course", skill: "nlp", level: 3 },
  { title: "Prompt Engineering Guide", provider: "DAIR.AI", url: "https://www.promptingguide.ai/", type: "docs", skill: "prompt_engineering", level: 2 },
  { title: "Building LLM Apps with RAG", provider: "LangChain", url: "https://python.langchain.com/docs/tutorials/rag/", type: "docs", skill: "llm_apps", level: 3 },
  { title: "MLOps Zoomcamp (free)", provider: "DataTalksClub", url: "https://github.com/DataTalksClub/mlops-zoomcamp", type: "course", skill: "mlops", level: 3 },
  { title: "Docker Getting Started", provider: "Docker", url: "https://docs.docker.com/get-started/", type: "docs", skill: "docker", level: 1 },
  { title: "GitHub Actions Quickstart", provider: "GitHub", url: "https://docs.github.com/en/actions/quickstart", type: "docs", skill: "ci_cd", level: 2 },
  { title: "AWS Cloud Practitioner Essentials", provider: "AWS Skill Builder", url: "https://explore.skillbuilder.aws/learn", type: "course", skill: "cloud_basics", level: 2 },
  { title: "Prometheus Monitoring Guide", provider: "Prometheus", url: "https://prometheus.io/docs/introduction/overview/", type: "docs", skill: "monitoring", level: 3 },
  { title: "NeetCode 150 Roadmap", provider: "NeetCode", url: "https://neetcode.io/roadmap", type: "practice", skill: "dsa", level: 2 },
  { title: "Refactoring Guru Design Patterns", provider: "Refactoring Guru", url: "https://refactoring.guru/design-patterns", type: "docs", skill: "oop", level: 2 },
  { title: "Database Design Basics", provider: "Lucidchart", url: "https://www.lucidchart.com/pages/database-diagram/database-design", type: "article", skill: "dbms", level: 2 },
  { title: "Operating Systems: Three Easy Pieces", provider: "Wisconsin", url: "https://pages.cs.wisc.edu/~remzi/OSTEP/", type: "book", skill: "operating_systems", level: 3 },
  { title: "Computer Networking: A Top-Down Approach resources", provider: "Gaia CS", url: "https://gaia.cs.umass.edu/kurose_ross/interactive/", type: "course", skill: "networks", level: 2 },
  { title: "System Design Primer", provider: "GitHub", url: "https://github.com/donnemartin/system-design-primer", type: "repo", skill: "system_design", level: 3 },
  { title: "OWASP Top 10", provider: "OWASP", url: "https://owasp.org/www-project-top-ten/", type: "docs", skill: "appsec", level: 2 },
  { title: "TryHackMe Free Rooms", provider: "TryHackMe", url: "https://tryhackme.com/", type: "practice", skill: "security_basics", level: 1 },
  { title: "Testing JavaScript", provider: "Kent C. Dodds", url: "https://testingjavascript.com/", type: "course", skill: "testing", level: 2 },
  { title: "How to Debug (Julia Evans zines)", provider: "Julia Evans", url: "https://jvns.ca/categories/debugging/", type: "article", skill: "debugging", level: 1 },
  { title: "Technical Writing One", provider: "Google", url: "https://developers.google.com/tech-writing/one", type: "course", skill: "documentation", level: 1 },
  { title: "Agile 101", provider: "Atlassian", url: "https://www.atlassian.com/agile", type: "article", skill: "agile", level: 1 },
  { title: "Google Technical Interview Guide", provider: "Google Careers", url: "https://www.google.com/about/careers/applications/interview-tips/", type: "article", skill: "communication", level: 2 },
  { title: "Problem Solving Strategies", provider: "Polya / BSCS", url: "https://en.wikipedia.org/wiki/How_to_Solve_It", type: "book", skill: "problem_solving", level: 1 },
  { title: "Pair Programming & Code Review Guide", provider: "GitHub", url: "https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/reviewing-changes-in-pull-requests", type: "docs", skill: "teamwork", level: 2 },
];

type ItemSeed = {
  skill: string;
  prompt: string;
  options: string[];
  answer: number;
  explanation: string;
  difficulty: number;
};

const ITEMS: ItemSeed[] = [
  {
    skill: "python",
    prompt: "What is the output of `[1, 2, 3][::-1]`?",
    options: ["[3, 2, 1]", "[1, 2, 3]", "Error", "[3, 2]"],
    answer: 0,
    explanation: "A step of -1 reverses the list.",
    difficulty: 1,
  },
  {
    skill: "python",
    prompt: "Which structure gives O(1) average membership testing?",
    options: ["list", "tuple", "set", "str"],
    answer: 2,
    explanation: "Sets use hashing, so `in` is O(1) on average.",
    difficulty: 2,
  },
  {
    skill: "javascript",
    prompt: "What does `typeof null` return in JavaScript?",
    options: ['"null"', '"object"', '"undefined"', '"number"'],
    answer: 1,
    explanation: "A long-standing quirk: typeof null is 'object'.",
    difficulty: 2,
  },
  {
    skill: "javascript",
    prompt: "Which method creates a new array without mutating the original?",
    options: ["push", "splice", "map", "sort"],
    answer: 2,
    explanation: "map returns a new array; push/splice/sort mutate in place.",
    difficulty: 1,
  },
  {
    skill: "react",
    prompt: "What does the dependency array of useEffect control?",
    options: ["Which props the component accepts", "When the effect re-runs", "The render order of children", "Whether state is persisted"],
    answer: 1,
    explanation: "The effect re-runs when a listed dependency changes.",
    difficulty: 2,
  },
  {
    skill: "react",
    prompt: "Why should list items have stable `key` props?",
    options: ["To style them", "So React can match elements across renders", "To sort the list automatically", "Keys are optional and have no effect"],
    answer: 1,
    explanation: "Keys let React reconcile items correctly; unstable keys cause state bugs.",
    difficulty: 2,
  },
  {
    skill: "html_css",
    prompt: "Which CSS property controls space *inside* an element's border?",
    options: ["margin", "padding", "gap", "outline"],
    answer: 1,
    explanation: "Padding is inside the border; margin is outside.",
    difficulty: 1,
  },
  {
    skill: "html_css",
    prompt: "Which unit scales with the user's root font size?",
    options: ["px", "rem", "vh", "pt"],
    answer: 1,
    explanation: "rem is relative to the root font size, so it respects user settings.",
    difficulty: 2,
  },
  {
    skill: "sql",
    prompt: "Which clause filters groups *after* aggregation?",
    options: ["WHERE", "HAVING", "ORDER BY", "LIMIT"],
    answer: 1,
    explanation: "WHERE filters rows before grouping; HAVING filters groups.",
    difficulty: 2,
  },
  {
    skill: "sql",
    prompt: "An INNER JOIN between a 10-row and a 5-row table on a non-matching column returns…",
    options: ["50 rows", "10 rows", "5 rows", "Only matching rows, possibly 0"],
    answer: 3,
    explanation: "INNER JOIN returns only rows where the join condition matches.",
    difficulty: 2,
  },
  {
    skill: "git",
    prompt: "Which command moves your branch pointer and rewrites history?",
    options: ["git revert", "git reset --hard", "git fetch", "git stash"],
    answer: 1,
    explanation: "reset --hard moves the pointer and discards working changes; revert creates a new commit.",
    difficulty: 2,
  },
  {
    skill: "git",
    prompt: "What does `git pull --rebase` do differently from a plain pull?",
    options: ["It deletes local commits", "It replays local commits on top of the remote branch", "It only fetches tags", "It merges with a merge commit"],
    answer: 1,
    explanation: "Rebase replays your commits, producing linear history instead of a merge commit.",
    difficulty: 3,
  },
  {
    skill: "rest_api",
    prompt: "A client sends invalid JSON to your API. The most correct status code is…",
    options: ["200", "400", "401", "500"],
    answer: 1,
    explanation: "Bad request payload is a client error: 400.",
    difficulty: 1,
  },
  {
    skill: "rest_api",
    prompt: "Which HTTP method should be idempotent for the same request body?",
    options: ["POST", "PUT", "PATCH only", "None"],
    answer: 1,
    explanation: "PUT replaces a resource; repeating it yields the same state.",
    difficulty: 3,
  },
  {
    skill: "nodejs",
    prompt: "What is the Node.js event loop responsible for?",
    options: ["Compiling JavaScript", "Scheduling async callbacks on a single thread", "Managing Docker containers", "Rendering the DOM"],
    answer: 1,
    explanation: "Node runs JS on one thread and schedules async work through the event loop.",
    difficulty: 2,
  },
  {
    skill: "nodejs",
    prompt: "Which is CPU-bound work that would block a Node server?",
    options: ["Reading a file with fs.promises", "A tight loop computing hashes", "Awaiting an HTTP call", "A database query"],
    answer: 1,
    explanation: "Synchronous CPU work blocks the single event-loop thread.",
    difficulty: 3,
  },
  {
    skill: "dsa",
    prompt: "What is the time complexity of binary search on a sorted array of n elements?",
    options: ["O(1)", "O(log n)", "O(n)", "O(n log n)"],
    answer: 1,
    explanation: "Each step halves the search space.",
    difficulty: 1,
  },
  {
    skill: "dsa",
    prompt: "Which structure best implements a FIFO queue with O(1) operations?",
    options: ["Array with shift()", "Linked list with head/tail pointers", "Binary heap", "Hash map"],
    answer: 1,
    explanation: "A linked list with both pointers gives O(1) enqueue and dequeue.",
    difficulty: 2,
  },
  {
    skill: "statistics",
    prompt: "A p-value of 0.03 means…",
    options: ["3% chance the hypothesis is true", "3% chance of seeing data this extreme if the null were true", "The effect size is 3%", "The result is certainly important"],
    answer: 1,
    explanation: "It is the probability of the data under the null, not the probability the null is true.",
    difficulty: 3,
  },
  {
    skill: "statistics",
    prompt: "Which measure is most affected by outliers?",
    options: ["Median", "Mean", "Mode", "Interquartile range"],
    answer: 1,
    explanation: "The mean uses every value, so extreme values pull it.",
    difficulty: 1,
  },
  {
    skill: "ml_fundamentals",
    prompt: "Your model scores 99% on training data and 62% on test data. This is…",
    options: ["Underfitting", "Overfitting", "Data leakage", "Perfect generalisation"],
    answer: 1,
    explanation: "A large train/test gap indicates overfitting.",
    difficulty: 1,
  },
  {
    skill: "ml_fundamentals",
    prompt: "Why split data into train and test sets?",
    options: ["To train faster", "To estimate performance on unseen data", "To reduce features", "To balance classes"],
    answer: 1,
    explanation: "Held-out data estimates generalisation.",
    difficulty: 1,
  },
  {
    skill: "data_cleaning",
    prompt: "You find 12% of rows have a missing target value. Best first step?",
    options: ["Fill with the mean", "Drop them silently", "Investigate why they are missing, then decide", "Train anyway"],
    answer: 2,
    explanation: "Missingness may be informative; understand the mechanism before imputing or dropping.",
    difficulty: 2,
  },
  {
    skill: "data_cleaning",
    prompt: "Which is most likely to cause data leakage?",
    options: ["Scaling after splitting", "Scaling before splitting", "Removing duplicates", "Encoding categories"],
    answer: 1,
    explanation: "Fitting scalers on the full dataset leaks test statistics into training.",
    difficulty: 3,
  },
  {
    skill: "supervised_learning",
    prompt: "Which task is regression, not classification?",
    options: ["Spam detection", "Predicting house price", "Digit recognition", "Churn yes/no"],
    answer: 1,
    explanation: "Predicting a continuous value is regression.",
    difficulty: 1,
  },
  {
    skill: "supervised_learning",
    prompt: "Your dataset is 95% negative, 5% positive. Accuracy of a model predicting always-negative is…",
    options: ["5%", "50%", "95%", "Undefined"],
    answer: 2,
    explanation: "Always predicting the majority class yields 95% accuracy while being useless — use precision/recall.",
    difficulty: 2,
  },
  {
    skill: "model_evaluation",
    prompt: "For a fraud detector where missing fraud is expensive, prioritise…",
    options: ["Accuracy", "Recall", "Specificity", "Training speed"],
    answer: 1,
    explanation: "Recall captures how many true frauds you found.",
    difficulty: 2,
  },
  {
    skill: "model_evaluation",
    prompt: "K-fold cross-validation mainly helps you…",
    options: ["Train faster", "Get a more reliable performance estimate", "Avoid preprocessing", "Increase accuracy directly"],
    answer: 1,
    explanation: "It averages over multiple splits, reducing variance of the estimate.",
    difficulty: 2,
  },
  {
    skill: "docker",
    prompt: "What does a multi-stage Docker build primarily reduce?",
    options: ["Runtime memory", "Final image size", "Network latency", "CPU usage"],
    answer: 1,
    explanation: "Build tooling stays in an earlier stage, so the final image only carries runtime artefacts.",
    difficulty: 2,
  },
  {
    skill: "docker",
    prompt: "Why run a container as a non-root user?",
    options: ["It is faster", "It limits the damage of a container escape", "It enables networking", "It reduces image size"],
    answer: 1,
    explanation: "Least privilege limits blast radius if the app is compromised.",
    difficulty: 3,
  },
  {
    skill: "linux",
    prompt: "Which command shows which process is listening on port 3000?",
    options: ["ls -la", "ss -lptn 'sport = :3000'", "df -h", "uname -a"],
    answer: 1,
    explanation: "ss lists sockets; -p shows the owning process.",
    difficulty: 2,
  },
  {
    skill: "linux",
    prompt: "What does `chmod 640 file` grant?",
    options: ["Owner rw, group r, others none", "Everyone rw", "Owner r, group w", "Owner rwx, group rwx"],
    answer: 0,
    explanation: "6 = rw for owner, 4 = r for group, 0 = none for others.",
    difficulty: 2,
  },
  {
    skill: "security_basics",
    prompt: "Storing passwords with SHA-256 alone is unsafe mainly because…",
    options: ["SHA-256 is too slow", "It is fast to brute-force and unsalted", "It produces short hashes", "It is not standard"],
    answer: 1,
    explanation: "Fast hashes are cheap to attack at scale; use a slow, salted KDF such as scrypt/bcrypt/argon2.",
    difficulty: 2,
  },
  {
    skill: "security_basics",
    prompt: "Defence in depth means…",
    options: ["One very strong control", "Multiple independent layers of control", "Encrypting everything twice", "Hiring more analysts"],
    answer: 1,
    explanation: "Layered controls so one failure does not mean total compromise.",
    difficulty: 1,
  },
  {
    skill: "testing",
    prompt: "A good unit test should…",
    options: ["Hit the real database", "Test one behaviour and fail for one reason", "Cover many features at once", "Depend on execution order"],
    answer: 1,
    explanation: "Focused tests localise failures.",
    difficulty: 1,
  },
  {
    skill: "testing",
    prompt: "End-to-end tests are most valuable for…",
    options: ["Testing every branch", "Critical user journeys", "Replacing unit tests", "Measuring code coverage"],
    answer: 1,
    explanation: "E2E is slow and brittle, so reserve it for critical paths.",
    difficulty: 2,
  },
];

type InterviewSeed = { role: string; skill: string; type: string; prompt: string; rubric: string; level: number };

const INTERVIEW_QUESTIONS: InterviewSeed[] = [
  {
    role: "ai_ml_engineer",
    skill: "model_evaluation",
    type: "concept",
    prompt: "Your model has 94% accuracy but the business says it is useless. How do you investigate?",
    rubric: "Mentions class imbalance, confusion matrix, precision/recall trade-off, business cost of error types, and a concrete next step such as resampling or threshold tuning.",
    level: 3,
  },
  {
    role: "ai_ml_engineer",
    skill: "supervised_learning",
    type: "concept",
    prompt: "Explain overfitting to a non-technical stakeholder, then say how you would fix it.",
    rubric: "Uses an analogy, names concrete remedies (more data, regularisation, simpler model, early stopping), and states how they would verify the fix.",
    level: 2,
  },
  {
    role: "ai_ml_engineer",
    skill: "llm_apps",
    type: "design",
    prompt: "Design a RAG assistant over a company's internal documentation. What breaks first?",
    rubric: "Covers chunking, retrieval quality, citations, access control per document, refusal on missing context, evaluation and freshness of the index.",
    level: 4,
  },
  {
    role: "data_scientist",
    skill: "statistics",
    type: "concept",
    prompt: "An A/B test shows +2% conversion with p = 0.04 after 3 days. What questions do you ask before shipping?",
    rubric: "Asks about sample size and power, peeking/early stopping, practical significance, segment effects, novelty effect and guardrail metrics.",
    level: 3,
  },
  {
    role: "data_scientist",
    skill: "data_cleaning",
    type: "scenario",
    prompt: "You receive a dataset where 30% of revenue rows are missing. Walk me through your approach.",
    rubric: "Investigates missingness mechanism, distinguishes MAR/MNAR, checks downstream impact, proposes sensitivity analysis rather than blind imputation.",
    level: 3,
  },
  {
    role: "data_analyst",
    skill: "sql",
    type: "concept",
    prompt: "Write a query to find the second-highest salary per department, and explain your approach.",
    rubric: "Mentions window functions (DENSE_RANK/ROW_NUMBER) or correlated subquery, handles ties explicitly, discusses index usage.",
    level: 3,
  },
  {
    role: "data_analyst",
    skill: "communication",
    type: "behavioural",
    prompt: "Tell me about a time you had to explain a surprising number to a stakeholder who did not believe it.",
    rubric: "Structured STAR answer, shows validation of the data first, then framing for the audience, and a concrete outcome.",
    level: 2,
  },
  {
    role: "frontend_developer",
    skill: "react",
    type: "concept",
    prompt: "A list re-renders on every keystroke in a search box. How do you diagnose and fix it?",
    rubric: "Profiler first, then memoisation, stable keys, debouncing input, lifting state correctly, avoiding new object props each render.",
    level: 3,
  },
  {
    role: "frontend_developer",
    skill: "accessibility",
    type: "concept",
    prompt: "How would you make a custom dropdown accessible?",
    rubric: "Roles and ARIA state, keyboard interaction (arrows, escape, enter), focus management, screen-reader announcements, testing approach.",
    level: 3,
  },
  {
    role: "backend_developer",
    skill: "auth_patterns",
    type: "design",
    prompt: "Design authentication for a web app used by students on shared computers.",
    rubric: "Hashed passwords with a slow KDF, HttpOnly/SameSite cookies, session expiry and rotation, CSRF protection, logout everywhere, rate limiting.",
    level: 3,
  },
  {
    role: "backend_developer",
    skill: "dbms",
    type: "scenario",
    prompt: "A query that was fast last month now takes 8 seconds. How do you find the cause?",
    rubric: "EXPLAIN/ANALYZE, index usage, data growth, statistics, lock contention, N+1 from the application, and a measurement plan.",
    level: 3,
  },
  {
    role: "full_stack_developer",
    skill: "rest_api",
    type: "design",
    prompt: "Design the API and data model for a study-group feature. What are the edge cases?",
    rubric: "Resource modelling, membership constraints, authorisation checks, pagination, idempotency for invites, concurrent join handling.",
    level: 3,
  },
  {
    role: "devops_cloud_engineer",
    skill: "ci_cd",
    type: "scenario",
    prompt: "A deployment failed in production but passed CI. What do you check first?",
    rubric: "Environment/config drift, secrets, migration ordering, build artefacts vs source, health checks, rollback strategy, post-incident action.",
    level: 3,
  },
  {
    role: "cybersecurity_analyst",
    skill: "appsec",
    type: "concept",
    prompt: "Explain SQL injection and how parameterised queries stop it.",
    rubric: "Distinguishes data from code, explains parameter binding, mentions input validation as defence in depth, least-privilege DB users.",
    level: 2,
  },
  {
    role: "qa_automation_engineer",
    skill: "testing",
    type: "scenario",
    prompt: "Your E2E suite is flaky and the team has started ignoring failures. What do you do?",
    rubric: "Quarantine and fix root causes, stable selectors, wait strategies over sleeps, faster feedback layering, visibility of real regressions.",
    level: 3,
  },
  {
    role: "mlops_engineer",
    skill: "mlops",
    type: "design",
    prompt: "How do you detect that a deployed model has degraded?",
    rubric: "Monitoring predictions and inputs, drift detection, delayed ground truth, alert thresholds, shadow deployment, retraining triggers and rollback.",
    level: 4,
  },
];

const DEMO_SKILLS: Array<[string, number]> = [
  ["python", 3],
  ["html_css", 2],
  ["javascript", 2],
  ["sql", 2],
  ["statistics", 2],
  ["dsa", 2],
  ["git", 1],
  ["problem_solving", 4],
  ["communication", 3],
  ["ml_fundamentals", 1],
];

async function insertTaxonomy(): Promise<void> {
  for (const [id, name, category, description] of SKILLS) {
    await run("INSERT INTO skills (id, name, category, description) VALUES (?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET name = excluded.name, category = excluded.category, description = excluded.description", [id, name, category, description]);
  }
  for (const [skill, prereq] of PREREQS) {
    await run("INSERT INTO skill_prereqs (skill_id, prereq_id) VALUES (?, ?) ON CONFLICT (skill_id, prereq_id) DO NOTHING", [skill, prereq]);
  }
  for (const role of ROLES) {
    await run(
      "INSERT INTO career_roles (id, title, summary, day_in_life, salary_band, demand, interests, entry_note) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET title = excluded.title, summary = excluded.summary, day_in_life = excluded.day_in_life, salary_band = excluded.salary_band, demand = excluded.demand, interests = excluded.interests, entry_note = excluded.entry_note",
      [role.id, role.title, role.summary, role.day, role.salary, role.demand, role.interests, role.entry],
    );
    for (const [skill, importance, required, core] of role.skills) {
      await run(
        "INSERT INTO role_skills (role_id, skill_id, importance, required_level, is_core) VALUES (?, ?, ?, ?, ?) ON CONFLICT (role_id, skill_id) DO UPDATE SET importance = excluded.importance, required_level = excluded.required_level, is_core = excluded.is_core",
        [role.id, skill, importance, required, core],
      );
    }
  }
  for (const project of ALL_PROJECTS) {
    await run(
      "INSERT INTO projects (id, title, brief, level, skills, deliverables, rubric, est_hours, portfolio_blurb, role_id, checklist, judging, fallback) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET title = excluded.title, brief = excluded.brief, level = excluded.level, skills = excluded.skills, deliverables = excluded.deliverables, rubric = excluded.rubric, est_hours = excluded.est_hours, portfolio_blurb = excluded.portfolio_blurb, role_id = excluded.role_id, checklist = excluded.checklist, judging = excluded.judging, fallback = excluded.fallback",
      [
        project.id,
        project.title,
        project.brief,
        project.level,
        JSON.stringify(project.skills),
        JSON.stringify(project.deliverables),
        JSON.stringify(project.rubric),
        project.hours,
        project.blurb,
        project.role ?? "",
        JSON.stringify(project.checklist ?? []),
        project.judging ?? "",
        project.fallback ?? "",
      ],
    );
  }
  for (let i = 0; i < RESOURCES.length; i += 1) {
    const resource = RESOURCES[i];
    await run(
      "INSERT INTO resources (id, title, provider, url, type, skill_id, level, is_free) VALUES (?, ?, ?, ?, ?, ?, ?, 1) ON CONFLICT (id) DO UPDATE SET title = excluded.title, provider = excluded.provider, url = excluded.url, type = excluded.type, skill_id = excluded.skill_id, level = excluded.level, is_free = excluded.is_free",
      [`res_${resource.skill}_${i}`, resource.title, resource.provider, resource.url, resource.type, resource.skill, resource.level],
    );
  }
  for (let i = 0; i < ITEMS.length; i += 1) {
    const item = ITEMS[i];
    await run(
      "INSERT INTO assessment_items (id, skill_id, prompt, options, answer_index, explanation, difficulty) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET skill_id = excluded.skill_id, prompt = excluded.prompt, options = excluded.options, answer_index = excluded.answer_index, explanation = excluded.explanation, difficulty = excluded.difficulty",
      [`item_${item.skill}_${i}`, item.skill, item.prompt, JSON.stringify(item.options), item.answer, item.explanation, item.difficulty],
    );
  }
  for (let i = 0; i < INTERVIEW_QUESTIONS.length; i += 1) {
    const q = INTERVIEW_QUESTIONS[i];
    await run(
      "INSERT INTO interview_questions (id, role_id, skill_id, type, prompt, rubric, level) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET role_id = excluded.role_id, skill_id = excluded.skill_id, type = excluded.type, prompt = excluded.prompt, rubric = excluded.rubric, level = excluded.level",
      [`iq_${q.role}_${i}`, q.role, q.skill, q.type, q.prompt, q.rubric, q.level],
    );
  }
}

export const DEMO_EMAIL = "demo@careerpilot.ai";
export const DEMO_PASSWORD = "demo1234";

async function ensureDemoUser(): Promise<void> {
  const existing = await one<{ id: string }>("SELECT id FROM users WHERE email = ?", [DEMO_EMAIL]);
  if (existing) return;

  const userId = uid("usr");
  await run("INSERT INTO users (id, email, password_hash, name, is_demo, created_at) VALUES (?, ?, ?, ?, 1, ?)", [
    userId,
    DEMO_EMAIL,
    hashPassword(DEMO_PASSWORD),
    "Aarav Sharma",
    nowIso(),
  ]);
  await run(
    `INSERT INTO profiles (user_id, full_name, education_level, degree, field_of_study, year_of_study, weekly_hours, timeline_weeks, target_role_id, goal_status, onboarded, public_slug, passport_public, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, 1, ?)`,
    [userId, "Aarav Sharma", "B.Tech", "Computer Science", "Computer Science & Engineering", 2, 10, 12, "ai_ml_engineer", "exploring", "aarav-demo", nowIso()],
  );
  for (const [interest, weight] of [
    ["ai", 1],
    ["problem_solving", 0.9],
    ["data", 0.8],
    ["math", 0.6],
  ] as Array<[string, number]>) {
    await run("INSERT INTO profile_interests (user_id, interest, weight) VALUES (?, ?, ?) ON CONFLICT (user_id, interest) DO UPDATE SET weight = excluded.weight", [userId, interest, weight]);
  }
  for (const [skill, rating] of DEMO_SKILLS) {
    await run(
      `INSERT INTO profile_skills (user_id, skill_id, self_rating, assessed_level, evidence, effective_level, updated_at)
       VALUES (?, ?, ?, NULL, 0, ?, ?) ON CONFLICT (user_id, skill_id) DO UPDATE SET self_rating = excluded.self_rating, assessed_level = excluded.assessed_level, evidence = excluded.evidence, effective_level = excluded.effective_level, updated_at = excluded.updated_at`,
      [userId, skill, rating, rating, nowIso()],
    );
  }
  await run(
    "INSERT INTO progress_events (id, user_id, type, entity_id, label, payload, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    [uid("ev"), userId, "profile_created", userId, "Created your CareerPilot profile", "{}", nowIso()],
  );
}

let seededInProcess = false;

// Arbitrary but stable key so only one process can seed at a time.
const SEED_LOCK_KEY = 918273645;

/**
 * Seed once, and only once at a time.
 *
 * Concurrent requests used to each start their own seed transaction, so they
 * blocked one another on the same rows until Postgres cancelled them at its
 * statement timeout, and the pages they belonged to never finished rendering.
 * In-process requests now share one promise, and a Postgres advisory lock
 * serialises seeding across processes and restarts.
 */
export function ensureSeeded(): Promise<void> {
  if (seededInProcess) return Promise.resolve();
  if (!seedPromise) {
    seedPromise = seedOnce().catch((error) => {
      seedPromise = undefined; // let a later request retry after a transient failure
      throw error;
    });
  }
  return seedPromise;
}

let seedPromise: Promise<void> | undefined;

async function seedOnce(): Promise<void> {
  await run("CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)");
  const flag = await one<{ value: string }>("SELECT value FROM meta WHERE key = 'seed_version'");
  if (flag?.value === SEED_VERSION) {
    seededInProcess = true;
    return;
  }

  await tx(async () => {
    await run("SELECT pg_advisory_xact_lock(?)", [SEED_LOCK_KEY]);
    // Another process may have finished seeding while we waited for the lock.
    const seededMeanwhile = await one<{ value: string }>(
      "SELECT value FROM meta WHERE key = 'seed_version'",
    );
    if (seededMeanwhile?.value === SEED_VERSION) return;

    await insertTaxonomy();
    await ensureDemoUser();
    await run(
      "INSERT INTO meta (key, value) VALUES ('seed_version', ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value",
      [SEED_VERSION],
    );
  });
  seededInProcess = true;
}
