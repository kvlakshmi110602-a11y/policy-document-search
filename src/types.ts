export interface PolicyDocument {
  id: string; title: string; category: string; product: string; status: string;
  updated: string; pages: number; sizeKb: number; tags: string[]; summary: string;
  ownerTeam: string; version: string; score: number; matchedFields: string[]; bookmarked: boolean;
}
export interface Facet { value: string; count: number }
export interface SearchResponse {
  ok: boolean; q: string; tokens: string[]; sort: string; page: number; pageSize: number;
  total: number; totalPages: number;
  facets: { category: Facet[]; product: Facet[]; status: Facet[] };
  results: PolicyDocument[]; errors?: Record<string, string>;
}
export interface SearchQuery {
  q?: string; category?: string; product?: string; status?: string;
  updatedFrom?: string; updatedTo?: string; sort?: string;
  page?: number; pageSize?: number; bookmarkedOnly?: boolean;
}
