/** What a project says about its app. */
export type ProjectAppMetadata = { hasApp?: boolean; appDir?: string } | undefined

/** What a chat has open beside it. */
export type PointingPage = { kind: 'app' | 'website'; projectId: string }
