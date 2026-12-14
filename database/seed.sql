-- ============================================================================
-- CertVerify Demonstration Seed Data
-- NOTICE: All people, organizations, and credentials below are purely fictional
--         DEMONSTRATION DATA created solely for testing CertVerify.
-- ============================================================================

USE certverify_db;

INSERT INTO certificates (
  credential_id,
  recipient_name,
  certificate_name,
  issuing_organization,
  completion_date,
  skills,
  description,
  verification_url,
  is_demo_data
) VALUES
(
  'CV-2026-00101',
  'Aarav Kulkarni',
  'Full-Stack Web Engineering Certificate',
  'Northstar Open Academy',
  '2026-03-15',
  'JavaScript, React, Node.js, REST APIs, Relational Databases',
  'Demonstration Data: Completed a 16-week hands-on project curriculum covering modern frontend interfaces, RESTful backend services, authentication flows, and relational database design.',
  'http://localhost:5173/verify/CV-2026-00101',
  TRUE
),
(
  'CV-2026-00102',
  'Elena Vance',
  'Applied Cloud Architecture & DevOps',
  'Meridian Cloud Institute',
  '2026-04-22',
  'Cloud Infrastructure, Containers, CI/CD, Linux Administration, Observability',
  'Demonstration Data: Demonstrated proficiency in architecting resilient multi-tier services, container orchestration workflows, automated build pipelines, and operational monitoring.',
  'http://localhost:5173/verify/CV-2026-00102',
  TRUE
),
(
  'CV-2026-00103',
  'Mateo Silva',
  'Data Analytics & Statistical Modeling',
  'Vanguard Data Guild',
  '2026-05-10',
  'SQL, Python, Data Visualization, Exploratory Analysis, Hypothesis Testing',
  'Demonstration Data: Completed structured analytical capstones covering data cleaning, statistical inference, reproducible reporting, and KPI dashboard design.',
  'http://localhost:5173/verify/CV-2026-00103',
  TRUE
),
(
  'CV-2026-00104',
  'Nadia Okafor',
  'UI/UX Systems & Accessibility Design',
  'Civic Design Collective',
  '2026-06-08',
  'Design Systems, WCAG Accessibility, Wireframing, Interactive Prototyping, User Research',
  'Demonstration Data: Mastered inclusive user interface patterns, WCAG AA contrast and keyboard navigation standards, responsive layout systems, and usability testing.',
  'http://localhost:5173/verify/CV-2026-00104',
  TRUE
),
(
  'CV-2026-00105',
  'Liam Takahashi',
  'Applied Cybersecurity Fundamentals',
  'Sentinel Tech Foundation',
  '2026-07-19',
  'Application Security, Network Defense, Cryptography Basics, Threat Modeling, Secure Coding',
  'Demonstration Data: Verified practical skills in threat modeling, OWASP secure input handling, password hashing standards, and defensive network posture.',
  'http://localhost:5173/verify/CV-2026-00105',
  TRUE
),
(
  'CV-2026-00106',
  'Sofia Lindqvist',
  'Enterprise SQL & Database Performance',
  'Northstar Open Academy',
  '2026-08-29',
  'MySQL, Query Optimization, Indexing Strategies, Transactions, Data Modeling',
  'Demonstration Data: Completed advanced relational modeling modules focusing on composite B-tree indexing, query execution plan tuning, and ACID transaction safety.',
  'http://localhost:5173/verify/CV-2026-00106',
  TRUE
)
ON DUPLICATE KEY UPDATE
  recipient_name = VALUES(recipient_name),
  certificate_name = VALUES(certificate_name),
  issuing_organization = VALUES(issuing_organization),
  completion_date = VALUES(completion_date),
  skills = VALUES(skills),
  description = VALUES(description),
  verification_url = VALUES(verification_url),
  is_demo_data = VALUES(is_demo_data);
