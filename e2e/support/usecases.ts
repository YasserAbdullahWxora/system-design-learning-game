/* Expected use cases (snapshot of legacy/js/usecases.js). The React port must ship the same five. */
export const USE_CASES = [
  { id: 'blog', title: 'مدونة بسيطة', en: 'Simple Blog (MVP)', level: 'سهل', nodes: 3, edges: 2, types: ['client', 'app', 'db'] },
  { id: 'shortener', title: 'تقصير اللينكات', en: 'URL Shortener', level: 'متوسط', nodes: 9, edges: 15, types: ['client', 'lb', 'app', 'cache', 'db', 'replica'] },
  { id: 'feed', title: 'سوشيال ميديا', en: 'Social Feed + Photos', level: 'متوسط', nodes: 14, edges: 25, types: ['client', 'cdn', 'lb', 'app', 'cache', 'db', 'replica', 'queue', 'worker', 'storage'] },
  { id: 'video', title: 'منصة فيديو', en: 'Video Streaming', level: 'صعب', nodes: 12, edges: 20, types: ['client', 'cdn', 'storage', 'lb', 'app', 'cache', 'db', 'queue', 'worker'] },
  { id: 'shop', title: 'متجر وقت العروض', en: 'E-commerce Flash Sale', level: 'صعب', nodes: 14, edges: 27, types: ['client', 'cdn', 'lb', 'app', 'cache', 'db', 'replica', 'queue', 'worker'] },
] as const;

/* Palette components (type → Arabic/English label) every build must offer. */
export const COMPONENTS = [
  { type: 'lb', label: 'Load Balancer' },
  { type: 'cdn', label: 'CDN' },
  { type: 'app', label: 'App Server' },
  { type: 'db', label: 'Database' },
  { type: 'replica', label: 'Read Replica' },
  { type: 'cache', label: 'Cache (Redis)' },
  { type: 'queue', label: 'Queue' },
  { type: 'worker', label: 'Worker' },
  { type: 'storage', label: 'Object Storage' },
] as const;
