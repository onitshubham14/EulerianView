export interface PageItem {
  url: string;
  title: string;
  headers: string[];
  content: string;
  description?: string;
}

export interface GraphNode {
  id: string;
  type: string;
  description?: string;
}

export interface GraphRelationship {
  sourceNodeId: string;
  sourceNodeType: string;
  relationshipType: string;
  targetNodeId: string;
  targetNodeType: string;
}

export interface KnowledgeGraphData {
  summary: string;
  nodes: GraphNode[];
  relationships: GraphRelationship[];
}

export interface KnowledgeGraphRecord extends KnowledgeGraphData {
  id: string; // canonical URL
  title: string;
  createdAt: string;
  updatedAt: string;
}

export enum PreferredDesign {
  Light = "light",
  Dark = "dark",
}

export interface UserPreferences {
  id: string;
  preferredContent: string;
  preferredDesign: PreferredDesign;
  updatedAt: number;
}

export interface ExtensionSettings {
  googleApiKey: string;
  chatModel: string;
  embeddingModel: string;
  preferLocalChromeAI: boolean;
  autoIndex: boolean;
  excludedDomains: string[];
}

export type RuntimeMessage =
  | { type: "TAB_CHANGE"; title?: string; url?: string }
  | {
      type: "TAB_CONTENT";
      timestamp: string;
      force?: boolean;
      details: {
        title?: string;
        url?: string;
        headers: string[];
        content: string;
        description?: string;
      };
    }
  | { type: "INDEX_TAB_NOW"; tabId?: number }
  | { type: "REFRESH_PREFERENCES" }
  | {
      type: "INDEX_STATUS_UPDATE";
      url: string;
      status: "indexing" | "done" | "skipped" | "error";
      message?: string;
    };
