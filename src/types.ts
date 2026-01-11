// API Response types
export interface SaveDecisionRequest {
    content: string;
    topic: string;
    reasoning?: string;
    type: "decision" | "fact" | "insight";
    project_id?: string;
}

export interface SaveDecisionResponse {
    success: boolean;
    id: string;
    message: string;
}

export interface SearchMemoryRequest {
    query: string;
    project_id?: string;
    types?: ("decision" | "fact" | "insight")[];
    limit?: number;
}

export interface SearchResult {
    id: string;
    content: string;
    topic: string;
    reasoning?: string;
    score: number;
    created_at: string;
}

export interface SearchMemoryResponse {
    results: SearchResult[];
}

export interface Decision {
    topic: string;
    decision: string;
    reasoning?: string;
    created_at: string;
}

export interface ActiveFeature {
    name: string;
    status: "planning" | "in_progress" | "completed" | "abandoned";
    files?: string[];
    last_updated: string;
}

export interface ContextResponse {
    project_id: string;
    recent_decisions: Decision[];
    active_features: ActiveFeature[];
    warnings: string[];
}

export interface ApiError {
    error: string;
    message: string;
}
