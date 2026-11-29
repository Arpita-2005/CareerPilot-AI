/**
 * Role-specific project catalog.
 *
 * Every project exists to close named gaps for one role, so the Projects page
 * can recommend work that actually moves readiness instead of generic CRUD.
 * `fallback` is shown when a student lacks the prerequisites (no app to test,
 * no cloud card, no API credits) so nothing is a dead end.
 */
export type RoleProject = {
  id: string;
  role: string;
  title: string;
  brief: string;
  level: number;
  skills: string[];
  deliverables: string[];
  rubric: string[];
  checklist: string[];
  judging: string;
  hours: number;
  blurb: string;
  fallback?: string;
};

export const ROLE_PROJECTS: RoleProject[] = [
  /* ------------------------------------------------------- AI/ML engineer */
  {
    id: "aiml_regression_pipeline",
    role: "ai_ml_engineer",
    title: "End-to-end regression pipeline",
    brief:
      "Take a public tabular dataset (housing, taxi fares, campus placements), clean it, train a baseline and a tuned model, and report which features drive the prediction.",
    level: 2,
    skills: ["python", "pandas", "supervised_learning", "model_evaluation"],
    deliverables: [
      "Notebook or script that runs top to bottom",
      "Train/validation split with metrics table",
      "Short README: what you tried, what won, why",
    ],
    rubric: [
      "No data leakage (fit scalers on train only)",
      "Baseline vs tuned comparison with the same metric",
      "Error analysis on the worst 10 predictions",
    ],
    checklist: [
      "Pick a dataset with a numeric target and at least 5 features",
      "Profile missing values, duplicates and outliers before modelling",
      "Train a mean-prediction baseline, then linear regression",
      "Evaluate with MAE/RMSE on a held-out split",
    ],
    judging: "A reviewer checks that your reported metric can be reproduced by running your notebook.",
    hours: 16,
    blurb: "The single most common fresher ML interview ask: can you build and defend a baseline?",
  },
  {
    id: "aiml_image_classifier",
    role: "ai_ml_engineer",
    title: "Image classifier with PyTorch",
    brief:
      "Fine-tune a small pretrained CNN on a 5-class image dataset, then show what it gets wrong and why.",
    level: 3,
    skills: ["pytorch", "deep_learning", "model_evaluation"],
    deliverables: ["Training script", "Confusion matrix + sample failures", "One-page write-up"],
    rubric: [
      "Correct train/val/test separation",
      "Augmentation used and justified",
      "Failure cases explained, not hidden",
    ],
    checklist: [
      "Choose a small dataset (FashionMNIST, flowers, waste classification)",
      "Load with a DataLoader and verify a batch visually",
      "Start from a pretrained backbone, freeze then unfreeze",
      "Log loss curves and pick the best checkpoint",
    ],
    judging: "They look for honest error analysis and a metric you can defend, not a perfect score.",
    hours: 20,
    blurb: "Deep learning evidence that survives a technical interview.",
  },
  {
    id: "aiml_rag_assistant",
    role: "ai_ml_engineer",
    title: "RAG assistant over your own notes",
    brief:
      "Build retrieval-augmented answering over your semester notes or a docs site, with citations back to the source chunk.",
    level: 3,
    skills: ["llm_apps", "prompt_engineering", "python", "nlp"],
    deliverables: ["Working CLI or web demo", "Retrieval evaluation on 10 test questions", "Prompt + failure notes"],
    rubric: [
      "Answers cite the chunk they came from",
      "Refuses when retrieval finds nothing relevant",
      "10-question eval shows precision/recall or hit rate",
    ],
    checklist: [
      "Chunk your documents with overlap and embed them",
      "Store vectors in a local index (FAISS, Chroma or numpy)",
      "Write a strict-answer prompt that must cite sources",
      "Test 10 questions, including 2 that are not in the documents",
    ],
    judging: "Reviewers ask: does it refuse to hallucinate, and can you measure retrieval quality?",
    hours: 18,
    blurb: "RAG is the most requested LLM skill; citations are what separate a demo from a product.",
    fallback:
      "No API credits? Run a small local model with Ollama, or ship retrieval-only search with highlighted passages.",
  },
  {
    id: "aiml_serve_model",
    role: "ai_ml_engineer",
    title: "Serve your model as a validated API",
    brief:
      "Wrap your best model in a FastAPI service with input validation, a health check and a container image.",
    level: 3,
    skills: ["mlops", "rest_api", "docker"],
    deliverables: ["FastAPI app with /predict and /health", "Dockerfile that builds", "Request/response examples"],
    rubric: [
      "Rejects malformed input with a clear 4xx",
      "Model loaded once, not per request",
      "Container runs with a documented command",
    ],
    checklist: [
      "Load the model at startup and keep it in memory",
      "Validate the request body with a schema",
      "Add /health returning model version",
      "Build and run the image locally, then curl it",
    ],
    judging: "They will send a bad request and check you fail cleanly instead of crashing.",
    hours: 14,
    blurb: "Turns a notebook into something a backend team can actually call.",
  },

  /* --------------------------------------------------------- data scientist */
  {
    id: "ds_eda_report",
    role: "data_scientist",
    title: "Public dataset EDA report",
    brief:
      "Take a real public dataset and produce a decision-ready exploratory report: what is in it, what is broken, what is interesting.",
    level: 2,
    skills: ["pandas", "visualization", "statistics", "data_cleaning"],
    deliverables: ["Notebook with 6-8 charts", "Data quality section", "Three findings with caveats"],
    rubric: [
      "Every chart has a title, units and a one-line takeaway",
      "Missing/duplicate handling is explicit",
      "Findings distinguish correlation from causation",
    ],
    checklist: [
      "Pick a dataset you actually care about (sports, health, transport)",
      "Document shape, dtypes and missingness first",
      "Clean and state each cleaning decision",
      "Chart distributions, then relationships with the target",
    ],
    judging: "A reviewer should be able to read only your takeaways and still learn something true.",
    hours: 12,
    blurb: "The portfolio piece that proves you can communicate, not just compute.",
  },
  {
    id: "ds_ab_test",
    role: "data_scientist",
    title: "A/B test analysis with a recommendation",
    brief:
      "Analyse a public A/B test dataset, state the hypothesis, run the right test and recommend ship or kill.",
    level: 3,
    skills: ["statistics", "pandas", "visualization"],
    deliverables: ["Hypothesis + metric definition", "Test output with effect size and CI", "Ship/no-ship recommendation"],
    rubric: [
      "Metric and guardrail chosen before looking at results",
      "Correct test for the data type",
      "Effect size and uncertainty reported, not just p-value",
    ],
    checklist: [
      "Choose the primary metric and a guardrail metric",
      "Check sample sizes and assignment balance",
      "Run the appropriate test and compute a confidence interval",
      "Write the recommendation in three sentences",
    ],
    judging: "They check whether you would have caught a peeking or multiple-testing mistake.",
    hours: 14,
    blurb: "Product companies hire for this judgement; service companies rarely teach it.",
  },
  {
    id: "ds_churn_model",
    role: "data_scientist",
    title: "Churn prediction with explanations",
    brief:
      "Predict churn on a public dataset, then explain which factors drive it in language a business team can act on.",
    level: 3,
    skills: ["supervised_learning", "model_evaluation", "pandas"],
    deliverables: ["Model with precision/recall tradeoff", "Top drivers with direction", "Business action per driver"],
    rubric: [
      "Imbalance handled and reported",
      "Threshold chosen from a business cost, not default 0.5",
      "Feature importance sanity-checked",
    ],
    checklist: [
      "Establish the churn base rate first",
      "Train logistic regression as an interpretable baseline",
      "Compare with a tree model, same split",
      "Pick a threshold and justify it in one paragraph",
    ],
    judging: "Reviewers look for a threshold decision they can defend to a non-technical manager.",
    hours: 16,
    blurb: "Shows modelling judgement, which is what separates analysts from scientists.",
  },
  {
    id: "ds_streamlit_dashboard",
    role: "data_scientist",
    title: "Decision dashboard for one real question",
    brief:
      "Build a small Streamlit (or Sheets) dashboard that answers one question a real user would ask weekly.",
    level: 2,
    skills: ["visualization", "python", "communication"],
    deliverables: ["Deployed or locally runnable dashboard", "One-sentence purpose on the page", "Data refresh note"],
    rubric: [
      "Answers one question, not twenty",
      "Filters work and default to something sensible",
      "Empty/error states handled",
    ],
    checklist: [
      "Write the single question the dashboard answers",
      "Load and cache the data once",
      "Add 2-3 filters and one headline number",
      "Write the README with a screenshot",
    ],
    judging: "They ask what decision it changes. 'Nothing yet' is a fail.",
    hours: 12,
    blurb: "A shareable artefact for your resume that a recruiter can open in 30 seconds.",
  },

  /* ------------------------------------------------------------ data analyst */
  {
    id: "da_sql_case_study",
    role: "data_analyst",
    title: "SQL business case study",
    brief:
      "Load a public retail or music dataset into Postgres/SQLite and answer 10 business questions in SQL only.",
    level: 2,
    skills: ["sql", "dbms", "problem_solving"],
    deliverables: ["Schema + load script", "10 queries with comments", "Findings summary"],
    rubric: [
      "Correct joins, including at least one LEFT JOIN for missing rows",
      "Window function or GROUP BY used where appropriate",
      "Each query has the business question above it",
    ],
    checklist: [
      "Load the dataset and draw the schema",
      "Write the 10 questions before writing SQL",
      "Answer with joins and aggregation only",
      "Add one window-function query (rank, running total)",
    ],
    judging: "They check your numbers by re-running queries, so keep them deterministic.",
    hours: 14,
    blurb: "SQL rounds are the most common fresher screening step; this is your practice ground.",
  },
  {
    id: "da_excel_model",
    role: "data_analyst",
    title: "Spreadsheet budget or forecast model",
    brief:
      "Build a small model with inputs, assumptions and an output summary that updates when inputs change.",
    level: 2,
    skills: ["excel", "visualization"],
    deliverables: ["Model with a clean input sheet", "Sensitivity table", "One-page summary"],
    rubric: [
      "Inputs separated from formulas",
      "No hard-coded numbers inside formulas",
      "Sensitivity shows how the answer moves",
    ],
    checklist: [
      "Define the question and the output cell",
      "Build an inputs sheet with named ranges",
      "Write formulas that reference inputs only",
      "Add a one-way sensitivity table",
    ],
    judging: "They change one input and see whether your model breaks.",
    hours: 8,
    blurb: "Still the fastest way to be useful in a first internship.",
  },
  {
    id: "da_cleaning_audit",
    role: "data_analyst",
    title: "Messy dataset cleaning audit",
    brief:
      "Take a deliberately messy dataset and produce a before/after audit that another analyst could repeat.",
    level: 2,
    skills: ["data_cleaning", "pandas", "documentation"],
    deliverables: ["Issue log (issue, count, decision)", "Cleaned dataset", "Reusable cleaning script"],
    rubric: [
      "Every change logged with a reason",
      "No silent row drops",
      "Script re-runs on the raw file",
    ],
    checklist: [
      "Inventory every defect with counts",
      "Decide keep/fix/drop per defect and write it down",
      "Implement as a script, not manual edits",
      "Verify row counts before and after",
    ],
    judging: "They look for dropped rows you did not mention.",
    hours: 10,
    blurb: "Data cleaning is 60% of the job and almost nobody shows evidence of it.",
  },
  {
    id: "da_sales_dashboard",
    role: "data_analyst",
    title: "Sales dashboard with a written readout",
    brief:
      "Build a dashboard for a sample sales dataset plus a 5-bullet readout a manager could forward.",
    level: 2,
    skills: ["visualization", "excel", "communication"],
    deliverables: ["Dashboard (Sheets/Power BI/Metabase)", "5-bullet readout", "Definition of each metric"],
    rubric: [
      "Metric definitions are stated",
      "Charts match the question type",
      "Readout states what to do next",
    ],
    checklist: [
      "Define revenue, margin and growth precisely",
      "Build one summary view and one drill-down",
      "Write the 5 bullets, each with a number",
      "Note the data's last-updated date",
    ],
    judging: "They ask whether the readout would survive being forwarded to a VP.",
    hours: 10,
    blurb: "Analysts are judged on the readout, not the chart count.",
  },

  /* -------------------------------------------------- full stack developer */
  {
    id: "fs_task_manager",
    role: "full_stack_developer",
    title: "Full-stack task manager with auth",
    brief:
      "Build a task app with per-user data, server-side validation and a deployed URL. Small scope, finished properly.",
    level: 2,
    skills: ["react", "nodejs", "rest_api", "sql"],
    deliverables: ["Deployed app URL", "Repo with README", "Screenshot of empty and full states"],
    rubric: [
      "Users can only see their own tasks",
      "Validation on the server, not just the form",
      "Loading and error states exist",
    ],
    checklist: [
      "Model the schema (users, tasks, timestamps)",
      "Build the API with validation and auth checks",
      "Build the UI with loading/empty/error states",
      "Deploy and test in an incognito window",
    ],
    judging: "They will try to open another user's task ID.",
    hours: 20,
    blurb: "The core portfolio project every full-stack fresher needs.",
  },
  {
    id: "fs_auth_roles",
    role: "full_stack_developer",
    title: "Add auth and roles to an existing app",
    brief:
      "Take any open-source demo and add signup, login, hashed passwords, sessions and an admin-only route.",
    level: 3,
    skills: ["auth_patterns", "express", "dbms"],
    deliverables: ["Working auth flow", "Role check on a protected route", "Security notes in README"],
    rubric: [
      "Passwords hashed with a slow algorithm",
      "Session/token invalidated on logout",
      "Server-side role check, not just hidden UI",
    ],
    checklist: [
      "Add users and sessions tables",
      "Hash passwords and never log them",
      "Protect one route and one API endpoint",
      "Test logout and expired session behaviour",
    ],
    judging: "They check the API directly with a normal user's session.",
    hours: 16,
    blurb: "Auth mistakes are the most common junior security bug; this proves you know better.",
  },
  {
    id: "fs_realtime_chat",
    role: "full_stack_developer",
    title: "Realtime chat with presence",
    brief:
      "Build a small chat with rooms, message history and an online indicator using WebSockets or SSE.",
    level: 3,
    skills: ["nodejs", "javascript", "state_management"],
    deliverables: ["Working two-browser demo", "Message persistence", "Reconnect handling"],
    rubric: [
      "Messages survive a refresh",
      "Reconnect does not duplicate messages",
      "Presence updates on disconnect",
    ],
    checklist: [
      "Choose WebSocket or SSE and write down why",
      "Persist messages before broadcasting",
      "Handle reconnect with a last-seen id",
      "Test with two browser windows",
    ],
    judging: "They kill the network and watch what your client does.",
    hours: 18,
    blurb: "Realtime work is a differentiator in a crowded fresher market.",
  },
  {
    id: "fs_deploy_pipeline",
    role: "full_stack_developer",
    title: "Ship with CI, containers and monitoring",
    brief:
      "Containerise your app, add a CI pipeline that runs tests on every push, and put basic monitoring in front of it.",
    level: 3,
    skills: ["docker", "ci_cd", "monitoring"],
    deliverables: ["Dockerfile", "CI config that runs tests", "Health endpoint + log example"],
    rubric: [
      "Image builds from a clean clone",
      "CI fails on a broken test",
      "Health endpoint and structured logs exist",
    ],
    checklist: [
      "Write a multi-stage Dockerfile",
      "Add a CI workflow that installs, tests and builds",
      "Add /health and log request timings",
      "Break a test on purpose and confirm CI fails",
    ],
    judging: "They push a failing commit to see if your pipeline catches it.",
    hours: 14,
    blurb: "Deployment evidence is what separates a tutorial follower from a hire.",
    fallback:
      "No cloud card? Run the full stack with Docker Compose locally, record a short demo and document the exact deploy command.",
  },

  /* ------------------------------------------------- cybersecurity analyst */
  {
    id: "sec_traffic_analysis",
    role: "cybersecurity_analyst",
    title: "Nmap + Wireshark traffic analysis report",
    brief:
      "Scan a lab target you own, capture the traffic and write an analyst-style report on what the traffic reveals.",
    level: 2,
    skills: ["networks", "security_basics", "documentation"],
    deliverables: ["Scan output with flags explained", "PCAP + filter list", "Findings report with severity"],
    rubric: [
      "Only authorised targets scanned",
      "Findings tied to packet evidence",
      "Severity justified, not guessed",
    ],
    checklist: [
      "Stand up a local VM or Metasploitable/Juice Shop container",
      "Run a service scan and explain each flag you used",
      "Capture traffic and filter for one protocol",
      "Write findings: what, evidence, risk, fix",
    ],
    judging: "They check you had authorisation and can explain every flag and filter.",
    hours: 12,
    blurb: "The classic first SOC-analyst portfolio piece, done properly.",
  },
  {
    id: "sec_siem_lab",
    role: "cybersecurity_analyst",
    title: "Home SIEM lab with three detection rules",
    brief:
      "Install a free SIEM (Wazuh, Elastic or Splunk Free), ship logs from a Linux VM and write three working detection rules.",
    level: 3,
    skills: ["security_basics", "linux", "monitoring"],
    deliverables: ["Lab diagram", "Three rules with screenshots of alerts", "Tuning notes"],
    rubric: [
      "Each rule has a clear detection goal",
      "At least one rule triggers on a real simulated attack",
      "False-positive tuning is documented",
    ],
    checklist: [
      "Install the SIEM and onboard one Linux host",
      "Generate test events (failed logins, new user, curl to a bad domain)",
      "Write three rules and confirm they fire",
      "Document one false positive and how you reduced it",
    ],
    judging: "They ask you to trigger an alert live; the lab must actually work.",
    hours: 18,
    blurb: "Detection engineering is the skill SOC interviews probe hardest.",
  },
  {
    id: "sec_web_pentest",
    role: "cybersecurity_analyst",
    title: "Pentest report on OWASP Juice Shop",
    brief:
      "Exploit five OWASP Top 10 issues in a deliberately vulnerable app and write a client-style report with fixes.",
    level: 3,
    skills: ["appsec", "security_basics", "documentation"],
    deliverables: ["Report with 5 findings", "Reproduction steps per finding", "Prioritised remediation"],
    rubric: [
      "Findings mapped to OWASP categories",
      "Each has evidence and a concrete fix",
      "No real third-party system attacked",
    ],
    checklist: [
      "Run Juice Shop in Docker locally",
      "Solve five challenges across different categories",
      "Write each finding: impact, evidence, fix",
      "Prioritise by exploitability, not by count",
    ],
    judging: "They read one finding and check the fix would actually close it.",
    hours: 16,
    blurb: "A report is the deliverable clients pay for, not a screenshot of a flag.",
    fallback:
      "Don't have a target app? Use OWASP Juice Shop or DVWA in Docker — both are free, local and legal to attack.",
  },
  {
    id: "sec_password_storage",
    role: "cybersecurity_analyst",
    title: "Password cracking and secure storage demo",
    brief:
      "Show why fast hashes fail: crack a sample of unsalted hashes, then demonstrate a slow-hash implementation that resists it.",
    level: 2,
    skills: ["security_basics", "python", "linux"],
    deliverables: ["Cracking results with timings", "Before/after storage code", "Recommendation memo"],
    rubric: [
      "Timings measured, not estimated",
      "Slow hash with per-user salt and cost factor",
      "Memo is readable by a non-technical manager",
    ],
    checklist: [
      "Generate test hashes for a known wordlist (your own data only)",
      "Crack with hashcat or John and record time",
      "Re-implement storage with bcrypt/argon2 + salt",
      "Write the memo: risk, evidence, standard to adopt",
    ],
    judging: "They check you used only your own test data and can explain cost factors.",
    hours: 10,
    blurb: "Small, safe and very convincing in an interview.",
  },

  /* ---------------------------------------------------- cloud/DevOps engineer */
  {
    id: "devops_containerise",
    role: "devops_cloud_engineer",
    title: "Containerise a real application",
    brief:
      "Take an open-source app you did not write, containerise it with a multi-stage build and document the run command.",
    level: 2,
    skills: ["docker", "linux"],
    deliverables: ["Dockerfile", "Compose file with a database", "README with run steps"],
    rubric: [
      "Multi-stage build with a slim final image",
      "No secrets baked into the image",
      "Data persists via a volume",
    ],
    checklist: [
      "Clone a small open-source app",
      "Write a multi-stage Dockerfile",
      "Add Compose with app + database",
      "Verify persistence by restarting the stack",
    ],
    judging: "They rebuild from scratch on a clean machine using only your README.",
    hours: 12,
    blurb: "The fastest credible DevOps portfolio item.",
  },
  {
    id: "devops_ci_pipeline",
    role: "devops_cloud_engineer",
    title: "CI pipeline that blocks bad code",
    brief:
      "Build a GitHub Actions pipeline with lint, tests, build and a preview deploy that fails loudly when something breaks.",
    level: 3,
    skills: ["ci_cd", "git", "testing"],
    deliverables: ["Workflow file", "Screenshots of a failing and passing run", "Branch protection note"],
    rubric: [
      "Pipeline fails on failing tests",
      "Caches dependencies to stay fast",
      "Secrets come from CI secrets, not the repo",
    ],
    checklist: [
      "Add lint + test steps to a workflow",
      "Cache the package manager directory",
      "Add a build step and an artefact",
      "Push a deliberately failing commit and screenshot it",
    ],
    judging: "They inspect whether your pipeline would actually stop a bad merge.",
    hours: 14,
    blurb: "Shows you think about preventing problems, not just fixing them.",
  },
  {
    id: "devops_iac_stack",
    role: "devops_cloud_engineer",
    title: "Infrastructure as code for a small web stack",
    brief:
      "Describe a small stack (network, compute, database) as code with Terraform or a Compose stack, and document how to tear it down.",
    level: 3,
    skills: ["cloud_basics", "linux", "documentation"],
    deliverables: ["IaC files", "Diagram", "Create/destroy instructions with cost notes"],
    rubric: [
      "One command creates, one destroys",
      "State handled sensibly",
      "Free-tier limits respected and documented",
    ],
    checklist: [
      "Draw the target stack before writing code",
      "Write modules for network and compute",
      "Use free-tier eligible sizes only",
      "Verify destroy leaves nothing behind",
    ],
    judging: "They check nothing billable survives your destroy step.",
    hours: 16,
    blurb: "IaC is the line between using the cloud and engineering on it.",
    fallback:
      "No cloud card? Model the same stack with local Docker Compose and Terraform's local provider, and document the mapping.",
  },
  {
    id: "devops_monitoring",
    role: "devops_cloud_engineer",
    title: "Monitoring and alerting for a live service",
    brief:
      "Add metrics, logs and one meaningful alert to a running service, then cause the incident and show the alert firing.",
    level: 3,
    skills: ["monitoring", "linux", "networks"],
    deliverables: ["Dashboard screenshot", "Alert rule with threshold rationale", "Incident write-up"],
    rubric: [
      "Alert is actionable, not noisy",
      "Metrics cover latency, errors and saturation",
      "Write-up states detection, cause and fix",
    ],
    checklist: [
      "Expose or scrape basic service metrics",
      "Build one dashboard with three panels",
      "Add an alert with a justified threshold",
      "Break the service and capture the alert",
    ],
    judging: "They ask what you would page someone for at 2am.",
    hours: 14,
    blurb: "SRE-style thinking is rare in fresher portfolios.",
  },
];

export function projectsForRole(roleId: string): RoleProject[] {
  return ROLE_PROJECTS.filter((project) => project.role === roleId);
}
