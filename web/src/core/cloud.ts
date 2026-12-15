/*
 * Cloud names (D11): a board can call each component by its AWS, GCP or Azure name (Load Balancer → ALB, Queue → SQS).
 * It is one choice for the whole board, saved with it; a board saved before it has none and keeps the generic names.
 * A custom component, the user and anything not listed keep their own name.
 */
export type CloudId = 'generic' | 'aws' | 'gcp' | 'azure'

export const CLOUDS: { id: CloudId; label: string }[] = [
  { id: 'generic', label: 'عام' },
  { id: 'aws', label: 'AWS' },
  { id: 'gcp', label: 'GCP' },
  { id: 'azure', label: 'Azure' },
]

/** component type → its service on each cloud */
export const CLOUD_NAMES: Record<Exclude<CloudId, 'generic'>, Record<string, string>> = {
  aws: {
    cdn: 'CloudFront', lb: 'ALB', app: 'EC2', cache: 'ElastiCache', db: 'RDS', replica: 'RDS Read Replica', queue: 'SQS',
    worker: 'ECS / Fargate', storage: 'S3', gateway: 'API Gateway', frontend: 'Amplify', search: 'OpenSearch', topic: 'SNS', cron: 'EventBridge Scheduler', wsgateway: 'API Gateway (WebSocket)', push: 'SNS Mobile Push / Pinpoint',
  },
  gcp: {
    cdn: 'Cloud CDN', lb: 'Cloud Load Balancing', app: 'Compute Engine', cache: 'Memorystore', db: 'Cloud SQL', replica: 'Cloud SQL Replica', queue: 'Cloud Tasks',
    worker: 'Cloud Run', storage: 'Cloud Storage', gateway: 'API Gateway', frontend: 'Firebase Hosting', search: 'Elastic Cloud', topic: 'Pub/Sub', cron: 'Cloud Scheduler', wsgateway: 'Cloud Run (WebSocket)', push: 'Firebase Cloud Messaging (FCM)',
  },
  azure: {
    cdn: 'Azure Front Door', lb: 'Application Gateway', app: 'Virtual Machines', cache: 'Azure Cache for Redis', db: 'Azure SQL', replica: 'Azure SQL Replica', queue: 'Service Bus Queue',
    worker: 'Container Apps', storage: 'Blob Storage', gateway: 'API Management', frontend: 'Static Web Apps', search: 'Azure AI Search', topic: 'Event Grid', cron: 'Logic Apps', wsgateway: 'Web PubSub', push: 'Notification Hubs',
  },
}

/** What was saved (missing, or something else) → a cloud; anything unknown is the generic names. */
export const parseCloud = (v: unknown): CloudId => (v === 'aws' || v === 'gcp' || v === 'azure' ? v : 'generic')

/** The name of a component type on `cloud`, or `fallback` when the cloud has no name for it (or the board is generic). */
export function cloudName(type: string, cloud: CloudId | undefined, fallback: string): string {
  if (!cloud || cloud === 'generic') return fallback
  return CLOUD_NAMES[cloud][type] ?? fallback
}
