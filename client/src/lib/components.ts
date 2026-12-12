export interface ComponentDef {
  name: string
  category: string
  color: string
}

export const COMPONENT_ICONS: Record<string, string> = {
  User: '👤',
  'Web Browser': '🌐',
  'Mobile App': '📱',
  'Desktop App': '💻',
  DNS: '🌍',
  CDN: '🚀',
  'Load Balancer': '⚖️',
  'API Gateway': '🚪',
  'Reverse Proxy': '🔄',
  Firewall: '🛡️',
  Router: '📡',
  'Application Server': '🖥️',
  'Web Server': '🌐',
  Microservice: '🧩',
  Container: '📦',
  'Serverless Function': '⚡',
  Worker: '⚙️',
  Scheduler: '⏰',
  'SQL Database': '🗄️',
  'NoSQL Database': '🗃️',
  'Key-Value Database': '🔑',
  'Document Database': '📄',
  'Graph Database': '🕸️',
  'Time-Series Database': '📈',
  'Search Engine': '🔍',
  'Object Storage': '🪣',
  'File Storage': '📁',
  'Block Storage': '🧱',
  'Data Lake': '🌊',
  'Data Warehouse': '🏢',
  'Redis Cache': '⚡',
  Memcached: '💾',
  'Distributed Cache': '🌐',
  'Message Queue': '📨',
  'Event Bus': '🚌',
  'Pub/Sub': '📢',
  Kafka: '🟣',
  RabbitMQ: '🐰',
  WebSocket: '🔌',
  'Authentication Service': '🔐',
  'Authorization Service': '🛂',
  'Identity Provider': '🆔',
  'OAuth Provider': '🔑',
  'Secrets Manager': '🗝️',
  'Stream Processor': '🌊',
  'Batch Processor': '📦',
  'ETL Pipeline': '🔄',
  'Background Job': '⚙️',
  'Workflow Engine': '🔀',
  Logger: '📝',
  'Metrics Collector': '📊',
  'Monitoring Dashboard': '📈',
  'Alert Manager': '🚨',
  'Distributed Tracing': '🧵',
  Cloud: '☁️',
  'Virtual Machine': '💻',
  Kubernetes: '☸️',
  Docker: '🐳',
  'CI/CD Pipeline': '🔁',
  'Service Discovery': '🔍',
  'Circuit Breaker': '⚡',
  'Rate Limiter': '🚦',
  'Retry Mechanism': '🔄',
  Failover: '🔀',
  'Health Check': '❤️',
  Replication: '📚',
  Sharding: '🧩',
  'Payment Gateway': '💳',
  'Email Service': '📧',
  'SMS Gateway': '💬',
  'Push Notification Service': '🔔',
  'Maps Service': '🗺️',
  'Third-Party API': '🔗',
}

export function componentIcon(name: string): string {
  return COMPONENT_ICONS[name] ?? '📦'
}

export const COMPONENT_CATEGORIES = [
  'Actors',
  'Network',
  'Compute',
  'Databases',
  'Storage',
  'Caching',
  'Messaging',
  'Security',
  'Processing',
  'Observability',
  'Infrastructure',
  'Reliability',
  'External',
] as const

const C = {
  actors: '#ffec99',
  network: '#a5d8ff',
  compute: '#b2f2bb',
  databases: '#d0bfff',
  storage: '#ffd8a8',
  caching: '#ffc9c9',
  messaging: '#99e9f2',
  security: '#eebefa',
  processing: '#c3fae8',
  observability: '#d8f5a2',
  infrastructure: '#bac8ff',
  reliability: '#ffd43b',
  external: '#e9ecef',
}

export const COMPONENTS: ComponentDef[] = [
  // Actors
  { name: 'User', category: 'Actors', color: C.actors },
  { name: 'Web Browser', category: 'Actors', color: C.actors },
  { name: 'Mobile App', category: 'Actors', color: C.actors },
  { name: 'Desktop App', category: 'Actors', color: C.actors },

  // Network
  { name: 'DNS', category: 'Network', color: C.network },
  { name: 'CDN', category: 'Network', color: C.network },
  { name: 'Load Balancer', category: 'Network', color: C.network },
  { name: 'API Gateway', category: 'Network', color: C.network },
  { name: 'Reverse Proxy', category: 'Network', color: C.network },
  { name: 'Firewall', category: 'Network', color: C.network },
  { name: 'Router', category: 'Network', color: C.network },

  // Compute
  { name: 'Application Server', category: 'Compute', color: C.compute },
  { name: 'Web Server', category: 'Compute', color: C.compute },
  { name: 'Microservice', category: 'Compute', color: C.compute },
  { name: 'Container', category: 'Compute', color: C.compute },
  { name: 'Serverless Function', category: 'Compute', color: C.compute },
  { name: 'Worker', category: 'Compute', color: C.compute },
  { name: 'Scheduler', category: 'Compute', color: C.compute },

  // Databases
  { name: 'SQL Database', category: 'Databases', color: C.databases },
  { name: 'NoSQL Database', category: 'Databases', color: C.databases },
  { name: 'Key-Value Database', category: 'Databases', color: C.databases },
  { name: 'Document Database', category: 'Databases', color: C.databases },
  { name: 'Graph Database', category: 'Databases', color: C.databases },
  { name: 'Time-Series Database', category: 'Databases', color: C.databases },
  { name: 'Search Engine', category: 'Databases', color: C.databases },

  // Storage
  { name: 'Object Storage', category: 'Storage', color: C.storage },
  { name: 'File Storage', category: 'Storage', color: C.storage },
  { name: 'Block Storage', category: 'Storage', color: C.storage },
  { name: 'Data Lake', category: 'Storage', color: C.storage },
  { name: 'Data Warehouse', category: 'Storage', color: C.storage },

  // Caching
  { name: 'Redis Cache', category: 'Caching', color: C.caching },
  { name: 'Memcached', category: 'Caching', color: C.caching },
  { name: 'Distributed Cache', category: 'Caching', color: C.caching },

  // Messaging
  { name: 'Message Queue', category: 'Messaging', color: C.messaging },
  { name: 'Event Bus', category: 'Messaging', color: C.messaging },
  { name: 'Pub/Sub', category: 'Messaging', color: C.messaging },
  { name: 'Kafka', category: 'Messaging', color: C.messaging },
  { name: 'RabbitMQ', category: 'Messaging', color: C.messaging },
  { name: 'WebSocket', category: 'Messaging', color: C.messaging },

  // Security
  { name: 'Authentication Service', category: 'Security', color: C.security },
  { name: 'Authorization Service', category: 'Security', color: C.security },
  { name: 'Identity Provider', category: 'Security', color: C.security },
  { name: 'OAuth Provider', category: 'Security', color: C.security },
  { name: 'Secrets Manager', category: 'Security', color: C.security },

  // Processing
  { name: 'Stream Processor', category: 'Processing', color: C.processing },
  { name: 'Batch Processor', category: 'Processing', color: C.processing },
  { name: 'ETL Pipeline', category: 'Processing', color: C.processing },
  { name: 'Background Job', category: 'Processing', color: C.processing },
  { name: 'Workflow Engine', category: 'Processing', color: C.processing },

  // Observability
  { name: 'Logger', category: 'Observability', color: C.observability },
  { name: 'Metrics Collector', category: 'Observability', color: C.observability },
  { name: 'Monitoring Dashboard', category: 'Observability', color: C.observability },
  { name: 'Alert Manager', category: 'Observability', color: C.observability },
  { name: 'Distributed Tracing', category: 'Observability', color: C.observability },

  // Infrastructure
  { name: 'Cloud', category: 'Infrastructure', color: C.infrastructure },
  { name: 'Virtual Machine', category: 'Infrastructure', color: C.infrastructure },
  { name: 'Kubernetes', category: 'Infrastructure', color: C.infrastructure },
  { name: 'Docker', category: 'Infrastructure', color: C.infrastructure },
  { name: 'CI/CD Pipeline', category: 'Infrastructure', color: C.infrastructure },

  // Reliability
  { name: 'Service Discovery', category: 'Reliability', color: C.reliability },
  { name: 'Circuit Breaker', category: 'Reliability', color: C.reliability },
  { name: 'Rate Limiter', category: 'Reliability', color: C.reliability },
  { name: 'Retry Mechanism', category: 'Reliability', color: C.reliability },
  { name: 'Failover', category: 'Reliability', color: C.reliability },
  { name: 'Health Check', category: 'Reliability', color: C.reliability },
  { name: 'Replication', category: 'Reliability', color: C.reliability },
  { name: 'Sharding', category: 'Reliability', color: C.reliability },

  // External
  { name: 'Payment Gateway', category: 'External', color: C.external },
  { name: 'Email Service', category: 'External', color: C.external },
  { name: 'SMS Gateway', category: 'External', color: C.external },
  { name: 'Push Notification Service', category: 'External', color: C.external },
  { name: 'Maps Service', category: 'External', color: C.external },
  { name: 'Third-Party API', category: 'External', color: C.external },
]
