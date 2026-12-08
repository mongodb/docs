import { S3Client, ListObjectsV2Command, GetObjectCommand } from '@aws-sdk/client-s3';
import { createGunzip } from 'zlib';
import { MongoClient } from 'mongodb';
import * as dotenv from 'dotenv';

// Load environment variables from .env file
dotenv.config();

interface LogFile {
    key: string;
    size: number;
    lastModified: Date;
}

interface AWSCredentials {
    accessKeyId: string;
    secretAccessKey: string;
    region?: string;
}

interface LogEntry {
    timestamp: string;
    userAgent: string;
    requestPath: string;
    statusCode: string;
    ipAddress: string;
    referer: string;
    queryString: string;
    edgeResultType: string;
    edgeRequestId: string;
    hostHeader: string;
    isAI: boolean;
    aiType?: string;
}

interface AgentSkillsRequest {
    date: string;
    timestamp: Date;
    path: string;
    query_string: string;
    user_agent: string;
    status: number | null;
    edge_result_type: string;
    request_id: string;
    report_date?: string;
}

interface AgentData {
    total_page_views: number;
    total_referrals: number;
    all_pages: Map<string, number>;
}

interface DailyReport {
    date: string;
    overview: {
        total_page_views: number;
        ai_page_views: number;
        human_page_views: number;
        unknown_page_views: number;
        ai_referrals: number;
        human_percentage: number;
    };
    [agentName: string]: any;  // Per-agent data like "open_ai", "anthropic", etc.
}

interface MdDailyReport {
    date: string;
    overview: {
        total_md_requests: number;
        ai_md_requests: number;
        human_md_requests: number;
        unknown_md_requests: number;
    };
    [agentName: string]: any;  // Per-agent data
}

interface LlmsTxtDailyReport {
    date: string;
    overview: {
        total_llmstxt_requests: number;
        ai_llmstxt_requests: number;
        human_llmstxt_requests: number;
        unknown_llmstxt_requests: number;
    };
    [agentName: string]: any;  // Per-agent data
}

interface AgentPatternConfig {
    agent_id: string;
    agent_name: string;
    user_agent_patterns: string[];
    referrer_patterns: string[];
    enabled: boolean;
}

class LogParser {
    private s3Client: S3Client;
    private bucketName: string;
    private region: string;
    private mongoClient: MongoClient | null = null;

    // AI-related user agent patterns - loaded from MongoDB
    private aiUserAgentPatterns: RegExp[] = [];
    private aiReferrerPatterns: { pattern: RegExp; type: string }[] = [];

    constructor(credentials?: AWSCredentials) {
        this.bucketName = 'dop-cdn-logs';

        // Use provided credentials, then env vars, then default
        if (credentials) {
            this.region = credentials.region || 'us-east-1';
            this.s3Client = new S3Client({
                region: this.region,
                credentials: {
                    accessKeyId: credentials.accessKeyId,
                    secretAccessKey: credentials.secretAccessKey,
                }
            });
        } else if (process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY) {
            // Use environment variables
            this.region = process.env.AWS_REGION || 'us-east-1';
            this.s3Client = new S3Client({
                region: this.region,
                credentials: {
                    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
                    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
                }
            });
            console.log('Using AWS credentials from environment variables');
        } else {
            // Use default credential chain (AWS CLI, IAM roles, etc.)
            this.region = process.env.AWS_REGION || 'us-east-1';
            this.s3Client = new S3Client({ region: this.region });
            console.log('Using default AWS credential chain');
        }
    }

    /**
     * Get or create MongoDB client (lazy initialization)
     */
    private async getMongoClient(): Promise<MongoClient> {
        if (!this.mongoClient) {
            const mongoUri = process.env.MONGODB_URI;
            if (!mongoUri) {
                throw new Error('MONGODB_URI not set. Please configure MongoDB connection.');
            }
            this.mongoClient = new MongoClient(mongoUri);
            await this.mongoClient.connect();
            console.log(`✅ Connected to MongoDB`);
        }
        return this.mongoClient;
    }

    /**
     * Close MongoDB client connection
     */
    async closeMongoClient(): Promise<void> {
        if (this.mongoClient) {
            await this.mongoClient.close();
            this.mongoClient = null;
        }
    }

    /**
     * Load AI agent patterns from MongoDB (required)
     */
    async loadAgentPatternsFromDB(): Promise<void> {
        const dbName = process.env.MONGODB_DATABASE || 'cdn_analytics';
        const collectionName = 'agent_patterns';

        const client = await this.getMongoClient();
        const db = client.db(dbName);
        const collection = db.collection(collectionName);

        const patterns = await collection.find<AgentPatternConfig>({ enabled: true }).toArray();

        if (patterns.length === 0) {
            throw new Error('No agent patterns found in database.');
        }

        // Build user agent patterns
        this.aiUserAgentPatterns = [];
        for (const config of patterns) {
            for (const patternStr of config.user_agent_patterns) {
                this.aiUserAgentPatterns.push(new RegExp(patternStr, 'i'));
            }
        }

        // Build referrer patterns
        this.aiReferrerPatterns = [];
        for (const config of patterns) {
            for (const patternStr of config.referrer_patterns) {
                this.aiReferrerPatterns.push({
                    pattern: new RegExp(patternStr, 'i'),
                    type: config.agent_id
                });
            }
        }

        console.log(`✅ Loaded ${patterns.length} AI agent patterns from database`);
        console.log(`   Total UA patterns: ${this.aiUserAgentPatterns.length}`);
        console.log(`   Total referrer patterns: ${this.aiReferrerPatterns.length}`);
    }

    /**
     * Check if a user agent is likely AI-related
     */
    private isAIUserAgent(userAgent: string): { isAI: boolean; aiType?: string } {
        if (!userAgent || userAgent === '-') {
            return { isAI: false }; // Empty user agents are not counted as AI
        }

        for (const pattern of this.aiUserAgentPatterns) {
            if (pattern.test(userAgent)) {
                let aiType = 'other_ai';

                // Categorize by specific AI companies/services
                if (/ChatGPT-User|GPTBot|openai\/chatgpt/i.test(userAgent)) {
                    aiType = 'chatgpt';
                }
                else if (/Google-Extended|GoogleOther/i.test(userAgent)) {
                    aiType = 'google_gemini';
                }
                else if (/BingBot|BingPreview|microsoft\/bing\s*ai|bingbot\/ai/i.test(userAgent)) {
                    aiType = 'microsoft_copilot';
                }
                else if (/PerplexityBot|Perplexity/i.test(userAgent)) {
                    aiType = 'perplexity';
                }
                else if (/meta-externalagent|FacebookBot|Meta-ExternalFetcher/i.test(userAgent)) {
                    aiType = 'meta_ai';
                }
                else if (/Grokbot|X-Grok/i.test(userAgent)) {
                    aiType = 'grok';
                }
                else if (/ClaudeBot|Claude-User|Claude-SearchBot|anthropic-ai/i.test(userAgent)) {
                    aiType = 'anthropic';
                }
                else if (/Applebot/i.test(userAgent)) {
                    aiType = 'apple';
                }
                else if (/Bytespider/i.test(userAgent)) {
                    aiType = 'bytedance';
                }
                else if (/Amazonbot/i.test(userAgent)) {
                    aiType = 'amazon';
                }
                else if (/CCBot/i.test(userAgent)) {
                    aiType = 'common_crawl';
                }

                return { isAI: true, aiType };
            }
        }

        return { isAI: false };
    }

    /**
     * Check if a user agent is a regular browser (to be excluded)
     */
    private isRegularBrowser(userAgent: string): boolean {
        if (!userAgent || userAgent === '-') {
            return false; // Empty user agents are suspicious, not regular browsers
        }

        // If it matches any AI/bot/crawler pattern, do NOT treat as regular browser
        for (const pattern of this.aiUserAgentPatterns) {
            if (pattern.test(userAgent)) {
                return false;
            }
        }

        // Regular browser patterns to exclude
        const browserPatterns = [
            // Standard Mozilla browsers
            /^Mozilla\/5\.0.*AppleWebKit/i,
            /^Mozilla\/5\.0.*Gecko/i,
            /^Mozilla\/5\.0.*Trident/i,

            // Other common browsers
            /^Opera\//i,
            /^Edge\//i,
            /^Chrome\//i,
            /^Safari\//i,
            /^Firefox\//i,
        ];

        return browserPatterns.some(pattern => pattern.test(userAgent));
    }

    /**
     * Parse a single log line into a structured object
     */
    private parseLogLine(line: string): LogEntry | null {
        // Skip header lines and empty lines
        if (line.startsWith('#') || line.trim() === '') {
            return null;
        }

        // Split by tabs (CloudFront logs are tab-separated)
        const fields = line.split('\t');

        if (fields.length < 20) {
            return null; // Invalid log line
        }

        try {
            // CloudFront log format (tab-separated):
            // 0: date, 1: time, 2: x-edge-location, 3: sc-bytes, 4: c-ip, 5: cs-method,
            // 6: cs(Host), 7: cs-uri-stem, 8: sc-status, 9: cs(Referer), 10: cs(User-Agent), ...
            const date = fields[0];
            const time = fields[1];
            const ipAddress = fields[4];      // c-ip (client IP)
            const requestPath = fields[7];    // cs-uri-stem
            const statusCode = fields[8];     // sc-status
            const referer = fields[9];        // cs(Referer)
            const userAgent = fields[10];     // cs(User-Agent)
            const queryString = fields[11];   // cs-uri-query
            const edgeResultType = fields[13]; // x-edge-result-type
            const edgeRequestId = fields[14]; // x-edge-request-id
            const hostHeader = fields[15];    // x-host-header

            const timestamp = `${date} ${time}`;
            const { isAI, aiType } = this.isAIUserAgent(userAgent);

            return {
                timestamp,
                userAgent: userAgent || '-',
                requestPath: requestPath || '-',
                statusCode: statusCode || '-',
                ipAddress: ipAddress || '-',
                referer: referer || '-',
                queryString: queryString || '-',
                edgeResultType: edgeResultType || '-',
                edgeRequestId: edgeRequestId || '-',
                hostHeader: hostHeader || '-',
                isAI,
                aiType
            };
        } catch (error) {
            console.warn('Error parsing log line:', error);
            return null;
        }
    }

    /**
     * Check if a referer is from an AI product
     */
    private isAIReferer(referer: string): { isAI: boolean; aiType?: string } {
        if (!referer || referer === '-') {
            return { isAI: false };
        }

        // Use loaded patterns from MongoDB
        for (const { pattern, type } of this.aiReferrerPatterns) {
            if (pattern.test(referer)) {
                return { isAI: true, aiType: type };
            }
        }

        return { isAI: false };
    }


    /**
     * Check if a request is likely a page view (HTML/document request)
     */
    private isPageView(requestPath: string, contentType?: string): boolean {
        // Check if it's a document/HTML request
        if (contentType && contentType.includes('text/html')) {
            return true;
        }

        // Check if it's a docs path that doesn't end with common asset extensions
        if (requestPath.startsWith('/docs')) {
            const assetExtensions = [
                '.css', '.js', '.png', '.jpg', '.jpeg', '.gif', '.svg', '.ico', '.woff', '.woff2', '.ttf', '.eot',
                '.pdf', '.zip', '.xml', '.json', '.txt', '.md', '.yml', '.yaml', '.map', '.min.js', '.min.css'
            ];
            const hasAssetExtension = assetExtensions.some(ext => requestPath.toLowerCase().endsWith(ext));

            // If it doesn't have an asset extension and doesn't look like an API call, it's likely a page view
            if (!hasAssetExtension &&
                !requestPath.includes('/api/') &&
                !requestPath.includes('.') &&
                !requestPath.includes('/_next/') &&
                !requestPath.includes('/static/') &&
                !requestPath.includes('/assets/')) {
                return true;
            }
        }

        return false;
    }

    /**
     * List all .gz files in the www.mongodb.com/ folder
     */
    async listLogFiles(prefix: string = 'www.mongodb.com/'): Promise<LogFile[]> {
        console.log(`Listing .gz files in s3://${this.bucketName}/${prefix}`);

        const files: LogFile[] = [];
        let continuationToken: string | undefined;

        try {
            do {
                const command = new ListObjectsV2Command({
                    Bucket: this.bucketName,
                    Prefix: prefix,
                    ContinuationToken: continuationToken,
                });

                const response = await this.s3Client.send(command);

                if (response.Contents) {
                    const gzFiles = response.Contents.filter(obj =>
                        obj.Key && obj.Key.endsWith('.gz')
                    );

                    files.push(...gzFiles.map(obj => ({
                        key: obj.Key!,
                        size: obj.Size || 0,
                        lastModified: obj.LastModified || new Date(),
                    })));
                }

                continuationToken = response.NextContinuationToken;
            } while (continuationToken);

            console.log(`Found ${files.length} .gz files`);
            return files;
        } catch (error) {
            console.error('Error listing files:', error);
            throw error;
        }
    }


    /**
     * Get log files from a specific start date (24-hour period)
     */
    async getLogFilesFromDate(startDate: Date): Promise<LogFile[]> {
        const allFiles = await this.listLogFiles();
        const endDate = new Date(startDate.getTime() + 24 * 60 * 60 * 1000); // 24 hours later

        return allFiles.filter(file =>
            file.lastModified >= startDate && file.lastModified < endDate
        );
    }


    /**
     * Process a single log file and return its content as string (streaming approach)
     */
    async processLogFileStreaming(fileKey: string): Promise<string> {
        console.log(`Processing: ${fileKey}`);

        try {
            const command = new GetObjectCommand({
                Bucket: this.bucketName,
                Key: fileKey,
            });

            const response = await this.s3Client.send(command);

            if (!response.Body) {
                throw new Error('No body in response');
            }

            // Convert to buffer and decompress
            const chunks: Buffer[] = [];
            const stream = response.Body as any;

            return new Promise((resolve, reject) => {
                const gunzip = createGunzip();

                // pipe() does not forward source-stream errors to the
                // destination, so a mid-download network reset on `stream`
                // (e.g. ECONNRESET) would otherwise be an unlistened
                // 'error' event — which crashes the whole process instead
                // of rejecting this promise.
                stream.on('error', reject);

                stream.pipe(gunzip)
                    .on('data', (chunk: Buffer) => chunks.push(chunk))
                    .on('end', () => {
                        const content = Buffer.concat(chunks).toString('utf-8');
                        resolve(content);
                    })
                    .on('error', reject);
            });
        } catch (error) {
            console.error(`Error processing ${fileKey}:`, error);
            return '';
        }
    }



    /**
     * Parse log content and build per-agent data structure
     */
    async parsePageViews(content: string): Promise<{
        totalPageViews: number;
        aiPageViews: number;
        humanPageViews: number;
        unknownPageViews: number;
        aiReferrals: number;
        agentData: Map<string, AgentData>;
    }> {
        const summary = {
            totalPageViews: 0,
            aiPageViews: 0,
            humanPageViews: 0,
            unknownPageViews: 0,
            aiReferrals: 0,
            agentData: new Map<string, AgentData>(),
        };

        // Process lines one at a time to reduce memory usage
        const lines = content.split('\n');

        for (const line of lines) {
            const entry = this.parseLogLine(line);
            if (!entry) continue;

            // Filter to only /docs paths
            if (!entry.requestPath.startsWith('/docs')) {
                continue;
            }

            // Only count page views (not assets)
            if (!this.isPageView(entry.requestPath)) {
                continue;
            }

            // Only count 200 responses (successful requests)
            if (entry.statusCode !== '200') {
                continue;
            }

            // Count all page views
            summary.totalPageViews++;

            // Check for AI referrals (regardless of user agent)
            const { isAI: isAIReferer, aiType: aiReferralType } = this.isAIReferer(entry.referer);
            if (isAIReferer && aiReferralType) {
                summary.aiReferrals++;

                // Track referral by agent
                if (!summary.agentData.has(aiReferralType)) {
                    summary.agentData.set(aiReferralType, {
                        total_page_views: 0,
                        total_referrals: 0,
                        all_pages: new Map<string, number>(),
                    });
                }
                const agentData = summary.agentData.get(aiReferralType)!;
                agentData.total_referrals++;
            }

            // Check for human users (regular browsers)
            if (this.isRegularBrowser(entry.userAgent)) {
                summary.humanPageViews++;
                continue;
            }

            // Process AI-related page views
            if (entry.isAI && entry.aiType) {
                summary.aiPageViews++;

                // Initialize agent data if not exists
                if (!summary.agentData.has(entry.aiType)) {
                    summary.agentData.set(entry.aiType, {
                        total_page_views: 0,
                        total_referrals: 0,
                        all_pages: new Map<string, number>(),
                    });
                }

                const agentData = summary.agentData.get(entry.aiType)!;
                agentData.total_page_views++;

                // Track page views by path
                const pathCount = agentData.all_pages.get(entry.requestPath) || 0;
                agentData.all_pages.set(entry.requestPath, pathCount + 1);
            } else {
                summary.unknownPageViews++;
            }
        }

        return summary;
    }

    /**
     * Parse log content for .md file requests, capturing AI traffic
     */
    async parseMdRequests(content: string): Promise<{
        totalMdRequests: number;
        aiMdRequests: number;
        humanMdRequests: number;
        unknownMdRequests: number;
        agentData: Map<string, AgentData>;
    }> {
        const summary = {
            totalMdRequests: 0,
            aiMdRequests: 0,
            humanMdRequests: 0,
            unknownMdRequests: 0,
            agentData: new Map<string, AgentData>(),
        };

        const lines = content.split('\n');

        for (const line of lines) {
            const entry = this.parseLogLine(line);
            if (!entry) continue;

            // Only .md file requests under /docs
            if (!entry.requestPath.startsWith('/docs')) continue;
            if (!entry.requestPath.toLowerCase().endsWith('.md')) continue;

            // Only successful requests
            if (entry.statusCode !== '200') continue;

            summary.totalMdRequests++;

            if (this.isRegularBrowser(entry.userAgent)) {
                summary.humanMdRequests++;
                continue;
            }

            if (entry.isAI && entry.aiType) {
                summary.aiMdRequests++;

                if (!summary.agentData.has(entry.aiType)) {
                    summary.agentData.set(entry.aiType, {
                        total_page_views: 0,
                        total_referrals: 0,
                        all_pages: new Map<string, number>(),
                    });
                }

                const agentData = summary.agentData.get(entry.aiType)!;
                agentData.total_page_views++;

                const pathCount = agentData.all_pages.get(entry.requestPath) || 0;
                agentData.all_pages.set(entry.requestPath, pathCount + 1);
            } else {
                summary.unknownMdRequests++;
            }
        }

        return summary;
    }

    /**
     * Parse log content for llms.txt requests, capturing AI traffic
     */
    async parseLlmsTxtRequests(content: string): Promise<{
        totalLlmsTxtRequests: number;
        aiLlmsTxtRequests: number;
        humanLlmsTxtRequests: number;
        unknownLlmsTxtRequests: number;
        agentData: Map<string, AgentData>;
    }> {
        const summary = {
            totalLlmsTxtRequests: 0,
            aiLlmsTxtRequests: 0,
            humanLlmsTxtRequests: 0,
            unknownLlmsTxtRequests: 0,
            agentData: new Map<string, AgentData>(),
        };

        const lines = content.split('\n');

        for (const line of lines) {
            const entry = this.parseLogLine(line);
            if (!entry) continue;

            // Only llms.txt requests under /docs (the .com root llms.txt is
            // served outside /docs and is out of scope). Match on a bare
            // "llms.txt" suffix, not "/llms.txt" — oversized docsets split
            // into part files like manual-1-llms.txt, manual-2-llms.txt,
            // named specifically so the edge proxy's endsWith('llms.txt')
            // routing rule still catches them (see generate-llms/generator.ts).
            if (!entry.requestPath.startsWith('/docs')) continue;
            if (!entry.requestPath.toLowerCase().endsWith('llms.txt')) continue;

            // Only successful requests
            if (entry.statusCode !== '200') continue;

            summary.totalLlmsTxtRequests++;

            if (this.isRegularBrowser(entry.userAgent)) {
                summary.humanLlmsTxtRequests++;
                continue;
            }

            if (entry.isAI && entry.aiType) {
                summary.aiLlmsTxtRequests++;

                if (!summary.agentData.has(entry.aiType)) {
                    summary.agentData.set(entry.aiType, {
                        total_page_views: 0,
                        total_referrals: 0,
                        all_pages: new Map<string, number>(),
                    });
                }

                const agentData = summary.agentData.get(entry.aiType)!;
                agentData.total_page_views++;

                const pathCount = agentData.all_pages.get(entry.requestPath) || 0;
                agentData.all_pages.set(entry.requestPath, pathCount + 1);
            } else {
                summary.unknownLlmsTxtRequests++;
            }
        }

        return summary;
    }

    /**
     * Parse log content for /docs requests tagged utm_source=agent-skills.
     * Returns request-level rows (not aggregates). Non-200 responses are kept
     * so error rates can be reported.
     */
    parseAgentSkillsRequests(content: string): AgentSkillsRequest[] {
        const rows: AgentSkillsRequest[] = [];
        const allowedHosts = new Set(['www.mongodb.com', 'mongodb.com']);

        for (const line of content.split('\n')) {
            const entry = this.parseLogLine(line);
            if (!entry) continue;

            if (!entry.requestPath.startsWith('/docs')) continue;
            if (entry.queryString === '-' || !entry.queryString.toLowerCase().includes('agent-skills')) continue;

            const params = new URLSearchParams(entry.queryString);
            if (params.get('utm_source')?.toLowerCase() !== 'agent-skills') continue;

            if (entry.hostHeader !== '-' && !allowedHosts.has(entry.hostHeader.toLowerCase())) continue;

            const timestamp = new Date(`${entry.timestamp.replace(' ', 'T')}Z`);
            if (isNaN(timestamp.getTime())) continue;

            const status = parseInt(entry.statusCode, 10);

            let userAgent = entry.userAgent;
            try {
                userAgent = decodeURIComponent(userAgent);
            } catch {
                // keep the raw value if it is not valid percent-encoding
            }

            rows.push({
                date: timestamp.toISOString().split('T')[0],
                timestamp,
                path: entry.requestPath,
                query_string: entry.queryString,
                user_agent: userAgent,
                status: isNaN(status) ? null : status,
                edge_result_type: entry.edgeResultType,
                request_id: entry.edgeRequestId !== '-'
                    ? entry.edgeRequestId
                    : `${entry.timestamp}|${entry.requestPath}|${entry.statusCode}|${entry.ipAddress}`,
            });
        }

        return rows;
    }

    /**
     * Process files in smaller batches to reduce memory usage.
     * Runs page-view, .md-request, and llms.txt-request parsers on each file
     * in a single S3 read. Pass mdOnly=true to skip page-view parsing entirely.
     */
    async processFilesInBatches(files: LogFile[], batchSize: number = 3, mdOnly: boolean = false): Promise<{
        pageViews: {
            totalPageViews: number;
            aiPageViews: number;
            humanPageViews: number;
            unknownPageViews: number;
            aiReferrals: number;
            agentData: Map<string, AgentData>;
        };
        mdRequests: {
            totalMdRequests: number;
            aiMdRequests: number;
            humanMdRequests: number;
            unknownMdRequests: number;
            agentData: Map<string, AgentData>;
        };
        llmsTxtRequests: {
            totalLlmsTxtRequests: number;
            aiLlmsTxtRequests: number;
            humanLlmsTxtRequests: number;
            unknownLlmsTxtRequests: number;
            agentData: Map<string, AgentData>;
        };
        agentSkillsRequests: AgentSkillsRequest[];
    }> {
        const agentSkillsRequests: AgentSkillsRequest[] = [];

        // Page-view aggregates
        let totalPageViews = 0;
        let aiPageViews = 0;
        let humanPageViews = 0;
        let unknownPageViews = 0;
        let aiReferrals = 0;
        const pvAgentData = new Map<string, AgentData>();

        // MD-request aggregates
        let totalMdRequests = 0;
        let aiMdRequests = 0;
        let humanMdRequests = 0;
        let unknownMdRequests = 0;
        const mdAgentData = new Map<string, AgentData>();

        // llms.txt-request aggregates
        let totalLlmsTxtRequests = 0;
        let aiLlmsTxtRequests = 0;
        let humanLlmsTxtRequests = 0;
        let unknownLlmsTxtRequests = 0;
        const llmsTxtAgentData = new Map<string, AgentData>();

        // Process files in batches
        for (let i = 0; i < files.length; i += batchSize) {
            const batch = files.slice(i, i + batchSize);
            console.log(`Processing batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(files.length / batchSize)} (files ${i + 1}-${Math.min(i + batchSize, files.length)})`);

            // Process batch in parallel
            const batchPromises = batch.map((file, j) => {
                const fileIndex = i + j;
                return (async () => {
                    try {
                        console.log(`  Processing file ${fileIndex + 1}/${files.length}: ${file.key}`);

                        const content = await this.processLogFileStreaming(file.key);
                        if (!content) return null;

                        const [pvResult, mdResult, llmsTxtResult] = await Promise.all([
                            mdOnly ? Promise.resolve(null) : this.parsePageViews(content),
                            this.parseMdRequests(content),
                            this.parseLlmsTxtRequests(content),
                        ]);

                        const skillsResult = this.parseAgentSkillsRequests(content);

                        return { pvResult, mdResult, llmsTxtResult, skillsResult };
                    } catch (error) {
                        console.error(`Error processing file ${file.key}:`, error);
                    }
                    return null;
                })();
            });

            // Wait for all files in batch to complete
            const batchResults = await Promise.all(batchPromises);

            // Aggregate results from this batch
            for (const result of batchResults) {
                if (!result) continue;

                const { pvResult, mdResult, llmsTxtResult, skillsResult } = result;

                for (const row of skillsResult) {
                    agentSkillsRequests.push(row);
                }

                // Aggregate page-view data (skipped in mdOnly mode)
                if (pvResult) {
                    totalPageViews += pvResult.totalPageViews;
                    aiPageViews += pvResult.aiPageViews;
                    humanPageViews += pvResult.humanPageViews;
                    unknownPageViews += pvResult.unknownPageViews;
                    aiReferrals += pvResult.aiReferrals;
                }

                for (const [agentType, data] of (pvResult?.agentData ?? new Map())) {
                    if (!pvAgentData.has(agentType)) {
                        pvAgentData.set(agentType, {
                            total_page_views: 0,
                            total_referrals: 0,
                            all_pages: new Map<string, number>(),
                        });
                    }

                    const aggregated = pvAgentData.get(agentType)!;
                    aggregated.total_page_views += data.total_page_views;
                    aggregated.total_referrals += data.total_referrals;

                    for (const [path, count] of data.all_pages) {
                        const existing = aggregated.all_pages.get(path) || 0;
                        aggregated.all_pages.set(path, existing + count);
                    }
                }

                // Aggregate MD-request data
                totalMdRequests += mdResult.totalMdRequests;
                aiMdRequests += mdResult.aiMdRequests;
                humanMdRequests += mdResult.humanMdRequests;
                unknownMdRequests += mdResult.unknownMdRequests;

                for (const [agentType, data] of mdResult.agentData) {
                    if (!mdAgentData.has(agentType)) {
                        mdAgentData.set(agentType, {
                            total_page_views: 0,
                            total_referrals: 0,
                            all_pages: new Map<string, number>(),
                        });
                    }

                    const aggregated = mdAgentData.get(agentType)!;
                    aggregated.total_page_views += data.total_page_views;

                    for (const [path, count] of data.all_pages) {
                        const existing = aggregated.all_pages.get(path) || 0;
                        aggregated.all_pages.set(path, existing + count);
                    }
                }

                // Aggregate llms.txt-request data
                totalLlmsTxtRequests += llmsTxtResult.totalLlmsTxtRequests;
                aiLlmsTxtRequests += llmsTxtResult.aiLlmsTxtRequests;
                humanLlmsTxtRequests += llmsTxtResult.humanLlmsTxtRequests;
                unknownLlmsTxtRequests += llmsTxtResult.unknownLlmsTxtRequests;

                for (const [agentType, data] of llmsTxtResult.agentData) {
                    if (!llmsTxtAgentData.has(agentType)) {
                        llmsTxtAgentData.set(agentType, {
                            total_page_views: 0,
                            total_referrals: 0,
                            all_pages: new Map<string, number>(),
                        });
                    }

                    const aggregated = llmsTxtAgentData.get(agentType)!;
                    aggregated.total_page_views += data.total_page_views;

                    for (const [path, count] of data.all_pages) {
                        const existing = aggregated.all_pages.get(path) || 0;
                        aggregated.all_pages.set(path, existing + count);
                    }
                }
            }

            // Force garbage collection after each batch
            if (global.gc) {
                global.gc();
                console.log(`  Memory cleanup after batch ${Math.floor(i / batchSize) + 1}`);
            }

            // Add a small delay between batches to allow memory cleanup
            await new Promise(resolve => setTimeout(resolve, 100));
        }

        return {
            pageViews: {
                totalPageViews,
                aiPageViews,
                humanPageViews,
                unknownPageViews,
                aiReferrals,
                agentData: pvAgentData,
            },
            mdRequests: {
                totalMdRequests,
                aiMdRequests,
                humanMdRequests,
                unknownMdRequests,
                agentData: mdAgentData,
            },
            llmsTxtRequests: {
                totalLlmsTxtRequests,
                aiLlmsTxtRequests,
                humanLlmsTxtRequests,
                unknownLlmsTxtRequests,
                agentData: llmsTxtAgentData,
            },
            agentSkillsRequests,
        };
    }

    /**
     * Save daily report to MongoDB
     */
    async saveToMongoDB(report: DailyReport): Promise<void> {
        const dbName = process.env.MONGODB_DATABASE || 'cdn_analytics';
        const collectionName = process.env.MONGODB_COLLECTION || 'daily_reports';

        try {
            const client = await this.getMongoClient();
            const db = client.db(dbName);
            const collection = db.collection(collectionName);

            // Upsert by date (replace if exists, insert if not)
            const result = await collection.replaceOne(
                { date: report.date },
                report,
                { upsert: true }
            );

            if (result.upsertedCount > 0) {
                console.log(`✅ Inserted new report for ${report.date}`);
            } else {
                console.log(`✅ Updated existing report for ${report.date}`);
            }

        } catch (error) {
            console.error('❌ Error saving to MongoDB:', error);
            throw error;
        }
    }

    /**
     * Save MD daily report to the md_daily_reports collection
     */
    async saveMdReportToMongoDB(report: MdDailyReport): Promise<void> {
        const dbName = process.env.MONGODB_DATABASE || 'cdn_analytics';
        const collectionName = 'md_daily_reports';

        try {
            const client = await this.getMongoClient();
            const db = client.db(dbName);
            const collection = db.collection(collectionName);

            const result = await collection.replaceOne(
                { date: report.date },
                report,
                { upsert: true }
            );

            if (result.upsertedCount > 0) {
                console.log(`✅ Inserted new MD report for ${report.date}`);
            } else {
                console.log(`✅ Updated existing MD report for ${report.date}`);
            }

        } catch (error) {
            console.error('❌ Error saving MD report to MongoDB:', error);
            throw error;
        }
    }

    /**
     * Save llms.txt daily report to the llmstxt_daily_reports collection
     */
    async saveLlmsTxtReportToMongoDB(report: LlmsTxtDailyReport): Promise<void> {
        const dbName = process.env.MONGODB_DATABASE || 'cdn_analytics';
        const collectionName = 'llmstxt_daily_reports';

        try {
            const client = await this.getMongoClient();
            const db = client.db(dbName);
            const collection = db.collection(collectionName);

            const result = await collection.replaceOne(
                { date: report.date },
                report,
                { upsert: true }
            );

            if (result.upsertedCount > 0) {
                console.log(`✅ Inserted new llms.txt report for ${report.date}`);
            } else {
                console.log(`✅ Updated existing llms.txt report for ${report.date}`);
            }

        } catch (error) {
            console.error('❌ Error saving llms.txt report to MongoDB:', error);
            throw error;
        }
    }

    /**
     * Upsert request-level agent-skills rows keyed on request_id. CloudFront can
     * deliver entries up to 24h late, so keying on the request rather than the
     * run date keeps reruns, backfills, and late deliveries from duplicating rows.
     */
    async saveAgentSkillsRequestsToMongoDB(reportDate: string, rows: AgentSkillsRequest[]): Promise<void> {
        const dbName = process.env.MONGODB_DATABASE || 'cdn_analytics';
        const collectionName = 'agent_skills_requests';

        try {
            const client = await this.getMongoClient();
            const collection = client.db(dbName).collection<AgentSkillsRequest>(collectionName);

            await collection.createIndex({ request_id: 1 }, { unique: true });
            await collection.createIndex({ date: 1, path: 1 });

            let inserted = 0;
            if (rows.length > 0) {
                const result = await collection.bulkWrite(
                    rows.map(row => ({
                        updateOne: {
                            filter: { request_id: row.request_id },
                            update: { $setOnInsert: { ...row, report_date: reportDate } },
                            upsert: true,
                        },
                    })),
                    { ordered: false }
                );
                inserted = result.upsertedCount;
            }

            console.log(`✅ Processed ${rows.length} agent-skills requests for ${reportDate} (${inserted} new)`);
        } catch (error) {
            console.error('❌ Error saving agent-skills requests to MongoDB:', error);
            throw error;
        }
    }
}

// Example usage
async function main() {
    // Enable garbage collection if --expose-gc flag is used
    if (process.argv.includes('--expose-gc')) {
        console.log('✅ Garbage collection enabled');
    } else {
        console.warn('⚠️  For better memory management, run with: node --expose-gc parseLogs.ts  --start-date=2025-12-04');
    }

    // Parse command line arguments for start date
    const startDateArg = process.argv.find(arg => arg.startsWith('--start-date='));
    let startDate: Date;

    if (startDateArg) {
        const dateStr = startDateArg.split('=')[1];
        startDate = new Date(dateStr);
        console.log(`📅 Using start date: ${startDate.toISOString()}`);
    } else {
        // Default to today at midnight
        startDate = new Date();
        startDate.setHours(0, 0, 0, 0);
        console.log(`📅 Using default start date (today): ${startDate.toISOString()}`);
        console.log('💡 To specify a different start date, use: --start-date=2024-01-15');
    }

    const mdOnly = process.argv.includes('--md-only');
    if (mdOnly) {
        console.log('🔵 MD-only mode: skipping standard page-view report');
    }

    const parser = new LogParser();

    try {
        // Load AI agent patterns from MongoDB. If MongoDB auth fails here,
        // the error propagates out of main() and exits the process non-zero
        // (see the entrypoint below), so the Kubernetes pod reports Error
        // instead of Completed. A silently-caught failure here previously
        // left the CronJob "Completed" while writing nothing for months.
        await parser.loadAgentPatternsFromDB();

        // Get files from the specified start date (24-hour period)
        const files = await parser.getLogFilesFromDate(startDate);
        const endDate = new Date(startDate.getTime() + 24 * 60 * 60 * 1000);
        console.log(`Files from ${startDate.toISOString()} to ${endDate.toISOString()} (24-hour period): ${files.length}`);

        if (files.length > 0) {
            console.log(`\nProcessing ${files.length} files from the requested 24-hour period...`);

            // Use batched processing to reduce memory usage. Defaults to 20
            // (production); lower it via BATCH_SIZE for memory-constrained
            // environments such as a local backfill.
            const parsedBatchSize = parseInt(process.env.BATCH_SIZE || '', 10);
            if (process.env.BATCH_SIZE && !(Number.isInteger(parsedBatchSize) && parsedBatchSize > 0)) {
                throw new Error(`Invalid BATCH_SIZE: ${process.env.BATCH_SIZE} (expected a positive integer)`);
            }
            const batchSize = parsedBatchSize > 0 ? parsedBatchSize : 20;

            const results = await parser.processFilesInBatches(files, batchSize, mdOnly);
            const { pageViews, mdRequests, llmsTxtRequests, agentSkillsRequests } = results;

            // Build and save the standard page-view report (skipped in mdOnly mode)
            if (!mdOnly) {
                const report: DailyReport = {
                    date: startDate.toISOString().split('T')[0],
                    overview: {
                        total_page_views: pageViews.totalPageViews,
                        ai_page_views: pageViews.aiPageViews,
                        human_page_views: pageViews.humanPageViews,
                        unknown_page_views: pageViews.unknownPageViews,
                        ai_referrals: pageViews.aiReferrals,
                        human_percentage: pageViews.totalPageViews > 0
                            ? parseFloat(((pageViews.humanPageViews / pageViews.totalPageViews) * 100).toFixed(2))
                            : 0,
                    },
                };

                for (const [agentType, data] of pageViews.agentData) {
                    const sortedPages = Array.from(data.all_pages.entries())
                        .sort((a, b) => b[1] - a[1]);

                    const pagesObject: { [key: string]: number } = {};
                    for (const [path, count] of sortedPages) {
                        pagesObject[path] = count;
                    }

                    report[agentType] = {
                        total_page_views: data.total_page_views,
                        total_referrals: data.total_referrals,
                        all_pages: pagesObject,
                    };
                }

                await parser.saveToMongoDB(report);
                console.log(JSON.stringify(report, null, 2));
            }

            // Build and save the MD-request report
            const mdReport: MdDailyReport = {
                date: startDate.toISOString().split('T')[0],
                overview: {
                    total_md_requests: mdRequests.totalMdRequests,
                    ai_md_requests: mdRequests.aiMdRequests,
                    human_md_requests: mdRequests.humanMdRequests,
                    unknown_md_requests: mdRequests.unknownMdRequests,
                },
            };

            for (const [agentType, data] of mdRequests.agentData) {
                const sortedPages = Array.from(data.all_pages.entries())
                    .sort((a, b) => b[1] - a[1]);

                const pagesObject: { [key: string]: number } = {};
                for (const [path, count] of sortedPages) {
                    pagesObject[path] = count;
                }

                mdReport[agentType] = {
                    total_requests: data.total_page_views,
                    all_pages: pagesObject,
                };
            }

            await parser.saveMdReportToMongoDB(mdReport);
            console.log(JSON.stringify(mdReport, null, 2));

            // Build and save the llms.txt-request report
            const llmsTxtReport: LlmsTxtDailyReport = {
                date: startDate.toISOString().split('T')[0],
                overview: {
                    total_llmstxt_requests: llmsTxtRequests.totalLlmsTxtRequests,
                    ai_llmstxt_requests: llmsTxtRequests.aiLlmsTxtRequests,
                    human_llmstxt_requests: llmsTxtRequests.humanLlmsTxtRequests,
                    unknown_llmstxt_requests: llmsTxtRequests.unknownLlmsTxtRequests,
                },
            };

            for (const [agentType, data] of llmsTxtRequests.agentData) {
                const sortedPages = Array.from(data.all_pages.entries())
                    .sort((a, b) => b[1] - a[1]);

                const pagesObject: { [key: string]: number } = {};
                for (const [path, count] of sortedPages) {
                    pagesObject[path] = count;
                }

                llmsTxtReport[agentType] = {
                    total_requests: data.total_page_views,
                    all_pages: pagesObject,
                };
            }

            await parser.saveLlmsTxtReportToMongoDB(llmsTxtReport);
            console.log(JSON.stringify(llmsTxtReport, null, 2));

            await parser.saveAgentSkillsRequestsToMongoDB(startDate.toISOString().split('T')[0], agentSkillsRequests);

        } else {
            console.warn('No files found for the specified date range.');
        }

    } catch (error) {
        console.error('Error in main:', error);
        process.exit(1);
    } finally {
        // Close MongoDB connection
        await parser.closeMongoClient();
    }
}

// Run if this file is executed directly
if (require.main === module) {
    main().catch((error) => {
        // Exit non-zero so the Kubernetes CronJob pod reports Error, not
        // Completed. This surfaces failures (e.g. MongoDB auth errors) that
        // would otherwise be swallowed and go unnoticed.
        console.error('Fatal error:', error);
        process.exit(1);
    });
}

export { LogParser, LogEntry, AgentSkillsRequest };
