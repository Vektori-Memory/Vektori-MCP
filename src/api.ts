import {
    SaveDecisionRequest,
    SaveDecisionResponse,
    SearchMemoryRequest,
    SearchMemoryResponse,
    ContextResponse,
} from "./types.js";

const BASE_URL = "https://vektori-memory.vektori-cloud.workers.dev";

export class VektoriAPI {
    private apiKey: string;

    constructor(apiKey: string) {
        this.apiKey = apiKey;
    }

    private async request<T>(
        endpoint: string,
        options: RequestInit = {}
    ): Promise<T> {
        const url = `${BASE_URL}${endpoint}`;

        const response = await fetch(url, {
            ...options,
            headers: {
                "Content-Type": "application/json",
                "X-MCP-Key": this.apiKey,
                ...options.headers,
            },
        });

        if (!response.ok) {
            const error = await response.text();
            throw new Error(`API Error ${response.status}: ${error}`);
        }

        return response.json() as Promise<T>;
    }

    async saveDecision(data: SaveDecisionRequest): Promise<SaveDecisionResponse> {
        return this.request<SaveDecisionResponse>("/api/cortex/save", {
            method: "POST",
            body: JSON.stringify(data),
        });
    }

    async searchMemory(data: SearchMemoryRequest): Promise<SearchMemoryResponse> {
        return this.request<SearchMemoryResponse>("/api/cortex/search", {
            method: "POST",
            body: JSON.stringify(data),
        });
    }

    async getContext(projectId?: string, limit?: number): Promise<ContextResponse> {
        const params = new URLSearchParams();
        if (projectId) params.set("project_id", projectId);
        if (limit) params.set("limit", limit.toString());

        const query = params.toString();
        const endpoint = `/api/cortex/context${query ? `?${query}` : ""}`;

        return this.request<ContextResponse>(endpoint, {
            method: "GET",
        });
    }
}
