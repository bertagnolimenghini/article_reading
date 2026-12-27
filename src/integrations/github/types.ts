export interface GithubSyncConfig {
  token: string;
  owner: string;
  repo: string;
  branch: string;
  path: string;
}

export interface MergeStats {
  addedArticles: number;
  updatedArticles: number;
  totalArticles: number;
  addedHighlights: number;
  updatedHighlights: number;
  totalHighlights: number;
  addedVocabulary: number;
  updatedVocabulary: number;
  totalVocabulary: number;
  mergedCheckIns: number;
  totalCheckIns: number;
}

export interface GithubSyncResult {
  success: boolean;
  message: string;
  stats?: MergeStats | undefined;
  commitSha?: string | undefined;
  commitUrl?: string | undefined;
}
