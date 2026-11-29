// JobFit term dictionary.
// Each entry: canonical label, category, aliases (matched case-insensitively with
// tech-aware word boundaries). `cs` lists aliases that must match case-sensitively
// (short/ambiguous tokens such as "R" or "C").
// `not` lists follow-on words that cancel a match (e.g. "React Native" is not "React").
//
// "Related" terms are NOT synonyms. Finding a related term never counts as a match;
// it only produces a Review flag so a human can decide.

export const TERMS = [
  // Languages
  { id: 'python', label: 'Python', cat: 'skill', aliases: ['python', 'python3'] },
  { id: 'javascript', label: 'JavaScript', cat: 'skill', aliases: ['javascript', 'ecmascript', 'es6'], cs: ['JS'] },
  { id: 'typescript', label: 'TypeScript', cat: 'skill', aliases: ['typescript'], cs: ['TS'] },
  { id: 'java', label: 'Java', cat: 'skill', aliases: ['java'] },
  { id: 'csharp', label: 'C#', cat: 'skill', aliases: ['c#', 'c sharp', 'csharp'] },
  { id: 'cpp', label: 'C++', cat: 'skill', aliases: ['c++', 'cpp'] },
  { id: 'golang', label: 'Go', cat: 'skill', aliases: ['golang', 'go language', 'go programming'] },
  { id: 'rust', label: 'Rust', cat: 'skill', aliases: ['rust'] },
  { id: 'ruby', label: 'Ruby', cat: 'skill', aliases: ['ruby'] },
  { id: 'php', label: 'PHP', cat: 'skill', aliases: ['php'] },
  { id: 'kotlin', label: 'Kotlin', cat: 'skill', aliases: ['kotlin'] },
  { id: 'swift', label: 'Swift', cat: 'skill', aliases: ['swift'], not: ['code'] },
  { id: 'r', label: 'R', cat: 'skill', aliases: ['r programming', 'r language', 'rstudio'], cs: ['R'] },
  { id: 'sql', label: 'SQL', cat: 'skill', aliases: ['sql', 'structured query language'] },
  { id: 'html', label: 'HTML', cat: 'skill', aliases: ['html', 'html5'] },
  { id: 'css', label: 'CSS', cat: 'skill', aliases: ['css', 'css3'] },
  { id: 'bash', label: 'Bash', cat: 'skill', aliases: ['bash', 'shell scripting', 'shell scripts'] },
  { id: 'vba', label: 'VBA', cat: 'skill', aliases: ['vba', 'excel macros'] },

  // Frameworks / libraries
  { id: 'react', label: 'React', cat: 'skill', aliases: ['react', 'react.js', 'reactjs'], not: ['native'] },
  { id: 'reactnative', label: 'React Native', cat: 'skill', aliases: ['react native'] },
  { id: 'angular', label: 'Angular', cat: 'skill', aliases: ['angular', 'angularjs'] },
  { id: 'vue', label: 'Vue', cat: 'skill', aliases: ['vue', 'vue.js', 'vuejs'] },
  { id: 'node', label: 'Node.js', cat: 'skill', aliases: ['node.js', 'nodejs', 'node js'] },
  { id: 'express', label: 'Express', cat: 'skill', aliases: ['express.js', 'expressjs'] },
  { id: 'django', label: 'Django', cat: 'skill', aliases: ['django'] },
  { id: 'flask', label: 'Flask', cat: 'skill', aliases: ['flask'] },
  { id: 'fastapi', label: 'FastAPI', cat: 'skill', aliases: ['fastapi'] },
  { id: 'spring', label: 'Spring', cat: 'skill', aliases: ['spring boot', 'spring framework'] },
  { id: 'dotnet', label: '.NET', cat: 'skill', aliases: ['.net', 'dotnet', 'asp.net'] },
  { id: 'pandas', label: 'pandas', cat: 'skill', aliases: ['pandas'] },
  { id: 'numpy', label: 'NumPy', cat: 'skill', aliases: ['numpy'] },
  { id: 'sklearn', label: 'scikit-learn', cat: 'skill', aliases: ['scikit-learn', 'sklearn', 'scikit learn'] },
  { id: 'tensorflow', label: 'TensorFlow', cat: 'skill', aliases: ['tensorflow'] },
  { id: 'pytorch', label: 'PyTorch', cat: 'skill', aliases: ['pytorch'] },
  { id: 'spark', label: 'Apache Spark', cat: 'skill', aliases: ['apache spark', 'pyspark', 'spark'] },
  { id: 'airflow', label: 'Apache Airflow', cat: 'skill', aliases: ['apache airflow', 'airflow'] },
  { id: 'dbt', label: 'dbt', cat: 'skill', aliases: ['dbt', 'data build tool'] },
  { id: 'kafka', label: 'Kafka', cat: 'skill', aliases: ['kafka', 'apache kafka'] },
  { id: 'graphql', label: 'GraphQL', cat: 'skill', aliases: ['graphql'] },
  { id: 'restapi', label: 'REST APIs', cat: 'skill', aliases: ['rest api', 'rest apis', 'restful', 'restful api', 'restful apis', 'rest services'] },

  // Data stores
  { id: 'postgresql', label: 'PostgreSQL', cat: 'skill', aliases: ['postgresql', 'postgres'] },
  { id: 'mysql', label: 'MySQL', cat: 'skill', aliases: ['mysql'] },
  { id: 'sqlserver', label: 'SQL Server', cat: 'skill', aliases: ['sql server', 'mssql', 't-sql', 'tsql'] },
  { id: 'oracle', label: 'Oracle Database', cat: 'skill', aliases: ['oracle database', 'oracle db', 'pl/sql'] },
  { id: 'mongodb', label: 'MongoDB', cat: 'skill', aliases: ['mongodb', 'mongo'] },
  { id: 'redis', label: 'Redis', cat: 'skill', aliases: ['redis'] },
  { id: 'snowflake', label: 'Snowflake', cat: 'skill', aliases: ['snowflake'] },
  { id: 'bigquery', label: 'BigQuery', cat: 'skill', aliases: ['bigquery', 'big query'] },
  { id: 'redshift', label: 'Redshift', cat: 'skill', aliases: ['redshift', 'amazon redshift'] },

  // Cloud / DevOps
  { id: 'aws', label: 'AWS', cat: 'skill', aliases: ['aws', 'amazon web services'] },
  { id: 'azure', label: 'Azure', cat: 'skill', aliases: ['azure', 'microsoft azure'] },
  { id: 'gcp', label: 'Google Cloud', cat: 'skill', aliases: ['gcp', 'google cloud', 'google cloud platform'] },
  { id: 'docker', label: 'Docker', cat: 'skill', aliases: ['docker'] },
  { id: 'kubernetes', label: 'Kubernetes', cat: 'skill', aliases: ['kubernetes', 'k8s'] },
  { id: 'terraform', label: 'Terraform', cat: 'skill', aliases: ['terraform'] },
  { id: 'cicd', label: 'CI/CD', cat: 'skill', aliases: ['ci/cd', 'ci cd', 'continuous integration', 'continuous delivery', 'continuous deployment'] },
  { id: 'git', label: 'Git', cat: 'skill', aliases: ['git', 'github', 'gitlab', 'bitbucket'] },
  { id: 'linux', label: 'Linux', cat: 'skill', aliases: ['linux', 'ubuntu'] },
  { id: 'jenkins', label: 'Jenkins', cat: 'skill', aliases: ['jenkins'] },

  // Analytics / BI / office
  { id: 'excel', label: 'Microsoft Excel', cat: 'skill', aliases: ['excel', 'microsoft excel', 'ms excel'] },
  { id: 'powerbi', label: 'Power BI', cat: 'skill', aliases: ['power bi', 'powerbi'] },
  { id: 'tableau', label: 'Tableau', cat: 'skill', aliases: ['tableau'] },
  { id: 'looker', label: 'Looker', cat: 'skill', aliases: ['looker', 'looker studio', 'google data studio'] },
  { id: 'googleanalytics', label: 'Google Analytics', cat: 'skill', aliases: ['google analytics', 'ga4'] },
  { id: 'abtesting', label: 'A/B testing', cat: 'skill', aliases: ['a/b testing', 'a/b tests', 'ab testing', 'split testing'] },
  { id: 'statistics', label: 'Statistics', cat: 'skill', aliases: ['statistics', 'statistical analysis', 'statistical modeling', 'statistical modelling'] },
  { id: 'ml', label: 'Machine learning', cat: 'skill', aliases: ['machine learning'], cs: ['ML'] },
  { id: 'dl', label: 'Deep learning', cat: 'skill', aliases: ['deep learning'] },
  { id: 'nlp', label: 'NLP', cat: 'skill', aliases: ['nlp', 'natural language processing'] },
  { id: 'dataviz', label: 'Data visualization', cat: 'skill', aliases: ['data visualization', 'data visualisation', 'dashboards', 'dashboarding'] },
  { id: 'etl', label: 'ETL', cat: 'skill', aliases: ['etl', 'elt', 'data pipelines', 'data pipeline'] },
  { id: 'salesforce', label: 'Salesforce', cat: 'skill', aliases: ['salesforce', 'sfdc'] },
  { id: 'sap', label: 'SAP', cat: 'skill', aliases: ['sap'] },
  { id: 'quickbooks', label: 'QuickBooks', cat: 'skill', aliases: ['quickbooks'] },
  { id: 'jira', label: 'Jira', cat: 'skill', aliases: ['jira'] },
  { id: 'figma', label: 'Figma', cat: 'skill', aliases: ['figma'] },
  { id: 'adobexd', label: 'Adobe XD', cat: 'skill', aliases: ['adobe xd'] },
  { id: 'photoshop', label: 'Photoshop', cat: 'skill', aliases: ['photoshop', 'adobe photoshop'] },
  { id: 'seo', label: 'SEO', cat: 'skill', aliases: ['seo', 'search engine optimization', 'search engine optimisation'] },
  { id: 'sem', label: 'SEM', cat: 'skill', aliases: ['sem', 'search engine marketing', 'google ads', 'paid search'] },
  { id: 'hubspot', label: 'HubSpot', cat: 'skill', aliases: ['hubspot'] },
  { id: 'crm', label: 'CRM', cat: 'skill', aliases: ['crm', 'customer relationship management'] },

  // Methods
  { id: 'agile', label: 'Agile', cat: 'skill', aliases: ['agile'] },
  { id: 'scrum', label: 'Scrum', cat: 'skill', aliases: ['scrum'], not: ['master'] },
  { id: 'kanban', label: 'Kanban', cat: 'skill', aliases: ['kanban'] },
  { id: 'tdd', label: 'Unit testing', cat: 'skill', aliases: ['unit testing', 'unit tests', 'test-driven development', 'tdd', 'automated testing'] },
  { id: 'microservices', label: 'Microservices', cat: 'skill', aliases: ['microservices', 'microservice'] },
  { id: 'uxresearch', label: 'User research', cat: 'skill', aliases: ['user research', 'usability testing', 'user interviews'] },
  { id: 'financialmodeling', label: 'Financial modeling', cat: 'skill', aliases: ['financial modeling', 'financial modelling', 'financial models'] },
  { id: 'gaap', label: 'GAAP', cat: 'skill', aliases: ['gaap', 'us gaap'] },
  { id: 'ifrs', label: 'IFRS', cat: 'skill', aliases: ['ifrs'] },

  // Languages (human)
  { id: 'english', label: 'English', cat: 'language', aliases: ['english'] },
  { id: 'filipino', label: 'Filipino', cat: 'language', aliases: ['filipino', 'tagalog'] },
  { id: 'spanish', label: 'Spanish', cat: 'language', aliases: ['spanish'] },
  { id: 'mandarin', label: 'Mandarin', cat: 'language', aliases: ['mandarin', 'chinese (mandarin)'] },
  { id: 'japanese', label: 'Japanese', cat: 'language', aliases: ['japanese'] },

  // Certifications — must be stated explicitly; never inferred from related skills.
  { id: 'aws-saa', label: 'AWS Certified Solutions Architect', cat: 'certification', aliases: ['aws certified solutions architect', 'aws solutions architect associate', 'aws solutions architect professional'] },
  { id: 'aws-cert', label: 'AWS Certification', cat: 'certification', aliases: ['aws certified', 'aws certification'] },
  { id: 'pmp', label: 'PMP', cat: 'certification', aliases: ['pmp', 'project management professional'] },
  { id: 'csm', label: 'Certified ScrumMaster', cat: 'certification', aliases: ['certified scrummaster', 'certified scrum master', 'csm'] },
  { id: 'cpa', label: 'CPA', cat: 'certification', aliases: ['cpa', 'certified public accountant'] },
  { id: 'cfa', label: 'CFA', cat: 'certification', aliases: ['cfa', 'chartered financial analyst'] },
  { id: 'cissp', label: 'CISSP', cat: 'certification', aliases: ['cissp'] },
  { id: 'secplus', label: 'CompTIA Security+', cat: 'certification', aliases: ['security+', 'comptia security+'] },
  { id: 'sixsigma', label: 'Six Sigma', cat: 'certification', aliases: ['six sigma', 'lean six sigma'] },
  { id: 'gcp-cert', label: 'Google Cloud Certification', cat: 'certification', aliases: ['google cloud certified', 'professional data engineer', 'associate cloud engineer'] },
];

// Related (non-equivalent) terms. A JD asking for the key, and a resume showing only
// a related term, yields Review — never a match.
export const RELATED = {
  sql: ['postgresql', 'mysql', 'sqlserver', 'oracle', 'bigquery', 'snowflake', 'redshift'],
  javascript: ['typescript', 'react', 'angular', 'vue', 'node'],
  typescript: ['javascript'],
  python: ['pandas', 'numpy', 'django', 'flask', 'fastapi', 'sklearn', 'pytorch', 'tensorflow'],
  ml: ['sklearn', 'tensorflow', 'pytorch', 'dl', 'nlp'],
  dataviz: ['tableau', 'powerbi', 'looker'],
  tableau: ['powerbi', 'looker'],
  powerbi: ['tableau', 'looker'],
  aws: ['azure', 'gcp'],
  azure: ['aws', 'gcp'],
  gcp: ['aws', 'azure'],
  kubernetes: ['docker'],
  agile: ['scrum', 'kanban'],
  scrum: ['agile'],
  'aws-saa': ['aws-cert'],
  crm: ['salesforce', 'hubspot'],
  etl: ['airflow', 'dbt', 'spark'],
};

export const TERM_BY_ID = Object.fromEntries(TERMS.map((t) => [t.id, t]));
